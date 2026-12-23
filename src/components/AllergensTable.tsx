import React, { useState, useMemo } from 'react';
import {
  Search,
  X,
  Plus,
  RotateCcw,
  CheckCircle2,
  Lock,
  AlertCircle
} from 'lucide-react';

export type AllergenDeclarationLevel = 'none' | 'mayContain' | 'contains';
export type AllergenSourceType = 'ingredient' | 'manual' | 'workspace';

export interface AllergenTableItem {
  id: string;
  nameHe: string;
  nameEn?: string;
  euRefCode?: string;
  status: AllergenDeclarationLevel;
  source: AllergenSourceType;
  /** True when the allergen is directly derived from recipe raw materials and must be locked on "contains" */
  isDirectIngredient?: boolean;
  /** Names of the recipe ingredients as they appear in the ingredients list */
  sourceIngredients?: string[];
  /** Optional choking exemption note (e.g. ground/flour form) */
  chokingNote?: string | null;
  isCustom?: boolean;
}

export interface AllergensTableProps {
  /** Optional controlled items list. If omitted, uses the built-in 30 Israeli allergens demo dataset. */
  items?: AllergenTableItem[];
  /** Callback when an allergen's declaration level changes */
  onStatusChange?: (id: string, nextStatus: AllergenDeclarationLevel) => void;
  /** Callback when a row is reset to 'none' */
  onResetRow?: (id: string) => void;
  /** Callback when a custom allergen is added */
  onAddCustomAllergen?: (nameHe: string, initialStatus: 'contains' | 'mayContain') => void;
  /** Optional regulatory standard ('1145' | '1169') for label preview nuance */
  activeStandard?: '1145' | '1169';
}

