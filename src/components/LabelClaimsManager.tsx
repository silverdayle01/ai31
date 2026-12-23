import React, { useState, useMemo } from 'react';
import {
  Search,
  X,
  Plus,
  Trash2,
  AlertTriangle,
  Lock,
  Unlock,
  Check,
  CheckCircle2,
  ShieldAlert,
  Sparkles,
  Info,
  ChevronDown,
  ChevronUp,
  FileText
} from 'lucide-react';

export type ClaimCategory = 'safety' | 'nutrition' | 'storage';
export type ClaimSourceType = 'auto' | 'manual';

export interface LabelClaimItem {
  id: string;
  text: string;
  category: ClaimCategory;
  selected: boolean;
  source: ClaimSourceType;
  /** Ingredients or rule that triggered automatic selection */
  autoReason?: string;
  autoIngredients?: string[];
  /** Placement instruction or regulatory note on the label */
  placementNote?: string;
  /** If an automatic warning was overridden by the user, stores the justification */
  overrideReason?: string;
  /** Optional AI suggestion note from RecipeBuilder */
  aiSuggestion?: string;
}

export interface LabelClaimsManagerProps {
  /** Optional controlled items list. If omitted, uses the built-in 50 Israeli standard declarations dataset. */
  items?: LabelClaimItem[];
  /** Callback when a declaration is toggled */
  onToggleClaim?: (id: string, nextSelected: boolean, overrideJustification?: string) => void;
  /** Callback when all manual declarations are cleared */
  onClearAll?: () => void;
  /** Callback when a custom declaration is added */
  onAddCustomClaim?: (text: string, category: ClaimCategory, placementNote: string) => void;
  /** Optional smart alert context from RecipeBuilder */
  smartAlertInfo?: {
    hasChokingHazard: boolean;
    nutIngredientsNonFlour?: string[];
    nutIngredientsFlourOnly?: string[];
    autoAlerts?: {
      id: string;
      text: string;
      label: string;
      reason: string;
      ingredients: string[];
    }[];
  };
  /** Optional AI analysis trigger button support */
  onRunAiAnalysis?: () => void;
  isAiLoading?: boolean;
  aiSummaryMessage?: string | null;
  onDismissAiSummary?: () => void;
}

