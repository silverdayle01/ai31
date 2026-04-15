import React, { useState, useEffect, useMemo } from 'react';
import { 
  X, 
  Plus, 
  Search, 
  Trash2, 
  Save, 
  Calculator, 
  ChevronDown, 
  ChevronUp,
  Info,
  ChefHat,
  Loader2,
  Sparkles,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Eye
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Food, Recipe, RecipeIngredient, CookingFactor, FoodAdditive, FoodCategory, AdditiveLimit } from '../types';
import { ALL_NUTRIENTS, MANDATORY_NUTRIENTS } from '../constants/nutrients';
import { NUTRITION_LABELING_REQUIREMENTS, LabelRequirement } from '../constants/labelingRequirements';
import { GoogleGenAI, Type } from "@google/genai";
import { CheckCircle2, AlertTriangle, HelpCircle } from 'lucide-react';

interface CalculationTooltipProps {
  formula: string;
  explanation: string;
  children: React.ReactNode;
}

const CalculationTooltip: React.FC<CalculationTooltipProps> = ({ formula, explanation, children }) => (
  <div className="group relative inline-block">
    <div className="border-b border-dotted border-stone-400 cursor-help hover:text-emerald-600 transition-colors">
      {children}
    </div>
    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 p-2 bg-stone-900/95 backdrop-blur-sm text-white text-[9px] rounded-lg shadow-2xl opacity-0 group-hover:opacity-100 transition-all duration-200 delay-300 pointer-events-none z-[100] text-right leading-tight border border-white/10 scale-95 group-hover:scale-100 origin-bottom">
      <div className="flex items-center gap-1 mb-1 text-emerald-400 font-bold border-b border-white/10 pb-1">
        <HelpCircle className="w-2.5 h-2.5" />
        <span>חישוב:</span>
      </div>
      <div className="font-mono bg-black/40 p-1 rounded mb-1.5 text-left dir-ltr overflow-x-auto whitespace-nowrap scrollbar-hide">
        {formula}
      </div>
      <p className="text-stone-300 leading-normal">{explanation}</p>
      <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-stone-900/95" />
    </div>
  </div>
);

