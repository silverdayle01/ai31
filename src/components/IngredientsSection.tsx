import React, { useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Plus,
  Search,
  X,
  SlidersHorizontal,
  ChevronDown,
  List,
  LayoutGrid,
  Minimize2,
  Maximize2,
  ArrowUpDown,
  ChefHat,
  Trash2,
  ChevronUp,
  ChevronDown as ChevronDownIcon,
  Scale,
  Play,
  CircleAlert,
  CircleCheck,
  AlertTriangle,
  AlertCircle,
  Eye,
  Info,
  ArrowLeftRight,
  Sparkles,
  Layers,
  PieChart,
  Tag,
  Activity,
  Table,
  GripHorizontal,
} from "lucide-react";
import { SmartIngredientReplacerModal } from "./SmartIngredientReplacerModal";
import { CompositionAnalysisModal } from "./CompositionAnalysisModal";
import { IngredientComparisonModal } from "./IngredientComparisonModal";
import { IngredientContributionBadges, SUB_ALLERGENS_MAP_HE } from "./IngredientContributionBadges";
import {
  Food,
  RecipeIngredient,
  CookingFactor,
  FoodAdditive,
  AllergenMaster,
  SubIngredient,
  AdditiveLimit,
  FoodCategory,
} from "../types";
import { NUTRITION_LABELING_REQUIREMENTS } from "../constants/labelingRequirements";
import { MANDATORY_NUTRIENTS } from "../constants/nutrients";
import { getLabelValue } from "../utils/labelRounding";
import {
  CATEGORIES,
  getCategoryHebrew as getStandardCategoryHebrew,
} from "../constants/categories";
import { isFlavoringIngredient } from "../utils/regulatoryStandard";
import { getStandardCatalogName } from "../utils/recipe-utils";

interface IngredientsSectionProps {
  activeEditingColumn?: 'weight' | 'percentage' | null;
  setActiveEditingColumn?: (col: 'weight' | 'percentage' | null) => void;
  ingredientWeightUnit?: 'g' | 'kg';
  setIngredientWeightUnit?: (unit: 'g' | 'kg') => void;
  selectedIngredients: RecipeIngredient[];
  searchTerm: string;
  setSearchTerm: (val: string) => void;
  filteredItems: any[];
  isFilterPopoverOpen: boolean;
  setIsFilterPopoverOpen: (val: boolean) => void;
  searchCategory: string;
  setSearchCategory: (val: string) => void;
  searchSource: string;
  setSearchSource: (val: string) => void;
  isIngredientsExpanded: boolean;
  setIsIngredientsExpanded: (val: boolean) => void;
  ingredientFilterQuery: string;
  setIngredientFilterQuery: (val: string) => void;
  ingredientsViewMode: "cards" | "table";
  setIngredientsViewMode: (mode: "cards" | "table") => void;
  isTableColumnsExpanded: boolean;
  setIsTableColumnsExpanded: (val: boolean) => void;
  isOrderCorrect: boolean;
  autoSortIngredients: () => void;
  filteredSelectedIngredients: any[];
  totalWeight: number;
  netWeight?: number;
  isLiquid: boolean;
  setIsLiquid?: (val: boolean) => void;
  recipeDensity?: number;
  setRecipeDensity?: (val: number | undefined) => void;
  recipeDensityType?: 'estimate' | 'actual';
  setRecipeDensityType?: (type: 'estimate' | 'actual') => void;
  setDensityMlG?: (val: number | undefined) => void;
  visibleNutrients: any[];
  expandedIngredientIndices: number[];
  setExpandedIngredientIndices: React.Dispatch<React.SetStateAction<number[]>>;
  updateIngredientWeight: (idx: number, weight: any) => void;
  updateIngredientConversion?: (
    idx: number,
    useConversion: boolean,
    amount: number | undefined,
    unit: string | undefined,
    density: number | undefined,
  ) => void;
  updateIngredientShowOnLabel: (idx: number, show: boolean) => void;
  updateIngredientShowQidOnLabel?: (idx: number, show: boolean) => void;
  updateIngredientOriginalName?: (idx: number, name: string) => void;
  updateIngredientServingScenario?: (idx: number, show: boolean) => void;
  updateIngredientGrossPercentage?: (idx: number, percentage: number | undefined) => void;
  updateIngredientNormalizedWeight?: (idx: number, weight: number | undefined) => void;
  updateTotalWeight?: (weight: number) => void;
  updateTotalNormalizedWeight?: (weight: number, ingredientIndices: number[]) => void;
  useCalculatedNormalizedWeight: boolean;
  setUseCalculatedNormalizedWeight: (val: boolean) => void;
  multiplier: number;
  setMultiplier: (val: number) => void;
  isIngredientInProductName?: (name: string | undefined, currentName?: string, standardName?: string) => boolean;
  updateIngredientNutrient?: (
    ingIdx: number,
    nutrientCode: string,
    newValue: number | null | undefined,
  ) => void;
  removeIngredient: (idx: number) => void;
  replaceIngredient?: (idx: number, newFood: Food, ratio?: number) => void;
  addIngredient: (item: any) => void;
  addAdditive: (item: any) => void;
  moveIngredient: (idx: number, direction: "up" | "down") => void;
  onAddNewIngredient: (searchTerm?: string) => void;
  allergens: AllergenMaster[];
  expandedAllergens: AllergenMaster[];
  foods?: Food[];
  onViewFood?: (food: Food) => void;
  additives?: FoodAdditive[];
  additiveLimits?: AdditiveLimit[];
  foodCategories?: FoodCategory[];
  useLabValues?: Record<string, boolean>;
  labValues?: Record<string, number>;
  setUseLabValues?: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  setLabValues?: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  useServingLabValues?: Record<string, boolean>;
  servingLabValues?: Record<string, number>;
  setUseServingLabValues?: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  setServingLabValues?: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  calorieCalculationMethod?: 'formulated' | 'lab';
  setCalorieCalculationMethod?: (val: 'formulated' | 'lab') => void;
  servingNetWeight?: number;
  cookingFactors?: CookingFactor[];
  selectedCookingFactorId?: string;
  setSelectedCookingFactorId?: (id: string) => void;
  setNetWeight?: (weight: number | undefined) => void;
  setManualLossPercent?: (percent: number | undefined) => void;
  recipeOverrideMode?: 'net' | 'loss';
  setRecipeOverrideMode?: (mode: 'net' | 'loss') => void;
  totalNormalizedWeightOverride?: number;
  setTotalNormalizedWeightOverride?: (val: number | undefined) => void;
  setShowCalculationDetails?: (val: any) => void;
  hideServingScenario?: boolean;
  allowStandardName?: boolean;
  allowIngredientNutrientOverrides?: boolean;
  onOpenProcessYieldModal?: () => void;
  activeLossPercentage?: number;
}

const getCategoryHebrew = (category: string | undefined): string => {
  if (!category) return "כללי";
  return getStandardCategoryHebrew(category);
};

const getSourceHebrew = (source: string | undefined): string => {
  if (!source) return "אחר";
  const src = source.toLowerCase().trim();
  if (src === "usda" || src.includes('ארה"ב')) return 'ארה"ב';
  if (src === "isr" || src === "il" || src.includes("ישראלי")) return "ישראלי";
  if (src === "user") return "רכיב משתמש";
  return source;
};

const getUnitHebrew = (unit: string | undefined): string => {
  if (!unit) return "";
  const u = unit.toLowerCase();
  if (u === 'kg' || u === 'ק"ג' || u === 'ק"ג') return 'ק"ג';
  if (u === 'mg' || u === 'מ"ג' || u === 'מ"ג') return 'מ"ג';
  if (u === 'ug' || u === 'mcg' || u === 'מק"ג') return 'מק"ג';
  if (u === 'g' || u === 'גרם') return 'גרם';
  if (u === 'kcal' || u === 'קלוריות') return 'קלוריות';
  if (u === 'kj' || u === 'קילוג\'אול') return 'קילוג\'אול';
  if (u === 'ml' || u === 'מ"ל') return 'מ"ל';
  if (u === 'l' || u === 'ליטר') return 'ליטר';
  return unit;
};

export const formatNutrientValue = (val: number, nutrientId?: string) => {
  if (isNaN(val)) return "0";
  if (val === 0) return "0";

  if (nutrientId) {
    return getLabelValue(val, nutrientId).toString();
  }

  if (val < 0.001) return "0";
  return Number(val.toFixed(3)).toString();
};

interface DisplaySubIngredientItem {
  text: string;
  isAdditive: boolean;
  weight: number;
}

const formatSubIngredientsToDisplayItems = (
  subs: SubIngredient[],
  parentIngredientName?: string,
  isIngredientInProductName?: (name: string, currentName?: string, standardName?: string) => boolean,
): DisplaySubIngredientItem[] => {
  if (!subs) return [];
  const validSubs = subs.filter((s) => s.showOnLabel !== false);
  if (validSubs.length === 0) return [];

  const subAdditiveGroups: Record<string, SubIngredient[]> = {};
  const normalSubItems: DisplaySubIngredientItem[] = [];

  validSubs.forEach((s) => {
    const isAdditive = s.isAdditive || !!s.eNumber;
    if (isAdditive) {
      const role = s.technologicalRole || "תוסף מזון";
      if (!subAdditiveGroups[role]) {
        subAdditiveGroups[role] = [];
      }
      subAdditiveGroups[role].push(s);
    } else {
      const qidPct =
        s.percentage !== undefined
          ? s.percentage
          : s.weightPer100g !== undefined
            ? Math.round(s.weightPer100g)
            : 0;
      const needsQid =
        s.showQidOnLabel !== undefined
          ? s.showQidOnLabel
          : s.QUIDString
            ? true
            : isIngredientInProductName && parentIngredientName
              ? isIngredientInProductName(s.nameHe, parentIngredientName)
              : false;

      let qidStr = "";
      if (s.percentage !== undefined && s.percentage !== null) {
        qidStr = ` (${s.percentage}%)`;
      } else if (s.QUIDString) {
        qidStr = ` (${s.QUIDString})`;
      } else if (needsQid && qidPct > 0) {
        qidStr = ` (${qidPct}%)`;
      }

      normalSubItems.push({
        text: `${s.nameHe}${qidStr}`,
        isAdditive: false,
        weight: s.weight || s.weightPer100g || 0,
      });
    }
  });

  const processedGroups: DisplaySubIngredientItem[] = [...normalSubItems];

  Object.entries(subAdditiveGroups).forEach(([role, group]) => {
    const names = group
      .map((s) => {
        const fullFormatted = s.eNumber
          ? `${s.nameHe} (${s.eNumber})`
          : s.nameHe;
        return fullFormatted;
      })
      .join(", ");

    const combinedWeight = group.reduce(
      (sum, s) => sum + (s.weight || s.weightPer100g || 0),
      0,
    );

    processedGroups.push({
      text: `${role} (${names})`,
      isAdditive: true,
      weight: combinedWeight,
    });
  });

  return processedGroups.sort((a, b) => b.weight - a.weight);
};