export const INITIAL_50_ISRAELI_CLAIMS: LabelClaimItem[] = [
  // --- אזהרות בטיחות, חנק, ממתיקים ואלרגנים (16) ---
  {
    id: 'claim_1',
    text: 'אזהרה: סכנת חנק לילדים מתחת לגיל 5',
    category: 'safety',
    selected: true,
    source: 'auto',
    autoReason: 'מכיל אגוזים שאינם טחונים לקמח',
    autoIngredients: ['שברי אגוזי לוז קלויים', 'שקדים שלמים'],
    placementNote: 'חובה בחזית האריזה או במסגרת מודגשת'
  },
  {
    id: 'claim_2',
    text: 'מכיל אספרטיים (מקור לפנילאלנין)',
    category: 'safety',
    selected: false,
    source: 'manual',
    placementNote: 'חובה בצמוד לרשימת הרכיבים (ת״י 1145)'
  },
  {
    id: 'claim_3',
    text: 'צריכה מופרזת עלולה לגרום לפעילות מעיים מוגברת (רב-כהליים מעל 10%)',
    category: 'safety',
    selected: false,
    source: 'manual',
    placementNote: 'חובה בסימון ממתיקים רב-כהליים'
  },
  {
    id: 'claim_4',
    text: 'כמות קפאין גבוהה (מעל 150 מ״ג לליטר) - לא מומלץ לילדים ולנשים בהריון',
    category: 'safety',
    selected: false,
    source: 'manual',
    placementNote: 'חובה בחזית או בסמוך לשם המוצר'
  },
  {
    id: 'claim_5',
    text: 'אזהרה: פופקורן ופיצוחים מסוכנים לילדים מתחת לגיל 5',
    category: 'safety',
    selected: false,
    source: 'manual',
    placementNote: 'חובה במסגרת מודגשת'
  },
  {
    id: 'claim_6',
    text: 'מכיל ממתיקים',
    category: 'safety',
    selected: false,
    source: 'manual',
    placementNote: 'בסמוך לשם המזון (ת״י 1169)'
  },
  {
    id: 'claim_7',
    text: 'מכיל סוכר וממתיקים',
    category: 'safety',
    selected: false,
    source: 'manual',
    placementNote: 'בסמוך לשם המזון (ת״י 1169)'
  },
  {
    id: 'claim_8',
    text: 'אין לתת דבש לתינוקות מתחת לגיל שנה',
    category: 'safety',
    selected: false,
    source: 'manual',
    placementNote: 'חובה במוצרי דבש ומוצרים המכילים דבש'
  },
  {
    id: 'claim_9',
    text: 'מכיל ליקוריץ (שוש) - אנשים הסובלים מיתר לחץ דם צריכים להימנע מצריכה מופרזת',
    category: 'safety',
    selected: false,
    source: 'manual',
    placementNote: 'בסמוך לרשימת הרכיבים'
  },
  {
    id: 'claim_10',
    text: 'לא למאכל במצב גולמי - יש לבשל או לאפות היטב לפני האכילה',
    category: 'safety',
    selected: false,
    source: 'manual',
    placementNote: 'בסמוך להוראות ההכנה'
  },
  {
    id: 'claim_11',
    text: 'מוצר מופשר - אין להקפיא שנית לאחר הפשרה',
    category: 'safety',
    selected: false,
    source: 'manual',
    placementNote: 'חובה בחזית או בסמוך לשם המוצר'
  },
  {
    id: 'claim_12',
    text: 'ארוז באווירה מבוקרת (גז אריזה לשמירת טריות)',
    category: 'safety',
    selected: false,
    source: 'manual',
    placementNote: 'ת״י 1169 תוספת III'
  },
  {
    id: 'claim_13',
    text: 'מכיל סולפיטים בריכוז מעל 10 מ״ג לק״ג',
    category: 'safety',
    selected: false,
    source: 'manual',
    placementNote: 'הדגשה ברשימת הרכיבים'
  },
  {
    id: 'claim_14',
    text: 'עלול להכיל חרצנים או שברי חרצנים',
    category: 'safety',
    selected: false,
    source: 'manual',
    placementNote: 'מוצרי זיתים, תמרים ופירות יבשים'
  },
  {
    id: 'claim_15',
    text: 'עלול להכיל שברי קליפה קשים',
    category: 'safety',
    selected: false,
    source: 'manual',
    placementNote: 'מוצרי אגוזים ופיצוחים'
  },
  {
    id: 'claim_16',
    text: 'המוצר מכיל צבעי מאכל העלולים להשפיע לרעה על פעילות וקשב בילדים',
    category: 'safety',
    selected: false,
    source: 'manual',
    placementNote: 'חובה בצבעי מאכל מסוימים (E102, E110, E122, E129)'
  },

  // --- הצהרות תזונתיות ובריאותיות (18) ---
  {
    id: 'claim_17',
    text: 'ללא תוספת סוכר',
    category: 'nutrition',
    selected: false,
    source: 'manual',
    placementNote: 'מותנה בעמידה בתקנות סימון תזונתי'
  },
  {
    id: 'claim_18',
    text: 'דל נתרן (עד 100 מ״ג נתרן ל-100 גרם)',
    category: 'nutrition',
    selected: false,
    source: 'manual',
    placementNote: 'הצהרה תזונתית מאושרת'
  },
  {
    id: 'claim_19',
    text: 'דל מאוד בנתרן (עד 40 מ״ג נתרן ל-100 גרם)',
    category: 'nutrition',
    selected: false,
    source: 'manual',
    placementNote: 'הצהרה תזונתית מאושרת'
  },
  {
    id: 'claim_20',
    text: 'ללא גלוטן (פחות מ-20 חל״מ גלוטן)',
    category: 'nutrition',
    selected: false,
    source: 'manual',
    placementNote: 'מותנה בבדיקת מעבדה ורישיון יצרן מתאים'
  },
  {
    id: 'claim_21',
    text: 'דל שומן (עד 2 גרם שומן ל-100 גרם במזון מוצק)',
    category: 'nutrition',
    selected: false,
    source: 'manual',
    placementNote: 'הצהרה תזונתית מאושרת'
  },
  {
    id: 'claim_22',
    text: 'ללא כולסטרול',
    category: 'nutrition',
    selected: false,
    source: 'manual',
    placementNote: 'מותנה גם בתכולת שומן רווי נמוכה'
  },
  {
    id: 'claim_23',
    text: 'מופחת קלוריות (הפחתה של 25% לפחות לעומת מוצר הייחוס)',
    category: 'nutrition',
    selected: false,
    source: 'manual',
    placementNote: 'חובה לציין את המוצר המקורי להשוואה'
  },
  {
    id: 'claim_24',
    text: 'מופחת שומן (הפחתה של 25% לפחות)',
    category: 'nutrition',
    selected: false,
    source: 'manual',
    placementNote: 'חובה לציין את ערך השומן במוצר הרגיל'
  },
  {
    id: 'claim_25',
    text: 'מופחת סוכר (הפחתה של 25% לפחות)',
    category: 'nutrition',
    selected: false,
    source: 'manual',
    placementNote: 'חובה לציין את המוצר המקורי להשוואה'
  },
  {
    id: 'claim_26',
    text: 'עשיר בסיבים תזונתיים (מעל 6 גרם ל-100 גרם)',
    category: 'nutrition',
    selected: false,
    source: 'manual',
    placementNote: 'חובה לסמן סיבים תזונתיים בטבלה'
  },
  {
    id: 'claim_27',
    text: 'מקור לסיבים תזונתיים (מעל 3 גרם ל-100 גרם)',
    category: 'nutrition',
    selected: false,
    source: 'manual',
    placementNote: 'חובה לסמן סיבים תזונתיים בטבלה'
  },
  {
    id: 'claim_28',
    text: 'עשיר בחלבון',
    category: 'nutrition',
    selected: false,
    source: 'manual',
    placementNote: 'לפחות 20% מהערך הקלורי מקורו בחלבון'
  },
  {
    id: 'claim_29',
    text: 'ללא חומרים משמרים',
    category: 'nutrition',
    selected: false,
    source: 'manual',
    placementNote: 'הצהרת ניקיון רכיבים'
  },
  {
    id: 'claim_30',
    text: 'ללא צבעי מאכל מלאכותיים',
    category: 'nutrition',
    selected: false,
    source: 'manual',
    placementNote: 'הצהרת ניקיון רכיבים'
  },
  {
    id: 'claim_31',
    text: 'ללא מונוסודיום גלוטמט (MSG)',
    category: 'nutrition',
    selected: false,
    source: 'manual',
    placementNote: 'הצהרת ניקיון רכיבים'
  },
  {
    id: 'claim_32',
    text: '100% רכיבים מן הצומח (מתאים לטבעונים)',
    category: 'nutrition',
    selected: false,
    source: 'manual',
    placementNote: 'מותנה בהיעדר מוחלט של רכיבים מן החי'
  },
  {
    id: 'claim_33',
    text: 'מכיל דגנים מלאים',
    category: 'nutrition',
    selected: false,
    source: 'manual',
    placementNote: 'חובה לציין אחוז הדגן המלא ברשימת הרכיבים'
  },
  {
    id: 'claim_34',
    text: 'דל קלוריות (עד 40 קק״ל ל-100 גרם מוצק / 20 קק״ל ל-100 מ״ל נוזל)',
    category: 'nutrition',
    selected: false,
    source: 'manual',
    placementNote: 'הצהרה תזונתית מאושרת'
  },

  // --- תנאי החזקה, אחסון ושימוש (16) ---
  {
    id: 'claim_35',
    text: 'לשמור במקום קריר, מוצל ויבש',
    category: 'storage',
    selected: true,
    source: 'manual',
    placementNote: 'בסמוך לתאריך התפוגה'
  },
  {
    id: 'claim_36',
    text: 'לשמור בקירור בטמפרטורה של 0 עד 4 מעלות צלזיוס',
    category: 'storage',
    selected: false,
    source: 'manual',
    placementNote: 'בסמוך לתאריך התפוגה'
  },
  {
    id: 'claim_37',
    text: 'לשמור בהקפאה בטמפרטורה של מינוס 18 מעלות צלזיוס (-18°C) ומטה',
    category: 'storage',
    selected: false,
    source: 'manual',
    placementNote: 'חובה במוצרים קפואים'
  },
  {
    id: 'claim_38',
    text: 'לאחר הפתיחה יש לשמור בקירור ולצרוך תוך 5 ימים',
    category: 'storage',
    selected: false,
    source: 'manual',
    placementNote: 'תנאי אחסון לאחר פתיחה'
  },
  {
    id: 'claim_39',
    text: 'לאחר הפתיחה יש לשמור באריזה סגורה היטב במקום יבש',
    category: 'storage',
    selected: false,
    source: 'manual',
    placementNote: 'תנאי אחסון לאחר פתיחה'
  },
  {
    id: 'claim_40',
    text: 'לנער היטב לפני השימוש',
    category: 'storage',
    selected: false,
    source: 'manual',
    placementNote: 'הוראות שימוש (רטבים ומשקאות)'
  },
  {
    id: 'claim_41',
    text: 'להרחיק מאור שמש ישיר וממקור חום',
    category: 'storage',
    selected: false,
    source: 'manual',
    placementNote: 'בסמוך לתנאי האחסון'
  },
  {
    id: 'claim_42',
    text: 'מומלץ להגיש צונן',
    category: 'storage',
    selected: false,
    source: 'manual',
    placementNote: 'המלצת הגשה'
  },
  {
    id: 'claim_43',
    text: 'אין להשתמש במוצר אם האריזה נפגמה או התנפחה',
    category: 'storage',
    selected: false,
    source: 'manual',
    placementNote: 'אזהרת שלמות אריזה'
  },
  {
    id: 'claim_44',
    text: 'לאחר הפתיחה יש להעביר לכלי אטום שאינו מתכתי ולשמור בקירור',
    category: 'storage',
    selected: false,
    source: 'manual',
    placementNote: 'קופסאות שימורים'
  },
  {
    id: 'claim_45',
    text: 'התאריך מוטבע על גבי האריזה / המכסה',
    category: 'storage',
    selected: false,
    source: 'manual',
    placementNote: 'סימון מיקום תאריך תפוגה'
  },
  {
    id: 'claim_46',
    text: 'להגיש מיד לאחר החימום',
    category: 'storage',
    selected: false,
    source: 'manual',
    placementNote: 'הוראות הכנה וחימום'
  },
  {
    id: 'claim_47',
    text: 'האריזה אינה מיועדת לחימום במיקרוגל או בתנור',
    category: 'storage',
    selected: false,
    source: 'manual',
    placementNote: 'בטיחות אריזה בחימום'
  },
  {
    id: 'claim_48',
    text: 'לשמור בטמפרטורת החדר (עד 25 מעלות צלזיוס)',
    category: 'storage',
    selected: false,
    source: 'manual',
    placementNote: 'בסמוך לתאריך התפוגה'
  },
  {
    id: 'claim_49',
    text: 'לאחר הפתיחה מומלץ לצרוך תוך 7 ימים',
    category: 'storage',
    selected: false,
    source: 'manual',
    placementNote: 'תנאי אחסון לאחר פתיחה'
  },
  {
    id: 'claim_50',
    text: 'מיוצר בסביבת עבודה נקייה מגלוטן',
    category: 'storage',
    selected: false,
    source: 'manual',
    placementNote: 'הצהרת סביבת ייצור'
  }
];

