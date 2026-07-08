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
} from "lucide-react";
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
import { MANDATORY_NUTRIENTS } from "../constants/nutrients";
import {
  CATEGORIES,
  getCategoryHebrew as getStandardCategoryHebrew,
} from "../constants/categories";

interface IngredientsSectionProps {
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
  updateTotalWeight?: (weight: number) => void;
  isIngredientInProductName?: (name: string | undefined) => boolean;
  updateIngredientNutrient?: (
    ingIdx: number,
    nutrientCode: string,
    newValue: number,
  ) => void;
  removeIngredient: (idx: number) => void;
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
  calorieCalculationMethod?: 'standard' | 'formulated';
  servingNetWeight?: number;
  cookingFactors?: CookingFactor[];
  selectedCookingFactorId?: string;
  setSelectedCookingFactorId?: (id: string) => void;
  setNetWeight?: (weight: number | undefined) => void;
  setManualLossPercent?: (percent: number | undefined) => void;
  recipeOverrideMode?: 'net' | 'loss';
  setRecipeOverrideMode?: (mode: 'net' | 'loss') => void;
}

const getCategoryHebrew = (category: string | undefined): string => {
  if (!category) return "כללי";
  return getStandardCategoryHebrew(category);
};

const getSourceHebrew = (source: string | undefined): string => {
  if (!source) return "אחר";
  const src = source.toLowerCase();
  if (src === "usda") return 'USDA (ארה"ב)';
  if (src === "isr") return "ISR (ישראלי)";
  if (src === "user") return "רכיב משתמש";
  return source;
};

const formatNutrientValue = (val: number) => {
  if (isNaN(val)) return "0";
  if (val === 0) return "0";
  if (val < 0.01) return "0";
  return Number(val.toFixed(2)).toString();
};

interface DisplaySubIngredientItem {
  text: string;
  isAdditive: boolean;
  weight: number;
}

