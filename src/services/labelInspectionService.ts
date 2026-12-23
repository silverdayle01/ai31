import {
  collection,
  addDoc,
  getDocs,
  deleteDoc,
  doc,
  setDoc,
  query,
  orderBy,
  where
} from 'firebase/firestore';
import { db, auth } from '../firebase';

export interface SavedLabelInspection {
  id?: string;
  userId?: string;
  userEmail?: string;
  group?: string;
  groupId?: string;
  productName: string;
  productNameEn?: string;
  sourceLabelImage: string | null;
  sourceFileName: string;
  inspectionResult: any;
  status: 'valid' | 'warning' | 'error';
  importerMode: boolean;
  version?: number;
  inspectorName?: string;
  inspectorSignature?: string | null;
  fieldNotes?: {
    productName?: string;
    ingredients?: string;
    allergens?: string;
    nutrition?: string;
    general?: string;
  };
  createdAt: string;
  updatedAt?: string;
}

export interface LabelInspectionGroupContext {
  isSuperAdmin?: boolean;
  group?: string;
  groupId?: string;
}

const LOCAL_STORAGE_KEY = 'food_label_inspections_cache_v1';

/**
 * Downscale image if base64 size is large to safely stay well under Firestore's 1MB document limit.
 */
export async function compressImageForStorage(
  dataUrl: string | null,
  maxDimension = 900,
  quality = 0.72
): Promise<string | null> {
  if (!dataUrl) return null;
  if (!dataUrl.startsWith('data:image')) return dataUrl;
  // If base64 string is already small enough (< 300KB), return as is
  if (dataUrl.length < 300000) return dataUrl;

  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    } catch {
      resolve(dataUrl);
    }
  });
}

/**
 * Reads local cached inspections
 */
function getLocalInspections(): SavedLabelInspection[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (e) {
    console.warn('Failed to parse local inspections cache:', e);
    return [];
  }
}

/**
 * Saves local cached inspections
 */
function setLocalInspections(items: SavedLabelInspection[]) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(items.slice(0, 50)));
  } catch (e) {
    console.warn('Failed to save local inspections cache (possibly quota limit):', e);
  }
}

/**
 * Save a newly analyzed label inspection into Firestore and local cache without duplicating identical cards.
 * If an inspection for the same product name exists, it automatically updates that card and increments its version.
 */