type FilterTab = 'all' | 'selected' | 'safety' | 'nutrition' | 'storage';

const CATEGORY_META: Record<
  ClaimCategory,
  { label: string; badgeClass: string }
> = {
  safety: {
    label: 'בטיחות',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200/80'
  },
  nutrition: {
    label: 'תזונה',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200/80'
  },
  storage: {
    label: 'אחסון',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200/80'
  }
};

export const LabelClaimsManager: React.FC<LabelClaimsManagerProps> = ({
  items: controlledItems,
  onToggleClaim,
  onClearAll,
  onAddCustomClaim,
  smartAlertInfo,
  onRunAiAnalysis,
  isAiLoading = false,
  aiSummaryMessage,
  onDismissAiSummary
}) => {
  const [internalItems, setInternalItems] = useState<LabelClaimItem[]>(INITIAL_50_ISRAELI_CLAIMS);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [showSmartAlertDetails, setShowSmartAlertDetails] = useState(false);

  // Custom declaration drawer state
  const [showAddCustom, setShowAddCustom] = useState(false);
  const [customText, setCustomText] = useState('');
  const [customCategory, setCustomCategory] = useState<ClaimCategory>('storage');
  const [customPlacement, setCustomPlacement] = useState('בסמוך לתאריך התפוגה');

  // Override modal/inline state for locked automatic warnings
  const [overrideTargetId, setOverrideTargetId] = useState<string | null>(null);
  const [overrideReasonText, setOverrideReasonText] = useState('');

  const data = controlledItems ?? internalItems;

  // Determine all active automatic declarations for the Smart Alert banner
  const autoItems = useMemo(
    () => data.filter((item) => item.source === 'auto'),
    [data]
  );

  const autoChokingItem = useMemo(
    () =>
      autoItems.find(
        (item) => item.text.includes('חנק') || item.id === 'claim_1'
      ),
    [autoItems]
  );

  const activeAutoAlerts = useMemo(() => {
    if (smartAlertInfo?.autoAlerts && smartAlertInfo.autoAlerts.length > 0) {
      return smartAlertInfo.autoAlerts;
    }
    return autoItems
      .filter((item) => item.selected)
      .map((item) => ({
        id: item.id,
        text: item.text,
        label: item.text.includes('חנק') ? 'אזהרת חנק' : 'הצהרה אוטומטית',
        reason:
          item.autoReason ||
          'הצהרה זו סומנה אוטומטית על פי רכיבי המתכון בהתאם לתקנות הסימון.',
        ingredients: item.autoIngredients || []
      }));
  }, [smartAlertInfo, autoItems]);

  const showSmartAlertBanner =
    activeAutoAlerts.length > 0 ||
    (smartAlertInfo !== undefined
      ? smartAlertInfo.hasChokingHazard
      : Boolean(autoChokingItem && autoChokingItem.selected));

  const chokingIngredientsList =
    smartAlertInfo?.nutIngredientsNonFlour && smartAlertInfo.nutIngredientsNonFlour.length > 0
      ? smartAlertInfo.nutIngredientsNonFlour
      : autoChokingItem?.autoIngredients || [];

  // Counts for filter tabs
  const counts = useMemo(() => {
    const all = data.length;
    const selected = data.filter((i) => i.selected).length;
    const safety = data.filter((i) => i.category === 'safety').length;
    const nutrition = data.filter((i) => i.category === 'nutrition').length;
    const storage = data.filter((i) => i.category === 'storage').length;
    return { all, selected, safety, nutrition, storage };
  }, [data]);

  // Selected items sorted: automatic first, then manual
  const selectedItems = useMemo(() => {
    const chosen = data.filter((i) => i.selected);
    const auto = chosen.filter((i) => i.source === 'auto');
    const manual = chosen.filter((i) => i.source !== 'auto');
    return [...auto, ...manual];
  }, [data]);

  // Filtered table rows
  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.filter((item) => {
      const matchesSearch =
        !q ||
        item.text.toLowerCase().includes(q) ||
        CATEGORY_META[item.category].label.toLowerCase().includes(q) ||
        (item.placementNote && item.placementNote.toLowerCase().includes(q)) ||
        (item.autoIngredients && item.autoIngredients.some((ing) => ing.toLowerCase().includes(q)));

      if (!matchesSearch) return false;

      if (activeFilter === 'selected') return item.selected;
      if (activeFilter === 'safety') return item.category === 'safety';
      if (activeFilter === 'nutrition') return item.category === 'nutrition';
      if (activeFilter === 'storage') return item.category === 'storage';
      return true;
    });
  }, [data, searchQuery, activeFilter]);

  const handleRowToggle = (item: LabelClaimItem) => {
    // If it's an active automatic rule and currently selected, require an override justification
    if (item.source === 'auto' && item.selected) {
      setOverrideTargetId(item.id);
      setOverrideReasonText('');
      return;
    }

    const nextSelected = !item.selected;
    if (onToggleClaim) {
      onToggleClaim(item.id, nextSelected);
    } else {
      setInternalItems((prev) =>
        prev.map((row) =>
          row.id === item.id
            ? { ...row, selected: nextSelected, overrideReason: undefined }
            : row
        )
      );
    }
  };

  const handleConfirmOverride = (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideTargetId || !overrideReasonText.trim()) return;

    if (onToggleClaim) {
      onToggleClaim(overrideTargetId, false, overrideReasonText.trim());
    } else {
      setInternalItems((prev) =>
        prev.map((row) =>
          row.id === overrideTargetId
            ? {
                ...row,
                selected: false,
                overrideReason: overrideReasonText.trim()
              }
            : row
        )
      );
    }
    setOverrideTargetId(null);
    setOverrideReasonText('');
  };

  const handleClearAllManual = () => {
    if (onClearAll) {
      onClearAll();
    } else {
      setInternalItems((prev) =>
        prev.map((row) =>
          row.source === 'auto' ? row : { ...row, selected: false }
        )
      );
    }
  };

  const handleCreateCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customText.trim();
    if (!trimmed) return;

    if (onAddCustomClaim) {
      onAddCustomClaim(trimmed, customCategory, customPlacement.trim());
    } else {
      const existing = internalItems.find(
        (i) => i.text.trim().toLowerCase() === trimmed.toLowerCase()
      );
      if (existing) {
        setInternalItems((prev) =>
          prev.map((row) =>
            row.id === existing.id ? { ...row, selected: true } : row
          )
        );
      } else {
        const newItem: LabelClaimItem = {
          id: `custom_claim_${Date.now()}`,
          text: trimmed,
          category: customCategory,
          selected: true,
          source: 'manual',
          placementNote: customPlacement.trim() || 'סימון כללי על גבי התווית'
        };
        setInternalItems((prev) => [newItem, ...prev]);
      }
    }

    setCustomText('');
    setShowAddCustom(false);
  };

  return (
    <div
      dir="rtl"
      className="w-full bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden flex flex-col font-sans text-slate-900"
    >
      {/* 1. באנר התרעה רגולטורי קומפקטי (Inline Smart Alert) */}
      {showSmartAlertBanner && (
        <div
          style={{ backgroundColor: '#FFFBEB', borderColor: '#FDE68A' }}
          className="px-4 py-2.5 border-b flex flex-col gap-2 transition-all"
        >
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 text-xs text-amber-950">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span className="font-semibold">
                {activeAutoAlerts.length === 1
                  ? `${activeAutoAlerts[0].label} סומנה אוטומטית${
                      activeAutoAlerts[0].ingredients.length > 0
                        ? ` (${activeAutoAlerts[0].ingredients.join(', ')})`
                        : ''
                    }.`
                  : activeAutoAlerts.length > 1
                  ? `סומנו אוטומטית ${activeAutoAlerts.length} הצהרות בטיחות/רגולציה על פי רכיבי המתכון (${activeAutoAlerts
                      .map((a) => a.label)
                      .join(' · ')}).`
                  : `אזהרת חנק סומנה אוטומטית${
                      chokingIngredientsList.length > 0
                        ? ` (${chokingIngredientsList.join(', ')})`
                        : ''
                    }.`}
              </span>
              <button
                type="button"
                onClick={() => setShowSmartAlertDetails((prev) => !prev)}
                className="text-amber-800 hover:text-amber-950 font-bold underline underline-offset-2 inline-flex items-center gap-0.5 cursor-pointer"
              >
                <span>[לפרטים נוספים]</span>
                {showSmartAlertDetails ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            <span className="text-[11px] font-medium text-amber-800">
              תקנות בריאות הציבור · סימון אוטומטי
            </span>
          </div>

          {showSmartAlertDetails && (
            <div className="pt-1.5 border-t border-amber-200/70 text-[11px] text-amber-900 leading-relaxed space-y-2">
              {activeAutoAlerts.length > 0 ? (
                activeAutoAlerts.map((alert) => {
                  const matchedRow = data.find((r) => r.id === alert.id);
                  return (
                    <div
                      key={`smart_alert_${alert.id}`}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <p>
                        <strong>{alert.text}:</strong> {alert.reason}
                        {alert.ingredients.length > 0 ? ` (רכיבים: ${alert.ingredients.join(', ')})` : ''}.
                      </p>
                      {matchedRow && matchedRow.selected && (
                        <button
                          type="button"
                          onClick={() => {
                            setOverrideTargetId(matchedRow.id);
                            setOverrideReasonText('');
                          }}
                          className="px-2.5 py-1 bg-white hover:bg-amber-100/60 text-amber-900 border border-amber-300 rounded-lg text-[11px] font-semibold shrink-0 cursor-pointer"
                        >
                          הזן הצדקת עקיפה (Override)
                        </button>
                      )}
                    </div>
                  );
                })
              ) : (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <p>
                    על פי תקן ישראלי ת״י 1145 והנחיות משרד הבריאות, מוצר המכיל רכיבים בעלי סכנת חנק לילדים מחויב באזהרת חנק לילדים מתחת לגיל 5. השורה נעולה להסרה אלא אם תוזן הצדקה מתועדת (Override).
                  </p>
                  {autoChokingItem && autoChokingItem.selected && (
                    <button
                      type="button"
                      onClick={() => {
                        setOverrideTargetId(autoChokingItem.id);
                        setOverrideReasonText('');
                      }}
                      className="px-2.5 py-1 bg-white hover:bg-amber-100/60 text-amber-900 border border-amber-300 rounded-lg text-[11px] font-semibold shrink-0 cursor-pointer"
                    >
                      הזן הצדקת עקיפה (Override)
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Optional Flour-Only Exemption Compact Notice */}
      {!smartAlertInfo?.hasChokingHazard &&
        smartAlertInfo?.nutIngredientsFlourOnly &&
        smartAlertInfo.nutIngredientsFlourOnly.length > 0 && (
          <div className="px-4 py-2 bg-emerald-50/70 border-b border-emerald-200/80 flex items-center justify-between gap-2 text-xs text-emerald-900">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                <strong>פטור מאזהרת חנק:</strong> רכיבי האגוזים במתכון מזוהים כקמח/מחית/שמן בלבד (
                {smartAlertInfo.nutIngredientsFlourOnly.join(', ')}).
              </span>
            </div>
          </div>
        )}

      {/* Optional AI Summary Banner */}
      {aiSummaryMessage && (
        <div className="px-4 py-2.5 bg-emerald-50/80 border-b border-emerald-200 flex items-center justify-between gap-3 text-xs text-emerald-950">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              <strong>המלצת יועץ רגולציה:</strong> {aiSummaryMessage}
            </span>
          </div>
          {onDismissAiSummary && (
            <button
              type="button"
              onClick={onDismissAiSummary}
              className="text-emerald-600 hover:text-emerald-900 p-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Override Justification Inline Prompt (when trying to uncheck a locked automatic warning) */}
      {overrideTargetId && (
        <form
          onSubmit={handleConfirmOverride}
          className="px-4 py-3 bg-amber-50/90 border-b border-amber-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5"
        >
          <div className="flex items-center gap-2 flex-1">
            <Unlock className="w-4 h-4 text-amber-700 shrink-0" />
            <span className="text-xs font-semibold text-amber-950 whitespace-nowrap">
              הצדקה להסרת אזהרה אוטומטית (Override):
            </span>
            <input
              type="text"
              autoFocus
              required
              value={overrideReasonText}
              onChange={(e) => setOverrideReasonText(e.target.value)}
              placeholder="פרט מדוע האזהרה אינה חלה (למשל: האגוזים נטחנים במלואם בתהליך הייצור)..."
              className="flex-1 h-8 px-3 bg-white border border-amber-300 rounded-lg text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </div>
          <div className="flex items-center gap-2 justify-end shrink-0">
            <button
              type="submit"
              disabled={!overrideReasonText.trim()}
              className="h-8 px-3 bg-amber-700 hover:bg-amber-800 disabled:opacity-40 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
            >
              אשר עקיפה והסר סימון
            </button>
            <button
              type="button"
              onClick={() => {
                setOverrideTargetId(null);
                setOverrideReasonText('');
              }}
              className="h-8 px-2.5 bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 rounded-lg text-xs font-medium transition-colors cursor-pointer"
            >
              ביטול
            </button>
          </div>
        </form>
      )}

      {/* 2. סרגל סינון ופעולות עליון (Toolbar) */}
      <div className="p-4 border-b border-slate-200 bg-slate-50/50 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
        {/* Right Side: Live Search + Category Filter Tabs */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 flex-1">
          {/* Search Input */}
          <div className="relative min-w-[220px] md:w-60 shrink-0">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="חיפוש הצהרה, אזהרה או הוראת אחסון..."
              className="w-full h-9 pr-9 pl-8 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                title="נקה חיפוש"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5 rounded-md transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Filter Tabs */}
          <div
            role="tablist"
            aria-label="סינון הצהרות לפי קטגוריה"
            className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeFilter === 'all'}
              onClick={() => setActiveFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                activeFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              הכל ({counts.all})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeFilter === 'selected'}
              onClick={() => setActiveFilter('selected')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                activeFilter === 'selected'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              נבחרו לתווית ({counts.selected})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeFilter === 'safety'}
              onClick={() => setActiveFilter('safety')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                activeFilter === 'safety'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              אזהרות בטיחות ({counts.safety})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeFilter === 'nutrition'}
              onClick={() => setActiveFilter('nutrition')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                activeFilter === 'nutrition'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              הצהרות תזונתיות ({counts.nutrition})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeFilter === 'storage'}
              onClick={() => setActiveFilter('storage')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                activeFilter === 'storage'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              תנאי החזקה ואחסון ({counts.storage})
            </button>
          </div>
        </div>

        {/* Left Side: Action Buttons (+ הוסף הצהרה מותאמת אישית & נקה הכל) */}
        <div className="flex items-center justify-end gap-2 shrink-0 flex-wrap">
          {onRunAiAnalysis && (
            <button
              type="button"
              onClick={onRunAiAnalysis}
              disabled={isAiLoading}
              className="h-9 px-3.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 shadow-2xs whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isAiLoading ? 'מנתח...' : 'בדיקת זכאות AI'}</span>
            </button>
          )}

          {counts.selected > 0 && (
            <button
              type="button"
              onClick={handleClearAllManual}
              className="h-9 px-3 bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-700 border border-slate-200 hover:border-rose-200 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              title="נקה את כל הסימונים הידניים"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>נקה הכל</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowAddCustom((prev) => !prev)}
            className="h-9 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 shadow-2xs whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>+ הוסף הצהרה מותאמת אישית</span>
          </button>
        </div>
      </div>

      {/* Inline Custom Claim Creation Drawer */}
      {showAddCustom && (
        <form
          onSubmit={handleCreateCustom}
          className="px-4 py-3 bg-slate-100/80 border-b border-slate-200 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5"
        >
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1">
            <input
              type="text"
              autoFocus
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder="הקלד נוסח הצהרה או הוראת אחסון חדשה..."
              className="flex-1 h-8 px-3 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-500"
            />
            <select
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value as ClaimCategory)}
              className="h-8 px-2.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 focus:outline-none"
            >
              <option value="safety">קטגוריה: בטיחות</option>
              <option value="nutrition">קטגוריה: תזונה</option>
              <option value="storage">קטגוריה: אחסון</option>
            </select>
            <input
              type="text"
              value={customPlacement}
              onChange={(e) => setCustomPlacement(e.target.value)}
              placeholder="מיקום בתווית / הערה..."
              className="sm:w-48 h-8 px-3 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2 justify-end shrink-0">
            <button
              type="submit"
              disabled={!customText.trim()}
              className="h-8 px-3.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              שמור והוסף לתווית
            </button>
            <button
              type="button"
              onClick={() => {
                setCustomText('');
                setShowAddCustom(false);
              }}
              className="h-8 px-2.5 bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 rounded-lg text-xs font-medium transition-colors cursor-pointer"
            >
              ביטול
            </button>
          </div>
        </form>
      )}

      {/* 3. רכיב תגיות נבחרות (Selected Badges Bar) */}
      <div className="px-4 py-2.5 bg-white border-b border-slate-100 flex items-center gap-2 flex-wrap min-h-[44px]">
        <span className="text-xs font-semibold text-slate-500 shrink-0 ml-1">
          פעילים בתווית ({selectedItems.length}):
        </span>

        {selectedItems.length === 0 ? (
          <span className="text-xs text-slate-400 italic">
            לא נבחרו הצהרות או סימונים להצגה על התווית
          </span>
        ) : (
          selectedItems.map((item) => {
            const isAuto = item.source === 'auto';
            return (
              <span
                key={`selected_badge_${item.id}`}
                style={
                  isAuto
                    ? { backgroundColor: '#FFFBEB', borderColor: '#FDE68A', color: '#92400E' }
                    : undefined
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                  isAuto
                    ? 'font-semibold'
                    : 'bg-slate-100 text-slate-800 border-slate-200 hover:bg-slate-200/70'
                }`}
              >
                {isAuto ? (
                  <>
                    <Lock className="w-3 h-3 text-amber-700 shrink-0" />
                    <span>{item.text} - אוטומטי</span>
                  </>
                ) : (
                  <>
                    <span>{item.text}</span>
                    <button
                      type="button"
                      onClick={() => handleRowToggle(item)}
                      title="הסר סימון מהתווית"
                      className="text-slate-400 hover:text-rose-600 p-0.5 rounded transition-colors cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </>
                )}
              </span>
            );
          })
        )}
      </div>

      {/* 4. טבלת ההצהרות המרכזית (Data Table) */}
      <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
        <table className="w-full border-collapse text-right">
          <thead className="sticky top-0 z-10 bg-slate-50/95 backdrop-blur-xs border-b border-slate-200">
            <tr>
              <th className="py-2.5 px-4 text-xs font-semibold text-slate-500 w-12 text-center">
                בחירה
              </th>
              <th className="py-2.5 px-4 text-xs font-semibold text-slate-500 w-[38%]">
                נוסח ההצהרה / הסימון
              </th>
              <th className="py-2.5 px-4 text-xs font-semibold text-slate-500 w-[14%]">
                קטגוריה
              </th>
              <th className="py-2.5 px-4 text-xs font-semibold text-slate-500 w-[20%]">
                מקור הסימון
              </th>
              <th className="py-2.5 px-4 text-xs font-semibold text-slate-500 w-[22%]">
                מיקום בתווית / הערות
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-12 px-4 text-center">
                  <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                    <FileText className="w-6 h-6 stroke-[1.75]" />
                    <p className="text-xs font-medium text-slate-600">
                      לא נמצאו הצהרות התואמות לחיפוש או לסינון הנוכחי
                    </p>
                    <div className="flex items-center gap-3 mt-1">
                      {(searchQuery || activeFilter !== 'all') && (
                        <button
                          type="button"
                          onClick={() => {
                            setSearchQuery('');
                            setActiveFilter('all');
                          }}
                          className="text-xs font-semibold text-slate-900 underline hover:text-slate-700 cursor-pointer"
                        >
                          איפוס סינון
                        </button>
                      )}
                      {searchQuery.trim() && (
                        <button
                          type="button"
                          onClick={() => {
                            setCustomText(searchQuery.trim());
                            setShowAddCustom(true);
                          }}
                          className="px-3 py-1 bg-slate-900 text-white rounded-lg text-xs font-semibold cursor-pointer"
                        >
                          + הוסף את &quot;{searchQuery.trim()}&quot; כהצהרה חדשה
                        </button>
                      )}
                    </div>
                  </div>
                </td>
              </tr>
            ) : (
              filteredRows.map((item) => {
                const isAuto = item.source === 'auto';
                const catMeta = CATEGORY_META[item.category] || CATEGORY_META.storage;

                return (
                  <tr
                    key={item.id}
                    onClick={() => handleRowToggle(item)}
                    className={`transition-colors cursor-pointer ${
                      item.selected && isAuto
                        ? 'bg-[#FFFBEB]/70 hover:bg-[#FFFBEB]'
                        : item.selected
                        ? 'bg-slate-50/90 hover:bg-slate-100/60'
                        : 'hover:bg-slate-50/60'
                    }`}
                  >
                    {/* עמודה 1: בחירה (Checkbox נקי) */}
                    <td
                      className="py-2.5 px-4 align-middle text-center"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={item.selected}
                        onClick={() => handleRowToggle(item)}
                        title={
                          isAuto && item.selected
                            ? 'סימון אוטומטי נעול - לחץ להזנת הצדקת עקיפה (Override)'
                            : item.selected
                            ? 'הסר סימון'
                            : 'בחר להצגה בתווית'
                        }
                        className={`w-4.5 h-4.5 rounded-md inline-flex items-center justify-center border transition-all cursor-pointer ${
                          item.selected
                            ? isAuto
                              ? 'bg-amber-600 border-amber-600 text-white'
                              : 'bg-slate-900 border-slate-900 text-white'
                            : 'bg-white border-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {item.selected && <Check className="w-3 h-3 stroke-[3]" />}
                      </button>
                    </td>

                    {/* עמודה 2: נוסח ההצהרה / הסימון */}
                    <td className="py-2.5 px-4 align-middle">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`text-sm ${
                            item.selected
                              ? 'font-semibold text-slate-900'
                              : 'font-medium text-slate-700'
                          }`}
                        >
                          {item.text}
                        </span>
                        {isAuto && item.selected && (
                          <Lock
                            className="w-3.5 h-3.5 text-amber-700 shrink-0"
                            aria-label="נעול אוטומטית"
                          />
                        )}
                        {item.overrideReason && !item.selected && (
                          <span className="text-[11px] text-amber-700 font-medium">
                            (נעקף: {item.overrideReason})
                          </span>
                        )}
                        {item.aiSuggestion && (
                          <span
                            className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-semibold"
                            title={item.aiSuggestion}
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>מומלץ AI</span>
                          </span>
                        )}
                      </div>
                    </td>

                    {/* עמודה 3: קטגוריה */}
                    <td className="py-2.5 px-4 align-middle">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold border whitespace-nowrap ${catMeta.badgeClass}`}
                      >
                        {catMeta.label}
                      </span>
                    </td>

                    {/* עמודה 4: מקור הסימון */}
                    <td className="py-2.5 px-4 align-middle">
                      {isAuto ? (
                        <span
                          style={{ backgroundColor: '#FFFBEB', borderColor: '#FDE68A', color: '#92400E' }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-semibold border whitespace-nowrap"
                          title={
                            item.autoIngredients && item.autoIngredients.length > 0
                              ? `נגזר אוטומטית מרכיבים: ${item.autoIngredients.join(', ')}`
                              : item.autoReason || 'סימון אוטומטי מבוסס מרכיב'
                          }
                        >
                          <span>
                            אוטומטי (מבוסס מרכיב
                            {item.autoIngredients && item.autoIngredients.length > 0
                              ? `: ${item.autoIngredients.join(', ')}`
                              : ')'}
                            {item.autoIngredients && item.autoIngredients.length > 0 ? ')' : ''}
                          </span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200/80 whitespace-nowrap">
                          ידני
                        </span>
                      )}
                    </td>

                    {/* עמודה 5: מיקום בתווית / הערות */}
                    <td className="py-2.5 px-4 align-middle text-xs text-slate-500">
                      {item.placementNote || 'סימון כללי על האריזה'}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* 5. תצוגה מקדימה לתווית (Sticky Footer / Preview) */}
      <div className="sticky bottom-0 z-10 bg-slate-50/95 backdrop-blur-xs border-t border-slate-200 px-4 py-3 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-baseline gap-1.5 sm:gap-2.5 text-xs flex-1 min-w-0">
          <span className="font-bold text-slate-700 shrink-0">
            טקסט שיופיע בתווית:
          </span>
          {selectedItems.length > 0 ? (
            <span className="font-semibold text-slate-900 leading-relaxed">
              {selectedItems.map((i) => i.text).join(' • ')}
            </span>
          ) : (
            <span className="text-slate-400 italic">
              לא נבחרו הצהרות להצגה על גבי התווית
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 shrink-0 self-end lg:self-center">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="tabular-nums">{selectedItems.length} סימונים פעילים</span>
        </div>
      </div>
    </div>
  );
};

export default LabelClaimsManager;