const NutritionLabel: React.FC<{
  servingSizes: number[];
  onRemoveServing: (size: number) => void;
  selectedNutrients: Set<string>;
  getLabelValue: (req: LabelRequirement, weight: number) => string | null;
}> = ({ servingSizes, onRemoveServing, selectedNutrients, getLabelValue }) => {
  const [showExplanation, setShowExplanation] = useState(false);
  const requirements = NUTRITION_LABELING_REQUIREMENTS
    .filter(req => selectedNutrients.has(req.item_he))
    .sort((a, b) => a.priority - b.priority);

  const extraNutrients = Array.from(selectedNutrients)
    .filter(name => !NUTRITION_LABELING_REQUIREMENTS.some(r => r.item_he === name))
    .map(name => {
      const nutrient = ALL_NUTRIENTS.find(n => n.labelHe === name);
      return {
        item_he: name,
        unit: nutrient?.unitHe || '',
        is_child: false,
        priority: 99
      };
    });

  const allDisplayItems = [...requirements, ...extraNutrients];

  const translateUnit = (unit: string) => {
    const unitMap: Record<string, string> = {
      'kcal': 'קלוריות',
      'g': 'גרם',
      'mg': 'מ"ג',
      'mcg': 'מק"ג',
      'teaspoons': 'כפיות',
      'various': '',
      'קק"ל': 'קלוריות',
      'מיליגרם': 'מ"ג',
      'מיקרוגרם': 'מק"ג',
      'גרם': 'גרם'
    };
    return unitMap[unit] || unit;
  };

  return (
    <div className="flex flex-col lg:flex-row gap-8 items-start justify-center">
      {/* The Label Itself */}
      <div className="bg-white border-2 border-black p-4 w-full max-w-2xl font-sans text-right dir-rtl shadow-xl shrink-0 overflow-x-auto" style={{ fontFamily: 'Arial, sans-serif' }}>
        <h3 className="text-xl font-black border-b-4 border-black pb-1 mb-2">סימון תזונתי</h3>
        
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b-2 border-black">
              <th className="py-2 text-right font-black"></th>
              <th className="py-2 text-center font-black border-r border-black/10 min-w-[100px]">ל-100 ג' מזון</th>
              {servingSizes.map((size) => (
                <th key={size} className="py-2 text-center font-black border-r border-black/10 relative group min-w-[100px]">
                  ל-{size} ג' מזון
                  <button 
                    onClick={() => onRemoveServing(size)}
                    className="absolute -top-1 -left-1 bg-red-500 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity z-10"
                    title="מחק עמודה"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {allDisplayItems.map(req => {
              const unitHe = translateUnit(req.unit);
              const val100 = getLabelValue(req as LabelRequirement, 100);
              
              if (val100 === null) return null;

              return (
                <tr key={req.item_he} className={`border-b border-black/10 ${req.is_child ? 'bg-stone-50' : 'font-bold'}`}>
                  <td className={`py-1.5 ${req.is_child ? 'pr-4' : ''}`}>
                    {String(req.item_he).includes(`(${unitHe})`) ? String(req.item_he) : `${req.item_he}${unitHe ? ` (${unitHe})` : ''}`}
                  </td>
                  <td className="py-1.5 text-center dir-ltr border-r border-black/5">{val100 || '-'}</td>
                  {servingSizes.map((size) => (
                    <td key={size} className="py-1.5 text-center dir-ltr border-r border-black/5">
                      {getLabelValue(req as LabelRequirement, size) || '-'}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Label Explanation Panel */}
      <div className="flex-1 bg-stone-50 rounded-2xl border border-stone-200 text-right dir-rtl max-w-md transition-all duration-300">
        <button 
          onClick={() => setShowExplanation(!showExplanation)}
          className="w-full p-4 flex items-center justify-between text-stone-900 hover:bg-stone-100 transition-colors rounded-t-2xl"
        >
          <div className="flex items-center gap-2 font-bold">
            <Info className="w-5 h-5 text-emerald-600" />
            פירוט חוקי הסימון (JSON)
          </div>
          {showExplanation ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
        </button>
        
        <AnimatePresence>
          {showExplanation && (
            <motion.div 
              key="explanation-content"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="p-6 pt-0 space-y-4 text-xs text-stone-600 leading-relaxed border-t border-stone-200 mt-2">
                <div>
                  <p className="font-bold text-stone-800 mb-1">1. תעדוף וסדר (Priority):</p>
                  <p>הרכיבים מסודרים לפי סדר החשיבות שנקבע בתקנות (אנרגיה, שומנים, נתרן, פחמימות, חלבונים).</p>
                </div>
                <div>
                  <p className="font-bold text-stone-800 mb-1">2. חובת סימון (Status):</p>
                  <p>רכיבים המסומנים כ-MUST מופיעים תמיד. רכיבים מותנים (CONDITIONAL) מופיעים אם עברו סף מסוים או אם המשתמש בחר להציגם.</p>
                </div>
                <div>
                  <p className="font-bold text-stone-800 mb-1">3. כללי עיגול (Rounding):</p>
                  <ul className="list-disc list-inside space-y-1 pr-2">
                    <li>ערכים מעל 10: עיגול למספר שלם קרוב (Math.round).</li>
                    <li>ערכים בין 0.5 ל-10: ספרה אחת אחרי הנקודה (toFixed(1)).</li>
                    <li>חלבון/פחמימות/שומן/סוכר &lt; 0.5 גרם: מוצג כ-"0".</li>
                    <li>נתרן &lt; 5 מ"ג: מוצג כ-"0".</li>
                    <li>כולסטרול &lt; 2.5 מ"ג: מוצג כ-"0".</li>
                    <li>כפיות סוכר: עיגול לרבעי כפיות.</li>
                  </ul>
                </div>
                <div>
                  <p className="font-bold text-stone-800 mb-1">4. חישוב אנרגיה (Formula):</p>
                  <p className="font-mono text-[10px] bg-white p-2 rounded border border-stone-200 dir-ltr text-left">
                    (P*4) + (C_net*4) + (F*9) + (Pol*2.4) + (Alc*7) + (Fib*2)
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

interface RecipeBuilderProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (recipe: Recipe) => Promise<void>;
  foods: Food[];
  additives: FoodAdditive[];
  foodCategories: FoodCategory[];
  additiveLimits: AdditiveLimit[];
  initialRecipe?: Recipe | null;
  userId: string;
  onAddNewIngredient: () => void;
  onViewFood: (food: Food) => void;
  cookingFactors: CookingFactor[];
}

export const RecipeBuilder: React.FC<RecipeBuilderProps> = ({
  isOpen,
  onClose,
  onSave,
  foods,
  additives,
  foodCategories,
  additiveLimits,
  initialRecipe,
  userId,
  onAddNewIngredient,
  onViewFood,
  cookingFactors
}) => {
  const [name, setName] = useState('');
  const [totalWeight, setTotalWeight] = useState<number>(0);
  const [netWeight, setNetWeight] = useState<number | undefined>(undefined);
  const [selectedCookingFactorId, setSelectedCookingFactorId] = useState<string>('');
  const [selectedFoodCategoryId, setSelectedFoodCategoryId] = useState<string>('');
  const [selectedIngredients, setSelectedIngredients] = useState<RecipeIngredient[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [showNutrientsSummary, setShowNutrientsSummary] = useState(false);
  const [servingSizes, setServingSizes] = useState<number[]>([]);
  const [currentServingInput, setCurrentServingInput] = useState<number>(100);
  const [expandedIngredientIndices, setExpandedIngredientIndices] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [manuallySelectedNutrients, setManuallySelectedNutrients] = useState<Set<string>>(new Set());
  const [showNutritionLabel, setShowNutritionLabel] = useState(false);
  const [showWeightLossExplanation, setShowWeightLossExplanation] = useState(false);

  const isOrderCorrect = useMemo(() => {
    if (selectedIngredients.length <= 1) return true;
    for (let i = 0; i < selectedIngredients.length - 1; i++) {
      if (selectedIngredients[i].weight < selectedIngredients[i + 1].weight) {
        return false;
      }
    }
    return true;
  }, [selectedIngredients]);

  const moveIngredient = (index: number, direction: 'up' | 'down') => {
    const newIngs = [...selectedIngredients];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex >= 0 && targetIndex < newIngs.length) {
      const temp = newIngs[index];
      newIngs[index] = newIngs[targetIndex];
      newIngs[targetIndex] = temp;
      setSelectedIngredients(newIngs);
      setError(null);
    }
  };

  const autoSortIngredients = () => {
    const sorted = [...selectedIngredients].sort((a, b) => b.weight - a.weight);
    setSelectedIngredients(sorted);
    setError(null);
  };

  const additiveValidations = useMemo(() => {
    if (!selectedFoodCategoryId || !netWeight || netWeight <= 0) return {};

    const validations: Record<string, { actual: number; limit: number; isExceeded: boolean; isGmp: boolean }> = {};

    selectedIngredients.forEach(ing => {
      // Check if this ingredient is an additive (we store e_number or id in foodId for additives)
      const additive = additives.find(a => a.id === ing.foodId || a.e_number === ing.foodId || (ing.foodId.startsWith('E') && a.e_number === ing.foodId.split(' - ')[0]));
      
      if (additive) {
        const limit = additiveLimits.find(l => l.additive_id === additive.id && l.category_id === selectedFoodCategoryId);
        
        if (limit) {
          const actualConcentration = (ing.weight * 1000) / (netWeight / 1000); // mg / kg
          validations[ing.foodId] = {
            actual: Math.round(actualConcentration),
            limit: limit.max_level_mg_kg || 0,
            isExceeded: !limit.is_gmp && limit.max_level_mg_kg !== undefined && actualConcentration > limit.max_level_mg_kg,
            isGmp: limit.is_gmp
          };
        }
      }
    });

    return validations;
  }, [selectedIngredients, selectedFoodCategoryId, netWeight, additives, additiveLimits]);

  useEffect(() => {
    if (initialRecipe) {
      setName(initialRecipe.name);
      setNetWeight(initialRecipe.netWeight);
      setSelectedCookingFactorId(initialRecipe.cooking_factor_id || '');
      setSelectedFoodCategoryId(initialRecipe.food_category_id || '');
      
      // Ensure water_100g and solids are present for all ingredients
      const processedIngredients = initialRecipe.ingredients.map(ing => {
        if (ing.water_100g !== undefined && ing.solids !== undefined) return ing;
        
        const waterNutrient = ing.nutrients.find(n => n.code === 'water_g');
        const water_100g = waterNutrient ? waterNutrient.value : 0;
        const solids = ing.weight * (1 - water_100g / 100);
        
        return { ...ing, water_100g, solids };
      });
      
      setSelectedIngredients(processedIngredients);
      setExpandedIngredientIndices([]);
      
      if (initialRecipe.labelConfig) {
        setManuallySelectedNutrients(new Set(initialRecipe.labelConfig.selectedNutrients));
        setServingSizes(initialRecipe.labelConfig.servingSizes || []);
        setCurrentServingInput(initialRecipe.labelConfig.servingSize);
        setShowNutritionLabel(initialRecipe.labelConfig.showLabel);
      }
    } else {
      setName('');
      setNetWeight(undefined);
      setSelectedCookingFactorId('');
      setSelectedFoodCategoryId('');
      setSelectedIngredients([]);
      setExpandedIngredientIndices([]);
    }
  }, [initialRecipe, isOpen]);

  // Automatically calculate net weight if cooking factor is selected
  useEffect(() => {
    if (selectedCookingFactorId && totalWeight > 0) {
      const factor = cookingFactors.find(f => f.id === selectedCookingFactorId);
      if (factor) {
        setNetWeight(Math.round(totalWeight * factor.yield_factor));
      }
    }
  }, [selectedCookingFactorId, totalWeight, cookingFactors]);

  // Automatically calculate total weight whenever ingredients change
  useEffect(() => {
    const calculatedWeight = selectedIngredients.reduce((sum, ing) => sum + (ing.weight || 0), 0);
    setTotalWeight(calculatedWeight);
  }, [selectedIngredients]);

  const totalSolids = useMemo(() => {
    return selectedIngredients.reduce((sum, ing) => sum + (ing.solids || 0), 0);
  }, [selectedIngredients]);

  const theoreticalWeight = useMemo(() => {
    if (selectedCookingFactorId) {
      const factor = cookingFactors.find(f => f.id === selectedCookingFactorId);
      if (factor) {
        return Math.round(totalWeight * factor.yield_factor);
      }
    }
    return undefined;
  }, [selectedCookingFactorId, totalWeight, cookingFactors]);

  // Validation for net weight
  useEffect(() => {
    if (netWeight !== undefined && netWeight < totalSolids - 0.1) { // Small buffer for float precision
      setError(`Physical Impossibility: Final weight (${netWeight}g) cannot be less than solids (${Math.round(totalSolids)}g)`);
    } else {
      setError(null);
    }
  }, [netWeight, totalSolids]);

  const filteredItems = useMemo(() => {
    if (!searchTerm.trim()) return [];
    const term = searchTerm.toLowerCase();
    
    const foodResults = foods.filter(f => 
      f.nameHe?.toLowerCase().includes(term) || 
      f.nameEn?.toLowerCase().includes(term) ||
      f.aliases?.he?.some(a => a.toLowerCase().includes(term))
    ).slice(0, 10).map(f => ({ type: 'food' as const, data: f }));

    const additiveResults = additives.filter(a =>
      a.e_number.toLowerCase().includes(term) ||
      a.name_he.toLowerCase().includes(term) ||
      a.name_en?.toLowerCase().includes(term)
    ).slice(0, 5).map(a => ({ type: 'additive' as const, data: a }));

    return [...foodResults, ...additiveResults];
  }, [foods, additives, searchTerm]);

  const toggleIngredientExpansion = (idx: number) => {
    setExpandedIngredientIndices(prev => 
      prev.includes(idx) ? prev.filter(i => i !== idx) : [...prev, idx]
    );
  };

  const addIngredient = (food: Food) => {
    const waterNutrient = food.nutrients?.find(n => n.code === 'water_g');
    const water_100g = waterNutrient ? waterNutrient.value : 0;
    const weight = 100;
    const solids = weight * (1 - water_100g / 100);

    const newIng: RecipeIngredient = {
      foodId: food.id,
      nameHe: food.nameHe || food.nameEn,
      weight,
      nutrients: food.nutrients || [],
      water_100g,
      solids,
      subIngredients: food.subIngredients
    };
    setSelectedIngredients([...selectedIngredients, newIng]);
    setSearchTerm('');
  };

  const addAdditive = (additive: FoodAdditive) => {
    const weight = 1; // Default small weight for additives
    const newIng: RecipeIngredient = {
      foodId: additive.id || additive.e_number,
      nameHe: `${additive.e_number} - ${additive.name_he}`,
      weight,
      nutrients: [], // Additives usually don't have nutrients in this context
      water_100g: 0,
      solids: weight
    };
    setSelectedIngredients([...selectedIngredients, newIng]);
    setSearchTerm('');
  };

  const removeIngredient = (index: number) => {
    setSelectedIngredients(selectedIngredients.filter((_, i) => i !== index));
  };

  const updateIngredientWeight = (index: number, weight: number) => {
    const newIngs = [...selectedIngredients];
    const ing = newIngs[index];
    ing.weight = weight;
    if (ing.water_100g !== undefined) {
      ing.solids = weight * (1 - ing.water_100g / 100);
    }
    setSelectedIngredients(newIngs);
    setError(null);
  };

  const nutrientsSummary = useMemo(() => {
    const summary: Record<string, number> = {};
    selectedIngredients.forEach(ing => {
      ing.nutrients.forEach(n => {
        summary[n.code] = (summary[n.code] || 0) + (n.value * ing.weight / 100);
      });
    });
    return summary;
  }, [selectedIngredients]);

  const isNutrientMandatory = (req: LabelRequirement) => {
    const per100Factor = 100 / (netWeight || totalWeight);
    const getVal100 = (code: string) => (nutrientsSummary[code] || 0) * per100Factor;

    // 1. MUST items from JSON
    if (req.status_en === 'MUST') return true;

    // 2. CONDITIONAL items from JSON
    if (req.status_en === 'CONDITIONAL') {
      if (req.item_he === 'חומצות שומן רוויות' || req.item_he === 'חומצות שומן טראנס' || req.item_he === 'כולסטרול') {
        return getVal100('fat_g') > 2;
      }
      if (req.item_he === 'כפיות סוכר') {
        return getVal100('sugars_g') >= 2;
      }
      if (req.item_he === 'רב-כהליים') {
        return getVal100('sugar_alcohols_g') >= 0.5;
      }
    }

    // 3. OPTIONAL_CONDITIONAL (Vitamins/Minerals)
    // According to JSON: "Only allowed if meeting thresholds in 3rd schedule"
    // For simplicity, we treat as optional for user selection unless they are mandatory in specific categories
    
    return false;
  };

  const selectedLabelNutrients = useMemo(() => {
    const next = new Set(manuallySelectedNutrients);
    NUTRITION_LABELING_REQUIREMENTS.forEach(req => {
      if (isNutrientMandatory(req)) {
        next.add(req.item_he);
      }
    });
    return next;
  }, [manuallySelectedNutrients, nutrientsSummary, netWeight, totalWeight]);

  const formatNutrientValue = (val: number) => {
    // Show up to 4 decimal places, but remove trailing zeros
    return parseFloat(val.toFixed(4)).toString();
  };

  const calculateCustomCalories = (nutrients: { code: string; value: number }[]) => {
    const getVal = (code: string) => nutrients.find(n => n.code === code)?.value || 0;
    
    const protein = getVal('protein_g');
    const fat = getVal('fat_g');
    const carbs = getVal('carbs_g');
    const fiber = getVal('fiber_g');
    const alcohol = getVal('alcohol_g');
    const polyols = getVal('sugar_alcohols_g');
    
    // Formula: (Protein * 4) + ((Carbs - Polyols) * 4) + (Fat * 9) + (Polyols * 2.4) + (Alcohol * 7) + (Fiber * 2)
    const cal = (protein * 4) + (Math.max(0, carbs - polyols) * 4) + (fat * 9) + (polyols * 2.4) + (alcohol * 7) + (fiber * 2);
    return cal;
  };

  const calculateSummaryCustomCalories = () => {
    const getVal = (code: string) => nutrientsSummary[code] || 0;
    const protein = getVal('protein_g');
    const fat = getVal('fat_g');
    const carbs = getVal('carbs_g');
    const fiber = getVal('fiber_g');
    const alcohol = getVal('alcohol_g');
    const polyols = getVal('sugar_alcohols_g');
    
    const cal = (protein * 4) + (Math.max(0, carbs - polyols) * 4) + (fat * 9) + (polyols * 2.4) + (alcohol * 7) + (fiber * 2);
    return cal;
  };

  const getLabelValue = (req: LabelRequirement, weight: number) => {
    const factor = weight / (netWeight || totalWeight);
    const getNutrientVal = (code: string) => (nutrientsSummary[code] || 0) * factor;

    let rawValue = 0;

    if (req.is_calculated) {
      if (req.item_he === 'אנרגיה (קלוריות)') {
        const p = getNutrientVal('protein_g');
        const f = getNutrientVal('fat_g');
        const c = getNutrientVal('carbs_g');
        const fib = getNutrientVal('fiber_g');
        const alc = getNutrientVal('alcohol_g');
        const pol = getNutrientVal('sugar_alcohols_g');
        rawValue = (p * 4) + (Math.max(0, c - pol) * 4) + (f * 9) + (pol * 2.4) + (alc * 7) + (fib * 2);
      } else if (req.item_he === 'כפיות סוכר') {
        const sugars = getNutrientVal('sugars_g');
        rawValue = sugars / 4;
      }
    } else {
      const labelToCode: Record<string, string> = {
        'סך השומנים': 'fat_g',
        'חומצות שומן רוויות': 'saturated_fat_g',
        'חומצות שומן טראנס': 'trans_fat_g',
        'כולסטרול': 'cholesterol_mg',
        'נתרן': 'sodium_mg',
        'סך הפחמימות': 'carbs_g',
        'סוכרים': 'sugars_g',
        'רב-כהליים': 'sugar_alcohols_g',
        'עמילנים': 'starch_g',
        'סיבים תזונתיים': 'fiber_g',
        'חלבונים': 'protein_g'
      };
      
      let code = labelToCode[req.item_he];
      if (!code) {
        const nutrient = ALL_NUTRIENTS.find(n => n.labelHe === req.item_he);
        if (nutrient) code = nutrient.id;
      }

      if (code) {
        rawValue = getNutrientVal(code);
      }
    }

    // Standard Rounding Rules from Point 3
    const applyStandardRounding = (val: number, itemHe: string) => {
      // Zero thresholds from JSON
      if (['חלבונים', 'סך הפחמימות', 'סך השומנים', 'סוכרים'].includes(itemHe) && val < 0.5) return "0";
      if (itemHe === 'נתרן' && val < 5) return "0";
      if (itemHe === 'כולסטרול' && val <= 2.5) return "0";

      if (val > 10) return Math.round(val).toString();
      if (val >= 0.5) return val.toFixed(1);
      return "0";
    };

    if (req.rounding_rule === 'round_to_nearest_whole_calorie') {
      return Math.round(rawValue).toString();
    }
    
    if (req.rounding_rule === 'fractional_teaspoon_threshold_rounding') {
      const whole = Math.floor(rawValue);
      const frac = rawValue - whole;
      if (frac <= 0.125) return whole.toString();
      if (frac <= 0.375) return (whole + 0.25).toString();
      if (frac <= 0.625) return (whole + 0.5).toString();
      if (frac <= 0.875) return (whole + 0.75).toString();
      return (whole + 1).toString();
    }

    if (req.rounding_rule === 'do_not_display_if_below_0_5g' && rawValue < 0.5) {
      return null; // This will hide the row if it's conditional and below threshold
    }

    // If optional and value is 0, hide it (unless it's a MUST item which is handled above)
    if (req.status_en === 'OPTIONAL' && rawValue === 0) {
      return null;
    }

    // Special JSON rules that might be more restrictive (e.g. "less than 0.1")
    if (req.rounding_rule === 'lte_0_1g_special_display' && rawValue <= 0.1) return 'פחות מ-0.1';
    if (req.rounding_rule === 'lte_0_5g_special_display' && rawValue <= 0.5) return 'פחות מ-0.5';

    return applyStandardRounding(rawValue, req.item_he);
  };

  const toggleLabelNutrient = (itemHe: string) => {
    const req = NUTRITION_LABELING_REQUIREMENTS.find(r => r.item_he === itemHe);
    if (req && isNutrientMandatory(req)) return;

    setManuallySelectedNutrients(prev => {
      const next = new Set(prev);
      if (next.has(itemHe)) {
        next.delete(itemHe);
      } else {
        next.add(itemHe);
      }
      return next;
    });
  };

  const validateLabelRequirements = () => {
    const missingMust = NUTRITION_LABELING_REQUIREMENTS
      .filter(req => req.status_en === 'MUST')
      .filter(req => {
        if (req.is_calculated) return false;
        
        const labelToCode: Record<string, string> = {
          'סך השומנים': 'fat_g',
          'חומצות שומן רוויות': 'saturated_fat_g',
          'חומצות שומן טראנס': 'trans_fat_g',
          'כולסטרול': 'cholesterol_mg',
          'נתרן': 'sodium_mg',
          'סך הפחמימות': 'carbs_g',
          'סוכרים': 'sugars_g',
          'רב-כהליים': 'sugar_alcohols_g',
          'חלבונים': 'protein_g'
        };
        const code = labelToCode[req.item_he];
        return !nutrientsSummary[code] && nutrientsSummary[code] !== 0;
      });
    
    if (missingMust.length > 0) {
      setError(`חסרים ערכי חובה לתווית: ${missingMust.map(m => m.item_he).join(', ')}`);
      return false;
    }
    return true;
  };

  const getCalorieBreakdown = (nutrients: { code: string; value: number }[], weight: number) => {
    const getVal = (code: string) => nutrients.find(n => n.code === code)?.value || 0;
    
    const protein = getVal('protein_g');
    const fat = getVal('fat_g');
    const carbs = getVal('carbs_g');
    const fiber = getVal('fiber_g');
    const alcohol = getVal('alcohol_g');
    const polyols = getVal('sugar_alcohols_g');
    
    const factor = weight / 100;
    
    const pVal = protein * 4 * factor;
    const cVal = Math.max(0, carbs - polyols) * 4 * factor;
    const fVal = fat * 9 * factor;
    const polVal = polyols * 2.4 * factor;
    const alcVal = alcohol * 7 * factor;
    const fibVal = fiber * 2 * factor;
    
    const total = Math.round(pVal + cVal + fVal + polVal + alcVal + fibVal);
    
    const formula = `(${formatNutrientValue(protein)}×4) + ((${formatNutrientValue(carbs)}-${formatNutrientValue(polyols)})×4) + (${formatNutrientValue(fat)}×9) + (${formatNutrientValue(polyols)}×2.4) + (${formatNutrientValue(alcohol)}×7) + (${formatNutrientValue(fiber)}×2)`;
    const result = `סה"כ ל-100 גרם: ${Math.round(total / factor)} קק"ל. עבור ${weight} גרם: ${total} קק"ל.`;
    
    return { total, formula, result };
  };

  const handleSave = async () => {
    if (!name.trim() || totalWeight <= 0 || selectedIngredients.length === 0) {
      alert('אנא מלא את כל השדות הנדרשים והוסף לפחות רכיב אחד.');
      return;
    }

    if (error) {
      alert(error);
      return;
    }

    if (!isOrderCorrect) {
      setError('שים לב: סדר הרכיבים אינו יורד לפי משקל. יש לסדר את הרכיבים מהכמות הגדולה לקטנה לפני השמירה.');
      return;
    }

    setIsSaving(true);
    try {
      const recipe: Recipe = {
        name,
        totalWeight,
        netWeight,
        cooking_factor_id: selectedCookingFactorId || undefined,
        food_category_id: selectedFoodCategoryId || undefined,
        ingredients: selectedIngredients,
        nutrientsSummary,
        userId,
        labelConfig: {
          selectedNutrients: Array.from(selectedLabelNutrients),
          servingSize: currentServingInput,
          servingSizes: servingSizes,
          showLabel: showNutritionLabel
        },
        updatedAt: new Date()
      };
      if (initialRecipe?.id) {
        recipe.id = initialRecipe.id;
      } else {
        recipe.createdAt = new Date();
      }
      await onSave(recipe);
      onClose();
    } catch (error) {
      console.error('Failed to save recipe:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const getAiRecommendations = async () => {
    if (!name.trim() && selectedIngredients.length === 0) {
      alert('אנא הזן שם מתכון או הוסף רכיבים כדי לקבל המלצות AI.');
      return;
    }

    setIsAiLoading(true);
    setAiError(null);

    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error('Gemini API key is missing');
      }

      const ai = new GoogleGenAI({ apiKey });

      const ingredientsList = selectedIngredients.map(ing => ing.nameHe).join(', ');
      const categoriesList = foodCategories.map(cat => `ID: ${cat.id}, Name: ${cat.category_name_he}`).join('\n');
      const factorsList = cookingFactors.map(f => `ID: ${f.id}, Name: ${f.process_name_he}, Factor: ${f.yield_factor}`).join('\n');

      const prompt = `
        נתון מתכון בשם "${name}" עם הרכיבים הבאים: ${ingredientsList}.
        
        אנא המלץ על הקטגוריה המתאימה ביותר ועל מקדם תהליך ההכנה המתאים ביותר מתוך הרשימות הבאות:
        
        קטגוריות מזון (משרד הבריאות):
        ${categoriesList}
        
        מקדמי תהליך הכנה:
        ${factorsList}
        
        החזר את התשובה בפורמט JSON בלבד:
        {
          "categoryId": "ID_OF_CATEGORY",
          "cookingFactorId": "ID_OF_COOKING_FACTOR",
          "reasoning": "הסבר קצר בעברית"
        }
        
        אם אין התאמה טובה למקדם הכנה, החזר מחרוזת ריקה ב-cookingFactorId.
      `;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              categoryId: { type: Type.STRING },
              cookingFactorId: { type: Type.STRING },
              reasoning: { type: Type.STRING }
            },
            required: ["categoryId", "cookingFactorId", "reasoning"]
          }
        }
      });

      const text = response.text;
      if (!text) throw new Error('Empty response from AI');
      
      const recommendation = JSON.parse(text);

      if (recommendation.categoryId) {
        setSelectedFoodCategoryId(recommendation.categoryId);
      }
      if (recommendation.cookingFactorId) {
        setSelectedCookingFactorId(recommendation.cookingFactorId);
      }
      
      if (recommendation.reasoning) {
        console.log('AI Reasoning:', recommendation.reasoning);
      }

    } catch (err) {
      console.error('AI Recommendation failed:', err);
      setAiError('נכשלנו בקבלת המלצות מה-AI. נסה שוב מאוחר יותר.');
    } finally {
      setIsAiLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto" dir="rtl">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white w-full max-w-4xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="px-8 py-6 bg-emerald-600 text-white flex justify-between items-center shrink-0">
          <div className="flex items-center gap-3">
            <ChefHat className="w-8 h-8" />
            <h2 className="text-2xl font-bold">{initialRecipe ? 'עריכת מתכון' : 'בניית מתכון חדש'}</h2>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/20 rounded-full transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-stone-700 mb-2">שם המתכון</label>
                <input 
                  type="text" 
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-right"
                  placeholder="למשל: עוגת שוקולד ביתית"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-stone-700 mb-2">משקל כולל (גרם)</label>
                <div className="w-full px-4 py-3 bg-stone-100 border border-stone-200 rounded-xl text-stone-600 font-bold text-right">
                  {totalWeight.toLocaleString()}
                </div>
                <p className="text-xs text-stone-400 mt-1">המשקל הכולל מחושב אוטומטית לפי סך משקלי הרכיבים במתכון</p>
              </div>
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="block text-sm font-bold text-stone-700">תהליך הכנה (מקדם)</label>
                  <button 
                    onClick={getAiRecommendations}
                    disabled={isAiLoading}
                    className="flex items-center gap-1 text-[10px] font-bold text-emerald-600 hover:text-emerald-700 transition-colors disabled:opacity-50"
                    title="קבל המלצת AI"
                  >
                    {isAiLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                    המלצת AI
                  </button>
                </div>
                <select 
                  value={selectedCookingFactorId}
                  onChange={(e) => setSelectedCookingFactorId(e.target.value)}
                  className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-right"
                >
                  <option value="">ללא תהליך (מקדם 1.0)</option>
                  {cookingFactors.map(factor => (
                    <option key={factor.id} value={factor.id}>
                      {factor.process_name_he} ({factor.yield_factor})
                    </option>
                  ))}
                </select>
                <p className="text-xs text-stone-400 mt-1">בחירת תהליך תעדכן אוטומטית את משקל הנטו</p>
              </div>
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="block text-sm font-bold text-stone-700">קטגוריית מזון (לפי משרד הבריאות)</label>
                  <button 
                    onClick={getAiRecommendations}
                    disabled={isAiLoading}
                    className="flex items-center gap-1 text-[10px] font-bold text-emerald-600 hover:text-emerald-700 transition-colors disabled:opacity-50"
                    title="קבל המלצת AI"
                  >
                    {isAiLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                    המלצת AI
                  </button>
                </div>
                <select 
                  value={selectedFoodCategoryId}
                  onChange={(e) => setSelectedFoodCategoryId(e.target.value)}
                  className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-right"
                >
                  <option value="">בחר קטגוריה...</option>
                  {foodCategories.map(cat => (
                    <option key={cat.id} value={cat.id}>
                      {cat.category_name_he}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-stone-400 mt-1">סיווג המתכון לקטגוריה רגולטורית</p>
              </div>
              {aiError && (
                <div className="p-3 bg-red-50 border border-red-100 rounded-xl text-red-600 text-[10px] font-bold">
                  {aiError}
                </div>
              )}
              <div>
                <label className="block text-sm font-bold text-stone-700 mb-2">משקל נטו (גרם) - אופציונלי</label>
                <div className="relative">
                  <input 
                    type="number" 
                    value={netWeight || ''}
                    onChange={(e) => setNetWeight(e.target.value ? Number(e.target.value) : undefined)}
                    className={`w-full px-4 py-3 bg-stone-50 border ${error ? 'border-red-500 ring-2 ring-red-100' : 'border-stone-200'} rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-right`}
                    placeholder="0"
                  />
                  {theoreticalWeight !== undefined && netWeight === theoreticalWeight && (
                    <div className="absolute left-3 top-1/2 -translate-y-1/2">
                      <CalculationTooltip 
                        formula="משקל כולל × מקדם יבול" 
                        explanation={`חישוב תיאורטי: ${totalWeight} גרם × ${cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor} (מקדם תהליך).`}
                      >
                        <div className="px-2 py-1 bg-orange-100 text-orange-700 text-[10px] font-bold rounded-lg border border-orange-200">
                          משקל תיאורטי
                        </div>
                      </CalculationTooltip>
                    </div>
                  )}
                </div>
                {error ? (
                  <p className="text-xs text-red-500 mt-1 font-bold">{error}</p>
                ) : (
                  <p className="text-xs text-stone-400 mt-1">המשקל הסופי לאחר הכנה (למשל לאחר אידוי או אפייה)</p>
                )}
              </div>
            </div>

            <div className="space-y-4">
              <label className="block text-sm font-bold text-stone-700 mb-2">הוספת רכיבים</label>
              <div className="relative">
                <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-stone-400" />
                <input 
                  type="text" 
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pr-12 pl-4 py-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-right"
                  placeholder="חפש רכיב במאגר..."
                />
                
                <AnimatePresence>
                  {searchTerm && (
                    <motion.div 
                      key="search-results"
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="absolute top-full left-0 right-0 mt-2 bg-white border border-stone-200 rounded-xl shadow-xl z-50 max-h-60 overflow-y-auto"
                    >
                      {filteredItems.length > 0 ? (
                        filteredItems.map(item => {
                          const isHebrew = /[\u0590-\u05FF]/.test(searchTerm);
                          if (item.type === 'food') {
                            const food = item.data;
                            return (
                              <div key={food.id} className="w-full px-4 py-3 text-right hover:bg-emerald-50 transition-colors border-b border-stone-100 last:border-0 flex items-center justify-between group/item">
                                <button
                                  onClick={() => addIngredient(food)}
                                  className="flex-1 text-right"
                                >
                                  <div className="flex flex-col gap-0.5">
                                    <p className="font-bold text-stone-900">
                                      {isHebrew ? (food.nameHe || food.nameEn) : (food.nameEn || food.nameHe)}
                                    </p>
                                    {isHebrew && food.aliases?.he && Array.isArray(food.aliases.he) && food.aliases.he.length > 0 && (
                                      <div className="flex flex-wrap gap-1 mt-1">
                                        {food.aliases.he.map((alias, i) => (
                                          <span key={i} className="px-1.5 py-0.5 bg-emerald-50 text-emerald-700 text-[10px] font-bold rounded border border-emerald-100">
                                            {alias}
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                    <p className="text-[10px] text-stone-400 font-medium">{food.category}</p>
                                  </div>
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onViewFood(food);
                                  }}
                                  className="p-2 text-stone-300 hover:text-emerald-600 hover:bg-white rounded-xl transition-all opacity-0 group-hover/item:opacity-100"
                                  title="צפה בפרטי רכיב"
                                >
                                  <Eye className="w-5 h-5" />
                                </button>
                              </div>
                            );
                          } else {
                            const additive = item.data;
                            return (
                              <button
                                key={additive.id || additive.e_number}
                                onClick={() => addAdditive(additive)}
                                className="w-full px-4 py-3 text-right hover:bg-blue-50 transition-colors border-b border-stone-100 last:border-0"
                              >
                                <div className="flex flex-col gap-0.5">
                                  <div className="flex items-center gap-2">
                                    <span className="px-1.5 py-0.5 bg-stone-900 text-white text-[10px] font-black rounded">
                                      {additive.e_number}
                                    </span>
                                    <p className="font-bold text-stone-900">{additive.name_he}</p>
                                  </div>
                                  <p className="text-[10px] text-stone-400 font-medium">{additive.category_he}</p>
                                </div>
                              </button>
                            );
                          }
                        })
                      ) : (
                        <div className="p-4 text-center">
                          <p className="text-stone-500 mb-2">לא נמצאו רכיבים או תוספים</p>
                          <button 
                            onClick={onAddNewIngredient}
                            className="text-emerald-600 font-bold hover:underline flex items-center gap-2 mx-auto"
                          >
                            <Plus className="w-4 h-4" />
                            הוסף רכיב חדש למאגר
                          </button>
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>

          {/* Ingredients List */}
          <div className="space-y-4 mb-8">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-stone-900 flex items-center gap-2">
                <Plus className="w-5 h-5 text-emerald-600" />
                רכיבים שנבחרו ({selectedIngredients.length})
              </h3>
              {selectedIngredients.length > 1 && (
                <button
                  onClick={autoSortIngredients}
                  className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 text-emerald-700 rounded-xl text-xs font-bold hover:bg-emerald-100 transition-colors"
                >
                  <ArrowUpDown className="w-3.5 h-3.5" />
                  מיון אוטומטי לפי משקל
                </button>
              )}
            </div>
            
            {!isOrderCorrect && selectedIngredients.length > 1 && (
              <div className="flex items-center justify-between p-4 bg-amber-50 border border-amber-200 rounded-2xl text-amber-800">
                <div className="flex items-center gap-3">
                  <AlertTriangle className="w-5 h-5 shrink-0 text-amber-500" />
                  <div className="flex flex-col">
                    <span className="text-sm font-bold">סדר הרכיבים אינו תקין</span>
                    <span className="text-xs">על פי התקן, יש לפרט את הרכיבים בסדר יורד לפי משקלם במוצר.</span>
                  </div>
                </div>
                <button
                  onClick={autoSortIngredients}
                  className="px-4 py-2 bg-amber-200 hover:bg-amber-300 text-amber-900 rounded-xl text-xs font-black transition-all shadow-sm"
                >
                  סדר אוטומטית
                </button>
              </div>
            )}
            
            {selectedIngredients.length === 0 ? (
              <div className="p-8 border-2 border-dashed border-stone-200 rounded-2xl text-center text-stone-400">
                טרם נבחרו רכיבים למתכון
              </div>
            ) : (
              <div className="space-y-3">
                {selectedIngredients.map((ing, idx) => (
                  <div key={idx} className="flex items-center gap-4 p-4 bg-stone-50 rounded-2xl border border-stone-200 group">
                    <div className="flex flex-col gap-1">
                      <button
                        onClick={() => moveIngredient(idx, 'up')}
                        disabled={idx === 0}
                        className="p-1 text-stone-400 hover:text-emerald-600 disabled:opacity-20 transition-colors"
                        title="הזז למעלה"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => moveIngredient(idx, 'down')}
                        disabled={idx === selectedIngredients.length - 1}
                        className="p-1 text-stone-400 hover:text-emerald-600 disabled:opacity-20 transition-colors"
                        title="הזז למטה"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex-1">
                      <div 
                        className="cursor-pointer hover:text-emerald-600 transition-colors"
                        onClick={() => toggleIngredientExpansion(idx)}
                      >
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-stone-900">{ing.nameHe}</p>
                          <Info className="w-3 h-3 text-stone-400" />
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              const food = foods.find(f => f.id === ing.foodId);
                              if (food) onViewFood(food);
                            }}
                            className="p-1 text-stone-400 hover:text-emerald-600 transition-colors"
                            title="צפה בפרטי רכיב"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="text-[10px] text-stone-400 flex items-center gap-2">
                          <span className="text-emerald-600 font-bold">
                            {getCalorieBreakdown(ing.nutrients, ing.weight).total} קק"ל
                          </span>
                          <span className="text-[8px]">ל-{ing.weight} גרם (מחושב)</span>
                        </div>
                      </div>
                      
                      <AnimatePresence>
                        {expandedIngredientIndices.includes(idx) && (
                          <motion.div 
                            key={`ingredient-details-${idx}`}
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="overflow-hidden mt-2"
                          >
                            <div className="grid grid-cols-2 gap-2 p-3 bg-white rounded-xl border border-stone-100">
                              {MANDATORY_NUTRIENTS.map(n => {
                                const nutrient = ing.nutrients.find(nut => nut.code === n.id);
                                const val = nutrient ? nutrient.value : (n.id === 'water_g' ? 0 : undefined);
                                if (val === undefined) return null;
                                return (
                                  <div key={n.id} className="flex justify-between text-[10px]">
                                    <span className="text-stone-500">{n.labelHe}:</span>
                                    <span className="font-bold text-stone-700">
                                      {formatNutrientValue(val * ing.weight / 100)} {n.unitHe}
                                      <span className="text-[8px] text-stone-400 font-normal mr-1">
                                        ({formatNutrientValue(val)} ל-100ג)
                                      </span>
                                    </span>
                                  </div>
                                );
                              })}
                              
                              {/* Sub-ingredients List */}
                              {ing.subIngredients && ing.subIngredients.length > 0 && (
                                <div className="col-span-2 mt-2 pt-2 border-t border-stone-100">
                                  <p className="text-[10px] font-bold text-stone-400 mb-2 uppercase tracking-wider">הרכב הרכיב:</p>
                                  <div className="space-y-1">
                                    {ing.subIngredients.map((sub, sIdx) => (
                                      <div key={sIdx} className="flex justify-between text-[10px] bg-stone-50/50 p-1.5 rounded">
                                        <span className="text-stone-600 font-medium">{sub.nameHe}</span>
                                        <span className="text-stone-400">{sub.percentage}%</span>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                    <div className="flex items-center gap-2">
                      <input 
                        type="number" 
                        value={ing.weight}
                        onChange={(e) => updateIngredientWeight(idx, Number(e.target.value))}
                        className="w-24 px-3 py-2 bg-white border border-stone-200 rounded-lg text-center font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                      <span className="text-stone-500 text-sm">גרם</span>
                    </div>
                    
                    {/* Additive Limit Validation UI */}
                    {additiveValidations[ing.foodId] && (
                      <div className="flex items-center gap-2">
                        {additiveValidations[ing.foodId].isExceeded ? (
                          <div className="group relative">
                            <AlertTriangle className="w-5 h-5 text-red-500 animate-pulse" />
                            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 p-3 bg-red-600 text-white text-[10px] rounded-xl shadow-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 text-right leading-relaxed">
                              חריגה רגולטורית! הריכוז של {ing.nameHe} במוצר הסופי הוא {additiveValidations[ing.foodId].actual} מ"ג/ק"ג, בעוד שהתקן הישראלי לקטגוריה זו מתיר עד {additiveValidations[ing.foodId].limit} מ"ג/ק"ג בלבד.
                              <div className="absolute top-full left-1/2 -translate-x-1/2 border-8 border-transparent border-t-red-600" />
                            </div>
                          </div>
                        ) : (
                          <div className="group relative">
                            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 p-2 bg-emerald-600 text-white text-[10px] rounded-xl shadow-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 text-right">
                              ריכוז תקין: {additiveValidations[ing.foodId].actual} מ"ג/ק"ג
                              {additiveValidations[ing.foodId].isGmp ? ' (GMP)' : ` (מקסימום: ${additiveValidations[ing.foodId].limit})`}
                              <div className="absolute top-full left-1/2 -translate-x-1/2 border-8 border-transparent border-t-emerald-600" />
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    <button 
                      onClick={() => removeIngredient(idx)}
                      className="p-2 text-stone-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Nutrients Summary */}
          {selectedIngredients.length > 0 && (
            <div className="bg-emerald-50 rounded-3xl p-6 border border-emerald-100">
              <button 
                onClick={() => setShowNutrientsSummary(!showNutrientsSummary)}
                className="w-full flex justify-between items-center text-emerald-900 font-bold"
              >
                <div className="flex items-center gap-2">
                  <Calculator className="w-6 h-6" />
                  <span>סיכום ערכים תזונתיים למתכון</span>
                </div>
                {showNutrientsSummary ? <ChevronUp /> : <ChevronDown />}
              </button>

              <AnimatePresence>
                {showNutrientsSummary && (
                  <motion.div 
                    key="nutrients-summary-dashboard"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-6">
                      <h4 className="text-sm font-bold text-emerald-900 mb-4 flex items-center gap-2">
                        <Info className="w-4 h-4" />
                        דאשבורד ערכים תזונתיים: ניתוח מלא (לפני ואחרי הכנה)
                      </h4>
                      
                      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
                        {ALL_NUTRIENTS.filter(n => (nutrientsSummary[n.id] !== undefined && nutrientsSummary[n.id] > 0) || n.id === 'water_g').map(nutrient => {
                          const totalInRecipe = nutrientsSummary[nutrient.id] || 0;
                          const beforeVal = totalInRecipe * 100 / totalWeight;
                          
                          let afterAmount = totalInRecipe;
                          if (nutrient.id === 'water_g') {
                            const weightLost = totalWeight - (netWeight || totalWeight);
                            afterAmount = Math.max(0, totalInRecipe - weightLost);
                          }
                          const afterVal = netWeight ? (afterAmount * 100 / netWeight) : beforeVal;
                          const percentChange = beforeVal > 0 ? ((afterVal - beforeVal) / beforeVal * 100) : 0;

                          return (
                            <div key={nutrient.id} className="bg-white rounded-2xl border border-emerald-100 shadow-sm overflow-hidden flex flex-col">
                              {/* Header */}
                              <div className="bg-emerald-50/50 px-3 py-2 border-b border-emerald-100">
                                <p className="text-[11px] font-black text-emerald-800 uppercase tracking-wider">{nutrient.labelHe}</p>
                              </div>
                              
                              {/* Rows */}
                              <div className="p-3 space-y-3 flex-grow">
                                {/* Total Row */}
                                <div>
                                  <p className="text-[9px] text-stone-400 font-bold uppercase">סה"כ במתכון</p>
                                  <p className="text-sm font-black text-stone-700">
                                    {formatNutrientValue(totalInRecipe)}
                                    <span className="text-[10px] font-normal mr-1">{nutrient.unitHe}</span>
                                  </p>
                                </div>

                                {/* Before/After Comparison Row */}
                                <div className="pt-2 border-t border-stone-50">
                                  <p className="text-[9px] text-stone-400 font-bold uppercase mb-1">ריכוז ל-100 גרם</p>
                                  <div className="flex items-center justify-between">
                                    <div className="space-y-1">
                                      <div className="flex items-center gap-1.5">
                                        <span className="w-1.5 h-1.5 rounded-full bg-stone-300"></span>
                                        <span className="text-[10px] text-stone-400 line-through">{formatNutrientValue(beforeVal)}</span>
                                      </div>
                                      <div className="flex items-center gap-1.5">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                        <span className="text-sm font-black text-emerald-700">{formatNutrientValue(afterVal)}</span>
                                      </div>
                                    </div>
                                    
                                    {Math.abs(percentChange) > 0.1 && (
                                      <div className={`text-[10px] font-black px-1.5 py-0.5 rounded-lg border ${
                                        percentChange > 0 
                                          ? 'text-orange-600 bg-orange-50 border-orange-100' 
                                          : 'text-blue-600 bg-blue-50 border-blue-100'
                                      }`}>
                                        {percentChange > 0 ? '↑' : '↓'} {Math.abs(percentChange).toFixed(0)}%
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {nutrient.id === 'energy_kcal' && (
                                  <div className="mt-2 p-1.5 bg-emerald-50 rounded-lg border border-emerald-100">
                                    <p className="text-[9px] text-emerald-700 font-bold">
                                      מחושב: {Math.round(calculateSummaryCustomCalories() * 100 / (netWeight || totalWeight))}
                                    </p>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    
                    {totalWeight > 0 && (
                      <div className="mt-6 space-y-6">
                        {netWeight && netWeight < totalWeight && (
                          <div className="bg-white/80 rounded-2xl border border-orange-200 shadow-sm overflow-hidden">
                            <button 
                              onClick={() => setShowWeightLossExplanation(!showWeightLossExplanation)}
                              className="w-full p-4 flex items-center justify-between text-orange-900 hover:bg-orange-50 transition-colors"
                            >
                              <div className="flex items-center gap-2 font-bold text-xs">
                                <Info className="w-4 h-4 text-orange-600" />
                                פירוט חישוב איבוד משקל (מים)
                              </div>
                              {showWeightLossExplanation ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </button>

                            <AnimatePresence>
                              {showWeightLossExplanation && (
                                <motion.div
                                  key="weight-loss-explanation"
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: 'auto', opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  className="overflow-hidden"
                                >
                                  <div className="p-4 pt-0 space-y-2 text-[11px] text-stone-600 border-t border-orange-100 mt-2">
                                    <div className="flex justify-between items-center border-b border-orange-100 pb-1">
                                      <span>משקל כולל של חומרי הגלם (לפני הכנה):</span>
                                      <span className="font-bold text-stone-900">{formatNutrientValue(totalWeight)} גרם</span>
                                    </div>
                                    <div className="flex justify-between items-center border-b border-orange-100 pb-1">
                                      <span>משקל סופי של המתכון (לאחר הכנה):</span>
                                      <span className="font-bold text-stone-900">{formatNutrientValue(netWeight)} גרם</span>
                                    </div>
                                    <div className="flex justify-between items-center border-b border-orange-100 pb-1 text-orange-700">
                                      <span>סך איבוד משקל (מים שהתאדו):</span>
                                      <span className="font-bold">{formatNutrientValue(totalWeight - netWeight)} גרם</span>
                                    </div>
                                    <div className="flex justify-between items-center border-b border-orange-100 pb-1">
                                      <span>אחוז איבוד משקל:</span>
                                      <span className="font-bold text-orange-700">{(((totalWeight - netWeight) / totalWeight) * 100).toFixed(1)}%</span>
                                    </div>
                                    <div className="mt-3 p-3 bg-white/60 rounded-lg border border-orange-100 leading-relaxed text-stone-600 text-[10px]">
                                      <p className="font-bold text-orange-800 mb-2 border-b border-orange-100 pb-1">תהליך החישוב מ-א' ועד ת':</p>
                                      <div className="space-y-3">
                                        <div>
                                          <p className="font-bold text-stone-800">1. איסוף נתונים גולמיים:</p>
                                          <p>המערכת מסכמת את כל המשקלים של חומרי הגלם ({formatNutrientValue(totalWeight)}ג) ואת כל הרכיבים התזונתיים מכל רכיב ורכיב.</p>
                                        </div>
                                        
                                        <div>
                                          <p className="font-bold text-stone-800">2. חישוב אובדן מים (Evaporation):</p>
                                          <p>כאשר אתה מזין "משקל נטו" ({formatNutrientValue(netWeight)}ג) הנמוך ממשקל חומרי הגלם, המערכת מניחה שכל ההפרש ({formatNutrientValue(totalWeight - netWeight)}ג) הוא <strong>מים שהתאדו</strong> בבישול.</p>
                                          <p className="mt-1 italic">הערה: רכיבים יבשים כמו חלבון או פחמימות אינם מתאדים, ולכן כמותם המוחלטת בגרמים נשארת זהה.</p>
                                        </div>

                                        <div>
                                          <p className="font-bold text-stone-800">3. חישוב ריכוזים (ל-100 גרם):</p>
                                          <ul className="list-disc list-inside space-y-1 mt-1">
                                            <li>
                                              <strong>רכיבים יבשים (חלבון, שומן וכו'):</strong> הכמות נשארת זהה, אך היא מתחלקת במשקל סופי קטן יותר. לכן הריכוז שלהם ל-100 גרם <strong>עולה</strong>.
                                              <br/>נוסחה: <span dir="ltr" className="bg-stone-100 px-1 rounded">(כמות מקורית / {formatNutrientValue(netWeight)}) × 100</span>
                                            </li>
                                            <li>
                                              <strong>רכיב המים:</strong> כמות המים המקורית פוחתת בשיעור האידוי. לכן הריכוז של המים במוצר הסופי <strong>יורד</strong>.
                                              <br/>נוסחה: <span dir="ltr" className="bg-stone-100 px-1 rounded">((מים מקוריים - {formatNutrientValue(totalWeight - netWeight)}) / {formatNutrientValue(netWeight)}) × 100</span>
                                            </li>
                                          </ul>
                                        </div>

                                        <div>
                                          <p className="font-bold text-stone-800">4. השפעת המקדם (Yield Factor):</p>
                                          <p>המקדם במתכון זה הוא <strong>{(netWeight / totalWeight).toFixed(3)}</strong>. הוא מייצג את היחס בין חומר הגלם למוצר המוגמר. כל רכיב תזונתי "נדחס" פי <strong>{(totalWeight / netWeight).toFixed(3)}</strong> לתוך אותה יחידת משקל.</p>
                                        </div>

                                        <div className="bg-orange-100/50 p-2 rounded border border-orange-200 text-orange-900">
                                          <strong>סיכום:</strong> הערכים באדום (+) מייצגים "ריכוז" של רכיבים מזינים עקב יציאת מים. הערכים בכחול (-) מייצגים את הירידה בכמות המים במוצר.
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        )}
                        
                        <div className="p-4 bg-emerald-600/10 rounded-xl border border-emerald-200">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                            <p className="text-sm font-bold text-emerald-900">חישוב לפי מנה אישית:</p>
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-emerald-800">גודל מנה:</span>
                              <input 
                                type="number" 
                                value={currentServingInput || ''}
                                onChange={(e) => setCurrentServingInput(Number(e.target.value))}
                                className="w-20 px-2 py-1 bg-white border border-emerald-200 rounded-lg text-center font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                                placeholder="0"
                              />
                              <span className="text-xs text-emerald-800">גרם</span>
                              <button
                                onClick={() => {
                                  if (currentServingInput > 0 && !servingSizes.includes(currentServingInput) && servingSizes.length < 3) {
                                    setServingSizes([...servingSizes, currentServingInput]);
                                  }
                                }}
                                disabled={servingSizes.length >= 3 || currentServingInput <= 0 || servingSizes.includes(currentServingInput)}
                                className="p-1 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50"
                                title="הוסף עמודה לתווית"
                              >
                                <Plus className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                          
                          {currentServingInput > 0 && (
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                              {ALL_NUTRIENTS.filter(n => (nutrientsSummary[n.id] !== undefined && nutrientsSummary[n.id] > 0) || n.id === 'water_g').map(nutrient => {
                                let amount = nutrientsSummary[nutrient.id] || 0;
                                if (nutrient.id === 'water_g') {
                                  const weightLost = totalWeight - (netWeight || totalWeight);
                                  amount = Math.max(0, amount - weightLost);
                                }
                                const valInServing = amount * currentServingInput / (netWeight || totalWeight);
                                
                                // Find if this nutrient corresponds to a label requirement
                                const labelToCode: Record<string, string> = {
                                  'fat_g': 'סך השומנים',
                                  'saturated_fat_g': 'חומצות שומן רוויות',
                                  'trans_fat_g': 'חומצות שומן טראנס',
                                  'cholesterol_mg': 'כולסטרול',
                                  'sodium_mg': 'נתרן',
                                  'carbs_g': 'סך הפחמימות',
                                  'sugars_g': 'סוכרים',
                                  'sugar_alcohols_g': 'רב-כהליים',
                                  'starch_g': 'עמילנים',
                                  'fiber_g': 'סיבים תזונתיים',
                                  'protein_g': 'חלבונים',
                                  'energy_kcal': 'אנרגיה (קלוריות)',
                                  'vitamin_a_mcg': 'ויטמין A',
                                  'vitamin_c_mg': 'ויטמין C',
                                  'vitamin_d_mcg': 'ויטמין D',
                                  'vitamin_e_mg': 'ויטמין E',
                                  'vitamin_k_mcg': 'ויטמין K',
                                  'vitamin_b1_mg': 'ויטמין B1 (תיאמין)',
                                  'vitamin_b2_mg': 'ויטמין B2 (ריבופלאבין)',
                                  'vitamin_b3_mg': 'ויטמין B3 (ניאצין)',
                                  'vitamin_b6_mg': 'ויטמין B6',
                                  'vitamin_b12_mcg': 'ויטמין B12',
                                  'vitamin_b9_mcg': 'ויטמין B9 (פולאט)',
                                  'calcium_mg': 'סידן',
                                  'iron_mg': 'ברזל',
                                  'magnesium_mg': 'מגנזיום',
                                  'potassium_mg': 'אשלגן',
                                  'zinc_mg': 'אבץ'
                                };
                                const labelName = labelToCode[nutrient.id];
                                const labelReq = labelName ? NUTRITION_LABELING_REQUIREMENTS.find(r => r.item_he === labelName) : null;
                                const isMandatory = labelReq ? isNutrientMandatory(labelReq) : false;
                                const isSelected = labelName ? selectedLabelNutrients.has(labelName) : false;

                                return (
                                  <div key={nutrient.id} className={`bg-white/80 p-2 rounded-lg border transition-all ${isSelected ? 'border-emerald-300 shadow-sm' : 'border-emerald-100'}`}>
                                    <div className="flex justify-between items-start mb-1">
                                      <p className="text-[10px] text-stone-500">{nutrient.labelHe}</p>
                                      {labelName && (
                                        <button
                                          onClick={() => toggleLabelNutrient(labelName)}
                                          disabled={isMandatory}
                                          className={`text-[8px] px-1 rounded font-bold uppercase ${
                                            isMandatory 
                                              ? 'bg-emerald-100 text-emerald-700 cursor-not-allowed' 
                                              : isSelected 
                                                ? 'bg-emerald-500 text-white' 
                                                : 'bg-stone-100 text-stone-400 hover:bg-stone-200'
                                          }`}
                                          title={isMandatory ? 'חובה בתווית' : 'סמן להצגה בתווית'}
                                        >
                                          {isMandatory ? 'חובה' : isSelected ? 'בתווית' : '+ תווית'}
                                        </button>
                                      )}
                                    </div>
                                    <p className="font-bold text-emerald-700">
                                      {formatNutrientValue(valInServing)}
                                      <span className="text-[10px] mr-1">{nutrient.unitHe}</span>
                                    </p>
                                    {nutrient.id === 'energy_kcal' && (
                                      <p className="text-[9px] text-emerald-600 font-bold mt-1">
                                        מחושב: {Math.round(calculateSummaryCustomCalories() * currentServingInput / (netWeight || totalWeight))} {nutrient.unitHe}
                                      </p>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          <div className="mt-8 p-6 bg-white rounded-2xl border border-emerald-100 shadow-sm">
                            <div className="flex items-center justify-between mb-6">
                              <div>
                                <h4 className="text-lg font-bold text-emerald-900">מחולל תווית תזונתית</h4>
                                <p className="text-xs text-stone-500">התווית תיווצר על בסיס הרכיבים שסומנו בחישוב המנה האישית</p>
                              </div>
                              <div className="flex gap-3">
                                <button
                                  onClick={() => {
                                    if (validateLabelRequirements()) {
                                      setShowNutritionLabel(!showNutritionLabel);
                                    }
                                  }}
                                  className={`px-6 py-2 font-bold rounded-xl transition-all flex items-center gap-2 ${
                                    showNutritionLabel 
                                      ? 'bg-stone-100 text-stone-600 hover:bg-stone-200' 
                                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                                  }`}
                                >
                                  <Eye className="w-4 h-4" />
                                  {showNutritionLabel ? 'הסתר תווית' : 'חולל תווית'}
                                </button>
                              </div>
                            </div>

                            <AnimatePresence>
                              {showNutritionLabel && (
                                <motion.div
                                  key="nutrition-label-container"
                                  initial={{ opacity: 0, y: 20 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={{ opacity: 0, y: 20 }}
                                  className="pt-6 border-t border-stone-100"
                                >
                                  <NutritionLabel 
                                    servingSizes={servingSizes}
                                    onRemoveServing={(size) => setServingSizes(servingSizes.filter(s => s !== size))}
                                    selectedNutrients={selectedLabelNutrients}
                                    getLabelValue={getLabelValue}
                                  />
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-8 py-6 bg-stone-50 border-t border-stone-200 flex justify-end gap-4 shrink-0">
          <button 
            onClick={onClose}
            className="px-6 py-3 text-stone-600 font-bold hover:bg-stone-100 rounded-2xl transition-all"
          >
            ביטול
          </button>
          <button 
            onClick={handleSave}
            disabled={isSaving}
            className="px-10 py-3 bg-emerald-600 text-white font-bold rounded-2xl hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200 flex items-center gap-2 disabled:opacity-50"
          >
            {isSaving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
            {initialRecipe ? 'עדכן מתכון' : 'שמור מתכון'}
          </button>
        </div>
      </motion.div>
    </div>
  );
};
