import React, { useState, useMemo, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Search,
  SlidersHorizontal,
  Scale,
  Plus,
  Trash2,
  Check,
  ShieldAlert,
  Database,
  Layers,
  Activity,
  Sparkles,
  FileText,
  ChevronDown,
  ChevronUp,
  CheckSquare,
  Square,
  ListChecks,
  Info,
  Maximize2,
  Minimize2,
  Minus,
} from 'lucide-react';
import { Food, RecipeIngredient, AllergenMaster, FoodAdditive, SubIngredient } from '../types';
import { CATEGORIES, getCategoryHebrew, normalizeCategory } from '../constants/categories';
import { ALL_NUTRIENTS, MANDATORY_NUTRIENTS, OPTIONAL_NUTRIENTS, translateNutrientId } from '../constants/nutrients';
import { evaluateSearchMatch, sanitizeFoodAliases } from '../utils/search-engine';
import { SUB_ALLERGENS_MAP_HE } from '../utils/allergenUtils';
import { notify } from '../utils/notification';

interface IngredientComparisonModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpen?: () => void;
  foods: Food[];
  additives?: FoodAdditive[];
  selectedIngredients?: RecipeIngredient[];
  addIngredient?: (item: any) => void;
  allergens: AllergenMaster[];
  expandedAllergens: AllergenMaster[];
  comparedFoods?: Food[];
  onComparedFoodsChange?: React.Dispatch<React.SetStateAction<Food[]>>;
  onViewFood?: (food: Food) => void;
  showFloatingBarWhenClosed?: boolean;
}

const CORE_NUTRIENT_IDS = [
  'energy_kcal',
  'protein_g',
  'carbs_g',
  'sugars_g',
  'fiber_g',
  'fat_g',
  'saturated_fat_g',
  'trans_fat_g',
  'cholesterol_mg',
  'sodium_mg',
  'water_g',
  'sugar_alcohols_g',
  'starches_g',
];

const VITAMIN_IDS = [
  'vitamin_a_mcg',
  'vitamin_c_mg',
  'vitamin_d_mcg',
  'vitamin_e_mg',
  'vitamin_k_mcg',
  'vitamin_b1_mg',
  'vitamin_b2_mg',
  'vitamin_b3_mg',
  'vitamin_b6_mg',
  'vitamin_b9_mcg',
  'folic_acid_mcg',
  'vitamin_b12_mcg',
];

const MINERAL_IDS = [
  'calcium_mg',
  'iron_mg',
  'magnesium_mg',
  'potassium_mg',
  'zinc_mg',
  'phosphorus_mg',
];

const NUTRIENT_CODE_ALIASES: Record<string, string[]> = {
  energy_kcal: ['energy_kcal', '208', 'energy'],
  protein_g: ['protein_g', '203', 'protein'],
  carbs_g: ['carbs_g', '205', 'carbohydrate', 'carbs'],
  sugars_g: ['sugars_g', '269', 'sugars', 'total_sugars_g'],
  fiber_g: ['fiber_g', '291', 'fiber', 'dietary_fiber_g'],
  fat_g: ['fat_g', '204', 'fat', 'total_lipid_g'],
  saturated_fat_g: ['saturated_fat_g', '606', 'saturated_fat'],
  trans_fat_g: ['trans_fat_g', '605', 'trans_fat'],
  cholesterol_mg: ['cholesterol_mg', '601', 'cholesterol'],
  sodium_mg: ['sodium_mg', '307', 'sodium'],
  water_g: ['water_g', '255', 'water'],
  sugar_alcohols_g: ['sugar_alcohols_g', '299', 'polyols_g'],
  starches_g: ['starches_g', '209', 'starch_g'],
  vitamin_a_mcg: ['vitamin_a_mcg', '320', '318'],
  vitamin_c_mg: ['vitamin_c_mg', '401'],
  vitamin_d_mcg: ['vitamin_d_mcg', '328', '324'],
  vitamin_e_mg: ['vitamin_e_mg', '323'],
  vitamin_k_mcg: ['vitamin_k_mcg', '430'],
  vitamin_b1_mg: ['vitamin_b1_mg', '404', 'thiamin_mg'],
  vitamin_b2_mg: ['vitamin_b2_mg', '405', 'riboflavin_mg'],
  vitamin_b3_mg: ['vitamin_b3_mg', '406', 'niacin_mg'],
  vitamin_b6_mg: ['vitamin_b6_mg', '415'],
  vitamin_b9_mcg: ['vitamin_b9_mcg', '417', 'folate_mcg'],
  folic_acid_mcg: ['folic_acid_mcg', '431'],
  vitamin_b12_mcg: ['vitamin_b12_mcg', '418'],
  calcium_mg: ['calcium_mg', '301'],
  iron_mg: ['iron_mg', '303'],
  magnesium_mg: ['magnesium_mg', '304'],
  phosphorus_mg: ['phosphorus_mg', '305'],
  potassium_mg: ['potassium_mg', '306'],
  zinc_mg: ['zinc_mg', '309'],
  '208': ['energy_kcal', '208', 'energy'],
  '203': ['protein_g', '203', 'protein'],
  '205': ['carbs_g', '205', 'carbohydrate', 'carbs'],
  '204': ['fat_g', '204', 'fat', 'total_lipid_g'],
};