export const INITIAL_DEMO_ALLERGENS: AllergenTableItem[] = [
  // דגנים המכילים גלוטן (6 תתי-אלרגנים)
  {
    id: '1_wheat',
    nameHe: 'חיטה (גלוטן)',
    nameEn: 'Wheat (gluten)',
    euRefCode: 'Annex II 1a',
    status: 'contains',
    source: 'ingredient',
    isDirectIngredient: true,
    sourceIngredients: ['קמח חיטה לבן בהיר', 'פירורי לחם מוזהבים']
  },
  {
    id: '1_spelt',
    nameHe: 'כוסמין (גלוטן)',
    nameEn: 'Spelt (gluten)',
    euRefCode: 'Annex II 1b',
    status: 'none',
    source: 'manual'
  },
  {
    id: '1_kamut',
    nameHe: 'קמוט (גלוטן)',
    nameEn: 'Kamut (gluten)',
    euRefCode: 'Annex II 1c',
    status: 'none',
    source: 'manual'
  },
  {
    id: '1_rye',
    nameHe: 'שיפון (גלוטן)',
    nameEn: 'Rye (gluten)',
    euRefCode: 'Annex II 1d',
    status: 'none',
    source: 'manual'
  },
  {
    id: '1_barley',
    nameHe: 'שעורה (גלוטן)',
    nameEn: 'Barley (gluten)',
    euRefCode: 'Annex II 1e',
    status: 'mayContain',
    source: 'manual'
  },
  {
    id: '1_oats',
    nameHe: 'שיבולת שועל (גלוטן)',
    nameEn: 'Oats (gluten)',
    euRefCode: 'Annex II 1f',
    status: 'none',
    source: 'manual'
  },

  // אלרגנים נפוצים בישראל
  {
    id: '7',
    nameHe: 'חלב',
    nameEn: 'Milk',
    euRefCode: 'Annex II 7',
    status: 'contains',
    source: 'ingredient',
    isDirectIngredient: true,
    sourceIngredients: ['גבינת צ׳דר מיושנת', 'חמאה מזוקקת']
  },
  {
    id: '3',
    nameHe: 'ביצים',
    nameEn: 'Eggs',
    euRefCode: 'Annex II 3',
    status: 'contains',
    source: 'ingredient',
    isDirectIngredient: true,
    sourceIngredients: ['חלמון ביצה מפוסטר']
  },
  {
    id: '6',
    nameHe: 'סויה',
    nameEn: 'Soybeans',
    euRefCode: 'Annex II 6',
    status: 'contains',
    source: 'manual'
  },
  {
    id: '11',
    nameHe: 'שומשום',
    nameEn: 'Sesame seeds',
    euRefCode: 'Annex II 11',
    status: 'mayContain',
    source: 'manual'
  },
  {
    id: '5',
    nameHe: 'בוטנים',
    nameEn: 'Peanuts',
    euRefCode: 'Annex II 5',
    status: 'mayContain',
    source: 'manual'
  },

  // אגוזים (8 תתי-אלרגנים)
  {
    id: '8_almond',
    nameHe: 'שקד',
    nameEn: 'Almond',
    euRefCode: 'Annex II 8a',
    status: 'mayContain',
    source: 'manual'
  },
  {
    id: '8_hazelnut',
    nameHe: 'אגוז לוז',
    nameEn: 'Hazelnut',
    euRefCode: 'Annex II 8b',
    status: 'mayContain',
    source: 'manual'
  },
  {
    id: '8_walnut',
    nameHe: 'אגוז מלך',
    nameEn: 'Walnut',
    euRefCode: 'Annex II 8c',
    status: 'none',
    source: 'manual'
  },
  {
    id: '8_cashew',
    nameHe: 'אגוז קשיו',
    nameEn: 'Cashew',
    euRefCode: 'Annex II 8d',
    status: 'none',
    source: 'manual'
  },
  {
    id: '8_pecan',
    nameHe: 'אגוז פקאן',
    nameEn: 'Pecan',
    euRefCode: 'Annex II 8e',
    status: 'none',
    source: 'manual'
  },
  {
    id: '8_brazil',
    nameHe: 'אגוז ברזיל',
    nameEn: 'Brazil nut',
    euRefCode: 'Annex II 8f',
    status: 'none',
    source: 'manual'
  },
  {
    id: '8_pistachio',
    nameHe: 'פיסטוק',
    nameEn: 'Pistachio',
    euRefCode: 'Annex II 8g',
    status: 'none',
    source: 'manual'
  },
  {
    id: '8_macadamia',
    nameHe: 'אגוז מקדמיה',
    nameEn: 'Macadamia',
    euRefCode: 'Annex II 8h',
    status: 'none',
    source: 'manual'
  },

  // שאר אלרגנים לפי תקנות משרד הבריאות / ת"י 1169
  {
    id: '12',
    nameHe: 'גופרית דו-חמצנית וסולפיטים',
    nameEn: 'Sulphur dioxide and sulphites',
    euRefCode: 'Annex II 12',
    status: 'none',
    source: 'manual'
  },
  {
    id: '9',
    nameHe: 'סלרי',
    nameEn: 'Celery',
    euRefCode: 'Annex II 9',
    status: 'none',
    source: 'manual'
  },
  {
    id: '10',
    nameHe: 'חרדל',
    nameEn: 'Mustard',
    euRefCode: 'Annex II 10',
    status: 'contains',
    source: 'ingredient',
    isDirectIngredient: true,
    sourceIngredients: ['חרדל דיז׳ון גרגרים']
  },
  {
    id: '13',
    nameHe: 'תורמוס (לופין)',
    nameEn: 'Lupin',
    euRefCode: 'Annex II 13',
    status: 'none',
    source: 'manual'
  },
  {
    id: '4',
    nameHe: 'דגים',
    nameEn: 'Fish',
    euRefCode: 'Annex II 4',
    status: 'none',
    source: 'manual'
  },
  {
    id: '2',
    nameHe: 'סרטנים',
    nameEn: 'Crustaceans',
    euRefCode: 'Annex II 2',
    status: 'none',
    source: 'manual'
  },
  {
    id: '14',
    nameHe: 'רכיכות',
    nameEn: 'Molluscs',
    euRefCode: 'Annex II 14',
    status: 'none',
    source: 'manual'
  },
  {
    id: 'coconut',
    nameHe: 'קוקוס',
    nameEn: 'Coconut',
    euRefCode: 'IL Custom',
    status: 'none',
    source: 'manual'
  },
  {
    id: 'pine_nut',
    nameHe: 'צנובר',
    nameEn: 'Pine nut',
    euRefCode: 'IL Custom',
    status: 'none',
    source: 'manual'
  },
  {
    id: 'chestnut',
    nameHe: 'ערמונים',
    nameEn: 'Chestnut',
    euRefCode: 'IL Custom',
    status: 'none',
    source: 'manual'
  },
  {
    id: 'corn',
    nameHe: 'תירס',
    nameEn: 'Corn',
    euRefCode: 'IL Custom',
    status: 'none',
    source: 'manual'
  }
];