const formatSubIngredientsToDisplayItems = (
  subs: SubIngredient[],
  parentIngredientName?: string,
  isIngredientInProductName?: (name: string, currentName?: string) => boolean,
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
  updateTotalWeight,
  isIngredientInProductName,
  updateIngredientNutrient,
  removeIngredient,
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
  calorieCalculationMethod = "standard",
  servingNetWeight,
  cookingFactors,
  selectedCookingFactorId,
  setSelectedCookingFactorId,
  setNetWeight,
  setManualLossPercent,
  recipeOverrideMode,
  setRecipeOverrideMode,
}) => {
  const [convertingIngredientIndex, setConvertingIngredientIndex] =
    React.useState<number | null>(null);
  const [convAmount, setConvAmount] = React.useState<number | undefined>(undefined);
  const [convUnit, setConvUnit] = React.useState<string>("g");
  const [convDensity, setConvDensity] = React.useState<number>(1.0);

  const [selectedDetailIngredient, setSelectedDetailIngredient] =
    React.useState<RecipeIngredient | null>(null);
  const [selectedDetailAdditive, setSelectedDetailAdditive] =
    React.useState<FoodAdditive | null>(null);
  const [isTableEditingEnabled, setIsTableEditingEnabled] =
    React.useState<boolean>(true);

  const [tempWeights, setTempWeights] = React.useState<Record<string, string>>({});
  const [tempPercentages, setTempPercentages] = React.useState<Record<string, string>>({});
  const [tempTotalWeight, setTempTotalWeight] = React.useState<string | undefined>(undefined);

  const grossPercentagesMap = React.useMemo(() => {
    const basicIngs = selectedIngredients.filter(ing => !ing.isServingScenario);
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
    if (Math.abs(diff) > 0.0001 && basicIngs.length > 0) {
      // Find the ingredient to adjust.
      // Prefer the largest ingredient that does NOT have a manual gross percentage.
      // If all have manual gross percentages, adjust the largest ingredient overall.
      const withoutManual = basicIngs.filter(ing => ing.grossPercentage === undefined);
      const candidates = withoutManual.length > 0 ? withoutManual : basicIngs;
      
      let maxIngId = '';
      let maxWeight = -1;
      candidates.forEach(ing => {
        if ((ing.weight || 0) > maxWeight) {
          maxWeight = ing.weight || 0;
          maxIngId = ing.instanceId;
        }
      });
      if (maxIngId && res[maxIngId] !== undefined) {
        res[maxIngId] = Number((res[maxIngId] + diff).toFixed(2));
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
      const dbFoodWithFallback = dbFood || {
        id: ing.foodId,
        source: "USER",
        sourceRecordId: ing.foodId,
        dataType: ing.isAdditive ? "additive" : "Manual",
        nameHe: ing.nameHe,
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

  const renderIngredientRow = (ing: any, displayIdx: number, isServingGroup: boolean) => {
    const originalIdx = ing.originalIndex;
    const masterFood = foods?.find(f => f.id === ing.foodId);
    const dbOriginalName = masterFood?.originalName || '';
    const rowBgClass = isServingGroup 
      ? "bg-amber-50/15 group-hover:bg-[#fefaf3]" 
      : "bg-white group-hover:bg-[#f8fafc]";
    const cellBgClass = isServingGroup
      ? "bg-[#fffdf9] group-hover:bg-[#fefaf3]"
      : "bg-white group-hover:bg-[#f8fafc]";

    return (
      <tr
        key={`ing-row-${ing.instanceId || originalIdx}-${originalIdx}`}
        className={`group transition-colors duration-200 border-b border-stone-100 ${rowBgClass}`}
      >
        {/* Order index cell */}
        <td className={`sticky right-0 z-20 ${cellBgClass} transition-colors align-middle pt-2.5 pb-2.5 px-0.5 md:pt-2.5 md:pb-2.5 w-10 md:w-14 text-center border-l border-b border-stone-200/60 shadow-[3px_0_5px_-3px_rgba(0,0,0,0.02)]`}>
          <div className="flex flex-col items-center justify-start gap-0.5">
            <div className="flex flex-col -space-y-1.5">
              <button
                onClick={() => moveIngredient(ing.originalIndex, "up")}
                disabled={ing.originalIndex === 0}
                className="p-0.5 text-stone-300 hover:text-emerald-600 disabled:opacity-20 transition-all hover:scale-110"
                title="העבר למעלה"
              >
                <ChevronUp className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => moveIngredient(ing.originalIndex, "down")}
                disabled={ing.originalIndex === selectedIngredients.length - 1}
                className="p-0.5 text-stone-300 hover:text-emerald-600 disabled:opacity-20 transition-all hover:scale-110"
                title="העבר למטה"
              >
                <ChevronDownIcon className="w-3.5 h-3.5" />
              </button>
            </div>
            <span className="text-[10px] md:text-xs font-bold text-stone-400 tracking-tighter tabular-nums leading-none">
              {displayIdx}
            </span>
          </div>
        </td>

        {/* Ingredient Name & Sub-ingredients description cell */}
        <td className={`sticky right-12 md:right-16 z-20 ${cellBgClass} transition-colors align-middle pt-2.5 pb-2.5 px-1 md:pt-2.5 md:pb-2.5 md:px-2 text-right border-l border-b border-stone-200/60 shadow-[3px_0_5px_-3px_rgba(0,0,0,0.02)] min-w-[200px] max-w-[320px]`}>
          <div className="flex flex-col gap-1 overflow-hidden">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => handleViewIngredientDetails(ing)}
                className="font-black text-stone-850 text-xs md:text-sm text-right hover:text-emerald-600 hover:underline transition-all flex items-center gap-1 min-w-0"
                title="לחץ להצגת נתוני הרכיב"
              >
                <Eye className="w-3.5 h-3.5 shrink-0 text-emerald-500 hover:text-emerald-600 cursor-pointer" />
                <span className="truncate block">
                  {ing.nameHe}
                </span>
                {isServingGroup && (
                  <span className="text-[10px] font-black bg-amber-50 text-amber-805 border border-amber-200/60 px-1.5 py-0.5 rounded-md whitespace-nowrap shadow-sm">
                    תרחיש מנה
                  </span>
                )}
              </button>

              {updateIngredientOriginalName && (
                <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                  <div className={`relative flex items-center gap-1 border rounded-lg px-2 py-1 transition-all duration-300 ${
                    ing.originalName 
                      ? "bg-emerald-50/40 hover:bg-emerald-50/70 border-emerald-200/80 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/10" 
                      : "bg-stone-50 hover:bg-stone-100/60 border-stone-200 focus-within:border-emerald-500/50"
                  }`}>
                    {ing.originalName && (
                      <span className="text-[9px] font-black bg-emerald-500 text-white px-1.5 py-0.5 rounded-md whitespace-nowrap shadow-sm shrink-0 animate-in zoom-in-95 duration-200">
                        שם מקורי
                      </span>
                    )}
                    <input
                      type="text"
                      placeholder="שם מקורי..."
                      value={ing.originalName || ""}
                      onChange={(e) => updateIngredientOriginalName(ing.originalIndex, e.target.value)}
                      className={`px-0.5 text-xs font-extrabold bg-transparent outline-none w-24 md:w-32 transition-colors duration-300 ${
                        ing.originalName ? "text-emerald-600 placeholder:text-emerald-400" : "text-stone-600 placeholder:text-stone-400"
                      }`}
                    />
                    
                    {dbOriginalName && dbOriginalName !== ing.originalName && (
                      <button
                        type="button"
                        onClick={() => updateIngredientOriginalName(ing.originalIndex, dbOriginalName)}
                        className="text-[9px] font-black bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-1 py-0.5 rounded border border-emerald-200 transition-colors shrink-0 cursor-pointer"
                        title={`שחזר שם מקורי מקטלוג הרכיב: ${dbOriginalName}`}
                      >
                        שחזר
                      </button>
                    )}
                  </div>
                </div>
              )}

              {(ing.isAdditive || !!ing.eNumber || !!ing.technologicalRole) && (
                <span
                  className="text-[10px] font-bold bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded-md border border-amber-100 whitespace-nowrap"
                  title="תפקיד טכנולוגי תקני"
                >
                  תוסף: {ing.technologicalRole || "תוסף מזון"} {ing.eNumber ? `(${ing.eNumber})` : ""}
                </span>
              )}
              {ing.brand && (
                <span className="text-[9px] font-bold bg-stone-100 text-stone-500 px-1.5 py-0.5 rounded-md border border-stone-200/50 truncate max-w-[80px]">
                  {ing.brand}
                </span>
              )}
            </div>

            {ing.subIngredients && ing.subIngredients.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-0.5">
                {formatSubIngredientsToDisplayItems(
                  ing.subIngredients,
                  ing.nameHe,
                  isIngredientInProductName
                ).map((subItem, sIdx) => (
                  <span
                    key={`sub-${ing.instanceId}-${sIdx}`}
                    className={`text-[9px] font-bold px-1 py-0.5 rounded border ${
                      subItem.isAdditive
                        ? "bg-amber-50 text-amber-700 border-amber-100"
                        : "bg-stone-50 text-stone-500 border-stone-150"
                    }`}
                  >
                    {subItem.text}
                  </span>
                ))}
              </div>
            )}

            {/* Allergen highlights within ingredient table */}
            {((ing.containsAllergens && ing.containsAllergens.length > 0) ||
              (ing.mayContainAllergens && ing.mayContainAllergens.length > 0)) ? (
              <div className="flex flex-wrap gap-1 mt-0.5">
                {Array.from(new Set([
                    ...(ing.containsAllergens || []),
                    ...(ing.mayContainAllergens || []),
                ])).map((id: string) => {
                  const resolved = expandedAllergens.find((a) => a.id === id) || allergens.find((a) => a.id === id);
                  const isContains = ing.containsAllergens?.includes(id);
                  return (
                    <span
                      key={id}
                      className={`text-[8px] font-extrabold px-1 py-0.5 rounded flex items-center gap-0.5 shrink-0 border ${
                        isContains ? "bg-red-50 text-red-700 border-red-100" : "bg-amber-50 text-amber-700 border-amber-100"
                      }`}
                    >
                      {resolved?.name_he || id} <span className="text-[8px] font-medium bg-white px-1 rounded ml-1">{isContains ? "מכיל" : "עלול"}</span>
                    </span>
                  );
                })}
              </div>
            ) : null}
          </div>
        </td>

        {/* Ingredient Weight editor input with Conversion option */}
        <td className="p-1 pt-2.5 pb-2.5 align-middle text-center border-b border-stone-200/60">
          <div className="flex flex-col items-center justify-start gap-1">
            <div className="flex items-center justify-center gap-1 focus-within:scale-[1.03] transition-all">
              <input
                type="number"
                value={
                  tempWeights[ing.instanceId] !== undefined
                    ? tempWeights[ing.instanceId]
                    : ing.weight === 0 || ing.weight === undefined
                    ? ""
                    : ing.weight.toString()
                }
                placeholder="100"
                min="0"
                step="any"
                disabled={!isTableEditingEnabled || ing.useConversion}
                onChange={(e) => {
                  const valStr = e.target.value;
                  setTempWeights((prev) => ({ ...prev, [ing.instanceId]: valStr }));
                }}
                onBlur={() => {
                  const currentTemp = tempWeights[ing.instanceId];
                  if (currentTemp === "" || currentTemp === undefined) {
                    updateIngredientWeight(ing.originalIndex, 100);
                  } else {
                    const parsed = parseFloat(parseFloat(currentTemp).toFixed(2));
                    if (!isNaN(parsed) && parsed >= 0) {
                      updateIngredientWeight(ing.originalIndex, parsed);
                    } else {
                      updateIngredientWeight(ing.originalIndex, 100);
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
                className={`w-16 md:w-20 px-1 py-0.5 text-center font-rubik text-[11px] md:text-xs font-bold rounded-md outline-none transition-all border shadow-sm [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [appearance:textfield] ${
                  isTableEditingEnabled
                    ? ing.useConversion
                      ? "bg-stone-50 border-stone-200 text-stone-400 cursor-not-allowed select-all"
                      : "bg-white border-stone-250 hover:border-stone-350 focus:border-emerald-500 text-stone-900 focus:ring-4 focus:ring-emerald-500/10"
                    : "bg-stone-50/70 border-stone-150 text-stone-550 cursor-not-allowed select-all"
                }`}
              />
              <span className="text-[9px] md:text-[10px] font-bold text-stone-400 uppercase tracking-widest leading-none">
                ג'
              </span>
            </div>

            {/* Custom interactive badge/toggle for conversion on desktop */}
            <div className="flex flex-col items-center gap-0.5 select-none font-sans mt-0.5">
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
                className={`flex items-center gap-1 px-1 py-0.5 rounded-full border text-[9px] md:text-[10px] font-bold tracking-wide transition-all cursor-pointer ${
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
                    className="text-[10px] font-black text-emerald-650 hover:text-emerald-800 underline flex items-center gap-0.5 leading-none cursor-pointer"
                  >
                    ✏️ ערוך המרה
                  </button>
                  {ing.originalConversionDetail && (
                    <span
                      className="text-[9px] font-bold text-emerald-800 bg-emerald-50/70 px-1.5 py-0.5 rounded leading-none border border-emerald-100/40 max-w-[130px] truncate block text-center mt-0.5"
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

        {/* Gross Percentage Column */}
        <td className="p-1 pt-2.5 pb-2.5 align-middle text-center border-b border-stone-200/60">
          {ing.isServingScenario ? (
            <span className="text-stone-400 text-xs">-</span>
          ) : (
            <div className="flex flex-col items-center justify-start gap-1">
              <div className="flex items-center justify-center gap-1 focus-within:scale-[1.03] transition-all">
                <input
                  type="number"
                  value={
                    tempPercentages[ing.instanceId] !== undefined
                      ? tempPercentages[ing.instanceId]
                      : ing.grossPercentage !== undefined
                      ? (grossPercentagesMap[ing.instanceId] !== undefined ? grossPercentagesMap[ing.instanceId].toString() : ing.grossPercentage.toString())
                      : ""
                  }
                  placeholder={
                    grossPercentagesMap[ing.instanceId] !== undefined
                      ? grossPercentagesMap[ing.instanceId].toFixed(2)
                      : (totalWeight > 0 ? ((ing.weight / totalWeight) * 100).toFixed(1) : "0")
                  }
                  min="0"
                  max="100"
                  step="any"
                  disabled={!isTableEditingEnabled}
                  onChange={(e) => {
                    const valStr = e.target.value;
                    setTempPercentages((prev) => ({ ...prev, [ing.instanceId]: valStr }));
                  }}
                  onBlur={() => {
                    const currentTemp = tempPercentages[ing.instanceId];
                    if (currentTemp === "" || currentTemp === undefined) {
                      updateIngredientGrossPercentage?.(ing.originalIndex, undefined);
                    } else {
                      const parsed = parseFloat(parseFloat(currentTemp).toFixed(2));
                      if (!isNaN(parsed) && parsed >= 0) {
                        updateIngredientGrossPercentage?.(ing.originalIndex, parsed);
                      } else {
                        updateIngredientGrossPercentage?.(ing.originalIndex, undefined);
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
                  className={`w-16 md:w-20 px-1 py-0.5 text-center font-rubik text-[11px] md:text-xs font-bold rounded-md outline-none transition-all border shadow-sm [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [appearance:textfield] ${
                    isTableEditingEnabled
                      ? ing.grossPercentage !== undefined
                        ? "bg-blue-50 border-blue-250 text-blue-900 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 cursor-text font-black"
                        : "bg-white border-stone-250 hover:border-stone-350 focus:border-emerald-500 text-stone-900 focus:ring-4 focus:ring-emerald-500/10 cursor-text"
                      : "bg-stone-50/70 border-stone-150 text-stone-550 cursor-not-allowed select-all"
                  }`}
                />
                <span className="text-[9px] md:text-[10px] font-bold text-stone-400 uppercase tracking-widest leading-none">
                  %
                </span>
              </div>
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

          return (
            <td
              key={`cell-${n.id}-${nIdx}`}
              className="p-1 pt-2.5 pb-2.5 align-middle text-center text-xs text-stone-500 font-rubik tabular-nums font-semibold hover:bg-stone-50/50 table-cell border-b border-stone-200/60"
            >
              {isTableEditingEnabled ? (
                <div className="flex flex-col items-center justify-start gap-0.5">
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={raw100gVal === 0 ? "" : raw100gVal}
                    placeholder="0"
                    onChange={(e) => {
                      const val = e.target.value === "" ? 0 : Number(e.target.value);
                      if (updateIngredientNutrient) {
                        updateIngredientNutrient(ing.originalIndex, n.id, val);
                      }
                    }}
                    className="w-16 px-1 py-0.5 text-center font-rubik text-xs font-black bg-white border border-stone-250 hover:border-stone-350 focus:border-blue-500 rounded-md outline-none transition-all text-stone-900 shadow-sm [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [appearance:textfield]"
                  />
                  <div className="relative group/tooltip inline-block" title={`הערך המוצג (סה"כ) הוא יחסי למשקל הרכיב בפועל במתכון (${Number((ing.weight || 0).toFixed(2))} גרם)`}>
                    <span className="text-[9px] font-bold text-stone-400 whitespace-nowrap cursor-help border-b border-dotted border-stone-300">
                      סה"כ: {totalVal !== undefined ? formatNutrientValue(totalVal) : "-"}
                    </span>
                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover/tooltip:block bg-stone-900 text-white text-[10px] px-2 py-1 rounded-md whitespace-nowrap z-[200] shadow-md pointer-events-none font-bold text-center font-sans">
                      יחסי למשקל הרכיב בפועל ({Number((ing.weight || 0).toFixed(2))} ג')
                    </div>
                  </div>
                </div>
              ) : (
                <div className="relative group/tooltip inline-block" title={`הערך המוצג (סה"כ) הוא יחסי למשקל הרכיב בפועל במתכון (${Number((ing.weight || 0).toFixed(2))} גרם)`}>
                  <span className="text-stone-600 font-semibold tabular-nums cursor-help border-b border-dotted border-stone-250">
                    {totalVal !== undefined ? formatNutrientValue(totalVal) : "-"}
                  </span>
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover/tooltip:block bg-stone-900 text-white text-[10px] px-2 py-1 rounded-md whitespace-nowrap z-[200] shadow-md pointer-events-none font-bold text-center font-sans">
                    יחסי למשקל הרכיב בפועל ({Number((ing.weight || 0).toFixed(2))} ג')
                  </div>
                </div>
              )}
            </td>
          );
        })}

        {/* QUID percent calculate cell */}
        <td className="p-1 pt-2.5 pb-2.5 align-middle text-center bg-stone-50/20 border-b border-stone-200/60">
          {isServingGroup ? (
            <span className="font-rubik text-[10px] md:text-xs font-bold text-stone-300">-</span>
          ) : (
            <div className="flex flex-col items-center gap-0.5 justify-start">
              <span className="font-rubik text-[10px] md:text-xs font-bold text-stone-850 tabular-nums">
                {totalWeight > 0 ? `${Math.round(((ing.weight || 0) / totalWeight) * 100)}%` : "0%"}
              </span>
              <label
                className="flex items-center gap-1 text-[8px] font-medium text-stone-550 cursor-pointer select-none"
                title="האם להציג את האחוז בסוגריים ברשימת הרכיבים"
              >
                <input
                  type="checkbox"
                  checked={
                    ing.showQidOnLabel !== undefined
                      ? ing.showQidOnLabel
                      : isIngredientInProductName
                        ? isIngredientInProductName(ing.nameHe)
                        : false
                  }
                  onChange={(e) => {
                    if (updateIngredientShowQidOnLabel) {
                      updateIngredientShowQidOnLabel(ing.originalIndex, e.target.checked);
                    }
                  }}
                  className="w-2.5 h-2.5 text-emerald-600 border-stone-300 rounded focus:ring-emerald-500 cursor-pointer"
                />
                <span className="whitespace-nowrap leading-none">סוגריים</span>
              </label>
            </div>
          )}
        </td>

        {/* Checkbox show on label */}
        <td className="p-1 pt-2.5 pb-2.5 align-middle text-center border-b border-stone-200/60">
          <div className="flex justify-center items-start pt-1">
            <button
              type="button"
              disabled={!isTableEditingEnabled}
              onClick={() => updateIngredientShowOnLabel(ing.originalIndex, !ing.showOnLabel)}
              className={`w-9 h-5 rounded-full relative transition-all ${
                !isTableEditingEnabled ? "opacity-40 cursor-not-allowed" : "cursor-pointer hover:scale-105"
			  } ${ing.showOnLabel !== false ? "bg-emerald-600" : "bg-stone-200"}`}
            >
              <div
                className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-all ${ing.showOnLabel !== false ? "right-4.5" : "right-0.5"}`}
              />
            </button>
          </div>
        </td>

        {/* Toggle for Portion Scenario (תרחיש מנה) */}
        <td className="p-1 pt-2.5 pb-2.5 align-middle text-center border-b border-stone-200/60">
          <div className="flex justify-center items-start pt-1">
            <button
              type="button"
              disabled={!isTableEditingEnabled}
              onClick={() =>
                updateIngredientServingScenario &&
                updateIngredientServingScenario(ing.originalIndex, !ing.isServingScenario)
              }
              className={`w-9 h-5 rounded-full relative transition-all ${
                !isTableEditingEnabled ? "opacity-40 cursor-not-allowed" : "cursor-pointer hover:scale-105"
			  } ${ing.isServingScenario ? "bg-amber-500" : "bg-stone-200"}`}
              title="סמן כרכיב מיועד לתרחיש מנה (לא יחושב בערכים הראשיים, מיונים, אלרגנים, הצהרות)"
            >
              <div
                className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-all ${ing.isServingScenario ? "right-4.5" : "right-0.5"}`}
              />
            </button>
          </div>
        </td>

        {/* Delete Action button */}
        <td className="p-1 pt-2.5 pb-2.5 align-middle text-center border-b border-stone-200/60">
          <div className="flex justify-center items-start pt-0.5">
            <button
              type="button"
              onClick={() => removeIngredient(ing.originalIndex)}
              className="p-1.5 text-stone-300 hover:text-red-500 hover:bg-red-50 border border-transparent hover:border-red-150/40 rounded-xl transition-all active:scale-95"
              title="מחק רכיב מהמתכון"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </td>
      </tr>
    );
  };

  const renderIngredientCard = (ing: any, displayIdx: number, isServingGroup: boolean) => {
    const originalIdx = ing.originalIndex;
    const masterFood = foods?.find(f => f.id === ing.foodId);
    const dbOriginalName = masterFood?.originalName || '';
    return (
      <div
        key={`ing-card-${ing.instanceId || originalIdx}-${originalIdx}`}
        className="bg-white rounded-3xl p-5 border border-stone-200 hover:shadow-lg hover:border-emerald-300 transition-all duration-300 cursor-pointer relative"
      >
        <div className="flex justify-between items-start mb-4">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-[#f1f5f9] font-rubik text-xs font-black text-stone-500 flex items-center justify-center">
              {displayIdx}
            </span>
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => handleViewIngredientDetails(ing)}
                  className="font-black text-stone-880 text-sm leading-tight hover:text-emerald-600 hover:underline text-right transition-all flex items-center gap-1 min-w-0 animate-in fade-in duration-250"
                  title="לחץ להצגת נתוני הרכיב"
                >
                  <Eye className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                  <span className="truncate block font-black text-stone-800 text-sm leading-tight">
                    {ing.nameHe}
                  </span>
                </button>

                {updateIngredientOriginalName && (
                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <div className={`relative flex items-center gap-1 border rounded-lg px-2 py-1 transition-all duration-300 ${
                      ing.originalName 
                        ? "bg-emerald-50/40 hover:bg-emerald-50/70 border-emerald-200/80 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/10" 
                        : "bg-stone-50 hover:bg-stone-100/60 border-stone-200/60 focus-within:border-emerald-500/50"
                    }`}>
                      {ing.originalName && (
                        <span className="text-[9px] font-black bg-emerald-500 text-white px-1.5 py-0.5 rounded-md whitespace-nowrap shadow-sm shrink-0 animate-in zoom-in-95 duration-200">
                          שם מקורי
                        </span>
                      )}
                      <input
                        type="text"
                        placeholder="שם מקורי..."
                        value={ing.originalName || ""}
                        onChange={(e) => updateIngredientOriginalName(ing.originalIndex, e.target.value)}
                        className={`px-0.5 text-xs font-extrabold bg-transparent outline-none w-20 animate-in fade-in duration-200 transition-colors duration-300 ${
                          ing.originalName ? "text-emerald-600 placeholder:text-emerald-400" : "text-stone-600 placeholder:text-stone-400"
                        }`}
                      />
                      {dbOriginalName && dbOriginalName !== ing.originalName && (
                        <button
                          type="button"
                          onClick={() => updateIngredientOriginalName(ing.originalIndex, dbOriginalName)}
                          className="text-[8px] font-black bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-1 py-0.5 rounded border border-emerald-200 transition-colors shrink-0 cursor-pointer"
                          title={`שחזר שם מקורי: ${dbOriginalName}`}
                        >
                          שחזר
                        </button>
                      )}
                    </div>
                  </div>
                )}
                {(ing.isAdditive || !!ing.eNumber || !!ing.technologicalRole) && (
                  <span className="text-[9px] font-bold bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded-md border border-amber-100 whitespace-nowrap">
                    {ing.technologicalRole || "תוסף מזון"}{" "}
                    {ing.eNumber ? `(${ing.eNumber})` : ""}
                  </span>
                )}
              </div>
              {ing.brand && (
                <span className="text-[10px] text-stone-400 font-bold truncate max-w-[120px] mt-0.5">
                  {ing.brand}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setExpandedIngredientIndices((prev) =>
                prev.includes(originalIdx)
                  ? prev.filter((i) => i !== originalIdx)
                  : [...prev, originalIdx]
              );
            }}
            className="p-1 rounded-lg text-stone-400 hover:bg-stone-50 flex items-center justify-center border border-stone-100 hover:border-stone-200 transition-colors"
            title="הצג מידע נוסף ורכיבים מורכבים"
          >
            <Info className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Weight Field inside card with Conversion option */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs text-stone-450 font-bold">משקל רכיב:</span>
              <div className="flex items-center gap-1.5 animate-in fade-in duration-200">
                <div className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl border transition-all ${
                  ing.useConversion 
                    ? 'bg-stone-50 border-stone-200 text-stone-400 select-all' 
                    : 'bg-stone-50 border-stone-100 focus-within:border-emerald-500'
                }`}>
                  <input
                    type="number"
                    value={
                      tempWeights[ing.instanceId] !== undefined
                        ? tempWeights[ing.instanceId]
                        : ing.weight === 0 || ing.weight === undefined
                        ? ""
                        : ing.weight.toString()
                    }
                    placeholder="100"
                    min="0"
                    step="any"
                    disabled={ing.useConversion}
                    onChange={(e) => {
                      const valStr = e.target.value;
                      setTempWeights((prev) => ({ ...prev, [ing.instanceId]: valStr }));
                    }}
                    onBlur={() => {
                      const currentTemp = tempWeights[ing.instanceId];
                      if (currentTemp === "" || currentTemp === undefined) {
                        updateIngredientWeight(ing.originalIndex, 100);
                      } else {
                        const parsed = parseFloat(parseFloat(currentTemp).toFixed(2));
                        if (!isNaN(parsed) && parsed >= 0) {
                          updateIngredientWeight(ing.originalIndex, parsed);
                        } else {
                          updateIngredientWeight(ing.originalIndex, 100);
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
                    className={`w-16 bg-transparent text-center font-rubik text-[11px] md:text-xs font-bold outline-none [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [appearance:textfield] ${
                      ing.useConversion ? 'text-stone-400 cursor-not-allowed' : 'text-stone-850'
                    }`}
                  />
                  <span className="text-[10px] font-black text-stone-400 uppercase">ג'</span>
                </div>
              </div>
            </div>
          </div>

            {/* Weight conversion checkbox and edit/details for mobile card */}
            <div className="flex flex-col gap-1.5 bg-stone-50/50 p-3 rounded-2xl border border-stone-100/80 font-sans">
              <div className="flex items-center justify-between w-full select-none">
                <span className="text-xs font-black text-stone-700">המרת מידות ומשקל:</span>
                <button
                  type="button"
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
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-black tracking-wide transition-all cursor-pointer ${
                    ing.useConversion
                      ? "bg-emerald-50 border-emerald-250 text-emerald-800 shadow-sm shadow-emerald-100"
                      : "bg-white border-stone-200 text-stone-655 hover:bg-stone-50"
                  }`}
                >
                  <div className={`w-3 h-3 rounded-full flex items-center justify-center border transition-all ${
                    ing.useConversion ? "bg-emerald-600 border-emerald-600" : "bg-white border-stone-300"
                  }`}>
                    {ing.useConversion && (
                      <div className="w-1.5 h-1.5 bg-white rounded-full" />
                    )}
                  </div>
                  <span>{ing.useConversion ? "פעיל" : "לא פעיל"}</span>
                </button>
              </div>
          </div>

          {/* QUID inside card */}
          <div className="flex items-center justify-between">
            <span className="text-xs text-stone-400 font-bold">אחוז במתכון (QUID):</span>
            {isServingGroup ? (
              <span className="font-rubik text-xs font-bold text-stone-300">-</span>
            ) : (
              <div className="flex items-center gap-3">
                <span className="font-rubik text-xs font-bold text-emerald-600">
                  {totalWeight > 0 ? `${Math.round(((ing.weight || 0) / totalWeight) * 100)}%` : "0%"}
                </span>
                <label className="flex items-center gap-1 text-[9px] text-stone-500 font-bold cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={
                      ing.showQidOnLabel !== undefined
                        ? ing.showQidOnLabel
                        : isIngredientInProductName
                          ? isIngredientInProductName(ing.nameHe)
                          : false
                    }
                    onChange={(e) => {
                      if (updateIngredientShowQidOnLabel) {
                        updateIngredientShowQidOnLabel(ing.originalIndex, e.target.checked);
                      }
                    }}
                    className="w-3.5 h-3.5 text-emerald-600 border-stone-300 rounded focus:ring-emerald-500 cursor-pointer"
                  />
                  <span>בסוגריים בתווית?</span>
                </label>
              </div>
            )}
          </div>

          {/* Allergens within Card */}
          {((ing.containsAllergens && ing.containsAllergens.length > 0) ||
            (ing.mayContainAllergens && ing.mayContainAllergens.length > 0)) && (
            <div className="pt-2 border-t border-stone-100 flex flex-wrap gap-1">
              {Array.from(new Set([
                    ...(ing.containsAllergens || []),
                    ...(ing.mayContainAllergens || []),
              ])).map((id: string) => {
                const resolved = expandedAllergens.find((a) => a.id === id) || allergens.find((a) => a.id === id);
                const isContains = ing.containsAllergens?.includes(id);
                return (
                  <span
                    key={id}
                    className={`text-[8px] font-extrabold px-1.5 py-0.5 rounded-md flex items-center gap-0.5 shrink-0 border ${
                      isContains ? "bg-red-50 text-red-700 border-red-100" : "bg-amber-50 text-amber-700 border-amber-100"
                    }`}
                  >
                    {resolved?.name_he || id} <span className="text-[8px] font-medium bg-white px-1 rounded ml-1">{isContains ? "מכיל" : "עלול"}</span>
                  </span>
                );
              })}
            </div>
          )}

          {/* Standard Core Nutrients summary row inside card */}
          <div className="pt-3 border-t border-stone-100 grid grid-cols-4 gap-1">
            {MANDATORY_NUTRIENTS.slice(0, 4).map((n) => {
              const originalNut = ing.nutrients?.find((nut) => nut.code === n.id || nut.id === n.id);
              const factor = (ing.weight || 0) / 100;
              const val = originalNut
                ? (originalNut.value !== undefined
                    ? originalNut.value
                    : originalNut.amount !== undefined
                      ? originalNut.amount
                      : 0) * factor
                : 0;
              return (
                <div
                  key={n.id}
                  className="bg-[#f8fafc] p-1 rounded-lg border border-stone-100 flex flex-col items-center"
                >
                  <span className="text-[8px] font-black text-stone-400 uppercase tracking-tighter">
                    {n.labelHe}
                  </span>
                  <span className="text-stone-800 font-rubik font-black text-[10px] mt-0.5">
                    {formatNutrientValue(val)}
                  </span>
                </div>
              );
            })}
          </div>

          <AnimatePresence>
            {expandedIngredientIndices.includes(originalIdx) && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden pb-4"
              >
                {ing.subIngredients && ing.subIngredients.length > 0 && (
                  <div className="space-y-2 mb-4">
                    <p className="text-[10px] font-black text-amber-600 uppercase tracking-widest">
                      רכיבים מורכבים:
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {formatSubIngredientsToDisplayItems(
                        ing.subIngredients,
                        ing.nameHe,
                        isIngredientInProductName
                      ).map((subItem, sIdx) => (
                        <span
                          key={`sub-${ing.instanceId}-${sIdx}`}
                          className={`text-[9px] font-bold px-2 py-1 rounded-lg border ${
                            subItem.isAdditive
                              ? "bg-amber-50 text-amber-700 border-amber-100"
                              : "bg-stone-50 text-stone-500 border-stone-200"
                          }`}
                        >
                          {subItem.text}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="border-t border-stone-100 pt-3 flex items-center justify-between text-xs text-stone-550">
                  <span className="font-bold">תפקיד טכנולוגי:</span>
                  <span>
                    {ing.isAdditive || !!ing.eNumber || !!ing.technologicalRole
                      ? ing.technologicalRole || "תוסף מזון"
                      : "רכיב מזון רגיל"}
                  </span>
                </div>
                <div className="pt-2 flex items-center justify-between text-xs text-stone-550">
                  <span className="font-bold">מציג בתווית:</span>
                  <button
                    type="button"
                    onClick={() => updateIngredientShowOnLabel(originalIdx, !ing.showOnLabel)}
                    className={`w-9 h-5 rounded-full relative transition-all ${
                      ing.showOnLabel !== false ? "bg-emerald-600" : "bg-stone-200"
                    }`}
                  >
                    <div
                      className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-all ${ing.showOnLabel !== false ? "right-4.5" : "right-0.5"}`}
                    />
                  </button>
                </div>
                <div className="pt-2 flex items-center justify-between text-xs text-stone-550">
                  <span className="font-bold">תרחיש מנה?</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateIngredientServingScenario &&
                      updateIngredientServingScenario(originalIdx, !ing.isServingScenario)
                    }
                    className={`px-2 py-1 rounded-md text-[10px] font-black tracking-wider transition-colors border ${ing.isServingScenario ? "bg-amber-50 border-amber-100 text-amber-805" : "bg-stone-100 border-transparent text-stone-555"}`}
                    title="אם מסומן, הרכיב לא ילקח בחשבון בחישובים הראשיים (סה''כ ערכים, אלרגנים, הצהרות)"
                  >
                    {ing.isServingScenario ? "כן" : "לא"}
                  </button>
                </div>
                <div className="pt-3 flex justify-end">
                  <button
                    type="button"
                    onClick={() => removeIngredient(originalIdx)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 text-red-650 hover:bg-red-100 border border-red-150/50 rounded-lg text-xs font-black transition-all"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    מחק רכיב
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    );
  };

  return (
    <div className="pt-2 mt-2">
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
                    <div className="max-h-[400px] overflow-y-auto overflow-x-hidden scrollbar-hide">
                      <div className="p-3 border-b border-stone-50 bg-stone-50/50 flex items-center justify-between">
                        <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest px-3">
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
                      <div className="grid grid-cols-1 divide-y divide-stone-50">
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
                      {/* Dynamic Add custom ingredient helper as footer when search yields results */}
                      <div className="p-3 bg-stone-50 border-t border-stone-100 flex items-center justify-between gap-4 px-5">
                        <span className="text-[11px] text-stone-550 font-bold">
                          האם הרכיב הספציפי שחיפשת חסר?
                        </span>
                        <button
                          type="button"
                          onClick={() => onAddNewIngredient(searchTerm)}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 active:scale-95 text-emerald-800 font-black text-[11px] rounded-xl shadow-sm transition-all border border-emerald-200/20"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>צור רכיב חדש ➕</span>
                        </button>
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
        <div className="grid grid-cols-1 gap-4 w-full mt-2 pt-2">
          <div className="space-y-4 w-full">
            {/* Workspace Top Control Panel */}
            <div
              className={`flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3 md:p-4 rounded-2xl transition-all ${
                isIngredientsExpanded
                  ? "bg-white border border-stone-200 shadow-sm mb-3"
                  : "bg-white border border-stone-200/60"
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {isIngredientsExpanded && (
                    <span className="flex h-2 w-2 relative">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                  )}
                  <h3 className="text-xl md:text-2xl font-black text-stone-900 tracking-tight flex items-center gap-2.5">
                    {isIngredientsExpanded
                      ? "סביבת עבודה מורחבת לעריכת רכיבים"
                      : "רשימת רכיבי המתכון"}
                    <span className="text-xs font-black bg-stone-100 text-stone-550 px-3 py-1 rounded-full border border-stone-200/50">
                      {selectedIngredients.length} רכיבים
                    </span>
                  </h3>
                </div>
                <p className="text-stone-400 text-xs font-semibold leading-relaxed flex flex-wrap items-center gap-2">
                  <span>סדר הרכיבים בטבלה קובע את סדר הופעתם בתווית על פי חוק המזון.</span>
                  <span className="text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200/60 font-black text-[10px] md:text-xs">
                    * שימו לב: ערכי הנוטריאנטים (ויטמינים, מינרלים וכו') בטבלה מחושבים ומסוכמים באופן יחסי לפי משקל הרכיב במתכון (ריכוז ל-100 גרם כפול משקל הרכיב בפועל).
                  </span>
                </p>
              </div>

              {/* Stats summary ribbon if expanded */}
              {isIngredientsExpanded && (
                <div className="flex flex-wrap items-center gap-4 bg-[#f8fafc] border border-stone-200/60 p-3 md:px-5 md:py-3 rounded-2xl md:rounded-[1.25rem]">
                  <div className="text-right">
                    <span className="block text-[9px] font-black text-stone-400 uppercase tracking-wide">
                      סה"כ משקל גולמי:
                    </span>
                    <span className="font-rubik text-sm font-black text-blue-900 mt-0.5 block">
                      {Number(totalWeight.toFixed(2))} ג'
                    </span>
                  </div>
                  <div className="w-px h-8 bg-stone-200" />
                  <div className="text-right">
                    <span className="block text-[9px] font-black text-stone-400 uppercase tracking-wide">
                      משקל מוצר סופי (נטו):
                    </span>
                    <span className="font-rubik text-sm font-black text-emerald-600">
                      {netWeight || totalWeight} ג'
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

            {/* Unified Search and Filter Area (סרגל הוספת רכיבים וחיפוש מהיר זה לצד זה באותה שורה) */}
            <div className={`grid grid-cols-1 ${selectedIngredients.length > 0 ? "md:grid-cols-12" : "grid-cols-1"} gap-4 items-stretch px-1`}>
              {/* Integrated Search block for adding ingredients (הוספת רכיבים) */}
              <div className={`relative group ${selectedIngredients.length > 0 ? "md:col-span-8" : "w-full"}`}>
                <div className="absolute -inset-1 bg-gradient-to-r from-emerald-500/5 to-teal-500/5 blur-xl group-focus-within:opacity-100 opacity-0 transition-opacity rounded-[2.5rem]" />
                <div className="relative flex flex-col bg-white border-2 border-stone-200 shadow-sm rounded-[2rem] hover:shadow-md hover:border-emerald-200 focus-within:border-emerald-500 focus-within:shadow-emerald-500/10 transition-all duration-500">
                  <div className="flex items-center w-full">
                    <div className="flex flex-1 items-center gap-4 pr-6">
                      <Search
                        className={`w-5 h-5 transition-all duration-500 ${searchTerm ? "text-emerald-500 scale-110" : "text-stone-300"}`}
                      />
                      <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="flex-1 py-4 bg-transparent outline-none text-[15px] font-semibold text-stone-900 placeholder:text-stone-400 transition-all caret-emerald-500 text-right font-sans"
                        placeholder="הוסף רכיבים למתכון - חפש רכיב לפי שם, ברקוד או מספר E..."
                        dir="rtl"
                      />
                    </div>
                    <div className="flex items-center gap-3 pl-4 pr-3">
                      {searchTerm && (
                        <button
                          onClick={() => setSearchTerm("")}
                          className="p-3.5 text-stone-300 hover:text-stone-500 hover:bg-stone-50 rounded-2xl transition-all cursor-pointer"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      )}

                      {/* Filter popover button */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setIsFilterPopoverOpen(!isFilterPopoverOpen)}
                          className="flex items-center justify-center w-12 h-12 rounded-xl bg-[#002f5c] hover:bg-[#001e3b] text-white shadow-md transition-all duration-300 active:scale-95 shrink-0 relative cursor-pointer"
                          title="סינון קטגוריות ומאגרים"
                        >
                          <SlidersHorizontal className="w-5 h-5" />
                          {(searchCategory !== "הכל" || searchSource !== "all") && (
                            <span className="absolute -top-1 -right-1 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-orange-500 text-[10px] font-black text-white ring-2 ring-white">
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
                        <div className="max-h-[350px] overflow-y-auto overflow-x-hidden scrollbar-hide">
                          <div className="p-3 border-b border-stone-50 bg-stone-50/50 flex items-center justify-between">
                            <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest px-3">
                              תוצאות חיפוש ({filteredItems.length})
                            </span>
                            <div className="flex gap-2">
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
                          <div className="grid grid-cols-1 divide-y divide-stone-50">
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
                                className="w-full text-right p-4 hover:bg-stone-50/80 active:bg-stone-100 flex items-center justify-between transition-colors font-sans group border-b border-stone-50 last:border-b-0 cursor-pointer"
                              >
                                <div className="flex items-center gap-3">
                                  <div className={`w-2 h-2 rounded-full ${item.type === "food" ? "bg-emerald-500" : "bg-amber-500"}`} />
                                  <div className="flex flex-col text-right font-sans">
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
                                  </div>
                                </div>
                                <div className="flex items-center gap-1 text-emerald-600 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <span className="text-xs font-black">+ הוסף</span>
                                  <Plus className="w-3.5 h-3.5" />
                                </div>
                              </button>
                            ))}
                          </div>
                          {/* Dynamic Add custom ingredient helper as footer when search yields results */}
                          <div className="p-3 bg-stone-50 border-t border-stone-100 flex items-center justify-between gap-4 px-5">
                            <span className="text-[11px] text-stone-550 font-bold">
                              האם הרכיב הספציפי שחיפשת חסר?
                            </span>
                            <button
                              type="button"
                              onClick={() => onAddNewIngredient(searchTerm)}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 active:scale-95 text-emerald-800 font-black text-[11px] rounded-xl shadow-sm transition-all border border-emerald-200/20 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>צור רכיב חדש ➕</span>
                            </button>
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

              {/* Quick filter input (חיפוש מהיר ברכיבים) */}
              {selectedIngredients.length > 0 && (
                <div className="md:col-span-4 relative group flex items-center bg-white border-2 border-stone-200 shadow-sm rounded-[2rem] hover:shadow-md hover:border-emerald-200 focus-within:border-emerald-500 focus-within:shadow-emerald-500/10 transition-all duration-500 px-6">
                  <Search className="w-5 h-5 text-stone-300 absolute right-6 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="חיפוש מהיר ברכיבים..."
                    value={ingredientFilterQuery}
                    onChange={(e) => setIngredientFilterQuery(e.target.value)}
                    className="w-full pr-8 pl-4 py-4 bg-transparent outline-none text-[15px] font-semibold text-stone-900 placeholder:text-stone-400 transition-all caret-emerald-500 text-right font-sans"
                    dir="rtl"
                  />
                  {ingredientFilterQuery && (
                    <button
                      onClick={() => setIngredientFilterQuery("")}
                      className="p-1 text-stone-400 hover:text-stone-700 absolute left-4 top-1/2 -translate-y-1/2 transition-colors cursor-pointer"
                      title="נקה חיפוש"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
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
                  className="p-20 bg-stone-50 rounded-[3rem] border-4 border-dashed border-stone-200 text-center group hover:bg-stone-100 transition-all font-sans"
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
              ) : ingredientsViewMode === "table" ? (
                <motion.div
                  key="table"
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.2 }}
                  className={`bg-white font-sans w-full transition-all duration-300 ${
                    isIngredientsExpanded
                      ? "fixed inset-0 z-[60] bg-[#fafafb] p-4 md:p-8 flex flex-col justify-stretch overflow-hidden rounded-none"
                      : "rounded-[2rem] border border-stone-200 overflow-hidden shadow-lg shadow-stone-100/50"
                  }`}
                >
                  <div
                    className={`overflow-x-auto w-full relative scrollbar-thin ${
                      isIngredientsExpanded
                        ? "flex-1 overflow-y-auto min-h-0"
                        : filteredSelectedIngredients.length > 10
                          ? "max-h-[490px] overflow-y-auto"
                          : "max-h-none overflow-y-hidden"
                    }`}
                  >
                    <table
                      className={`w-full text-right border-separate border-spacing-0 transition-all duration-300 ${isTableColumnsExpanded ? "min-w-0 lg:min-w-[1600px] xl:min-w-[2400px]" : "min-w-0 lg:min-w-[1000px]"}`}
                      dir="rtl"
                    >
                      <thead className="sticky top-0 z-40">
                        <tr>
                          {/* Order Column */}
                          <th className="sticky right-0 top-0 z-50 bg-white py-1.5 px-1.5 border-b border-stone-200 min-w-[3.5rem] md:min-w-[5.5rem] shadow-sm">
                            <div className="flex items-center justify-center gap-1.5" dir="rtl">
                              <button
                                type="button"
                                onClick={() => setIsIngredientsExpanded(!isIngredientsExpanded)}
                                className={`p-1 rounded-md border transition-all duration-300 active:scale-95 select-none cursor-pointer ${
                                  isIngredientsExpanded
                                    ? "bg-blue-600 border-blue-600 text-white hover:bg-blue-700 shadow-sm"
                                    : "bg-white border-stone-200 text-stone-500 hover:text-stone-700 hover:border-stone-300 hover:bg-stone-50"
                                }`}
                                title={isIngredientsExpanded ? "מזער טבלה" : "הגדל לתצוגת מסך מלא"}
                              >
                                {isIngredientsExpanded ? (
                                  <Minimize2 className="w-3.5 h-3.5" />
                                ) : (
                                  <Maximize2 className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <span className="font-rubik text-[10px] md:text-xs font-black text-[#1e293b] uppercase tracking-wider select-none">
                                סדר
                              </span>
                            </div>
                          </th>
                          {/* Name Column */}
                          <th className="sticky right-12 md:right-16 top-0 z-50 bg-white p-1.5 md:p-2 text-right border-b border-stone-200 border-l border-stone-200/80 shadow-[3px_0_5px_-3px_rgba(0,0,0,0.05)]">
                            <div className="flex flex-col items-start gap-0.5">
                              <span className="font-rubik text-xs font-black text-[#1e293b] uppercase tracking-wider">
                                שם הרכיב והרכב
                              </span>
                            </div>
                          </th>

                          {/* Weight Column */}
                          <th className="sticky top-0 z-30 bg-white p-1.5 md:p-2 text-center w-40 min-w-[155px] border-b border-stone-200">
                            <div className="flex flex-col items-center justify-center gap-1.5">
                              <span className="font-rubik text-xs font-black text-[#1e293b] uppercase tracking-wider">
                                משקל רכיב
                              </span>
                              {selectedIngredients.length > 1 && (
                                <div
                                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[9px] md:text-[10px] font-black border bg-emerald-50 border-emerald-200 text-emerald-700 select-none shadow-3xs"
                                  title="הרכיבים ממוינים אוטומטית בסדר יורד על פי משקלם"
                                >
                                  <CircleCheck className="w-3.5 h-3.5 text-emerald-600" />
                                  <span>מיון תקין</span>
                                </div>
                              )}
                            </div>
                          </th>

                          {/* New Gross Weight Percentage Column Header */}
                          <th className="sticky top-0 z-30 bg-white p-1.5 md:p-2 text-center w-40 min-w-[155px] border-b border-stone-200">
                            <div className="flex flex-col items-center justify-center gap-1.5">
                              <span className="font-rubik text-xs font-black text-[#1e293b] uppercase tracking-wider">
                                אחוז ממשקל ברוטו
                              </span>
                            </div>
                          </th>
                          {visibleNutrients.map((n, idx) => {
                            const userMandatoryIds = [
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
                            return (
                              <th
                                key={`header-${n.id}-${idx}`}
                                className={`sticky top-0 z-30 p-1.5 md:p-2 text-center border-b border-stone-200 group/th group/tooltip relative table-cell cursor-help ${
                                  isMandatory
                                    ? "bg-[#f0fdf4] text-emerald-950 font-black"
                                    : "bg-[#f0f9ff] text-blue-950 font-black"
                                }`}
                              >
                                <div className="flex flex-col items-center gap-0.5">
                                  <span className="font-rubik text-xs font-black whitespace-nowrap">
                                    {n.labelHe}
                                  </span>
                                  <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest whitespace-nowrap">
                                    ({n.unitHe})
                                  </span>
                                </div>
                                <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 hidden group-hover/tooltip:block bg-stone-900 text-white text-[11px] p-2.5 rounded-lg w-56 leading-normal z-[200] shadow-xl text-center pointer-events-none border border-stone-850 font-medium font-sans">
                                  ריכוז {n.labelHe} ל-100 גרם. הערכים בטבלה ובשורות הסה"כ מחושבים יחסית למשקל הרכיב בפועל.
                                </div>
                              </th>
                            );
                          })}
                          <th className="sticky top-0 z-30 bg-white p-1.5 md:p-2 text-center w-36 border-b border-stone-200 group/qid relative">
                            <div className="flex flex-col items-center gap-0.5">
                              <div className="flex items-center gap-1 justify-center">
                                <span className="font-rubik text-xs font-black text-[#1e293b] uppercase tracking-wider">
                                  אחוז QUID
                                </span>
                              </div>
                            </div>
                          </th>
                          <th className="sticky top-0 z-30 bg-white p-1.5 md:p-2 text-center w-20 border-b border-stone-200">
                            <div className="flex flex-col items-center gap-0.5">
                              <span className="font-rubik text-xs font-black text-[#1e293b] uppercase tracking-wider">
                                בתווית?
                              </span>
                            </div>
                          </th>
                          <th className="sticky top-0 z-30 bg-white p-1.5 md:p-2 text-center w-24 border-b border-stone-200" title="אם מסומן, הרכיב לא ילקח בחשבון בחישובים הראשיים (סה''כ ערכים, אלרגנים, הצהרות, בדיקה שם מסחרי ועוד) ויחשב כמיועד לדילול">
                            <div className="flex flex-col items-center gap-0.5">
                              <span className="font-rubik text-xs font-black text-[#1e293b] uppercase tracking-wider">
                                תרחיש מנה?
                              </span>
                            </div>
                          </th>
                          <th className="sticky top-0 z-30 bg-white p-1.5 md:p-2 text-center w-28 border-b border-stone-200">
                            <div className="flex items-center justify-center gap-2">
                              <span className="font-rubik text-xs font-black text-[#1e293b] uppercase tracking-wider">
                                הסרה
                              </span>
                              <button
                                type="button"
                                onClick={() => setIsTableColumnsExpanded(!isTableColumnsExpanded)}
                                className={`flex items-center justify-center p-1.5 rounded-lg border transition-all duration-300 active:scale-95 select-none cursor-pointer ${
                                  isTableColumnsExpanded
                                    ? "bg-blue-50 border-blue-200 text-blue-600 hover:bg-blue-100/80"
                                    : "bg-white border-stone-250 text-stone-550 hover:bg-stone-50 hover:text-stone-700 hover:border-stone-300"
                                }`}
                                title={isTableColumnsExpanded ? "צמצם את תצוגת העמודות (תצוגה רגילה)" : "הרחב את תצוגת העמודות (תצוגה רחבה)"}
                              >
                                <ArrowLeftRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {filteredSelectedIngredients.length === 0 ? (
                          <tr>
                            <td
                              colSpan={visibleNutrients.length + 9}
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

                            {/* 2. Basic recipe summary row */}
                            {basicIngredients.length > 0 && (
                              <>
                                <tr className="bg-emerald-50/40 hover:bg-emerald-50/65 font-black border-t-2 border-emerald-300 transition-colors duration-200">
                                  {/* Fullscreen column */}


                                  {/* Order column */}
                                  <td className="sticky right-0 z-20 bg-[#f4faf7] py-1.5 px-1 text-center border-l border-emerald-200">
                                    <span className="font-rubik text-xs font-black text-emerald-800">סה"כ</span>
                                  </td>

                                  {/* Name column */}
                                  <td className="sticky right-12 md:right-16 z-20 bg-[#f4faf7] p-1.5 text-right border-l border-emerald-200 min-w-[200px] max-w-[320px]">
                                    <span className="font-sans text-xs md:text-sm font-black text-emerald-900">
                                      ערכים למתכון בסיסי — לא כולל רכיבי תרחיש מנה ({basicIngredients.length} רכיבים)
                                    </span>
                                  </td>



                                  {/* Weight column */}
                                  <td className="p-1.5 text-center bg-emerald-50/30">
                                    <div className="flex items-center justify-center gap-1.5 leading-none" onClick={(e) => e.stopPropagation()}>
                                      <input
                                        type="number"
                                        disabled={!isTableEditingEnabled}
                                        value={
                                          tempTotalWeight !== undefined
                                            ? tempTotalWeight
                                            : totalWeight === 0 || totalWeight === undefined
                                            ? ""
                                            : totalWeight.toString()
                                        }
                                        placeholder="100"
                                        min="0"
                                        step="any"
                                        onChange={(e) => {
                                          const valStr = e.target.value;
                                          setTempTotalWeight(valStr);
                                        }}
                                        onBlur={() => {
                                          if (tempTotalWeight === "" || tempTotalWeight === undefined) {
                                            updateTotalWeight?.(100);
                                          } else {
                                            const parsed = parseFloat(parseFloat(tempTotalWeight).toFixed(2));
                                            if (!isNaN(parsed) && parsed > 0) {
                                              updateTotalWeight?.(parsed);
                                            } else {
                                              updateTotalWeight?.(100);
                                            }
                                          }
                                          setTempTotalWeight(undefined);
                                        }}
                                        onKeyDown={(e) => {
                                          if (e.key === "Enter") {
                                            e.currentTarget.blur();
                                          }
                                        }}
                                        className={`w-20 px-1.5 py-0.5 text-center font-rubik text-xs font-black text-emerald-900 bg-white border border-emerald-200 rounded-lg outline-none focus:ring-4 focus:ring-emerald-500/10 cursor-text [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [appearance:textfield] ${
                                          !isTableEditingEnabled ? "opacity-60 cursor-not-allowed" : ""
                                        }`}
                                        title="לחץ לעדכון סה''כ משקל למתכון בסיס"
                                      />
                                      <span className="text-[10px] md:text-xs font-bold text-emerald-600 uppercase">
                                        ג'
                                      </span>
                                    </div>
                                  </td>

                                  {/* New Gross Percentage Summary Column Cell */}
                                  <td className="p-1.5 text-center bg-emerald-50/30 text-emerald-800 text-xs font-black">
                                    <div className="flex items-center justify-center gap-0.5 leading-none font-sans" title="סה''כ אחוזים ממשקל ברוטו">
                                      <span className="font-rubik text-xs md:text-sm font-black text-emerald-955">
                                        {Number(sumGrossPercentages.toFixed(2))}
                                      </span>
                                      <span className="text-[10px] md:text-xs font-bold text-emerald-600">
                                        %
                                      </span>
                                    </div>
                                  </td>

                                  {/* Nutrients columns */}
                                  {visibleNutrients.map((n, nIdx) => {
                                    const sumContribution = basicIngredients.reduce((acc, ing) => {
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
                                        className="p-1.5 text-center text-xs text-emerald-955 font-rubik tabular-nums font-black table-cell bg-emerald-50/20 border-b border-emerald-100 group/tooltip relative cursor-help"
                                      >
                                        <span>{formatNutrientValue(sumContribution)}</span>
                                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover/tooltip:block bg-stone-900 text-white text-[11px] p-2.5 rounded-lg w-56 leading-normal z-[200] shadow-xl text-center pointer-events-none border border-stone-850 font-medium font-sans">
                                          סה"כ משקל ה-{n.labelHe} במתכון הבסיס ({n.unitHe}) - מחושב כסכום התרומות היחסיות של כל הרכיב
                                        </div>
                                      </td>
                                    );
                                  })}

                                  <td className="p-1.5 text-center bg-emerald-50/30 text-emerald-800 text-xs font-black">
                                    100%
                                  </td>

                                  {/* Options Column */}
                                  <td className="p-1.5 bg-emerald-50/30"></td>

                                  {/* Port Scenario Column */}
                                  <td className="p-1.5 bg-emerald-50/30"></td>
                                </tr>

                                <tr className="bg-[#f0fdf4]/30 hover:bg-[#f0fdf4]/50 text-stone-700 font-medium border-t border-emerald-100 transition-colors duration-200">
                                  {/* Order column */}
                                  <td className="sticky right-0 z-20 bg-[#f7fcf9] py-1.5 px-1 text-center border-l border-emerald-100">
                                    <span className="text-[10px] font-black text-emerald-800">ל-100 ג'</span>
                                  </td>

                                  {/* Name column */}
                                  <td className="sticky right-12 md:right-16 z-20 bg-[#f7fcf9] p-2 text-right border-l border-emerald-100 min-w-[200px]">
                                    <div className="flex flex-col gap-1 select-none">
                                      <span className="font-sans text-xs font-black text-emerald-850">
                                        שקלול ל-100 גרם מוגמר
                                      </span>
                                      <span className="text-[9px] text-stone-500 font-bold leading-normal">
                                        (שקלול פחת מעבדה ומחושב)
                                      </span>
                                    </div>
                                  </td>

                                  {/* Weight column */}
                                  <td className="p-1.5 text-center bg-emerald-50/10 min-w-[100px]">
                                    <div className="flex flex-col items-center justify-center text-center">
                                      <span className="text-[9px] text-stone-400 font-bold leading-none mb-1">משקל נטו</span>
                                      <div className="flex items-center gap-1 justify-center">
                                        <input
                                          type="number"
                                          value={netWeight !== undefined ? Math.round(netWeight) : Math.round(totalWeight)}
                                          onChange={(e) => {
                                            const val = parseFloat(e.target.value);
                                            if (!isNaN(val) && val >= 0) {
                                              setNetWeight?.(val);
                                              setRecipeOverrideMode?.('net');
                                              setSelectedCookingFactorId?.('');
                                            } else {
                                              setNetWeight?.(undefined);
                                            }
                                          }}
                                          placeholder={Math.round(totalWeight).toString()}
                                          className="w-16 text-center text-xs font-black text-emerald-950 bg-white border border-emerald-200 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded px-1 py-0.5 tabular-nums outline-none"
                                        />
                                        <span className="text-[10px] font-bold text-emerald-700 font-sans">ג'</span>
                                      </div>
                                    </div>
                                  </td>

                                  {/* Gross percentage column */}
                                  <td className="p-1.5 text-center bg-emerald-50/10 min-w-[150px]">
                                    <div className="flex flex-col items-center justify-center text-center">
                                      <span className="text-[9px] text-stone-400 font-bold leading-none mb-1">אחוז פחת</span>
                                      <div className="flex flex-col items-center gap-1">
                                        <select
                                          value={selectedCookingFactorId || (netWeight !== undefined && netWeight < totalWeight ? 'custom' : '')}
                                          onChange={(e) => {
                                            const val = e.target.value;
                                            if (val === '') {
                                              setSelectedCookingFactorId?.('');
                                              setNetWeight?.(undefined);
                                              setManualLossPercent?.(0);
                                            } else if (val === 'custom') {
                                              setSelectedCookingFactorId?.('');
                                              setRecipeOverrideMode?.('loss');
                                              const currentLoss = totalWeight > 0 ? ((totalWeight - (netWeight || totalWeight)) / totalWeight) * 100 : 0;
                                              setManualLossPercent?.(Math.round(currentLoss));
                                            } else {
                                              setSelectedCookingFactorId?.(val);
                                            }
                                          }}
                                          className="max-w-[140px] text-center text-[11px] font-bold text-red-700 bg-white border border-emerald-200 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded px-1 py-0.5 outline-none cursor-pointer"
                                        >
                                          <option value="" className="text-stone-700 text-xs font-sans">ללא פחת (0%)</option>
                                          {cookingFactors && cookingFactors.map((f) => {
                                            const pct = Math.round((1 - f.yield_factor) * 100);
                                            return (
                                              <option key={f.id} value={f.id} className="text-stone-700 text-xs font-sans">
                                                {pct}% ({f.process_name_he})
                                              </option>
                                            );
                                          })}
                                          <option value="custom" className="text-stone-700 text-xs font-sans">מותאם אישית...</option>
                                        </select>

                                        {/* If custom is selected, show an input to enter custom loss percentage */}
                                        {(selectedCookingFactorId === '' && netWeight !== undefined && netWeight < totalWeight) && (
                                          <div className="flex items-center gap-0.5 mt-1">
                                            <input
                                              type="number"
                                              value={totalWeight > 0 ? Math.round(((totalWeight - (netWeight || totalWeight)) / totalWeight) * 100) : 0}
                                              onChange={(e) => {
                                                const pct = parseFloat(e.target.value);
                                                if (!isNaN(pct) && pct >= 0 && pct <= 100) {
                                                  setManualLossPercent?.(pct);
                                                  setRecipeOverrideMode?.('loss');
                                                  setSelectedCookingFactorId?.('');
                                                }
                                              }}
                                              className="w-12 text-center text-[10px] font-bold text-red-700 bg-white border border-emerald-200 rounded p-0.5 outline-none"
                                            />
                                            <span className="text-[9px] font-bold text-red-600">%</span>
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  </td>

                                  {/* Nutrients columns */}
                                  {visibleNutrients.map((n, nIdx) => {
                                    const sumContribution = basicIngredients.reduce((acc, ing) => {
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
                                        const contrib = basicIngredients.reduce((acc, ing) => {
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

                                      const baseFormulatedEnergy = (baseProt * 4) + (Math.max(0, baseCarb - basePoly) * 4) + (baseFat * 9) + (basePoly * 2.4) + (baseAlc * 7) + (baseFib * 2);

                                      return (
                                        <td key={`base-analysis-cell-energy`} className="p-1.5 text-center text-xs tabular-nums bg-emerald-50/15 border-b border-emerald-100 min-w-[155px]">
                                          <div className="flex flex-col gap-1 items-center justify-center">
                                            {baseLossPercent > 0 && (
                                              <div className="flex items-center justify-between w-full text-[10px] text-stone-500 font-sans border-b border-stone-100/60 pb-1 select-none">
                                                <span>פחת:</span>
                                                <span className="font-bold text-red-600">{baseLossPercent.toFixed(1)}%</span>
                                              </div>
                                            )}
                                            
                                            <div className="flex items-center justify-between w-full text-[10px] text-stone-500 font-sans border-b border-stone-100/60 pb-1 select-none">
                                              <span>אחרי פחת:</span>
                                              <span className="font-bold text-stone-700">{formatNutrientValue(baseValAfterLoss)}</span>
                                            </div>

                                            <div className="flex items-center justify-between w-full text-[10px] text-emerald-800 font-sans border-b border-stone-100/60 pb-1 select-none" title="חישוב Atwater לפי חלבון, פחמימות, שומן, סיבים, כהל ורב-כוהליים">
                                              <span>נוסחה ל-100 ג':</span>
                                              <span className="font-black text-emerald-700">{formatNutrientValue(baseFormulatedEnergy)}</span>
                                            </div>

                                            <div className="flex items-center gap-1 w-full justify-between pt-0.5" onClick={e => e.stopPropagation()}>
                                              <label className="flex items-center gap-1 cursor-pointer select-none text-[10px] text-stone-600">
                                                <input
                                                  type="checkbox"
                                                  checked={!!(useLabValues && useLabValues['energy_kcal'])}
                                                  onChange={(e) => {
                                                    const checked = e.target.checked;
                                                    setUseLabValues?.(prev => ({ ...prev, 'energy_kcal': checked }));
                                                    if (checked && labValues && labValues['energy_kcal'] === undefined) {
                                                      setLabValues?.(prev => ({ ...prev, 'energy_kcal': Math.round(baseValAfterLoss) }));
                                                    }
                                                  }}
                                                  className="w-3 h-3 text-emerald-600 border-stone-300 rounded focus:ring-emerald-500 cursor-pointer"
                                                />
                                                <span className="font-bold">מעבדה:</span>
                                              </label>
                                              <input
                                                type="number"
                                                disabled={!useLabValues?.['energy_kcal']}
                                                value={labValues?.['energy_kcal'] !== undefined ? labValues['energy_kcal'] : ""}
                                                placeholder={formatNutrientValue(baseValAfterLoss)}
                                                onChange={(e) => {
                                                  const val = e.target.value === "" ? 0 : parseFloat(e.target.value);
                                                  if (!isNaN(val)) {
                                                    setLabValues?.(prev => ({ ...prev, 'energy_kcal': val }));
                                                  }
                                                }}
                                                className={`w-14 px-1 py-0.5 text-center text-[10px] font-black font-rubik border rounded outline-none transition-all ${
                                                  useLabValues?.['energy_kcal']
                                                    ? "bg-amber-50 border-amber-300 text-amber-950 focus:ring-2 focus:ring-amber-500"
                                                    : "bg-stone-50 border-stone-200 text-stone-400 cursor-not-allowed"
                                                }`}
                                              />
                                            </div>

                                            <div className="flex items-center justify-between w-full text-[10px] font-black border-t border-dashed border-stone-250 pt-1 mt-0.5 select-none">
                                              <span className="text-stone-600">ערך סופי:</span>
                                              <span className={useLabValues?.['energy_kcal'] ? "text-amber-700 font-black" : "text-emerald-800"}>
                                                {formatNutrientValue(
                                                  useLabValues?.['energy_kcal'] && labValues?.['energy_kcal'] !== undefined
                                                    ? labValues['energy_kcal']
                                                    : calorieCalculationMethod === 'formulated'
                                                    ? baseFormulatedEnergy
                                                    : baseValAfterLoss
                                                )}
                                              </span>
                                            </div>
                                          </div>
                                        </td>
                                      );
                                    }

                                    return (
                                      <td key={`base-analysis-cell-${n.id}`} className="p-1.5 text-center text-xs tabular-nums bg-emerald-50/15 border-b border-emerald-100 min-w-[130px]">
                                        <div className="flex flex-col gap-1 items-center justify-center">
                                          {baseLossPercent > 0 && (
                                            <div className="flex items-center justify-between w-full text-[10px] text-stone-500 font-sans border-b border-stone-100/60 pb-1 select-none">
                                              <span>פחת:</span>
                                              <span className="font-bold text-red-600">{baseLossPercent.toFixed(1)}%</span>
                                            </div>
                                          )}

                                          <div className="flex items-center justify-between w-full text-[10px] text-stone-500 font-sans border-b border-stone-100/60 pb-1 select-none">
                                              <span>אחרי פחת:</span>
                                              <span className="font-bold text-stone-700">{formatNutrientValue(baseValAfterLoss)}</span>
                                          </div>

                                          <div className="flex items-center gap-1 w-full justify-between pt-0.5" onClick={e => e.stopPropagation()}>
                                            <label className="flex items-center gap-1 cursor-pointer select-none text-[10px] text-stone-600">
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
                                              <span className="font-bold">מעבדה:</span>
                                            </label>
                                            <input
                                              type="number"
                                              disabled={!useLabValues?.[n.id]}
                                              value={labValues?.[n.id] !== undefined ? labValues[n.id] : ""}
                                              placeholder={formatNutrientValue(baseValAfterLoss)}
                                              onChange={(e) => {
                                                const val = e.target.value === "" ? 0 : parseFloat(e.target.value);
                                                if (!isNaN(val)) {
                                                  setLabValues?.(prev => ({ ...prev, [n.id]: val }));
                                                }
                                              }}
                                              className={`w-14 px-1 py-0.5 text-center text-[10px] font-black font-rubik border rounded outline-none transition-all ${
                                                useLabValues?.[n.id]
                                                  ? "bg-amber-50 border-amber-300 text-amber-955 focus:ring-2 focus:ring-amber-500"
                                                  : "bg-stone-50 border-stone-200 text-stone-400 cursor-not-allowed"
                                              }`}
                                            />
                                          </div>

                                          <div className="flex items-center justify-between w-full text-[10px] font-black border-t border-dashed border-stone-250 pt-1 mt-0.5 select-none">
                                            <span className="text-stone-600">ערך סופי:</span>
                                            <span className={useLabValues?.[n.id] ? "text-amber-700 font-black" : "text-emerald-800"}>
                                              {formatNutrientValue(
                                                useLabValues?.[n.id] && labValues?.[n.id] !== undefined
                                                  ? labValues[n.id]
                                                  : baseValAfterLoss
                                              )}
                                            </span>
                                          </div>
                                        </div>
                                      </td>
                                    );
                                  })}

                                  <td className="p-1.5 text-center bg-emerald-50/10 text-stone-400 font-bold select-none">-</td>
                                  <td className="p-1.5 bg-emerald-50/10 select-none"></td>
                                  <td className="p-1.5 bg-emerald-50/10 select-none"></td>
                                  <td className="p-1.5 bg-emerald-50/10 select-none"></td>
                                </tr>
                              </>
                            )}

                            {/* 3. Serving scenario ingredients listing (under standard/base summary) */}
                            {servingScenarioIngredients.map((ing, sIdx) =>
                              renderIngredientRow(ing, sIdx + 1, true)
                            )}

                            {/* 4. Serving scenario summary row */}
                            {servingScenarioIngredients.length > 0 && (
                              <>
                                <tr className="bg-amber-50/40 hover:bg-amber-50/65 font-black border-t-2 border-amber-300 transition-colors duration-200">
                                  {/* Fullscreen column */}


                                  {/* Order column */}
                                  <td className="sticky right-0 z-20 bg-[#faf8f4] py-1.5 px-1 text-center border-l border-amber-200">
                                    <span className="font-rubik text-xs font-black text-amber-800">סה"כ</span>
                                  </td>

                                  {/* Name column */}
                                  <td className="sticky right-12 md:right-16 z-20 bg-[#faf8f4] p-1.5 text-right border-l border-amber-200 min-w-[200px] max-w-[320px]">
                                    <span className="font-sans text-xs md:text-sm font-black text-amber-900">
                                      סיקור רכיבי תרחיש מנה ({servingScenarioIngredients.length} רכיבים)
                                    </span>
                                  </td>



                                  {/* Weight column */}
                                  <td className="p-1.5 text-center bg-amber-50/30">
                                    <div className="flex items-center justify-center gap-1.5 leading-none">
                                      <span className="font-rubik text-xs md:text-sm font-black text-amber-955">
                                        {Number(servingScenarioIngredients.reduce((sum, ing) => sum + (ing.weight || 0), 0).toFixed(2))}
                                      </span>
                                      <span className="text-[10px] md:text-xs font-bold text-amber-600 uppercase">
                                        ג'
                                      </span>
                                    </div>
                                  </td>

                                  {/* New Gross Percentage Summary Column Cell */}
                                  <td className="p-1.5 text-center bg-amber-50/30 text-amber-850 text-xs font-black">
                                    -
                                  </td>

                                  {/* Nutrients columns */}
                                  {visibleNutrients.map((n, nIdx) => {
                                    const sumContribution = servingScenarioIngredients.reduce((acc, ing) => {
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
                                        className="p-1.5 text-center text-xs text-amber-955 font-rubik tabular-nums font-black table-cell bg-amber-50/20 border-b border-amber-100 group/tooltip relative cursor-help"
                                      >
                                        <span>{formatNutrientValue(sumContribution)}</span>
                                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover/tooltip:block bg-stone-900 text-white text-[11px] p-2.5 rounded-lg w-56 leading-normal z-[200] shadow-xl text-center pointer-events-none border border-stone-850 font-medium font-sans">
                                          סה"כ משקל ה-{n.labelHe} בתרחיש מנה ({n.unitHe}) - מחושב כסכום התרומות היחסיות של כל רכיב
                                        </div>
                                      </td>
                                    );
                                  })}

                                  <td className="p-1.5 text-center bg-amber-50/30 text-amber-800 text-xs font-black">
                                    -
                                  </td>

                                  {/* Options Column */}
                                  <td className="p-1.5 bg-amber-50/30"></td>

                                  {/* Port Scenario Column */}
                                  <td className="p-1.5 bg-amber-50/30"></td>
                                </tr>

                                <tr className="bg-[#fffbeb]/30 hover:bg-[#fffbeb]/50 text-stone-700 font-medium border-t border-amber-200 transition-colors duration-200">
                                  {/* Order column */}
                                  <td className="sticky right-0 z-20 bg-[#faf8f4] py-1.5 px-1 text-center border-l border-amber-200">
                                    <span className="text-[10px] font-black text-amber-850">ל-100 ג'</span>
                                  </td>

                                  {/* Name column */}
                                  <td className="sticky right-12 md:right-16 z-20 bg-[#faf8f4] p-2 text-right border-l border-amber-200 min-w-[200px]">
                                    <div className="flex flex-col gap-1 select-none">
                                      <span className="font-sans text-xs font-black text-amber-850">
                                        שקלול ל-100 גרם תרחיש מוגמר
                                      </span>
                                      <span className="text-[9px] text-stone-500 font-bold leading-normal">
                                        (שקלול פחת מעבדה ומחושב בתרחיש)
                                      </span>
                                    </div>
                                  </td>

                                  {/* Weight column */}
                                  <td className="p-1.5 text-center bg-amber-50/10">
                                    <div className="flex flex-col items-center justify-center text-center select-none">
                                      <span className="text-[9px] text-stone-400 font-bold leading-none">משקל סופי</span>
                                      <span className="text-xs font-black text-amber-900 mt-0.5 tabular-nums">
                                        {(() => {
                                          const baseNet = netWeight || totalWeight;
                                          const servingIngredientsGross = selectedIngredients
                                            .filter(ing => ing.isServingScenario)
                                            .reduce((sum, ing) => sum + (ing.weight || 0), 0);
                                          const servingGrossWeight = baseNet + servingIngredientsGross;
                                          return servingNetWeight !== undefined ? servingNetWeight : servingGrossWeight;
                                        })()} ג'
                                      </span>
                                    </div>
                                  </td>

                                  {/* Gross percentage column */}
                                  <td className="p-1.5 text-center bg-amber-50/10">
                                    <div className="flex flex-col items-center justify-center text-center select-none">
                                      <span className="text-[9px] text-stone-400 font-bold leading-none">אחוז פחת</span>
                                      <span className="text-xs font-black text-red-700 mt-0.5 tabular-nums">
                                        {(() => {
                                          const baseNet = netWeight || totalWeight;
                                          const servingIngredientsGross = selectedIngredients
                                            .filter(ing => ing.isServingScenario)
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
                                          const contrib = basicIngredients.reduce((acc, ing) => {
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
                                      .filter(ing => ing.isServingScenario)
                                      .reduce((sum, ing) => {
                                        const nut = ing.nutrients?.find(nu => nu.code === n.id || nu.id === n.id);
                                        return sum + (nut ? (nut.value * (ing.weight || 0) / 100) : 0);
                                      }, 0);

                                    const totalNutrientValueRaw = baseContrib + servingIngredientsContrib;
                                    const servingIngredientsGross = selectedIngredients
                                      .filter(ing => ing.isServingScenario)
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
                                              const contrib = basicIngredients.reduce((acc, ing) => {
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
                                          .filter(ing => ing.isServingScenario)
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

                                      return (
                                        <td key={`scen-analysis-cell-energy`} className="p-1.5 text-center text-xs tabular-nums bg-amber-50/15 border-b border-amber-100 min-w-[155px]">
                                          <div className="flex flex-col gap-1 items-center justify-center">
                                            {scenarioLossPercent > 0 && (
                                              <div className="flex items-center justify-between w-full text-[10px] text-stone-500 font-sans border-b border-stone-100/60 pb-1 select-none">
                                                <span>פחת:</span>
                                                <span className="font-bold text-red-600">{scenarioLossPercent.toFixed(1)}%</span>
                                              </div>
                                            )}

                                            <div className="flex items-center justify-between w-full text-[10px] text-stone-500 font-sans border-b border-stone-100/60 pb-1 select-none">
                                              <span>אחרי פחת:</span>
                                              <span className="font-bold text-stone-700">{formatNutrientValue(servingValAfterLoss)}</span>
                                            </div>

                                            <div className="flex items-center justify-between w-full text-[10px] text-amber-800 font-sans border-b border-stone-100/60 pb-1 select-none" title="חישוב Atwater בתרחיש">
                                              <span>נוסחה ל-100 ג':</span>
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
                                                      setServingLabValues?.(prev => ({ ...prev, 'energy_kcal': Math.round(servingValAfterLoss) }));
                                                    }
                                                  }}
                                                  className="w-3 h-3 text-amber-600 border-stone-300 rounded focus:ring-amber-500 cursor-pointer"
                                                />
                                                <span className="font-bold">מעבדה:</span>
                                              </label>
                                              <input
                                                type="number"
                                                disabled={!useServingLabValues?.['energy_kcal']}
                                                value={servingLabValues?.['energy_kcal'] !== undefined ? servingLabValues['energy_kcal'] : ""}
                                                placeholder={formatNutrientValue(servingValAfterLoss)}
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
                                                    : calorieCalculationMethod === 'formulated'
                                                    ? scenarioFormulatedEnergy
                                                    : servingValAfterLoss
                                                )}
                                              </span>
                                            </div>
                                          </div>
                                        </td>
                                      );
                                    }

                                    return (
                                      <td key={`scen-analysis-cell-${n.id}`} className="p-1.5 text-center text-xs tabular-nums bg-amber-50/15 border-b border-amber-100 min-w-[130px]">
                                        <div className="flex flex-col gap-1 items-center justify-center">
                                          {scenarioLossPercent > 0 && (
                                            <div className="flex items-center justify-between w-full text-[10px] text-stone-500 font-sans border-b border-stone-100/60 pb-1 select-none">
                                              <span>פחת:</span>
                                              <span className="font-bold text-red-600">{scenarioLossPercent.toFixed(1)}%</span>
                                            </div>
                                          )}

                                          <div className="flex items-center justify-between w-full text-[10px] text-stone-500 font-sans border-b border-stone-100/60 pb-1 select-none">
                                              <span>אחרי פחת:</span>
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
                                              type="number"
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
                                      </td>
                                    );
                                  })}

                                  <td className="p-1.5 text-center bg-amber-50/10 text-stone-400 font-bold select-none">-</td>
                                  <td className="p-1.5 bg-amber-50/10 select-none"></td>
                                  <td className="p-1.5 bg-amber-50/10 select-none"></td>
                                  <td className="p-1.5 bg-amber-50/10 select-none"></td>
                                </tr>
                              </>
                            )}
                          </>
                        )}
                        {false && (
                          filteredSelectedIngredients.map((ing, idx) => (
                            <tr
                              key={`ing-row-${ing.instanceId || ing.nameHe || idx}`}
                              className="group hover:bg-[#f8fafc] transition-colors duration-200 border-b border-stone-100"
                            >
                              {/* Order index cell */}
                              <td className="sticky right-0 z-20 bg-white group-hover:bg-[#f8fafc] transition-colors py-1 px-0.5 md:p-1 w-10 md:w-14 text-center border-l border-stone-100/60 shadow-[3px_0_5px_-3px_rgba(0,0,0,0.02)]">
                                <div className="flex flex-col items-center justify-center gap-1">
                                  <div className="flex flex-col -space-y-1">
                                    <button
                                      onClick={() =>
                                        moveIngredient(ing.originalIndex, "up")
                                      }
                                      disabled={ing.originalIndex === 0}
                                      className="p-1 text-stone-300 hover:text-emerald-600 disabled:opacity-20 transition-all hover:scale-110"
                                      title="העבר למעלה"
                                    >
                                      <ChevronUp className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      onClick={() =>
                                        moveIngredient(
                                          ing.originalIndex,
                                          "down",
                                        )
                                      }
                                      disabled={
                                        ing.originalIndex ===
                                        selectedIngredients.length - 1
                                      }
                                      className="p-1 text-stone-300 hover:text-emerald-600 disabled:opacity-20 transition-all hover:scale-110"
                                      title="העבר למטה"
                                    >
                                      <ChevronDownIcon className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                  <span className="text-[10px] md:text-sm font-black text-stone-400 tracking-tighter tabular-nums leading-none">
                                    {ing.originalIndex + 1}
                                  </span>
                                </div>
                              </td>

                              {/* Ingredient Name & Sub-ingredients description cell */}
                              <td className="sticky right-12 md:right-16 z-20 bg-white group-hover:bg-[#f8fafc] transition-colors p-2 md:p-4 text-right border-l border-stone-100/60 shadow-[3px_0_5px_-3px_rgba(0,0,0,0.02)] min-w-[200px] max-w-[320px]">
                                <div className="flex flex-col gap-1.5 overflow-hidden">
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleViewIngredientDetails(ing)
                                      }
                                      className="font-black text-stone-850 text-xs md:text-sm text-right hover:text-emerald-600 hover:underline transition-all flex items-center gap-1 min-w-0"
                                      title="לחץ להצגת נתוני הרכיב"
                                    >
                                      <Eye className="w-3.5 h-3.5 shrink-0 text-emerald-500 hover:text-emerald-600 cursor-pointer" />
                                      <span className="truncate block">
                                        {ing.nameHe}
                                      </span>
                                    </button>
                                    {(ing.isAdditive ||
                                      !!ing.eNumber ||
                                      !!ing.technologicalRole) && (
                                      <span
                                        className="text-[10px] font-bold bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded-md border border-amber-100 whitespace-nowrap"
                                        title="תפקיד טכנולוגי תקני"
                                      >
                                        תוסף:{" "}
                                        {ing.technologicalRole || "תוסף מזון"}{" "}
                                        {ing.eNumber ? `(${ing.eNumber})` : ""}
                                      </span>
                                    )}
                                    {ing.brand && (
                                      <span className="text-[9px] font-bold bg-stone-100 text-stone-500 px-1.5 py-0.5 rounded-md border border-stone-200/50 truncate max-w-[80px]">
                                        {ing.brand}
                                      </span>
                                    )}
                                  </div>

                                  {ing.subIngredients &&
                                    ing.subIngredients.length > 0 && (
                                      <div className="flex flex-wrap gap-1 mt-0.5">
                                        {formatSubIngredientsToDisplayItems(
                                          ing.subIngredients,
                                          ing.nameHe,
                                          isIngredientInProductName,
                                        ).map((subItem, sIdx) => (
                                          <span
                                            key={`sub-${ing.instanceId}-${sIdx}`}
                                            className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md block shrink-0 border ${
                                              subItem.isAdditive
                                                ? "bg-amber-50 text-amber-700 border-amber-100"
                                                : "bg-stone-50 text-stone-500 border-stone-150"
                                            }`}
                                          >
                                            {subItem.text}
                                          </span>
                                        ))}
                                      </div>
                                    )}

                                  {/* Allergen highlights within ingredient table */}
                                  {(ing.containsAllergens &&
                                    ing.containsAllergens.length > 0) ||
                                  (ing.mayContainAllergens &&
                                    ing.mayContainAllergens.length > 0) ? (
                                    <div className="flex flex-wrap gap-1 mt-1">
                                      {ing.containsAllergens?.map(
                                        (id: string) => {
                                          const resolved =
                                            expandedAllergens.find(
                                              (a) => a.id === id,
                                            ) ||
                                            allergens.find((a) => a.id === id);
                                          return (
                                            <span
                                              key={`contains-${id}`}
                                              className="text-[8px] font-extrabold bg-red-50 text-red-750 px-1.5 py-0.5 rounded-md flex items-center gap-0.5 shrink-0 border border-red-100"
                                            >
                                              {resolved?.name_he || id} <span className="text-[8px] font-medium text-amber-600 bg-white px-1 rounded ml-1">עלול להכיל</span> <span className="text-[8px] font-medium text-red-600 bg-white px-1 rounded ml-1">מכיל</span> ⚠️
                                            </span>
                                          );
                                        },
                                      )}
                                      {ing.mayContainAllergens?.map(
                                        (id: string) => {
                                          const resolved =
                                            expandedAllergens.find(
                                              (a) => a.id === id,
                                            ) ||
                                            allergens.find((a) => a.id === id);
                                          return (
                                            <span
                                              key={`may-${id}`}
                                              className="text-[8px] font-bold bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded-md flex items-center gap-0.5 shrink-0 border border-amber-100"
                                            >
                                              {resolved?.name_he || id} <span className="text-[8px] font-medium text-amber-600 bg-white px-1 rounded ml-1">עלול להכיל</span> <span className="text-[8px] font-medium text-red-600 bg-white px-1 rounded ml-1">מכיל</span> ❓
                                            </span>
                                          );
                                        },
                                      )}
                                    </div>
                                  ) : null}
                                </div>
                              </td>

                              {/* Ingredient Weight editor input */}
                              <td className="p-2 md:p-3 text-center">
                                <div className="flex items-center justify-center gap-1.5 focus-within:scale-[1.03] transition-all">
                                  <input
                                    type="number"
                                    value={
                                      ing.weight === undefined ? "" : ing.weight
                                    }
                                    placeholder="0"
                                    min="0"
                                    step="any"
                                    disabled={!isTableEditingEnabled}
                                    onChange={(e) => {
                                      const val =
                                        e.target.value === ""
                                          ? undefined
                                          : Number(e.target.value);
                                      updateIngredientWeight(
                                        ing.originalIndex,
                                        val,
                                      );
                                    }}
                                    className={`w-20 md:w-24 px-2 py-1.5 text-center font-rubik text-xs md:text-sm font-black rounded-lg outline-none transition-all border shadow-sm [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [appearance:textfield] ${
                                      isTableEditingEnabled
                                        ? "bg-white border-stone-250 hover:border-stone-350 focus:border-emerald-500 text-stone-900 focus:ring-4 focus:ring-emerald-500/10"
                                        : "bg-stone-50/70 border-stone-150 text-stone-550 cursor-not-allowed select-all"
                                    }`}
                                  />
                                  <span className="text-[10px] md:text-xs font-bold text-stone-400 uppercase tracking-widest leading-none">
                                    ג'
                                  </span>
                                </div>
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
                                const originalNut = ing.nutrients?.find(
                                  (nut) => nut.code === n.id || nut.id === n.id,
                                );
                                const rawVal = originalNut
                                  ? (originalNut.value !== undefined
                                      ? originalNut.value
                                      : originalNut.amount !== undefined
                                        ? originalNut.amount
                                        : 0) * factor
                                  : 0;
                                const totalVal =
                                  totalInRecipe !== undefined
                                    ? totalInRecipe
                                    : rawVal;
                                const raw100gVal = originalNut
                                  ? originalNut.value !== undefined
                                    ? originalNut.value
                                    : originalNut.amount !== undefined
                                      ? originalNut.amount
                                      : 0
                                  : 0;

                                return (
                                  <td
                                    key={`cell-${n.id}-${nIdx}`}
                                    className="p-2 md:p-3 text-center text-xs text-stone-500 font-rubik tabular-nums font-semibold hover:bg-stone-50/50 table-cell"
                                  >
                                    {isTableEditingEnabled ? (
                                      <div className="flex flex-col items-center gap-1">
                                        <input
                                          type="number"
                                          min="0"
                                          step="any"
                                          value={
                                            raw100gVal === 0 ? "" : raw100gVal
                                          }
                                          placeholder="0"
                                          onChange={(e) => {
                                            const val =
                                              e.target.value === ""
                                                ? 0
                                                : Number(e.target.value);
                                            if (updateIngredientNutrient) {
                                              updateIngredientNutrient(
                                                ing.originalIndex,
                                                n.id,
                                                val,
                                              );
                                            }
                                          }}
                                          className="w-16 px-1 py-1 text-center font-rubik text-xs font-black bg-white border border-stone-250 hover:border-stone-350 focus:border-blue-500 rounded-md outline-none transition-all text-stone-900 shadow-sm [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [appearance:textfield]"
                                        />
                                        <span className="text-[9px] font-bold text-stone-400 whitespace-nowrap">
                                          סה"כ:{" "}
                                          {totalVal !== undefined
                                            ? formatNutrientValue(totalVal)
                                            : "-"}
                                        </span>
                                      </div>
                                    ) : (
                                      <span className="text-stone-600 font-semibold tabular-nums">
                                        {totalVal !== undefined
                                          ? formatNutrientValue(totalVal)
                                          : "-"}
                                      </span>
                                    )}
                                  </td>
                                );
                              })}

                              {/* QUID percent calculate cell */}
                              <td className="p-2 md:p-3 text-center bg-stone-50/20">
                                <div className="flex flex-col items-center gap-1.5 justify-center">
                                  <span className="font-rubik text-xs md:text-sm font-black text-stone-850 tabular-nums">
                                    {totalWeight > 0
                                      ? `${Math.round(((ing.weight || 0) / totalWeight) * 100)}%`
                                      : "0%"}
                                  </span>
                                  <label
                                    className="flex items-center gap-1 text-[9px] font-bold text-stone-550 cursor-pointer select-none"
                                    title="האם להציג את האחוז בסוגריים ברשימת הרכיבים"
                                  >
                                    <input
                                      type="checkbox"
                                      checked={
                                        ing.showQidOnLabel !== undefined
                                          ? ing.showQidOnLabel
                                          : isIngredientInProductName
                                            ? isIngredientInProductName(
                                                ing.nameHe,
                                              )
                                            : false
                                      }
                                      onChange={(e) => {
                                        if (updateIngredientShowQidOnLabel) {
                                          updateIngredientShowQidOnLabel(
                                            ing.originalIndex,
                                            e.target.checked,
                                          );
                                        }
                                      }}
                                      className="w-3 h-3 text-emerald-600 border-stone-300 rounded focus:ring-emerald-500 cursor-pointer"
                                    />
                                    <span className="whitespace-nowrap">
                                      סוגריים
                                    </span>
                                  </label>
                                </div>
                              </td>

                              {/* Checkbox show on label */}
                              <td className="p-2 md:p-3 text-center">
                                <div className="flex justify-center items-center">
                                  <button
                                    type="button"
                                    disabled={!isTableEditingEnabled}
                                    onClick={() =>
                                      updateIngredientShowOnLabel(
                                        ing.originalIndex,
                                        !ing.showOnLabel,
                                      )
                                    }
                                    className={`w-9 h-5 rounded-full relative transition-all ${
                                      !isTableEditingEnabled
                                        ? "opacity-40 cursor-not-allowed"
                                        : "cursor-pointer hover:scale-105"
                                    } ${ing.showOnLabel !== false ? "bg-emerald-600" : "bg-stone-200"}`}
                                  >
                                    <div
                                      className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-all ${ing.showOnLabel !== false ? "right-4.5" : "right-0.5"}`}
                                    />
                                  </button>
                                </div>
                              </td>

                              {/* Toggle for Portion Scenario (תרחיש מנה) */}
                              <td className="p-2 md:p-3 text-center">
                                <div className="flex justify-center items-center">
                                  <button
                                    type="button"
                                    disabled={!isTableEditingEnabled}
                                    onClick={() =>
                                      updateIngredientServingScenario &&
                                      updateIngredientServingScenario(
                                        ing.originalIndex,
                                        !ing.isServingScenario,
                                      )
                                    }
                                    className={`w-9 h-5 rounded-full relative transition-all ${
                                      !isTableEditingEnabled
                                        ? "opacity-40 cursor-not-allowed"
                                        : "cursor-pointer hover:scale-105"
                                    } ${ing.isServingScenario ? "bg-amber-500" : "bg-stone-200"}`}
                                    title="סמן כרכיב מיועד לתרחיש מנה (לא יחושב בערכים הראשיים, מיונים, אלרגנים, הצהרות)"
                                  >
                                    <div
                                      className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-all ${ing.isServingScenario ? "right-4.5" : "right-0.5"}`}
                                    />
                                  </button>
                                </div>
                              </td>

                              {/* Delete Action button */}
                              <td className="p-2 md:p-3 text-center">
                                <div className="flex justify-center items-center">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      removeIngredient(ing.originalIndex)
                                    }
                                    className="p-2 text-stone-300 hover:text-red-500 hover:bg-red-50 border border-transparent hover:border-red-150/40 rounded-xl transition-all active:scale-95"
                                    title="מחק רכיב מהמתכון"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}

                        {/* End of table rows */}
                      </tbody>
                    </table>
                  </div>
                </motion.div>
              ) : (
                /* Card-based grid fallback layout for Recipe Ingredients */
                <motion.div
                  key="cards"
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.2 }}
                  className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 font-sans w-full"
                >
                  {filteredSelectedIngredients.length === 0 ? (
                    <div className="col-span-full p-16 text-center text-stone-400 font-bold bg-stone-50 rounded-2xl border-2 border-dashed border-stone-200">
                      לא נמצאו רכיבים העונים על תנאי הסינון
                    </div>
                  ) : (
                    <>
                      {/* Standard ingredients */}
                      {basicIngredients.length > 0 && (
                        <div className="col-span-full mb-2">
                          <h4 className="text-sm font-black text-emerald-800 bg-emerald-50 px-3.5 py-1.5 rounded-xl inline-block shadow-sm">
                            רכיבי מתכון בסיסי — לא כולל רכיבי תרחיש מנה ({basicIngredients.length} רכיבים):
                          </h4>
                        </div>
                      )}
                      {basicIngredients.map((ing, bIdx) =>
                        renderIngredientCard(ing, bIdx + 1, false)
                      )}

                      {/* Serving scenario ingredients */}
                      {servingScenarioIngredients.length > 0 && (
                        <div className="col-span-full mt-6 mb-2">
                          <h4 className="text-sm font-black text-amber-800 bg-amber-50 px-3.5 py-1.5 rounded-xl inline-block shadow-sm">
                            רכיבי תרחיש מנה — סיקור נפרד ({servingScenarioIngredients.length} רכיבים):
                          </h4>
                        </div>
                      )}
                      {servingScenarioIngredients.map((ing, sIdx) =>
                        renderIngredientCard(ing, sIdx + 1, true)
                      )}
                    </>
                  )}
                  {false && (
                    filteredSelectedIngredients.map((ing, idx) => {
                      const originalIdx = ing.originalIndex;
                      return (
                        <div
                          key={`ing-card-${ing.instanceId || idx}-${idx}`}
                          className="bg-white rounded-3xl p-5 border border-stone-200 hover:shadow-lg hover:border-emerald-300 transition-all duration-300 cursor-pointer relative"
                        >
                          <div className="flex justify-between items-start mb-4">
                            <div className="flex items-center gap-2">
                              <span className="w-6 h-6 rounded-lg bg-[#f1f5f9] font-rubik text-xs font-black text-stone-500 flex items-center justify-center">
                                {ing.originalIndex + 1}
                              </span>
                              <div className="flex flex-col">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleViewIngredientDetails(ing)
                                    }
                                    className="font-black text-stone-880 text-sm leading-tight hover:text-emerald-600 hover:underline text-right transition-all flex items-center gap-1 min-w-0"
                                    title="לחץ להצגת נתוני הרכיב"
                                  >
                                    <Eye className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                                    <span className="truncate block font-black text-stone-800 text-sm leading-tight">
                                      {ing.nameHe}
                                    </span>
                                  </button>
                                  {(ing.isAdditive ||
                                    !!ing.eNumber ||
                                    !!ing.technologicalRole) && (
                                    <span className="text-[9px] font-bold bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded-md border border-amber-100 whitespace-nowrap">
                                      {ing.technologicalRole || "תוסף מזון"}{" "}
                                      {ing.eNumber ? `(${ing.eNumber})` : ""}
                                    </span>
                                  )}
                                </div>
                                {ing.brand && (
                                  <span className="text-[10px] text-stone-400 font-bold truncate max-w-[120px] mt-0.5">
                                    {ing.brand}
                                  </span>
                                )}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setExpandedIngredientIndices((prev) =>
                                  prev.includes(originalIdx)
                                    ? prev.filter((i) => i !== originalIdx)
                                    : [...prev, originalIdx],
                                );
                              }}
                              className="p-1 rounded-lg text-stone-400 hover:bg-stone-50 flex items-center justify-center border border-stone-100 hover:border-stone-200 transition-colors"
                              title="הצג מידע נוסף ורכיבים מורכבים"
                            >
                              <Info className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="space-y-4">
                            {/* Weight Field inside card */}
                            <div className="flex items-center justify-between">
                              <span className="text-xs text-stone-400 font-bold">
                                משקל רכיב:
                              </span>
                              <div className="flex items-center gap-1 bg-stone-50 px-2 py-1 rounded-xl border border-stone-100 focus-within:border-emerald-500">
                                <input
                                  type="number"
                                  value={
                                    ing.weight === undefined ? "" : ing.weight
                                  }
                                  placeholder="0"
                                  min="0"
                                  step="any"
                                  onChange={(e) => {
                                    const val =
                                      e.target.value === ""
                                        ? undefined
                                        : Number(e.target.value);
                                    updateIngredientWeight(
                                      ing.originalIndex,
                                      val,
                                    );
                                  }}
                                  className="w-16 bg-transparent text-center font-rubik text-xs font-black text-stone-850 outline-none [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [appearance:textfield]"
                                />
                                <span className="text-[10px] font-bold text-stone-400 uppercase">
                                  ג'
                                </span>
                              </div>
                            </div>

                            {/* QUID inside card */}
                            <div className="flex items-center justify-between">
                              <span className="text-xs text-stone-400 font-bold">
                                אחוז במתכון (QUID):
                              </span>
                              <div className="flex items-center gap-3">
                                <span className="font-rubik text-sm font-black text-emerald-600">
                                  {totalWeight > 0
                                    ? `${Math.round(((ing.weight || 0) / totalWeight) * 100)}%`
                                    : "0%"}
                                </span>
                                <label className="flex items-center gap-1 text-[10px] text-stone-500 font-bold cursor-pointer select-none">
                                  <input
                                    type="checkbox"
                                    checked={
                                      ing.showQidOnLabel !== undefined
                                        ? ing.showQidOnLabel
                                        : isIngredientInProductName
                                          ? isIngredientInProductName(
                                              ing.nameHe,
                                            )
                                          : false
                                    }
                                    onChange={(e) => {
                                      if (updateIngredientShowQidOnLabel) {
                                        updateIngredientShowQidOnLabel(
                                          ing.originalIndex,
                                          e.target.checked,
                                        );
                                      }
                                    }}
                                    className="w-3.5 h-3.5 text-emerald-600 border-stone-300 rounded focus:ring-emerald-500 cursor-pointer"
                                  />
                                  <span>בסוגריים בתווית?</span>
                                </label>
                              </div>
                            </div>

                            {/* Allergens within Card Falls Fallback */}
                            {((ing.containsAllergens &&
                              ing.containsAllergens.length > 0) ||
                              (ing.mayContainAllergens &&
                                ing.mayContainAllergens.length > 0)) && (
                              <div className="pt-2 border-t border-stone-100 flex flex-wrap gap-1">
                                {Array.from(new Set([
                                  ...(ing.containsAllergens || []),
                                  ...(ing.mayContainAllergens || []),
                                ])).map((id: string) => {
                                  const resolved =
                                    expandedAllergens.find(
                                      (a) => a.id === id,
                                    ) || allergens.find((a) => a.id === id);
                                  const isContains = ing.containsAllergens?.includes(id);
                                  return (
                                    <span
                                      key={id}
                                      className={`text-[8px] font-extrabold px-1.5 py-0.5 rounded-md flex items-center gap-0.5 shrink-0 border ${
                                        isContains
                                          ? "bg-red-50 text-red-700 border-red-100"
                                          : "bg-amber-50 text-amber-700 border-amber-100"
                                      }`}
                                    >
                                      {resolved?.name_he || id}{" "}
                                      <span className="text-[8px] font-medium bg-white px-1 rounded ml-1">
                                        {isContains ? "מכיל" : "עלול"}
                                      </span>
                                    </span>
                                  );
                                })}
                              </div>
                            )}

                            {/* Standard Core Nutrients summary row inside card */}
                            <div className="pt-3 border-t border-stone-100 grid grid-cols-4 gap-1">
                              {MANDATORY_NUTRIENTS.slice(0, 4).map((n) => {
                                const originalNut = ing.nutrients?.find(
                                  (nut) => nut.code === n.id || nut.id === n.id,
                                );
                                const factor = (ing.weight || 0) / 100;
                                const val = originalNut
                                  ? (originalNut.value !== undefined
                                      ? originalNut.value
                                      : originalNut.amount !== undefined
                                        ? originalNut.amount
                                        : 0) * factor
                                  : 0;
                                return (
                                  <div
                                    key={n.id}
                                    className="bg-[#f8fafc] p-1 rounded-lg border border-stone-100 flex flex-col items-center"
                                  >
                                    <span className="text-[8px] font-black text-stone-400 uppercase tracking-tighter">
                                      {n.labelHe}
                                    </span>
                                    <span className="text-stone-800 font-rubik font-black text-[10px] mt-0.5">
                                      {formatNutrientValue(val)}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>

                            <AnimatePresence>
                              {expandedIngredientIndices.includes(
                                originalIdx,
                              ) && (
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: "auto", opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  className="overflow-hidden pb-4"
                                >
                                  {ing.subIngredients &&
                                    ing.subIngredients.length > 0 && (
                                      <div className="space-y-2 mb-4">
                                        <p className="text-[10px] font-black text-amber-600 uppercase tracking-widest">
                                          רכיבים מורכבים:
                                        </p>
                                        <div className="flex flex-wrap gap-1">
                                          {formatSubIngredientsToDisplayItems(
                                            ing.subIngredients,
                                            ing.nameHe,
                                            isIngredientInProductName,
                                          ).map((subItem, sIdx) => (
                                            <span
                                              key={`sub-${ing.instanceId || idx}-${sIdx}`}
                                              className={`text-[9px] font-bold px-2 py-1 rounded-lg border ${
                                                subItem.isAdditive
                                                  ? "bg-amber-50 text-amber-700 border-amber-100"
                                                  : "bg-stone-50 text-stone-500 border-stone-200"
                                              }`}
                                            >
                                              {subItem.text}
                                            </span>
                                          ))}
                                        </div>
                                      </div>
                                    )}

                                  <div className="border-t border-stone-100 pt-3 flex items-center justify-between text-xs text-stone-550">
                                    <span className="font-bold">
                                      תפקיד טכנולוגי:
                                    </span>
                                    <span>
                                      {ing.isAdditive ||
                                      !!ing.eNumber ||
                                      !!ing.technologicalRole
                                        ? ing.technologicalRole || "תוסף מזון"
                                        : "רכיב מזון רגיל"}
                                    </span>
                                  </div>
                                  <div className="pt-2 flex items-center justify-between text-xs text-stone-550">
                                    <span className="font-bold">
                                      מציג בתווית:
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateIngredientShowOnLabel(
                                          originalIdx,
                                          !ing.showOnLabel,
                                        )
                                      }
                                      className={`px-2 py-1 rounded-md text-[10px] font-black tracking-wider transition-colors ${ing.showOnLabel !== false ? "bg-[#f0fdf4] text-emerald-800 border border-[#dcfce7]" : "bg-stone-100 text-stone-500"}`}
                                    >
                                      {ing.showOnLabel !== false ? "כן" : "לא"}
                                    </button>
                                  </div>
                                  <div className="pt-2 flex items-center justify-between text-xs text-stone-550">
                                    <span className="font-bold">
                                      תרחיש מנה?
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateIngredientServingScenario &&
                                        updateIngredientServingScenario(
                                          originalIdx,
                                          !ing.isServingScenario,
                                        )
                                      }
                                      className={`px-2 py-1 rounded-md text-[10px] font-black tracking-wider transition-colors border ${ing.isServingScenario ? "bg-amber-50 border-amber-100 text-amber-805" : "bg-stone-100 border-transparent text-stone-555"}`}
                                      title="אם מסומן, הרכיב לא ילקח בחשבון בחישובים הראשיים (סה''כ ערכים, אלרגנים, הצהרות)"
                                    >
                                      {ing.isServingScenario ? "כן" : "לא"}
                                    </button>
                                  </div>
                                  <div className="pt-3 flex justify-end">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        removeIngredient(originalIdx)
                                      }
                                      className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 text-red-605 hover:bg-red-100 border border-red-150/50 rounded-lg text-xs font-black transition-all"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      מחק רכיב
                                    </button>
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        </div>
                      );
                    })
                  )}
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
                                      className={`text-[10px] font-black border px-2 py-0.5 rounded-lg flex items-center gap-1.5 ${
                                        isContains 
                                          ? "bg-red-50 text-red-800 border-red-200" 
                                          : "bg-amber-50 text-amber-800 border-amber-200"
                                      }`}
                                    >
                                      {resolved?.name_he || id}
                                      <span className={`text-[8px] font-bold px-1 rounded ${
                                          isContains ? "bg-red-200 text-red-700" : "bg-amber-200 text-amber-700"
                                      }`}>
                                          {isContains ? "מכיל" : "עלול"}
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
                                        <div className="col-span-3 text-center font-rubik font-bold text-stone-500">
                                          {formatNutrientValue(rawVal)}{" "}
                                          {n.unit_he}
                                        </div>
                                        <div
                                          className={`col-span-3 text-center font-rubik font-black ${isMandatory ? "text-emerald-700" : "text-stone-800"}`}
                                        >
                                          {formatNutrientValue(calculatedVal)}{" "}
                                          {n.unit_he}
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
                                {selectedDetailIngredient.weight}g) מתוך 100g.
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
                        type="number"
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
                          type="number"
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
    </div>
  );
};