export async function saveLabelInspection(
  inspectionData: Omit<SavedLabelInspection, 'id'>,
  groupCtx?: LabelInspectionGroupContext
): Promise<string> {
  const user = auth.currentUser;
  const createdAt = inspectionData.createdAt || new Date().toISOString();
  const normalizedNewName = (inspectionData.productName || '').trim().toLowerCase();
  const resolvedGroup = (inspectionData.group || groupCtx?.group || 'יזמים').trim();
  const resolvedGroupId = inspectionData.groupId || groupCtx?.groupId || (resolvedGroup === 'יזמים' ? 'group-entrepreneurs' : `group-${resolvedGroup}`);

  // Compress image before saving to database
  const compressedImage = await compressImageForStorage(inspectionData.sourceLabelImage);

  // 1. Check if an inspection with the same product name already exists in the SAME group
  const localItems = getLocalInspections();
  const existingCard = localItems.find((item) => {
    const itemGroup = (item.group || 'יזמים').trim();
    const itemGroupId = item.groupId || 'group-entrepreneurs';
    const isSameGrp = itemGroupId === resolvedGroupId || itemGroup === resolvedGroup;
    if (!isSameGrp) return false;

    const itemNormName = (item.productName || '').trim().toLowerCase();
    if (normalizedNewName && itemNormName && normalizedNewName === itemNormName) {
      return true;
    }
    if (
      inspectionData.sourceFileName &&
      item.sourceFileName &&
      inspectionData.sourceFileName !== 'תווית מקור' &&
      inspectionData.sourceFileName === item.sourceFileName
    ) {
      return true;
    }
    return false;
  });

  if (existingCard && existingCard.id) {
    // Card already exists in this group! DO NOT DUPLICATE: automatically bump version and update
    const currentVer = Number(existingCard.version) || Number(existingCard.inspectionResult?.version) || 1;
    const nextVer = currentVer + 1;

    const updatedInspectionResult = {
      ...(inspectionData.inspectionResult || {}),
      version: nextVer
    };

    await updateLabelInspection(existingCard.id, {
      ...inspectionData,
      group: resolvedGroup,
      groupId: resolvedGroupId,
      sourceLabelImage: compressedImage || existingCard.sourceLabelImage,
      version: nextVer,
      inspectionResult: updatedInspectionResult,
      updatedAt: new Date().toISOString()
    });

    console.log(`Auto-updated existing card ${existingCard.id} to version ${nextVer} without duplicating.`);
    return existingCard.id;
  }

  const newRecord: SavedLabelInspection = {
    ...inspectionData,
    group: resolvedGroup,
    groupId: resolvedGroupId,
    version: inspectionData.version || 1,
    sourceLabelImage: compressedImage,
    userId: user?.uid || 'anonymous',
    userEmail: user?.email || '',
    createdAt,
    updatedAt: createdAt
  };

  let firestoreId = `insp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  // 2. Try to save to Firestore if db is available
  if (db) {
    try {
      const docRef = await addDoc(collection(db, 'label_inspections'), newRecord);
      firestoreId = docRef.id;
      console.log('Saved label inspection to Firestore with ID:', firestoreId);
    } catch (firestoreError) {
      console.warn('Could not save to Firestore directly (offline or permissions), saving locally:', firestoreError);
    }
  }

  // 3. Always update local storage cache for instant reactivity and offline safety
  const recordWithId: SavedLabelInspection = { ...newRecord, id: firestoreId };
  const current = getLocalInspections().filter((item) => item.id !== firestoreId);
  setLocalInspections([recordWithId, ...current]);

  return firestoreId;
}

/**
 * Fetches saved inspections from Firestore strictly scoped to the user's group (or all groups for Global Admin)
 * and merges with group-filtered local cache.
 */
export async function fetchLabelInspections(
  groupCtx?: LabelInspectionGroupContext
): Promise<SavedLabelInspection[]> {
  const currentUser = auth?.currentUser;
  const isGlobalAdmin =
    Boolean(groupCtx?.isSuperAdmin) ||
    (currentUser?.email || '').trim().toLowerCase() === '061albert@gmail.com';
  const myGroup = (groupCtx?.group || 'יזמים').trim();
  const myGroupId = groupCtx?.groupId || (myGroup === 'יזמים' ? 'group-entrepreneurs' : `group-${myGroup}`);

  const matchesMyGroup = (item: SavedLabelInspection): boolean => {
    if (isGlobalAdmin) return true;
    const itemGroup = (item.group || '').trim();
    const itemGroupId = (item.groupId || '').trim();
    if (itemGroupId || itemGroup) {
      return itemGroupId === myGroupId || itemGroup === myGroup;
    }
    return Boolean(currentUser && item.userId === currentUser.uid);
  };

  const localItems = getLocalInspections().filter(matchesMyGroup);
  const resultMap = new Map<string, SavedLabelInspection>();

  // Add group-filtered local items first
  localItems.forEach((item) => {
    if (item.id) resultMap.set(item.id, item);
  });

  // Fetch from Firestore (scoped by group for non-admins to match strict security rules)
  if (db && currentUser) {
    try {
      const mapDoc = (docSnap: any): SavedLabelInspection => {
        const data = docSnap.data() as any;
        return {
          id: docSnap.id,
          userId: data.userId,
          userEmail: data.userEmail,
          group: data.group || 'יזמים',
          groupId: data.groupId || 'group-entrepreneurs',
          productName: data.productName || 'תווית מזון',
          productNameEn: data.productNameEn || '',
          sourceLabelImage: data.sourceLabelImage || null,
          sourceFileName: data.sourceFileName || 'תווית מקור',
          inspectionResult: data.inspectionResult || {},
          status: data.status || 'valid',
          importerMode: Boolean(data.importerMode),
          version: data.version || data.inspectionResult?.version || 1,
          inspectorName: data.inspectorName || data.inspectionResult?.inspectorName || '',
          inspectorSignature: data.inspectorSignature || data.inspectionResult?.inspectorSignature || null,
          fieldNotes: data.fieldNotes || data.inspectionResult?.fieldNotes || {},
          createdAt: data.createdAt || new Date().toISOString(),
          updatedAt: data.updatedAt
        };
      };

      if (isGlobalAdmin) {
        const snapshot = await getDocs(query(collection(db, 'label_inspections'), orderBy('createdAt', 'desc')));
        snapshot.forEach((docSnap) => {
          const item = mapDoc(docSnap);
          resultMap.set(docSnap.id, item);
        });
      } else {
        const queries = [
          getDocs(query(collection(db, 'label_inspections'), where('groupId', '==', myGroupId))).catch(() => null),
          getDocs(query(collection(db, 'label_inspections'), where('group', '==', myGroup))).catch(() => null),
          getDocs(query(collection(db, 'label_inspections'), where('userId', '==', currentUser.uid))).catch(() => null)
        ];
        const snapshots = await Promise.all(queries);
        snapshots.forEach((snap) => {
          if (!snap) return;
          snap.forEach((docSnap) => {
            const raw = docSnap.data() as any;
            const rawGrp = (raw.group || '').trim();
            const rawGrpId = (raw.groupId || '').trim();
            // Strictly exclude docs explicitly belonging to another group
            if ((rawGrpId && rawGrpId !== myGroupId && rawGrp !== myGroup) || (rawGrp && rawGrp !== myGroup && rawGrpId !== myGroupId)) {
              return;
            }
            const item = mapDoc(docSnap);
            resultMap.set(docSnap.id, item);
          });
        });
      }
    } catch (err) {
      console.warn('Firestore fetchLabelInspections failed, using local cache:', err);
    }
  }

  // Deduplication & automatic cleanup (scoped PER GROUP so different groups never collide):
  const allList = Array.from(resultMap.values()).filter(matchesMyGroup);
  const deduplicatedList: SavedLabelInspection[] = [];
  const seenNames = new Map<string, SavedLabelInspection>();
  const duplicateIdsToDelete: string[] = [];

  // Sort: highest version first, then newest updatedAt/createdAt
  allList.sort((a, b) => {
    const verA = Number(a.version) || 1;
    const verB = Number(b.version) || 1;
    if (verB !== verA) return verB - verA;
    const timeA = new Date(a.updatedAt || a.createdAt).getTime();
    const timeB = new Date(b.updatedAt || b.createdAt).getTime();
    return timeB - timeA;
  });

  for (const item of allList) {
    const normName = (item.productName || '').trim().toLowerCase();
    if (!normName || normName === 'תווית מזון' || normName === 'תווית מקור') {
      deduplicatedList.push(item);
      continue;
    }

    const dedupKey = `${(item.group || 'יזמים').trim().toLowerCase()}::${normName}`;
    if (!seenNames.has(dedupKey)) {
      seenNames.set(dedupKey, item);
      deduplicatedList.push(item);
    } else {
      // Redundant duplicate card within the same group! Mark for deletion
      if (item.id) {
        duplicateIdsToDelete.push(item.id);
      }
    }
  }

  // Clean up duplicate documents from Firestore in the background
  if (db && duplicateIdsToDelete.length > 0) {
    console.log(`Cleaning up ${duplicateIdsToDelete.length} redundant duplicate inspection cards...`);
    duplicateIdsToDelete.forEach((dupId) => {
      deleteDoc(doc(db, 'label_inspections', dupId)).catch(() => {});
    });
  }

  // Update local cache with clean deduplicated list
  setLocalInspections(deduplicatedList);
  return deduplicatedList;
}

/**
 * Deletes a label inspection from Firestore and local cache
 */
export async function deleteLabelInspection(id: string): Promise<void> {
  // 1. Remove from local cache
  const localItems = getLocalInspections().filter((i) => i.id !== id);
  setLocalInspections(localItems);

  // 2. Remove from Firestore if online
  if (db && id) {
    try {
      await deleteDoc(doc(db, 'label_inspections', id));
      console.log('Deleted label inspection from Firestore:', id);
    } catch (err) {
      console.warn('Failed to delete label inspection from Firestore:', err);
    }
  }
}

/**
 * Updates an existing label inspection in Firestore and local cache
 */
export async function updateLabelInspection(
  id: string,
  updatedData: Partial<SavedLabelInspection>
): Promise<void> {
  const now = new Date().toISOString();

  // Compress image if provided as a new dataUrl
  let compressedImage: string | null | undefined = undefined;
  if (updatedData.sourceLabelImage !== undefined) {
    compressedImage = await compressImageForStorage(updatedData.sourceLabelImage);
  }

  // 1. Update local storage cache FIRST so user edits are always preserved locally
  const localList = getLocalInspections();
  const index = localList.findIndex((item) => item.id === id);
  if (index !== -1) {
    localList[index] = {
      ...localList[index],
      ...updatedData,
      sourceLabelImage: compressedImage !== undefined ? compressedImage : localList[index].sourceLabelImage,
      updatedAt: now
    };
    setLocalInspections(localList);
  } else {
    // If not in local list, add it
    const newEntry: SavedLabelInspection = {
      id,
      productName: updatedData.productName || 'תווית מזון',
      sourceLabelImage: compressedImage !== undefined ? compressedImage : (updatedData.sourceLabelImage || null),
      sourceFileName: updatedData.sourceFileName || 'תווית מקור',
      inspectionResult: updatedData.inspectionResult || {},
      status: updatedData.status || 'valid',
      importerMode: Boolean(updatedData.importerMode),
      version: updatedData.version || 1,
      inspectorName: updatedData.inspectorName || '',
      inspectorSignature: updatedData.inspectorSignature || null,
      fieldNotes: updatedData.fieldNotes || {},
      createdAt: updatedData.createdAt || now,
      updatedAt: now
    };
    setLocalInspections([newEntry, ...localList]);
  }

  // 2. Check network connectivity
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('אין חיבור לרשת (מצב לא מקוון). השינויים נשמרו במאגר המקומי בלבד.');
  }

  // 3. Update in Firestore if available
  if (db && id) {
    try {
      const docRef = doc(db, 'label_inspections', id);
      const payload: any = {
        ...updatedData,
        updatedAt: now
      };
      if (compressedImage !== undefined) {
        payload.sourceLabelImage = compressedImage;
      }
      await setDoc(docRef, payload, { merge: true });
      console.log('Updated label inspection in Firestore with ID:', id);
    } catch (err: any) {
      console.warn('Failed to update label inspection in Firestore:', err);
      throw new Error(err?.message || 'בעיית תקשורת בעת סנכרון עם הענן');
    }
  }
}

