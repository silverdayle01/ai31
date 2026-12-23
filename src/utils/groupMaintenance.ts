import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  updateDoc
} from 'firebase/firestore';
import { auth, db } from '../firebase';

export type MaintenanceModule =
  | 'cooking_factors'
  | 'food_additives'
  | 'additive_limits'
  | 'allergens_master'
  | 'allergen_keywords'
  | 'food_categories'
  | 'declarations';

export interface GroupMaintenanceRecord<T = Record<string, any>> {
  id: string;
  module: MaintenanceModule;
  group: string;
  groupId: string;
  overridesSystemId?: string | null;
  payload: T;
  createdByUid?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface MaintenanceGroupContext {
  isSuperAdmin: boolean;
  userGroup: string;
  userGroupId: string;
  /** For SuperAdmin: 'all' | 'system' | '<groupName>' */
  selectedGroupFilter?: string;
  groups?: { id: string; name: string }[];
}

export interface MergedMaintenanceMeta {
  _isGroupItem?: boolean;
  _groupMaintenanceId?: string;
  _groupName?: string;
  _groupId?: string;
  _overridesSystemId?: string | null;
}

const stripInternalMeta = <T extends Record<string, any>>(obj: T): Record<string, any> => {
  const out: Record<string, any> = {};
  Object.entries(obj || {}).forEach(([k, v]) => {
    if (
      k === 'id' ||
      k === '_isGroupItem' ||
      k === '_groupMaintenanceId' ||
      k === '_groupName' ||
      k === '_groupId' ||
      k === '_overridesSystemId' ||
      v === undefined
    ) {
      return;
    }
    out[k] = v;
  });
  return out;
};

/**
 * Merges baseline system maintenance items with group-scoped additions & overrides.
 * - Regular users / Group Admins receive ONLY system baseline + their own group's records.
 * - SuperAdmin can filter by 'all' (system + all groups), 'system' (system only), or a specific group name.
 */
export function mergeMaintenanceItems<T extends { id?: string }>(
  systemItems: T[],
  groupRecords: GroupMaintenanceRecord<any>[],
  module: MaintenanceModule,
  options: {
    isSuperAdmin: boolean;
    selectedGroupFilter?: string;
    userGroup?: string;
    userGroupId?: string;
  }
): (T & MergedMaintenanceMeta)[] {
  const moduleRecords = (groupRecords || []).filter((r) => r.module === module);
  const filter = options.isSuperAdmin ? (options.selectedGroupFilter || 'all') : (options.userGroup || 'יזמים');

  if (options.isSuperAdmin && filter === 'system') {
    return systemItems.map((item) => ({ ...item, _isGroupItem: false }));
  }

  const relevantRecords = options.isSuperAdmin
    ? (filter === 'all'
        ? moduleRecords
        : moduleRecords.filter((r) => r.group === filter || r.groupId === filter))
    : moduleRecords.filter(
        (r) =>
          (options.userGroupId && r.groupId === options.userGroupId) ||
          (options.userGroup && r.group === options.userGroup)
      );

  // When viewing a specific group (regular user or SuperAdmin filtered to one group),
  // a group override replaces the matching system item cleanly without duplicates.
  const isSingleGroupView = !options.isSuperAdmin || (filter !== 'all' && filter !== 'system');
  const overriddenSystemIds = new Set<string>();
  if (isSingleGroupView) {
    relevantRecords.forEach((rec) => {
      if (rec.overridesSystemId) {
        overriddenSystemIds.add(rec.overridesSystemId);
      }
    });
  }

  const baseList: (T & MergedMaintenanceMeta)[] = systemItems
    .filter((item) => !(item.id && overriddenSystemIds.has(item.id)))
    .map((item) => ({
      ...item,
      _isGroupItem: false
    }));

  const groupAdditions: (T & MergedMaintenanceMeta)[] = relevantRecords.map((rec) => ({
    ...(rec.payload || {}),
    id: rec.overridesSystemId && isSingleGroupView ? rec.overridesSystemId : `gm_${rec.id}`,
    _isGroupItem: true,
    _groupMaintenanceId: rec.id,
    _groupName: rec.group,
    _groupId: rec.groupId,
    _overridesSystemId: rec.overridesSystemId || null
  }));

  return [...baseList, ...groupAdditions];
}

/**
 * Resolves the target group for saving a group-scoped maintenance record.
 * Returns null if the save should target the global system collection (SuperAdmin in 'all'/'system' mode).
 */
export function resolveTargetMaintenanceGroup(
  ctx?: MaintenanceGroupContext,
  existingItem?: MergedMaintenanceMeta | null
): { group: string; groupId: string } | null {
  if (!ctx) return null;

  // Editing an existing group maintenance item always stays in that item's group
  if (existingItem?._groupMaintenanceId && existingItem._groupName) {
    return {
      group: existingItem._groupName,
      groupId: existingItem._groupId || `group-${existingItem._groupName}`
    };
  }

  if (ctx.isSuperAdmin) {
    const sel = ctx.selectedGroupFilter || 'all';
    if (sel === 'all' || sel === 'system') {
      return null; // Global system record
    }
    const matched = ctx.groups?.find((g) => g.name === sel || g.id === sel);
    return {
      group: matched?.name || sel,
      groupId: matched?.id || (sel === 'יזמים' ? 'group-entrepreneurs' : `group-${sel}`)
    };
  }

  // Non-SuperAdmin ALWAYS writes strictly into their own group
  return {
    group: ctx.userGroup || 'יזמים',
    groupId: ctx.userGroupId || 'group-entrepreneurs'
  };
}

/**
 * Saves (creates or updates) a maintenance item either in the global system collection (SuperAdmin)
 * or in the strictly group-isolated `group_maintenance` collection.
 */
export async function saveMaintenanceRecord(
  module: MaintenanceModule,
  payload: Record<string, any>,
  existingItem: ({ id?: string } & MergedMaintenanceMeta) | null | undefined,
  ctx?: MaintenanceGroupContext
): Promise<string> {
  const cleanPayload = stripInternalMeta(payload);
  const targetGroup = resolveTargetMaintenanceGroup(ctx, existingItem);

  if (!targetGroup) {
    // Global Admin operating on system baseline collection
    if (existingItem?.id && !existingItem._groupMaintenanceId) {
      await updateDoc(doc(db, module, existingItem.id), {
        ...cleanPayload,
        updated_at: serverTimestamp()
      });
      return existingItem.id;
    }
    const docRef = await addDoc(collection(db, module), {
      ...cleanPayload,
      created_at: serverTimestamp()
    });
    return docRef.id;
  }

  // Group-scoped record in `group_maintenance`
  if (existingItem?._groupMaintenanceId) {
    await updateDoc(doc(db, 'group_maintenance', existingItem._groupMaintenanceId), {
      payload: cleanPayload,
      group: targetGroup.group,
      groupId: targetGroup.groupId,
      updatedAt: serverTimestamp()
    });
    return existingItem._groupMaintenanceId;
  }

  const overridesSystemId =
    existingItem?.id && !existingItem._groupMaintenanceId && !existingItem.id.startsWith('gm_')
      ? existingItem.id
      : null;

  const docRef = await addDoc(collection(db, 'group_maintenance'), {
    module,
    group: targetGroup.group,
    groupId: targetGroup.groupId,
    overridesSystemId,
    payload: cleanPayload,
    createdByUid: auth.currentUser?.uid || '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  return docRef.id;
}

/**
 * Deletes a maintenance item safely:
 * - Group-scoped items delete from `group_maintenance`.
 * - System items can only be deleted by SuperAdmin; regular users receive a clear error.
 */
export async function deleteMaintenanceRecord(
  module: MaintenanceModule,
  item: ({ id?: string } & MergedMaintenanceMeta) | null | undefined,
  ctx?: MaintenanceGroupContext
): Promise<void> {
  if (!item) return;

  if (item._groupMaintenanceId) {
    await deleteDoc(doc(db, 'group_maintenance', item._groupMaintenanceId));
    return;
  }

  if (ctx && !ctx.isSuperAdmin) {
    throw new Error('לא ניתן למחוק נתון מערכת בסיסי. ניתן למחוק רק נתונים שנוספו בקבוצה שלך.');
  }

  if (item.id) {
    await deleteDoc(doc(db, module, item.id));
  }
}
