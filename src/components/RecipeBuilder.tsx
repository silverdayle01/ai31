import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI, Type } from "@google/genai";
import { 
  CheckCircle2, 
  AlertTriangle,
  AlertCircle,
  HelpCircle,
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
  Maximize2,
  Minimize2,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Eye,
  EyeOff,
  RefreshCw,
  Database,
  LayoutDashboard,
  LayoutGrid,
  List,
  Layers,
  Activity,
  CircleCheck,
  Minus,
  PlusSquare,
  Milk,
  Beef,
  LeafyGreen,
  Apple,
  Check,
  Printer,
  FileText,
  ShieldAlert,
  Scale,
  Lock,
} from 'lucide-react';
import { cleanFirestoreData } from '../utils/firestore';
import { db } from '../firebase';
import { collection, addDoc, updateDoc, doc, serverTimestamp, setDoc, query, where, getDocs, orderBy } from 'firebase/firestore';
import { Food, Recipe, RecipeIngredient, CookingFactor, FoodAdditive, FoodCategory, AdditiveLimit, SubIngredient, FoodNutrient, AllergenMaster, AllergenKeyword, LabelVersion, Declaration } from '../types';
import { ALL_NUTRIENTS, MANDATORY_NUTRIENTS } from '../constants/nutrients';
import { NUTRITION_LABELING_REQUIREMENTS, LabelRequirement } from '../constants/labelingRequirements';
import { NutritionLabel } from './NutritionLabel';
import { AllergenLabel } from './AllergenLabel';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const getStandardFontSizes = (netWeight: number) => {
  // Table 1 mapping
  if (netWeight <= 10) {
    return { name_content: 1.5, manufacturer: 1.5, date: 1.0, ingredients_address: 1.0 };
  } else if (netWeight <= 25) {
    return { name_content: 1.5, manufacturer: 1.5, date: 1.0, ingredients_address: 1.0 };
  } else if (netWeight <= 50) {
    return { name_content: 1.5, manufacturer: 1.5, date: 1.5, ingredients_address: 1.5 };
  } else if (netWeight <= 250) {
    return { name_content: 2.0, manufacturer: 1.5, date: 1.5, ingredients_address: 1.5 };
  } else if (netWeight <= 450) {
    return { name_content: 3.0, manufacturer: 2.0, date: 2.0, ingredients_address: 1.5 };
  } else if (netWeight <= 900) {
    return { name_content: 3.0, manufacturer: 2.0, date: 2.0, ingredients_address: 1.5 };
  } else {
    return { name_content: 4.0, manufacturer: 2.0, date: 2.0, ingredients_address: 1.5 };
  }
};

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

const getCategoryHebrew = (category: string | undefined): string => {
  if (!category) return 'כללי';
  const mapping: Record<string, string> = {
    'dairy': 'מוצרי חלב',
    'meat': 'בשר ומוצריו',
    'bakery': 'מאפים ולחם',
    'fruits': 'פירות',
    'vegetables': 'ירקות',
    'beverages': 'משקאות',
    'snacks': 'חטיפים',
    'oils': 'שמנים ושומנים',
    'legumes': 'קטניות',
    'grains': 'דגנים',
    'spices': 'תבלינים'
  };
  return mapping[category.toLowerCase()] || category;
};

