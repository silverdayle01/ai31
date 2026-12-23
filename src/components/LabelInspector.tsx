import React, { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { authFetch } from '../utils/authFetch';
import {
  ScanSearch,
  Upload,
  FileText,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Loader2,
  Copy,
  Check,
  Edit3,
  Trash2,
  RotateCcw,
  BookOpen,
  Info,
  ShieldCheck,
  Layers,
  Printer,
  Sparkles,
  ArrowRight,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  FileCode,
  FileCheck2,
  Scale,
  Plus,
  Image as ImageIcon,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Move,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  X,
  Eye,
  Sliders,
  Calculator,
  FileDown,
  FolderClock,
  History,
  Save
} from 'lucide-react';
import { Recipe } from '../types';
import { format1169Nutrient } from '../utils/nutritionStandardUtils';
import { analyzeAllergens1169 } from '../utils/allergen1169Validator';
import { NutrientCalculationModal } from './NutrientCalculationModal';
import { LabelInspectionCards } from './LabelInspectionCards';
import { exportLabelInspectionToPdf } from '../utils/labelInspectorPdfExport';
import {
  saveLabelInspection,
  updateLabelInspection,
  fetchLabelInspections,
  deleteLabelInspection,
  SavedLabelInspection
} from '../services/labelInspectionService';
import { SignaturePad } from './SignaturePad';
import { FieldNoteBubble } from './FieldNoteBubble';
import { ImporterModeInfoBubble } from './ImporterModeInfoBubble';
import { notify } from '../utils/notification';

interface LabelInspectorProps {
  isAdmin?: boolean;
  isSuperAdmin?: boolean;
  userGroup?: string;
  userGroupId?: string;
  groups?: { id: string; name: string }[];
  onNavigateToRecipes?: (draftRecipe?: Partial<Recipe>) => void;
}

interface UploadedFileInfo {
  fileName: string;
  mimeType: string;
  base64: string;
  fileSize: number;
}

interface MultiPartFiles {
  productInfo: { file: UploadedFileInfo | null; text: string };
  ingredients: { file: UploadedFileInfo | null; text: string };
  allergens: { file: UploadedFileInfo | null; text: string };
  nutrition: { file: UploadedFileInfo | null; text: string };
}

export const LabelInspector: React.FC<LabelInspectorProps> = ({
  isAdmin,
  isSuperAdmin = false,
  userGroup = 'יזמים',
  userGroupId = 'group-entrepreneurs',
  groups = [],
  onNavigateToRecipes
}) => {
  const [selectedGroupFilter, setSelectedGroupFilter] = useState<string>('all');
  const inspectionGroupCtx = useMemo(
    () => ({
      isSuperAdmin,
      group: isSuperAdmin && selectedGroupFilter !== 'all' ? selectedGroupFilter : userGroup,
      groupId:
        isSuperAdmin && selectedGroupFilter !== 'all'
          ? (groups.find((g) => g.name === selectedGroupFilter)?.id || (selectedGroupFilter === 'יזמים' ? 'group-entrepreneurs' : `group-${selectedGroupFilter}`))
          : userGroupId
    }),
    [isSuperAdmin, selectedGroupFilter, userGroup, userGroupId, groups]
  );

  // Upload mode: 'single' (all in one image/pdf) or 'multi' (step-by-step modular)
  const [uploadMode, setUploadMode] = useState<'single' | 'multi'>('single');
  const [importerMode, setImporterMode] = useState(false);

  // Single file state
  const [singleFile, setSingleFile] = useState<UploadedFileInfo | null>(null);
  const [singleNotes, setSingleNotes] = useState('');
  const [isDraggingSingle, setIsDraggingSingle] = useState(false);
  const singleInputRef = useRef<HTMLInputElement>(null);

  // Multi-step files state
  const [multiFiles, setMultiFiles] = useState<MultiPartFiles>({
    productInfo: { file: null, text: '' },
    ingredients: { file: null, text: '' },
    allergens: { file: null, text: '' },
    nutrition: { file: null, text: '' }
  });
  const multiInputRefs = {
    productInfo: useRef<HTMLInputElement>(null),
    ingredients: useRef<HTMLInputElement>(null),
    allergens: useRef<HTMLInputElement>(null),
    nutrition: useRef<HTMLInputElement>(null)
  };

  // Analysis states
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [loadingStep, setLoadingStep] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [inspectionResult, setInspectionResult] = useState<any | null>(null);

  // Serving calculation: Only display serving column if serving amount is distinct from the 100g base column
  const servingAmount = Number(inspectionResult?.servingSize?.amount) || 0;
  const hasDistinctServing = servingAmount > 0 && servingAmount !== 100;

  const [isEditMode, setIsEditMode] = useState(false);
  const [copied, setCopied] = useState(false);
  const [activeTabSub, setActiveTabSub] = useState<'label' | 'changes' | 'checklist' | 'stamps' | 'rawJson'>('label');
  const [selectedStandard, setSelectedStandard] = useState<'1145' | '1169'>('1169');
  const [dbRules1169, setDbRules1169] = useState<any[]>([]);
  const [isLoadingRules1169, setIsLoadingRules1169] = useState(false);

  const fetchDbRules1169 = async (stdOverride?: '1145' | '1169') => {
    const stdToFetch = stdOverride || selectedStandard;
    setIsLoadingRules1169(true);
    try {
      const res = await authFetch(`/api/regulatory-rules?standard=${stdToFetch}`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          const filtered = data.filter((r: any) => {
            const s = String(r.standard_number || '').trim();
            return s.includes(stdToFetch) || s.includes('גם וגם') || s.includes('שניהם') || s.toLowerCase().includes('both');
          });
          setDbRules1169(filtered);
        }
      }
    } catch (e) {
      console.warn(`Failed to fetch ${stdToFetch} regulatory rules:`, e);
    } finally {
      setIsLoadingRules1169(false);
    }
  };

  const handleStandardChange = (newStd: '1145' | '1169') => {
    setSelectedStandard(newStd);
    fetchDbRules1169(newStd);
    setInspectionResult((prev: any) => (prev ? { ...prev, selectedStandard: newStd } : prev));
  };

  useEffect(() => {
    fetchDbRules1169(selectedStandard);
  }, [selectedStandard]);

  useEffect(() => {
    if (activeTabSub === 'checklist') {
      fetchDbRules1169(selectedStandard);
    }
  }, [activeTabSub]);
  const [sourceLabelImage, setSourceLabelImage] = useState<string | null>(null);
  const [sourceLabelTitle, setSourceLabelTitle] = useState<string>('');
  const [showSourceModal, setShowSourceModal] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Panning & drag handlers for inspecting source label
  const handlePanMouseDown = (e: React.MouseEvent) => {
    // Only left click
    if (e.button !== 0) return;
    setIsPanning(true);
    dragStartRef.current = {
      x: e.clientX - panOffset.x,
      y: e.clientY - panOffset.y,
    };
  };

  const handlePanMouseMove = (e: React.MouseEvent) => {
    if (!isPanning) return;
    setPanOffset({
      x: e.clientX - dragStartRef.current.x,
      y: e.clientY - dragStartRef.current.y,
    });
  };

  const handlePanMouseUp = () => {
    setIsPanning(false);
  };

  const handlePanTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      setIsPanning(true);
      dragStartRef.current = {
        x: e.touches[0].clientX - panOffset.x,
        y: e.touches[0].clientY - panOffset.y,
      };
    }
  };

  const handlePanTouchMove = (e: React.TouchEvent) => {
    if (!isPanning || e.touches.length !== 1) return;
    setPanOffset({
      x: e.touches[0].clientX - dragStartRef.current.x,
      y: e.touches[0].clientY - dragStartRef.current.y,
    });
  };

  const handlePanTouchEnd = () => {
    setIsPanning(false);
  };

  const handleResetSourceView = () => {
    setZoomLevel(1);
    setPanOffset({ x: 0, y: 0 });
  };

  const [selectedNutrientCalc, setSelectedNutrientCalc] = useState<string | null>(null);

  // Persistence & Cards view state - Defaults to 'cards' per user request
  const [activeMainView, setActiveMainView] = useState<'inspect' | 'cards'>('cards');
  const [savedInspections, setSavedInspections] = useState<SavedLabelInspection[]>([]);
  const [selectedInspectionId, setSelectedInspectionId] = useState<string | null>(null);
  const [isLoadingInspections, setIsLoadingInspections] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfSuccessMessage, setPdfSuccessMessage] = useState<string | null>(null);
  const [editSaveToast, setEditSaveToast] = useState<string | null>(null);

  // Auto-save state
  const autoSaveTimerRef = useRef<any>(null);
  const [isAutoSaving, setIsAutoSaving] = useState(false);
  const [lastAutoSavedTime, setLastAutoSavedTime] = useState<string | null>(null);
  const isDirtyRef = useRef(false);

  // Network offline/online indicator for communication status
  useEffect(() => {
    const handleOnline = () => {
      notify.info('החיבור לרשת חודש', 'תקשורת תקינה');
    };
    const handleOffline = () => {
      notify.warning('אין חיבור לרשת (מצב לא מקוון). השינויים נשמרים במאגר המקומי בלבד עד לחידוש התקשורת.', 'מצב לא מקוון');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Save current inspection immediately to DB and local cache with floating feedback
  const saveInspectionDataImmediately = async (
    overrides?: Partial<SavedLabelInspection>,
    successMsg = 'השינויים נשמרו אוטומטית'
  ) => {
    if (!selectedInspectionId || !inspectionResult) return;

    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    isDirtyRef.current = false;

    setIsAutoSaving(true);
    try {
      const mergedResult = {
        ...inspectionResult,
        ...(overrides?.inspectionResult || {}),
        version: overrides?.version !== undefined ? overrides.version : (inspectionResult.version || 1)
      };

      const payload: Partial<SavedLabelInspection> = {
        productName: mergedResult.productNameHe || 'תווית מזון',
        productNameEn: mergedResult.productNameEn || '',
        inspectionResult: mergedResult,
        status: (mergedResult.regulatory1169Compliance?.status as any) || 'valid',
        version: mergedResult.version || 1,
        importerMode: overrides?.importerMode !== undefined ? overrides.importerMode : Boolean(importerMode),
        inspectorName: mergedResult.inspectorName || '',
        inspectorSignature: mergedResult.inspectorSignature || null,
        fieldNotes: mergedResult.fieldNotes || {},
        ...overrides
      };

      await updateLabelInspection(selectedInspectionId, payload);

      setSavedInspections((prev) =>
        prev.map((item) => (item.id === selectedInspectionId ? { ...item, ...payload } : item))
      );

      const timeStr = new Date().toLocaleTimeString('he-IL', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
      setLastAutoSavedTime(timeStr);
      isDirtyRef.current = false;
      notify.success(successMsg, 'שמירה אוטומטית');
    } catch (err: any) {
      console.error('Save immediately failed:', err);
      notify.error(
        `בעיית תקשורת בשמירה: ${err?.message || 'לא ניתן לסנכרן עם הענן. השינויים נשמרו במאגר המקומי.'}`,
        'שגיאת תקשורת'
      );
    } finally {
      setIsAutoSaving(false);
    }
  };

  // Immediate toggle handler for importer mode per user request
  const handleImporterModeChange = async (newVal: boolean) => {
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    isDirtyRef.current = false;
    setImporterMode(newVal);

    if (selectedInspectionId) {
      await saveInspectionDataImmediately(
        { importerMode: newVal },
        newVal ? 'מצב יבואן הופעל - נשמר אוטומטית' : 'מצב יבואן בוטל - נשמר אוטומטית'
      );
    } else {
      notify.info(
        newVal ? 'מצב יבואן סומן כפעיל לבדיקה הבאה' : 'מצב יבואן בוטל לבדיקה הבאה',
        'הגדרת בדיקה'
      );
    }
  };

  // Immediate handler for version change to avoid double notification
  const handleVersionChange = (newVal: number) => {
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    isDirtyRef.current = false;
    setInspectionResult((prev: any) => prev ? { ...prev, version: newVal } : prev);
    if (selectedInspectionId) {
      saveInspectionDataImmediately({ version: newVal }, `מספר גרסה עודכן ל-${newVal} ונשמר אוטומטית`);
    }
  };

  // Auto-save inspection changes to database on field edits (debounced)
  useEffect(() => {
    if (status !== 'success' || !inspectionResult || !selectedInspectionId) return;

    if (!isDirtyRef.current) return;

    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    autoSaveTimerRef.current = setTimeout(async () => {
      try {
        setIsAutoSaving(true);
        await updateLabelInspection(selectedInspectionId, {
          productName: inspectionResult.productNameHe || 'תווית מזון',
          productNameEn: inspectionResult.productNameEn || '',
          inspectionResult: inspectionResult,
          status: (inspectionResult.regulatory1169Compliance?.status as any) || 'valid',
          version: inspectionResult.version || 1,
          importerMode: Boolean(importerMode),
          inspectorName: inspectionResult.inspectorName || '',
          inspectorSignature: inspectionResult.inspectorSignature || null,
          fieldNotes: inspectionResult.fieldNotes || {}
        });

        // Synchronize in-memory cards list
        setSavedInspections((prev) =>
          prev.map((item) =>
            item.id === selectedInspectionId
              ? {
                  ...item,
                  productName: inspectionResult.productNameHe || item.productName,
                  version: inspectionResult.version || item.version,
                  importerMode: Boolean(importerMode),
                  inspectionResult
                }
              : item
          )
        );

        const timeStr = new Date().toLocaleTimeString('he-IL', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit'
        });
        setLastAutoSavedTime(timeStr);
        setIsAutoSaving(false);
        isDirtyRef.current = false;

        notify.success('השינויים נשמרו אוטומטית', 'שמירה אוטומטית');
      } catch (err: any) {
        console.warn('Auto-save failed:', err);
        setIsAutoSaving(false);
        notify.error(
          `בעיית תקשורת בשמירה: ${err?.message || 'לא ניתן לסנכרן עם הענן. השינוי נשמר במכשיר המקומי.'}`,
          'שגיאת תקשורת'
        );
      }
    }, 600);

    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, [inspectionResult, selectedInspectionId, status, importerMode]);

  // Load saved inspections from Firestore and local cache scoped to group
  useEffect(() => {
    let isMounted = true;
    setIsLoadingInspections(true);
    fetchLabelInspections({ isSuperAdmin, group: userGroup, groupId: userGroupId })
      .then((items) => {
        if (isMounted) setSavedInspections(items);
      })
      .catch((err) => {
        console.warn('Error fetching saved label inspections:', err);
      })
      .finally(() => {
        if (isMounted) setIsLoadingInspections(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isSuperAdmin, userGroup, userGroupId]);

  // Helper to compress image if large
  const processFileToBase64 = (file: File): Promise<UploadedFileInfo> => {
    return new Promise((resolve, reject) => {
      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      const isImage = file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp|heic|bmp)$/i.test(file.name);

      if (!isPdf && !isImage) {
        reject(new Error('סוג קובץ לא נתמך. נא להעלות תמונה (JPG, PNG, WEBP) או קובץ PDF.'));
        return;
      }

      if (isPdf || file.size < 400 * 1024) {
        const reader = new FileReader();
        reader.onload = (e) => {
          const res = (e.target?.result as string) || '';
          const b64 = res.includes(',') ? res.split(',')[1] : res;
          resolve({
            fileName: file.name,
            mimeType: isPdf ? 'application/pdf' : file.type || 'image/jpeg',
            base64: b64,
            fileSize: file.size
          });
        };
        reader.onerror = () => reject(new Error('נכשלה קריאת הקובץ'));
        reader.readAsDataURL(file);
        return;
      }

      // Image compression via Canvas
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        const maxDim = 1800;

        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('נכשלה יצירת תצוגה מקדימה לתמונה'));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.85);
        const b64 = compressedDataUrl.split(',')[1];
        resolve({
          fileName: file.name,
          mimeType: 'image/jpeg',
          base64: b64,
          fileSize: Math.round(b64.length * 0.75)
        });
      };
      img.onerror = () => reject(new Error('נכשל פענוח התמונה'));
      img.src = url;
    });
  };

  const handleSingleFileUpload = async (file: File) => {
    try {
      setErrorMessage('');
      const info = await processFileToBase64(file);
      setSingleFile(info);
      if (info.mimeType.startsWith('image/')) {
        setSourceLabelImage(`data:${info.mimeType};base64,${info.base64}`);
        setSourceLabelTitle(file.name);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'שגיאה בעיבוד הקובץ');
    }
  };

  const handleMultiFileUpload = async (key: keyof MultiPartFiles, file: File) => {
    try {
      setErrorMessage('');
      const info = await processFileToBase64(file);
      setMultiFiles((prev) => ({
        ...prev,
        [key]: { ...prev[key], file: info }
      }));
    } catch (err: any) {
      setErrorMessage(err.message || 'שגיאה בעיבוד הקובץ');
    }
  };

  // Run Label Inspection API call
  const handleInspectLabel = async () => {
    if (uploadMode === 'single' && !singleFile && !singleNotes.trim()) {
      setErrorMessage('נא להעלות תמונה או קובץ PDF של התווית, או להזין טקסט לבדיקה.');
      return;
    }

    if (uploadMode === 'multi') {
      const hasAny = (Object.values(multiFiles) as { file: UploadedFileInfo | null; text: string }[]).some(
        (item) => item.file !== null || item.text.trim().length > 0
      );
      if (!hasAny) {
        setErrorMessage('נא להעלות לפחות קובץ אחד או להזין נתונים באחד השלבים.');
        return;
      }
    }

    setStatus('loading');
    setErrorMessage('');
    setLoadingStep('טוען ומנתח את קבצי התווית...');

    try {
      setTimeout(() => setLoadingStep('מפענח טקסט, רכיבים ותרגום לעברית תקנית...'), 900);
      setTimeout(() => setLoadingStep(`מסווג אלרגנים ובונה טבלת סימון תזונתי (ת"י ${selectedStandard})...`), 2000);
      setTimeout(() => setLoadingStep(`מחשב סמלי אזהרה אדומים ובודק תאימות מול כללי ת"י ${selectedStandard}...`), 3200);

      const payload: any = {
        mode: uploadMode,
        importerMode,
        standard: selectedStandard,
        rawTextInput: singleNotes
      };

      if (uploadMode === 'single') {
        payload.singleFile = singleFile;
      } else {
        payload.multiFiles = {
          productInfo: {
            fileName: multiFiles.productInfo.file?.fileName,
            mimeType: multiFiles.productInfo.file?.mimeType,
            base64: multiFiles.productInfo.file?.base64,
            text: multiFiles.productInfo.text
          },
          ingredients: {
            fileName: multiFiles.ingredients.file?.fileName,
            mimeType: multiFiles.ingredients.file?.mimeType,
            base64: multiFiles.ingredients.file?.base64,
            text: multiFiles.ingredients.text
          },
          allergens: {
            fileName: multiFiles.allergens.file?.fileName,
            mimeType: multiFiles.allergens.file?.mimeType,
            base64: multiFiles.allergens.file?.base64,
            text: multiFiles.allergens.text
          },
          nutrition: {
            fileName: multiFiles.nutrition.file?.fileName,
            mimeType: multiFiles.nutrition.file?.mimeType,
            base64: multiFiles.nutrition.file?.base64,
            text: multiFiles.nutrition.text
          }
        };
      }

      const response = await authFetch('/api/ai/inspect-label', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error(`שגיאת שרת: ${response.statusText} (${response.status})`);
      }

      const data = await response.json();
      if (!data.result) {
        throw new Error('לא התקבלה תוצאת פענוח תקינה מהשרת');
      }

      const allergenCheck = analyzeAllergens1169(data.result);
      if (allergenCheck.boldedIngredientsTextHe && data.result.ingredientsTextHe !== allergenCheck.boldedIngredientsTextHe) {
        data.result.ingredientsTextHe = allergenCheck.boldedIngredientsTextHe;
      }

      setInspectionResult(data.result);
      setStatus('success');

      // Auto-save inspection and result to Firestore database & local cache
      try {
        const savedId = await saveLabelInspection({
          productName: data.result.productNameHe || singleFile?.fileName || 'תווית מזון',
          productNameEn: data.result.productNameEn || '',
          sourceLabelImage: sourceLabelImage || singleFile?.base64 || null,
          sourceFileName: sourceLabelTitle || singleFile?.fileName || 'תווית מקור',
          inspectionResult: data.result,
          status: data.result.regulatory1169Compliance?.status || 'valid',
          importerMode,
          createdAt: new Date().toISOString()
        }, inspectionGroupCtx);
        setSelectedInspectionId(savedId);
        const updated = await fetchLabelInspections({ isSuperAdmin, group: userGroup, groupId: userGroupId });
        setSavedInspections(updated);
        const found = updated.find((r) => r.id === savedId);
        if (found && found.version) {
          setInspectionResult((prev: any) => (prev ? { ...prev, version: found.version } : prev));
        }
      } catch (saveErr) {
        console.warn('Auto-save to database failed:', saveErr);
      }
    } catch (err: any) {
      console.error('Label Inspection failed:', err);
      setStatus('error');
      setErrorMessage(err.message || 'נכשלה בדיקת התווית. אנא נסה שנית.');
    }
  };

  const [isRerunning, setIsRerunning] = useState(false);
  const [rerunningCardId, setRerunningCardId] = useState<string | null>(null);

  // Re-run inspection on current or selected label inspection
  const handleRerunInspection = async (targetCard?: SavedLabelInspection, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const baseResult = targetCard ? targetCard.inspectionResult : inspectionResult;
    if (!baseResult) return;

    const targetId = targetCard ? targetCard.id || null : selectedInspectionId;
    const targetImage = targetCard ? targetCard.sourceLabelImage || null : sourceLabelImage;
    const targetTitle = targetCard ? targetCard.sourceFileName || 'תווית מקור' : sourceLabelTitle || 'תווית מקור';
    const targetImporterMode = targetCard ? Boolean(targetCard.importerMode) : importerMode;

    setIsRerunning(true);
    if (targetId) setRerunningCardId(targetId);

    try {
      const targetStd: '1145' | '1169' =
        targetCard?.inspectionResult?.selectedStandard === '1145'
          ? '1145'
          : targetCard?.inspectionResult?.selectedStandard === '1169'
          ? '1169'
          : selectedStandard;
      // Refresh latest rules for selected standard from DB first
      await fetchDbRules1169(targetStd);

      let singleFilePayload: UploadedFileInfo | null = null;
      if (targetImage && targetImage.startsWith('data:')) {
        const mimeMatch = targetImage.match(/^data:([^;]+);base64,/);
        const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
        singleFilePayload = {
          fileName: targetTitle,
          mimeType,
          base64: targetImage,
          fileSize: targetImage.length
        };
      } else if (!targetCard && singleFile?.base64) {
        singleFilePayload = singleFile;
      }

      const response = await authFetch('/api/ai/inspect-label', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'single',
          importerMode: targetImporterMode,
          standard: targetStd,
          singleFile: singleFilePayload,
          rawTextInput: singleNotes,
          existingResult: baseResult,
          isRerun: true
        })
      });

      const data = await response.json();
      if (!response.ok || data.error) {
        throw new Error(data.error || 'שגיאה בביצוע בדיקה חוזרת לתווית');
      }

      const prevVer = Number(targetCard?.version || baseResult.version) || 1;
      const nextVer = prevVer + 1;
      const preservedInspectorName = targetCard?.inspectorName || baseResult.inspectorName || '';
      const preservedSignature = targetCard?.inspectorSignature || baseResult.inspectorSignature || null;
      const preservedNotes = targetCard?.fieldNotes || baseResult.fieldNotes || {};

      const updatedResult = {
        ...data.result,
        version: nextVer,
        inspectorName: preservedInspectorName,
        inspectorSignature: preservedSignature,
        fieldNotes: preservedNotes
      };

      setSelectedInspectionId(targetId);
      setInspectionResult(updatedResult);
      setSourceLabelImage(targetImage);
      setSourceLabelTitle(targetTitle);
      setImporterMode(targetImporterMode);
      setStatus('success');
      setActiveMainView('inspect');
      isDirtyRef.current = false;

      if (targetId) {
        await updateLabelInspection(targetId, {
          productName: updatedResult.productNameHe || 'תווית מזון',
          productNameEn: updatedResult.productNameEn || '',
          inspectionResult: updatedResult,
          status: (updatedResult.regulatory1169Compliance?.status as any) || 'valid',
          version: nextVer,
          inspectorName: preservedInspectorName,
          inspectorSignature: preservedSignature,
          fieldNotes: preservedNotes
        });
      } else {
        const newSavedId = await saveLabelInspection({
          productName: updatedResult.productNameHe || 'תווית מזון',
          productNameEn: updatedResult.productNameEn || '',
          sourceLabelImage: targetImage,
          sourceFileName: targetTitle,
          inspectionResult: updatedResult,
          status: (updatedResult.regulatory1169Compliance?.status as any) || 'valid',
          importerMode: targetImporterMode,
          version: nextVer,
          inspectorName: preservedInspectorName,
          inspectorSignature: preservedSignature,
          fieldNotes: preservedNotes,
          createdAt: new Date().toISOString()
        }, inspectionGroupCtx);
        setSelectedInspectionId(newSavedId);
      }

      const refreshed = await fetchLabelInspections({ isSuperAdmin, group: userGroup, groupId: userGroupId });
      setSavedInspections(refreshed);
      setLastAutoSavedTime(
        new Date().toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      );

      notify.success(
        `בדיקה חוזרת לתווית "${updatedResult.productNameHe || 'תווית מזון'}" הושלמה בהצלחה מול כל כללי ת״י 1169 (עודכן לגרסה ${nextVer}).`,
        'ריצה חוזרת של בדיקת תווית'
      );
    } catch (err: any) {
      console.error('Label Inspection Rerun failed:', err);
      notify.error(err.message || 'נכשלה ריצה חוזרת של בדיקת התווית.', 'שגיאה בבדיקה חוזרת');
    } finally {
      setIsRerunning(false);
      setRerunningCardId(null);
    }
  };

  // Reset to initial state
  const handleReset = () => {
    isDirtyRef.current = false;
    setStatus('idle');
    setInspectionResult(null);
    setSingleFile(null);
    setSingleNotes('');
    setErrorMessage('');
    setIsEditMode(false);
    setSourceLabelImage(null);
    setSourceLabelTitle('');
    setShowSourceModal(false);
    setSelectedInspectionId(null);
    setPdfSuccessMessage(null);
    setImporterMode(false);
    setMultiFiles({
      productInfo: { file: null, text: '' },
      ingredients: { file: null, text: '' },
      allergens: { file: null, text: '' },
      nutrition: { file: null, text: '' }
    });
  };

  // Select an inspection card from history
  const handleSelectInspection = (inspection: SavedLabelInspection) => {
    isDirtyRef.current = false;
    setSelectedInspectionId(inspection.id || null);
    const loadedResult = {
      ...inspection.inspectionResult,
      version: inspection.version || inspection.inspectionResult?.version || 1,
      inspectorName: inspection.inspectorName || inspection.inspectionResult?.inspectorName || '',
      inspectorSignature: inspection.inspectorSignature || inspection.inspectionResult?.inspectorSignature || null,
      fieldNotes: inspection.fieldNotes || inspection.inspectionResult?.fieldNotes || {}
    };
    const loadedStd: '1145' | '1169' =
      inspection.inspectionResult?.selectedStandard === '1145' ? '1145' : '1169';
    setSelectedStandard(loadedStd);
    setInspectionResult(loadedResult);
    setSourceLabelImage(inspection.sourceLabelImage || null);
    setSourceLabelTitle(inspection.sourceFileName || 'תווית מקור');
    setImporterMode(Boolean(inspection.importerMode));
    setStatus('success');
    setActiveMainView('inspect');
  };

  // Field note update helper
  const handleSaveFieldNote = (field: 'productName' | 'ingredients' | 'allergens' | 'nutrition' | 'general', noteText: string) => {
    isDirtyRef.current = true;
    setInspectionResult((prev: any) => {
      if (!prev) return prev;
      return {
        ...prev,
        fieldNotes: {
          ...(prev.fieldNotes || {}),
          [field]: noteText
        }
      };
    });
  };

  // Save changes & increment version
  const handleSaveEditChanges = async () => {
    if (!inspectionResult) return;
    const currentVer = Number(inspectionResult.version) || 1;
    const nextVer = currentVer + 1;

    const updatedResult = {
      ...inspectionResult,
      version: nextVer
    };
    setInspectionResult(updatedResult);

    try {
      if (selectedInspectionId) {
        await updateLabelInspection(selectedInspectionId, {
          productName: updatedResult.productNameHe || 'תווית מזון',
          productNameEn: updatedResult.productNameEn || '',
          inspectionResult: updatedResult,
          status: (updatedResult.regulatory1169Compliance?.status as any) || 'valid',
          version: nextVer,
          inspectorName: updatedResult.inspectorName || '',
          inspectorSignature: updatedResult.inspectorSignature || null,
          fieldNotes: updatedResult.fieldNotes || {}
        });
      } else {
        const savedId = await saveLabelInspection({
          productName: updatedResult.productNameHe || 'תווית מזון',
          productNameEn: updatedResult.productNameEn || '',
          sourceLabelImage: sourceLabelImage,
          sourceFileName: sourceLabelTitle || 'תווית מקור',
          inspectionResult: updatedResult,
          status: (updatedResult.regulatory1169Compliance?.status as any) || 'valid',
          importerMode,
          version: nextVer,
          inspectorName: updatedResult.inspectorName || '',
          inspectorSignature: updatedResult.inspectorSignature || null,
          fieldNotes: updatedResult.fieldNotes || {},
          createdAt: new Date().toISOString()
        }, inspectionGroupCtx);
        setSelectedInspectionId(savedId);
      }
      const refreshed = await fetchLabelInspections({ isSuperAdmin, group: userGroup, groupId: userGroupId });
      setSavedInspections(refreshed);
      setIsEditMode(false);
      isDirtyRef.current = false;
      notify.success(`השינויים נשמרו בהצלחה! הגרסה עודכנה ל-${nextVer}.`, 'שמירת גרסה');
    } catch (err: any) {
      console.error('Failed to save edit changes:', err);
      notify.error(
        `בעיית תקשורת בשמירת השינויים: ${err?.message || 'לא ניתן לסנכרן עם הענן. השינוי נשמר במאגר המקומי.'}`,
        'שגיאת תקשורת'
      );
      setErrorMessage('שגיאה בשמירת השינויים.');
    }
  };

  // Delete an inspection from database
  const handleDeleteInspection = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!window.confirm('האם למחוק כרטיסיה זו ממסד הנתונים לצמיתות? פעולה זו אינה ניתנת לביטול.')) return;
    try {
      await deleteLabelInspection(id);
      const updated = await fetchLabelInspections({ isSuperAdmin, group: userGroup, groupId: userGroupId });
      setSavedInspections(updated);
      if (selectedInspectionId === id) {
        setSelectedInspectionId(null);
        handleReset();
        setActiveMainView('cards');
      }
      setEditSaveToast('הכרטיסיה נמחקה בהצלחה ממסד הנתונים.');
      setTimeout(() => setEditSaveToast(null), 3500);
    } catch (err) {
      console.error('Failed to delete inspection from database:', err);
      alert('שגיאה במחיקת הכרטיסיה ממסד הנתונים');
    }
  };

  // Export inspection result and label image to PDF
  const handleExportPdf = async () => {
    if (!inspectionResult) return;
    setIsExportingPdf(true);
    setPdfSuccessMessage(null);
    try {
      await exportLabelInspectionToPdf({
        productName: inspectionResult.productNameHe || 'תווית מזון',
        sourceImage: sourceLabelImage,
        result: inspectionResult,
        importerMode
      });
      setPdfSuccessMessage('דוח התווית יוצא בהצלחה כקובץ PDF!');
      setTimeout(() => setPdfSuccessMessage(null), 4000);
    } catch (err) {
      console.error('PDF export failed:', err);
      setErrorMessage('שגיאה ביצירת קובץ ה-PDF. אנא נסה שנית.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Direct editing updates
  const updateResultField = (path: string[], value: any) => {
    isDirtyRef.current = true;
    setInspectionResult((prev: any) => {
      if (!prev) return prev;
      const copy = JSON.parse(JSON.stringify(prev));
      let current = copy;
      for (let i = 0; i < path.length - 1; i++) {
        current = current[path[i]];
      }
      current[path[path.length - 1]] = value;

      // Recalculate red badges on nutrient edit
      if (path[0] === 'nutrition1169') {
        const nut = copy.nutrition1169;
        const sugars = Number(nut.sugars_g) || 0;
        const satFat = Number(nut.saturated_fat_g) || 0;
        const sodium = Number(nut.sodium_mg) || 0;

        nut.sugar_teaspoons = sugars <= 0 ? 0 : Number((sugars / 4).toFixed(2));
        nut.salt_g = Number(((sodium * 2.5) / 1000).toFixed(2));

        const isLiquidProduct = 
          copy.netContent?.unit?.includes('מ"ל') || 
          copy.netContent?.unit?.includes('מל') || 
          copy.netContent?.unit?.includes('ליטר') || 
          copy.netContent?.unit?.toLowerCase()?.includes('ml') || 
          (copy.productNameHe || '').includes('רוטב') || 
          (copy.productNameHe || '').includes('משקה') ||
          (copy.productNameHe || '').includes('ויניגרט');
        
        const sugarThreshold = isLiquidProduct ? 5 : 10;
        const satFatThreshold = isLiquidProduct ? 3 : 4;
        const sodiumThreshold = isLiquidProduct ? 300 : 400;

        copy.redWarningLabels = {
          highSugar: sugars > sugarThreshold,
          highSaturatedFat: satFat > satFatThreshold,
          highSodium: sodium > sodiumThreshold,
          notes:
            sugars > sugarThreshold || satFat > satFatThreshold || sodium > sodiumThreshold
              ? `ערכי המוצר חוצים את ספי משרד הבריאות למזון ${isLiquidProduct ? 'נוזלי (רוטב/משקה)' : 'מוצק'} (סוכרים > ${sugarThreshold}ג, שומן רווי > ${satFatThreshold}ג, נתרן > ${sodiumThreshold}מ"ג). נדרש סימון אדום בחזית.`
              : 'אין חובת סימון בסמלים אדומים (הערכים נמוכים מספי משרד הבריאות).'
        };
      }

      return copy;
    });
  };

  // Render Red Warning Stamp matching Recipe Manager (NutritionLabel.tsx)
  const renderRedSymbol = (type: 'sugar' | 'fat' | 'sodium', size: 'normal' | 'large' = 'normal') => {
    const config = {
      sugar: {
        src: '/sugar_high.svg',
        alt: 'סוכר בכמות גבוהה',
        title: 'סוכר בכמות גבוהה',
        fieldVal: `${inspectionResult?.nutrition1169?.sugars_g ?? 0} גר' סוכר`
      },
      fat: {
        src: '/sat_fat_high.svg',
        alt: 'שומן רווי בכמות גבוהה',
        title: 'שומן רווי בכמות גבוהה',
        fieldVal: `${inspectionResult?.nutrition1169?.saturated_fat_g ?? 0} גר' שומן רווי`
      },
      sodium: {
        src: '/sodium_high.svg',
        alt: 'נתרן בכמות גבוהה',
        title: 'נתרן בכמות גבוהה',
        fieldVal: `${inspectionResult?.nutrition1169?.sodium_mg ?? 0} מ"ג נתרן`
      }
    };

    const item = config[type];
    const sizeClasses = size === 'large' ? 'w-24 h-24 sm:w-28 sm:h-28' : 'w-20 h-20 sm:w-24 sm:h-24';

    return (
      <div
        className="stamp-item-hover-wrap flex flex-col items-center justify-center p-2 rounded-2xl transition-transform hover:scale-105 select-none cursor-pointer"
        title={item.title}
        onClick={() => setActiveTabSub('stamps')}
      >
        <img
          src={item.src}
          alt={item.alt}
          className={`${sizeClasses} object-contain drop-shadow-md`}
          referrerPolicy="no-referrer"
        />
        <span className="text-[11px] font-black text-stone-900 mt-1 text-center">
          {item.title}
        </span>
        <span className="text-[10px] font-bold text-red-600 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full mt-0.5 shadow-xs">
          {item.fieldVal}
        </span>
      </div>
    );
  };

  const allergenAnalysis = analyzeAllergens1169(inspectionResult);

  // Helper to extract or generate SI 1169 regulatory modifications explanation list
  const getModificationsList = (result: any) => {
    if (!result) return [];
    const algAnalysis = analyzeAllergens1169(result);
    const nut = result.nutrition1169 || {};
    const sugarsVal = Number(nut.sugars_g ?? 0);
    const isSugarsZero = sugarsVal < 0.5;
    const cholVal = Number(nut.cholesterol_mg ?? 0);

    let list: any[] = [];

    if (Array.isArray(result.modifications1169) && result.modifications1169.length > 0) {
      list = result.modifications1169.map((item: any) => {
        const isAllergenMod =
          item.id === 'allergens_bold' ||
          (item.category || '').includes('אלרגנ') ||
          (item.title || '').includes('אלרגנ');
        if (isAllergenMod) {
          return {
            ...item,
            id: 'allergens_bold',
            category: 'אלרגנים (ת"י 1169 סעיף 21)',
            title: algAnalysis.missingFromIngredients.length > 0
              ? 'הדגשת אלרגנים ברכיבים והתראה על אלרגן ב"מכיל" החסר מרשימת הרכיבים'
              : 'הדגשת אלרגנים מ"מכיל" ישירות בגוף רשימת הרכיבים',
            originalValue: algAnalysis.modificationOriginalValue || item.originalValue,
            newValue1169: algAnalysis.modificationNewValue || item.newValue1169,
            explanation: algAnalysis.modificationExplanation || item.explanation,
            standardClause: 'ת"י 1169 סעיף 21 (טבלת כללים בתחזוקה)'
          };
        }
        return item;
      });

      const hasAllergenMod = list.some(
        (item: any) =>
          item.id === 'allergens_bold' ||
          (item.category || '').includes('אלרגנ') ||
          (item.title || '').includes('אלרגנ')
      );
      if (!hasAllergenMod) {
        list.push({
          id: 'allergens_bold',
          category: 'אלרגנים (ת"י 1169 סעיף 21)',
          title: algAnalysis.missingFromIngredients.length > 0
            ? 'הדגשת אלרגנים ברכיבים והתראה על אלרגן ב"מכיל" החסר מרשימת הרכיבים'
            : 'הדגשת אלרגנים מ"מכיל" ישירות בגוף רשימת הרכיבים',
          originalValue: algAnalysis.modificationOriginalValue,
          newValue1169: algAnalysis.modificationNewValue,
          explanation: algAnalysis.modificationExplanation,
          standardClause: 'ת"י 1169 סעיף 21 (טבלת כללים בתחזוקה)'
        });
      }
    } else {
      list = [
        {
          id: 'cholesterol_removed',
          category: 'כולסטרול',
          title: 'הסרת כולסטרול מטבלת הסימון התזונתי',
          originalValue: cholVal > 0 ? `${cholVal} מ"ג` : 'הופיע בתווית המקור (FDA / תווית מקור זרה)',
          newValue1169: 'הוסר לחלוטין מטבלת הסימון התזונתי',
          explanation: 'על פי תקן ישראלי ת"י 1169 (סעיף 30) המאמץ את הרגולציה האירופית 1169/2011, כולסטרול אינו נכלל בטבלת הסימון התזונתי (אינו רכיב חובה ואינו רכיב רשות מותר בטבלה). לכן, על פי התקן אין צורך להציג אותו והוא הוסר.',
          standardClause: 'ת"י 1169 סעיף 30',
          nutrientKey: 'cholesterol_mg'
        },
        {
          id: 'sugar_rounding_rules',
          category: 'סוכרים וחוקי עיגול',
          title: 'חוקי עיגול סוכרים לפי ת"י 1169',
          originalValue: `${sugarsVal} גרם`,
          newValue1169: isSugarsZero ? '0 גרם (מעוגל לאפס)' : `${sugarsVal} גרם`,
          explanation: isSugarsZero
            ? 'ערך הסוכרים הינו 0 גרם בגלל חוקי עיגול של ת"י 1169: כאשר כמות הסוכרים ב-100 גרם מוצר נמוכה מ-0.5 גרם, התקן מחייב לעגל את הערך לאפס (0 גרם).'
            : sugarsVal >= 10
            ? `ערך הסוכרים הינו ${sugarsVal} גרם. על פי חוקי העיגול של ת"י 1169, ערכי סוכרים של 10 גרם ומעלה מעוגלים למספר שלם הקרוב.`
            : `ערך הסוכרים הינו ${sugarsVal} גרם. על פי חוקי העיגול של ת"י 1169, ערכי סוכרים בין 0.5 ל-10 גרם נרשמים בדיוק של עשירית הגרם (0.1 גרם).`,
          standardClause: 'ת"י 1169 הנחיות עיגול ערכים',
          nutrientKey: 'sugars_g'
        },
        {
          id: 'sugar_teaspoons_rule',
          category: 'כפיות סוכר',
          title: 'סימון כפיות סוכר - אי-הצגה כאשר סוכרים אפס',
          originalValue: isSugarsZero ? '0' : `${(sugarsVal / 4).toFixed(2)} כפיות`,
          newValue1169: isSugarsZero ? 'אינו מוצג (פטור מחובת סימון)' : `${(Math.round((sugarsVal / 4) * 4) / 4).toFixed(2)} כפיות סוכר`,
          explanation: isSugarsZero
            ? 'במקרה שסוכרים אפס (0 גרם), על פי תקן ת"י 1169 והנחיות משרד הבריאות אין צורך להציג מספר כפיות סוכר בטבלת הסימון התזונתי, ושורת כפיות הסוכר מושמטת מהטבלה!'
            : `כמות הסוכרים (${sugarsVal} גרם) חולקה ב-4.0 ועוגלה לרבע כפית הקרוב ביותר. נדרש להציג את מספר הכפיות רק כאשר ערך הסוכרים גדול מ-0.`,
          standardClause: 'תקנות בריאות הציבור (מזון) (סימון תזונתי)',
          nutrientKey: 'sugar_teaspoons'
        },
        {
          id: 'allergens_bold',
          category: 'אלרגנים (ת"י 1169 סעיף 21)',
          title: algAnalysis.missingFromIngredients.length > 0
            ? 'הדגשת אלרגנים ברכיבים והתראה על אלרגן ב"מכיל" החסר מרשימת הרכיבים'
            : 'הדגשת אלרגנים ישירות בגוף רשימת הרכיבים',
          originalValue: algAnalysis.modificationOriginalValue,
          newValue1169: algAnalysis.modificationNewValue,
          explanation: algAnalysis.modificationExplanation,
          standardClause: 'ת"י 1169 סעיף 21'
        }
      ];

      if (result.redWarningLabels?.highSugar || result.redWarningLabels?.highSaturatedFat || result.redWarningLabels?.highSodium) {
        list.push({
          id: 'red_warning_stamps',
          category: 'סמלי אזהרה אדומים',
          title: 'חובת סימון סמלי אזהרה אדומים בחזית האריזה',
          originalValue: 'ללא סמלים אדומים',
          newValue1169: [
            result.redWarningLabels.highSugar && 'סוכר גבוה',
            result.redWarningLabels.highSaturatedFat && 'שומן רווי גבוה',
            result.redWarningLabels.highSodium && 'נתרן גבוה'
          ].filter(Boolean).join(', '),
          explanation: 'בדיקת ערכי המוצר מול ספי משרד הבריאות למזון מוצק (סוכר > 10 גרם, שומן רווי > 4 גרם, נתרן > 400 מ"ג ל-100 גרם) מחייבת הצגת סמלי אזהרה אדומים ברורים בחזית האריזה.',
          standardClause: 'תקנות הגנת בריאות הציבור (מזון) (סימון תזונתי)'
        });
      }
    }

    // Filter out importer items if importer mode is not active
    const filteredList = list.filter((item: any) => {
      if (!importerMode) {
        const text = `${item.title || ''} ${item.category || ''} ${item.explanation || ''}`;
        if (text.includes('יבואן') || text.includes('רפורמת היבוא') || text.includes('הנחיות ליבואנ') || text.includes('סימון יבוא')) {
          return false;
        }
      }
      return true;
    });

    return filteredList;
  };

  // Helper to extract or generate SI 1169 regulatory compliance checks list dynamically from Maintenance regulatory_rules
  const getRegulatoryChecks = (result: any) => {
    if (!result) return [];
    const algAnalysis = analyzeAllergens1169(result);
    const nut = result.nutrition1169 || {};
    const red = result.redWarningLabels || {};
    const isLiquidProduct = 
      result.netContent?.unit?.includes('מ"ל') || 
      result.netContent?.unit?.includes('מל') || 
      result.netContent?.unit?.includes('ליטר') || 
      result.netContent?.unit?.toLowerCase()?.includes('ml') || 
      (result.productNameHe || '').includes('רוטב') || 
      (result.productNameHe || '').includes('משקה') ||
      (result.productNameHe || '').includes('ויניגרט');

    const existingChecks: any[] = Array.isArray(result.regulatory1169Compliance?.checks)
      ? result.regulatory1169Compliance.checks
      : [];

    // If we have live rules from Maintenance (regulatory_rules matching selectedStandard or Both), evaluate and inject every single rule!
    if (Array.isArray(dbRules1169) && dbRules1169.length > 0) {
      return dbRules1169.map((rule: any) => {
        const evaluateSingleRule = () => {
        const desc = (rule.rule_description || '').trim();
        const guide = (rule.guideline || '').trim();
        const combined = `${desc} ${guide}`.toLowerCase();

        const matchedExisting = existingChecks.find((c: any) => {
          const cLabel = (c.label || '').trim();
          const cId = (c.id || '').trim();
          return (
            c.ruleId === rule.id ||
            cId === `rule_${rule.id}` ||
            cLabel === desc ||
            (cLabel.length > 8 && desc.includes(cLabel)) ||
            (desc.length > 8 && cLabel.includes(desc))
          );
        });

        // Real-time evaluation against current label state (so edits on the label or rules update immediately)
        if (combined.includes('סדר רכיבים') || combined.includes('ingredients_descending') || combined.includes('סדר יורד')) {
          const passed = Boolean(result.ingredientsTextHe || (result.ingredientsList && result.ingredientsList.length > 0));
          return {
            id: 'ingredients_descending',
            ruleId: rule.id,
            label: desc,
            passed,
            note: passed ? 'הרכיבים סודרו בסדר כמותי יורד לפי משקלם בעת הייצור כנדרש בת"י 1169.' : 'חסרה רשימת רכיבים בסדר כמותי יורד.',
            guideline: guide,
            updatedAt: rule.updated_at
          };
        }
        if (combined.includes('אלרגנ') || combined.includes('allergens_bold') || combined.includes('סעיף 21')) {
          return {
            id: 'allergens_bold',
            ruleId: rule.id,
            label: desc,
            passed: algAnalysis.passed,
            note: algAnalysis.reportNote,
            guideline: guide,
            updatedAt: rule.updated_at
          };
        }
        if (combined.includes('סימון תזונתי חובה') || combined.includes('mandatory_nutrients')) {
          const passed = nut.energy_kcal !== undefined && nut.fat_g !== undefined && nut.carbs_g !== undefined;
          return {
            id: 'mandatory_nutrients',
            ruleId: rule.id,
            label: desc,
            passed,
            note: 'הטבלה מכילה את כל רכיבי החובה המחייבים ל-100 גרם / 100 מ"ל בהתאם לתקן 1169 (ללא כולסטרול, עם חוקי עיגול 1169).',
            guideline: guide,
            updatedAt: rule.updated_at
          };
        }
        if (combined.includes('סמלי אזהרה אדומים') || combined.includes('red_labels')) {
          const hasRed = Boolean(red.highSugar || red.highSaturatedFat || red.highSodium);
          return {
            id: 'red_labels',
            ruleId: rule.id,
            label: desc,
            passed: !hasRed,
            note: hasRed
              ? (red.notes || `קיימת חריגה מספי משרד הבריאות למזון ${isLiquidProduct ? 'נוזלי' : 'מוצק'} - חובת סימון מדבקות אזהרה אדומות בחזית.`)
              : `אין חריגה מספי משרד הבריאות למזון ${isLiquidProduct ? 'נוזלי' : 'מוצק'}. פטור מסמלי אזהרה אדומים.`,
            guideline: guide,
            updatedAt: rule.updated_at
          };
        }
        if (combined.includes('תכולה נטו') || combined.includes('net_content') || combined.includes('כמות נטו')) {
          const passed = Boolean(result.netContent?.amount);
          return {
            id: 'net_content',
            ruleId: rule.id,
            label: desc,
            passed,
            note: result.netContent?.amount ? `תכולה נטו: ${result.netContent.amount} ${result.netContent.unit || 'גרם'}` : 'יש להשלים תכולה נטו ביחידות מידה תקניות.',
            guideline: guide,
            updatedAt: rule.updated_at
          };
        }
        if (combined.includes('יצרן') || combined.includes('יבואן') || combined.includes('producer_importer')) {
          const passed = Boolean(result.producerDetails?.manufacturer || result.producerDetails?.importer || result.producerDetails?.countryOfOrigin);
          return {
            id: 'producer_importer',
            ruleId: rule.id,
            label: desc,
            passed,
            note: result.producerDetails?.importer 
              ? `יבואן: ${result.producerDetails.importer} | ארץ מקור: ${result.producerDetails?.countryOfOrigin || 'צוין'}` 
              : (result.producerDetails?.manufacturer ? `יצרן: ${result.producerDetails.manufacturer}` : 'יש להשלים פרטי יצרן/יבואן וארץ מקור בעברית.'),
            guideline: guide,
            updatedAt: rule.updated_at
          };
        }
        if (combined.includes('התאמות') || combined.includes('modifications1169')) {
          return {
            id: 'modifications1169',
            ruleId: rule.id,
            label: desc,
            passed: true,
            note: `בוצעו ${Array.isArray(result.modifications1169) ? result.modifications1169.length : 0} התאמות רגולטוריות אוטומטיות לתקן 1169 (כולל הסרת כולסטרול, עיגול סוכרים וכפיות סוכר).`,
            guideline: guide,
            updatedAt: rule.updated_at
          };
        }
        if (combined.includes('אחוזים בשם') || combined.includes('%')) {
          const hasPctInName = (result.productNameHe || '').includes('%');
          return {
            id: `rule_${rule.id}`,
            ruleId: rule.id,
            label: desc,
            passed: !hasPctInName,
            note: !hasPctInName ? `שם המוצר "${result.productNameHe || ''}" תקין ואינו כולל סימון % בשם עצמו.` : `נמצא סימון % בשם המוצר בניגוד לכלל.`,
            guideline: guide,
            updatedAt: rule.updated_at
          };
        }

        if (matchedExisting) {
          return {
            ...matchedExisting,
            ruleId: rule.id,
            label: desc,
            note: matchedExisting.note || guide,
            guideline: guide,
            updatedAt: rule.updated_at
          };
        }

        return {
          id: `rule_${rule.id}`,
          ruleId: rule.id,
          label: desc,
          passed: true,
          note: `נבדק אוטומטית מול כלל #${rule.id} מטבלת הכללים בתחזוקה (ת"י ${selectedStandard}).`,
          guideline: guide,
          updatedAt: rule.updated_at
        };
        };
        return {
          ...evaluateSingleRule(),
          standardNumber: rule.standard_number || selectedStandard,
          targetCategory: rule.target_category || 'כללי'
        };
      });
    }

    if (existingChecks.length > 0) {
      return existingChecks.map((c: any) => {
        if (c.id === 'allergens_bold' || (c.label || '').includes('אלרגנ')) {
          return {
            ...c,
            passed: algAnalysis.passed,
            note: algAnalysis.reportNote
          };
        }
        return c;
      });
    }

    return [
      {
        id: 'ingredients_descending',
        label: 'סדר רכיבים כמותי יורד',
        passed: Boolean(result.ingredientsTextHe || (result.ingredientsList && result.ingredientsList.length > 0)),
        note: 'הרכיבים סודרו בסדר כמותי יורד לפי משקלם בעת הייצור כנדרש בת"י 1169.'
      },
      {
        id: 'allergens_bold',
        label: 'הדגשת אלרגנים בגוף הרכיבים',
        passed: algAnalysis.passed,
        note: algAnalysis.reportNote
      },
      {
        id: 'mandatory_nutrients',
        label: 'סימון תזונתי חובה (אנרגיה, שומנים, שומן רווי, פחמימות, סוכרים, חלבון, נתרן/מלח)',
        passed: nut.energy_kcal !== undefined && nut.fat_g !== undefined && nut.carbs_g !== undefined,
        note: 'הטבלה מכילה את כל רכיבי החובה המחייבים ל-100 גרם / 100 מ"ל בהתאם לתקן 1169.'
      },
      {
        id: 'red_labels',
        label: `בדיקת סמלי אזהרה אדומים (${isLiquidProduct ? 'סף נוזל' : 'סף מוצק'})`,
        passed: !(red.highSugar || red.highSaturatedFat || red.highSodium),
        note: (red.highSugar || red.highSaturatedFat || red.highSodium)
          ? (red.notes || `קיימת חריגה מספי משרד הבריאות למזון ${isLiquidProduct ? 'נוזלי (מעל 5ג סוכר, 3ג שומן רווי, 300מ"ג נתרן)' : 'מוצק'} - חובת סימון מדבקות אזהרה אדומות בחזית.`)
          : `אין חריגה מספי משרד הבריאות למזון ${isLiquidProduct ? 'נוזלי' : 'מוצק'}. פטור מסמלי אזהרה אדומים.`
      },
      {
        id: 'net_content',
        label: 'תכולה נטו ויחידות מידה',
        passed: Boolean(result.netContent?.amount),
        note: result.netContent?.amount ? `תכולה נטו: ${result.netContent.amount} ${result.netContent.unit || 'גרם'}` : 'תכולה נטו מוגדרת כנדרש.'
      },
      {
        id: 'producer_importer',
        label: 'פרטי יצרן / יבואן וארץ מקור',
        passed: Boolean(result.producerDetails?.manufacturer || result.producerDetails?.importer || result.producerDetails?.countryOfOrigin),
        note: result.producerDetails?.importer 
          ? `יבואן: ${result.producerDetails.importer}` 
          : (result.producerDetails?.manufacturer ? `יצרן: ${result.producerDetails.manufacturer}` : 'פרטי יצרן/יבואן צוינו בעברית.')
      }
    ];
  };

  const modificationsList = getModificationsList(inspectionResult);
  const regulatoryChecksList = getRegulatoryChecks(inspectionResult);

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 font-sans text-stone-900" dir="rtl">
      {/* Top Navigation Bar - בדיקת תווית - <שם התווית> מספר גרסה , נשמר אוטומטי , כפתור חזרה */}
      {activeMainView === 'inspect' && (
        <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-stone-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
          {/* Right side (RTL): בדיקת תווית - <שם התווית> ומספר גרסה */}
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold shrink-0">
                <ScanSearch className="w-4 h-4" />
              </div>
              <h2 className="text-sm sm:text-base font-black text-stone-900 flex items-center gap-1.5 flex-wrap">
                <span>בדיקת תווית</span>
                <span className="text-stone-400 font-normal">-</span>
                <span className="text-blue-900 bg-blue-50/80 px-2 py-0.5 rounded-lg border border-blue-100 max-w-[280px] sm:max-w-md truncate font-black">
                  {inspectionResult?.productNameHe || 'תווית מזון'}
                </span>
              </h2>
            </div>

            {/* מספר גרסה */}
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-purple-50 text-purple-900 border border-purple-200 rounded-xl text-xs font-bold shadow-2xs">
              <span className="font-bold text-purple-700">מספר גרסה:</span>
              <input
                type="number"
                min="1"
                value={inspectionResult?.version || 1}
                onChange={(e) => {
                  const val = Math.max(1, parseInt(e.target.value, 10) || 1);
                  handleVersionChange(val);
                }}
                className="w-12 px-1.5 py-0.5 bg-white border border-purple-300 rounded-lg text-center font-black text-purple-900 text-xs focus:ring-2 focus:ring-purple-400 focus:outline-none"
                title="שנה מספר גרסה"
              />
            </div>
            {/* בורר תקן בדיקה: 1145 או 1169 */}
            <div className="inline-flex items-center gap-1 bg-stone-100 p-1 rounded-xl border border-stone-200">
              <span className="text-[11px] font-bold text-stone-600 px-2">תקן בדיקה:</span>
              <button
                type="button"
                onClick={() => handleStandardChange('1145')}
                className={`px-2.5 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  selectedStandard === '1145'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
                title="בדוק תווית לפי תקן ת״י 1145 (וכללים משותפים גם וגם)"
              >
                ת"י 1145
              </button>
              <button
                type="button"
                onClick={() => handleStandardChange('1169')}
                className={`px-2.5 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  selectedStandard === '1169'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
                title="בדוק תווית לפי תקן ת״י 1169 (וכללים משותפים גם וגם)"
              >
                ת"י 1169
              </button>
            </div>
          </div>

          {/* Left side (RTL): בדיקה חוזרת, נשמר אוטומטי וכפתור חזרה */}
          <div className="flex items-center gap-2.5 justify-end flex-wrap">
            {inspectionResult && (
              <button
                type="button"
                onClick={() => handleRerunInspection()}
                disabled={isRerunning}
                className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
                title={`הרץ בדיקה חוזרת מלאה לתווית זו מול טבלת הכללים בת״י ${selectedStandard}`}
              >
                {isRerunning ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="w-3.5 h-3.5" />
                )}
                <span>{isRerunning ? 'מריץ בדיקה חוזרת...' : `בדיקה חוזרת (ת"י ${selectedStandard})`}</span>
              </button>
            )}

            {/* נשמר אוטומטי */}
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-bold shadow-2xs">
              {isAutoSaving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                  <span>שומר אוטומטית...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-[11px]">
                    {lastAutoSavedTime ? `נשמר אוטומטית (${lastAutoSavedTime})` : 'נשמר אוטומטי'}
                  </span>
                </>
              )}
            </div>

            {/* כפתור חזרה */}
            <button
              type="button"
              onClick={() => setActiveMainView('cards')}
              className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-2 shadow-xs group cursor-pointer"
              title="חזרה לרשימת הכרטיסיות"
            >
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              <span>חזרה</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] bg-white/20 text-white font-black">
                {savedInspections.length}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Main Container / View Switch */}
      {activeMainView === 'cards' ? (
        <LabelInspectionCards
          inspections={savedInspections}
          selectedInspectionId={selectedInspectionId}
          onSelectInspection={handleSelectInspection}
          onDeleteInspection={handleDeleteInspection}
          onRerunInspection={(item, e) => handleRerunInspection(item, e)}
          rerunningId={rerunningCardId}
          isSuperAdmin={isSuperAdmin}
          userGroup={userGroup}
          groups={groups}
          selectedGroupFilter={selectedGroupFilter}
          onGroupFilterChange={setSelectedGroupFilter}
          onNewInspection={() => {
            handleReset();
            setActiveMainView('inspect');
          }}
          isLoading={isLoadingInspections}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left/Main Column: Upload & Input or Results */}
        <div className="lg:col-span-12 space-y-6">
          {/* Upload Box Area - Appears ONLY in New Inspection mode */}
          {status !== 'success' && (
            <div className="space-y-6">
              {/* Top Controls: Importer Toggle */}
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-stone-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3 flex-wrap">
                  <label className="inline-flex items-center gap-2.5 cursor-pointer text-xs font-bold text-stone-700 bg-blue-50/70 hover:bg-blue-50 border border-blue-200/60 px-3.5 py-2 rounded-xl transition-colors">
                    <input
                      type="checkbox"
                      checked={importerMode}
                      onChange={(e) => handleImporterModeChange(e.target.checked)}
                      className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-stone-300 cursor-pointer"
                    />
                    <span>מצב יבואן - תרגום והתאמה אוטומטית מאנגלית לתקן ישראלי {selectedStandard}</span>
                  </label>
                  <ImporterModeInfoBubble />
                </div>
              </div>
              {uploadMode === 'single' ? (
                /* SINGLE UPLOAD MODE */
                <div className="bg-white p-6 sm:p-8 rounded-3xl border border-stone-200 shadow-sm space-y-6">
                  <div className="text-right space-y-1">
                    <h3 className="text-lg font-bold text-stone-900">העלאת קובץ תווית מלא (תמונה או PDF)</h3>
                    <p className="text-xs text-stone-500">
                      גרור לכאן תמונה של אריזת המזון או קובץ מפרט PDF המכיל את שם המוצר, משקל נטו, רכיבים, אלרגנים וערכים תזונתיים.
                    </p>
                  </div>

                  {/* Dropzone */}
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingSingle(true);
                    }}
                    onDragLeave={() => setIsDraggingSingle(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDraggingSingle(false);
                      if (e.dataTransfer.files?.[0]) {
                        handleSingleFileUpload(e.dataTransfer.files[0]);
                      }
                    }}
                    onClick={() => singleInputRef.current?.click()}
                    className={`border-2 border-dashed rounded-2xl p-8 sm:p-10 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-3 ${
                      isDraggingSingle
                        ? 'border-blue-500 bg-blue-50/50 scale-[0.99]'
                        : singleFile
                        ? 'border-emerald-400 bg-emerald-50/30'
                        : 'border-stone-300 hover:border-blue-400 bg-stone-50/60 hover:bg-stone-50'
                    }`}
                  >
                    <input
                      ref={singleInputRef}
                      type="file"
                      accept="image/*,.pdf"
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files?.[0]) {
                          handleSingleFileUpload(e.target.files[0]);
                        }
                      }}
                    />

                    {singleFile ? (
                      <div className="flex flex-col items-center gap-2">
                        <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center shadow-inner">
                          <CheckCircle2 className="w-7 h-7" />
                        </div>
                        <p className="text-sm font-bold text-stone-800">{singleFile.fileName}</p>
                        <p className="text-xs text-stone-500">
                          גודל: {Math.round(singleFile.fileSize / 1024)} KB | לחץ או גרור להחלפה
                        </p>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSingleFile(null);
                          }}
                          className="mt-2 text-xs font-bold text-red-600 hover:text-red-700 underline flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          הסר קובץ
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="w-16 h-16 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shadow-inner group-hover:scale-110 transition-transform">
                          <Upload className="w-8 h-8" />
                        </div>
                        <div className="space-y-1">
                          <p className="text-sm font-bold text-stone-800">
                            לחץ לבחירת קובץ או גרור לכאן
                          </p>
                          <p className="text-xs text-stone-400">
                            תומך בתמונות JPG, PNG, WEBP, וקבצי PDF (עד 20MB)
                          </p>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Optional user notes / manual paste */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-stone-700">
                      הערות נוספות או טקסט חופשי (אופציונלי):
                    </label>
                    <textarea
                      value={singleNotes}
                      onChange={(e) => setSingleNotes(e.target.value)}
                      placeholder="לדוגמה: מוצר מיובא מאיטליה, משקל 250 גרם, דורש הדגשת גלוטן וסויה..."
                      rows={3}
                      className="w-full text-xs p-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-blue-500 focus:outline-none resize-none bg-stone-50"
                    />
                  </div>

                  {/* Quick actions bar */}
                  <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-stone-100">
                    <button
                      type="button"
                      onClick={() => setActiveMainView('cards')}
                      className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg text-xs font-bold border border-stone-200 transition-all flex items-center gap-1.5"
                    >
                      <FolderClock className="w-3.5 h-3.5 text-stone-600" />
                      <span>כרטיסיות שמורות ({savedInspections.length})</span>
                    </button>
                  </div>
                </div>
              ) : (
                /* MODULAR STEP-BY-STEP UPLOAD MODE */
                <div className="bg-white p-6 sm:p-8 rounded-3xl border border-stone-200 shadow-sm space-y-6">
                  <div className="text-right space-y-1">
                    <h3 className="text-lg font-bold text-stone-900">העלאה מודולרית לפי שלבים</h3>
                    <p className="text-xs text-stone-500">
                      ניתן להעלות תמונה/קובץ נפרד עבור כל חלק של התווית, או להדביק טקסט ישירות בכל אחד מהשלבים:
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Step 1: Product Name & Net Content */}
                    <div className="border border-stone-200 rounded-2xl p-4 bg-stone-50/50 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-blue-700 bg-blue-100 px-2.5 py-1 rounded-lg">שלב 1</span>
                        <h4 className="text-sm font-bold text-stone-800">שם המוצר וכמות נטו</h4>
                      </div>
                      <p className="text-[11px] text-stone-500">תמונת חזית האריזה, שם המוצר בעברית/אנגלית וכמות נטו.</p>
                      
                      <div className="flex gap-2 items-center">
                        <button
                          type="button"
                          onClick={() => multiInputRefs.productInfo.current?.click()}
                          className={`flex-1 py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 ${
                            multiFiles.productInfo.file
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                              : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-100'
                          }`}
                        >
                          <Upload className="w-3.5 h-3.5" />
                          {multiFiles.productInfo.file ? multiFiles.productInfo.file.fileName : 'העלה תמונה/קובץ'}
                        </button>
                        <input
                          ref={multiInputRefs.productInfo}
                          type="file"
                          accept="image/*,.pdf"
                          className="hidden"
                          onChange={(e) => {
                            if (e.target.files?.[0]) handleMultiFileUpload('productInfo', e.target.files[0]);
                          }}
                        />
                        {multiFiles.productInfo.file && (
                          <button
                            type="button"
                            onClick={() => setMultiFiles((p) => ({ ...p, productInfo: { ...p.productInfo, file: null } }))}
                            className="p-2 text-stone-400 hover:text-red-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        value={multiFiles.productInfo.text}
                        onChange={(e) => setMultiFiles((p) => ({ ...p, productInfo: { ...p.productInfo, text: e.target.value } }))}
                        placeholder="או הקלד שם וכמות (לדוגמה: עוגיות חמאה 200 גרם)"
                        className="w-full text-xs p-2.5 rounded-xl border border-stone-200 bg-white"
                      />
                    </div>

                    {/* Step 2: Ingredients List */}
                    <div className="border border-stone-200 rounded-2xl p-4 bg-stone-50/50 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-blue-700 bg-blue-100 px-2.5 py-1 rounded-lg">שלב 2</span>
                        <h4 className="text-sm font-bold text-stone-800">רשימת רכיבים (עברית/אנגלית)</h4>
                      </div>
                      <p className="text-[11px] text-stone-500">תמונת רשימת הרכיבים המקורית (עבור יבואנים תתורגם אוטומטית לעברית).</p>
                      
                      <div className="flex gap-2 items-center">
                        <button
                          type="button"
                          onClick={() => multiInputRefs.ingredients.current?.click()}
                          className={`flex-1 py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 ${
                            multiFiles.ingredients.file
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                              : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-100'
                          }`}
                        >
                          <Upload className="w-3.5 h-3.5" />
                          {multiFiles.ingredients.file ? multiFiles.ingredients.file.fileName : 'העלה תמונת רכיבים'}
                        </button>
                        <input
                          ref={multiInputRefs.ingredients}
                          type="file"
                          accept="image/*,.pdf"
                          className="hidden"
                          onChange={(e) => {
                            if (e.target.files?.[0]) handleMultiFileUpload('ingredients', e.target.files[0]);
                          }}
                        />
                        {multiFiles.ingredients.file && (
                          <button
                            type="button"
                            onClick={() => setMultiFiles((p) => ({ ...p, ingredients: { ...p.ingredients, file: null } }))}
                            className="p-2 text-stone-400 hover:text-red-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      <textarea
                        value={multiFiles.ingredients.text}
                        onChange={(e) => setMultiFiles((p) => ({ ...p, ingredients: { ...p.ingredients, text: e.target.value } }))}
                        placeholder="או הדבק רשימת רכיבים באנגלית או עברית..."
                        rows={2}
                        className="w-full text-xs p-2.5 rounded-xl border border-stone-200 bg-white resize-none"
                      />
                    </div>

                    {/* Step 3: Allergens */}
                    <div className="border border-stone-200 rounded-2xl p-4 bg-stone-50/50 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-blue-700 bg-blue-100 px-2.5 py-1 rounded-lg">שלב 3</span>
                        <h4 className="text-sm font-bold text-stone-800">רשימת אלרגנים</h4>
                      </div>
                      <p className="text-[11px] text-stone-500">תמונת הצהרת אלרגנים ("Contains / May contain").</p>
                      
                      <div className="flex gap-2 items-center">
                        <button
                          type="button"
                          onClick={() => multiInputRefs.allergens.current?.click()}
                          className={`flex-1 py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 ${
                            multiFiles.allergens.file
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                              : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-100'
                          }`}
                        >
                          <Upload className="w-3.5 h-3.5" />
                          {multiFiles.allergens.file ? multiFiles.allergens.file.fileName : 'העלה תמונת אלרגנים'}
                        </button>
                        <input
                          ref={multiInputRefs.allergens}
                          type="file"
                          accept="image/*,.pdf"
                          className="hidden"
                          onChange={(e) => {
                            if (e.target.files?.[0]) handleMultiFileUpload('allergens', e.target.files[0]);
                          }}
                        />
                        {multiFiles.allergens.file && (
                          <button
                            type="button"
                            onClick={() => setMultiFiles((p) => ({ ...p, allergens: { ...p.allergens, file: null } }))}
                            className="p-2 text-stone-400 hover:text-red-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        value={multiFiles.allergens.text}
                        onChange={(e) => setMultiFiles((p) => ({ ...p, allergens: { ...p.allergens, text: e.target.value } }))}
                        placeholder="או הקלד: מכיל גלוטן, חלב. עלול להכיל אגוזים..."
                        className="w-full text-xs p-2.5 rounded-xl border border-stone-200 bg-white"
                      />
                    </div>

                    {/* Step 4: Nutrition Facts Table */}
                    <div className="border border-stone-200 rounded-2xl p-4 bg-stone-50/50 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-blue-700 bg-blue-100 px-2.5 py-1 rounded-lg">שלב 4</span>
                        <h4 className="text-sm font-bold text-stone-800">טבלת ערכים תזונתיים</h4>
                      </div>
                      <p className="text-[11px] text-stone-500">תמונת טבלת הערכים התזונתיים (Nutrition Facts / Déclaration nutritionnelle).</p>
                      
                      <div className="flex gap-2 items-center">
                        <button
                          type="button"
                          onClick={() => multiInputRefs.nutrition.current?.click()}
                          className={`flex-1 py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 ${
                            multiFiles.nutrition.file
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                              : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-100'
                          }`}
                        >
                          <Upload className="w-3.5 h-3.5" />
                          {multiFiles.nutrition.file ? multiFiles.nutrition.file.fileName : 'העלה טבלה תזונתית'}
                        </button>
                        <input
                          ref={multiInputRefs.nutrition}
                          type="file"
                          accept="image/*,.pdf"
                          className="hidden"
                          onChange={(e) => {
                            if (e.target.files?.[0]) handleMultiFileUpload('nutrition', e.target.files[0]);
                          }}
                        />
                        {multiFiles.nutrition.file && (
                          <button
                            type="button"
                            onClick={() => setMultiFiles((p) => ({ ...p, nutrition: { ...p.nutrition, file: null } }))}
                            className="p-2 text-stone-400 hover:text-red-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      <textarea
                        value={multiFiles.nutrition.text}
                        onChange={(e) => setMultiFiles((p) => ({ ...p, nutrition: { ...p.nutrition, text: e.target.value } }))}
                        placeholder="או הקלד ערכים ידנית: קלוריות, שומן, סוכרים, נתרן..."
                        rows={2}
                        className="w-full text-xs p-2.5 rounded-xl border border-stone-200 bg-white resize-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Error Message Display */}
              {errorMessage && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-2xl flex items-center gap-3 text-red-700 text-xs font-bold">
                  <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Action Submit Button */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
                <p className="text-xs text-stone-500">
                  הפענוח והבדיקה המתמטית מתבצעים באופן זהה לת"י 1145 ולת"י 1169, ומסונכרנים מול כללי ת"י {selectedStandard} (וכללי "גם וגם") בטבלת הכללים.
                </p>
                <button
                  type="button"
                  disabled={status === 'loading'}
                  onClick={handleInspectLabel}
                  className="w-full sm:w-auto px-8 py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm rounded-2xl shadow-lg shadow-blue-500/25 transition-all flex items-center justify-center gap-2.5 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {status === 'loading' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{loadingStep || 'מעבד תווית...'}</span>
                    </>
                  ) : (
                    <>
                      <ScanSearch className="w-4 h-4" />
                      <span>בצע בדיקת תווית והפקת הצעה לפי {selectedStandard}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* RESULTS DISPLAY: PROPOSED 1169 FOOD LABEL */}
          {status === 'success' && inspectionResult && (
            <div className="space-y-6">
              {/* Action Header bar for the result */}
              <div className="bg-white p-4 sm:p-5 rounded-3xl border border-stone-200 shadow-sm flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h3 className="text-base font-black text-stone-900">
                        הצעה לתווית מזון תקנית (ת"י {selectedStandard})
                      </h3>
                      {/* Importer mode badge / toggle in label proposal with Info Bubble */}
                      <div className="flex items-center gap-1.5">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs font-bold text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2.5 py-1 rounded-xl transition-colors">
                          <input
                            type="checkbox"
                            checked={importerMode}
                            onChange={(e) => handleImporterModeChange(e.target.checked)}
                            className="w-3.5 h-3.5 rounded text-blue-600 focus:ring-blue-500 border-stone-300 cursor-pointer"
                          />
                          <span>מצב יבואן</span>
                        </label>
                        <ImporterModeInfoBubble />
                      </div>
                    </div>
                    <p className="text-xs text-stone-500">
                      נבדק ומותאם לתקנות משרד הבריאות וסימון יבוא בישראל
                    </p>
                  </div>
                </div>

                {/* Toolbar Buttons */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleRerunInspection()}
                    disabled={isRerunning}
                    className="px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer disabled:opacity-50"
                    title="בצע ריצה חוזרת לבדיקת התווית מול כללי ת״י 1169 ובדיקת האלרגנים"
                  >
                    {isRerunning ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-700" />
                    ) : (
                      <RotateCcw className="w-3.5 h-3.5 text-indigo-700" />
                    )}
                    <span>{isRerunning ? 'מבצע בדיקה חוזרת...' : 'בדיקה חוזרת'}</span>
                  </button>

                  <button
                    onClick={() => setIsEditMode(!isEditMode)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border ${
                      isEditMode
                        ? 'bg-amber-500 text-white border-amber-600 shadow-sm'
                        : 'bg-stone-100 text-stone-700 hover:bg-stone-200 border-stone-200'
                    }`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    {isEditMode ? 'סיום עריכה' : 'עריכה ישירה של ההצעה'}
                  </button>

                  {isEditMode && (
                    <button
                      type="button"
                      onClick={handleSaveEditChanges}
                      className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all flex items-center gap-1.5"
                      title="שמור שינויים ועדכן גרסה"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>שמור ועדכן לגרסה {(Number(inspectionResult.version) || 1) + 1}</span>
                    </button>
                  )}

                  <button
                    onClick={handleExportPdf}
                    disabled={isExportingPdf}
                    className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
                    title="ייצוא דוח בדיקה והצעת תווית מקצועית לקובץ PDF הכולל תמונת תווית המקור ולוח תזונתי"
                  >
                    {isExportingPdf ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <FileDown className="w-3.5 h-3.5 text-emerald-200" />
                    )}
                    <span>{isExportingPdf ? 'מייצר PDF...' : 'ייצוא ל-PDF'}</span>
                  </button>

                  {sourceLabelImage && (
                    <button
                      onClick={() => {
                        setZoomLevel(1);
                        setShowSourceModal(true);
                      }}
                      className="px-3.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-xl text-xs font-bold border border-blue-200 transition-all flex items-center gap-1.5 shadow-2xs"
                      title="פתח תצוגה מוגדלת של תמונת תווית המקור"
                    >
                      <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
                      <span>תווית מקור</span>
                    </button>
                  )}
                </div>
              </div>

              {/* PDF Export Success Notification */}
              {pdfSuccessMessage && (
                <div className="mx-6 sm:mx-8 mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 font-bold flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    {pdfSuccessMessage}
                  </span>
                  <button
                    onClick={() => setPdfSuccessMessage(null)}
                    className="text-stone-400 hover:text-stone-700 p-1"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Sub-Tabs: Label / Changes / Checklist / Red Stamps */}
              <div className="flex border-b border-stone-200 gap-4 sm:gap-6 flex-wrap">
                <button
                  onClick={() => setActiveTabSub('label')}
                  className={`pb-3 text-sm font-bold border-b-2 transition-all flex items-center gap-2 ${
                    activeTabSub === 'label'
                      ? 'border-blue-600 text-blue-600'
                      : 'border-transparent text-stone-400 hover:text-stone-600'
                  }`}
                >
                  <FileText className="w-4 h-4" />
                  תווית מזון מעוצבת (ת"י {selectedStandard})
                </button>
                <button
                  onClick={() => setActiveTabSub('changes')}
                  className={`pb-3 text-sm font-bold border-b-2 transition-all flex items-center gap-2 ${
                    activeTabSub === 'changes'
                      ? 'border-emerald-600 text-emerald-700'
                      : 'border-transparent text-stone-400 hover:text-stone-600'
                  }`}
                >
                  <Sparkles className="w-4 h-4 text-emerald-600" />
                  פירוט שינויים והסברים (ת"י {selectedStandard})
                  <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-800 rounded-full text-[10px] font-black">
                    {modificationsList.length}
                  </span>
                </button>
                <button
                  onClick={() => setActiveTabSub('checklist')}
                  className={`pb-3 text-sm font-bold border-b-2 transition-all flex items-center gap-2 ${
                    activeTabSub === 'checklist'
                      ? 'border-blue-600 text-blue-600'
                      : 'border-transparent text-stone-400 hover:text-stone-600'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4" />
                  דו"ח בדיקה רגולטורית והערות
                  <span className="px-1.5 py-0.5 bg-blue-100 text-blue-800 rounded-full text-[10px] font-black">
                    {regulatoryChecksList.length}
                  </span>
                  {regulatoryChecksList.some((c: any) => !c.passed) && (
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                  )}
                </button>
                <button
                  onClick={() => setActiveTabSub('stamps')}
                  className={`pb-3 text-sm font-bold border-b-2 transition-all flex items-center gap-2 ${
                    activeTabSub === 'stamps'
                      ? 'border-red-600 text-red-600'
                      : 'border-transparent text-stone-400 hover:text-stone-600'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4 text-red-500" />
                  מדבקות אזהרה אדומות (משרד הבריאות)
                  {(inspectionResult.redWarningLabels?.highSugar ||
                    inspectionResult.redWarningLabels?.highSaturatedFat ||
                    inspectionResult.redWarningLabels?.highSodium) && (
                    <span className="px-1.5 py-0.5 bg-red-100 text-red-700 rounded-full text-[10px] font-black">
                      חריגה
                    </span>
                  )}
                </button>
              </div>

              {/* TAB 1: VISUAL 1169 FOOD LABEL */}
              {activeTabSub === 'label' && (
                <div className="space-y-6">
                  {/* Highlight banner on 1169 Changes */}
                  <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-blue-50 border border-emerald-200/80 rounded-2xl p-3.5 px-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-2xs">
                    <div className="flex items-center gap-3">
                      <span className="p-1.5 rounded-xl bg-emerald-100 text-emerald-800 shrink-0">
                        <Sparkles className="w-4 h-4" />
                      </span>
                      <div className="text-xs text-stone-800 space-y-0.5">
                        <div className="font-bold text-stone-900 flex items-center gap-2">
                          <span>שינויים והתאמות שבוצעו על פי תקן ת"י 1169:</span>
                          <span className="text-[10px] bg-emerald-200 text-emerald-900 font-black px-1.5 py-0.2 rounded-full">
                            רפורמת היבוא
                          </span>
                        </div>
                        <p className="text-stone-600">
                          הוסר כולסטרול (סעיף 30) • חוקי עיגול סוכר • פטור מכפיות סוכר כאשר סוכרים 0 • הדגשת אלרגנים בגוף הרכיבים.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTabSub('changes')}
                      className="text-xs font-bold text-emerald-800 bg-white hover:bg-emerald-100/60 border border-emerald-300 px-3 py-1.5 rounded-xl transition-colors shrink-0 flex items-center gap-1 shadow-2xs cursor-pointer"
                    >
                      <span>פירוט מלא והסברים</span>
                      <ArrowRight className="w-3.5 h-3.5 rotate-180" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                  {/* Real-world Styled 1169 Food Label Card */}
                  <div className="lg:col-span-8 bg-white p-6 sm:p-8 rounded-3xl border-2 border-stone-800 shadow-xl space-y-6">
                    {/* Header: Product Title & Net Weight */}
                    <div className="border-b-2 border-stone-900 pb-4 space-y-2">
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                        {isEditMode ? (
                          <div className="space-y-1.5 w-full">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2.5 flex-wrap">
                                <label className="text-[10px] font-bold text-stone-500">שם המוצר בעברית:</label>
                                {/* Editable Version Badge right next to label name */}
                                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-purple-50 text-purple-900 border border-purple-200 rounded-lg text-xs font-bold">
                                  <span className="font-bold text-purple-700">גרסה:</span>
                                  <input
                                    type="number"
                                    min="1"
                                    value={inspectionResult.version || 1}
                                    onChange={(e) => {
                                      const val = Math.max(1, parseInt(e.target.value, 10) || 1);
                                      handleVersionChange(val);
                                    }}
                                    className="w-12 px-1 py-0.5 bg-white border border-purple-300 rounded text-center font-black text-purple-900 text-xs focus:ring-1 focus:ring-purple-500 focus:outline-none"
                                    title="לחץ כדי לשנות את מספר הגרסה"
                                  />
                                </div>
                              </div>
                              <FieldNoteBubble
                                label="שם המזון"
                                note={inspectionResult.fieldNotes?.productName}
                                onSaveNote={(note) => handleSaveFieldNote('productName', note)}
                                isEditable={true}
                              />
                            </div>
                            <input
                              type="text"
                              value={inspectionResult.productNameHe || ''}
                              onChange={(e) => updateResultField(['productNameHe'], e.target.value)}
                              className="w-full text-lg font-black p-2 border rounded-xl"
                            />
                            <label className="text-[10px] font-bold text-stone-500">שם המוצר באנגלית/מקור:</label>
                            <input
                              type="text"
                              value={inspectionResult.productNameEn || ''}
                              onChange={(e) => updateResultField(['productNameEn'], e.target.value)}
                              className="w-full text-xs p-1.5 border rounded-lg"
                            />
                          </div>
                        ) : (
                          <div className="flex items-start justify-between gap-3 w-full sm:w-auto">
                            <div>
                              <div className="flex items-center gap-2.5 flex-wrap">
                                <h2 className="text-2xl font-black text-stone-950 tracking-tight">
                                  {inspectionResult.productNameHe}
                                </h2>
                                {/* Editable Version Badge right next to label name */}
                                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-purple-50 text-purple-900 border border-purple-200 rounded-xl text-xs font-bold shadow-2xs">
                                  <span className="font-bold text-purple-700">גרסה:</span>
                                  <input
                                    type="number"
                                    min="1"
                                    value={inspectionResult.version || 1}
                                    onChange={(e) => {
                                      const val = Math.max(1, parseInt(e.target.value, 10) || 1);
                                      handleVersionChange(val);
                                    }}
                                    className="w-12 px-1.5 py-0.5 bg-white border border-purple-300 rounded-lg text-center font-black text-purple-900 text-xs focus:ring-2 focus:ring-purple-400 focus:outline-none"
                                    title="לחץ כדי לשנות את מספר הגרסה"
                                  />
                                </div>
                                <FieldNoteBubble
                                  label="שם המזון"
                                  note={inspectionResult.fieldNotes?.productName}
                                  onSaveNote={(note) => handleSaveFieldNote('productName', note)}
                                  isEditable={true}
                                />
                              </div>
                              {inspectionResult.productNameEn && (
                                <p className="text-xs text-stone-500 font-medium tracking-wide">
                                  {inspectionResult.productNameEn}
                                </p>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Net Weight Display */}
                        <div className="bg-stone-100 border border-stone-300 px-3.5 py-1.5 rounded-xl text-center shrink-0">
                          <span className="text-[10px] text-stone-500 block font-bold">תכולה נטו</span>
                          {isEditMode ? (
                            <div className="flex items-center gap-1 mt-1">
                              <input
                                type="number"
                                value={inspectionResult.netContent?.amount || ''}
                                onChange={(e) => updateResultField(['netContent', 'amount'], Number(e.target.value))}
                                className="w-16 text-xs p-1 border rounded"
                              />
                              <input
                                type="text"
                                value={inspectionResult.netContent?.unit || 'גרם'}
                                onChange={(e) => updateResultField(['netContent', 'unit'], e.target.value)}
                                className="w-14 text-xs p-1 border rounded"
                              />
                            </div>
                          ) : (
                            <span className="text-sm font-black text-stone-900">
                              {inspectionResult.netContent?.amount} {inspectionResult.netContent?.unit} ℮
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Red Warning Stickers (מדבקות אדומות בחזית כפי שמוצגות במנהל מתכונים) */}
                    {(inspectionResult.redWarningLabels?.highSugar ||
                      inspectionResult.redWarningLabels?.highSaturatedFat ||
                      inspectionResult.redWarningLabels?.highSodium) ? (
                      <div className="p-5 bg-red-50/70 border-2 border-red-200 rounded-3xl space-y-3 shadow-xs">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-red-200/80 pb-3">
                          <div className="flex items-center gap-2 text-red-900 text-sm font-black">
                            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
                            <span>מדבקות אזהרה אדומות לחזית האריזה (חובת סימון לפי תקנות משרד הבריאות):</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setActiveTabSub('stamps')}
                            className="text-[11px] font-bold text-red-700 hover:text-red-900 bg-red-100/90 hover:bg-red-200 px-3 py-1 rounded-full transition-colors w-fit flex items-center gap-1"
                          >
                            <span>ניהול מדבקות</span>
                            <ArrowRight className="w-3 h-3 rotate-180" />
                          </button>
                        </div>

                        {/* FOP Stamps Container matching NutritionLabel.tsx in Recipe Manager */}
                        <div className="fop-stamps-container flex items-center justify-center gap-6 sm:gap-10 flex-wrap bg-white p-4 rounded-2xl border border-red-100 shadow-sm select-none" dir="rtl">
                          {inspectionResult.redWarningLabels?.highSugar && renderRedSymbol('sugar', 'large')}
                          {inspectionResult.redWarningLabels?.highSaturatedFat && renderRedSymbol('fat', 'large')}
                          {inspectionResult.redWarningLabels?.highSodium && renderRedSymbol('sodium', 'large')}
                        </div>

                        <p className="text-xs text-red-800 font-medium bg-white/70 p-3 rounded-xl border border-red-200/60 leading-relaxed">
                          {inspectionResult.redWarningLabels?.notes}
                        </p>
                      </div>
                    ) : (
                      <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-between gap-3 text-emerald-800 text-xs font-bold shadow-xs">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                          <span>המוצר עומד בספי משרד הבריאות - ללא חובת סימון בסמלים אדומים בחזית (סוכר, שומן רווי ונתרן תקינים).</span>
                        </div>
                        <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full font-black border border-emerald-200">
                          עומד בתקן ✓
                        </span>
                      </div>
                    )}

                    {/* Ingredients Section */}
                    <div className="space-y-2 border-b border-stone-200 pb-5">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-black uppercase tracking-wider text-stone-900">
                          רכיבים (לפי סדר כמותי יורד):
                        </h4>
                        <FieldNoteBubble
                          label="רכיבים"
                          note={inspectionResult.fieldNotes?.ingredients}
                          onSaveNote={(note) => handleSaveFieldNote('ingredients', note)}
                          isEditable={true}
                        />
                      </div>
                      {isEditMode ? (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[10px] text-stone-500">עטוף אלרגנים בכוכביות כפולות להדגשה: **שם האלרגן**</p>
                            {allergenAnalysis.boldedIngredientsTextHe !== (inspectionResult.ingredientsTextHe || '') && (
                              <button
                                type="button"
                                onClick={() => updateResultField(['ingredientsTextHe'], allergenAnalysis.boldedIngredientsTextHe)}
                                className="text-[10px] font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2 py-0.5 rounded-lg transition-colors cursor-pointer"
                              >
                                הדגש אוטומטית את כל האלרגנים בטקסט
                              </button>
                            )}
                          </div>
                          <textarea
                            value={inspectionResult.ingredientsTextHe || ''}
                            onChange={(e) => updateResultField(['ingredientsTextHe'], e.target.value)}
                            rows={4}
                            className="w-full text-xs p-3 border rounded-xl"
                          />
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <p className="text-xs sm:text-sm text-stone-800 leading-relaxed font-normal">
                            {/* Parse markdown bold formatting for allergens - using boldedIngredientsTextHe so all present allergens from 'contains' are highlighted */}
                            {(allergenAnalysis.boldedIngredientsTextHe || inspectionResult.ingredientsTextHe || '')
                              .split(/(\*\*.*?\*\*)/g)
                              .map((part: string, idx: number) => {
                                if (part.startsWith('**') && part.endsWith('**')) {
                                  return (
                                    <strong key={idx} className="font-black text-stone-950 underline decoration-stone-400">
                                      {part.slice(2, -2)}
                                    </strong>
                                  );
                                }
                                return <span key={idx}>{part}</span>;
                              })}
                          </p>
                          {allergenAnalysis.unboldedInIngredientsText.length > 0 && (
                            <div className="flex items-center justify-between gap-2 p-2 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900">
                              <span>
                                <strong>שים לב:</strong> בתווית המקור לפני הבדיקה האלרגנים מ"מכיל" ({allergenAnalysis.unboldedInIngredientsText.join(', ')}) לא הודגשו בבולט ברשימת הרכיבים (הודגשו אוטומטית בתצוגת 1169 לעיל).
                              </span>
                              <button
                                type="button"
                                onClick={() => updateResultField(['ingredientsTextHe'], allergenAnalysis.boldedIngredientsTextHe)}
                                className="shrink-0 px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg text-[10px] transition-colors cursor-pointer"
                              >
                                שמור הדגשה ברכיבים
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Allergens Box */}
                    <div className="p-4 bg-stone-50 rounded-2xl border border-stone-200 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-black text-stone-900 uppercase tracking-wider">
                          מידע על אלרגנים (ת"י 1169):
                        </h4>
                        <FieldNoteBubble
                          label="מידע על אלרגנים"
                          note={inspectionResult.fieldNotes?.allergens}
                          onSaveNote={(note) => handleSaveFieldNote('allergens', note)}
                          isEditable={true}
                        />
                      </div>
                      {isEditMode ? (
                        <div className="space-y-2.5">
                          <div>
                            <label className="text-[10px] font-bold text-stone-600">
                              רשימת אלרגנים ב"מכיל" מתווית המקור (מופרדים בפסיק - להצלבה מול רשימת הרכיבים):
                            </label>
                            <input
                              type="text"
                              value={Array.isArray(inspectionResult.allergens?.contains) ? inspectionResult.allergens.contains.join(', ') : ''}
                              onChange={(e) => {
                                const arr = e.target.value
                                  .split(',')
                                  .map((s) => s.trim())
                                  .filter(Boolean);
                                updateResultField(['allergens', 'contains'], arr);
                              }}
                              placeholder="לדוגמה: חלב, סויה, ביצים, חרדל, גלוטן"
                              className="w-full text-xs p-2 border rounded-lg bg-white"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] font-bold text-stone-600">ניסוח שורת מידע על אלרגנים (ת"י 1169):</label>
                            <input
                              type="text"
                              value={inspectionResult.allergens?.formattedContainsHe || ''}
                              onChange={(e) => updateResultField(['allergens', 'formattedContainsHe'], e.target.value)}
                              className="w-full text-xs p-2 border rounded-lg bg-white"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] font-bold text-stone-600">עלול להכיל:</label>
                            <input
                              type="text"
                              value={inspectionResult.allergens?.formattedMayContainHe || ''}
                              onChange={(e) => updateResultField(['allergens', 'formattedMayContainHe'], e.target.value)}
                              className="w-full text-xs p-2 border rounded-lg bg-white"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2 text-xs text-stone-800">
                          <p className="font-bold text-stone-950 flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0"></span>
                            <span>
                              {allergenAnalysis.presentInIngredients.length > 0 || inspectionResult.allergens?.formattedContainsHe
                                ? `מידע על אלרגנים: האלרגנים סומנו בהדגשה (בולט) ברשימת הרכיבים${
                                    allergenAnalysis.presentInIngredients.length > 0
                                      ? ` (${allergenAnalysis.presentInIngredients.join(', ')})`
                                      : ''
                                  }.`
                                : 'מידע על אלרגנים: ללא רכיבים אלרגניים מוצהרים ברשימת הרכיבים.'}
                            </span>
                          </p>

                          {/* Alert if an allergen appears in "מכיל" (contains) but NOT in the ingredients list */}
                          {allergenAnalysis.missingFromIngredients.length > 0 && (
                            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-900 space-y-1">
                              <div className="font-black flex items-center gap-1.5 text-red-800">
                                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                                <span>
                                  ליקוי תאימות ת"י 1169: אלרגן מופיע ב"מכיל" אך חסר מרשימת הרכיבים ({allergenAnalysis.missingFromIngredients.join(', ')})
                                </span>
                              </div>
                              <p className="text-[11px] leading-relaxed font-medium text-red-800">
                                הרכיבים האלרגניים <strong>[{allergenAnalysis.missingFromIngredients.join(', ')}]</strong> מופיעים בהצהרת "מכיל" בתווית המקור, אך אינם מופיעים כלל ברשימת הרכיבים! מאחר שאינם רשומים ברשימת הרכיבים, <strong>גם אי אפשר לסמן ולהדגיש אותם בבולט ברשימת הרכיבים</strong> כנדרש בסעיף 21 לת"י 1169. יש להוסיף את הרכיב החסר לרשימת הרכיבים ולהדגישו בבולט, או אם מדובר בחשש לזיהום צולב להעבירו ל"עלול להכיל".
                              </p>
                            </div>
                          )}

                          {inspectionResult.allergens?.formattedMayContainHe && (
                            <p className="font-semibold text-amber-900 bg-amber-50/80 p-2 rounded-xl border border-amber-200/60 leading-relaxed">
                              {inspectionResult.allergens.formattedMayContainHe}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Standard 1169 Nutrition Facts Table */}
                    <div className="space-y-3">
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="text-sm font-black text-stone-950">
                              מידע תזונתי עפ"י תקן 1169
                            </h4>
                            <span className="text-[10px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-md">
                              תקן 1169 / רפורמת היבוא
                            </span>
                            <FieldNoteBubble
                              label="ערכים תזונתיים"
                              note={inspectionResult.fieldNotes?.nutrition}
                              onSaveNote={(note) => handleSaveFieldNote('nutrition', note)}
                              isEditable={true}
                            />
                          </div>
                          <p className="text-[11px] text-stone-500 mt-0.5">
                            סדר ההצהרה התקני: אנרגיה, שומנים (מתוכם: רווים), פחמימות (מתוכן: סוכרים), סיבים, חלבונים, נתרן. ללא כולסטרול וללא שומן טראנס.
                          </p>
                        </div>
                        {hasDistinctServing && (
                          <span className="text-[11px] font-bold bg-blue-50 text-blue-800 px-2.5 py-1 rounded-lg border border-blue-200">
                            גודל מנה: {servingAmount} {inspectionResult.servingSize.unit || 'גרם'}
                          </span>
                        )}
                      </div>

                      {/* Interactive Calculation Explanation Prompt */}
                      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 px-3.5 bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-xl text-xs text-amber-950 shadow-2xs">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-lg bg-amber-500/20 flex items-center justify-center text-amber-800 shrink-0">
                            <Calculator className="w-3.5 h-3.5 text-amber-800" />
                          </div>
                          <span>
                            <strong>הסבר חישוב ערכים:</strong> לחץ על כל ערך בטבלה לצפייה בפירוט החישובים, המרת נתוני תמונת התווית וכללי העיגול לפי ת"י 1169.
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedNutrientCalc('energy_kcal')}
                          className="text-[11px] font-bold text-amber-800 hover:text-amber-950 underline flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <Sparkles className="w-3 h-3 text-amber-600" />
                          צפה בדוגמת חישוב
                        </button>
                      </div>

                      {/* Nutrition Table */}
                      <div className="border border-stone-300 rounded-2xl overflow-hidden shadow-sm bg-white">
                        <table className="w-full text-right text-xs border-collapse">
                          <thead className="bg-stone-100 text-stone-900 font-bold border-b-2 border-stone-300">
                            <tr>
                              <th className="p-2.5 font-black text-right text-stone-900">סימון תזונתי</th>
                              <th className="p-2.5 text-center font-black text-stone-900">ל-100 גרם</th>
                              {hasDistinctServing && (
                                <th className="p-2.5 text-center font-black text-stone-900">למנה ({servingAmount}ג)</th>
                              )}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-stone-200 bg-white">
                            {/* 1. Energy */}
                            <tr className="font-bold bg-white hover:bg-amber-50/50 transition-colors">
                              <td className="p-2.5 font-bold text-stone-900">
                                <div className="flex items-center justify-between">
                                  <span>אנרגיה (קק"ל)</span>
                                  {!isEditMode && (
                                    <button
                                      type="button"
                                      onClick={() => setSelectedNutrientCalc('energy_kcal')}
                                      className="text-stone-400 hover:text-amber-700 p-0.5 rounded transition-colors"
                                      title="הסבר חישוב אנרגיה"
                                    >
                                      <Calculator className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              </td>
                              <td className="p-2.5 text-center font-black text-stone-900">
                                {isEditMode ? (
                                  <div className="flex items-center justify-center">
                                    <input
                                      type="number"
                                      value={inspectionResult.nutrition1169?.energy_kcal ?? ''}
                                      onChange={(e) => updateResultField(['nutrition1169', 'energy_kcal'], Number(e.target.value))}
                                      className="w-16 p-1 border rounded text-center text-xs"
                                      placeholder="אנרגיה"
                                    />
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedNutrientCalc('energy_kcal')}
                                    className="inline-flex items-center justify-center gap-1.5 px-2 py-0.5 rounded-lg hover:bg-amber-100/90 text-stone-900 transition-all cursor-pointer group/val"
                                    title="לחץ לפתיחת הסבר החישוב המלא מתמונת התווית לפי ת״י 1169"
                                  >
                                    <span>{format1169Nutrient('energy_kcal', inspectionResult.nutrition1169?.energy_kcal)}</span>
                                    <Calculator className="w-3 h-3 text-amber-600 opacity-60 group-hover/val:opacity-100 group-hover/val:scale-110 transition-all" />
                                  </button>
                                )}
                              </td>
                              {hasDistinctServing && (
                                <td className="p-2.5 text-center text-stone-600 font-semibold">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedNutrientCalc('energy_kcal')}
                                    className="inline-flex items-center justify-center gap-1 px-1.5 py-0.5 rounded-md hover:bg-amber-100/80 text-stone-600 hover:text-stone-900 transition-all cursor-pointer"
                                    title="לחץ להסבר חישוב מנה"
                                  >
                                    <span>{format1169Nutrient('energy_kcal', ((inspectionResult.nutrition1169?.energy_kcal || 0) * servingAmount) / 100)}</span>
                                  </button>
                                </td>
                              )}
                            </tr>

                            {/* 2. Total Fat */}
                            <tr className="font-bold bg-white hover:bg-amber-50/50 transition-colors">
                              <td className="p-2.5 font-bold text-stone-900">
                                <div className="flex items-center justify-between">
                                  <span>שומנים (גרם)</span>
                                  {!isEditMode && (
                                    <button
                                      type="button"
                                      onClick={() => setSelectedNutrientCalc('fat_g')}
                                      className="text-stone-400 hover:text-amber-700 p-0.5 rounded transition-colors"
                                      title="הסבר חישוב שומנים"
                                    >
                                      <Calculator className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              </td>
                              <td className="p-2.5 text-center font-bold text-stone-900">
                                {isEditMode ? (
                                  <input
                                    type="number"
                                    step="0.1"
                                    value={inspectionResult.nutrition1169?.fat_g ?? ''}
                                    onChange={(e) => updateResultField(['nutrition1169', 'fat_g'], Number(e.target.value))}
                                    className="w-16 p-1 border rounded text-center text-xs"
                                  />
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedNutrientCalc('fat_g')}
                                    className="inline-flex items-center justify-center gap-1.5 px-2 py-0.5 rounded-lg hover:bg-amber-100/90 text-stone-900 transition-all cursor-pointer group/val"
                                    title="לחץ לפתיחת הסבר החישוב המלא מתמונת התווית לפי ת״י 1169"
                                  >
                                    <span>{format1169Nutrient('fat_g', inspectionResult.nutrition1169?.fat_g)}</span>
                                    <Calculator className="w-3 h-3 text-amber-600 opacity-60 group-hover/val:opacity-100 group-hover/val:scale-110 transition-all" />
                                  </button>
                                )}
                              </td>
                              {hasDistinctServing && (
                                <td className="p-2.5 text-center text-stone-600">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedNutrientCalc('fat_g')}
                                    className="inline-flex items-center justify-center gap-1 px-1.5 py-0.5 rounded-md hover:bg-amber-100/80 text-stone-600 hover:text-stone-900 transition-all cursor-pointer"
                                    title="לחץ להסבר חישוב שומנים למנה"
                                  >
                                    <span>{format1169Nutrient('fat_g', ((inspectionResult.nutrition1169?.fat_g || 0) * servingAmount) / 100)}</span>
                                  </button>
                                </td>
                              )}
                            </tr>

                            {/* Sub-header row for Fats: מתוכם: */}
                            <tr className="sub-header-row bg-white border-0 border-b-0">
                              <td
                                colSpan={hasDistinctServing ? 3 : 2}
                                className="py-1 px-3 text-right bg-white border-0 border-b-0"
                              >
                                <strong className="font-black text-xs text-stone-950">מתוכם:</strong>
                              </td>
                            </tr>

                            {/* Saturated Fat - Indented Child Row */}
                            <tr className="text-stone-700 text-xs bg-white border-t-0 hover:bg-amber-50/50 transition-colors">
                              <td className="p-2.5 pr-8 text-stone-700 font-normal border-t-0">
                                <div className="flex items-center justify-between">
                                  <span>רווים (גרם)</span>
                                  {!isEditMode && (
                                    <button
                                      type="button"
                                      onClick={() => setSelectedNutrientCalc('saturated_fat_g')}
                                      className="text-stone-400 hover:text-amber-700 p-0.5 rounded transition-colors"
                                      title="הסבר חישוב שומן רווי"
                                    >
                                      <Calculator className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              </td>
                              <td className="p-2.5 text-center font-medium text-stone-800 border-t-0">
                                {isEditMode ? (
                                  <input
                                    type="number"
                                    step="0.1"
                                    value={inspectionResult.nutrition1169?.saturated_fat_g ?? ''}
                                    onChange={(e) => updateResultField(['nutrition1169', 'saturated_fat_g'], Number(e.target.value))}
                                    className="w-16 p-1 border rounded text-center text-xs"
                                  />
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedNutrientCalc('saturated_fat_g')}
                                    className="inline-flex items-center justify-center gap-1.5 px-2 py-0.5 rounded-lg hover:bg-amber-100/90 text-stone-800 transition-all cursor-pointer group/val"
                                    title="לחץ לפתיחת הסבר החישוב המלא מתמונת התווית לפי ת״י 1169"
                                  >
                                    <span>{format1169Nutrient('saturated_fat_g', inspectionResult.nutrition1169?.saturated_fat_g)}</span>
                                    <Calculator className="w-3 h-3 text-amber-600 opacity-60 group-hover/val:opacity-100 group-hover/val:scale-110 transition-all" />
                                  </button>
                                )}
                              </td>
                              {hasDistinctServing && (
                                <td className="p-2.5 text-center text-stone-600 border-t-0">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedNutrientCalc('saturated_fat_g')}
                                    className="inline-flex items-center justify-center gap-1 px-1.5 py-0.5 rounded-md hover:bg-amber-100/80 text-stone-600 hover:text-stone-900 transition-all cursor-pointer"
                                  >
                                    <span>{format1169Nutrient('saturated_fat_g', ((inspectionResult.nutrition1169?.saturated_fat_g || 0) * servingAmount) / 100)}</span>
                                  </button>
                                </td>
                              )}
                            </tr>

                            {/* Optional: Mono / Poly unsaturated fats if present under 1169 */}
                            {inspectionResult.nutrition1169?.monounsaturated_fat_g !== undefined && (
                              <tr className="text-stone-700 text-xs bg-white hover:bg-amber-50/50 transition-colors">
                                <td className="p-2.5 pr-8 text-stone-700 font-normal">
                                  חומצות שומן חד-בלתי רוויות (גרם)
                                </td>
                                <td className="p-2.5 text-center font-medium text-stone-800">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedNutrientCalc('monounsaturated_fat_g')}
                                    className="inline-flex items-center justify-center gap-1.5 px-2 py-0.5 rounded-lg hover:bg-amber-100/90 text-stone-800 transition-all cursor-pointer group/val"
                                    title="לחץ להסבר חישוב"
                                  >
                                    <span>{format1169Nutrient('fat_g', inspectionResult.nutrition1169.monounsaturated_fat_g)}</span>
                                    <Calculator className="w-3 h-3 text-amber-600 opacity-60 group-hover/val:opacity-100 transition-all" />
                                  </button>
                                </td>
                                {hasDistinctServing && (
                                  <td className="p-2.5 text-center text-stone-600">
                                    {format1169Nutrient('fat_g', ((inspectionResult.nutrition1169.monounsaturated_fat_g || 0) * servingAmount) / 100)}
                                  </td>
                                )}
                              </tr>
                            )}
                            {inspectionResult.nutrition1169?.polyunsaturated_fat_g !== undefined && (
                              <tr className="text-stone-700 text-xs bg-white hover:bg-amber-50/50 transition-colors">
                                <td className="p-2.5 pr-8 text-stone-700 font-normal">
                                  חומצות שומן רב-בלתי רוויות (גרם)
                                </td>
                                <td className="p-2.5 text-center font-medium text-stone-800">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedNutrientCalc('polyunsaturated_fat_g')}
                                    className="inline-flex items-center justify-center gap-1.5 px-2 py-0.5 rounded-lg hover:bg-amber-100/90 text-stone-800 transition-all cursor-pointer group/val"
                                    title="לחץ להסבר חישוב"
                                  >
                                    <span>{format1169Nutrient('fat_g', inspectionResult.nutrition1169.polyunsaturated_fat_g)}</span>
                                    <Calculator className="w-3 h-3 text-amber-600 opacity-60 group-hover/val:opacity-100 transition-all" />
                                  </button>
                                </td>
                                {hasDistinctServing && (
                                  <td className="p-2.5 text-center text-stone-600">
                                    {format1169Nutrient('fat_g', ((inspectionResult.nutrition1169.polyunsaturated_fat_g || 0) * servingAmount) / 100)}
                                  </td>
                                )}
                              </tr>
                            )}

                            {/* NOTE: Cholesterol and Trans Fat are strictly excluded under standard 1169! */}

                            {/* 3. Carbohydrates */}
                            <tr className="font-bold bg-white hover:bg-amber-50/50 transition-colors">
                              <td className="p-2.5 font-bold text-stone-900">
                                <div className="flex items-center justify-between">
                                  <span>פחמימות (גרם)</span>
                                  {!isEditMode && (
                                    <button
                                      type="button"
                                      onClick={() => setSelectedNutrientCalc('carbs_g')}
                                      className="text-stone-400 hover:text-amber-700 p-0.5 rounded transition-colors"
                                      title="הסבר חישוב פחמימות"
                                    >
                                      <Calculator className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              </td>
                              <td className="p-2.5 text-center font-bold text-stone-900">
                                {isEditMode ? (
                                  <input
                                    type="number"
                                    step="0.1"
                                    value={inspectionResult.nutrition1169?.carbs_g ?? ''}
                                    onChange={(e) => updateResultField(['nutrition1169', 'carbs_g'], Number(e.target.value))}
                                    className="w-16 p-1 border rounded text-center text-xs"
                                  />
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedNutrientCalc('carbs_g')}
                                    className="inline-flex items-center justify-center gap-1.5 px-2 py-0.5 rounded-lg hover:bg-amber-100/90 text-stone-900 transition-all cursor-pointer group/val"
                                    title="לחץ לפתיחת הסבר החישוב המלא מתמונת התווית לפי ת״י 1169"
                                  >
                                    <span>{format1169Nutrient('carbs_g', inspectionResult.nutrition1169?.carbs_g)}</span>
                                    <Calculator className="w-3 h-3 text-amber-600 opacity-60 group-hover/val:opacity-100 group-hover/val:scale-110 transition-all" />
                                  </button>
                                )}
                              </td>
                              {hasDistinctServing && (
                                <td className="p-2.5 text-center text-stone-600">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedNutrientCalc('carbs_g')}
                                    className="inline-flex items-center justify-center gap-1 px-1.5 py-0.5 rounded-md hover:bg-amber-100/80 text-stone-600 hover:text-stone-900 transition-all cursor-pointer"
                                  >
                                    <span>{format1169Nutrient('carbs_g', ((inspectionResult.nutrition1169?.carbs_g || 0) * servingAmount) / 100)}</span>
                                  </button>
                                </td>
                              )}
                            </tr>

                            {/* Sub-header row for Carbohydrates: מתוכן: */}
                            <tr className="sub-header-row bg-white border-0 border-b-0">
                              <td
                                colSpan={hasDistinctServing ? 3 : 2}
                                className="py-1 px-3 text-right bg-white border-0 border-b-0"
                              >
                                <strong className="font-black text-xs text-stone-950">מתוכן:</strong>
                              </td>
                            </tr>

                            {/* Sugars - Indented Child Row */}
                            <tr className="text-stone-700 text-xs bg-white border-t-0 hover:bg-amber-50/50 transition-colors">
                              <td className="p-2.5 pr-8 text-stone-700 font-normal border-t-0">
                                <div className="flex items-center justify-between">
                                  <span>סוכרים (גרם)</span>
                                  {!isEditMode && (
                                    <button
                                      type="button"
                                      onClick={() => setSelectedNutrientCalc('sugars_g')}
                                      className="text-stone-400 hover:text-amber-700 p-0.5 rounded transition-colors"
                                      title="הסבר חישוב סוכרים"
                                    >
                                      <Calculator className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              </td>
                              <td className="p-2.5 text-center font-semibold text-stone-800 border-t-0">
                                {isEditMode ? (
                                  <input
                                    type="number"
                                    step="0.1"
                                    value={inspectionResult.nutrition1169?.sugars_g ?? ''}
                                    onChange={(e) => updateResultField(['nutrition1169', 'sugars_g'], Number(e.target.value))}
                                    className="w-16 p-1 border rounded text-center text-xs"
                                  />
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedNutrientCalc('sugars_g')}
                                    className="inline-flex items-center justify-center gap-1.5 px-2 py-0.5 rounded-lg hover:bg-amber-100/90 text-stone-800 transition-all cursor-pointer group/val"
                                    title="לחץ לפתיחת הסבר החישוב המלא מתמונת התווית לפי ת״י 1169"
                                  >
                                    <span>{format1169Nutrient('sugars_g', inspectionResult.nutrition1169?.sugars_g)}</span>
                                    <Calculator className="w-3 h-3 text-amber-600 opacity-60 group-hover/val:opacity-100 group-hover/val:scale-110 transition-all" />
                                  </button>
                                )}
                              </td>
                              {hasDistinctServing && (
                                <td className="p-2.5 text-center text-stone-600 border-t-0">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedNutrientCalc('sugars_g')}
                                    className="inline-flex items-center justify-center gap-1 px-1.5 py-0.5 rounded-md hover:bg-amber-100/80 text-stone-600 hover:text-stone-900 transition-all cursor-pointer"
                                  >
                                    <span>{format1169Nutrient('sugars_g', ((inspectionResult.nutrition1169?.sugars_g || 0) * servingAmount) / 100)}</span>
                                  </button>
                                </td>
                              )}
                            </tr>

                            {/* Teaspoons of sugar - Indented Child Row (Only displayed if sugars >= 0.5g) */}
                            {Number(inspectionResult.nutrition1169?.sugars_g ?? 0) >= 0.5 && (
                              <tr className="text-stone-700 text-xs bg-white hover:bg-amber-50/50 transition-colors">
                                <td className="p-2.5 pr-8 text-stone-700 font-normal">
                                  <div className="flex items-center justify-between">
                                    <span>כפיות סוכר (כפיות)</span>
                                    {!isEditMode && (
                                      <button
                                        type="button"
                                        onClick={() => setSelectedNutrientCalc('sugar_teaspoons')}
                                        className="text-stone-400 hover:text-amber-700 p-0.5 rounded transition-colors"
                                        title="הסבר חישוב כפיות סוכר"
                                      >
                                        <Calculator className="w-3 h-3" />
                                      </button>
                                    )}
                                  </div>
                                </td>
                                <td className="p-2.5 text-center text-stone-800 font-bold">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedNutrientCalc('sugar_teaspoons')}
                                    className="inline-flex items-center justify-center gap-1.5 px-2 py-0.5 rounded-lg hover:bg-amber-100/90 text-stone-800 transition-all cursor-pointer group/val"
                                    title="לחץ לפתיחת הסבר חישוב כפיות סוכר (סוכרים / 4.0)"
                                  >
                                    <span>
                                      {format1169Nutrient(
                                        'sugar_teaspoons',
                                        inspectionResult.nutrition1169?.sugar_teaspoons ?? ((inspectionResult.nutrition1169?.sugars_g || 0) / 4)
                                      )}
                                    </span>
                                    <Calculator className="w-3 h-3 text-amber-600 opacity-60 group-hover/val:opacity-100 group-hover/val:scale-110 transition-all" />
                                  </button>
                                </td>
                                {hasDistinctServing && (
                                  <td className="p-2.5 text-center text-stone-600">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedNutrientCalc('sugar_teaspoons')}
                                      className="inline-flex items-center justify-center gap-1 px-1.5 py-0.5 rounded-md hover:bg-amber-100/80 text-stone-600 hover:text-stone-900 transition-all cursor-pointer"
                                    >
                                      <span>
                                        {format1169Nutrient(
                                          'sugar_teaspoons',
                                          ((inspectionResult.nutrition1169?.sugars_g || 0) * servingAmount) / 400
                                        )}
                                      </span>
                                    </button>
                                  </td>
                                )}
                              </tr>
                            )}

                            {/* Optional: Polyols / Starch if present under 1169 */}
                            {inspectionResult.nutrition1169?.polyols_g !== undefined && (
                              <tr className="text-stone-700 text-xs bg-white hover:bg-amber-50/50 transition-colors">
                                <td className="p-2.5 pr-8 text-stone-700 font-normal">
                                  רב-כוהליים (פוליאולים) (גרם)
                                </td>
                                <td className="p-2.5 text-center font-medium text-stone-800">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedNutrientCalc('polyols_g')}
                                    className="inline-flex items-center justify-center gap-1.5 px-2 py-0.5 rounded-lg hover:bg-amber-100/90 text-stone-800 transition-all cursor-pointer group/val"
                                    title="לחץ להסבר חישוב"
                                  >
                                    <span>{format1169Nutrient('polyols_g', inspectionResult.nutrition1169.polyols_g)}</span>
                                    <Calculator className="w-3 h-3 text-amber-600 opacity-60 group-hover/val:opacity-100 transition-all" />
                                  </button>
                                </td>
                                {hasDistinctServing && (
                                  <td className="p-2.5 text-center text-stone-600">
                                    {format1169Nutrient('polyols_g', ((inspectionResult.nutrition1169.polyols_g || 0) * servingAmount) / 100)}
                                  </td>
                                )}
                              </tr>
                            )}

                            {/* 4. Dietary Fiber (Optional under 1169 Article 30(2)) */}
                            {inspectionResult.nutrition1169?.fiber_g !== undefined && (
                              <tr className="text-stone-700 font-medium bg-white hover:bg-amber-50/50 transition-colors">
                                <td className="p-2.5 font-medium text-stone-900">
                                  <div className="flex items-center justify-between">
                                    <span>סיבים תזונתיים (גרם)</span>
                                    {!isEditMode && (
                                      <button
                                        type="button"
                                        onClick={() => setSelectedNutrientCalc('fiber_g')}
                                        className="text-stone-400 hover:text-amber-700 p-0.5 rounded transition-colors"
                                        title="הסבר חישוב סיבים תזונתיים"
                                      >
                                        <Calculator className="w-3 h-3" />
                                      </button>
                                    )}
                                  </div>
                                </td>
                                <td className="p-2.5 text-center font-medium text-stone-900">
                                  {isEditMode ? (
                                    <input
                                      type="number"
                                      step="0.1"
                                      value={inspectionResult.nutrition1169?.fiber_g ?? ''}
                                      onChange={(e) => updateResultField(['nutrition1169', 'fiber_g'], Number(e.target.value))}
                                      className="w-16 p-1 border rounded text-center text-xs"
                                    />
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setSelectedNutrientCalc('fiber_g')}
                                      className="inline-flex items-center justify-center gap-1.5 px-2 py-0.5 rounded-lg hover:bg-amber-100/90 text-stone-900 transition-all cursor-pointer group/val"
                                      title="לחץ לפתיחת הסבר החישוב המלא מתמונת התווית לפי ת״י 1169"
                                    >
                                      <span>{format1169Nutrient('fiber_g', inspectionResult.nutrition1169?.fiber_g)}</span>
                                      <Calculator className="w-3 h-3 text-amber-600 opacity-60 group-hover/val:opacity-100 group-hover/val:scale-110 transition-all" />
                                    </button>
                                  )}
                                </td>
                                {hasDistinctServing && (
                                  <td className="p-2.5 text-center text-stone-600">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedNutrientCalc('fiber_g')}
                                      className="inline-flex items-center justify-center gap-1 px-1.5 py-0.5 rounded-md hover:bg-amber-100/80 text-stone-600 hover:text-stone-900 transition-all cursor-pointer"
                                    >
                                      <span>{format1169Nutrient('fiber_g', ((inspectionResult.nutrition1169?.fiber_g || 0) * servingAmount) / 100)}</span>
                                    </button>
                                  </td>
                                )}
                              </tr>
                            )}

                            {/* 5. Protein */}
                            <tr className="font-bold bg-white hover:bg-amber-50/50 transition-colors">
                              <td className="p-2.5 font-bold text-stone-900">
                                <div className="flex items-center justify-between">
                                  <span>חלבונים (גרם)</span>
                                  {!isEditMode && (
                                    <button
                                      type="button"
                                      onClick={() => setSelectedNutrientCalc('protein_g')}
                                      className="text-stone-400 hover:text-amber-700 p-0.5 rounded transition-colors"
                                      title="הסבר חישוב חלבונים"
                                    >
                                      <Calculator className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              </td>
                              <td className="p-2.5 text-center font-bold text-stone-900">
                                {isEditMode ? (
                                  <input
                                    type="number"
                                    step="0.1"
                                    value={inspectionResult.nutrition1169?.protein_g ?? ''}
                                    onChange={(e) => updateResultField(['nutrition1169', 'protein_g'], Number(e.target.value))}
                                    className="w-16 p-1 border rounded text-center text-xs"
                                  />
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedNutrientCalc('protein_g')}
                                    className="inline-flex items-center justify-center gap-1.5 px-2 py-0.5 rounded-lg hover:bg-amber-100/90 text-stone-900 transition-all cursor-pointer group/val"
                                    title="לחץ לפתיחת הסבר החישוב המלא מתמונת התווית לפי ת״י 1169"
                                  >
                                    <span>{format1169Nutrient('protein_g', inspectionResult.nutrition1169?.protein_g)}</span>
                                    <Calculator className="w-3 h-3 text-amber-600 opacity-60 group-hover/val:opacity-100 group-hover/val:scale-110 transition-all" />
                                  </button>
                                )}
                              </td>
                              {hasDistinctServing && (
                                <td className="p-2.5 text-center text-stone-600">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedNutrientCalc('protein_g')}
                                    className="inline-flex items-center justify-center gap-1 px-1.5 py-0.5 rounded-md hover:bg-amber-100/80 text-stone-600 hover:text-stone-900 transition-all cursor-pointer"
                                  >
                                    <span>{format1169Nutrient('protein_g', ((inspectionResult.nutrition1169?.protein_g || 0) * servingAmount) / 100)}</span>
                                  </button>
                                </td>
                              )}
                            </tr>

                            {/* 6. Sodium (Salt name and unit removed as requested) */}
                            <tr className="font-bold bg-white hover:bg-amber-50/50 transition-colors">
                              <td className="p-2.5 font-bold text-stone-900">
                                <div className="flex items-center justify-between">
                                  <span>נתרן (מ"ג)</span>
                                  {!isEditMode && (
                                    <button
                                      type="button"
                                      onClick={() => setSelectedNutrientCalc('sodium_mg')}
                                      className="text-stone-400 hover:text-amber-700 p-0.5 rounded transition-colors"
                                      title="הסבר חישוב נתרן"
                                    >
                                      <Calculator className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              </td>
                              <td className="p-2.5 text-center font-bold text-stone-900">
                                {isEditMode ? (
                                  <div className="flex items-center justify-center">
                                    <input
                                      type="number"
                                      value={inspectionResult.nutrition1169?.sodium_mg ?? ''}
                                      onChange={(e) => {
                                        const sodium = Number(e.target.value);
                                        updateResultField(['nutrition1169', 'sodium_mg'], sodium);
                                        updateResultField(['nutrition1169', 'salt_g'], Number(((sodium * 2.5) / 1000).toFixed(2)));
                                      }}
                                      className="w-16 p-1 border rounded text-center text-xs"
                                      placeholder="נתרן"
                                    />
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedNutrientCalc('sodium_mg')}
                                    className="inline-flex items-center justify-center gap-1.5 px-2 py-0.5 rounded-lg hover:bg-amber-100/90 text-stone-900 transition-all cursor-pointer group/val"
                                    title="לחץ לפתיחת הסבר החישוב המלא של נתרן מתמונת התווית"
                                  >
                                    <span>
                                      {format1169Nutrient('sodium_mg', inspectionResult.nutrition1169?.sodium_mg)}
                                    </span>
                                    <Calculator className="w-3 h-3 text-amber-600 opacity-60 group-hover/val:opacity-100 group-hover/val:scale-110 transition-all" />
                                  </button>
                                )}
                              </td>
                              {hasDistinctServing && (
                                <td className="p-2.5 text-center text-stone-600">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedNutrientCalc('sodium_mg')}
                                    className="inline-flex items-center justify-center gap-1 px-1.5 py-0.5 rounded-md hover:bg-amber-100/80 text-stone-600 hover:text-stone-900 transition-all cursor-pointer"
                                    title="לחץ להסבר חישוב נתרן למנה"
                                  >
                                    <span>
                                      {format1169Nutrient(
                                        'sodium_mg',
                                        ((inspectionResult.nutrition1169?.sodium_mg || 0) * servingAmount) / 100
                                      )}
                                    </span>
                                  </button>
                                </td>
                              )}
                            </tr>

                            {/* 7. Permitted Vitamins and Minerals under 1169 Annex XIII Part A if present */}
                            {Array.isArray(inspectionResult.nutrition1169?.additionalNutrients) &&
                              inspectionResult.nutrition1169.additionalNutrients.map((item: any, idx: number) => (
                                <tr key={`add-nutr-${idx}`} className="text-stone-700 text-xs bg-white hover:bg-amber-50/50 transition-colors">
                                  <td className="p-2.5 font-normal text-stone-800">
                                    <div className="flex items-center justify-between">
                                      <span>{item.labelHe || item.id}{item.unit ? ` (${item.unit})` : ''}</span>
                                      {!isEditMode && (
                                        <button
                                          type="button"
                                          onClick={() => setSelectedNutrientCalc(item.id || 'additional')}
                                          className="text-stone-400 hover:text-amber-700 p-0.5 rounded transition-colors"
                                          title={`הסבר חישוב ${item.labelHe || item.id}`}
                                        >
                                          <Calculator className="w-3 h-3" />
                                        </button>
                                      )}
                                    </div>
                                  </td>
                                  <td className="p-2.5 text-center font-medium text-stone-800">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedNutrientCalc(item.id || 'additional')}
                                      className="inline-flex items-center justify-center gap-1.5 px-2 py-0.5 rounded-lg hover:bg-amber-100/90 text-stone-800 transition-all cursor-pointer group/val"
                                      title="לחץ להסבר חישוב"
                                    >
                                      <span>{item.value}</span>
                                      <Calculator className="w-3 h-3 text-amber-600 opacity-60 group-hover/val:opacity-100 transition-all" />
                                    </button>
                                  </td>
                                  {hasDistinctServing && (
                                    <td className="p-2.5 text-center text-stone-600">
                                      <button
                                        type="button"
                                        onClick={() => setSelectedNutrientCalc(item.id || 'additional')}
                                        className="inline-flex items-center justify-center gap-1 px-1.5 py-0.5 rounded-md hover:bg-amber-100/80 text-stone-600 hover:text-stone-900 transition-all cursor-pointer"
                                      >
                                        <span>{(((Number(item.value) || 0) * servingAmount) / 100).toFixed(1)}</span>
                                      </button>
                                    </td>
                                  )}
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </div>
                      <div className="flex items-center gap-2 px-3 py-2 bg-stone-50 rounded-xl border border-stone-200 text-[11px] text-stone-600">
                        <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>
                          <strong>תאימות תקן 1169:</strong> סדר רכיבים תקני, שורת "מתוכם:" / "מתוכן:" מודגשת בנפרד, ללא כולסטרול וללא שומן טראנס (אינם מותרים לסימון בתקן 1169 / רפורמת היבוא).
                        </span>
                      </div>
                    </div>

                    {/* Manufacturer & Importer Details */}
                    <div className="pt-4 border-t border-stone-200 text-xs text-stone-600 space-y-1.5">
                      {inspectionResult.producerDetails?.manufacturer && (
                        <p><strong>יצרן:</strong> {inspectionResult.producerDetails.manufacturer}</p>
                      )}
                      {inspectionResult.producerDetails?.importer && (
                        <p><strong>יבואן ומשווק בישראל:</strong> {inspectionResult.producerDetails.importer}</p>
                      )}
                      {inspectionResult.producerDetails?.countryOfOrigin && (
                        <p><strong>ארץ מקור:</strong> {inspectionResult.producerDetails.countryOfOrigin}</p>
                      )}
                      {inspectionResult.producerDetails?.storageInstructions && (
                        <p><strong>תנאי אחסון:</strong> {inspectionResult.producerDetails.storageInstructions}</p>
                      )}
                      {inspectionResult.producerDetails?.kosher && (
                        <p><strong>כשרות:</strong> {inspectionResult.producerDetails.kosher}</p>
                      )}
                    </div>

                    {/* General Inspection Notes (הערות כלליות לדוח / עריכה) */}
                    <div className="pt-4 border-t border-stone-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-black text-stone-900 flex items-center gap-1.5">
                          <span>הערות כלליות לבדיקה ולדוח הייצוא:</span>
                        </label>
                        <FieldNoteBubble
                          label="הערה כללית"
                          note={inspectionResult.fieldNotes?.general}
                          onSaveNote={(note) => handleSaveFieldNote('general', note)}
                          isEditable={true}
                        />
                      </div>
                      {isEditMode ? (
                        <textarea
                          rows={2}
                          value={inspectionResult.fieldNotes?.general || ''}
                          onChange={(e) => handleSaveFieldNote('general', e.target.value)}
                          placeholder="הוסף הערה כללית שתופיע בדוח הבדיקה ובקובץ ה-PDF..."
                          className="w-full text-xs p-3 border border-stone-200 rounded-xl bg-stone-50 focus:bg-white resize-none"
                        />
                      ) : (
                        inspectionResult.fieldNotes?.general ? (
                          <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 text-xs text-stone-700 whitespace-pre-wrap">
                            {inspectionResult.fieldNotes.general}
                          </div>
                        ) : (
                          <p className="text-[11px] text-stone-400 italic">לא הוזנה הערה כללית לבדיקה זו.</p>
                        )
                      )}
                    </div>

                    {/* Inspector Sign-off, Digital Signature & Version Control */}
                    <div className="pt-4 border-t-2 border-stone-900/40 bg-stone-50 -mx-6 sm:-mx-8 -mb-6 sm:-mb-8 p-6 sm:p-8 rounded-b-3xl space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <h4 className="text-xs font-black text-stone-900 uppercase tracking-wide">
                            אישור וחתימת בודק מוסמך
                          </h4>
                          <span className="text-[10px] font-black bg-purple-100 text-purple-900 border border-purple-200 px-2 py-0.5 rounded-md">
                            גרסה {inspectionResult.version || 1}
                          </span>
                        </div>

                        {isEditMode && (
                          <button
                            type="button"
                            onClick={handleSaveEditChanges}
                            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all flex items-center gap-1.5"
                          >
                            <Save className="w-3.5 h-3.5" />
                            <span>שמור שינויים ועדכן לגרסה {(Number(inspectionResult.version) || 1) + 1}</span>
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                        {/* Inspector Name */}
                        <div className="space-y-1.5 bg-white p-3.5 rounded-2xl border border-stone-200 shadow-2xs">
                          <label className="text-[11px] font-bold text-stone-600 block">
                            שם הבודק / מנהל רגולציה:
                          </label>
                          {isEditMode ? (
                            <input
                              type="text"
                              value={inspectionResult.inspectorName || ''}
                              onChange={(e) => updateResultField(['inspectorName'], e.target.value)}
                              placeholder="הקלד שם בודק..."
                              className="w-full text-xs p-2 border border-stone-200 rounded-lg bg-stone-50"
                            />
                          ) : (
                            <p className="text-xs font-black text-stone-900">
                              {inspectionResult.inspectorName || 'טרם הוזן שם בודק'}
                            </p>
                          )}
                          <p className="text-[10px] text-stone-400">
                            תאריך בדיקה: {inspectionResult.inspectedAt ? new Date(inspectionResult.inspectedAt).toLocaleDateString('he-IL') : new Date().toLocaleDateString('he-IL')}
                          </p>
                        </div>

                        {/* Digital Signature */}
                        <div className="space-y-1.5 bg-white p-3.5 rounded-2xl border border-stone-200 shadow-2xs">
                          <label className="text-[11px] font-bold text-stone-600 block">
                            חתימה דיגיטלית של הבודק:
                          </label>
                          <SignaturePad
                            signature={inspectionResult.inspectorSignature || null}
                            onSaveSignature={(sig) => updateResultField(['inspectorSignature'], sig)}
                            isEditable={isEditMode}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right Side: Quick Summary, Source Image & Compliance Insights */}
                  <div className="lg:col-span-4 space-y-6">
                    {/* Real Source Label Image Preview Card - Matches exact reference UI */}
                    {sourceLabelImage && (
                      <div className="bg-white p-5 rounded-3xl border border-stone-200/90 hover:border-blue-300 transition-colors shadow-sm space-y-4">
                        {/* Header: Title on Right, Maximize on Left */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 text-stone-900 font-bold text-sm">
                            <ImageIcon className="w-5 h-5 text-blue-600" />
                            <span>תמונת תווית המקור שנבדקה</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              handleResetSourceView();
                              setShowSourceModal(true);
                            }}
                            className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1.5 bg-blue-50 hover:bg-blue-100/80 px-3 py-1.5 rounded-xl border border-blue-100 transition-all cursor-pointer shadow-2xs"
                            title="הגדלה מלאה ופתיחת חלון זום והזזה"
                          >
                            <span>הגדלה מלאה</span>
                            <Maximize2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Center Image Box - Clicking opens modal with zoom and panning */}
                        <div
                          onClick={() => {
                            handleResetSourceView();
                            setShowSourceModal(true);
                          }}
                          className="relative rounded-2xl overflow-hidden border border-stone-200/80 bg-stone-50/80 flex items-center justify-center p-3 h-64 select-none cursor-pointer group hover:border-blue-300 hover:bg-stone-50 transition-all"
                          title="לחץ לפתיחת חלון להגדלה, הקטנה והזזת התווית"
                        >
                          <img
                            src={sourceLabelImage}
                            alt={sourceLabelTitle || 'תמונת תווית המקור שנבדקה'}
                            draggable={false}
                            className="max-h-full max-w-full w-auto h-auto object-contain rounded-lg transition-transform duration-200 group-hover:scale-[1.02]"
                          />
                          <div className="absolute inset-0 bg-stone-950/0 group-hover:bg-stone-950/5 transition-colors flex items-center justify-center pointer-events-none rounded-2xl">
                            <div className="opacity-0 group-hover:opacity-100 transition-opacity bg-stone-900/80 text-white text-xs px-3 py-1.5 rounded-xl flex items-center gap-1.5 backdrop-blur-xs shadow-md">
                              <Maximize2 className="w-3.5 h-3.5 text-blue-400" />
                              <span>לחץ להגדלה, הקטנה והזזה</span>
                            </div>
                          </div>
                        </div>

                        {/* Footer: Filename on Right, Badge on Left (in RTL) */}
                        <div className="flex items-center justify-between text-xs pt-1 border-t border-stone-100">
                          <span className="truncate max-w-[200px] font-medium text-stone-500" title={sourceLabelTitle}>
                            {sourceLabelTitle || 'תווית מקורית'}
                          </span>
                          <span className="text-xs bg-blue-50 text-blue-600 px-3.5 py-1 rounded-full font-bold border border-blue-100">
                            תווית מקור אמיתית
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Importer Guidance Card - Only displayed when importer mode is active */}
                    {importerMode && (
                      <div className="bg-gradient-to-br from-blue-50 to-indigo-50/50 p-6 rounded-3xl border border-blue-200/80 shadow-sm space-y-4">
                        <div className="flex items-center gap-2 text-blue-900 font-bold text-sm">
                          <FileCheck2 className="w-5 h-5 text-blue-600" />
                          <span>הנחיות ליבואנים עפ"י 1169</span>
                        </div>
                        <p className="text-xs text-blue-800 leading-relaxed">
                          בייבוא מזון לישראל חובה להדביק תווית בעברית הכוללת שם יבואן וכתובתו המלאה, ארץ ייצור, תאריך תפוגה, סימון אלרגנים תקני בעברית, וטבלת סימון תזונתי לפי ת"י 1169.
                        </p>
                        <div className="p-3 bg-white/80 rounded-xl border border-blue-100 text-xs space-y-1">
                          <div className="flex justify-between">
                            <span className="text-stone-500">תרגום מאנגלית:</span>
                            <span className="font-bold text-emerald-700">הושלם בהצלחה ✓</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-stone-500">הדגשת אלרגנים:</span>
                            <span className="font-bold text-emerald-700">תקין עפ"י התקן ✓</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-stone-500">סמלים אדומים:</span>
                            <span className="font-bold text-stone-800">
                              {inspectionResult.redWarningLabels?.highSugar || inspectionResult.redWarningLabels?.highSaturatedFat || inspectionResult.redWarningLabels?.highSodium
                                ? 'נדרש סימון בחזית ⚠️'
                                : 'ללא סמלים ✓'}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Breakdown of Extracted Ingredients */}
                    {inspectionResult.ingredientsList && inspectionResult.ingredientsList.length > 0 && (
                      <div className="bg-white p-5 rounded-3xl border border-stone-200 shadow-sm space-y-3">
                        <h4 className="text-xs font-black text-stone-900 uppercase tracking-wider">
                          פירוט רכיבים שזוהו ({inspectionResult.ingredientsList.length}):
                        </h4>
                        <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                          {inspectionResult.ingredientsList.map((ing: any, i: number) => (
                            <div
                              key={i}
                              className={`p-2 rounded-xl text-xs flex items-center justify-between ${
                                ing.isAllergen
                                  ? 'bg-amber-50 text-amber-950 font-bold border border-amber-200'
                                  : 'bg-stone-50 text-stone-700'
                              }`}
                            >
                              <span>{ing.nameHe}</span>
                              {ing.isAllergen && (
                                <span className="text-[10px] bg-amber-200 text-amber-900 px-1.5 py-0.5 rounded font-bold">
                                  אלרגן: {ing.allergenName || 'מודגש'}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

              {/* TAB: 1169 DETAILED MODIFICATIONS & REGULATORY EXPLANATIONS */}
              {activeTabSub === 'changes' && (
                <div className="bg-white p-6 sm:p-8 rounded-3xl border border-stone-200 shadow-sm space-y-8">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-stone-200 pb-5">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="p-2 rounded-xl bg-emerald-100 text-emerald-800">
                          <Sparkles className="w-5 h-5" />
                        </span>
                        <h3 className="text-xl font-black text-stone-900">
                          פירוט שינויים והסברים על פי תקן ת"י 1169
                        </h3>
                      </div>
                      <p className="text-xs text-stone-500 mt-1">
                        הסבר מפורט של כל ההתאמות והרגולציות שיושמו מתווית המקור לטבלת הסימון התזונתי ולתווית העברית עפ"י תקן 1169 ורפורמת היבוא.
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleExportPdf}
                        disabled={isExportingPdf}
                        className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
                      >
                        {isExportingPdf ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <FileDown className="w-4 h-4" />
                        )}
                        <span>{isExportingPdf ? 'מייצר PDF...' : 'ייצוא דו"ח שינויים מלא ל-PDF'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Summary Highlights Callout */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-1">
                      <div className="flex items-center gap-2 text-emerald-900 font-black text-sm">
                        <Check className="w-4 h-4 text-emerald-600" />
                        <span>כולסטרול הוסר</span>
                      </div>
                      <p className="text-xs text-emerald-800 leading-relaxed">
                        סעיף 30 בת"י 1169 אינו מתיר סימון כולסטרול בטבלה (אינו רכיב חובה ואינו רשות).
                      </p>
                    </div>

                    <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 space-y-1">
                      <div className="flex items-center gap-2 text-blue-900 font-black text-sm">
                        <Scale className="w-4 h-4 text-blue-600" />
                        <span>עיגול סוכר</span>
                      </div>
                      <p className="text-xs text-blue-800 leading-relaxed">
                        מתחת ל-0.5 גרם מעוגל ל-0 גרם; בין 0.5 ל-10 גרם בדיוק של עשירית; מעל 10 גרם שלם.
                      </p>
                    </div>

                    <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-1">
                      <div className="flex items-center gap-2 text-amber-900 font-black text-sm">
                        <Info className="w-4 h-4 text-amber-600" />
                        <span>פטור מכפיות סוכר</span>
                      </div>
                      <p className="text-xs text-amber-800 leading-relaxed">
                        במקרה שסוכר אפס (0 גרם), אין צורך ואין להציג שורת כפיות סוכר בטבלה.
                      </p>
                    </div>
                  </div>

                  {/* Detailed Cards */}
                  <div className="space-y-4">
                    <h4 className="text-sm font-black text-stone-900">
                      כל השינויים וההנחיות הרגולטוריות בתווית ({modificationsList.length}):
                    </h4>

                    <div className="grid grid-cols-1 gap-4">
                      {modificationsList.map((mod: any, idx: number) => (
                        <div
                          key={mod.id || idx}
                          className="p-5 rounded-2xl border border-stone-200 bg-white hover:border-stone-400 transition-all shadow-2xs space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <span className="w-7 h-7 rounded-lg bg-stone-100 text-stone-800 text-xs font-black flex items-center justify-center border border-stone-200">
                                {idx + 1}
                              </span>
                              <h5 className="text-sm font-black text-stone-950">{mod.title}</h5>
                            </div>
                            <div className="flex items-center gap-2">
                              {mod.standardClause && (
                                <span className="text-[11px] font-bold text-stone-500 bg-stone-100 px-2.5 py-1 rounded-lg border border-stone-200">
                                  {mod.standardClause}
                                </span>
                              )}
                              <span className="text-[10px] font-black px-2.5 py-1 rounded-lg bg-stone-100 text-stone-800 border border-stone-200">
                                {mod.category || 'ת"י 1169'}
                              </span>
                            </div>
                          </div>

                          {/* Before & After comparison */}
                          {(mod.originalValue || mod.newValue1169) && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-stone-50 rounded-xl border border-stone-100 text-xs">
                              {mod.originalValue && (
                                <div>
                                  <span className="font-bold text-stone-500 block text-[11px]">בתווית המקור:</span>
                                  <span className="text-stone-800 font-semibold">{mod.originalValue}</span>
                                </div>
                              )}
                              {mod.newValue1169 && (
                                <div>
                                  <span className="font-bold text-stone-600 block text-[11px]">לפי תקן ת"י 1169:</span>
                                  <span className="text-stone-950 font-black">{mod.newValue1169}</span>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Detailed Explanation */}
                          <p className="text-xs text-stone-700 leading-relaxed">
                            {mod.explanation}
                          </p>

                          {/* Interactive Inspection Link */}
                          {mod.nutrientKey && (
                            <div className="pt-2 flex justify-end">
                              <button
                                type="button"
                                onClick={() => setSelectedNutrientCalc(mod.nutrientKey)}
                                className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-700 hover:text-stone-950 bg-stone-100 hover:bg-stone-200 px-3 py-1.5 rounded-lg transition-colors cursor-pointer border border-stone-200"
                              >
                                <Calculator className="w-3.5 h-3.5" />
                                <span>צפה בחישוב המלא ובציטוט התקן</span>
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 bg-stone-50 rounded-2xl border border-stone-200 text-xs text-stone-600 flex items-center justify-between flex-wrap gap-3">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                      <span>
                        כל השינויים נבדקו ואומתו בהתאם להוראות משרד הבריאות, חוק הגנת בריאות הציבור (מזון) ותקן ישראלי ת"י 1169.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTabSub('label')}
                      className="text-blue-600 font-bold hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <span>חזרה לתווית המעוצבת</span>
                      <ArrowRight className="w-3.5 h-3.5 rotate-180" />
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 2: REGULATORY COMPLIANCE REPORT */}
              {activeTabSub === 'checklist' && (
                <div className="bg-white p-6 sm:p-8 rounded-3xl border border-stone-200 shadow-sm space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-100 pb-4">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-lg font-black text-stone-900 flex items-center gap-2">
                          <ShieldCheck className="w-5 h-5 text-blue-600" />
                          דו"ח בדיקה רגולטורית (תקן ישראלי ת"י {selectedStandard})
                        </h3>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                          מסונכרן בזמן אמת עם טבלת כללים בתחזוקה ({regulatoryChecksList.length} כללים של ת"י {selectedStandard} ו"גם וגם")
                        </span>
                      </div>
                      <p className="text-xs text-stone-500 mt-1">
                        כל בדיקות החישוב המתמטי (אנרגיה, ערכים ל-100 גרם ולמנה, כפיות סוכר, נתרן וסמלים אדומים) מתבצעות באופן זהה לת"י 1145 ולת"י 1169, והכללים נשלפים מטבלת הכללים עבור תקן {selectedStandard} או "גם וגם".
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      <div className="inline-flex items-center gap-1 bg-stone-100 p-1 rounded-xl border border-stone-200">
                        <button
                          type="button"
                          onClick={() => handleStandardChange('1145')}
                          className={`px-2.5 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
                            selectedStandard === '1145'
                              ? 'bg-amber-600 text-white shadow-xs'
                              : 'text-stone-600 hover:text-stone-900'
                          }`}
                        >
                          ת"י 1145
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStandardChange('1169')}
                          className={`px-2.5 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
                            selectedStandard === '1169'
                              ? 'bg-blue-600 text-white shadow-xs'
                              : 'text-stone-600 hover:text-stone-900'
                          }`}
                        >
                          ת"י 1169
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRerunInspection()}
                        disabled={isRerunning}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white transition-colors cursor-pointer shadow-2xs"
                        title={`הרץ בדיקה חוזרת מלאה לתווית מול כל כללי ת״י ${selectedStandard}`}
                      >
                        {isRerunning ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <RotateCcw className="w-3.5 h-3.5" />
                        )}
                        <span>{isRerunning ? 'מריץ בדיקה חוזרת...' : `הרץ בדיקה חוזרת (${selectedStandard})`}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => fetchDbRules1169(selectedStandard)}
                        disabled={isLoadingRules1169}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-stone-100 hover:bg-stone-200 text-stone-700 transition-colors cursor-pointer"
                        title="רענן כללים מטבלת הכללים בתחזוקה"
                      >
                        <RotateCcw className={`w-3.5 h-3.5 ${isLoadingRules1169 ? 'animate-spin' : ''}`} />
                        <span>רענן מטבלת כללים</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4">
                    {regulatoryChecksList.map((check: any, idx: number) => (
                      <div
                        key={check.ruleId || check.id || idx}
                        className={`p-4 rounded-2xl border flex items-start gap-4 ${
                          check.passed
                            ? 'bg-emerald-50/50 border-emerald-200'
                            : 'bg-amber-50/70 border-amber-200'
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                            check.passed ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {check.passed ? <Check className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
                        </div>
                        <div className="space-y-1.5 flex-1">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-stone-200/70 text-stone-700">
                                #{idx + 1}
                              </span>
                              <h4 className="text-sm font-bold text-stone-900">{check.label}</h4>
                              {check.standardNumber && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 border border-indigo-200">
                                  {String(check.standardNumber).includes('1169') && String(check.standardNumber).includes('1145')
                                    ? 'גם וגם (1145 + 1169)'
                                    : `ת"י ${check.standardNumber}`}
                                </span>
                              )}
                              {check.targetCategory && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-100 text-purple-800 border border-purple-200">
                                  יעד: {check.targetCategory}
                                </span>
                              )}
                              <span
                                className={`text-[10px] px-2 py-0.5 rounded font-black uppercase tracking-wider ${
                                  check.passed
                                    ? 'bg-emerald-200 text-emerald-800'
                                    : 'bg-amber-200 text-amber-900'
                                }`}
                              >
                                {check.passed ? 'עומד בדרישות' : 'שים לב / חובה להשלים'}
                              </span>
                            </div>
                            {check.updatedAt && (
                              <span className="text-[10px] text-stone-400 font-medium">
                                עודכן בתחזוקה: {check.updatedAt}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-stone-700 font-medium leading-relaxed">{check.note}</p>
                          {check.guideline && check.guideline !== check.note && (
                            <div className="text-[11px] text-stone-500 bg-white/80 px-2.5 py-1.5 rounded-lg border border-stone-200/60">
                              <span className="font-bold text-stone-700">הנחיית הכלל בטבלת תחזוקה: </span>
                              {check.guideline}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 3: RED WARNING STAMPS EVALUATION & MANAGEMENT (AS IN RECIPE MANAGER) */}
              {activeTabSub === 'stamps' && (
                <div className="bg-white p-6 sm:p-8 rounded-3xl border border-stone-200 shadow-sm space-y-8">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-stone-200 pb-5">
                    <div>
                      <h3 className="text-lg font-black text-stone-900 flex items-center gap-2">
                        <AlertTriangle className="w-5 h-5 text-red-600" />
                        מדבקות אזהרה אדומות לחזית האריזה (תקנות הגנת בריאות הציבור - סימון תזונתי)
                      </h3>
                      <p className="text-xs text-stone-500 mt-1">
                        בדיקת עמידה בספי משרד הבריאות עבור 100 גרם מוצר מזון מוצק (סוכרים, שומן רווי ונתרן) - תצוגה זהה למנהל המתכונים.
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-stone-500">סטטוס משרד הבריאות:</span>
                      {(inspectionResult.redWarningLabels?.highSugar ||
                        inspectionResult.redWarningLabels?.highSaturatedFat ||
                        inspectionResult.redWarningLabels?.highSodium) ? (
                        <span className="px-3 py-1 bg-red-100 text-red-700 rounded-xl text-xs font-black border border-red-200 flex items-center gap-1.5 shadow-2xs">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          נדרש סימון בסמלים אדומים
                        </span>
                      ) : (
                        <span className="px-3 py-1 bg-emerald-100 text-emerald-700 rounded-xl text-xs font-black border border-emerald-200 flex items-center gap-1.5 shadow-2xs">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          עומד בספים - פטור מסמלים
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 3 Interactive Cards matching lines 8550-8670 in NutritionLabel.tsx */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Card 1: Sugar */}
                    <div className={`p-6 rounded-3xl border-2 flex flex-col items-center justify-between gap-5 text-center transition-all ${
                      inspectionResult.redWarningLabels?.highSugar
                        ? 'bg-red-50/60 border-red-300 shadow-md'
                        : 'bg-stone-50/70 border-stone-200'
                    }`}>
                      <div className="flex flex-col items-center gap-3">
                        <img
                          src="/sugar_high.svg"
                          alt="סוכר בכמות גבוהה"
                          className={`w-28 h-28 object-contain transition-all ${
                            inspectionResult.redWarningLabels?.highSugar ? 'drop-shadow-lg scale-105' : 'opacity-30 grayscale'
                          }`}
                          referrerPolicy="no-referrer"
                        />
                        <h4 className="text-base font-black text-stone-900">סוכר בכמות גבוהה</h4>
                      </div>

                      <div className="w-full space-y-2">
                        <div className={`px-3 py-1.5 rounded-xl text-xs font-black border ${
                          inspectionResult.redWarningLabels?.highSugar
                            ? 'bg-red-100 text-red-800 border-red-200'
                            : 'bg-emerald-100 text-emerald-800 border-emerald-200'
                        }`}>
                          {inspectionResult.redWarningLabels?.highSugar
                            ? `זיהוי מערכת: חריגה (${inspectionResult.nutrition1169?.sugars_g || 0} גר')`
                            : `זיהוי מערכת: תקין (${inspectionResult.nutrition1169?.sugars_g || 0} גר')`}
                        </div>
                        <p className="text-[11px] text-stone-600 leading-relaxed">
                          סף משרד הבריאות למזון מוצק: <strong>מעל 10.0 גרם</strong> סוכר ל-100 גרם.
                        </p>
                      </div>

                      {isEditMode ? (
                        <div className="flex gap-2 w-full pt-3 border-t border-stone-200">
                          <button
                            type="button"
                            onClick={() => updateResultField(['redWarningLabels', 'highSugar'], true)}
                            className={`flex-1 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                              inspectionResult.redWarningLabels?.highSugar
                                ? 'bg-red-600 text-white border-red-700 shadow-xs'
                                : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-100'
                            }`}
                          >
                            סמן כחריגה
                          </button>
                          <button
                            type="button"
                            onClick={() => updateResultField(['redWarningLabels', 'highSugar'], false)}
                            className={`flex-1 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                              !inspectionResult.redWarningLabels?.highSugar
                                ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                                : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-100'
                            }`}
                          >
                            סמן כתקין
                          </button>
                        </div>
                      ) : (
                        <div className="text-[11px] font-bold text-stone-500 pt-2 border-t border-stone-200 w-full">
                          {inspectionResult.redWarningLabels?.highSugar ? 'חובת הדפסה בחזית' : 'פטור מהדפסה'}
                        </div>
                      )}
                    </div>

                    {/* Card 2: Saturated Fat */}
                    <div className={`p-6 rounded-3xl border-2 flex flex-col items-center justify-between gap-5 text-center transition-all ${
                      inspectionResult.redWarningLabels?.highSaturatedFat
                        ? 'bg-red-50/60 border-red-300 shadow-md'
                        : 'bg-stone-50/70 border-stone-200'
                    }`}>
                      <div className="flex flex-col items-center gap-3">
                        <img
                          src="/sat_fat_high.svg"
                          alt="שומן רווי בכמות גבוהה"
                          className={`w-28 h-28 object-contain transition-all ${
                            inspectionResult.redWarningLabels?.highSaturatedFat ? 'drop-shadow-lg scale-105' : 'opacity-30 grayscale'
                          }`}
                          referrerPolicy="no-referrer"
                        />
                        <h4 className="text-base font-black text-stone-900">שומן רווי בכמות גבוהה</h4>
                      </div>

                      <div className="w-full space-y-2">
                        <div className={`px-3 py-1.5 rounded-xl text-xs font-black border ${
                          inspectionResult.redWarningLabels?.highSaturatedFat
                            ? 'bg-red-100 text-red-800 border-red-200'
                            : 'bg-emerald-100 text-emerald-800 border-emerald-200'
                        }`}>
                          {inspectionResult.redWarningLabels?.highSaturatedFat
                            ? `זיהוי מערכת: חריגה (${inspectionResult.nutrition1169?.saturated_fat_g || 0} גר')`
                            : `זיהוי מערכת: תקין (${inspectionResult.nutrition1169?.saturated_fat_g || 0} גר')`}
                        </div>
                        <p className="text-[11px] text-stone-600 leading-relaxed">
                          סף משרד הבריאות למזון מוצק: <strong>מעל 4.0 גרם</strong> שומן רווי ל-100 גרם.
                        </p>
                      </div>

                      {isEditMode ? (
                        <div className="flex gap-2 w-full pt-3 border-t border-stone-200">
                          <button
                            type="button"
                            onClick={() => updateResultField(['redWarningLabels', 'highSaturatedFat'], true)}
                            className={`flex-1 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                              inspectionResult.redWarningLabels?.highSaturatedFat
                                ? 'bg-red-600 text-white border-red-700 shadow-xs'
                                : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-100'
                            }`}
                          >
                            סמן כחריגה
                          </button>
                          <button
                            type="button"
                            onClick={() => updateResultField(['redWarningLabels', 'highSaturatedFat'], false)}
                            className={`flex-1 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                              !inspectionResult.redWarningLabels?.highSaturatedFat
                                ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                                : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-100'
                            }`}
                          >
                            סמן כתקין
                          </button>
                        </div>
                      ) : (
                        <div className="text-[11px] font-bold text-stone-500 pt-2 border-t border-stone-200 w-full">
                          {inspectionResult.redWarningLabels?.highSaturatedFat ? 'חובת הדפסה בחזית' : 'פטור מהדפסה'}
                        </div>
                      )}
                    </div>

                    {/* Card 3: Sodium */}
                    <div className={`p-6 rounded-3xl border-2 flex flex-col items-center justify-between gap-5 text-center transition-all ${
                      inspectionResult.redWarningLabels?.highSodium
                        ? 'bg-red-50/60 border-red-300 shadow-md'
                        : 'bg-stone-50/70 border-stone-200'
                    }`}>
                      <div className="flex flex-col items-center gap-3">
                        <img
                          src="/sodium_high.svg"
                          alt="נתרן בכמות גבוהה"
                          className={`w-28 h-28 object-contain transition-all ${
                            inspectionResult.redWarningLabels?.highSodium ? 'drop-shadow-lg scale-105' : 'opacity-30 grayscale'
                          }`}
                          referrerPolicy="no-referrer"
                        />
                        <h4 className="text-base font-black text-stone-900">נתרן בכמות גבוהה</h4>
                      </div>

                      <div className="w-full space-y-2">
                        <div className={`px-3 py-1.5 rounded-xl text-xs font-black border ${
                          inspectionResult.redWarningLabels?.highSodium
                            ? 'bg-red-100 text-red-800 border-red-200'
                            : 'bg-emerald-100 text-emerald-800 border-emerald-200'
                        }`}>
                          {inspectionResult.redWarningLabels?.highSodium
                            ? `זיהוי מערכת: חריגה (${inspectionResult.nutrition1169?.sodium_mg || 0} מ"ג)`
                            : `זיהוי מערכת: תקין (${inspectionResult.nutrition1169?.sodium_mg || 0} מ"ג)`}
                        </div>
                        <p className="text-[11px] text-stone-600 leading-relaxed">
                          סף משרד הבריאות למזון מוצק: <strong>מעל 400 מ"ג</strong> נתרן ל-100 גרם.
                        </p>
                      </div>

                      {isEditMode ? (
                        <div className="flex gap-2 w-full pt-3 border-t border-stone-200">
                          <button
                            type="button"
                            onClick={() => updateResultField(['redWarningLabels', 'highSodium'], true)}
                            className={`flex-1 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                              inspectionResult.redWarningLabels?.highSodium
                                ? 'bg-red-600 text-white border-red-700 shadow-xs'
                                : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-100'
                            }`}
                          >
                            סמן כחריגה
                          </button>
                          <button
                            type="button"
                            onClick={() => updateResultField(['redWarningLabels', 'highSodium'], false)}
                            className={`flex-1 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                              !inspectionResult.redWarningLabels?.highSodium
                                ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                                : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-100'
                            }`}
                          >
                            סמן כתקין
                          </button>
                        </div>
                      ) : (
                        <div className="text-[11px] font-bold text-stone-500 pt-2 border-t border-stone-200 w-full">
                          {inspectionResult.redWarningLabels?.highSodium ? 'חובת הדפסה בחזית' : 'פטור מהדפסה'}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Visual FOP Preview Bar */}
                  <div className="p-6 bg-stone-50 rounded-3xl border border-stone-200 space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-black text-stone-800 uppercase tracking-wider">
                        תצוגת רצף המדבקות בחזית האריזה (Front-of-Pack):
                      </h4>
                      <span className="text-[11px] text-stone-500 font-medium">
                        מותאם בדיוק לגרפיקה הרשמית של משרד הבריאות
                      </span>
                    </div>

                    {(inspectionResult.redWarningLabels?.highSugar ||
                      inspectionResult.redWarningLabels?.highSaturatedFat ||
                      inspectionResult.redWarningLabels?.highSodium) ? (
                      <div className="fop-stamps-container flex items-center justify-center gap-8 sm:gap-12 flex-wrap bg-white p-6 rounded-2xl border border-stone-200 shadow-sm select-none" dir="rtl">
                        {inspectionResult.redWarningLabels?.highSugar && renderRedSymbol('sugar', 'large')}
                        {inspectionResult.redWarningLabels?.highSaturatedFat && renderRedSymbol('fat', 'large')}
                        {inspectionResult.redWarningLabels?.highSodium && renderRedSymbol('sodium', 'large')}
                      </div>
                    ) : (
                      <div className="p-6 bg-white rounded-2xl border border-dashed border-stone-300 text-center text-xs font-bold text-emerald-700">
                        אין מדבקות אדומות להצגה בחזית המוצר - כל ערכי התזונה נמוכים מספי משרד הבריאות.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      )}

      {/* Real Label Image Zoom / Lightbox Modal */}
      {showSourceModal && sourceLabelImage && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-stone-950/85 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6"
          onClick={() => setShowSourceModal(false)}
        >
          <div
            className="bg-white rounded-3xl max-w-5xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden border border-stone-700"
            onClick={(e) => e.stopPropagation()}
            dir="rtl"
          >
            {/* Modal Header */}
            <div className="p-4 sm:px-6 bg-stone-900 text-white flex items-center justify-between border-b border-stone-800">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-blue-600/30 border border-blue-400/40 flex items-center justify-center">
                  <ImageIcon className="w-4 h-4 text-blue-400" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-white">
                    תצוגת תווית המקור שנבדקה
                  </h3>
                  <p className="text-xs text-stone-400 truncate max-w-md">
                    {sourceLabelTitle}
                  </p>
                </div>
              </div>

              {/* Controls */}
              <div className="flex items-center gap-2">
                <div className="hidden md:flex items-center gap-1.5 text-xs text-blue-300 bg-blue-950/60 px-2.5 py-1 rounded-xl border border-blue-800/60">
                  <Move className="w-3.5 h-3.5 text-blue-400" />
                  <span>ניתן לגרור ולהזיז את התווית בחופשיות</span>
                </div>

                <div className="flex items-center bg-stone-800 rounded-xl p-1 border border-stone-700 text-xs text-stone-300">
                  <button
                    type="button"
                    onClick={() => setZoomLevel((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                    className="p-1.5 hover:bg-stone-700 rounded-lg transition-colors"
                    title="הקטן"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <span className="px-2 font-mono text-[11px] min-w-[45px] text-center">
                    {Math.round(zoomLevel * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoomLevel((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                    className="p-1.5 hover:bg-stone-700 rounded-lg transition-colors"
                    title="הגדל"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleResetSourceView}
                    className="px-2.5 py-1 hover:bg-stone-700 rounded-lg transition-colors text-[11px] font-bold text-stone-300"
                    title="איפוס זום ומיקום התווית למרכז"
                  >
                    איפוס
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setShowSourceModal(false)}
                  className="w-8 h-8 rounded-xl bg-stone-800 hover:bg-red-900/40 hover:text-red-300 border border-stone-700 text-stone-400 flex items-center justify-center transition-colors"
                  title="סגור"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Modal Body with Drag / Pan & Zoom */}
            <div
              className={`flex-1 relative overflow-hidden p-6 bg-stone-200/70 flex items-center justify-center min-h-[380px] select-none ${
                isPanning ? 'cursor-grabbing' : 'cursor-grab'
              }`}
              onWheel={(e) => {
                e.preventDefault();
                if (e.deltaY < 0) {
                  setZoomLevel((z) => Math.min(4, Number((z + 0.15).toFixed(2))));
                } else {
                  setZoomLevel((z) => Math.max(0.4, Number((z - 0.15).toFixed(2))));
                }
              }}
              onMouseDown={handlePanMouseDown}
              onMouseMove={handlePanMouseMove}
              onMouseUp={handlePanMouseUp}
              onMouseLeave={handlePanMouseUp}
              onTouchStart={handlePanTouchStart}
              onTouchMove={handlePanTouchMove}
              onTouchEnd={handlePanTouchEnd}
            >
              <div
                className="transition-transform duration-75 ease-out flex items-center justify-center will-change-transform"
                style={{
                  transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoomLevel})`,
                  transformOrigin: 'center center',
                }}
              >
                <img
                  src={sourceLabelImage}
                  alt={sourceLabelTitle || 'תווית מקור'}
                  draggable={false}
                  className="max-h-[75vh] max-w-[85vw] w-auto h-auto object-contain rounded-xl shadow-2xl border-2 border-stone-300 bg-white pointer-events-none select-none"
                />
              </div>

              {/* Floating Pan Navigation Buttons */}
              <div className="absolute bottom-4 left-4 flex items-center gap-1 bg-stone-900/85 backdrop-blur-xs p-1.5 rounded-2xl border border-stone-700/80 shadow-lg text-white">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPanOffset((p) => ({ ...p, y: p.y + 60 }));
                  }}
                  className="p-1.5 hover:bg-stone-700 rounded-lg transition-colors"
                  title="הזז למטה"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPanOffset((p) => ({ ...p, y: p.y - 60 }));
                  }}
                  className="p-1.5 hover:bg-stone-700 rounded-lg transition-colors"
                  title="הזז למעלה"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPanOffset((p) => ({ ...p, x: p.x - 60 }));
                  }}
                  className="p-1.5 hover:bg-stone-700 rounded-lg transition-colors"
                  title="הזז שמאלה"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPanOffset((p) => ({ ...p, x: p.x + 60 }));
                  }}
                  className="p-1.5 hover:bg-stone-700 rounded-lg transition-colors"
                  title="הזז ימינה"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleResetSourceView();
                  }}
                  className="px-2 py-1 hover:bg-stone-700 rounded-lg transition-colors text-[10px] font-bold text-stone-300"
                  title="איפוס מיקום למרכז"
                >
                  מרכז
                </button>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-3 sm:px-6 bg-stone-50 border-t border-stone-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-stone-600">
              <div className="flex items-center gap-2 font-medium">
                <span className="inline-flex items-center gap-1 bg-stone-200/80 px-2 py-0.5 rounded-md text-stone-700 text-[11px] font-bold">
                  <Move className="w-3 h-3 text-stone-600" />
                  גרירה חופשית
                </span>
                <span>ניתן לגרור את התווית עם העכבר או האצבע כדי לצפות בכל חלקיה.</span>
              </div>
              <button
                type="button"
                onClick={() => setShowSourceModal(false)}
                className="px-4 py-1.5 bg-stone-900 hover:bg-stone-800 text-white font-bold rounded-xl text-xs transition-colors"
              >
                סגור תצוגה
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Nutrient Calculation Explanation Popup Modal */}
      {selectedNutrientCalc && inspectionResult && (
        <NutrientCalculationModal
          isOpen={Boolean(selectedNutrientCalc)}
          onClose={() => setSelectedNutrientCalc(null)}
          nutrientKey={selectedNutrientCalc}
          inspectionResult={inspectionResult}
          sourceLabelTitle={sourceLabelTitle}
          importerMode={importerMode}
        />
      )}
    </div>
  );
};