type FilterTab = 'all' | 'inRecipe' | 'none';

export const AllergensTable: React.FC<AllergensTableProps> = ({
  items: controlledItems,
  onStatusChange,
  onResetRow,
  onAddCustomAllergen,
  activeStandard = '1145'
}) => {
  const [internalItems, setInternalItems] = useState<AllergenTableItem[]>(INITIAL_DEMO_ALLERGENS);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');

  // Custom allergen creation state
  const [showAddCustom, setShowAddCustom] = useState(false);
  const [customNameHe, setCustomNameHe] = useState('');
  const [customInitialStatus, setCustomInitialStatus] = useState<'contains' | 'mayContain'>('contains');

  const data = controlledItems ?? internalItems;

  // Counts for filter tabs
  const counts = useMemo(() => {
    const all = data.length;
    const inRecipe = data.filter(
      (item) => item.status === 'contains' || item.isDirectIngredient || item.source === 'ingredient'
    ).length;
    const none = data.filter((item) => item.status === 'none').length;
    return { all, inRecipe, none };
  }, [data]);

  // Filtered rows
  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.filter((item) => {
      const matchesText =
        !q ||
        item.nameHe.toLowerCase().includes(q) ||
        (item.nameEn && item.nameEn.toLowerCase().includes(q)) ||
        (item.sourceIngredients && item.sourceIngredients.some((ing) => ing.toLowerCase().includes(q)));

      if (!matchesText) return false;

      if (activeFilter === 'inRecipe') {
        return item.status === 'contains' || Boolean(item.isDirectIngredient) || item.source === 'ingredient';
      }
      if (activeFilter === 'none') {
        return item.status === 'none';
      }
      return true;
    });
  }, [data, searchQuery, activeFilter]);

  // Lists for the sticky footer live label preview
  const containsList = useMemo(
    () => data.filter((i) => i.status === 'contains').map((i) => i.nameHe),
    [data]
  );

  const mayContainList = useMemo(
    () => data.filter((i) => i.status === 'mayContain').map((i) => i.nameHe),
    [data]
  );

  const handleLevelSelect = (item: AllergenTableItem, nextLevel: AllergenDeclarationLevel) => {
    // Lock rule: if derived directly from recipe ingredients as 'contains', lock on 'contains'
    if (item.isDirectIngredient && nextLevel !== 'contains') {
      return;
    }

    if (onStatusChange) {
      onStatusChange(item.id, nextLevel);
    } else {
      setInternalItems((prev) =>
        prev.map((row) =>
          row.id === item.id
            ? {
                ...row,
                status: nextLevel,
                source: row.isDirectIngredient ? 'ingredient' : 'manual'
              }
            : row
        )
      );
    }
  };

  const handleResetItem = (item: AllergenTableItem) => {
    if (item.isDirectIngredient) return;

    if (onResetRow) {
      onResetRow(item.id);
    } else if (onStatusChange) {
      onStatusChange(item.id, 'none');
    } else {
      setInternalItems((prev) =>
        prev.map((row) =>
          row.id === item.id
            ? {
                ...row,
                status: 'none',
                source: 'manual'
              }
            : row
        )
      );
    }
  };

  const handleCreateCustomAllergen = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = customNameHe.trim();
    if (!trimmed) return;

    if (onAddCustomAllergen) {
      onAddCustomAllergen(trimmed, customInitialStatus);
    } else {
      const existing = internalItems.find(
        (i) => i.nameHe.trim().toLowerCase() === trimmed.toLowerCase()
      );
      if (existing) {
        handleLevelSelect(existing, customInitialStatus);
      } else {
        const newItem: AllergenTableItem = {
          id: `custom_${Date.now()}`,
          nameHe: trimmed,
          nameEn: 'Custom Allergen',
          euRefCode: 'Custom',
          status: customInitialStatus,
          source: 'manual',
          isCustom: true
        };
        setInternalItems((prev) => [newItem, ...prev]);
      }
    }

    setCustomNameHe('');
    setShowAddCustom(false);
  };

  return (
    <div
      dir="rtl"
      className="w-full bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden flex flex-col font-sans text-slate-900"
    >
      {/* 1. Top Toolbar (סרגל כלים עליון) */}
      <div className="p-4 border-b border-slate-200 bg-slate-50/50 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        {/* Right Side: Search + Quick Filter Pills */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          {/* Search Input (Right) */}
          <div className="relative min-w-[230px] sm:w-64 shrink-0">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="חיפוש מהיר לפי שם אלרגן או רכיב..."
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

          {/* Quick Category / Status Filter Tabs (ללא כפתור "עלול להכיל") */}
          <div
            role="tablist"
            aria-label="סינון אלרגנים לפי סטטוס"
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
              aria-selected={activeFilter === 'inRecipe'}
              onClick={() => setActiveFilter('inRecipe')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer tabular-nums flex items-center gap-1.5 ${
                activeFilter === 'inRecipe'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />
              <span>מוגדרים במתכון ({counts.inRecipe})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeFilter === 'none'}
              onClick={() => setActiveFilter('none')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                activeFilter === 'none'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ללא סימון ({counts.none})
            </button>
          </div>
        </div>

        {/* Left Side: Primary Action Button (+ הוסף אלרגן מותאם אישית) */}
        <div className="flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={() => setShowAddCustom((prev) => !prev)}
            className="h-9 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 shadow-2xs whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>+ הוסף אלרגן מותאם אישית</span>
          </button>
        </div>
      </div>

      {/* Inline Custom Allergen Form Drawer */}
      {showAddCustom && (
        <form
          onSubmit={handleCreateCustomAllergen}
          className="px-4 py-3 bg-slate-100/80 border-b border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5"
        >
          <div className="flex items-center gap-2 flex-1">
            <span className="text-xs font-semibold text-slate-700 whitespace-nowrap">
              שם האלרגן החדש:
            </span>
            <input
              type="text"
              autoFocus
              value={customNameHe}
              onChange={(e) => setCustomNameHe(e.target.value)}
              placeholder="לדוגמה: קוקוס, צנובר, פרג..."
              className="flex-1 max-w-xs h-8 px-3 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-500"
            />
          </div>

          <div className="flex items-center gap-2 justify-end">
            <div className="flex items-center bg-white p-0.5 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => setCustomInitialStatus('contains')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                  customInitialStatus === 'contains'
                    ? 'bg-[#FEE2E2] text-[#991B1B]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-red-600" />
                <span>מכיל</span>
              </button>
              <button
                type="button"
                onClick={() => setCustomInitialStatus('mayContain')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                  customInitialStatus === 'mayContain'
                    ? 'bg-[#FEF3C7] text-[#92400E]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                <span>עלול להכיל</span>
              </button>
            </div>

            <button
              type="submit"
              disabled={!customNameHe.trim()}
              className="h-8 px-3.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              שמור והוסף
            </button>
            <button
              type="button"
              onClick={() => {
                setCustomNameHe('');
                setShowAddCustom(false);
              }}
              className="h-8 px-2.5 bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 rounded-lg text-xs font-medium transition-colors cursor-pointer"
            >
              ביטול
            </button>
          </div>
        </form>
      )}

      {/* 2. Interactive Compact Table */}
      <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
        <table className="w-full border-collapse text-right">
          <thead className="sticky top-0 z-10 bg-slate-50/95 backdrop-blur-xs border-b border-slate-200">
            <tr>
              <th className="py-2.5 px-4 text-xs font-semibold text-slate-500 w-[26%]">
                שם האלרגן
              </th>
              <th className="py-2.5 px-4 text-xs font-semibold text-slate-500 w-[34%]">
                מקור / סטטוס מערכת
              </th>
              <th className="py-2.5 px-4 text-xs font-semibold text-slate-500 w-[30%]">
                רמת סיכון והצהרה
              </th>
              <th className="py-2.5 px-4 text-xs font-semibold text-slate-500 text-left w-[10%]">
                פעולות
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-12 px-4 text-center">
                  <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                    <AlertCircle className="w-6 h-6 stroke-[1.75]" />
                    <p className="text-xs font-medium text-slate-600">
                      לא נמצאו אלרגנים התואמים לסינון הנוכחי
                    </p>
                    {(searchQuery || activeFilter !== 'all') && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setActiveFilter('all');
                        }}
                        className="mt-1 text-xs font-semibold text-slate-900 underline hover:text-slate-700 cursor-pointer"
                      >
                        איפוס סינון וחיפוש
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              filteredRows.map((item) => {
                const isLockedDirect = Boolean(item.isDirectIngredient);
                const isDirectSource = isLockedDirect || item.source === 'ingredient';
                const canReset = !isLockedDirect && item.status !== 'none';
                const hasIngredientNames =
                  Boolean(item.sourceIngredients && item.sourceIngredients.length > 0);

                return (
                  <tr
                    key={item.id}
                    className={`transition-colors hover:bg-slate-50/60 ${
                      item.status === 'contains'
                        ? 'bg-red-50/15'
                        : item.status === 'mayContain'
                        ? 'bg-amber-50/15'
                        : ''
                    }`}
                  >
                    {/* עמודה 1: שם האלרגן */}
                    <td className="py-2.5 px-4 align-middle">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-slate-900">
                          {item.nameHe}
                        </span>
                        {item.chokingNote && (
                          <span className="text-[11px] text-emerald-700 font-medium">
                            · {item.chokingNote}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* עמודה 2: מקור / סטטוס מערכת (כולל שם הרכיב כפי שמופיע ברשימת הרכיבים) */}
                    <td className="py-2.5 px-4 align-middle">
                      {isDirectSource ? (
                        <div className="inline-flex flex-wrap items-center gap-1.5">
                          <span
                            style={{ backgroundColor: '#ECFDF5', color: '#065F46' }}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border border-emerald-200/80"
                            title={
                              hasIngredientNames
                                ? `נגזר ישירות מרכיבי המתכון: ${item.sourceIngredients!.join(', ')}`
                                : 'נגזר אוטומטית מרכיבי המתכון'
                            }
                          >
                            <span className="shrink-0">מרכיב ישיר{hasIngredientNames ? ':' : ''}</span>
                            {hasIngredientNames && (
                              <span className="font-bold underline decoration-emerald-600/30 underline-offset-2">
                                {item.sourceIngredients!.join(', ')}
                              </span>
                            )}
                          </span>
                        </div>
                      ) : item.source === 'workspace' && item.status !== 'none' ? (
                        <span
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200/80 whitespace-nowrap"
                          title="נגזר מסביבת העבודה / קו הייצור"
                        >
                          <span>הגדרה ידנית · סביבת עבודה</span>
                        </span>
                      ) : item.status !== 'none' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200/80 whitespace-nowrap">
                          <span>הגדרה ידנית</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs text-slate-400 bg-slate-50 border border-slate-100 whitespace-nowrap">
                          הגדרה ידנית
                        </span>
                      )}
                    </td>

                    {/* עמודה 3: רמת סיכון והצהרה (Segmented Control תלת-מצבי) */}
                    <td className="py-2.5 px-4 align-middle">
                      <div className="flex items-center gap-2">
                        <div
                          role="group"
                          aria-label={`רמת סיכון עבור ${item.nameHe}`}
                          title={isLockedDirect ? 'נגזר ישירות מרכיבי המתכון' : undefined}
                          className={`inline-flex items-center p-0.5 rounded-lg border border-slate-200 bg-slate-100/80 ${
                            isLockedDirect ? 'cursor-not-allowed' : ''
                          }`}
                        >
                          {/* מצב 1: ללא */}
                          <button
                            type="button"
                            disabled={isLockedDirect}
                            onClick={() => handleLevelSelect(item, 'none')}
                            title={
                              isLockedDirect
                                ? 'נגזר ישירות מרכיבי המתכון'
                                : 'ללא נוכחות אלרגן'
                            }
                            className={`px-3 py-1 rounded-md text-xs font-medium transition-all whitespace-nowrap ${
                              item.status === 'none'
                                ? 'bg-white text-slate-800 shadow-2xs font-semibold'
                                : isLockedDirect
                                ? 'text-slate-300 cursor-not-allowed'
                                : 'text-slate-500 hover:text-slate-800 cursor-pointer'
                            }`}
                          >
                            ללא
                          </button>

                          {/* מצב 2: עלול להכיל */}
                          <button
                            type="button"
                            disabled={isLockedDirect}
                            onClick={() => handleLevelSelect(item, 'mayContain')}
                            title={
                              isLockedDirect
                                ? 'נגזר ישירות מרכיבי המתכון'
                                : 'הצהרת עלול להכיל (עקבות מסביבת העבודה)'
                            }
                            style={
                              item.status === 'mayContain'
                                ? { backgroundColor: '#FEF3C7', color: '#92400E' }
                                : undefined
                            }
                            className={`px-3 py-1 rounded-md text-xs font-medium transition-all flex items-center gap-1.5 whitespace-nowrap ${
                              item.status === 'mayContain'
                                ? 'shadow-2xs font-semibold ring-1 ring-amber-300/70'
                                : isLockedDirect
                                ? 'text-slate-300 cursor-not-allowed'
                                : 'text-slate-500 hover:text-slate-800 cursor-pointer'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                item.status === 'mayContain'
                                  ? 'bg-amber-500'
                                  : isLockedDirect
                                  ? 'bg-slate-300'
                                  : 'bg-amber-400/70'
                              }`}
                            />
                            <span>עלול להכיל</span>
                          </button>

                          {/* מצב 3: מכיל */}
                          <button
                            type="button"
                            onClick={() => handleLevelSelect(item, 'contains')}
                            title={
                              isLockedDirect
                                ? 'נגזר ישירות מרכיבי המתכון'
                                : 'הצהרת מכיל (נוכחות ישירה במוצר)'
                            }
                            style={
                              item.status === 'contains'
                                ? { backgroundColor: '#FEE2E2', color: '#991B1B' }
                                : undefined
                            }
                            className={`px-3 py-1 rounded-md text-xs font-medium transition-all flex items-center gap-1.5 whitespace-nowrap ${
                              item.status === 'contains'
                                ? 'shadow-2xs font-semibold ring-1 ring-red-300/70'
                                : 'text-slate-500 hover:text-slate-800 cursor-pointer'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                item.status === 'contains' ? 'bg-red-600' : 'bg-red-400/70'
                              }`}
                            />
                            <span>מכיל</span>
                            {isLockedDirect && (
                              <Lock
                                className="w-3 h-3 text-[#991B1B] opacity-80 mr-0.5 shrink-0"
                                aria-label="נגזר ישירות מרכיבי המתכון"
                              />
                            )}
                          </button>
                        </div>
                      </div>
                    </td>

                    {/* עמודה 4: פעולות (כפתור איפוס לשורה) */}
                    <td className="py-2.5 px-4 align-middle text-left">
                      <div className="flex items-center justify-end">
                        <button
                          type="button"
                          disabled={!canReset}
                          onClick={() => handleResetItem(item)}
                          title={
                            isLockedDirect
                              ? 'נגזר ישירות מרכיבי המתכון'
                              : canReset
                              ? 'אפס שורה למצב "ללא"'
                              : 'השורה כבר במצב "ללא"'
                          }
                          className={`p-1.5 rounded-lg transition-colors ${
                            canReset
                              ? 'text-slate-500 hover:text-red-600 hover:bg-red-50 cursor-pointer'
                              : 'text-slate-300 cursor-not-allowed'
                          }`}
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* 3. Sticky Summary Footer (סרגל סיכום תחתון מקובע) */}
      <div className="sticky bottom-0 z-10 bg-slate-50/95 backdrop-blur-xs border-t border-slate-200 px-4 py-3 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3">
        {/* Live Label Preview */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-5 text-xs flex-1 min-w-0">
          <span className="text-[11px] font-bold text-slate-500 shrink-0">
            תצוגה מקדימה לתווית ({activeStandard === '1169' ? 'ת״י 1169' : 'ת״י 1145'}):
          </span>

          <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4 min-w-0 flex-wrap">
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span className="font-bold text-slate-900 shrink-0">מכיל:</span>
              {containsList.length > 0 ? (
                <span className="font-semibold text-[#991B1B]">
                  {containsList.join(', ')}
                </span>
              ) : (
                <span className="text-slate-400 italic">ללא</span>
              )}
            </div>

            <span className="hidden sm:inline text-slate-300" aria-hidden="true">
              |
            </span>

            <div className="flex items-baseline gap-1.5 min-w-0">
              <span className="font-bold text-slate-900 shrink-0">עלול להכיל:</span>
              {mayContainList.length > 0 ? (
                <span className="font-semibold text-[#92400E]">
                  {mayContainList.join(', ')}
                </span>
              ) : (
                <span className="text-slate-400 italic">ללא</span>
              )}
            </div>
          </div>
        </div>

        {/* Regulatory Compliance Indicator */}
        <div className="flex items-center gap-2 shrink-0 self-end lg:self-center">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>תאימות רגולטורית מוגדרת היטב</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AllergensTable;