const LABEL_TO_CODE: Record<string, string> = {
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

interface RecipeBuilderProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (recipe: Recipe) => Promise<string | undefined>;
  foods: Food[];
  additives: FoodAdditive[];
  foodCategories: FoodCategory[];
  additiveLimits: AdditiveLimit[];
  initialRecipe?: Recipe | null;
  userId: string;
  onAddNewIngredient: (name?: string) => void;
  onViewFood: (food: Food) => void;
  newlyCreatedIngredient?: Food | null;
  onClearNewlyCreatedIngredient?: () => void;
  cookingFactors: CookingFactor[];
  allergens: AllergenMaster[];
  allergenKeywords: AllergenKeyword[];
  declarations: Declaration[];
  readOnly?: boolean;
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
  newlyCreatedIngredient,
  onClearNewlyCreatedIngredient,
  cookingFactors,
  allergens,
  allergenKeywords,
  declarations,
  readOnly = false,
}) => {
  const [name, setName] = useState('');
  const [totalWeight, setTotalWeight] = useState<number>(0);
  const [netWeight, setNetWeight] = useState<number | undefined>(undefined);
  const [selectedCookingFactorId, setSelectedCookingFactorId] = useState<string>('');
  const [selectedFoodCategoryId, setSelectedFoodCategoryId] = useState<string>('');
  const [selectedIngredients, setSelectedIngredients] = useState<RecipeIngredient[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchCategory, setSearchCategory] = useState<string>('הכל');
  const [searchSource, setSearchSource] = useState<string>('all');
  const [isSaving, setIsSaving] = useState(false);
  const [showNutrientsSummary, setShowNutrientsSummary] = useState(false);
  const [servingSizes, setServingSizes] = useState<number[]>([]);
  const [currentServingInput, setCurrentServingInput] = useState<number>(100);
  const [expandedIngredientIndices, setExpandedIngredientIndices] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [status, setStatus] = useState<'draft' | 'active'>('draft');
  const [aiError, setAiError] = useState<string | null>(null);
  const [isMaximized, setIsMaximized] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [showQUIDDetails, setShowQUIDDetails] = useState(false);
  const [manuallySelectedNutrients, setManuallySelectedNutrients] = useState<Set<string>>(new Set());
  const [showNutritionLabel, setShowNutritionLabel] = useState(true);
  const [showAllergenLabel, setShowAllergenLabel] = useState(true);
  const [isArabicEnabled, setIsArabicEnabled] = useState(false);
  const [isPrintIngredientsEnabled, setIsPrintIngredientsEnabled] = useState(true);
  const [isPrintLabelEnabled, setIsPrintLabelEnabled] = useState(true);
  const [isPrintAllergensEnabled, setIsPrintAllergensEnabled] = useState(true);
  const [isPrintDeclarationsEnabled, setIsPrintDeclarationsEnabled] = useState(true);
  const [showWeightLossExplanation, setShowWeightLossExplanation] = useState(false);
  const [isCompositeIngredient, setIsCompositeIngredient] = useState(false);
  const [linkedFoodId, setLinkedFoodId] = useState<string | undefined>(undefined);
  const [containsAllergens, setContainsAllergens] = useState<string[]>([]);
  const [mayContainAllergens, setMayContainAllergens] = useState<string[]>([]);
  const [allergenExplanations, setAllergenExplanations] = useState<Record<string, {
    source: 'manual' | 'ai' | 'keyword' | 'ingredient' | 'environment';
    explanation: string;
  }>>({});
  const [aiSuggestions, setAiSuggestions] = useState<Record<string, {
    source: 'ai';
    explanation: string;
    type: 'contains' | 'may_contain';
  }>>({});
  const [isAllergenAnalysisLoading, setIsAllergenAnalysisLoading] = useState(false);
  const [showAllergensSection, setShowAllergensSection] = useState(false);
  const [selectedDeclarations, setSelectedDeclarations] = useState<string[]>([]);
  const [showDeclarationsSection, setShowDeclarationsSection] = useState(false);
  const [isDeclarationAiLoading, setIsDeclarationAiLoading] = useState(false);
  const [declarationAiSuggestions, setDeclarationAiSuggestions] = useState<Record<string, string>>({});
  const [productDescription, setProductDescription] = useState<string>('');
  const [isLiquid, setIsLiquid] = useState<boolean>(false);
  const standardLabelRef = React.useRef<HTMLDivElement>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  enum OperationType {
    CREATE = 'create',
    UPDATE = 'update',
    DELETE = 'delete',
    LIST = 'list',
    GET = 'get',
    WRITE = 'write',
  }

  interface FirestoreErrorInfo {
    error: string;
    operationType: OperationType;
    path: string | null;
    authInfo: {
      userId?: string | null;
      email?: string | null;
    }
  }

  const handleFirestoreError = (error: unknown, operationType: OperationType, path: string | null) => {
    const errInfo: FirestoreErrorInfo = {
      error: error instanceof Error ? error.message : String(error),
      authInfo: {
        userId: userId,
      },
      operationType,
      path
    };
    console.error('Firestore Error: ', JSON.stringify(errInfo));
    throw new Error(JSON.stringify(errInfo));
  };

  const [labelVersions, setLabelVersions] = useState<LabelVersion[]>([]);
  const [isVersionsLoading, setIsVersionsLoading] = useState(false);

  const [ingredientsViewMode, setIngredientsViewMode] = useState<'cards' | 'table'>('table');
  const [isIngredientsExpanded, setIsIngredientsExpanded] = useState(false);
  const [servingDescription, setServingDescription] = useState<string>('');
  const [servingWeightGrams, setServingWeightGrams] = useState<number | undefined>(undefined);
  const [numServings, setNumServings] = useState<number | undefined>(undefined);
  const [productionDate, setProductionDate] = useState<string>('');
  const [bestBeforeDays, setBestBeforeDays] = useState<number | undefined>(undefined);
  const [kosherCertification, setKosherCertification] = useState<string>('');
  const [packagingWeightGrams, setPackagingWeightGrams] = useState<number | undefined>(undefined);
  const [useByDays, setUseByDays] = useState<number | undefined>(undefined);
  const [shelfLifeAfterOpeningDays, setShelfLifeAfterOpeningDays] = useState<number | undefined>(undefined);
  const [calorieCalculationMethod, setCalorieCalculationMethod] = useState<'standard' | 'formulated'>('standard');
  const [showNonMandatoryNutrients, setShowNonMandatoryNutrients] = useState<boolean>(true);

  const sources = useMemo(() => {
    return ['all', ...Array.from(new Set(foods.map(f => f.source).filter(Boolean)))];
  }, [foods]);

  const fetchLabelVersions = async () => {
    if (!initialRecipe?.id) return;
    setIsVersionsLoading(true);
    try {
      const q = query(
        collection(db, 'label_versions'), 
        where('recipeId', '==', initialRecipe.id),
        orderBy('createdAt', 'desc')
      );
      const snapshot = await getDocs(q);
      setLabelVersions(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as LabelVersion)));
    } catch (e) {
      handleFirestoreError(e, OperationType.LIST, 'label_versions');
    } finally {
      setIsVersionsLoading(false);
    }
  };

  const handleSaveAllergenLabelVersion = async (title: string) => {
    if (!initialRecipe?.id) return;
    try {
      const versionData: any = {
        recipeId: initialRecipe.id,
        title,
        type: 'allergen',
        userId,
        contains: containsAllergens,
        mayContain: mayContainAllergens,
        createdAt: serverTimestamp()
      };
      await addDoc(collection(db, 'label_versions'), versionData);
      await fetchLabelVersions();
    } catch (e) {
      handleFirestoreError(e, OperationType.CREATE, 'label_versions');
    }
  };

  const handleLoadAllergenLabelVersion = (version: LabelVersion) => {
    if (version.type === 'allergen') {
      setContainsAllergens(version.content?.contains || []);
      setMayContainAllergens(version.content?.mayContain || []);
    }
  };

  useEffect(() => {
    if (!isOpen) {
      setIsMaximized(false);
      setIsMinimized(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if ((showNutritionLabel || showAllergenLabel) && initialRecipe?.id) {
      fetchLabelVersions();
    }
  }, [showNutritionLabel, showAllergenLabel, initialRecipe?.id]);

  const handleSaveLabelVersion = async (title: string) => {
    if (!initialRecipe?.id) return;
    try {
      const versionData: any = {
        recipeId: initialRecipe.id,
        title,
        type: 'nutrition',
        servingSizes,
        selectedNutrients: Array.from(manuallySelectedNutrients),
        config: {
          calorieCalculationMethod,
          showNonMandatoryNutrients
        },
        userId,
        createdAt: serverTimestamp()
      };
      await addDoc(collection(db, 'label_versions'), versionData);
      await fetchLabelVersions();
    } catch (e) {
      console.error("Error saving label version:", e);
      throw e;
    }
  };

  const handleLoadLabelVersion = (version: LabelVersion) => {
    setServingSizes(version.servingSizes || []);
    setManuallySelectedNutrients(new Set(version.selectedNutrients || []));
    if (version.config) {
      if (version.config.calorieCalculationMethod) setCalorieCalculationMethod(version.config.calorieCalculationMethod);
      if (version.config.showNonMandatoryNutrients !== undefined) setShowNonMandatoryNutrients(version.config.showNonMandatoryNutrients);
    }
    if (version.servingSizes && version.servingSizes.length > 0) {
      setCurrentServingInput(version.servingSizes[0]);
    }
  };

  const isIngredientInProductName = (ingName: string | undefined) => {
    if (!name || !ingName) return false;
    const recipeName = name.toLowerCase().trim();
    const ingredientName = ingName.toLowerCase().trim();
    
    // Check for exact substring first
    if (recipeName.includes(ingredientName)) return true;
    
    // Check for significant shared words (length >= 3)
    const ingWords = ingredientName.split(/[\s,.\-()]+/).filter(w => w.length >= 3);
    const recipeWords = recipeName.split(/[\s,.\-()]+/).filter(w => w.length >= 2);
    
    // Relaxed matching: ANY significant word from ingredient matches (partially) ANY word in recipe
    return ingWords.some(iWord => 
      recipeWords.some(rWord => rWord.includes(iWord) || iWord.includes(rWord))
    );
  };

  const allergenUsage = useMemo<Record<string, { contains: Set<string>, mayContain: Set<string> }>>(() => {
    const usage: Record<string, { contains: Set<string>, mayContain: Set<string> }> = {};

    selectedIngredients.forEach(ing => {
      const ingName = ing.nameHe.toLowerCase();
      
      // 1. Keyword analysis
      const triggeredByKeywords = new Set<string>();
      const exemptedAllergens = new Set<string>();

      allergenKeywords.forEach(kw => {
        if (ingName.includes(kw.keyword.toLowerCase())) {
          if (kw.is_exemption) {
            exemptedAllergens.add(kw.allergen_id as string);
          } else {
            triggeredByKeywords.add(kw.allergen_id as string);
          }
        }
      });

      triggeredByKeywords.forEach(allergenId => {
        if (!exemptedAllergens.has(allergenId)) {
          if (!usage[allergenId]) usage[allergenId] = { contains: new Set(), mayContain: new Set() };
          usage[allergenId].contains.add(ing.nameHe);
        }
      });

      // 2. Ingredient database analysis
      const food = foods.find(f => f.id === ing.foodId);
      if (food) {
        food.containsAllergens?.forEach(allergenId => {
          if (!usage[allergenId]) usage[allergenId] = { contains: new Set(), mayContain: new Set() };
          usage[allergenId].contains.add(ing.nameHe);
        });

        food.mayContainAllergens?.forEach(allergenId => {
          if (!usage[allergenId]) usage[allergenId] = { contains: new Set(), mayContain: new Set() };
          // Only add to mayContain if not in contains for THIS specific ingredient
          if (!usage[allergenId].contains.has(ing.nameHe)) {
            usage[allergenId].mayContain.add(ing.nameHe);
          }
        });
      }
    });

    return usage;
  }, [selectedIngredients, allergenKeywords, foods]);

  useEffect(() => {
    if (selectedIngredients.length === 0) return;
    
    const nextContains = new Set(containsAllergens);
    const nextMayContain = new Set(mayContainAllergens);
    const nextExplanations = { ...allergenExplanations };
    let changed = false;

    Object.keys(allergenUsage).forEach(id => {
      const usage = allergenUsage[id];
      if (usage.contains.size > 0 && !nextContains.has(id)) {
        nextContains.add(id);
        nextMayContain.delete(id);
        
        // Add explanation
        const ingredients = Array.from(usage.contains);
        nextExplanations[id] = {
           source: 'ingredient',
           explanation: `זוהה ברכיבים: ${ingredients.join(', ')}`
        };
        changed = true;
      } else if (usage.mayContain.size > 0 && !nextContains.has(id) && !nextMayContain.has(id)) {
        nextMayContain.add(id);
        
        // Add explanation
        const ingredients = Array.from(usage.mayContain);
        nextExplanations[id] = {
           source: 'ingredient',
           explanation: `עלול להכיל (הצהרת ספק) ב: ${ingredients.join(', ')}`
        };
        changed = true;
      }
    });

    if (changed) {
      setContainsAllergens(Array.from(nextContains));
      setMayContainAllergens(Array.from(nextMayContain));
      setAllergenExplanations(nextExplanations);
    }
  }, [allergenUsage]);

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

  // Handle newly created ingredient from search
  useEffect(() => {
    if (newlyCreatedIngredient && onClearNewlyCreatedIngredient) {
      addIngredient(newlyCreatedIngredient);
      onClearNewlyCreatedIngredient();
      setSearchTerm('');
    }
  }, [newlyCreatedIngredient, onClearNewlyCreatedIngredient]);

  useEffect(() => {
    if (initialRecipe) {
      setName(initialRecipe.name);
      setNetWeight(initialRecipe.netWeight);
      setSelectedCookingFactorId(initialRecipe.cooking_factor_id || '');
      setSelectedFoodCategoryId(initialRecipe.food_category_id || '');
      setIsCompositeIngredient(!!initialRecipe.isCompositeIngredient);
      setLinkedFoodId(initialRecipe.linkedFoodId);
      setStatus(initialRecipe.status || 'draft');
      
      // Ensure instanceId, water_100g and solids are present for all ingredients
      const processedIngredients = initialRecipe.ingredients.map((ing, idx) => {
        const waterNutrient = ing.nutrients.find(n => n.code === 'water_g');
        const water_100g = ing.water_100g ?? (waterNutrient ? waterNutrient.value : 0);
        const solids = ing.solids ?? (ing.weight * (1 - water_100g / 100));
        
        return { 
          ...ing, 
          instanceId: ing.instanceId || `ing-${ing.foodId}-${idx}-${Math.random().toString(36).substring(2, 5)}`,
          water_100g, 
          solids 
        };
      });
      
      setSelectedIngredients(processedIngredients);
      setExpandedIngredientIndices([]);
      setIsCompositeIngredient(initialRecipe.isCompositeIngredient || false);
      setLinkedFoodId(initialRecipe.linkedFoodId);
      
      if (initialRecipe.labelConfig) {
        setManuallySelectedNutrients(new Set(initialRecipe.labelConfig.selectedNutrients));
        let sizes = initialRecipe.labelConfig.servingSizes || [100];
        if (!sizes.includes(100)) sizes = [100, ...sizes];
        setServingSizes(sizes);
        setCurrentServingInput(initialRecipe.labelConfig.servingSize);
        setShowNutritionLabel(initialRecipe.labelConfig.showLabel);
        setIsArabicEnabled(initialRecipe.labelConfig.arabicEnabled || false);
        setIsPrintIngredientsEnabled(initialRecipe.labelConfig.printIngredientsEnabled ?? true);
        setIsPrintLabelEnabled(initialRecipe.labelConfig.printLabelEnabled ?? true);
        setIsPrintAllergensEnabled(initialRecipe.labelConfig.printAllergensEnabled ?? true);
        setIsPrintDeclarationsEnabled(initialRecipe.labelConfig.printDeclarationsEnabled ?? true);
        setCalorieCalculationMethod(initialRecipe.labelConfig.calorieCalculationMethod || 'standard');
        setShowNonMandatoryNutrients(initialRecipe.labelConfig.showNonMandatoryNutrients ?? true);
      }
      setContainsAllergens(initialRecipe.containsAllergens || []);
      setMayContainAllergens(initialRecipe.mayContainAllergens || []);
      setAllergenExplanations(initialRecipe.allergenExplanations || {});
      setSelectedDeclarations(initialRecipe.declarations || []);
      
      // New weights and output fields
      setServingDescription(initialRecipe.servingDescription || '');
      setServingWeightGrams(initialRecipe.servingWeightGrams);
      setNumServings(initialRecipe.numServings);
      setProductionDate(initialRecipe.productionDate || '');
      setBestBeforeDays(initialRecipe.bestBeforeDays);
      setKosherCertification(initialRecipe.kosherCertification || '');
      setPackagingWeightGrams(initialRecipe.packagingWeightGrams);
      setUseByDays(initialRecipe.useByDays);
      setShelfLifeAfterOpeningDays(initialRecipe.shelfLifeAfterOpeningDays);
      setProductDescription(initialRecipe.productDescription || '');
      setIsLiquid(initialRecipe.isLiquid || false);
    } else {
      setName('');
      setNetWeight(undefined);
      setSelectedCookingFactorId('');
      setSelectedFoodCategoryId('');
      setSelectedIngredients([]);
      setExpandedIngredientIndices([]);
      setIsCompositeIngredient(false);
      setLinkedFoodId(undefined);
      setContainsAllergens([]);
      setMayContainAllergens([]);
      setAllergenExplanations({});
      setIsArabicEnabled(false);
      setShowNutritionLabel(false);
      setServingSizes([100]);
      
      // Reset new weights and output fields
      setServingDescription('');
      setServingWeightGrams(undefined);
      setNumServings(undefined);
      setProductionDate('');
      setBestBeforeDays(undefined);
      setKosherCertification('');
      setPackagingWeightGrams(undefined);
      setUseByDays(undefined);
      setShelfLifeAfterOpeningDays(undefined);
      setProductDescription('');
      setIsLiquid(false);
    }
  }, [initialRecipe, isOpen]);

  // Automatically calculate net weight if cooking factor or food category with evaporation factor is selected
  useEffect(() => {
    let newNetWeight = netWeight;
    
    // 1. If Cooking Factor is selected, it takes priority for yield calculation
    if (selectedCookingFactorId && totalWeight > 0) {
      const factor = cookingFactors.find(f => f.id === selectedCookingFactorId);
      if (factor) {
        newNetWeight = Math.round(totalWeight * factor.yield_factor);
      }
    } 
    // 2. If no Cooking Factor, but Category has evaporation factor, use it for water loss
    else if (selectedFoodCategoryId && totalWeight > 0) {
      const category = foodCategories.find(c => c.id === selectedFoodCategoryId);
      if (category?.evaporation_factor !== undefined) {
         // Formula: NetWeight = TotalWeight - (TotalWater * evaporation_factor)
         const totalWater = selectedIngredients.reduce((sum, ing) => sum + (ing.weight * (ing.water_100g || 0) / 100), 0);
         const waterLoss = totalWater * category.evaporation_factor;
         newNetWeight = Math.round(totalWeight - waterLoss);
      }
    }

    if (newNetWeight !== undefined && newNetWeight !== netWeight) {
      setNetWeight(newNetWeight);
    }
  }, [selectedCookingFactorId, selectedFoodCategoryId, totalWeight, cookingFactors, foodCategories, selectedIngredients]);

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
    
    const foodResults = foods.filter(f => {
      const matchesCategory = searchCategory === 'הכל' || f.category === searchCategory;
      const matchesSource = searchSource === 'all' || f.source === searchSource;
      if (!matchesCategory || !matchesSource) return false;

      const nameHeMatch = f.nameHe?.toLowerCase().includes(term);
      const nameEnMatch = f.nameEn?.toLowerCase().includes(term);
      const barcodeMatch = f.barcode?.toLowerCase().includes(term);
      const idMatch = f.sourceRecordId?.toString().toLowerCase().includes(term);
      const aliasMatch = f.aliases?.he?.some(a => a.toLowerCase().includes(term));

      return nameHeMatch || nameEnMatch || barcodeMatch || idMatch || aliasMatch;
    }).slice(0, 10).map(f => {
      const matchedAlias = f.aliases?.he?.find(a => a.toLowerCase().includes(term));
      return { 
        type: 'food' as const, 
        data: f,
        matchedName: matchedAlias || f.nameHe || f.nameEn
      };
    });

    const additiveResults = additives.filter(a =>
      a.e_number.toLowerCase().includes(term) ||
      a.name_he.toLowerCase().includes(term) ||
      a.name_en?.toLowerCase().includes(term)
    ).slice(0, 5).map(a => ({ type: 'additive' as const, data: a, matchedName: `${a.e_number} - ${a.name_he}` }));

    return [...foodResults, ...additiveResults];
  }, [foods, additives, searchTerm, searchCategory, searchSource]);

  const toggleIngredientExpansion = (idx: number) => {
    setExpandedIngredientIndices(prev => 
      prev.includes(idx) ? prev.filter(i => i !== idx) : [...prev, idx]
    );
  };

  const analyzeAllergens = async () => {
    setIsAllergenAnalysisLoading(true);
    try {
      const nextContains = [...containsAllergens];
      const nextMayContain = [...mayContainAllergens];
      const nextExplanations = { ...allergenExplanations };

      selectedIngredients.forEach(ing => {
        // 1. Keyword analysis
        const ingName = ing.nameHe.toLowerCase();
        
        // Find all allergens potentially triggered by keywords in this ingredient
        const triggeredByKeywords = new Set<string>();
        const exemptedAllergens = new Set<string>();

        allergenKeywords.forEach(kw => {
          if (ingName.includes(kw.keyword.toLowerCase())) {
            if (kw.is_exemption) {
              exemptedAllergens.add(kw.allergen_id as string);
            } else {
              triggeredByKeywords.add(kw.allergen_id as string);
            }
          }
        });

        triggeredByKeywords.forEach(allergenId => {
          if (!exemptedAllergens.has(allergenId)) {
            const allergen = allergens.find(a => a.id === allergenId);
            if (allergen && allergen.id) {
              if (!nextContains.includes(allergen.id)) {
                nextContains.push(allergen.id);
                // Remove from may contain if it was there
                const mcIdx = nextMayContain.indexOf(allergen.id);
                if (mcIdx !== -1) nextMayContain.splice(mcIdx, 1);
                
                // Find which specific keyword triggered it for the explanation
                const triggerKw = allergenKeywords.find(k => !k.is_exemption && k.allergen_id === allergenId && ingName.includes(k.keyword.toLowerCase()));

                nextExplanations[allergen.id] = {
                  source: 'keyword',
                  explanation: `מילת מפתח "${triggerKw?.keyword || 'זיהוי רכיב'}" נמצאה ברכיב "${ing.nameHe}"`
                };
              }
            }
          }
        });

        // 2. Ingredient database analysis
        const food = foods.find(f => f.id === ing.foodId);
        if (food) {
          food.containsAllergens?.forEach(allergenId => {
            if (!nextContains.includes(allergenId)) {
              nextContains.push(allergenId);
              const mcIdx = nextMayContain.indexOf(allergenId);
              if (mcIdx !== -1) nextMayContain.splice(mcIdx, 1);
              
              nextExplanations[allergenId] = {
                source: 'ingredient',
                explanation: `הרכיב "${ing.nameHe}" מוגדר במערכת כמכיל אלרגן זה`
              };
            }
          });

          food.mayContainAllergens?.forEach(allergenId => {
            if (!nextContains.includes(allergenId) && !nextMayContain.includes(allergenId)) {
              nextMayContain.push(allergenId);
              nextExplanations[allergenId] = {
                source: 'ingredient',
                explanation: `הצהרת ספק: הרכיב "${ing.nameHe}" עלול להכיל אלרגן זה`
              };
            }
          });
        }
      });

      setContainsAllergens(nextContains);
      setMayContainAllergens(nextMayContain);
      setAllergenExplanations(nextExplanations);
    } catch (error) {
      console.error("Allergen analysis failed:", error);
    } finally {
      setIsAllergenAnalysisLoading(false);
    }
  };

  const analyzeAllergensWithAi = async () => {
    setIsAiLoading(true);
    try {
      const ingredientList = selectedIngredients.map(i => i.nameHe).join(', ');
      const prompt = `Analyze the following list of food ingredients for allergens. Use the European Annex II list (14 allergens).
      Ingredients: ${ingredientList}
      For each ingredient, identify which of the 14 allergens it contains.
      Return the results as a JSON object with this structure:
      {
        "contains": [{"id": "allergen_id", "explanation": "Reasoning in Hebrew"}],
        "may_contain": [{"id": "allergen_id", "explanation": "Reasoning in Hebrew"}]
      }
      Allergen IDs to use (match as closely as possible to the categories):
      Cereals (Gluten), Crustaceans, Eggs, Fish, Peanuts, Soybeans, Milk, Nuts, Celery, Mustard, Sesame, Sulphites, Lupin, Molluscs.
      
      Translation mapping for IDs (return these strings as keys):
      ${allergens.map(a => `"${a.id}": "${a.name_en}"`).join('\n')}
      `;

      const result = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
      });

      const responseText = result.text || '';
      const cleanedJson = responseText.replace(/```json|```/g, '').trim();
      const aiResult = JSON.parse(cleanedJson);

      const nextAiSuggestions: Record<string, { source: 'ai', explanation: string, type: 'contains' | 'may_contain' }> = {};

      aiResult.contains?.forEach((item: any) => {
        nextAiSuggestions[item.id] = { 
          source: 'ai', 
          explanation: item.explanation,
          type: 'contains'
        };
      });

      aiResult.may_contain?.forEach((item: any) => {
        if (!nextAiSuggestions[item.id]) {
          nextAiSuggestions[item.id] = { 
            source: 'ai', 
            explanation: item.explanation,
            type: 'may_contain'
          };
        }
      });

      setAiSuggestions(nextAiSuggestions);

    } catch (error) {
      console.error("AI Allergen analysis failed:", error);
      setAiError("נכשלנו בניתוח האלרגנים בעזרת בינה מלאכותית.");
    } finally {
      setIsAiLoading(false);
    }
  };

  const analyzeDeclarationsWithAi = async () => {
    setIsDeclarationAiLoading(true);
    setDeclarationAiSuggestions({});
    try {
      const ingredientList = selectedIngredients.map(i => `${i.nameHe} (${i.weight}g)`).join(', ');
      const nutrientSummaryPer100: Record<string, number> = {};
      const per100Factor = 100 / (netWeight || totalWeight);
      
      Object.entries(nutrientsSummary).forEach(([code, val]) => {
        nutrientSummaryPer100[code] = (val as number) * per100Factor;
      });

      const prompt = `You are a food regulatory expert specializing in Israeli Standard 1145 (SI 1145) for food labeling.
      Task: Analyze the recipe and its nutrients (presented per 100g of final product) and determine which health declarations, warnings, or labeling requirements apply based on SI 1145.
      
      Recipe name: "${name}"
      
      Constituent Elements:
      - Ingredients (scaled for full batch): ${ingredientList}
      - Selected Allergens: ${containsAllergens.map(id => allergens.find(a => a.id === id)?.name_he).filter(Boolean).join(', ')}
      - Nutrient Values (PER 100g of final product): ${JSON.stringify(nutrientSummaryPer100)}
      - Final Product Net Weight: ${netWeight || totalWeight}g
      
      Available Declarations in our system:
      ${declarations.map(d => `- ${d.text} (ID: ${d.id})`).join('\n')}
      
      Rules to consider based on SI 1145:
      1. 'דל שומן' (Low Fat): <= 3g fat per 100g (solid) or 1.5g per 100ml (liquid).
      2. 'ללא שומן' (Fat Free): <= 0.5g fat per 100g/ml.
      3. 'ללא כולסטרול' (Cholesterol Free): <= 2.5mg cholesterol per 100g/ml, AND Sat Fat <= 1.5g/100g, AND Sat Fat calories <= 15% of total calories.
      4. 'דל נתרן' (Low Sodium): <= 120mg sodium per 100g/ml.
      5. 'ללא נתרן' (Sodium Free): <= 5mg sodium per 100g/ml.
      6. 'עשיר בחלבון' (High Protein): Protein >= 20% of the energy value of the food.
      7. 'מקור לחלבון' (Source of Protein): Protein >= 12% of the energy value.
      8. 'ללא סוכר' (Sugar Free): <= 0.5g sugar per 100g.
      9. 'ללא תוספת סוכר' (No Added Sugar): Only if NO mono/di saccharides were added as ingredients.
      10. Choking Warning ('אזהרת חנק'): Mandatory for grapes, nuts, seeds, popcorn, round candies, etc. for children < 5. Check if the recipe name or ingredients suggest these.
      11. 'מכיל פנילאלנין' (Contains Phenylalanine): Required if Aspartame is present.
      12. 'צבע מאכל' (Food Color): Check if any E-numbers are artificial colors.
      13. 'חומר משמר' (Preservative): Check if any additives are preservatives.
      
      Instructions:
      Return a JSON object where keys are the declaration IDs provided above, and values are a string explaining WHY this matches the SI 1145 regulations.
      Be accurate. If you are not sure, do not include it.
      
      Example: {"decl_id": "המוצר מכיל 2.5 גרם שומן ל-100 גרם, העומד בתקן דל שומן"}
      `;

      const result = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: { responseMimeType: "application/json" }
      });

      const responseText = result.text || '{}';
      const cleanedJson = responseText.replace(/```json|```/g, '').trim();
      const suggestions = JSON.parse(cleanedJson);
      
      setDeclarationAiSuggestions(suggestions);
      
      // Auto-select suggested declarations
      const suggestedIds = Object.keys(suggestions);
      if (suggestedIds.length > 0) {
        setSelectedDeclarations(prev => {
          const next = [...prev];
          suggestedIds.forEach(id => {
            if (!next.includes(id)) next.push(id);
          });
          return next;
        });
      }

    } catch (error) {
      console.error("AI Declaration analysis failed:", error);
    } finally {
      setIsDeclarationAiLoading(false);
    }
  };

  const addIngredient = (food: Food, customName?: string) => {
    const waterNutrient = food.nutrients?.find(n => n.code === 'water_g');
    const water_100g = waterNutrient ? waterNutrient.value : 0;
    const weight = 100;
    const solids = weight * (1 - water_100g / 100);

    const newIng: RecipeIngredient = {
      instanceId: Math.random().toString(36).substring(2, 9),
      foodId: food.id,
      nameHe: customName || food.nameHe || food.nameEn,
      weight,
      nutrients: food.nutrients || [],
      water_100g,
      solids,
      subIngredients: food.subIngredients,
      showOnLabel: true,
      isAdditive: false
    };
    setSelectedIngredients([...selectedIngredients, newIng]);
    setSearchTerm('');
  };

  const addAdditive = (additive: FoodAdditive) => {
    const weight = 1; // Default small weight for additives
    const newIng: RecipeIngredient = {
      instanceId: Math.random().toString(36).substring(2, 9),
      foodId: additive.id || additive.e_number,
      nameHe: `${additive.e_number} - ${additive.name_he}`,
      weight,
      nutrients: [], // Additives usually don't have nutrients in this context
      water_100g: 0,
      solids: weight,
      showOnLabel: true,
      isAdditive: true,
      technologicalRole: additive.category_he || 'תוסף מזון',
      eNumber: additive.e_number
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

  const updateIngredientNutrient = (ingIndex: number, nutrientCode: string, newValue: number) => {
    const newIngs = [...selectedIngredients];
    const ing = { ...newIngs[ingIndex] };
    
    // Check if the nutrient exists on the ingredient - only allow updating existing ones
    const existingNutrient = (ing.nutrients || []).find(n => n.code === nutrientCode);
    if (!existingNutrient) return;

    const newNutrients = (ing.nutrients || []).map(n => {
      if (n.code === nutrientCode) {
        return { ...n, value: newValue };
      }
      return n;
    });

    ing.nutrients = newNutrients;

    // Special handling for water_g to update solids
    if (nutrientCode === 'water_g') {
      ing.water_100g = newValue;
      ing.solids = ing.weight * (1 - newValue / 100);
    }

    newIngs[ingIndex] = ing;
    setSelectedIngredients(newIngs);
  };

  const updateIngredientShowOnLabel = (index: number, show: boolean) => {
    const newIngs = [...selectedIngredients];
    newIngs[index].showOnLabel = show;
    setSelectedIngredients(newIngs);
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
    const next = new Set<string>();
    NUTRITION_LABELING_REQUIREMENTS.forEach(req => {
      if (isNutrientMandatory(req)) {
        next.add(req.item_he);
      }
    });
    
    // Add non-mandatory ones only if the user wants them shown
    if (showNonMandatoryNutrients) {
      manuallySelectedNutrients.forEach(n => next.add(n));
    }
    
    return next;
  }, [manuallySelectedNutrients, nutrientsSummary, netWeight, totalWeight, showNonMandatoryNutrients]);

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

  const calculateFormulatedTotal = (nutrients: Record<string, number> | { code: string; value: number }[]) => {
    const getVal = (code: string) => {
      if (Array.isArray(nutrients)) {
        return nutrients.find(n => n.code === code)?.value || 0;
      }
      return nutrients[code] || 0;
    };
    
    const protein = getVal('protein_g');
    const fat = getVal('fat_g');
    const carbs = getVal('carbs_g');
    const fiber = getVal('fiber_g');
    const alcohol = getVal('alcohol_g');
    const polyols = getVal('sugar_alcohols_g');
    
    // Formula: (Protein * 4) + ((Carbs - Polyols) * 4) + (Fat * 9) + (Polyols * 2.4) + (Alcohol * 7) + (Fiber * 2)
    return (protein * 4) + (Math.max(0, carbs - polyols) * 4) + (fat * 9) + (polyols * 2.4) + (alcohol * 7) + (fiber * 2);
  };

  const calculateSummaryCustomCalories = () => {
    return calculateFormulatedTotal(nutrientsSummary);
  };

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

  const getLabelValue = (req: LabelRequirement, weight: number) => {
    const factor = weight / (netWeight || totalWeight);
    const getNutrientVal = (code: string) => (nutrientsSummary[code] || 0) * factor;

    let rawValue = 0;

    if (req.item_he === 'אנרגיה (קלוריות)') {
      if (calorieCalculationMethod === 'formulated') {
        const p = getNutrientVal('protein_g');
        const f = getNutrientVal('fat_g');
        const c = getNutrientVal('carbs_g');
        const fib = getNutrientVal('fiber_g');
        const alc = getNutrientVal('alcohol_g');
        const pol = getNutrientVal('sugar_alcohols_g');
        rawValue = (p * 4) + (Math.max(0, c - pol) * 4) + (f * 9) + (pol * 2.4) + (alc * 7) + (fib * 2);
      } else {
        rawValue = getNutrientVal('energy_kcal');
      }
    } else if (req.is_calculated) {
      if (req.item_he === 'כפיות סוכר') {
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
    
    const declaredPer100 = getVal('energy_kcal');
    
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
    
    const formulatedTotal = Math.round(pVal + cVal + fVal + polVal + alcVal + fibVal);
    const declaredTotal = Math.round(declaredPer100 * factor);
    
    const formula = `(${formatNutrientValue(protein)}×4) + ((${formatNutrientValue(carbs)}-${formatNutrientValue(polyols)})×4) + (${formatNutrientValue(fat)}×9) + (${formatNutrientValue(polyols)}×2.4) + (${formatNutrientValue(alcohol)}×7) + (${formatNutrientValue(fiber)}×2)`;
    const result = `סה"כ ל-100 גרם: ${Math.round(formulatedTotal / factor)} קק"ל. עבור ${weight} גרם: ${formulatedTotal} קק"ל.`;
    
    return { 
      total: formulatedTotal, 
      formulatedTotal,
      declaredTotal,
      formula, 
      result 
    };
  };

  const syncRecipeToFoodItem = async (recipeId: string, currentRecipe: Recipe) => {
    try {
      if (!currentRecipe.isCompositeIngredient) return null;

      // Rule 2: Translate recipe name to English using AI
      let nameEn = currentRecipe.name;
      try {
        const translateResponse = await ai.models.generateContent({
          model: "gemini-3-flash-preview",
          contents: `Translate this food recipe name from Hebrew to professional English: "${currentRecipe.name}". Return ONLY the translation.`,
        });
        nameEn = translateResponse.text?.trim() || currentRecipe.name;
      } catch (aiErr) {
        console.error('AI translation failed:', aiErr);
      }

      const totalWeight = currentRecipe.totalWeight;
      const netWeight = currentRecipe.netWeight || totalWeight;
      const per100Factor = 100 / (netWeight || totalWeight);
      
      // Rule 7: Calculate nutrients per 100g with rounding (calories: integer, others: 2 decimals)
      const foodNutrients: FoodNutrient[] = ALL_NUTRIENTS.map(nutrient => {
        const totalInRecipe = nutrientsSummary[nutrient.id] || 0;
        let afterAmount = totalInRecipe;
        
        if (nutrient.id === 'water_g') {
          const weightLost = totalWeight - (netWeight || totalWeight);
          afterAmount = Math.max(0, totalInRecipe - weightLost);
        }
        
        const afterVal100g = afterAmount * per100Factor;
        
        // Calories are integer (following preference), others 2 decimal places
        let finalValue;
        if (nutrient.id === 'energy_kcal') {
          if (calorieCalculationMethod === 'formulated') {
            finalValue = Math.round(calculateSummaryCustomCalories() * per100Factor);
          } else {
            finalValue = Math.round(afterVal100g);
          }
        } else {
          finalValue = Number(afterVal100g.toFixed(2));
        }
        
        return {
          code: nutrient.id,
          name_en: nutrient.labelEn,
          name_he: nutrient.labelHe,
          value: finalValue,
          unit_en: nutrient.unitEn,
          unit_he: nutrient.unitHe,
          basis: '100g'
        };
      }).filter(n => n.value > 0 || n.code === 'water_g' || MANDATORY_NUTRIENTS.some(m => m.id === n.code));

      // Rule 7: Calculated Calories (ensure integer)
      const caloriesVal = Math.round(calculateSummaryCustomCalories() * per100Factor);
      const energyNutrient = foodNutrients.find(n => n.code === 'energy_kcal');
      if (energyNutrient) {
        energyNutrient.value = caloriesVal;
      } else {
        foodNutrients.push({
          code: 'energy_kcal',
          name_en: 'Energy',
          name_he: 'אנרגיה (קלוריות)',
          value: caloriesVal,
          unit_en: 'kcal',
          unit_he: 'קק"ל',
          basis: '100g'
        });
      }

      // Rule 6: Sub-ingredients (names and IDs only, copying calculation phrasing AS IS)
      const subIngredients: SubIngredient[] = currentRecipe.ingredients.map(ing => {
        const currentNet = currentRecipe.netWeight || currentRecipe.totalWeight;
        const weightPer100g = currentNet > 0 ? (ing.weight / currentNet) * 100 : 0;

        return {
          foodId: ing.foodId,
          nameHe: ing.nameHe,
          weightPer100g: Number(weightPer100g.toFixed(2)),
          percentage: ing.percentage, // Copy AS IS from recipe
          QUIDString: ing.QUIDString, // Copy AS IS from recipe
          subIngredients: ing.subIngredients
        };
      });

      // Rule 1-5, 8 & Professional Standards: Data mapping
      const foodData: any = {
        nameHe: currentRecipe.name,
        name_he: currentRecipe.name,
        nameEn: nameEn,
        name_en: nameEn,
        descriptionHe: currentRecipe.name,
        description_he: currentRecipe.name,
        aliases: { he: [currentRecipe.name] },
        category: foodCategories.find(c => c.id === selectedFoodCategoryId)?.category_name_he || 'כללי',
        dataType: 'recipe',
        data_type: 'recipe',
        source: 'USER',
        sourceRecordId: recipeId,
        source_record_id: recipeId,
        recipeId: recipeId,
        recipe_id: recipeId,
        baseUnit: '100g',
        base_unit: '100g',
        nutrients: foodNutrients,
        subIngredients: subIngredients,
        sub_ingredients: subIngredients,
        servings: [
          { amount: 1, unit: 'מנה (100 גרם)', gramWeight: 100 }
        ],
        isCompositeIngredient: true,
        userId: userId,
        lastSyncedAt: serverTimestamp(),
        last_synced_at: serverTimestamp(),
        containsAllergens: currentRecipe.containsAllergens || [],
        contains_allergens: currentRecipe.containsAllergens || [],
        mayContainAllergens: currentRecipe.mayContainAllergens || [],
        may_contain_allergens: currentRecipe.mayContainAllergens || []
      };

      console.log('Syncing recipe to food item:', foodData);
      const cleanedFoodData = cleanFirestoreData(foodData);

      let foodId = linkedFoodId;
      // Check if linkedFoodId actually exists in our local list to avoid ghost updates
      const foodExists = foodId && foods.some(f => f.id === foodId);

      if (foodId && foodExists) {
        console.log('Updating existing food item:', foodId);
        await setDoc(doc(db, 'foods', foodId), cleanedFoodData, { merge: true });
      } else {
        console.log('Adding new food item to foods collection (or restoring broken link)');
        const docRef = await addDoc(collection(db, 'foods'), {
          ...cleanedFoodData,
          created_at: serverTimestamp(),
          created_at_date: new Date().toISOString()
        });
        foodId = docRef.id;
        console.log('New food item created with ID:', foodId);
        setLinkedFoodId(foodId);
      }
      return foodId;
    } catch (err) {
      console.error('Error syncing recipe to food item:', err);
      throw err;
    }
  };

  const handleExportStandardLabel = async () => {
    if (!standardLabelRef.current) return;
    setIsExportingPdf(true);

    try {
      // Small delay to ensure rendering is complete
      await new Promise(resolve => setTimeout(resolve, 500));

      const element = standardLabelRef.current;
      const canvas = await html2canvas(element, {
        scale: 4, // Higher scale for better resolution (300 DPI target)
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        onclone: (clonedDoc) => {
          // CRITICAL: Remove all external style tags and link tags 
          // that might contain oklch colors which html2canvas cannot parse.
          const styles = clonedDoc.getElementsByTagName('style');
          for (let i = styles.length - 1; i >= 0; i--) {
            const s = styles[i];
            if (s.innerHTML.includes('oklch')) {
              s.remove();
            }
          }
          const links = clonedDoc.getElementsByTagName('link');
          for (let i = links.length - 1; i >= 0; i--) {
            const l = links[i];
            if (l.rel === 'stylesheet') {
              l.remove();
            }
          }

          // Target our element and ensure no oklch is present in inline styles
          const exportedEl = clonedDoc.getElementById('standard-label-1-1-export');
          if (exportedEl) {
            const sanitize = (el: HTMLElement) => {
              if (el.style) {
                const styleStr = el.getAttribute('style') || '';
                if (styleStr.includes('oklch')) {
                  // Fallback for any unexpected oklch in inline styles
                  el.style.color = 'black';
                  el.style.borderColor = 'black';
                  el.style.backgroundColor = 'transparent';
                }
              }
              Array.from(el.children).forEach(child => sanitize(child as HTMLElement));
            };
            sanitize(exportedEl);
          }
        }
      });

      const imgData = canvas.toDataURL('image/png');
      
      // Get dimensions in mm
      const widthMm = element.offsetWidth * (25.4 / 96); // Basic conversion, but we use mm in CSS anyway
      const heightMm = element.offsetHeight * (25.4 / 96);
      
      // We want to use the actual mm size defined in the style if possible
      // But html2canvas gives us pixels. Since the container is styled with mm, 
      // we should trust the clientWidth/Height mapping if we know the browser's DPI.
      // Alternatively, we just use the fixed mm we set in CSS.

      const pdf = new jsPDF({
        orientation: widthMm > heightMm ? 'l' : 'p',
        unit: 'mm',
        format: [widthMm, heightMm]
      });

      pdf.addImage(imgData, 'PNG', 0, 0, widthMm, heightMm);
      pdf.save(`תווית-${name || 'חדשה'}.pdf`);
    } catch (err) {
      console.error('PDF Export Error:', err);
      setError('שגיאה ביצירת קובץ PDF. נסה שוב.');
    } finally {
      setIsExportingPdf(false);
    }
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
      const recipe: any = {
        name,
        totalWeight,
        netWeight,
        cooking_factor_id: selectedCookingFactorId || null,
        food_category_id: selectedFoodCategoryId || null,
        ingredients: selectedIngredients.map(ing => {
          const currentNet = netWeight || totalWeight;
          const percentageValue = currentNet > 0 ? (ing.weight / currentNet) * 100 : 0;
          const rounded = Math.round(percentageValue);
          const isQidNeeded = isIngredientInProductName(ing.nameHe);
          
          let calculatedQUID = '';
          if (isQidNeeded && currentNet > 0) {
            if (percentageValue > 100) {
              calculatedQUID = `שימשו ${rounded} גרם ל-100 גרם מוצר`;
            } else {
              calculatedQUID = `${rounded}% מתוך נטו`;
            }
          }

          // AS IS Logic:
          // 1. Prioritize existing QUIDString
          // 2. Prioritize existing percentage
          // 3. IF concentrated phrasing exists (either existing or calculated), force percentage to undefined
          
          const finalQUID = ing.QUIDString || (calculatedQUID || undefined);
          let finalPercentage = ing.percentage;

          // If it's a concentrated phrasing, don't show percentage (User request: 71.41% shouldn't appear)
          if (finalQUID?.includes('שימשו') && finalQUID?.includes('ל-100 גרם מוצר')) {
            finalPercentage = undefined;
          } else if (finalPercentage === undefined && !ing.QUIDString && isQidNeeded) {
            // Apply calculation only if it was missing and we need it
            finalPercentage = rounded;
          }

          return {
            ...ing,
            percentage: finalPercentage,
            QUIDString: finalQUID
          };
        }),
        nutrientsSummary,
        userId,
        isCompositeIngredient,
        status,
        linkedFoodId: linkedFoodId || null,
        labelConfig: {
          selectedNutrients: Array.from(selectedLabelNutrients),
          servingSize: currentServingInput,
          servingSizes: servingSizes,
          showLabel: showNutritionLabel,
          arabicEnabled: isArabicEnabled,
          printIngredientsEnabled: isPrintIngredientsEnabled,
          printLabelEnabled: isPrintLabelEnabled,
          printAllergensEnabled: isPrintAllergensEnabled,
          printDeclarationsEnabled: isPrintDeclarationsEnabled,
          calorieCalculationMethod: calorieCalculationMethod,
          showNonMandatoryNutrients: showNonMandatoryNutrients
        },
        containsAllergens,
        mayContainAllergens,
        declarations: selectedDeclarations,
        allergenExplanations,
        // New weights and output fields
        servingDescription,
        servingWeightGrams,
        numServings,
        productionDate,
        bestBeforeDays,
        kosherCertification,
        packagingWeightGrams,
        useByDays,
        shelfLifeAfterOpeningDays,
        productDescription,
        isLiquid
      };

      if (initialRecipe?.id) {
        recipe.id = initialRecipe.id;
      }
      
      const savedRecipeId = await onSave(recipe);
      
      if (isCompositeIngredient && savedRecipeId) {
        // Ensure we use the most up-to-date recipe object for syncing
        const recipeToSync = { ...recipe, id: savedRecipeId };
        const foodId = await syncRecipeToFoodItem(savedRecipeId, recipeToSync);
        
        // If we just created a new food item, update the recipe with the link
        if (foodId && foodId !== linkedFoodId) {
          try {
            await updateDoc(doc(db, 'recipes', savedRecipeId), {
              linkedFoodId: foodId
            });
          } catch (updateErr) {
            handleFirestoreError(updateErr, OperationType.UPDATE, `recipes/${savedRecipeId}`);
          }
        }
      }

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

  if (isMinimized) {
    return (
      <div className="fixed bottom-6 right-6 z-[101]" dir="rtl">
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="bg-emerald-600 text-white px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-4 cursor-pointer hover:bg-emerald-700 transition-all border-2 border-white/20"
          onClick={() => setIsMinimized(false)}
        >
          <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
            <ChefHat className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] font-black text-emerald-100 uppercase tracking-widest">עורך מתכון ממוזער</p>
            <p className="text-sm font-bold truncate max-w-[200px]">{name || 'מתכון ללא שם'}</p>
          </div>
          <div className="flex items-center gap-2 mr-4">
            <button 
              onClick={(e) => {
                e.stopPropagation();
                setIsMinimized(false);
              }}
              className="p-2 hover:bg-white/20 rounded-lg transition-colors"
              title="הגדל"
            >
              <Maximize2 className="w-5 h-5" />
            </button>
            <button 
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              className="p-2 hover:bg-white/20 rounded-lg transition-colors"
              title="סגור"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className={`fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm overflow-hidden flex items-center justify-center ${isMaximized ? 'p-0' : 'p-4 sm:p-6 md:p-8'}`} dir="rtl">
      <motion.div 
        initial={isMaximized ? { opacity: 1, scale: 1, y: 0 } : { opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
        className={`relative w-full bg-white shadow-2xl overflow-hidden flex flex-col transition-all duration-300 ${
          isMaximized 
            ? 'h-screen max-w-full rounded-none' 
            : 'max-w-6xl xl:max-w-7xl rounded-3xl max-h-[95vh] md:max-h-[90vh]'
        }`}
      >
        {/* Header */}
        <div className="px-8 py-6 bg-emerald-600 text-white flex justify-between items-center shrink-0">
          <div className="flex items-center gap-3">
            <ChefHat className="w-8 h-8" />
            <h2 className="text-2xl font-bold">{initialRecipe ? 'עריכת מתכון' : 'בניית מתכון חדש'}</h2>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setIsMinimized(true)}
              className="p-2 hover:bg-white/20 rounded-lg transition-colors"
              title="מזער"
            >
              <Minus className="w-5 h-5" />
            </button>
            <button 
              onClick={() => setIsMaximized(!isMaximized)}
              className="p-2 hover:bg-white/20 rounded-lg transition-colors"
              title={isMaximized ? "צמצם" : "הגדל למסך מלא"}
            >
              {isMaximized ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
            </button>
            <button onClick={onClose} className="p-2 hover:bg-white/20 rounded-full transition-colors mr-2">
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 lg:p-8 relative">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            
            {/* Left Column - Main Editor */}
            <div className="md:col-span-8 space-y-10">
              {/* Metadata Section - Hardware Style */}
              <div className="bg-stone-900 rounded-[2.5rem] p-8 text-white shadow-2xl relative overflow-hidden group">
                {/* Decorative Elements */}
                <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
                <div className="absolute bottom-0 left-0 w-32 h-32 bg-blue-500/10 rounded-full blur-2xl translate-y-1/2 -translate-x-1/2" />
                
                <div className="relative z-10 space-y-8">
                  <div className="flex flex-col md:flex-row md:items-end gap-6">
                    <div className="flex-1 space-y-4">
                      <div className="space-y-2">
                        <label className="block text-[10px] font-black text-emerald-400 uppercase tracking-[0.2em] mb-1 px-1">שם המתכון המסחרי</label>
                        <input 
                          type="text" 
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          className="w-full bg-transparent border-b-2 border-emerald-500/30 py-2 text-3xl font-black text-white focus:border-emerald-400 outline-none transition-all placeholder:text-stone-700"
                          placeholder="הזן שם מסחרי למתכון על פי התקן"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="block text-[10px] font-black text-emerald-400 uppercase tracking-[0.2em] mb-1 px-1">תיאור המתכון (עד 20 תווים)</label>
                        <input 
                          type="text" 
                          value={productDescription}
                          onChange={(e) => setProductDescription(e.target.value.slice(0, 20))}
                          className="w-full bg-transparent border-b-2 border-emerald-500/30 py-1 text-lg font-bold text-white focus:border-emerald-400 outline-none transition-all placeholder:text-stone-700"
                          placeholder="הזן תיאור של המוצר ..."
                          maxLength={20}
                        />
                        <div className="text-[9px] text-stone-500 text-left">{productDescription.length}/20</div>
                      </div>
                    </div>
                    <div className="w-full md:w-48">
                      <label className="block text-[10px] font-black text-stone-500 uppercase tracking-[0.2em] mb-2 px-1">סטטוס פיתוח</label>
                      <div className="flex p-1.5 bg-stone-800 rounded-2xl border border-stone-700">
                        <button 
                          onClick={() => setStatus('draft')}
                          className={`flex-1 py-2 rounded-xl text-[10px] font-black transition-all ${status === 'draft' ? 'bg-amber-500 text-stone-900 shadow-lg' : 'text-stone-500 hover:text-stone-300'}`}
                        >
                          טיוטה
                        </button>
                        <button 
                          onClick={() => setStatus('active')}
                          className={`flex-1 py-2 rounded-xl text-[10px] font-black transition-all ${status === 'active' ? 'bg-emerald-500 text-stone-900 shadow-lg' : 'text-stone-500 hover:text-stone-300'}`}
                        >
                          פעיל
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4 border-t border-stone-800/50">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[10px] font-black text-stone-500 uppercase tracking-widest">תהליך הכנה ובישול</label>
                        <button 
                          onClick={getAiRecommendations}
                          disabled={isAiLoading || selectedIngredients.length === 0}
                          className="flex items-center gap-2 text-[10px] font-black text-emerald-400 hover:text-emerald-300 transition-colors disabled:opacity-30"
                        >
                          <Sparkles className={`w-3 h-3 ${isAiLoading ? 'animate-spin' : ''}`} />
                          חיזוי בינה מלאכותית
                        </button>
                      </div>
                      <select 
                        value={selectedCookingFactorId}
                        onChange={(e) => setSelectedCookingFactorId(e.target.value)}
                        className="w-full bg-stone-800 text-white border border-stone-700 rounded-2xl px-5 py-4 font-bold text-sm focus:ring-2 focus:ring-emerald-500/50 outline-none appearance-none cursor-pointer hover:border-stone-600 transition-all"
                      >
                        <option value="">ללא תהליך מוגדר (1.0)</option>
                        {cookingFactors.map(factor => (
                          <option key={factor.id} value={factor.id}>
                            {factor.process_name_he} ({factor.yield_factor})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-4">
                      <label className="text-[10px] font-black text-stone-500 uppercase tracking-widest block mb-1">קטגוריית מזון (רגולציה)</label>
                      <select 
                        value={selectedFoodCategoryId}
                        onChange={(e) => setSelectedFoodCategoryId(e.target.value)}
                        className="w-full bg-stone-800 text-white border border-stone-700 rounded-2xl px-5 py-4 font-bold text-sm focus:ring-2 focus:ring-emerald-500/50 outline-none appearance-none cursor-pointer hover:border-stone-600 transition-all"
                      >
                        <option value="">בחר קטגוריה תואמת...</option>
                        {foodCategories.map(cat => (
                          <option key={cat.id} value={cat.id}>
                            {cat.category_name_he}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Weights Integrated Section */}
                  <div className="pt-8 border-t border-stone-800/50">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <Scale className="w-4 h-4 text-emerald-500/60" />
                        <h4 className="text-[10px] font-black text-stone-500 uppercase tracking-[0.2em]">מערכת משקלים ותפוקה</h4>
                      </div>
                      <div className="flex items-center gap-3 bg-stone-800/50 px-4 py-2 rounded-xl border border-white/5">
                        <span className="text-[10px] font-black text-stone-500 uppercase tracking-widest">האם המתכון נוזלי?</span>
                        <button 
                          onClick={() => setIsLiquid(!isLiquid)}
                          className={`w-10 h-6 rounded-full transition-all relative ${isLiquid ? 'bg-emerald-500' : 'bg-stone-700'}`}
                        >
                          <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${isLiquid ? 'right-5' : 'right-1'}`} />
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {/* Gross Weight */}
                      <div className="bg-stone-800/50 rounded-2xl p-4 border border-white/5">
                        <span className="text-[9px] font-black text-stone-500 uppercase block mb-1">משקל ברוטו (Gross)</span>
                        <div className="flex items-baseline gap-1">
                          <span className="text-2xl font-black text-white tabular-nums tracking-tighter">{Math.round(totalWeight)}</span>
                          <span className="text-[9px] font-bold text-stone-500 uppercase">{isLiquid ? 'מ"ל' : "ג'"}</span>
                        </div>
                      </div>

                      {/* Net Weight */}
                      <div className="bg-emerald-600/20 rounded-2xl p-4 border border-emerald-500/30">
                        <span className="text-[9px] font-black text-emerald-400 uppercase block mb-1">משקל נטו (Net)</span>
                        <div className="flex items-center gap-2">
                          <input 
                            type="number" 
                            value={netWeight || ''}
                            onChange={(e) => setNetWeight(e.target.value ? Number(e.target.value) : undefined)}
                            disabled={!!selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1}
                            className={`bg-transparent text-2xl font-black text-white w-full outline-none focus:ring-0 placeholder:text-white/20 tabular-nums tracking-tighter ${!!selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1 ? 'opacity-40 cursor-not-allowed' : ''}`}
                            placeholder={Math.round(totalWeight).toString()}
                          />
                          <span className="text-[9px] font-bold text-emerald-400 uppercase">{isLiquid ? 'מ"ל' : "ג'"}</span>
                        </div>
                      </div>

                      {/* Shrinkage Display */}
                      <div className="bg-stone-800/50 rounded-2xl p-4 border border-white/5 flex items-center justify-between">
                         <div className="flex flex-col">
                           <span className="text-[9px] font-black text-stone-500 uppercase">פחת תהליכי</span>
                           <span className="text-sm font-black text-white tabular-nums">{netWeight ? Math.abs(Math.round(totalWeight - netWeight)) : 0} ג'</span>
                         </div>
                         {netWeight && netWeight !== totalWeight && (
                           <div className="bg-orange-500/10 text-orange-400 px-2 py-0.5 rounded-lg text-[10px] font-black border border-orange-500/20">
                             {Math.round((Math.abs(totalWeight - netWeight) / totalWeight) * 100)}%
                           </div>
                         )}
                      </div>
                    </div>

                    {/* Recipe Label Data Section */}
                    <div className="mt-8 pt-8 border-t border-white/5 space-y-6">
                      <div className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        <h4 className="text-[10px] font-black text-stone-500 uppercase tracking-[0.2em]">נתוני מתכון לתווית</h4>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        {/* Serving Description */}
                      <div className="md:col-span-2 space-y-1.5">
                        <label className="text-[10px] font-black text-stone-500 uppercase tracking-widest block">תיאור מנה</label>
                        <input 
                          type="text" 
                          value={servingDescription}
                          onChange={(e) => setServingDescription(e.target.value)}
                          placeholder="למשל: יחידה אחת, כוס..."
                          className="w-full bg-stone-800 border border-stone-700 rounded-xl px-4 py-2.5 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-emerald-500/50"
                        />
                      </div>

                      {/* Serving Weight */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-stone-500 uppercase tracking-widest block">משקל מנה (ג')</label>
                        <input 
                          type="number" 
                          value={servingWeightGrams || ''}
                          onChange={(e) => setServingWeightGrams(e.target.value ? Number(e.target.value) : undefined)}
                          placeholder="100"
                          className="w-full bg-stone-800 border border-stone-700 rounded-xl px-4 py-2.5 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-emerald-500/50"
                        />
                      </div>

                      {/* Num Servings */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-stone-500 uppercase tracking-widest block">מספר מנות</label>
                        <input 
                          type="number" 
                          value={numServings || ''}
                          onChange={(e) => setNumServings(e.target.value ? Number(e.target.value) : undefined)}
                          placeholder="1"
                          className="w-full bg-stone-800 border border-stone-700 rounded-xl px-4 py-2.5 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-emerald-500/50"
                        />
                      </div>

                      {/* Calorie Calculation Choice */}
                      <div className="md:col-span-4 bg-stone-900/50 rounded-2xl p-4 border border-stone-700/50 space-y-4">
                        <div className="flex items-center justify-between">
                          <label className="text-[10px] font-black text-stone-500 uppercase tracking-widest block">שיטת חישוב קלוריות לתווית</label>
                          <div className="flex gap-2">
                            <button
                              onClick={() => setCalorieCalculationMethod('standard')}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${calorieCalculationMethod === 'standard' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-900/20' : 'bg-stone-800 text-stone-400 hover:text-stone-200'}`}
                            >
                              לפי רכיבים
                            </button>
                            <button
                              onClick={() => setCalorieCalculationMethod('formulated')}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${calorieCalculationMethod === 'formulated' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-900/20' : 'bg-stone-800 text-stone-400 hover:text-stone-200'}`}
                            >
                              לפי נוסחה (מחושב)
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div 
                            onClick={() => setCalorieCalculationMethod('standard')}
                            className={`p-3 rounded-xl border transition-all cursor-pointer ${calorieCalculationMethod === 'standard' ? 'bg-emerald-600 border-emerald-500 shadow-lg shadow-emerald-900/20' : 'bg-stone-800 border-stone-700 hover:border-stone-600'}`}
                          >
                            <p className={`text-[8px] font-black uppercase tracking-widest mb-1 ${calorieCalculationMethod === 'standard' ? 'text-emerald-100' : 'text-stone-500'}`}>ערך לפי רכיבים</p>
                            <p className="text-lg font-black text-white">
                              {Math.round((nutrientsSummary['energy_kcal'] || 0) * (servingWeightGrams || 100) / (netWeight || totalWeight || 1))} 
                              <span className={`text-[8px] mr-1 font-bold ${calorieCalculationMethod === 'standard' ? 'text-emerald-200' : 'text-stone-500'}`}>קק"ל</span>
                            </p>
                            {calorieCalculationMethod === 'standard' && (
                              <div className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 bg-white/20 rounded text-[7px] font-bold text-white">
                                <FileText className="w-2 h-2" />
                                נבחר לתווית
                              </div>
                            )}
                          </div>
                          <div 
                            onClick={() => setCalorieCalculationMethod('formulated')}
                            className={`p-3 rounded-xl border transition-all cursor-pointer ${calorieCalculationMethod === 'formulated' ? 'bg-emerald-600 border-emerald-500 shadow-lg shadow-emerald-900/20' : 'bg-stone-800 border-stone-700 hover:border-stone-600'}`}
                          >
                            <p className={`text-[8px] font-black uppercase tracking-widest mb-1 ${calorieCalculationMethod === 'formulated' ? 'text-emerald-100' : 'text-stone-500'}`}>ערך מחושב ( Atwater )</p>
                            <p className="text-lg font-black text-white">
                              {Math.round(calculateSummaryCustomCalories() * (servingWeightGrams || 100) / (netWeight || totalWeight || 1))}
                              <span className={`text-[8px] mr-1 font-bold ${calorieCalculationMethod === 'formulated' ? 'text-emerald-200' : 'text-stone-500'}`}>קק"ל</span>
                            </p>
                            {calorieCalculationMethod === 'formulated' && (
                              <div className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 bg-white/20 rounded text-[7px] font-bold text-white">
                                <LayoutGrid className="w-2 h-2" />
                                נבחר לתווית
                              </div>
                            )}
                          </div>
                        </div>
                        <p className="text-[9px] text-stone-500 font-medium italic">
                          * הערך המחושב מתבסס על חלבון, שומן, פחמימות וסיבים (4/4/9/2) לאחר איבוד משקל.
                        </p>
                      </div>

                      {/* Display Preference: Non-Mandatory Nutrients */}
                      <div className="md:col-span-4 bg-stone-900/30 rounded-2xl p-4 border border-stone-800/50 flex items-center justify-between">
                        <div className="space-y-1">
                          <label className="text-[10px] font-black text-stone-400 uppercase tracking-widest block">הצגת ערכים שאינם חובה</label>
                          <p className="text-[10px] text-stone-600">האם לכלול בתווית ערכים תזונתיים שאינם מוגדרים כחובה (ויטמינים, מינרלים וכו')</p>
                        </div>
                        <div className="flex gap-2 shrink-0">
                          <button
                            onClick={() => setShowNonMandatoryNutrients(true)}
                            className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all ${showNonMandatoryNutrients ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-900/20' : 'bg-stone-800 text-stone-500 hover:text-stone-300'}`}
                          >
                            הצג הכל
                          </button>
                          <button
                            onClick={() => setShowNonMandatoryNutrients(false)}
                            className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all ${!showNonMandatoryNutrients ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-900/20' : 'bg-stone-800 text-stone-500 hover:text-stone-300'}`}
                          >
                            חובה בלבד
                          </button>
                        </div>
                      </div>

                      {/* Production Date */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-stone-500 uppercase tracking-widest block">תאריך ייצור</label>
                        <input 
                          type="date" 
                          value={productionDate}
                          onChange={(e) => setProductionDate(e.target.value)}
                          className="w-full bg-stone-800 border border-stone-700 rounded-xl px-4 py-2.5 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-emerald-500/50"
                        />
                      </div>

                      {/* Best Before Days */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-stone-500 uppercase tracking-widest block">מומלץ לשימוש עד (ימים)</label>
                        <input 
                          type="number" 
                          value={bestBeforeDays || ''}
                          onChange={(e) => setBestBeforeDays(e.target.value ? Number(e.target.value) : undefined)}
                          placeholder="ימים"
                          className="w-full bg-stone-800 border border-stone-700 rounded-xl px-4 py-2.5 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-emerald-500/50"
                        />
                      </div>

                      {/* Use By Days */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-stone-500 uppercase tracking-widest block">לשימוש עד (ימים)</label>
                        <input 
                          type="number" 
                          value={useByDays || ''}
                          onChange={(e) => setUseByDays(e.target.value ? Number(e.target.value) : undefined)}
                          placeholder="ימים"
                          className="w-full bg-stone-800 border border-stone-700 rounded-xl px-4 py-2.5 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-emerald-500/50"
                        />
                      </div>

                      {/* Shelf Life After Opening */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-stone-500 uppercase tracking-widest block">ימים לשימוש לאחר פתיחה</label>
                        <input 
                          type="number" 
                          value={shelfLifeAfterOpeningDays || ''}
                          onChange={(e) => setShelfLifeAfterOpeningDays(e.target.value ? Number(e.target.value) : undefined)}
                          placeholder="ימים"
                          className="w-full bg-stone-800 border border-stone-700 rounded-xl px-4 py-2.5 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-emerald-500/50"
                        />
                      </div>

                      {/* Kosher */}
                      <div className="md:col-span-2 space-y-1.5">
                        <label className="text-[10px] font-black text-stone-500 uppercase tracking-widest block">כשרות</label>
                        <input 
                          type="text" 
                          value={kosherCertification}
                          onChange={(e) => setKosherCertification(e.target.value)}
                          placeholder="למשל: בד״ץ העדה החרדית..."
                          className="w-full bg-stone-800 border border-stone-700 rounded-xl px-4 py-2.5 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-emerald-500/50"
                        />
                      </div>

                      {/* Packaging Weight */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-stone-500 uppercase tracking-widest block">משקל אריזה (ג')</label>
                        <input 
                          type="number" 
                          value={packagingWeightGrams || ''}
                          onChange={(e) => setPackagingWeightGrams(e.target.value ? Number(e.target.value) : undefined)}
                          placeholder="0"
                          className="w-full bg-stone-800 border border-stone-700 rounded-xl px-4 py-2.5 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-emerald-500/50"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

              {/* Advanced Controls Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-white p-6 rounded-[2rem] border border-stone-100 shadow-sm flex items-center justify-between group transition-all hover:shadow-md">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center border border-amber-100 group-hover:bg-amber-100 transition-colors">
                      <Database className="w-6 h-6" />
                    </div>
                    <div>
                      <label htmlFor="isCompositeIngredient" className="text-sm font-black text-stone-700 cursor-pointer block">רכיב מורכב</label>
                      <p className="text-[10px] text-stone-400 font-bold uppercase mt-0.5 tracking-tighter">המרה אוטומטית לחומר גלם</p>
                    </div>
                  </div>
                  <input 
                    type="checkbox" 
                    id="isCompositeIngredient"
                    checked={isCompositeIngredient}
                    onChange={(e) => setIsCompositeIngredient(e.target.checked)}
                    className="w-6 h-6 accent-emerald-600 cursor-pointer rounded-lg border-stone-200"
                  />
                </div>
              </div>

              {/* Search Section - Modern Enhanced Design */}
              <div className="mb-14 relative">
            <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 px-2 gap-6">
              <div className="space-y-2">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-emerald-600 rounded-[1.25rem] flex items-center justify-center text-white shadow-xl shadow-emerald-200/50 transform -rotate-3 hover:rotate-0 transition-transform">
                    <Plus className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-black text-stone-900 tracking-tight leading-none mb-1">הוספת רכיבים</h3>
                    <p className="text-stone-400 text-xs font-bold uppercase tracking-[0.15em]">Quick Ingredient Lookup</p>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2 px-4 py-2 bg-white rounded-2xl border border-stone-100 shadow-sm text-[10px] font-black text-stone-400 uppercase tracking-widest whitespace-nowrap">
                    <List className="w-3.5 h-3.5" />
                    קטגוריה:
                    <select 
                      value={searchCategory}
                      onChange={(e) => setSearchCategory(e.target.value)}
                      className="bg-transparent border-none focus:ring-0 cursor-pointer text-stone-900 font-bold"
                    >
                      <option value="הכל">הכל</option>
                      {foodCategories.map(cat => (
                        <option key={cat.id} value={cat.id}>{cat.category_name_he}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-2 px-4 py-2 bg-white rounded-2xl border border-stone-100 shadow-sm text-[10px] font-black text-stone-400 uppercase tracking-widest whitespace-nowrap">
                    <Database className="w-3.5 h-3.5" />
                    מקור:
                    <select 
                      value={searchSource}
                      onChange={(e) => setSearchSource(e.target.value)}
                      className="bg-transparent border-none focus:ring-0 cursor-pointer text-stone-900 font-bold"
                    >
                      {sources.map(src => (
                        <option key={src} value={src}>{src === 'all' ? 'הכל' : src}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="relative group">
              {/* Outer decorative layer */}
              <div className="absolute -inset-1 bg-gradient-to-r from-emerald-500/10 to-teal-500/10 blur-2xl group-focus-within:opacity-100 opacity-0 transition-opacity rounded-[3rem]" />
              
              <div className="relative flex items-center bg-white border-2 border-stone-50 rounded-[2.5rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:shadow-[0_20px_50px_rgba(0,0,0,0.08)] hover:border-emerald-100 focus-within:border-emerald-500 focus-within:shadow-emerald-500/10 transition-all duration-500">
                <div className="flex flex-1 items-center gap-6 pr-8">
                  <div className="relative group/icon">
                    <Search className={`w-7 h-7 transition-all duration-500 ${searchTerm ? 'text-emerald-500 scale-110' : 'text-stone-200'}`} />
                    <div className={`absolute -inset-2 bg-emerald-500/10 rounded-full scale-0 group-focus-within:scale-100 transition-transform duration-500`} />
                  </div>
                  <input 
                    type="text" 
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="flex-1 py-8 bg-transparent outline-none text-2xl font-bold text-stone-900 placeholder:text-stone-200 transition-all caret-emerald-500"
                    placeholder="חפש רכיב לפי שם, ברקוד או מספר E..."
                  />
                </div>
                
                <div className="flex items-center gap-3 pl-4 pr-3">
                  {searchTerm && (
                    <motion.button 
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      onClick={() => setSearchTerm('')}
                      className="p-3.5 text-stone-300 hover:text-stone-500 hover:bg-stone-50 rounded-2xl transition-all"
                    >
                      <X className="w-6 h-6" />
                    </motion.button>
                  )}
                  <div className="h-10 w-px bg-stone-100 mx-2 hidden lg:block" />
                  <button 
                    onClick={() => onAddNewIngredient(searchTerm)}
                    className="hidden lg:flex items-center gap-3 px-8 py-5 bg-stone-900 text-white rounded-[1.75rem] text-sm font-black hover:bg-emerald-600 transition-all shadow-xl shadow-stone-200 active:scale-95 shrink-0 group/manual"
                  >
                    <PlusSquare className="w-5 h-5 group-hover/manual:rotate-90 transition-transform" />
                    הוספה ידנית
                  </button>
                </div>
                
                <AnimatePresence>
                  {searchTerm && (
                    <motion.div 
                      key="search-results-popover"
                      initial={{ opacity: 0, y: 30, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 20, scale: 0.98 }}
                      className="absolute top-full left-0 right-0 mt-6 bg-white border border-stone-100 rounded-[3.5rem] shadow-[0_45px_100px_-20px_rgba(0,0,0,0.15)] z-[100] max-h-[550px] overflow-hidden flex flex-col backdrop-blur-xl bg-white/95"
                    >
                      {/* Popover Header */}
                      <div className="px-10 py-5 bg-stone-50/80 border-b border-stone-100 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className="text-[11px] font-black text-stone-400 uppercase tracking-widest">
                            תוצאות במאגר ({filteredItems.length})
                          </span>
                          <span className="w-1.5 h-1.5 bg-stone-200 rounded-full" />
                          <span className="text-[10px] font-bold text-stone-400">הקלק להוספת רכיב באופן מיידי</span>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="flex gap-1.5">
                            <span className="text-[9px] font-black px-2 py-1 bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-100">רכיבים</span>
                            <span className="text-[9px] font-black px-2 py-1 bg-stone-100 text-stone-600 rounded-lg border border-stone-200">תוספים</span>
                          </div>
                        </div>
                      </div>

                      <div className="overflow-y-auto no-scrollbar flex-1 p-4">
                        {filteredItems.length > 0 ? (
                          <div className="space-y-3">
                            {filteredItems.map((item, idx) => {
                              const isHebrew = /[\u0590-\u05FF]/.test(searchTerm);
                              if (item.type === 'food') {
                                const food = item.data;
                                return (
                                  <motion.div 
                                    initial={{ opacity: 0, x: 20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: idx * 0.03 }}
                                    key={`search-food-${food.id}-${idx}`} 
                                    className="group/item flex items-center gap-2"
                                  >
                                    <button
                                      onClick={() => addIngredient(food, item.matchedName)}
                                      className="flex-1 flex items-center gap-6 text-right px-6 py-4 bg-white hover:bg-emerald-50/50 rounded-[2rem] transition-all border border-stone-100 hover:border-emerald-200 group/btn shadow-sm hover:shadow-md"
                                    >
                                      <div className="w-14 h-14 bg-stone-50 rounded-2xl flex items-center justify-center text-stone-400 font-black text-base shrink-0 border border-stone-100 group-hover/btn:bg-white group-hover/btn:text-emerald-600 group-hover/btn:scale-110 transition-all duration-300">
                                        {food.category === 'dairy' ? <Milk className="w-6 h-6" /> : 
                                         food.category === 'meat' ? <Beef className="w-6 h-6" /> :
                                         (food.category === 'vegetable' || food.category === 'vegetables') ? <LeafyGreen className="w-6 h-6" /> :
                                         (food.category === 'fruit' || food.category === 'fruits') ? <Apple className="w-6 h-6" /> :
                                         <Plus className="w-6 h-6 opacity-20" />}
                                      </div>
                                      <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-3 mb-1 overflow-hidden">
                                          <p className="text-lg font-black text-stone-800 group-hover/item:text-emerald-700 transition-colors truncate">
                                            {item.matchedName}
                                          </p>
                                          {food.subIngredients && food.subIngredients.length > 0 && (
                                            <span className="shrink-0 px-2 py-0.5 bg-amber-50 text-amber-600 text-[9px] font-black rounded-full border border-amber-100 whitespace-nowrap">רכיב מורכב</span>
                                          )}
                                          {item.matchedName !== (food.nameHe || food.nameEn) && (
                                            <span className="text-[10px] font-bold text-emerald-500 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-100 shrink-0">
                                              כינוי מתאים
                                            </span>
                                          )}
                                          {food.source && (
                                            <span className={`px-2 py-0.5 rounded-lg text-[8px] font-black tracking-widest uppercase shrink-0 ${
                                              food.source === 'ISR' ? 'bg-blue-50 text-blue-600 border border-blue-100' : 'bg-amber-50 text-amber-600 border border-amber-100'
                                            }`}>
                                              {food.source}
                                            </span>
                                          )}
                                        </div>
                                        <div className="flex items-center gap-4">
                                          <p className="text-[10px] font-black text-stone-400 uppercase tracking-widest bg-stone-100 px-2 py-0.5 rounded-md">
                                            {getCategoryHebrew(food.category)}
                                          </p>
                                          {food.brand && (
                                            <div className="flex items-center gap-1.5 overflow-hidden">
                                              <div className="w-1 h-1 bg-stone-200 rounded-full shrink-0" />
                                              <span className="text-[10px] font-bold text-emerald-600/70 truncate">{food.brand}</span>
                                            </div>
                                          )}
                                          <div className="w-1 h-1 bg-stone-200 rounded-full shrink-0" />
                                          <span className="text-[10px] font-bold text-stone-300">{Math.round(food.nutrients?.find(n => n.code === 'energy_kcal')?.value || 0)} קק"ל</span>
                                        </div>
                                      </div>
                                    </button>
                                    <div className="flex items-center gap-1 opacity-0 group-hover/item:opacity-100 transition-all translate-x-4 group-hover/item:translate-x-0">
                                      <button
                                        onClick={(e) => { e.stopPropagation(); onViewFood(food); }}
                                        className="p-3.5 bg-white text-stone-400 hover:text-emerald-600 rounded-full border border-stone-100 shadow-sm hover:shadow-lg transition-all"
                                        title="פרטים נוספים"
                                      >
                                        <Eye className="w-5 h-5" />
                                      </button>
                                      <button
                                        onClick={() => addIngredient(food, item.matchedName)}
                                        className="p-4 bg-emerald-600 text-white rounded-full shadow-lg shadow-emerald-200 hover:bg-emerald-700 transition-all hover:scale-110 active:scale-95"
                                      >
                                        <Check className="w-5 h-5" />
                                      </button>
                                    </div>
                                  </motion.div>
                                );
                              } else {
                                const additive = item.data;
                                return (
                                  <motion.div 
                                    initial={{ opacity: 0, x: 20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    key={`search-additive-${additive.id || additive.e_number}-${idx}`} 
                                    className="group/item flex items-center gap-2"
                                  >
                                    <button
                                      onClick={() => addAdditive(additive)}
                                      className="flex-1 flex items-center gap-6 text-right px-6 py-4 bg-stone-50/50 hover:bg-stone-50 rounded-[2rem] transition-all border border-stone-100 hover:border-stone-200 group/btn"
                                    >
                                      <div className="w-14 h-14 bg-stone-900 text-white rounded-2xl flex items-center justify-center font-black text-xs shrink-0 shadow-lg">
                                        E{additive.e_number.replace('E', '')}
                                      </div>
                                      <div className="flex-1 min-w-0">
                                        <p className="text-lg font-black text-stone-800 transition-colors mb-0.5 truncate italic">
                                          {additive.name_he}
                                        </p>
                                        <p className="text-[10px] text-stone-400 font-bold uppercase tracking-widest">{additive.category_he}</p>
                                      </div>
                                    </button>
                                    <div className="flex items-center gap-1 opacity-0 group-hover/item:opacity-100 transition-all translate-x-4 group-hover/item:translate-x-0">
                                      <button
                                        onClick={() => addAdditive(additive)}
                                        className="p-4 bg-stone-900 text-white rounded-full shadow-lg shadow-stone-200 hover:bg-emerald-600 transition-all hover:scale-110 active:scale-95"
                                      >
                                        <Plus className="w-5 h-5" />
                                      </button>
                                    </div>
                                  </motion.div>
                                );
                              }
                            })}
                          </div>
                        ) : (
                          <div className="p-20 text-center">
                            <motion.div 
                              initial={{ scale: 0.5, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              className="w-28 h-28 bg-stone-50 rounded-[2.5rem] flex items-center justify-center mx-auto mb-8 border border-stone-100 shadow-inner group/empty"
                            >
                              <Search className="w-10 h-10 text-stone-200 group-hover/empty:scale-110 transition-transform" />
                            </motion.div>
                            <h4 className="text-xl font-black text-stone-900 mb-2">לא מצאנו את הרכיב</h4>
                            <p className="text-stone-400 font-bold mb-10 max-w-sm mx-auto text-sm">המאגר שלנו מכיל אלפי רכיבים, אבל אם זה חסר - פשוט צור אותו!</p>
                            <button 
                              onClick={() => onAddNewIngredient(searchTerm)}
                              className="bg-emerald-600 text-white px-10 py-5 rounded-[2rem] font-black hover:bg-emerald-700 transition-all shadow-xl shadow-emerald-200 flex items-center gap-3 mx-auto active:scale-95 group/add"
                            >
                              <PlusSquare className="w-6 h-6 group-hover/add:rotate-90 transition-transform" />
                              יצירת רכיב חדש במערכת
                            </button>
                          </div>
                        )}
                      </div>
                      
                      {filteredItems.length > 0 && (
                        <div className="px-10 py-4 bg-white/50 backdrop-blur-sm border-t border-stone-50 flex items-center justify-between">
                          <p className="text-[10px] text-stone-300 font-black uppercase tracking-[0.2em]">Scroll for more items</p>
                          <div className="flex gap-1">
                            <div className="w-8 h-1 bg-emerald-100 rounded-full" />
                            <div className="w-4 h-1 bg-stone-100 rounded-full" />
                            <div className="w-2 h-1 bg-stone-100 rounded-full" />
                          </div>
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>

          <div className="h-px bg-stone-100 mb-12" />

          {/* Combined Content Area */}
          <div className="grid grid-cols-1 gap-12 w-full">
            {/* Ingredients List */}
            <div className={`space-y-6 w-full transition-all duration-300 ${isIngredientsExpanded ? 'fixed inset-0 z-[60] bg-stone-50/98 backdrop-blur-2xl p-6 md:p-16 overflow-auto scrollbar-hide' : ''}`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-2">
                <div className="space-y-1">
                  <h3 className="text-2xl font-black text-stone-900 tracking-tight flex items-center gap-3">
                    רשימת רכיבי המתכון
                    <span className="text-xs font-black bg-stone-100 text-stone-500 px-3 py-1 rounded-full">
                      {selectedIngredients.length} רכיבים
                    </span>
                  </h3>
                  <p className="text-stone-400 text-xs font-bold uppercase tracking-widest">סדר הרכיבים משפיע על תקינות התווית</p>
                </div>
                
                <div className="flex items-center gap-4">
                  <div className="flex bg-stone-100 p-1 rounded-2xl border border-stone-200">
                    <button
                      onClick={() => setIngredientsViewMode('table')}
                      className={`p-2 rounded-xl transition-all ${ingredientsViewMode === 'table' ? 'bg-white text-emerald-600 shadow-sm' : 'text-stone-400 hover:text-stone-600'}`}
                      title="תצוגת טבלה"
                    >
                      <List className="w-5 h-5" />
                    </button>
                    <button
                      onClick={() => setIngredientsViewMode('cards')}
                      className={`p-2 rounded-xl transition-all ${ingredientsViewMode === 'cards' ? 'bg-white text-emerald-600 shadow-sm' : 'text-stone-400 hover:text-stone-600'}`}
                      title="תצוגת כרטיסים"
                    >
                      <LayoutGrid className="w-5 h-5" />
                    </button>
                    <button
                      onClick={() => setIsIngredientsExpanded(!isIngredientsExpanded)}
                      className={`p-2 rounded-xl transition-all ${isIngredientsExpanded ? 'bg-emerald-600 text-white shadow-sm' : 'text-stone-400 hover:text-stone-600 hover:bg-stone-200'}`}
                      title={isIngredientsExpanded ? "מזער טבלה" : "הגדל טבלה למסך מלא"}
                    >
                      {isIngredientsExpanded ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
                    </button>
                  </div>

                  {selectedIngredients.length > 1 && (
                    <button
                      onClick={autoSortIngredients}
                      className={`flex items-center gap-2 px-6 py-3 rounded-2xl text-xs font-black transition-all border-2 ${
                        isOrderCorrect 
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-100 hover:bg-emerald-100' 
                          : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100 animate-pulse'
                      }`}
                    >
                      <ArrowUpDown className="w-4 h-4" />
                      {isOrderCorrect ? 'מיון תקין' : 'מיון אוטומטי (סדר יורד)'}
                    </button>
                  )}
                </div>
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
                    <h4 className="text-xl font-black text-stone-400 mb-2">אין רכיבים במתכון</h4>
                    <p className="text-stone-300 text-sm font-medium">התחל להוסיף רכיבים על ידי חיפוש במאגר מעל</p>
                  </motion.div>
                ) : ingredientsViewMode === 'table' ? (
                  <motion.div 
                    key="table"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="bg-white rounded-[2.5rem] border border-stone-200 overflow-hidden shadow-sm font-sans w-full"
                  >
                    <div className={`overflow-x-auto overflow-y-auto ${isIngredientsExpanded ? 'max-h-[85vh]' : 'max-h-[70vh]'} no-scrollbar w-full relative`}>
                      <table className="w-full text-right border-separate border-spacing-0 min-w-[900px] lg:min-w-[1100px]" dir="rtl">
                        <thead className="relative z-20">
                          <tr className="bg-stone-50 border-b border-stone-100">
                            <th className="sticky top-0 z-30 bg-stone-50 p-3 md:p-4 text-[9px] md:text-[10px] font-black text-stone-400 uppercase tracking-widest text-center w-16 border-b border-stone-100">סדר</th>
                            <th className="sticky top-0 z-30 bg-stone-50 p-3 md:p-4 text-[9px] md:text-[10px] font-black text-stone-400 uppercase tracking-widest text-right border-b border-stone-100">רכיב</th>
                            <th className="sticky top-0 z-30 bg-stone-50 p-3 md:p-4 text-[9px] md:text-[10px] font-black text-stone-400 uppercase tracking-widest text-center w-32 border-b border-stone-100">משקל (גרם)</th>
                            {MANDATORY_NUTRIENTS.map(n => (
                              <th key={`header-${n.id}`} className="sticky top-0 z-30 p-3 md:p-4 text-[9px] md:text-[10px] font-black text-emerald-600 uppercase tracking-widest text-center bg-emerald-50 border-b border-stone-100 group/th relative">
                                <div className="flex flex-col items-center gap-1">
                                  <span>{n.labelHe} {n.id !== 'water_g' && <span className="text-[8px] text-emerald-400 font-bold">(חובה)</span>}</span>
                                  <span className="text-[7px] md:text-[8px] opacity-70">({n.unitHe})</span>
                                </div>
                              </th>
                            ))}
                            <th className="sticky top-0 z-30 bg-stone-50 p-3 md:p-4 text-[9px] md:text-[10px] font-black text-stone-400 uppercase tracking-widest text-center w-20 border-b border-stone-100">QUID</th>
                            <th className="sticky top-0 z-30 bg-stone-50 p-3 md:p-4 text-[9px] md:text-[10px] font-black text-stone-400 uppercase tracking-widest text-center w-20 border-b border-stone-100">יופיע בתווית?</th>
                            <th className="sticky top-0 z-30 bg-stone-50 p-3 md:p-4 text-[9px] md:text-[10px] font-black text-stone-400 uppercase tracking-widest text-center w-20 border-b border-stone-100">פעולות</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedIngredients.map((ing, idx) => (
                            <tr key={ing.instanceId} className="group border-b border-stone-50 hover:bg-emerald-50/10 transition-colors">
                              <td className="p-3 md:p-4">
                                <div className="flex items-center justify-center gap-1">
                                  <div className="flex flex-col">
                                    <button
                                      onClick={() => moveIngredient(idx, 'up')}
                                      disabled={idx === 0}
                                      className="p-1 text-stone-300 hover:text-emerald-600 disabled:opacity-20 transition-colors"
                                    >
                                      <ChevronUp className="w-3 h-3 md:w-4 h-4" />
                                    </button>
                                    <button
                                      onClick={() => moveIngredient(idx, 'down')}
                                      disabled={idx === selectedIngredients.length - 1}
                                      className="p-1 text-stone-300 hover:text-emerald-600 disabled:opacity-20 transition-colors"
                                    >
                                      <ChevronDown className="w-3 h-3 md:w-4 h-4" />
                                    </button>
                                  </div>
                                  <span className="text-xs md:text-sm font-black text-stone-300">{idx + 1}</span>
                                </div>
                              </td>
                              <td className="p-3 md:p-4">
                                  <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                      <button
                                        onClick={() => {
                                          const food = foods.find(f => f.id === ing.foodId);
                                          if (food) onViewFood(food);
                                        }}
                                        className="text-right hover:text-emerald-700 transition-colors group/name"
                                      >
                                        <h4 className="text-xs md:text-sm font-black text-stone-900 group-hover/name:text-emerald-700 transition-colors border-b border-transparent hover:border-emerald-200">
                                          {ing.isAdditive ? (
                                            `${ing.technologicalRole} (${ing.nameHe.includes(' - ') ? ing.nameHe.split(' - ')[1] : ing.nameHe}${ing.eNumber ? ` ${ing.eNumber}` : ''})`
                                          ) : ing.nameHe}
                                        </h4>
                                      </button>
                                      {ing.subIngredients && ing.subIngredients.length > 0 && (
                                        <span className="text-[9px] px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-600 font-black flex items-center gap-1 border border-amber-100 shrink-0">
                                          <Layers className="w-2.5 h-2.5" />
                                          רכיב מורכב
                                        </span>
                                      )}
                                      <button
                                        onClick={() => toggleIngredientExpansion(idx)}
                                        className="text-stone-300 hover:text-emerald-600 transition-colors"
                                      >
                                        <Info className="w-3 h-3 md:w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                    <AnimatePresence mode="popout">
                                      {expandedIngredientIndices.includes(idx) && ing.subIngredients && ing.subIngredients.length > 0 && (
                                        <div className="flex flex-wrap gap-1 mt-2">
                                          {ing.subIngredients.map((sub, sIdx) => (
                                            <span key={`sub-${ing.instanceId}-${sIdx}`} className="text-[7px] md:text-[8px] font-bold bg-stone-100 text-stone-500 px-1 py-0.5 rounded-md">
                                              {sub.nameHe} {sub.QUIDString}
                                            </span>
                                          ))}
                                        </div>
                                      )}
                                    </AnimatePresence>
                                </div>
                              </td>
                              <td className="p-3 md:p-4">
                                <div className="flex items-center justify-center gap-1 md:gap-2">
                                  <button 
                                    onClick={() => updateIngredientWeight(idx, Math.max(0, (ing.weight || 0) - 10))}
                                    className="w-6 h-6 md:w-8 h-8 bg-stone-50 text-stone-400 hover:text-emerald-600 rounded-lg transition-all font-black text-xs"
                                  >
                                    -
                                  </button>
                                  <input 
                                    type="number" 
                                    value={ing.weight || ''}
                                    onChange={(e) => updateIngredientWeight(idx, Number(e.target.value))}
                                    className="w-12 md:w-16 bg-transparent text-center text-xs md:text-sm font-black text-stone-900 outline-none"
                                  />
                                  <button 
                                    onClick={() => updateIngredientWeight(idx, (ing.weight || 0) + 10)}
                                    className="w-6 h-6 md:w-8 h-8 bg-stone-50 text-stone-400 hover:text-emerald-600 rounded-lg transition-all font-black text-xs"
                                  >
                                    +
                                  </button>
                                </div>
                              </td>
                              {MANDATORY_NUTRIENTS.map(n => {
                                const nutrient = ing.nutrients.find(nut => nut.code === n.id);
                                const valPer100 = nutrient ? nutrient.value : undefined;
                                const totalVal = valPer100 !== undefined ? (valPer100 * ing.weight / 100) : undefined;
                                
                                return (
                                  <td key={`cell-${ing.instanceId}-${n.id}`} className="p-3 md:p-4 text-center border-x border-stone-50/50">
                                    <div className="space-y-0.5">
                                      {n.id === 'energy_kcal' ? (
                                        <div className="flex flex-col items-center">
                                          <div className="flex flex-col text-center">
                                            <span className="text-[7px] md:text-[8px] font-black text-stone-400 uppercase leading-none mb-0.5">סה"כ במנה:</span>
                                            <p className="text-xs md:text-sm font-black text-stone-800">
                                              {totalVal !== undefined ? formatNutrientValue(totalVal) : '-'}
                                            </p>
                                          </div>
                                          <p 
                                            className="text-[8px] md:text-[10px] font-black text-emerald-600 bg-emerald-50 px-1 py-0.5 rounded-md mt-0.5 shadow-sm border border-emerald-100 cursor-help"
                                            title={getCalorieBreakdown(ing.nutrients, ing.weight).result}
                                          >
                                            {getCalorieBreakdown(ing.nutrients, ing.weight).formulatedTotal} (מחושב)
                                          </p>
                                          <div className="mt-1.5 flex flex-col items-center">
                                            <span className="text-[7px] md:text-[8px] font-bold text-stone-400 mb-0.5">ל-100 גרם:</span>
                                            {nutrient ? (
                                              <input 
                                                type="number"
                                                value={valPer100 !== undefined ? Number(valPer100.toFixed(2)) : ''}
                                                onChange={(e) => updateIngredientNutrient(idx, n.id, Number(e.target.value))}
                                                className="w-12 md:w-16 bg-stone-50 border border-transparent hover:border-stone-200 focus:border-emerald-500 focus:bg-white rounded px-1 text-[9px] md:text-[11px] font-black text-stone-700 text-center outline-none transition-all"
                                                placeholder="0"
                                              />
                                            ) : (
                                              <p className="text-[8px] md:text-[9px] text-stone-500 italic">
                                                {valPer100 !== undefined ? formatNutrientValue(valPer100) : '-'}
                                              </p>
                                            )}
                                          </div>
                                        </div>
                                      ) : (
                                        <div className="flex flex-col items-center">
                                          <div className="flex flex-col text-center">
                                            <span className="text-[7px] md:text-[8px] font-black text-stone-400 uppercase leading-none mb-0.5">סה"כ במנה:</span>
                                            <p className="text-xs md:text-sm font-black text-stone-800">
                                              {totalVal !== undefined ? formatNutrientValue(totalVal) : '-'}
                                            </p>
                                          </div>
                                          <div className="mt-1.5 flex flex-col items-center">
                                            <span className="text-[7px] md:text-[8px] font-bold text-stone-400 mb-0.5">ל-100 גרם:</span>
                                            {nutrient ? (
                                              <input 
                                                type="number"
                                                value={valPer100 !== undefined ? Number(valPer100.toFixed(2)) : ''}
                                                onChange={(e) => updateIngredientNutrient(idx, n.id, Number(e.target.value))}
                                                className="w-12 md:w-16 bg-stone-50 border border-transparent hover:border-stone-200 focus:border-emerald-500 focus:bg-white rounded px-1 text-[9px] md:text-[11px] font-black text-stone-700 text-center outline-none transition-all"
                                                placeholder="0"
                                              />
                                            ) : (
                                              <p className="text-[8px] md:text-[9px] text-stone-500 italic">
                                                {valPer100 !== undefined ? formatNutrientValue(valPer100) : '-'}
                                              </p>
                                            )}
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  </td>
                                );
                              })}
                              <td className="p-3 md:p-4 text-center">
                                {(netWeight || totalWeight) > 0 && (
                                  <span className={`px-1.5 py-0.5 rounded-lg text-[8px] md:text-[10px] font-black ${isIngredientInProductName(ing.nameHe) ? 'bg-amber-50 text-amber-600 border border-amber-100' : 'text-stone-400 bg-stone-50'}`}>
                                    {Math.round((ing.weight / (netWeight || totalWeight)) * 100)}%
                                  </span>
                                )}
                              </td>
                              <td className="p-3 md:p-4 text-center">
                                <button
                                  onClick={() => updateIngredientShowOnLabel(idx, !ing.showOnLabel)}
                                  className={`p-2 rounded-lg transition-all ${
                                    ing.showOnLabel === false 
                                      ? 'bg-red-50 text-red-500' 
                                      : 'bg-emerald-50 text-emerald-600'
                                  }`}
                                  title={ing.showOnLabel === false ? 'לא יופיע בתווית' : 'יופיע בתווית'}
                                >
                                  {ing.showOnLabel === false ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                              </td>
                              <td className="p-3 md:p-4">
                                <div className="flex justify-center">
                                  <button 
                                    onClick={() => removeIngredient(idx)}
                                    className="p-1.5 md:p-2 text-stone-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 md:w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="bg-stone-50/80 font-black">
                          {/* Row 1: Absolute Totals */}
                          <tr className="border-b border-stone-200">
                            <td colSpan={2} className="p-4 md:p-6 text-left text-stone-500 uppercase tracking-widest text-[9px] md:text-[10px]">סה"כ ערכים במתכון:</td>
                            <td className="p-4 md:p-6 text-center text-lg md:text-xl text-emerald-600 border-x border-stone-200/30">{Math.round(totalWeight)} ג'</td>
                            {MANDATORY_NUTRIENTS.map(n => {
                              const total = selectedIngredients.reduce((sum, ing) => {
                                const nutrient = ing.nutrients.find(nut => nut.code === n.id);
                                return sum + (nutrient ? nutrient.value * ing.weight / 100 : 0);
                              }, 0);
                              return (
                                <td key={`total-${n.id}`} className="p-4 md:p-6 text-center text-xs md:text-sm text-stone-900 border-x border-stone-200/30">
                                  <div className="flex flex-col items-center gap-1">
                                    <span>{(total > 0 || (n.id === 'energy_kcal' && calculateSummaryCustomCalories() > 0)) ? formatNutrientValue(total) : '-'}</span>
                                    {n.id === 'energy_kcal' && (
                                      <span className="text-[8px] md:text-[10px] bg-emerald-100 text-emerald-800 px-1 py-0.5 rounded-md" title="ערך מחושב לפי נוסחה (חלבון, שומן, פחמימה)">
                                        {Math.round(calculateSummaryCustomCalories())} (מחושב)
                                      </span>
                                    )}
                                  </div>
                                </td>
                              );
                            })}
                            <td colSpan={3}></td>
                          </tr>

                          {/* Row 2: Per 100g (Raw) */}
                          <tr className="bg-white/50 border-b border-stone-200">
                            <td colSpan={2} className="p-3 md:p-4 text-left text-stone-400 text-[8px] md:text-[10px] uppercase font-bold tracking-tight">סה"כ ל-100 גרם (תערובת רכיבים גולמית):</td>
                            <td className="p-3 md:p-4 text-center text-xs md:text-sm text-stone-400 border-x border-stone-200/30 italic">100 ג'</td>
                            {MANDATORY_NUTRIENTS.map(n => {
                              const total = selectedIngredients.reduce((sum, ing) => {
                                const nutrient = ing.nutrients.find(nut => nut.code === n.id);
                                return sum + (nutrient ? nutrient.value * ing.weight / 100 : 0);
                              }, 0);
                              const per100Raw = totalWeight > 0 ? (total * 100 / totalWeight) : 0;
                              return (
                                <td key={`raw-100-${n.id}`} className="p-3 md:p-4 text-center text-[10px] md:text-xs text-stone-500 border-x border-stone-200/20 italic">
                                  {per100Raw > 0 ? formatNutrientValue(per100Raw) : '-'}
                                </td>
                              );
                            })}
                            <td colSpan={3}></td>
                          </tr>

                          {/* Row 3: Per 100g (Final) */}
                          <tr className="bg-emerald-50/40 text-emerald-900 shadow-inner">
                            <td colSpan={2} className="p-4 md:p-6 text-left text-[9px] md:text-[10px] uppercase font-black tracking-widest text-emerald-800">סה"כ ל-100 גרם (מוצר סופי - לאחר איבוד משקל):</td>
                            <td className="p-4 md:p-6 text-center text-xs md:text-sm text-emerald-700 border-x border-emerald-100 font-black italic">100 ג'</td>
                            {MANDATORY_NUTRIENTS.map(n => {
                              const total = selectedIngredients.reduce((sum, ing) => {
                                const nutrient = ing.nutrients.find(nut => nut.code === n.id);
                                if (!nutrient) return sum;
                                let val = nutrient.value * ing.weight / 100;
                                return sum + val;
                              }, 0);

                              let finalTotal = total;
                              if (n.id === 'water_g') {
                                const weightLost = totalWeight - (netWeight || totalWeight);
                                finalTotal = Math.max(0, total - weightLost);
                              }

                              const per100Final = (netWeight || totalWeight) > 0 ? (finalTotal * 100 / (netWeight || totalWeight)) : 0;
                              
                              return (
                                <td key={`final-100-${n.id}`} className="p-4 md:p-6 text-center text-xs md:text-sm font-black border-x border-emerald-100">
                                  <div className="flex flex-col items-center gap-1">
                                    <span>{(per100Final > 0 || (n.id === 'energy_kcal' && calculateSummaryCustomCalories() > 0)) ? formatNutrientValue(per100Final) : '-'}</span>
                                    {n.id === 'energy_kcal' && (
                                      <span className="text-[8px] md:text-[10px] text-emerald-600 bg-white/60 px-1 py-0.5 rounded-md border border-emerald-100" title="ערך מחושב לפי נוסחה למוצר סופי">
                                        {Math.round(calculateSummaryCustomCalories() * 100 / (netWeight || totalWeight))} (מחושב)
                                      </span>
                                    )}
                                  </div>
                                </td>
                              );
                            })}
                            <td colSpan={3}></td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div 
                    key="cards"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
                  >
                    {selectedIngredients.map((ing, idx) => (
                      <div key={ing.instanceId} className="bg-white rounded-[2rem] border border-stone-200 p-6 shadow-sm hover:shadow-md transition-all group relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-1 bg-emerald-500 h-full opacity-0 group-hover:opacity-100 transition-opacity" />
                        
                        <div className="flex justify-between items-start mb-4">
                          <div className="flex items-center gap-3">
                            <span className="w-8 h-8 bg-stone-100 rounded-lg flex items-center justify-center text-xs font-black text-stone-400">{idx + 1}</span>
                            <div>
                              <div className="flex items-center gap-2">
                                <h5 className="font-black text-stone-900 group-hover:text-emerald-700 transition-colors leading-tight">
                                  {ing.isAdditive ? (
                                    `${ing.technologicalRole} (${ing.nameHe.includes(' - ') ? ing.nameHe.split(' - ')[1] : ing.nameHe}${ing.eNumber ? ` ${ing.eNumber}` : ''})`
                                  ) : ing.nameHe}
                                </h5>
                                {ing.subIngredients && ing.subIngredients.length > 0 && (
                                  <div className="bg-amber-50 text-amber-600 p-1 rounded-md shrink-0" title="רכיב מורכב">
                                    <Layers className="w-3 h-3" />
                                  </div>
                                )}
                              </div>
                              <p className="text-[10px] text-stone-400 font-bold uppercase mt-0.5 tracking-widest">{ing.brand || 'חלבון/שומן'}</p>
                            </div>
                          </div>
                          <div className="flex gap-1">
                            <button
                              onClick={() => moveIngredient(idx, 'up')}
                              disabled={idx === 0}
                              className="p-1.5 text-stone-300 hover:text-emerald-600 disabled:opacity-20 transition-colors"
                            >
                              <ChevronUp className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => moveIngredient(idx, 'down')}
                              disabled={idx === selectedIngredients.length - 1}
                              className="p-1.5 text-stone-300 hover:text-emerald-600 disabled:opacity-20 transition-colors"
                            >
                              <ChevronDown className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="space-y-4">
                          <div className="bg-stone-50 rounded-xl p-4 flex items-center justify-between border border-stone-100">
                            <span className="text-[10px] font-black text-stone-400 uppercase">משקל:</span>
                            <div className="flex items-center gap-2">
                              <input 
                                type="number" 
                                value={ing.weight || ''}
                                onChange={(e) => updateIngredientWeight(idx, Number(e.target.value))}
                                className="w-20 px-2 py-1 bg-white border border-stone-200 rounded-lg text-center font-black text-stone-900 outline-none focus:ring-2 focus:ring-emerald-500"
                              />
                              <span className="text-xs font-bold text-stone-500">ג'</span>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            {MANDATORY_NUTRIENTS.slice(0, 4).map(n => {
                              const amount = ing.nutrients?.find(nut => nut.code === n.id)?.value || 0;
                              const val = (amount * (ing.weight || 100)) / 100;
                              return (
                                <div key={n.id} className="bg-emerald-50/50 p-2 rounded-lg border border-emerald-100/50 flex flex-col items-center">
                                  <span className="text-[8px] font-black text-emerald-600 uppercase tracking-tighter">{n.labelHe}</span>
                                  <span className="text-xs font-black text-emerald-900">{formatNutrientValue(val)}</span>
                                </div>
                              );
                            })}
                          </div>

                          <div className="flex items-center justify-between pt-4 border-t border-stone-100">
                             <div className="flex items-center gap-2">
                               <button
                                 onClick={() => updateIngredientShowOnLabel(idx, !ing.showOnLabel)}
                                 className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-[10px] font-black transition-all ${
                                   ing.showOnLabel === false 
                                     ? 'bg-red-50 text-red-600' 
                                     : 'bg-emerald-50 text-emerald-600'
                                 }`}
                               >
                                 {ing.showOnLabel === false ? (
                                   <>
                                     <EyeOff className="w-3.5 h-3.5" />
                                     מוסתר מהתווית
                                   </>
                                 ) : (
                                   <>
                                     <Eye className="w-3.5 h-3.5" />
                                     מוצג בתווית
                                   </>
                                 )}
                               </button>
                               <span className="text-[10px] font-black text-stone-400 uppercase">QUID:</span>
                               <span className="text-xs font-black text-stone-900">{((ing.weight || 0) / totalWeight * 100).toFixed(1)}%</span>
                             </div>
                             <button 
                               onClick={() => removeIngredient(ing.instanceId)}
                               className="p-2 text-stone-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                             >
                               <Trash2 className="w-4 h-4" />
                             </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Nutrients Summary - Detailed Comparison */}
          {selectedIngredients.length > 0 && (
            <div className="bg-emerald-50 rounded-3xl p-6 border border-emerald-100 mb-8">
              <button 
                onClick={() => setShowNutrientsSummary(!showNutrientsSummary)}
                className="w-full flex justify-between items-center text-emerald-900 font-bold"
              >
                <div className="flex items-center gap-2">
                  <Calculator className="w-6 h-6" />
                  <span>סיכום ערכים תזונתיים למתכון (לפני ואחרי איבוד מים)</span>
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
                        {ALL_NUTRIENTS.filter(n => {
                          const totalInRecipe = nutrientsSummary[n.id] || 0;
                          const hasCalculatedCalories = n.id === 'energy_kcal' && calculateFormulatedTotal(nutrientsSummary) > 0;
                          return totalInRecipe > 0 || n.id === 'water_g' || hasCalculatedCalories;
                        }).map(nutrient => {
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
                                      <div className={`text-[10px] font-black px-2 py-1 rounded-lg border ${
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
                                  <div className="mt-2 p-2 bg-emerald-50 rounded-lg border border-emerald-100 flex flex-col gap-1 shadow-inner">
                                    <p className="text-[9px] text-emerald-700 font-bold uppercase border-b border-emerald-100 pb-1 mb-1">
                                      אנרגיה מחושבת (נוסחה)
                                    </p>
                                    <div className="flex items-center justify-between">
                                      <div className="space-y-0.5">
                                        <div className="flex items-center gap-1.5 grayscale opacity-50">
                                          <span className="w-1.5 h-1.5 rounded-full bg-stone-300"></span>
                                          <span className="text-[9px] text-stone-500 line-through">
                                            {Math.round(calculateFormulatedTotal(nutrientsSummary) * 100 / totalWeight)}
                                          </span>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                          <span className="text-xs font-black text-emerald-800">
                                            {Math.round(calculateFormulatedTotal(nutrientsSummary) * 100 / (netWeight || totalWeight))} (מחושב)
                                          </span>
                                        </div>
                                      </div>
                                      <div className="flex flex-col items-end">
                                        <span className="text-[8px] opacity-60 font-black text-emerald-600 mb-0.5">קק"ל ל-100ג</span>
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    
                    {totalWeight > 0 && netWeight && netWeight < totalWeight && (
                      <div className="mt-6">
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

                                        <div>
                                          <p className="font-bold text-stone-800">5. חישוב אנרגיה (קלוריות) - שתי שיטות:</p>
                                          <ul className="list-disc list-inside space-y-1 mt-1 font-bold text-emerald-800">
                                            <li>קלוריות מוצהרות: סיכום הערכים שהוזנו על ידי ספקי חומרי הגלם.</li>
                                            <li>קלוריות מחושבות: חישוב מחדש של האנרגיה מבוסס על אבות המזון (חלבון, פחמימות, שומן וכו') לאחר שינוי הריכוז שלהם עקב איבוד המים.</li>
                                          </ul>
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
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* Personal Serving Calculation & Label Generator Section */}
          {selectedIngredients.length > 0 ? (
            <div className="bg-white rounded-[2rem] p-8 border border-stone-200 shadow-sm mb-8">
              <div className="flex items-center gap-4 mb-8">
                <div className="w-12 h-12 bg-emerald-600 rounded-2xl flex items-center justify-center text-white shadow-lg">
                  <Calculator className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-lg font-black text-stone-900 tracking-tight">חישוב לפי מנה ודילול תווית</h4>
                  <p className="text-[10px] text-stone-400 font-bold uppercase tracking-widest">בחירת גודל מנה וסימון ערכים לתווית</p>
                </div>
              </div>

              <div className="p-6 bg-emerald-50/50 rounded-2xl border border-emerald-100">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 mb-8">
                  <div className="space-y-1">
                    <p className="text-sm font-black text-emerald-900">הגדרת גודל מנה לחישוב:</p>
                    <p className="text-[10px] text-emerald-700 font-bold">הזן משקל מנה לקבלת הערכים המושלמים להדפסה</p>
                    {currentServingInput > 0 && netWeight > 0 && (
                      <div className="mt-4 p-4 bg-emerald-100/50 rounded-2xl border-2 border-emerald-200 shadow-sm flex items-center justify-between">
                        <div>
                          <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">מנות במתכון (מחושב)</p>
                          <p className="text-xs text-emerald-700 font-bold">לפי נטו של {Math.round(netWeight)} גרם</p>
                        </div>
                        <div className="text-right">
                          <span className="text-3xl font-black text-emerald-900 leading-none">
                            {Math.round((netWeight / currentServingInput) * 10) / 10}
                          </span>
                          <span className="text-[10px] font-black text-emerald-600 block">מנות</span>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-3 bg-white p-2 rounded-xl border border-emerald-200 shadow-sm">
                    <span className="text-xs font-black text-emerald-800">גודל מנה:</span>
                    <input 
                      type="number" 
                      value={currentServingInput || ''}
                      onChange={(e) => setCurrentServingInput(Number(e.target.value))}
                      className="w-24 px-3 py-2 bg-emerald-50 border border-emerald-100 rounded-lg text-center text-lg font-black text-emerald-900 outline-none focus:ring-2 focus:ring-emerald-500"
                      placeholder="0"
                    />
                    <span className="text-xs font-black text-emerald-800">גרם</span>
                    <button
                      onClick={() => {
                        if (currentServingInput > 0 && !servingSizes.includes(currentServingInput) && servingSizes.length < 5) {
                          setServingSizes([...servingSizes, currentServingInput]);
                        }
                      }}
                      disabled={servingSizes.length >= 5 || currentServingInput <= 0 || servingSizes.includes(currentServingInput)}
                      className="w-10 h-10 flex items-center justify-center bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-30 transition-all shadow-md active:scale-95"
                      title="הוסף עמודה לתווית"
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {/* Serving sizes management list */}
                {servingSizes.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-6">
                    {servingSizes.map((size, idx) => (
                      <div 
                        key={`${size}-${idx}`} 
                        className="flex items-center gap-2 px-3 py-1.5 bg-white text-emerald-800 rounded-xl text-xs font-bold border border-emerald-200 shadow-sm animate-in fade-in slide-in-from-bottom-1"
                      >
                        <LayoutGrid className="w-3 h-3 text-emerald-400" />
                        <span>עמודה: {size} גרם</span>
                        <button 
                          onClick={() => {
                            if (size === 100) return;
                            setServingSizes(servingSizes.filter(s => s !== size));
                          }}
                          className={`w-5 h-5 flex items-center justify-center rounded-full transition-all ${size === 100 ? 'cursor-not-allowed opacity-20' : 'hover:bg-red-50 text-stone-300 hover:text-red-500'}`}
                          disabled={size === 100}
                          title={size === 100 ? "עמודת 100 גרם היא חובה" : "הסר מהתווית"}
                        >
                          {size === 100 ? <Lock className="w-2.5 h-2.5" /> : <X className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                
                {currentServingInput > 0 && (
                  <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
                    {ALL_NUTRIENTS.filter(n => (nutrientsSummary[n.id] !== undefined && nutrientsSummary[n.id] > 0) || n.id === 'water_g').map(nutrient => {
                      let amount = nutrientsSummary[nutrient.id] || 0;
                      if (nutrient.id === 'energy_kcal' && calorieCalculationMethod === 'formulated') {
                        amount = calculateSummaryCustomCalories();
                      }
                      if (nutrient.id === 'water_g') {
                        const weightLost = totalWeight - (netWeight || totalWeight);
                        amount = Math.max(0, amount - weightLost);
                      }
                      const valInServing = amount * currentServingInput / (netWeight || totalWeight);
                                
                      const labelName = LABEL_TO_CODE[nutrient.id];
                      const labelReq = labelName ? NUTRITION_LABELING_REQUIREMENTS.find(r => r.item_he === labelName) : null;
                      const isMandatory = labelReq ? isNutrientMandatory(labelReq) : false;
                      const isSelected = labelName ? manuallySelectedNutrients.has(labelName) : false;

                      return (
                        <div key={`summary-${nutrient.id}`} className={`bg-white/80 p-2 rounded-lg border transition-all ${isSelected ? 'border-emerald-300 shadow-sm' : 'border-emerald-100'}`}>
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
                          <div className="mt-1 flex flex-col">
                            <span className="text-sm font-black text-emerald-900 leading-none">
                              {formatNutrientValue(valInServing)}
                            </span>
                            <span className="text-[9px] text-emerald-600/60 font-bold mt-1 leading-none">
                              {nutrient.unitHe}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : null}

            {/* Nutritional Value Management (Formerly Allergens) Section */}
            <div className="bg-stone-50 rounded-3xl p-6 border border-stone-200 mb-8 overflow-hidden">
            <button 
              onClick={() => setShowAllergensSection(!showAllergensSection)}
              className="w-full flex items-center justify-between mb-2 group"
            >
              <div className="flex items-center gap-3">
                <div className="w-1.5 h-6 bg-red-500 rounded-full" />
                <h3 className="text-lg font-black text-stone-900">קביעת רשימת אלרגניים למתכון</h3>
                <span className="text-[10px] font-black bg-red-100 text-red-700 px-3 py-1 rounded-full whitespace-nowrap leading-tight">רגולציה - סימון מזון</span>
              </div>
              <div className="flex items-center gap-2 bg-stone-100 px-3 py-1.5 rounded-xl text-stone-500 group-hover:text-stone-900 transition-colors">
                <span className="text-xs font-bold">{showAllergensSection ? 'סגור' : 'פתח ניהול ערכים'}</span>
                {showAllergensSection ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </div>
            </button>

            <AnimatePresence>
              {showAllergensSection && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="pt-6 space-y-8">
                    <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between p-4 bg-white/50 rounded-2xl border border-stone-100">
                      <p className="text-xs text-stone-500 font-medium leading-relaxed max-w-lg">
                        ניהול הערכים התזונתיים והאלרגנים מאפשר לך לזהות באופן אוטומטי רכיבים המחייבים סימון לפי מילות מפתח והצהרות ספקים.
                      </p>
                      <div className="flex flex-wrap gap-2 shrink-0">
                         {(containsAllergens.length > 0 || mayContainAllergens.length > 0) && (
                           <button
                             onClick={() => {
                               setContainsAllergens([]);
                               setMayContainAllergens([]);
                             }}
                             className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 transition-all border border-red-100"
                           >
                             <Trash2 className="w-3.5 h-3.5" />
                             נקה הכל
                           </button>
                         )}
                        <button
                          onClick={analyzeAllergens}
                          disabled={isAllergenAnalysisLoading || selectedIngredients.length === 0}
                          className="flex items-center gap-2 px-4 py-2 bg-white text-stone-700 rounded-xl text-xs font-bold hover:bg-emerald-50 hover:text-emerald-700 border border-stone-200 hover:border-emerald-200 transition-all shadow-sm disabled:opacity-50"
                        >
                          {isAllergenAnalysisLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Calculator className="w-3.5 h-3.5" />}
                          זהה רכיבים ומילות מפתח
                        </button>
                        <button
                          onClick={analyzeAllergensWithAi}
                          disabled={isAiLoading || selectedIngredients.length === 0}
                          className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-all shadow-md disabled:opacity-50"
                        >
                          {isAiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                          ניתוח AI (תקן 1145)
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-6 pt-2">
                      {/* Contains Allergens List (Profile Style) */}
                      <div className="space-y-4">
                        <div className="flex items-center justify-between px-1">
                          <div className="flex items-center gap-2">
                            <AlertTriangle className="w-5 h-5 text-red-600" />
                            <h4 className="text-base font-black text-stone-800 uppercase tracking-widest">מכיל אלרגנים (סימון חובה)</h4>
                          </div>
                        </div>
                        <div className="bg-stone-50 rounded-[2rem] border border-stone-200 overflow-hidden divide-y divide-stone-100">
                          {allergens.map(allergen => {
                            const isSelected = containsAllergens.includes(allergen.id!);
                            const usage = allergenUsage[allergen.id!]?.contains;
                            const count = usage?.size || 0;
                            const aiSuggestion = aiSuggestions[allergen.id!]?.type === 'contains' ? aiSuggestions[allergen.id!] : null;
                            const info = allergenExplanations[allergen.id!];
                            
                            return (
                              <div 
                                key={`row-contains-${allergen.id}`} 
                                className={`group flex items-center justify-between p-4 transition-all hover:bg-white ${isSelected ? 'bg-red-50/30' : ''}`}
                              >
                                <div className="flex items-center gap-4">
                                  <button
                                    onClick={() => {
                                      const next = [...containsAllergens];
                                      if (isSelected) {
                                        next.splice(next.indexOf(allergen.id!), 1);
                                      } else {
                                        next.push(allergen.id!);
                                        setMayContainAllergens(prev => prev.filter(id => id !== allergen.id));
                                      }
                                      setContainsAllergens(next);
                                    }}
                                    className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all ${
                                      isSelected ? 'bg-red-600 border-red-600 text-white' : 'bg-white border-stone-200 group-hover:border-stone-400'
                                    }`}
                                  >
                                    {isSelected && <CheckCircle2 className="w-4 h-4" />}
                                  </button>
                                  <div className="flex flex-col">
                                    <span className={`text-sm font-black ${isSelected ? 'text-red-700' : 'text-stone-700'}`}>{allergen.name_he}</span>
                                    <span className="text-[10px] text-stone-400 font-bold uppercase tracking-widest">{allergen.name_en}</span>
                                  </div>
                                </div>

                                <div className="flex items-center gap-6">
                                  {/* Source Details */}
                                  <div className="hidden sm:flex items-center gap-4">
                                    {count > 0 && (
                                      <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-xl border border-stone-100 shadow-sm">
                                        <Database className="w-3 h-3 text-stone-400" />
                                        <span className="text-[10px] font-bold text-stone-600 leading-tight">
                                          זוהה ב-{count} רכיבים
                                        </span>
                                        <div className="relative group/tooltip">
                                          <Info className="w-3 h-3 text-stone-300 cursor-help" />
                                          <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 w-48 p-2 bg-stone-900 text-white text-[9px] rounded-lg opacity-0 group-hover/tooltip:opacity-100 transition-opacity pointer-events-none z-50 text-right">
                                            {Array.from(usage!).join(', ')}
                                            <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-stone-900" />
                                          </div>
                                        </div>
                                      </div>
                                    )}

                                    {aiSuggestion && (
                                      <div className="flex items-center gap-1.5 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-100">
                                        <Sparkles className="w-3 h-3 text-emerald-500" />
                                        <div className="flex flex-col">
                                          <span className="text-[10px] font-black text-emerald-700 leading-tight">המלצת AI</span>
                                          <span className="text-[9px] text-emerald-600/80 font-medium truncate max-w-[120px]">{aiSuggestion.explanation}</span>
                                        </div>
                                      </div>
                                    )}
                                  </div>

                                  <div className="flex gap-2">
                                     {isSelected && !usage?.size && !aiSuggestion && (
                                       <span className="text-[10px] text-stone-400 italic">סימון ידני</span>
                                     )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* May Contain Allergens List */}
                      <div className="space-y-4">
                        <div className="flex items-center justify-between px-1">
                          <div className="flex items-center gap-2">
                            <AlertCircle className="w-5 h-5 text-amber-600" />
                            <h4 className="text-base font-black text-stone-800 uppercase tracking-widest">עלול להכיל (הצהרת ספק / סביבה)</h4>
                          </div>
                        </div>
                        <div className="bg-stone-50 rounded-[2rem] border border-stone-200 overflow-hidden divide-y divide-stone-100">
                          {allergens.map(allergen => {
                            const isSelected = mayContainAllergens.includes(allergen.id!);
                            const usage = allergenUsage[allergen.id!]?.mayContain;
                            const count = usage?.size || 0;
                            const aiSuggestion = aiSuggestions[allergen.id!]?.type === 'may_contain' ? aiSuggestions[allergen.id!] : null;
                            const isContained = containsAllergens.includes(allergen.id!);
                            
                            return (
                              <div 
                                key={`row-may-containing-${allergen.id}`} 
                                className={`group flex items-center justify-between p-4 transition-all hover:bg-white ${isSelected ? 'bg-amber-50/30' : ''} ${isContained ? 'opacity-40 grayscale' : ''}`}
                              >
                                <div className="flex items-center gap-4">
                                  <button
                                    disabled={isContained}
                                    onClick={() => {
                                      const next = [...mayContainAllergens];
                                      if (isSelected) {
                                        next.splice(next.indexOf(allergen.id!), 1);
                                      } else {
                                        next.push(allergen.id!);
                                        setMayContainAllergens(prev => prev.filter(id => id !== allergen.id));
                                      }
                                      setMayContainAllergens(next);
                                    }}
                                    className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all ${
                                      isSelected ? 'bg-amber-500 border-amber-500 text-white' : 'bg-white border-stone-200 group-hover:border-stone-400'
                                    } ${isContained ? 'cursor-not-allowed' : ''}`}
                                  >
                                    {isSelected && <CheckCircle2 className="w-4 h-4" />}
                                  </button>
                                  <div className="flex flex-col">
                                    <span className={`text-sm font-black ${isSelected ? 'text-amber-700' : 'text-stone-700'}`}>{allergen.name_he}</span>
                                    <span className="text-[10px] text-stone-400 font-bold uppercase tracking-widest">{allergen.name_en}</span>
                                  </div>
                                </div>

                                <div className="flex items-center gap-6">
                                  <div className="hidden sm:flex items-center gap-4">
                                    {count > 0 && (
                                      <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-xl border border-stone-100 shadow-sm">
                                        <AlertCircle className="w-3 h-3 text-amber-500" />
                                        <span className="text-[10px] font-bold text-stone-600 leading-tight">הצהרת ספק ב-{count} רכיבים</span>
                                        <div className="relative group/tooltip">
                                           <Info className="w-3 h-3 text-stone-300 cursor-help" />
                                           <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 w-48 p-2 bg-stone-900 text-white text-[9px] rounded-lg opacity-0 group-hover/tooltip:opacity-100 transition-opacity pointer-events-none z-50 text-right">
                                             {Array.from(usage!).join(', ')}
                                             <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-stone-900" />
                                           </div>
                                        </div>
                                      </div>
                                    )}

                                    {aiSuggestion && (
                                      <div className="flex items-center gap-1.5 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-100">
                                        <Sparkles className="w-3 h-3 text-emerald-500" />
                                        <div className="flex flex-col">
                                          <span className="text-[10px] font-black text-emerald-700 leading-tight">המלצת AI</span>
                                          <span className="text-[9px] text-emerald-600/80 font-medium truncate max-w-[120px]">{aiSuggestion.explanation}</span>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                    
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Declarations Management Section */}
          <div className="bg-stone-50 rounded-3xl p-6 border border-stone-200 mb-8 overflow-hidden">
            <button 
              onClick={() => setShowDeclarationsSection(!showDeclarationsSection)}
              className="w-full flex items-center justify-between mb-2 group"
            >
              <div className="flex items-center gap-3">
                <div className="w-1.5 h-6 bg-blue-500 rounded-full" />
                <h3 className="text-lg font-black text-stone-900">קביעת הצהרות למתכון</h3>
                <span className="text-[10px] font-black bg-blue-100 text-blue-700 px-3 py-1 rounded-full whitespace-nowrap leading-tight">רגולציה - הצהרות וסימונים</span>
              </div>
              <div className="flex items-center gap-2 bg-stone-100 px-3 py-1.5 rounded-xl text-stone-500 group-hover:text-stone-900 transition-colors">
                <span className="text-xs font-bold">{showDeclarationsSection ? 'סגור' : 'פתח ניהול הצהרות'}</span>
                {showDeclarationsSection ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </div>
            </button>

            <AnimatePresence>
              {showDeclarationsSection && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="pt-6 space-y-6">
                     <div className="flex items-center justify-between">
                       <p className="text-sm text-stone-500 font-medium">בחר הצהרות בריאותיות או סימונים להצגה על התווית</p>
                       <div className="flex items-center gap-3">
                         {selectedDeclarations.length > 0 && (
                           <button
                             onClick={() => setSelectedDeclarations([])}
                             className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 transition-all border border-red-100"
                           >
                             <Trash2 className="w-3.5 h-3.5" />
                             נקה הכל
                           </button>
                         )}
                         <button
                           onClick={analyzeDeclarationsWithAi}
                           disabled={isDeclarationAiLoading || selectedIngredients.length === 0}
                           className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-lg ${
                             isDeclarationAiLoading ? 'bg-stone-50 text-stone-400' : 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-emerald-200/50'
                           }`}
                         >
                           {isDeclarationAiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                           ניתוח AI (תקן 1145)
                         </button>
                       </div>
                     </div>

                     <div className="bg-white rounded-[2rem] border border-stone-200 p-6 shadow-inner">
                       <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                         {declarations.map(declaration => {
                           const isSelected = selectedDeclarations.includes(declaration.id!);
                           const aiSuggestion = declarationAiSuggestions[declaration.id!];

                           return (
                             <div key={declaration.id} className="relative group/card">
                               <button
                                 onClick={() => {
                                   setSelectedDeclarations(prev => 
                                     isSelected 
                                       ? prev.filter(id => id !== declaration.id)
                                       : [...prev, declaration.id!]
                                   );
                                 }}
                                 className={`w-full flex items-center gap-3 p-4 rounded-2xl border-2 transition-all text-right h-full ${
                                   isSelected 
                                     ? 'bg-blue-600 border-blue-600 text-white shadow-md' 
                                     : 'bg-stone-50 border-stone-100 text-stone-600 hover:border-stone-300'
                                 }`}
                               >
                                 <div className={`w-5 h-5 rounded-lg flex items-center justify-center shrink-0 ${
                                   isSelected ? 'bg-white/20' : 'bg-stone-200'
                                 }`}>
                                   {isSelected ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5 text-stone-400" />}
                                 </div>
                                 <span className="text-sm font-bold leading-tight">{declaration.text}</span>
                               </button>

                               {aiSuggestion && (
                                 <div className="absolute -top-2 -left-2 z-10">
                                   <div className="group/ai relative">
                                     <div className="bg-emerald-500 text-white p-1.5 rounded-lg shadow-lg cursor-help animate-bounce-subtle">
                                       <Sparkles className="w-3 h-3" />
                                     </div>
                                     <div className="absolute bottom-full left-0 mb-2 w-48 p-3 bg-stone-900 text-white text-[10px] rounded-xl shadow-2xl opacity-0 group-hover/ai:opacity-100 transition-all pointer-events-none z-50 text-right leading-relaxed border border-white/10">
                                       <div className="flex items-center gap-1.5 mb-1 text-emerald-400 font-black border-b border-white/10 pb-1">
                                         <Sparkles className="w-2.5 h-2.5" />
                                         <span>הסבר יועץ AI:</span>
                                       </div>
                                       {aiSuggestion}
                                       <div className="absolute top-full left-4 border-4 border-transparent border-t-stone-900" />
                                     </div>
                                   </div>
                                 </div>
                               )}
                             </div>
                           );
                         })}
                       </div>
                     </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Nutrition Label Block - Integrated */}
          <div className="bg-white rounded-[2.5rem] border border-stone-100 shadow-sm overflow-hidden group transition-all hover:shadow-xl hover:border-emerald-100">
            <div className="p-8 border-b border-stone-50">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h4 className="text-lg font-black text-stone-900 tracking-tight">בניית תווית</h4>
                  <p className="text-[10px] text-stone-400 font-bold uppercase tracking-widest mt-0.5">Official Analysis</p>
                </div>
                <div className="flex items-center gap-6">
                  <label className="flex items-center gap-2 cursor-pointer group">
                    <div className="relative">
                      <input 
                        type="checkbox" 
                        checked={isPrintIngredientsEnabled && isPrintLabelEnabled && isPrintAllergensEnabled && isPrintDeclarationsEnabled} 
                        onChange={(e) => {
                          const val = e.target.checked;
                          setIsPrintIngredientsEnabled(val);
                          setIsPrintLabelEnabled(val);
                          setIsPrintAllergensEnabled(val);
                          setIsPrintDeclarationsEnabled(val);
                        }}
                        className="sr-only peer"
                      />
                      <div className="w-8 h-4 bg-stone-100 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-600 shadow-inner"></div>
                    </div>
                    <span className="text-[9px] font-black text-stone-400 uppercase tracking-tighter">הדפסת הכל</span>
                  </label>
                </div>
              </div>
            </div>

            <div className="p-8 bg-stone-50/50">
              {selectedIngredients.length > 0 ? (
                <NutritionLabel 
                  servingSizes={servingSizes}
                  onRemoveServing={(size) => setServingSizes(servingSizes.filter(s => s !== size))}
                  selectedNutrients={selectedLabelNutrients}
                  getLabelValue={getLabelValue}
                  onSaveVersion={initialRecipe?.id ? handleSaveLabelVersion : undefined}
                  labelVersions={labelVersions}
                  onLoadVersion={handleLoadLabelVersion}
                  isArabicEnabledProp={isArabicEnabled}
                  ingredients={selectedIngredients}
                  totalWeight={totalWeight}
                  isPrintIngredientsEnabled={isPrintIngredientsEnabled}
                  setIsPrintIngredientsEnabled={setIsPrintIngredientsEnabled}
                  isPrintLabelEnabled={isPrintLabelEnabled}
                  setIsPrintLabelEnabled={setIsPrintLabelEnabled}
                  isPrintAllergensEnabled={isPrintAllergensEnabled}
                  setIsPrintAllergensEnabled={setIsPrintAllergensEnabled}
                  isPrintDeclarationsEnabled={isPrintDeclarationsEnabled}
                  setIsPrintDeclarationsEnabled={setIsPrintDeclarationsEnabled}
                  allergenUsage={allergenUsage}
                  containsAllergens={containsAllergens}
                  mayContainAllergens={mayContainAllergens}
                  allergens={allergens}
                  selectedDeclarations={selectedDeclarations}
                  declarations={declarations}
                  isIngredientInProductName={isIngredientInProductName}
                />
              ) : (
                <div className="py-12 flex flex-col items-center justify-center text-center space-y-4">
                  <div className="w-16 h-16 bg-stone-100 rounded-full flex items-center justify-center text-stone-300">
                    <Database className="w-8 h-8" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-stone-500">אין נתונים להצגה</p>
                    <p className="text-[10px] text-stone-400 font-medium">הוסף רכיבים כדי לחשב ערכים</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column - Optional Dashboard Items */}
        <div className="md:col-span-4 space-y-8 md:sticky md:top-8 md:max-h-[calc(100vh-160px)] md:overflow-y-auto pr-2 custom-scrollbar">
          {/* Sidebar is now empty or can be used for summary stats */}
        </div>

        </div>
      </div>

      {/* Footer */}
        <div className="px-8 py-6 bg-stone-50 border-t border-stone-200 flex justify-end gap-4 shrink-0">
          <button 
            onClick={onClose}
            className="px-6 py-3 text-stone-600 font-bold hover:bg-stone-100 rounded-2xl transition-all"
          >
            {readOnly ? 'סגור' : 'ביטול'}
          </button>
          {!readOnly && (
            <button 
              onClick={handleSave}
              disabled={isSaving}
              className="px-10 py-3 bg-emerald-600 text-white font-bold rounded-2xl hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200 flex items-center gap-2 disabled:opacity-50"
            >
              {isSaving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
              {initialRecipe ? 'עדכן מתכון' : 'שמור מתכון'}
            </button>
          )}
        </div>
      </motion.div>

      {/* Hidden standard label for 1:1 PDF Export */}
      <div 
        style={{ 
          position: 'absolute', 
          left: '-9999px', 
          top: 0, 
          width: '80mm', // Fixed base width for export container
          background: 'white',
          padding: '2mm',
        }}
      >
        <div 
          ref={standardLabelRef}
          id="standard-label-1-1-export"
          dir="rtl"
          style={{ 
            width: '100%', 
            border: '0.2mm solid black',
            padding: '2mm',
            fontFamily: 'sans-serif',
            color: 'black',
            background: 'white'
          }}
        >
          {(() => {
            const fonts = getStandardFontSizes(netWeight || totalWeight || 0);
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2mm' }}>
                {/* Calibration Line */}
                <div style={{ borderBottom: '0.5mm solid red', width: '50mm', marginBottom: '1mm' }}>
                   <div style={{ fontSize: '8px', color: 'red', fontWeight: 'bold' }}>קו בדיקה 50 מ"מ (סרגל) - לווידוא 1:1</div>
                </div>

                {/* Product Name & Content */}
                <div style={{ fontSize: `${fonts.name_content}mm`, fontWeight: 'black', borderBottom: '0.1mm solid black', paddingBottom: '1mm' }}>
                  <div style={{ marginBottom: '1mm' }}>{name || 'שם מוצר'}</div>
                  <div style={{ fontSize: `${fonts.name_content * 0.8}mm` }}>
                    תכולה נטו: {Math.round(netWeight || totalWeight)} גרם
                  </div>
                </div>

                {/* Ingredients */}
                <div style={{ fontSize: `${fonts.ingredients_address}mm`, lineHeight: '1.2' }}>
                  <span style={{ fontWeight: 'bold' }}>רכיבים: </span>
                  {selectedIngredients.map((ing, idx) => {
                    // Check if this ingredient contains any of the selected "contains" allergens
                    const isAllergen = allergens.some(a => {
                      if (!containsAllergens.includes(a.id!)) return false;
                      const usage = allergenUsage[a.id!];
                      return usage?.contains.has(ing.name);
                    });
                    
                    return (
                      <span key={idx} style={{ fontWeight: isAllergen ? 'bold' : 'normal' }}>
                        {ing.name}{ing.QUID !== undefined && ` (${ing.QUID}%)`}{idx < selectedIngredients.length - 1 ? ', ' : '.'}
                      </span>
                    );
                  })}
                </div>

                {/* Allergen Warning */}
                {(containsAllergens.length > 0 || mayContainAllergens.length > 0) && (
                  <div style={{ fontSize: `${fonts.ingredients_address}mm`, borderTop: '0.1mm solid black', paddingTop: '1mm' }}>
                    {containsAllergens.length > 0 && (
                      <div>
                        <span style={{ fontWeight: 'bold' }}>מכיל: </span>
                        {containsAllergens.map(id => allergens.find(a => a.id === id)?.name_he || id).join(', ')}.
                      </div>
                    )}
                    {mayContainAllergens.length > 0 && (
                      <div style={{ marginTop: '0.5mm' }}>
                        <span style={{ fontWeight: 'bold' }}>עלול להכיל: </span>
                        {mayContainAllergens.map(id => allergens.find(a => a.id === id)?.name_he || id).join(', ')}.
                      </div>
                    )}
                  </div>
                )}

                {/* Nutrition Table (simplified for 1:1 export) */}
                <div style={{ border: '0.1mm solid black', marginTop: '1mm' }}>
                  <div style={{ fontSize: `${fonts.ingredients_address}mm`, padding: '0.5mm', background: '#eee', textAlign: 'center', fontWeight: 'bold', borderBottom: '0.1mm solid black' }}>
                    סימון תזונתי ב-100 גרם מזון
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', fontSize: `${fonts.ingredients_address}mm` }}>
                    {NUTRITION_LABELING_REQUIREMENTS.filter(req => {
                      const labelId = req.item_he;
                      return isNutrientMandatory(req) || manuallySelectedNutrients.has(labelId);
                    }).map((req, idx) => {
                      const val = getLabelValue(req, 100);
                      const unitHe = translateUnit(req.unit);
                      
                      return (
                        <React.Fragment key={idx}>
                          <div style={{ padding: '0.3mm 0.5mm', borderBottom: '0.1mm solid #ddd', borderLeft: '0.1mm solid #ddd' }}>
                            <div style={{ display: 'flex', flexDirection: 'column' }}>
                              {(() => {
                                if (req.is_child) {
                                  // Locate parent in original requirements list for consistency
                                  const idx_in_all = NUTRITION_LABELING_REQUIREMENTS.findIndex(item => item.item_he === req.item_he);
                                  const prevItems = NUTRITION_LABELING_REQUIREMENTS.slice(0, idx_in_all).reverse();
                                  const parent = prevItems.find(item => !item.is_child);
                                  const isFirstChild = !prevItems[0]?.is_child;
                                  
                                  if (isFirstChild && parent) {
                                    const parentName = String(parent.item_he);
                                    const prefix = parentName.includes('פחמימות') ? 'מתוכן:' : 'מתוכם:';
                                    return <span style={{ fontWeight: 'bold', fontSize: `${fonts.ingredients_address}mm` }}>{prefix}</span>;
                                  }
                                }
                                return null;
                              })()}
                              <span style={{ fontWeight: req.is_child ? 'normal' : 'bold' }}>
                                {req.item_he}{unitHe ? ` (${unitHe})` : ''}
                              </span>
                            </div>
                          </div>
                          <div style={{ padding: '0.3mm 0.5mm', borderBottom: '0.1mm solid #ddd', textAlign: 'center', fontWeight: req.is_child ? 'normal' : 'bold' }}>
                             {val}
                          </div>
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>

                {/* Manufacturer & Address */}
                <div style={{ fontSize: `${fonts.manufacturer}mm`, marginTop: '1mm' }}>
                  <div style={{ fontWeight: 'bold' }}>יצרן/משווק:</div>
                  <div>שם היצרן/משווק, כתובת מלאה, ישראל</div>
                </div>

                {/* Date */}
                <div style={{ fontSize: `${fonts.date}mm`, marginTop: '1mm', borderTop: '0.1mm dashed black', paddingTop: '1mm' }}>
                  תאריך ייצור: {new Date().toLocaleDateString('he-IL')}
                  <br />
                  לשימוש עד: {useByDays ? new Date(Date.now() + useByDays * 86400000).toLocaleDateString('he-IL') : '____'}
                </div>

                {/* Statutory Font Size Info - Mandatory at the end of the label */}
                <div style={{ 
                  fontSize: `${Math.max(1.5, fonts.ingredients_address)}mm`, 
                  color: 'black', 
                  borderTop: '0.4mm solid black', 
                  paddingTop: '2mm', 
                  marginTop: '4mm', 
                  fontStyle: 'normal',
                  lineHeight: '1.4'
                }}>
                  <div style={{ fontWeight: 'black', marginBottom: '1mm', fontSize: `${Math.max(1.8, fonts.ingredients_address)}mm` }}>הצהרת עמידה בתקן (טבלה 1):</div>
                  <div style={{ marginBottom: '1mm' }}>
                    תווית זו הופקה ביחס 1:1 (Scale 100%) בהתאם למשקל נטו: {Math.round(netWeight || totalWeight)} גרם.
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1mm', marginTop: '1mm' }}>
                    <div style={{ border: '0.1mm solid #000', padding: '1mm' }}>• שם מזון ותכולה: {fonts.name_content} מ"מ</div>
                    <div style={{ border: '0.1mm solid #000', padding: '1mm' }}>• יצרן/משווק: {fonts.manufacturer} מ"מ</div>
                    <div style={{ border: '0.1mm solid #000', padding: '1mm' }}>• סימון תאריך: {fonts.date} מ"מ</div>
                    <div style={{ border: '0.1mm solid #000', padding: '1mm' }}>• רכיבים וכתובת: {fonts.ingredients_address} מ"מ</div>
                  </div>
                  <div style={{ marginTop: '2mm', fontSize: '1.2mm', color: '#666' }}>
                    * המידות נמדדות מקצה עליון של האות הגבוהה ביותר ועד הקצה התחתון.
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
};