export const IngredientComparisonModal: React.FC<IngredientComparisonModalProps> = ({
  isOpen,
  onClose,
  onOpen,
  foods = [],
  additives = [],
  selectedIngredients = [],
  addIngredient,
  allergens = [],
  expandedAllergens = [],
  comparedFoods,
  onComparedFoodsChange,
  onViewFood,
  showFloatingBarWhenClosed = false,
}) => {
  const [internalComparedItems, setInternalComparedItems] = useState<Food[]>([]);
  const comparedItems = comparedFoods !== undefined ? comparedFoods : internalComparedItems;
  const setComparedItems = onComparedFoodsChange !== undefined ? onComparedFoodsChange : setInternalComparedItems;
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [sourceFilter, setSourceFilter] = useState<string>('ALL');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [onlyNonZeroVitamins, setOnlyNonZeroVitamins] = useState(false);
  const [activeSectionFilter, setActiveSectionFilter] = useState<'ALL' | 'LABEL' | 'ALLERGENS' | 'SUBS' | 'NUTRITION' | 'VITAMINS'>('ALL');
  const [isMaximized, setIsMaximized] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);

  const searchContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      setIsMinimized(false);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
        setIsFilterOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getSourceLabel = (source?: string) => {
    if (!source || source === 'USDA') return 'משרד החקלאות האמריקאי (USDA)';
    if (source === 'ISR' || source === 'MOH') return 'משרד הבריאות (צמרת)';
    if (source === 'user' || source === 'USER_CREATED') return 'נוצר על ידי משתמש';
    if (source === 'SHUFERSAL') return 'שופרסל';
    if (source === 'OPEN_FOOD_FACTS') return 'Open Food Facts';
    if (source === 'GS1_ISRAEL') return 'GS1 ישראל';
    return source;
  };

  const getShortSourceLabel = (source?: string) => {
    if (!source || source === 'USDA') return 'USDA';
    if (source === 'ISR' || source === 'MOH') return 'משרד הבריאות';
    if (source === 'user' || source === 'USER_CREATED') return 'מאגר אישי';
    return source;
  };

  const resolveAllergenName = (id: string) => {
    const found: any =
      expandedAllergens.find((a) => a.id === id) ||
      allergens.find((a) => a.id === id) ||
      SUB_ALLERGENS_MAP_HE[id];
    if (!found) return id;
    return typeof found === 'string' ? found : found.name_he || found.nameHe || found.name || id;
  };

  // Search logic matching RecipeBuilder
  const filteredResults = useMemo(() => {
    const trimmed = searchTerm.trim();
    if (trimmed.length < 1 && categoryFilter === 'ALL' && sourceFilter === 'ALL') {
      return [];
    }

    const foodMatches = foods
      .filter((f) => {
        const matchesCat = categoryFilter === 'ALL' || normalizeCategory(f.category) === categoryFilter;
        const matchesSrc =
          sourceFilter === 'ALL' ||
          (sourceFilter === 'USDA' && (f.source === 'USDA' || !f.source)) ||
          (sourceFilter === 'ISR' && f.source === 'ISR') ||
          (sourceFilter === 'user' && (f.source === 'user' || f.source === 'USER_CREATED')) ||
          f.source === sourceFilter;
        return matchesCat && matchesSrc;
      })
      .map((f) => {
        if (!trimmed) {
          return {
            item: f,
            score: 50,
            matchedName: f.nameHe || f.nameEn || '',
            isAliasMatch: false,
          };
        }
        const nameTargets = [f.nameHe, f.nameEn, f.originalName].filter(Boolean);
        const aliasTargets = sanitizeFoodAliases(f.nameHe, f.aliases);

        const nameEval = evaluateSearchMatch(trimmed, nameTargets);
        const aliasEval = evaluateSearchMatch(trimmed, aliasTargets);

        if (!nameEval.matched && !aliasEval.matched) {
          return null;
        }

        const isNameMatch = nameEval.matched;
        const score = isNameMatch ? nameEval.score : aliasEval.score;

        return {
          item: f,
          score,
          matchedName: f.nameHe || f.nameEn || '',
          isAliasMatch: !isNameMatch,
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null && entry.score > 0);

    // Also include E-number additives if searching
    const lowerSearch = trimmed.toLowerCase();
    const additiveMatches =
      trimmed.length >= 2 && (categoryFilter === 'ALL' || categoryFilter === 'תוספי מזון (E-Numbers)') && sourceFilter === 'ALL'
        ? additives
            .filter(
              (a: any) =>
                (a.eNumber || a.e_number || '').toLowerCase().includes(lowerSearch) ||
                (a.commonName || a.name_he || '').toLowerCase().includes(lowerSearch) ||
                (a.technologicalFunction || a.category_he || '').toLowerCase().includes(lowerSearch)
            )
            .map((a: any) => {
              const eNum = a.eNumber || a.e_number || '';
              const cName = a.commonName || a.name_he || '';
              const asFood: Food = {
                id: a.id || `additive_${eNum}`,
                source: 'תוספי מזון',
                sourceRecordId: eNum,
                dataType: 'additive',
                nameEn: a.name_en || cName,
                nameHe: eNum ? `${cName} (${eNum})` : cName,
                originalName: cName,
                category: 'תוספי מזון (E-Numbers)',
                baseUnit: 'g',
                lastSyncedAt: null,
                nutrients: [],
                containsAllergens: [],
                mayContainAllergens: [],
              };
              return {
                item: asFood,
                score: eNum.toLowerCase() === lowerSearch ? 10000 : 6000,
                matchedName: asFood.nameHe,
                isAliasMatch: false,
              };
            })
        : [];

    return [...foodMatches, ...additiveMatches]
      .sort((a, b) => {
        const aIsName = a.isAliasMatch ? 0 : 1;
        const bIsName = b.isAliasMatch ? 0 : 1;
        if (aIsName !== bIsName) return bIsName - aIsName;
        if (b.score !== a.score) return b.score - a.score;
        return (a.matchedName || '').length - (b.matchedName || '').length;
      })
      .slice(0, 50);
  }, [foods, additives, searchTerm, categoryFilter, sourceFilter]);

  const handleAddToComparison = (food: Food) => {
    if (comparedItems.some((item) => item.id === food.id)) {
      notify.info('הרכיב כבר נמצא בטבלת ההשוואה');
      return;
    }
    setComparedItems((prev) => [...prev, food]);
    setIsDropdownOpen(false);
  };

  const handleRemoveFromComparison = (foodId: string) => {
    setComparedItems((prev) => prev.filter((item) => item.id !== foodId));
  };

  const handleLoadRecipeIngredients = () => {
    if (selectedIngredients.length === 0) {
      notify.info('אין רכיבים במתכון הנוכחי להשוואה');
      return;
    }
    const itemsToAdd: Food[] = [];
    selectedIngredients.forEach((ing) => {
      const matchedFood = foods.find((f) => f.id === ing.foodId) || (ing as any).food;
      const foodObj: Food = matchedFood
        ? {
            ...matchedFood,
            originalName: ing.originalName || matchedFood.originalName,
            labelDisplayDescription: ing.labelDisplayDescription || matchedFood.labelDisplayDescription,
            nutrients:
              ing.nutrients && ing.nutrients.length > 0 ? ing.nutrients : matchedFood.nutrients || [],
            subIngredients:
              ing.subIngredients && ing.subIngredients.length > 0
                ? ing.subIngredients
                : matchedFood.subIngredients || [],
            containsAllergens:
              ing.containsAllergens && ing.containsAllergens.length > 0
                ? ing.containsAllergens
                : matchedFood.containsAllergens || [],
            mayContainAllergens:
              ing.mayContainAllergens && ing.mayContainAllergens.length > 0
                ? ing.mayContainAllergens
                : matchedFood.mayContainAllergens || [],
          }
        : {
            id: ing.foodId || ing.instanceId,
            source: ing.isFromSpec ? 'מפרט' : 'מתכון',
            sourceRecordId: ing.foodId || ing.instanceId,
            dataType: 'recipe_ingredient',
            nameEn: ing.nameHe,
            nameHe: ing.nameHe,
            originalName: ing.originalName,
            labelDisplayDescription: ing.labelDisplayDescription,
            category: 'אחר',
            baseUnit: 'g',
            lastSyncedAt: null,
            nutrients: ing.nutrients || [],
            subIngredients: ing.subIngredients || [],
            containsAllergens: ing.containsAllergens || [],
            mayContainAllergens: ing.mayContainAllergens || [],
          };

      if (
        foodObj &&
        !comparedItems.some((c) => c.id === foodObj.id) &&
        !itemsToAdd.some((c) => c.id === foodObj.id)
      ) {
        itemsToAdd.push(foodObj);
      }
    });
    if (itemsToAdd.length === 0) {
      notify.info('כל רכיבי המתכון כבר נמצאים בהשוואה');
      return;
    }
    setComparedItems((prev) => [...prev, ...itemsToAdd]);
    notify.success(`נוספו ${itemsToAdd.length} רכיבים מהמתכון להשוואה`);
  };

  const isIngredientInRecipe = (food: Food) => {
    return selectedIngredients.some(
      (ing) =>
        ing.foodId === food.id ||
        ing.instanceId === food.id ||
        (ing as any).food?.id === food.id ||
        (ing.nameHe && food.nameHe && ing.nameHe.trim() === food.nameHe.trim() && ing.foodId === food.id)
    );
  };

  const handleToggleAddToRecipe = (food: Food) => {
    if (!addIngredient) return;
    if (isIngredientInRecipe(food)) {
      notify.info(`הרכיב "${food.nameHe}" כבר קיים ברשימת הרכיבים`);
      return;
    }
    addIngredient(food);
    notify.success(`הרכיב "${food.nameHe}" נוסף לרשימת הרכיבים במתכון`);
  };

  const getNutrientAmount = (food: Food, nutrientId: string): number | null => {
    const candidateKeys = NUTRIENT_CODE_ALIASES[nutrientId] || [nutrientId];

    // Check nutrientsSummary first if available
    if (food.nutrientsSummary) {
      for (const key of candidateKeys) {
        const summaryVal = food.nutrientsSummary[key];
        if (summaryVal !== undefined && summaryVal !== null && !isNaN(Number(summaryVal))) {
          return Number(summaryVal);
        }
      }
    }

    // Check nutrients array (supports code, id, or nutrientId, and value or amount)
    const n: any = (food.nutrients || []).find((nut: any) => {
      const code = String(nut.code || nut.id || nut.nutrientId || '');
      return candidateKeys.includes(code);
    });

    if (!n) return null;
    const rawVal = n.value !== undefined ? n.value : n.amount;
    if (rawVal === undefined || rawVal === null || isNaN(Number(rawVal))) {
      return null;
    }
    return Number(rawVal);
  };

  const formatVal = (val: number | null) => {
    if (val === null || val === undefined) return '—';
    if (val === 0) return '0';
    if (val < 0.01) return val.toFixed(4).replace(/\.?0+$/, '');
    if (val < 1) return val.toFixed(2).replace(/\.?0+$/, '');
    return Number(val.toFixed(2)).toLocaleString('he-IL');
  };

  const getContainsAllergensList = (food: Food): string[] => {
    const raw =
      food.containsAllergens && food.containsAllergens.length > 0
        ? food.containsAllergens
        : (food as any).allergenIds || [];
    return Array.from(new Set(raw));
  };

  const getMayContainAllergensList = (food: Food): string[] => {
    return Array.from(new Set(food.mayContainAllergens || []));
  };

  // Collect all unique allergens present across any compared item for row-by-row comparison
  const allComparedAllergenIds = useMemo(() => {
    const set = new Set<string>();
    comparedItems.forEach((f) => {
      getContainsAllergensList(f).forEach((id) => set.add(id));
      getMayContainAllergensList(f).forEach((id) => set.add(id));
    });
    return Array.from(set);
  }, [comparedItems]);

  // Core nutrition rows
  const coreNutrientRows = useMemo(() => {
    return CORE_NUTRIENT_IDS.map((id) => {
      const def: any = ALL_NUTRIENTS.find((n) => n.id === id);
      const translated = translateNutrientId(id);
      return {
        id,
        name: def ? def.labelHe || def.label || def.name : translated.label || id,
        unit: def ? def.unitHe || def.unit : translated.unit || 'גרם',
      };
    });
  }, []);

  // Vitamins & Minerals rows
  const vitaminMineralRows = useMemo(() => {
    const ids = Array.from(new Set([...VITAMIN_IDS, ...MINERAL_IDS, ...OPTIONAL_NUTRIENTS.map((n) => n.id)])).filter(
      (id) => !CORE_NUTRIENT_IDS.includes(id) && id !== 'sugar_teaspoons'
    );
    const rows = ids.map((id) => {
      const def: any = ALL_NUTRIENTS.find((n) => n.id === id);
      const translated = translateNutrientId(id);
      const nameStr = def ? def.labelHe || def.label || def.name : translated.label || id;
      const isVitamin =
        VITAMIN_IDS.includes(id) ||
        nameStr.includes('ויטמין') ||
        nameStr.includes('חומצה פולית') ||
        nameStr.includes('תיאמין') ||
        nameStr.includes('ריבופלאבין') ||
        nameStr.includes('ניאצין') ||
        nameStr.includes('כולין');
      return {
        id,
        name: nameStr,
        unit: def ? def.unitHe || def.unit : translated.unit || 'מ"ג',
        group: isVitamin ? 'ויטמין' : 'מינרל / נוסף',
      };
    });

    if (onlyNonZeroVitamins && comparedItems.length > 0) {
      return rows.filter((r) =>
        comparedItems.some((f) => {
          const val = getNutrientAmount(f, r.id);
          return val !== null && val > 0;
        })
      );
    }
    return rows;
  }, [comparedItems, onlyNonZeroVitamins]);

  const formatSubIngredientsList = (subs?: SubIngredient[], depth = 0): React.ReactNode => {
    if (!subs || subs.length === 0) return null;
    return (
      <ul className={`space-y-1 ${depth > 0 ? 'mr-3 border-r-2 border-slate-200 pr-2 mt-1' : ''}`}>
        {subs.map((sub: any, idx) => {
          const subName = sub.nameHe || sub.name || '';
          const subPct = sub.percentage !== undefined ? sub.percentage : sub.weightPer100g;
          const subRole = sub.technologicalRole || sub.technologicalFunction;
          return (
            <li key={sub.foodId || sub.id || idx} className="text-[11px] text-slate-700 leading-snug">
              <div className="flex items-center justify-between gap-1">
                <span className="font-bold text-slate-800">{subName}</span>
                {subPct !== undefined && subPct > 0 && (
                  <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100 shrink-0">
                    {Number(subPct).toFixed(1).replace(/\.0$/, '')}%
                  </span>
                )}
              </div>
              {subRole && (
                <span className="text-[10px] text-slate-500 block">תפקיד: {subRole}</span>
              )}
              {sub.subIngredients && sub.subIngredients.length > 0 && formatSubIngredientsList(sub.subIngredients, depth + 1)}
            </li>
          );
        })}
      </ul>
    );
  };

  if (!isOpen && (!showFloatingBarWhenClosed || comparedItems.length === 0)) return null;

  if (isMinimized || !isOpen) {
    const handleExpand = () => {
      setIsMinimized(false);
      if (!isOpen && onOpen) {
        onOpen();
      }
    };
    const handleDismiss = () => {
      if (!isOpen) {
        setComparedItems([]);
      } else {
        onClose();
      }
    };
    return createPortal(
      <div
        className="fixed bottom-4 left-6 z-[10000] bg-gradient-to-l from-[#002f5c] via-[#0a3d62] to-[#1e3799] text-white px-4 py-3 rounded-2xl shadow-2xl border border-white/20 flex items-center gap-4 min-w-[340px] animate-in fade-in slide-in-from-bottom-4 duration-200"
        dir="rtl"
      >
        <div
          onClick={handleExpand}
          className="flex items-center gap-2.5 flex-1 cursor-pointer"
          title="לחץ לפתיחת חלון השוואה בין רכיבים"
        >
          <div className="w-8 h-8 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
            <Scale className="w-4 h-4 text-amber-300" />
          </div>
          <div>
            <div className="text-sm font-black leading-tight">השוואה בין רכיבים</div>
            <div className="text-[10px] text-blue-100/90">
              {comparedItems.length} רכיבים בהשוואה • לחץ לפתיחת חלון ההשוואה
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleExpand}
            className="px-2.5 h-8 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
            title="פתח חלון השוואה"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>פתח השוואה</span>
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-rose-500/80 flex items-center justify-center text-white transition-all cursor-pointer"
            title={!isOpen ? 'נקה רכיבים מההשוואה' : 'סגור חלון'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>,
      document.body
    );
  }

  return createPortal(
    <div
      className={`fixed inset-0 z-[10000] bg-slate-900/65 backdrop-blur-sm flex items-center justify-center overflow-hidden ${
        isMaximized ? 'p-0' : 'p-3 md:p-6'
      }`}
      dir="rtl"
    >
      <div
        className={`bg-white border border-slate-200 flex flex-col overflow-hidden transition-all duration-200 ${
          isMaximized
            ? 'w-screen h-screen max-w-none rounded-none shadow-none'
            : 'w-full max-w-[1440px] h-[92vh] rounded-3xl shadow-2xl'
        }`}
      >
        {/* Top Header */}
        <div className="bg-gradient-to-l from-[#002f5c] via-[#0a3d62] to-[#1e3799] text-white px-6 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shadow-inner">
              <Scale className="w-6 h-6 text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-xl font-black tracking-tight">השוואה בין רכיבים</h2>
                <span className="text-[11px] font-bold bg-amber-400/20 text-amber-200 border border-amber-300/30 px-2.5 py-0.5 rounded-md">
                  {comparedItems.length} רכיבים בהשוואה
                </span>
              </div>
              <p className="text-xs text-blue-100/90 mt-0.5">
                השוואת השם בתווית, אלרגנים אחד מול השני, תתי-רכיבים, ערכים תזונתיים וויטמינים — וסימון ישיר להוספה למתכון
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {selectedIngredients.length > 0 && (
              <button
                type="button"
                onClick={handleLoadRecipeIngredients}
                className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-bold flex items-center gap-2 transition-all cursor-pointer"
                title="טען את הרכיבים הקיימים במתכון לטבלת ההשוואה"
              >
                <ListChecks className="w-4 h-4 text-amber-300" />
                <span>טען מרכיבי המתכון ({selectedIngredients.length})</span>
              </button>
            )}
            {comparedItems.length > 0 && (
              <button
                type="button"
                onClick={() => setComparedItems([])}
                className="px-3 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 border border-rose-400/30 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>נקה השוואה</span>
              </button>
            )}

            {/* Window Controls: Minimize, Maximize/Restore, Close */}
            <div className="flex items-center gap-1.5 mr-1 border-r border-white/20 pr-2.5">
              <button
                type="button"
                onClick={() => setIsMinimized(true)}
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-all cursor-pointer"
                title="צמצום חלון"
                aria-label="צמצום חלון"
              >
                <Minus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsMaximized((prev) => !prev)}
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-all cursor-pointer"
                title={isMaximized ? 'הקטנת חלון' : 'הגדלת חלון'}
                aria-label={isMaximized ? 'הקטנת חלון' : 'הגדלת חלון'}
              >
                {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-rose-500/80 flex items-center justify-center text-white transition-all cursor-pointer"
                title="סגור חלון השוואה"
                aria-label="סגור חלון השוואה"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Search & Filter Toolbar (Exact same search experience as ingredient search) */}
        <div className="bg-slate-50 border-b border-slate-200 px-6 py-3.5 shrink-0">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            {/* Search Input + Filter Popover */}
            <div ref={searchContainerRef} className="relative flex-1 max-w-2xl">
              <div className="relative flex items-center bg-white border-2 border-slate-300 focus-within:border-[#002f5c] rounded-xl shadow-sm transition-all">
                <div className="pr-3.5 pl-2 text-slate-400">
                  <Search className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  value={searchTerm}
                  onFocus={() => setIsDropdownOpen(true)}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setIsDropdownOpen(true);
                  }}
                  placeholder="חפש רכיב להשוואה מתוך מאגרי הרכיבים (שם רכיב, כינוי, מספר E או ברקוד)..."
                  className="w-full py-2.5 text-sm font-bold text-slate-800 placeholder:text-slate-400 placeholder:font-normal focus:outline-none bg-transparent"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="p-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}

                {/* Filter Button */}
                <div className="flex items-center gap-1.5 pl-2 pr-1">
                  <button
                    type="button"
                    onClick={() => setIsFilterOpen((prev) => !prev)}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all relative cursor-pointer ${
                      categoryFilter !== 'ALL' || sourceFilter !== 'ALL'
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'bg-[#002f5c] text-white hover:bg-[#002f5c]/90'
                    }`}
                    title="סינון לפי קטגוריה ומאגר מידע"
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                    {(categoryFilter !== 'ALL' || sourceFilter !== 'ALL') && (
                      <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-amber-400 rounded-full border-2 border-white" />
                    )}
                  </button>
                </div>
              </div>

              {/* Active Filter Badges */}
              {(categoryFilter !== 'ALL' || sourceFilter !== 'ALL') && (
                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                  <span className="text-[10px] font-bold text-slate-500">סינון פעיל:</span>
                  {categoryFilter !== 'ALL' && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded-md">
                      קטגוריה: {getCategoryHebrew(categoryFilter)}
                      <button type="button" onClick={() => setCategoryFilter('ALL')} className="hover:text-indigo-900">
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                  {sourceFilter !== 'ALL' && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-md">
                      מאגר: {getSourceLabel(sourceFilter)}
                      <button type="button" onClick={() => setSourceFilter('ALL')} className="hover:text-emerald-900">
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                </div>
              )}

              {/* Filter Popover */}
              {isFilterOpen && (
                <div className="absolute left-0 top-full mt-2 w-80 bg-white rounded-2xl shadow-2xl border border-slate-200 p-4 z-[120] space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-xs font-black text-slate-800">סינון מאגרי רכיבים</span>
                    <button
                      type="button"
                      onClick={() => {
                        setCategoryFilter('ALL');
                        setSourceFilter('ALL');
                      }}
                      className="text-[10px] text-indigo-600 font-bold hover:underline cursor-pointer"
                    >
                      נקה הכל
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">קטגוריה</label>
                    <select
                      value={categoryFilter}
                      onChange={(e) => {
                        setCategoryFilter(e.target.value);
                        setIsDropdownOpen(true);
                      }}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    >
                      <option value="ALL">כל הקטגוריות</option>
                      {CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.he || getCategoryHebrew(cat.id)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">מקור נתונים</label>
                    <select
                      value={sourceFilter}
                      onChange={(e) => {
                        setSourceFilter(e.target.value);
                        setIsDropdownOpen(true);
                      }}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    >
                      <option value="ALL">כל המקורות</option>
                      <option value="USDA">משרד החקלאות האמריקאי (USDA)</option>
                      <option value="ISR">משרד הבריאות (צמרת)</option>
                      <option value="user">נוצר על ידי משתמש</option>
                      {Array.from(
                        new Set(
                          foods
                            .map((f) => f.source)
                            .filter((s) => s && !['USDA', 'ISR', 'user', 'USER_CREATED'].includes(s))
                        )
                      ).map((src) => (
                        <option key={src} value={src}>
                          {src}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsFilterOpen(false)}
                    className="w-full py-2 bg-[#002f5c] text-white rounded-xl text-xs font-bold hover:bg-[#002f5c]/90 transition-all cursor-pointer"
                  >
                    החל סינון
                  </button>
                </div>
              )}

              {/* Search Dropdown Results */}
              {isDropdownOpen && (searchTerm.trim().length > 0 || categoryFilter !== 'ALL' || sourceFilter !== 'ALL') && (
                <div className="absolute right-0 left-0 top-full mt-2 bg-white rounded-2xl shadow-2xl border border-slate-200 max-h-96 overflow-y-auto z-[110] divide-y divide-slate-100">
                  <div className="px-4 py-2 bg-slate-50 flex items-center justify-between sticky top-0 z-10 border-b border-slate-200">
                    <span className="text-[11px] font-bold text-slate-600">
                      נמצאו {filteredResults.length} תוצאות לבחירה להשוואה
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsDropdownOpen(false)}
                      className="text-[11px] font-bold text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      סגור רשימה
                    </button>
                  </div>

                  {filteredResults.length === 0 ? (
                    <div className="p-6 text-center text-slate-400 text-xs font-medium">
                      לא נמצאו רכיבים התואמים לחיפוש "{searchTerm}"
                    </div>
                  ) : (
                    filteredResults.map(({ item: food, matchedName, isAliasMatch }) => {
                      const alreadyCompared = comparedItems.some((c) => c.id === food.id);
                      const inRecipe = isIngredientInRecipe(food);
                      const cleanAliases = sanitizeFoodAliases(food.nameHe, food.aliases).filter((a) => a !== food.nameHe);
                      const energy = getNutrientAmount(food, '208');
                      const protein = getNutrientAmount(food, '203');
                      const carbs = getNutrientAmount(food, '205');
                      const fat = getNutrientAmount(food, '204');
                      const containsAllergens = getContainsAllergensList(food);

                      return (
                        <div
                          key={food.id}
                          onClick={() => handleAddToComparison(food)}
                          className={`px-4 py-3 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                            alreadyCompared ? 'bg-indigo-50/60 hover:bg-indigo-50' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-black text-slate-800">
                                {isAliasMatch ? matchedName : food.nameHe}
                              </span>
                              {isAliasMatch && (
                                <span className="text-[10px] bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded font-bold border border-indigo-200">
                                  שם רכיב: {food.nameHe}
                                </span>
                              )}
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                                מקור: {getShortSourceLabel(food.source)}
                              </span>
                              {food.category && (
                                <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-100">
                                  {getCategoryHebrew(food.category)}
                                </span>
                              )}
                              {inRecipe && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  קיים במתכון
                                </span>
                              )}
                            </div>

                            {cleanAliases.length > 0 && (
                              <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                כינויים: {cleanAliases.slice(0, 4).join(', ')}
                              </div>
                            )}

                            <div className="flex items-center gap-3 mt-1 text-[11px] text-slate-500">
                              <span>אנרגיה: <strong className="text-slate-700">{formatVal(energy)}</strong> קק"ל</span>
                              <span>חלבון: <strong className="text-slate-700">{formatVal(protein)}</strong> ג'</span>
                              <span>פחמימות: <strong className="text-slate-700">{formatVal(carbs)}</strong> ג'</span>
                              <span>שומן: <strong className="text-slate-700">{formatVal(fat)}</strong> ג'</span>
                              {containsAllergens.length > 0 && (
                                <span className="text-rose-600 font-bold">
                                  אלרגנים: {containsAllergens.map(resolveAllergenName).join(', ')}
                                </span>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (alreadyCompared) {
                                handleRemoveFromComparison(food.id);
                              } else {
                                handleAddToComparison(food);
                              }
                            }}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 transition-all cursor-pointer ${
                              alreadyCompared
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : 'bg-[#002f5c] text-white hover:bg-[#002f5c]/90 shadow-sm'
                            }`}
                          >
                            {alreadyCompared ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>בהשוואה</span>
                              </>
                            ) : (
                              <>
                                <Plus className="w-3.5 h-3.5" />
                                <span>הוסף להשוואה</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {/* Section View Filter Tabs */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { id: 'ALL', label: 'הכל' },
                { id: 'LABEL', label: 'השם בתווית ומקור' },
                { id: 'ALLERGENS', label: 'אלרגנים' },
                { id: 'SUBS', label: 'תתי רכיבים' },
                { id: 'NUTRITION', label: 'ערכים תזונתיים' },
                { id: 'VITAMINS', label: 'ויטמינים ומינרלים' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveSectionFilter(tab.id as any)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    activeSectionFilter === tab.id
                      ? 'bg-[#002f5c] text-white shadow-sm'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Main Comparison Body */}
        <div className="flex-1 min-h-0 flex flex-col bg-slate-100/70 p-3 md:p-5 overflow-hidden">
          {comparedItems.length === 0 ? (
            <div className="flex-1 min-h-[380px] bg-white rounded-3xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center p-8 text-center">
              <div className="w-16 h-16 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 mb-4">
                <Scale className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-black text-slate-800 mb-1">טרם נבחרו רכיבים להשוואה</h3>
              <p className="text-xs text-slate-500 max-w-md leading-relaxed mb-5">
                חפש ובחר 2 רכיבים או יותר בשורת החיפוש למעלה כדי להשוות זה מול זה: השם בתווית, אלרגנים, רשימת תתי-רכיבים, ערכים תזונתיים וויטמינים — ולסמן איזה רכיב להוסיף למתכון.
              </p>
              {selectedIngredients.length > 0 && (
                <button
                  type="button"
                  onClick={handleLoadRecipeIngredients}
                  className="px-4 py-2.5 rounded-xl bg-[#002f5c] hover:bg-[#002f5c]/90 text-white text-xs font-bold flex items-center gap-2 shadow-sm transition-all cursor-pointer"
                >
                  <ListChecks className="w-4 h-4 text-amber-300" />
                  <span>טען את רכיבי המתכון הנוכחיים להשוואה ({selectedIngredients.length})</span>
                </button>
              )}
            </div>
          ) : (
            <div className="flex-1 min-h-0 bg-white rounded-2xl shadow-sm border border-slate-200 overflow-auto relative">
              <table className="w-full border-separate border-spacing-0 text-right min-w-[760px]">
                {/* Sticky Column Headers for Compared Ingredients */}
                <thead className="sticky top-0 z-30">
                  <tr>
                    <th className="sticky top-0 right-0 z-40 w-56 min-w-[210px] p-4 bg-slate-100 border-l border-b-2 border-slate-300 align-top shadow-[0_2px_6px_-1px_rgba(0,0,0,0.08)]">
                      <div className="text-xs font-black text-slate-800">פרמטר להשוואה</div>
                      <div className="text-[11px] font-normal text-slate-500 mt-1">
                        ערכים תזונתיים מוצגים ל-100 גרם רכיב
                      </div>
                      {addIngredient ? (
                        <div className="mt-3 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 font-medium leading-snug">
                          סמן בתיבת הסימון בראש כל עמודה את הרכיב שברצונך להוסיף לרשימת הרכיבים במתכון.
                        </div>
                      ) : (
                        <div className="mt-3 p-2.5 rounded-xl bg-indigo-50 border border-indigo-200 text-[11px] text-indigo-900 font-medium leading-snug">
                          השוואה מלאה בין הרכיבים שנבחרו ממאגר הרכיבים. ניתן לחפש ולהוסיף רכיבים נוספים להשוואה.
                        </div>
                      )}
                    </th>

                    {comparedItems.map((food) => {
                      const inRecipe = isIngredientInRecipe(food);
                      return (
                        <th
                          key={food.id}
                          className={`sticky top-0 z-30 min-w-[240px] max-w-[300px] p-4 border-l border-b-2 border-slate-300 align-top transition-colors shadow-[0_2px_6px_-1px_rgba(0,0,0,0.08)] ${
                            inRecipe ? 'bg-emerald-50' : 'bg-white'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2 mb-2">
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                              <Database className="w-3 h-3 text-indigo-600" />
                              {getShortSourceLabel(food.source)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveFromComparison(food.id)}
                              className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              title="הסר רכיב מההשוואה"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="text-sm font-black text-slate-900 leading-snug mb-3 break-words">
                            {food.nameHe}
                          </div>

                          {/* Action button in column header */}
                          {addIngredient ? (
                            <label
                              onClick={() => handleToggleAddToRecipe(food)}
                              className={`w-full px-3 py-2 rounded-xl border-2 flex items-center justify-center gap-2 text-xs font-black transition-all cursor-pointer select-none ${
                                inRecipe
                                  ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                                  : 'bg-indigo-50/70 hover:bg-indigo-100 border-indigo-300 text-indigo-950'
                              }`}
                            >
                              {inRecipe ? (
                                <>
                                  <CheckSquare className="w-4 h-4 text-white shrink-0" />
                                  <span>נוסף למתכון ✓</span>
                                </>
                              ) : (
                                <>
                                  <Square className="w-4 h-4 text-indigo-600 shrink-0" />
                                  <span>סמן להוספה למתכון</span>
                                </>
                              )}
                            </label>
                          ) : onViewFood ? (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onViewFood(food);
                              }}
                              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 flex items-center justify-center gap-2 text-xs font-bold transition-all cursor-pointer select-none"
                            >
                              <FileText className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                              <span>הצג כרטיסיית רכיב</span>
                            </button>
                          ) : null}
                        </th>
                      );
                    })}
                  </tr>
                </thead>

                <tbody className="[&_td]:border-b [&_td]:border-slate-200 text-xs">
                  {/* SECTION 1: השם בתווית ופרטי מקור */}
                  {(activeSectionFilter === 'ALL' || activeSectionFilter === 'LABEL') && (
                    <>
                      <tr className="bg-slate-800 text-white">
                        <td colSpan={comparedItems.length + 1} className="px-4 py-2 font-black text-xs">
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-amber-300" />
                            <span>השם בתווית ופרטי רכיב</span>
                          </div>
                        </td>
                      </tr>

                      {/* השם בתווית */}
                      <tr className="hover:bg-slate-50/80">
                        <td className="p-3.5 font-bold text-slate-700 bg-slate-50 border-l border-slate-200">
                          השם בתווית (Label Name)
                        </td>
                        {comparedItems.map((food) => {
                          const labelName =
                            (food.labelDisplayDescription && food.labelDisplayDescription.trim()) ||
                            (food.originalName && food.originalName.trim()) ||
                            food.nameHe;
                          return (
                            <td key={food.id} className="p-3.5 border-l border-slate-200 align-top">
                              <div className="font-black text-indigo-950 bg-indigo-50/70 border border-indigo-200 rounded-lg px-2.5 py-1.5 text-xs">
                                {labelName}
                              </div>
                              {food.originalName && food.originalName !== food.nameHe && (
                                <div className="text-[10px] text-slate-500 mt-1">
                                  שם רשמי במאגר: <span className="font-bold text-slate-700">{food.nameHe}</span>
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>

                      {/* מאגר מידע וקטגוריה */}
                      <tr className="hover:bg-slate-50/80">
                        <td className="p-3.5 font-bold text-slate-700 bg-slate-50 border-l border-slate-200">
                          מאגר מידע וקטגוריה
                        </td>
                        {comparedItems.map((food) => (
                          <td key={food.id} className="p-3.5 border-l border-slate-200 align-top space-y-1">
                            <div className="text-slate-800 font-bold">{getSourceLabel(food.source)}</div>
                            <div className="text-[11px] text-slate-500">
                              קטגוריה: <span className="font-semibold text-slate-700">{getCategoryHebrew(food.category || 'אחר')}</span>
                            </div>
                            {food.brand && (
                              <div className="text-[11px] text-slate-500">
                                מותג/יצרן: <span className="font-semibold text-slate-700">{food.brand}</span>
                              </div>
                            )}
                          </td>
                        ))}
                      </tr>
                    </>
                  )}

                  {/* SECTION 2: אלרגנים אחד מול השני */}
                  {(activeSectionFilter === 'ALL' || activeSectionFilter === 'ALLERGENS') && (
                    <>
                      <tr className="bg-rose-900 text-white">
                        <td colSpan={comparedItems.length + 1} className="px-4 py-2 font-black text-xs">
                          <div className="flex items-center gap-2">
                            <ShieldAlert className="w-4 h-4 text-rose-300" />
                            <span>השוואת אלרגנים אחד מול השני</span>
                          </div>
                        </td>
                      </tr>

                      {/* סיכום מכיל אלרגנים */}
                      <tr className="hover:bg-slate-50/80">
                        <td className="p-3.5 font-bold text-rose-800 bg-rose-50/40 border-l border-slate-200">
                          אלרגנים קיימים (מכיל)
                        </td>
                        {comparedItems.map((food) => {
                          const contains = getContainsAllergensList(food);
                          return (
                            <td key={food.id} className="p-3.5 border-l border-slate-200 align-top">
                              {contains.length === 0 ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                                  <Check className="w-3 h-3" /> ללא אלרגנים מוצהרים
                                </span>
                              ) : (
                                <div className="flex flex-wrap gap-1">
                                  {contains.map((id) => (
                                    <span
                                      key={id}
                                      className="text-[11px] font-black bg-rose-100 text-rose-800 border border-rose-300 px-2 py-0.5 rounded-md"
                                    >
                                      {resolveAllergenName(id)}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>

                      {/* סיכום עלול להכיל */}
                      <tr className="hover:bg-slate-50/80">
                        <td className="p-3.5 font-bold text-amber-800 bg-amber-50/40 border-l border-slate-200">
                          עקבות אלרגנים (עלול להכיל)
                        </td>
                        {comparedItems.map((food) => {
                          const mayContain = getMayContainAllergensList(food);
                          return (
                            <td key={food.id} className="p-3.5 border-l border-slate-200 align-top">
                              {mayContain.length === 0 ? (
                                <span className="text-[11px] text-slate-400">ללא סימון "עלול להכיל"</span>
                              ) : (
                                <div className="flex flex-wrap gap-1">
                                  {mayContain.map((id) => (
                                    <span
                                      key={id}
                                      className="text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-md"
                                    >
                                      {resolveAllergenName(id)}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>

                      {/* השוואה שורה-מול-שורה לכל אלרגן שמופיע באחד הרכיבים */}
                      {allComparedAllergenIds.map((allergenId) => (
                        <tr key={`allergen_row_${allergenId}`} className="hover:bg-slate-50/80">
                          <td className="p-3 font-bold text-slate-700 bg-slate-50 border-l border-slate-200 pr-6">
                            אלרגן: {resolveAllergenName(allergenId)}
                          </td>
                          {comparedItems.map((food) => {
                            const hasContains = getContainsAllergensList(food).includes(allergenId);
                            const hasMayContain = getMayContainAllergensList(food).includes(allergenId);
                            return (
                              <td key={food.id} className="p-3 border-l border-slate-200 text-center">
                                {hasContains ? (
                                  <span className="inline-block text-[11px] font-black bg-rose-600 text-white px-2.5 py-0.5 rounded-md">
                                    מכיל {resolveAllergenName(allergenId)}
                                  </span>
                                ) : hasMayContain ? (
                                  <span className="inline-block text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-0.5 rounded-md">
                                    עלול להכיל
                                  </span>
                                ) : (
                                  <span className="inline-block text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-md">
                                    נקי ✓
                                  </span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </>
                  )}

                  {/* SECTION 3: רשימת תתי רכיבים */}
                  {(activeSectionFilter === 'ALL' || activeSectionFilter === 'SUBS') && (
                    <>
                      <tr className="bg-indigo-950 text-white">
                        <td colSpan={comparedItems.length + 1} className="px-4 py-2 font-black text-xs">
                          <div className="flex items-center gap-2">
                            <Layers className="w-4 h-4 text-indigo-300" />
                            <span>רשימת תתי-רכיבים והרכב מפורט</span>
                          </div>
                        </td>
                      </tr>

                      <tr className="hover:bg-slate-50/80">
                        <td className="p-3.5 font-bold text-slate-700 bg-slate-50 border-l border-slate-200 align-top">
                          פירוט תתי-רכיבים
                        </td>
                        {comparedItems.map((food) => {
                          const subs = food.subIngredients || [];
                          return (
                            <td key={food.id} className="p-3.5 border-l border-slate-200 align-top">
                              {subs.length === 0 ? (
                                <span className="text-[11px] text-slate-400 italic">
                                  רכיב בודד / ללא פירוט תתי-רכיבים
                                </span>
                              ) : (
                                <div className="space-y-2">
                                  <div className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded inline-block">
                                    {subs.length} תתי-רכיבים רשומים
                                  </div>
                                  {formatSubIngredientsList(subs)}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    </>
                  )}

                  {/* SECTION 4: ערכים תזונתיים ל-100 גרם */}
                  {(activeSectionFilter === 'ALL' || activeSectionFilter === 'NUTRITION') && (
                    <>
                      <tr className="bg-[#002f5c] text-white">
                        <td colSpan={comparedItems.length + 1} className="px-4 py-2 font-black text-xs">
                          <div className="flex items-center gap-2">
                            <Activity className="w-4 h-4 text-sky-300" />
                            <span>ערכים תזונתיים (ל-100 גרם)</span>
                          </div>
                        </td>
                      </tr>

                      {coreNutrientRows.map((nut) => {
                        const values = comparedItems.map((f) => getNutrientAmount(f, nut.id));
                        const numericValues = values.filter((v): v is number => v !== null);
                        const maxVal = numericValues.length > 1 ? Math.max(...numericValues) : null;
                        const minVal = numericValues.length > 1 ? Math.min(...numericValues) : null;
                        const hasDifference = maxVal !== null && minVal !== null && maxVal !== minVal;

                        return (
                          <tr key={`nut_${nut.id}`} className="hover:bg-slate-50/80">
                            <td className="p-3 font-bold text-slate-700 bg-slate-50 border-l border-slate-200">
                              <div className="flex items-center justify-between">
                                <span>{nut.name}</span>
                                <span className="text-[10px] text-slate-400 font-normal">({nut.unit})</span>
                              </div>
                            </td>
                            {comparedItems.map((food, idx) => {
                              const val = values[idx];
                              const isMax = hasDifference && val !== null && val === maxVal;
                              const isMin = hasDifference && val !== null && val === minVal;
                              return (
                                <td
                                  key={`${food.id}_nut_${nut.id}`}
                                  className={`p-3 border-l border-slate-200 text-center font-mono text-xs ${
                                    isMax
                                      ? 'bg-amber-50/70 font-black text-amber-900'
                                      : isMin
                                      ? 'bg-emerald-50/50 font-bold text-emerald-800'
                                      : 'text-slate-700'
                                  }`}
                                >
                                  <span>{formatVal(val)}</span>
                                  {val !== null && (
                                    <span className="text-[10px] text-slate-400 mr-1 font-sans">{nut.unit}</span>
                                  )}
                                  {isMax && (
                                    <span className="mr-1.5 text-[9px] font-sans font-bold bg-amber-200/80 text-amber-950 px-1.5 py-0.2 rounded">
                                      הגבוה
                                    </span>
                                  )}
                                  {isMin && (
                                    <span className="mr-1.5 text-[9px] font-sans font-bold bg-emerald-200/80 text-emerald-950 px-1.5 py-0.2 rounded">
                                      הנמוך
                                    </span>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </>
                  )}

                  {/* SECTION 5: ויטמינים ומינרלים ל-100 גרם */}
                  {(activeSectionFilter === 'ALL' || activeSectionFilter === 'VITAMINS') && (
                    <>
                      <tr className="bg-emerald-900 text-white">
                        <td colSpan={comparedItems.length + 1} className="px-4 py-2 font-black text-xs">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Sparkles className="w-4 h-4 text-emerald-300" />
                              <span>ויטמינים, מינרלים ורכיבים תזונתיים נוספים (ל-100 גרם)</span>
                            </div>
                            <label className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-100 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={onlyNonZeroVitamins}
                                onChange={(e) => setOnlyNonZeroVitamins(e.target.checked)}
                                className="rounded border-emerald-300"
                              />
                              <span>הצג רק ויטמינים/מינרלים עם ערך גדול מ-0</span>
                            </label>
                          </div>
                        </td>
                      </tr>

                      {vitaminMineralRows.length === 0 ? (
                        <tr>
                          <td colSpan={comparedItems.length + 1} className="p-6 text-center text-slate-400 text-xs">
                            אין ויטמינים או מינרלים בעלי ערך גדול מ-0 ברכיבים שנבחרו. בטל את הסימון למעלה להצגת כל השורות.
                          </td>
                        </tr>
                      ) : (
                        vitaminMineralRows.map((vit) => {
                          const values = comparedItems.map((f) => getNutrientAmount(f, vit.id));
                          const numericValues = values.filter((v): v is number => v !== null);
                          const maxVal = numericValues.length > 1 ? Math.max(...numericValues) : null;
                          const minVal = numericValues.length > 1 ? Math.min(...numericValues) : null;
                          const hasDifference = maxVal !== null && minVal !== null && maxVal !== minVal && maxVal > 0;

                          return (
                            <tr key={`vit_${vit.id}`} className="hover:bg-slate-50/80">
                              <td className="p-2.5 font-bold text-slate-700 bg-slate-50 border-l border-slate-200">
                                <div className="flex items-center justify-between gap-1">
                                  <span>{vit.name}</span>
                                  <span className="text-[10px] text-slate-400 font-normal">({vit.unit})</span>
                                </div>
                              </td>
                              {comparedItems.map((food, idx) => {
                                const val = values[idx];
                                const isMax = hasDifference && val !== null && val === maxVal;
                                return (
                                  <td
                                    key={`${food.id}_vit_${vit.id}`}
                                    className={`p-2.5 border-l border-slate-200 text-center font-mono text-xs ${
                                      isMax ? 'bg-emerald-50/80 font-black text-emerald-900' : 'text-slate-600'
                                    }`}
                                  >
                                    <span>{formatVal(val)}</span>
                                    {val !== null && (
                                      <span className="text-[10px] text-slate-400 mr-1 font-sans">{vit.unit}</span>
                                    )}
                                    {isMax && (
                                      <span className="mr-1.5 text-[9px] font-sans font-bold bg-emerald-200 text-emerald-950 px-1.5 py-0.2 rounded">
                                        הגבוה
                                      </span>
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })
                      )}
                    </>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-white border-t border-slate-200 px-6 py-3.5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Info className="w-4 h-4 text-indigo-600 shrink-0" />
            <span>
              סימון רכיב באמצעות <strong>"סמן להוספה למתכון"</strong> מוסיף אותו מיד לרשימת הרכיבים במתכון הפעיל.
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 rounded-xl bg-[#002f5c] hover:bg-[#002f5c]/90 text-white text-xs font-black shadow-sm transition-all cursor-pointer"
          >
            סיום וסגירה
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