export const IngredientsSection: React.FC<IngredientsSectionProps> = ({
  activeEditingColumn: propActiveEditingColumn,
  setActiveEditingColumn: propSetActiveEditingColumn,
  ingredientWeightUnit: propIngredientWeightUnit,
  setIngredientWeightUnit: propSetIngredientWeightUnit,
  selectedIngredients,
  searchTerm,
  setSearchTerm,
  filteredItems,
  isFilterPopoverOpen,
  setIsFilterPopoverOpen,
  searchCategory,
  setSearchCategory,
  searchSource,
  setSearchSource,
  isIngredientsExpanded,
  setIsIngredientsExpanded,
  ingredientFilterQuery,
  setIngredientFilterQuery,
  ingredientsViewMode,
  setIngredientsViewMode,
  isTableColumnsExpanded,
  setIsTableColumnsExpanded,
  isOrderCorrect,
  autoSortIngredients,
  filteredSelectedIngredients,
  totalWeight,
  netWeight,
  isLiquid,
  setIsLiquid,
  recipeDensity,
  setRecipeDensity,
  recipeDensityType = 'estimate',
  setRecipeDensityType,
  setDensityMlG,
  visibleNutrients,
  expandedIngredientIndices,
  setExpandedIngredientIndices,
  updateIngredientWeight,
  updateIngredientConversion,
  updateIngredientShowOnLabel,
  updateIngredientShowQidOnLabel,
  updateIngredientOriginalName,
  updateIngredientServingScenario,
  updateIngredientGrossPercentage,
  updateIngredientNormalizedWeight,
  updateTotalWeight,
  updateTotalNormalizedWeight,
  useCalculatedNormalizedWeight,
  setUseCalculatedNormalizedWeight,
  multiplier,
  setMultiplier,
  isIngredientInProductName,
  updateIngredientNutrient,
  removeIngredient,
  replaceIngredient,
  addIngredient,
  addAdditive,
  moveIngredient,
  onAddNewIngredient,
  allergens,
  expandedAllergens,
  foods,
  onViewFood,
  additives = [],
  additiveLimits = [],
  foodCategories = [],
  useLabValues,
  labValues,
  setUseLabValues,
  setLabValues,
  useServingLabValues,
  servingLabValues,
  setUseServingLabValues,
  setServingLabValues,
  calorieCalculationMethod = "formulated",
  setCalorieCalculationMethod,
  servingNetWeight,
  cookingFactors,
  selectedCookingFactorId,
  setSelectedCookingFactorId,
  setNetWeight,
  setManualLossPercent,
  recipeOverrideMode,
  setRecipeOverrideMode,
  totalNormalizedWeightOverride,
  setTotalNormalizedWeightOverride,
  setShowCalculationDetails,
  hideServingScenario = false,
  allowStandardName = false,
  allowIngredientNutrientOverrides = false,
  onOpenProcessYieldModal,
  activeLossPercentage,
}) => {
  const [convertingIngredientIndex, setConvertingIngredientIndex] =
    React.useState<number | null>(null);
  const [selectedReplacerIngredient, setSelectedReplacerIngredient] =
    React.useState<{ ingredient: RecipeIngredient; index: number } | null>(null);
  const [convAmount, setConvAmount] = React.useState<number | undefined>(undefined);
  const [convUnit, setConvUnit] = React.useState<string>("g");
  const [convDensity, setConvDensity] = React.useState<number>(1.0);

  const availableCustomSources = useMemo(() => {
    if (!foods || foods.length === 0) return [];
    const standardSources = new Set(['USDA', 'ISR', 'IL', 'USER', 'RECIPE', 'ALL', '']);
    const customSet = new Set<string>();
    foods.forEach((f) => {
      const src = (f.source || '').trim();
      if (src && !standardSources.has(src.toUpperCase())) {
        customSet.add(src);
      }
    });
    return Array.from(customSet).sort((a, b) => a.localeCompare(b, 'he'));
  }, [foods]);
  
  const [localActiveEditingColumn, setLocalActiveEditingColumn] = React.useState<'weight' | 'percentage' | null>('weight');
  const activeEditingColumn = propActiveEditingColumn !== undefined ? propActiveEditingColumn : localActiveEditingColumn;
  const setActiveEditingColumn = propSetActiveEditingColumn !== undefined ? propSetActiveEditingColumn : setLocalActiveEditingColumn;

  const [localIngredientWeightUnit, setLocalIngredientWeightUnit] = React.useState<'g' | 'kg'>('g');
  const ingredientWeightUnit = propIngredientWeightUnit !== undefined ? propIngredientWeightUnit : localIngredientWeightUnit;
  const setIngredientWeightUnit = propSetIngredientWeightUnit !== undefined ? propSetIngredientWeightUnit : setLocalIngredientWeightUnit;

  const handleToggleWeightUnit = (unit: 'g' | 'kg') => {
    setTempWeights({});
    setIngredientWeightUnit(unit);
  };

  const formatKgValue = (grams: number | undefined): string => {
    if (grams === undefined || grams === 0) return '';
    const kg = grams / 1000;
    return parseFloat(kg.toFixed(4)).toString();
  };

  const formatGramsValue = (grams: number | undefined): string => {
    if (grams === undefined || grams === 0) return '';
    return parseFloat(Number(grams).toFixed(3)).toString();
  };

  const [isBasicTotalCollapsed, setIsBasicTotalCollapsed] = React.useState<boolean>(false);
  const [isBasicPer100gCollapsed, setIsBasicPer100gCollapsed] = React.useState<boolean>(false);
  const [isServingTotalCollapsed, setIsServingTotalCollapsed] = React.useState<boolean>(false);
  const [isServingPer100gCollapsed, setIsServingPer100gCollapsed] = React.useState<boolean>(false);

  const [selectedDetailIngredient, setSelectedDetailIngredient] =
    React.useState<RecipeIngredient | null>(null);
  const [selectedDetailAdditive, setSelectedDetailAdditive] =
    React.useState<FoodAdditive | null>(null);
  const [isTableEditingEnabled, setIsTableEditingEnabled] =
    React.useState<boolean>(true);
  const [isCompositionModalOpen, setIsCompositionModalOpen] =
    React.useState<boolean>(false);
  const [isComparisonModalOpen, setIsComparisonModalOpen] =
    React.useState<boolean>(false);
  const [comparedRecipeFoods, setComparedRecipeFoods] =
    React.useState<Food[]>([]);

  const handleToggleCompareIngredient = (ing: RecipeIngredient, masterFood?: Food) => {
    const targetId = masterFood?.id || ing.foodId || ing.instanceId;
    setComparedRecipeFoods((prev) => {
      if (prev.some((f) => f.id === targetId)) {
        return prev.filter((f) => f.id !== targetId);
      }
      const foodObj: Food = masterFood
        ? {
            ...masterFood,
            originalName: ing.originalName || masterFood.originalName,
            labelDisplayDescription: ing.labelDisplayDescription || masterFood.labelDisplayDescription,
            nutrients:
              ing.nutrients && ing.nutrients.length > 0 ? ing.nutrients : masterFood.nutrients || [],
            subIngredients:
              ing.subIngredients && ing.subIngredients.length > 0
                ? ing.subIngredients
                : masterFood.subIngredients || [],
            containsAllergens:
              ing.containsAllergens && ing.containsAllergens.length > 0
                ? ing.containsAllergens
                : masterFood.containsAllergens || [],
            mayContainAllergens:
              ing.mayContainAllergens && ing.mayContainAllergens.length > 0
                ? ing.mayContainAllergens
                : masterFood.mayContainAllergens || [],
          }
        : {
            id: targetId,
            source: ing.isFromSpec ? 'מפרט' : 'מתכון',
            sourceRecordId: targetId,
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
      return [...prev, foodObj];
    });
  };

  const getSearchItemCompareId = (item: { type: "food" | "additive"; data: any }): string => {
    if (item.type === "food") {
      return item.data.id;
    }
    const a = item.data;
    const eNum = a.eNumber || a.e_number || "";
    return a.id || `additive_${eNum}`;
  };

  const handleToggleCompareSearchItem = (
    item: { type: "food" | "additive"; data: any },
    e: React.MouseEvent
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const targetId = getSearchItemCompareId(item);
    setComparedRecipeFoods((prev) => {
      if (prev.some((f) => f.id === targetId)) {
        return prev.filter((f) => f.id !== targetId);
      }
      if (item.type === "food") {
        return [...prev, item.data as Food];
      }
      const a = item.data;
      const eNum = a.eNumber || a.e_number || "";
      const cName = a.commonName || a.name_he || "";
      const asFood: Food = {
        id: targetId,
        source: "תוספי מזון",
        sourceRecordId: eNum,
        dataType: "additive",
        nameEn: a.name_en || cName,
        nameHe: eNum ? `${cName} (${eNum})` : cName,
        originalName: cName,
        category: "תוספי מזון (E-Numbers)",
        baseUnit: "g",
        lastSyncedAt: null,
        nutrients: [],
        containsAllergens: [],
        mayContainAllergens: [],
      };
      return [...prev, asFood];
    });
  };
  const [editingOriginalNameRows, setEditingOriginalNameRows] =
    React.useState<Record<number, boolean>>({});
  const [lastOriginalNameCache, setLastOriginalNameCache] =
    React.useState<Record<number, string>>({});

  // Search Results Window Height: Default medium (520px), Min normal (350px - user cannot shrink below normal), Max up to maximum
  const DEFAULT_SEARCH_DROPDOWN_HEIGHT = 520;
  const MIN_SEARCH_DROPDOWN_HEIGHT = 350;
  const [searchDropdownHeight, setSearchDropdownHeight] = React.useState<number>(DEFAULT_SEARCH_DROPDOWN_HEIGHT);
  const isDraggingSearchResize = React.useRef<boolean>(false);
  const startSearchDragY = React.useRef<number>(0);
  const startSearchDragHeight = React.useRef<number>(DEFAULT_SEARCH_DROPDOWN_HEIGHT);

  const handleStartResizeSearch = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
    isDraggingSearchResize.current = true;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    startSearchDragY.current = clientY;
    startSearchDragHeight.current = searchDropdownHeight;

    const onMouseMove = (moveEvent: MouseEvent | TouchEvent) => {
      if (!isDraggingSearchResize.current) return;
      const currentY = 'touches' in moveEvent ? moveEvent.touches[0].clientY : moveEvent.clientY;
      const deltaY = currentY - startSearchDragY.current;
      const maxAllowedHeight = Math.max(820, Math.floor(window.innerHeight * 0.88));
      const newHeight = Math.max(MIN_SEARCH_DROPDOWN_HEIGHT, Math.min(maxAllowedHeight, startSearchDragHeight.current + deltaY));
      setSearchDropdownHeight(newHeight);
    };

    const onMouseUp = () => {
      isDraggingSearchResize.current = false;
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('touchmove', onMouseMove);
      window.removeEventListener('touchend', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('touchmove', onMouseMove);
    window.addEventListener('touchend', onMouseUp);
  };

  // Excel-like Column Resizing State & Logic (RTL: dragging left border to the left widens column, dragging right narrows it)
  const DEFAULT_COL_WIDTHS: Record<string, number> = {
    order: 64,
    actions: 104,
    name: 240,
    weight: 135,
    percentage: 125,
    servingScenario: 96,
  };

  const MIN_COL_WIDTHS: Record<string, number> = {
    order: 42,
    actions: 76,
    name: 110,
    weight: 80,
    percentage: 75,
    servingScenario: 60,
  };

  const tableRef = React.useRef<HTMLTableElement | null>(null);
  const [colWidths, setColWidths] = React.useState<Record<string, number>>({});
  const [resizingColKey, setResizingColKey] = React.useState<string | null>(null);
  const hasCustomColWidths = Object.keys(colWidths).length > 0;

  const getColWidth = React.useCallback((colKey: string): number => {
    if (colWidths[colKey] !== undefined) {
      return colWidths[colKey];
    }
    if (colKey.startsWith('nutrient_')) {
      const isEnergy = colKey === 'nutrient_energy_kcal';
      return isTableColumnsExpanded ? (isEnergy ? 175 : 150) : (isEnergy ? 110 : 95);
    }
    if (colKey === 'name') {
      return isTableColumnsExpanded ? 240 : DEFAULT_COL_WIDTHS.name;
    }
    return DEFAULT_COL_WIDTHS[colKey] || 110;
  }, [colWidths, isTableColumnsExpanded]);

  const getStickyRightOffset = React.useCallback((colKey: 'order' | 'actions' | 'name' | 'weight' | 'percentage'): number => {
    const orderW = getColWidth('order');
    if (colKey === 'order') return 0;
    const actionsW = getColWidth('actions');
    if (colKey === 'actions') return orderW;
    const nameW = getColWidth('name');
    if (colKey === 'name') return orderW + actionsW;
    const weightW = getColWidth('weight');
    if (colKey === 'weight') return orderW + actionsW + nameW;
    return orderW + actionsW + nameW + weightW;
  }, [getColWidth]);

  const getColStyle = React.useCallback((colKey: string, stickyKey?: 'order' | 'actions' | 'name' | 'weight' | 'percentage'): React.CSSProperties => {
    if (!isTableColumnsExpanded && !hasCustomColWidths) {
      const nutrientCount = Math.max(1, visibleNutrients.length);
      const compactMap: Record<string, string> = {
        order: '6.5%',
        actions: '10.5%',
        name: '23%',
        weight: '12%',
        percentage: '10%',
      };
      const pctWidth = compactMap[colKey] || `${(38 / nutrientCount).toFixed(2)}%`;
      return {
        width: pctWidth,
        minWidth: 0,
        maxWidth: pctWidth,
      };
    }
    const w = getColWidth(colKey);
    return {
      width: `${w}px`,
      minWidth: `${w}px`,
      maxWidth: `${w}px`,
      ...(stickyKey && isTableColumnsExpanded ? { right: `${getStickyRightOffset(stickyKey)}px` } : {}),
    };
  }, [getColWidth, getStickyRightOffset, isTableColumnsExpanded, hasCustomColWidths, visibleNutrients.length]);

  const totalTableWidthPx = React.useMemo(() => {
    if (!isTableColumnsExpanded && !hasCustomColWidths) return undefined;
    let sum =
      getColWidth('order') +
      getColWidth('actions') +
      getColWidth('name') +
      getColWidth('weight') +
      getColWidth('percentage');
    visibleNutrients.forEach((n) => {
      sum += getColWidth(`nutrient_${n.id}`);
    });
    if (isTableColumnsExpanded && !hideServingScenario) {
      sum += getColWidth('servingScenario');
    }
    return sum;
  }, [isTableColumnsExpanded, hasCustomColWidths, getColWidth, visibleNutrients, hideServingScenario]);

  const handleStartResizeColumn = (colKey: string, e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = 'touches' in e ? e.touches[0].clientX : e.clientX;

    // Snapshot actual rendered widths of all columns so resizing works smoothly in both compact and expanded views
    const snapshotWidths: Record<string, number> = { ...colWidths };
    if (tableRef.current) {
      const headerCells = tableRef.current.querySelectorAll('thead th[data-col-key]');
      headerCells.forEach((cell) => {
        const key = cell.getAttribute('data-col-key');
        if (key && snapshotWidths[key] === undefined) {
          snapshotWidths[key] = Math.max(40, Math.round(cell.getBoundingClientRect().width));
        }
      });
    }

    const parentCell = (e.currentTarget as HTMLElement).closest('th, td');
    const measuredWidth = parentCell ? Math.round(parentCell.getBoundingClientRect().width) : 0;
    const startWidth = snapshotWidths[colKey] || measuredWidth || getColWidth(colKey);
    const minW = MIN_COL_WIDTHS[colKey] || (colKey.startsWith('nutrient_') ? 52 : 70);
    const maxW = colKey === 'name' ? 950 : 650;

    setColWidths({ ...snapshotWidths, [colKey]: startWidth });
    setResizingColKey(colKey);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const onMove = (moveEvent: MouseEvent | TouchEvent) => {
      const currentX = 'touches' in moveEvent ? moveEvent.touches[0].clientX : moveEvent.clientX;
      // In RTL table, the resize handle is on the left edge of the column:
      // Moving mouse left (currentX < startX) increases width; moving right decreases width
      const deltaX = startX - currentX;
      const nextWidth = Math.max(minW, Math.min(maxW, Math.round(startWidth + deltaX)));
      setColWidths(prev => ({ ...snapshotWidths, ...prev, [colKey]: nextWidth }));
    };

    const onEnd = () => {
      setResizingColKey(null);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onEnd);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onEnd);
    window.addEventListener('touchmove', onMove);
    window.addEventListener('touchend', onEnd);
  };

  const handleDoubleClickResizeColumn = (colKey: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setColWidths(prev => {
      const current = prev[colKey];
      if (colKey === 'name') {
        if (!current || current < 420) {
          return { ...prev, name: 450 };
        }
      }
      const next = { ...prev };
      delete next[colKey];
      return next;
    });
  };

  const renderColResizeHandle = (colKey: string) => {
    const isResizing = resizingColKey === colKey;
    return (
      <div
        onMouseDown={(e) => handleStartResizeColumn(colKey, e)}
        onTouchStart={(e) => handleStartResizeColumn(colKey, e)}
        onDoubleClick={(e) => handleDoubleClickResizeColumn(colKey, e)}
        onClick={(e) => e.stopPropagation()}
        title="גרור שמאלה להרחבת העמודה או ימינה להקטנה (לחיצה כפולה להתאמה מהירה)"
        className={`absolute left-0 top-0 bottom-0 w-[10px] -ml-[5px] z-[5] cursor-col-resize select-none touch-none group/resizer flex items-center justify-center transition-colors ${
          isResizing ? 'bg-emerald-500/35' : 'hover:bg-emerald-500/25'
        }`}
      >
        <div
          className={`h-full w-[3px] transition-all ${
            isResizing
              ? 'bg-emerald-600 shadow-[0_0_8px_rgba(5,150,105,0.7)]'
              : 'bg-stone-300/40 group-hover/resizer:bg-emerald-600'
          }`}
        />
      </div>
    );
  };

  const [tempWeights, setTempWeights] = React.useState<Record<string, string>>({});
  const [tempPercentages, setTempPercentages] = React.useState<Record<string, string>>({});
  const [tempTotalWeight, setTempTotalWeight] = React.useState<string | undefined>(undefined);
  const [tempTotalNormalizedWeight, setTempTotalNormalizedWeight] = React.useState<string | undefined>(undefined);
  const [tempNutrients, setTempNutrients] = React.useState<Record<string, string>>({});

  // Desktop & Laptop: Allow pressing Escape to exit fullscreen mode
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isIngredientsExpanded) {
        setIsIngredientsExpanded(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isIngredientsExpanded, setIsIngredientsExpanded]);

  const grossPercentagesMap = React.useMemo(() => {
    const basicIngs = selectedIngredients.filter(ing => !ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false);
    if (basicIngs.length === 0 || totalWeight <= 0) {
      return {};
    }

    const res: Record<string, number> = {};
    let sum = 0;
    basicIngs.forEach(ing => {
      const pct = ing.grossPercentage !== undefined
        ? ing.grossPercentage
        : ((ing.weight / totalWeight) * 100);
      const rounded = Number(pct.toFixed(2));
      res[ing.instanceId] = rounded;
      sum += rounded;
    });

    const diff = 100 - sum;
    if (Math.abs(diff) > 0.0001 && Math.abs(diff) < 0.2 && basicIngs.length > 0) {
      // Find the ingredient to adjust.
      // Only adjust for tiny rounding errors when there are automatic ingredients.
      const withoutManual = basicIngs.filter(ing => ing.grossPercentage === undefined);
      if (withoutManual.length > 0) {
        let maxIngId = '';
        let maxWeight = -1;
        withoutManual.forEach(ing => {
          if ((ing.weight || 0) > maxWeight) {
            maxWeight = ing.weight || 0;
            maxIngId = ing.instanceId;
          }
        });
        if (maxIngId && res[maxIngId] !== undefined) {
          res[maxIngId] = Number((res[maxIngId] + diff).toFixed(2));
        }
      }
    }

    return res;
  }, [selectedIngredients, totalWeight]);

  const sumGrossPercentages = React.useMemo(() => {
    const values = Object.values(grossPercentagesMap) as number[];
    if (values.length === 0) return 0;
    return Number(values.reduce((sum, val) => sum + val, 0).toFixed(2));
  }, [grossPercentagesMap]);

  const handleViewIngredientDetails = (ing: RecipeIngredient) => {
    // Determine if ingredient is a food additive (צבע מאכל או תוסף מזון)
    const matchingAdditive = additives?.find(
      (a) =>
        a.id === ing.foodId ||
        a.e_number === ing.foodId ||
        a.e_number === ing.eNumber ||
        (ing.nameHe &&
          (ing.nameHe.includes(a.e_number) ||
            ing.nameHe.includes(a.name_he) ||
            a.name_he.includes(ing.nameHe))),
    );

    const dbFood = foods?.find((f) => f.id === ing.foodId);
    const dbCategory = dbFood?.category ? dbFood.category : "";

    const isAdditiveType =
      ing.isAdditive ||
      !!ing.eNumber ||
      !!matchingAdditive ||
      (ing.nameHe &&
        (ing.nameHe.toLowerCase().includes("צבע מאכל") ||
          ing.nameHe.includes("תוסף מזון") ||
          ing.nameHe.match(/E\d+/i))) ||
      dbCategory.toLowerCase() === "additive" ||
      dbCategory === "צבעי מאכל ותוספי מזון" ||
      !!ing.technologicalRole;

    if (isAdditiveType) {
      const activeAdditive = matchingAdditive || {
        e_number:
          ing.eNumber ||
          (ing.foodId?.startsWith("E") ? ing.foodId : "תוסף מזון"),
        name_he: ing.nameHe,
        name_en: "",
        category_he: ing.technologicalRole || "תוסף מזון",
        is_allergen: false,
        notes_he: "רכיב מסוג צבעי מאכל ותוספי מזון",
      };
      setSelectedDetailAdditive(activeAdditive);
      return;
    }

    if (onViewFood) {
      const ingredient = ing as any;
      const cleanIngNameHe = (ing.nameHe || '').replace(/\s*\(לא קיים במאגר\)\s*/g, '').trim();
      const dbFoodWithFallback = dbFood || {
        id: ing.foodId,
        source: "USER",
        sourceRecordId: ing.foodId,
        dataType: ing.isAdditive ? "additive" : "Manual",
        nameHe: cleanIngNameHe || ing.nameHe,
        nameEn: "",
        category: "all",
        baseUnit: "100g",
        brand: ingredient.brand || "",
        nutrients: ing.nutrients || [],
        nutrientsSummary: (ing.nutrients || []).reduce(
          (acc: any, n: any) => ({ ...acc, [n.code || n.id]: n.value }),
          {},
        ),
        subIngredients: ing.subIngredients || [],
        containsAllergens: ingredient.containsAllergens || [],
        mayContainAllergens: ingredient.mayContainAllergens || [],
        isCompositeIngredient:
          ing.isCompositeIngredient ||
          (ing.subIngredients && ing.subIngredients.length > 0) ||
          false,
      };
      onViewFood(dbFoodWithFallback as Food);
    } else {
      setSelectedDetailIngredient(ing);
    }
  };

  const basicIngredients = filteredSelectedIngredients.filter(ing => !ing.isServingScenario);
  const servingScenarioIngredients = filteredSelectedIngredients.filter(ing => ing.isServingScenario);

  const activeBasicIngredients = React.useMemo(() => {
    return basicIngredients.filter(ing => !ing.isReplaced && ing.showOnLabel !== false);
  }, [basicIngredients]);

  const activeServingScenarioIngredients = React.useMemo(() => {
    return servingScenarioIngredients.filter(ing => !ing.isReplaced && ing.showOnLabel !== false);
  }, [servingScenarioIngredients]);

  const renderIngredientRow = (ing: any, displayIdx: number, isServingGroup: boolean) => {
    const originalIdx = ing.originalIndex;
    const cleanMissingName = (str: string | undefined) =>
      (str || '').replace(/\s*\(לא קיים במאגר\)\s*/g, '').replace(/["'״׳]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
    const isMarkedMissing = (ing as any).matchStatus === 'none' || String(ing.foodId || '').startsWith('temp_missing_') || Boolean(ing.nameHe && ing.nameHe.includes('לא קיים במאגר'));
    const masterFood =
      foods?.find(f => f.id === ing.foodId || (f.recipeId && f.recipeId === ing.foodId)) ||
      (isMarkedMissing
        ? foods?.find(f => {
            const target = cleanMissingName((ing as any).rawName || ing.originalName || ing.nameHe);
            return Boolean(target && cleanMissingName(f.nameHe) === target);
          })
        : undefined);
    const dbFood = masterFood;
    const dbOriginalName = masterFood?.originalName || (masterFood as any)?.original_name || masterFood?.labelDisplayDescription || getStandardCatalogName(masterFood?.nameHe || ing.nameHe) || '';
    const isReplaced = !!ing.isReplaced;
    const isExcludedFromLabel = ing.showOnLabel === false;
    const isInactive = isReplaced || isExcludedFromLabel;
    const isReplacement = !!ing.isReplacementForInstanceId && !isExcludedFromLabel;

    const rowBgClass = isInactive
      ? "bg-red-50/20 group-hover:bg-red-50/35 text-stone-400"
      : isReplacement
      ? "bg-emerald-50/25 group-hover:bg-emerald-50/45"
      : isServingGroup 
      ? "bg-amber-50/15 group-hover:bg-[#fef8ed]" 
      : "bg-white group-hover:bg-[#eef5ff]";

    const cellBgClass = isInactive
      ? "bg-[#fef8f8] group-hover:bg-[#fdecec]"
      : isReplacement
      ? "bg-[#f2fdf7] group-hover:bg-[#e6faef]"
      : isServingGroup
      ? "bg-[#fffdf9] group-hover:bg-[#fef8ed]"
      : "bg-white group-hover:bg-[#eef5ff]";

    return (
      <tr
        key={`ing-row-${ing.instanceId || originalIdx}-${originalIdx}`}
        className={`group transition-colors duration-200 border-b border-stone-100 min-h-[34px] ${rowBgClass} ${isExcludedFromLabel ? "line-through decoration-red-400/70" : ""}`}
      >
        {/* Order index cell */}
        <td
          style={getColStyle('order', 'order')}
          className={`${isTableColumnsExpanded ? "sticky z-[55]" : "relative"} ${cellBgClass} transition-colors align-middle py-0.5 px-1 text-center border-l border-b border-stone-200/60 shadow-[3px_0_5px_-3px_rgba(0,0,0,0.02)]`}
        >
          {renderColResizeHandle('order')}
          <div className="flex items-center justify-center gap-0.5">
            <div className="flex flex-col -space-y-1.5">
              <button
                onClick={() => moveIngredient(ing.originalIndex, "up")}
                disabled={ing.originalIndex === 0}
                className="p-0.5 text-stone-300 hover:text-emerald-600 disabled:opacity-20 transition-all"
                title="העבר למעלה"
              >
                <ChevronUp className="w-3 h-3" />
              </button>
              <button
                onClick={() => moveIngredient(ing.originalIndex, "down")}
                disabled={ing.originalIndex === selectedIngredients.length - 1}
                className="p-0.5 text-stone-300 hover:text-emerald-600 disabled:opacity-20 transition-all"
                title="העבר למטה"
              >
                <ChevronDownIcon className="w-3 h-3" />
              </button>
            </div>
            <span className="secondary-text font-semibold text-stone-400 tracking-tighter tabular-nums leading-none">
              {displayIdx}
            </span>
          </div>
        </td>

        {/* Actions Cell (בתווית?, השוואה, הסר) */}
        <td
          style={getColStyle('actions', 'actions')}
          className={`${isTableColumnsExpanded ? "sticky z-[50] px-1.5" : "relative px-1"} ${cellBgClass} transition-colors align-middle py-1 text-center border-l border-b border-stone-200/60 shadow-[3px_0_5px_-3px_rgba(0,0,0,0.02)]`}
          onClick={(e) => e.stopPropagation()}
        >
          {renderColResizeHandle('actions')}
          <div className={`flex justify-center items-center ${isTableColumnsExpanded ? "gap-1.5" : "gap-1 flex-nowrap"}`} dir="rtl">
            <button
              type="button"
              disabled={!isTableEditingEnabled}
              onClick={() => updateIngredientShowOnLabel(ing.originalIndex, !ing.showOnLabel)}
              title={
                ing.showOnLabel !== false
                  ? "בתווית? פעיל — הרכיב מופיע בתווית ומשתתף בחישובים (לחץ להסתרה)"
                  : "בתווית? כבוי — הרכיב לא יופיע בתווית ולא ייכלל בחישובים (לחץ להפעלה)"
              }
              className={`w-[30px] h-[17px] rounded-full relative transition-all shrink-0 ${
                !isTableEditingEnabled ? "opacity-40 cursor-not-allowed" : "cursor-pointer"
              } ${ing.showOnLabel !== false ? "bg-emerald-600" : "bg-stone-200"}`}
            >
              <div
                className={`absolute top-[1.5px] w-[14px] h-[14px] rounded-full bg-white shadow-sm transition-all ${
                  ing.showOnLabel !== false ? "right-[14px]" : "right-[2px]"
                }`}
              />
            </button>
            {(() => {
              const targetId = masterFood?.id || ing.foodId || ing.instanceId;
              const isCompared = comparedRecipeFoods.some((f) => f.id === targetId);
              return (
                <button
                  type="button"
                  onClick={() => handleToggleCompareIngredient(ing, masterFood)}
                  className={`p-1 rounded-lg border transition-all active:scale-95 cursor-pointer shrink-0 ${
                    isCompared
                      ? "bg-[#002f5c] text-white border-[#002f5c] shadow-2xs"
                      : "text-stone-400 hover:text-[#002f5c] hover:bg-indigo-50 bg-white border-stone-200/80 hover:border-indigo-200"
                  }`}
                  title={isCompared ? "הרכיב נמצא בחלון ההשוואה (לחץ להסרה)" : "סמן רכיב להשוואה"}
                >
                  <Scale className="w-3.5 h-3.5" />
                </button>
              );
            })()}
            <button
              type="button"
              onClick={() => removeIngredient(ing.originalIndex)}
              className="p-1 text-stone-400 hover:text-red-500 hover:bg-red-50 bg-white border border-stone-200/80 hover:border-red-200 rounded-lg transition-all active:scale-95 cursor-pointer shrink-0"
              title="הסר רכיב מהמתכון"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </td>

        {/* Ingredient Name & Sub-ingredients description cell */}
        <td
          style={getColStyle('name', 'name')}
          className={`${isTableColumnsExpanded ? "sticky z-[40]" : "relative"} ${cellBgClass} transition-colors align-middle py-0.5 px-1.5 text-right border-l border-b border-stone-200 shadow-[3px_0_5px_-3px_rgba(0,0,0,0.02)]`}
        >
          {renderColResizeHandle('name')}
          <div className="flex flex-col justify-center gap-0 overflow-hidden py-0">
            {/* שורה ראשונה: שם הרכיב ופרטי שם בסיסיים */}
            <div className="flex items-center flex-wrap gap-x-1 gap-y-0 leading-tight">
              <button
                type="button"
                onClick={() => handleViewIngredientDetails(ing)}
                className="text-stone-850 text-right hover:text-emerald-600 hover:underline transition-all flex items-center gap-0.5 max-w-full min-w-0"
                title="לחץ להצגת נתוני הרכיב"
              >
                <Eye className="w-3 h-3 shrink-0 text-emerald-500 hover:text-emerald-600 cursor-pointer" />
                <span className={`ingredient-name font-normal leading-tight break-words text-right ${isInactive ? "line-through text-stone-400 decoration-red-500/80" : "text-stone-900"}`}>
                  {(masterFood ? (ing.nameHe || '').replace(/\s*\(לא קיים במאגר\)\s*/g, '').trim() : (ing.nameHe || '')).replace(/ISR\s*\(ישראלי\)/g, 'ישראלי').replace(/USDA\s*\(ארה"ב\)/g, 'ארה"ב')}
                </span>
              </button>

              {isReplaced && (
                <span className="font-bold text-[10px] px-1 py-0 h-[17px] bg-stone-200/90 text-stone-600 rounded whitespace-nowrap border border-stone-300 flex items-center gap-0.5 shadow-2xs shrink-0 leading-none">
                  <span className="line-through">מקור</span> (מבוטל)
                </span>
              )}
              {isExcludedFromLabel && !isReplaced && (
                <span className="font-bold text-[10px] px-1 py-0 h-[17px] bg-red-50 text-red-600 rounded whitespace-nowrap border border-red-200 flex items-center gap-0.5 shadow-2xs shrink-0 leading-none no-underline">
                  לא בתווית (לא בחישוב)
                </span>
              )}
              {isServingGroup && !hideServingScenario && (
                <span className="font-semibold text-[10px] px-1 py-0 h-[17px] bg-amber-50 text-amber-805 border border-amber-200/60 rounded whitespace-nowrap shadow-xs flex items-center shrink-0 leading-none">
                  תרחיש מנה
                </span>
              )}

              {ing.brand && (
                <span className="secondary-text font-semibold bg-stone-100 text-stone-500 px-1 py-0 h-[17px] rounded border border-stone-200/50 truncate max-w-[80px] flex items-center shrink-0 leading-none text-[10px]">
                  {ing.brand}
                </span>
              )}

              {(ing as any).matchStatus === 'exact' && (() => {
                const dbSourceName = getSourceHebrew(masterFood?.source || (ing as any).matchedFoodSource || (ing as any).source);
                return (
                  <span className="font-bold text-[9.5px] px-1.5 py-0 h-[17px] bg-emerald-50 text-emerald-800 border border-emerald-200 rounded whitespace-nowrap flex items-center gap-0.5 shrink-0 leading-none" title={`קיים במאגר (${dbSourceName}): ${(ing as any).matchedFoodName || ing.nameHe}`}>
                    ✓ קיים במאגר ({dbSourceName})
                  </span>
                );
              })()}
              {(ing as any).matchStatus === 'similar' && (() => {
                const dbSourceName = getSourceHebrew(masterFood?.source || (ing as any).matchedFoodSource || (ing as any).source);
                return (
                  <span className="font-bold text-[9.5px] px-1.5 py-0 h-[17px] bg-blue-50 text-blue-800 border border-blue-200 rounded whitespace-nowrap flex items-center gap-0.5 shrink-0 leading-none" title={`נמצא רכיב דומה במאגר (${dbSourceName}): ${(ing as any).matchedFoodName || ''}`}>
                    ≈ דומה במאגר ({dbSourceName}): {(ing as any).matchedFoodName}
                  </span>
                );
              })()}
              {!masterFood && ((ing as any).matchStatus === 'none' || String(ing.foodId || '').startsWith('temp_missing_')) && (
                <span className="font-bold text-[9.5px] px-1.5 py-0 h-[17px] bg-amber-50 text-amber-800 border border-amber-200 rounded whitespace-nowrap flex items-center gap-0.5 shrink-0 leading-none" title="רכיב מהמסמך שאינו קיים במאגר חומרי הגלם">
                  ⚠ לא קיים במאגר
                </span>
              )}

              {allowStandardName && updateIngredientOriginalName && (() => {
                const hasOriginalName = Boolean(ing.originalName && ing.originalName.trim());
                const isEditing = hasOriginalName || Boolean(editingOriginalNameRows[ing.originalIndex]);

                if (!isEditing) {
                  return (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingOriginalNameRows(prev => ({ ...prev, [ing.originalIndex]: true }));
                        const restoredValue = lastOriginalNameCache[ing.originalIndex] || dbOriginalName || getStandardCatalogName(ing.nameHe) || "";
                        if (restoredValue) {
                          updateIngredientOriginalName(ing.originalIndex, restoredValue);
                        }
                      }}
                      className="font-bold bg-stone-100 hover:bg-emerald-50 text-stone-600 hover:text-emerald-800 rounded border border-stone-300 hover:border-emerald-300 px-1 py-0 h-[17px] whitespace-nowrap flex items-center gap-0.5 shrink-0 transition-all cursor-pointer text-[9px] leading-none"
                      title="לחץ להוספת שם תקני לרכיב"
                    >
                      <Tag className="w-2.5 h-2.5 text-stone-400 group-hover:text-emerald-600" />
                      <span>+ שם תקני</span>
                    </button>
                  );
                }

                return (
                  <div className="inline-flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <div className="relative flex items-center gap-0.5 border border-emerald-300 bg-emerald-50/70 rounded px-1 py-0 h-[18px] transition-all duration-300 focus-within:border-emerald-500 shadow-2xs">
                      <button
                        type="button"
                        onClick={() => {
                          if (ing.originalName && ing.originalName.trim()) {
                            setLastOriginalNameCache(prev => ({ ...prev, [ing.originalIndex]: ing.originalName! }));
                          }
                          updateIngredientOriginalName(ing.originalIndex, "");
                          setEditingOriginalNameRows(prev => ({ ...prev, [ing.originalIndex]: false }));
                        }}
                        className="font-black bg-emerald-600 hover:bg-red-600 text-white rounded px-1 py-0 h-[14px] whitespace-nowrap shrink-0 flex items-center gap-0.5 cursor-pointer transition-colors text-[8px] leading-none"
                        title="לחץ להסרת שם תקני"
                      >
                        <Tag className="w-2 h-2" />
                        <span>שם תקני</span>
                        <X className="w-2 h-2" />
                      </button>
                      <input
                        type="text"
                        placeholder="הזן שם תקני..."
                        value={ing.originalName || ""}
                        onChange={(e) => {
                          const val = e.target.value;
                          updateIngredientOriginalName(ing.originalIndex, val);
                          if (val.trim()) {
                            setLastOriginalNameCache(prev => ({ ...prev, [ing.originalIndex]: val }));
                          }
                        }}
                        className="secondary-text px-1 font-bold bg-white border border-emerald-200 rounded text-emerald-900 outline-none w-20 md:w-28 transition-colors text-xs h-[14px] leading-tight"
                        autoFocus={!ing.originalName}
                      />
                      {dbOriginalName && dbOriginalName !== ing.originalName && (
                        <button
                          type="button"
                          onClick={() => {
                            updateIngredientOriginalName(ing.originalIndex, dbOriginalName);
                            setLastOriginalNameCache(prev => ({ ...prev, [ing.originalIndex]: dbOriginalName }));
                          }}
                          className="secondary-text font-bold bg-emerald-100 hover:bg-emerald-200 text-emerald-800 px-1 py-0 h-[14px] rounded border border-emerald-300 transition-colors shrink-0 flex items-center cursor-pointer text-[8px] leading-none"
                          title={`שחזר שם תקני מקטלוג: ${dbOriginalName}`}
                        >
                          שחזר
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* שורה שנייה: הרכבים, תוספים, אלרגנים ומדבקות תזונתיות (לדוגמה: אלרגן, שומן רווי גבוה) */}
            <div className="flex items-center flex-wrap gap-x-1 gap-y-0 text-[10px] leading-none empty:hidden mt-[1px]">
              {(ing.isAdditive || !!ing.eNumber || !!ing.technologicalRole) && (
                <span
                  className="font-semibold text-[9.5px] px-1 py-0 h-[16px] bg-amber-50 text-amber-700 rounded border border-amber-100 whitespace-nowrap flex items-center shrink-0 leading-none"
                  title="תפקיד טכנולוגי תקני"
                >
                  תוסף: {ing.technologicalRole || "תוסף מזון"} {ing.eNumber ? `(${ing.eNumber})` : ""}
                </span>
              )}

              {ing.subIngredients && ing.subIngredients.length > 0 && (() => {
                const subItems = formatSubIngredientsToDisplayItems(
                  ing.subIngredients,
                  ing.nameHe,
                  isIngredientInProductName
                );
                if (subItems.length <= 2) {
                  return (
                    <div className="inline-flex items-center gap-0.5 shrink-0">
                      {subItems.map((subItem, sIdx) => (
                        <span
                          key={`sub-${ing.instanceId}-${sIdx}`}
                          className={`text-[9px] font-semibold px-1 py-0 h-[16px] rounded border flex items-center leading-none ${
                            subItem.isAdditive
                              ? "bg-amber-50 text-amber-700 border-amber-100"
                              : "bg-stone-50 text-stone-500 border-stone-150"
                          }`}
                        >
                          {subItem.text}
                        </span>
                      ))}
                    </div>
                  );
                }
                return (
                  <div className="relative group/sub inline-flex items-center shrink-0">
                    <span className="text-[9px] font-semibold bg-stone-100 text-stone-600 px-1 py-0 h-[16px] rounded border border-stone-200/80 flex items-center gap-0.5 cursor-default leading-none">
                      <span>🧩 הרכב ({subItems.length})</span>
                    </span>
                    <div className="absolute bottom-full mb-1 right-1/2 translate-x-1/2 hidden group-hover/sub:flex flex-col w-64 p-2 bg-stone-900 text-white text-[10px] rounded-lg shadow-2xl z-[120] pointer-events-none transition-all duration-150 animate-in fade-in zoom-in-95">
                      <div className="font-bold text-amber-300 border-b border-stone-700 pb-1 mb-1">
                        הרכב הרכיב המורכב:
                      </div>
                      <div className="flex flex-wrap gap-1 mt-0.5">
                        {subItems.map((subItem, sIdx) => (
                          <span
                            key={`sub-tt-${ing.instanceId}-${sIdx}`}
                            className={`text-[9px] font-medium px-1.5 py-0.5 rounded border ${
                              subItem.isAdditive ? "bg-amber-900/80 text-amber-200 border-amber-700" : "bg-stone-800 text-stone-200 border-stone-700"
                            }`}
                          >
                            {subItem.text}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {(() => {
                const ingName = `${ing.nameHe || ''} ${ing.originalName || ''} ${dbFood?.nameHe || ''}`.toLowerCase();
                const isSoyMilk = ingName.includes('חלב סויה') || ingName.includes('משקה סויה') || ingName.includes('מעדן סויה');
                const rawContains = (ing.containsAllergens !== undefined && ing.containsAllergens !== null)
                  ? ing.containsAllergens
                  : (dbFood?.containsAllergens || []);
                const rawMay = (ing.mayContainAllergens !== undefined && ing.mayContainAllergens !== null)
                  ? ing.mayContainAllergens
                  : (dbFood?.mayContainAllergens || []);

                let effectiveContains = isSoyMilk ? rawContains.filter((id: string) => id !== '7') : [...rawContains];
                let effectiveMay = isSoyMilk ? rawMay.filter((id: string) => id !== '7') : [...rawMay];

                if (isSoyMilk && !effectiveContains.includes('6')) {
                  effectiveContains.push('6');
                }
                if (/(?:מוצר|מוצרי|מצור)\s*חלב/.test(ingName) && !effectiveContains.includes('7')) {
                  effectiveContains.push('7');
                }

                if (effectiveContains.length === 0 && effectiveMay.length === 0) return null;

                return (
                  <div className="inline-flex items-center gap-0.5 shrink-0">
                    {Array.from(new Set([...effectiveContains, ...effectiveMay]))
                      .filter(id => id && id !== '?' && id !== 'undefined' && id !== 'null')
                      .map((id: string) => {
                        const resolved = expandedAllergens.find((a) => a.id === id) || allergens.find((a) => a.id === id);
                        let nameHe = resolved?.name_he || SUB_ALLERGENS_MAP_HE[id];
                        if (!nameHe) {
                          if (id === 'coconut' || id.toLowerCase().includes('coconut') || id.includes('קוקוס')) {
                            nameHe = 'קוקוס';
                          } else if (id.startsWith('custom-allergen-') || id.startsWith('custom_allergen_')) {
                            const ingName = `${ing.nameHe || ''} ${ing.originalName || ''} ${dbFood?.nameHe || ''}`.toLowerCase();
                            if (ingName.includes('קוקוס') || ingName.includes('coconut')) {
                              nameHe = 'קוקוס';
                            } else {
                              nameHe = 'אלרגן מותאם';
                            }
                          } else {
                            nameHe = id !== '?' ? id : '';
                          }
                        }
                        if (!nameHe) return null;
                        const isContains = effectiveContains.includes(id);
                        return (
                          <span
                            key={id}
                            style={{ fontFamily: 'Arial, "Helvetica Neue", Helvetica, sans-serif' }}
                            className={`text-[11px] font-bold text-black px-1.5 py-0.5 h-[20px] rounded-md flex items-center shrink-0 border leading-none ${
                              isContains ? "bg-red-50 border-red-200/90" : "bg-amber-50 border-amber-200/90"
                            }`}
                            title={isContains ? `מכיל: ${nameHe}` : `עלול להכיל: ${nameHe}`}
                          >
                            {isContains ? `מכיל: ${nameHe}` : `עלול להכיל: ${nameHe}`}
                          </span>
                        );
                      })}
                  </div>
                );
              })()}

              {/* Contribution badges (אלרגן, שומן רווי גבוה, סוכר גבוה, נתרן גבוה) */}
              <IngredientContributionBadges ing={ing} dbFood={dbFood} allergens={expandedAllergens || allergens} />
            </div>
          </div>
        </td>

        {/* Ingredient Weight editor input with Conversion option */}
        <td
          style={getColStyle('weight', 'weight')}
          className={`${isTableColumnsExpanded ? "sticky z-[30]" : "relative"} ${cellBgClass} py-1 px-[6px] align-middle text-center border-b border-l border-stone-200`}
          onClick={(e) => e.stopPropagation()}
        >
          {renderColResizeHandle('weight')}
          <div className="flex flex-col items-center justify-start gap-0.5">
            <div className="flex items-center justify-center gap-1 focus-within:scale-[1.02] transition-all">
              {activeEditingColumn !== 'percentage' ? (
                <input
                  type="number" dir="rtl"
                  value={
                    tempWeights[ing.instanceId] !== undefined
                      ? tempWeights[ing.instanceId]
                      : ing.weight === 0 || ing.weight === undefined
                      ? ""
                      : ingredientWeightUnit === 'kg'
                      ? formatKgValue(ing.weight)
                      : formatGramsValue(ing.weight)
                  }
                  placeholder={ingredientWeightUnit === 'kg' ? "0.1" : "100"}
                  min="0"
                  step="any"
                  disabled={!isTableEditingEnabled || ing.useConversion}
                  onChange={(e) => {
                    const valStr = e.target.value;
                    setTempWeights((prev) => ({ ...prev, [ing.instanceId]: valStr }));
                  }}
                  onBlur={() => {
                    const currentTemp = tempWeights[ing.instanceId];
                    if (currentTemp !== undefined) {
                      if (currentTemp.trim() === '') {
                        updateIngredientWeight(ing.originalIndex, 0);
                      } else {
                        const parsed = parseFloat(currentTemp);
                        if (!isNaN(parsed) && parsed >= 0) {
                          const finalGrams = ingredientWeightUnit === 'kg' ? parsed * 1000 : parsed;
                          updateIngredientWeight(ing.originalIndex, finalGrams);
                        }
                      }
                    }
                    setTempWeights((prev) => {
                      const next = { ...prev };
                      delete next[ing.instanceId];
                      return next;
                    });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.currentTarget.blur();
                    }
                  }}
                  className={`numeric-input w-full max-w-[68px] text-center font-normal rounded-md outline-none transition-all border shadow-sm [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [appearance:textfield] ${
                    isExcludedFromLabel ? "line-through text-stone-400 decoration-red-400/80 " : ""
                  }${
                    isTableEditingEnabled
                      ? ing.useConversion
                        ? "bg-stone-50 border-stone-200 text-stone-400 cursor-not-allowed select-all"
                        : `bg-white border-stone-250 hover:border-stone-350 focus:border-emerald-500 ${isExcludedFromLabel ? "text-stone-400" : "text-stone-900"} focus:ring-4 focus:ring-emerald-500/10`
                      : "bg-stone-50/70 border-stone-150 text-stone-550 cursor-not-allowed select-all"
                  }`}
                />
              ) : (
                <span className={`text-[13px] font-normal ${isExcludedFromLabel ? "line-through text-stone-400 decoration-red-400/80" : "text-stone-800"}`}>
                   {ingredientWeightUnit === 'kg'
                     ? (formatKgValue(ing.weight) || '0')
                     : (ing.weight || 0).toFixed(3)}
                </span>
              )}
              <span className="secondary-text font-normal text-stone-600 leading-none">
                {ingredientWeightUnit === 'kg' ? 'ק"ג' : "ג'"}
              </span>
            </div>

            {/* Custom interactive badge/toggle for conversion on desktop */}
            <div className="flex flex-col items-center gap-0.5 select-none font-sans">
              <button
                type="button"
                disabled={!isTableEditingEnabled}
                onClick={() => {
                  if (ing.useConversion) {
                    if (updateIngredientConversion) {
                      updateIngredientConversion(
                        ing.originalIndex,
                        false,
                        ing.originalAmount,
                        ing.originalUnit,
                        ing.density
                      );
                    }
                  } else {
                    setConvAmount(ing.originalAmount !== undefined ? ing.originalAmount : (ing.weight || 100));
                    setConvUnit(ing.originalUnit || "g");
                    setConvDensity(ing.density !== undefined ? ing.density : 1.0);
                    setConvertingIngredientIndex(ing.originalIndex);
                  }
                }}
                className={`ingredient-tag flex items-center gap-1 rounded-full border tracking-wide transition-all cursor-pointer ${
                  ing.useConversion
                    ? "bg-emerald-50 border-emerald-250 text-emerald-800 shadow-sm shadow-emerald-100 hover:bg-emerald-100/50"
                    : "bg-stone-50 border-stone-200/60 text-stone-600 hover:bg-stone-100/85 hover:text-stone-905"
                }`}
              >
                <div className={`w-2.5 h-2.5 rounded-full flex items-center justify-center border transition-all ${
                  ing.useConversion ? "bg-emerald-600 border-emerald-600" : "bg-white border-stone-300"
                }`}>
                  {ing.useConversion && (
                    <div className="w-1.5 h-1.5 bg-white rounded-full" />
                  )}
                </div>
                <span>המרת משקל</span>
              </button>

              {ing.useConversion && (
                <div className="flex flex-col items-center gap-0.5 mt-0.5 animate-in fade-in duration-200">
                  <button
                    type="button"
                    onClick={() => {
                      setConvAmount(ing.originalAmount !== undefined ? ing.originalAmount : (ing.weight || 100));
                      setConvUnit(ing.originalUnit || "g");
                      setConvDensity(ing.density !== undefined ? ing.density : 1.0);
                      setConvertingIngredientIndex(ing.originalIndex);
                    }}
                    className="secondary-text font-bold text-emerald-650 hover:text-emerald-800 underline flex items-center gap-0.5 leading-none cursor-pointer"
                  >
                    ✏️ ערוך המרה
                  </button>
                  {ing.originalConversionDetail && (
                    <span
                      className="secondary-text font-semibold text-emerald-800 bg-emerald-50/70 px-[6px] py-[1px] h-[20px] rounded leading-none border border-emerald-100/40 max-w-[130px] truncate block text-center mt-0.5"
                      title={ing.originalConversionDetail}
                    >
                      {ing.originalConversionDetail}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        </td>

        {/* QUID percent calculate cell */}
        <td
          style={getColStyle('percentage', 'percentage')}
          className={`${isTableColumnsExpanded ? "sticky z-[20] shadow-[-3px_0_6px_-2px_rgba(15,23,42,0.08)]" : "relative"} ${cellBgClass} py-1 px-[6px] align-middle text-center border-b border-l border-stone-200`}
          onClick={(e) => e.stopPropagation()}
        >
          {renderColResizeHandle('percentage')}
          {isServingGroup || isExcludedFromLabel ? (
            <span className={`font-rubik text-[12px] font-semibold text-stone-300 ${isExcludedFromLabel ? "line-through decoration-red-400/80" : ""}`}>
              {isExcludedFromLabel ? "0.00%" : "-"}
            </span>
          ) : (
            <div className="flex flex-col items-center gap-0.5 justify-start">
              {activeEditingColumn === 'percentage' ? (
                <input
                  type="number" dir="rtl"
                  value={
                    tempPercentages[ing.instanceId] !== undefined
                      ? tempPercentages[ing.instanceId]
                      : totalWeight > 0
                      ? Number((((ing.weight || 0) / totalWeight) * 100).toFixed(2)).toString()
                      : "0"
                  }
                  placeholder="0"
                  min="0"
                  step="any"
                  disabled={!isTableEditingEnabled}
                  onChange={(e) => {
                    const valStr = e.target.value;
                    setTempPercentages((prev) => ({ ...prev, [ing.instanceId]: valStr }));
                  }}
                  onBlur={() => {
                    const currentTemp = tempPercentages[ing.instanceId];
                    if (currentTemp !== "" && currentTemp !== undefined) {
                      const parsed = parseFloat(currentTemp);
                      if (!isNaN(parsed) && parsed >= 0) {
                        if (updateIngredientGrossPercentage) {
                          updateIngredientGrossPercentage(ing.originalIndex, parsed);
                        }
                      }
                    }
                    setTempPercentages((prev) => {
                      const next = { ...prev };
                      delete next[ing.instanceId];
                      return next;
                    });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.currentTarget.blur();
                    }
                  }}
                  className={`numeric-input w-full max-w-[68px] text-center font-rubik font-semibold rounded-md outline-none transition-all border shadow-sm [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [appearance:textfield] ${
                    isTableEditingEnabled
                      ? "bg-white border-stone-250 hover:border-stone-350 focus:border-emerald-500 text-stone-900 focus:ring-4 focus:ring-emerald-500/10"
                      : "bg-stone-50/70 border-stone-150 text-stone-550 cursor-not-allowed select-all"
                  }`}
                />
              ) : (
                <span className="weight-percent font-rubik text-stone-850 tabular-nums">
                  {totalWeight > 0 ? `${(((ing.weight || 0) / totalWeight) * 100).toFixed(2)}%` : "0.00%"}
                </span>
              )}
              {(() => {
                const isFlavor = isFlavoringIngredient(ing);
                const isSystemRequired = !isFlavor && (isIngredientInProductName
                  ? isIngredientInProductName(ing.nameHe, undefined, ing.originalName)
                  : false);
                const isQidChecked = ing.showQidOnLabel !== undefined
                  ? ing.showQidOnLabel
                  : (isFlavor ? false : isSystemRequired);
                const isOverriddenUnchecked = isSystemRequired && !isQidChecked;
                const pctVal = totalWeight > 0 ? ((ing.weight || 0) / totalWeight) * 100 : 0;
                const roundedUpPct = Math.ceil(pctVal);
                return (
                  <label
                    className={`quid-label flex items-center gap-1 font-medium cursor-pointer select-none ${
                      isOverriddenUnchecked ? "text-red-600 font-bold" : "text-stone-550"
                    }`}
                    title={
                      isFlavor
                        ? "רכיב טעם/ריח - פטור מחובת סימון כמותי (QUID)"
                        : isOverriddenUnchecked
                        ? "הרכיב מופיע בשם המוצר וחייב בסימון כמותי (QUID) על פי התקן, אך הסימון הוסר ידנית"
                        : (ing.showQidOnLabel === undefined && isSystemRequired
                        ? "הרכיב מסומן אוטומטית כי הוא מופיע בשם המוצר"
                        : "הצגת ה-QUID בתווית")
                    }
                  >
                    <input
                      type="checkbox"
                      checked={isQidChecked}
                      onChange={(e) => {
                        if (updateIngredientShowQidOnLabel) {
                          updateIngredientShowQidOnLabel(ing.originalIndex, e.target.checked);
                        }
                      }}
                      className={`w-2.5 h-2.5 rounded cursor-pointer ${
                        isOverriddenUnchecked
                          ? "border-red-500 text-red-600 focus:ring-red-500"
                          : "text-emerald-600 border-stone-300 focus:ring-emerald-500"
                      }`}
                    />
                    <span className="quid-label whitespace-nowrap leading-none flex items-center gap-1">
                      <span className={isOverriddenUnchecked ? "text-red-600 font-bold" : ""}>
                        QUID {isQidChecked ? `(${roundedUpPct}%)` : ""}
                      </span>
                      {isOverriddenUnchecked && (
                        <span className="text-[10px] text-red-600 font-bold bg-red-50 px-1 py-0.5 rounded border border-red-200">
                          חובה סימון
                        </span>
                      )}
                      {isFlavor && (
                        <span className="text-[9px] bg-stone-100 text-stone-500 px-1 py-0.5 rounded border border-stone-200" title="רכיב טעם פטור מ-QUID">
                          פטור (טעם)
                        </span>
                      )}
                    </span>
                  </label>
                );
              })()}
            </div>
          )}
        </td>

        {/* Nutrient columns calculations display */}
        {visibleNutrients.map((n, nIdx) => {
          const factor = (ing.weight || 0) / 100;
          const totalInRecipe =
            n.id === "energy_kcal"
              ? ing.caloriesFactor !== undefined
                ? ing.caloriesFactor * (ing.weight || 0)
                : undefined
              : undefined;
          const originalNut = ing.nutrients?.find((nut) => nut.code === n.id || nut.id === n.id);
          const rawVal = originalNut
            ? (originalNut.value !== undefined
                ? originalNut.value
                : originalNut.amount !== undefined
                  ? originalNut.amount
                  : 0) * factor
            : 0;
          const totalVal = totalInRecipe !== undefined ? totalInRecipe : rawVal;
          const raw100gVal = originalNut
            ? originalNut.value !== undefined
              ? originalNut.value
              : originalNut.amount !== undefined
                ? originalNut.amount
                : 0
            : 0;

          const originalFood = foods?.find((f) => f.id === ing.foodId);
          const originalNutrient = (ing.originalNutrients || originalFood?.nutrients)?.find(
            (nut: any) => nut.code === n.id || nut.id === n.id
          );
          const originalValue = originalNutrient 
            ? (originalNutrient.value !== undefined 
                ? originalNutrient.value 
                : (originalNutrient as any).amount !== undefined 
                  ? (originalNutrient as any).amount 
                  : 0) 
            : 0;
          const isOverridden = Boolean(ing.nutrientOverrides?.[n.id] !== undefined || (originalNutrient && Math.abs(originalValue - raw100gVal) > 0.0001));
          const tempKey = `${ing.instanceId}-${n.id}`;

          return (
            <td
              key={`cell-${ing.instanceId}-${n.id}-${nIdx}`}
              style={getColStyle(`nutrient_${n.id}`)}
              className={`py-1 ${isTableColumnsExpanded ? "px-[6px] text-[13px]" : "px-1 text-[11px]"} align-middle text-center text-[#6b4415] classic-nutrition-table tabular-nums font-normal table-cell border-b border-s border-stone-200/60 relative overflow-hidden ${isExcludedFromLabel ? "line-through opacity-55 decoration-red-400/70" : ""}`}
            >
              {renderColResizeHandle(`nutrient_${n.id}`)}
              {allowIngredientNutrientOverrides ? (
                /* כאשר מאופשר עדכון: שדה קלט עם מסגרת, מחיקת ערך משחזרת את הערך המקורי */
                <div className="flex flex-col items-center justify-start gap-0.5">
                  <div className="flex items-center justify-center gap-0.5 flex-wrap">
                    <span className="text-[10px] font-normal text-stone-500 whitespace-nowrap select-none">ל-100 ג':</span>
                    <input
                      type="number" dir="rtl"
                      min="0"
                      step="any"
                      value={tempNutrients[tempKey] !== undefined ? tempNutrients[tempKey] : (raw100gVal === 0 ? "0" : raw100gVal)}
                      placeholder={formatNutrientValue(originalValue)}
                      title={isOverridden ? `ערך מעודכן ידנית: ${raw100gVal} (ערך מקורי: ${formatNutrientValue(originalValue)}). מחק ערך לשחזור.` : `ערך מקורי: ${formatNutrientValue(originalValue)}`}
                      onChange={(e) => {
                        setTempNutrients(prev => ({...prev, [tempKey]: e.target.value}));
                      }}
                      onBlur={(e) => {
                        const trimmed = e.target.value.trim();
                        if (trimmed === "") {
                          // משתמש מחק את הערך - משחזרים מיידית את הערך המקורי
                          if (updateIngredientNutrient) {
                            updateIngredientNutrient(ing.originalIndex, n.id, null);
                          }
                        } else {
                          const parsedNum = Number(trimmed);
                          if (!isNaN(parsedNum) && updateIngredientNutrient) {
                            updateIngredientNutrient(ing.originalIndex, n.id, parsedNum);
                          }
                        }
                        setTempNutrients(prev => {
                          const next = {...prev};
                          delete next[tempKey];
                          return next;
                        });
                      }}
                      className={`numeric-input w-full max-w-[54px] text-center font-normal bg-white border ${
                        isOverridden ? "border-blue-500 text-blue-600 bg-blue-50/20 font-bold" : "border-stone-250 text-[#6b4415]"
                      } hover:border-stone-350 focus:border-blue-500 rounded-md outline-none transition-all shadow-xs [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [appearance:textfield]`}
                    />
                  </div>
                  <div className="relative group/tooltip inline-block max-w-full">
                    <span className="text-[10px] font-normal text-stone-500 whitespace-nowrap cursor-default border-b border-dotted border-stone-300 truncate block">
                      למתכון: {totalVal !== undefined ? formatNutrientValue(totalVal) : "-"}
                    </span>
                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover/tooltip:block bg-stone-900 text-white text-[10px] px-2 py-1 rounded-md whitespace-nowrap z-[200] shadow-md pointer-events-none font-bold text-center font-sans">
                      יחסי למשקל הרכיב בפועל ({Number((ing.weight || 0).toFixed(2))} ג')
                      {isOverridden && (
                        <div className="border-t border-stone-700 mt-1 pt-1 text-blue-300">
                          ערך מעודכן ידנית | ערך מקורי: {formatNutrientValue(originalValue)}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                /* ברירת מחדל לא לעדכן: הערכים ל-100 גרם מוצגים ללא מסגרת */
                <div className="flex flex-col items-center justify-center gap-0.5">
                  <span 
                    className={`${isTableColumnsExpanded ? "text-[13px]" : "text-[11px]"} classic-nutrition-table font-normal ${isOverridden ? "text-blue-600 font-bold" : "text-[#6b4415]"} px-0.5 py-0.5 tabular-nums select-text cursor-default flex items-center justify-center gap-0.5 flex-wrap leading-tight`}
                    title={isOverridden ? `ערך מעודכן ידנית: ${formatNutrientValue(raw100gVal)} (ערך מקורי: ${formatNutrientValue(originalValue)})` : `ערך ל-100 גרם: ${formatNutrientValue(raw100gVal)}`}
                  >
                    <span className="text-[10px] font-normal text-stone-500 select-none">ל-100 ג':</span>
                    <span>{formatNutrientValue(raw100gVal)}</span>
                  </span>
                  <div className="relative group/tooltip inline-block max-w-full">
                    <span className="text-[10px] font-normal text-stone-500 whitespace-nowrap cursor-default border-b border-dotted border-stone-300 truncate block">
                      למתכון: {totalVal !== undefined ? formatNutrientValue(totalVal) : "-"}
                    </span>
                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover/tooltip:block bg-stone-900 text-white text-[10px] px-2 py-1 rounded-md whitespace-nowrap z-[200] shadow-md pointer-events-none font-bold text-center font-sans">
                      יחסי למשקל הרכיב בפועל ({Number((ing.weight || 0).toFixed(2))} ג')
                      {isOverridden && (
                        <div className="border-t border-stone-700 mt-1 pt-1 text-blue-300">
                          ערך מעודכן ידנית | ערך מקורי: {formatNutrientValue(originalValue)}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </td>
          );
        })}

        {/* Toggle for Portion Scenario (תרחיש מנה) */}
        {isTableColumnsExpanded && !hideServingScenario && (
          <td
            style={getColStyle('servingScenario')}
            className="py-[7px] px-[6px] align-middle text-center border-b border-l border-stone-200/60 relative"
          >
            {renderColResizeHandle('servingScenario')}
            <div className="flex justify-center items-center">
              <button
                type="button"
                disabled={!isTableEditingEnabled}
                onClick={() =>
                  updateIngredientServingScenario &&
                  updateIngredientServingScenario(ing.originalIndex, !ing.isServingScenario)
                }
                className={`w-[32px] h-[18px] rounded-full relative transition-all ${
                  !isTableEditingEnabled ? "opacity-40 cursor-not-allowed" : "cursor-pointer"
                } ${ing.isServingScenario ? "bg-amber-500" : "bg-stone-200"}`}
                title="סמן כרכיב מיועד לתרחיש מנה (לא יחושב בערכים הראשיים, מיונים, אלרגנים, הצהרות)"
              >
                <div
                  className={`absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white shadow-sm transition-all ${ing.isServingScenario ? "right-[16px]" : "right-[2px]"}`}
                />
              </button>
            </div>
          </td>
        )}
      </tr>
    );
  };

  return (
    <div className="w-full flex flex-col flex-1 min-h-0">
      {/* Redundant top-level search section deactivated in favor of integrated search below */}
      {false && (
      <div className="mb-4 relative">
        <div className="flex flex-col px-2 gap-4 mb-4">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-emerald-200/40 transform -rotate-1 hover:rotate-0 transition-transform">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xl font-black text-stone-900 tracking-tight leading-none mb-1">
                    הוספת רכיבים
                  </h3>
                  <p className="text-stone-400 text-[10px] font-bold uppercase tracking-[0.10em]">
                    Quick Ingredient Lookup
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="relative group mb-3">
          <div className="absolute -inset-1 bg-gradient-to-r from-emerald-500/10 to-teal-500/10 blur-2xl group-focus-within:opacity-100 opacity-0 transition-opacity rounded-[2.5rem]" />
          <div className="relative flex flex-col bg-white border-2 border-stone-50 rounded-[2rem] shadow-[0_8px_30px_rgb(0,0,0,0.03)] hover:shadow-[0_15px_35px_rgba(0,0,0,0.06)] hover:border-emerald-100 focus-within:border-emerald-500 focus-within:shadow-emerald-500/10 transition-all duration-500">
            <div className="flex items-center w-full">
              <div className="flex flex-1 items-center gap-4 pr-6">
                <Search
                  className={`w-5 h-5 transition-all duration-500 ${searchTerm ? "text-emerald-500 scale-110" : "text-stone-250"}`}
                />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="flex-1 py-4 bg-transparent outline-none text-[15px] font-normal text-stone-900 placeholder:text-gray-400 transition-all caret-emerald-500"
                  placeholder="חפש רכיב לפי שם, ברקוד או מספר E..."
                />
              </div>
              <div className="flex items-center gap-3 pl-4 pr-3">
                {searchTerm && (
                  <button
                    onClick={() => setSearchTerm("")}
                    className="p-3.5 text-stone-300 hover:text-stone-500 hover:bg-stone-50 rounded-2xl transition-all"
                  >
                    <X className="w-6 h-6" />
                  </button>
                )}

                {/* Ingredient Comparison button (Scales icon next to filter icon) */}
                <button
                  type="button"
                  onClick={() => setIsComparisonModalOpen(true)}
                  className="flex items-center justify-center w-14 h-14 rounded-2xl bg-[#002f5c] hover:bg-[#001e3b] text-white shadow-xl transition-all duration-300 active:scale-95 shrink-0 relative cursor-pointer"
                  title="השוואה בין רכיבים (ערכים תזונתיים, ויטמינים, אלרגנים, תתי רכיבים והשם בתווית)"
                  aria-label="השוואה בין רכיבים"
                >
                  <Scale className="w-6 h-6" />
                </button>

                {/* Custom UX/UI Filter popover button (Deep Blue with SlidersHorizontal) */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setIsFilterPopoverOpen(!isFilterPopoverOpen)}
                    className="flex items-center justify-center w-14 h-14 rounded-2xl bg-[#002f5c] hover:bg-[#001e3b] text-white shadow-xl transition-all duration-300 active:scale-95 shrink-0 relative"
                    title="סינון קטגוריות ומאגרים"
                  >
                    <SlidersHorizontal className="w-6 h-6" />
                    {(searchCategory !== "הכל" || searchSource !== "all") && (
                      <span className="absolute -top-1 -right-1 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-orange-500 text-[10px] font-black text-white ring-2 ring-white">
                        !
                      </span>
                    )}
                  </button>

                  <AnimatePresence>
                    {isFilterPopoverOpen && (
                      <>
                        {/* Click outside backdrop close handler */}
                        <div
                          className="fixed inset-0 z-[140]"
                          onClick={() => setIsFilterPopoverOpen(false)}
                        />
                        <motion.div
                          initial={{ opacity: 0, scale: 0.95, y: 15 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.95, y: 15 }}
                          className="absolute top-full left-0 z-[150] mt-4 w-80 bg-white rounded-3xl shadow-2xl border border-stone-100 p-6 text-right"
                          dir="rtl"
                        >
                          <div className="mb-4 pb-3 border-b border-stone-100 flex items-center justify-between">
                            <span className="font-rubik text-[14px] font-semibold text-[#2d3748]">
                              מאפייני סינון חיפוש
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setSearchCategory("הכל");
                                setSearchSource("all");
                              }}
                              className="text-[11px] font-bold text-red-500 hover:text-red-700 transition-colors"
                            >
                              איפוס סינונים
                            </button>
                          </div>

                          <div className="space-y-4">
                            <div className="space-y-1.5 flex flex-col items-start w-full">
                              <label className="text-[11px] font-bold text-[#718096]">
                                קטגוריית מזון
                              </label>
                              <div className="relative w-full">
                                <select
                                  value={searchCategory}
                                  onChange={(e) =>
                                    setSearchCategory(e.target.value)
                                  }
                                  className="w-full pl-10 pr-4 py-2.5 bg-stone-50 hover:bg-stone-100/50 border border-stone-200 rounded-xl font-rubik text-xs font-semibold text-stone-800 outline-none cursor-pointer appearance-none text-right"
                                >
                                  <option value="הכל">כל הקטגוריות</option>
                                  {CATEGORIES.map((cat) => (
                                    <option key={cat.id} value={cat.id}>
                                      {cat.he}
                                    </option>
                                  ))}
                                </select>
                                <div className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-stone-400">
                                  <ChevronDown className="w-4 h-4" />
                                </div>
                              </div>
                            </div>

                            <div className="space-y-1.5 flex flex-col items-start w-full">
                              <label className="text-[11px] font-bold text-[#718096]">
                                מאגר מידע מקור
                              </label>
                              <div className="relative w-full">
                                <select
                                  value={searchSource}
                                  onChange={(e) =>
                                    setSearchSource(e.target.value)
                                  }
                                  className="w-full pl-10 pr-4 py-2.5 bg-stone-50 hover:bg-stone-100/50 border border-stone-200 rounded-xl font-rubik text-xs font-semibold text-stone-800 outline-none cursor-pointer appearance-none text-right"
                                >
                                  <option value="all">כל המאגרים</option>
                                  <option value="USDA">USDA (ארה"ב)</option>
                                  <option value="ISR">ISR (ישראלי)</option>
                                  <option value="user">רכיבי משתמש</option>
                                  {availableCustomSources.map((src) => (
                                    <option key={`custom-src-1-${src}`} value={src}>
                                      {src}
                                    </option>
                                  ))}
                                </select>
                                <div className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-stone-400">
                                  <ChevronDown className="w-4 h-4" />
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="mt-5 pt-3 border-t border-stone-100 flex justify-end">
                            <button
                              type="button"
                              onClick={() => setIsFilterPopoverOpen(false)}
                              className="px-5 py-2.5 bg-stone-950 hover:bg-stone-800 text-white rounded-xl text-xs font-black transition-all active:scale-95"
                            >
                              סגור
                            </button>
                          </div>
                        </motion.div>
                      </>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>

            {/* Search Results / Professional Empty State Dropdown */}
            <AnimatePresence>
              {searchTerm.trim().length >= 2 && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="absolute top-full left-0 right-0 z-[160] mt-4 bg-white rounded-3xl shadow-2xl border border-stone-100 overflow-hidden"
                >
                  {filteredItems.length > 0 ? (
                    <div className="flex flex-col">
                      <div className="p-2.5 px-3 border-b border-stone-150 bg-stone-50/80 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-black text-stone-600 uppercase tracking-wider">
                          תוצאות חיפוש ({filteredItems.length})
                        </span>
                        <div className="flex gap-2">
                          <div className="flex items-center gap-1">
                            <div className="w-2 h-2 rounded-full bg-emerald-500" />
                            <span className="text-[9px] font-bold text-stone-400">
                              רכיב
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            <div className="w-2 h-2 rounded-full bg-amber-500" />
                            <span className="text-[9px] font-bold text-stone-400">
                              תוסף
                            </span>
                          </div>
                        </div>
                      </div>
                      <div 
                        style={{ maxHeight: `${searchDropdownHeight}px` }}
                        className="overflow-y-auto overflow-x-hidden transition-[max-height] duration-150"
                      >
                        <div className="grid grid-cols-1 divide-y divide-stone-50">
                        <button
                          type="button"
                          onClick={() => onAddNewIngredient(searchTerm)}
                          className="w-full text-right p-4 hover:bg-emerald-50 active:bg-emerald-100 flex items-center justify-between transition-colors font-sans group border-b border-emerald-100"
                        >
                          <div className="flex items-center gap-3 text-emerald-700">
                             <Plus className="w-4 h-4" />
                             <span className="text-sm font-black">צור רכיב חדש...</span>
                          </div>
                        </button>
                        {filteredItems.map((item, idx) => (
                          <button
                            key={idx}
                            onClick={() => {
                              if (item.type === "food") {
                                addIngredient(item.data);
                              } else {
                                addAdditive(item.data);
                              }
                            }}
                            className="w-full text-right p-4 hover:bg-stone-50/80 active:bg-stone-100 flex items-center justify-between transition-colors font-sans group border-b border-stone-50 last:border-b-0"
                          >
                            <div className="flex items-center gap-3">
                              <div
                                className={`w-2 h-2 rounded-full ${item.type === "food" ? "bg-emerald-500" : "bg-amber-500"}`}
                              />
                              <div className="flex flex-col">
                                <span className="text-sm font-black text-stone-850 leading-snug">
                                  {item.matchedName}
                                </span>
                                {item.type === "food" && (
                                  <span className="text-[11px] text-stone-500 font-bold mt-0.5">
                                    שם רכיב רשמי:{" "}
                                    <span className="font-extrabold text-stone-700">
                                      {item.data.nameHe}
                                    </span>
                                  </span>
                                )}
                                {item.type === "food" &&
                                  item.data.aliases?.he &&
                                  item.data.aliases.he.length > 0 && (
                                    <div className="text-[11px] text-stone-550 mt-1 flex flex-wrap items-center gap-1.5">
                                      <span className="font-extrabold text-stone-600 block shrink-0">
                                        כינויים נוספים:
                                      </span>
                                      <div className="flex flex-wrap gap-1">
                                        {item.data.aliases.he.map(
                                          (alias: string, aIdx: number) => {
                                            const isMatched = alias
                                              .toLowerCase()
                                              .includes(
                                                searchTerm.toLowerCase(),
                                              );
                                            return (
                                              <span
                                                key={aIdx}
                                                className={`px-1.5 py-0.5 rounded-md text-[10px] font-black leading-none transition-all ${
                                                  isMatched
                                                    ? "bg-emerald-50 text-emerald-850 border border-emerald-200/60 shadow-sm font-extrabold"
                                                    : "bg-stone-50 text-stone-500 border border-stone-150"
                                                }`}
                                              >
                                                {alias}
                                              </span>
                                            );
                                          },
                                        )}
                                      </div>
                                    </div>
                                  )}
                                <div className="flex flex-wrap items-center gap-2 mt-1.5">
                                  {item.type === "food" ? (
                                    <>
                                      <span className="text-[10px] font-medium text-stone-550 bg-stone-50 border border-stone-100 rounded-md px-1.5 py-0.5">
                                        מקור:{" "}
                                        {getSourceHebrew(item.data.source)}
                                      </span>
                                      <span className="text-[10px] font-medium text-stone-550 bg-stone-50 border border-stone-100 rounded-md px-1.5 py-0.5">
                                        קטגוריה:{" "}
                                        {getCategoryHebrew(item.data.category)}
                                      </span>
                                      {(item.data.isCompositeIngredient ||
                                        (item.data.subIngredients &&
                                          item.data.subIngredients.length >
                                            0)) && (
                                        <span className="text-[10px] font-black text-amber-800 bg-amber-55 border border-amber-200 rounded-md px-1.5 py-0.5 shadow-sm">
                                          רכיב מורכב
                                        </span>
                                      )}
                                    </>
                                  ) : (
                                    <span className="text-[10px] font-medium text-amber-700 bg-amber-50 border border-amber-100 rounded-md px-1.5 py-0.5">
                                      קטגוריה:{" "}
                                      {item.data.category_he || "תוסף מזון"}
                                    </span>
                                  )}
                                </div>
                                {item.type === "food" && item.data.brand && (
                                  <span className="text-[9px] font-black bg-stone-100 px-1.5 py-0.5 rounded text-stone-550 border border-stone-200/40">
                                    {item.data.brand}
                                  </span>
                                )}
                                {item.type === "food" && (
                                  <>
                                    {item.data.containsAllergens &&
                                      item.data.containsAllergens.length >
                                        0 && (
                                        <span className="text-[9px] font-bold text-red-750 bg-red-50 border border-red-150 px-1.5 py-0.5 rounded-md flex items-center gap-0.5 shrink-0">
                                          מכיל:{" "}
                                          {item.data.containsAllergens
                                            .map(
                                              (id: string) =>
                                                expandedAllergens.find(
                                                  (a) => a.id === id,
                                                )?.name_he ||
                                                allergens.find(
                                                  (a) => a.id === id,
                                                )?.name_he ||
                                                id,
                                            )
                                            .join(", ")}
                                        </span>
                                      )}
                                    {item.data.mayContainAllergens &&
                                      item.data.mayContainAllergens.length >
                                        0 && (
                                        <span className="text-[9px] font-bold text-amber-700 bg-amber-50 border border-amber-100 px-1.5 py-0.5 rounded-md flex items-center gap-0.5 shrink-0">
                                          עלול להכיל:{" "}
                                          {item.data.mayContainAllergens
                                            .map(
                                              (id: string) =>
                                                expandedAllergens.find(
                                                  (a) => a.id === id,
                                                )?.name_he ||
                                                allergens.find(
                                                  (a) => a.id === id,
                                                )?.name_he ||
                                                id,
                                            )
                                            .join(", ")}
                                        </span>
                                      )}
                                  </>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 text-emerald-600 opacity-0 group-hover:opacity-100 transition-opacity">
                              <span className="text-xs font-black">+ הוסף</span>
                              <Plus className="w-3.5 h-3.5" />
                            </div>
                          </button>
                        ))}
                      </div>
                      {/* Drag Handle at bottom - משיכה בלבד של המשתמש מעלה ומטה */}
                      <div 
                        onMouseDown={handleStartResizeSearch}
                        onTouchStart={handleStartResizeSearch}
                        className="py-2 px-4 bg-stone-50 hover:bg-stone-100 active:bg-emerald-50 border-t border-stone-200 flex items-center justify-center gap-2 select-none cursor-ns-resize transition-colors group"
                        title="גרור מטה או מעלה לשינוי גובה החלון"
                      >
                        <GripHorizontal className="w-4 h-4 text-stone-400 group-hover:text-emerald-600 transition-colors" />
                        <span className="text-[11px] font-bold text-stone-500 group-hover:text-stone-800 transition-colors">
                          גרור מטה או מעלה לשינוי גובה החלון
                        </span>
                      </div>
                    </div>
                  </div>
                  ) : (
                    <div className="p-10 text-center font-sans flex flex-col items-center justify-center gap-4 bg-white">
                      <p className="text-sm font-semibold text-stone-550 leading-relaxed">
                        לא נמצאו רכיבים או תוספים במאגר עבור "{searchTerm}"
                      </p>
                      <button
                        type="button"
                        onClick={() => onAddNewIngredient(searchTerm)}
                        className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs rounded-2xl shadow-lg hover:shadow-emerald-500/10 transition-all active:scale-95 transform hover:-translate-y-0.5 "
                      >
                        <Plus className="w-4 h-4" />
                        <span>צור רכיב חדש 🛠️</span>
                      </button>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
      )}

      {/* Ingredients List */}
      {selectedIngredients.length >= 0 ? (
        <div className="w-full flex flex-col mt-0 pt-0 flex-1 min-h-0">
          <div className="w-full flex flex-col gap-1 flex-1 min-h-0">
            {/* Workspace Top Control Panel */}
            <div
              className={`shrink-0 flex flex-wrap items-center justify-between gap-1.5 px-2 py-1 rounded-xl transition-all ${
                isIngredientsExpanded
                  ? "hidden"
                  : "bg-white border border-stone-200 shadow-2xs"
              }`}
            >
              <div className="flex flex-wrap items-center gap-1.5">
                {isIngredientsExpanded && (
                  <span className="flex h-2 w-2 relative">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>
                )}
                <span className="text-xs font-bold bg-stone-100 text-stone-700 px-2 py-0.5 rounded-lg border border-stone-200">
                  {selectedIngredients.length} רכיבים
                </span>
                <button
                  type="button"
                  onClick={() => setIsCompositionModalOpen(true)}
                  className="flex items-center gap-1 px-2 py-0.5 h-6.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white rounded-lg font-bold text-xs transition-all shadow-xs cursor-pointer"
                  title="הצג ניתוח הרכב המתכון לפי קטגוריות (גרף עוגה)"
                >
                  <PieChart className="w-3.5 h-3.5 text-white" />
                  <span>ניתוח הרכב</span>
                </button>
                {netWeight !== undefined && netWeight > 0 && (
                  <div className="flex items-center gap-1 text-[11px] font-bold bg-emerald-50/80 px-2 py-0.5 rounded-lg border border-emerald-200 text-emerald-950">
                    <span className="text-emerald-800 font-medium">משקל סופי:</span>
                    <span className="font-rubik font-black">{netWeight.toFixed(2)}</span>
                    <span className="text-[10px] text-emerald-700 font-medium">{isLiquid ? 'מ"ל' : 'גרם'}</span>
                    {totalWeight > 0 && totalWeight > netWeight && (
                      <span className="text-[9.5px] font-bold bg-red-100 text-red-800 px-1 py-0 rounded" title="אחוז פחת ואידוי בבישול/אפייה">
                        פחת {(((totalWeight - netWeight) / totalWeight) * 100).toFixed(1)}%
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Symmetrical Unified Frame for Recipe Mode & Density on the top-left */}
              <div className="flex items-center mr-auto transition-all duration-200">
                <div className="bg-stone-50/90 border border-stone-200/90 rounded-xl px-1.5 py-0.5 shadow-2xs flex flex-wrap items-center gap-1 sm:gap-1.5">
                  {/* Recipe Mode Segment */}
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] font-black text-stone-600 px-1 select-none whitespace-nowrap">
                      מצב מתכון:
                    </span>
                    <div className="bg-white p-0.5 rounded-lg flex items-center gap-0.5 border border-stone-200/80 shadow-2xs h-7">
                      <button
                        type="button"
                        onClick={() => setIsLiquid?.(false)}
                        className={`h-6 px-2.5 rounded-md text-[11px] font-black transition-all flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap ${
                          !isLiquid
                            ? "bg-stone-900 text-white shadow-xs"
                            : "text-stone-500 hover:text-stone-900 hover:bg-stone-50"
                        }`}
                        title="מתכון מוצק - ערכים תזונתיים מחושבים לפי גרמים"
                      >
                        <span>מוצק</span>
                        <span className={`text-[9.5px] ${!isLiquid ? 'text-stone-300 font-bold' : 'text-stone-400'}`}>(גרם)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsLiquid?.(true)}
                        className={`h-6 px-2.5 rounded-md text-[11px] font-black transition-all flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap ${
                          isLiquid
                            ? "bg-emerald-600 text-white shadow-xs"
                            : "text-stone-500 hover:text-stone-900 hover:bg-stone-50"
                        }`}
                        title="מתכון נוזלי - ערכים תזונתיים מחושבים לפי מ״ל"
                      >
                        <span>נוזלי</span>
                        <span className={`text-[9.5px] ${isLiquid ? 'text-emerald-100 font-bold' : 'text-stone-400'}`}>(מ"ל)</span>
                      </button>
                    </div>
                  </div>

                  {/* Density Segment - Integrated next to Liquid marking */}
                  {isLiquid && (
                    <>
                      {/* Symmetrical subtle vertical divider */}
                      <div className="h-5 w-px bg-stone-200/80 mx-0.5 self-center" />

                      <div className="flex items-center gap-1 animate-fade-in">
                        <div className="flex items-center gap-1 px-0.5 select-none">
                          <Activity className="w-3 h-3 text-emerald-600 shrink-0" />
                          <span className="text-[11px] font-black text-emerald-950 whitespace-nowrap">
                            צפיפות:
                          </span>
                        </div>

                        {/* Numeric Input */}
                        <div className="relative flex items-center">
                          <input
                            type="number"
                            dir="ltr"
                            step="0.01"
                            min="0.1"
                            max="5"
                            value={recipeDensity !== undefined ? recipeDensity : ''}
                            onChange={(e) => {
                              const val = e.target.value === '' ? undefined : parseFloat(e.target.value);
                              setRecipeDensity?.(val);
                              if (val && val > 0) {
                                setDensityMlG?.(parseFloat((1 / val).toFixed(4)));
                              } else {
                                setDensityMlG?.(undefined);
                              }
                            }}
                            placeholder="1.0"
                            className="w-20 h-7 bg-white border border-stone-200/80 rounded-lg pr-8 pl-1.5 text-xs font-black text-stone-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none transition-all text-left tabular-nums shadow-2xs"
                            title="ערך צפיפות (גרם למ״ל)"
                          />
                          <span className="absolute right-1.5 text-[9.5px] font-black text-stone-400 pointer-events-none select-none">
                            g/ml
                          </span>
                        </div>

                        {/* Estimate vs Actual Selector */}
                        {setRecipeDensityType && (
                          <div className="bg-white p-0.5 rounded-lg flex items-center gap-0.5 border border-stone-200/80 shadow-2xs h-7">
                            <button
                              type="button"
                              onClick={() => setRecipeDensityType('estimate')}
                              className={`h-6 px-2 rounded-md text-[10.5px] transition-all cursor-pointer whitespace-nowrap ${
                                recipeDensityType === 'estimate'
                                  ? 'bg-emerald-600 text-white shadow-xs font-black'
                                  : 'text-stone-500 hover:text-stone-900 hover:bg-stone-50 font-bold'
                              }`}
                              title="אומדן צפיפות"
                            >
                              אומדן
                            </button>
                            <button
                              type="button"
                              onClick={() => setRecipeDensityType('actual')}
                              className={`h-6 px-2 rounded-md text-[10.5px] transition-all cursor-pointer whitespace-nowrap ${
                                recipeDensityType === 'actual'
                                  ? 'bg-emerald-600 text-white shadow-xs font-black'
                                  : 'text-stone-500 hover:text-stone-900 hover:bg-stone-50 font-bold'
                              }`}
                              title="צפיפות בפועל"
                            >
                              בפועל
                            </button>
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {/* Symmetrical subtle vertical divider */}
                  <div className="h-5 w-px bg-stone-200/80 mx-0.5 self-center" />

                  {/* Process Yield (תפוקת תהליך) Button */}
                  <button
                    type="button"
                    id="process-yield-modal-btn"
                    onClick={() => onOpenProcessYieldModal?.()}
                    className="h-6.5 px-2 rounded-lg bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:from-emerald-700 hover:to-teal-800 text-white shadow-2xs hover:shadow-xs transition-all flex items-center gap-1 cursor-pointer select-none active:scale-98 group"
                    title="פתיחת חלון תפוקת תהליך ומשקלים (Yield)"
                  >
                    <Scale className="w-3 h-3 text-white shrink-0" />
                    <span className="text-[11px] font-black text-white whitespace-nowrap">
                      תפוקת תהליך
                    </span>
                    {activeLossPercentage !== undefined && activeLossPercentage > 0 && (
                      <span className="mr-0.5 text-[9.5px] bg-white/25 text-white px-1 py-0 rounded-full font-black tabular-nums border border-white/20">
                        {activeLossPercentage}%
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {/* Stats summary ribbon if expanded */}
              {isIngredientsExpanded && (
                <div className="flex flex-wrap items-center gap-4 bg-[#f8fafc] border border-stone-200/60 p-3 md:px-5 md:py-3 rounded-2xl md:rounded-[1.25rem]">
                  <div className="text-right">
                    <span className="block text-[9px] font-black text-stone-400 uppercase tracking-wide">
                      משקל מתכון לפני הכנה:
                    </span>
                    <span className="font-rubik text-sm font-black text-blue-900 mt-0.5 block">
                      {Number(totalWeight.toFixed(2))} {isLiquid ? 'מ"ל' : 'ג\''}
                    </span>
                  </div>
                  <div className="w-px h-8 bg-stone-200" />
                  <div className="text-right">
                    <span className="block text-[9px] font-black text-stone-400 uppercase tracking-wide">
                      משקל אחרי הכנה (משקל סופי):
                    </span>
                    <span className="font-rubik text-sm font-black text-emerald-600">
                      {Number((netWeight || totalWeight).toFixed(2))} {isLiquid ? 'מ"ל' : 'ג\''}
                    </span>
                  </div>
                  {netWeight && netWeight !== totalWeight && (
                    <>
                      <div className="w-px h-8 bg-stone-200" />
                      <div className="text-right">
                        <span className="block text-[9px] font-black text-stone-400 uppercase tracking-wide">
                          אידוי / איבוד נוזלים:
                        </span>
                        <span className="font-rubik text-sm font-black text-orange-600">
                          {Math.abs(Math.round(totalWeight - netWeight))} ג' (
                          {Math.round(
                            (Math.abs(totalWeight - netWeight) / totalWeight) *
                              100,
                          )}
                          %)
                        </span>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Regulatory Compliance Guidance Banner */}
            {!isIngredientsExpanded && (
              <div className="shrink-0 flex items-center gap-1.5 px-2.5 py-0.5 bg-emerald-50/90 border border-emerald-200/90 rounded-lg text-emerald-950 text-[10.5px] select-none">
                <Info className="w-3 h-3 text-emerald-700 shrink-0" />
                <div className="flex flex-wrap items-center gap-1 leading-tight">
                  <span className="font-bold text-emerald-900">הנחיה חוקית לפי חוק המזון:</span>
                  <span>סדר הרכיבים בטבלה קובע את סדר הופעתם בתווית הסימון (לפי משקל יורד).</span>
                  <span className="text-emerald-800 text-[10px] font-medium">
                    * ערכי הנוטריאנטים בטבלה מחושבים ומסוכמים יחסית למשקל הרכיב בפועל במתכון.
                  </span>
                </div>
              </div>
            )}

            {/* Unified Search + Filter/Compare Icons (Right) alongside Table View Controls (Left) directly above the table */}
            <div className="shrink-0 flex flex-wrap md:flex-nowrap items-center justify-between gap-2 w-full">
              {/* Shortened Search block with Comparison & Category Filter icons */}
              <div className="relative group w-full md:w-[58%] lg:w-[55%] xl:w-[52%] max-w-2xl shrink">
                <div className="relative flex flex-col bg-white border border-stone-300 hover:border-stone-400 focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-500/20 rounded-xl shadow-2xs transition-all">
                  <div className="flex items-center w-full h-8">
                    <div className="flex flex-1 items-center gap-2 pr-3 min-w-0">
                      <Search
                        className={`w-4 h-4 shrink-0 transition-all ${searchTerm ? "text-emerald-600 scale-105" : "text-stone-400"}`}
                      />
                      <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="flex-1 min-w-0 py-1.5 bg-transparent outline-none text-xs md:text-[13px] font-medium text-stone-900 placeholder:text-stone-400 transition-all caret-emerald-600 text-right font-sans"
                        placeholder="הוסף רכיבים למתכון - חפש רכיב לפי שם, ברקוד או מספר E..."
                        dir="rtl"
                        aria-label="חיפוש והוספת רכיבים למתכון"
                      />
                    </div>
                    <div className="flex items-center gap-1.5 pl-1.5 pr-1.5 shrink-0">
                      {searchTerm && (
                        <button
                          type="button"
                          onClick={() => setSearchTerm("")}
                          className="p-1 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-lg transition-all cursor-pointer"
                          title="נקה חיפוש"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {/* Filter popover button */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setIsFilterPopoverOpen(!isFilterPopoverOpen)}
                          className="flex items-center justify-center w-7 h-7 rounded-lg bg-[#002f5c] hover:bg-[#001e3b] text-white shadow-xs transition-all active:scale-95 shrink-0 relative cursor-pointer"
                          title="סינון קטגוריות ומאגרים"
                          aria-label="סינון מאגרי מזון"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          {(searchCategory !== "הכל" || searchSource !== "all") && (
                            <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-orange-500 text-[8px] font-black text-white ring-2 ring-white">
                              !
                            </span>
                          )}
                        </button>

                        <AnimatePresence>
                          {isFilterPopoverOpen && (
                            <>
                              <div
                                className="fixed inset-0 z-[140]"
                                onClick={() => setIsFilterPopoverOpen(false)}
                              />
                              <motion.div
                                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.95, y: 15 }}
                                className="absolute top-full left-0 z-[150] mt-4 w-80 bg-white rounded-3xl shadow-2xl border border-stone-150 p-6 text-right"
                                dir="rtl"
                              >
                                <div className="mb-4 pb-3 border-b border-stone-100 flex items-center justify-between">
                                  <span className="font-sans text-[14px] font-bold text-stone-800">
                                    מאפייני סינון חיפוש
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSearchCategory("הכל");
                                      setSearchSource("all");
                                    }}
                                    className="text-[11px] font-bold text-red-500 hover:text-red-700 transition-colors cursor-pointer"
                                  >
                                    איפוס סינונים
                                  </button>
                                </div>

                                <div className="space-y-4">
                                  <div className="space-y-1.5 flex flex-col items-start w-full text-right">
                                    <label className="text-[11px] font-bold text-stone-500">
                                      קטגוריית מזון
                                    </label>
                                    <div className="relative w-full">
                                      <select
                                        value={searchCategory}
                                        onChange={(e) =>
                                          setSearchCategory(e.target.value)
                                        }
                                        className="w-full pl-10 pr-4 py-2.5 bg-stone-50 hover:bg-stone-100/50 border border-stone-200 rounded-xl font-sans text-xs font-semibold text-stone-800 outline-none cursor-pointer appearance-none text-right"
                                      >
                                        <option value="הכל">כל הקטגוריות</option>
                                        {CATEGORIES.map((cat) => (
                                          <option key={cat.id} value={cat.id}>
                                            {cat.he}
                                          </option>
                                        ))}
                                      </select>
                                      <div className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-stone-400">
                                        <ChevronDown className="w-4 h-4" />
                                      </div>
                                    </div>
                                  </div>

                                  <div className="space-y-1.5 flex flex-col items-start w-full text-right">
                                    <label className="text-[11px] font-bold text-stone-500">
                                      מאגר מידע מקור
                                    </label>
                                    <div className="relative w-full">
                                      <select
                                        value={searchSource}
                                        onChange={(e) =>
                                          setSearchSource(e.target.value)
                                        }
                                        className="w-full pl-10 pr-4 py-2.5 bg-stone-50 hover:bg-stone-100/50 border border-stone-200 rounded-xl font-sans text-xs font-semibold text-stone-800 outline-none cursor-pointer appearance-none text-right"
                                      >
                                        <option value="all">כל המאגרים</option>
                                        <option value="USDA">USDA (ארה"ב)</option>
                                        <option value="ISR">ISR (ישראלי)</option>
                                        <option value="user">רכיבי משתמש</option>
                                        {availableCustomSources.map((src) => (
                                          <option key={`custom-src-2-${src}`} value={src}>
                                            {src}
                                          </option>
                                        ))}
                                      </select>
                                      <div className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-stone-400">
                                        <ChevronDown className="w-4 h-4" />
                                      </div>
                                    </div>
                                  </div>
                                </div>

                                <div className="mt-5 pt-3 border-t border-stone-100 flex justify-end">
                                  <button
                                    type="button"
                                    onClick={() => setIsFilterPopoverOpen(false)}
                                    className="px-5 py-2.5 bg-stone-950 hover:bg-stone-800 text-white rounded-xl text-xs font-bold transition-all active:scale-95 cursor-pointer"
                                  >
                                    סגור
                                  </button>
                                </div>
                              </motion.div>
                            </>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Search Results Dropdown */}
                <AnimatePresence>
                  {searchTerm.trim().length >= 2 && (
                    <motion.div
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="absolute top-full left-0 right-0 z-[160] mt-2 bg-white rounded-3xl shadow-2xl border border-stone-150 overflow-hidden"
                    >
                      {filteredItems.length > 0 ? (
                        <div className="flex flex-col">
                          <div className="p-2.5 px-3 border-b border-stone-150 bg-stone-50/80 flex items-center justify-between gap-2">
                            <span className="text-[11px] font-black text-stone-600 uppercase tracking-wider">
                              תוצאות חיפוש ({filteredItems.length})
                            </span>
                            <div className="flex items-center gap-2.5">
                              {comparedRecipeFoods.length > 0 && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setIsComparisonModalOpen(true);
                                  }}
                                  className="px-2 py-0.5 rounded-lg bg-[#002f5c] hover:bg-[#001e3b] text-white text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer shadow-2xs"
                                  title="פתח חלון השוואה בין הרכיבים שסומנו"
                                >
                                  <Scale className="w-3 h-3" />
                                  <span>השוואה ({comparedRecipeFoods.length})</span>
                                </button>
                              )}
                              <div className="flex items-center gap-1">
                                <div className="w-2 h-2 rounded-full bg-emerald-500" />
                                <span className="text-[9px] font-bold text-stone-400">רכיב</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <div className="w-2 h-2 rounded-full bg-amber-500" />
                                <span className="text-[9px] font-bold text-stone-400">תוסף</span>
                              </div>
                            </div>
                          </div>
                          <div 
                            style={{ maxHeight: `${searchDropdownHeight}px` }}
                            className="overflow-y-auto overflow-x-hidden transition-[max-height] duration-150"
                          >
                            <div className="grid grid-cols-1 divide-y divide-stone-50">
                            <button
                              type="button"
                              onClick={() => onAddNewIngredient(searchTerm)}
                              className="w-full text-right p-4 hover:bg-emerald-50 active:bg-emerald-100 flex items-center justify-between transition-colors font-sans group border-b border-emerald-100"
                            >
                              <div className="flex items-center gap-3 text-emerald-700">
                                 <Plus className="w-4 h-4" />
                                 <span className="text-sm font-black">צור רכיב חדש...</span>
                              </div>
                            </button>
                            {filteredItems.map((item, idx) => {
                              const compareId = getSearchItemCompareId(item);
                              const isCompared = comparedRecipeFoods.some((f) => f.id === compareId);
                              return (
                                <div
                                  key={idx}
                                  role="button"
                                  tabIndex={0}
                                  onClick={() => {
                                    if (item.type === "food") {
                                      addIngredient(item.data);
                                    } else {
                                      addAdditive(item.data);
                                    }
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter" || e.key === " ") {
                                      e.preventDefault();
                                      if (item.type === "food") {
                                        addIngredient(item.data);
                                      } else {
                                        addAdditive(item.data);
                                      }
                                    }
                                  }}
                                  className="w-full text-right p-4 hover:bg-stone-50/80 active:bg-stone-100 flex items-center justify-between gap-3 transition-colors font-sans group border-b border-stone-50 last:border-b-0 cursor-pointer"
                                >
                                  <div className="flex items-center gap-3 min-w-0 flex-1">
                                    <div className={`w-2 h-2 rounded-full shrink-0 ${item.type === "food" ? "bg-emerald-500" : "bg-amber-500"}`} />
                                    <div className="flex flex-col text-right font-sans min-w-0">
                                      <span className="text-sm font-black text-stone-850 leading-snug">
                                        {item.matchedName}
                                      </span>
                                      {item.type === "food" && (
                                        <span className="text-[11px] text-stone-550 font-bold mt-0.5">
                                          שם רכיב רשמי: <span className="font-extrabold text-stone-700">{item.data.nameHe}</span>
                                        </span>
                                      )}
                                      {item.type === "food" && item.data.aliases?.he && item.data.aliases.he.length > 0 && (
                                        <div className="text-[11px] text-stone-550 mt-1 flex flex-wrap items-center gap-1.5 justify-start">
                                          <span className="font-extrabold text-stone-600 block shrink-0">כינויים נוספים:</span>
                                          <div className="flex flex-wrap gap-1">
                                            {item.data.aliases.he.map((alias: string, aIdx: number) => {
                                              const isMatched = alias.toLowerCase().includes(searchTerm.toLowerCase());
                                              return (
                                                <span
                                                  key={aIdx}
                                                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-black leading-none transition-all ${
                                                    isMatched
                                                      ? "bg-emerald-50 text-emerald-850 border border-emerald-200/60 shadow-sm font-extrabold"
                                                      : "bg-stone-50 text-stone-500 border border-stone-150"
                                                  }`}
                                                >
                                                  {alias}
                                                </span>
                                              );
                                            })}
                                          </div>
                                        </div>
                                      )}
                                      {item.type === "food" && (
                                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                          <span className="text-[10px] font-bold text-stone-600 bg-stone-100 border border-stone-200/80 rounded-md px-1.5 py-0.5">
                                            מקור: {getSourceHebrew(item.data.source)}
                                          </span>
                                          {item.data.category && (
                                            <span className="text-[10px] font-medium text-stone-500 bg-stone-50 border border-stone-150 rounded-md px-1.5 py-0.5">
                                              קטגוריה: {getCategoryHebrew(item.data.category)}
                                            </span>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    <button
                                      type="button"
                                      onClick={(e) => handleToggleCompareSearchItem(item, e)}
                                      className={`p-1.5 rounded-lg border transition-all active:scale-95 cursor-pointer shrink-0 flex items-center justify-center ${
                                        isCompared
                                          ? "bg-[#002f5c] text-white border-[#002f5c] shadow-xs"
                                          : "text-stone-400 hover:text-[#002f5c] hover:bg-indigo-50 bg-white border-stone-200/80 hover:border-indigo-200"
                                      }`}
                                      title={
                                        isCompared
                                          ? "הרכיב נמצא בחלון ההשוואה (לחץ להסרה)"
                                          : "סמן רכיב להשוואה (ללא הוספה למתכון)"
                                      }
                                      aria-label="השוואה בין רכיבים"
                                    >
                                      <Scale className="w-3.5 h-3.5" />
                                    </button>
                                    <div className="flex items-center gap-1 text-emerald-600 px-2 py-1 rounded-lg group-hover:bg-emerald-50 transition-all">
                                      <span className="text-xs font-black">+ הוסף</span>
                                      <Plus className="w-3.5 h-3.5" />
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                          {/* Drag Handle at bottom - משיכה בלבד של המשתמש מעלה ומטה */}
                          <div 
                            onMouseDown={handleStartResizeSearch}
                            onTouchStart={handleStartResizeSearch}
                            className="py-2 px-4 bg-stone-50 hover:bg-stone-100 active:bg-emerald-50 border-t border-stone-200 flex items-center justify-center gap-2 select-none cursor-ns-resize transition-colors group"
                            title="גרור מטה או מעלה לשינוי גובה החלון"
                          >
                            <GripHorizontal className="w-4 h-4 text-stone-400 group-hover:text-emerald-600 transition-colors" />
                            <span className="text-[11px] font-bold text-stone-500 group-hover:text-stone-800 transition-colors">
                              גרור מטה או מעלה לשינוי גובה החלון
                            </span>
                          </div>
                        </div>
                      </div>
                      ) : (
                        <div className="p-10 text-center font-sans flex flex-col items-center justify-center gap-4 bg-white">
                          <p className="text-sm font-semibold text-[#718096] leading-relaxed">
                            לא נמצאו רכיבים או תוספים במאגר עבור "{searchTerm}"
                          </p>
                          <button
                            type="button"
                            onClick={() => onAddNewIngredient(searchTerm)}
                            className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs rounded-2xl shadow-lg hover:shadow-emerald-500/10 transition-all active:scale-95 cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                            <span>צור רכיב חדש 🛠️</span>
                          </button>
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Left side: Table View Controls (Compact/Expanded & Fullscreen) */}
              {selectedIngredients.length > 0 && !isIngredientsExpanded && (
                <div className="flex items-center gap-1.5 mr-auto shrink-0">
                  {Object.keys(colWidths).length > 0 && (
                    <button
                      type="button"
                      onClick={() => setColWidths({})}
                      className="h-8 px-2.5 rounded-xl text-[11px] font-bold bg-white hover:bg-stone-100 text-stone-600 border border-stone-200 transition-all cursor-pointer whitespace-nowrap shadow-2xs"
                      title="אפס את רוחב העמודות שהותאמו ידנית לברירת המחדל"
                    >
                      איפוס רוחב
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsTableColumnsExpanded(!isTableColumnsExpanded)}
                    className={`h-8 px-3 rounded-xl text-[11px] font-bold transition-all flex items-center gap-1.5 cursor-pointer border whitespace-nowrap shadow-2xs ${
                      isTableColumnsExpanded
                        ? 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100'
                        : 'bg-white hover:bg-stone-50 text-stone-700 border-stone-200 hover:border-stone-300'
                    }`}
                    title={isTableColumnsExpanded ? "עבור לתצוגה מצומצמת" : "עבור לתצוגה מורחבת"}
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                    <span>{isTableColumnsExpanded ? "תצוגה מורחבת" : "תצוגה מצומצמת"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsIngredientsExpanded(!isIngredientsExpanded)}
                    className="h-8 px-3 flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 hover:text-stone-900 hover:border-stone-300 text-[11px] font-bold transition-all cursor-pointer shadow-2xs whitespace-nowrap"
                    title="הרחב למסך מלא (Esc לחזרה)"
                    aria-label="הרחב למסך מלא"
                  >
                    <Maximize2 className="w-3.5 h-3.5 shrink-0" />
                    <span>הרחב למסך מלא</span>
                  </button>
                </div>
              )}
            </div>

            <AnimatePresence mode="wait">
              {selectedIngredients.length === 0 ? (
                <motion.div
                  key="empty"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="flex-1 min-h-0 flex flex-col items-center justify-center p-12 bg-stone-50 rounded-[3rem] border-4 border-dashed border-stone-200 text-center group hover:bg-stone-100 transition-all font-sans"
                >
                  <div className="w-24 h-24 bg-white rounded-full flex items-center justify-center mx-auto mb-8 shadow-xl border border-stone-200 scale-110 group-hover:scale-125 transition-transform group-hover:rotate-12">
                    <ChefHat className="w-12 h-12 text-stone-200" />
                  </div>
                  <h4 className="text-xl font-black text-stone-400 mb-2">
                    אין רכיבים במתכון
                  </h4>
                  <p className="text-stone-300 text-sm font-medium">
                    התחל להוסיף רכיבים על ידי חיפוש במאגר מעל
                  </p>
                </motion.div>
              ) : (
                <motion.div
                  key="table"
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.2 }}
                  className={`bg-white font-sans w-full transition-all duration-300 ${
                    isIngredientsExpanded
                      ? "fixed inset-0 top-[88px] z-[60] bg-[#F8FAF9] pt-2 pb-4 px-3 md:pt-2 md:pb-4 md:px-5 flex flex-col justify-stretch rounded-none"
                      : "flex-1 min-h-0 flex flex-col bg-white rounded-xl border border-slate-200/80 overflow-hidden shadow-md shadow-stone-100/50"
                  }`}
                >
                  {/* Fullscreen Desktop Header Bar */}
                  {isIngredientsExpanded && (
                    <div className="bg-white border-b border-stone-200 px-4 py-2 flex items-center justify-between shadow-xs shrink-0 select-none mb-2 rounded-xl">
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2">
                          <Layers className="w-4 h-4 text-emerald-600" />
                          <span className="text-sm font-black text-stone-900">
                            רכיבים — תצוגת מסך מלא מורחבת
                          </span>
                          <span className="text-xs font-black bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full">
                            {filteredSelectedIngredients.length} רכיבים
                          </span>
                        </div>

                        <div className="hidden md:flex items-center gap-2 text-xs text-stone-600 font-bold border-r border-stone-200 pr-3 mr-1">
                          <div className="flex items-center gap-1 text-xs font-bold bg-stone-50 px-2.5 py-1 rounded-lg border border-stone-200 text-stone-800">
                            <span className="text-[11px] text-stone-500 font-medium">משקל מתכון לפני הכנה:</span>
                            <span className="font-rubik text-stone-900 font-black">{totalWeight > 0 ? totalWeight.toFixed(2) : "0.00"}</span>
                            <span className="text-[10px] text-stone-500 font-medium">{isLiquid ? 'מ"ל' : 'גרם'}</span>
                          </div>
                          {netWeight !== undefined && netWeight > 0 && (
                            <div className="flex items-center gap-1 text-xs font-bold bg-emerald-50/80 px-2.5 py-1 rounded-lg border border-emerald-200 text-emerald-950">
                              <span className="text-[11px] text-emerald-800 font-medium">משקל אחרי הכנה (משקל סופי):</span>
                              <span className="font-rubik font-black">{netWeight.toFixed(2)}</span>
                              <span className="text-[10px] text-emerald-700 font-medium">{isLiquid ? 'מ"ל' : 'גרם'}</span>
                              {totalWeight > 0 && totalWeight > netWeight && (
                                <span className="text-[10px] font-bold bg-red-100 text-red-800 px-1.5 py-0.5 rounded mr-1" title="אחוז פחת ואידוי בבישול/אפייה">
                                  פחת {(((totalWeight - netWeight) / totalWeight) * 100).toFixed(1)}%
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {hasCustomColWidths && (
                          <button
                            type="button"
                            onClick={() => setColWidths({})}
                            className="px-2.5 py-1.5 rounded-xl border border-stone-200 text-xs font-bold bg-white hover:bg-stone-100 text-stone-600 cursor-pointer transition-all"
                            title="אפס את רוחב העמודות שהותאמו ידנית לברירת המחדל"
                          >
                            איפוס רוחב
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setIsTableColumnsExpanded(!isTableColumnsExpanded)}
                          className="px-2.5 py-1.5 rounded-xl border border-stone-200 text-xs font-bold bg-stone-50 hover:bg-stone-100 text-stone-700 flex items-center gap-1 cursor-pointer transition-all"
                          title={isTableColumnsExpanded ? "עבור לתצוגה מצומצמת" : "עבור לתצוגה מורחבת"}
                        >
                          <ArrowLeftRight className="w-3.5 h-3.5" />
                          <span className="hidden md:inline">{isTableColumnsExpanded ? "תצוגה מורחבת" : "תצוגה מצומצמת"}</span>
                        </button>

                        {/* Exit fullscreen button */}
                        <button
                          type="button"
                          onClick={() => setIsIngredientsExpanded(false)}
                          className="px-3 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-sm transition-all"
                          title="צא מתצוגת מסך מלא (Esc)"
                        >
                          <Minimize2 className="w-3.5 h-3.5" />
                          <span>חזור לתצוגה רגילה</span>
                          <kbd className="hidden sm:inline-block bg-stone-700 text-stone-300 text-[9px] px-1 py-0.5 rounded font-mono">
                            Esc
                          </kbd>
                        </button>
                      </div>
                    </div>
                  )}

                  <div
                    className={`${isTableColumnsExpanded || hasCustomColWidths ? "overflow-x-auto scrollbar-thin" : "overflow-x-auto"} w-full relative flex-1 min-h-0 overflow-y-auto bg-white`}
                  >
                    <table
                      ref={tableRef}
                      style={totalTableWidthPx ? { width: `${totalTableWidthPx}px`, minWidth: '100%' } : undefined}
                      className={`text-right border-separate border-spacing-0 classic-nutrition-table table-fixed min-w-full ${totalTableWidthPx ? "" : "w-full"}`}
                      dir="rtl"
                    >
                      <thead className="sticky top-0 z-[70]">
                        <tr className="min-h-[40px]">
                          {/* Order Column */}
                          <th
                            data-col-key="order"
                            style={getColStyle('order', 'order')}
                            className="sticky top-0 z-[60] bg-white h-10 py-1 px-1 border-b border-l border-stone-200 shadow-sm align-middle"
                          >
                            {renderColResizeHandle('order')}
                            <div className="flex items-center justify-center gap-0.5" dir="rtl">
                              <span className="table-header text-[#1e293b] select-none font-normal truncate">
                                # סדר
                              </span>
                            </div>
                          </th>
                          {/* Actions Column (בתווית?, השוואה, הסר) */}
                          <th
                            data-col-key="actions"
                            style={getColStyle('actions', 'actions')}
                            className="sticky top-0 z-[55] bg-white h-10 py-1 px-1 text-center border-b border-l border-stone-200 shadow-sm align-middle"
                            title="פעולות: בתווית?, השוואה והסרה"
                          >
                            {renderColResizeHandle('actions')}
                            <div className="flex flex-col items-center justify-center leading-tight select-none overflow-hidden" dir="rtl">
                              <span className="table-header text-[#1e293b] font-normal truncate max-w-full">
                                פעולות
                              </span>
                              {isTableColumnsExpanded && (
                                <span className="text-[9px] text-stone-400 font-normal whitespace-nowrap leading-none mt-0.5">
                                  בתווית? • השוואה • הסר
                                </span>
                              )}
                            </div>
                          </th>
                          {/* Name Column */}
                          <th
                            data-col-key="name"
                            style={getColStyle('name', 'name')}
                            className="sticky top-0 z-[50] bg-white h-10 py-1 px-1.5 text-right border-b border-stone-200 border-l border-stone-200 shadow-[3px_0_5px_-3px_rgba(0,0,0,0.05)] align-middle"
                          >
                            {renderColResizeHandle('name')}
                            <div className="flex items-center justify-between gap-1 overflow-hidden">
                              <span className="table-header text-[#1e293b] font-normal truncate">
                                שם הרכיב והרכב
                              </span>
                              <span className="text-[9px] text-stone-400 font-normal hidden sm:inline shrink-0 select-none" title="גרור את קו הגבול השמאלי להרחבה או הקטנה">
                                ⇆
                              </span>
                            </div>
                          </th>

                          {/* Weight Column */}
                          <th
                            data-col-key="weight"
                            style={getColStyle('weight', 'weight')}
                            className="sticky top-0 z-[40] bg-white py-1 px-1 text-center border-b border-l border-stone-200 shadow-[3px_0_5px_-3px_rgba(0,0,0,0.05)] align-middle"
                          >
                            {renderColResizeHandle('weight')}
                            <div className="flex flex-col items-center justify-center gap-0.5 w-full px-0.5 overflow-hidden">
                              <div className="flex items-center justify-between w-full gap-0.5">
                                <span className="table-header text-[#1e293b] font-normal truncate">
                                  משקל רכיב
                                </span>
                                {selectedIngredients.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={autoSortIngredients}
                                    className={`p-0.5 rounded text-[10px] font-semibold border transition-all cursor-pointer leading-none shrink-0 ${
                                      !isOrderCorrect
                                        ? "border-red-400 bg-red-50 text-red-700 hover:bg-red-100"
                                        : "bg-white border-stone-200 text-stone-600 hover:bg-stone-100"
                                    }`}
                                    title="מיון לפי משקל (מהגבוה לנמוך)"
                                  >
                                    <ArrowUpDown className="w-3 h-3" />
                                  </button>
                                )}
                              </div>

                              {/* Unit Selector: g vs kg */}
                              <div className="flex items-center justify-center bg-stone-100 p-0.5 rounded border border-stone-250 text-[10px] leading-none w-full shadow-inner">
                                <button
                                  type="button"
                                  onClick={() => handleToggleWeightUnit('g')}
                                  className={`flex-1 py-0.5 px-0.5 rounded text-center transition-all cursor-pointer select-none font-normal text-[10px] leading-tight ${
                                    ingredientWeightUnit === 'g'
                                      ? 'bg-emerald-600 text-white shadow-xs'
                                      : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/60'
                                  }`}
                                  title="הזנת משקל בגרמים (ברירת מחדל)"
                                >
                                  גרם
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleWeightUnit('kg')}
                                  className={`flex-1 py-0.5 px-0.5 rounded text-center transition-all cursor-pointer select-none font-normal text-[10px] leading-tight ${
                                    ingredientWeightUnit === 'kg'
                                      ? 'bg-emerald-600 text-white shadow-xs'
                                      : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/60'
                                  }`}
                                  title="הזנת משקל בקילוגרמים (ק״ג)"
                                >
                                  ק"ג
                                </button>
                              </div>
                            </div>
                          </th>

                          <th
                            data-col-key="percentage"
                            style={getColStyle('percentage', 'percentage')}
                            className={`sticky top-0 z-[20] bg-white h-10 py-1 px-1 text-center border-b border-l border-stone-200 group/qid align-middle ${isTableColumnsExpanded ? "shadow-[-3px_0_6px_-2px_rgba(15,23,42,0.08)]" : "shadow-[3px_0_5px_-3px_rgba(0,0,0,0.05)]"}`}
                          >
                            {renderColResizeHandle('percentage')}
                            <div className="flex flex-wrap items-center justify-between gap-0.5 w-full px-0.5 overflow-hidden">
                              <div className="flex flex-col items-start text-right leading-none min-w-0">
                                <span className="table-header text-[#1e293b] font-normal truncate max-w-full">
                                  אחוז משקל
                                </span>
                                <span className={`secondary-text font-normal mt-0.5 truncate max-w-full ${sumGrossPercentages !== 100 ? 'text-red-500' : 'text-emerald-600'}`}>
                                  סה"כ {sumGrossPercentages}% {sumGrossPercentages !== 100 && '⚠️'}
                                </span>
                              </div>
                              <button 
                                type="button"
                                onClick={() => {
                                  setActiveEditingColumn(activeEditingColumn === 'percentage' ? 'weight' : 'percentage');
                                }}
                                className={`px-1 py-0.5 rounded text-[10px] font-normal transition-all cursor-pointer border shrink-0 leading-none ${
                                  activeEditingColumn === 'percentage'
                                    ? 'bg-emerald-600 text-white border-emerald-700'
                                    : 'bg-stone-100 hover:bg-stone-200 text-stone-700 border-stone-200'
                                }`}
                                title={activeEditingColumn === 'percentage' ? 'סיום עריכת אחוז משקל (חזרה לעריכת משקל)' : 'ערוך אחוז משקל'}
                              >
                                ערוך
                              </button>
                            </div>
                          </th>

                          {visibleNutrients.map((n, idx) => {
                            const userMandatoryIds = [
                              "water_g",
                              "energy_kcal",
                              "fat_g",
                              "saturated_fat_g",
                              "trans_fat_g",
                              "cholesterol_mg",
                              "carbs_g",
                              "sugars_g",
                              "protein_g",
                              "sodium_mg",
                            ];
                            const isMandatory = userMandatoryIds.includes(n.id);
                            const colKey = `nutrient_${n.id}`;
                            return (
                              <th
                                key={`header-${n.id}-${idx}`}
                                data-col-key={colKey}
                                style={getColStyle(colKey)}
                                className={`sticky top-0 z-[15] h-10 py-1 ${isTableColumnsExpanded ? "px-2" : "px-0.5"} text-center border-b border-s border-slate-200/80 group/th group/tooltip table-cell cursor-help align-middle font-normal ${
                                  isMandatory
                                    ? "bg-white text-slate-700"
                                    : "bg-[#f8fafc] text-slate-700"
                                }`}
                              >
                                {renderColResizeHandle(colKey)}
                                <div className="flex flex-col items-center justify-center leading-[1.1] overflow-hidden">
                                  <span className={`${isTableColumnsExpanded ? "table-header whitespace-nowrap truncate" : "text-[11px] leading-tight whitespace-normal break-words"} font-normal max-w-full`}>
                                    {n.labelHe}
                                  </span>
                                  <span className="text-[10px] font-normal opacity-80">
                                    {n.unitHe}
                                  </span>
                                </div>
                                <div className="absolute top-full left-1/2 -translate-x-1/2 mt-1 hidden group-hover/tooltip:block bg-stone-900 text-white text-[11px] p-2.5 rounded-lg w-56 leading-normal z-[200] shadow-xl text-center pointer-events-none border border-stone-850 font-medium font-sans">
                                  ריכוז {n.labelHe} ל-100 גרם. הערכים בטבלה ובשורות הסה"כ מחושבים יחסית למשקל הרכיב בפועל.
                                </div>
                              </th>
                            );
                          })}
                          {isTableColumnsExpanded && !hideServingScenario && (
                            <th
                              data-col-key="servingScenario"
                              style={getColStyle('servingScenario')}
                              className="sticky top-0 z-[15] bg-white h-10 py-1 px-1.5 text-center border-b border-l border-stone-200 align-middle"
                              title="אם מסומן, הרכיב לא ילקח בחשבון בחישובים הראשיים (סה''כ ערכים, אלרגנים, הצהרות, בדיקה שם מסחרי ועוד) ויחשב כמיועד לדילול"
                            >
                              {renderColResizeHandle('servingScenario')}
                              <div className="flex items-center justify-center">
                                <span className="table-header text-[#1e293b] font-normal">
                                  תרחיש מנה?
                                </span>
                              </div>
                            </th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {filteredSelectedIngredients.length === 0 ? (
                          <tr>
                            <td
                              colSpan={visibleNutrients.length + (isTableColumnsExpanded && !hideServingScenario ? 6 : 5)}
                              className="p-16 text-center text-stone-400 font-bold bg-stone-50/50"
                            >
                              <div className="flex flex-col items-center gap-3">
                                <Search className="w-10 h-10 text-stone-300 stroke-[1.5]" />
                                <p className="text-base text-stone-500">
                                  לא נמצאו רכיבים התואמים את החיפוש
                                </p>
                                <button
                                  onClick={() => setIngredientFilterQuery("")}
                                  className="mt-2 text-xs text-blue-600 hover:text-blue-800 underline font-black"
                                >
                                  נקה מסננים
                                </button>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          <>
                            {/* 1. Basic ingredients listing */}
                            {basicIngredients.map((ing, bIdx) =>
                              renderIngredientRow(ing, bIdx + 1, false)
                            )}

                            {/* 3. Serving scenario ingredients listing (under standard/base summary) */}
                            {servingScenarioIngredients.map((ing, sIdx) =>
                              renderIngredientRow(ing, sIdx + 1, true)
                            )}
                          </>
                        )}
                      </tbody>
                      {filteredSelectedIngredients.length > 0 && (
                        <tfoot className="sticky bottom-0 z-[60] bg-slate-50 border-t border-slate-200 shadow-sm">
{/* 2. Basic recipe summary row */}
                            {basicIngredients.length > 0 && (
                              <>
                                <tr className="summary-row bg-[#eef5ff] hover:bg-[#e1edfd] font-black border-t-2 border-[#c7dbf4] transition-colors duration-200 group/row">
                                  {/* Order column */}
                                  <td 
                                    style={getColStyle('order', 'order')}
                                    className={`${isTableColumnsExpanded ? "sticky z-[55]" : "relative"} bg-[#eef5ff] group-hover/row:bg-[#e1edfd] py-1 px-1 text-center border-l border-[#c7dbf4] cursor-pointer transition-colors select-none`}
                                    onClick={() => setIsBasicTotalCollapsed(!isBasicTotalCollapsed)}
                                    title={isBasicTotalCollapsed ? "הרחב שורת סה\"כ" : "כווץ שורת סה\"כ"}
                                  >
                                    {renderColResizeHandle('order')}
                                    <div className="flex items-center justify-center gap-0.5 whitespace-nowrap">
                                       <button type="button" className="p-0.5 hover:bg-blue-200/60 rounded text-[#1e293b]">
                                        {isBasicTotalCollapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
                                      </button>
                                      <span className="summary-row font-rubik text-[#1e293b]">למתכון</span>
                                    </div>
                                  </td>

                                  {/* Actions column placeholder */}
                                  <td
                                    style={getColStyle('actions', 'actions')}
                                    className={`${isTableColumnsExpanded ? "sticky z-[50]" : "relative"} bg-[#eef5ff] group-hover/row:bg-[#e1edfd] py-1 px-1 text-center border-l border-[#c7dbf4] transition-colors select-none`}
                                  >
                                    {renderColResizeHandle('actions')}
                                  </td>

                                  {/* Name column */}
                                  <td 
                                    style={getColStyle('name', 'name')}
                                    className={`${isTableColumnsExpanded ? "sticky z-[40]" : "relative"} bg-[#eef5ff] group-hover/row:bg-[#e1edfd] p-1 text-right border-l border-[#c7dbf4] cursor-pointer transition-colors select-none`}
                                    onClick={() => setIsBasicTotalCollapsed(!isBasicTotalCollapsed)}
                                    title={isBasicTotalCollapsed ? "הרחב שורת למתכון" : "כווץ שורת למתכון"}
                                  >
                                    {renderColResizeHandle('name')}
                                    <span className="summary-row font-sans text-[#1e293b] leading-tight">
                                      {hideServingScenario
                                        ? "ערכים למתכון בסיסי"
                                        : servingScenarioIngredients.length > 0
                                        ? `ערכים למתכון בסיסי — לא כולל רכיבי תרחיש מנה (${activeBasicIngredients.length} רכיבים)`
                                        : `ערכים למתכון בסיסי (${activeBasicIngredients.length} רכיבים)`}
                                    </span>
                                  </td>

                                  {/* Weight column */}
                                  <td
                                    style={getColStyle('weight', 'weight')}
                                    className={`${isTableColumnsExpanded ? "sticky z-[30]" : "relative"} bg-[#eef5ff] group-hover/row:bg-[#e1edfd] p-1 text-center border-l border-[#c7dbf4] shadow-[3px_0_5px_-3px_rgba(0,0,0,0.02)] transition-colors`}
                                  >
                                    {renderColResizeHandle('weight')}
                                    {!isBasicTotalCollapsed ? (
                                      <div className="flex items-center justify-center gap-1.5 leading-none" onClick={(e) => e.stopPropagation()}>
                                        <input
                                          type="number" dir="rtl"
                                          disabled={!isTableEditingEnabled && activeEditingColumn !== "percentage"}
                                          value={
                                            tempTotalWeight !== undefined
                                              ? tempTotalWeight
                                              : totalWeight === 0 || totalWeight === undefined
                                              ? ""
                                              : Number(totalWeight.toFixed(2)).toString()
                                          }
                                          placeholder="100"
                                          min="0"
                                          step="any"
                                          onChange={(e) => {
                                            const valStr = e.target.value;
                                            setTempTotalWeight(valStr);
                                          }}
                                          onBlur={() => {
                                            if (tempTotalWeight !== "" && tempTotalWeight !== undefined) {
                                              const parsed = parseFloat(tempTotalWeight);
                                              if (!isNaN(parsed) && parsed > 0) {
                                                updateTotalWeight?.(Number(parsed.toFixed(2)));
                                              }
                                            } else if (tempTotalWeight === "") {
                                              const totalSumWeights = activeBasicIngredients.reduce((sum, ing) => sum + (ing.weight || 0), 0);
                                              updateTotalWeight?.(Number(totalSumWeights.toFixed(2)));
                                            }
                                            setTempTotalWeight(undefined);
                                          }}
                                          onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                              e.currentTarget.blur();
                                            }
                                          }}
                                          className={`numeric-input w-full max-w-[70px] px-1 text-center font-rubik font-black text-emerald-900 bg-white border border-emerald-200 rounded-lg outline-none focus:ring-4 focus:ring-emerald-500/10 cursor-text [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [appearance:textfield] ${
                                            !isTableEditingEnabled ? "opacity-60 cursor-not-allowed" : ""
                                          }`}
                                          title="לחץ לעדכון סה''כ משקל למתכון בסיס"
                                        />
                                        <span className="secondary-text font-bold text-emerald-600 uppercase">
                                          ג'
                                        </span>
                                      </div>
                                    ) : (
                                      <div className="flex items-center justify-center gap-1 leading-none">
                                        <span className="summary-row font-rubik text-emerald-955 tabular-nums">
                                          {Number((totalWeight || activeBasicIngredients.reduce((sum, ing) => sum + (ing.weight || 0), 0)).toFixed(2))}
                                        </span>
                                        <span className="secondary-text font-bold text-emerald-600 uppercase">
                                          ג'
                                        </span>
                                      </div>
                                    )}
                                  </td>

                                  {/* QUID Summary Column Cell */}
                                  <td
                                    style={getColStyle('percentage', 'percentage')}
                                    className={`${isTableColumnsExpanded ? "sticky z-[20] shadow-[-3px_0_6px_-2px_rgba(15,23,42,0.08)]" : "relative shadow-[3px_0_5px_-3px_rgba(0,0,0,0.02)]"} bg-[#eef5ff] p-1 text-center text-[#1e293b] text-xs font-black border-l border-[#c7dbf4]`}
                                  >
                                    {renderColResizeHandle('percentage')}
                                    <div className="flex items-center justify-center gap-0.5 leading-none font-sans" title="סה''כ אחוזים ממשקל ברוטו">
                                      <span className="weight-percent font-rubik text-[#1e293b]">
                                        {sumGrossPercentages.toFixed(2)}
                                      </span>
                                    </div>
                                  </td>

                                  {/* Nutrients columns */}
                                  {visibleNutrients.map((n, nIdx) => {
                                    const sumContribution = activeBasicIngredients.reduce((acc, ing) => {
                                      const factor = (ing.weight || 0) / 100;
                                      const totalInRecipe =
                                        n.id === "energy_kcal"
                                          ? ing.caloriesFactor !== undefined
                                            ? ing.caloriesFactor * (ing.weight || 0)
                                            : undefined
                                          : undefined;
                                      const originalNut = ing.nutrients?.find(nut => nut.code === n.id || nut.id === n.id);
                                      const rawVal = originalNut ? ((originalNut.value !== undefined ? originalNut.value : originalNut.amount !== undefined ? originalNut.amount : 0) * factor) : 0;
                                      const totalVal = totalInRecipe !== undefined ? totalInRecipe : rawVal;
                                      return acc + (totalVal || 0);
                                    }, 0);

                                    return (
                                      <td
                                        key={`basic-summary-cell-${n.id}-${nIdx}`}
                                        style={getColStyle(`nutrient_${n.id}`)}
                                        className="p-1 text-center text-xs text-[#1e293b] font-rubik tabular-nums font-black table-cell bg-[#eef5ff] border-b border-s border-[#dbe7f7] group/tooltip relative cursor-help"
                                      >
                                        {renderColResizeHandle(`nutrient_${n.id}`)}
                                        <span>{formatNutrientValue(sumContribution)}</span>
                                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover/tooltip:block bg-stone-900 text-white text-[11px] p-2.5 rounded-lg w-56 leading-normal z-[200] shadow-xl text-center pointer-events-none border border-stone-850 font-medium font-sans">
                                          סה"כ משקל ה-{n.labelHe} במתכון הבסיס ({n.unitHe}) - מחושב כסכום התרומות היחסיות של כל הרכיב
                                        </div>
                                      </td>
                                    );
                                  })}

                                  {isTableColumnsExpanded && !hideServingScenario && <td className="p-1 bg-[#eef5ff]"></td>}
                                </tr>

                                <tr className="bg-[#f4f8ff] hover:bg-[#e8f1ff] text-stone-700 font-medium border-t border-[#dbe7f7] transition-colors duration-200 group/row">
                                  {/* Order column */}
                                  <td 
                                    style={getColStyle('order', 'order')}
                                    className={`${isTableColumnsExpanded ? "sticky z-[55]" : "relative"} bg-[#f4f8ff] group-hover/row:bg-[#e8f1ff] py-1 px-1 text-center border-l border-[#dbe7f7] cursor-pointer transition-colors select-none`}
                                    onClick={() => setIsBasicPer100gCollapsed(!isBasicPer100gCollapsed)}
                                    title={isBasicPer100gCollapsed ? "הרחב שורת ל-100 ג'" : "כווץ שורת ל-100 ג'"}
                                  >
                                    {renderColResizeHandle('order')}
                                    <div className="flex items-center justify-center gap-0.5 whitespace-nowrap">
                                      <button type="button" className="p-0.5 hover:bg-blue-200/60 rounded text-[#1e293b]">
                                        {isBasicPer100gCollapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
                                      </button>
                                      <span className="text-[10px] font-black text-[#1e293b]">ל-100 ג'</span>
                                    </div>
                                  </td>

                                  {/* Actions column placeholder */}
                                  <td
                                    style={getColStyle('actions', 'actions')}
                                    className={`${isTableColumnsExpanded ? "sticky z-[50]" : "relative"} bg-[#f4f8ff] group-hover/row:bg-[#e8f1ff] py-1 px-1 text-center border-l border-[#dbe7f7] transition-colors select-none`}
                                  >
                                    {renderColResizeHandle('actions')}
                                  </td>

                                  {/* Name column */}
                                  <td 
                                    style={getColStyle('name', 'name')}
                                    className={`${isTableColumnsExpanded ? "sticky z-[40]" : "relative"} bg-[#f4f8ff] group-hover/row:bg-[#e8f1ff] p-1 text-right border-l border-[#dbe7f7] cursor-pointer transition-colors select-none`}
                                    onClick={() => setIsBasicPer100gCollapsed(!isBasicPer100gCollapsed)}
                                    title={isBasicPer100gCollapsed ? "הרחב שורת ל-100 ג'" : "כווץ שורת ל-100 ג'"}
                                  >
                                    {renderColResizeHandle('name')}
                                    <div className="flex flex-col gap-0 select-none leading-tight">
                                      <span className="font-sans text-xs font-black text-[#1e293b] leading-tight">
                                        שקלול ל-100 גרם (לפני ולאחר הכנה)
                                      </span>
                                      {!isBasicPer100gCollapsed && (
                                        <span className="text-[9px] text-stone-500 font-bold leading-tight">
                                          (שקלול פחת מעבדה ומחושב)
                                        </span>
                                      )}
                                    </div>
                                  </td>

                                  {/* Weight column */}
                                  <td
                                    style={getColStyle('weight', 'weight')}
                                    className={`${isTableColumnsExpanded ? "sticky z-[30]" : "relative"} bg-[#f4f8ff] group-hover/row:bg-[#e8f1ff] p-1 text-center border-l border-[#c7dbf4] shadow-[3px_0_5px_-3px_rgba(0,0,0,0.02)] transition-colors`}
                                  >
                                    {renderColResizeHandle('weight')}
                                    <div className="flex flex-col items-center justify-center text-center select-none" title="משקל סופי מוגמר לאחר תהליך ופחת">
                                      <span className="text-[9px] text-stone-400 font-bold leading-none">משקל סופי אחרי הכנה</span>
                                      <div className="flex items-center justify-center gap-1 leading-none mt-0.5">
                                        <span className="text-xs md:text-sm font-black text-[#1e293b] tabular-nums font-rubik">
                                          {(() => {
                                            const baseRecipeTotalWeight = (totalWeight && totalWeight > 0)
                                              ? totalWeight
                                              : activeBasicIngredients.reduce((sum, ing) => sum + (ing.weight || 0), 0);
                                            const finalWeight = (netWeight !== undefined && netWeight > 0)
                                              ? netWeight
                                              : baseRecipeTotalWeight;
                                            return Number(finalWeight.toFixed(2));
                                          })()}
                                        </span>
                                        <span className="text-[10px] font-bold text-blue-600 uppercase">
                                          {isLiquid ? 'מ"ל' : "ג'"}
                                        </span>
                                      </div>
                                    </div>
                                  </td>

                                  {/* QUID Summary Column Cell */}
                                  <td
                                    style={getColStyle('percentage', 'percentage')}
                                    className={`${isTableColumnsExpanded ? "sticky z-[20] shadow-[-3px_0_6px_-2px_rgba(15,23,42,0.08)]" : "relative shadow-[3px_0_5px_-3px_rgba(0,0,0,0.02)]"} bg-[#f4f8ff] group-hover/row:bg-[#e8f1ff] p-1 text-center text-[#1e293b] text-xs font-black border-l border-[#c7dbf4] transition-colors`}
                                  >
                                    {renderColResizeHandle('percentage')}
                                    <div className="flex flex-col items-center justify-center text-center select-none" title="אחוז פחת ממשקל ברוטו">
                                      <span className="text-[9px] text-stone-400 font-bold leading-none">אחוז פחת</span>
                                      <span className="text-xs font-black text-red-700 mt-0.5 tabular-nums font-rubik">
                                        {netWeight && netWeight > 0 && totalWeight > 0 && totalWeight !== netWeight
                                          ? `${(((totalWeight - netWeight) / totalWeight) * 100).toFixed(2)}%`
                                          : "0.00%"}
                                      </span>
                                    </div>
                                  </td>





                                  {/* Nutrients columns */}
                                  {visibleNutrients.map((n, nIdx) => {
                                    const sumContribution = activeBasicIngredients.reduce((acc, ing) => {
                                      const factor = (ing.weight || 0) / 100;
                                      const totalInRecipe =
                                        n.id === "energy_kcal"
                                          ? ing.caloriesFactor !== undefined
                                            ? ing.caloriesFactor * (ing.weight || 0)
                                            : undefined
                                          : undefined;
                                      const originalNut = ing.nutrients?.find(nut => nut.code === n.id || nut.id === n.id);
                                      const rawVal = originalNut ? ((originalNut.value !== undefined ? originalNut.value : originalNut.amount !== undefined ? originalNut.amount : 0) * factor) : 0;
                                      const totalVal = totalInRecipe !== undefined ? totalInRecipe : rawVal;
                                      return acc + (totalVal || 0);
                                    }, 0);

                                    const baseNet = netWeight || totalWeight;
                                    let baseValAfterLoss = 0;
                                    if (n.id === "water_g") {
                                      const weightLost = Math.max(0, totalWeight - baseNet);
                                      const afterAmount = Math.max(0, sumContribution - weightLost);
                                      baseValAfterLoss = baseNet > 0 ? (afterAmount * 100 / baseNet) : (sumContribution * 100 / (totalWeight || 1));
                                    } else {
                                      baseValAfterLoss = baseNet > 0 ? (sumContribution * 100 / baseNet) : (totalWeight > 0 ? (sumContribution * 100 / totalWeight) : 0);
                                    }

                                    const baseLossPercent = (netWeight && netWeight > 0 && totalWeight > 0)
                                      ? ((totalWeight - netWeight) / totalWeight) * 100
                                      : 0;

                                    if (n.id === "energy_kcal") {
                                      const getBaseEffectiveVal100g = (code: string) => {
                                        if (useLabValues && useLabValues[code] && labValues && labValues[code] !== undefined) {
                                          return labValues[code];
                                        }
                                        const contrib = activeBasicIngredients.reduce((acc, ing) => {
                                          const factor = (ing.weight || 0) / 100;
                                          const originalNut = ing.nutrients?.find(nut => nut.code === code || nut.id === code);
                                          return acc + (originalNut ? ((originalNut.value !== undefined ? originalNut.value : originalNut.amount !== undefined ? originalNut.amount : 0) * factor) : 0);
                                        }, 0);
                                        if (code === "water_g") {
                                          const weightLost = Math.max(0, totalWeight - baseNet);
                                          const afterAmount = Math.max(0, contrib - weightLost);
                                          return baseNet > 0 ? (afterAmount * 100 / baseNet) : (contrib * 100 / (totalWeight || 1));
                                        }
                                        return baseNet > 0 ? (contrib * 100 / baseNet) : (totalWeight > 0 ? (contrib * 100 / totalWeight) : 0);
                                      };

                                      const baseProt = getBaseEffectiveVal100g("protein_g");
                                      const baseFat = getBaseEffectiveVal100g("fat_g");
                                      const baseCarb = getBaseEffectiveVal100g("carbs_g");
                                      const baseFib = getBaseEffectiveVal100g("fiber_g");
                                      const baseAlc = getBaseEffectiveVal100g("alcohol_g");
                                      const basePoly = getBaseEffectiveVal100g("sugar_alcohols_g");

                                      const getBaseBeforeVal100g = (code: string) => {
                                        const contrib = activeBasicIngredients.reduce((acc, ing) => {
                                          const factor = (ing.weight || 0) / 100;
                                          const originalNut = ing.nutrients?.find(nut => nut.code === code || nut.id === code);
                                          return acc + (originalNut ? ((originalNut.value !== undefined ? originalNut.value : originalNut.amount !== undefined ? originalNut.amount : 0) * factor) : 0);
                                        }, 0);
                                        return totalWeight > 0 ? (contrib * 100 / totalWeight) : 0;
                                      };

                                      const beforeProt = getBaseBeforeVal100g("protein_g");
                                      const beforeFat = getBaseBeforeVal100g("fat_g");
                                      const beforeCarb = getBaseBeforeVal100g("carbs_g");
                                      const beforeFib = getBaseBeforeVal100g("fiber_g");
                                      const beforeAlc = getBaseBeforeVal100g("alcohol_g");
                                      const beforePoly = getBaseBeforeVal100g("sugar_alcohols_g");

                                      const beforeAtwaterEnergy = (beforeProt * 4) + (Math.max(0, beforeCarb - beforePoly) * 4) + (beforeFat * 9) + (beforePoly * 2.4) + (beforeAlc * 7) + (beforeFib * 2);

                                      const baseFormulatedEnergy = (baseProt * 4) + (Math.max(0, baseCarb - basePoly) * 4) + (baseFat * 9) + (basePoly * 2.4) + (baseAlc * 7) + (baseFib * 2);

                                      const finalEnergyVal = useLabValues?.['energy_kcal'] && labValues?.['energy_kcal'] !== undefined
                                        ? labValues['energy_kcal']
                                        : baseFormulatedEnergy;

                                      return (
                                        <td
                                          key={`base-analysis-cell-energy`}
                                          style={getColStyle('nutrient_energy_kcal')}
                                          className="p-1 text-center text-xs tabular-nums bg-[#f4f8ff] border-b border-s border-[#dbe7f7] relative"
                                        >
                                          {renderColResizeHandle('nutrient_energy_kcal')}
                                          {!isBasicPer100gCollapsed ? (
                                            <div className="flex flex-col gap-1 items-center justify-center">
                                              
                                              <div className="flex items-center justify-between w-full text-xs text-stone-500 font-medium border-b border-stone-100/60 pb-1 select-none">
                                                <span>לפני הכנה:</span>
                                                <span className="text-xs font-black text-black">{formatNutrientValue(beforeAtwaterEnergy)}</span>
                                              </div>
                                              <div className="flex items-center justify-between w-full text-xs text-stone-500 font-medium border-b border-stone-100/60 pb-1 select-none">
                                                <span>לאחר הכנה:</span>
                                                <span className="text-xs font-bold text-emerald-800">{formatNutrientValue(baseFormulatedEnergy)}</span>
                                              </div>

                                              <div className="flex items-center gap-1 w-full justify-between pt-0.5" onClick={e => e.stopPropagation()}>
                                                <label className="flex items-center gap-1 cursor-pointer select-none text-xs text-stone-500 font-medium">
                                                  <input
                                                    type="checkbox"
                                                    checked={!!(useLabValues && useLabValues['energy_kcal'])}
                                                    onChange={(e) => {
                                                      const checked = e.target.checked;
                                                      setUseLabValues?.(prev => ({ ...prev, 'energy_kcal': checked }));
                                                      if (checked && labValues && labValues['energy_kcal'] === undefined) {
                                                        setLabValues?.(prev => ({ ...prev, 'energy_kcal': Math.round(baseFormulatedEnergy) }));
                                                      }
                                                    }}
                                                    className="w-3 h-3 text-emerald-600 border-stone-300 rounded focus:ring-emerald-500 cursor-pointer"
                                                  />
                                                  <span>מעבדה:</span>
                                                </label>
                                                <input
                                                  type="number" dir="rtl"
                                                  disabled={!useLabValues?.['energy_kcal']}
                                                  value={labValues?.['energy_kcal'] !== undefined && labValues['energy_kcal'] !== 0 ? labValues['energy_kcal'] : ""}
                                                  placeholder={formatNutrientValue(baseFormulatedEnergy)}
                                                  onChange={(e) => {
                                                    const val = e.target.value === "" ? 0 : parseFloat(e.target.value);
                                                    if (!isNaN(val)) {
                                                      setLabValues?.(prev => ({ ...prev, 'energy_kcal': val }));
                                                    }
                                                  }}
                                                  className={`w-full max-w-[52px] px-1 py-0.5 text-center text-xs font-normal border rounded outline-none transition-all ${
                                                    useLabValues?.['energy_kcal']
                                                      ? "bg-amber-50 border-amber-300 text-amber-955 focus:ring-2 focus:ring-amber-500"
                                                      : "bg-stone-50 border-stone-200 text-stone-400 cursor-not-allowed"
                                                  }`}
                                                />
                                              </div>

                                              <div className="flex items-center justify-between w-full text-xs text-stone-500 font-medium border-t border-dashed border-stone-250 pt-1 mt-0.5 select-none">
                                                <span>ערך סופי למתכון:</span>
                                                <span className="font-black text-black">
                                                  {formatNutrientValue(finalEnergyVal)}
                                                </span>
                                              </div>
                                              <div className="flex items-center justify-between w-full text-xs text-stone-500 font-medium border-t border-dashed border-stone-250 pt-1 mt-0.5 select-none">
                                                <div className="flex items-center gap-1">
                                                  {setShowCalculationDetails && (
                                                    <button
                                                      type="button"
                                                      onClick={() => setShowCalculationDetails({
                                                        nutrientId: 'energy_kcal',
                                                        label: 'אנרגיה',
                                                        unit: 'קק"ל',
                                                        type: 'base'
                                                      })}
                                                      className="text-emerald-600 hover:text-emerald-850 transition-all active:scale-90 p-0.5 rounded hover:bg-emerald-100/50 cursor-pointer flex items-center justify-center"
                                                      title="צפה בפירוט חישוב"
                                                    >
                                                      <Eye className="w-3.5 h-3.5 shrink-0 text-emerald-500 hover:text-emerald-600" />
                                                    </button>
                                                  )}
                                                  <span>ערך לתווית:</span>
                                                </div>
                                                <span className="font-black text-black">
                                                  {formatNutrientValue(
                                                    getLabelValue(finalEnergyVal, 'energy_kcal')
                                                  )}
                                                </span>
                                              </div>
                                            </div>
                                          ) : (
                                            <div className="flex flex-col gap-0.5 items-center justify-center py-0 select-none leading-tight">
                                              <div className="flex items-center justify-between w-full text-[11px] text-stone-500 font-medium gap-1">
                                                <span>סופי:</span>
                                                <span className="font-black text-black">
                                                  {formatNutrientValue(finalEnergyVal)}
                                                </span>
                                              </div>
                                              <div className="flex items-center justify-between w-full text-[10px] text-stone-500 font-medium gap-1 border-t border-dashed border-emerald-200/60 pt-0.5">
                                                <div className="flex items-center gap-0.5">
                                                  {setShowCalculationDetails && (
                                                    <button
                                                      type="button"
                                                      onClick={() => setShowCalculationDetails({
                                                        nutrientId: 'energy_kcal',
                                                        label: 'אנרגיה',
                                                        unit: 'קק"ל',
                                                        type: 'base'
                                                      })}
                                                      className="text-emerald-600 hover:text-emerald-850 transition-all active:scale-90 p-0 rounded hover:bg-emerald-100/50 cursor-pointer flex items-center justify-center"
                                                      title="צפה בפירוט חישוב"
                                                    >
                                                      <Eye className="w-3 h-3 shrink-0 text-emerald-500 hover:text-emerald-600" />
                                                    </button>
                                                  )}
                                                  <span>תווית:</span>
                                                </div>
                                                <span className="font-black text-black">
                                                  {formatNutrientValue(getLabelValue(finalEnergyVal, 'energy_kcal'))}
                                                </span>
                                              </div>
                                            </div>
                                          )}
                                        </td>
                                      );
                                    }

                                    const finalNutVal = useLabValues?.[n.id] && labValues?.[n.id] !== undefined
                                      ? labValues[n.id]
                                      : baseValAfterLoss;

                                    return (
                                      <td
                                        key={`base-analysis-cell-${n.id}`}
                                        style={getColStyle(`nutrient_${n.id}`)}
                                        className="p-1 text-center text-xs tabular-nums bg-[#f4f8ff] border-b border-s border-[#dbe7f7] relative"
                                      >
                                        {renderColResizeHandle(`nutrient_${n.id}`)}
                                        {!isBasicPer100gCollapsed ? (
                                          <div className="flex flex-col gap-1 items-center justify-center">
                                            
                                            <div className="flex items-center justify-between w-full text-xs text-stone-500 font-medium border-b border-stone-100/60 pb-1 select-none">
                                                <span>לפני הכנה:</span>
                                                <span className="text-xs font-black text-black">{formatNutrientValue((sumContribution * 100) / (totalWeight || 1))}</span>
                                              </div>
                                              <div className="flex items-center justify-between w-full text-xs text-stone-500 font-medium border-b border-stone-100/60 pb-1 select-none">
                                                <span>לאחר הכנה:</span>
                                                <span className="text-xs font-normal text-stone-700">{formatNutrientValue(baseValAfterLoss)}</span>
                                            </div>

                                            <div className="flex items-center gap-1 w-full justify-between pt-0.5" onClick={e => e.stopPropagation()}>
                                              <label className="flex items-center gap-1 cursor-pointer select-none text-xs text-stone-500 font-medium">
                                                <input
                                                  type="checkbox"
                                                  checked={!!(useLabValues && useLabValues[n.id])}
                                                  onChange={(e) => {
                                                    const checked = e.target.checked;
                                                    setUseLabValues?.(prev => ({ ...prev, [n.id]: checked }));
                                                    if (checked && labValues && labValues[n.id] === undefined) {
                                                      setLabValues?.(prev => ({ ...prev, [n.id]: parseFloat(baseValAfterLoss.toFixed(2)) }));
                                                    }
                                                  }}
                                                  className="w-3 h-3 text-emerald-600 border-stone-300 rounded focus:ring-emerald-500 cursor-pointer"
                                                />
                                                <span>מעבדה:</span>
                                              </label>
                                              <input
                                                type="number" dir="rtl"
                                                disabled={!useLabValues?.[n.id]}
                                                value={labValues?.[n.id] !== undefined && labValues[n.id] !== 0 ? labValues[n.id] : ""}
                                                placeholder={formatNutrientValue(baseValAfterLoss)}
                                                onChange={(e) => {
                                                  const val = e.target.value === "" ? 0 : parseFloat(e.target.value);
                                                  if (!isNaN(val)) {
                                                    setLabValues?.(prev => ({ ...prev, [n.id]: val }));
                                                  }
                                                }}
                                                className={`w-full max-w-[52px] px-1 py-0.5 text-center text-[10px] font-black font-rubik border rounded outline-none transition-all ${
                                                  useLabValues?.[n.id]
                                                    ? "bg-amber-50 border-amber-300 text-amber-955 focus:ring-2 focus:ring-amber-500"
                                                    : "bg-stone-50 border-stone-200 text-stone-400 cursor-not-allowed"
                                                }`}
                                              />
                                            </div>

                                            <div className="flex items-center justify-between w-full text-xs text-stone-500 font-medium border-t border-dashed border-stone-250 pt-1 mt-0.5 select-none">
                                              <span>ערך סופי למתכון:</span>
                                              <span className="font-black text-black">
                                                {formatNutrientValue(finalNutVal)}
                                              </span>
                                            </div>
                                            <div className="flex items-center justify-between w-full text-xs text-stone-500 font-medium border-t border-dashed border-stone-250 pt-1 mt-0.5 select-none">
                                              <div className="flex items-center gap-1">
                                                {setShowCalculationDetails && (
                                                  <button
                                                    type="button"
                                                    onClick={() => setShowCalculationDetails({
                                                      nutrientId: n.id,
                                                      label: n.labelHe,
                                                      unit: n.unitHe,
                                                      type: 'base'
                                                    })}
                                                    className="text-emerald-600 hover:text-emerald-850 transition-all active:scale-90 p-0.5 rounded hover:bg-emerald-100/50 cursor-pointer flex items-center justify-center"
                                                    title="צפה בפירוט חישוב"
                                                  >
                                                    <Eye className="w-3.5 h-3.5 shrink-0 text-emerald-500 hover:text-emerald-600" />
                                                  </button>
                                                )}
                                                <span>ערך לתווית:</span>
                                              </div>
                                              <span className="font-black text-black">
                                                {formatNutrientValue(getLabelValue(finalNutVal, n.id))}
                                              </span>
                                            </div>
                                          </div>
                                        ) : (
                                          <div className="flex flex-col gap-0.5 items-center justify-center py-0 select-none leading-tight">
                                            <div className="flex items-center justify-between w-full text-[11px] text-stone-500 font-medium gap-1">
                                              <span>סופי:</span>
                                              <span className="font-black text-black">
                                                {formatNutrientValue(finalNutVal)}
                                              </span>
                                            </div>
                                            <div className="flex items-center justify-between w-full text-[10px] text-stone-500 font-medium gap-1 border-t border-dashed border-emerald-200/60 pt-0.5">
                                              <div className="flex items-center gap-0.5">
                                                {setShowCalculationDetails && (
                                                  <button
                                                    type="button"
                                                    onClick={() => setShowCalculationDetails({
                                                      nutrientId: n.id,
                                                      label: n.labelHe,
                                                      unit: n.unitHe,
                                                      type: 'base'
                                                    })}
                                                    className="text-emerald-600 hover:text-emerald-850 transition-all active:scale-90 p-0 rounded hover:bg-emerald-100/50 cursor-pointer flex items-center justify-center"
                                                    title="צפה בפירוט חישוב"
                                                  >
                                                    <Eye className="w-3 h-3 shrink-0 text-emerald-500 hover:text-emerald-600" />
                                                  </button>
                                                )}
                                                <span className="text-stone-600">תווית:</span>
                                              </div>
                                              <span className="text-emerald-955 font-black">{formatNutrientValue(getLabelValue(finalNutVal, n.id))}</span>
                                            </div>
                                          </div>
                                        )}
                                      </td>
                                    );
                                  })}

                                  {isTableColumnsExpanded && !hideServingScenario && <td className="p-1 bg-[#f4f8ff]"></td>}
                                </tr>
                              </>
                            )}

                            {/* 4. Serving scenario summary row */}
                            {servingScenarioIngredients.length > 0 && (
                              <>
                                <tr className="bg-[#f8f5ed] hover:bg-[#f3eedf] font-black border-t-2 border-amber-300 transition-colors duration-200 group/row">
                                  {/* Order column */}
                                  <td 
                                    style={getColStyle('order', 'order')}
                                    className={`${isTableColumnsExpanded ? "sticky z-[55]" : "relative"} bg-[#faf8f4] group-hover/row:bg-[#f3eedf] py-1.5 px-1 text-center border-l border-amber-200 cursor-pointer transition-colors select-none`}
                                    onClick={() => setIsServingTotalCollapsed(!isServingTotalCollapsed)}
                                    title={isServingTotalCollapsed ? "הרחב שורת סה''כ" : "כווץ שורת סה''כ"}
                                  >
                                    {renderColResizeHandle('order')}
                                    <div className="flex items-center justify-center gap-0.5 whitespace-nowrap">
                                      <button type="button" className="p-0.5 hover:bg-amber-200/60 rounded text-amber-800">
                                        {isServingTotalCollapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
                                      </button>
                                      <span className="font-rubik text-xs font-black text-amber-800">למתכון</span>
                                    </div>
                                  </td>

                                  {/* Actions column placeholder */}
                                  <td
                                    style={getColStyle('actions', 'actions')}
                                    className={`${isTableColumnsExpanded ? "sticky z-[50]" : "relative"} bg-[#faf8f4] group-hover/row:bg-[#f3eedf] py-1.5 px-1 text-center border-l border-amber-200 transition-colors select-none`}
                                  >
                                    {renderColResizeHandle('actions')}
                                  </td>

                                  {/* Name column */}
                                  <td 
                                    style={getColStyle('name', 'name')}
                                    className={`${isTableColumnsExpanded ? "sticky z-[40]" : "relative"} bg-[#faf8f4] group-hover/row:bg-[#f3eedf] p-1.5 text-right border-l border-amber-200 cursor-pointer transition-colors select-none`}
                                    onClick={() => setIsServingTotalCollapsed(!isServingTotalCollapsed)}
                                    title={isServingTotalCollapsed ? "הרחב שורת למתכון" : "כווץ שורת למתכון"}
                                  >
                                    {renderColResizeHandle('name')}
                                    <span className="font-sans text-xs md:text-sm font-black text-amber-900 leading-tight">
                                      סיקור רכיבי תרחיש מנה ({activeServingScenarioIngredients.length} רכיבים)
                                    </span>
                                  </td>

                                  {/* Weight column */}
                                  <td
                                    style={getColStyle('weight', 'weight')}
                                    className={`${isTableColumnsExpanded ? "sticky z-[30]" : "relative"} bg-[#faf8f4] group-hover/row:bg-[#f3eedf] p-1.5 text-center border-l border-amber-200 shadow-[3px_0_5px_-3px_rgba(0,0,0,0.02)] transition-colors`}
                                  >
                                    {renderColResizeHandle('weight')}
                                    <div className="flex items-center justify-center gap-1.5 leading-none">
                                       <span className="font-rubik text-xs md:text-sm font-black text-amber-955 tabular-nums">
                                         {(() => {
                                           const servingIngredientsWeight = activeServingScenarioIngredients.reduce((sum, ing) => sum + (ing.weight || 0), 0);
                                           return Number(servingIngredientsWeight.toFixed(2));
                                         })()}
                                       </span>
                                      <span className="text-[10px] md:text-xs font-bold text-amber-600 uppercase">
                                        ג'
                                      </span>
                                    </div>
                                  </td>

                                  {/* QUID Summary Column Cell */}
                                  <td
                                    style={getColStyle('percentage', 'percentage')}
                                    className={`${isTableColumnsExpanded ? "sticky z-[20] shadow-[-3px_0_6px_-2px_rgba(15,23,42,0.08)]" : "relative shadow-[3px_0_5px_-3px_rgba(0,0,0,0.02)]"} bg-[#faf8f4] group-hover/row:bg-[#f3eedf] p-1.5 text-center text-amber-850 text-xs font-black border-l border-amber-200 transition-colors`}
                                  >
                                    {renderColResizeHandle('percentage')}
                                    -
                                  </td>

                                  {/* Nutrients columns */}
                                  {visibleNutrients.map((n, nIdx) => {
                                    const sumContribution = activeServingScenarioIngredients.reduce((acc, ing) => {
                                      const factor = (ing.weight || 0) / 100;
                                      const totalInRecipe =
                                        n.id === "energy_kcal"
                                          ? ing.caloriesFactor !== undefined
                                            ? ing.caloriesFactor * (ing.weight || 0)
                                            : undefined
                                          : undefined;
                                      const originalNut = ing.nutrients?.find(nut => nut.code === n.id || nut.id === n.id);
                                      const rawVal = originalNut ? ((originalNut.value !== undefined ? originalNut.value : originalNut.amount !== undefined ? originalNut.amount : 0) * factor) : 0;
                                      const totalVal = totalInRecipe !== undefined ? totalInRecipe : rawVal;
                                      return acc + (totalVal || 0);
                                    }, 0);

                                    return (
                                      <td
                                        key={`serving-summary-cell-${n.id}-${nIdx}`}
                                        style={getColStyle(`nutrient_${n.id}`)}
                                        className="p-1.5 text-center text-xs text-amber-955 font-rubik tabular-nums font-black table-cell bg-[#f8f5ed] border-b border-amber-100 group/tooltip relative cursor-help"
                                      >
                                        {renderColResizeHandle(`nutrient_${n.id}`)}
                                        <span>{formatNutrientValue(sumContribution)}</span>
                                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover/tooltip:block bg-stone-900 text-white text-[11px] p-2.5 rounded-lg w-56 leading-normal z-[200] shadow-xl text-center pointer-events-none border border-stone-850 font-medium font-sans">
                                          סה"כ משקל ה-{n.labelHe} בתרחיש מנה ({n.unitHe}) - מחושב כסכום התרומות היחסיות של כל רכיב
                                        </div>
                                      </td>
                                    );
                                  })}

                                  {isTableColumnsExpanded && !hideServingScenario && <td className="p-1.5 bg-[#f8f5ed]"></td>}
                                </tr>

                                <tr className="bg-[#fcf9f2] hover:bg-[#f7f2e6] text-stone-700 font-medium border-t border-amber-200 transition-colors duration-200 group/row">
                                  {/* Order column */}
                                  <td 
                                    style={getColStyle('order', 'order')}
                                    className={`${isTableColumnsExpanded ? "sticky z-[55]" : "relative"} bg-[#faf8f4] group-hover/row:bg-[#f7f2e6] py-1.5 px-1 text-center border-l border-amber-200 cursor-pointer transition-colors select-none`}
                                    onClick={() => setIsServingPer100gCollapsed(!isServingPer100gCollapsed)}
                                    title={isServingPer100gCollapsed ? "הרחב שורת ל-100 ג'" : "כווץ שורת ל-100 ג'"}
                                  >
                                    {renderColResizeHandle('order')}
                                    <div className="flex items-center justify-center gap-0.5 whitespace-nowrap">
                                      <button type="button" className="p-0.5 hover:bg-amber-200/60 rounded text-amber-800">
                                        {isServingPer100gCollapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
                                      </button>
                                      <span className="text-[10px] font-black text-amber-850">ל-100 ג'</span>
                                    </div>
                                  </td>

                                  {/* Actions column placeholder */}
                                  <td
                                    style={getColStyle('actions', 'actions')}
                                    className={`${isTableColumnsExpanded ? "sticky z-[50]" : "relative"} bg-[#faf8f4] group-hover/row:bg-[#f7f2e6] py-1.5 px-1 text-center border-l border-amber-200 transition-colors select-none`}
                                  >
                                    {renderColResizeHandle('actions')}
                                  </td>

                                  {/* Name column */}
                                  <td 
                                    style={getColStyle('name', 'name')}
                                    className={`${isTableColumnsExpanded ? "sticky z-[40]" : "relative"} bg-[#faf8f4] group-hover/row:bg-[#f7f2e6] p-1.5 text-right border-l border-amber-200 cursor-pointer transition-colors select-none`}
                                    onClick={() => setIsServingPer100gCollapsed(!isServingPer100gCollapsed)}
                                    title={isServingPer100gCollapsed ? "הרחב שורת ל-100 ג'" : "כווץ שורת ל-100 ג'"}
                                  >
                                    {renderColResizeHandle('name')}
                                    <div className="flex flex-col gap-0.5 select-none leading-tight">
                                      <span className="font-sans text-xs font-black text-amber-850 leading-tight">
                                        שקלול ל-100 גרם תרחיש מוגמר
                                      </span>
                                      {!isServingPer100gCollapsed && (
                                        <span className="text-[9px] text-stone-500 font-bold leading-tight">
                                          (שקלול פחת מעבדה ומחושב בתרחיש)
                                        </span>
                                      )}
                                    </div>
                                  </td>

                                  {/* Weight column */}
                                  <td
                                    style={getColStyle('weight', 'weight')}
                                    className={`${isTableColumnsExpanded ? "sticky z-[30]" : "relative"} bg-[#faf8f4] group-hover/row:bg-[#f7f2e6] p-1.5 text-center border-l border-amber-200 shadow-[3px_0_5px_-3px_rgba(0,0,0,0.02)] transition-colors`}
                                  >
                                    {renderColResizeHandle('weight')}
                                    <div className="flex flex-col items-center justify-center text-center select-none">
                                      <span className="text-[9px] text-stone-400 font-bold leading-none">משקל סופי אחרי הכנה</span>
                                      <span className="text-xs font-black text-amber-900 mt-0.5 tabular-nums font-rubik">
                                        {(() => {
                                          const baseRecipeTotalWeight = (totalWeight && totalWeight > 0)
                                            ? totalWeight
                                            : activeBasicIngredients.reduce((sum, ing) => sum + (ing.weight || 0), 0);
                                          const baseNet = (netWeight !== undefined && netWeight > 0) ? netWeight : baseRecipeTotalWeight;
                                          const servingIngredientsGross = selectedIngredients
                                            .filter(ing => ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false)
                                            .reduce((sum, ing) => sum + (ing.weight || 0), 0);
                                          const servingGrossWeight = baseNet + servingIngredientsGross;
                                          const currentServingNet = servingNetWeight !== undefined ? servingNetWeight : servingGrossWeight;
                                          return Number(currentServingNet.toFixed(2));
                                        })()} ג'
                                      </span>
                                    </div>
                                  </td>

                                  {/* Gross percentage column */}
                                  <td
                                    style={getColStyle('percentage', 'percentage')}
                                    className={`${isTableColumnsExpanded ? "sticky z-[20] shadow-[-3px_0_6px_-2px_rgba(15,23,42,0.08)]" : "relative shadow-[3px_0_5px_-3px_rgba(0,0,0,0.02)]"} bg-[#faf8f4] group-hover/row:bg-[#f7f2e6] p-1.5 text-center border-l border-amber-200 transition-colors`}
                                  >
                                    {renderColResizeHandle('percentage')}
                                    <div className="flex flex-col items-center justify-center text-center select-none">
                                      <span className="text-[9px] text-stone-400 font-bold leading-none">אחוז פחת</span>
                                      <span className="text-xs font-black text-red-700 mt-0.5 tabular-nums">
                                        {(() => {
                                          const baseNet = netWeight || totalWeight;
                                          const servingIngredientsGross = selectedIngredients
                                            .filter(ing => ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false)
                                            .reduce((sum, ing) => sum + (ing.weight || 0), 0);
                                          const servingGrossWeight = baseNet + servingIngredientsGross;
                                          const currentServingNet = servingNetWeight !== undefined ? servingNetWeight : servingGrossWeight;
                                          const ratio = servingGrossWeight > 0 ? ((servingGrossWeight - currentServingNet) / servingGrossWeight) * 100 : 0;
                                          return ratio > 0 ? `${ratio.toFixed(1)}%` : "-";
                                        })()}
                                      </span>
                                    </div>
                                  </td>

                                  {/* Nutrients columns */}
                                  {visibleNutrients.map((n, nIdx) => {
                                    const baseNet = netWeight || totalWeight;
                                    const baseValPer100g = (useLabValues && useLabValues[n.id] && labValues && labValues[n.id] !== undefined)
                                      ? (labValues[n.id] || 0)
                                      : (() => {
                                          const contrib = activeBasicIngredients.reduce((acc, ing) => {
                                            const factor = (ing.weight || 0) / 100;
                                            const originalNut = ing.nutrients?.find(nut => nut.code === n.id || nut.id === n.id);
                                            return acc + (originalNut ? ((originalNut.value !== undefined ? originalNut.value : originalNut.amount !== undefined ? originalNut.amount : 0) * factor) : 0);
                                          }, 0);
                                          if (n.id === "water_g") {
                                            const weightLost = Math.max(0, totalWeight - baseNet);
                                            const afterAmount = Math.max(0, contrib - weightLost);
                                            return baseNet > 0 ? (afterAmount * 100 / baseNet) : (contrib * 100 / (totalWeight || 1));
                                          }
                                          return baseNet > 0 ? (contrib * 100 / baseNet) : (totalWeight > 0 ? (contrib * 100 / totalWeight) : 0);
                                        })();

                                    const baseContrib = (baseNet * baseValPer100g) / 100;

                                    const servingIngredientsContrib = selectedIngredients
                                      .filter(ing => ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false)
                                      .reduce((sum, ing) => {
                                        const nut = ing.nutrients?.find(nu => nu.code === n.id || nu.id === n.id);
                                        return sum + (nut ? (nut.value * (ing.weight || 0) / 100) : 0);
                                      }, 0);

                                    const totalNutrientValueRaw = baseContrib + servingIngredientsContrib;
                                    const servingIngredientsGross = selectedIngredients
                                      .filter(ing => ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false)
                                      .reduce((sum, ing) => sum + (ing.weight || 0), 0);
                                    const servingGrossWeight = baseNet + servingIngredientsGross;
                                    const currentServingNet = servingNetWeight !== undefined ? servingNetWeight : servingGrossWeight;

                                    let afterAmount = totalNutrientValueRaw;
                                    if (n.id === "water_g") {
                                      const weightLost = Math.max(0, servingGrossWeight - currentServingNet);
                                      afterAmount = Math.max(0, totalNutrientValueRaw - weightLost);
                                    }

                                    const servingValAfterLoss = currentServingNet > 0 ? (afterAmount * 100 / currentServingNet) : 0;
                                    const scenarioLossPercent = servingGrossWeight > 0 ? ((servingGrossWeight - currentServingNet) / servingGrossWeight) * 100 : 0;

                                    if (n.id === "energy_kcal") {
                                      const getScenarioEffectiveVal100g = (code: string) => {
                                        if (useServingLabValues && useServingLabValues[code] && servingLabValues && servingLabValues[code] !== undefined) {
                                          return servingLabValues[code];
                                        }
                                        const bVal = (useLabValues && useLabValues[code] && labValues && labValues[code] !== undefined)
                                          ? (labValues[code] || 0)
                                          : (() => {
                                              const contrib = activeBasicIngredients.reduce((acc, ing) => {
                                                const factor = (ing.weight || 0) / 100;
                                                const originalNut = ing.nutrients?.find(nut => nut.code === code || nut.id === code);
                                                return acc + (originalNut ? ((originalNut.value !== undefined ? originalNut.value : originalNut.amount !== undefined ? originalNut.amount : 0) * factor) : 0);
                                              }, 0);
                                              if (code === "water_g") {
                                                const weightLost = Math.max(0, totalWeight - baseNet);
                                                const afterAmount = Math.max(0, contrib - weightLost);
                                                return baseNet > 0 ? (afterAmount * 100 / baseNet) : (contrib * 100 / (totalWeight || 1));
                                              }
                                              return baseNet > 0 ? (contrib * 100 / baseNet) : (totalWeight > 0 ? (contrib * 100 / totalWeight) : 0);
                                            })();

                                        const bContrib = (baseNet * bVal) / 100;

                                        const sContrib = selectedIngredients
                                          .filter(ing => ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false)
                                          .reduce((sum, ing) => {
                                            const nut = ing.nutrients?.find(nu => nu.code === code || nu.id === code);
                                            return sum + (nut ? (nut.value * (ing.weight || 0) / 100) : 0);
                                          }, 0);

                                        const tNutRaw = bContrib + sContrib;
                                        let afterAmt = tNutRaw;
                                        if (code === "water_g") {
                                          const weightLost = Math.max(0, servingGrossWeight - currentServingNet);
                                          afterAmt = Math.max(0, tNutRaw - weightLost);
                                        }
                                        return currentServingNet > 0 ? (afterAmt * 100 / currentServingNet) : 0;
                                      };

                                      const scenProt = getScenarioEffectiveVal100g("protein_g");
                                      const scenFat = getScenarioEffectiveVal100g("fat_g");
                                      const scenCarb = getScenarioEffectiveVal100g("carbs_g");
                                      const scenFib = getScenarioEffectiveVal100g("fiber_g");
                                      const scenAlc = getScenarioEffectiveVal100g("alcohol_g");
                                      const scenPoly = getScenarioEffectiveVal100g("sugar_alcohols_g");

                                      const scenarioFormulatedEnergy = (scenProt * 4) + (Math.max(0, scenCarb - scenPoly) * 4) + (scenFat * 9) + (scenPoly * 2.4) + (scenAlc * 7) + (scenFib * 2);

                                      const getScenarioBeforeVal100g = (code: string) => {
                                        const bContribRaw = activeBasicIngredients.reduce((acc, ing) => {
                                          const factor = (ing.weight || 0) / 100;
                                          const originalNut = ing.nutrients?.find(nut => nut.code === code || nut.id === code);
                                          return acc + (originalNut ? ((originalNut.value !== undefined ? originalNut.value : originalNut.amount !== undefined ? originalNut.amount : 0) * factor) : 0);
                                        }, 0);
                                        const sContribRaw = selectedIngredients
                                          .filter(ing => ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false)
                                          .reduce((sum, ing) => {
                                            const nut = ing.nutrients?.find(nu => nu.code === code || nu.id === code);
                                            return sum + (nut ? (nut.value * (ing.weight || 0) / 100) : 0);
                                          }, 0);
                                        const totalGross = servingGrossWeight > 0 ? servingGrossWeight : (totalWeight || 1);
                                        return ((bContribRaw + sContribRaw) * 100) / totalGross;
                                      };

                                      const scenBeforeProt = getScenarioBeforeVal100g("protein_g");
                                      const scenBeforeFat = getScenarioBeforeVal100g("fat_g");
                                      const scenBeforeCarb = getScenarioBeforeVal100g("carbs_g");
                                      const scenBeforeFib = getScenarioBeforeVal100g("fiber_g");
                                      const scenBeforeAlc = getScenarioBeforeVal100g("alcohol_g");
                                      const scenBeforePoly = getScenarioBeforeVal100g("sugar_alcohols_g");

                                      const scenarioBeforeAtwaterEnergy = (scenBeforeProt * 4) + (Math.max(0, scenBeforeCarb - scenBeforePoly) * 4) + (scenBeforeFat * 9) + (scenBeforePoly * 2.4) + (scenAlc * 7) + (scenFib * 2);

                                      return (
                                        <td
                                          key={`scen-analysis-cell-energy`}
                                          style={getColStyle('nutrient_energy_kcal')}
                                          className="p-1.5 text-center text-xs tabular-nums bg-[#fcf9f2] border-b border-amber-100 relative"
                                        >
                                          {renderColResizeHandle('nutrient_energy_kcal')}
                                          <div className="flex flex-col gap-1 items-center justify-center">
                                            {scenarioLossPercent > 0 && (
                                              <div className="flex items-center justify-between w-full text-[10px] text-stone-500 font-sans border-b border-stone-100/60 pb-1 select-none">
                                                <span>פחת:</span>
                                                <span className="font-bold text-red-600">{scenarioLossPercent.toFixed(1)}%</span>
                                              </div>
                                            )}

                                            <div className="flex items-center justify-between w-full text-[10px] text-stone-500 font-sans border-b border-stone-100/60 pb-1 select-none" title="חישוב אנרגיה לפני הכנה ל-100 גרם (נוסחת Atwater)">
                                              <span>לפני הכנה:</span>
                                              <span className="font-bold text-stone-700">{formatNutrientValue(scenarioBeforeAtwaterEnergy)}</span>
                                            </div>

                                            <div className="flex items-center justify-between w-full text-[10px] text-amber-800 font-sans border-b border-stone-100/60 pb-1 select-none" title="חישוב אנרגיה לאחר הכנה ל-100 גרם (נוסחת Atwater)">
                                              <span>לאחר הכנה:</span>
                                              <span className="font-black text-amber-700">{formatNutrientValue(scenarioFormulatedEnergy)}</span>
                                            </div>

                                            <div className="flex items-center gap-1 w-full justify-between pt-0.5" onClick={e => e.stopPropagation()}>
                                              <label className="flex items-center gap-1 cursor-pointer select-none text-[10px] text-stone-600">
                                                <input
                                                  type="checkbox"
                                                  checked={!!(useServingLabValues && useServingLabValues['energy_kcal'])}
                                                  onChange={(e) => {
                                                    const checked = e.target.checked;
                                                    setUseServingLabValues?.(prev => ({ ...prev, 'energy_kcal': checked }));
                                                    if (checked && servingLabValues && servingLabValues['energy_kcal'] === undefined) {
                                                      setServingLabValues?.(prev => ({ ...prev, 'energy_kcal': Math.round(scenarioFormulatedEnergy) }));
                                                    }
                                                  }}
                                                  className="w-3 h-3 text-amber-600 border-stone-300 rounded focus:ring-amber-500 cursor-pointer"
                                                />
                                                <span className="font-bold">מעבדה:</span>
                                              </label>
                                              <input
                                                type="number" dir="rtl"
                                                disabled={!useServingLabValues?.['energy_kcal']}
                                                value={servingLabValues?.['energy_kcal'] !== undefined ? servingLabValues['energy_kcal'] : ""}
                                                placeholder={formatNutrientValue(scenarioFormulatedEnergy)}
                                                onChange={(e) => {
                                                  const val = e.target.value === "" ? 0 : parseFloat(e.target.value);
                                                  if (!isNaN(val)) {
                                                    setServingLabValues?.(prev => ({ ...prev, 'energy_kcal': val }));
                                                  }
                                                }}
                                                className={`w-14 px-1 py-0.5 text-center text-[10px] font-black font-rubik border rounded outline-none transition-all ${
                                                  useServingLabValues?.['energy_kcal']
                                                    ? "bg-amber-50 border-amber-300 text-amber-950 focus:ring-2 focus:ring-amber-500"
                                                    : "bg-stone-50 border-stone-200 text-stone-400 cursor-not-allowed"
                                                }`}
                                              />
                                            </div>

                                            <div className="flex items-center justify-between w-full text-[10px] font-black border-t border-dashed border-stone-250 pt-1 mt-0.5 select-none">
                                              <span className="text-stone-600">ערך סופי:</span>
                                              <span className={useServingLabValues?.['energy_kcal'] ? "text-amber-700 font-black" : "text-amber-800"}>
                                                {formatNutrientValue(
                                                  useServingLabValues?.['energy_kcal'] && servingLabValues?.['energy_kcal'] !== undefined
                                                    ? servingLabValues['energy_kcal']
                                                    : scenarioFormulatedEnergy
                                                )}
                                              </span>
                                            </div>
                                          </div>
                                        </td>
                                      );
                                    }

                                    return (
                                      <td
                                        key={`scen-analysis-cell-${n.id}`}
                                        style={getColStyle(`nutrient_${n.id}`)}
                                        className="p-1.5 text-center text-xs tabular-nums bg-[#fcf9f2] border-b border-amber-100 relative"
                                      >
                                        {renderColResizeHandle(`nutrient_${n.id}`)}
                                        {!isServingPer100gCollapsed ? (
                                          <div className="flex flex-col gap-1 items-center justify-center">
                                          {scenarioLossPercent > 0 && (
                                            <div className="flex items-center justify-between w-full text-[10px] text-stone-500 font-sans border-b border-stone-100/60 pb-1 select-none">
                                              <span>פחת:</span>
                                              <span className="font-bold text-red-600">{scenarioLossPercent.toFixed(1)}%</span>
                                            </div>
                                          )}

                                          <div className="flex items-center justify-between w-full text-[10px] text-stone-500 font-sans border-b border-stone-100/60 pb-1 select-none">
                                              <span>לאחר הכנה:</span>
                                              <span className="font-bold text-stone-700">{formatNutrientValue(servingValAfterLoss)}</span>
                                          </div>

                                          <div className="flex items-center gap-1 w-full justify-between pt-0.5" onClick={e => e.stopPropagation()}>
                                            <label className="flex items-center gap-1 cursor-pointer select-none text-[10px] text-stone-600">
                                              <input
                                                type="checkbox"
                                                checked={!!(useServingLabValues && useServingLabValues[n.id])}
                                                onChange={(e) => {
                                                  const checked = e.target.checked;
                                                  setUseServingLabValues?.(prev => ({ ...prev, [n.id]: checked }));
                                                  if (checked && servingLabValues && servingLabValues[n.id] === undefined) {
                                                    setServingLabValues?.(prev => ({ ...prev, [n.id]: parseFloat(servingValAfterLoss.toFixed(2)) }));
                                                  }
                                                }}
                                                className="w-3 h-3 text-amber-600 border-stone-300 rounded focus:ring-amber-500 cursor-pointer"
                                              />
                                              <span className="font-bold">מעבדה:</span>
                                            </label>
                                            <input
                                              type="number" dir="rtl"
                                              disabled={!useServingLabValues?.[n.id]}
                                              value={servingLabValues?.[n.id] !== undefined ? servingLabValues[n.id] : ""}
                                              placeholder={formatNutrientValue(servingValAfterLoss)}
                                              onChange={(e) => {
                                                const val = e.target.value === "" ? 0 : parseFloat(e.target.value);
                                                if (!isNaN(val)) {
                                                  setServingLabValues?.(prev => ({ ...prev, [n.id]: val }));
                                                }
                                              }}
                                              className={`w-14 px-1 py-0.5 text-center text-[10px] font-black font-rubik border rounded outline-none transition-all ${
                                                useServingLabValues?.[n.id]
                                                  ? "bg-amber-50 border-amber-300 text-amber-955 focus:ring-2 focus:ring-amber-500"
                                                  : "bg-stone-50 border-stone-200 text-stone-400 cursor-not-allowed"
                                              }`}
                                            />
                                          </div>

                                          <div className="flex items-center justify-between w-full text-[10px] font-black border-t border-dashed border-stone-250 pt-1 mt-0.5 select-none">
                                            <span className="text-stone-600">ערך סופי:</span>
                                            <span className={useServingLabValues?.[n.id] ? "text-amber-700 font-black" : "text-amber-800"}>
                                              {formatNutrientValue(
                                                useServingLabValues?.[n.id] && servingLabValues?.[n.id] !== undefined
                                                  ? servingLabValues[n.id]
                                                  : servingValAfterLoss
                                              )}
                                            </span>
                                          </div>
                                        </div>
                                        ) : (
                                          <div className="flex flex-col gap-1 items-center justify-center py-0.5 select-none">
                                            <div className="flex items-center justify-between w-full text-[11px] font-bold text-amber-900 gap-1">
                                              <span className="text-stone-600">סופי:</span>
                                              <span className={useServingLabValues?.[n.id] ? "text-amber-700 font-black" : "text-amber-900 font-bold"}>
                                                {formatNutrientValue(
                                                  useServingLabValues?.[n.id] && servingLabValues?.[n.id] !== undefined
                                                    ? servingLabValues[n.id]
                                                    : servingValAfterLoss
                                                )}
                                              </span>
                                            </div>
                                          </div>
                                        )}
                                      </td>
                                    );
                                  })}

                                  {isTableColumnsExpanded && !hideServingScenario && <td className="p-1.5 bg-amber-50/10 select-none"></td>}
                                </tr>
                              </>
                            )}
                        </tfoot>
                      )}
                    </table>
                    
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      ) : null}

      {/* Selected Ingredient Details Viewer Modal */}
      <AnimatePresence>
        {selectedDetailIngredient &&
          (() => {
            const dbFood = foods?.find(
              (f) => f.id === selectedDetailIngredient.foodId,
            );
            const isIngAdditive =
              selectedDetailIngredient.isAdditive ||
              !!selectedDetailIngredient.eNumber;
            const displayCategory = dbFood
              ? getCategoryHebrew(dbFood.category)
              : selectedDetailIngredient.technologicalRole || "כללי";
            const displaySource = dbFood
              ? getSourceHebrew(dbFood.source)
              : "רכיב משתמש";
            const displayBarcode = dbFood?.barcode || "—";
            const displayBrand =
              selectedDetailIngredient.brand ||
              dbFood?.brand ||
              "חומר גלם כללי";

            return (
              <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
                {/* Backdrop */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setSelectedDetailIngredient(null)}
                  className="absolute inset-0 bg-stone-900/60 backdrop-blur-md"
                />

                {/* Main Dialog Container */}
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 30 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 30 }}
                  transition={{ type: "spring", damping: 25, stiffness: 200 }}
                  className="relative bg-white rounded-[2rem] shadow-2xl w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden border border-stone-200"
                  dir="rtl"
                >
                  {/* Elegant Header with Emerald Gradients */}
                  <div className="px-6 py-5 bg-gradient-to-r from-emerald-600 via-emerald-700 to-teal-800 text-white flex items-center justify-between shrink-0">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="p-1 px-2.5 rounded-lg bg-white/20 text-[10px] font-black uppercase tracking-widest text-[#d1fae5]">
                          רכיב במתכון
                        </span>
                        {selectedDetailIngredient.isAdditive && (
                          <span className="p-1 px-2.5 rounded-lg bg-amber-500/30 text-[10px] font-black uppercase tracking-widest text-[#fef3c7]">
                            תוסף מזון
                          </span>
                        )}
                      </div>
                      <h3 className="text-xl md:text-2xl font-black font-sans leading-tight">
                        {selectedDetailIngredient.nameHe}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedDetailIngredient(null)}
                      className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 transition-all flex items-center justify-center text-white cursor-pointer"
                      title="סגור חלונית"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Scrollable Content wrapper */}
                  <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                      {/* RIGHT COLUMN: General Info and properties (Span 5) */}
                      <div className="md:col-span-12 lg:col-span-5 space-y-5">
                        {/* General Specifications Table */}
                        <div className="bg-stone-50 rounded-2xl p-5 border border-stone-150 relative overflow-hidden">
                          <div className="absolute top-0 right-0 w-1.5 h-full bg-emerald-500" />
                          <h4 className="text-xs font-black text-stone-500 uppercase tracking-widest mb-4 flex items-center gap-1.5">
                            <Scale className="w-3.5 h-3.5 text-emerald-600" />
                            מאפיינים ומשקלים במתכון
                          </h4>

                          <div className="space-y-3.5">
                            <div className="flex justify-between items-center text-xs">
                              <span className="font-bold text-stone-400">
                                משקל נוכחי במתכון:
                              </span>
                              <span className="font-rubik font-black text-stone-850 bg-white border border-stone-200 px-3 py-1 rounded-xl text-xs">
                                {selectedDetailIngredient.weight} ג'
                              </span>
                            </div>
                            <div className="flex justify-between items-center text-xs">
                              <span className="font-bold text-stone-400">
                                אחוז במתכון (QUID):
                              </span>
                              <span className="font-rubik font-black text-emerald-700 bg-emerald-50 border border-emerald-100 px-3 py-1 rounded-xl text-xs">
                                {totalWeight > 0
                                  ? (
                                      (selectedDetailIngredient.weight /
                                        totalWeight) *
                                      100
                                    ).toFixed(1)
                                  : "0"}
                                %
                              </span>
                            </div>
                            <div className="flex justify-between items-center text-xs">
                              <span className="font-bold text-stone-400">
                                מותג / מפיץ:
                              </span>
                              <span
                                className="font-medium text-stone-700 max-w-[150px] truncate block text-left font-sans"
                                title={displayBrand}
                              >
                                {displayBrand}
                              </span>
                            </div>
                            <span className="block border-t border-stone-150 my-1" />
                            <div className="flex justify-between items-center text-xs">
                              <span className="font-bold text-stone-400">
                                קטגוריית מזון במאגר:
                              </span>
                              <span className="font-extrabold text-[#002f5c] bg-blue-50 border border-blue-100 px-2.5 py-0.5 rounded-lg text-[10px] font-sans">
                                {displayCategory}
                              </span>
                            </div>
                            <div className="flex justify-between items-center text-xs">
                              <span className="font-bold text-stone-400">
                                מקור מידע:
                              </span>
                              <span className="font-bold text-stone-600 font-sans">
                                {displaySource}
                              </span>
                            </div>
                            <div className="flex justify-between items-center text-xs">
                              <span className="font-bold text-stone-400">
                                ברקוד / מזהה:
                              </span>
                              <span className="font-mono text-stone-500 tracking-tight text-xs direction-ltr">
                                {displayBarcode}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Detailed Composite sub-ingredients description structure */}
                        {selectedDetailIngredient.subIngredients &&
                          selectedDetailIngredient.subIngredients.length >
                            0 && (
                            <div className="bg-amber-50/50 rounded-2xl p-5 border border-amber-200/50">
                              <h4 className="text-xs font-black text-amber-800 uppercase tracking-widest mb-3 flex items-center gap-1.5 font-sans">
                                <List className="w-3.5 h-3.5" />
                                הרכב תת-רכיבים (QUID)
                              </h4>
                              <p className="text-[10px] text-stone-600 leading-relaxed mb-3 font-sans">
                                רכיב זה מוגדר כרכיב מורכב. להלן אחוז התרומה
                                הפנימי של כל תת-רכיב במוצר המקורי:
                              </p>
                              <div className="space-y-2">
                                {selectedDetailIngredient.subIngredients.map(
                                  (sub, sIdx) => {
                                    const isSubAdditive =
                                      sub.isAdditive ||
                                      !!sub.eNumber ||
                                      !!sub.technologicalRole;
                                    return (
                                      <div
                                        key={sub.id || sIdx}
                                        className="flex items-center justify-between text-xs bg-white border border-amber-100 p-2.5 rounded-xl shadow-xs font-sans"
                                      >
                                        <div className="flex flex-col">
                                          <span className="font-bold text-stone-800">
                                            {sub.nameHe}
                                          </span>
                                          {isSubAdditive && (
                                            <span className="text-[9px] font-black text-amber-700 bg-amber-50 self-start px-1.5 py-0.5 rounded border border-amber-100/50 mt-1">
                                              תוסף:{" "}
                                              {sub.technologicalRole ||
                                                "תוסף מזון"}{" "}
                                              {sub.eNumber
                                                ? `(${sub.eNumber})`
                                                : ""}
                                            </span>
                                          )}
                                        </div>
                                        <span className="font-mono text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-100 text-[10px] font-extrabold">
                                          {sub.QUIDString ||
                                            `${sub.weightPer100g}%`}
                                        </span>
                                      </div>
                                    );
                                  },
                                )}
                              </div>
                            </div>
                          )}

                        {/* Allergen Highlights */}
                        {(selectedDetailIngredient.containsAllergens &&
                          selectedDetailIngredient.containsAllergens.length >
                            0) ||
                        (selectedDetailIngredient.mayContainAllergens &&
                          selectedDetailIngredient.mayContainAllergens.length >
                            0) ? (
                            <div className="bg-rose-50/20 rounded-2xl p-5 border border-rose-100 space-y-3">
                              <h4 className="text-xs font-black text-rose-800 uppercase tracking-widest flex items-center gap-1.5 font-sans">
                                <CircleAlert className="w-4 h-4 text-rose-600" />
                                הנחיות ואזהרות אלרגנים
                              </h4>

                              <div className="flex flex-wrap gap-1.5">
                                {Array.from(
                                  new Set([
                                    ...(selectedDetailIngredient.containsAllergens || []),
                                    ...(selectedDetailIngredient.mayContainAllergens || []),
                                  ])
                                ).map((id) => {
                                  const resolved =
                                    expandedAllergens.find((a) => a.id === id) ||
                                    allergens.find((a) => a.id === id);
                                  const isContains = selectedDetailIngredient.containsAllergens?.includes(id);
                                  const isMayContain = selectedDetailIngredient.mayContainAllergens?.includes(id);
                                  
                                  const toggleAllergen = () => {
                                    const currentContains = selectedDetailIngredient.containsAllergens || [];
                                    const currentMayContain = selectedDetailIngredient.mayContainAllergens || [];
                                    
                                    let nextContains = [...currentContains];
                                    let nextMayContain = [...currentMayContain];
                                    
                                    if (isContains) {
                                        nextContains = nextContains.filter(a => a !== id);
                                        nextMayContain = [...nextMayContain, id];
                                    } else if (isMayContain) {
                                        nextMayContain = nextMayContain.filter(a => a !== id);
                                    } else {
                                        nextContains = [...nextContains, id];
                                    }
                                    
                                    setSelectedDetailIngredient({
                                        ...selectedDetailIngredient,
                                        containsAllergens: nextContains,
                                        mayContainAllergens: nextMayContain,
                                    });
                                  };

                                  return (
                                    <button
                                      key={id}
                                      onClick={toggleAllergen}
                                      style={{ fontFamily: 'Arial, "Helvetica Neue", Helvetica, sans-serif' }}
                                      className={`text-[11px] font-bold text-black border px-2 py-0.5 rounded-lg flex items-center gap-1 ${
                                        isContains 
                                          ? "bg-red-50 border-red-200" 
                                          : "bg-amber-50 border-amber-200"
                                      }`}
                                    >
                                      <span>
                                        {isContains ? "מכיל:" : "עלול להכיל:"}{" "}
                                        {(() => {
                                          let nameHe = resolved?.name_he || SUB_ALLERGENS_MAP_HE[id];
                                          if (!nameHe) {
                                            if (id === 'coconut' || id.toLowerCase().includes('coconut') || id.includes('קוקוס')) {
                                              nameHe = 'קוקוס';
                                            } else if (id.startsWith('custom-allergen-') || id.startsWith('custom_allergen_')) {
                                              const ingName = `${selectedDetailIngredient.nameHe || ''} ${selectedDetailIngredient.originalName || ''}`.toLowerCase();
                                              if (ingName.includes('קוקוס') || ingName.includes('coconut')) {
                                                nameHe = 'קוקוס';
                                              } else {
                                                nameHe = 'אלרגן מותאם';
                                              }
                                            } else {
                                              nameHe = id;
                                            }
                                          }
                                          return nameHe;
                                        })()}
                                      </span>
                                    </button>
                                  );
                                })}
                                <button
                                    onClick={() => {
                                        // This will need a better UI, for now just a prompt
                                        const newAllergenId = prompt("Enter allergen ID (e.g., milk, gluten):");
                                        if (newAllergenId && !selectedDetailIngredient.containsAllergens?.includes(newAllergenId) && !selectedDetailIngredient.mayContainAllergens?.includes(newAllergenId)) {
                                            setSelectedDetailIngredient({
                                                ...selectedDetailIngredient,
                                                containsAllergens: [...(selectedDetailIngredient.containsAllergens || []), newAllergenId],
                                            });
                                        }
                                    }}
                                    className="text-[10px] font-black bg-stone-100 text-stone-600 border border-stone-200 px-2 py-0.5 rounded-lg flex items-center gap-1.5 hover:bg-stone-200"
                                >
                                    + הוסף אלרגן
                                </button>
                              </div>
                            </div>
                        ) : (
                          <div className="bg-[#f0fdf4] rounded-2xl p-4 border border-[#bbf7d0]/45 flex items-center gap-2.5 text-xs text-emerald-800 font-extrabold pr-5 font-sans">
                            <CircleCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                            <span>
                              לא הוגדרו אלרגנים ספציפיים בחשד סיכון עבור רכיב
                              זה.
                            </span>
                          </div>
                        )}
                      </div>

                      {/* LEFT COLUMN: Detailed nutritional breakdown grid & contribution calculator (Span 7) */}
                      <div className="md:col-span-12 lg:col-span-7 space-y-4">
                        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden flex flex-col">
                          <div className="bg-stone-50 px-5 py-4 border-b border-stone-150 flex items-center justify-between">
                            <div className="space-y-0.5">
                              <h4 className="text-sm font-black text-stone-850">
                                פירוט ערכים תזונתיים ותרומתם למתכון
                              </h4>
                              <p className="text-[10px] text-stone-400 font-bold font-sans">
                                Nutritional Analysis Breakdown
                              </p>
                            </div>
                            <div className="text-left">
                              <p className="text-[9px] font-bold text-stone-400 font-sans">
                                מבוסס על משקל של:
                              </p>
                              <p className="text-xs font-black text-emerald-600 font-rubik">
                                {selectedDetailIngredient.weight} גרם
                              </p>
                            </div>
                          </div>

                          {selectedDetailIngredient.nutrients &&
                          selectedDetailIngredient.nutrients.length > 0 ? (
                            <div>
                              {/* Table Headers */}
                              <div className="grid grid-cols-12 gap-2 bg-[#f8fafc] px-5 py-2.5 border-b border-stone-150 text-[10px] font-black text-stone-400 uppercase tracking-widest text-right">
                                <div className="col-span-6">
                                  שם האב או הרכיב
                                </div>
                                <div className="col-span-3 text-center">
                                  ל-100 גרם במאגר
                                </div>
                                <div className="col-span-3 text-center font-sans">
                                  במתכון בפועל
                                </div>
                              </div>

                              {/* Scrollable list wrapper for nutrients */}
                              <div className="max-h-[350px] overflow-y-auto divide-y divide-stone-100">
                                {selectedDetailIngredient.nutrients.map(
                                  (n, nIdx) => {
                                    const isMandatory =
                                      MANDATORY_NUTRIENTS.some(
                                        (mn) =>
                                          mn.id === n.code || mn.id === n.id,
                                      );
                                    const factor =
                                      (selectedDetailIngredient.weight || 0) /
                                      100;
                                    const rawVal =
                                      n.value !== undefined ? n.value : 0;
                                    const calculatedVal = rawVal * factor;

                                    return (
                                      <div
                                        key={nIdx}
                                        className={`grid grid-cols-12 gap-2 px-5 py-3 items-center text-xs transition-colors ${
                                          isMandatory
                                            ? "bg-[#f0fdf4]/30 hover:bg-[#e8fbf0]/60"
                                            : "hover:bg-stone-50/60"
                                        }`}
                                      >
                                        <div className="col-span-6 flex items-center gap-2">
                                          {isMandatory && (
                                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                                          )}
                                          <span
                                            className={`font-black ${isMandatory ? "text-stone-850" : "text-stone-700"}`}
                                          >
                                            {n.name_he || n.name_en || n.code}
                                          </span>
                                        </div>
                                        <div className="col-span-3 text-center font-rubik font-bold text-stone-500 flex flex-col items-center justify-center">
                                          <span className="leading-tight">{formatNutrientValue(rawVal)}</span>
                                          <span className="text-[10px] font-normal text-stone-400 leading-tight mt-0.5">
                                            {getUnitHebrew(n.unit_he || n.unit_en)}
                                          </span>
                                        </div>
                                        <div
                                          className={`col-span-3 text-center font-rubik font-black flex flex-col items-center justify-center ${isMandatory ? "text-emerald-700" : "text-stone-800"}`}
                                        >
                                          <span className="leading-tight">{formatNutrientValue(calculatedVal)}</span>
                                          <span className={`text-[10px] font-semibold leading-tight mt-0.5 ${isMandatory ? "text-emerald-600/70" : "text-stone-400"}`}>
                                            {getUnitHebrew(n.unit_he || n.unit_en)}
                                          </span>
                                        </div>
                                      </div>
                                    );
                                  },
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className="p-12 text-center text-stone-400 font-bold bg-stone-50/20">
                              <div className="flex flex-col items-center gap-3">
                                <SlidersHorizontal className="w-10 h-10 text-stone-300 stroke-[1.5] animate-pulse" />
                                <p className="text-sm font-semibold text-stone-500 leading-relaxed font-sans">
                                  {isIngAdditive
                                    ? "תוסף מזון זה אינו מכיל מפת ערכים תזונתיים אצל היצרן במערכת המזון"
                                    : "לא הוזנו ערכים תזונתיים רשמיים עבור חומר גלם זה במאגר"}
                                </p>
                              </div>
                            </div>
                          )}

                          {/* Bottom stats note */}
                          {selectedDetailIngredient.nutrients &&
                            selectedDetailIngredient.nutrients.length > 0 && (
                              <div className="bg-[#f0fdf4]/50 border-t border-stone-150 p-4 shrink-0 text-[10.5px] text-[#0f5132] leading-relaxed font-sans">
                                💡 <strong>שיטת החישוב:</strong> עמודת ״במתכון
                                בפועל״ מציגה את המשקל היחסי הנתרם למתכון על בסיס
                                QUID, המשוערר ישירות ממשקל חומר הגלם היחסי (
                                {selectedDetailIngredient.weight} גרם) מתוך 100 גרם.
                              </div>
                            )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Action Footer */}
                  <div className="p-6 bg-stone-50 border-t border-stone-200 flex justify-end gap-3 rounded-b-[2rem] shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelectedDetailIngredient(null)}
                      className="px-6 py-2.5 bg-stone-900 text-white rounded-xl font-black hover:bg-stone-850 active:scale-95 transition-all text-xs tracking-wide cursor-pointer font-sans"
                    >
                      הבנתי, תודה
                    </button>
                  </div>
                </motion.div>
              </div>
            );
          })()}
      </AnimatePresence>

      {/* Selected Additive Details Viewer Modal */}
      <AnimatePresence>
        {selectedDetailAdditive &&
          (() => {
            const relevantLimits = (additiveLimits || []).filter(
              (l) =>
                l.additive_id === selectedDetailAdditive.id ||
                l.additive_id === selectedDetailAdditive.e_number,
            );

            const insCode =
              selectedDetailAdditive.ins_number ||
              selectedDetailAdditive.e_number?.replace("E", "") ||
              "—";

            return (
              <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
                {/* Backdrop */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setSelectedDetailAdditive(null)}
                  className="absolute inset-0 bg-stone-900/60 backdrop-blur-md"
                />

                {/* Main Dialog Container */}
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 30 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 30 }}
                  transition={{ type: "spring", damping: 25, stiffness: 200 }}
                  className="relative bg-white rounded-[2rem] shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden border border-stone-200"
                  dir="rtl"
                >
                  {/* Elegant Header with Amber/Orange Gradients for Regulatory Info */}
                  <div className="px-6 py-5 bg-gradient-to-r from-amber-600 via-amber-700 to-amber-800 text-white flex items-center justify-between shrink-0">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="p-1 px-2.5 rounded-lg bg-white/20 text-[10px] font-black uppercase tracking-widest text-[#fef3c7]">
                          מערך תוספי מזון
                        </span>
                        <span className="p-1 px-2.5 rounded-lg bg-orange-550/30 text-[10px] font-black uppercase tracking-widest text-emerald-100">
                          {selectedDetailAdditive.e_number}
                        </span>
                      </div>
                      <h3 className="text-xl md:text-2xl font-black font-sans leading-tight">
                        {selectedDetailAdditive.name_he}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedDetailAdditive(null)}
                      className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 transition-all flex items-center justify-center text-white cursor-pointer"
                      title="סגור חלונית"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Scrollable Content wrapper */}
                  <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                      {/* General Specs */}
                      <div className="bg-stone-50 rounded-2xl p-5 border border-stone-150 relative overflow-hidden h-full">
                        <div className="absolute top-0 right-0 w-1.5 h-full bg-amber-500" />
                        <h4 className="text-xs font-black text-stone-550 uppercase tracking-widest mb-4 flex items-center gap-1.5">
                          <Info className="w-4 h-4 text-amber-600" />
                          מידע כללי וסיווג
                        </h4>

                        <div className="space-y-4">
                          <div>
                            <p className="text-[10px] text-stone-400 font-bold mb-1">
                              שם באנגלית
                            </p>
                            <p className="font-extrabold text-stone-800 text-sm font-sans">
                              {selectedDetailAdditive.name_en || "—"}
                            </p>
                          </div>

                          <div>
                            <p className="text-[10px] text-stone-400 font-bold mb-1">
                              תפקיד טכנולוגי תקני
                            </p>
                            <span className="inline-block px-2.5 py-1 bg-amber-50 border border-amber-100 text-amber-855 rounded-lg text-xs font-extrabold">
                              {selectedDetailAdditive.category_he ||
                                "תוסף מזון"}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-4 pt-2">
                            <div>
                              <p className="text-[10px] text-stone-400 font-bold mb-1">
                                מספר INS
                              </p>
                              <p className="font-black text-stone-700 text-sm font-sans">
                                {insCode}
                              </p>
                            </div>
                            <div>
                              <p className="text-[10px] text-stone-400 font-bold mb-1">
                                חשד/סימון אלרגן
                              </p>
                              <p
                                className={`text-xs font-bold ${selectedDetailAdditive.is_allergen ? "text-red-650" : "text-stone-600"}`}
                              >
                                {selectedDetailAdditive.is_allergen
                                  ? "כן (חובה לסימון באדום)"
                                  : "לא"}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Regulatory Notes */}
                      <div className="bg-stone-50 rounded-2xl p-5 border border-stone-150 h-full">
                        <h4 className="text-xs font-black text-stone-550 uppercase tracking-widest mb-3 flex items-center gap-1.5">
                          <AlertCircle className="w-4 h-4 text-amber-600" />
                          הנחיות ומידע בטיחותי
                        </h4>
                        <p className="text-xs text-stone-600 leading-relaxed font-sans">
                          {selectedDetailAdditive.notes_he ||
                            "לא מוגדרות הנחיות מיוחדות לתוסף זה מעבר לתנאי ייצור נאותים."}
                        </p>
                      </div>
                    </div>

                    {/* Limits and Constraints */}
                    <div className="space-y-3">
                      <h4 className="text-xs font-black text-stone-550 uppercase tracking-widest flex items-center gap-1.5">
                        <SlidersHorizontal className="w-4 h-4 text-amber-600" />
                        מגבלות ריכוז מרביות במוצר מוגמר לפי קטגוריות
                      </h4>

                      {relevantLimits.length > 0 ? (
                        <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-xs">
                          <div className="grid grid-cols-12 gap-2 bg-stone-50 px-5 py-3 border-b border-stone-150 text-[10px] font-black text-stone-400 uppercase tracking-widest text-right">
                            <div className="col-span-8">קטגוריית מוצר מזון</div>
                            <div className="col-span-4 text-left">
                              ריכוז מרבי מותר
                            </div>
                          </div>
                          <div className="divide-y divide-stone-100 max-h-[220px] overflow-y-auto">
                            {relevantLimits.map((lim, idx) => {
                              const catNameHe =
                                foodCategories.find(
                                  (c) => c.id === lim.category_id,
                                )?.category_name_he ||
                                `קטגוריית קוד ${lim.category_id}`;
                              return (
                                <div
                                  key={`cat-${lim.category_id || idx}`}
                                  className="grid grid-cols-12 gap-2 px-5 py-3 items-center text-xs hover:bg-stone-50/50"
                                >
                                  <div className="col-span-8 font-black text-stone-750">
                                    {catNameHe}
                                  </div>
                                  <div className="col-span-4 text-left font-sans">
                                    {lim.is_gmp ? (
                                      <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-100 rounded text-[10.5px] font-black">
                                        GMP (כמות נאותה)
                                      </span>
                                    ) : (
                                      <span className="font-mono font-black text-amber-700">
                                        {lim.max_level_mg_kg} מ"ג / ק"ג
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <div className="bg-[#f0fdf4] rounded-2xl p-5 border border-[#bbf7d0]/40 flex gap-3 text-xs text-emerald-800 leading-relaxed font-sans">
                          <CircleCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                          <div>
                            <strong>מאושר כברירת מחדל (GMP):</strong> תוסף זה
                            מאושר לשימוש כללי בכמויות מינימליות להשגת המטרה
                            הטכנולוגית (Good Manufacturing Practice) ברוב
                            תרכובות המזון, בהתאם לדרישות החוק למניעת שימוש חורג.
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Action Footer */}
                  <div className="p-6 bg-stone-50 border-t border-stone-200 flex justify-end gap-3 rounded-b-[2rem] shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelectedDetailAdditive(null)}
                      className="px-6 py-2.5 bg-stone-900 text-white rounded-xl font-black hover:bg-stone-850 active:scale-95 transition-all text-xs tracking-wide cursor-pointer font-sans"
                    >
                      הבנתי, סגור
                    </button>
                  </div>
                </motion.div>
              </div>
            );
          })()}
      </AnimatePresence>

      {/* Weight Conversion Modal/Dialog */}
      <AnimatePresence>
        {convertingIngredientIndex !== null && (() => {
          const ing = selectedIngredients[convertingIngredientIndex];
          if (!ing) return null;

          // Compute preview conversion
          let previewWeight = convAmount || 0;
          let previewExplanation = "";
          const dens = convDensity !== undefined && convDensity !== null ? convDensity : 1.0;

          if (convAmount !== undefined && convAmount !== null) {
            switch (convUnit) {
              case 'g':
                previewWeight = convAmount;
                previewExplanation = `${convAmount} ג׳`;
                break;
              case 'kg':
                previewWeight = convAmount * 1000;
                previewExplanation = `${convAmount} ק״ג * 1000 = ${previewWeight} ג׳`;
                break;
              case 'ml':
                previewWeight = convAmount * dens;
                previewExplanation = `${convAmount} מ״ל * ${dens} (צפיפות) = ${previewWeight.toFixed(1)} ג׳`;
                break;
              case 'l':
                previewWeight = convAmount * 1000 * dens;
                previewExplanation = `${convAmount} ליטר * 1000 * ${dens} (צפיפות) = ${previewWeight.toFixed(1)} ג׳`;
                break;
              case 'cup': {
                const ml = convAmount * 240;
                previewWeight = ml * dens;
                previewExplanation = `${convAmount} כוסות * 240 מ״ל * ${dens} = ${previewWeight.toFixed(1)} ג׳`;
                break;
              }
              case 'tbsp': {
                const ml = convAmount * 15;
                previewWeight = ml * dens;
                previewExplanation = `${convAmount} כפות * 15 מ״ל * ${dens} = ${previewWeight.toFixed(1)} ג׳`;
                break;
              }
              case 'tsp': {
                const ml = convAmount * 5;
                previewWeight = ml * dens;
                previewExplanation = `${convAmount} כפיות * 5 מ״ל * ${dens} = ${previewWeight.toFixed(1)} ג׳`;
                break;
              }
              default:
                previewWeight = convAmount;
                previewExplanation = `${convAmount} ג׳`;
            }
            previewWeight = Math.round(previewWeight * 100) / 100;
          }

          const isVolumeUnit = ["ml", "l", "cup", "tbsp", "tsp"].includes(convUnit);

          return (
            <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
              {/* Backdrop */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setConvertingIngredientIndex(null)}
                className="absolute inset-0 bg-stone-900/60 backdrop-blur-md"
              />

              {/* Main Dialog Container */}
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 15 }}
                transition={{ type: "spring", duration: 0.4 }}
                className="relative bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl border border-stone-200/60 flex flex-col overflow-hidden max-h-[90vh]"
                dir="rtl"
              >
                {/* Header */}
                <div className="p-6 md:p-8 bg-emerald-650 text-white flex items-center justify-between shrink-0 relative overflow-hidden">
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.12),transparent)] pointer-events-none" />
                  <div className="flex flex-col gap-1 min-w-0">
                    <span className="text-[10px] tracking-widest font-black uppercase text-emerald-100 block">
                      מחשבון המרת מידות ומשקלים
                    </span>
                    <h3 className="font-rubik text-base md:text-lg font-black truncate max-w-[280px]">
                      {ing.nameHe}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConvertingIngredientIndex(null)}
                    className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 transition-all flex items-center justify-center text-white cursor-pointer"
                    title="סגור"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Content Container */}
                <div className="p-6 md:p-8 overflow-y-auto space-y-6">
                  {/* Amount / Quantity Inputs */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5Packed">
                      <label className="text-xs font-black text-stone-600 block">
                        כמות / ערך מספרי
                      </label>
                      <input
                        type="number" dir="rtl"
                        value={convAmount === undefined ? "" : convAmount}
                        placeholder="הזן כמות..."
                        min="0"
                        step="any"
                        onChange={(e) => setConvAmount(e.target.value === "" ? undefined : Number(e.target.value))}
                        className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl font-rubik text-sm font-black text-stone-800 focus:bg-white focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10 transition-all outline-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-black text-stone-600 block">
                        יחידת מידה
                      </label>
                      <select
                        value={convUnit}
                        onChange={(e) => setConvUnit(e.target.value)}
                        className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl text-sm font-black text-stone-800 focus:bg-white focus:border-emerald-600 transition-all cursor-pointer outline-none"
                      >
                        <option value="g">ג׳ (גרם)</option>
                        <option value="kg">ק״ג (קילוגרם)</option>
                        <optgroup label="מידות נפח (נוזל)">
                          <option value="ml">מ״ל (מיליליטר)</option>
                          <option value="l">ליטר</option>
                          <option value="cup">כוס</option>
                          <option value="tbsp">כף</option>
                          <option value="tsp">כפית</option>
                        </optgroup>
                      </select>
                    </div>
                  </div>

                  {/* Density (only for volume units) */}
                  {isVolumeUnit && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="space-y-2 bg-emerald-50/40 p-4 rounded-2xl border border-emerald-100/50"
                    >
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-black text-stone-700 block">
                          צפיפות הרכיב (גרם למ״ל)
                        </label>
                        <input
                          type="number" dir="rtl"
                          value={convDensity === undefined ? "" : convDensity}
                          placeholder="1.0"
                          min="0"
                          step="0.01"
                          onChange={(e) => setConvDensity(e.target.value === "" ? 1.0 : Number(e.target.value))}
                          className="w-24 px-3 py-1.5 bg-white border border-stone-250 rounded-xl font-rubik text-xs font-black text-stone-800 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10 transition-all outline-none text-center"
                        />
                      </div>
                      <p className="text-[10px] text-emerald-800 font-semibold leading-relaxed">
                        * יחידות נפח מומרות למשקל לפי צפיפות. 
                        מים/חלב = ~1.0 | שמן = ~0.92 | דבש = ~1.4 | קמח/סוכר בכוס = ~0.6-0.85
                      </p>
                    </motion.div>
                  )}

                  {/* Real-time Result Panel */}
                  <div className="bg-stone-50 p-5 rounded-2xl border border-stone-100/60 flex flex-col items-center justify-center gap-1">
                    <span className="text-[10px] uppercase font-black tracking-wider text-stone-400">
                      תוצאת ההמרה בגרמים:
                    </span>
                    <span className="font-rubik text-2xl md:text-3xl font-black text-stone-900 leading-none">
                      {previewWeight} ג׳
                    </span>
                    {previewExplanation && (
                      <span className="text-xs font-semibold text-stone-500 mt-2" dir="ltr">
                        {previewExplanation}
                      </span>
                    )}
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="p-6 bg-stone-50 border-t border-stone-200 flex justify-end gap-3 rounded-b-[2rem] shrink-0">
                  <button
                    type="button"
                    onClick={() => setConvertingIngredientIndex(null)}
                    className="px-5 py-2.5 bg-white border border-stone-300 text-stone-700 rounded-xl font-black hover:bg-stone-50 active:scale-95 transition-all text-xs cursor-pointer font-sans"
                  >
                    ביטל
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (updateIngredientConversion) {
                        updateIngredientConversion(
                          convertingIngredientIndex,
                          true,
                          convAmount,
                          convUnit,
                          convDensity
                        );
                      }
                      setConvertingIngredientIndex(null);
                    }}
                    className="px-6 py-2.5 bg-emerald-600 text-white rounded-xl font-black hover:bg-emerald-700 active:scale-95 transition-all text-xs tracking-wide cursor-pointer font-sans"
                  >
                    אשר המרה
                  </button>
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {selectedReplacerIngredient && (
        <SmartIngredientReplacerModal
          isOpen={!!selectedReplacerIngredient}
          onClose={() => setSelectedReplacerIngredient(null)}
          currentIngredient={selectedReplacerIngredient.ingredient}
          ingredientIndex={selectedReplacerIngredient.index}
          allFoods={foods || []}
          onSelectReplacement={(targetIdx, newFood, ratio) => {
            if (replaceIngredient) {
              replaceIngredient(targetIdx, newFood, ratio);
            } else {
              removeIngredient(targetIdx);
              addIngredient(newFood);
            }
          }}
        />
      )}

      <CompositionAnalysisModal
        isOpen={isCompositionModalOpen}
        onClose={() => setIsCompositionModalOpen(false)}
        ingredients={selectedIngredients}
        foods={foods || []}
        totalWeight={totalWeight}
      />

      <IngredientComparisonModal
        isOpen={isComparisonModalOpen}
        onOpen={() => setIsComparisonModalOpen(true)}
        onClose={() => setIsComparisonModalOpen(false)}
        foods={foods || []}
        additives={additives || []}
        selectedIngredients={selectedIngredients}
        addIngredient={addIngredient}
        allergens={allergens || []}
        expandedAllergens={expandedAllergens || []}
        comparedFoods={comparedRecipeFoods}
        onComparedFoodsChange={setComparedRecipeFoods}
        showFloatingBarWhenClosed={true}
      />
    </div>
  );
};
