import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { 
  CheckCircle2, 
  AlertTriangle,
  AlertCircle,
  HelpCircle,
  X, 
  User,
  Plus, 
  Search, 
  Trash2, 
  Save, 
  Calculator, 
  Calendar,
  ChevronDown, 
  ChevronUp,
  Info,
  ChefHat,
  Loader2,
  Sparkles,
  Package,
  Folder,
  ChevronLeft,
  Maximize2,
  Minimize2,
  Building2,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Eye,
  EyeOff,
  RefreshCw,
  Database,
  Users,
  Tag,
  Hash,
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
  Wand2,
  Printer,
  FileText,
  ShieldAlert,
  ShieldCheck,
  Scale,
  Lock,
  Languages,
  Zap,
  SlidersHorizontal,
} from 'lucide-react';
import { cleanFirestoreData } from '../utils/firestore';
import { PackagingAiService, ShelfLifeRecommendation } from '../services/ai/packaging-service';
import { db, auth } from '../firebase';
import { collection, addDoc, updateDoc, deleteDoc, doc, serverTimestamp, setDoc, query, where, getDocs, orderBy, onSnapshot } from 'firebase/firestore';
import { Food, Recipe, RecipeIngredient, CookingFactor, FoodAdditive, FoodCategory, AdditiveLimit, SubIngredient, FoodNutrient, AllergenMaster, AllergenKeyword, LabelVersion, Declaration, EntityDetail, CustomServing } from '../types';
import { ALL_NUTRIENTS, MANDATORY_NUTRIENTS } from '../constants/nutrients';
import { CATEGORIES, getCategoryHebrew as getStandardCategoryHebrew, normalizeCategory } from '../constants/categories';
import { NUTRITION_LABELING_REQUIREMENTS, LabelRequirement } from '../constants/labelingRequirements';
import { getNumericId } from '../utils/recipe-utils';
import { NutritionLabel, resolveLabelAllergenIds } from './NutritionLabel';
import { AllergenLabel } from './AllergenLabel';
import { IngredientsSection } from './IngredientsSection';
import { ServingAndLabelDilution } from './ServingAndLabelDilution';
import { AuditReport } from './AuditReport';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { evaluateSearchMatch } from '../utils/search-engine';

// AI helper for server-side analysis
const formatAiError = (error: any): string => {
  if (!error) return 'אירעה שגיאה בחיבור לשרת ה-AI. אנא נסה שוב.';
  const msg = typeof error === 'string' ? error : (error.message || '').toString();
  const lowercaseMsg = msg.toLowerCase();
  
  if (lowercaseMsg.includes('quota') || lowercaseMsg.includes('exhausted') || lowercaseMsg.includes('limit') || lowercaseMsg.includes('429')) {
    return 'חריגה ממכסת הקריאות של ה-AI (Gemini 3.5 Flash). אנא נסו שוב מאוחר יותר.';
  }
  if (lowercaseMsg.includes('api key') || lowercaseMsg.includes('missing_api_key') || lowercaseMsg.includes('מפתח') || lowercaseMsg.includes('key')) {
    return 'מפתח ה-Gemini API חסר במערכת.';
  }
  return msg || 'שרת ה-AI אינו זמין כרגע. אנא נסה שוב בעוד מספר רגעים.';
};

const callAiAnalyze = async (prompt: string, config?: any) => {
  if (!navigator.onLine) {
    throw new Error('חיבור האינטרנט שלך אינו תקין. אנא בדוק את החיבור ונסה שוב.');
  }

  try {
    const response = await fetch('/api/ai/analyze', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ prompt, config })
    });
    
    const contentType = response.headers.get('content-type');
    if (!response.ok) {
      if (contentType && contentType.includes('application/json')) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'AI analysis failed');
      } else {
        const errorText = await response.text();
        console.error('AI Server Error (HTML/Text):', errorText.substring(0, 200));
        throw new Error('שרת ה-AI אינו זמין כרגע. אנא נסה שוב בעוד מספר רגעים.');
      }
    }
    
    if (contentType && contentType.includes('application/json')) {
      const data = await response.json();
      if (!data || (!data.text && !data.result)) {
        throw new Error('התקבלה תשובה ריקה מהבינה המלאכותית.');
      }
      return data;
    } else {
      throw new Error('תגובת השרת אינה בפורמט צפוי (JSON)');
    }
  } catch (error: any) {
    console.error('callAiAnalyze failed:', error);
    if (error.name === 'TypeError' && error.message === 'Failed to fetch') {
      throw new Error('שגיאת תקשורת: לא ניתן להגיע לשרת. אנא וודא שהחיבור פעיל.');
    }
    throw new Error(formatAiError(error));
  }
};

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

const extractJsonData = (text: string) => {
  let cleaned = text.trim();
  
  // Try to find content within markdown code blocks first
  if (cleaned.includes('```')) {
    const matches = cleaned.matchAll(/```(?:json)?([\s\S]*?)```/g);
    for (const match of matches) {
      const content = match[1].trim();
      if (content) {
        try {
          return JSON.parse(content);
        } catch (e) {
          // Continue to next match
        }
      }
    }
  }

  // Fallback: find the first '{' and the last '}'
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    const jsonCandidate = cleaned.substring(firstBrace, lastBrace + 1);
    try {
      return JSON.parse(jsonCandidate);
    } catch (e) {
      // Continue to more aggressive cleanup
    }
  }

  // Final attempt: aggressive search for something that looks like JSON
  try {
    return JSON.parse(cleaned);
  } catch (e) {
    // If it still fails, try slicing from first '{' and then incrementally shrinking from the end
    if (firstBrace !== -1) {
      let candidate = cleaned.substring(firstBrace);
      while (candidate.length > 0) {
        try {
          return JSON.parse(candidate);
        } catch (e2) {
          const nextBrace = candidate.lastIndexOf('}');
          if (nextBrace === -1) break;
          candidate = candidate.substring(0, nextBrace + 1);
          if (candidate.length === 0) break;
        }
      }
    }
    throw e;
  }
};

const CalculationTooltip: React.FC<CalculationTooltipProps> = ({ formula, explanation, children }) => {
  const [isOpen, setIsOpen] = useState(false);
  const tooltipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (tooltipRef.current && !tooltipRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  return (
    <div className="relative inline-block" ref={tooltipRef}>
      <button 
        type="button"
        onClick={(e) => {
          e.preventDefault();
          setIsOpen(!isOpen);
        }}
        className="cursor-help hover:text-emerald-600 transition-colors flex items-center"
      >
        {children}
      </button>
      
      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            className="absolute bottom-full left-0 mb-3 w-[280px] sm:w-[320px] p-5 bg-white text-stone-800 rounded-2xl shadow-2xl z-[100] text-right border border-stone-100"
          >
            <div className="flex items-center gap-2 mb-3 text-emerald-700 border-b border-emerald-50 pb-2">
              <HelpCircle className="w-4 h-4 shrink-0" />
              <span className="font-bold text-xs tracking-tight">מידע על החישוב ודרישות התקן</span>
            </div>

            <div className="bg-stone-50 rounded-xl p-3 border border-stone-100 mb-4">
              <div className="flex items-center gap-1.5 mb-2">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                <span className="text-[10px] font-black text-emerald-800 uppercase tracking-wider">נוסחת החישוב:</span>
              </div>
              <div className="font-mono text-left dir-ltr overflow-x-auto text-[11px] text-stone-600 whitespace-nowrap scrollbar-hide py-1">
                {formula}
              </div>
            </div>
            
            <p className="text-[11px] text-stone-600 leading-relaxed">
              {explanation}
            </p>

            {/* Decorative Arrow matching the standard UX (left-aligned like non-sensitive tooltip) */}
            <div className="absolute -bottom-1.5 left-4 w-3 h-3 bg-white border-r border-b border-stone-100 rotate-45" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const getCategoryHebrew = (category: string | undefined): string => {
  if (!category) return 'כללי';
  return getStandardCategoryHebrew(category);
};

const getSourceHebrew = (source: string | undefined): string => {
  if (!source) return 'אחר';
  const src = source.toLowerCase();
  if (src === 'usda') return 'USDA (ארה"ב)';
  if (src === 'isr') return 'ISR (ישראלי)';
  if (src === 'user') return 'רכיב משתמש';
  return source;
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
  'energy_kcal': 'אנרגיה',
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
  onFocus?: () => void;
  systemUsers?: any[];
  newlyCreatedIngredient?: Food | null;
  onClearNewlyCreatedIngredient?: () => void;
  cookingFactors: CookingFactor[];
  allergens: AllergenMaster[];
  allergenKeywords: AllergenKeyword[];
  declarations: Declaration[];
  readOnly?: boolean;
  isAdmin?: boolean;
  zIndex?: number;
  minimizedOffset?: number;
  onAiAnalysisRun?: () => Promise<boolean>;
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
  onFocus,
  systemUsers = [],
  newlyCreatedIngredient,
  onClearNewlyCreatedIngredient,
  cookingFactors,
  allergens,
  allergenKeywords,
  declarations,
  readOnly = false,
  isAdmin = false,
  zIndex = 150,
  minimizedOffset = 0,
  onAiAnalysisRun,
}) => {
  const [name, setName] = useState('');
  const [currentRecipeId, setCurrentRecipeId] = useState<string | undefined>(initialRecipe?.id);
  const [nameArabic, setNameArabic] = useState<string>('');
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [isPublic, setIsPublic] = useState(initialRecipe?.isPublic || false);
  const [sharedWith, setSharedWith] = useState<string[]>(initialRecipe?.sharedWith || []);
  const [showSharingPanel, setShowSharingPanel] = useState(false);
  const [totalWeight, setTotalWeight] = useState<number>(0);
  const [netWeight, setNetWeight] = useState<number | undefined>(undefined);
  const [selectedCookingFactorId, setSelectedCookingFactorId] = useState<string>('');
  const [selectedFoodCategoryId, setSelectedFoodCategoryId] = useState<string>('');
  const [servingFoodCategoryId, setServingFoodCategoryId] = useState<string>('');
  const [servingCookingFactorId, setServingCookingFactorId] = useState<string>('');
  const [servingNetWeight, setServingNetWeight] = useState<number | undefined>(undefined);
  const [isServingAiLoading, setIsServingAiLoading] = useState(false);
  const [selectedIngredients, setSelectedIngredients] = useState<RecipeIngredient[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchCategory, setSearchCategory] = useState<string>('הכל');
  const [searchSource, setSearchSource] = useState<string>('all');
  const [isFilterPopoverOpen, setIsFilterPopoverOpen] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState(false);
  const [tempGrossWeightStr, setTempGrossWeightStr] = useState<string | undefined>(undefined);
  const [tempNetWeightStr, setTempNetWeightStr] = useState<string | undefined>(undefined);
  const [tempPackagingWeightStr, setTempPackagingWeightStr] = useState<string | undefined>(undefined);
  const [tempLossPercentStr, setTempLossPercentStr] = useState<string | undefined>(undefined);
  const [tempServingLossPercentStr, setTempServingLossPercentStr] = useState<string | undefined>(undefined);
  const [isCookingFactorOpen, setIsCookingFactorOpen] = useState(false);
  const [isServingCookingFactorOpen, setIsServingCookingFactorOpen] = useState(false);
  const [recipeOverrideMode, setRecipeOverrideMode] = useState<'net' | 'loss'>('net');
  const [servingOverrideMode, setServingOverrideMode] = useState<'net' | 'loss'>('net');
  const [manualLossPercent, setManualLossPercent] = useState<number | undefined>(undefined);
  const [manualServingLossPercent, setManualServingLossPercent] = useState<number | undefined>(undefined);
  const [showNutrientsSummary, setShowNutrientsSummary] = useState(false);
  const [showCalculationDetails, setShowCalculationDetails] = useState<{ nutrientId: string, label: string, unit: string, targetWeight?: number, type?: 'base' | 'serving' } | null>(null);
  const [servingSizes, setServingSizes] = useState<CustomServing[]>([]);
  const [newServingDesc, setNewServingDesc] = useState('');
  const [newServingWeight, setNewServingWeight] = useState<number | undefined>(undefined);
  const [newServingNum, setNewServingNum] = useState<number | undefined>(undefined);
  const [newServingIsScenario, setNewServingIsScenario] = useState<boolean>(true);
  const [currentServingInput, setCurrentServingInput] = useState<number>(100);
  const activeServing = useMemo(() => {
    if (currentServingInput === 100) return undefined;
    return servingSizes.find(s => s.weight === currentServingInput);
  }, [currentServingInput, servingSizes]);

  const isScenarioActive = activeServing 
    ? (!!activeServing.isServingScenario && selectedIngredients.some(ing => ing.isServingScenario)) 
    : false;
  const [expandedIngredientIndices, setExpandedIngredientIndices] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [status, setStatus] = useState<'draft' | 'active'>('draft');
  const [aiError, setAiError] = useState<string | null>(null);
  const [isMaximized, setIsMaximized] = useState(true);
  const [isMinimized, setIsMinimized] = useState(false);
  const [showQUIDDetails, setShowQUIDDetails] = useState(false);
  const [manuallySelectedNutrients, setManuallySelectedNutrients] = useState<Set<string>>(new Set());
  const [manuallyOverriddenNutrients, setManuallyOverriddenNutrients] = useState<Set<string>>(new Set());
  const [useLabValues, setUseLabValues] = useState<Record<string, boolean>>({});
  const [labValues, setLabValues] = useState<Record<string, number>>({});
  const [useServingLabValues, setUseServingLabValues] = useState<Record<string, boolean>>({});
  const [servingLabValues, setServingLabValues] = useState<Record<string, number>>({});
  const [minimalMarkingValues, setMinimalMarkingValues] = useState<{ id: number; nutrient_name: string; minimal_marking_value: string }[]>([]);
  const [hasAutoSelectedForMarking, setHasAutoSelectedForMarking] = useState<Set<string>>(new Set());
  const [showNutritionLabel, setShowNutritionLabel] = useState(true);
  const [showAllergenLabel, setShowAllergenLabel] = useState(true);
  const [isArabicEnabled, setIsArabicEnabled] = useState(false);
  const [isPrintIngredientsEnabled, setIsPrintIngredientsEnabled] = useState(true);
  const [isPrintLabelEnabled, setIsPrintLabelEnabled] = useState(true);
  const [isPrintFopEnabled, setIsPrintFopEnabled] = useState(true);
  const [isPrintAllergensEnabled, setIsPrintAllergensEnabled] = useState(true);
  const [isPrintDeclarationsEnabled, setIsPrintDeclarationsEnabled] = useState(true);
  const [isPrintExpirationEnabled, setIsPrintExpirationEnabled] = useState(true);
  const [isDateOmitedWithImprintText, setIsDateOmitedWithImprintText] = useState(false);
  const [isPrintKosherEnabled, setIsPrintKosherEnabled] = useState(true);
  const [isPrintEntitiesEnabled, setIsPrintEntitiesEnabled] = useState(true);
  const [isPrintPreparationInstructionsEnabled, setIsPrintPreparationInstructionsEnabled] = useState(true);
  const [showWeightLossExplanation, setShowWeightLossExplanation] = useState(false);
  const [showNetTooltip, setShowNetTooltip] = useState(false);
  const [showLossTooltip, setShowLossTooltip] = useState(false);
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
  const [allergenSearchQuery, setAllergenSearchQuery] = useState('');
  const [allergenViewMode, setAllergenViewMode] = useState<'grid' | 'table'>('table');
  const [selectedDeclarations, setSelectedDeclarations] = useState<string[]>([]);
  const [showDeclarationsSection, setShowDeclarationsSection] = useState(false);
  const [isDeclarationAiLoading, setIsDeclarationAiLoading] = useState(false);
  const [declarationAiSuggestions, setDeclarationAiSuggestions] = useState<Record<string, string>>({});
  const [productDescription, setProductDescription] = useState<string>('');
  const [projectName, setProjectName] = useState<string>('');
  const [labelInstructions, setLabelInstructions] = useState<string>('');
  const [isPrepInstructionsOpen, setIsPrepInstructionsOpen] = useState(false);
  const [isLabelInstructionsOpen, setIsLabelInstructionsOpen] = useState(false);
  const [tempPrepInstructions, setTempPrepInstructions] = useState('');
  const [tempLabelInstructions, setTempLabelInstructions] = useState('');
  const [isLiquid, setIsLiquid] = useState<boolean>(false);
  const [newServingUnit, setNewServingUnit] = useState<'g' | 'ml'>('g');
  const [recipeDensity, setRecipeDensity] = useState<number | undefined>(undefined);
  const [densityMlG, setDensityMlG] = useState<number | undefined>(undefined);
  const [recipeDensityType, setRecipeDensityType] = useState<'estimate' | 'actual'>('estimate');
  const [isServingLiquid, setIsServingLiquid] = useState<boolean>(false);
  const [servingDensity, setServingDensity] = useState<number | undefined>(undefined);
  const [servingDensityType, setServingDensityType] = useState<'estimate' | 'actual'>('estimate');
  const [manuallySelectedAllergens, setManuallySelectedAllergens] = useState<Set<string>>(new Set());
  const [manuallySelectedDeclarations, setManuallySelectedDeclarations] = useState<Set<string>>(new Set());
  const [allergenAiMessage, setAllergenAiMessage] = useState<string | null>(null);
  const [declarationAiMessage, setDeclarationAiMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [allergenScannerNotice, setAllergenScannerNotice] = useState<{ ingredientName: string; detectedAllergens: { name: string; reason: string }[] } | null>(null);
  const standardLabelRef = React.useRef<HTMLDivElement>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [shelfLifeAiRecommendation, setShelfLifeAiRecommendation] = useState<ShelfLifeRecommendation | null>(null);
  const [isShelfLifeAiRecommending, setIsShelfLifeAiRecommending] = useState(false);
  const [isShelfLifeFromAi, setIsShelfLifeFromAi] = useState(false);
  const [previousShelfLife, setPreviousShelfLife] = useState<{ useByDays?: number; bestBeforeDays?: number; shelfLifeAfterOpeningDays?: number; declarations: string[] } | null>(null);
  const packagingAi = React.useRef(new PackagingAiService());

  const [showNameRules, setShowNameRules] = useState(false);
  const [showPredictionRules, setShowPredictionRules] = useState(false);
  const [showAllergenRules, setShowAllergenRules] = useState(false);
  const [showShelfLifeRules, setShowShelfLifeRules] = useState(false);
  const [showDeclarationRules, setShowDeclarationRules] = useState(false);

  type StepId = 'recipe_name' | 'ingredients' | 'nutrients_summary' | 'serving_dilution' | 'allergens' | 'declarations' | 'shelf_life' | 'producer' | 'kosher' | 'label_design';

  const [activeStep, setActiveStep] = useState<StepId>('recipe_name');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  const getStepStatus = (stepId: StepId): 'completed' | 'pending' => {
    switch (stepId) {
      case 'recipe_name':
        return name && name.trim().length > 0 ? 'completed' : 'pending';
      case 'ingredients':
        return selectedIngredients && selectedIngredients.length > 0 ? 'completed' : 'pending';
      case 'nutrients_summary':
        return selectedIngredients && selectedIngredients.length > 0 && totalWeight > 0 ? 'completed' : 'pending';
      case 'serving_dilution':
        return (servingSizes && servingSizes.length > 0) || netWeight !== undefined || servingNetWeight !== undefined ? 'completed' : 'pending';
      case 'allergens':
        return (containsAllergens && containsAllergens.length > 0) || 
               (mayContainAllergens && mayContainAllergens.length > 0) || 
               (manuallySelectedAllergens && manuallySelectedAllergens.size > 0) ||
               (selectedIngredients && selectedIngredients.length > 0) 
               ? 'completed' : 'pending';
      case 'declarations':
        return (selectedDeclarations && selectedDeclarations.length > 0) || 
               (manuallySelectedDeclarations && manuallySelectedDeclarations.size > 0) 
               ? 'completed' : 'pending';
      case 'shelf_life':
        return useByDays !== undefined || bestBeforeDays !== undefined || shelfLifeAfterOpeningDays !== undefined ? 'completed' : 'pending';
      case 'producer':
        return recipeEntities && recipeEntities.length > 0 ? 'completed' : 'pending';
      case 'kosher':
        return kosherType !== null || (kosherCertifications && kosherCertifications.length > 0) ? 'completed' : 'pending';
      case 'label_design':
        return showNutritionLabel ? 'completed' : 'pending';
      default:
        return 'pending';
    }
  };

  const scrollToSection = (sectionId: StepId) => {
    setActiveStep(sectionId);
    let targetId = '';
    if (sectionId === 'recipe_name') {
      targetId = 'recipe-name-section-container';
    } else if (sectionId === 'ingredients') {
      targetId = 'ingredients-section-container';
    } else if (sectionId === 'nutrients_summary') {
      setShowNutrientsSummary(true);
      targetId = 'nutrients-summary-section';
    } else if (sectionId === 'serving_dilution') {
      targetId = 'output-section';
    } else if (sectionId === 'allergens') {
      setShowAllergensSection(true);
      targetId = 'allergens-section';
    } else if (sectionId === 'declarations') {
      setShowDeclarationsSection(true);
      targetId = 'declarations-section';
    } else if (sectionId === 'shelf_life') {
      targetId = 'shelf-life-section';
    } else if (sectionId === 'producer') {
      targetId = 'entities-section';
    } else if (sectionId === 'kosher') {
      targetId = 'kosher-section';
    } else if (sectionId === 'label_design') {
      targetId = 'preview-section';
    }
    
    if (targetId) {
      setTimeout(() => {
        const element = document.getElementById(targetId);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'start' });
          element.classList.add('ring-4', 'ring-emerald-500/10', 'transition-all', 'duration-500');
          setTimeout(() => {
            element.classList.remove('ring-4', 'ring-emerald-555/10', 'ring-4', 'ring-emerald-500/10');
          }, 2000);
        }
      }, 100);
    }
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const container = e.currentTarget;
    const containerScrollTop = container.scrollTop;
    
    const recipeNameEl = document.getElementById('recipe-name-section-container');
    const ingredientsEl = document.getElementById('ingredients-section-container');
    const nutrientsEl = document.getElementById('nutrients-summary-section');
    const outputEl = document.getElementById('output-section');
    const allergensEl = document.getElementById('allergens-section');
    const declarationsEl = document.getElementById('declarations-section');
    const shelfLifeEl = document.getElementById('shelf-life-section');
    const entitiesEl = document.getElementById('entities-section');
    const kosherEl = document.getElementById('kosher-section');
    const previewEl = document.getElementById('preview-section');
    
    const sections = [
      { id: 'recipe_name', el: recipeNameEl },
      { id: 'ingredients', el: ingredientsEl },
      { id: 'nutrients_summary', el: nutrientsEl },
      { id: 'serving_dilution', el: outputEl },
      { id: 'allergens', el: allergensEl },
      { id: 'declarations', el: declarationsEl },
      { id: 'shelf_life', el: shelfLifeEl },
      { id: 'producer', el: entitiesEl },
      { id: 'kosher', el: kosherEl },
      { id: 'label_design', el: previewEl }
    ];
    
    let currentActive: StepId = 'recipe_name';
    sections.forEach(sec => {
      if (sec.el) {
        const offsetTop = sec.el.offsetTop;
        if (offsetTop - 150 <= containerScrollTop) {
          currentActive = sec.id as StepId;
        }
      }
    });
    
    setActiveStep(currentActive);
  };

  const handleFocusSection = (sectionKey: string) => {
    let targetId = '';
    if (sectionKey === "ingredients") {
      targetId = "ingredients-section-container";
      setActiveStep("ingredients");
    } else if (sectionKey === "allergens") {
      setShowAllergensSection(true);
      targetId = "allergens-section";
      setActiveStep("allergens");
    } else if (sectionKey === "declarations") {
      setShowDeclarationsSection(true);
      targetId = "declarations-section";
      setActiveStep("declarations");
    } else if (sectionKey === "kosher") {
      targetId = "kosher-section";
      setActiveStep("kosher");
    } else if (sectionKey === "entities") {
      targetId = "entities-section";
      setActiveStep("producer");
    }

    if (targetId) {
      setTimeout(() => {
        const element = document.getElementById(targetId);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' });
          element.classList.add('ring-4', 'ring-emerald-500/30', 'transition-all', 'duration-500');
          setTimeout(() => {
            element.classList.remove('ring-4', 'ring-emerald-550/30', 'ring-4', 'ring-emerald-500/30');
          }, 2000);
        }
      }, 100);
    }
  };

  const syncRecipeToFoodItem = async (recipeId: string, recipe: Recipe): Promise<string> => {
    try {
      const foodsRef = collection(db, 'foods');
      const q = query(foodsRef, where('recipeId', '==', recipeId));
      const querySnapshot = await getDocs(q);
      
      const getFinalLabelNutrients = (r: Recipe): Record<string, number> => {
        const map: Record<string, number> = {};
        const netW = r.netWeight;
        const totalW = r.totalWeight;
        const defaultFactor = 100 / (netW || totalW || 1);
        const nutSummary = r.nutrientsSummary || {};
        const useLabVals = r.labelConfig?.useLabValues || {};
        const labVals = r.labelConfig?.labValues || {};
        const calorieCalcMethod = r.labelConfig?.calorieCalculationMethod || 'standard';

        ALL_NUTRIENTS.forEach(nutrient => {
          if (nutrient.id === 'energy_kcal') {
            return;
          }
          let val100 = (nutSummary[nutrient.id] || 0) * defaultFactor;
          if (nutrient.id === 'water_g') {
            const totalInRecipe = nutSummary['water_g'] || 0;
            const weightLost = totalW - (netW || totalW);
            const afterAmount = Math.max(0, totalInRecipe - weightLost);
            val100 = netW ? (afterAmount * 100 / netW) : (totalInRecipe * 100 / totalW);
          }

          if (useLabVals[nutrient.id] && labVals[nutrient.id] !== undefined) {
            map[nutrient.id] = labVals[nutrient.id];
          } else {
            map[nutrient.id] = val100;
          }
        });

        // Calculate energy_kcal
        if (useLabVals['energy_kcal'] && labVals['energy_kcal'] !== undefined) {
          map['energy_kcal'] = labVals['energy_kcal'];
        } else {
          const protein = map['protein_g'] || 0;
          const fat = map['fat_g'] || 0;
          const carbs = map['carbs_g'] || 0;
          const fiber = map['fiber_g'] || 0;
          const alcohol = map['alcohol_g'] || 0;
          const polyols = map['sugar_alcohols_g'] || 0;

          const formulated = (protein * 4) + (Math.max(0, carbs - polyols) * 4) + (fat * 9) + (polyols * 2.4) + (alcohol * 7) + (fiber * 2);
          const standard = (nutSummary['energy_kcal'] || 0) * defaultFactor;

          map['energy_kcal'] = calorieCalcMethod === 'formulated' ? formulated : standard;
        }

        // Adjust for Liquid / Density (per 100ml)
        if (r.isLiquid) {
          const density = r.recipeDensity && r.recipeDensity > 0 ? r.recipeDensity : 1;
          ALL_NUTRIENTS.forEach(nutrient => {
            map[nutrient.id] = (map[nutrient.id] || 0) * density;
          });
        }

        // Apply Israeli label standard rounding rules to match "תווית מורחבת" exactly
        const labelRequirements = [
          { item_he: 'אנרגיה (קלוריות)', code: 'energy_kcal', rounding_rule: 'round_to_nearest_whole_calorie' },
          { item_he: 'אנרגיה', code: 'energy_kcal', rounding_rule: 'round_to_nearest_whole_calorie' },
          { item_he: 'סך השומנים', code: 'fat_g', rounding_rule: 'display_0_if_below_0_5g' },
          { item_he: 'חומצות שומן רוויות', code: 'saturated_fat_g', rounding_rule: 'lte_0_1g_special_display' },
          { item_he: 'חומצות שומן טראנס', code: 'trans_fat_g', rounding_rule: 'lte_0_5g_special_display' },
          { item_he: 'כולסטרול', code: 'cholesterol_mg', rounding_rule: null },
          { item_he: 'נתרן', code: 'sodium_mg', rounding_rule: null },
          { item_he: 'סך הפחמימות', code: 'carbs_g', rounding_rule: null },
          { item_he: 'סוכרים', code: 'sugars_g', rounding_rule: null },
          { item_he: 'רב-כהליים', code: 'sugar_alcohols_g', rounding_rule: 'do_not_display_if_below_0_5g' },
          { item_he: 'עמילנים', code: 'starch_g', rounding_rule: null },
          { item_he: 'סיבים תזונתיים', code: 'fiber_g', rounding_rule: null },
          { item_he: 'חלבונים', code: 'protein_g', rounding_rule: null }
        ];

        const roundedMap: Record<string, number> = {};

        ALL_NUTRIENTS.forEach(nutrient => {
          const rawVal = map[nutrient.id] || 0;
          const req = labelRequirements.find(lr => lr.code === nutrient.id);
          
          if (req) {
            const itemHe = req.item_he;
            const roundingRule = req.rounding_rule;
            
            let roundedVal = rawVal;
            
            if (rawVal === 0) {
              roundedVal = 0;
            } else if (roundingRule === 'lte_0_1g_special_display' && rawVal <= 0.1) {
              roundedVal = 0.1;
            } else if (roundingRule === 'lte_0_5g_special_display' && rawVal <= 0.5) {
              roundedVal = 0.5;
            } else if (roundingRule === 'do_not_display_if_below_0_5g' && rawVal < 0.5) {
              roundedVal = 0;
            } else if (['חלבונים', 'סך הפחמימות', 'סך השומנים', 'סוכרים'].includes(itemHe) && rawVal < 0.5) {
              roundedVal = 0;
            } else if (itemHe === 'נתרן' && rawVal < 5) {
              roundedVal = 0;
            } else if (itemHe === 'כולסטרול' && rawVal <= 2.5) {
              roundedVal = 0;
            } else if (nutrient.id === 'energy_kcal') {
              roundedVal = Math.round(rawVal);
            } else if (rawVal > 10) {
              roundedVal = Math.round(rawVal);
            } else if (rawVal >= 0.5) {
              roundedVal = parseFloat(rawVal.toFixed(1));
            } else {
              roundedVal = 0;
            }
            
            roundedMap[nutrient.id] = roundedVal;
          } else {
            if (rawVal === 0) {
              roundedMap[nutrient.id] = 0;
            } else if (rawVal > 10) {
              roundedMap[nutrient.id] = Math.round(rawVal);
            } else if (rawVal >= 0.5) {
              roundedMap[nutrient.id] = parseFloat(rawVal.toFixed(1));
            } else {
              roundedMap[nutrient.id] = parseFloat(rawVal.toFixed(4));
            }
          }
        });

        return roundedMap;
      };

      const finalNutrientsMap = getFinalLabelNutrients(recipe);

      const nutrientsList: FoodNutrient[] = ALL_NUTRIENTS.map(nutrient => {
        const val = finalNutrientsMap[nutrient.id] || 0;
        return {
          code: nutrient.id,
          name_en: nutrient.labelEn,
          name_he: nutrient.labelHe,
          value: val,
          unit_en: nutrient.unitEn,
          unit_he: nutrient.unitHe,
          basis: 'Recipe calculation'
        };
      });

      const mapSubIngredientSafely = (sub: any): any => {
        return {
          foodId: sub.foodId || '',
          nameHe: sub.nameHe || '',
          weightPer100g: sub.weightPer100g || 0,
          percentage: sub.percentage !== undefined ? sub.percentage : null,
          QUIDString: sub.QUIDString !== undefined ? sub.QUIDString : null,
          subIngredients: Array.isArray(sub.subIngredients) ? sub.subIngredients.map(mapSubIngredientSafely) : [],
          isAdditive: sub.isAdditive || false,
          technologicalRole: sub.technologicalRole || '',
          eNumber: sub.eNumber || '',
          showQidOnLabel: sub.showQidOnLabel || false,
          showOnLabel: sub.showOnLabel !== false,
          weight: sub.weight || 0
        };
      };

      const subIngredients: SubIngredient[] = recipe.ingredients.map(ing => mapSubIngredientSafely({
        foodId: ing.foodId,
        nameHe: ing.nameHe,
        weightPer100g: recipe.totalWeight > 0 ? (ing.weight / recipe.totalWeight) * 100 : 0,
        percentage: ing.percentage,
        QUIDString: ing.QUIDString,
        subIngredients: ing.subIngredients || [],
        isAdditive: ing.isAdditive || false,
        technologicalRole: ing.technologicalRole || '',
        eNumber: ing.eNumber || '',
        showQidOnLabel: ing.showQidOnLabel || false,
        showOnLabel: ing.showOnLabel !== false,
        weight: ing.weight
      }));

      const cleanNutrientsSummary: Record<string, number> = {};
      Object.keys(finalNutrientsMap).forEach(k => {
        const v = finalNutrientsMap[k];
        if (v !== undefined && v !== null) {
          cleanNutrientsSummary[k] = v;
        }
      });

      const foodData: Partial<Food> = {
        source: 'USER',
        sourceRecordId: recipeId,
        dataType: 'recipe',
        nameEn: recipe.name || '',
        nameHe: recipe.name || '',
        category: 'Composite',
        baseUnit: recipe.isLiquid ? 'ml' : 'g',
        lastSyncedAt: serverTimestamp(),
        nutrients: nutrientsList,
        nutrientsSummary: cleanNutrientsSummary,
        subIngredients: subIngredients,
        calculateNutrientsFromSubIngredients: false,
        recipeId: recipeId,
        isCompositeIngredient: true,
        containsAllergens: resolveLabelAllergenIds(recipe.containsAllergens || [], recipe.name),
        mayContainAllergens: resolveLabelAllergenIds(recipe.mayContainAllergens || [], recipe.name),
        userId: recipe.userId || userId || '',
        isPublic: false
      };

      const cleanedFoodData = cleanFirestoreData(foodData);

      if (!querySnapshot.empty) {
        const docId = querySnapshot.docs[0].id;
        const foodDocRef = doc(db, 'foods', docId);
        await updateDoc(foodDocRef, cleanedFoodData);
        return docId;
      } else {
        const docRef = await addDoc(foodsRef, {
          ...cleanedFoodData,
          id: ''
        });
        await updateDoc(docRef, { id: docRef.id });
        return docRef.id;
      }
    } catch (err) {
      console.error("Failed to sync recipe to food item:", err);
      throw err;
    }
  };

  const getServingAiRecommendations = async () => {
    setIsServingAiLoading(true);
    try {
      const ingredientsList = selectedIngredients.map(ing => ing.nameHe);
      const categoriesText = foodCategories.map(cat => `- ID: ${cat.id}, Name: ${cat.category_name_he}`).join('\n');
      const factorsText = cookingFactors.map(f => `- ID: ${f.id}, Process: ${f.process_name_he}, Yield Factor: ${f.yield_factor}`).join('\n');
      
      const prompt = `אתה מומחה טכנולוגיית מזון ותקינות מזון בישראל על פי תקני משרד הבריאות.
שם המתכון: "${name}"
רשימת הרכיבים: ${ingredientsList.join(', ')}

הקטגוריות האפשריות לבחירה:
${categoriesText}

תהליכי ההכנה והבישול (פקטורי בישול) האפשריים:
${factorsText}

אנא בצע ניתוח של המתכון הנוכחי לתרחיש המנה והמלץ על הערכים המתאימים ביותר.
ענה בפורמט JSON תקני בלבד (ללא markdown, ללא קוד, רק אובייקט JSON נקי קריא עבור JSON.parse):
{
  "recommendedCategoryId": "מזהה הקטגוריה המומלצת מתוך הרשימה לעיל, או ריק",
  "recommendedCookingFactorId": "מזהה פקטור הבישול המומלץ מתוך הרשימה לעיל, או ריק",
  "isLiquid": true או false (האם המוצר במצב צבירה נוזלי),
  "density": מספר המציין צפיפות בגרם למ״ל (לדוגמה 1.0 עבור מים או לפי הצורך של המוצר)
}`;
      
      const response = await callAiAnalyze(prompt);
      if (response) {
        const cleanedJson = response.replace(/`{3}(json)?/g, '').trim();
        const data = JSON.parse(cleanedJson);
        
        if (data.recommendedCategoryId) {
          setServingFoodCategoryId(data.recommendedCategoryId);
        }
        if (data.recommendedCookingFactorId) {
          setServingCookingFactorId(data.recommendedCookingFactorId);
        }
        if (typeof data.isLiquid === 'boolean') {
          setIsServingLiquid(data.isLiquid);
        }
        if (typeof data.density === 'number') {
          setServingDensity(data.density);
          setServingDensityType('estimate');
        }
        
        setSuccessMessage('נחזו בהצלחה קטגוריה, פקטור וצפיפות עבור תרחיש המנה!');
      }
    } catch (err: any) {
      console.error("Failed to get serving AI recommendations:", err);
      const friendlyError = formatAiError(err);
      setAiError(friendlyError);
      alert(friendlyError);
    } finally {
      setIsServingAiLoading(false);
    }
  };

  const handleShelfLifeAiRecommend = async () => {
    setIsShelfLifeAiRecommending(true);
    try {
      const ingredientsList = selectedIngredients.map(ing => ing.nameHe);
      const recommendation = await packagingAi.current.recommendShelfLife(
        name, 
        productDescription, 
        ingredientsList, 
        selectedDeclarations,
        declarations
      );
      
      if (recommendation) {
        setShelfLifeAiRecommendation(recommendation);
      }
    } catch (error: any) {
      console.error("AI Shelf Life Recommendation failed:", error);
      const friendlyError = formatAiError(error);
      setAiError(friendlyError);
      alert(friendlyError);
    } finally {
      setIsShelfLifeAiRecommending(false);
    }
  };

  const shelfLifeKeywords = ['קירור', 'הקפאה', 'יבש', 'מוצל', 'פתיחה', 'תאריך', 'תוקף', 'אחסון', 'טמפרטורה', 'סגור'];

  const clearAllShelfLifeData = () => {
    // Clear all numeric values
    setUseByDays(undefined);
    setBestBeforeDays(undefined);
    setShelfLifeAfterOpeningDays(undefined);
    setIsShelfLifeFromAi(false);
    
    // Clear shelf-life related declarations
    setSelectedDeclarations(prev => prev.filter(id => {
      const dec = declarations.find(d => d.id === id);
      const textToTest = dec ? dec.text : id;
      return !shelfLifeKeywords.some(kw => textToTest.includes(kw));
    }));
  };

  const acceptShelfLifeRecommendation = () => {
    if (shelfLifeAiRecommendation) {
      // Save current state for undo functionality
      setPreviousShelfLife({
        useByDays,
        bestBeforeDays,
        shelfLifeAfterOpeningDays,
        declarations: [...selectedDeclarations]
      });

      // Populate shelf life values from the AI recommendation
      if (shelfLifeAiRecommendation.sensitivity.level === 'high') {
        setUseByDays(shelfLifeAiRecommendation.best_before_days);
        setBestBeforeDays(undefined);
      } else {
        setBestBeforeDays(shelfLifeAiRecommendation.best_before_days);
        setUseByDays(undefined);
      }
      
      setShelfLifeAfterOpeningDays(shelfLifeAiRecommendation.shelf_life_after_opening_days);
      setIsShelfLifeFromAi(true);

      // We clear AND update declarations in one synchronous clean sweep!
      setSelectedDeclarations(prev => {
        // 1. Remove all old storage/shelf life declarations from selected list
        let updated = prev.filter(id => {
          const dec = declarations.find(d => d.id === id);
          const textToTest = dec ? dec.text : id;
          return !shelfLifeKeywords.some(kw => textToTest.includes(kw));
        });

        // 2. Add only the AI recommended declarations (mapped to their master IDs)
        if (shelfLifeAiRecommendation.recommended_declarations) {
          shelfLifeAiRecommendation.recommended_declarations.forEach(recText => {
            const matchingMaster = declarations.find(d => d.text === recText);
            const idToAdd = matchingMaster ? matchingMaster.id : recText;
            
            if (!updated.includes(idToAdd)) {
              updated.push(idToAdd);
            }
          });
        }
        return updated;
      });
    }
  };

  const undoShelfLifeRecommendation = () => {
    if (previousShelfLife) {
      // Clear AI values first
      setUseByDays(undefined);
      setBestBeforeDays(undefined);
      setShelfLifeAfterOpeningDays(undefined);

      // Restore user values
      setUseByDays(previousShelfLife.useByDays);
      setBestBeforeDays(previousShelfLife.bestBeforeDays);
      setShelfLifeAfterOpeningDays(previousShelfLife.shelf_life_after_opening_days);
      setSelectedDeclarations(previousShelfLife.declarations);
      
      // Remove AI marking
      setIsShelfLifeFromAi(false);
      setPreviousShelfLife(null);
    } else {
      clearAllShelfLifeData();
    }
    setShelfLifeAiRecommendation(null);
  };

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
    const errorMessage = error instanceof Error ? error.message : String(error);
    const lowerMessage = errorMessage.toLowerCase();
    const isQuotaExceeded = lowerMessage.includes('quota') || 
                            lowerMessage.includes('resource-exhausted') ||
                            lowerMessage.includes('מכסת');

    if (isQuotaExceeded) {
      const msg = operationType === OperationType.LIST || operationType === OperationType.GET
        ? 'מכסת הקריאה היומית של Firestore הסתיימה. אם שידרגת לתוכנית Blaze כרגע, ייתכן שיידרשו מספר דקות לעדכון המערכת. נסה לרענן את הדף.'
        : 'מכסת הכתיבה היומית של Firestore הסתיימה. אם שידרגת לתוכנית Blaze כרגע, ייתכן שיידרשו מספר דקות לעדכון המערכת. נסה לרענן את הדף.';

      const event = new CustomEvent('firestore-quota-exceeded', { 
        detail: { 
          message: msg,
          operationType 
        } 
      });
      window.dispatchEvent(event);
      console.warn('Firestore Quota Exceeded handled gracefully (RecipeBuilder):', errorMessage);
      return;
    }

    const errInfo: FirestoreErrorInfo = {
      error: errorMessage,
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
  const [mobileNutrientEditIndices, setMobileNutrientEditIndices] = useState<number[]>([]);
  
  const toggleMobileNutrientEdit = (index: number) => {
    setMobileNutrientEditIndices(prev => 
      prev.includes(index) ? prev.filter(i => i !== index) : [...prev, index]
    );
  };
  
  const [isIngredientsExpanded, setIsIngredientsExpanded] = useState(false);
  const prevIngredientsExpandedRef = useRef(isIngredientsExpanded);
  useEffect(() => {
    if (prevIngredientsExpandedRef.current && !isIngredientsExpanded) {
      const container = document.getElementById("ingredients-section-container");
      if (container) {
        setTimeout(() => {
          container.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 100);
      }
    }
    prevIngredientsExpandedRef.current = isIngredientsExpanded;
  }, [isIngredientsExpanded]);

  const [isTableColumnsExpanded, setIsTableColumnsExpanded] = useState<boolean>(false);
  const [ingredientFilterQuery, setIngredientFilterQuery] = useState('');

  const filteredSelectedIngredients = useMemo(() => {
    return selectedIngredients
      .map((ing, originalIndex) => ({ ...ing, originalIndex }))
      .filter(item => {
        if (!ingredientFilterQuery) return true;
        const query = ingredientFilterQuery.trim().toLowerCase();
        return (
          item.nameHe.toLowerCase().includes(query) ||
          (item.originalName && item.originalName.toLowerCase().includes(query)) ||
          (item.eNumber && item.eNumber.toLowerCase().includes(query)) ||
          (item.technologicalRole && item.technologicalRole.toLowerCase().includes(query)) ||
          (item.brand && item.brand.toLowerCase().includes(query))
        );
      });
  }, [selectedIngredients, ingredientFilterQuery]);
  const [activeOptionalNutrientIds, setActiveOptionalNutrientIds] = useState<string[]>([]);

  useEffect(() => {
    // Collect all optional nutrient codes that currently have value > 0 and are not mandatory or water
    const mandatoryIds = [
      'energy_kcal',
      'fat_g',
      'saturated_fat_g',
      'trans_fat_g',
      'cholesterol_mg',
      'carbs_g',
      'sugars_g',
      'protein_g',
      'sodium_mg'
    ];

    const currentActive = new Set<string>();
    const allExistingCodes = new Set<string>();

    selectedIngredients.forEach(ing => {
      ing.nutrients?.forEach(nut => {
        const code = nut.code || nut.id;
        if (code) {
          allExistingCodes.add(code);
          const val = Number(nut.value !== undefined ? nut.value : (nut.amount !== undefined ? nut.amount : 0));
          if (val > 0 && !mandatoryIds.includes(code) && code !== 'water_g') {
            currentActive.add(code);
          }
        }
      });
    });

    setActiveOptionalNutrientIds(prev => {
      const next = new Set<string>();
      
      // Keep existing active ones as long as they are still present in at least one selected ingredient
      prev.forEach(id => {
        if (allExistingCodes.has(id)) {
          next.add(id);
        }
      });

      // Add newly active ones
      currentActive.forEach(id => {
        next.add(id);
      });

      const nextArr = Array.from(next);
      // Check for deep equality to prevent infinite rendering cycles
      if (nextArr.length !== prev.length || nextArr.some((val, idx) => val !== prev[idx])) {
        return nextArr;
      }
      return prev;
    });
  }, [selectedIngredients]);

  const visibleNutrients = useMemo(() => {
    if (!isTableColumnsExpanded) return [];

    const mandatoryIds = [
      'energy_kcal',
      'fat_g',
      'saturated_fat_g',
      'trans_fat_g',
      'cholesterol_mg',
      'carbs_g',
      'sugars_g',
      'protein_g',
      'sodium_mg'
    ];

    // 1. Get the 9 mandatory nutrients from ALL_NUTRIENTS
    const mandatoryNutrients = ALL_NUTRIENTS.filter(n => mandatoryIds.includes(n.id));

    // 2. Get the active optional nutrients from ALL_NUTRIENTS
    const optionalNutrients = ALL_NUTRIENTS.filter(n => !mandatoryIds.includes(n.id) && activeOptionalNutrientIds.includes(n.id));

    return [...mandatoryNutrients, ...optionalNutrients];
  }, [activeOptionalNutrientIds, isTableColumnsExpanded]);

  const dashboardNutrients = useMemo(() => {
    const mandatoryIds = [
      'energy_kcal',
      'fat_g',
      'saturated_fat_g',
      'trans_fat_g',
      'cholesterol_mg',
      'carbs_g',
      'sugars_g',
      'protein_g',
      'sodium_mg'
    ];

    const waterNutrient = ALL_NUTRIENTS.find(n => n.id === 'water_g');
    const mandatoryNutrients = mandatoryIds
      .map(id => ALL_NUTRIENTS.find(n => n.id === id))
      .filter((n): n is typeof ALL_NUTRIENTS[0] => !!n);
    const optionalNutrients = ALL_NUTRIENTS.filter(n => !mandatoryIds.includes(n.id) && n.id !== 'water_g' && activeOptionalNutrientIds.includes(n.id));

    const result = [];
    if (waterNutrient) {
      result.push(waterNutrient);
    }
    result.push(...mandatoryNutrients);
    result.push(...optionalNutrients);

    return result;
  }, [activeOptionalNutrientIds]);

  const [showServingOnLabel, setShowServingOnLabel] = useState<boolean>(true);
  const [productionDate, setProductionDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [bestBeforeDays, setBestBeforeDays] = useState<number | undefined>(undefined);
  const [kosherCertification, setKosherCertification] = useState<string>('');
  const [kosherCertifications, setKosherCertifications] = useState<string[]>([]);
  const [kosherType, setKosherType] = useState<'parve' | 'dairy' | 'meat' | null>(null);
  const [selectedKosherTemp, setSelectedKosherTemp] = useState<string>('');
  const [sku, setSku] = useState<string>('');
  const [packagingWeightGrams, setPackagingWeightGrams] = useState<number | undefined>(undefined);
  const [recipeEntities, setRecipeEntities] = useState<EntityDetail[]>([]);
  const [newEntity, setNewEntity] = useState<Partial<EntityDetail>>({ type: 'manufacturer', name: '', address: '' });
  const [useByDays, setUseByDays] = useState<number | undefined>(undefined);
  const [shelfLifeAfterOpeningDays, setShelfLifeAfterOpeningDays] = useState<number | undefined>(undefined);
  const [calorieCalculationMethod, setCalorieCalculationMethod] = useState<'standard' | 'formulated'>('standard');
  const [showNonSensitiveTooltip, setShowNonSensitiveTooltip] = useState(false);
  const [showSensitiveTooltip, setShowSensitiveTooltip] = useState(false);
  const [developmentStatus, setDevelopmentStatus] = useState<'draft' | 'active' | 'archived'>(initialRecipe?.status as any || 'draft');

  const [isCheckingCompliance, setIsCheckingCompliance] = useState(false);
  const [isComplianceApplied, setIsComplianceApplied] = useState(false);
  const [nameBeforeCompliance, setNameBeforeCompliance] = useState<string | null>(null);
  const [complianceResult, setComplianceResult] = useState<{
    isValid: boolean;
    issues: string[];
    recommendations: string[];
    correctedName?: string;
    explanation?: string;
  } | null>(null);
  const [complianceError, setComplianceError] = useState<string | null>(null);

  const checkNameCompliance = async () => {
    if (!name.trim()) {
      setComplianceError('אנא הזן שם למתכון לפני הבדיקה.');
      return;
    }
    if (selectedIngredients.length === 0) {
      setComplianceError('רשימת הרכיבים ריקה. לא ניתן לבצע בדיקת תאימות.');
      return;
    }

    if (onAiAnalysisRun) {
      const allowed = await onAiAnalysisRun();
      if (!allowed) return;
    }

    setIsCheckingCompliance(true);
    setComplianceError(null);
    setComplianceResult(null);
    setIsComplianceApplied(false);

    // Automatically mark matching ingredients QUID checkboxes before AI/compliance check
    const updatedIngredients = autoMarkQidForFeaturedIngredients(selectedIngredients, name);
    setSelectedIngredients(updatedIngredients);

    try {
      const finalProductWeight = netWeight && netWeight > 0 ? netWeight : totalWeight;
      const weightType = netWeight && netWeight > 0 ? 'משקל סופי אחרי בישול/עיבוד' : 'סה"כ משקל חומרי גלם';
      
      // Calculate percentages for QUID
      const ingredientsWithStats = selectedIngredients.map(ing => {
        const percentage = ((ing.weight / finalProductWeight) * 100).toFixed(1);
        return `${ing.nameHe} (${percentage}%)`;
      }).join(', ');
      
      const prompt = `
        נתח את שם המזון (השם המסחרי) "${name}" בהשוואה לרשימת הרכיבים עם אחוזי המשקל שלהם: ${ingredientsWithStats}.
        האחוזים חושבו ביחס ל${weightType}: ${finalProductWeight} גרם.
        
        בצע את הבדיקה על פי הכללים הבאים (תקן ישראלי 1145):
        1. 'עם' לעומת 'בטעם': 
           - אם שם המזון מציין "עם [רכיב]" (למשל: יוגורט עם תות), עליך לוודא שהרכיב אכן מופיע ברשימת הרכיבים. 
           - אם השם מציין "בטעם [רכיב]" (למשל: יוגורט בטעם תות), זה מציין שנעשה שימוש רק בחומרי טעם ללא הרכיב עצמו. וודא שאין הטעיה בשם (למשל אם כתוב "בטעם" אבל הדימוי הויזואלי מרמז על פרי אמיתי).
        2. דרישת QUID (סימון כמותי של רכיבים) ומיקומם:
           - אין להציג או לציין אחוזים (%) או סוגריים עם שיעורי QUID בתוך שם המזון או שם המתכון המסחרי עצמו. שם המזון/שם המתכון המסחרי צריך להיות חופשי ונקי מציון אחוזים.
        3. רישום רכיבי מזון בשם המזון:
           - אם שם המזון כולל רכיבי מזון בשמו (למשל: "עוגת שוקולד עם אגוזים"), יש לפרט את תכולת הרכיב באחוזים QUID ברשימת הרכיבים בלבד ולא בשם המתכון המסחרי.
        4. פטור מדרישת QUID במקרה שהמוצר בנוי מרכיב אחד בלבד:
           - אם המתכון/מוצר בנוי/מורכב מרכיב אחד בלבד (רשימת הרכיבים מכילה רק חומר גלם/רכיב יחיד), מיושם פטור מוחלט ואין כל צורך לציין את שיעור ה-QUID (האחוז בסוגריים) על גבי שם המתכון המסחרי או שם המזון. השם נחשב תקין לחלוטין כמו שהוא, ללא צורך ברישום אחוזים (לדוגמה "דבש" או "שמן זית"). במקרה כזה, וודא שלא להציג הערה או בעיה של חוסר באחוזי QUID בשם.
        
        החזר את התשובה בפורמט JSON בלבד בעברית.
      `;

      const responseSchema = {
        type: "OBJECT",
        properties: {
          isValid: { type: "BOOLEAN" },
          issues: {
            type: "ARRAY",
            items: { type: "STRING" }
          },
          recommendations: {
            type: "ARRAY",
            items: { type: "STRING" }
          },
          correctedName: { type: "STRING" },
          explanation: { type: "STRING" }
        },
        required: ["isValid", "issues", "recommendations", "correctedName", "explanation"]
      };

      const result = await callAiAnalyze(prompt, { responseSchema, recipeName: name });
      const data = extractJsonData(result.text);
      setComplianceResult(data);
    } catch (err) {
      console.error('Compliance check failed:', err);
      const friendlyError = formatAiError(err);
      setComplianceError(friendlyError);
      alert(friendlyError);
    } finally {
      setIsCheckingCompliance(false);
    }
  };

  const sources = useMemo(() => {
    return ['all', ...Array.from(new Set(foods.map(f => f.source).filter(Boolean)))];
  }, [foods]);

  useEffect(() => {
    if (!initialRecipe?.id || (!showNutritionLabel && !showAllergenLabel)) {
      setLabelVersions([]);
      return;
    }

    setIsVersionsLoading(true);
    const q = query(
      collection(db, 'label_versions'), 
      where('recipeId', '==', initialRecipe.id),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setLabelVersions(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as LabelVersion)));
      setIsVersionsLoading(false);
    }, (e) => {
      console.error("Error in label versions snapshot:", e);
      const msg = e.message.toLowerCase();
      if (msg.includes('quota exceeded') || msg.includes('resource-exhausted')) {
        // Silently fail or log, don't crash
        console.warn("Label versions quota exceeded");
      } else {
        handleFirestoreError(e, OperationType.LIST, 'label_versions');
      }
      setIsVersionsLoading(false);
    });

    return () => unsubscribe();
  }, [initialRecipe?.id, showNutritionLabel, showAllergenLabel]);

  const handleSaveAllergenLabelVersion = async (title: string) => {
    if (!initialRecipe?.id) return;
    try {
      const versionData: any = {
        recipeId: initialRecipe.id,
        title,
        type: 'allergen',
        userId,
        content: {
          contains: containsAllergens,
          mayContain: mayContainAllergens
        },
        createdAt: serverTimestamp()
      };
      await addDoc(collection(db, 'label_versions'), versionData);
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

  // Automatic AI Allergen analysis - DISABLED to save quota
  useEffect(() => {
    if (selectedIngredients.length === 0) {
      setAiSuggestions({});
      return;
    }
    // Auto-analysis removed. User must click "Analyze with AI" to avoid hitting daily limits.
  }, [selectedIngredients]); 

  // Automatic AI Declaration analysis - DISABLED to save quota
  useEffect(() => {
    if (selectedIngredients.length === 0) {
      setDeclarationAiSuggestions({});
      return;
    }
    // Auto-analysis removed. User must click "Analyze with AI" to avoid hitting daily limits.
  }, [selectedIngredients, name, netWeight, containsAllergens]); 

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
          calorieCalculationMethod
        },
        userId,
        createdAt: serverTimestamp()
      };
      await addDoc(collection(db, 'label_versions'), versionData);
    } catch (e) {
      console.error("Error saving label version:", e);
      throw e;
    }
  };

  const handleLoadLabelVersion = (version: LabelVersion) => {
    setServingSizes(version.servingSizes || []);
    setManuallySelectedNutrients(new Set(version.selectedNutrients || []));
    setManuallyOverriddenNutrients(new Set(version.selectedNutrients || []));
    if (version.config) {
      if (version.config.calorieCalculationMethod) setCalorieCalculationMethod(version.config.calorieCalculationMethod);
      if ((version.config as any).useLabValues) setUseLabValues((version.config as any).useLabValues);
      if ((version.config as any).labValues) setLabValues((version.config as any).labValues);
    }
    if (version.servingSizes && version.servingSizes.length > 0) {
      setCurrentServingInput(version.servingSizes[0]);
    }
  };

  const isIngredientInProductName = (ingName: string | undefined, currentName?: string) => {
    const testName = currentName !== undefined ? currentName : name;
    if (!testName || !ingName) return false;
    const recipeName = testName.toLowerCase().trim();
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

  const autoMarkQidForFeaturedIngredients = (ingredientsList: RecipeIngredient[], currentName: string) => {
    if (ingredientsList.length === 0) return ingredientsList;
    return ingredientsList.map(ing => {
      if (ing.isServingScenario) {
        return {
          ...ing,
          showQidOnLabel: false,
          percentage: undefined,
          QUIDString: undefined
        };
      }
      const isMatch = isIngredientInProductName(ing.nameHe, currentName);
      let updatedSubIngredients = ing.subIngredients;
      if (ing.subIngredients && ing.subIngredients.length > 0) {
        updatedSubIngredients = ing.subIngredients.map(sub => {
          const isSubMatch = isIngredientInProductName(sub.nameHe, currentName);
          if (isSubMatch) {
            return { ...sub, showQidOnLabel: true };
          }
          return sub;
        });
      }

      if (isMatch) {
        return {
          ...ing,
          showQidOnLabel: true,
          subIngredients: updatedSubIngredients
        };
      }
      if (updatedSubIngredients !== ing.subIngredients) {
        return {
          ...ing,
          subIngredients: updatedSubIngredients
        };
      }
      return ing;
    });
  };

  const parsePercentFromName = (ingName: string | undefined): number | undefined => {
    if (!name || !ingName) return undefined;
    const cleanName = name.toLowerCase().trim();
    const words = ingName.toLowerCase().split(/[\s,.\-()]+/).filter(w => w.length >= 3);
    if (words.length === 0) return undefined;
    
    for (const word of words) {
      // Check for word followed by (X%) or X% in name
      const regex1 = new RegExp(`${word}\\s*\\(?\\s*(\\d+(?:\\.\\d+)?)\\s*%\\s*\\)?`, 'i');
      const match1 = cleanName.match(regex1);
      if (match1 && match1[1]) {
        return parseFloat(match1[1]);
      }
      // Check for (X%) followed by word
      const regex2 = new RegExp(`\\(?\\s*(\\d+(?:\\.\\d+)?)\\s*%\\s*\\)?\\s*${word}`, 'i');
      const match2 = cleanName.match(regex2);
      if (match2 && match2[1]) {
        return parseFloat(match2[1]);
      }
    }
    return undefined;
  };

  const getLevenshteinDistance = (a: string, b: string): number => {
    const matrix = Array.from({ length: a.length + 1 }, (_, i) => 
      Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
    );
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        if (a[i - 1] === b[j - 1]) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j] + 1, // deletion
            matrix[i][j - 1] + 1, // insertion
            matrix[i - 1][j - 1] + 1 // substitution
          );
        }
      }
    }
    return matrix[a.length][b.length];
  };

  const autoSyncRecipeName = (currentName: string, ingredients: RecipeIngredient[], netW: number, totalW: number): string => {
    if (!currentName) return currentName;
    
    // Clean up any existing QUID/percentages from the recipe name to keep it free of percentages
    let cleanName = currentName;
    cleanName = cleanName.replace(/\s*\(\s*\d+(?:\.\d+)?\s*%\s*\)/g, '');
    cleanName = cleanName.replace(/\s*\d+(?:\.\d+)?\s*%/g, '');
    
    return cleanName;
  };

  const syncNameWithIngredientPercentage = (ingName: string, correctPercentage: number) => {
    setName(prevName => {
      const words = ingName.split(/[\s,.\-()]+/).filter(w => w.length >= 3);
      if (words.length === 0) return prevName;
      
      let updatedName = prevName;
      const wordInName = words.find(w => new RegExp(w, 'i').test(updatedName));
      if (wordInName) {
        const pattern = new RegExp(`(${wordInName}[\\u0590-\\u05fe\\s\\-]*)\\(\\s*\\d+(?:\\.\\d+)?\\s*%\\s*\\)`, 'i');
        const match = updatedName.match(pattern);
        
        if (match) {
          updatedName = updatedName.replace(pattern, `$1(${correctPercentage}%)`);
        } else {
          const wordPattern = new RegExp(`(${wordInName})`, 'i');
          updatedName = updatedName.replace(wordPattern, `$1 (${correctPercentage}%)`);
        }
      }
      return updatedName;
    });
  };

  const syncAllQuidsInName = () => {
    if (selectedIngredients.length <= 1) {
      // In case of a single ingredient, do not show QUID
      let cleanName = name;
      cleanName = cleanName.replace(/\s*\(\s*\d+(?:\.\d+)?\s*%\s*\)/g, '');
      cleanName = cleanName.replace(/\s*\d+(?:\.\d+)?\s*%/g, '');
      setName(cleanName);
      return;
    }
    let updatedName = name;
    selectedIngredients
      .filter(ing => !ing.isServingScenario)
      .forEach(ing => {
        const isQidNeeded = isIngredientInProductName(ing.nameHe);
      if (!isQidNeeded) return;
      
      const currentNet = netWeight || totalWeight;
      if (currentNet <= 0) return;
      const rounded = Math.round((ing.weight / currentNet) * 100);
      
      const words = ing.nameHe.split(/[\s,.\-()]+/).filter(w => w.length >= 3);
      if (words.length === 0) return;
      
      const wordInName = words.find(w => new RegExp(w, 'i').test(updatedName));
      if (wordInName) {
        const pattern = new RegExp(`(${wordInName}[\\u0590-\\u05fe\\s\\-]*)\\(\\s*\\d+(?:\\.\\d+)?\\s*%\\s*\\)`, 'i');
        const match = updatedName.match(pattern);
        
        if (match) {
          updatedName = updatedName.replace(pattern, `$1(${rounded}%)`);
        } else {
          const wordPattern = new RegExp(`(${wordInName})`, 'i');
          updatedName = updatedName.replace(wordPattern, `$1 (${rounded}%)`);
        }
      }
    });
    setName(updatedName);
  };

  const quidSyncStatus = {
    hasMismatches: false,
    missingCount: 0,
    missingQuids: [] as string[],
    mismatchedIngredients: [] as { name: string, parsed: number, calculated: number }[],
    isFullySynced: true
  };

  const getSubAllergenId = (parentAllergenId: string, text: string): string => {
    const norm = text.toLowerCase();
    if (parentAllergenId === '1') {
      if (norm.includes('חיטה')) return '1_wheat';
      if (norm.includes('כוסמין')) return '1_spelt';
      if (norm.includes('קמוט')) return '1_kamut';
      if (norm.includes('שיפון')) return '1_rye';
      if (norm.includes('שעורה')) return '1_barley';
      if (norm.includes('שיבולת שועל') || norm.includes('שבולת שועל')) return '1_oats';
      return '1_wheat';
    }
    if (parentAllergenId === '8') {
      if (norm.includes('שקד')) return '8_almond';
      if (norm.includes('לוז')) return '8_hazelnut';
      if (norm.includes('מלך')) return '8_walnut';
      if (norm.includes('קשיו')) return '8_cashew';
      if (norm.includes('פקאן')) return '8_pecan';
      if (norm.includes('ברזיל')) return '8_brazil';
      if (norm.includes('פיסטוק')) return '8_pistachio';
      if (norm.includes('מקדמיה')) return '8_macadamia';
      return '8_almond';
    }
    return parentAllergenId;
  };

  const expandedAllergens = useMemo(() => {
    const result: AllergenMaster[] = [];
    allergens.forEach(a => {
      if (a.id === '1') {
        result.push(
          { id: '1_wheat', name_he: 'חיטה (גלוטן)', name_en: 'Wheat (gluten)', eu_ref_code: 'Annex II 1a', is_active: true },
          { id: '1_spelt', name_he: 'כוסמין (גלוטן)', name_en: 'Spelt (gluten)', eu_ref_code: 'Annex II 1b', is_active: true },
          { id: '1_kamut', name_he: 'קמוט (גלוטן)', name_en: 'Kamut (gluten)', eu_ref_code: 'Annex II 1c', is_active: true },
          { id: '1_rye', name_he: 'שיפון (גלוטן)', name_en: 'Rye (gluten)', eu_ref_code: 'Annex II 1d', is_active: true },
          { id: '1_barley', name_he: 'שעורה (גלוטן)', name_en: 'Barley (gluten)', eu_ref_code: 'Annex II 1e', is_active: true },
          { id: '1_oats', name_he: 'שיבולת שועל (גלוטן)', name_en: 'Oats (gluten)', eu_ref_code: 'Annex II 1f', is_active: true }
        );
      } else if (a.id === '8') {
        result.push(
          { id: '8_almond', name_he: 'שקד', name_en: 'Almond', eu_ref_code: 'Annex II 8a', is_active: true },
          { id: '8_hazelnut', name_he: 'אגוז לוז', name_en: 'Hazelnut', eu_ref_code: 'Annex II 8b', is_active: true },
          { id: '8_walnut', name_he: 'אגוז מלך', name_en: 'Walnut', eu_ref_code: 'Annex II 8c', is_active: true },
          { id: '8_cashew', name_he: 'אגוז קשיו', name_en: 'Cashew', eu_ref_code: 'Annex II 8d', is_active: true },
          { id: '8_pecan', name_he: 'אגוז פקאן', name_en: 'Pecan', eu_ref_code: 'Annex II 8e', is_active: true },
          { id: '8_brazil', name_he: 'אגוז ברזיל', name_en: 'Brazil nut', eu_ref_code: 'Annex II 8f', is_active: true },
          { id: '8_pistachio', name_he: 'פיסטוק', name_en: 'Pistachio', eu_ref_code: 'Annex II 8g', is_active: true },
          { id: '8_macadamia', name_he: 'אגוז מקדמיה', name_en: 'Macadamia', eu_ref_code: 'Annex II 8h', is_active: true }
        );
      } else {
        result.push(a);
      }
    });
    return result;
  }, [allergens]);

  const allergenUsage = useMemo<Record<string, { contains: Set<string>, mayContain: Set<string> }>>(() => {
    const usage: Record<string, { contains: Set<string>, mayContain: Set<string> }> = {};

    selectedIngredients
      .filter(ing => !ing.isServingScenario)
      .forEach(ing => {
        const ingName = ing.nameHe.toLowerCase();
      
      // 1. Keyword analysis
      const triggeredByKeywords = new Set<string>();
      const exemptedAllergens = new Set<string>();

      allergenKeywords.forEach(kw => {
        if (ingName.includes(kw.keyword.toLowerCase())) {
          const subId = getSubAllergenId(kw.allergen_id as string, kw.keyword);
          if (kw.is_exemption) {
            exemptedAllergens.add(subId);
            exemptedAllergens.add(kw.allergen_id as string);
          } else {
            triggeredByKeywords.add(subId);
          }
        }
      });

      triggeredByKeywords.forEach(allergenId => {
        if (!exemptedAllergens.has(allergenId)) {
          if (!usage[allergenId]) usage[allergenId] = { contains: new Set(), mayContain: new Set() };
          usage[allergenId].contains.add(ing.nameHe);
        }
      });

      // 2. Ingredient database and direct ingredient allergen selections analysis
      const food = foods.find(f => f.id === ing.foodId);
      const ingredientContainsAllergens = Array.from(new Set([
        ...(food?.containsAllergens || []),
        ...((ing as any).containsAllergens || []),
        ...((ing as any).contains_allergens || [])
      ]));

      const ingredientMayContainAllergens = Array.from(new Set([
        ...(food?.mayContainAllergens || []),
        ...((ing as any).mayContainAllergens || []),
        ...((ing as any).may_contain_allergens || [])
      ]));

      ingredientContainsAllergens.forEach(allergenId => {
        const subIds: string[] = [];
        if (allergenId === '1') {
          if (ingName.includes('חיטה')) subIds.push('1_wheat');
          if (ingName.includes('כוסמין')) subIds.push('1_spelt');
          if (ingName.includes('קמוט')) subIds.push('1_kamut');
          if (ingName.includes('שיפון')) subIds.push('1_rye');
          if (ingName.includes('שעורה')) subIds.push('1_barley');
          if (ingName.includes('שיבולת שועל')) subIds.push('1_oats');
          if (subIds.length === 0) subIds.push('1_wheat');
        } else if (allergenId === '8') {
          if (ingName.includes('שקד')) subIds.push('8_almond');
          if (ingName.includes('לוז')) subIds.push('8_hazelnut');
          if (ingName.includes('מלך')) subIds.push('8_walnut');
          if (ingName.includes('קשיו')) subIds.push('8_cashew');
          if (ingName.includes('פקאן')) subIds.push('8_pecan');
          if (ingName.includes('ברזיל')) subIds.push('8_brazil');
          if (ingName.includes('פיסטוק')) subIds.push('8_pistachio');
          if (ingName.includes('מקדמיה')) subIds.push('8_macadamia');
          if (subIds.length === 0) subIds.push('8_almond');
        } else {
          subIds.push(allergenId);
        }

        subIds.forEach(subId => {
          if (!usage[subId]) usage[subId] = { contains: new Set(), mayContain: new Set() };
          usage[subId].contains.add(ing.nameHe);
        });
      });

      ingredientMayContainAllergens.forEach(allergenId => {
        const subIds: string[] = [];
        if (allergenId === '1') {
          if (ingName.includes('חיטה')) subIds.push('1_wheat');
          if (ingName.includes('כוסמין')) subIds.push('1_spelt');
          if (ingName.includes('קמוט')) subIds.push('1_kamut');
          if (ingName.includes('שיפון')) subIds.push('1_rye');
          if (ingName.includes('שעורה')) subIds.push('1_barley');
          if (ingName.includes('שיבולת שועל')) subIds.push('1_oats');
          if (subIds.length === 0) subIds.push('1_wheat');
        } else if (allergenId === '8') {
          if (ingName.includes('שקד')) subIds.push('8_almond');
          if (ingName.includes('לוז')) subIds.push('8_hazelnut');
          if (ingName.includes('מלך')) subIds.push('8_walnut');
          if (ingName.includes('קשיו')) subIds.push('8_cashew');
          if (ingName.includes('פקאן')) subIds.push('8_pecan');
          if (ingName.includes('ברזיל')) subIds.push('8_brazil');
          if (ingName.includes('פיסטוק')) subIds.push('8_pistachio');
          if (ingName.includes('מקדמיה')) subIds.push('8_macadamia');
          if (subIds.length === 0) subIds.push('8_almond');
        } else {
          subIds.push(allergenId);
        }

        subIds.forEach(subId => {
          if (!usage[subId]) usage[subId] = { contains: new Set(), mayContain: new Set() };
          if (!usage[subId].contains.has(ing.nameHe)) {
            usage[subId].mayContain.add(ing.nameHe);
          }
        });
      });
    });

    return usage;
  }, [selectedIngredients, allergenKeywords, foods]);

  const analyzeSingleIngredientAllergens = (ingredientNameHe: string, foodId: string) => {
    const detected: { name: string; reason: string }[] = [];
    const ingName = ingredientNameHe.toLowerCase();

    // 1. Keyword check
    allergenKeywords.forEach(kw => {
      if (ingName.includes(kw.keyword.toLowerCase())) {
        const subId = getSubAllergenId(kw.allergen_id as string, kw.keyword);
        const allergen = expandedAllergens.find(a => a.id === subId);
        if (allergen && !kw.is_exemption) {
          detected.push({
            name: allergen.name_he,
            reason: `מילת מפתח Annex II: "${kw.keyword}"`
          });
        }
      }
    });

    // 2. Database check
    const food = foods.find(f => f.id === foodId);
    if (food) {
      food.containsAllergens?.forEach(allergenId => {
        const subId = getSubAllergenId(allergenId, ingredientNameHe);
        const allergen = expandedAllergens.find(a => a.id === subId);
        if (allergen) {
          if (!detected.some(d => d.name === allergen.name_he)) {
            detected.push({
              name: allergen.name_he,
              reason: `זיהוי ערך במאגר עבור הרכיב`
            });
          }
        }
      });
      food.mayContainAllergens?.forEach(allergenId => {
        const subId = getSubAllergenId(allergenId, ingredientNameHe);
        const allergen = expandedAllergens.find(a => a.id === subId);
        if (allergen) {
          if (!detected.some(d => d.name === `${allergen.name_he} (עלול להכיל)`)) {
            detected.push({
              name: `${allergen.name_he} (עלול להכיל)`,
              reason: `הצהרת ספק "עלול להכיל" במאגר`
            });
          }
        }
      });
    }

    return detected;
  };

  const getAllergenDetectionDetails = (allergenId: string) => {
    const usage = allergenUsage[allergenId];
    if (!usage) return null;

    const containsIngs = Array.from(usage.contains);
    const mayContainIngs = Array.from(usage.mayContain);

    if (containsIngs.length > 0) {
      const dbIngs: string[] = [];
      const kwIngs: string[] = [];
      const matchedKws: string[] = [];

      selectedIngredients.forEach(ing => {
        const ingName = ing.nameHe.toLowerCase();
        
        // 1. Keyword check
        allergenKeywords.forEach(kw => {
          if (ingName.includes(kw.keyword.toLowerCase())) {
            const subId = getSubAllergenId(kw.allergen_id as string, kw.keyword);
            if (subId === allergenId && !kw.is_exemption) {
              kwIngs.push(ing.nameHe);
              matchedKws.push(kw.keyword);
            }
          }
        });

        // 2. Database check
        const food = foods.find(f => f.id === ing.foodId);
        if (food && food.containsAllergens) {
          food.containsAllergens.forEach(rawId => {
            const subIds: string[] = [];
            if (rawId === '1') {
              if (ingName.includes('חיטה')) subIds.push('1_wheat');
              if (ingName.includes('כוסמין')) subIds.push('1_spelt');
              if (ingName.includes('קמוט')) subIds.push('1_kamut');
              if (ingName.includes('שיפון')) subIds.push('1_rye');
              if (ingName.includes('שעורה')) subIds.push('1_barley');
              if (ingName.includes('שיבולת שועל') || ingName.includes('שבולת שועל')) subIds.push('1_oats');
              if (subIds.length === 0) subIds.push('1_wheat');
            } else if (rawId === '8') {
              if (ingName.includes('שקד')) subIds.push('8_almond');
              if (ingName.includes('לוז')) subIds.push('8_hazelnut');
              if (ingName.includes('מלך')) subIds.push('8_walnut');
              if (ingName.includes('קשיו')) subIds.push('8_cashew');
              if (ingName.includes('פקאן')) subIds.push('8_pecan');
              if (ingName.includes('ברזיל')) subIds.push('8_brazil');
              if (ingName.includes('פיסטוק')) subIds.push('8_pistachio');
              if (ingName.includes('מקדמיה')) subIds.push('8_macadamia');
              if (subIds.length === 0) subIds.push('8_almond');
            } else {
              subIds.push(rawId);
            }
            if (subIds.includes(allergenId)) {
              dbIngs.push(ing.nameHe);
            }
          });
        }
      });

      const uniqueDbIngs = Array.from(new Set(dbIngs));
      const uniqueKwIngs = Array.from(new Set(kwIngs));
      const uniqueKws = Array.from(new Set(matchedKws));

      let explanation = "";
      if (uniqueKws.length > 0) {
        explanation += `מילת מפתח Annex II "${uniqueKws.join(', ')}" (ברכיב: ${uniqueKwIngs.join(', ')})`;
      }
      if (uniqueDbIngs.length > 0) {
        if (explanation) explanation += " + ";
        explanation += `מקור: ${uniqueDbIngs.join(', ')}`;
      }

      if (!explanation) {
        explanation = `מקור: ${containsIngs.join(', ')}`;
      }

      return {
        type: 'contains',
        explanation,
        ingredients: containsIngs,
        source: uniqueKws.length > 0 ? 'Annex II Keyword' : 'Database mapping'
      };
    }

    if (mayContainIngs.length > 0) {
      return {
        type: 'mayContain',
        explanation: `מקור (עלול להכיל): ${mayContainIngs.join(', ')}`,
        ingredients: mayContainIngs,
        source: 'Database mapping (may contain)'
      };
    }

    return null;
  };

  useEffect(() => {
    if (selectedIngredients.length === 0) return;
    
    const nextContains = new Set(containsAllergens);
    const nextMayContain = new Set(mayContainAllergens);
    const nextExplanations = { ...allergenExplanations };
    let changed = false;

    Object.keys(allergenUsage).forEach(id => {
      const usage = allergenUsage[id];
      if (usage.contains.size > 0) {
        if (!nextContains.has(id)) {
          nextContains.add(id);
          changed = true;
        }
        if (nextMayContain.has(id)) {
          nextMayContain.delete(id);
          changed = true;
        }
        
        // Always ensure or update explanation to clarify source component as requested
        const ingredients = Array.from(usage.contains);
        const explanationText = `מקור: ${ingredients.join(', ')}`;
        if (!nextExplanations[id] || nextExplanations[id].explanation !== explanationText) {
          nextExplanations[id] = {
             source: 'ingredient',
             explanation: explanationText
          };
          changed = true;
        }
      } else if (usage.mayContain.size > 0 && !nextContains.has(id)) {
        if (!nextMayContain.has(id)) {
          nextMayContain.add(id);
          changed = true;
        }
        
        // Always ensure or update explanation to clarify source component as requested
        const ingredients = Array.from(usage.mayContain);
        const explanationText = `מקור (עלול להכיל): ${ingredients.join(', ')}`;
        if (!nextExplanations[id] || nextExplanations[id].explanation !== explanationText) {
          nextExplanations[id] = {
             source: 'ingredient',
             explanation: explanationText
          };
          changed = true;
        }
      }
    });

    if (changed) {
      setContainsAllergens(Array.from(nextContains));
      setMayContainAllergens(Array.from(nextMayContain));
      setAllergenExplanations(nextExplanations);
    }
  }, [allergenUsage]);

  // Helper to check if ingredient form is safe from choking danger (Israeli Standard child safety SI 1145)
  const isGroundOrProcessedForChoking = (nameHe: string): boolean => {
    const nameLower = nameHe.toLowerCase();
    const groundKeywords = [
      'קמח', 'אבקה', 'אבקת', 'מחית', 'מחיות', 'ממרח', 'ממרחי', 'חמאה', 'חמאת',
      'טחון', 'טחונים', 'טחונה', 'טחונות', 'שמן', 'שמנים', 'חלב', 'משקה', 'רוטב',
      'סירופ', 'גולמי', 'גולמית', 'טחינה'
    ];
    return groundKeywords.some(kw => nameLower.includes(kw));
  };

  // Check if allergen ID/name represents an allergen prone to choking (e.g. nuts, peanuts, sesame seeds)
  const isChokingProneAllergen = (id: string, nameHe: string): boolean => {
    const idStr = String(id);
    const nHe = String(nameHe).toLowerCase();
    return (
      idStr === '8' || idStr.startsWith('8_') ||
      idStr === '5' || idStr.startsWith('5_') ||
      idStr === '11' || idStr.startsWith('11_') ||
      nHe.includes('שקד') || nHe.includes('אגוז') || 
      nHe.includes('פיסטוק') || nHe.includes('בוטנים') || 
      nHe.includes('שומשום') || nHe.includes('פקאן') || 
      nHe.includes('מקדמיה')
    );
  };

  // Evaluate if a prone allergen is fully exempted due to processed form
  const checkIfAllergenExemptFromChoking = (allergenId: string, allergenNameHe: string) => {
    if (!isChokingProneAllergen(allergenId, allergenNameHe)) {
      return { isProne: false, isExempt: false, ingredients: [] };
    }
    const usage = allergenUsage[allergenId];
    if (!usage) {
      return { isProne: true, isExempt: false, ingredients: [] };
    }
    const allIngs = [...Array.from(usage.contains), ...Array.from(usage.mayContain)] as string[];
    if (allIngs.length === 0) {
      return { isProne: true, isExempt: false, ingredients: [] };
    }
    const isExempt = allIngs.every(ingName => isGroundOrProcessedForChoking(ingName));
    return { isProne: true, isExempt, ingredients: allIngs };
  };

  // Determine whether there's any active choking hazard warning requirement in current recipe
  const hasActiveChokingHazard = () => {
    const activeIngredients = selectedIngredients.filter(ing => !ing.isServingScenario);
    if (activeIngredients.length === 0) return false;

    // 1. Swallowing / choking fruit or candy check
    const chokingKeywords = [
      'ענבים', 'פופקורן', 'סוכריות קשות', 'סוכריה קשה', 'צימוק', 'צימוקים', 'חמוציות', 'עגבניות שרי'
    ];
    const hasWholeChokingFruitOrCandy = activeIngredients.some(ing => {
      const nameLower = ing.nameHe.toLowerCase();
      return chokingKeywords.some(kw => nameLower.includes(kw)) && !isGroundOrProcessedForChoking(ing.nameHe);
    });

    if (hasWholeChokingFruitOrCandy) return true;

    // 2. Nut allergens check
    let hasProneAllergen = false;
    let allProneAreExempt = true;

    expandedAllergens.forEach(allergen => {
      if (containsAllergens.includes(allergen.id!) || mayContainAllergens.includes(allergen.id!)) {
        const status = checkIfAllergenExemptFromChoking(allergen.id!, allergen.name_he);
        if (status.isProne) {
          hasProneAllergen = true;
          if (!status.isExempt) {
            allProneAreExempt = false;
          }
        }
      }
    });

    if (hasProneAllergen && !allProneAreExempt) {
      return true;
    }

    // 3. Fallback raw ingredient names in recipe in case allergen is not ticked but ingredient name implies whole nuts
    const rawNutsKeywords = ['שקד', 'בוטן', 'שומשום', 'פקאן', 'פיסטוק', 'אגוז לוז', 'אגוז מלך', 'קשיו', 'מקדמיה', 'ברזיל'];
    const hasWholeNutInIngredients = activeIngredients.some(ing => {
      const nameLower = ing.nameHe.toLowerCase();
      return rawNutsKeywords.some(kw => nameLower.includes(kw)) && !isGroundOrProcessedForChoking(ing.nameHe);
    });

    if (hasWholeNutInIngredients) return true;

    return false;
  };

  // Active child-safety (choking warning 'סכנת חנק') suppress guard useEffect
  useEffect(() => {
    if (selectedDeclarations.length === 0) return;
    const chokingDecl = declarations.find(d => d.text.includes("חנק") || d.id === 'decl_choking' || d.id === 'choking');
    if (chokingDecl && selectedDeclarations.includes(chokingDecl.id!)) {
      if (!hasActiveChokingHazard()) {
        setSelectedDeclarations(prev => prev.filter(id => id !== chokingDecl.id));
        console.log("Automatically removed 'אזהרת חנק לילדים' as all nuts/seeds in recipe are finely ground/exempt.");
      }
    }
  }, [selectedIngredients, containsAllergens, selectedDeclarations, declarations]);

  const isOrderCorrect = useMemo(() => {
    let foundServing = false;
    for (const ing of selectedIngredients) {
      if (ing.isServingScenario) {
        foundServing = true;
      } else if (foundServing) {
        return false; // Non-serving-scenario ingredient appeared after a serving-scenario ingredient
      }
    }

    const standardIngs = selectedIngredients.filter(ing => !ing.isServingScenario);
    const servingIngs = selectedIngredients.filter(ing => ing.isServingScenario);

    if (standardIngs.length > 1) {
      for (let i = 0; i < standardIngs.length - 1; i++) {
        if (standardIngs[i].weight < standardIngs[i + 1].weight) {
          return false;
        }
      }
    }

    if (servingIngs.length > 1) {
      for (let i = 0; i < servingIngs.length - 1; i++) {
        if (servingIngs[i].weight < servingIngs[i + 1].weight) {
          return false;
        }
      }
    }

    return true;
  }, [selectedIngredients]);

  // Automatically sort ingredients if the order is incorrect (e.g. after adding or editing weight)
  useEffect(() => {
    if (!isOrderCorrect && selectedIngredients.length > 1) {
      const standard = [...selectedIngredients]
        .filter(ing => !ing.isServingScenario)
        .sort((a, b) => b.weight - a.weight);
      const serving = [...selectedIngredients]
        .filter(ing => ing.isServingScenario)
        .sort((a, b) => b.weight - a.weight);
      
      const sorted = [...standard, ...serving];
      
      let changed = false;
      if (sorted.length === selectedIngredients.length) {
        for (let i = 0; i < sorted.length; i++) {
          if (
            sorted[i].instanceId !== selectedIngredients[i].instanceId || 
            sorted[i].weight !== selectedIngredients[i].weight
          ) {
            changed = true;
            break;
          }
        }
      } else {
        changed = true;
      }
      
      if (changed) {
        setSelectedIngredients(sorted);
        setError(null);
      }
    }
  }, [selectedIngredients, isOrderCorrect]);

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
    const standard = [...selectedIngredients].filter(ing => !ing.isServingScenario).sort((a, b) => b.weight - a.weight);
    const serving = [...selectedIngredients].filter(ing => ing.isServingScenario).sort((a, b) => b.weight - a.weight);
    setSelectedIngredients([...standard, ...serving]);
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

  // Keep the commercial recipe name synchronized with QUID percentages and exact spelling of ingredient names
  useEffect(() => {
    setName(prevName => {
      if (!prevName) return prevName;
      const synced = autoSyncRecipeName(prevName, selectedIngredients, netWeight, totalWeight);
      return synced !== prevName ? synced : prevName;
    });
  }, [selectedIngredients, netWeight, totalWeight]);

  // Automatically mark matching ingredients as QUID (showQidOnLabel = true)
  // in real time whenever the commercial recipe name or ingredients list changes.
  useEffect(() => {
    if (!name || selectedIngredients.length === 0) return;
    
    let changed = false;
    const updatedIngredients = selectedIngredients.map(ing => {
      const isMatch = isIngredientInProductName(ing.nameHe, name);
      let updatedSubIngredients = ing.subIngredients;
      let subChanged = false;
      if (ing.subIngredients && ing.subIngredients.length > 0) {
        const mappedSub = ing.subIngredients.map(sub => {
          const isSubMatch = isIngredientInProductName(sub.nameHe, name);
          if (isSubMatch && !sub.showQidOnLabel) {
            subChanged = true;
            return { ...sub, showQidOnLabel: true };
          }
          return sub;
        });
        if (subChanged) {
          updatedSubIngredients = mappedSub;
          changed = true;
        }
      }

      if (isMatch && !ing.showQidOnLabel) {
        changed = true;
        return {
          ...ing,
          showQidOnLabel: true,
          subIngredients: updatedSubIngredients
        };
      }
      if (subChanged) {
        return {
          ...ing,
          subIngredients: updatedSubIngredients
        };
      }
      return ing;
    });

    if (changed) {
      setSelectedIngredients(updatedIngredients);
    }
  }, [name, selectedIngredients]);

  // Dynamic synchronization of composite sub-ingredients from foods database
  useEffect(() => {
    if (foods.length === 0 || selectedIngredients.length === 0) return;
    
    let changed = false;
    const updatedIngredients = selectedIngredients.map(ing => {
      const dbFood = foods.find(f => f.id === ing.foodId || (f.recipeId && f.recipeId === ing.foodId));
      if (dbFood && dbFood.isCompositeIngredient) {
        // If the database food has subIngredients, and they are different, update them
        const dbSubsJson = JSON.stringify(dbFood.subIngredients || []);
        const ingSubsJson = JSON.stringify(ing.subIngredients || []);
        if (dbSubsJson !== ingSubsJson || !ing.isCompositeIngredient) {
          changed = true;
          return {
            ...ing,
            isCompositeIngredient: true,
            subIngredients: dbFood.subIngredients || []
          };
        }
      }
      return ing;
    });

    if (changed) {
      setSelectedIngredients(updatedIngredients);
    }
  }, [foods, selectedIngredients]);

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
      setCurrentRecipeId(initialRecipe.id);
      setName(initialRecipe.name);
      setNameArabic(initialRecipe.nameArabic || '');
      setNetWeight(initialRecipe.netWeight);
      setSelectedCookingFactorId(initialRecipe.cooking_factor_id || '');
      setSelectedFoodCategoryId(initialRecipe.food_category_id || '');
      setServingCookingFactorId(initialRecipe.serving_cooking_factor_id || '');
      setServingFoodCategoryId(initialRecipe.serving_food_category_id || '');
      setServingNetWeight(initialRecipe.serving_net_weight);
      setIsCompositeIngredient(!!initialRecipe.isCompositeIngredient);
      setLinkedFoodId(initialRecipe.linkedFoodId);
      setStatus(initialRecipe.status || 'draft');
      setDevelopmentStatus(initialRecipe.status || 'draft');
      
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
        setManuallyOverriddenNutrients(new Set(initialRecipe.labelConfig.selectedNutrients || []));
        
        // Migrate serving sizes
        const configServingSizes = initialRecipe.labelConfig?.servingSizes || [];
        const migratedSizes: CustomServing[] = configServingSizes.map((s: any) => {
          if (typeof s === 'number') {
            return { id: Math.random().toString(36).substring(2, 9), description: `מנה ${s}ג'`, weight: s };
          }
          return s;
        });

        // Also migrate the old main serving if it exists
        if (initialRecipe.servingWeightGrams) {
          const mainExists = migratedSizes.some(s => s.weight === initialRecipe.servingWeightGrams);
          if (!mainExists) {
            migratedSizes.unshift({
              id: 'legacy-main',
              description: initialRecipe.servingDescription || 'מנה',
              weight: initialRecipe.servingWeightGrams,
              numServings: initialRecipe.numServings
            });
          }
        }
        setServingSizes(migratedSizes.filter(s => s.weight !== 100));

        setCurrentServingInput(initialRecipe.labelConfig.servingSize);
        setShowNutritionLabel(initialRecipe.labelConfig.showLabel);
        setIsArabicEnabled(initialRecipe.labelConfig.arabicEnabled || false);
        setIsPrintIngredientsEnabled(initialRecipe.labelConfig.printIngredientsEnabled ?? true);
        setIsPrintLabelEnabled(initialRecipe.labelConfig.printLabelEnabled ?? true);
        setIsPrintFopEnabled(initialRecipe.labelConfig.printFopEnabled ?? true);
        setIsPrintAllergensEnabled(initialRecipe.labelConfig.printAllergensEnabled ?? true);
        setIsPrintDeclarationsEnabled(initialRecipe.labelConfig.printDeclarationsEnabled ?? true);
        setIsPrintExpirationEnabled(initialRecipe.labelConfig.printExpirationEnabled ?? true);
        setIsDateOmitedWithImprintText(initialRecipe.labelConfig.isDateOmitedWithImprintText || false);
        setIsPrintKosherEnabled(initialRecipe.labelConfig.printKosherEnabled ?? true);
        setIsPrintEntitiesEnabled(initialRecipe.labelConfig.printEntitiesEnabled ?? true);
        setIsPrintPreparationInstructionsEnabled(initialRecipe.labelConfig.printPreparationInstructionsEnabled ?? true);
        setCalorieCalculationMethod(initialRecipe.labelConfig.calorieCalculationMethod || 'standard');
        setUseLabValues(initialRecipe.labelConfig.useLabValues || {});
        setLabValues(initialRecipe.labelConfig.labValues || {});
        setUseServingLabValues(initialRecipe.labelConfig.useServingLabValues || {});
        setServingLabValues(initialRecipe.labelConfig.servingLabValues || {});
      }
      setContainsAllergens(initialRecipe.containsAllergens || (initialRecipe as any).contains_allergens || []);
      setMayContainAllergens(initialRecipe.mayContainAllergens || (initialRecipe as any).may_contain_allergens || []);
      setAllergenExplanations(initialRecipe.allergenExplanations || {});
      setSelectedDeclarations(initialRecipe.declarations || []);
      
      // New weights and output fields
      setProductionDate(initialRecipe.productionDate || '');
      setBestBeforeDays(initialRecipe.bestBeforeDays);
      setKosherCertification(initialRecipe.kosherCertification || '');
      setKosherCertifications(initialRecipe.kosherCertifications || (initialRecipe.kosherCertification ? [initialRecipe.kosherCertification] : []));
      setKosherType(initialRecipe.kosherType || null);
      setSku(initialRecipe.sku || '');
      setPackagingWeightGrams(initialRecipe.packagingWeightGrams);
      setRecipeEntities(initialRecipe.entities || []);
      setUseByDays(initialRecipe.useByDays);
      setShelfLifeAfterOpeningDays(initialRecipe.shelfLifeAfterOpeningDays);
      setProductDescription(initialRecipe.productDescription || '');
      setProjectName(initialRecipe.projectName || '');
      setLabelInstructions(initialRecipe.labelInstructions || '');
      const isLiq = initialRecipe.isLiquid || false;
      setIsLiquid(isLiq);
      const initDensity = initialRecipe.recipeDensity !== undefined ? initialRecipe.recipeDensity : (isLiq ? 1 : undefined);
      const initDensityMlG = initialRecipe.densityMlG !== undefined ? initialRecipe.densityMlG : (initDensity && initDensity > 0 ? parseFloat((1 / initDensity).toFixed(4)) : (isLiq ? 1 : undefined));
      setRecipeDensity(initDensity);
      setDensityMlG(initDensityMlG);
      setRecipeDensityType(initialRecipe.recipeDensityType || 'estimate');
      setServingDensity(initialRecipe.servingDensity);
      setServingDensityType(initialRecipe.servingDensityType || 'estimate');
      setIsServingLiquid(initialRecipe.isServingLiquid || false);
      setIsShelfLifeFromAi(initialRecipe.isShelfLifeFromAi || false);
      setShelfLifeAiRecommendation(initialRecipe.shelfLifeAiRecommendation || null);
      setIsComplianceApplied(initialRecipe.isComplianceApplied || false);
      setComplianceResult(initialRecipe.complianceResult || null);
      setNameBeforeCompliance(null);
    } else {
      setCurrentRecipeId(undefined);
      setName('');
      setNetWeight(undefined);
      setSelectedCookingFactorId('');
      setSelectedFoodCategoryId('');
      setSelectedIngredients([]);
      setExpandedIngredientIndices([]);
      setIsCompositeIngredient(false);
      setLinkedFoodId(undefined);
      setContainsAllergens([]);
      
      // Load workspace-specific default allergens if we have an active workspace
      let defaultMayContain: string[] = [];
      try {
        const activeWsId = localStorage.getItem('saas_active_workspace_id') || 'ws-1';
        const savedWorkspaces = localStorage.getItem('saas_workspaces');
        if (savedWorkspaces) {
          const workspaces = JSON.parse(savedWorkspaces);
          const activeWs = workspaces.find((w: any) => w.id === activeWsId);
          if (activeWs && activeWs.riskSources) {
            const uniqueAllergenIds = new Set<string>();
            activeWs.riskSources.forEach((rs: any) => {
              if (rs.allergenIds && Array.isArray(rs.allergenIds)) {
                rs.allergenIds.forEach((id: string) => uniqueAllergenIds.add(id));
              }
            });
            defaultMayContain = Array.from(uniqueAllergenIds);
          }
        } else {
          // Default fallback seed if none stored yet
          const ws1 = {
            id: 'ws-1',
            riskSources: [
              { id: 'rs-1-1', type: 'production_env', allergenIds: ['7', '8'] },
              { id: 'rs-1-2', type: 'supplier', allergenIds: ['6'] }
            ]
          };
          const ws2 = {
            id: 'ws-2',
            riskSources: [
              { id: 'rs-2-1', type: 'production_line', allergenIds: ['11'] }
            ]
          };
          const activeWs = activeWsId === 'ws-1' ? ws1 : (activeWsId === 'ws-2' ? ws2 : null);
          if (activeWs) {
            const uniqueAllergenIds = new Set<string>();
            activeWs.riskSources.forEach((rs: any) => {
              rs.allergenIds.forEach((id: string) => uniqueAllergenIds.add(id));
            });
            defaultMayContain = Array.from(uniqueAllergenIds);
          }
        }
      } catch (err) {
        console.error('Error loading active workspace allergens:', err);
      }
      setMayContainAllergens(defaultMayContain);

      setAllergenExplanations({});
      setIsArabicEnabled(false);
      setShowNutritionLabel(false);
      setShowServingOnLabel(true);
      setServingSizes([]);
      
      // Reset new weights and output fields
      setProductionDate('');
      setBestBeforeDays(undefined);
      setKosherCertification('');
      setKosherCertifications([]);
      setKosherType(null);
      setSku('');
      setPackagingWeightGrams(undefined);
      setRecipeEntities([]);
      setUseByDays(undefined);
      setShelfLifeAfterOpeningDays(undefined);
      setProductDescription('');
      setProjectName('');
      setLabelInstructions('');
      setIsLiquid(false);
      setRecipeDensity(undefined);
      setDensityMlG(undefined);
      setRecipeDensityType('estimate');
      setServingDensity(undefined);
      setServingDensityType('estimate');
      setIsServingLiquid(false);
      setIsShelfLifeFromAi(false);
      setShelfLifeAiRecommendation(null);
      setIsComplianceApplied(false);
      setComplianceResult(null);
    }
  }, [initialRecipe, isOpen]);

  // Ensure that parent allergen IDs "1" and "8" are always filtered out, so they never pollute the label
  useEffect(() => {
    const has1 = containsAllergens.includes('1') || containsAllergens.includes('8');
    const has2 = mayContainAllergens.includes('1') || mayContainAllergens.includes('8');
    if (has1 || has2) {
      if (has1) {
        setContainsAllergens(prev => prev.filter(id => id !== '1' && id !== '8'));
      }
      if (has2) {
        setMayContainAllergens(prev => prev.filter(id => id !== '1' && id !== '8'));
      }
    }
  }, [containsAllergens, mayContainAllergens]);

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
         const totalWater = selectedIngredients.filter(ing => !ing.isServingScenario).reduce((sum, ing) => sum + (ing.weight * (ing.water_100g || 0) / 100), 0);
         const waterLoss = totalWater * category.evaporation_factor;
         newNetWeight = Math.round(totalWeight - waterLoss);
      }
    }

    if (newNetWeight !== undefined && newNetWeight !== netWeight) {
      setNetWeight(newNetWeight);
    }
  }, [selectedCookingFactorId, selectedFoodCategoryId, totalWeight, cookingFactors, foodCategories, selectedIngredients]);

  const baseRecipeNet = useMemo(() => {
    return netWeight || totalWeight;
  }, [netWeight, totalWeight]);

  const servingScenarioIngredientsGross = useMemo(() => {
    return selectedIngredients
      .filter(ing => ing.isServingScenario)
      .reduce((sum, ing) => sum + (ing.weight || 0), 0);
  }, [selectedIngredients]);

  // Gross weight of serving scenario is basic recipe net + gross of serving scenario ingredients per user request
  const servingGross = useMemo(() => {
    return baseRecipeNet + servingScenarioIngredientsGross;
  }, [baseRecipeNet, servingScenarioIngredientsGross]);

  const servingLossGrams = useMemo(() => {
    const currentServingNet = servingNetWeight !== undefined ? servingNetWeight : servingGross;
    return Math.max(0, Math.round(servingGross - currentServingNet));
  }, [servingGross, servingNetWeight]);

  const servingLossPercentage = useMemo(() => {
    if (servingScenarioIngredientsGross <= 0) return 0;
    return Math.round((servingLossGrams / servingScenarioIngredientsGross) * 100);
  }, [servingScenarioIngredientsGross, servingLossGrams]);

  const calculatedLossPercentage = useMemo(() => {
    if (totalWeight <= 0) return 0;
    const currentNet = netWeight !== undefined ? netWeight : totalWeight;
    return parseFloat(((totalWeight - currentNet) / totalWeight * 100).toFixed(2));
  }, [totalWeight, netWeight]);

  const calculatedServingLossPercentage = useMemo(() => {
    if (servingScenarioIngredientsGross <= 0) return 0;
    const currentServingNet = servingNetWeight !== undefined ? servingNetWeight : servingGross;
    return parseFloat((((servingGross - currentServingNet) / servingScenarioIngredientsGross) * 100).toFixed(2));
  }, [servingGross, servingNetWeight, servingScenarioIngredientsGross]);

  const activeLossPercentage = useMemo(() => {
    if (selectedCookingFactorId) {
      const factor = cookingFactors.find(f => f.id === selectedCookingFactorId);
      if (factor) {
        return parseFloat(((1 - factor.yield_factor) * 100).toFixed(2));
      }
    }
    if (recipeOverrideMode === 'loss' && manualLossPercent !== undefined) {
      return manualLossPercent;
    }
    return calculatedLossPercentage;
  }, [selectedCookingFactorId, recipeOverrideMode, manualLossPercent, calculatedLossPercentage, cookingFactors]);

  const activeServingLossPercentage = useMemo(() => {
    if (servingCookingFactorId) {
      const factor = cookingFactors.find(f => f.id === servingCookingFactorId);
      if (factor) {
        return parseFloat(((1 - factor.yield_factor) * 100).toFixed(2));
      }
    }
    if (servingOverrideMode === 'loss' && manualServingLossPercent !== undefined) {
      return manualServingLossPercent;
    }
    return calculatedServingLossPercentage;
  }, [servingCookingFactorId, servingOverrideMode, manualServingLossPercent, calculatedServingLossPercentage, cookingFactors]);

  const handleLossPercentageChange = (newPercent: number) => {
    setManualLossPercent(newPercent);
    setSelectedCookingFactorId(''); // Clear predefined cooking factor as it's now custom
  };

  const handleServingLossPercentageChange = (newPercent: number) => {
    setManualServingLossPercent(newPercent);
    setServingCookingFactorId(''); // Clear predefined cooking factor as it's now custom
  };

  // Sync manualLossPercent when in net mode or calculated changes
  useEffect(() => {
    if (recipeOverrideMode === 'net') {
      setManualLossPercent(calculatedLossPercentage);
    }
  }, [calculatedLossPercentage, recipeOverrideMode]);

  // Sync manualServingLossPercent when in net mode or calculated changes
  useEffect(() => {
    if (servingOverrideMode === 'net') {
      setManualServingLossPercent(calculatedServingLossPercentage);
    }
  }, [calculatedServingLossPercentage, servingOverrideMode]);

  // Apply manualLossPercent to netWeight when in loss mode
  useEffect(() => {
    if (recipeOverrideMode === 'loss' && manualLossPercent !== undefined && totalWeight > 0) {
      const factor = 1 - (manualLossPercent / 100);
      const computedNet = Math.round(totalWeight * factor);
      if (computedNet !== netWeight) {
        setNetWeight(computedNet);
      }
    }
  }, [recipeOverrideMode, manualLossPercent, totalWeight, netWeight]);

  // Apply manualServingLossPercent to servingNetWeight when in loss mode
  useEffect(() => {
    if (servingOverrideMode === 'loss' && manualServingLossPercent !== undefined && servingScenarioIngredientsGross > 0) {
      const factor = 1 - (manualServingLossPercent / 100);
      const computedServingNet = Math.round(baseRecipeNet + (servingScenarioIngredientsGross * factor));
      if (computedServingNet !== servingNetWeight) {
        setServingNetWeight(computedServingNet);
      }
    }
  }, [servingOverrideMode, manualServingLossPercent, servingScenarioIngredientsGross, baseRecipeNet, servingNetWeight]);

  // Keep a ref to track when dependencies change so we can update default `servingNetWeight`
  const prevServingDepsRef = useRef({ baseRecipeNet, servingScenarioIngredientsGross });
  useEffect(() => {
    const prev = prevServingDepsRef.current;
    
    const isFactorSelected = !!servingCookingFactorId && cookingFactors.find(f => f.id === servingCookingFactorId)?.yield_factor !== 1;
    
    if (
      isFactorSelected ||
      servingNetWeight === undefined ||
      servingNetWeight === prev.baseRecipeNet + prev.servingScenarioIngredientsGross
    ) {
      if (!isFactorSelected) {
        setServingNetWeight(baseRecipeNet + servingScenarioIngredientsGross);
      }
    }
    
    prevServingDepsRef.current = { baseRecipeNet, servingScenarioIngredientsGross };
  }, [baseRecipeNet, servingScenarioIngredientsGross, servingCookingFactorId, cookingFactors]);

  // Automatically calculate servingNetWeight based on factors/evaporation, but keep user manual overrides
  useEffect(() => {
    let newServingNetWeight = servingNetWeight;
    
    // 1. If Cooking Factor is selected, it takes priority
    if (servingCookingFactorId && servingScenarioIngredientsGross > 0) {
      const factor = cookingFactors.find(f => f.id === servingCookingFactorId);
      if (factor) {
        newServingNetWeight = Math.round(baseRecipeNet + (servingScenarioIngredientsGross * factor.yield_factor));
      }
    } 
    // 2. If no Cooking Factor, but Category has evaporation factor
    else if (servingFoodCategoryId && servingScenarioIngredientsGross > 0) {
      const category = foodCategories.find(c => c.id === servingFoodCategoryId);
      if (category?.evaporation_factor !== undefined) {
         const totalWaterServing = selectedIngredients.filter(ing => ing.isServingScenario).reduce((sum, ing) => sum + (ing.weight * (ing.water_100g || 0) / 150), 0);
         // Divide by 100 (corrected standard formula math)
         const correctedTotalWaterServing = selectedIngredients.filter(ing => ing.isServingScenario).reduce((sum, ing) => sum + (ing.weight * (ing.water_100g || 0) / 100), 0);
         const waterLossServing = correctedTotalWaterServing * category.evaporation_factor;
         newServingNetWeight = Math.round(baseRecipeNet + (servingScenarioIngredientsGross - waterLossServing));
      }
    }

    if (newServingNetWeight !== undefined && newServingNetWeight !== servingNetWeight) {
      setServingNetWeight(newServingNetWeight);
    }
  }, [servingCookingFactorId, servingFoodCategoryId, servingScenarioIngredientsGross, baseRecipeNet, cookingFactors, foodCategories, selectedIngredients, servingNetWeight]);

  // Automatically calculate total weight whenever ingredients change
  useEffect(() => {
    const calculatedWeight = selectedIngredients
      .filter(ing => !ing.isServingScenario)
      .reduce((sum, ing) => sum + (ing.weight || 0), 0);
    setTotalWeight(Number(calculatedWeight.toFixed(2)));
  }, [selectedIngredients]);

  const totalSolids = useMemo(() => {
    return selectedIngredients
      .filter(ing => !ing.isServingScenario)
      .reduce((sum, ing) => sum + (ing.solids || 0), 0);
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
    
    const foodResults = foods.map(f => {
      const normalizedFCategory = normalizeCategory(f.category);
      const matchesCategory = searchCategory === 'הכל' || normalizedFCategory === searchCategory;
      const isUserSource = String(f.source).toUpperCase() === 'USER' || String(f.source).toUpperCase() === 'RECIPE';
      const matchesSource = searchSource === 'all' || 
                            String(f.source).toUpperCase() === String(searchSource).toUpperCase() ||
                            (String(searchSource).toUpperCase() === 'USER' && isUserSource);
      if (!matchesCategory || !matchesSource) return null;

      const evalResult = evaluateSearchMatch(searchTerm, [f.nameHe, f.nameEn, ...(f.aliases?.he || [])]);
      if (!evalResult.matched) return null;

      return { 
        type: 'food' as const, 
        data: f,
        matchedName: f.nameHe || f.nameEn || '',
        score: evalResult.score
      };
    }).filter((item): item is NonNullable<typeof item> => item !== null);

    const additiveResults = additives.map(a => {
      const evalResult = evaluateSearchMatch(searchTerm, [a.e_number, a.name_he, a.name_en]);
      if (!evalResult.matched) return null;

      return { 
        type: 'additive' as const, 
        data: a, 
        matchedName: `${a.e_number} - ${a.name_he}`,
        score: evalResult.score
      };
    }).filter((item): item is NonNullable<typeof item> => item !== null);

    const combined = [...foodResults, ...additiveResults];
    const seenIds = new Set<string>();
    const uniqueResults = [];

    for (const item of combined) {
      const idKey = item.type === 'food' ? `food-${item.data.id}` : `additive-${item.data.e_number || item.data.id}`;
      if (!seenIds.has(idKey)) {
        seenIds.add(idKey);
        uniqueResults.push(item);
      }
    }

    // Sort unique results to prioritize items based on the search engine score
    uniqueResults.sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      // Fallback to alphabetical primary names
      const nameA = String(a.matchedName).toLowerCase().trim();
      const nameB = String(b.matchedName).toLowerCase().trim();
      return nameA.localeCompare(nameB);
    });

    return uniqueResults.slice(0, 15);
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
            const subId = getSubAllergenId(kw.allergen_id as string, kw.keyword);
            if (kw.is_exemption) {
              exemptedAllergens.add(subId);
              exemptedAllergens.add(kw.allergen_id as string);
            } else {
              triggeredByKeywords.add(subId);
            }
          }
        });

        triggeredByKeywords.forEach(allergenId => {
          if (!exemptedAllergens.has(allergenId)) {
            const allergen = expandedAllergens.find(a => a.id === allergenId);
            if (allergen && allergen.id) {
              if (!nextContains.includes(allergen.id)) {
                nextContains.push(allergen.id);
                // Remove from may contain if it was there
                const mcIdx = nextMayContain.indexOf(allergen.id);
                if (mcIdx !== -1) nextMayContain.splice(mcIdx, 1);
                
                // Find which specific keyword triggered it for the explanation
                const triggerKw = allergenKeywords.find(k => !k.is_exemption && getSubAllergenId(k.allergen_id as string, k.keyword) === allergenId && ingName.includes(k.keyword.toLowerCase()));

                nextExplanations[allergen.id] = {
                  source: 'keyword',
                  explanation: `מילת מפתח "${triggerKw?.keyword || 'זיהוי רכיב'}" נמצאה ברכיב "${ing.nameHe}"`
                };
              }
            }
          }
        });
      });

      selectedIngredients.forEach(ing => {
        const ingName = ing.nameHe.toLowerCase();
        
        // 2. Ingredient database and custom ingredient allergen selections analysis
        const food = foods.find(f => f.id === ing.foodId);
        const ingredientContainsAllergens = Array.from(new Set([
          ...(food?.containsAllergens || []),
          ...((ing as any).containsAllergens || []),
          ...((ing as any).contains_allergens || [])
        ]));

        const ingredientMayContainAllergens = Array.from(new Set([
          ...(food?.mayContainAllergens || []),
          ...((ing as any).mayContainAllergens || []),
          ...((ing as any).may_contain_allergens || [])
        ]));

        ingredientContainsAllergens.forEach(allergenId => {
          const subIds: string[] = [];
          if (allergenId === '1') {
            if (ingName.includes('חיטה')) subIds.push('1_wheat');
            if (ingName.includes('כוסמין')) subIds.push('1_spelt');
            if (ingName.includes('קמוט')) subIds.push('1_kamut');
            if (ingName.includes('שיפון')) subIds.push('1_rye');
            if (ingName.includes('שעורה')) subIds.push('1_barley');
            if (ingName.includes('שיבולת שועל')) subIds.push('1_oats');
            if (subIds.length === 0) subIds.push('1_wheat');
          } else if (allergenId === '8') {
            if (ingName.includes('שקד')) subIds.push('8_almond');
            if (ingName.includes('לוז')) subIds.push('8_hazelnut');
            if (ingName.includes('מלך')) subIds.push('8_walnut');
            if (ingName.includes('קשיו')) subIds.push('8_cashew');
            if (ingName.includes('פקאן')) subIds.push('8_pecan');
            if (ingName.includes('ברזיל')) subIds.push('8_brazil');
            if (ingName.includes('פיסטוק')) subIds.push('8_pistachio');
            if (ingName.includes('מקדמיה')) subIds.push('8_macadamia');
            if (subIds.length === 0) subIds.push('8_almond');
          } else {
            subIds.push(allergenId);
          }

          subIds.forEach(subId => {
            if (expandedAllergens.some(a => a.id === subId)) {
              if (!nextContains.includes(subId)) {
                nextContains.push(subId);
                const mcIdx = nextMayContain.indexOf(subId);
                if (mcIdx !== -1) nextMayContain.splice(mcIdx, 1);
                
                nextExplanations[subId] = {
                  source: 'database',
                  explanation: `סומן במפרט חומרי הגלם עבור הרכיב: "${ing.nameHe}"`
                };
              }
            }
          });
        });

        ingredientMayContainAllergens.forEach(allergenId => {
          const subIds: string[] = [];
          if (allergenId === '1') {
            if (ingName.includes('חיטה')) subIds.push('1_wheat');
            if (ingName.includes('כוסמין')) subIds.push('1_spelt');
            if (ingName.includes('קמוט')) subIds.push('1_kamut');
            if (ingName.includes('שיפון')) subIds.push('1_rye');
            if (ingName.includes('שעורה')) subIds.push('1_barley');
            if (ingName.includes('שיבולת שועל')) subIds.push('1_oats');
            if (subIds.length === 0) subIds.push('1_wheat');
          } else if (allergenId === '8') {
            if (ingName.includes('שקד')) subIds.push('8_almond');
            if (ingName.includes('לוז')) subIds.push('8_hazelnut');
            if (ingName.includes('מלך')) subIds.push('8_walnut');
            if (ingName.includes('קשיו')) subIds.push('8_cashew');
            if (ingName.includes('פקאן')) subIds.push('8_pecan');
            if (ingName.includes('ברזיל')) subIds.push('8_brazil');
            if (ingName.includes('פיסטוק')) subIds.push('8_pistachio');
            if (ingName.includes('מקדמיה')) subIds.push('8_macadamia');
            if (subIds.length === 0) subIds.push('8_almond');
          } else {
            subIds.push(allergenId);
          }

          subIds.forEach(subId => {
            if (expandedAllergens.some(a => a.id === subId)) {
              if (!nextContains.includes(subId) && !nextMayContain.includes(subId)) {
                nextMayContain.push(subId);
                nextExplanations[subId] = {
                  source: 'database',
                  explanation: `סומן כעלול להכיל במפרט עבור הרכיב: "${ing.nameHe}"`
                };
              }
            }
          });
        });
      });

      setContainsAllergens(Array.from(new Set(nextContains)));
      setMayContainAllergens(Array.from(new Set(nextMayContain)));
      setAllergenExplanations(nextExplanations);
    } catch (error: any) {
      console.error("Allergen checklist analysis failed:", error);
    } finally {
      setIsAllergenAnalysisLoading(false);
    }
  };

  const analyzeAllergensWithAi = async () => {
    if (onAiAnalysisRun) {
      const allowed = await onAiAnalysisRun();
      if (!allowed) return;
    }

    setIsAiLoading(true);
    setAiSuggestions({});
    setAiError(null);
    try {
      const ingredientList = selectedIngredients.map(i => `${i.nameHe} (${i.weight}g)`).join(', ');
      
      const prompt = `You are a food safety team expert in Israel food labeling standard SI 1145.
Analyze the following ingredient list and predict ALL potential allergens contained (contains) or potentially present by cross-contamination (may contain) according to Israeli Standard.

Recipe: "${name}"
Ingredients: ${ingredientList}

Standard Allergen Categories available in our database of allergens (id & name_he):
${expandedAllergens.map(a => `- ${a.id}: ${a.name_he} (${a.group_name_he})`).join('\n')}

For each predicted allergen, provide a precise explanation in Hebrew indicating why it is flagged (e.g., matching ingredient names, synonyms, standard risks).
Return a JSON object with the following schema:
{
  "contains": [
    { "id": "allergen_id_from_above", "explanation": "הסבר מדוע מכיל בעברית" }
  ],
  "may_contain": [
    { "id": "allergen_id_from_above", "explanation": "הסבר מדוע עלול להכיל בעברית" }
  ]
}
Only output the raw valid JSON. Do not write anything outside the JSON.`;

      const responseSchema = {
        type: "OBJECT",
        properties: {
          contains: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                id: { type: "STRING" },
                explanation: { type: "STRING" }
              },
              required: ["id", "explanation"]
            }
          },
          may_contain: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                id: { type: "STRING" },
                explanation: { type: "STRING" }
              },
              required: ["id", "explanation"]
            }
          }
        },
        required: ["contains", "may_contain"]
      };

      const result = await callAiAnalyze(prompt, { responseSchema });
      const responseText = result.text || '';
      const aiResult = extractJsonData(responseText);

      const nextAiSuggestions: Record<string, { source: 'ai' | 'database', explanation: string, type: 'contains' | 'may_contain' }> = {};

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

      // Programmatic backup merge: ensure ALL user-configured or database allergens in components are unevadable
      selectedIngredients.forEach(ing => {
        const ingName = ing.nameHe.toLowerCase();
        const food = foods.find(f => f.id === ing.foodId);
        
        const ingredientContainsAllergens = Array.from(new Set([
          ...(food?.containsAllergens || []),
          ...((ing as any).containsAllergens || []),
          ...((ing as any).contains_allergens || [])
        ]));

        const ingredientMayContainAllergens = Array.from(new Set([
          ...(food?.mayContainAllergens || []),
          ...((ing as any).mayContainAllergens || []),
          ...((ing as any).may_contain_allergens || [])
        ]));

        ingredientContainsAllergens.forEach(allergenId => {
          const subIds: string[] = [];
          if (allergenId === '1') {
            if (ingName.includes('חיטה')) subIds.push('1_wheat');
            if (ingName.includes('כוסמין')) subIds.push('1_spelt');
            if (ingName.includes('קמוט')) subIds.push('1_kamut');
            if (ingName.includes('שיפון')) subIds.push('1_rye');
            if (ingName.includes('שעורה')) subIds.push('1_barley');
            if (ingName.includes('שיבולת שועל')) subIds.push('1_oats');
            if (subIds.length === 0) subIds.push('1_wheat');
          } else if (allergenId === '8') {
            if (ingName.includes('שקד')) subIds.push('8_almond');
            if (ingName.includes('לוז')) subIds.push('8_hazelnut');
            if (ingName.includes('מלך')) subIds.push('8_walnut');
            if (ingName.includes('קשיו')) subIds.push('8_cashew');
            if (ingName.includes('פקאן')) subIds.push('8_pecan');
            if (ingName.includes('ברזיל')) subIds.push('8_brazil');
            if (ingName.includes('פיסטוק')) subIds.push('8_pistachio');
            if (ingName.includes('מקדמיה')) subIds.push('8_macadamia');
            if (subIds.length === 0) subIds.push('8_almond');
          } else {
            subIds.push(allergenId);
          }

          subIds.forEach(subId => {
            if (expandedAllergens.some(a => a.id === subId)) {
              nextAiSuggestions[subId] = {
                source: 'ai',
                explanation: `הגדרת הרכיב: הרכיב "${ing.nameHe}" סומן כמכיל אלרגן זה`,
                type: 'contains'
              };
            }
          });
        });

        ingredientMayContainAllergens.forEach(allergenId => {
          const subIds: string[] = [];
          if (allergenId === '1') {
            if (ingName.includes('חיטה')) subIds.push('1_wheat');
            if (ingName.includes('כוסמין')) subIds.push('1_spelt');
            if (ingName.includes('קמוט')) subIds.push('1_kamut');
            if (ingName.includes('שיפון')) subIds.push('1_rye');
            if (ingName.includes('שעורה')) subIds.push('1_barley');
            if (ingName.includes('שיבולת שועל')) subIds.push('1_oats');
            if (subIds.length === 0) subIds.push('1_wheat');
          } else if (allergenId === '8') {
            if (ingName.includes('שקד')) subIds.push('8_almond');
            if (ingName.includes('לוז')) subIds.push('8_hazelnut');
            if (ingName.includes('מלך')) subIds.push('8_walnut');
            if (ingName.includes('קשיו')) subIds.push('8_cashew');
            if (ingName.includes('פקאן')) subIds.push('8_pecan');
            if (ingName.includes('ברזיל')) subIds.push('8_brazil');
            if (ingName.includes('פיסטוק')) subIds.push('8_pistachio');
            if (ingName.includes('מקדמיה')) subIds.push('8_macadamia');
            if (subIds.length === 0) subIds.push('8_almond');
          } else {
            subIds.push(allergenId);
          }

          subIds.forEach(subId => {
            if (expandedAllergens.some(a => a.id === subId)) {
              if (!nextAiSuggestions[subId]) {
                nextAiSuggestions[subId] = {
                  source: 'ai',
                  explanation: `הגדרת הרכיב: הרכיב "${ing.nameHe}" סומן כעלול להכיל אלרגן זה`,
                  type: 'may_contain'
                };
              }
            }
          });
        });
      });

      setAiSuggestions(nextAiSuggestions);
    } catch (error: any) {
      console.error("AI Allergen analysis failed:", error);
      const friendlyError = formatAiError(error);
      setAiError(friendlyError);
      alert(friendlyError);
    } finally {
      setIsAiLoading(false);
    }
  };

  const analyzeDeclarationsWithAi = async () => {
    if (onAiAnalysisRun) {
      const allowed = await onAiAnalysisRun();
      if (!allowed) return;
    }

    setIsDeclarationAiLoading(true);
    setDeclarationAiSuggestions({});
    setAiError(null);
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
      - Selected Allergens: ${containsAllergens.map(id => expandedAllergens.find(a => a.id === id)?.name_he).filter(Boolean).join(', ')}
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
      10. Choking Warning ('אזהרת חנק'): Mandatory for grapes, whole nuts (e.g., whole almonds, whole seeds, whole peanuts), seeds, popcorn, round candies, etc. for children under 5.
          CRITICAL Israeli regulation rule: If the nuts or seeds are finely ground, of a powdered state, or pureed (for example, if the ingredients specify 'קמח שקדים' / almond flour, 'מחית שקדים' / almond paste/puree, 'אבקת שקדים' / almond powder, 'שקדים טחונים' / 'שקד טחון' / ground almonds, or any similar powdered or thoroughly mashed states of other nuts like peanuts/hazelnuts), then the allergen/nut is NOT a choking hazard. Do not recommend Choking Warning in this ground case.
          
      Your response must be JSON format only with recommended declaration IDs and explanations. No markdown except the raw JSON itself.
      JSON output format:
      {
        "suggestions": {
          "declaration_id_1": "explanation_1",
          "declaration_id_2": "explanation_2"
        }
      }
      `;

      const aiResponse = await callAiAnalyze(prompt, { responseMimeType: "application/json" });
      const suggestionsObj = JSON.parse(aiResponse.text || aiResponse.result || "{}");
      const suggestions = suggestionsObj.suggestions || {};
      setDeclarationAiSuggestions(suggestions);

      // Auto-enable suggested declarations
      const suggestedIds = Object.keys(suggestions);
      if (suggestedIds.length > 0) {
        setSelectedDeclarations(prev => {
          const next = [...prev];
          suggestedIds.forEach(id => {
            if (!next.includes(id)) {
              next.push(id);
            }
          });
          return next;
        });
      }
    } catch (error: any) {
      console.error("AI Declarations analysis failed:", error);
      const friendlyError = formatAiError(error);
      setAiError(friendlyError);
      alert(friendlyError);
    } finally {
      setIsDeclarationAiLoading(false);
    }
  };

    const handleShowCalculationFromLabel = (nutrientId: string, label: string, unit: string, targetWeight?: number, type?: 'base' | 'serving') => {
    setShowCalculationDetails({
      nutrientId,
      label,
      unit,
      targetWeight,
      type: type || 'base'
    });
  };

  const renderCalculationModal = () => {
    if (!showCalculationDetails) return null;

    const nutrientId = showCalculationDetails.nutrientId;
    const nutrientDef = ALL_NUTRIENTS.find(n => n.id === nutrientId);
    if (!nutrientDef) return null;

    const isServing = showCalculationDetails.type === 'serving' && hasServingScenarioIngredients;

    // 1. Define contributing elements, total weights, and nutrient values
    const contributingItems: Array<{
      nameHe: string;
      weight: number;
      valuePer100g: number;
      contrib: number;
      isBaseRecipeRow?: boolean;
    }> = [];

    let totalRawWeight = 0;
    let totalNutrientValueRaw = 0;
    let currentNetWeight = 0;
    let weightLostMessage = "";

    // Helper to calculate base recipe nutrient amount after the base's cooking/water loss
    const baseWeightLost = totalWeight - (netWeight || totalWeight);
    const afterAmountBase = nutrientId === 'water_g' 
      ? Math.max(0, (nutrientsSummary[nutrientId] || 0) - baseWeightLost) 
      : (nutrientsSummary[nutrientId] || 0);

    if (isServing) {
      // --- Serving Scenario Calculations ---
      const baseNetWeight = netWeight || totalWeight;
      // Use manual lab override if set for the base, otherwise use calculated final base density
      const baseValuePer100g = useLabValues[nutrientId] && labValues[nutrientId] !== undefined
        ? (labValues[nutrientId] || 0)
        : (effectiveNutrients100g[nutrientId] || 0);
      const baseContrib = (baseNetWeight * baseValuePer100g) / 100;

      // Add the Base Recipe as a single unified item
      contributingItems.push({
        nameHe: "מתכון בסיסי (מוגמר, אחרי בישול/איבוד מים)",
        weight: baseNetWeight,
        valuePer100g: baseValuePer100g,
        contrib: baseContrib,
        isBaseRecipeRow: true,
      });

      // Add each individual serving scenario ingredient
      const servingIngredients = selectedIngredients.filter(ing => ing.isServingScenario);
      servingIngredients.forEach(ing => {
        const n = ing.nutrients.find(nu => nu.code === nutrientId);
        const valPer100 = n?.value || 0;
        const contrib = (valPer100 * (ing.weight || 0)) / 100;
        contributingItems.push({
          nameHe: ing.nameHe,
          weight: ing.weight || 0,
          valuePer100g: valPer100,
          contrib: contrib
        });
      });

      totalRawWeight = baseNetWeight + servingIngredients.reduce((sum, ing) => sum + (ing.weight || 0), 0);
      totalNutrientValueRaw = baseContrib + servingIngredients.reduce((sum, ing) => {
        const n = ing.nutrients.find(nu => nu.code === nutrientId);
        return sum + (((n?.value || 0) * (ing.weight || 0)) / 100);
      }, 0);

      currentNetWeight = servingNetWeight !== undefined ? servingNetWeight : totalRawWeight;
      const weightLost = totalRawWeight - currentNetWeight;
      weightLostMessage = weightLost > 0
        ? ` הפער של ${Math.abs(weightLost).toFixed(0)} גרם (כ-${(((Math.abs(weightLost))/totalRawWeight)*100).toFixed(1)}%) נובע מאיבוד או ספיחת נוזלים בתרחיש המנה.`
        : " משקל המנה הסופי זהה למשקל רכיבי המנה.";
    } else {
      // --- Base Recipe Calculations ---
      const baseIngredients = selectedIngredients.filter(ing => !ing.isServingScenario);
      baseIngredients.forEach(ing => {
        const n = ing.nutrients.find(nu => nu.code === nutrientId);
        const valPer100 = n?.value || 0;
        const contrib = (valPer100 * (ing.weight || 0)) / 100;
        contributingItems.push({
          nameHe: ing.nameHe,
          weight: ing.weight || 0,
          valuePer100g: valPer100,
          contrib: contrib
        });
      });

      totalRawWeight = baseIngredients.reduce((sum, ing) => sum + (ing.weight || 0), 0);
      totalNutrientValueRaw = baseIngredients.reduce((sum, ing) => {
        const n = ing.nutrients.find(nu => nu.code === nutrientId);
        return sum + (((n?.value || 0) * (ing.weight || 0)) / 100);
      }, 0);

      currentNetWeight = netWeight || totalWeight;
      const weightLost = totalWeight - currentNetWeight;
      weightLostMessage = totalWeight !== currentNetWeight
        ? ` הפער של ${Math.abs(weightLost).toFixed(0)} גרם (כ-${(((Math.abs(weightLost))/totalRawWeight)*100).toFixed(1)}%) נובע מאיבוד או ספיחת נוזלים, דבר המשנה את ריכוז הערכים ל-100 גרם מוגמר.`
        : " משקל המוצר הסופי זהה למשקל חומרי הגלם.";
    }

    const rawValuePer100 = totalRawWeight > 0 ? (totalNutrientValueRaw / totalRawWeight) * 100 : 0;
    
    let afterAmount = totalNutrientValueRaw;
    if (nutrientId === 'water_g') {
      const weightLost = totalRawWeight - currentNetWeight;
      afterAmount = Math.max(0, totalNutrientValueRaw - weightLost);
    }
    const finalValuePer100 = currentNetWeight > 0 ? (afterAmount * 100 / currentNetWeight) : rawValuePer100;

    const modalUsesLabOverride = isServing ? useServingLabValues[nutrientId] : useLabValues[nutrientId];
    const modalLabValue = isServing ? (servingLabValues[nutrientId] || 0) : (labValues[nutrientId] || 0);

    const actualDisplayValue = modalUsesLabOverride ? modalLabValue : finalValuePer100;
    const modalServingUnit = (() => {
      const targetWeightVal = showCalculationDetails.targetWeight || 100;
      if (targetWeightVal === 100) return isLiquid ? 'ml' : 'g';
      const match = servingSizes.find(s => s.weight === targetWeightVal && (hasServingScenarioIngredients || !s.isServingScenario));
      if (match) return match.unit || (isLiquid ? 'ml' : 'g');
      return isLiquid ? 'ml' : 'g';
    })();
    const densityFactor = modalServingUnit === 'ml' ? (recipeDensity || 1) : 1;
    const displayValue100 = isLiquid ? actualDisplayValue * (recipeDensity || 1) : actualDisplayValue;
    const displayRawValue100 = isLiquid ? rawValuePer100 * (recipeDensity || 1) : rawValuePer100;
    const targetWeight = showCalculationDetails.targetWeight || 100;
    const finalValueInTarget = (actualDisplayValue * densityFactor * targetWeight) / 100;

    // Helper functions for dynamic theoretical and actual Atwater calculations in step 3
    const getNutrientTheoreticalValue100g = (nutId: string) => {
      if (isServing) {
        // base recipe amount (theoretical, without base lab values, but with base weight loss)
        const baseWLost = totalWeight - (netWeight || totalWeight);
        const afterAmtBase = nutId === 'water_g' 
          ? Math.max(0, (nutrientsSummary[nutId] || 0) - baseWLost) 
          : (nutrientsSummary[nutId] || 0);

        // plus serving ingredients
        const servingIngredientsNutrientRaw = selectedIngredients
          .filter(ing => ing.isServingScenario)
          .reduce((sum, ing) => {
            const n = ing.nutrients.find(nu => nu.code === nutId);
            return sum + (n ? (n.value * ing.weight / 100) : 0);
          }, 0);

        const rawTotalServingScenario = afterAmtBase + servingIngredientsNutrientRaw;
        const servingGrossWeight = (netWeight || totalWeight) + selectedIngredients
          .filter(ing => ing.isServingScenario)
          .reduce((sum, ing) => sum + ing.weight, 0);

        const servingFinalNetWeight = servingNetWeight !== undefined ? servingNetWeight : servingGrossWeight;
        const servingWLost = Math.max(0, servingGrossWeight - servingFinalNetWeight);

        const finalTotalServingScenario = nutId === 'water_g' 
          ? Math.max(0, rawTotalServingScenario - servingWLost) 
          : rawTotalServingScenario;

        return servingFinalNetWeight > 0 ? (finalTotalServingScenario * 100 / servingFinalNetWeight) : 0;
      } else {
        const totalInRecipe = nutrientsSummary[nutId] || 0;
        let afterAmt = totalInRecipe;
        if (nutId === 'water_g') {
          const baseWLost = totalWeight - (netWeight || totalWeight);
          afterAmt = Math.max(0, totalInRecipe - baseWLost);
        }
        return (netWeight || totalWeight) > 0 ? (afterAmt * 100 / (netWeight || totalWeight)) : 0;
      }
    };

    // For Atwater parameters, we use the active calculation type ('serving' vs 'base')
    const useServingForAtwater = isServing;

    const getNutrientTheoreticalValue100gForAtwater = (nutId: string) => {
      if (useServingForAtwater) {
        // base recipe amount (theoretical, without base lab values, but with base weight loss)
        const baseWLost = totalWeight - (netWeight || totalWeight);
        const afterAmtBase = nutId === 'water_g' 
          ? Math.max(0, (nutrientsSummary[nutId] || 0) - baseWLost) 
          : (nutrientsSummary[nutId] || 0);

        // plus serving ingredients
        const servingIngredientsNutrientRaw = selectedIngredients
          .filter(ing => ing.isServingScenario)
          .reduce((sum, ing) => {
            const n = ing.nutrients.find(nu => nu.code === nutId);
            return sum + (n ? (n.value * ing.weight / 100) : 0);
          }, 0);

        const rawTotalServingScenario = afterAmtBase + servingIngredientsNutrientRaw;
        const servingGrossWeight = (netWeight || totalWeight) + selectedIngredients
          .filter(ing => ing.isServingScenario)
          .reduce((sum, ing) => sum + ing.weight, 0);

        const servingFinalNetWeight = servingNetWeight !== undefined ? servingNetWeight : servingGrossWeight;
        const TensorWLost = Math.max(0, servingGrossWeight - servingFinalNetWeight);

        const finalTotalServingScenario = nutId === 'water_g' 
          ? Math.max(0, rawTotalServingScenario - TensorWLost) 
          : rawTotalServingScenario;

        return servingFinalNetWeight > 0 ? (finalTotalServingScenario * 100 / servingFinalNetWeight) : 0;
      } else {
        const totalInRecipe = nutrientsSummary[nutId] || 0;
        let afterAmt = totalInRecipe;
        if (nutId === 'water_g') {
          const baseWLost = totalWeight - (netWeight || totalWeight);
          afterAmt = Math.max(0, totalInRecipe - baseWLost);
        }
        return (netWeight || totalWeight) > 0 ? (afterAmt * 100 / (netWeight || totalWeight)) : 0;
      }
    };

    const getNutrientActualValue100gForAtwater = (nutId: string) => {
      if (useServingForAtwater) {
        if (useServingLabValues[nutId] && servingLabValues[nutId] !== undefined) {
          return servingLabValues[nutId];
        }
        return getNutrientTheoreticalValue100gForAtwater(nutId);
      } else {
        return effectiveNutrients100g[nutId] || 0;
      }
    };

    // Theoretical Atwater parameters
    const theoryProtein = getNutrientTheoreticalValue100gForAtwater('protein_g');
    const theoryFat = getNutrientTheoreticalValue100gForAtwater('fat_g');
    const theoryCarbs = getNutrientTheoreticalValue100gForAtwater('carbs_g');
    const theoryFiber = getNutrientTheoreticalValue100gForAtwater('fiber_g');
    const theoryAlcohol = getNutrientTheoreticalValue100gForAtwater('alcohol_g');
    const theoryPolyols = getNutrientTheoreticalValue100gForAtwater('sugar_alcohols_g');

    const theoryFormulatedEnergy = (theoryProtein * 4) + (Math.max(0, theoryCarbs - theoryPolyols) * 4) + (theoryFat * 9) + (theoryPolyols * 2.4) + (theoryAlcohol * 7) + (theoryFiber * 2);

    // Actual Atwater parameters
    const actualProtein = getNutrientActualValue100gForAtwater('protein_g');
    const actualFat = getNutrientActualValue100gForAtwater('fat_g');
    const actualCarbs = getNutrientActualValue100gForAtwater('carbs_g');
    const actualFiber = getNutrientActualValue100gForAtwater('fiber_g');
    const actualAlcohol = getNutrientActualValue100gForAtwater('alcohol_g');
    const actualPolyols = getNutrientActualValue100gForAtwater('sugar_alcohols_g');

    const actualFormulatedEnergy = (actualProtein * 4) + (Math.max(0, actualCarbs - actualPolyols) * 4) + (actualFat * 9) + (actualPolyols * 2.4) + (actualAlcohol * 7) + (actualFiber * 2);

    const hasMacroLabValues = useServingForAtwater 
      ? !!(useServingLabValues['protein_g'] || useServingLabValues['fat_g'] || useServingLabValues['carbs_g'] || useServingLabValues['fiber_g'] || useServingLabValues['sugar_alcohols_g'] || useServingLabValues['alcohol_g'])
      : !!(useLabValues['protein_g'] || useLabValues['fat_g'] || useLabValues['carbs_g'] || useLabValues['fiber_g'] || useLabValues['sugar_alcohols_g'] || useLabValues['alcohol_g']);

    const isEnergyChanged = Math.abs(actualFormulatedEnergy - theoryFormulatedEnergy) > 0.05;
    const energyDiffPct = theoryFormulatedEnergy > 0 ? ((actualFormulatedEnergy - theoryFormulatedEnergy) / theoryFormulatedEnergy * 100) : 0;

    const labelBefore = useServingForAtwater ? "לפני תהליך הכנת מנה (ל-100ג')" : "לפני הכנה (ל-100ג')";
    const labelAfter = useServingForAtwater ? "אחרי תהליך הכנת מנה (תיאורטי)" : "אחרי הכנה (תיאורטי)";
    const labelOverride = useServingForAtwater ? "ערך מעבדה למנה (סופי)" : "בדיקת מעבדה (סופי)";

    const baseIngredientsCount = selectedIngredients.filter(ing => !ing.isServingScenario).length;
    const servingIngredientsCount = selectedIngredients.filter(ing => ing.isServingScenario).length;

    return createPortal(
      <div className="fixed inset-0 z-[100000] flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm shadow-2xl" onClick={() => setShowCalculationDetails(null)}>
        <motion.div 
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          className="bg-white rounded-[2.5rem] w-full max-w-2xl overflow-hidden shadow-2xl border border-stone-200 text-right font-sans"
          onClick={e => e.stopPropagation()}
        >
          {/* Header */}
          <div className="bg-stone-900 p-8 text-white flex items-center justify-between">
            <div className="flex items-center gap-4 text-right">
              <div className="w-14 h-14 bg-emerald-600 rounded-2xl flex items-center justify-center shadow-lg shadow-emerald-900/40">
                <Calculator className="w-8 h-8" />
              </div>
              <div>
                <h3 className="text-2xl font-black tracking-tight font-sans">
                  פירוט חישוב: {showCalculationDetails.label} {isServing ? " (תרחיש מנה)" : " (מתכון בסיסי)"}
                </h3>
                <p className="text-emerald-400 font-bold text-xs uppercase tracking-widest mt-1 font-sans">
                  {isServing ? "אנליזה מלאה עבור תרחיש למנה" : "אנליזה מלאה עבור מתכון הבסיס"}
                </p>
              </div>
            </div>
            <button 
              onClick={() => setShowCalculationDetails(null)} 
              className="p-3 hover:bg-white/10 rounded-2xl transition-all active:scale-95 cursor-pointer"
            >
              <X className="w-8 h-8" />
            </button>
          </div>

          {/* Content Body */}
          <div className="p-8 space-y-8 max-h-[70vh] overflow-y-auto custom-scrollbar" dir="rtl">
            {/* Step 1: Raw Ingredients Contribution */}
            <section className="space-y-4 text-right font-sans">
              <div className="flex items-center gap-3 text-emerald-600">
                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-emerald-100 font-black text-xs">1</div>
                <h4 className="font-black text-lg">
                  {isServing ? "תרומת רכיבים בתרחיש מנה (כולל מתכון הבסיס)" : "תרומת חומרי גלם (לפני הכנה)"}
                </h4>
              </div>
              <div className="bg-stone-50 rounded-[2rem] border border-stone-200 overflow-hidden shadow-sm">
                <table className="w-full text-right text-sm border-collapse font-sans">
                  <thead>
                    <tr className="bg-stone-100 border-b border-stone-200 font-sans">
                      <th className="p-4 font-black text-stone-600 text-right font-sans">רכיב</th>
                      <th className="p-4 font-black text-stone-600 text-center font-sans">משקל (גרם)</th>
                      <th className="p-4 font-black text-stone-600 text-center font-sans">ערך ל-100ג'</th>
                      <th className="p-4 font-black text-stone-600 text-center font-sans">סה"כ תרומה</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 font-sans">
                    {contributingItems.map((item, idx) => {
                      return (
                        <tr key={`calculation-item-${item.nameHe}-${item.weight}-${idx}`} className={item.isBaseRecipeRow ? "bg-amber-50/50 hover:bg-amber-100/50 transition-colors" : "hover:bg-white transition-colors"}>
                          <td className="p-4 font-bold text-stone-700 font-sans">
                            {item.nameHe}
                            {item.isBaseRecipeRow && (
                              <span className="mr-2 text-[10px] text-amber-800 bg-amber-150 px-1.5 py-0.5 rounded font-black">
                                מתכון בסיס
                              </span>
                            )}
                          </td>
                          <td className="p-4 text-center font-mono text-stone-400 font-bold">{item.weight.toFixed(1)}</td>
                          <td className="p-4 text-center font-mono text-stone-400">{item.valuePer100g.toFixed(1)}</td>
                          <td className="p-4 text-center font-black text-emerald-600 font-mono">
                            {item.contrib.toFixed(2)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot className="bg-emerald-50/50 font-black border-t-2 border-emerald-100 font-sans">
                    <tr className="font-sans">
                      <td className="p-4 text-emerald-900 font-bold font-sans">
                        <div>{isServing ? "סיכום ביניים לתרחיש (ברוטו)" : "סיכום ביניים (ברוטו)"}</div>
                        <div className="text-[10px] text-stone-500 font-bold mt-1">
                          {isServing 
                            ? `(${baseIngredientsCount} רכיבי בסיס, ${servingIngredientsCount} רכיבי תרחיש)`
                            : `(${baseIngredientsCount} רכיבי בסיס)`}
                        </div>
                      </td>
                      <td className="p-4 text-center text-emerald-900 font-mono font-bold">{totalRawWeight.toFixed(1)}</td>
                      <td className="p-4 text-center text-stone-300 font-bold">-</td>
                      <td className="p-4 text-center text-emerald-700 bg-emerald-100/50 font-mono font-black">
                        {totalNutrientValueRaw.toFixed(2)} {showCalculationDetails.unit}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>

            {/* Step 2: Final Weight Adjustment & Lab Overrides */}
            <section className="space-y-4 text-right">
              <div className="flex items-center gap-3 text-blue-600">
                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-blue-100 font-black text-xs">2</div>
                <h4 className="font-black text-lg">שקלול יחסי והשוואה</h4>
              </div>
              <div className={`grid grid-cols-1 sm:grid-cols-2 ${nutrientId === 'energy_kcal' ? 'lg:grid-cols-4' : 'md:grid-cols-3'} gap-4`}>
                <div className="p-6 bg-stone-50 rounded-[2rem] border border-stone-200 flex flex-col items-center justify-center space-y-2">
                  <p className="text-[10px] font-black text-stone-400 uppercase tracking-widest">{labelBefore}</p>
                  <div className="flex items-end gap-1">
                    <span className="text-2xl font-black text-stone-700">{formatNutrientValue(displayRawValue100)}</span>
                    <span className="text-xs font-bold text-stone-400 mb-1">{showCalculationDetails.unit}</span>
                  </div>
                </div>
                <div className="p-6 bg-blue-50/50 rounded-[2rem] border border-blue-250 flex flex-col items-center justify-center space-y-2 relative overflow-hidden">
                  <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest">{labelAfter}</p>
                  <div className="flex items-end gap-1">
                    <span className="text-2xl font-black text-blue-700 drop-shadow-sm">{formatNutrientValue(displayValue100)}</span>
                    <span className="text-xs font-bold text-blue-400 mb-1">{showCalculationDetails.unit}</span>
                  </div>
                </div>
                {modalUsesLabOverride ? (
                  <div className="p-6 bg-indigo-50 rounded-[2rem] border border-indigo-200 flex flex-col items-center justify-center space-y-2 relative overflow-hidden ring-4 ring-indigo-550/15">
                    <div className="absolute top-0 right-0 px-2.5 py-0.5 bg-indigo-600 text-white text-[9px] font-black uppercase tracking-tighter rounded-bl-xl shadow-md">פעיל בסימון</div>
                    <p className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">{labelOverride}</p>
                    <div className="flex items-end gap-1">
                      <span className="text-2xl font-black text-indigo-700 drop-shadow-sm">{(isLiquid ? modalLabValue * densityFactor : modalLabValue).toFixed(1)}</span>
                      <span className="text-xs font-bold text-indigo-400 mb-1">{showCalculationDetails.unit}</span>
                    </div>
                  </div>
                ) : (
                  targetWeight !== 100 && (
                    <div className="p-6 bg-emerald-50 rounded-[2rem] border border-emerald-200 flex flex-col items-center justify-center space-y-2 relative overflow-hidden">
                      <div className="absolute top-0 right-0 px-3 py-1 bg-emerald-600 text-white text-[9px] font-black uppercase tracking-tighter rounded-bl-xl shadow-md">מנה נבחרת</div>
                      <p className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">ערך במנה ({targetWeight}{isLiquid ? 'מ"ל' : "ג'"})</p>
                      <div className="flex items-end gap-1">
                        <span className="text-2xl font-black text-emerald-700 drop-shadow-sm">{formatNutrientValue(finalValueInTarget)}</span>
                        <span className="text-xs font-bold text-emerald-400 mb-1">{showCalculationDetails.unit}</span>
                      </div>
                    </div>
                  )
                )}

                {nutrientId === 'energy_kcal' && (
                  <div className="p-6 bg-amber-50 rounded-[2rem] border border-amber-250 flex flex-col items-center justify-center space-y-2 relative overflow-hidden ring-4 ring-amber-500/15 animate-in fade-in zoom-in-95 duration-200">
                    <div className="absolute top-0 right-0 px-2.5 py-0.5 bg-amber-600 text-white text-[9px] font-black uppercase tracking-tighter rounded-bl-xl shadow-md">נוסחת Atwater</div>
                    <p className="text-[10px] font-black text-amber-500 uppercase tracking-widest text-center">
                      {currentServingInput !== 100 
                        ? `אנרגיה במנה (${activeServing?.description || 'מנה נבחרת'} - ${currentServingInput}${isLiquid ? 'מ"ל' : "ג'"})` 
                        : `אנרגיה ל-100 ${isLiquid ? 'מ"ל' : "ג'"} (Atwater)`}
                    </p>
                    <div className="flex items-end gap-1">
                      <span className="text-2xl font-black text-amber-700 drop-shadow-sm">
                        {formatNutrientValue((actualFormulatedEnergy * densityFactor * currentServingInput) / 100)}
                      </span>
                      <span className="text-xs font-bold text-amber-400 mb-1">{showCalculationDetails.unit}</span>
                    </div>
                  </div>
                )}
              </div>

              {targetWeight !== 100 && modalUsesLabOverride && (
                <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-250 flex items-center justify-between text-xs font-sans mt-4">
                  <span className="font-extrabold text-emerald-950">
                    {isServing 
                      ? `ערך משוקלל במנה מוגמרת (${targetWeight} ${isLiquid ? 'מ"ל' : 'גרם'}) המבוסס על נתוני מעבדה לתרחיש:`
                      : `ערך משוקלל במנה מוגמרת (${targetWeight} ${isLiquid ? 'מ"ל' : 'גרם'}) המבוסס על נתוני מעבדה:`}
                  </span>
                  <span className="font-black text-emerald-700 bg-white px-2.5 py-1 rounded border border-emerald-100 shadow-sm">{finalValueInTarget.toFixed(1)} {showCalculationDetails.unit}</span>
                </div>
              )}

              {nutrientId === 'energy_kcal' && (
                <div className="p-4 bg-amber-50/50 rounded-2xl border border-amber-200 flex items-start gap-4 text-xs font-sans mt-4">
                  <Info className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-1 text-right">
                    <p className="font-extrabold text-amber-950">
                      חישוב מנה מוגמרת לפי נוסחת Atwater מבוסס על המנה הנבחרת באופציה "חישוב לפי מנה ודילול תווית":
                    </p>
                    <p className="text-amber-800 font-medium leading-relaxed">
                      המנה הפעילה בתווית המורחבת: <strong className="font-black">"{activeServing?.description || 'מנה חופשית'}"</strong> בנפח של <strong className="font-black">{currentServingInput} {isLiquid ? 'מ"ל' : 'גרם'}</strong>. 
                      ערך האנרגיה ל-100 {isLiquid ? 'מ"ל' : 'גרם'} מוגמר הוא <strong className="font-black">{Math.round(actualFormulatedEnergy * densityFactor)} קק"ל</strong>{isLiquid ? ` (בעקבות צפיפות של ${densityFactor} גרם/מ"ל)` : ''}, ולכן למנה הנבחרת הערך הוא <strong className="font-black">{Math.round((actualFormulatedEnergy * densityFactor * currentServingInput) / 100)} קק"ל</strong>.
                    </p>
                  </div>
                </div>
              )}

              {/* Detailed professional explanation of the three calculations requested */}
              <div className="bg-stone-50 rounded-[2rem] border border-stone-200 p-6 space-y-5 shadow-sm font-sans mt-6">
                <div className="flex items-center gap-2.5 text-stone-800 font-black text-sm">
                  <Info className="w-5 h-5 text-stone-500 shrink-0" />
                  <span>הסבר מקצועי: כיצד מחושב השקלול וההשוואה?</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  {/* Total Contribution Box */}
                  <div className="bg-white p-4.5 rounded-2xl border border-stone-150 space-y-2.5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2 text-emerald-700 font-black text-[12px] mb-1">
                        <Plus className="w-4 h-4 shrink-0 text-emerald-500" />
                        <span>1. סה"כ תמורה מהרכיבים</span>
                      </div>
                      <p className="text-stone-600 leading-relaxed text-[11px] font-medium">
                        עבור כל רכיב במתכון, מחושב סך אב המזון שהוא תורם באופן יחסי למשקלו במוצר לפי הנוסחה:
                        <span className="block mt-1.5 font-mono font-bold text-stone-800 bg-stone-50 p-1 rounded text-center text-[10px]" dir="ltr">
                          (ערך ל-100ג' × משקל הרכיב) / 100
                        </span>
                      </p>
                    </div>
                    <p className="text-[10px] text-stone-400 font-semibold pt-2 border-t border-stone-100 mt-2 font-sans">
                      {isServing 
                        ? "בתרחיש למנה, מתכון הבסיס המוגמר נחשב כרכיב מפתח יחיד (הכולל את הריכוז שלו לאחר בישול), ומתווספת תרומת שאר רכיבי המנה."
                        : "חישוב זה מתבצע לכל חומרי הגלם וסיכומו מספק את כמות הרכיב הכוללת בגרמים או קלוריות לכל משקל המתכון (ברוטו)."
                      }
                    </p>
                  </div>

                  {/* Relative Weighting Box */}
                  <div className="bg-white p-4.5 rounded-2xl border border-stone-150 space-y-2.5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2 text-blue-700 font-black text-[12px] mb-1">
                        <Scale className="w-4 h-4 shrink-0 text-blue-500" />
                        <span>2. שקלול יחסי (לפני הכנה)</span>
                      </div>
                      <p className="text-stone-600 leading-relaxed text-[11px] font-medium">
                        מייצג את הריכוז הממוצע המשוקלל של אב המזון ב-100 גרם של תערובת המוצר לפני שחל שינוי כלשהו במשקל:
                        <span className="block mt-1.5 font-mono font-bold text-stone-800 bg-stone-50 p-1 rounded text-center text-[10px]" dir="ltr">
                          (סה"כ תמורה / סך משקל ברוטו) × 100
                        </span>
                      </p>
                    </div>
                    <p className="text-[10px] text-stone-400 font-semibold pt-2 border-t border-stone-100 mt-2 font-sans">
                      {isServing
                        ? "נתון זה מציג את הריכוז היחסי בשלב המוצר הגולמי המשולב (כולל רכיבי המנה) לפני התנדפות או ספיחת המים בתהליך."
                        : "הריכוז מבוסס על משקל חומרי הגלם בלבד ללא התחשבות בפקטור ייבוש, ספיגה או צמצום מים בתהליך הבישול."
                      }
                    </p>
                  </div>

                  {/* Comparison Box */}
                  <div className="bg-white p-4.5 rounded-2xl border border-stone-150 space-y-2.5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2 text-indigo-700 font-black text-[12px] mb-1">
                        <ArrowUpDown className="w-4 h-4 shrink-0 text-indigo-500" />
                        <span>3. השוואה לפני/אחרי הכנה</span>
                      </div>
                      <p className="text-stone-600 leading-relaxed text-[11px] font-medium">
                        אידוי מים במהלך בישול מקטין משקל נטו סופי ומעבה את שאר הערכים. המוהל קטן אך כמות הנוטריינטים קבועה:
                        <span className="block mt-1.5 font-mono font-bold text-stone-800 bg-stone-50 p-1 rounded text-center text-[10px]" dir="ltr">
                          (סך הכל תמורה / משקל מוגמר סופי) × 100
                        </span>
                      </p>
                    </div>
                    <p className="text-[10px] text-stone-400 font-semibold pt-2 border-t border-stone-100 mt-2 font-sans">
                      {isServing
                        ? "איבוד נוזלים מרוכז בתבשיל מעלה את ריכוז אבות המזון היבשים ל-100 גרם מנה בהשוואה לריכוז היחסי של חומרי הגלם."
                        : "אידוי המים (ירידה במשקל נטו) מעלה את ריכוז אבות המזון היבשים ל-100 גרם של מוצר מוגמר."
                      }
                    </p>
                  </div>
                </div>

                <div className="p-3 bg-amber-50 rounded-xl border border-amber-100 text-[10.5px] text-amber-800 font-bold leading-relaxed flex gap-2">
                  <Info className="w-4.5 h-4.5 shrink-0 text-amber-500 mt-0.5" />
                  <p>
                    הערך הסופי מחושב על בסיס המשקל המוגמר ({currentNetWeight.toFixed(0)} גרם). 
                    {weightLostMessage}
                  </p>
                </div>
              </div>
            </section>

            {/* Step 3: Influence of Laboratory Values & Atwater Calculation */}
            {(hasMacroLabValues || modalUsesLabOverride || nutrientId === 'energy_kcal') && (
              <section className="space-y-4 text-right mt-8">
                <div className="flex items-center gap-3 text-indigo-600">
                  <div className="flex items-center justify-center w-8 h-8 rounded-full bg-indigo-100 font-black text-xs">3</div>
                  <h4 className="font-black text-lg">
                    {nutrientId === 'energy_kcal' 
                      ? "חישוב ערך אנרגטי ונוסחת Atwater" 
                      : (isServing ? "שקלול השפעת בדיקות וערכי מעבדה לתרחיש" : "שקלול השפעת בדיקות וערכי מעבדה")}
                  </h4>
                </div>
                
                <div className="p-6 bg-indigo-50/70 rounded-[2rem] border border-indigo-100 space-y-6 shadow-sm font-sans">
                  {/* Detailed Box for the overridden nutrient if applicable */}
                  {modalUsesLabOverride && (
                    <div className="bg-white p-5 rounded-2xl border border-indigo-150 space-y-3.5 shadow-sm">
                      <div className="flex items-center gap-2 text-indigo-950 font-black text-sm">
                        <Zap className="w-5 h-5 text-indigo-500" />
                        <span>השפעת בחירת ערך מעבדה עבור {showCalculationDetails.label}:</span>
                      </div>
                      <p className="text-xs text-stone-600 leading-relaxed">
                        במקום להסתמך על תרומה תיאורטית של חומרי הגלם (<span className="font-bold text-stone-850 font-sans">{finalValuePer100.toFixed(1)} {showCalculationDetails.unit}</span>), נבחר להשתמש בתוצאה מתוקפת של בדיקת מעבדה: <span className="font-black text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100">{modalLabValue.toFixed(1)} {showCalculationDetails.unit}</span>.
                      </p>
                      
                      <div className="bg-indigo-50/50 p-3 rounded-xl flex items-center justify-between text-xs border border-indigo-100/50 font-bold text-indigo-950 font-sans">
                        <span>ההפרש בין ערך המעבדה לחישוב התיאורטי:</span>
                        <span className={(modalLabValue - finalValuePer100) >= 0 ? "text-rose-600 font-bold" : "text-blue-600 font-bold"}>
                          {(modalLabValue - finalValuePer100) >= 0 ? "+" : ""}{(modalLabValue - finalValuePer100).toFixed(1)} {showCalculationDetails.unit} ({(( (modalLabValue - finalValuePer100) / (finalValuePer100 || 1) ) * 100).toFixed(1)}%)
                        </span>
                      </div>
                      <p className="text-[10.5px] text-stone-400 font-medium font-sans">
                        * המערכת מחליפה באופן מיידי את הנתון ומעדכנת את כל התרשימים, ערכי האנרגיה Atwater, וחישוב המנות בהתאם לנתון המעבדה על מנת להבטיח את אמינות התווית ועמידה כחוק בתקן ישראלי 1145.
                      </p>
                    </div>
                  )}

                  {/* Atwater detailed equation breakdown */}
                  {(nutrientId === 'energy_kcal' || hasMacroLabValues) && (
                    <div className="bg-white p-5 rounded-2xl border border-indigo-150 space-y-4 shadow-sm">
                      <div className="flex items-center gap-2 text-indigo-950 font-black text-sm">
                        <Calculator className="w-5 h-5 text-indigo-500 shrink-0" />
                        <span>ניתוח השפעת אבות המזון על הנוסחה האנרגטית Atwater:</span>
                      </div>
                      
                      <p className="text-xs text-stone-600 leading-relaxed font-semibold">
                        אנרגיה מחושבת על פי מקדמי המרה רשמיים של Atwater (ל-100 גרם). להלן פירוט מקור הערכים והשוואת המאזן התקבל:
                      </p>

                      <div className="overflow-x-auto rounded-xl border border-stone-200 font-sans">
                        <table className="w-full text-right text-[11px] border-collapse font-sans">
                          <thead>
                            <tr className="bg-stone-50 border-b border-stone-220 text-stone-700 font-extrabold font-sans">
                              <th className="p-2 font-sans">אב מזון</th>
                              <th className="p-2 text-center font-sans">מקדם (קק"ל/ג')</th>
                              <th className="p-2 text-center font-sans">כמות תיאורטית</th>
                              <th className="p-2 text-center font-sans">כמות מעשית</th>
                              <th className="p-2 text-center bg-indigo-50/20 text-indigo-950 font-black font-sans">תרומה קלורית למזון בפועל</th>
                              <th className="p-2 text-center font-sans">מקור</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-stone-150 font-sans">
                            {/* Proteins */}
                            <tr className="hover:bg-indigo-50/10 hover:text-indigo-950 transition-colors font-sans">
                              <td className="p-2 font-bold text-stone-700">חלבונים</td>
                              <td className="p-2 text-center font-mono">4</td>
                              <td className="p-2 text-center font-mono text-stone-400">{theoryProtein.toFixed(1)} ג'</td>
                              <td className="p-2 text-center font-mono font-extrabold text-stone-850">{actualProtein.toFixed(1)} ג'</td>
                              <td className="p-2 text-center font-mono font-black text-indigo-700 bg-indigo-50/10">{(actualProtein * 4).toFixed(1)} קק"ל</td>
                              <td className="p-2 text-center font-sans">
                                {(useServingForAtwater ? useServingLabValues['protein_g'] : useLabValues['protein_g']) ? (
                                  <span className="bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded text-[9px] font-black">מעבדה ידני</span>
                                ) : (
                                  <span className="bg-stone-100 text-stone-500 px-1.5 py-0.5 rounded text-[9px]">חישוב תיאורטי</span>
                                )}
                              </td>
                            </tr>
                            {/* Fats */}
                            <tr className="hover:bg-indigo-50/10 hover:text-indigo-950 transition-colors font-sans">
                              <td className="p-2 font-bold text-stone-700">שומנים</td>
                              <td className="p-2 text-center font-mono">9</td>
                              <td className="p-2 text-center font-mono text-stone-400">{theoryFat.toFixed(1)} ג'</td>
                              <td className="p-2 text-center font-mono font-extrabold text-stone-850">{actualFat.toFixed(1)} ג'</td>
                              <td className="p-2 text-center font-mono font-black text-indigo-700 bg-indigo-50/10">{(actualFat * 9).toFixed(1)} קק"ל</td>
                              <td className="p-2 text-center font-sans">
                                {(useServingForAtwater ? useServingLabValues['fat_g'] : useLabValues['fat_g']) ? (
                                  <span className="bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded text-[9px] font-black">מעבדה ידני</span>
                                ) : (
                                  <span className="bg-stone-100 text-stone-500 px-1.5 py-0.5 rounded text-[9px]">חישוב תיאורטי</span>
                                )}
                              </td>
                            </tr>
                            {/* Carbs */}
                            <tr className="hover:bg-indigo-50/10 hover:text-indigo-950 transition-colors font-sans">
                              <td className="p-2 font-bold text-stone-700 font-sans">פחמימות (פחות רב-כהליים)</td>
                              <td className="p-2 text-center font-mono">4</td>
                              <td className="p-2 text-center font-mono text-stone-400">{Math.max(0, theoryCarbs - theoryPolyols).toFixed(1)} ג'</td>
                              <td className="p-2 text-center font-mono font-extrabold text-stone-850">{Math.max(0, actualCarbs - actualPolyols).toFixed(1)} ג'</td>
                              <td className="p-2 text-center font-mono font-black text-indigo-700 bg-indigo-50/10">{(Math.max(0, actualCarbs - actualPolyols) * 4).toFixed(1)} קק"ל</td>
                              <td className="p-2 text-center font-sans font-sans">
                                {(useServingForAtwater ? useServingLabValues['carbs_g'] : useLabValues['carbs_g']) ? (
                                  <span className="bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded text-[9px] font-black font-sans font-extrabold">מעבדה ידני</span>
                                ) : (
                                  <span className="bg-stone-100 text-stone-500 px-1.5 py-0.5 rounded text-[9px] font-sans">חישוב תיאורטי</span>
                                )}
                              </td>
                            </tr>
                            {/* Polyols if present */}
                            {Boolean(theoryPolyols || actualPolyols) && (
                              <tr className="hover:bg-indigo-50/10 hover:text-indigo-950 transition-colors bg-stone-50/20 font-sans">
                                <td className="p-2 font-bold text-stone-700 font-sans">רב-כהליים (פוליאולים)</td>
                                <td className="p-2 text-center font-mono">2.4</td>
                                <td className="p-2 text-center font-mono text-stone-400">{theoryPolyols.toFixed(1)} ג'</td>
                                <td className="p-2 text-center font-mono font-extrabold text-stone-850">{actualPolyols.toFixed(1)} ג'</td>
                                <td className="p-2 text-center font-mono font-black text-indigo-700 bg-indigo-50/10">{(actualPolyols * 2.4).toFixed(1)} קק"ל</td>
                                <td className="p-2 text-center font-sans">
                                  {(useServingForAtwater ? useServingLabValues['sugar_alcohols_g'] : useLabValues['sugar_alcohols_g']) ? (
                                    <span className="bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded text-[9px] font-black font-sans font-extrabold">מעבדה ידני</span>
                                  ) : (
                                    <span className="bg-stone-100 text-stone-500 px-1.5 py-0.5 rounded text-[9px] font-sans">חישוב תיאורטי</span>
                                  )}
                                </td>
                              </tr>
                            )}
                            {/* Fiber if present */}
                            {Boolean(theoryFiber || actualFiber) && (
                              <tr className="hover:bg-indigo-50/10 hover:text-indigo-950 transition-colors font-sans bg-stone-50/20">
                                <td className="p-2 font-bold text-stone-700">סיבים תזונתיים</td>
                                <td className="p-2 text-center font-mono">2</td>
                                <td className="p-2 text-center font-mono text-stone-400">{theoryFiber.toFixed(1)} ג'</td>
                                <td className="p-2 text-center font-mono font-extrabold text-stone-850">{actualFiber.toFixed(1)} ג'</td>
                                <td className="p-2 text-center font-mono font-black text-indigo-700 bg-indigo-50/10">{(actualFiber * 2).toFixed(1)} קק"ל</td>
                                <td className="p-2 text-center font-sans">
                                  {(useServingForAtwater ? useServingLabValues['fiber_g'] : useLabValues['fiber_g']) ? (
                                    <span className="bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded text-[9px] font-black">מעבדה ידני</span>
                                  ) : (
                                    <span className="bg-stone-100 text-stone-500 px-1.5 py-0.5 rounded text-[9px]">חישוב תיאורטי</span>
                                  )}
                                </td>
                              </tr>
                            )}
                            {/* Alcohol if present */}
                            {Boolean(theoryAlcohol || actualAlcohol) && (
                              <tr className="hover:bg-indigo-50/10 hover:text-indigo-950 transition-colors font-sans bg-stone-50/20">
                                <td className="p-2 font-bold text-stone-700 font-sans">אלכוהול</td>
                                <td className="p-2 text-center font-mono">7</td>
                                <td className="p-2 text-center font-mono text-stone-400">{theoryAlcohol.toFixed(1)} ג'</td>
                                <td className="p-2 text-center font-mono font-extrabold text-stone-850">{actualAlcohol.toFixed(1)} ג'</td>
                                <td className="p-2 text-center font-mono font-black text-indigo-700 bg-indigo-50/10">{(actualAlcohol * 7).toFixed(1)} קק"ל</td>
                                <td className="p-2 text-center font-sans font-sans">
                                  {(useServingForAtwater ? useServingLabValues['alcohol_g'] : useLabValues['alcohol_g']) ? (
                                    <span className="bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded text-[9px] font-black font-sans font-extrabold">מעבדה ידני</span>
                                  ) : (
                                    <span className="bg-stone-100 text-stone-500 px-1.5 py-0.5 rounded text-[9px] font-sans">חישוב תיאורטי</span>
                                  )}
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>

                      {/* Energetic Impact Analysis */}
                      {isEnergyChanged && (
                        <div className="mt-4 pt-3.5 border-t border-indigo-200/50 space-y-2.5 bg-indigo-100/40 p-3.5 rounded-2xl border border-indigo-200 font-sans">
                          <div className="flex items-center justify-between text-xs font-sans">
                            <span className="font-extrabold text-indigo-950">אנרגיה בחישוב תיאורטי (ללא מעבדה):</span>
                            <span className="font-mono text-stone-500 font-bold">{Math.round(theoryFormulatedEnergy)} קק"ל / 100ג'</span>
                          </div>
                          <div className="flex items-center justify-between text-xs font-sans">
                            <span className="font-extrabold text-indigo-950">אנרגיה מחושבת בפועל (כולל מעבדה):</span>
                            <span className="font-mono text-indigo-700 font-black bg-white px-2.5 py-1 rounded border border-indigo-100 shadow-sm">{Math.round(actualFormulatedEnergy)} קק"ל / 100ג'</span>
                          </div>
                          <div className="pt-2 border-t border-indigo-200 flex items-center justify-between text-sm font-sans">
                            <span className="font-black text-indigo-950 font-sans">שינוי בערך אנרגטי עקב הזנת נתוני מעבדה:</span>
                            <span className={`font-black tracking-tight ${energyDiffPct > 0 ? 'text-rose-600' : 'text-blue-600'}`}>
                              {energyDiffPct > 0 ? `עלייה של ${Math.abs(energyDiffPct).toFixed(1)}% ⬆` : `ירידה של ${Math.abs(energyDiffPct).toFixed(1)}% ⬇`}
                              <span className="text-[10px] mr-2 font-normal text-indigo-805 font-bold font-sans">({(actualFormulatedEnergy - theoryFormulatedEnergy) > 0 ? '+' : ''}{(actualFormulatedEnergy - theoryFormulatedEnergy).toFixed(1)} קק"ל)</span>
                            </span>
                          </div>
                          <p className="text-[10.5px] text-indigo-800/90 font-medium leading-relaxed bg-white/70 p-2.5 rounded-xl border border-indigo-100/50 mt-1 font-sans">
                            <strong>הסבר מקצועי:</strong> מאחר והוזן ערך מעבדה לאב מזון (לדוגמה חלבון או שומן), ריכוז האנרגיה מחושב מחדש באמצעות מקדמי Atwater. שינוי אבות המזון משפיע ישירות על המאזן הקלורי ומציג בדיוק כיצד עדכון אבות המזון החליף את החישוב התאורטי והשפיע על המאזן הקלורי של המוצר.
                          </p>
                        </div>
                      )}

                      {!isEnergyChanged && nutrientId === 'energy_kcal' && (
                        <div className="mt-4 pt-3.5 border-t border-indigo-200/50 space-y-2.5 bg-indigo-50/50 p-3.5 rounded-2xl border border-indigo-150 font-sans">
                          <div className="flex items-center justify-between text-xs font-sans">
                            <span className="font-extrabold text-indigo-950">סה"כ אנרגיה מחושבת לפי נוסחת Atwater:</span>
                            <span className="font-mono text-indigo-700 font-black bg-white px-2.5 py-1 rounded border border-indigo-100 shadow-sm">{Math.round(actualFormulatedEnergy)} קק"ל / 100ג'</span>
                          </div>
                          <div className="pt-2 border-t border-indigo-200 text-[11px] text-stone-600 font-medium leading-relaxed font-sans">
                            <strong>על פי נוסחת Atwater:</strong> <span className="font-mono bg-stone-50/50 px-2 py-1 rounded font-black text-stone-800 text-xs inline-block mt-1" dir="ltr">{(actualProtein * 4).toFixed(1)} + {(Math.max(0, actualCarbs - actualPolyols) * 4).toFixed(1)} + {(actualFat * 9).toFixed(1)} {actualPolyols > 0 ? `+ ${(actualPolyols * 2.4).toFixed(1)}` : ''} {actualFiber > 0 ? `+ ${(actualFiber * 2).toFixed(1)}` : ''} {actualAlcohol > 0 ? `+ ${(actualAlcohol * 7).toFixed(1)}` : ''} = {actualFormulatedEnergy.toFixed(1)} קק"ל</span>
                          </div>
                          <p className="text-[10.5px] text-stone-500 font-medium leading-relaxed mt-1 font-sans">
                            * על פי תקן ישראלי 1145, האנרגיה מחושבת לפי מקדמי המרה אלו (חלבון: 4, פחמימות מופחתות פוליאולים: 4, שומן: 9, פוליאולים: 2.4, סיבים: 2, אלכוהול: 7 קק"ל לכל גרם).
                          </p>
                        </div>
                      )}

                      {/* Specialized Energy Analysis & Formulas for Recipe vs. Serving - Pancake Batter Example */}
                      {nutrientId === 'energy_kcal' && hasServingScenarioIngredients && (
                        <div className="bg-white p-6 rounded-3xl border border-amber-200 space-y-6 shadow-md mt-6 animate-in fade-in duration-300">
                          <div className="flex items-center gap-2.5 text-amber-900 font-extrabold text-base border-b border-amber-100 pb-3">
                            <Calculator className="w-6 h-6 text-amber-600 shrink-0" />
                            <span>פירוט שלבי חישוב אנרגיה מקיף ומעמיק: מתכון בסיס מול תרחיש מנה</span>
                          </div>
                          
                          <p className="text-xs text-stone-600 leading-relaxed font-semibold">
                            במתכון כגון <strong>"אבקה להכנת בלילה לפנקייק"</strong>, קיימים הבדלים מהותיים בחישוב הערך האנרגטי בין <strong>מתכון הבסיסי (האבקה היבשה)</strong> לבין <strong>תרחיש המנה (הפנקייק המוכן לאכילה)</strong>. להלן הסבר שלב-אחר-שלב המלווה בנוסחאות ומציג בדיוק כיצד המערכת מחשבת את שני המצבים:
                          </p>

                          <div className="space-y-6">
                            {/* Option 1: Base Recipe (מתכון בסיס) */}
                            <div className="bg-stone-50 p-5 rounded-2xl border border-stone-200">
                              <div className="flex items-center justify-between mb-3 border-b border-stone-150 pb-2">
                                <span className="bg-stone-200 text-stone-800 text-[11px] font-black px-2.5 py-1 rounded-full">מצב א' • מתכון בסיס (לדוגמה: אבקה יבשה מרוכזת)</span>
                                <span className="text-xs font-bold text-stone-400">אבקה ללא נוזלים / לפני בישול</span>
                              </div>
                              
                              <div className="space-y-3.5 text-xs text-stone-700 leading-relaxed">
                                <p>
                                  במתכון הבסיס מחושב הערך ל-100 גרם של האבקה היבשה עצמה, המורכבת אך ורק מחומרי הגלם היבשים שהזנת (קמח, סוכר, חומרי התפחה וכו').
                                </p>
                                
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-white p-4 rounded-xl border border-stone-150">
                                  <div className="space-y-1.5 border-l border-stone-100 pl-3">
                                    <span className="text-[11px] font-bold text-stone-500">1. סיר איסוף נוטריינטים (ברוטו)</span>
                                    <p className="text-[10.5px] text-stone-600">
                                      המערכת סוכמת את תרומת כל אבות המזון של חומרי הגלם בהתאם למשקלם במתכון:
                                      <span className="block mt-1 font-mono text-[9.5px] bg-stone-50 p-1 rounded text-center font-bold" dir="ltr">
                                        SUM((משקל רכיב × ערך ל-100ג' רכיב) / 100) = {totalNutrientValueRaw.toFixed(1)}
                                      </span>
                                    </p>
                                  </div>
                                  <div className="space-y-1.5 pr-1">
                                    <span className="text-[11px] font-bold text-stone-500">2. משקל ייחוס ל-100 גרם אבקה</span>
                                    <p className="text-[10.5px] text-stone-600">
                                      מכיוון שהתערובת אינה עוברת אידוי מים במהלך הערבוב היבש, משקל המוצר המוגמר ({currentNetWeight.toFixed(0)} ג') זהה למשקל הברוטו היבש ({totalRawWeight.toFixed(0)} ג'):
                                      <span className="block mt-1 font-mono text-[9.5px] bg-stone-50 p-1 rounded text-center font-bold" dir="ltr">
                                        (סה"כ אב מזון / משקל {currentNetWeight.toFixed(0)}ג') × 100 = {finalValuePer100.toFixed(1)} יחידות
                                      </span>
                                    </p>
                                  </div>
                                </div>

                                <div className="p-3.5 bg-amber-50 rounded-xl border border-amber-100 mt-2">
                                  <span className="text-[11px] font-bold text-amber-900 block mb-1">נוסחת Atwater ל-100 גרם אבקת בסיס (הערכים בפועל לפרויקט):</span>
                                  <p className="font-mono text-[10.5px] text-amber-800" dir="ltr">
                                    Energy_Base(kcal) = (Protein × 4) + ((Carbs - Polyols) × 4) + (Fat × 9) + (Fiber × 2) + (Polyols × 2.4)<br />
                                    = ({actualProtein.toFixed(1)} × 4) + ({Math.max(0, actualCarbs - actualPolyols).toFixed(1)} × 4) + ({actualFat.toFixed(1)} × 9) + ({actualFiber.toFixed(1)} × 2) + ({actualPolyols.toFixed(1)} × 2.4)<br />
                                    = <strong className="font-black text-amber-950 font-sans">{actualFormulatedEnergy.toFixed(1)} קק"ל ל-100 גרם אבקת בסיס</strong>
                                  </p>
                                </div>
                              </div>
                            </div>

                            {/* Option 2: Serving Scenario (תרחיש מנה) */}
                            <div className="bg-emerald-50/40 p-5 rounded-2xl border border-emerald-200">
                              <div className="flex items-center justify-between mb-3 border-b border-emerald-150 pb-2">
                                <span className="bg-emerald-600 text-white text-[11px] font-black px-2.5 py-1 rounded-full">מצב ב' • תרחיש מנה (לדוגמה: פנקייק מוגמר מוכן לאכילה)</span>
                                <span className="text-xs font-bold text-emerald-600">הכנת בלילה רטובה + בישול ואיבוד נוזלים</span>
                              </div>

                              <div className="space-y-3.5 text-xs text-stone-700 leading-relaxed font-sans">
                                <p>
                                  בתרחיש המנה מחושב הערך של הפנקייק המוכן - המיוצר על ידי שילוב של אבקת הבסיס יחד עם נוזלים וחומרים נוספים, ולאחר מכן עובר טיגון/אפייה בשטח.
                                </p>

                                <div className="space-y-2.5 bg-white p-4 rounded-xl border border-emerald-100">
                                  <div className="flex items-start gap-2">
                                    <div className="w-5 h-5 bg-emerald-100 text-emerald-800 rounded-full flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">1</div>
                                    <div>
                                      <span className="font-bold text-stone-800">מתכון הבסיס (האבקה) כרכיב מפתח:</span>
                                      <p className="text-[10.5px] text-stone-600 mt-0.5 font-sans">
                                        אבקת הבסיס משולבת כחומר גלם אחד (משקלה נגרר ממתכון הבסיס {isServing ? contributingItems.find(i => i.isBaseRecipeRow)?.weight.toFixed(0) : '100'} גרם) התורם את נוטריינטים שלו, ואליו מתווספים רכיבי המנה כגון מים, ביצים או חלב כפי שתקבע בבלילה.
                                      </p>
                                    </div>
                                  </div>
                                  <div className="flex items-start gap-2 border-t border-emerald-50/50 pt-2.5 mt-2.5">
                                    <div className="w-5 h-5 bg-emerald-100 text-emerald-800 rounded-full flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">2</div>
                                    <div>
                                      <span className="font-bold text-stone-800 font-sans">אידוי/התנדפות מים בתהליך הטיגון:</span>
                                      <p className="text-[10.5px] text-stone-600 mt-0.5">
                                        במהלך הטיגון, חלק ניכר מהמים מתאדה והבלילה מאבדת ממשקלה. סך משקל הבלילה יורד מ-{totalRawWeight.toFixed(0)} גרם ברוטו ל-{currentNetWeight.toFixed(0)} גרם מוגמר סופי בפנקייק.
                                        איבוד מים זה גורם <strong>לריכוז (עיבוי קלורי ותזונתי)</strong> של אבות המזון היבשים לכל 100 גרם פנקייק מוגמר:
                                        <span className="block mt-1.5 font-mono text-[9.5px]/relaxed bg-stone-50 p-1.5 rounded text-center font-bold font-sans" dir="ltr">
                                          ריכוז חלבון לפנקייק מוגמר = (סה"כ חלבון בבלילה {totalNutrientValueRaw.toFixed(1)} ג' / משקל מוגמר {currentNetWeight.toFixed(0)} ג') × 100 = {actualProtein.toFixed(1)} ג'
                                        </span>
                                      </p>
                                    </div>
                                  </div>
                                </div>

                                <div className="p-3.5 bg-emerald-50 rounded-xl border border-emerald-200 mt-2">
                                  <span className="text-[11px] font-bold text-emerald-900 block mb-1">נוסחת Atwater ל-100 {isLiquid ? 'מ"ל' : 'גרם'} מוצר מוגמר (מבוסס על הריכוזים לאחר אידוי/עיבוד):</span>
                                  <p className="font-mono text-[10.5px] text-emerald-800" dir="ltr">
                                    Energy(kcal) = ((Protein × 4) + ((Carbs - Polyols) × 4) + (Fat × 9) + (Fiber × 2) + (Polyols × 2.4)) {isLiquid ? `× Density` : ''}<br />
                                    = (({actualProtein.toFixed(1)} × 4) + ({Math.max(0, actualCarbs - actualPolyols).toFixed(1)} × 4) + ({actualFat.toFixed(1)} × 9) + ({actualPolyols.toFixed(1)} × 2.4) + ({actualFiber.toFixed(1)} × 2)){isLiquid ? ` × ${densityFactor}` : ''}<br />
                                    = <strong className="font-black text-emerald-950 font-sans">{(actualFormulatedEnergy * densityFactor).toFixed(1)} קק"ל ל-100 {isLiquid ? 'מ"ל' : 'גרם'} מוצר מוגמר</strong>
                                  </p>
                                </div>

                                <div className="p-4 bg-indigo-50 border border-indigo-150 rounded-2xl mt-3 flex items-start gap-2.5">
                                  <Info className="w-5 h-5 text-indigo-500 shrink-0 mt-0.5" />
                                  <div className="space-y-1">
                                    <strong className="text-indigo-950 text-[11px] block font-sans">3. שקלול סופי למנת הפצה / צריכה ({currentServingInput} {isLiquid ? 'מ"ל' : 'גרם'}):</strong>
                                    <p className="text-[10.5px] text-indigo-900 leading-relaxed font-sans">
                                      בתווית המזון, ערך האנרגיה לכל מנה (במקרה זה, {activeServing?.description || 'מנה מוגדרת'} {isLiquid ? 'בנפח' : 'במשקל'} {currentServingInput} {isLiquid ? 'מ"ל' : 'גרם'}) מחושב באופן ישיר בריכוז היחסי של המוצר:
                                      <span className="block mt-1.5 font-mono text-[10.5px] bg-white px-2.5 py-1 rounded border border-indigo-100 font-black inline-block" dir="ltr">
                                        ({(actualFormulatedEnergy * densityFactor).toFixed(1)} קק"ל × {currentServingInput} {isLiquid ? 'מל' : "ג'"}) / 100 = {((actualFormulatedEnergy * densityFactor * currentServingInput) / 100).toFixed(1)} קק"ל למנה מוגמרת
                                      </span>
                                    </p>
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Explicit explanation card answering why pancake powder is diluted vs cooked pancake */}
                            <div className="p-4.5 bg-indigo-950 text-white rounded-2xl flex items-start gap-4 shadow-lg">
                              <HelpCircle className="w-6 h-6 text-cyan-400 shrink-0 mt-0.5" />
                              <div className="space-y-1 text-right font-sans">
                                <span className="font-black text-xs text-cyan-400 uppercase tracking-widest block">מדוע חלה השתנות קלורית והפרש בדילול?</span>
                                <p className="text-[11px]/relaxed text-stone-200">
                                  <strong>אבקה להכנת בלילה לפנקייק</strong> הינה אבקה יבשה ומרוכזת קלורית מאוד (לרוב 300+ קק"ל ל-100 גרם) מפני שהיא נטולת מים לחלוטין. ברגע שמוסיפים חלב או מים ליצירת בלילה, רמת הלחות בבלילה עולה פלאים ולכן הערך הקלורי הממוצע ל-100 גרם בלילה רטובה <strong>צונח משמעותית</strong> (המים מדללים את הריכוז היחסי). במהלך הטיגון, חלק מהמים הללו מתאדים מחדש, מה שגורם לעלייה קלה חזרה בריכוז הקלורי ל-100 גרם מאכל מוגמר. המערכת מחשבת באופן מדויק מתמטית ופיזיקלית את משחקי הדילול והריכוז הללו בכל אחד משלבי ההכנה!
                                </p>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Step 4: Israeli Standards 1145 Rounding Rules */}
            <section className="space-y-4 text-right mt-8 border-t border-stone-200 pt-6">
              <div className="flex items-center gap-3 text-amber-600">
                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-amber-100 font-black text-xs">4</div>
                <h4 className="font-black text-lg">חוקי עיגול ודרישות סימון (תקן ישראלי 1145)</h4>
              </div>

              <div className="bg-white rounded-[2rem] border border-amber-200 p-6 space-y-6 shadow-sm font-sans">
                {/* Specific explanation for current nutrient */}
                <div className="bg-amber-50/50 p-5 rounded-2xl border border-amber-100 space-y-3">
                  <div className="flex items-center gap-2.5 text-amber-900 font-extrabold text-sm">
                    <Scale className="w-5 h-5 text-amber-600 shrink-0" />
                    <span>יישום העיגול עבור {showCalculationDetails.label}:</span>
                  </div>
                  <div className="text-xs text-stone-700 leading-relaxed space-y-2">
                    <p>
                      הערך המחושב המדויק ל-100 {isLiquid ? 'מ"ל' : 'גרם'} מוצר מוגמר הוא <strong className="font-bold text-stone-900">{formatNutrientValue(displayValue100)} {showCalculationDetails.unit}</strong>.
                      {targetWeight !== 100 && (
                        <span> ובמנה של <strong className="font-bold text-stone-900">{targetWeight} {isLiquid ? 'מ"ל' : 'גרם'}</strong> הערך המדויק הוא <strong className="font-bold text-stone-900">{formatNutrientValue(finalValueInTarget)} {showCalculationDetails.unit}</strong>.</span>
                      )}
                    </p>
                    
                    {/* Detailed dynamic text depending on nutrient and value */}
                    <div className="p-4 bg-white rounded-xl border border-amber-200/60 font-medium">
                      {(() => {
                        const val100 = displayValue100;
                        const valServing = finalValueInTarget;
                        const labelHe = showCalculationDetails.label;
                        
                        // Let's analyze the exact rounding that was applied
                        let ruleText100 = "";
                        let ruleTextServing = "";
                        
                        if (['חלבונים', 'סך הפחמימות', 'סך השומנים', 'סוכרים', 'סיבים תזונתיים', 'רב-כהליים', 'עמילנים'].includes(labelHe)) {
                          if (val100 < 0.5) {
                            ruleText100 = `בשל היותו פחות מ-0.5 גרם, הוא מעוגל ל-0 גרם על גבי התווית.`;
                          } else if (val100 <= 10) {
                            ruleText100 = `בשל היותו בין 0.5 גרם ל-10 גרם, הוא מעוגל ל-0.1 גרם הקרוב ביותר (${(Math.round(val100 * 10) / 10).toFixed(1)} גרם).`;
                          } else {
                            ruleText100 = `בשל היותו מעל 10 גרם, הוא מעוגל למספר השלם הקרוב ביותר (${Math.round(val100)} גרם).`;
                          }
                          
                          if (targetWeight !== 100) {
                            if (valServing < 0.5) {
                              ruleTextServing = `בשל היותו פחות מ-0.5 גרם במנה, הוא מעוגל ל-0 גרם בתווית המנה.`;
                            } else if (valServing <= 10) {
                              ruleTextServing = `בשל היותו בין 0.5 גרם ל-10 גרם במנה, הוא מעוגל ל-0.1 גרם הקרוב ביותר (${(Math.round(valServing * 10) / 10).toFixed(1)} גרם).`;
                            } else {
                              ruleTextServing = `בשל היותו מעל 10 גרם במנה, הוא מעוגל למספר השלם הקרוב ביותר (${Math.round(valServing)} גרם).`;
                            }
                          }
                        } else if (labelHe === 'נתרן') {
                          if (val100 < 5) {
                            ruleText100 = `בשל היותו פחות מ-5 מ״ג, הוא מעוגל ל-0 מ״ג בתווית.`;
                          } else if (val100 <= 120) {
                            ruleText100 = `בשל היותו בין 5 מ״ג ל-120 מ״ג, הוא מעוגל ל-1 מ״ג הקרוב ביותר (${Math.round(val100)} מ״ג).`;
                          } else {
                            ruleText100 = `בשל היותו מעל 120 מ״ג, הוא מעוגל למרווח ה-5 מ״ג או 10 מ״ג הקרוב ביותר.`;
                          }
                          
                          if (targetWeight !== 100) {
                            if (valServing < 5) {
                              ruleTextServing = `בשל היותו פחות מ-5 מ״ג במנה, הוא מעוגל ל-0 מ״ג בתווית המנה.`;
                            } else if (valServing <= 120) {
                              ruleTextServing = `בשל היותו בין 5 מ״ג ל-120 מ״ג במנה, הוא מעוגל ל-1 מ״ג הקרוב ביותר (${Math.round(valServing)} מ״ג).`;
                            } else {
                              ruleTextServing = `בשל היותו מעל 120 מ״ג במנה, הוא מעוגל למרווח ה-5 מ״ג או 10 מ״ג הקרוב במנה.`;
                            }
                          }
                        } else if (labelHe === 'כולסטרול') {
                          if (val100 <= 2.5) {
                            ruleText100 = `בשל היותו שווה או פחות מ-2.5 מ״ג, הוא מעוגל ל-0 מ״ג בתווית.`;
                          } else {
                            ruleText100 = `בשל היותו מעל 2.5 מ״ג, הוא מעוגל ל-1 מ״ג הקרוב ביותר (${Math.round(val100)} מ״ג).`;
                          }
                          
                          if (targetWeight !== 100) {
                            if (valServing <= 2.5) {
                              ruleTextServing = `בשל היותו שווה או פחות מ-2.5 מ״ג במנה, הוא מעוגל ל-0 מ״ג בתווית המנה.`;
                            } else {
                              ruleTextServing = `בשל היותו מעל 2.5 מ״ג במנה, הוא מעוגל ל-1 מ״ג הקרוב ביותר (${Math.round(valServing)} מ״ג).`;
                            }
                          }
                        } else if (labelHe === 'אנרגיה' || labelHe === 'אנרגיה (קלוריות)') {
                          ruleText100 = `אנרגיה מעוגלת תמיד למספר השלם הקרוב ביותר (${Math.round(val100)} קלוריות).`;
                          if (targetWeight !== 100) {
                            ruleTextServing = `אנרגיה במנה מעוגלת למספר השלם הקרוב ביותר (${Math.round(valServing)} קלוריות).`;
                          }
                        } else {
                          ruleText100 = `מיושם כלל עיגול סטנדרטי על פי אופי הרכיב.`;
                        }
                        
                        return (
                          <div className="space-y-2 text-stone-800">
                            <div><strong className="text-amber-900">ל-100 גרם:</strong> {ruleText100}</div>
                            {targetWeight !== 100 && (
                              <div className="mt-1.5 pt-1.5 border-t border-stone-100"><strong className="text-amber-900">למנה ({targetWeight} גרם):</strong> {ruleTextServing}</div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                </div>

                {/* General standards table */}
                <div className="space-y-3 text-right">
                  <h5 className="font-extrabold text-sm text-stone-850">טבלת חוקי עיגול תזונתיים רשמית (תקן 1145):</h5>
                  <div className="overflow-x-auto rounded-2xl border border-stone-200">
                    <table className="w-full text-right text-xs border-collapse">
                      <thead>
                        <tr className="bg-stone-50 border-b border-stone-200 text-stone-700 font-black">
                          <th className="p-3">רכיב תזונתי</th>
                          <th className="p-3 text-center">טווח ערך מחושב</th>
                          <th className="p-3 text-center">כלל עיגול על פי ת"י 1145</th>
                          <th className="p-3 text-center">דוגמת עיגול</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100 text-stone-600">
                        {/* Macronutrients row */}
                        <tr className="hover:bg-amber-50/20 transition-colors">
                          <td className="p-3 font-bold text-stone-800">שומנים, פחמימות, חלבונים, סוכרים, סיבים, רב-כהליים</td>
                          <td className="p-3 text-center text-[11px]">
                            פחות מ-0.5 גרם<br/>
                            0.5 עד 10 גרם<br/>
                            מעל 10 גרם
                          </td>
                          <td className="p-3 text-center text-[11px]">
                            מתעגל ל-0 גרם<br/>
                            מעוגל ל-0.1 גרם הקרוב ביותר<br/>
                            מעוגל ל-1 גרם הקרוב ביותר
                          </td>
                          <td className="p-3 text-center font-mono text-[11px]">
                            0.24 גרם 🡠 <strong>0 גרם</strong><br/>
                            1.26 גרם 🡠 <strong>1.3 גרם</strong><br/>
                            12.4 גרם 🡠 <strong>12 גרם</strong>
                          </td>
                        </tr>
                        {/* Sodium row */}
                        <tr className="hover:bg-amber-50/20 transition-colors">
                          <td className="p-3 font-bold text-stone-800">נתרן (סודיום)</td>
                          <td className="p-3 text-center text-[11px]">
                            פחות מ-5 מ״ג<br/>
                            5 עד 120 מ״ג<br/>
                            מעל 120 מ״ג
                          </td>
                          <td className="p-3 text-center text-[11px]">
                            מתעגל ל-0 מ״ג<br/>
                            מעוגל ל-1 מ״ג הקרוב ביותר<br/>
                            מעוגל ל-5 מ״ג הקרובים ביותר
                          </td>
                          <td className="p-3 text-center font-mono text-[11px]">
                            4.2 מ״ג 🡠 <strong>0 מ״ג</strong><br/>
                            45.3 מ״ג 🡠 <strong>45 מ״ג</strong><br/>
                            143 מ״ג 🡠 <strong>145 מ״ג</strong>
                          </td>
                        </tr>
                        {/* Cholesterol row */}
                        <tr className="hover:bg-amber-50/20 transition-colors">
                          <td className="p-3 font-bold text-stone-800">כולסטרול</td>
                          <td className="p-3 text-center text-[11px]">
                            עד 2.5 מ״ג (כולל)<br/>
                            מעל 2.5 מ״ג
                          </td>
                          <td className="p-3 text-center text-[11px]">
                            מתעגל ל-0 מ״ג<br/>
                            מעוגל ל-1 מ״ג הקרוב ביותר
                          </td>
                          <td className="p-3 text-center font-mono text-[11px]">
                            2.4 מ״ג 🡠 <strong>0 מ״ג</strong><br/>
                            12.3 מ״ג 🡠 <strong>12 מ״ג</strong>
                          </td>
                        </tr>
                        {/* Energy row */}
                        <tr className="hover:bg-amber-50/20 transition-colors">
                          <td className="p-3 font-bold text-stone-800">אנרגיה (קלוריות)</td>
                          <td className="p-3 text-center text-[11px]">כל ערך</td>
                          <td className="p-3 text-center text-[11px]">מעוגל ל-1 קלוריה הקרובה (מספר שלם)</td>
                          <td className="p-3 text-center font-mono text-[11px]">235.4 קק״ל 🡠 <strong>235 קק״ל</strong></td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Informative text about standard 1145 */}
                <div className="p-3.5 bg-stone-50 rounded-xl border border-stone-200 text-[10.5px] leading-relaxed text-stone-500 font-medium">
                  <p>
                    * מטרת כללי העיגול בתקן ישראלי 1145 היא למנוע דימוי שגוי של דיוק מעבדתי מופרז (מכיוון שלחומרי גלם טבעיים יש שונות ביולוגית רבה), ולאפשר לצרכנים לקבל מידע פשוט, קריא וברור על הרכב המזון ללא שברי גרמים זניחים.
                  </p>
                </div>
              </div>
            </section>
          </div>
          
          <div className="p-8 bg-stone-50 border-t border-stone-200 flex justify-end">
            <button 
              onClick={() => setShowCalculationDetails(null)}
              className="px-10 py-4 bg-stone-900 text-white rounded-2xl font-black hover:bg-stone-800 transition-all active:scale-95 shadow-xl shadow-stone-900/20 text-sm tracking-wide cursor-pointer font-sans"
            >
              הבנתי, תודה
            </button>
          </div>
        </motion.div>
      </div>,
      document.body
    );
  };
  const renderPrepInstructionsModal = () => {
    if (!isPrepInstructionsOpen) return null;

    return createPortal(
      <div 
        className="fixed inset-0 z-[100000] flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm shadow-2xl"
        onClick={() => setIsPrepInstructionsOpen(false)}
      >
        <motion.div 
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="bg-white rounded-[2.5rem] w-full max-w-xl overflow-hidden shadow-2xl border border-stone-150 text-right font-rubik"
          onClick={e => e.stopPropagation()}
          dir="rtl"
        >
          {/* Header */}
          <div className="bg-emerald-600 p-6 text-white flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center shadow-inner">
                <FileText className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="text-xl font-black tracking-tight">הוראות פיתוח מתכון</h3>
                <p className="text-emerald-100 font-bold text-[11px] mt-0.5">הנחיות פנימיות, סדר ערבוב, תהליך ייצור והערות פיתוח</p>
              </div>
            </div>
            <button 
              onClick={() => setIsPrepInstructionsOpen(false)} 
              className="p-2 hover:bg-white/10 rounded-xl transition-all cursor-pointer"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 space-y-5">
            <div className="flex flex-col gap-2">
              <label className="text-[12px] font-black text-stone-500 uppercase tracking-wider block">הוראות פיתוח פנימיות (עד 1000 תווים):</label>
              <textarea
                value={tempPrepInstructions}
                onChange={(e) => setTempPrepInstructions(e.target.value.slice(0, 1000))}
                className="w-full min-h-[140px] bg-stone-50 border border-stone-200 rounded-2xl p-4 text-sm font-semibold text-stone-800 focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none transition-all placeholder:text-stone-300 resize-none leading-relaxed"
                placeholder="רשום פה הנחיות פנימיות, למשל: סדר הזנת רכיבים, מהירויות וזמני ערבוב במערבל, טמפרטורות עבודה, והערות שימושיות למעבדת הפיתוח..."
                maxLength={1000}
              />
              <div className="flex justify-between items-center px-1">
                <span className="text-[10px] text-stone-400 font-bold">הוראות אלה הן פנימיות לצוות הפיתוח ולא מיועדות להדפסה על גבי התווית.</span>
                <span className={`text-[11px] font-black tracking-wide ${
                  tempPrepInstructions.length >= 900 ? 'text-red-500' : tempPrepInstructions.length >= 700 ? 'text-amber-500' : 'text-stone-400'
                }`}>
                  {tempPrepInstructions.length}/1000 תווים
                </span>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTempPrepInstructions('')}
                className="text-xs font-bold text-stone-450 hover:text-red-500 px-3 py-1.5 rounded-lg hover:bg-red-50 transition-all cursor-pointer"
              >
                נקה הכל
              </button>
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4.5 bg-stone-50 border-t border-stone-150 flex justify-end gap-3 shrink-0 font-rubik">
            <button 
              onClick={() => setIsPrepInstructionsOpen(false)}
              className="px-5 py-2.5 text-xs font-bold text-stone-500 hover:bg-stone-100 rounded-xl transition-all cursor-pointer"
            >
              ביטול
            </button>
            <button 
              onClick={() => {
                setProductDescription(tempPrepInstructions);
                setIsPrepInstructionsOpen(false);
              }}
              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl shadow-md cursor-pointer transition-all active:scale-95 flex items-center gap-1.5"
            >
              <span>אשר ושמור</span>
            </button>
          </div>
        </motion.div>
      </div>,
      document.body
    );
  };

  const renderLabelInstructionsModal = () => {
    if (!isLabelInstructionsOpen) return null;

    const commonLabelPhrases = [
      "יש לשמור בקירור (4-0 מעלות)",
      "יש לשמור במקום קריר, יבש ומוצל",
      "חימום במיקרוגל: 2 דקות בקערה",
      "אפייה בתנור: 180 מעלות למשך 15 דקות",
      "יש להוסיף מים חמים עד הסימון ולערבב",
      "לצרוך בתוך 3 ימים מיום הפתיחה",
    ];

    return createPortal(
      <div 
        className="fixed inset-0 z-[100000] flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm shadow-2xl"
        onClick={() => setIsLabelInstructionsOpen(false)}
      >
        <motion.div 
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="bg-white rounded-[2.5rem] w-full max-w-xl overflow-hidden shadow-2xl border border-stone-150 text-right font-rubik"
          onClick={e => e.stopPropagation()}
          dir="rtl"
        >
          {/* Header */}
          <div className="bg-blue-600 p-6 text-white flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center shadow-inner">
                <Package className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="text-xl font-black tracking-tight">הוראות שימוש</h3>
                <p className="text-blue-105 font-bold text-[11px] mt-0.5">טקסט הוראות המופיע על גבי התווית (חימום במיקרוגל, אפייה, הוספת מים וכדומה)</p>
              </div>
            </div>
            <button 
              onClick={() => setIsLabelInstructionsOpen(false)} 
              className="p-2 hover:bg-white/10 rounded-xl transition-all cursor-pointer"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 space-y-5">
            <div className="flex flex-col gap-2">
              <label className="text-[12px] font-black text-stone-500 uppercase tracking-wider block">הזן טקסט הוראות שימוש לתווית (עד 150 תווים):</label>
              <textarea
                value={tempLabelInstructions}
                onChange={(e) => setTempLabelInstructions(e.target.value.slice(0, 150))}
                className="w-full min-h-[100px] bg-stone-50 border border-stone-200 rounded-2xl p-4 text-sm font-semibold text-stone-800 focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all placeholder:text-stone-300 resize-none leading-relaxed"
                placeholder="רשום פה הוראות הכנה המיועדות לצרכן על גבי התווית, כגון: 'חימום במיקרוגל במשך 2 דקות בתפזורת', 'יש להוסיף 200 מ״ל מים רותחים ולערבב'..."
                maxLength={150}
              />
              <div className="flex justify-between items-center px-1">
                <span className="text-[10px] text-stone-400 font-bold">הוראות אלה ישולבו בתווית הסימון התזונתי</span>
                <span className={`text-[11px] font-black tracking-wide ${
                  tempLabelInstructions.length >= 140 ? 'text-red-500' : tempLabelInstructions.length >= 120 ? 'text-amber-500' : 'text-stone-400'
                }`}>
                  {tempLabelInstructions.length}/150 תווים
                </span>
              </div>
            </div>

            {/* Presets Badges */}
            <div className="space-y-2">
              <span className="text-[11px] font-bold text-stone-400 block text-right">ביטויים נפוצים לתוויות (לחץ להוספה מהירה):</span>
              <div className="flex flex-wrap gap-1.5 justify-start" style={{ direction: 'rtl' }}>
                {commonLabelPhrases.map((phrase, i) => (
                  <button
                    key={phrase}
                    type="button"
                    onClick={() => {
                      const current = tempLabelInstructions.trim();
                      if (!current) {
                        setTempLabelInstructions(phrase);
                      } else {
                        const separator = current.endsWith('.') || current.endsWith(',') ? ' ' : ', ';
                        const combined = `${current}${separator}${phrase}`.slice(0, 150);
                        setTempLabelInstructions(combined);
                      }
                    }}
                    className="px-2.5 py-1.5 bg-stone-50 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 text-[10.5px] font-semibold text-stone-600 rounded-lg border border-stone-200/60 transition-all cursor-pointer"
                  >
                    + {phrase}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setTempLabelInstructions('')}
                className="text-xs font-bold text-stone-450 hover:text-red-500 px-3 py-1.5 rounded-lg hover:bg-red-50 transition-all cursor-pointer"
              >
                נקה הכל
              </button>
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4.5 bg-stone-50 border-t border-stone-150 flex justify-end gap-3 shrink-0">
            <button 
              onClick={() => setIsLabelInstructionsOpen(false)}
              className="px-5 py-2.5 text-xs font-bold text-stone-500 hover:bg-stone-100 rounded-xl transition-all cursor-pointer"
            >
              ביטול
            </button>
            <button 
              onClick={() => {
                setLabelInstructions(tempLabelInstructions);
                setIsLabelInstructionsOpen(false);
              }}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs rounded-xl shadow-md cursor-pointer transition-all active:scale-95 flex items-center gap-1.5"
            >
              <span>אשר ושמור</span>
            </button>
          </div>
        </motion.div>
      </div>,
      document.body
    );
  };

  const addIngredient = (food: Food, customName?: string) => {
    const waterNutrient = food.nutrients?.find(n => n.code === 'water_g');
    const water_100g = waterNutrient ? waterNutrient.value : 0;
    const weight = 100;
    const solids = weight * (1 - water_100g / 100);

    const targetName = customName || food.nameHe || food.nameEn;
    const newIng: RecipeIngredient = {
      instanceId: `ing-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      foodId: food.id,
      nameHe: targetName,
      originalName: food.originalName,
      weight,
      nutrients: food.nutrients || [],
      water_100g,
      solids,
      subIngredients: food.subIngredients,
      isCompositeIngredient: food.isCompositeIngredient,
      showOnLabel: true,
      isAdditive: false,
      useConversion: false,
      originalAmount: undefined,
      originalUnit: 'g',
      density: undefined,
      originalConversionDetail: undefined,
      previousManualWeight: weight
    };
    setSelectedIngredients(autoMarkQidForFeaturedIngredients([...selectedIngredients, newIng], name));
    setSearchTerm('');

    // Active auto-scanning logic when ingredient is added
    const detectedAllergens = analyzeSingleIngredientAllergens(targetName, food.id);
    if (detectedAllergens.length > 0) {
      setAllergenScannerNotice({
        ingredientName: targetName,
        detectedAllergens
      });
      setShowAllergensSection(true);
    } else {
      setAllergenScannerNotice(null);
    }
  };

  const addAdditive = (additive: FoodAdditive) => {
    const weight = 1; // Default small weight for additives
    const targetName = `${additive.e_number} - ${additive.name_he}`;
    const newIng: RecipeIngredient = {
      instanceId: Math.random().toString(36).substring(2, 9),
      foodId: additive.id || additive.e_number,
      nameHe: targetName,
      weight,
      nutrients: [], // Additives usually don't have nutrients in this context
      water_100g: 0,
      solids: weight,
      showOnLabel: true,
      isAdditive: true,
      technologicalRole: additive.category_he || 'תוסף מזון',
      eNumber: additive.e_number,
      useConversion: false,
      originalAmount: undefined,
      originalUnit: 'g',
      density: undefined,
      originalConversionDetail: undefined,
      previousManualWeight: weight
    };
    setSelectedIngredients(autoMarkQidForFeaturedIngredients([...selectedIngredients, newIng], name));
    setSearchTerm('');

    // Active auto-scanning logic when additive is added
    const detectedAllergens = analyzeSingleIngredientAllergens(targetName, additive.id || additive.e_number);
    if (detectedAllergens.length > 0) {
      setAllergenScannerNotice({
        ingredientName: targetName,
        detectedAllergens
      });
      setShowAllergensSection(true);
    } else {
      setAllergenScannerNotice(null);
    }
  };

  const removeIngredient = (index: number) => {
    setSelectedIngredients(selectedIngredients.filter((_, i) => i !== index));
  };

  const updateIngredientWeight = (index: number, weight: number | undefined) => {
    let finalWeight = weight;
    if (finalWeight === undefined || isNaN(finalWeight) || finalWeight < 0) {
      finalWeight = 0;
    }

    const otherWeightsSum = selectedIngredients
      .filter((ing, i) => i !== index && !ing.isServingScenario)
      .reduce((sum, ing) => sum + (ing.weight || 0), 0);
    const newTotalWeight = otherWeightsSum + finalWeight;

    const nextIngredients = selectedIngredients.map((ing, i) => {
      if (i !== index) {
        let newPct = ing.grossPercentage;
        if (newPct !== undefined && newTotalWeight > 0) {
          newPct = Number((((ing.weight || 0) / newTotalWeight) * 100).toFixed(2));
        }
        return {
          ...ing,
          grossPercentage: newPct
        };
      }
      const solids = finalWeight * (1 - (ing.water_100g || 0) / 100);
      const newPct = newTotalWeight > 0 ? Number(((finalWeight / newTotalWeight) * 100).toFixed(2)) : undefined;
      return {
        ...ing,
        weight: finalWeight,
        solids,
        previousManualWeight: finalWeight,
        grossPercentage: ing.grossPercentage !== undefined ? newPct : undefined
      };
    });
    setSelectedIngredients(nextIngredients);
    setError(null);
  };

  const updateIngredientGrossPercentage = (index: number, grossPercentage: number | undefined) => {
    let finalPct = grossPercentage;
    if (finalPct === undefined || isNaN(finalPct) || finalPct < 0) {
      const nextIngredients = selectedIngredients.map((ing, i) => {
        if (i === index) {
          return {
            ...ing,
            grossPercentage: undefined
          };
        }
        return ing;
      });
      setSelectedIngredients(nextIngredients);
      setError(null);
      return;
    }

    // Clamp finalPct between 0 and 100
    finalPct = Math.max(0, Math.min(100, finalPct));

    let currentTotal = Number(totalWeight.toFixed(2));
    if (currentTotal <= 0 || !currentTotal || isNaN(currentTotal)) {
      currentTotal = 100;
    }

    const otherIngredients = selectedIngredients.filter((ing, i) => i !== index && !ing.isServingScenario);

    // Sum of old percentages of other standard ingredients
    let otherPctsSum = 0;
    const oldPcts = selectedIngredients.map((ing, i) => {
      if (ing.isServingScenario || i === index) return 0;
      const pct = ing.grossPercentage !== undefined
        ? ing.grossPercentage
        : (currentTotal > 0 ? (ing.weight / currentTotal) * 100 : 0);
      otherPctsSum += pct;
      return pct;
    });

    const remainingPct = 100 - finalPct;

    let accumulatedWeightSum = 0;
    let accumulatedPctSum = 0;
    
    // Find the last other standard ingredient index to adjust for rounding discrepancies
    let lastOtherStandardIdx = -1;
    for (let i = selectedIngredients.length - 1; i >= 0; i--) {
      if (i !== index && !selectedIngredients[i].isServingScenario) {
        lastOtherStandardIdx = i;
        break;
      }
    }

    const nextIngredients = selectedIngredients.map((ing, i) => {
      if (ing.isServingScenario) return ing;

      if (i === index) {
        const targetWeight = Number(((finalPct / 100) * currentTotal).toFixed(2));
        accumulatedWeightSum += targetWeight;
        accumulatedPctSum += finalPct;
        return {
          ...ing,
          weight: targetWeight,
          solids: targetWeight * (1 - (ing.water_100g || 0) / 100),
          grossPercentage: Number(finalPct.toFixed(2))
        };
      }

      // Calculate the new percentage for this other ingredient
      let newPct = 0;
      if (otherPctsSum > 0) {
        newPct = oldPcts[i] * (remainingPct / otherPctsSum);
      } else if (otherIngredients.length > 0) {
        newPct = remainingPct / otherIngredients.length;
      }
      
      newPct = Number(newPct.toFixed(2));
      let newWeight = Number(((newPct / 100) * currentTotal).toFixed(2));

      // If it is the last other standard ingredient, adjust for rounding so total percent is exactly 100% and total weight is exactly currentTotal
      if (i === lastOtherStandardIdx) {
        const expectedPct = Math.max(0, 100 - accumulatedPctSum);
        newPct = Number(expectedPct.toFixed(2));
        
        const expectedWeight = Math.max(0, currentTotal - accumulatedWeightSum);
        newWeight = Number(expectedWeight.toFixed(2));
      } else {
        accumulatedWeightSum += newWeight;
        accumulatedPctSum += newPct;
      }

      return {
        ...ing,
        weight: newWeight,
        solids: newWeight * (1 - (ing.water_100g || 0) / 100),
        grossPercentage: newPct
      };
    });

    setSelectedIngredients(nextIngredients);
    setTotalWeight(currentTotal);
    setError(null);
  };

  const updateTotalWeight = (newTotalWeight: number) => {
    let finalTotalWeight = Number(newTotalWeight.toFixed(2));
    if (finalTotalWeight === undefined || isNaN(finalTotalWeight) || finalTotalWeight <= 0) {
      finalTotalWeight = 100;
    }

    const standardIngs = selectedIngredients.filter(ing => !ing.isServingScenario);
    const currentSum = standardIngs.reduce((sum, ing) => sum + (ing.weight || 0), 0);

    const nextIngredients = selectedIngredients.map((ing) => {
      if (ing.isServingScenario) return ing;
      
      let newWeight = ing.weight;
      if (currentSum > 0) {
        newWeight = Number((ing.weight * (finalTotalWeight / currentSum)).toFixed(2));
      } else if (standardIngs.length > 0) {
        newWeight = Number((finalTotalWeight / standardIngs.length).toFixed(2));
      } else {
        newWeight = 0;
      }

      const pct = finalTotalWeight > 0 ? Number(((newWeight / finalTotalWeight) * 100).toFixed(2)) : undefined;

      return {
        ...ing,
        weight: newWeight,
        solids: newWeight * (1 - (ing.water_100g || 0) / 100),
        grossPercentage: pct
      };
    });

    setTotalWeight(finalTotalWeight);
    setSelectedIngredients(nextIngredients);
    setError(null);
  };

  const updateIngredientConversion = (
    index: number,
    useConversion: boolean,
    amount: number | undefined,
    unit: string | undefined,
    density: number | undefined
  ) => {
    const nextIngredients = selectedIngredients.map((ing, i) => {
      if (i !== index) return ing;

      let newWeight = ing.weight;
      let explanation = '';

      if (useConversion) {
        // Capture previous manual weight before applying/updating conversion
        const prevWeight = ing.previousManualWeight !== undefined ? ing.previousManualWeight : ing.weight;

        if (amount !== undefined && amount !== null && !isNaN(amount)) {
          const unitValue = unit || 'g';
          const dens = density !== undefined && density !== null ? density : 1.0;

          switch (unitValue) {
            case 'g':
              newWeight = amount;
              explanation = `${amount} ג׳`;
              break;
            case 'kg':
              newWeight = amount * 1000;
              explanation = `${amount} ק״ג * 1000 = ${newWeight} ג׳`;
              break;
            case 'ml':
              newWeight = amount * dens;
              explanation = `${amount} מ״ל * ${dens} (צפיפות) = ${newWeight.toFixed(1)} ג׳`;
              break;
            case 'l':
              newWeight = amount * 1000 * dens;
              explanation = `${amount} ליטר * 1000 * ${dens} (צפיפות) = ${newWeight.toFixed(1)} ג׳`;
              break;
            case 'cup': {
              const ml = amount * 240;
              newWeight = ml * dens;
              explanation = `${amount} כוסות * 240 מ״ל * ${dens} = ${newWeight.toFixed(1)} ג׳`;
              break;
            }
            case 'tbsp': {
              const ml = amount * 15;
              newWeight = ml * dens;
              explanation = `${amount} כפות * 15 מ״ל * ${dens} = ${newWeight.toFixed(1)} ג׳`;
              break;
            }
            case 'tsp': {
              const ml = amount * 5;
              newWeight = ml * dens;
              explanation = `${amount} כפיות * 5 מ״ל * ${dens} = ${newWeight.toFixed(1)} ג׳`;
              break;
            }
            default:
              newWeight = amount;
              explanation = `${amount} ג׳`;
          }

          newWeight = Math.round(newWeight * 100) / 100;
        } else {
          explanation = '—';
        }

        const solids = (newWeight || 0) * (1 - (ing.water_100g || 0) / 100);
        return {
          ...ing,
          weight: newWeight,
          solids,
          useConversion: true,
          previousManualWeight: prevWeight,
          originalAmount: amount,
          originalUnit: unit,
          density,
          originalConversionDetail: explanation
        };
      } else {
        // Disabling conversion: restore the previous manual weight!
        const restoredWeight = ing.previousManualWeight !== undefined ? ing.previousManualWeight : ing.weight;
        const solids = (restoredWeight || 0) * (1 - (ing.water_100g || 0) / 100);
        return {
          ...ing,
          weight: restoredWeight,
          solids,
          useConversion: false,
          // We preserve the raw input fields so they stay saved for the user to view/re-edit
          originalAmount: amount !== undefined ? amount : ing.originalAmount,
          originalUnit: unit !== undefined ? unit : ing.originalUnit,
          density: density !== undefined ? density : ing.density,
          originalConversionDetail: undefined // clear formatting detail while not active
        };
      }
    });
    setSelectedIngredients(nextIngredients);
    setError(null);
  };

  const updateIngredientNutrient = (ingIndex: number, nutrientCode: string, newValue: number) => {
    const newIngs = [...selectedIngredients];
    const ing = { ...newIngs[ingIndex] };
    
    const currentNutrients = ing.nutrients || [];
    const existingNutrient = currentNutrients.find(n => n.code === nutrientCode);

    let newNutrients;
    if (existingNutrient) {
      newNutrients = currentNutrients.map(n => {
        if (n.code === nutrientCode) {
          return { ...n, value: newValue };
        }
        return n;
      });
    } else {
      newNutrients = [
        ...currentNutrients,
        {
          code: nutrientCode,
          name: nutrientCode,
          value: newValue,
          unit: ''
        }
      ];
    }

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

  const updateIngredientShowQidOnLabel = (index: number, show: boolean) => {
    const newIngs = [...selectedIngredients];
    newIngs[index].showQidOnLabel = show;
    setSelectedIngredients(newIngs);
  };

  const updateIngredientOriginalName = async (index: number, newOriginalName: string) => {
    const newIngs = [...selectedIngredients];
    if (!newIngs[index]) return;
    newIngs[index].originalName = newOriginalName;
    setSelectedIngredients(newIngs);

    const ing = selectedIngredients[index];
    if (ing && ing.foodId) {
      try {
        const foodDocRef = doc(db, 'foods', ing.foodId);
        await updateDoc(foodDocRef, {
          originalName: newOriginalName,
          original_name: newOriginalName
        });
      } catch (err) {
        console.error("Failed to update originalName on master food:", err);
      }
    }
  };

  const updateIngredientServingScenario = (index: number, isServingScenario: boolean) => {
    const newIngs = [...selectedIngredients];
    newIngs[index].isServingScenario = isServingScenario;
    setSelectedIngredients(newIngs);
  };

  const nutrientsSummary = useMemo(() => {
    const summary: Record<string, number> = {};
    selectedIngredients
      .filter(ing => !ing.isServingScenario)
      .forEach(ing => {
        ing.nutrients.forEach(n => {
          summary[n.code] = (summary[n.code] || 0) + (n.value * ing.weight / 100);
        });
      });
    return summary;
  }, [selectedIngredients]);

  const postDilutionSummary = useMemo(() => {
    const summary: Record<string, number> = {};
    selectedIngredients
      .filter(ing => !ing.isServingScenario)
      .forEach(ing => {
        ing.nutrients.forEach(n => {
          summary[n.code] = (summary[n.code] || 0) + (n.value * ing.weight / 100);
        });
      });
    return summary;
  }, [selectedIngredients]);

  const postDilutionNetWeight = useMemo(() => {
    if (servingNetWeight !== undefined) {
      return servingNetWeight;
    }
    const servingScenarioWeightSum = selectedIngredients
      .filter(ing => ing.isServingScenario)
      .reduce((sum, ing) => sum + ing.weight, 0);
    return (netWeight || totalWeight) + servingScenarioWeightSum;
  }, [selectedIngredients, netWeight, totalWeight, servingNetWeight]);

  const hasServingScenarioIngredients = useMemo(() => {
    return selectedIngredients.some(ing => ing.isServingScenario);
  }, [selectedIngredients]);

  useEffect(() => {
    const isScenarioChecked = hasServingScenarioIngredients && newServingIsScenario;
    if (isScenarioChecked) {
      setNewServingUnit(isServingLiquid ? 'ml' : 'g');
    } else {
      setNewServingUnit(isLiquid ? 'ml' : 'g');
    }
  }, [isLiquid, isServingLiquid, newServingIsScenario, hasServingScenarioIngredients]);

  useEffect(() => {
    if (!hasServingScenarioIngredients && activeServing?.isServingScenario) {
      setCurrentServingInput(100);
    }
  }, [hasServingScenarioIngredients, activeServing]);

  const calculateSummaryCustomCaloriesPost = () => {
    return calculateFormulatedTotal(postDilutionSummary);
  };

  const isNutrientMandatory = (req: LabelRequirement) => {
    // 1. MUST items from JSON
    if (req.status_en === 'MUST') return true;

    // 2. Core mandatory nutrients that are always required in the values list (רשימת ערכים) table
    if (req.item_he === 'חומצות שומן רוויות' || req.item_he === 'חומצות שומן טראנס' || req.item_he === 'כולסטרול') {
      return true;
    }

    const per100Factor = 100 / (netWeight || totalWeight);
    const getVal100 = (code: string) => (nutrientsSummary[code] || 0) * per100Factor;

    // 3. Other CONDITIONAL items from JSON
    if (req.status_en === 'CONDITIONAL') {
      if (req.item_he === 'כפיות סוכר') {
        return getVal100('sugars_g') >= 2;
      }
      if (req.item_he === 'רב-כהליים') {
        return getVal100('sugar_alcohols_g') >= 0.5;
      }
    }

    // 4. OPTIONAL_CONDITIONAL (Vitamins/Minerals)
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
    
    // Add manually selected ones
    manuallySelectedNutrients.forEach(n => next.add(n));
    
    return next;
  }, [manuallySelectedNutrients, nutrientsSummary, netWeight, totalWeight]);

  // Fetch minimal nutrition marking values
  useEffect(() => {
    const fetchMinimalMarkingValues = async () => {
      try {
        const response = await fetch('/api/minimal-marking-values');
        if (response.ok) {
          const contentType = response.headers.get('content-type');
          if (contentType && contentType.includes('application/json')) {
            const data = await response.json();
            if (Array.isArray(data)) {
              setMinimalMarkingValues(data);
            }
          } else {
            console.warn('Expected JSON response but received non-JSON:', contentType);
          }
        }
      } catch (err) {
        console.error('Failed to fetch minimal marking values:', err);
      }
    };
    fetchMinimalMarkingValues();
  }, []);

  // Compute minimal marking auto-checks and explanations comparison based on selected serving size if enabled, otherwise 100g/100ml
  const minimalMarkingAutoChecks = useMemo(() => {
    const checks: Record<string, {
      meets: boolean;
      explanation: string;
      thresholdStr: string;
      actualStr: string;
      nutrientNameInDb: string;
      thresholdVal: number;
      actualVal: number;
    }> = {};

    const targetWeight = showServingOnLabel ? currentServingInput : 100;
    const factor = targetWeight / (netWeight || totalWeight || 1);

    minimalMarkingValues.forEach(m => {
      const normalizedDbName = m.nutrient_name.replace(/[^א-תa-zA-Z0-9]/g, '').trim();

      const nutrient = ALL_NUTRIENTS.find(n => {
        const labelHe = n.labelHe.replace(/[^א-תa-zA-Z0-9]/g, '').trim();
        if (normalizedDbName === labelHe) return true;
        if (labelHe.includes(normalizedDbName) || normalizedDbName.includes(labelHe)) return true;

        if (n.id === 'trans_fat_g' && m.nutrient_name.includes('טראנס')) return true;
        if (n.id === 'saturated_fat_g' && m.nutrient_name.includes('רוויות')) return true;
        if (n.id === 'sugar_alcohols_g' && m.nutrient_name.includes('רב-כהליים')) return true;
        if (n.id === 'vitamin_b1_mg' && (m.nutrient_name.includes('תיאמין') || m.nutrient_name.includes('B1'))) return true;
        if (n.id === 'vitamin_b2_mg' && (m.nutrient_name.includes('ריבופלאבין') || m.nutrient_name.includes('B2'))) return true;
        if (n.id === 'vitamin_b3_mg' && (m.nutrient_name.includes('ניאצין') || m.nutrient_name.includes('B3'))) return true;
        if (n.id === 'vitamin_b9_mcg' && (m.nutrient_name.includes('פולית') || m.nutrient_name.includes('B9'))) return true;
        if (n.id === 'folic_acid_mcg' && m.nutrient_name.includes('פולית')) return true;

        return false;
      });

      if (nutrient) {
        let rawAmount = nutrientsSummary[nutrient.id] || 0;
        if (nutrient.id === 'water_g') {
          const weightLost = totalWeight - (netWeight || totalWeight);
          rawAmount = Math.max(0, rawAmount - weightLost);
        }
        const actualVal = rawAmount * factor;

        // Parse threshold numeric value
        const match = m.minimal_marking_value.match(/([0-9.]+)/);
        const thresholdVal = match ? parseFloat(match[1]) : 0;

        const meets = actualVal >= thresholdVal;
        const unit = nutrient.unitHe;
        const actualFormatted = parseFloat(actualVal.toFixed(4));

        let explanation = "";
        const targetDesc = showServingOnLabel && currentServingInput !== 100
          ? `במנה של ${currentServingInput} גרם`
          : "ل-100 גרם/מ״ל";

        if (meets) {
          explanation = `הערך המחושב ${targetDesc} (${actualFormatted} ${unit}) עומד בערך המזערי הנדרש לסימון (${m.minimal_marking_value}), לכן הרכיב סומן אוטומטית בתווית.`;
        } else {
          explanation = `הערך המחושב ${targetDesc} (${actualFormatted} ${unit}) קטן מהערך המזערי לסימון (${m.minimal_marking_value}), לכן הרכיב אינו מסומן אוטומטית.`;
        }

        checks[nutrient.id] = {
          meets,
          explanation,
          thresholdStr: m.minimal_marking_value,
          actualStr: `${actualFormatted} ${unit}`,
          nutrientNameInDb: m.nutrient_name,
          thresholdVal,
          actualVal
        };
      }
    });

    return checks;
  }, [minimalMarkingValues, nutrientsSummary, netWeight, totalWeight, showServingOnLabel, currentServingInput]);

  // Automatically check/uncheck nutrients on serving activation & value changes
  useEffect(() => {
    if (!showServingOnLabel || Object.keys(minimalMarkingAutoChecks).length === 0) return;

    setManuallySelectedNutrients(prev => {
      let next = new Set(prev);
      let changed = false;

      Object.entries(minimalMarkingAutoChecks).forEach(([nutrientId, check]) => {
        const checkAny = check as any;
        const labelName = LABEL_TO_CODE[nutrientId];
        if (!labelName) return;

        const req = NUTRITION_LABELING_REQUIREMENTS.find(r => r.item_he === labelName);
        const isMandatory = req ? isNutrientMandatory(req) : false;
        if (isMandatory) return;

        // If user manually changed this, don't auto-override it
        if (manuallyOverriddenNutrients.has(labelName)) {
          return;
        }

        const isCurrentlySelected = prev.has(labelName);
        if (checkAny.meets && !isCurrentlySelected) {
          next.add(labelName);
          changed = true;
        } else if (!checkAny.meets && isCurrentlySelected) {
          next.delete(labelName);
          changed = true;
        }
      });

      if (changed) {
        return next;
      }
      return prev;
    });
  }, [showServingOnLabel, minimalMarkingAutoChecks, manuallyOverriddenNutrients]);

  const formatNutrientValue = (val: number) => {
    // Show up to 4 decimal places, but remove trailing zeros
    return parseFloat(val.toFixed(4)).toString();
  };

  const getMarkingReasonText = (nutrientId: string, labelName: string) => {
    const req = NUTRITION_LABELING_REQUIREMENTS.find(r => r.item_he === labelName);
    const isMandatory = req ? isNutrientMandatory(req) : false;
    if (isMandatory) {
      return "רכיב זה הוא רכיב חובה בסימון תזונתי על פי תקן ישראלי 1145.";
    }

    const check = minimalMarkingAutoChecks[nutrientId];
    if (check) {
      const isSelectedVal = manuallySelectedNutrients.has(labelName);
      if (check.meets) {
        if (!manuallyOverriddenNutrients.has(labelName)) {
          return `${check.explanation} (סומן אוטומטית)`;
        } else {
          return `${check.explanation} (בוצע שינוי ידני לשמירת הסימון)`;
        }
      } else {
        if (isSelectedVal) {
          return `הערך המחושב (${check.actualStr}) קטן מהערך המזערי הנדרש (${check.thresholdStr}), אך הרכיב סומן ידנית ע״י המשתמש.`;
        } else {
          return `${check.explanation} (לא מסומן אוטומטית)`;
        }
      }
    }

    return "לא מוגדרת רמת סימון מזערית לרכיב זה. הסימון נקבע ידנית.";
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

  const effectiveNutrients100g = useMemo(() => {
    const map: Record<string, number> = {};
    const defaultFactor = 100 / (netWeight || totalWeight || 1);

    ALL_NUTRIENTS.forEach(nutrient => {
      if (nutrient.id === 'energy_kcal') {
        return;
      }
      let val100 = (nutrientsSummary[nutrient.id] || 0) * defaultFactor;
      if (nutrient.id === 'water_g') {
        const totalInRecipe = nutrientsSummary['water_g'] || 0;
        const weightLost = totalWeight - (netWeight || totalWeight);
        const afterAmount = Math.max(0, totalInRecipe - weightLost);
        val100 = netWeight ? (afterAmount * 100 / netWeight) : (totalInRecipe * 100 / totalWeight);
      }

      if (useLabValues[nutrient.id] && labValues[nutrient.id] !== undefined) {
        map[nutrient.id] = labValues[nutrient.id];
      } else {
        map[nutrient.id] = val100;
      }
    });

    // Special handling for energy_kcal to avoid circular dependency
    if (useLabValues['energy_kcal'] && labValues['energy_kcal'] !== undefined) {
      map['energy_kcal'] = labValues['energy_kcal'];
    } else {
      const protein = map['protein_g'] || 0;
      const fat = map['fat_g'] || 0;
      const carbs = map['carbs_g'] || 0;
      const fiber = map['fiber_g'] || 0;
      const alcohol = map['alcohol_g'] || 0;
      const polyols = map['sugar_alcohols_g'] || 0;

      const formulated = (protein * 4) + (Math.max(0, carbs - polyols) * 4) + (fat * 9) + (polyols * 2.4) + (alcohol * 7) + (fiber * 2);
      const standard = (nutrientsSummary['energy_kcal'] || 0) * defaultFactor;

      map['energy_kcal'] = calorieCalculationMethod === 'formulated' ? formulated : standard;
    }

    return map;
  }, [nutrientsSummary, netWeight, totalWeight, useLabValues, labValues, calorieCalculationMethod]);

  const energyValues = useMemo(() => {
    const standard = effectiveNutrients100g['energy_kcal'];
    
    const protein = effectiveNutrients100g['protein_g'] || 0;
    const fat = effectiveNutrients100g['fat_g'] || 0;
    const carbs = effectiveNutrients100g['carbs_g'] || 0;
    const fiber = effectiveNutrients100g['fiber_g'] || 0;
    const alcohol = effectiveNutrients100g['alcohol_g'] || 0;
    const polyols = effectiveNutrients100g['sugar_alcohols_g'] || 0;

    const formulated = (protein * 4) + (Math.max(0, carbs - polyols) * 4) + (fat * 9) + (polyols * 2.4) + (alcohol * 7) + (fiber * 2);

    return { 
      standard: useLabValues['energy_kcal'] && labValues['energy_kcal'] !== undefined ? labValues['energy_kcal'] : standard, 
      formulated 
    };
  }, [effectiveNutrients100g, useLabValues, labValues]);

  const getServingScenarioValuePer100g = (nutrientId: string): number => {
    if (nutrientId === 'energy_kcal') {
      if (useServingLabValues['energy_kcal'] && servingLabValues['energy_kcal'] !== undefined) {
        return servingLabValues['energy_kcal'];
      }
      return calorieCalculationMethod === 'formulated' 
        ? getServingScenarioFormulatedEnergy100g() 
        : getServingScenarioStandardEnergy100g();
    }

    const baseNetWeight = netWeight || totalWeight;
    const baseValuePer100g = useLabValues[nutrientId] && labValues[nutrientId] !== undefined
      ? (labValues[nutrientId] || 0)
      : (effectiveNutrients100g[nutrientId] || 0);
    const baseContrib = (baseNetWeight * baseValuePer100g) / 100;

    const servingIngredientsContrib = selectedIngredients
      .filter(ing => ing.isServingScenario)
      .reduce((sum, ing) => {
        const n = ing.nutrients.find(nu => nu.code === nutrientId);
        return sum + (n ? (n.value * (ing.weight || 0) / 100) : 0);
      }, 0);

    const totalNutrientValueRaw = baseContrib + servingIngredientsContrib;

    const servingIngredientsGross = selectedIngredients
      .filter(ing => ing.isServingScenario)
      .reduce((sum, ing) => sum + (ing.weight || 0), 0);
    const servingGrossWeight = baseNetWeight + servingIngredientsGross;

    const currentServingNet = servingNetWeight !== undefined ? servingNetWeight : servingGrossWeight;

    let afterAmount = totalNutrientValueRaw;
    if (nutrientId === 'water_g') {
      const weightLost = Math.max(0, servingGrossWeight - currentServingNet);
      afterAmount = Math.max(0, totalNutrientValueRaw - weightLost);
    }

    const finalVal100 = currentServingNet > 0 ? (afterAmount * 100 / currentServingNet) : 0;
    
    if (useServingLabValues[nutrientId] && servingLabValues[nutrientId] !== undefined) {
      return servingLabValues[nutrientId];
    }
    return finalVal100;
  };

  const getServingScenarioStandardEnergy100g = (): number => {
    const baseNetWeight = netWeight || totalWeight;
    const baseEnergy100g = effectiveNutrients100g['energy_kcal'] || 0;
    const baseContrib = (baseNetWeight * baseEnergy100g) / 100;

    const servingIngredientsContrib = selectedIngredients
      .filter(ing => ing.isServingScenario)
      .reduce((sum, ing) => {
        const n = ing.nutrients.find(nu => nu.code === 'energy_kcal');
        return sum + (n ? (n.value * (ing.weight || 0) / 100) : 0);
      }, 0);

    const totalEnergyRaw = baseContrib + servingIngredientsContrib;

    const servingIngredientsGross = selectedIngredients
      .filter(ing => ing.isServingScenario)
      .reduce((sum, ing) => sum + (ing.weight || 0), 0);
    const servingGrossWeight = baseNetWeight + servingIngredientsGross;

    const currentServingNet = servingNetWeight !== undefined ? servingNetWeight : servingGrossWeight;

    return currentServingNet > 0 ? (totalEnergyRaw * 100 / currentServingNet) : 0;
  };

  const getServingScenarioFormulatedEnergy100g = (): number => {
    const protein = getServingScenarioValuePer100g('protein_g');
    const fat = getServingScenarioValuePer100g('fat_g');
    const carbs = getServingScenarioValuePer100g('carbs_g');
    const fiber = getServingScenarioValuePer100g('fiber_g');
    const alcohol = getServingScenarioValuePer100g('alcohol_g');
    const polyols = getServingScenarioValuePer100g('sugar_alcohols_g');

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

  const getLabelValue = (req: LabelRequirement, weight: number, colItemId?: string) => {
    const matchingServing = colItemId ? servingSizes.find(s => s.id === colItemId) : undefined;
    const isScenario = matchingServing ? !!matchingServing.isServingScenario : false;

    const getNutrientVal = (code: string) => {
      let baseValPer100g = 0;
      if (code === 'energy_kcal') {
        if (isScenario) {
          baseValPer100g = (useServingLabValues['energy_kcal'] && servingLabValues['energy_kcal'] !== undefined)
            ? servingLabValues['energy_kcal']
            : (calorieCalculationMethod === 'formulated' 
                ? getServingScenarioFormulatedEnergy100g() 
                : getServingScenarioStandardEnergy100g());
        } else {
          baseValPer100g = (effectiveNutrients100g['energy_kcal'] || 0);
        }
      } else {
        if (isScenario) {
          baseValPer100g = getServingScenarioValuePer100g(code);
        } else {
          baseValPer100g = (effectiveNutrients100g[code] || 0);
        }
      }

      if (!matchingServing) {
        // Standard column (per 100 ml or 100 g)
        if (isLiquid) {
          const density = recipeDensity && recipeDensity > 0 ? recipeDensity : 1;
          return baseValPer100g * density;
        }
        return baseValPer100g;
      } else {
        // Custom serving column
        const sUnit = matchingServing.unit || (isLiquid ? 'ml' : 'g');
        if (sUnit === 'ml') {
          const density = recipeDensity && recipeDensity > 0 ? recipeDensity : 1;
          return baseValPer100g * (matchingServing.weight * density) / 100;
        } else {
          return baseValPer100g * matchingServing.weight / 100;
        }
      }
    };

    let rawValue = 0;

    if (req.item_he === 'אנרגיה (קלוריות)' || req.item_he === 'אנרגיה' || req.priority === 1) {
      rawValue = getNutrientVal('energy_kcal');
    } else if (req.is_calculated) {
      if (req.item_he === 'כפיות סוכר') {
        const sugars = getNutrientVal('sugars_g');
        rawValue = sugars / 4;
      }
    } else {
      const labelToCode: Record<string, string> = {
        'אנרגיה': 'energy_kcal',
        'אנרגיה (קלוריות)': 'energy_kcal',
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

    setManuallyOverriddenNutrients(prev => {
      const next = new Set(prev);
      next.add(itemHe);
      return next;
    });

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

  const checkRecipeChanged = () => {
    if (readOnly) return false;
    
    if (!initialRecipe) {
      return (
        name.trim() !== '' ||
        nameArabic.trim() !== '' ||
        projectName.trim() !== '' ||
        selectedIngredients.length > 0 ||
        netWeight !== undefined ||
        selectedCookingFactorId !== '' ||
        selectedFoodCategoryId !== '' ||
        labelInstructions.trim() !== '' ||
        productDescription.trim() !== '' ||
        servingSizes.length > 0 ||
        kosherCertifications.length > 0 ||
        kosherType !== null ||
        sku.trim() !== ''
      );
    }
    
    if (name.trim() !== (initialRecipe.name || '').trim()) return true;
    if (nameArabic.trim() !== (initialRecipe.nameArabic || '').trim()) return true;
    if (projectName.trim() !== (initialRecipe.projectName || '').trim()) return true;
    if (isPublic !== !!initialRecipe.isPublic) return true;
    if (netWeight !== initialRecipe.netWeight) return true;
    if (selectedCookingFactorId !== (initialRecipe.cooking_factor_id || '')) return true;
    if (selectedFoodCategoryId !== (initialRecipe.food_category_id || '')) return true;
    if (servingCookingFactorId !== (initialRecipe.serving_cooking_factor_id || '')) return true;
    if (servingFoodCategoryId !== (initialRecipe.serving_food_category_id || '')) return true;
    if (servingNetWeight !== initialRecipe.serving_net_weight) return true;
    if (developmentStatus !== (initialRecipe.status || 'draft')) return true;
    if (isCompositeIngredient !== !!initialRecipe.isCompositeIngredient) return true;
    if (isLiquid !== !!initialRecipe.isLiquid) return true;
    if (labelInstructions.trim() !== (initialRecipe.labelInstructions || '').trim()) return true;
    if (productDescription.trim() !== (initialRecipe.productDescription || '').trim()) return true;
    if (bestBeforeDays !== initialRecipe.bestBeforeDays) return true;
    if (useByDays !== initialRecipe.useByDays) return true;
    if (shelfLifeAfterOpeningDays !== initialRecipe.shelfLifeAfterOpeningDays) return true;
    if (kosherType !== (initialRecipe.kosherType || null)) return true;
    if (sku.trim() !== (initialRecipe.sku || '').trim()) return true;
    
    const prevKosher = initialRecipe.kosherCertifications || (initialRecipe.kosherCertification ? [initialRecipe.kosherCertification] : []);
    if (JSON.stringify([...kosherCertifications].sort()) !== JSON.stringify([...prevKosher].sort())) return true;
    
    const initialIngs = initialRecipe.ingredients || [];
    if (selectedIngredients.length !== initialIngs.length) return true;
    for (let i = 0; i < selectedIngredients.length; i++) {
      const cur = selectedIngredients[i];
      const prev = initialIngs[i];
      if (!prev) return true;
      const curId = cur.id || cur.foodId;
      const prevId = prev.id || prev.foodId;
      if (curId !== prevId) return true;
      if (cur.weight !== prev.weight) return true;

      const curNuts = cur.nutrients || [];
      const prevNuts = prev.nutrients || [];
      for (const curNut of curNuts) {
        const code = curNut.code || curNut.id;
        const prevNut = prevNuts.find(n => (n.code || n.id) === code);
        const curVal = curNut.value !== undefined ? curNut.value : (curNut.amount !== undefined ? curNut.amount : 0);
        const prevVal = prevNut ? (prevNut.value !== undefined ? prevNut.value : (prevNut.amount !== undefined ? prevNut.amount : 0)) : 0;
        if (Number(curVal) !== Number(prevVal)) return true;
      }
    }
    
    const initContains = initialRecipe.containsAllergens || (initialRecipe as any).contains_allergens || [];
    const initMayContain = initialRecipe.mayContainAllergens || (initialRecipe as any).may_contain_allergens || [];
    if (JSON.stringify([...containsAllergens].sort()) !== JSON.stringify([...initContains].sort())) return true;
    if (JSON.stringify([...mayContainAllergens].sort()) !== JSON.stringify([...initMayContain].sort())) return true;
    
    return false;
  };

  const handleHeaderClose = () => {
    if (checkRecipeChanged()) {
      setShowExitConfirm(true);
    } else {
      onClose();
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
      if (!confirm(`שים לב: חסרים ערכי חובה לתווית: ${missingMust.map(m => m.item_he).join(', ')}. האם להמשיך בשמירה בכל זאת?`)) {
        return;
      }
    }

    if (!isOrderCorrect) {
      setError('שים לב: סדר הרכיבים אינו יורד לפי משקל. יש לסדר את הרכיבים מהכמות הגדולה לקטנה לפני השמירה.');
      return;
    }

    setIsSaving(true);
    try {
      const recipe: any = {
        name,
        nameArabic,
        totalWeight,
        netWeight,
        cooking_factor_id: selectedCookingFactorId || null,
        food_category_id: selectedFoodCategoryId || null,
        ingredients: selectedIngredients.map(ing => {
          if (ing.isServingScenario) {
            return {
              ...ing,
              percentage: undefined,
              QUIDString: undefined
            };
          }
          const isQidNeeded = ing.showQidOnLabel !== undefined ? ing.showQidOnLabel : isIngredientInProductName(ing.nameHe);
          const parsedPercentageFromName = parsePercentFromName(ing.nameHe);
          
          const percentageValue = parsedPercentageFromName !== undefined ? parsedPercentageFromName : (totalWeight > 0 ? (ing.weight / totalWeight) * 100 : 0);
          const rounded = Math.round(percentageValue);
          
          let calculatedQUID = '';
          if (isQidNeeded && totalWeight > 0) {
            calculatedQUID = `${rounded}%`;
          }

          const finalQUID = isQidNeeded ? (parsedPercentageFromName !== undefined ? `${parsedPercentageFromName}%` : `${rounded}%`) : undefined;
          let finalPercentage = parsedPercentageFromName !== undefined ? parsedPercentageFromName : (isQidNeeded ? rounded : undefined);

          return {
            ...ing,
            percentage: finalPercentage,
            QUIDString: finalQUID
          };
        }),
        nutrientsSummary,
        userId: (initialRecipe?.userId && isAdmin) ? initialRecipe.userId : userId,
        isCompositeIngredient,
        status: developmentStatus,
        linkedFoodId: linkedFoodId || null,
        isPublic,
        sharedWith,
        originalAuthorId: initialRecipe?.userId !== userId ? initialRecipe?.userId : (initialRecipe?.originalAuthorId || null),
        labelConfig: {
          selectedNutrients: Array.from(selectedLabelNutrients),
          servingSize: currentServingInput,
          servingSizes: servingSizes,
          showLabel: showNutritionLabel,
          arabicEnabled: isArabicEnabled,
          printIngredientsEnabled: isPrintIngredientsEnabled,
          printLabelEnabled: isPrintLabelEnabled,
          printFopEnabled: isPrintFopEnabled,
          printAllergensEnabled: isPrintAllergensEnabled,
          printDeclarationsEnabled: isPrintDeclarationsEnabled,
          printExpirationEnabled: isPrintExpirationEnabled,
          isDateOmitedWithImprintText: isDateOmitedWithImprintText,
          printKosherEnabled: isPrintKosherEnabled,
          printEntitiesEnabled: isPrintEntitiesEnabled,
          printPreparationInstructionsEnabled: isPrintPreparationInstructionsEnabled,
          calorieCalculationMethod: calorieCalculationMethod,
          useLabValues: useLabValues,
          labValues: labValues,
          useServingLabValues: useServingLabValues,
          servingLabValues: servingLabValues
        },
        containsAllergens,
        mayContainAllergens,
        declarations: selectedDeclarations,
        allergenExplanations,
        productionDate,
        bestBeforeDays,
        kosherCertification: kosherCertifications.length > 0 ? kosherCertifications[0] : '',
        kosherCertifications,
        kosherType,
        sku,
        projectName,
        labelInstructions,
        packagingWeightGrams,
        entities: recipeEntities,
        serving_cooking_factor_id: servingCookingFactorId || null,
        serving_food_category_id: servingFoodCategoryId || null,
        serving_net_weight: servingNetWeight !== undefined ? servingNetWeight : null,
        useByDays,
        shelfLifeAfterOpeningDays,
        productDescription,
        isLiquid,
        recipeDensity: isLiquid ? (recipeDensity !== undefined ? recipeDensity : undefined) : undefined,
        densityMlG: isLiquid ? (densityMlG !== undefined ? densityMlG : undefined) : undefined,
        recipeDensityType: isLiquid ? recipeDensityType : undefined,
        servingDensity: hasServingScenarioIngredients ? (servingDensity !== undefined ? servingDensity : undefined) : undefined,
        servingDensityType,
        isServingLiquid: hasServingScenarioIngredients ? isServingLiquid : false,
        isShelfLifeFromAi,
        shelfLifeAiRecommendation,
        isComplianceApplied,
        complianceResult
      };

      const isOwner = initialRecipe?.userId === userId;
      const isShared = initialRecipe?.sharedWith?.includes(userId);
      
      const recipeIdToUse = currentRecipeId || initialRecipe?.id;
      
      if (recipeIdToUse && (isAdmin || isOwner || isShared)) {
        recipe.id = recipeIdToUse;
        if ((isAdmin || isShared) && initialRecipe.userId) {
          recipe.userId = initialRecipe.userId;
        }
        if (initialRecipe.sharedWith) {
          recipe.sharedWith = initialRecipe.sharedWith;
        }
      } else {
        delete recipe.id;
        recipe.userId = userId;
        if (initialRecipe?.userId && initialRecipe.userId !== userId) {
          recipe.originalAuthorId = initialRecipe.userId;
          recipe.isPublic = false;
        }
      }
      
      const savedRecipeId = await onSave(recipe);
      
      if (savedRecipeId) {
        setCurrentRecipeId(savedRecipeId);
        if (isCompositeIngredient) {
          const recipeToSync = { ...recipe, id: savedRecipeId };
          const foodId = await syncRecipeToFoodItem(savedRecipeId, recipeToSync);
          
          if (foodId && linkedFoodId !== foodId) {
            setLinkedFoodId(foodId);
            recipeToSync.linkedFoodId = foodId;
            await onSave(recipeToSync);
          }
        } else {
          try {
            const foodsRef = collection(db, 'foods');
            const q = query(foodsRef, where('recipeId', '==', savedRecipeId));
            const querySnapshot = await getDocs(q);
            if (!querySnapshot.empty) {
              for (const docSnap of querySnapshot.docs) {
                await deleteDoc(doc(db, 'foods', docSnap.id));
              }
              console.log(`Deleted recipe food sync item for recipeId ${savedRecipeId} because it is no longer composite`);
            }
          } catch (err) {
            console.error("Failed to delete synchronized food item:", err);
          }
        }
      }
      
      setSuccessMessage('המתכון נשמר בהצלחה!');
      setTimeout(() => {
        setSuccessMessage(null);
      }, 1500);

    } catch (err: any) {
      console.error('Save failed:', err);
      setError('חלה שגיאה בשמירת המתכון: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const getAiRecommendations = async () => {
    if (!name.trim() && selectedIngredients.length === 0) {
      alert('אנא הזן שם מתכון או הוסף רכיבים כדי לקבל המלצות AI.');
      return;
    }

    if (onAiAnalysisRun) {
      const allowed = await onAiAnalysisRun();
      if (!allowed) return;
    }

    setIsAiLoading(true);
    setAiError(null);

    try {
      const ingredientsList = selectedIngredients.map(ing => ing.nameHe).join(', ');
      const categoriesList = foodCategories.map(cat => `ID: ${cat.id}, Name: ${cat.category_name_he}`).join('\n');
      const factorsList = cookingFactors.map(f => `ID: ${f.id}, Name: ${f.process_name_he}, Factor: ${f.yield_factor}`).join('\n');

      const prompt = `You are a food production expert in Israel.
Given the following recipe Name and Ingredients, recommend the most appropriate Food Category and Cooking Yield Process Factor from the available lists below.

Recipe Name: "${name}"
Ingredients: ${ingredientsList}

Food Categories:
${categoriesList}

Cooking Yield Process Factors:
${factorsList}

Return your recommendation as a JSON object with two fields (only recommend ids from the list of provided ids - DO NOT make up generic ids):
- categoryId: string (the exact id of the recommended category, or null if cannot recommend)
- cookingFactorId: string (the exact id of the recommended cooking factor, or null if cannot recommend)

Only output the raw valid JSON.`;

      const aiResponse = await callAiAnalyze(prompt, { responseMimeType: "application/json" });
      const data = JSON.parse(aiResponse.text || aiResponse.result || "{}");
      if (data.categoryId) {
        setSelectedFoodCategoryId(data.categoryId);
      }
      if (data.cookingFactorId) {
        setSelectedCookingFactorId(data.cookingFactorId);
      }
    } catch (error: any) {
      console.error("AI Recommendations analysis failed:", error);
      setAiError(formatAiError(error));
    } finally {
      setIsAiLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <AnimatePresence>
        {!isMinimized && (
          <div 
            className="fixed inset-0 z-[50000] flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-sm pointer-events-auto" 
            dir="rtl"
            style={{ zIndex }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className={`relative bg-stone-50 flex flex-col overflow-hidden border border-stone-100 transition-all duration-300 w-full ${
                isMaximized 
                  ? 'max-w-full h-full rounded-none m-0 shadow-none' 
                  : 'max-w-6xl h-[90vh] rounded-[2.5rem] shadow-2xl'
              }`}
            >
              {/* Header */}
              <div className="bg-stone-900 px-6 py-5 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-4 shrink-0 border-b border-stone-800">
                <div className="flex items-center gap-4 text-right">
                  <div className="w-12 h-12 bg-emerald-600 rounded-2xl flex items-center justify-center shadow-lg shadow-emerald-950/40 shrink-0">
                    <ChefHat className="w-6 h-6 text-white" />
                  </div>
                  <div className="flex flex-col">
                    <h3 className="text-xl font-black tracking-tight leading-tight">
                      {initialRecipe ? 'עדכון מתכון וסימון תווית' : 'פיתוח מתכון חדש וסימון תווית'}
                    </h3>
                    <p className="text-[10px] text-emerald-400 font-extrabold mt-0.5 max-w-md leading-snug">
                      מערכת בינת המזון - חישוב ערכים תזונתיים וסימון תווית אוטומטי מלא לפי ת"י 1145
                    </p>
                  </div>
                </div>
                
                {/* Control Panel / Toolbar */}
                <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto justify-start lg:justify-end">
                  
                  {/* שלב פיתוח - Stage Selection */}
                  <div className="flex items-center gap-2 bg-stone-850 px-3 py-1.5 rounded-xl border border-stone-800 shrink-0">
                    <span className="text-[11px] font-extrabold text-stone-400">שלב פיתוח:</span>
                    <select
                      value={developmentStatus}
                      onChange={(e) => setDevelopmentStatus(e.target.value as any)}
                      className="bg-transparent text-stone-200 text-xs font-bold focus:outline-none cursor-pointer border-none p-0 pr-1 select-none"
                    >
                      <option value="draft" className="bg-stone-900 text-stone-200">טיוטה</option>
                      <option value="active" className="bg-stone-900 text-stone-200">פעיל</option>
                      <option value="archived" className="bg-stone-900 text-stone-200">ארכיון</option>
                    </select>
                  </div>

                  {/* רכיב מורכב - Composite Ingredient Toggler */}
                  <button
                    type="button"
                    onClick={() => setIsCompositeIngredient(!isCompositeIngredient)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
                      isCompositeIngredient 
                        ? 'bg-amber-600/25 border-amber-500/50 text-amber-300 shadow-md' 
                        : 'bg-stone-850 hover:bg-stone-800 border-stone-800 text-stone-400 hover:text-stone-350'
                    }`}
                    title="הקש לסימון מתכון זה כרכיב מורכב"
                  >
                    <Layers className="w-3.5 h-3.5 shrink-0" />
                    <span>רכיב מורכב</span>
                  </button>

                  <div className="h-6 w-[1px] bg-stone-800 hidden sm:block shrink-0" />

                  {/* כפתור שמירה - Save Button */}
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={handleSave}
                      disabled={isSaving}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-650 text-white font-extrabold rounded-xl text-xs transition-all flex items-center gap-1.5 cursor-pointer shadow-md shadow-emerald-950/20 shrink-0 select-none"
                      title="שמור מתכון"
                    >
                      {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                      <span>שמור מתכון</span>
                    </button>
                  )}

                  {/* Window controlling options: Minimize, Maximize, Close */}
                  <div className="flex items-center gap-1 bg-stone-850 p-1 rounded-xl border border-stone-800 shrink-0">
                    {/* Minimize Option */}
                    <button
                      type="button"
                      onClick={() => setIsMinimized(true)}
                      className="p-1.5 text-stone-400 hover:text-white hover:bg-stone-800 rounded-lg transition-all cursor-pointer"
                      title="מזער חלון"
                    >
                      <Minus className="w-4 h-4" />
                    </button>

                    {/* Expand/Maximize Option */}
                    <button
                      type="button"
                      onClick={() => setIsMaximized(!isMaximized)}
                      className="p-1.5 text-stone-400 hover:text-white hover:bg-stone-800 rounded-lg transition-all cursor-pointer"
                      title={isMaximized ? "חלון רגיל" : "מסך מלא"}
                    >
                      {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                    </button>

                    <div className="w-[1px] h-4 bg-stone-800" />

                    {/* Close Option */}
                    <button
                      type="button"
                      onClick={handleHeaderClose}
                      className="p-1.5 text-stone-400 hover:text-rose-400 hover:bg-stone-850 rounded-lg transition-all cursor-pointer"
                      title="סגור חלון"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                </div>
              </div>


          {/* Sticky Success Notification */}
          <AnimatePresence>
            {successMessage && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="bg-emerald-50 border-b border-emerald-200 overflow-hidden shrink-0"
              >
                <div className="px-8 py-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 text-emerald-800 font-bold">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 animate-bounce" />
                    <p className="text-sm">
                      {successMessage}
                    </p>
                  </div>
                  <button 
                    onClick={() => setSuccessMessage(null)}
                    className="p-1.5 hover:bg-emerald-100 rounded-full transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4 text-emerald-600" />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex-1 overflow-y-auto p-4 lg:p-8 relative" onScroll={handleScroll}>
            <div className="w-full flex flex-col lg:flex-row gap-8 items-start">
              
              {/* Sticky Stepper Sidebar/Topbar */}
              <div className={`w-full lg:shrink-0 lg:sticky lg:top-2 h-fit z-30 mb-6 lg:mb-0 transition-all duration-300 ${
                isSidebarCollapsed ? 'lg:w-20' : 'lg:w-64'
              }`}>
                <div className="bg-white/95 border border-stone-200/80 rounded-[2rem] shadow-[0_4px_20px_rgba(0,0,0,0.02)] text-right flex flex-col justify-start overflow-hidden backdrop-blur-md">
                  
                  {/* Sticky Header - Always fixed at the top */}
                  <div className="p-4 border-b border-stone-100 flex items-center justify-between bg-white z-10 select-none shrink-0">
                    {!isSidebarCollapsed ? (
                      <h4 className="text-xs font-black text-stone-500 uppercase tracking-wider">שלבי פיתוח המתכון</h4>
                    ) : (
                      <div className="w-8 h-8 rounded-xl bg-stone-50 flex items-center justify-center shrink-0">
                        <Activity className="w-4 h-4 text-stone-400 animate-pulse" />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                      className="p-1.5 hover:bg-stone-50 rounded-xl text-stone-400 hover:text-stone-700 transition-colors cursor-pointer shrink-0"
                      title={isSidebarCollapsed ? "הצג שלבי פיתוח" : "צמצם חלון שלבים"}
                    >
                      <ChevronLeft className={`w-4 h-4 transition-transform duration-300 ${isSidebarCollapsed ? 'rotate-180' : ''}`} />
                    </button>
                  </div>
                  
                  {/* Scrollable list of steps */}
                  <div className={`py-2 px-3 text-right flex gap-1.5 custom-sticker-scrollbar transition-all duration-300 ${
                    isSidebarCollapsed 
                      ? 'hidden lg:flex lg:flex-col lg:overflow-y-auto lg:max-h-[calc(100vh-230px)]' 
                      : 'flex flex-row overflow-x-auto lg:flex-col lg:overflow-y-auto lg:max-h-[calc(100vh-230px)]'
                  }`}>
                    {[
                      { id: 'recipe_name', num: 1, label: 'שם המתכון ופרטי פרויקט', icon: Tag, desc: 'שם פרויקט, מק״ט, שם מסחרי ובדיקת תקינות' },
                      { id: 'ingredients', num: 2, label: 'רשימת רכיבי המתכון', icon: Layers, desc: 'חומרי גלם, QUID, משקלים והוראות שימוש' },
                      { id: 'nutrients_summary', num: 3, label: 'סיכום ערכים תזונתיים', icon: Calculator, desc: 'לפני ואחרי בישול ואפיה' },
                      { id: 'serving_dilution', num: 4, label: 'חישוב מנות ודילול', icon: Scale, desc: 'דילול, מנות ואחוזי לחות' },
                      { id: 'allergens', num: 5, label: 'קביעת אלרגנים למתכון', icon: AlertTriangle, desc: 'אלרגניים והנחיות סימון' },
                      { id: 'declarations', num: 6, label: 'קביעת הצהרות למתכון', icon: FileText, desc: 'הצהרות רגולטוריות ותנאים' },
                      { id: 'shelf_life', num: 7, label: 'מידע ותאריכי תפוקה', icon: Calendar, desc: 'תאריכי ייצור, פג תוקף וחיי מדף' },
                      { id: 'producer', num: 8, label: 'פריטי יצרן', icon: Building2, desc: 'יצרן, משווק וארץ ייצור' },
                      { id: 'kosher', num: 9, label: 'כשרות', icon: CheckCircle2, desc: 'סוג כשרות והשגחה' },
                      { id: 'label_design', num: 10, label: 'ניהול בניית תווית', icon: Eye, desc: 'עיצוב התווית ופרמטרים' },
                    ].map((step, idx) => {
                      const Icon = step.icon;
                      const isActive = activeStep === step.id;
                      return (
                        <button
                          key={step.id}
                          type="button"
                          onClick={() => scrollToSection(step.id as any)}
                          title={isSidebarCollapsed ? step.label : undefined}
                          className={`flex items-center rounded-xl text-right transition-all cursor-pointer w-full group relative shrink-0 ${
                            isSidebarCollapsed 
                              ? 'justify-center p-1.5' 
                              : 'gap-2.5 py-1.5 px-2'
                          } ${
                            isActive 
                              ? 'bg-emerald-50/80 border border-emerald-150 text-emerald-900 font-bold shadow-sm' 
                              : 'hover:bg-stone-50 border border-transparent text-stone-600 hover:text-stone-950 font-medium'
                          }`}
                        >
                          {/* Desktop connecting line */}
                          {idx < 9 && (
                            <div className={`hidden lg:block absolute bg-stone-150 group-hover:bg-stone-200 transition-colors z-0 ${
                              isSidebarCollapsed 
                                ? 'left-1/2 -translate-x-1/2 top-[32px] w-[2px] h-[12px]' 
                                : 'right-[23px] top-[32px] w-[2px] h-[12px]'
                            }`} />
                          )}
                          
                          <div className={`w-7.5 h-7.5 rounded-lg flex items-center justify-center transition-all relative z-10 shrink-0 ${
                            isActive 
                              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20' 
                              : 'bg-stone-100 text-stone-500 group-hover:bg-stone-200'
                          }`}>
                            <Icon className="w-3.5 h-3.5" />
                            
                            {/* Small status dot if sidebar is collapsed */}
                            {isSidebarCollapsed && (
                              <div className={`absolute -top-1 -left-1 w-2.5 h-2.5 rounded-full border border-white shadow-sm ${
                                getStepStatus(step.id as StepId) === 'completed' 
                                  ? 'bg-emerald-500 animate-pulse' 
                                  : 'bg-stone-300'
                              }`} />
                            )}
                          </div>
                          
                          {!isSidebarCollapsed && (
                            <div className="flex-1 flex items-center justify-between min-w-0">
                              <div className="flex flex-col text-right min-w-0">
                                <span className="text-[12px] font-bold leading-tight text-stone-800 group-hover:text-stone-950 transition-colors truncate">{step.label}</span>
                                <span className="text-[9px] text-stone-400 font-bold hidden lg:block leading-normal mt-0.5 truncate">{step.desc}</span>
                              </div>
                              
                              {/* Status Indicator (✓ or empty/dot) */}
                              <div className="mr-2 shrink-0">
                                {getStepStatus(step.id as StepId) === 'completed' ? (
                                  <div className="w-4 h-4 bg-emerald-500 text-white rounded-full flex items-center justify-center shadow-sm" title="הושלם">
                                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                                  </div>
                                ) : (
                                  <div className="w-4 h-4 border-2 border-stone-200 text-stone-400 rounded-full flex items-center justify-center bg-white" title="נדרש טיפול">
                                    <span className="text-[8px] font-black leading-none text-stone-300">?</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Main Content Column */}
              <div className="flex-1 space-y-10 min-w-0 w-full">
                <div className="w-full space-y-10">
              
              {/* Main Editor Section */}
              <div className="space-y-10">

                      <div 
                        id="recipe-name-section-container" 
                        className={`rounded-[2.5rem] border-2 transition-all duration-500 overflow-hidden bg-white mb-10 ${
                          activeStep === 'recipe_name' 
                            ? 'border-emerald-500 shadow-[0_10px_30px_rgba(16,185,129,0.08)] ring-4 ring-emerald-500/10' 
                            : 'border-stone-200/80 shadow-md'
                        }`}
                      >
                        {/* Step Header */}
                        <div className={`p-6 border-b text-right flex items-center justify-between transition-all duration-500 ${
                          activeStep === 'recipe_name' ? 'bg-gradient-to-r from-emerald-50/50 via-emerald-50/30 to-emerald-50/10 border-emerald-100' : 'bg-stone-50/80 border-stone-100'
                        }`}>
                          <div className="flex items-center gap-3">
                            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center border font-bold transition-all duration-500 ${
                              activeStep === 'recipe_name' ? 'bg-emerald-600 border-emerald-500 text-white shadow-md shadow-emerald-100' : 'bg-white border-stone-200 text-stone-600'
                            }`}>
                              1
                            </div>
                            <div>
                              <span className="text-[10px] font-black uppercase tracking-widest text-stone-400 block text-right">שלב 1 מתוך 10</span>
                              <h3 className="text-base font-black text-stone-800 text-right">שם המתכון ופרטי פרויקט</h3>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={`text-[10px] font-black px-3 py-1 rounded-full ${
                              activeStep === 'recipe_name' ? 'bg-emerald-100 text-emerald-700 animate-pulse' : 'bg-stone-100 text-stone-500'
                            }`}>
                              {activeStep === 'recipe_name' ? 'שלב פעיל' : 'מעבר לשלב'}
                            </span>
                          </div>
                        </div>

                        <div className="p-6 md:p-8 space-y-8 text-right" dir="rtl">
                          {/* שם מתכון - מסגרת דקה עם פינות מעוגלות */}
                          <div className="bg-white rounded-[1.5rem] p-6 border border-stone-200/80 shadow-[0_4px_20px_rgba(0,0,0,0.01)] relative overflow-hidden text-right group">
                            {/* Title block */}
                            <div className="flex items-center gap-2 pb-3 mb-5 border-b border-stone-100 select-none">
                              <Layers className="w-4 h-4 text-emerald-600 shrink-0" />
                              <h3 className="text-sm font-black text-stone-800">שם מתכון</h3>
                            </div>
                          
                          <div className="flex flex-col gap-6">
                            {/* Row 1: Project Name (span 9) next to SKU (span 3) */}
                            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-end">
                              {/* שם פרויקט */}
                              <div className="md:col-span-9 flex flex-col gap-2">
                                <div className="flex items-center gap-2 px-1">
                                  <Folder className="w-3.5 h-3.5 text-stone-400" />
                                  <label className="block text-xs sm:text-[13px] font-semibold text-slate-600 uppercase tracking-wide">שם פרויקט (עד 40 תווים)</label>
                                </div>
                                <input 
                                  type="text" 
                                  value={projectName}
                                  onChange={(e) => setProjectName(e.target.value.slice(0, 40))}
                                  maxLength={40}
                                  className="w-full bg-white border border-stone-200 rounded-xl px-4 py-3 text-base font-semibold text-stone-900 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none transition-all placeholder:text-stone-400 text-right h-[48px] box-border"
                                  placeholder="הזן שם פרויקט..."
                                />
                              </div>

                              {/* מק״ט */}
                              <div className="md:col-span-3 flex flex-col gap-2">
                                <div className="flex items-center gap-2 px-1">
                                  <Hash className="w-3.5 h-3.5 text-stone-400" />
                                  <label className="block text-xs sm:text-[13px] font-semibold text-slate-600 uppercase tracking-wide">מק"ט</label>
                                </div>
                                <div className="relative group">
                                  <input 
                                   type="text" 
                                   value={sku}
                                   onChange={(e) => {
                                     const filtered = e.target.value.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20);
                                     setSku(filtered);
                                   }}
                                   className={`w-full bg-stone-50 border rounded-xl px-4 py-3 text-sm font-semibold text-stone-850 focus:bg-white focus:ring-4 outline-none transition-all placeholder:text-stone-300 pl-12 text-right h-[48px] box-border ${
                                     sku && sku.length < 4 
                                       ? 'border-red-300 focus:border-red-500 focus:ring-red-500/10' 
                                       : 'border-stone-200 focus:border-emerald-500 focus:ring-emerald-500/10'
                                   }`}
                                   placeholder="מק״ט..."
                                  />
                                  <button
                                   type="button"
                                   onClick={(e) => {
                                     e.preventDefault();
                                     const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
                                     const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
                                     setSku(`SKU_${date}_${random}`.slice(0, 20));
                                   }}
                                   className="absolute left-3 top-1/2 -translate-y-1/2 p-2 text-stone-400 hover:text-emerald-600 transition-colors cursor-pointer animate-none"
                                   title="חולל מק״ט תקני"
                                  >
                                   <Sparkles className="w-4 h-4" />
                                  </button>
                                </div>
                                {sku && sku.length < 4 && (
                                  <span className="text-[10px] text-red-500 font-bold block px-1">הערה: מק״ט חייב להיות לפחות 4 תווים</span>
                                )}
                              </div>
                            </div>

                            {/* Row 2: Commercial Name (span 9) next to Action Buttons (span 3) */}
                            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-end">
                              {/* שם המתכון המסחרי */}
                              <div className="md:col-span-9 flex flex-col gap-2">
                                <div className="flex items-center gap-2 px-1">
                                  <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                                  <label className="block text-xs sm:text-[13px] font-semibold text-slate-600 uppercase tracking-wide">שם המתכון המסחרי</label>
                                </div>
                                <div className="relative group">
                                  <div className="absolute -inset-1 bg-gradient-to-r from-emerald-500/10 to-blue-500/10 blur-xl group-focus-within:opacity-100 opacity-0 transition-opacity rounded-2xl pointer-events-none" />
                                  <input 
                                    type="text" 
                                    value={name}
                                    onChange={(e) => {
                                      setName(e.target.value);
                                      setIsComplianceApplied(false);
                                    }}
                                    onBlur={() => {
                                        const syncedName = autoSyncRecipeName(name, selectedIngredients, netWeight, totalWeight);
                                        setName(syncedName);
                                        setSelectedIngredients(prev => autoMarkQidForFeaturedIngredients(prev, syncedName));
                                    }}
                                    className="w-full bg-white border border-stone-200 rounded-xl px-4 py-3 text-base font-semibold text-stone-900 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none transition-all placeholder:text-stone-400 relative z-10 text-right h-[48px] box-border"
                                    placeholder="הזן שם מסחרי למתכון..."
                                  />
                                </div>
                              </div>

                              {/* Action Buttons underneath the SKU column */}
                              <div className="md:col-span-3 flex flex-row gap-2 items-stretch h-[48px]">
                                {/* בדיקת תקינות השם button */}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    checkNameCompliance();
                                  }}
                                  disabled={isCheckingCompliance}
                                  className={`flex items-center justify-center gap-1.5 px-2 rounded-xl text-xs font-black border transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shadow-sm h-full flex-1 min-w-0 select-none ${
                                    isComplianceApplied 
                                      ? 'bg-emerald-600 border-emerald-500 text-white shadow-emerald-500/10 font-bold animate-pulse' 
                                      : isCheckingCompliance
                                        ? 'bg-stone-50 border-stone-200 text-stone-400'
                                        : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100 font-bold'
                                  }`}
                                  title="בדיקת תאימות AI לשם המזון על פי תקן 1145"
                                >
                                  {isCheckingCompliance ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                  ) : (
                                    <>
                                      <ShieldAlert className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                      <span className="truncate">{isComplianceApplied ? 'שם נבדק' : 'בדיקת תקינות'}</span>
                                      {isComplianceApplied && <CheckCircle2 className="w-3 h-3 text-white shrink-0" />}
                                    </>
                                  )}
                                </button>

                                {/* מידע על הכללים button */}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    setShowNameRules(!showNameRules);
                                  }}
                                  className={`flex items-center justify-center gap-1.5 px-2 rounded-xl text-xs font-black border transition-all shadow-sm cursor-pointer h-full flex-1 min-w-0 select-none ${
                                    showNameRules 
                                      ? 'bg-blue-600 border-blue-500 text-white font-bold' 
                                      : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100 font-bold'
                                  }`}
                                  title="הצגת כללי בינת המכונה עבור חלק זה"
                                >
                                  <Eye className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate">מידע על הכללים</span>
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Info & Rule Alerts Symmetrically Stacked One Above the Other */}
                          <div className="flex flex-col gap-4 mt-6">
                            <AnimatePresence>
                              {showNameRules && (
                                <motion.div
                                  initial={{ opacity: 0, height: 0 }}
                                  animate={{ opacity: 1, height: 'auto' }}
                                  exit={{ opacity: 0, height: 0 }}
                                  className="overflow-hidden"
                                >
                                  <div className="bg-emerald-50/40 border border-emerald-100/60 p-5 rounded-2xl text-right shadow-sm">
                                    <h6 className="text-xs font-black text-emerald-800 mb-3 flex items-center gap-1.5">
                                      <Eye className="w-4 h-4 text-emerald-600" />
                                      שלבי הניתוח המפורטים של ה-AI לבדיקת תקינות השם (תקן 1145):
                                    </h6>
                                    <ul className="text-[11px] text-emerald-700/90 leading-relaxed font-semibold list-decimal list-inside space-y-2">
                                      <li>
                                        <strong className="text-emerald-950">הצלבה סמנטית ואימות חומרי גלם (QUID):</strong> סורק את הנוכחות הממשית של כל פרי או רכיב המוצהר בשם המוצר ישירות מתוך רשימת חומרי הגלם.
                                      </li>
                                      <li>
                                        <strong className="text-emerald-950">חישוב אחוזים:</strong> מזהה ומחשב את אחוז המשקל היחסי המדויק של הרכיבים המוצהרים בשם לקראת רישומם ברשימת הרכיבים.
                                      </li>
                                      <li>
                                        <strong className="text-emerald-950">רישום רכיבי מזון בשם המזון (כלל 3):</strong> אם שם המזון כולל רכיבי מזון בשמו, יש לפרט את תכולת הרכיב באחוזים QUID ברשימת הרכיבים בלבד ולא בשם המתכון המסחרי.
                                      </li>
                                      <li>
                                        <strong className="text-emerald-950">פטור מדרישת QUID במקרה שהמוצר בנוי מרכיב אחד בלבד:</strong> במקרה שהמוצר מורכב מרכיב אחד בלבד, השם תקין גם ללא ציון אחוזים.
                                      </li>
                                      <li>
                                        <strong className="text-emerald-950">איתור צורך בתוספת המילה "בטעם":</strong> מזהה הימצאות חומרי טעם וריח במקום פרי מלא, ומחייב הצגת המילים "בטעם [הנבחר]".
                                      </li>
                                    </ul>
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>

                            <AnimatePresence>
                              {(complianceResult || complianceError) && (
                                <motion.div
                                  initial={{ opacity: 0, height: 0 }}
                                  animate={{ opacity: 1, height: 'auto' }}
                                  exit={{ opacity: 0, height: 0 }}
                                  className="overflow-hidden"
                                >
                                  {complianceError ? (
                                    <div className="p-4 bg-red-50 border border-red-100 rounded-2xl flex items-start gap-3 shadow-sm">
                                      <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                                      <p className="text-sm font-bold text-red-700">{complianceError}</p>
                                      <button onClick={() => setComplianceError(null)} className="mr-auto text-red-400 hover:text-red-600 cursor-pointer">
                                        <X className="w-4 h-4" />
                                      </button>
                                    </div>
                                  ) : complianceResult && (
                                    <div className={`p-6 rounded-2xl border shadow-sm ${complianceResult.isValid ? 'bg-emerald-50 border-emerald-100' : 'bg-amber-50 border-amber-100 shadow-lg shadow-amber-500/5'}`}>
                                      <div className="flex items-start gap-3">
                                        {complianceResult.isValid ? (
                                          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" id="compliance-valid-icon" />
                                        ) : (
                                          <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" id="compliance-warn-icon" />
                                        )}
                                        <div className="flex-1">
                                          <h5 className={`text-xs font-black mb-1 ${complianceResult.isValid ? 'text-emerald-800' : 'text-amber-800'}`}>
                                            {complianceResult.isValid ? 'שם המזון תקין ועומד בדרישות התקן' : 'התגלו בעיות או המלצות לעדכון שם המזון'}
                                          </h5>
                                          <p className={`text-[11px] font-semibold leading-relaxed ${complianceResult.isValid ? 'text-emerald-700' : 'text-amber-700'}`}>
                                            {complianceResult.reason}
                                          </p>
                                          
                                          {!isComplianceApplied && complianceResult.correctedName && (
                                            <div className="mt-3 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-4">
                                              <div className="flex items-center justify-between gap-4 mb-2">
                                                <div className="flex items-center gap-2">
                                                  <Sparkles className="w-4 h-4 text-emerald-600" />
                                                  <span className="text-xs font-black text-emerald-800 shrink-0">הצעה לשם מתוקן</span>
                                                </div>
                                                <button
                                                  onClick={() => {
                                                    if (complianceResult.correctedName) {
                                                      setNameBeforeCompliance(name);
                                                      const corrected = complianceResult.correctedName;
                                                      setName(corrected);
                                                      setSelectedIngredients(prev => autoMarkQidForFeaturedIngredients(prev, corrected));
                                                      setIsComplianceApplied(true);
                                                      setComplianceResult(prev => prev ? { ...prev, isValid: true } : null);
                                                    }
                                                  }}
                                                  className="px-4 py-2 bg-emerald-600 text-white text-[10px] font-black rounded-lg hover:bg-emerald-700 transition-all shadow-sm active:scale-95 cursor-pointer"
                                                  id="btn-adopt-corrected-name-inner"
                                                >
                                                  אמץ שם זה
                                                </button>
                                              </div>
                                              <p className="text-xl font-black text-emerald-950 mb-3">{complianceResult.correctedName}</p>
                                              {complianceResult.explanation && (
                                                <div className="p-3 bg-emerald-500/5 rounded-xl text-[11px] font-bold text-emerald-800 leading-relaxed italic">
                                                  {complianceResult.explanation}
                                                </div>
                                              )}
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        </div>

                        </div> {/* Close the main step 1 div: <div className="p-6 md:p-8 space-y-8 text-right" dir="rtl"> */}

                        {/* Step 1 Footer */}
                        <div className={`p-6 border-t flex flex-col sm:flex-row items-center justify-between gap-4 transition-all duration-500 ${
                          activeStep === 'recipe_name' ? 'bg-emerald-50/10 border-emerald-100' : 'bg-stone-50/40 border-stone-100'
                        }`}>
                          <span className="text-xs font-bold text-stone-500">סוף שלב 1: שם המתכון ופרטי פרויקט</span>
                          <button
                            type="button"
                            onClick={() => scrollToSection('ingredients')}
                            className="flex items-center gap-1.5 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-emerald-100 hover:-translate-y-0.5 cursor-pointer"
                          >
                            <span>המשך לשלב הבא: רשימת רכיבי המתכון</span>
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                        </div>
                      </div> {/* Close Step 1 outer container */}

                      {/* STEP 2: Ingredients List */}
                      <div 
                        id="ingredients-section-container" 
                        className={`rounded-[2.5rem] border-2 transition-all duration-500 overflow-hidden bg-white mb-6 ${
                          activeStep === 'ingredients' 
                            ? 'border-emerald-500 shadow-[0_10px_30px_rgba(16,185,129,0.08)] ring-4 ring-emerald-500/10' 
                            : 'border-stone-200/80 shadow-md'
                        }`}
                      >
                        {/* Step 2 Header */}
                        <div className={`p-4 md:py-3.5 md:px-6 border-b text-right flex items-center justify-between transition-all duration-500 ${
                          activeStep === 'ingredients' ? 'bg-gradient-to-r from-emerald-50/40 via-emerald-50/20 to-emerald-50/5 border-emerald-100' : 'bg-white border-stone-150'
                        }`}>
                          <div className="flex items-center gap-3">
                            <div className={`w-8 h-8 rounded-xl flex items-center justify-center border font-bold text-sm transition-all duration-500 ${
                              activeStep === 'ingredients' ? 'bg-emerald-600 border-emerald-500 text-white shadow-md shadow-emerald-100' : 'bg-white border-stone-200 text-stone-600'
                            }`}>
                              2
                            </div>
                            <div>
                              <span className="text-[9px] font-black uppercase tracking-widest text-stone-400 block text-right">שלב 2 מתוך 10</span>
                              <h3 className="text-sm font-black text-stone-800 text-right">רשימת רכיבי המתכון</h3>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={`text-[9px] font-black px-2.5 py-0.5 rounded-full ${
                              activeStep === 'ingredients' ? 'bg-emerald-100 text-emerald-700 animate-pulse' : 'bg-stone-50 text-stone-400'
                            }`}>
                              {activeStep === 'ingredients' ? 'שלב פעיל' : 'מעבר לשלב'}
                            </span>
                          </div>
                        </div>

                        <div className="p-4 md:p-5 space-y-4 text-right" dir="rtl">

                        <IngredientsSection
                          selectedIngredients={selectedIngredients}
                          searchTerm={searchTerm}
                          setSearchTerm={setSearchTerm}
                          filteredItems={filteredItems}
                          isFilterPopoverOpen={isFilterPopoverOpen}
                          setIsFilterPopoverOpen={setIsFilterPopoverOpen}
                          searchCategory={searchCategory}
                          setSearchCategory={setSearchCategory}
                          searchSource={searchSource}
                          setSearchSource={setSearchSource}
                          isIngredientsExpanded={isIngredientsExpanded}
                          setIsIngredientsExpanded={setIsIngredientsExpanded}
                          ingredientFilterQuery={ingredientFilterQuery}
                          setIngredientFilterQuery={setIngredientFilterQuery}
                          ingredientsViewMode={ingredientsViewMode}
                          setIngredientsViewMode={setIngredientsViewMode}
                          isTableColumnsExpanded={isTableColumnsExpanded}
                          setIsTableColumnsExpanded={setIsTableColumnsExpanded}
                          isOrderCorrect={isOrderCorrect}
                          autoSortIngredients={autoSortIngredients}
                          filteredSelectedIngredients={filteredSelectedIngredients}
                          totalWeight={totalWeight}
                          netWeight={netWeight}
                          cookingFactors={cookingFactors}
                          selectedCookingFactorId={selectedCookingFactorId}
                          setSelectedCookingFactorId={setSelectedCookingFactorId}
                          setNetWeight={setNetWeight}
                          setManualLossPercent={setManualLossPercent}
                          recipeOverrideMode={recipeOverrideMode}
                          setRecipeOverrideMode={setRecipeOverrideMode}
                          isLiquid={isLiquid}
                          visibleNutrients={visibleNutrients}
                          expandedIngredientIndices={expandedIngredientIndices}
                          setExpandedIngredientIndices={setExpandedIngredientIndices}
                          updateIngredientWeight={updateIngredientWeight}
                          updateIngredientConversion={updateIngredientConversion}
                          updateIngredientGrossPercentage={updateIngredientGrossPercentage}
                          updateTotalWeight={updateTotalWeight}
                          updateIngredientShowOnLabel={updateIngredientShowOnLabel}
                          updateIngredientShowQidOnLabel={updateIngredientShowQidOnLabel}
                          updateIngredientOriginalName={updateIngredientOriginalName}
                           updateIngredientServingScenario={updateIngredientServingScenario}
                          isIngredientInProductName={isIngredientInProductName}
                          updateIngredientNutrient={updateIngredientNutrient}
                          removeIngredient={removeIngredient}
                          addIngredient={addIngredient}
                          addAdditive={addAdditive}
                          moveIngredient={moveIngredient}
                          onAddNewIngredient={onAddNewIngredient}
                          allergens={allergens}
                          expandedAllergens={expandedAllergens}
                          foods={foods}
                          onViewFood={onViewFood}
                          additives={additives}
                          additiveLimits={additiveLimits}
                          foodCategories={foodCategories}
                          useLabValues={useLabValues}
                          labValues={labValues}
                          setUseLabValues={setUseLabValues}
                          setLabValues={setLabValues}
                          useServingLabValues={useServingLabValues}
                          servingLabValues={servingLabValues}
                          setUseServingLabValues={setUseServingLabValues}
                          setServingLabValues={setServingLabValues}
                          calorieCalculationMethod={calorieCalculationMethod}
                          servingNetWeight={servingNetWeight}
                        />
                      </div>

                      {/* Row 3: Buttons for preparation and label instructions modals */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-2 pt-3 border-t border-stone-150">
                        {/* הוראות פיתוח מתכון */}
                        <button
                          type="button"
                          onClick={() => {
                            setTempPrepInstructions(productDescription);
                            setIsPrepInstructionsOpen(true);
                          }}
                          className="flex items-center justify-between p-3 bg-white hover:bg-stone-50 font-rubik rounded-xl border border-stone-200 transition-all cursor-pointer group text-right"
                        >
                          <div className="flex items-center gap-3 overflow-hidden w-full">
                            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg group-hover:bg-emerald-100 transition-colors shrink-0">
                              <FileText className="w-4 h-4" />
                            </div>
                            <div className="overflow-hidden w-full">
                              <span className="block text-stone-800 font-extrabold text-xs leading-tight">הוראות פיתוח מתכון</span>
                              <span className="text-[9px] text-stone-400 font-bold block mt-0.5">סדר ערבוב, תהליך ייצור והערות פיתוח (פנימי)</span>
                              <span className="text-[10px] text-emerald-750 font-semibold block truncate mt-1 bg-emerald-50/50 px-2 py-0.5 rounded-md border border-emerald-100/30">
                                {productDescription ? productDescription : 'לחץ לרישום והערות פיתוח פנימיות...'}
                              </span>
                            </div>
                          </div>
                          <ChevronLeft className="w-3.5 h-3.5 text-stone-400 shrink-0 group-hover:-translate-x-1 transition-transform" />
                        </button>

                        {/* הוראות שימוש לתווית */}
                        <button
                          type="button"
                          onClick={() => {
                            setTempLabelInstructions(labelInstructions);
                            setIsLabelInstructionsOpen(true);
                          }}
                          className="flex items-center justify-between p-3 bg-white hover:bg-stone-50 font-rubik rounded-xl border border-stone-200 transition-all cursor-pointer group text-right"
                        >
                          <div className="flex items-center gap-3 overflow-hidden w-full">
                            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg group-hover:bg-blue-100 transition-colors shrink-0">
                              <Package className="w-4 h-4" />
                            </div>
                            <div className="overflow-hidden w-full">
                              <span className="block text-stone-800 font-extrabold text-xs leading-tight">הוראות שימוש</span>
                              <span className="text-[9px] text-stone-400 font-bold block mt-0.5">חימום במיקרוגל, אפייה או הוספת מים (מופיע בתווית)</span>
                              <span className="text-[10px] text-blue-750 font-semibold block truncate mt-1 bg-blue-50/50 px-2 py-0.5 rounded-md border border-blue-100/30">
                                {labelInstructions ? labelInstructions : 'לחץ להוספת הוראות שימוש על גבי התווית...'}
                              </span>
                            </div>
                          </div>
                          <ChevronLeft className="w-3.5 h-3.5 text-stone-400 shrink-0 group-hover:-translate-x-1 transition-transform" />
                        </button>
                      </div>
                    </div>

                  <div className="pt-4 border-t border-stone-200/60 bg-white rounded-2xl p-4 md:p-5 mt-4 border border-stone-150 shadow-sm">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-gradient-to-tr from-emerald-500 via-teal-600 to-cyan-600 text-white rounded-lg flex items-center justify-center shadow-md">
                          <Scale className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="text-base font-black bg-gradient-to-r from-stone-950 via-stone-850 to-emerald-800 bg-clip-text text-transparent font-rubik tracking-tight leading-none">מערכת משקלים ותפוקה</h4>
                          <p className="text-[9px] text-emerald-850 font-black mt-1 px-2 py-0.5 bg-emerald-50 border border-emerald-100/40 rounded inline-block select-none shadow-3xs leading-none">* ערכי המשקל יעודכנו רק אחרי הזנת רכיבים במתכון</p>
                        </div>
                      </div>
                    </div>

                    {/* Selectors for Food Category and Cooking/Prep Process - Reintegrated per User request */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 mb-4 bg-white p-3 rounded-xl border border-stone-200">
                      {/* קטגוריית מזון */}
                      <div className="md:col-span-4 flex flex-col gap-1.5">
                        <div className="flex items-center gap-2 px-1 font-sans">
                          <Tag className="w-3.5 h-3.5 text-stone-500" />
                          <label className="text-xs font-bold text-stone-600">קטגוריית מזון (רגולציה)</label>
                        </div>
                        <select
                          value={selectedFoodCategoryId}
                          onChange={(e) => setSelectedFoodCategoryId(e.target.value)}
                          className="w-full bg-white border border-stone-200 rounded-xl px-3 py-2 text-xs font-bold text-stone-800 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none transition-all cursor-pointer shadow-sm"
                        >
                          <option value="">בחר קטגוריית מזון...</option>
                          {foodCategories.map((cat) => (
                            <option key={cat.id} value={cat.id} className="text-stone-800 font-semibold">
                              {cat.category_name_he}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* תהליך הכנה ובישול */}
                      <div className="md:col-span-4 flex flex-col gap-1.5 font-sans relative">
                        <div className="flex items-center gap-2 px-1">
                          <ChefHat className="w-3.5 h-3.5 text-stone-500" />
                          <label className="text-xs font-bold text-stone-600">תהליך הכנה ובישול (פקטור)</label>
                        </div>
                        <div className="relative font-sans">
                          <button
                            type="button"
                            onClick={() => setIsCookingFactorOpen(!isCookingFactorOpen)}
                            className="w-full bg-white border border-stone-200 rounded-xl px-3 py-2 text-xs font-bold text-stone-800 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none transition-all cursor-pointer shadow-sm flex items-center justify-between text-right"
                          >
                            <span>
                              {selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId) ? (
                                <>
                                  {cookingFactors.find(f => f.id === selectedCookingFactorId)?.process_name_he} (
                                  <span className="text-emerald-600 font-extrabold">
                                    {Math.round((1 - (cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor || 1)) * 100)}% פחת
                                  </span>)
                                </>
                              ) : activeLossPercentage > 0 ? (
                                <>
                                  התאמה ידנית (
                                  <span className="text-amber-600 font-extrabold">{activeLossPercentage}% פחת</span>)
                                </>
                              ) : (
                                "ללא פקטור בישול (0% פחת)"
                              )}
                            </span>
                            <ChevronDown className="w-4 h-4 text-stone-400 shrink-0" />
                          </button>

                          {isCookingFactorOpen && (
                            <>
                              <div 
                                className="fixed inset-0 z-40" 
                                onClick={() => setIsCookingFactorOpen(false)} 
                              />
                              <div className="absolute z-50 mt-1.5 w-full bg-white border border-stone-200 rounded-xl shadow-xl max-h-60 overflow-y-auto p-1 font-sans text-right animate-in fade-in slide-in-from-top-2 duration-100">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (selectedCookingFactorId) {
                                      setIsCookingFactorOpen(false);
                                      return;
                                    }
                                    setSelectedCookingFactorId('');
                                    setIsCookingFactorOpen(false);
                                  }}
                                  className={`w-full text-right px-3 py-2 text-xs rounded-lg font-bold transition-all ${
                                    !selectedCookingFactorId && activeLossPercentage === 0
                                      ? 'bg-emerald-50 text-emerald-800'
                                      : 'text-stone-700 hover:bg-stone-50'
                                  }`}
                                >
                                  ללא פקטור בישול (0% פחת, מקדם: 1.0)
                                </button>
                                {cookingFactors.map((f) => {
                                  const lossPercent = Math.round((1 - f.yield_factor) * 100);
                                  return (
                                    <button
                                      key={f.id}
                                      type="button"
                                      onClick={() => {
                                        setSelectedCookingFactorId(f.id);
                                        setIsCookingFactorOpen(false);
                                      }}
                                      className={`w-full text-right px-3 py-2 text-xs rounded-lg font-medium transition-all flex flex-col gap-0.5 border-b border-stone-50 last:border-0 ${
                                        selectedCookingFactorId === f.id
                                          ? 'bg-emerald-50 text-emerald-800 font-bold'
                                          : 'text-stone-700 hover:bg-stone-50'
                                      }`}
                                    >
                                      <div className="flex items-center justify-between w-full gap-2">
                                        <span className="font-bold">{f.process_name_he}</span>
                                        <span className="text-stone-400 text-[10px] tabular-nums shrink-0">מקדם יבול: {f.yield_factor}</span>
                                      </div>
                                      <div className="text-[10px] text-stone-500 font-semibold">
                                        שווה ל- <span className="text-emerald-600 font-bold">{lossPercent}% פחת</span>
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            </>
                          )}
                        </div>
                      </div>

                      {/* מתכון נוזלי? */}
                      <div className="md:col-span-2 flex flex-col gap-1.5 justify-end">
                        <div className="flex items-center justify-between gap-3 bg-white px-3 py-2 rounded-xl border border-stone-200 h-[38px] box-border shadow-sm">
                          <span className="text-xs font-black text-stone-600">נוזלי?</span>
                          <button 
                            type="button"
                            onClick={() => {
                              const nextLiquid = !isLiquid;
                              setIsLiquid(nextLiquid);
                              if (nextLiquid) {
                                if (recipeDensity === undefined || recipeDensity === null) {
                                  setRecipeDensity(1);
                                }
                                if (densityMlG === undefined || densityMlG === null) {
                                  setDensityMlG(1);
                                }
                              }
                            }}
                            className={`w-10 h-6 rounded-full transition-all relative shrink-0 ${isLiquid ? 'bg-emerald-600' : 'bg-stone-200'}`}
                          >
                            <div className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow-sm transition-all ${isLiquid ? 'right-5' : 'right-1'}`} />
                          </button>
                        </div>
                      </div>

                      {/* כפתור חיזוי בינה מלאכותית */}
                      <div className="md:col-span-2 flex flex-col justify-end">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            getAiRecommendations();
                          }}
                          disabled={isAiLoading}
                          className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-600 via-emerald-700 to-teal-700 text-white rounded-xl py-2 px-3 text-xs font-black shadow hover:shadow-md transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer h-[38px] box-border"
                        >
                          {isAiLoading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <>
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>חיזוי בינה</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Density field for Liquid Recipe */}
                    {isLiquid && (
                      <div className="bg-emerald-50/40 border border-emerald-100 rounded-2xl p-5 mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-fade-in shadow-sm">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-600 shrink-0">
                            <Activity className="w-5 h-5 animate-pulse" />
                          </div>
                          <div>
                            <h4 className="text-sm font-black text-emerald-900">מדדי צפיפות - מתכון נוזלי</h4>
                            <p className="text-[11px] text-emerald-700 font-medium mt-0.5">צפיפות משמשת להמרת משקל לנפח (גרם/מ"ל) עבור מוצרים נוזליים</p>
                          </div>
                        </div>
                        
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full sm:w-auto">
                          {/* Input Density */}
                          <div className="flex flex-col gap-1.5 min-w-[140px] font-sans">
                            <label className="text-xs font-bold text-[#0f5132]">ערך צפיפות</label>
                            <div className="relative">
                              <input
                                type="number"
                                step="0.01"
                                min="0.1"
                                max="5"
                                value={recipeDensity !== undefined ? recipeDensity : ''}
                                onChange={(e) => {
                                  const val = e.target.value === '' ? undefined : parseFloat(e.target.value);
                                  setRecipeDensity(val);
                                  if (val && val > 0) {
                                    setDensityMlG(parseFloat((1 / val).toFixed(4)));
                                  } else {
                                    setDensityMlG(undefined);
                                  }
                                }}
                                placeholder="לדוגמה: 1.05"
                                className="w-full bg-white border border-stone-200 rounded-xl pl-12 pr-3 py-2 text-sm font-bold text-stone-900 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none transition-all"
                              />
                              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-black text-stone-400 font-sans">g/ml</span>
                            </div>
                          </div>
                          
                          {/* Select Option: Estimate vs Actual */}
                          <div className="flex flex-col gap-1.5 font-sans">
                            <label className="text-xs font-bold text-[#0f5132]">סוג הערכת צפיפות</label>
                            <div className="bg-stone-100 p-1 rounded-xl flex gap-1 h-[38px] items-center border border-stone-200/60">
                              <button
                                type="button"
                                onClick={() => setRecipeDensityType('estimate')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                  recipeDensityType === 'estimate'
                                    ? 'bg-white text-stone-900 shadow-sm border border-stone-200/50'
                                    : 'text-stone-500 hover:text-stone-700'
                                }`}
                              >
                                אומדן
                              </button>
                              <button
                                type="button"
                                onClick={() => setRecipeDensityType('actual')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                  recipeDensityType === 'actual'
                                    ? 'bg-emerald-600 text-white shadow-sm'
                                    : 'text-stone-500 hover:text-stone-700'
                                }`}
                              >
                                בפועל
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Select Manual Weight Update Method */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 bg-[#f8fafc] p-3 rounded-xl border border-stone-200 shadow-sm font-sans" dir="rtl">
                      <div className="flex items-center gap-2">
                        <Scale className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span className="text-xs font-black text-stone-700">בחר שדה לעדכון ידני (אי אפשר גם וגם):</span>
                      </div>
                      <div className="bg-stone-100 p-0.5 rounded-lg flex gap-1 border border-stone-200 shadow-inner shrink-0 self-end sm:self-auto">
                        <button
                          type="button"
                          onClick={() => {
                            setRecipeOverrideMode('net');
                          }}
                          className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
                            recipeOverrideMode === 'net'
                              ? 'bg-emerald-600 text-white shadow-sm'
                              : 'text-stone-600 hover:text-stone-900'
                          }`}
                        >
                          משקל נטו (Net)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRecipeOverrideMode('loss');
                          }}
                          className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
                            recipeOverrideMode === 'loss'
                              ? 'bg-amber-600 text-white shadow-sm'
                              : 'text-stone-600 hover:text-stone-900'
                          }`}
                        >
                          אחוז פחת (Loss %)
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                      {/* Gross Weight */}
                      <div className="bg-[#f8fafc] rounded-xl p-3.5 border border-stone-200 hover:border-slate-300 hover:shadow-lg transition-all duration-200 flex flex-col justify-between group/gross shadow-sm">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[10px] font-bold text-stone-550 font-rubik leading-tight">משקל ברוטו (Gross)</span>
                          <span className="w-5 h-5 bg-stone-100 text-stone-600 rounded flex items-center justify-center text-[9px] font-black border border-stone-200/40 shrink-0">G</span>
                        </div>
                        <div className="flex flex-col gap-1 my-1.5 min-h-[44px]">
                          <div className="flex items-center gap-1.5 bg-white/90 hover:bg-white focus-within:bg-white focus-within:ring-2 focus-within:ring-slate-500/10 px-2.5 py-1.5 rounded-xl border border-stone-200 focus-within:border-slate-500 transition-all shadow-inner">
                            <input 
                              type="number" 
                              value={
                                tempGrossWeightStr !== undefined
                                  ? tempGrossWeightStr
                                  : isLiquid
                                    ? (totalWeight ? Math.round(totalWeight / (recipeDensity || 1)).toString() : '')
                                    : (totalWeight ? totalWeight.toString() : '')
                              }
                              onChange={(e) => {
                                setTempGrossWeightStr(e.target.value);
                              }}
                              onBlur={() => {
                                if (tempGrossWeightStr === "" || tempGrossWeightStr === undefined) {
                                  updateTotalWeight(100);
                                } else {
                                  const parsed = parseFloat(parseFloat(tempGrossWeightStr).toFixed(2));
                                  if (!isNaN(parsed) && parsed >= 0) {
                                    if (isLiquid) {
                                      updateTotalWeight(parsed * (recipeDensity || 1));
                                    } else {
                                      updateTotalWeight(parsed);
                                    }
                                  } else {
                                    updateTotalWeight(100);
                                  }
                                }
                                setTempGrossWeightStr(undefined);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.currentTarget.blur();
                                }
                              }}
                              className="bg-transparent text-lg font-bold text-slate-950 w-full outline-none border-none p-0 focus:ring-0 placeholder:text-slate-300/60 tabular-nums tracking-tight [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [appearance:textfield]"
                              placeholder={isLiquid ? Math.round(100 / (recipeDensity || 1)).toString() : "100"}
                            />
                            <span className="text-[10px] font-black text-slate-400 uppercase shrink-0">{isLiquid ? 'מ"ל' : "ג'"}</span>
                          </div>
                          {isLiquid && (
                            <div className="text-[11px] text-stone-500 font-extrabold font-sans leading-none mt-0.5">
                              משקל: <span className="tabular-nums font-extrabold">{totalWeight} ג'</span>
                            </div>
                          )}
                        </div>
                        <div className="text-[9px] text-[#2c3e50] font-bold mt-1.5 border-t border-stone-150 pt-1.5 font-sans">משקל רכיבים כולל</div>
                      </div>
                      {/* Net Weight */}
                      <div className={`rounded-xl p-3.5 border transition-all duration-200 flex flex-col justify-between relative shadow-sm ${
                        (recipeOverrideMode === 'loss') || (!!selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1)
                          ? 'bg-stone-50 border-stone-200 text-stone-550'
                          : 'bg-[#f0fbf4] border-emerald-150 hover:border-emerald-350 hover:bg-[#e6f7eb] hover:shadow-lg'
                      }`}>
                        <div className="flex items-center justify-between mb-2">
                          <div className="relative flex items-center gap-1">
                            <span className={`text-[10px] font-bold font-rubik leading-tight ${
                              (recipeOverrideMode === 'loss') || (!!selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1)
                                ? 'text-stone-500'
                                : 'text-[#0f5132]'
                            }`}>משקל נטו (Net)</span>
                            <button
                              type="button"
                              onClick={() => {
                                setShowNetTooltip(!showNetTooltip);
                                setShowLossTooltip(false);
                              }}
                              onBlur={() => setTimeout(() => setShowNetTooltip(false), 300)}
                              className="text-emerald-600 hover:text-emerald-850 p-0.5 outline-none cursor-pointer"
                              title="לחץ להסבר"
                            >
                              <Info className="w-3.5 h-3.5 shrink-0" />
                            </button>

                            <AnimatePresence>
                              {showNetTooltip && (
                                <motion.div 
                                  initial={{ opacity: 0, scale: 0.9, y: 5 }}
                                  animate={{ opacity: 1, scale: 1, y: 0 }}
                                  exit={{ opacity: 0, scale: 0.9, y: 5 }}
                                  className="absolute bottom-full right-0 mb-3 w-64 p-3 bg-slate-950 text-white text-[10px] rounded-xl z-50 shadow-2xl leading-relaxed text-right font-sans border border-slate-800 pointer-events-auto"
                                >
                                  <p className="font-extrabold mb-1 font-rubik text-emerald-300 text-xs">עדכון משקל נטו:</p>
                                  <p>אם שוקלים את המוצר אחרי בישול או אפייה, יש לעדכן את משקל הנטו ידנית <strong>רק בתנאי</strong> שלא נבחר פקטור מוגדר מתוך תהליך הכנה ובישול.</p>
                                  <p className="mt-1.5 text-emerald-300 font-bold">שימוש בפקטור בישול מעדכן את משקל הנטו אוטומטית.</p>
                                  <div className="absolute bottom-[-4px] right-3 w-2 h-2 bg-slate-950 rotate-45 border-r border-b border-slate-800"></div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                          <span className="w-5 h-5 bg-emerald-100 text-emerald-700 rounded flex items-center justify-center text-[9px] font-black border border-emerald-250/20 shrink-0">N</span>
                        </div>
                        <div className="flex flex-col gap-1 my-1.5 min-h-[44px]">
                          <div className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border transition-all shadow-inner ${
                            (recipeOverrideMode === 'loss') || (!!selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1)
                              ? 'bg-stone-100/50 border-stone-200'
                              : 'bg-white/90 hover:bg-white focus-within:bg-white focus-within:ring-2 focus-within:ring-emerald-500/10 border-emerald-200 focus-within:border-emerald-500'
                          }`}>
                            <input 
                              type="number" 
                              value={
                                tempNetWeightStr !== undefined
                                  ? tempNetWeightStr
                                  : isLiquid
                                    ? (netWeight ? Math.round(netWeight / (recipeDensity || 1)).toString() : '')
                                    : (netWeight ? netWeight.toString() : '')
                              }
                              onChange={(e) => {
                                setTempNetWeightStr(e.target.value);
                              }}
                              onBlur={() => {
                                if (tempNetWeightStr === "" || tempNetWeightStr === undefined) {
                                  setNetWeight(undefined);
                                } else {
                                  const parsed = parseFloat(parseFloat(tempNetWeightStr).toFixed(2));
                                  if (!isNaN(parsed) && parsed >= 0) {
                                    if (isLiquid) {
                                      setNetWeight(parsed * (recipeDensity || 1));
                                    } else {
                                      setNetWeight(parsed);
                                    }
                                  } else {
                                    setNetWeight(undefined);
                                  }
                                }
                                setTempNetWeightStr(undefined);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.currentTarget.blur();
                                }
                              }}
                              disabled={(recipeOverrideMode === 'loss') || (!!selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1)}
                              className={`bg-transparent text-lg font-bold w-full outline-none border-none p-0 focus:ring-0 placeholder:text-stone-300/60 tabular-nums tracking-tight [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [appearance:textfield] ${
                                (recipeOverrideMode === 'loss') || (!!selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1)
                                  ? 'text-stone-400 cursor-not-allowed opacity-60'
                                  : 'text-emerald-950 font-bold'
                              }`}
                              placeholder={isLiquid ? Math.round(totalWeight / (recipeDensity || 1)).toString() : totalWeight.toString()}
                            />
                            <span className="text-[10px] font-black text-emerald-600 uppercase shrink-0">{isLiquid ? 'מ"ל' : "ג'"}</span>
                          </div>
                          {isLiquid && (
                            <div className="text-[11px] font-black text-emerald-700 bg-emerald-50/60 px-2 py-0.5 rounded-lg border border-emerald-100/50 inline-block font-sans text-right self-start mt-0.5">
                              משקל: <span className="tabular-nums font-extrabold">{netWeight !== undefined ? Math.round(netWeight) : Math.round(totalWeight)} ג'</span>
                            </div>
                          )}
                        </div>
                        <div className="text-[9px] font-bold mt-1.5 border-t border-stone-200/30 pt-1.5 leading-tight text-stone-400 font-sans">
                          {selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1
                            ? 'מחושב ע"פ פקטור'
                            : recipeOverrideMode === 'loss'
                              ? 'מחושב מאחוז פחת'
                              : 'ניתן לעדכן ידנית'}
                        </div>
                      </div>

                      {/* Shrinkage Display */}
                      <div className={`rounded-xl p-3.5 border transition-all duration-200 flex flex-col justify-between relative shadow-sm ${
                        (recipeOverrideMode === 'net') || (!!selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1)
                          ? 'bg-stone-50 border-stone-200 text-stone-550'
                          : 'bg-[#fffbeb] border-amber-150 hover:border-amber-350 hover:bg-[#fef3c7] hover:shadow-lg'
                      }`}>
                        <div className="flex items-center justify-between mb-2">
                          <div className="relative flex items-center gap-1">
                            <span className={`text-[10px] font-bold font-rubik leading-tight ${
                              (recipeOverrideMode === 'net') || (!!selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1)
                                ? 'text-stone-500'
                                : 'text-amber-900'
                            }`}>פחת תהליכי (Loss %)</span>
                            <button
                              type="button"
                              onClick={() => {
                                setShowLossTooltip(!showLossTooltip);
                                setShowNetTooltip(false);
                              }}
                              onBlur={() => setTimeout(() => setShowLossTooltip(false), 300)}
                              className="text-amber-600 hover:text-amber-800 p-0.5 outline-none cursor-pointer"
                              title="לחץ להסבר"
                            >
                              <Info className="w-3.5 h-3.5 shrink-0" />
                            </button>

                            <AnimatePresence>
                              {showLossTooltip && (
                                <motion.div 
                                  initial={{ opacity: 0, scale: 0.9, y: 5 }}
                                  animate={{ opacity: 1, scale: 1, y: 0 }}
                                  exit={{ opacity: 0, scale: 0.9, y: 5 }}
                                  className="absolute bottom-full right-0 mb-3 w-64 p-3 bg-slate-950 text-white text-[10px] rounded-xl z-50 shadow-2xl leading-relaxed text-right font-sans border border-slate-800 pointer-events-auto"
                                >
                                  <p className="font-extrabold mb-1 font-rubik text-amber-400 text-xs">כיצד מחושב אחוז הפחת?</p>
                                  <p>אחוז הפחת מייצג את איבוד המשקל בתהליך הייצור (בישול, אפייה, אידוי וכו').</p>
                                  <p className="mt-1.5 bg-slate-800 p-2 rounded text-[9.5px] font-mono border border-slate-750 leading-normal text-left" dir="ltr">
                                    % loss = [ (Gross - Net) / Gross ] × 100
                                  </p>
                                  <p className="mt-1.5 leading-normal">הפרש המשקל כאן הוא <strong className="text-amber-300 font-bold">{netWeight ? Math.abs(Math.round(totalWeight - netWeight)) : 0} ג'</strong> מתוך סה"כ משקל גולמי ({totalWeight} ג').</p>
                                  <div className="absolute bottom-[-4px] right-3 w-2 h-2 bg-slate-950 rotate-45 border-r border-b border-slate-800"></div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        </div>

                        <div className="flex flex-col gap-1 my-1.5 min-h-[44px]">
                          <div className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border transition-all shadow-inner ${
                            (recipeOverrideMode === 'net') || (!!selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1)
                              ? 'bg-stone-100/50 border-stone-200'
                              : 'bg-white/90 hover:bg-white focus-within:bg-white focus-within:ring-2 focus-within:ring-amber-500/10 border-amber-200 focus-within:border-amber-500'
                          }`}>
                            <input 
                              type="number" 
                              value={
                                tempLossPercentStr !== undefined
                                  ? tempLossPercentStr
                                  : activeLossPercentage > 0
                                    ? activeLossPercentage.toString()
                                    : ''
                              }
                              onChange={(e) => {
                                setTempLossPercentStr(e.target.value);
                              }}
                              onBlur={() => {
                                if (tempLossPercentStr === "" || tempLossPercentStr === undefined) {
                                  setNetWeight(undefined);
                                  setSelectedCookingFactorId('');
                                } else {
                                  const parsed = parseFloat(parseFloat(tempLossPercentStr).toFixed(2));
                                  if (!isNaN(parsed) && parsed >= 0 && parsed <= 100) {
                                    handleLossPercentageChange(parsed);
                                  }
                                }
                                setTempLossPercentStr(undefined);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.currentTarget.blur();
                                }
                              }}
                              placeholder="0"
                              disabled={(recipeOverrideMode === 'net') || (!!selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1)}
                              className={`bg-transparent text-lg font-bold w-full outline-none border-none p-0 focus:ring-0 placeholder:text-stone-300/60 tabular-nums tracking-tight [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [appearance:textfield] ${
                                (recipeOverrideMode === 'net') || (!!selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1)
                                  ? 'text-stone-400 cursor-not-allowed opacity-60'
                                  : 'text-amber-950 font-bold'
                              }`}
                            />
                            <span className="text-[10px] font-black text-amber-600 uppercase shrink-0">% פחת</span>
                          </div>
                          <div className="text-[11px] font-black text-amber-700 bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-100 inline-block font-sans text-right self-start mt-0.5">
                            איבוד: <span className="tabular-nums font-extrabold">{netWeight ? Math.abs(Math.round(totalWeight - netWeight)) : 0} ג'</span>
                          </div>
                        </div>

                        <div className="text-[9px] font-bold mt-1.5 border-t border-stone-200/30 pt-1.5 leading-tight text-stone-400 font-sans">
                          {selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1
                            ? 'מחושב ע"פ פקטור'
                            : recipeOverrideMode === 'net'
                              ? 'מחושב ממשקל נטו'
                              : 'ניתן לעדכן ידנית'}
                        </div>
                      </div>

                      {/* Packaging Weight */}
                      <div className="bg-[#f0f9ff] rounded-xl p-3.5 border border-sky-150 hover:border-sky-350 hover:bg-[#e0f2fe] hover:shadow-lg transition-all duration-200 flex flex-col justify-between group/pkg shadow-sm">
                        <div className="flex items-center justify-between mb-2 whitespace-nowrap">
                          <span className="text-[10px] font-bold text-sky-850 font-rubik leading-tight">משקל אריזה (Tare)</span>
                          <Package className="w-3.5 h-3.5 text-sky-500 shrink-0 transition-transform group-hover/pkg:scale-110" />
                        </div>
                        <div className="flex items-center gap-1.5 my-1.5 bg-white/90 hover:bg-white focus-within:bg-white focus-within:ring-2 focus-within:ring-sky-500/10 px-2.5 py-1.5 rounded-xl border border-sky-200 focus-within:border-sky-500 transition-all shadow-inner">
                          <input 
                            type="number" 
                            value={
                              tempPackagingWeightStr !== undefined
                                ? tempPackagingWeightStr
                                : packagingWeightGrams !== undefined
                                  ? packagingWeightGrams.toString()
                                  : ''
                            }
                            onChange={(e) => {
                              setTempPackagingWeightStr(e.target.value);
                            }}
                            onBlur={() => {
                              if (tempPackagingWeightStr === "" || tempPackagingWeightStr === undefined) {
                                setPackagingWeightGrams(undefined);
                              } else {
                                const parsed = parseFloat(parseFloat(tempPackagingWeightStr).toFixed(2));
                                if (!isNaN(parsed) && parsed >= 0) {
                                  setPackagingWeightGrams(parsed);
                                } else {
                                  setPackagingWeightGrams(undefined);
                                }
                              }
                              setTempPackagingWeightStr(undefined);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.currentTarget.blur();
                              }
                            }}
                            placeholder="0"
                            className="bg-transparent text-lg font-bold text-sky-950 w-full outline-none border-none p-0 focus:ring-0 placeholder:text-sky-300 tabular-nums tracking-tight [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [appearance:textfield]"
                          />
                          <span className="text-[10px] font-black text-sky-500 uppercase shrink-0">ג'</span>
                        </div>
                        <div className="text-[9px] text-sky-700/80 font-bold mt-1.5 border-t border-sky-200/30 pt-1.5 leading-tight">משקל חומרי האריזה/כלי</div>
                      </div>

                      {/* Final Gross Weight (Calculated) */}
                      <div className="bg-stone-900 rounded-xl p-3.5 border border-stone-850 hover:shadow-lg transition-all duration-200 flex flex-col justify-between">
                        <div className="flex items-center justify-between mb-2 whitespace-nowrap">
                          <span className="text-[10px] font-bold text-stone-300 font-rubik leading-tight">ברוטו למכירה (Net+Tare)</span>
                          <span className="w-5 h-5 bg-stone-850 text-emerald-400 rounded flex items-center justify-center text-[9px] font-black border border-stone-750 shrink-0">T</span>
                        </div>
                        <div className="flex flex-col gap-1 my-1.5 justify-center min-h-[44px]">
                          {isLiquid ? (
                            <>
                              <div className="flex items-baseline gap-1 font-bold">
                                <span className="text-2xl font-black text-white tabular-nums tracking-tighter">
                                  {Math.round((netWeight || totalWeight) / (recipeDensity || 1))}
                                </span>
                                <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest font-sans">מ"ל</span>
                              </div>
                              <div className="text-[11px] text-stone-400 font-extrabold font-sans leading-none mt-0.5">
                                ({Math.round((netWeight || totalWeight) + (packagingWeightGrams || 0))} ג' משקל כולל)
                              </div>
                            </>
                          ) : (
                            <div className="flex items-baseline gap-1 font-bold">
                              <span className="text-2xl font-black text-white tabular-nums tracking-tighter">
                                {Math.round((netWeight || totalWeight) + (packagingWeightGrams || 0))}
                              </span>
                              <span className="text-[9.5px] font-black text-emerald-400 uppercase tracking-widest">ג'</span>
                            </div>
                          )}
                        </div>
                        <div className="mt-1.5 flex items-center justify-between border-t border-stone-850 pt-1.5 leading-tight">
                          <div className="text-[8.5px] font-bold text-stone-400 tracking-wide bg-stone-850 px-1 py-0.5 rounded leading-none shrink-0">
                            חישוב המערכת
                          </div>
                          <span className="text-[9px] text-emerald-400 font-bold leading-none">כולל אריזה</span>
                        </div>
                      </div>

                      {/* Shrinkage Display */}
                      <div className="bg-[#fffbeb] rounded-xl p-3.5 border border-amber-150 hover:border-amber-350 hover:bg-[#fef3c7] hover:shadow-lg transition-all duration-200 flex flex-col justify-between relative shadow-sm">
                        <div className="flex items-center justify-between mb-2">
                          <div className="relative flex items-center gap-1">
                            <span className="text-[10px] font-bold text-amber-900 font-rubik leading-tight">פחת תהליכי (Loss %)</span>
                            <button
                              type="button"
                              onClick={() => {
                                setShowLossTooltip(!showLossTooltip);
                                setShowNetTooltip(false);
                              }}
                              onBlur={() => setTimeout(() => setShowLossTooltip(false), 300)}
                              className="text-amber-600 hover:text-amber-800 p-0.5 outline-none cursor-pointer"
                              title="לחץ להסבר"
                            >
                              <Info className="w-3.5 h-3.5 shrink-0" />
                            </button>

                            <AnimatePresence>
                              {showLossTooltip && (
                                <motion.div 
                                  initial={{ opacity: 0, scale: 0.9, y: 5 }}
                                  animate={{ opacity: 1, scale: 1, y: 0 }}
                                  exit={{ opacity: 0, scale: 0.9, y: 5 }}
                                  className="absolute bottom-full right-0 mb-3 w-64 p-3 bg-slate-950 text-white text-[10px] rounded-xl z-50 shadow-2xl leading-relaxed text-right font-sans border border-slate-800 pointer-events-auto"
                                >
                                  <p className="font-extrabold mb-1 font-rubik text-amber-400 text-xs">כיצד מחושב אחוז הפחת?</p>
                                  <p>אחוז הפחת מייצג את איבוד המשקל בתהליך הייצור (בישול, אפייה, אידוי וכו').</p>
                                  <p className="mt-1.5 bg-slate-800 p-2 rounded text-[9.5px] font-mono border border-slate-750 leading-normal text-left" dir="ltr">
                                    % loss = [ (Gross - Net) / Gross ] × 100
                                  </p>
                                  <p className="mt-1.5 leading-normal">הפרש המשקל כאן הוא <strong className="text-amber-300 font-bold">{netWeight ? Math.abs(Math.round(totalWeight - netWeight)) : 0} ג'</strong> מתוך סה"כ משקל גולמי ({totalWeight} ג').</p>
                                  <div className="absolute bottom-[-4px] right-3 w-2 h-2 bg-slate-950 rotate-45 border-r border-b border-slate-800"></div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        </div>

                        <div className="flex flex-col gap-1 my-1.5 min-h-[44px]">
                          <div className="flex items-center gap-1.5 bg-white/90 hover:bg-white focus-within:bg-white focus-within:ring-2 focus-within:ring-amber-500/10 px-2.5 py-1.5 rounded-xl border border-amber-200 focus-within:border-amber-500 transition-all shadow-inner">
                            <input 
                              type="number" 
                              value={
                                tempLossPercentStr !== undefined
                                  ? tempLossPercentStr
                                  : calculatedLossPercentage > 0
                                    ? calculatedLossPercentage.toString()
                                    : ''
                              }
                              onChange={(e) => {
                                setTempLossPercentStr(e.target.value);
                              }}
                              onBlur={() => {
                                if (tempLossPercentStr === "" || tempLossPercentStr === undefined) {
                                  setNetWeight(undefined);
                                  setSelectedCookingFactorId('');
                                } else {
                                  const parsed = parseFloat(parseFloat(tempLossPercentStr).toFixed(2));
                                  if (!isNaN(parsed) && parsed >= 0 && parsed <= 100) {
                                    handleLossPercentageChange(parsed);
                                  }
                                }
                                setTempLossPercentStr(undefined);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.currentTarget.blur();
                                }
                              }}
                              placeholder="0"
                              className="bg-transparent text-lg font-bold text-amber-950 w-full outline-none border-none p-0 focus:ring-0 placeholder:text-amber-300/60 tabular-nums tracking-tight [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [appearance:textfield]"
                            />
                            <span className="text-[10px] font-black text-amber-600 uppercase shrink-0">% פחת</span>
                          </div>
                          <div className="text-[11px] font-black text-amber-700 bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-100 inline-block font-sans text-right self-start mt-0.5">
                            איבוד: <span className="tabular-nums font-extrabold">{netWeight ? Math.abs(Math.round(totalWeight - netWeight)) : 0} ג'</span>
                          </div>
                        </div>

                        <div className="text-[9px] text-[#78350f]/80 font-bold mt-1.5 border-t border-amber-200/30 pt-1.5 leading-tight">
                          ניתן להזין פחת באחוזים ישירות
                        </div>
                      </div>
                    </div>

                    {hasServingScenarioIngredients && (
                      <div className="mt-8 pt-8 border-t border-stone-200/80">
                        {/* Header for Serving Scenario Weights and Yield */}
                        <div className="flex items-center gap-3 mb-4">
                          <div className="p-2 bg-amber-50 text-amber-750 rounded-xl border border-amber-200/60 shadow-sm shrink-0">
                            <Sparkles className="w-5 h-5" />
                          </div>
                          <div>
                            <h5 className="text-base font-black text-stone-900 font-rubik leading-tight">מערכת משקלים ותפוקה — תרחיש מנה</h5>
                            <p className="text-[10px] text-amber-800 font-extrabold mt-0.5 leading-snug">משקלים, פקטור ופחת עבור הרכיבים שסומנו כתרחיש מנה בלבד</p>
                          </div>
                        </div>

                        {/* Selectors card for Serving Scenario */}
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 mb-6 bg-white/70 p-4 rounded-2xl border border-stone-200/50 shadow-inner">
                          {/* קטגוריית מזון לתרחיש מנה */}
                          <div className="md:col-span-4 flex flex-col gap-1.5 font-sans">
                            <div className="flex items-center gap-2 px-1">
                              <Tag className="w-3.5 h-3.5 text-stone-500" />
                              <label className="text-xs font-bold text-stone-600">קטגוריית מזון (תרחיש מנה)</label>
                            </div>
                            <select
                              value={servingFoodCategoryId}
                              onChange={(e) => setServingFoodCategoryId(e.target.value)}
                              className="w-full bg-white border border-stone-200 rounded-xl px-3 py-2 text-xs font-bold text-stone-800 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10 outline-none transition-all cursor-pointer shadow-sm"
                            >
                              <option value="">בחר קטגוריית מזון...</option>
                              {foodCategories.map((cat) => (
                                <option key={cat.id} value={cat.id} className="text-stone-800 font-semibold">
                                  {cat.category_name_he}
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* תהליך הכנה ובישול לתרחיש מנה */}
                          <div className="md:col-span-4 flex flex-col gap-1.5 font-sans relative">
                            <div className="flex items-center gap-2 px-1">
                              <ChefHat className="w-3.5 h-3.5 text-stone-500" />
                              <label className="text-xs font-bold text-stone-600">תהליך הכנה ובישול (תרחיש מנה)</label>
                            </div>
                            <div className="relative font-sans">
                              <button
                                type="button"
                                onClick={() => setIsServingCookingFactorOpen(!isServingCookingFactorOpen)}
                                className="w-full bg-white border border-stone-200 rounded-xl px-3 py-2 text-xs font-bold text-stone-800 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10 outline-none transition-all cursor-pointer shadow-sm flex items-center justify-between text-right"
                              >
                                <span>
                                  {servingCookingFactorId && cookingFactors.find(f => f.id === servingCookingFactorId) ? (
                                    <>
                                      {cookingFactors.find(f => f.id === servingCookingFactorId)?.process_name_he} (
                                      <span className="text-amber-600 font-extrabold">
                                        {Math.round((1 - (cookingFactors.find(f => f.id === servingCookingFactorId)?.yield_factor || 1)) * 100)}% פחת
                                      </span>)
                                    </>
                                  ) : activeServingLossPercentage > 0 ? (
                                    <>
                                      התאמה ידנית (
                                      <span className="text-amber-600 font-extrabold">{activeServingLossPercentage}% פחת</span>)
                                    </>
                                  ) : (
                                    "ללא פקטור בישול (0% פחת)"
                                  )}
                                </span>
                                <ChevronDown className="w-4 h-4 text-stone-400 shrink-0" />
                              </button>

                              {isServingCookingFactorOpen && (
                                <>
                                  <div 
                                    className="fixed inset-0 z-40" 
                                    onClick={() => setIsServingCookingFactorOpen(false)} 
                                  />
                                  <div className="absolute z-50 mt-1.5 w-full bg-white border border-stone-200 rounded-xl shadow-xl max-h-60 overflow-y-auto p-1 font-sans text-right animate-in fade-in slide-in-from-top-2 duration-100">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setServingCookingFactorId('');
                                        setIsServingCookingFactorOpen(false);
                                      }}
                                      className={`w-full text-right px-3 py-2 text-xs rounded-lg font-bold transition-all ${
                                        !servingCookingFactorId && activeServingLossPercentage === 0
                                          ? 'bg-amber-50 text-amber-800'
                                          : 'text-stone-700 hover:bg-stone-50'
                                      }`}
                                    >
                                      ללא פקטור בישול (0% פחת, מקדם: 1.0)
                                    </button>
                                    {cookingFactors.map((f) => {
                                      const lossPercent = Math.round((1 - f.yield_factor) * 100);
                                      return (
                                        <button
                                          key={f.id}
                                          type="button"
                                          onClick={() => {
                                            setServingCookingFactorId(f.id);
                                            setIsServingCookingFactorOpen(false);
                                          }}
                                          className={`w-full text-right px-3 py-2 text-xs rounded-lg font-medium transition-all flex flex-col gap-0.5 border-b border-stone-50 last:border-0 ${
                                            servingCookingFactorId === f.id
                                              ? 'bg-amber-50 text-amber-800 font-bold'
                                              : 'text-stone-700 hover:bg-stone-50'
                                          }`}
                                        >
                                          <div className="flex items-center justify-between w-full gap-2">
                                            <span className="font-bold">{f.process_name_he}</span>
                                            <span className="text-stone-400 text-[10px] tabular-nums shrink-0">מקדם יבול: {f.yield_factor}</span>
                                          </div>
                                          <div className="text-[10px] text-stone-500 font-semibold">
                                            שווה ל- <span className="text-amber-600 font-bold">{lossPercent}% פחת</span>
                                          </div>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </>
                              )}
                            </div>
                          </div>

                          {/* תרחיש מנה נוזלי? */}
                          <div className="md:col-span-2 flex flex-col gap-1.5 justify-end">
                            <div className="flex items-center justify-between gap-3 bg-white px-3 py-2 rounded-xl border border-stone-200 h-[38px] box-border shadow-sm">
                              <span className="text-xs font-black text-stone-600">נוזלי?</span>
                              <button 
                                type="button"
                                onClick={() => {
                                  const nextLiquid = !isServingLiquid;
                                  setIsServingLiquid(nextLiquid);
                                  if (nextLiquid) {
                                    if (servingDensity === undefined || servingDensity === null) {
                                      setServingDensity(1);
                                    }
                                  }
                                }}
                                className={`w-10 h-6 rounded-full transition-all relative shrink-0 ${isServingLiquid ? 'bg-amber-600' : 'bg-stone-200'}`}
                              >
                                <div className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow-sm transition-all ${isServingLiquid ? 'right-5' : 'right-1'}`} />
                              </button>
                            </div>
                          </div>

                          {/* כפתור חיזוי בינה מלאכותית לתרחיש מנה */}
                          <div className="md:col-span-2 flex flex-col justify-end">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                getServingAiRecommendations();
                              }}
                              disabled={isServingAiLoading}
                              className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-amber-600 via-amber-700 to-orange-700 text-white rounded-xl py-2 px-3 text-xs font-black shadow hover:shadow-md transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer h-[38px] box-border"
                            >
                              {isServingAiLoading ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <>
                                  <Sparkles className="w-3.5 h-3.5" />
                                  <span>חיזוי בינה</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        {/* Density field for Serving Scenario */}
                        {isServingLiquid && (
                          <div className="bg-amber-50/40 border border-amber-100/80 rounded-2xl p-5 mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-fade-in shadow-sm font-sans">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-700 shrink-0">
                                <Activity className="w-5 h-5 animate-pulse" />
                              </div>
                              <div>
                                <h4 className="text-sm font-black text-amber-900">מדדי צפיפות - תרחיש מנה</h4>
                                <p className="text-[11px] text-amber-805 font-medium mt-0.5">צפיפות משמשת להמרת משקל לנפח (גרם/מ"ל) עבור תרחיש המנה הנוכחי</p>
                              </div>
                            </div>
                            
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full sm:w-auto">
                              {/* Input Density */}
                              <div className="flex flex-col gap-1.5 min-w-[140px]">
                                <label className="text-xs font-bold text-stone-600">ערך צפיפות</label>
                                <div className="relative">
                                  <input
                                    type="number"
                                    step="0.01"
                                    min="0.1"
                                    max="5"
                                    value={servingDensity !== undefined ? servingDensity : ''}
                                    onChange={(e) => {
                                      const val = e.target.value === '' ? undefined : parseFloat(e.target.value);
                                      setServingDensity(val);
                                    }}
                                    placeholder="לדוגמה: 1.0"
                                    className="w-full bg-white border border-stone-200 rounded-xl pl-12 pr-3 py-2 text-sm font-bold text-stone-900 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10 outline-none transition-all"
                                  />
                                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-black text-stone-400 font-sans">g/ml</span>
                                </div>
                              </div>
                              
                              {/* Select Option: Estimate vs Actual */}
                              <div className="flex flex-col gap-1.5">
                                <label className="text-xs font-bold text-stone-605">סוג הערכת צפיפות</label>
                                <div className="bg-stone-100 p-1 rounded-xl flex gap-1 h-[38px] items-center border border-stone-200/60 font-sans">
                                  <button
                                    type="button"
                                    onClick={() => setServingDensityType('estimate')}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                      servingDensityType === 'estimate'
                                        ? 'bg-white text-stone-900 shadow-sm border border-stone-200/50'
                                        : 'text-stone-500 hover:text-stone-700'
                                    }`}
                                  >
                                    אומדן
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setServingDensityType('actual')}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                      servingDensityType === 'actual'
                                        ? 'bg-amber-600 text-white shadow-sm'
                                        : 'text-stone-500 hover:text-stone-700'
                                    }`}
                                  >
                                    בפועל
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Weight Displays for Serving Scenario */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                          {/* gross weight for serving scenario */}
                          <div className="bg-gradient-to-br from-stone-50 via-white to-stone-50/30 rounded-xl p-3.5 border border-stone-200 hover:border-slate-300 hover:shadow-lg transition-all duration-200 flex flex-col justify-between group/gross shadow-sm">
                            <div className="flex items-center justify-between mb-2 whitespace-nowrap">
                              <span className="text-[10px] font-bold text-stone-500 font-rubik leading-tight">משקל ברוטו (Gross)</span>
                              <span className="w-5 h-5 bg-stone-100 text-stone-600 rounded flex items-center justify-center text-[9px] font-black border border-stone-200/40 shrink-0">G</span>
                            </div>
                            <div className="flex flex-col gap-1 my-1.5 justify-center min-h-[44px]">
                              {isServingLiquid ? (
                                <>
                                  <div className="flex items-baseline gap-1 font-bold">
                                    <span className="text-2xl font-black text-stone-900 tabular-nums tracking-tighter">
                                      {Math.round(servingGross / (servingDensity || 1))}
                                    </span>
                                    <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">מ"ל</span>
                                  </div>
                                  <div className="text-[11px] text-stone-500 font-extrabold font-sans leading-none mt-0.5">
                                    ({servingGross} ג')
                                  </div>
                                </>
                              ) : (
                                <div className="flex items-baseline gap-1 font-bold">
                                  <span className="text-2xl font-black text-stone-900 tabular-nums tracking-tighter">
                                    {servingGross}
                                  </span>
                                  <span className="text-[9.5px] font-black text-stone-400 uppercase tracking-widest">ג'</span>
                                </div>
                              )}
                            </div>
                            <div className="text-[9px] text-stone-400 font-bold mt-1.5 border-t border-stone-150 pt-1.5">סך משקל ברוטו לתרחיש מנה (מתכון בסיסי נטו + רכיבי תרחיש)</div>
                          </div>

                          {/* net weight for serving scenario */}
                          <div className="bg-[#f0fbf4] rounded-xl p-3.5 border border-emerald-150 hover:border-emerald-350 hover:bg-[#e6f7eb] hover:shadow-lg transition-all duration-200 flex flex-col justify-between relative shadow-sm">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-[10px] font-bold text-[#0f5132] font-rubik leading-tight">משקל נטו (Net)</span>
                              <span className="w-5 h-5 bg-emerald-100 text-emerald-700 rounded flex items-center justify-center text-[9px] font-black border border-emerald-250/20 shrink-0">N</span>
                            </div>
                            <div className="flex flex-col gap-1 my-1.5 min-h-[44px]">
                              <div className="flex items-center gap-1.5 bg-white/90 hover:bg-white focus-within:bg-white focus-within:ring-2 focus-within:ring-emerald-500/10 px-2.5 py-1.5 rounded-xl border border-emerald-200 focus-within:border-emerald-500 transition-all shadow-inner">
                                <input 
                                  type="number" 
                                  value={isServingLiquid ? (servingNetWeight !== undefined ? Math.round(servingNetWeight / (servingDensity || 1)) : '') : (servingNetWeight !== undefined ? servingNetWeight : '')}
                                  onChange={(e) => {
                                    const val = e.target.value ? Number(e.target.value) : undefined;
                                    if (isServingLiquid && val !== undefined) {
                                      setServingNetWeight(val * (servingDensity || 1));
                                    } else {
                                      setServingNetWeight(val);
                                    }
                                  }}
                                  disabled={!!servingCookingFactorId && cookingFactors.find(f => f.id === servingCookingFactorId)?.yield_factor !== 1}
                                  className={`bg-transparent text-lg font-bold text-emerald-950 w-full outline-none border-none p-0 focus:ring-0 placeholder:text-emerald-300/60 tabular-nums tracking-tight ${!!servingCookingFactorId && cookingFactors.find(f => f.id === servingCookingFactorId)?.yield_factor !== 1 ? 'opacity-50 cursor-not-allowed' : ''}`}
                                  placeholder={isServingLiquid ? Math.round(servingGross / (servingDensity || 1)).toString() : servingGross.toString()}
                                />
                                <span className="text-[10px] font-black text-emerald-600 uppercase shrink-0">{isServingLiquid ? 'מ"ל' : "ג'"}</span>
                              </div>
                              {isServingLiquid && (
                                <div className="text-[11px] font-black text-emerald-700 bg-emerald-50/60 px-2 py-0.5 rounded-lg border border-emerald-100/50 inline-block font-sans text-right self-start mt-0.5">
                                  משקל: <span className="tabular-nums font-extrabold">{servingNetWeight !== undefined ? Math.round(servingNetWeight) : Math.round(servingGross)} ג'</span>
                                </div>
                              )}
                            </div>
                            <div className="text-[9px] text-[#0f5132]/80 font-bold mt-1.5 border-t border-emerald-200/30 pt-1.5 leading-tight">
                              {!!servingCookingFactorId && cookingFactors.find(f => f.id === servingCookingFactorId)?.yield_factor !== 1 ? 'מחושב ע"פ פקטור' : 'ניתן לעדכן ידנית'}
                            </div>
                          </div>

                          {/* process loss for serving scenario */}
                          <div className="bg-[#fffbeb] rounded-xl p-3.5 border border-amber-150 hover:border-amber-350 hover:bg-[#fef3c7] hover:shadow-lg transition-all duration-200 flex flex-col justify-between relative shadow-sm">
                            <div className="flex flex-col flex-1 w-full relative">
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-[10px] font-bold text-amber-900 font-rubik leading-tight">פחת תהליכי (Loss %)</span>
                              </div>
                              <div className="flex flex-col gap-1 my-1.5 min-h-[44px]">
                                <div className="flex items-center gap-1.5 bg-white/90 hover:bg-white focus-within:bg-white focus-within:ring-2 focus-within:ring-amber-500/10 px-2.5 py-1.5 rounded-xl border border-amber-200 focus-within:border-amber-500 transition-all shadow-inner">
                                  <input 
                                    type="number" 
                                    value={
                                      tempServingLossPercentStr !== undefined
                                        ? tempServingLossPercentStr
                                        : calculatedServingLossPercentage > 0
                                          ? calculatedServingLossPercentage.toString()
                                          : ''
                                    }
                                    onChange={(e) => {
                                      setTempServingLossPercentStr(e.target.value);
                                    }}
                                    onBlur={() => {
                                      if (tempServingLossPercentStr === "" || tempServingLossPercentStr === undefined) {
                                        setServingNetWeight(undefined);
                                        setServingCookingFactorId('');
                                      } else {
                                        const parsed = parseFloat(parseFloat(tempServingLossPercentStr).toFixed(2));
                                        if (!isNaN(parsed) && parsed >= 0 && parsed <= 100) {
                                          handleServingLossPercentageChange(parsed);
                                        }
                                      }
                                      setTempServingLossPercentStr(undefined);
                                    }}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") {
                                        e.currentTarget.blur();
                                      }
                                    }}
                                    placeholder="0"
                                    className="bg-transparent text-lg font-bold text-amber-950 w-full outline-none border-none p-0 focus:ring-0 placeholder:text-amber-300/60 tabular-nums tracking-tight [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [appearance:textfield]"
                                  />
                                  <span className="text-[10px] font-black text-amber-600 uppercase shrink-0">% פחת</span>
                                </div>
                                <div className="text-[11px] font-black text-amber-700 bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-100 inline-block font-sans text-right self-start mt-0.5">
                                  איבוד: <span className="tabular-nums font-extrabold">{servingLossGrams} ג'</span>
                                </div>
                              </div>
                              <div className="text-[9px] text-[#78350f]/80 font-bold mt-1.5 border-t border-amber-200/30 pt-1.5 leading-tight">
                                מחושב מתוך רכיבי תרחיש מנה
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                        </div> {/* end of our p-6 md:p-8 space-y-8 */}

                        {/* Step Footer */}
                        <div className={`p-6 border-t flex flex-col sm:flex-row items-center justify-between gap-4 transition-all duration-500 ${
                          activeStep === 'ingredients' ? 'bg-emerald-50/10 border-emerald-100' : 'bg-stone-50/40 border-stone-100'
                        }`}>
                          <span className="text-xs font-bold text-stone-500">סוף שלב 2: רשימת רכיבי המתכון</span>
                          <button
                            type="button"
                            onClick={() => scrollToSection('nutrients_summary')}
                            className="flex items-center gap-1.5 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-emerald-100 hover:-translate-y-0.5 cursor-pointer"
                          >
                            <span>המשך לשלב הבא: סיכום ערכים תזונתיים</span>
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                        </div>
                      </div>


          {/* Nutrients Summary - Detailed Comparison */}
          {selectedIngredients.length > 0 ? (<>
            <div 
              id="nutrients-summary-section" 
              className={`rounded-[2.5rem] border-2 transition-all duration-500 overflow-hidden bg-white mb-10 mt-6 ${
                activeStep === 'nutrients_summary' 
                  ? 'border-emerald-500 shadow-[0_10px_30px_rgba(16,185,129,0.08)] ring-4 ring-emerald-500/10' 
                  : 'border-stone-200/80 shadow-md'
              }`}
            >
              {/* Step Header */}
              <div className={`p-6 border-b text-right flex items-center justify-between transition-all duration-500 ${
                activeStep === 'nutrients_summary' ? 'bg-gradient-to-r from-emerald-50/50 via-emerald-50/30 to-emerald-50/10 border-emerald-100' : 'bg-stone-50/80 border-stone-100'
              }`}>
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-2xl flex items-center justify-center border font-bold transition-all duration-500 ${
                    activeStep === 'nutrients_summary' ? 'bg-emerald-600 border-emerald-500 text-white shadow-md shadow-emerald-100' : 'bg-white border-stone-200 text-stone-600'
                  }`}>
                    3
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-widest text-stone-400 block text-right">שלב 3 מתוך 10</span>
                    <h3 className="text-base font-black text-stone-800 text-right">סיכום ערכים תזונתיים</h3>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-[10px] font-black px-3 py-1 rounded-full ${
                    activeStep === 'nutrients_summary' ? 'bg-emerald-100 text-emerald-700 animate-pulse' : 'bg-stone-100 text-stone-500'
                  }`}>
                    {activeStep === 'nutrients_summary' ? 'שלב פעיל' : 'מעבר לשלב'}
                  </span>
                </div>
              </div>

              <div className="p-6 md:p-8 space-y-6 text-right" dir="rtl">
                <button 
                  onClick={() => setShowNutrientsSummary(!showNutrientsSummary)}
                  className="w-full flex justify-between items-center text-emerald-900 font-bold bg-emerald-50/50 hover:bg-emerald-50 p-4 rounded-2xl border border-emerald-100 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <Calculator className="w-5 h-5 text-emerald-600" />
                    <span>סיכום ערכים תזונתיים למתכון (לפני ואחרי איבוד מים / בישול/אפיה)</span>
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
                      className="overflow-visible"
                    >
                      <div className="mt-6">
                        
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
                          {dashboardNutrients.map(nutrient => {
                            const totalInRecipe = nutrientsSummary[nutrient.id] || 0;
                            const beforeVal = totalInRecipe * 100 / totalWeight;
                            
                            let afterAmount = totalInRecipe;
                            if (nutrient.id === 'water_g') {
                              const weightLost = totalWeight - (netWeight || totalWeight);
                              afterAmount = Math.max(0, totalInRecipe - weightLost);
                            }
                            const afterVal = netWeight ? (afterAmount * 100 / netWeight) : beforeVal;
                            
                            const afterValForDisplay = effectiveNutrients100g[nutrient.id] !== undefined ? effectiveNutrients100g[nutrient.id] : afterVal;
                            const percentChange = beforeVal > 0 ? ((afterValForDisplay - beforeVal) / beforeVal * 100) : 0;

                            // --- Serving Scenario calculations ---
                            const baseWeightLost = totalWeight - (netWeight || totalWeight);
                            const afterAmountBase = nutrient.id === 'water_g' ? Math.max(0, (nutrientsSummary[nutrient.id] || 0) - baseWeightLost) : (nutrientsSummary[nutrient.id] || 0);

                            const servingIngredientsNutrientRaw = selectedIngredients
                              .filter(ing => ing.isServingScenario)
                              .reduce((sum, ing) => {
                                const n = ing.nutrients.find(nu => nu.code === nutrient.id);
                                return sum + (n ? (n.value * ing.weight / 100) : 0);
                              }, 0);

                            const rawTotalServingScenario = afterAmountBase + servingIngredientsNutrientRaw;

                            const servingGrossWeight = (netWeight || totalWeight) + selectedIngredients
                              .filter(ing => ing.isServingScenario)
                              .reduce((sum, ing) => sum + ing.weight, 0);

                            const servingFinalNetWeight = servingNetWeight !== undefined ? servingNetWeight : servingGrossWeight;
                            const servingWeightLost = Math.max(0, servingGrossWeight - servingFinalNetWeight);

                            const finalTotalServingScenario = nutrient.id === 'water_g' ? Math.max(0, rawTotalServingScenario - servingWeightLost) : rawTotalServingScenario;

                            const servingBefore100g = servingGrossWeight > 0 ? (rawTotalServingScenario * 100 / servingGrossWeight) : 0;
                            const servingAfter100gCalculated = servingFinalNetWeight > 0 ? (finalTotalServingScenario * 100 / servingFinalNetWeight) : 0;
                            const servingAfter100gDisplay = getServingScenarioValuePer100g(nutrient.id);

                            const servingPercentChange = servingBefore100g > 0 ? ((servingAfter100gDisplay - servingBefore100g) / servingBefore100g * 100) : 0;

                            let servingFormulatedEnergy_100g = 0;
                            if (nutrient.id === 'energy_kcal') {
                              const getServingScenarioDisplay100g = (nutId: string) => {
                                return getServingScenarioValuePer100g(nutId);
                              };

                              const servingProtein_100g = getServingScenarioDisplay100g('protein_g');
                              const servingFat_100g = getServingScenarioDisplay100g('fat_g');
                              const servingCarbs_100g = getServingScenarioDisplay100g('carbs_g');
                              const servingFiber_100g = getServingScenarioDisplay100g('fiber_g');
                              const servingAlcohol_100g = getServingScenarioDisplay100g('alcohol_g');
                              const servingPolyols_100g = getServingScenarioDisplay100g('sugar_alcohols_g');

                              servingFormulatedEnergy_100g = (servingProtein_100g * 4) + 
                                (Math.max(0, servingCarbs_100g - servingPolyols_100g) * 4) + 
                                (servingFat_100g * 9) + 
                                (servingPolyols_100g * 2.4) + 
                                (servingAlcohol_100g * 7) + 
                                (servingFiber_100g * 2);
                            }

                            return (
                              <div key={nutrient.id} className="bg-white rounded-2xl border border-emerald-100 shadow-sm overflow-visible flex flex-col relative z-10 hover:z-20">
                                {/* Header */}
                                <div className="bg-emerald-50/50 px-3 py-2 border-b border-emerald-100 flex items-center justify-between">
                                  <p className="text-[11px] font-black text-emerald-800 uppercase tracking-wider">{nutrient.labelHe}</p>
                                  <div className="relative group/tooltip">
                                    <button
                                      onClick={() => setShowCalculationDetails({
                                        nutrientId: nutrient.id,
                                        label: (nutrient as any).labelHe,
                                        unit: (nutrient as any).unitHe,
                                        type: 'base'
                                      })}
                                      className="text-emerald-600 hover:text-emerald-800 transition-all active:scale-90 p-1 rounded-md hover:bg-emerald-100/50"
                                    >
                                      <Eye className="w-4 h-4" />
                                    </button>
                                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover/tooltip:block bg-stone-900 text-white text-[10px] px-2 py-1.5 rounded-lg whitespace-nowrap z-[100] shadow-xl pointer-events-none font-bold">
                                      צפה בפירוט חישוב
                                      <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-stone-900"></div>
                                    </div>
                                  </div>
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
                                          <span className={`text-sm font-black ${useLabValues[nutrient.id] ? 'text-indigo-650 bg-indigo-50 border border-indigo-100 px-1.5 py-0.5 rounded-md' : 'text-emerald-700'}`}>
                                            {formatNutrientValue(afterValForDisplay)}
                                          </span>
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

                                  {/* labValues section */}
                                  <div className="pt-2 border-t border-stone-100 mt-2 bg-slate-50/50 p-2 rounded-xl border border-slate-100">
                                    <div className="flex items-center justify-between">
                                      <label className="flex items-center gap-1.5 cursor-pointer group text-[10px] text-indigo-950 font-bold select-none">
                                        <input
                                          type="checkbox"
                                          checked={useLabValues[nutrient.id] || false}
                                          onChange={(e) => {
                                            const checked = e.target.checked;
                                            setUseLabValues(prev => ({
                                              ...prev,
                                              [nutrient.id]: checked
                                            }));
                                            if (checked && labValues[nutrient.id] === undefined) {
                                              setLabValues(prev => ({
                                                ...prev,
                                                [nutrient.id]: Number(afterVal.toFixed(2))
                                              }));
                                            }
                                          }}
                                          className="w-3.5 h-3.5 rounded text-indigo-600 border-stone-300 focus:ring-indigo-500 cursor-pointer"
                                        />
                                        <span>הזן ערך מעבדה</span>
                                      </label>
                                      {useLabValues[nutrient.id] && (
                                        <span className="text-[9px] text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded-md font-extrabold shrink-0">
                                          פעיל
                                        </span>
                                      )}
                                    </div>

                                    {useLabValues[nutrient.id] && (
                                      <div className="mt-2 flex items-center gap-1.5">
                                        <input
                                          type="number"
                                          step="any"
                                          min="0"
                                          value={labValues[nutrient.id] !== undefined ? labValues[nutrient.id] : ''}
                                          onChange={(e) => {
                                            const val = e.target.value === '' ? 0 : Number(e.target.value);
                                            setLabValues(prev => ({
                                              ...prev,
                                              [nutrient.id]: val
                                            }));
                                          }}
                                          className="w-full px-2 py-1 text-xs bg-white border border-indigo-200 rounded-lg text-center font-black text-indigo-900 outline-none focus:ring-2 focus:ring-indigo-500"
                                          placeholder={formatNutrientValue(afterVal)}
                                        />
                                        <span className="text-[10px] font-bold text-stone-500 shrink-0">{nutrient.unitHe}</span>
                                      </div>
                                    )}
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
                                              {Math.round(energyValues.formulated)} (מחושב)
                                            </span>
                                          </div>
                                        </div>
                                        <div className="flex flex-col items-end">
                                          <span className="text-[8px] opacity-60 font-black text-emerald-600 mb-0.5">קק"ל ל-100ג</span>
                                        </div>
                                      </div>
                                    </div>
                                  )}

                                  {/* --- Serving Scenario extra tag/section --- */}
                                  {hasServingScenarioIngredients && (
                                    <div className="pt-3 border-t-2 border-dashed border-amber-200 mt-3 space-y-3 bg-amber-50/30 p-2.5 rounded-xl border border-amber-200/50">
                                      <div className="flex items-center justify-between">
                                        <span className="text-[9.5px] px-1.5 py-0.5 bg-amber-100 text-amber-800 font-extrabold rounded">
                                          תרחיש מנה
                                        </span>
                                        <div className="relative group/tooltip">
                                          <button
                                            onClick={() => setShowCalculationDetails({
                                              nutrientId: nutrient.id,
                                              label: (nutrient as any).labelHe,
                                              unit: (nutrient as any).unitHe,
                                              type: 'serving'
                                            })}
                                            className="text-amber-600 hover:text-amber-800 transition-all active:scale-90 p-1 rounded-md hover:bg-amber-100/50"
                                          >
                                            <Eye className="w-4 h-4" />
                                          </button>
                                          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover/tooltip:block bg-stone-900 text-white text-[10px] px-2 py-1.5 rounded-lg whitespace-nowrap z-[100] shadow-xl pointer-events-none font-bold">
                                            צפה בפירוט חישוב תרחיש מנה
                                            <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-stone-900"></div>
                                          </div>
                                        </div>
                                      </div>

                                      <div>
                                        <p className="text-[9px] text-amber-800 font-bold uppercase">סה"כ למתכון כולל רכיבי תרחיש</p>
                                        <p className="text-sm font-black text-amber-950">
                                          {formatNutrientValue(finalTotalServingScenario)}
                                          <span className="text-[10px] font-normal mr-1">{nutrient.unitHe}</span>
                                        </p>
                                      </div>

                                      <div className="pt-2 border-t border-amber-100">
                                        <p className="text-[9px] text-amber-800 font-bold uppercase mb-1">ריכוז ל-100 גרם (לפני ואחרי תרחיש)</p>
                                        <div className="flex items-center justify-between">
                                          <div className="space-y-1">
                                            <div className="flex items-center gap-1.5">
                                              <span className="w-1.5 h-1.5 rounded-full bg-stone-300"></span>
                                              <span className="text-[10px] text-stone-400 line-through">{formatNutrientValue(servingBefore100g)}</span>
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                                              <span className={`text-sm font-black ${useServingLabValues[nutrient.id] ? 'text-indigo-650 bg-indigo-50 border border-indigo-100 px-1.5 py-0.5 rounded-md' : 'text-amber-800'}`}>
                                                {formatNutrientValue(servingAfter100gDisplay)}
                                              </span>
                                            </div>
                                          </div>

                                          {Math.abs(servingPercentChange) > 0.1 && (
                                            <div className={`text-[10px] font-black px-2 py-1 rounded-lg border ${
                                              servingPercentChange > 0 
                                                ? 'text-orange-600 bg-orange-50 border-orange-100' 
                                                : 'text-blue-600 bg-blue-50 border-blue-105'
                                            }`}>
                                              {servingPercentChange > 0 ? '↑' : '↓'} {Math.abs(servingPercentChange).toFixed(0)}%
                                            </div>
                                          )}
                                        </div>
                                      </div>

                                      <div className="pt-2 border-t border-amber-150/50 mt-2 bg-indigo-50/10 p-2 rounded-lg border border-indigo-100/40">
                                        <div className="flex items-center justify-between">
                                          <label className="flex items-center gap-1.5 cursor-pointer group text-[10px] text-indigo-950 font-bold select-none">
                                            <input
                                              type="checkbox"
                                              checked={useServingLabValues[nutrient.id] || false}
                                              onChange={(e) => {
                                                const checked = e.target.checked;
                                                setUseServingLabValues(prev => ({
                                                  ...prev,
                                                  [nutrient.id]: checked
                                                }));
                                                if (checked && servingLabValues[nutrient.id] === undefined) {
                                                  setServingLabValues(prev => ({
                                                    ...prev,
                                                    [nutrient.id]: Number(servingAfter100gCalculated.toFixed(2))
                                                  }));
                                                }
                                              }}
                                              className="w-3.5 h-3.5 rounded text-indigo-600 border-stone-300 focus:ring-indigo-500 cursor-pointer"
                                            />
                                            <span>ערך מעבדה לתרחיש</span>
                                          </label>
                                          {useServingLabValues[nutrient.id] && (
                                            <span className="text-[8.5px] text-indigo-750 bg-indigo-50 px-1.5 py-0.5 rounded-md font-extrabold shrink-0">
                                              פעיל
                                            </span>
                                          )}
                                        </div>

                                        {useServingLabValues[nutrient.id] && (
                                          <div className="mt-2 flex items-center gap-1.5">
                                            <input
                                              type="number"
                                              step="any"
                                              min="0"
                                              value={servingLabValues[nutrient.id] !== undefined ? servingLabValues[nutrient.id] : ''}
                                              onChange={(e) => {
                                                const val = e.target.value === '' ? 0 : Number(e.target.value);
                                                setServingLabValues(prev => ({
                                                  ...prev,
                                                  [nutrient.id]: val
                                                }));
                                              }}
                                              className="w-full px-2 py-1 text-xs bg-white border border-indigo-200 rounded-lg text-center font-black text-indigo-900 outline-none focus:ring-2 focus:ring-indigo-500"
                                              placeholder={formatNutrientValue(servingAfter100gCalculated)}
                                            />
                                            <span className="text-[10px] font-bold text-stone-500 shrink-0">{nutrient.unitHe}</span>
                                          </div>
                                        )}
                                      </div>

                                      {nutrient.id === 'energy_kcal' && (
                                        <div className="mt-2 p-2 bg-amber-100/40 rounded-lg border border-amber-200/60 flex flex-col gap-1 shadow-inner text-right">
                                          <p className="text-[9px] text-amber-800 font-bold uppercase border-b border-amber-200/50 pb-1 mb-1">
                                            אנרגיה מחושבת לתרחיש (נוסחה)
                                          </p>
                                          <div className="flex items-center justify-between">
                                            <div className="space-y-0.5 text-right">
                                              <div className="flex items-center gap-1.5 grayscale opacity-50">
                                                <span className="w-1.5 h-1.5 rounded-full bg-stone-300"></span>
                                                <span className="text-[9px] text-stone-500 line-through">
                                                  {Math.round((rawTotalServingScenario) * 100 / servingGrossWeight)}
                                                </span>
                                              </div>
                                              <div className="flex items-center gap-1.5">
                                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                                                <span className="text-xs font-black text-amber-910">
                                                  {Math.round(servingFormulatedEnergy_100g)} (מחושב)
                                                </span>
                                              </div>
                                            </div>
                                            <div className="flex flex-col items-end">
                                              <span className="text-[8px] opacity-70 font-black text-amber-800 mb-0.5">קק"ל ל-100ג</span>
                                            </div>
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                          </div>
                        </div>

                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Step Footer */}
                <div className={`p-6 border-t flex flex-col sm:flex-row items-center justify-between gap-4 transition-all duration-500 ${
                  activeStep === 'nutrients_summary' ? 'bg-emerald-50/10 border-emerald-100' : 'bg-stone-50/40 border-stone-100'
                }`}>
                  <span className="text-xs font-bold text-stone-500">סוף שלב 3: סיכום ערכים תזונתיים</span>
                  <button
                    type="button"
                    onClick={() => scrollToSection('serving_dilution')}
                    className="flex items-center gap-1.5 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-emerald-100 hover:-translate-y-0.5 cursor-pointer"
                  >
                    <span>המשך לשלב הבא: חישוב מנות ודילול</span>
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>
              </div>

            <div 
              id="output-section" 
              className={`rounded-[2.5rem] border-2 transition-all duration-500 overflow-hidden bg-white mb-10 ${
                activeStep === 'serving_dilution' 
                  ? 'border-emerald-500 shadow-[0_10px_30px_rgba(16,185,129,0.08)] ring-4 ring-emerald-500/10' 
                  : 'border-stone-200/80 shadow-md'
              }`}
            >
              {/* Step Header */}
              <div className={`p-6 border-b text-right flex items-center justify-between transition-all duration-500 ${
                activeStep === 'serving_dilution' ? 'bg-gradient-to-r from-emerald-50/50 via-emerald-50/30 to-emerald-50/10 border-emerald-100' : 'bg-stone-50/80 border-stone-100'
              }`}>
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-2xl flex items-center justify-center border font-bold transition-all duration-500 ${
                    activeStep === 'serving_dilution' ? 'bg-emerald-600 border-emerald-500 text-white shadow-md shadow-emerald-100' : 'bg-white border-stone-200 text-stone-600'
                  }`}>
                    4
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-widest text-stone-400 block text-right">שלב 4 מתוך 10</span>
                    <h3 className="text-base font-black text-stone-800 text-right">חישוב מנות ודילול תווית</h3>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-[10px] font-black px-3 py-1 rounded-full ${
                    activeStep === 'serving_dilution' ? 'bg-emerald-100 text-emerald-700 animate-pulse' : 'bg-stone-100 text-stone-500'
                  }`}>
                    {activeStep === 'serving_dilution' ? 'שלב פעיל' : 'מעבר לשלב'}
                  </span>
                </div>
              </div>

              <div className="p-6 md:p-8 space-y-6 text-right" dir="rtl">
                <ServingAndLabelDilution
                showServingOnLabel={showServingOnLabel}
                setShowServingOnLabel={setShowServingOnLabel}
                servingSizes={servingSizes}
                setServingSizes={setServingSizes}
                currentServingInput={currentServingInput}
                setCurrentServingInput={setCurrentServingInput}
                hasServingScenarioIngredients={hasServingScenarioIngredients}
                isLiquid={isLiquid}
                recipeDensity={recipeDensity}
                dashboardNutrients={dashboardNutrients}
                energyValues={energyValues}
                postDilutionSummary={postDilutionSummary}
                postDilutionNetWeight={postDilutionNetWeight}
                manuallySelectedNutrients={manuallySelectedNutrients}
                calorieCalculationMethod={calorieCalculationMethod}
                setCalorieCalculationMethod={setCalorieCalculationMethod}
                effectiveNutrients100g={effectiveNutrients100g}
                setShowCalculationDetails={setShowCalculationDetails}
                toggleLabelNutrient={toggleLabelNutrient}
                getServingScenarioValuePer100g={getServingScenarioValuePer100g}
                getServingScenarioStandardEnergy100g={getServingScenarioStandardEnergy100g}
                getServingScenarioFormulatedEnergy100g={getServingScenarioFormulatedEnergy100g}
                getMarkingReasonText={getMarkingReasonText}
                isNutrientMandatory={isNutrientMandatory}
                formatNutrientValue={formatNutrientValue}
                calculateSummaryCustomCaloriesPost={calculateSummaryCustomCaloriesPost}
              />
              </div>

              {/* Step Footer */}
              <div className={`p-6 border-t flex flex-col sm:flex-row items-center justify-between gap-4 transition-all duration-500 ${
                activeStep === 'serving_dilution' ? 'bg-emerald-50/10 border-emerald-100' : 'bg-stone-50/40 border-stone-100'
              }`}>
                <span className="text-xs font-bold text-stone-500">סוף שלב 4: חישוב מנות ודילול תווית</span>
                <button
                  type="button"
                  onClick={() => scrollToSection('allergens')}
                  className="flex items-center gap-1.5 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-emerald-100 hover:-translate-y-0.5 cursor-pointer"
                >
                  <span>המשך לשלב הבא: קביעת אלרגנים למתכון</span>
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            </div>
          </>) : null}

            {/* Nutritional Value Management (Formerly Allergens) Section */}
            <div 
              id="allergens-section" 
              className={`rounded-[2.5rem] border-2 transition-all duration-500 overflow-hidden bg-white mb-10 ${
                activeStep === 'allergens' 
                  ? 'border-emerald-500 shadow-[0_10px_30px_rgba(16,185,129,0.08)] ring-4 ring-emerald-500/10' 
                  : 'border-stone-200/80 shadow-md'
              }`}
            >
              {/* Step Header */}
              <div className={`p-6 border-b text-right flex items-center justify-between transition-all duration-500 ${
                activeStep === 'allergens' ? 'bg-gradient-to-r from-emerald-50/50 via-emerald-50/30 to-emerald-50/10 border-emerald-100' : 'bg-stone-50/80 border-stone-100'
              }`}>
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-2xl flex items-center justify-center border font-bold transition-all duration-500 ${
                    activeStep === 'allergens' ? 'bg-emerald-600 border-emerald-500 text-white shadow-md shadow-emerald-100' : 'bg-white border-stone-200 text-stone-600'
                  }`}>
                    5
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-widest text-stone-400 block text-right">שלב 5 מתוך 10</span>
                    <h3 className="text-base font-black text-stone-800 text-right">קביעת רשימת אלרגניים למתכון</h3>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-[10px] font-black px-3 py-1 rounded-full ${
                    activeStep === 'allergens' ? 'bg-emerald-100 text-emerald-700 animate-pulse' : 'bg-stone-100 text-stone-500'
                  }`}>
                    {activeStep === 'allergens' ? 'שלב פעיל' : 'מעבר לשלב'}
                  </span>
                </div>
              </div>

              <div className="p-6 md:p-8 space-y-6 text-right" dir="rtl">
                <button 
                  onClick={() => setShowAllergensSection(!showAllergensSection)}
                  className="w-full flex items-center justify-between mb-2 p-4 bg-stone-50/50 hover:bg-stone-50 rounded-2xl border border-stone-100 transition-colors group"
                >
                  <div className="flex items-center gap-3 text-right">
                    <div className="w-10 h-10 bg-red-50 text-red-600 rounded-2xl flex items-center justify-center border border-red-100 shrink-0">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                    <h3 className="text-lg font-black text-stone-900">קביעת רשימת אלרגניים למתכון</h3>
                    <span className="text-[10px] font-black bg-red-100 text-red-700 px-3 py-1 rounded-full whitespace-nowrap leading-tight">רגולציה - סימון מזון</span>
                  </div>
                  <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl text-stone-500 group-hover:text-stone-900 border border-stone-200/50 transition-colors">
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
                    <div className="flex flex-col gap-4 p-4 bg-white/50 rounded-2xl border border-stone-100">
                      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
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
                          <button
                            type="button"
                            onClick={() => setShowAllergenRules(!showAllergenRules)}
                            className={`p-2 rounded-xl border transition-all ${
                              showAllergenRules 
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                                : 'text-stone-400 hover:text-stone-600 border-stone-200 bg-white hover:bg-stone-50'
                            }`}
                            title="הסבר על כללי המלצת ה-AI לזיהוי אלרגנים"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <AnimatePresence>
                        {showAllergenRules && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="overflow-hidden"
                          >
                            <div className="bg-emerald-50/40 border border-emerald-100/60 p-4 rounded-2xl text-right">
                              <h6 className="text-[11px] font-black text-emerald-800 mb-2 flex items-center gap-1.5">
                                <Eye className="w-3.5 h-3.5" />
                                שלבי הניתוח המפורטים של ה-AI לקביעת רשימת אלרגנים במתכון:
                              </h6>
                              <ul className="text-[10px] text-emerald-700/90 leading-relaxed font-semibold list-decimal list-inside space-y-2">
                                <li>
                                  <strong className="text-emerald-900">סריקה וזיהוי לקסיקלי רב-לשוני של 14 האלרגנים המרכזיים:</strong> מריץ הצלבה של שמות רכיבי המקור (בעברית ובאנגלית) מול הצהרות האלרגנים הנדרשות לפי תקנות בריאות הציבור ונספח Annex II האירופי.
                                </li>
                                <li>
                                  <strong className="text-emerald-950">זיהוי אלרגנים נסתרים ברכיבים מורכבים (Sub-ingredients):</strong> סורק תתי-רכיבים לזיהוי רכיבים סמויים או מופקים (כגון "עמילן מעובד" שעשוי להחביא גלוטן, "לציטין" ממקור סויה, או "קזאין" ממקור חלבי).
                                </li>
                                <li>
                                  <strong className="text-emerald-900">סיווג בין אלרגן ודאי ("מכיל") לחשש זיהום משני ("עלול להכיל"):</strong> מעריך את קווי הייצור והצהרות הספקים שיועלו במערכת על מנת להבחין בין נוכחות מכוונת לבין חשש ריאלי לקרוס-קונטמינציה במפעל.
                                </li>
                                <li>
                                  <strong className="text-emerald-900">אנליזת פטורים רגולטוריים:</strong> מוודא פטורים מסימון לאלרגנים מסוימים שעברו עיבוד ואינטנסיביות (כמו שילוב שמן סויה מזוכך לחלוטין או סירופי גלוקוז מבוססי חיטה המותרים ללא הצהרת אלרגן).
                                </li>
                              </ul>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {allergenAiMessage && (
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="p-4 bg-amber-50/85 border border-amber-200 text-amber-900 rounded-2xl flex items-start gap-3 shadow-sm text-right"
                      >
                        <Sparkles className="w-5 h-5 text-amber-600 shrink-0 mt-0.5 animate-pulse" />
                        <div className="flex-1 space-y-1">
                          <p className="text-xs font-black">תוצאת ניתוח ה-AI</p>
                          <p className="text-[11px] text-amber-800 font-bold leading-relaxed">{allergenAiMessage}</p>
                        </div>
                        <button 
                          onClick={() => setAllergenAiMessage(null)} 
                          className="text-amber-500 hover:text-amber-800 transition-colors p-1 shrink-0"
                          type="button"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </motion.div>
                    )}

                    {allergenScannerNotice && (
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="p-4 bg-emerald-50/90 border border-emerald-200 text-emerald-900 rounded-2xl flex items-start gap-3 shadow-sm text-right"
                      >
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5 animate-bounce" />
                        <div className="flex-1 space-y-1">
                          <p className="text-xs font-black">סריקת רכיבים אוטומטית (רכיב חדש שנוסף: {allergenScannerNotice.ingredientName})</p>
                          <p className="text-[11px] text-emerald-800 font-bold leading-relaxed">
                            המערכת זיהתה והציעה הצהרות אלרגנים מבוססות Annex II ומאגר המזון:
                          </p>
                          <div className="flex flex-wrap gap-1.5 mt-1.5">
                            {allergenScannerNotice.detectedAllergens.map((det, i) => (
                              <span key={`notice-det-${det.name}`} className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-emerald-150 text-[10px] font-bold rounded-lg text-emerald-700 font-sans" title={det.reason}>
                                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full" />
                                <strong>{det.name}</strong> ({det.reason})
                              </span>
                            ))}
                          </div>
                        </div>
                        <button 
                          onClick={() => setAllergenScannerNotice(null)} 
                          className="text-emerald-500 hover:text-emerald-800 transition-colors p-1 shrink-0"
                          type="button"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </motion.div>
                    )}

                    {/* Active dynamic scanner status summary card */}
                    <div className="bg-gradient-to-r from-emerald-50/40 to-blue-50/40 p-3 px-4 rounded-2xl border border-emerald-100/60 flex flex-col md:flex-row items-center justify-between gap-4">
                      <div className="flex items-center gap-2.5 text-right font-sans">
                        <div className="w-7 h-7 rounded-lg bg-emerald-500/10 flex items-center justify-center shrink-0 border border-emerald-200">
                          <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                        </div>
                        <div>
                          <h4 className="text-xs font-black text-stone-900">
                            סורק אלרגנים אוטומטי אקטיבי (רגולציית Annex II)
                          </h4>
                        </div>
                      </div>
                      
                      {(() => {
                        const detectedList: string[] = [];
                        Object.keys(allergenUsage).forEach(id => {
                          const usage = allergenUsage[id];
                          if (usage.contains.size > 0 || usage.mayContain.size > 0) {
                            const name = expandedAllergens.find(a => a.id === id)?.name_he || id;
                            detectedList.push(name);
                          }
                        });
                        
                        return (
                          <div className="shrink-0 w-full md:w-auto flex md:justify-end font-sans">
                            {detectedList.length > 0 ? (
                              <div className="text-right flex items-center gap-2">
                                <span className="text-[10.5px] font-black text-rose-500">זוהו ברכיבי המתכון ({detectedList.length}):</span>
                                <div className="flex flex-wrap gap-1 md:justify-end">
                                  {detectedList.map((name, i) => (
                                    <span key={`detected-pill-${name}`} className="px-1.5 py-0.5 bg-rose-50 border border-rose-100 text-rose-800 text-[10px] font-extrabold rounded-md">
                                      {name}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            ) : (
                              <span className="text-[10px] font-extrabold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-150">
                                ✓ טרם זוהו אלרגנים ברכיבים
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </div>



                    {/* Workspace Allergen Selection & Loading Picker */}
                    {(() => {
                      try {
                        const savedWorkspaces = localStorage.getItem('saas_workspaces');
                        const activeWsId = localStorage.getItem('saas_active_workspace_id') || 'ws-1';
                        
                        // Seed data for rendering if user hasn't opened settings yet. This ensures absolute seamless operation out-of-the-box!
                        const DEFAULT_SEED_WORKSPACES = [
                          {
                            id: 'ws-1',
                            name: 'סביבת ייצור אומנותית (שוקולד וחלב)',
                            riskSources: [
                              { id: 'rs-1-1', type: 'production_env', description: 'סביבת ייצור משותפת - קו חלבי', allergenIds: ['7', '8'] },
                              { id: 'rs-1-2', type: 'supplier', description: 'ספק חיצוני ללציטין סויה', allergenIds: ['6'] }
                            ]
                          },
                          {
                            id: 'ws-2',
                            name: 'קו מאפים ב\' (ללא גלוטן)',
                            riskSources: [
                              { id: 'rs-2-1', type: 'production_line', description: 'תנור שומשום קהה', allergenIds: ['11'] }
                            ]
                          }
                        ];

                        const workspacesList = savedWorkspaces ? JSON.parse(savedWorkspaces) : DEFAULT_SEED_WORKSPACES;
                        
                        if (Array.isArray(workspacesList) && workspacesList.length > 0) {
                          // Force active workspace from settings only, without a select dropdown to avoid choosing non-active ones
                          const activeWs = workspacesList.find((w: any) => w.id === activeWsId) || workspacesList[0];
                          
                          return (
                            <div className="bg-indigo-50/40 p-4 rounded-2xl border border-indigo-100 flex flex-col sm:flex-row items-center justify-between gap-4 text-right">
                              <div className="space-y-0.5">
                                <h4 className="text-xs font-black text-indigo-950 flex items-center gap-1.5 font-sans">
                                  <Layers className="w-3.5 h-3.5 text-indigo-600" />
                                  טעינת אלרגנים מסוג “עלול להכיל” מסביבת העבודה הפעילה
                                </h4>
                                <p className="text-[10px] text-indigo-700/80 font-bold leading-relaxed font-sans">
                                  סביבה פעילה נוכחית: <strong className="text-indigo-950">{activeWs.name}</strong> (ניתן לשינוי תחת דף ההגדרות).
                                </p>
                              </div>
                              <div className="flex gap-2 w-full sm:w-auto shrink-0 justify-end">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (activeWs && activeWs.riskSources) {
                                      const uniqueIds = new Set<string>();
                                      activeWs.riskSources.forEach((rs: any) => {
                                        if (rs.allergenIds && Array.isArray(rs.allergenIds)) {
                                          rs.allergenIds.forEach((id: string) => uniqueIds.add(id));
                                        }
                                      });
                                      
                                      const finalIds: string[] = [];
                                      const blockedNames: string[] = [];
                                      Array.from(uniqueIds).forEach((id) => {
                                        const hasContains = containsAllergens.includes(id) || (allergenUsage[id]?.contains?.size > 0);
                                        if (hasContains) {
                                          const name = expandedAllergens.find((a: any) => a.id === id)?.name_he || id;
                                          blockedNames.push(name);
                                        } else {
                                          finalIds.push(id);
                                        }
                                      });
                                      
                                      setMayContainAllergens(finalIds);
                                      if (blockedNames.length > 0) {
                                        alert(`האלרגנים הבאים הושמטו מרשימת "עלול להכיל" מכיוון שהם כבר קיימים ב"מכיל" (על ידי רכיבים או בחירה ידנית):\n${blockedNames.join(', ')}`);
                                      }
                                    }
                                  }}
                                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-bold rounded-xl transition-all shadow-xs shrink-0 font-sans"
                                >
                                  טען אלרגנים מסביבה פעילה
                                </button>
                              </div>
                            </div>
                          );
                        }
                      } catch (e) {
                        console.error('Error rendering workspace allergen picker:', e);
                      }
                      return null;
                    })()}

                    <div className="space-y-6 pt-2">
                      {/* Selected Allergens Summary Tags */}
                      {(containsAllergens.length > 0 || mayContainAllergens.length > 0) && (
                        <div className="bg-white p-4 rounded-xl border border-stone-150 space-y-3">
                          <p className="text-xs font-bold text-stone-500">אלרגנים שנבחרו במתכון (לחיצה להסרה מהירה):</p>
                          <div className="flex flex-wrap gap-2">
                            {/* Contains first */}
                            {expandedAllergens
                              .filter(a => containsAllergens.includes(a.id!))
                              .map(allergen => (
                                <button
                                  key={`summary-contains-${allergen.id}`}
                                  onClick={() => {
                                    setContainsAllergens(prev => prev.filter(id => id !== allergen.id));
                                    setManuallySelectedAllergens(prev => {
                                      const n = new Set(prev);
                                      n.add(allergen.id!);
                                      return n;
                                    });
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-900 border border-red-200 rounded-full text-xs font-semibold transition-all group cursor-pointer"
                                  title="מכיל"
                                >
                                  <span className="w-1.5 h-1.5 bg-red-500 rounded-full" />
                                  <span className="font-bold">מכיל:</span> {allergen.name_he}
                                  {(() => {
                                    const chokingStatus = checkIfAllergenExemptFromChoking(allergen.id!, allergen.name_he);
                                    if (chokingStatus.isProne && chokingStatus.isExempt) {
                                      return (
                                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9px] font-black mr-1 border border-emerald-200 shadow-2xs shrink-0">
                                          ללא סכנת חנק (קמח/טחון)
                                        </span>
                                      );
                                    }
                                    return null;
                                  })()}
                                  {(() => {
                                    const details = getAllergenDetectionDetails(allergen.id!);
                                    if (details && details.ingredients.length > 0) {
                                      return (
                                        <span className="text-[10px] opacity-80 font-normal scale-95 border-r border-red-300 pr-1.5 mr-1.5">
                                          ({details.ingredients.join(', ')})
                                        </span>
                                      );
                                    }
                                    return null;
                                  })()}
                                  <X className="w-3 h-3 ml-0.5 text-red-400 group-hover:text-red-700 transition-colors" />
                                </button>
                              ))}
                            {/* May contain second */}
                            {expandedAllergens
                              .filter(a => mayContainAllergens.includes(a.id!))
                              .map(allergen => (
                                <button
                                  key={`summary-maycontain-${allergen.id}`}
                                  onClick={() => {
                                    setMayContainAllergens(prev => prev.filter(id => id !== allergen.id));
                                    setManuallySelectedAllergens(prev => {
                                      const n = new Set(prev);
                                      n.add(allergen.id!);
                                      return n;
                                    });
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-full text-xs font-semibold transition-all group cursor-pointer"
                                  title="עלול להכיל"
                                >
                                  <span className="w-1.5 h-1.5 bg-amber-500 rounded-full" />
                                  <span className="font-bold">עלול להכיל:</span> {allergen.name_he}
                                  {(() => {
                                    const chokingStatus = checkIfAllergenExemptFromChoking(allergen.id!, allergen.name_he);
                                    if (chokingStatus.isProne && chokingStatus.isExempt) {
                                      return (
                                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9px] font-black mr-1 border border-emerald-200 shadow-2xs shrink-0">
                                          ללא סכנת חנק (קמח/טחון)
                                        </span>
                                      );
                                    }
                                    return null;
                                  })()}
                                  {(() => {
                                    const details = getAllergenDetectionDetails(allergen.id!);
                                    if (details && details.ingredients.length > 0) {
                                      return (
                                        <span className="text-[10px] opacity-80 font-normal scale-95 border-r border-amber-300 pr-1.5 mr-1.5">
                                          ({details.ingredients.join(', ')})
                                        </span>
                                      );
                                    }
                                    return null;
                                  })()}
                                  <X className="w-3 h-3 ml-0.5 text-amber-500 group-hover:text-amber-800 transition-colors" />
                                </button>
                              ))}
                          </div>
                        </div>
                      )}

                      {/* Search and Guidance Controls */}
                      <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-stone-100/50 p-4 rounded-xl border border-stone-200">
                        <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
                          <div className="relative w-full sm:w-64">
                            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                            <input
                              type="text"
                              placeholder="חפש אלרגן ברשימה..."
                              value={allergenSearchQuery}
                              onChange={(e) => setAllergenSearchQuery(e.target.value)}
                              className="w-full pr-10 pl-4 py-2 bg-white border border-stone-200 rounded-xl text-xs font-bold text-stone-800 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-right"
                            />
                            {allergenSearchQuery && (
                              <button
                                type="button"
                                onClick={() => setAllergenSearchQuery('')}
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 transition-colors"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>

                          {/* View Toggle Buttons */}
                          <div className="flex bg-stone-200/60 p-1 rounded-xl border border-stone-300 w-full sm:w-auto shrink-0 justify-center">
                            <button
                              type="button"
                              onClick={() => setAllergenViewMode('grid')}
                              className={`flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                allergenViewMode === 'grid'
                                  ? 'bg-white text-stone-900 shadow-sm'
                                  : 'text-stone-500 hover:text-stone-700'
                              }`}
                            >
                              <LayoutGrid className="w-3.5 h-3.5" />
                              <span>תצוגת כרטיסיות</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setAllergenViewMode('table')}
                              className={`flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                allergenViewMode === 'table'
                                  ? 'bg-white text-stone-900 shadow-sm'
                                  : 'text-stone-500 hover:text-stone-700'
                              }`}
                            >
                              <List className="w-3.5 h-3.5" />
                              <span>תצוגת רשימה</span>
                            </button>
                          </div>
                        </div>

                        {/* Visual Legend */}
                        <div className="flex flex-wrap gap-4 items-center justify-center md:justify-end text-[10px] font-black text-stone-600">
                          <span className="flex items-center gap-1.5">
                            <span className="w-3 h-3 rounded bg-red-500 animate-pulse" />
                            מכיל (סימון חובה)
                          </span>
                          <span className="flex items-center gap-1.5">
                            <span className="w-3 h-3 rounded bg-amber-500" />
                            עלול להכיל (סביבה/ספק)
                          </span>
                          <span className="flex items-center gap-1.5">
                            <span className="w-3 h-3 rounded bg-emerald-500" />
                            המלצת AI ✨
                          </span>
                          <span className="flex items-center gap-1.5">
                            <span className="w-3 h-3 rounded bg-blue-500" />
                            סומן ידנית 👤
                          </span>
                        </div>
                      </div>

                      {/* Unified Interactive Area */}
                      {allergenViewMode === 'grid' ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5">
                          {expandedAllergens
                            .filter(allergen => {
                              if (!allergenSearchQuery) return true;
                              const query = allergenSearchQuery.toLowerCase();
                              return (
                                allergen.name_he.toLowerCase().includes(query) ||
                                allergen.name_en.toLowerCase().includes(query)
                              );
                            })
                            .sort((a, b) => {
                              const aContains = containsAllergens.includes(a.id!);
                              const aMayContain = mayContainAllergens.includes(a.id!);
                              const bContains = containsAllergens.includes(b.id!);
                              const bMayContain = mayContainAllergens.includes(b.id!);
                              const aScore = aContains ? 0 : aMayContain ? 1 : 2;
                              const bScore = bContains ? 0 : bMayContain ? 1 : 2;
                              if (aScore !== bScore) return aScore - bScore;
                              return expandedAllergens.indexOf(a) - expandedAllergens.indexOf(b);
                            })
                            .map((allergen, index) => {
                              const isContains = containsAllergens.includes(allergen.id!);
                              const isMayContain = mayContainAllergens.includes(allergen.id!);
                              const isSelected = isContains || isMayContain;

                              const usageContains = allergenUsage[allergen.id!]?.contains;
                              const usageMayContain = allergenUsage[allergen.id!]?.mayContain;
                              const countContains = usageContains?.size || 0;
                              const countMayContain = usageMayContain?.size || 0;

                              const aiSuggestion = aiSuggestions[allergen.id!];
                              const isAiRecommended = !!aiSuggestion;
                              const isManual = manuallySelectedAllergens.has(allergen.id!);

                              // Styling properties based on active state
                              let cardBorderColor = 'border-stone-200';
                              let cardBgColor = 'bg-stone-50/50';

                              if (isContains) {
                                cardBorderColor = 'border-red-300 shadow-sm shadow-red-50';
                                cardBgColor = 'bg-red-50/30';
                              } else if (isMayContain) {
                                cardBorderColor = 'border-amber-300 shadow-sm shadow-amber-50';
                                cardBgColor = 'bg-amber-50/30';
                              } else if (isAiRecommended) {
                                cardBorderColor = 'border-emerald-200 border-dashed';
                                cardBgColor = 'bg-emerald-50/10';
                              }

                              return (
                                <motion.div
                                  layout="position"
                                  key={`allergen-tag-card-${allergen.id || allergen.name_he}`}
                                  onClick={() => {
                                    // Cycle state: None -> Contains -> May Contain -> None
                                    if (!isContains && !isMayContain) {
                                      // Transition to Contains
                                      setContainsAllergens(prev => [...prev, allergen.id!]);
                                      setMayContainAllergens(prev => prev.filter(id => id !== allergen.id));
                                    } else if (isContains) {
                                      // Transition to May Contain
                                      const autoContains = allergenUsage[allergen.id!]?.contains?.size > 0;
                                      if (autoContains) {
                                        alert(`האלרגן "${allergen.name_he}" כבר קיים במכיל (דרך הרכיבים), ולכן לא ניתן לסמן אותו גם בעלול להכיל.`);
                                        return;
                                      }
                                      setContainsAllergens(prev => prev.filter(id => id !== allergen.id));
                                      setMayContainAllergens(prev => [...prev, allergen.id!]);
                                    } else {
                                      // Transition to None
                                      setContainsAllergens(prev => prev.filter(id => id !== allergen.id));
                                      setMayContainAllergens(prev => prev.filter(id => id !== allergen.id));
                                    }
                                    setManuallySelectedAllergens(prev => {
                                      const n = new Set(prev);
                                      n.add(allergen.id!);
                                      return n;
                                    });
                                  }}
                                  className={`flex flex-col justify-between p-3.5 rounded-2xl border-2 transition-all cursor-pointer hover:border-stone-400 hover:scale-[1.015] active:scale-[0.99] ${cardBorderColor} ${cardBgColor}`}
                                >
                                  <div>
                                    {/* Allergen Label metadata */}
                                    <div className="flex items-center justify-between mb-1.5">
                                      <div className="flex items-center gap-1">
                                        {isAiRecommended && (
                                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-black text-emerald-800 bg-emerald-50 animate-pulse border border-emerald-150">
                                            <Sparkles className="w-2.5 h-2.5 text-emerald-500" />
                                            AI מציע
                                          </span>
                                        )}
                                        {(countContains > 0 || countMayContain > 0) && (
                                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-black text-blue-800 bg-blue-50 border border-blue-150">
                                            <Database className="w-2.5 h-2.5 text-blue-500" />
                                            ברכיבים
                                          </span>
                                        )}
                                        {isManual && isSelected && (
                                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-black text-indigo-805 bg-indigo-50 border border-indigo-150">
                                            👤 ידני
                                          </span>
                                        )}
                                      </div>
                                      <span className="text-[10px] text-stone-400 font-extrabold font-mono uppercase tracking-tight">{allergen.eu_ref_code}</span>
                                    </div>

                                    {/* Allergen Name */}
                                    <div className="space-y-0.5 mb-3.5 text-right w-full">
                                      <h5 className={`text-[13.5px] font-black transition-colors ${isContains ? 'text-red-800' : isMayContain ? 'text-amber-800' : 'text-stone-700'}`}>
                                        {allergen.name_he}
                                      </h5>
                                      <p className="text-[11px] text-stone-400 leading-none font-bold uppercase truncate max-w-[150px]">{allergen.name_en}</p>
                                      {(() => {
                                        const chokingStatus = checkIfAllergenExemptFromChoking(allergen.id!, allergen.name_he);
                                        if (chokingStatus.isProne && chokingStatus.isExempt) {
                                          return (
                                            <div className="mt-1">
                                              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-black rounded-lg">
                                                🛡️ ללא סכנת חנק (קמח/טחון)
                                              </span>
                                            </div>
                                          );
                                        }
                                        return null;
                                      })()}
                                      {(() => {
                                        const details = getAllergenDetectionDetails(allergen.id!);
                                        if (details) {
                                          return (
                                            <div className="mt-2 p-1.5 bg-rose-50/70 border border-rose-100 rounded-xl text-[10.5px] font-bold text-red-800 leading-normal text-right">
                                              <span className="flex items-center gap-1 font-black mb-0.5 text-[10.5px]">
                                                <AlertCircle className="w-2.5 h-2.5 text-red-500 shrink-0" />
                                                זיהוי אוטומטי (Annex II / מאגר):
                                              </span>
                                              <span className="text-[10px] text-red-700 font-semibold leading-relaxed block">
                                                {details.explanation}
                                              </span>
                                            </div>
                                          );
                                        }
                                        return null;
                                      })()}
                                    </div>
                                  </div>

                                  {/* Active Selection Quick Pills */}
                                  <div className="grid grid-cols-2 gap-1.5">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        let next = [...containsAllergens];
                                        if (isContains) {
                                          next = next.filter(id => id !== allergen.id);
                                        } else {
                                          next.push(allergen.id!);
                                          setMayContainAllergens(prev => prev.filter(id => id !== allergen.id));
                                        }
                                        setContainsAllergens(next);
                                        setManuallySelectedAllergens(prev => {
                                          const n = new Set(prev);
                                          n.add(allergen.id!);
                                          return n;
                                        });
                                      }}
                                      className={`px-3 py-2 rounded-xl text-[12px] font-black tracking-tight text-center transition-all ${
                                        isContains
                                          ? 'bg-red-600 text-white border border-red-600 shadow-sm'
                                          : 'bg-white text-stone-600 hover:text-red-700 hover:bg-red-50/50 border border-stone-200'
                                      }`}
                                    >
                                      מכיל
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        let next = [...mayContainAllergens];
                                        if (isMayContain) {
                                          next = next.filter(id => id !== allergen.id);
                                        } else {
                                          const hasContains = containsAllergens.includes(allergen.id!) || (allergenUsage[allergen.id!]?.contains?.size > 0);
                                          if (hasContains) {
                                            alert(`האלרגן "${allergen.name_he}" כבר קיים במכיל, ולכן לא ניתן לסמן אותו גם בעלול להכיל.`);
                                            return;
                                          }
                                          next.push(allergen.id!);
                                          setContainsAllergens(prev => prev.filter(id => id !== allergen.id));
                                        }
                                        setMayContainAllergens(next);
                                        setManuallySelectedAllergens(prev => {
                                          const n = new Set(prev);
                                          n.add(allergen.id!);
                                          return n;
                                        });
                                      }}
                                      className={`px-3 py-2 rounded-xl text-[12px] font-black tracking-tight text-center transition-all ${
                                        isMayContain
                                          ? 'bg-amber-500 text-white border border-amber-500 shadow-sm'
                                          : 'bg-white text-stone-600 hover:text-amber-700 hover:bg-amber-50/50 border border-stone-200'
                                      }`}
                                    >
                                      עלול להכיל
                                    </button>
                                  </div>
                                </motion.div>
                              );
                            })}
                        </div>
                      ) : (
                        /* Detailed List Table View */
                        <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm">
                          <div className="overflow-x-auto">
                            <table className="w-full text-right border-collapse text-[13px]">
                              <thead>
                                <tr className="bg-stone-50 border-b border-stone-250 text-stone-605 font-black text-xs">
                                  <th className="py-3 px-4 text-right">שם אלרגן</th>
                                  <th className="py-3 px-4 text-right">זיהוי ואנליזת רכיבים</th>
                                  <th className="py-3 px-4 text-center w-72">בחירת רמת סימון באריזה</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-stone-150">
                                {expandedAllergens
                                  .filter(allergen => {
                                    if (!allergenSearchQuery) return true;
                                    const query = allergenSearchQuery.toLowerCase();
                                    return (
                                      allergen.name_he.toLowerCase().includes(query) ||
                                      allergen.name_en.toLowerCase().includes(query)
                                    );
                                  })
                                  .sort((a, b) => {
                                    const aContains = containsAllergens.includes(a.id!);
                                    const aMayContain = mayContainAllergens.includes(a.id!);
                                    const bContains = containsAllergens.includes(b.id!);
                                    const bMayContain = mayContainAllergens.includes(b.id!);
                                    const aScore = aContains ? 0 : aMayContain ? 1 : 2;
                                    const bScore = bContains ? 0 : bMayContain ? 1 : 2;
                                    if (aScore !== bScore) return aScore - bScore;
                                    return expandedAllergens.indexOf(a) - expandedAllergens.indexOf(b);
                                  })
                                  .map((allergen, index) => {
                                    const isContains = containsAllergens.includes(allergen.id!);
                                    const isMayContain = mayContainAllergens.includes(allergen.id!);
                                    const isSelected = isContains || isMayContain;

                                    const usageContains = allergenUsage[allergen.id!]?.contains;
                                    const usageMayContain = allergenUsage[allergen.id!]?.mayContain;
                                    const countContains = usageContains?.size || 0;
                                    const countMayContain = usageMayContain?.size || 0;

                                    const aiSuggestion = aiSuggestions[allergen.id!];
                                    const isAiRecommended = !!aiSuggestion;
                                    const isManual = manuallySelectedAllergens.has(allergen.id!);

                                    // Styling classes based on active state of row
                                    let rowBgClass = 'hover:bg-stone-50/50 transition-colors';
                                    if (isContains) {
                                      rowBgClass = 'bg-red-50/30 hover:bg-red-50/45 transition-colors';
                                    } else if (isMayContain) {
                                      rowBgClass = 'bg-amber-50/30 hover:bg-amber-50/45 transition-colors';
                                    } else if (isAiRecommended) {
                                      rowBgClass = 'bg-emerald-50/10 hover:bg-emerald-50/20 transition-colors';
                                    }

                                    return (
                                      <tr key={`allergen-table-row-${allergen.id || allergen.name_he}`} className={rowBgClass}>
                                        {/* Allergen Names */}
                                        <td className="py-4 px-4 text-right">
                                          <div className="flex flex-col">
                                            <span className={`text-[14.5px] font-black leading-snug ${isContains ? 'text-red-800' : isMayContain ? 'text-amber-800' : 'text-stone-700'}`}>
                                              {allergen.name_he}
                                            </span>
                                            <span className="text-[11px] text-stone-400 font-extrabold uppercase tracking-tight mt-0.5">
                                              {allergen.name_en}
                                            </span>
                                            {(() => {
                                              const chokingStatus = checkIfAllergenExemptFromChoking(allergen.id!, allergen.name_he);
                                              if (chokingStatus.isProne && chokingStatus.isExempt) {
                                                return (
                                                  <div className="mt-1">
                                                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-black rounded-lg">
                                                      🛡️ ללא סכנת חנק (קמח/טחון)
                                                    </span>
                                                  </div>
                                                );
                                              }
                                              return null;
                                            })()}
                                          </div>
                                        </td>

                                        {/* Auto-Detections, alerts, and detailed explanations listed directly in column */}
                                        <td className="py-4 px-4 text-right">
                                          <div className="flex flex-col gap-1.5 max-w-sm">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                              {isAiRecommended && (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black text-emerald-800 bg-emerald-50 border border-emerald-150 shrink-0">
                                                  <Sparkles className="w-3 h-3 text-emerald-500" />
                                                  מציע AI ✨
                                                </span>
                                              )}
                                              {(countContains > 0 || countMayContain > 0) && (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black text-blue-800 bg-blue-50 border border-blue-150 shrink-0">
                                                  <Database className="w-3 h-3 text-blue-500" />
                                                  ברכיבים ({countContains + countMayContain})
                                                </span>
                                              )}
                                              {(() => {
                                                const details = getAllergenDetectionDetails(allergen.id!);
                                                if (details && details.source === 'Annex II Keyword') {
                                                  return (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black text-red-800 bg-red-50 border border-red-150 shrink-0 animate-pulse">
                                                      <AlertTriangle className="w-3 h-3 text-red-500" />
                                                      Annex II
                                                    </span>
                                                  );
                                                }
                                                return null;
                                              })()}
                                              {isManual && isSelected && (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black text-indigo-805 bg-indigo-50 border border-indigo-150 shrink-0">
                                                  👤 ידני
                                                </span>
                                              )}
                                              {!isAiRecommended && countContains === 0 && countMayContain === 0 && !isSelected && (
                                                <span className="text-[11.5px] text-stone-450 font-semibold">אין זיהויים</span>
                                              )}
                                            </div>

                                            {/* Explanations and analysis */}
                                            {(() => {
                                              const details = getAllergenDetectionDetails(allergen.id!);
                                              if (details) {
                                                return (
                                                  <div className="text-[11.5px] text-red-800 font-bold bg-red-50/40 px-2.5 py-1.5 rounded-xl border border-red-150/40 mt-1 max-w-sm text-right">
                                                    <span className="font-extrabold text-[11px] block mb-0.5 font-sans">זיהוי אוטומטי (Annex II / מאגר):</span>
                                                    <span className="text-[10.5px] text-red-700 font-semibold leading-relaxed block">{details.explanation}</span>
                                                  </div>
                                                );
                                              }
                                              return null;
                                            })()}

                                            {(() => {
                                              const info = allergenExplanations[allergen.id!];
                                              if (info) {
                                                return (
                                                  <div className="text-[11.5px] text-indigo-800 font-bold bg-indigo-50/40 px-2.5 py-1.5 rounded-xl border border-indigo-150/40 mt-1 max-w-sm text-right">
                                                    <span className="font-extrabold text-[11px] block mb-0.5 font-sans">הסבר והנמקה:</span>
                                                    <span className="text-[10.5px] text-indigo-700 font-semibold leading-relaxed block">{info.explanation}</span>
                                                  </div>
                                                );
                                              }
                                              return null;
                                            })()}

                                            {(() => {
                                              const aiSuggest = aiSuggestions[allergen.id!];
                                              if (aiSuggest && !allergenExplanations[allergen.id!]) {
                                                return (
                                                  <div className="text-[11.5px] text-emerald-800 font-bold bg-emerald-50/40 px-2.5 py-1.5 rounded-xl border border-emerald-150/40 mt-1 max-w-sm text-right">
                                                    <span className="font-extrabold text-[11px] block mb-0.5 font-sans">ניתוח והמלצת AI:</span>
                                                    <span className="text-[10.5px] text-emerald-700 font-semibold leading-relaxed block">{aiSuggest.explanation}</span>
                                                  </div>
                                                );
                                              }
                                              return null;
                                            })()}

                                            {(() => {
                                              const details = getAllergenDetectionDetails(allergen.id!);
                                              const info = allergenExplanations[allergen.id!];
                                              const aiSuggest = aiSuggestions[allergen.id!];
                                              if (isSelected && !details && !info && !aiSuggest) {
                                                return (
                                                  <div className="text-[11.5px] text-stone-650 font-bold bg-stone-50/80 px-2.5 py-1.5 rounded-xl border border-stone-200/50 mt-1 max-w-sm text-right">
                                                    <span className="text-[10.5px] text-stone-600 font-semibold leading-relaxed block">סומן ידנית על ידי המשתמש.</span>
                                                  </div>
                                                );
                                              }
                                              return null;
                                            })()}
                                          </div>
                                        </td>

                                        {/* Segmented Selection pills */}
                                        <td className="py-4 px-4">
                                          <div className="flex items-center justify-center gap-1 bg-stone-100 p-1 rounded-xl border border-stone-200 max-w-xs mx-auto">
                                            {/* Button Contains */}
                                            <button
                                              type="button"
                                              onClick={() => {
                                                let next = [...containsAllergens];
                                                if (isContains) {
                                                  next = next.filter(id => id !== allergen.id);
                                                } else {
                                                  next.push(allergen.id!);
                                                  setMayContainAllergens(prev => prev.filter(id => id !== allergen.id));
                                                }
                                                setContainsAllergens(next);
                                                setManuallySelectedAllergens(prev => {
                                                  const n = new Set(prev);
                                                  n.add(allergen.id!);
                                                  return n;
                                                });
                                              }}
                                              className={`flex-1 py-2 px-1 rounded-lg text-[11.5px] font-black transition-all text-center ${
                                                isContains
                                                  ? 'bg-red-600 text-white shadow-sm'
                                                  : 'text-stone-500 hover:text-red-700 hover:bg-red-50'
                                              }`}
                                            >
                                              מכיל
                                            </button>

                                            {/* Button May Contain */}
                                            <button
                                              type="button"
                                              onClick={() => {
                                                let next = [...mayContainAllergens];
                                                if (isMayContain) {
                                                  next = next.filter(id => id !== allergen.id);
                                                } else {
                                                  const hasContains = containsAllergens.includes(allergen.id!) || (allergenUsage[allergen.id!]?.contains?.size > 0);
                                                  if (hasContains) {
                                                    alert(`האלרגן "${allergen.name_he}" כבר קיים במכיל, ולכן לא ניתן לסמן אותו גם בעלול להכיל.`);
                                                    return;
                                                  }
                                                  next.push(allergen.id!);
                                                  setContainsAllergens(prev => prev.filter(id => id !== allergen.id));
                                                }
                                                setMayContainAllergens(next);
                                                setManuallySelectedAllergens(prev => {
                                                  const n = new Set(prev);
                                                  n.add(allergen.id!);
                                                  return n;
                                                });
                                              }}
                                              className={`flex-1 py-2 px-1 rounded-lg text-[11.5px] font-black transition-all text-center ${
                                                isMayContain
                                                  ? 'bg-amber-500 text-white shadow-sm'
                                                  : 'text-stone-500 hover:text-amber-700 hover:bg-amber-50'
                                              }`}
                                            >
                                              עלול להכיל
                                            </button>

                                            {/* Clear Action Button */}
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setContainsAllergens(prev => prev.filter(id => id !== allergen.id));
                                                setMayContainAllergens(prev => prev.filter(id => id !== allergen.id));
                                                setManuallySelectedAllergens(prev => {
                                                  const n = new Set(prev);
                                                  n.add(allergen.id!);
                                                  return n;
                                                });
                                              }}
                                              className={`px-4 py-2 rounded-lg text-[11px] font-black transition-all text-center ${
                                                !isSelected
                                                  ? 'bg-white text-stone-700 shadow-sm border border-stone-150'
                                                  : 'text-stone-400 hover:text-stone-600 hover:bg-stone-50/50'
                                              }`}
                                            >
                                              ללא
                                            </button>
                                          </div>
                                        </td>
                                      </tr>
                                    );
                                  })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            </div>

            {/* Step Footer */}
            <div className={`p-6 border-t flex flex-col sm:flex-row items-center justify-between gap-4 transition-all duration-500 ${
              activeStep === 'allergens' ? 'bg-emerald-50/10 border-emerald-100' : 'bg-stone-50/40 border-stone-100'
            }`}>
              <span className="text-xs font-bold text-stone-500">סוף שלב 5: קביעת רשימת אלרגניים</span>
              <button
                type="button"
                onClick={() => scrollToSection('declarations')}
                className="flex items-center gap-1.5 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-emerald-100 hover:-translate-y-0.5 cursor-pointer"
              >
                <span>המשך לשלב הבא: קביעת הצהרות למתכון</span>
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Declarations Management Section */}
          <div 
            id="declarations-section" 
            className={`rounded-[2.5rem] border-2 transition-all duration-500 overflow-hidden bg-white mb-10 ${
              activeStep === 'declarations' 
                ? 'border-emerald-500 shadow-[0_10px_30px_rgba(16,185,129,0.08)] ring-4 ring-emerald-500/10' 
                : 'border-stone-200/80 shadow-md'
            }`}
          >
            {/* Step Header */}
            <div className={`p-6 border-b text-right flex items-center justify-between transition-all duration-500 ${
              activeStep === 'declarations' ? 'bg-gradient-to-r from-emerald-50/50 via-emerald-50/30 to-emerald-50/10 border-emerald-100' : 'bg-stone-50/80 border-stone-100'
            }`}>
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-2xl flex items-center justify-center border font-bold transition-all duration-500 ${
                  activeStep === 'declarations' ? 'bg-emerald-600 border-emerald-500 text-white shadow-md shadow-emerald-100' : 'bg-white border-stone-200 text-stone-600'
                }`}>
                  6
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-stone-400 block text-right">שלב 6 מתוך 10</span>
                  <h3 className="text-base font-black text-stone-800 text-right">קביעת הצהרות למתכון</h3>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-[10px] font-black px-3 py-1 rounded-full ${
                  activeStep === 'declarations' ? 'bg-emerald-100 text-emerald-700 animate-pulse' : 'bg-stone-100 text-stone-500'
                }`}>
                  {activeStep === 'declarations' ? 'שלב פעיל' : 'מעבר לשלב'}
                </span>
              </div>
            </div>

            <div className="p-6 md:p-8 space-y-6 text-right" dir="rtl">
              <button 
                onClick={() => setShowDeclarationsSection(!showDeclarationsSection)}
                className="w-full flex items-center justify-between mb-2 p-4 bg-stone-50/50 hover:bg-stone-50 rounded-2xl border border-stone-100 transition-colors group"
              >
                <div className="flex items-center gap-3 text-right">
                  <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center border border-blue-100 shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-black text-stone-900">קביעת הצהרות למתכון</h3>
                  <span className="text-[10px] font-black bg-blue-100 text-blue-700 px-3 py-1 rounded-full whitespace-nowrap leading-tight">רגולציה - הצהרות וסימונים</span>
                </div>
                <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl text-stone-500 group-hover:text-stone-900 border border-stone-200/50 transition-colors">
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
                       <div className="flex items-center gap-2">
                          <p className="text-sm text-stone-500 font-medium">בחר הצהרת בריאותיות או סימונים להצגה על התווית</p>
                          <button
                            type="button"
                            onClick={() => setShowDeclarationRules(!showDeclarationRules)}
                            className={`p-1.5 rounded-xl border transition-all ${
                              showDeclarationRules 
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                                : 'text-stone-400 hover:text-stone-600 border-stone-200 bg-white hover:bg-stone-50'
                            }`}
                            title="הסבר על כללי המלצת ה-AI להצהרות וסימונים"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </div>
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

                     <AnimatePresence>
                       {showDeclarationRules && (
                         <motion.div
                           initial={{ opacity: 0, height: 0 }}
                           animate={{ opacity: 1, height: 'auto' }}
                           exit={{ opacity: 0, height: 0 }}
                           className="overflow-hidden mb-4"
                         >
                           <div className="bg-emerald-50/40 border border-emerald-100/60 p-4 rounded-2xl text-right animate-none">
                             <h6 className="text-[11px] font-black text-emerald-800 mb-1.5 flex items-center gap-1.5">
                               <Eye className="w-3.5 h-3.5" />
                               כללי המלצת AI לבדיקת רגולציה - הצהרות וסימונים:
                             </h6>
                             <ul className="text-[10px] text-emerald-700/90 leading-relaxed font-semibold list-disc list-inside space-y-1">
                               <li><strong className="text-emerald-900">סילוק וספי סימון תזונתי שלילי (מדבקות אדומות):</strong> בוחן את כמות הנתרן, הסוכרים והשומן הרווי ל-100 גרם במתכון המוגמר, ומאמת מול ספי החוק למוצר מוצק או נוזל לצורך השמה חיונית של סימונים אדומים בחזית האריזה.</li>
                               <li><strong className="text-emerald-950">איתור רכיבי מתכון המחייבים אזהרות ייעודיות:</strong> מפעיל סריקה לזיהוי רכיבים הדורשים אזהרה רגולטורית מיוחדת (כגון הימצאות פנילאלנין/אספרטיים, רב-כהליים מעל 10%, או קפאין מעל ספי תקנות בריאות הציבור).</li>
                               <li><strong className="text-emerald-900">בחינת זכאות להצהרות חיוביות (Claims Audit):</strong> מצליב סמנטית ערכים ייחודיים (כמו סיבים תזונתיים או חלבון) על מנת לוודא עמידה בדרישות הסף להכרזה בריאותית מאושרת כגון "ללא תוספת סוכר", "מופחת שומן" או "מקור לסיבים".</li>
                               <li><strong className="text-emerald-900">בדיקת אופן ההצגה והצמדת המדבקות:</strong> מנחה על כללי גודל היחס, מיקום ודפוסי צביעה קונטרסטיים נדרשים להצגה תקנית של אזהרות הבריאות בחזית האריזה בהתאם לדרישות העדכניות של תקן 1145.</li>
                             </ul>
                           </div>
                         </motion.div>
                       )}
                     </AnimatePresence>

                     {declarationAiMessage && (
                       <motion.div 
                         initial={{ opacity: 0, scale: 0.95 }}
                         animate={{ opacity: 1, scale: 1 }}
                         className="p-4 bg-amber-50/85 border border-amber-200 text-amber-900 rounded-2xl flex items-start gap-3 shadow-sm text-right w-full"
                       >
                         <Sparkles className="w-5 h-5 text-amber-600 shrink-0 mt-0.5 animate-pulse" />
                         <div className="flex-1 space-y-1">
                           <p className="text-xs font-black">תוצאת ניתוח ה-AI</p>
                           <p className="text-[11px] text-amber-800 font-bold leading-relaxed">{declarationAiMessage}</p>
                         </div>
                         <button 
                           onClick={() => setDeclarationAiMessage(null)} 
                           className="text-amber-500 hover:text-amber-800 transition-colors p-1 shrink-0"
                           type="button"
                         >
                           <X className="w-4 h-4" />
                         </button>
                       </motion.div>
                     )}

                      {(() => {
                        const hasGroundNutsIngredients = selectedIngredients.some(ing => {
                          const nameLower = ing.nameHe.toLowerCase();
                          const rawNutsKeywords = ['שקד', 'בוטן', 'שומשום', 'פקאן', 'פיסטוק', 'אגוז לוז', 'אגוז מלך', 'קשיו', 'מקדמיה', 'ברזיל'];
                          return rawNutsKeywords.some(kw => nameLower.includes(kw)) && isGroundOrProcessedForChoking(ing.nameHe);
                        });
                        const isChokingWarningExempt = hasGroundNutsIngredients && !hasActiveChokingHazard();
                        
                        if (isChokingWarningExempt) {
                          return (
                            <motion.div 
                              initial={{ opacity: 0, scale: 0.95 }}
                              animate={{ opacity: 1, scale: 1 }}
                              className="p-4 bg-emerald-50/85 border border-emerald-200 text-emerald-900 rounded-2xl flex items-start gap-3 shadow-sm text-right w-full"
                            >
                              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                              <div className="flex-1 space-y-1">
                                <p className="text-xs font-black text-emerald-800">סינון בטיחות חנק (תקן ישראלי 1145)</p>
                                <p className="text-[11px] text-emerald-700 font-semibold leading-relaxed">
                                  זוהו רכיבים המכילים אגוזים, בוטנים או שומשום (כמו <strong>קמח שקדים, חמאת בוטנים או אבקת אגוזים</strong>) אך הם במרקם טחון, אבקה או ממרח. בהתאם להנחיות תקן 1145, מוצרים אלו אינם מהווים סכנת חנק לילדים מתחת לגיל 5. בהתאם לכך, <strong>אזהרת החנק בוטלה או הוסרה אוטומטית</strong> למניעת אזהרות שווא של סכנת חנק.
                                </p>
                              </div>
                            </motion.div>
                          );
                        }
                        return null;
                      })()}

                     <div className="bg-white rounded-[2rem] border border-stone-200 p-6 shadow-inner">
                       <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                         {declarations.map((declaration, idx) => {
                           const isSelected = selectedDeclarations.includes(declaration.id!);
                           const aiSuggestion = declarationAiSuggestions[declaration.id!];

                           const isAiRecommended = isSelected && !manuallySelectedDeclarations.has(declaration.id!) && !!aiSuggestion;
                           const isManualSelection = isSelected && (manuallySelectedDeclarations.has(declaration.id!) || !aiSuggestion);

                           return (
                             <div key={`declaration-card-${declaration.id || idx}`} className="relative group/card">
                               <button
                                 onClick={() => {
                                   setSelectedDeclarations(prev => {
                                     const next = isSelected 
                                       ? prev.filter(id => id !== declaration.id)
                                       : [...prev, declaration.id!];
                                     return next;
                                   });
                                   setManuallySelectedDeclarations(prev => {
                                     const next = new Set(prev);
                                     next.add(declaration.id!);
                                     return next;
                                   });
                                 }}
                                 className={`w-full flex flex-col items-start gap-2.5 p-4 rounded-2xl border-2 transition-all text-right h-full ${
                                   isSelected 
                                     ? isAiRecommended
                                       ? 'bg-emerald-50 border-emerald-500 text-emerald-950 shadow-sm'
                                       : 'bg-blue-50 border-blue-500 text-blue-900 shadow-sm'
                                     : 'bg-stone-50 border-stone-100 text-stone-600 hover:border-stone-300'
                                 }`}
                               >
                                 <div className="w-full flex items-center gap-3">
                                   <div className={`w-5 h-5 rounded-lg flex items-center justify-center shrink-0 ${
                                     isSelected 
                                       ? isAiRecommended 
                                         ? 'bg-emerald-600 text-white' 
                                         : 'bg-blue-600 text-white'
                                       : 'bg-stone-200'
                                   }`}>
                                     {isSelected ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5 text-stone-400" />}
                                   </div>
                                   <span className="text-sm font-bold leading-tight select-none">{declaration.text}</span>
                                 </div>

                                 {/* Dynamic Source Badge inside card */}
                                 {isSelected && (
                                   <div className="flex gap-1.5 mt-1 mr-8">
                                     {isAiRecommended ? (
                                       <span className="inline-flex items-center gap-1 text-[9px] bg-emerald-100/80 text-emerald-800 px-2.5 py-0.5 rounded-lg font-black border border-emerald-200">
                                         <Sparkles className="w-2.5 h-2.5 text-emerald-600" />
                                         הומלץ על ידי AI
                                       </span>
                                     ) : (
                                       <span className="inline-flex items-center gap-1 text-[9px] bg-blue-100/80 text-blue-800 px-2.5 py-0.5 rounded-lg font-black border border-blue-200">
                                         <User className="w-2.5 h-2.5 text-blue-600" />
                                         הצהרה סומנה ידנית
                                       </span>
                                     )}
                                   </div>
                                 )}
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

            {/* Step Footer */}
            <div className={`p-6 border-t flex flex-col sm:flex-row items-center justify-between gap-4 transition-all duration-500 ${
              activeStep === 'declarations' ? 'bg-emerald-50/10 border-emerald-100' : 'bg-stone-50/40 border-stone-100'
            }`}>
              <span className="text-xs font-bold text-stone-500">סוף שלב 6: קביעת הצהרות למתכון</span>
              <button
                type="button"
                onClick={() => scrollToSection('shelf_life')}
                className="flex items-center gap-1.5 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-emerald-100 hover:-translate-y-0.5 cursor-pointer"
              >
                <span>המשך לשלב הבא: קביעת תאריכים וחיי מדף</span>
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Section 2: Expiry & Shelf Life */}
          <div 
            id="shelf-life-section" 
            className={`rounded-[2.5rem] border-2 transition-all duration-500 overflow-hidden bg-white mb-10 ${
              activeStep === 'shelf_life' 
                ? 'border-emerald-500 shadow-[0_10px_30px_rgba(16,185,129,0.08)] ring-4 ring-emerald-500/10' 
                : 'border-stone-200/80 shadow-md'
            }`}
          >
            {/* Step Header */}
            <div className={`p-6 border-b text-right flex items-center justify-between transition-all duration-500 ${
              activeStep === 'shelf_life' ? 'bg-gradient-to-r from-emerald-50/50 via-emerald-50/30 to-emerald-50/10 border-emerald-100' : 'bg-stone-50/80 border-stone-100'
            }`}>
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-2xl flex items-center justify-center border font-bold transition-all duration-500 ${
                  activeStep === 'shelf_life' ? 'bg-emerald-600 border-emerald-500 text-white shadow-md shadow-emerald-100' : 'bg-white border-stone-200 text-stone-600'
                }`}>
                  7
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-stone-400 block text-right">שלב 7 מתוך 10</span>
                  <h3 className="text-base font-black text-stone-800 text-right">מידע ותאריכי תפוגה</h3>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-[10px] font-black px-3 py-1 rounded-full ${
                  activeStep === 'shelf_life' ? 'bg-emerald-100 text-emerald-700 animate-pulse' : 'bg-stone-100 text-stone-500'
                }`}>
                  {activeStep === 'shelf_life' ? 'שלב פעיל' : 'מעבר לשלב'}
                </span>
              </div>
            </div>

            <div className="p-6 md:p-8 space-y-6 text-right" dir="rtl">
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center border border-amber-100">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                      <h5 className="font-black text-stone-700 uppercase tracking-widest text-sm">מידע ותאריכי תפוגה</h5>
                      <p className="text-[9px] text-stone-400 font-bold uppercase tracking-tighter">ניהול תאריכי ייצור ותפוגה על פי רגישות המוצר</p>
                  </div>
                </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleShelfLifeAiRecommend}
                  disabled={isShelfLifeAiRecommending}
                  className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full text-[10px] font-black uppercase tracking-wider transition-all shadow-lg shadow-emerald-200 disabled:opacity-50"
                >
                  {isShelfLifeAiRecommending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  המלצת AI לחיי מדף
                </button>
                <button
                  type="button"
                  onClick={() => setShowShelfLifeRules(!showShelfLifeRules)}
                  className={`p-2 rounded-full border transition-all ${
                    showShelfLifeRules 
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                      : 'text-stone-400 hover:text-stone-600 border-stone-100 bg-white hover:bg-stone-50'
                  }`}
                  title="הסבר על כללי המלצת ה-AI לחיי מדף"
                >
                  <Eye className="w-4 h-4" />
                </button>
              </div>
            </div>

            <AnimatePresence>
              {showShelfLifeRules && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mb-6 overflow-hidden"
                >
                  <div className="bg-emerald-50/40 border border-emerald-100/60 p-5 rounded-3xl text-right">
                    <h6 className="text-xs font-black text-emerald-800 mb-2 flex items-center gap-1.5">
                      <Eye className="w-4 h-4" />
                      כללי המלצת AI למידע ותאריכי תפוגה במתכון:
                    </h6>
                    <ul className="text-[11px] text-emerald-700/90 leading-relaxed font-semibold list-disc list-inside space-y-1.5">
                      <li><strong className="text-emerald-900">הערכת פרמטרי שימור כימיים ופיזיקליים:</strong> אנליזה של רמות ה-pH (חומציות) המוערכות, אחוז המלחים והסוכרים, וחומרים משמרים פעילים לקביעת זמינות המים ($a_w$) ורגישות המוצר לקלקול מיקרוביולוגי.</li>
                      <li><strong className="text-emerald-950">סיווג רגישות המזון וקביעת סוג ההצהרה:</strong> הבחנה חוקית בין מוצרים רגישים המתקלקלים במהירות הדורשים הצהרת "לשימוש עד" (Use By) לבין מוצרים יציבים שאינם מהווים סכנה בריאותית מהירה, הדורשים "עדיף להשתמש לפני" (Best Before).</li>
                      <li><strong className="text-emerald-900">קביעת תנאי אחסון מבוססי שרשרת קור:</strong> הגדרת טמפרטורה ותנאי סביבה מדויקים (קירור 0-4°C, הגנה מאור שמש, הקפאה במינוס 18°C) להבטחת בטיחות המוצר.</li>
                      <li><strong className="text-emerald-900">פרוטוקול קלקול לאחר פתיחה (Period After Opening):</strong> הערכת קצב חדירת החמצן והלחות הלא-רצויה לאחר הסרת החותם, לגזירת המלצה מספרית על ימי השימוש המרביים שנותרו למוצר לאחר פתיחתו הראשונה.</li>
                    </ul>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {shelfLifeAiRecommendation && (
                <motion.div
                  initial={{ opacity: 0, height: 0, scale: 0.95 }}
                  animate={{ opacity: 1, height: 'auto', scale: 1 }}
                  exit={{ opacity: 0, height: 0, scale: 0.95 }}
                  className="mb-8 overflow-hidden"
                >
                  <div className="bg-emerald-50/50 border border-emerald-100 rounded-[2rem] p-6 space-y-4">
                    <div className="flex items-center justify-between border-b border-emerald-100/50 pb-3">
                      <div className="flex items-center gap-2 text-emerald-800">
                        <Sparkles className="w-4 h-4" />
                        <span className="font-black text-xs uppercase tracking-wider">תוצאות המלצת AI לחיי מדף</span>
                      </div>
                      {!isShelfLifeFromAi && (
                        <button
                          onClick={() => setShelfLifeAiRecommendation(null)}
                          className="text-stone-400 hover:text-stone-600 text-xs font-bold transition-colors"
                        >
                          סגור
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {/* Sensitivity */}
                      <div className="bg-white rounded-2xl p-4 border border-stone-100 shadow-sm space-y-1">
                        <span className="text-[10px] font-black text-stone-400 block">רמת רגישות המוצר</span>
                        <div className="flex items-center gap-1.5">
                          <span className={`inline-block w-2.5 h-2.5 rounded-full ${
                            shelfLifeAiRecommendation.sensitivity.level === 'high' ? 'bg-red-500' :
                            shelfLifeAiRecommendation.sensitivity.level === 'medium' ? 'bg-amber-500' : 'bg-emerald-500'
                          }`} />
                          <span className="text-xs font-black text-stone-800">
                            {shelfLifeAiRecommendation.sensitivity.level === 'high' ? 'גבוהה (מוצר רגיש!)' :
                             shelfLifeAiRecommendation.sensitivity.level === 'medium' ? 'בינונית' : 'נמוכה (מוצר לא רגיש)'}
                          </span>
                        </div>
                        <p className="text-[10px] text-stone-500 font-bold leading-relaxed">{shelfLifeAiRecommendation.sensitivity.reason}</p>
                      </div>

                      {/* Expiry Recommendations */}
                      <div className="bg-white rounded-2xl p-4 border border-stone-100 shadow-sm space-y-1.5">
                        <span className="text-[10px] font-black text-stone-400 block">חיי מדף ותפוגה מומלצים</span>
                        <div className="text-xs text-stone-800 space-y-1 font-bold">
                          <div>מומלץ לשימוש עד (כללי): <span className="text-emerald-700 font-extrabold">{shelfLifeAiRecommendation.best_before_days} ימים</span></div>
                          <div>שימוש לאחר פתיחה: <span className="text-emerald-700 font-extrabold">{shelfLifeAiRecommendation.shelf_life_after_opening_days} ימים</span></div>
                        </div>
                      </div>

                      {/* Action to Apply */}
                      <div className="bg-white rounded-2xl p-4 border border-stone-100 shadow-sm flex flex-col justify-center items-center text-center space-y-2">
                        {isShelfLifeFromAi ? (
                          <>
                            <span className="text-[10px] font-bold text-emerald-600 flex items-center gap-1">
                              <Check className="w-3.5 h-3.5" /> ההמלצה מיושמת במתכון
                            </span>
                            <button
                              onClick={() => {
                                undoShelfLifeRecommendation();
                              }}
                              className="w-full py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1"
                            >
                              ביטול המלצת AI
                            </button>
                          </>
                        ) : (
                          <>
                            <span className="text-[10px] font-bold text-stone-400">האם ברצונך להזין את הערכים במתכון?</span>
                            <div className="flex gap-2 w-full">
                              <button
                                onClick={() => {
                                  acceptShelfLifeRecommendation();
                                }}
                                className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-emerald-100 flex items-center justify-center gap-1"
                              >
                                <Check className="w-3.5 h-3.5" />
                                החל והזן
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Explanation */}
                    <div className="bg-white rounded-2xl p-4 border border-stone-100 shadow-sm">
                      <span className="text-[10px] font-black text-stone-400 block mb-1">הסבר מדעי והוראות שמירה בדרך</span>
                      <p className="text-xs text-stone-700 font-bold leading-relaxed">{shelfLifeAiRecommendation.explanation}</p>
                    </div>

                    {/* Recommended Declarations */}
                    {shelfLifeAiRecommendation.recommended_declarations && shelfLifeAiRecommendation.recommended_declarations.length > 0 && (
                      <div className="bg-white rounded-2xl p-4 border border-stone-100 shadow-sm space-y-2">
                        <span className="text-[10px] font-black text-stone-400 block">הצהרות ותנאי אריזה מומלצים על פי ה-AI</span>
                        <div className="flex flex-wrap gap-2">
                          {shelfLifeAiRecommendation.recommended_declarations.map((decText, i) => (
                            <div key={`dec-${decText}`} className="flex items-center gap-1.5 px-3 py-1.5 bg-stone-50 border border-stone-100 rounded-full text-[10px] font-black text-stone-700">
                              <Sparkles className="w-2.5 h-2.5 text-emerald-500" />
                              <span>{decText}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
              <div className="space-y-1">
                <label className="text-[13px] font-semibold text-slate-600 uppercase tracking-wide block px-1">תאריך ייצור</label>
                <input 
                  type="date"
                  value={productionDate}
                  onChange={(e) => setProductionDate(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-100 rounded-2xl px-5 py-3.5 text-sm font-bold text-stone-900 outline-none focus:ring-4 focus:ring-emerald-500/5 focus:border-emerald-500 transition-all shadow-sm shadow-stone-100"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-1.5">
                    <label className="text-[13px] font-semibold text-slate-600 uppercase tracking-wide block">מומלץ לשימוש עד (ימים)</label>
                    {isShelfLifeFromAi && bestBeforeDays !== undefined && (
                      <Sparkles className="w-3 h-3 text-emerald-500" />
                    )}
                  </div>
                   <div className="relative">
                    <button 
                      onClick={(e) => {
                        e.preventDefault();
                        setShowNonSensitiveTooltip(!showNonSensitiveTooltip);
                      }}
                      onMouseEnter={() => setShowNonSensitiveTooltip(true)}
                      onMouseLeave={() => setShowNonSensitiveTooltip(false)}
                      className="flex items-center gap-1.5 group cursor-help transition-all"
                    >
                      <span className="text-[8px] font-black px-1.5 py-0.5 bg-emerald-100 text-emerald-700 rounded uppercase tracking-tighter group-hover:bg-emerald-200 transition-colors">מוצר לא רגיש</span>
                      <Info className="w-3 h-3 text-emerald-500 opacity-40 group-hover:opacity-100 transition-opacity" />
                    </button>
                    
                    <AnimatePresence>
                      {showNonSensitiveTooltip && (
                        <motion.div
                          initial={{ opacity: 0, y: 10, scale: 0.95 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 10, scale: 0.95 }}
                          className="absolute bottom-full mb-3 left-0 w-[280px] sm:w-[320px] p-5 bg-white rounded-2xl shadow-2xl border border-stone-100 z-[100] text-right"
                        >
                          <div className="flex items-center gap-2 mb-3 text-emerald-700 border-b border-emerald-50 pb-2">
                            <Info className="w-4 h-4 shrink-0" />
                            <span className="font-bold text-xs tracking-tight">מוצר לא רגיש (על פי תקן ישראלי)</span>
                          </div>
                          
                          <p className="text-[11px] text-stone-600 leading-relaxed mb-4">
                            מוצר מזון שאינו דורש תנאי אחסון מבוקרים (קירור או הקפאה) כדי למנוע התפתחות חיידקים או קלקול. מוצרים אלו מאופיינים בפעילות מים נמוכה או רמת חומציות המונעת התפתחות מיקרוביאלית.
                          </p>
                          
                          <div className="bg-emerald-50/50 rounded-xl p-3 border border-emerald-100/50">
                            <div className="flex items-center gap-1.5 mb-2">
                              <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                              <span className="text-[10px] font-black text-emerald-800 uppercase tracking-wider">דוגמאות נפוצות:</span>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              {[
                                'פסטה ואורז', 'קטניות יבשות', 'שימורים (סגורים)',
                                'סוכר ומלח', 'שמנים צמחיים', 'דגני בוקר',
                                'משקאות קלים', 'תבלינים'
                              ].map(example => (
                                <div key={example} className="flex items-center gap-1 text-[10px] text-emerald-700/80 font-medium">
                                  <span className="text-emerald-400">•</span>
                                  {example}
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Decorative Arrow */}
                          <div className="absolute -bottom-1.5 left-4 w-3 h-3 bg-white border-r border-b border-stone-100 rotate-45" />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
                <div className="relative group">
                  <input 
                    type="number"
                    value={bestBeforeDays || ''}
                    onChange={(e) => {
                      const val = e.target.value ? Number(e.target.value) : undefined;
                      // When manually changing, clear other types of shelf life dates and relevant declarations
                      if (val !== bestBeforeDays) {
                        setUseByDays(undefined);
                        setIsShelfLifeFromAi(false);
                        setShelfLifeAiRecommendation(null);
                        
                        // Clear shelf-life related declarations
                        setSelectedDeclarations(prev => prev.filter(id => {
                          const dec = declarations.find(d => d.id === id);
                          const textToTest = dec ? dec.text : id;
                          return !shelfLifeKeywords.some(kw => textToTest.includes(kw));
                        }));
                      }
                      setBestBeforeDays(val);
                    }}
                    className="w-full border rounded-2xl px-5 py-3.5 text-sm font-bold text-stone-900 outline-none focus:ring-4 focus:ring-emerald-500/5 focus:border-emerald-500 transition-all shadow-sm bg-stone-50 border-stone-100"
                    placeholder="למשל: 365"
                  />
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-[9px] font-black text-stone-300 uppercase">ימים</div>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-1.5">
                    <label className="text-[13px] font-semibold text-slate-600 uppercase tracking-wide block">לשימוש עד (ימים)</label>
                  </div>
                  <div className="relative">
                    <button 
                      onClick={(e) => {
                        e.preventDefault();
                        setShowSensitiveTooltip(!showSensitiveTooltip);
                      }}
                      onMouseEnter={() => setShowSensitiveTooltip(true)}
                      onMouseLeave={() => setShowSensitiveTooltip(false)}
                      className="flex items-center gap-1.5 group cursor-help transition-all"
                    >
                      <span className="text-[8px] font-black px-1.5 py-0.5 bg-amber-100 text-amber-700 rounded uppercase tracking-tighter group-hover:bg-amber-200 transition-colors">מוצר רגיש</span>
                      <Info className="w-3 h-3 text-amber-500 opacity-40 group-hover:opacity-100 transition-opacity" />
                    </button>
                    
                    <AnimatePresence>
                      {showSensitiveTooltip && (
                        <motion.div
                          initial={{ opacity: 0, y: 10, scale: 0.95 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 10, scale: 0.95 }}
                          className="absolute bottom-full mb-3 left-0 w-[280px] sm:w-[320px] p-5 bg-white rounded-2xl shadow-2xl border border-stone-100 z-[100] text-right"
                        >
                          <div className="flex items-center gap-2 mb-3 text-amber-700 border-b border-amber-50 pb-2">
                            <Info className="w-4 h-4 shrink-0" />
                            <span className="font-bold text-xs tracking-tight">מוצר רגיש (על פי תקן ישראלי)</span>
                          </div>
                          
                          <p className="text-[11px] text-stone-600 leading-relaxed mb-4">
                            מוצרי מזון בעלי רגישות גבוהה להתפתחות מהירה של חיידקים או לשינויים כימיים, הדורשים בקרת טמפרטורה קפדנית (קירור או הקפאה) וטיפול זהיר למניעת הרעלות מזון.
                          </p>
                          
                          <div className="bg-amber-50/50 rounded-xl p-3 border border-amber-100/50">
                            <div className="flex items-center gap-1.5 mb-2">
                              <div className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                              <span className="text-[10px] font-black text-amber-800 uppercase tracking-wider">דוגמאות נפוצות:</span>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              {[
                                'בשר ומוצריו', 'דגים ופירות ים', 'מוצרי חלב',
                                'ביצים ומוצריהן', 'סלטים מוכנים לקירור', 'מזון קפוא',
                                'פירות וירקות חתוכים', 'קינוחי קצפת'
                              ].map(example => (
                                <div key={example} className="flex items-center gap-1 text-[10px] text-amber-700/80 font-medium">
                                  <span className="text-amber-400">•</span>
                                  {example}
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Decorative Arrow */}
                          <div className="absolute -bottom-1.5 left-4 w-3 h-3 bg-white border-r border-b border-stone-100 rotate-45" />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
                <div className="relative group">
                  <input 
                    type="number"
                    value={useByDays || ''}
                    onChange={(e) => {
                      const val = e.target.value ? Number(e.target.value) : undefined;
                      // When manually changing, clear other types of shelf life dates and relevant declarations
                      if (val !== useByDays) {
                        setBestBeforeDays(undefined);
                        setIsShelfLifeFromAi(false);
                        setShelfLifeAiRecommendation(null);
                        
                        // Clear shelf-life related declarations
                        setSelectedDeclarations(prev => prev.filter(id => {
                          const dec = declarations.find(d => d.id === id);
                          const textToTest = dec ? dec.text : id;
                          return !shelfLifeKeywords.some(kw => textToTest.includes(kw));
                        }));
                      }
                      setUseByDays(val);
                    }}
                    className="w-full border rounded-2xl px-5 py-3.5 text-sm font-bold text-stone-900 outline-none focus:ring-4 focus:ring-amber-500/5 focus:border-amber-500 transition-all shadow-sm bg-stone-50 border-stone-100"
                    placeholder="למשל: 7"
                  />
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-[9px] font-black text-stone-300 uppercase">ימים</div>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-1.5">
                    <label className="text-[13px] font-semibold text-slate-600 uppercase tracking-wide block">שימוש לאחר פתיחה (ימים)</label>
                  </div>
                  <span className="text-[8px] font-black px-1.5 py-0.5 bg-stone-100 text-stone-500 rounded uppercase tracking-tighter italic">בטיחות</span>
                </div>
                <div className="relative group">
                  <input 
                    type="number"
                    value={shelfLifeAfterOpeningDays || ''}
                    onChange={(e) => {
                      const val = e.target.value ? Number(e.target.value) : undefined;
                      // When manually changing, clear AI flag and refresh relevant declarations if needed
                      if (val !== shelfLifeAfterOpeningDays) {
                        setIsShelfLifeFromAi(false);
                        setShelfLifeAiRecommendation(null);
                        
                        // Clear shelf-life related declarations? 
                        // User said: "when user changes values... delete... including storage conditions and shelf life declarations"
                        setSelectedDeclarations(prev => prev.filter(id => {
                          const dec = declarations.find(d => d.id === id);
                          const textToTest = dec ? dec.text : id;
                          return !shelfLifeKeywords.some(kw => textToTest.includes(kw));
                        }));
                      }
                      setShelfLifeAfterOpeningDays(val);
                    }}
                    className="w-full border rounded-2xl px-5 py-3.5 text-sm font-bold text-stone-900 outline-none focus:ring-4 focus:ring-emerald-500/5 focus:border-emerald-500 transition-all shadow-sm bg-stone-50 border-stone-100"
                    placeholder="אם רלוונטי"
                  />
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-[9px] font-black text-stone-300 uppercase">ימים</div>
                </div>
              </div>
            </div>

            {/* Toggle: "The date is imprinted on the packaging" */}
            <div className="flex items-center gap-3 bg-stone-50/55 p-4 rounded-2xl border border-stone-100/80 shadow-inner max-w-xl mt-6">
              <input 
                type="checkbox"
                id="isDateOmitedWithImprintText"
                checked={isDateOmitedWithImprintText}
                onChange={(e) => setIsDateOmitedWithImprintText(e.target.checked)}
                className="w-4.5 h-4.5 rounded text-emerald-600 border-stone-300 focus:ring-emerald-500/20 cursor-pointer"
              />
              <label 
                htmlFor="isDateOmitedWithImprintText" 
                className="text-xs font-bold text-stone-700 select-none cursor-pointer flex flex-col text-right pr-1"
              >
                <span>סמן שהטקסט הבא יופיע בתווית במקום התאריכים: "התאריך מוטבע על גבי האריזה"</span>
                <span className="text-[10px] text-stone-400 font-normal mt-0.5 leading-relaxed">לדוגמה במקום תאריך מחושב יוצג: לשימוש עד: התאריך מוטבע על גבי האריזה</span>
              </label>
            </div>
          </div>

          {/* Step Footer */}
          <div className={`p-6 border-t flex flex-col sm:flex-row items-center justify-between gap-4 transition-all duration-500 ${
            activeStep === 'shelf_life' ? 'bg-emerald-50/10 border-emerald-100' : 'bg-stone-50/40 border-stone-100'
          }`}>
            <span className="text-xs font-bold text-stone-500">סוף שלב 7: מידע ותאריכי תפוגה</span>
            <button
              type="button"
              onClick={() => scrollToSection('producer')}
              className="flex items-center gap-1.5 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-emerald-100 hover:-translate-y-0.5 cursor-pointer"
            >
              <span>המשך לשלב הבא: פרטי יצרן/משווק</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Section 4: Producer / Marketer / Importer Details */}
        <div 
          id="entities-section" 
          className={`rounded-[2.5rem] border-2 transition-all duration-500 overflow-hidden bg-white mb-10 ${
            activeStep === 'producer' 
              ? 'border-emerald-500 shadow-[0_10px_30px_rgba(16,185,129,0.08)] ring-4 ring-emerald-500/10' 
              : 'border-stone-200/80 shadow-md'
          }`}
        >
          {/* Step Header */}
          <div className={`p-6 border-b text-right flex items-center justify-between transition-all duration-500 ${
            activeStep === 'producer' ? 'bg-gradient-to-r from-emerald-50/50 via-emerald-50/30 to-emerald-50/10 border-emerald-100' : 'bg-stone-50/80 border-stone-100'
          }`}>
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-2xl flex items-center justify-center border font-bold transition-all duration-500 ${
                activeStep === 'producer' ? 'bg-emerald-600 border-emerald-500 text-white shadow-md shadow-emerald-100' : 'bg-white border-stone-200 text-stone-600'
              }`}>
                8
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-stone-400 block text-right">שלב 8 מתוך 10</span>
                <h3 className="text-base font-black text-stone-800 text-right">פרטי יצרן / משווק / יבואן</h3>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-[10px] font-black px-3 py-1 rounded-full ${
                activeStep === 'producer' ? 'bg-emerald-100 text-emerald-700 animate-pulse' : 'bg-stone-100 text-stone-500'
              }`}>
                {activeStep === 'producer' ? 'שלב פעיל' : 'מעבר לשלב'}
              </span>
            </div>
          </div>

          <div className="p-6 md:p-8 space-y-6 text-right" dir="rtl">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center border border-emerald-100">
                  <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-xs font-black text-stone-900 uppercase tracking-widest">פרטי יצרן, משווק וארץ ייצור</h3>
                <p className="text-[9px] text-stone-400 font-bold uppercase tracking-tighter">כתובות ופרטי התקשרות להצגה על גבי האריזה</p>
              </div>
            </div>

            <div className="bg-stone-50/50 rounded-3xl p-6 border border-stone-100">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                <div className="md:col-span-2 space-y-2">
                  <label className="text-[13px] font-semibold text-slate-600 uppercase tracking-wide block px-1">סוג גורם</label>
                  <select
                    value={newEntity.type}
                    onChange={(e) => setNewEntity({ ...newEntity, type: e.target.value as any })}
                    className="w-full bg-white border border-stone-200 rounded-2xl px-4 py-3 text-sm font-bold text-stone-900 outline-none focus:ring-4 focus:ring-emerald-500/5 focus:border-emerald-500 transition-all"
                  >
                    <option value="manufacturer">יצרן</option>
                    <option value="marketer">חברה משווקת</option>
                    <option value="packer">חברה שארזה</option>
                    <option value="importer">יבואן</option>
                    <option value="origin">ארץ ייצור</option>
                  </select>
                </div>
                <div className="md:col-span-4 space-y-2">
                  <label className="text-[13px] font-semibold text-slate-600 uppercase tracking-wide block px-1">שם / תיאור</label>
                  <input
                    type="text"
                    value={newEntity.name || ''}
                    onChange={(e) => setNewEntity({ ...newEntity, name: e.target.value })}
                    placeholder={newEntity.type === 'origin' ? 'למשל: ישראל' : 'שם החברה...'}
                    className="w-full bg-white border border-stone-200 rounded-2xl px-4 py-3 text-sm font-bold text-stone-900 outline-none focus:ring-4 focus:ring-emerald-500/5 focus:border-emerald-500 transition-all"
                  />
                </div>
                <div className="md:col-span-5 space-y-2">
                  <label className="text-[13px] font-semibold text-slate-600 uppercase tracking-wide block px-1">כתובת / פרטים נוספים</label>
                  <input
                    type="text"
                    value={newEntity.address || ''}
                    onChange={(e) => setNewEntity({ ...newEntity, address: e.target.value })}
                    placeholder="כתובת, טלפון..."
                    className="w-full bg-white border border-stone-200 rounded-2xl px-4 py-3 text-sm font-bold text-stone-900 outline-none focus:ring-4 focus:ring-emerald-500/5 focus:border-emerald-500 transition-all"
                  />
                </div>
                <div className="md:col-span-1">
                  <button
                    onClick={() => {
                      if (newEntity.name) {
                        setRecipeEntities([...recipeEntities, { ...newEntity } as EntityDetail]);
                        setNewEntity({ type: 'manufacturer', name: '', address: '' });
                      }
                    }}
                    disabled={!newEntity.name}
                    className="w-full aspect-square flex items-center justify-center bg-emerald-600/10 text-emerald-600 rounded-2xl border border-emerald-200 hover:bg-emerald-600 hover:text-white disabled:opacity-30 disabled:hover:bg-emerald-600/10 disabled:hover:text-emerald-600 transition-all shadow-sm active:scale-95"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {recipeEntities.length > 0 && (
                <div className="mt-6 flex flex-wrap gap-2">
                  {recipeEntities.map((entity, entityIdx) => (
                    <div 
                      key={`entity-${entityIdx}`}
                      className="group flex items-center gap-3 bg-white border border-stone-200 px-4 py-2 rounded-2xl shadow-sm hover:border-emerald-200 transition-all"
                    >
                      <Building2 className="w-3.5 h-3.5 text-emerald-500" />
                      <div className="flex flex-col">
                        <span className="text-[10px] font-black text-stone-400 uppercase leading-none">
                          {entity.type === 'manufacturer' ? 'יצרן' : 
                           entity.type === 'marketer' ? 'משווק' : 
                           entity.type === 'packer' ? 'אורז' : 
                           entity.type === 'importer' ? 'יבואן' : 'ארץ ייצור'}
                        </span>
                        <span className="text-xs font-bold text-stone-800">{entity.name}</span>
                      </div>
                      <button
                        onClick={() => setRecipeEntities(recipeEntities.filter((_, i) => i !== entityIdx))}
                        className="p-1.5 text-stone-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Step Footer */}
          <div className={`p-6 border-t flex flex-col sm:flex-row items-center justify-between gap-4 transition-all duration-500 ${
            activeStep === 'producer' ? 'bg-emerald-50/10 border-emerald-100' : 'bg-stone-50/40 border-stone-100'
          }`}>
            <span className="text-xs font-bold text-stone-500">סוף שלב 8: פרטי יצרן / משווק / יבואן</span>
            <button
              type="button"
              onClick={() => scrollToSection('kosher')}
              className="flex items-center gap-1.5 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-emerald-100 hover:-translate-y-0.5 cursor-pointer"
            >
              <span>המשך לשלב הבא: הגדרות כשרות</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Section 3: Kosher */}
        <div 
          id="kosher-section" 
          className={`rounded-[2.5rem] border-2 transition-all duration-500 overflow-hidden bg-white mb-10 ${
            activeStep === 'kosher' 
              ? 'border-emerald-500 shadow-[0_10px_30px_rgba(16,185,129,0.08)] ring-4 ring-emerald-500/10' 
              : 'border-stone-200/80 shadow-md'
          }`}
        >
          {/* Step Header */}
          <div className={`p-6 border-b text-right flex items-center justify-between transition-all duration-500 ${
            activeStep === 'kosher' ? 'bg-gradient-to-r from-emerald-50/50 via-emerald-50/30 to-emerald-50/10 border-emerald-100' : 'bg-stone-50/80 border-stone-100'
          }`}>
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-2xl flex items-center justify-center border font-bold transition-all duration-500 ${
                activeStep === 'kosher' ? 'bg-emerald-600 border-emerald-500 text-white shadow-md shadow-emerald-100' : 'bg-white border-stone-200 text-stone-600'
              }`}>
                9
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-stone-400 block text-right">שלב 9 מתוך 10</span>
                <h3 className="text-base font-black text-stone-800 text-right">הגדרות כשרות</h3>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-[10px] font-black px-3 py-1 rounded-full ${
                activeStep === 'kosher' ? 'bg-emerald-100 text-emerald-700 animate-pulse' : 'bg-stone-100 text-stone-500'
              }`}>
                {activeStep === 'kosher' ? 'שלב פעיל' : 'מעבר לשלב'}
              </span>
            </div>
          </div>

          <div className="p-6 md:p-8 space-y-6 text-right" dir="rtl">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center border border-emerald-100">
                  <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-xs font-black text-stone-900 uppercase tracking-widest">כשרות</h3>
                <p className="text-[9px] text-stone-400 font-bold uppercase tracking-tighter">ניהול השגחות וכשרויות להצגה בתווית</p>
              </div>
            </div>

            <div className="bg-stone-50/50 rounded-3xl p-6 border border-stone-100 space-y-6">
              {/* סיווג כשרות */}
              <div className="space-y-3 text-right">
                <label className="text-[13px] font-black text-slate-700 uppercase tracking-wide block px-1">סיווג כשרות המתכון</label>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { id: 'parve', label: 'פרווה', color: 'border-emerald-200 text-emerald-850 bg-emerald-50/40 hover:bg-emerald-50/70', activeColor: 'bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-100' },
                    { id: 'dairy', label: 'חלבי', color: 'border-blue-200 text-blue-850 bg-blue-50/40 hover:bg-blue-50/70', activeColor: 'bg-blue-600 text-white border-blue-600 shadow-md shadow-blue-100' },
                    { id: 'meat', label: 'בשרי', color: 'border-amber-200 text-amber-850 bg-amber-50/40 hover:bg-amber-50/70', activeColor: 'bg-amber-600 text-white border-amber-600 shadow-md shadow-amber-100' },
                    { id: null, label: 'אין סיווג', color: 'border-stone-200 text-stone-600 bg-stone-100/55 hover:bg-stone-100', activeColor: 'bg-stone-800 text-white border-stone-800 shadow-sm' }
                  ].map((opt) => {
                    const isSelected = kosherType === opt.id;
                    return (
                      <button
                        key={opt.id === null ? 'none' : opt.id}
                        type="button"
                        onClick={() => setKosherType(opt.id as any)}
                        className={`py-2.5 px-3 rounded-xl border text-xs font-black transition-all duration-150 text-center flex items-center justify-center cursor-pointer ${
                          isSelected ? opt.activeColor : `${opt.color} hover:scale-[1.02]`
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="h-px bg-stone-200/60" />

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                <div className="md:col-span-11 space-y-2">
                  <label className="text-[13px] font-semibold text-slate-600 uppercase tracking-wide block px-1">סוג כשרות</label>
                  <select
                    value={selectedKosherTemp}
                    onChange={(e) => setSelectedKosherTemp(e.target.value)}
                    className="w-full bg-white border border-stone-200 rounded-2xl px-4 py-3 text-sm font-bold text-stone-900 outline-none focus:ring-4 focus:ring-emerald-500/5 focus:border-emerald-500 transition-all"
                  >
                    <option value="">בחר סוג כשרות להוספה...</option>
                    <optgroup label="ישראל">
                      <option value="כשר פרווה - רבנות">כשר פרווה - רבנות</option>
                      <option value="כשר חלבי - רבנות">כשר חלבי - רבנות</option>
                      <option value="כשר בשרי - רבנות">כשר בשרי - רבנות</option>
                      <option value="כשר למהדרין">כשר למהדרין</option>
                      <option value="בד״ץ העדה החרדית">בד״ץ העדה החרדית</option>
                      <option value="בד״ץ בית יוסף">בד״ץ בית יוסף</option>
                      <option value="בד״ץ חתם סופר">בד״ץ חתם סופר</option>
                      <option value="בד״ץ מחזיקי הדת">בד״ץ מחזיקי הדת</option>
                      <option value="בד״ץ שארית ישראל">בד״ץ שארית ישראל</option>
                      <option value="בד״ץ יורה דעה (הרב מחפוד)">בד״ץ יורה דעה (הרב מחפוד)</option>
                      <option value="בד״ץ אגודת ישראל">בד״ץ אגודת ישראל</option>
                    </optgroup>
                    <optgroup label="חו״ל">
                      <option value="כשרות OU">כשרות OU</option>
                      <option value="כשרות OK">כשרות OK</option>
                      <option value="כשרות Star-K">כשרות Star-K</option>
                    </optgroup>
                    <optgroup label="אחר">
                      <option value="כשרות מוסלמית (חלאל)">כשרות מוסלמית (חלאל)</option>
                      <option value="ללא כשרות">ללא כשרות</option>
                    </optgroup>
                  </select>
                </div>
                <div className="md:col-span-1">
                  <button
                    onClick={() => {
                      if (selectedKosherTemp && !kosherCertifications.includes(selectedKosherTemp)) {
                        setKosherCertifications([...kosherCertifications, selectedKosherTemp]);
                        setSelectedKosherTemp('');
                      }
                    }}
                    disabled={!selectedKosherTemp || kosherCertifications.includes(selectedKosherTemp)}
                    className="w-full aspect-square flex items-center justify-center bg-emerald-600/10 text-emerald-600 rounded-2xl border border-emerald-200 hover:bg-emerald-600 hover:text-white disabled:opacity-30 disabled:hover:bg-emerald-600/10 disabled:hover:text-emerald-600 transition-all shadow-sm active:scale-95"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {kosherCertifications.length > 0 && (
                <div className="mt-6 flex flex-wrap gap-2">
                  {kosherCertifications.map((cert, certIdx) => (
                    <div 
                      key={`cert-${certIdx}`}
                      className="group flex items-center gap-3 bg-white border border-stone-200 px-4 py-2 rounded-2xl shadow-sm hover:border-emerald-200 transition-all"
                    >
                      <span className="text-xs font-bold text-stone-800">{cert}</span>
                      <button
                        onClick={() => setKosherCertifications(kosherCertifications.filter((_, i) => i !== certIdx))}
                        className="p-1.5 text-stone-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Step Footer */}
          <div className={`p-6 border-t flex flex-col sm:flex-row items-center justify-between gap-4 transition-all duration-500 ${
            activeStep === 'kosher' ? 'bg-emerald-50/10 border-emerald-100' : 'bg-stone-50/40 border-stone-100'
          }`}>
            <span className="text-xs font-bold text-stone-500">סוף שלב 9: הגדרות כשרות</span>
            <button
              type="button"
              onClick={() => scrollToSection('label_design')}
              className="flex items-center gap-1.5 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-emerald-100 hover:-translate-y-0.5 cursor-pointer"
            >
              <span>המשך לשלב הבא: ניהול בניית תווית</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Nutrition Label Block - Integrated */}
        <div 
          id="preview-section" 
          className={`rounded-[2.5rem] border-2 transition-all duration-500 overflow-hidden bg-white mb-10 ${
            activeStep === 'label_design' 
              ? 'border-emerald-500 shadow-[0_10px_30px_rgba(16,185,129,0.08)] ring-4 ring-emerald-500/10' 
              : 'border-stone-200/80 shadow-md'
          }`}
        >
          {/* Step Header */}
          <div className={`p-6 border-b text-right flex items-center justify-between transition-all duration-500 ${
            activeStep === 'label_design' ? 'bg-gradient-to-r from-emerald-50/50 via-emerald-50/30 to-emerald-50/10 border-emerald-100' : 'bg-stone-50/80 border-stone-100'
          }`}>
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-2xl flex items-center justify-center border font-bold transition-all duration-500 ${
                activeStep === 'label_design' ? 'bg-emerald-600 border-emerald-500 text-white shadow-md shadow-emerald-100' : 'bg-white border-stone-200 text-stone-600'
              }`}>
                10
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-stone-400 block text-right">שלב 10 מתוך 10</span>
                <h3 className="text-base font-black text-stone-800 text-right">ניהול בניית תווית</h3>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-[10px] font-black px-3 py-1 rounded-full ${
                activeStep === 'label_design' ? 'bg-emerald-100 text-emerald-700 animate-pulse' : 'bg-stone-100 text-stone-500'
              }`}>
                {activeStep === 'label_design' ? 'שלב פעיל' : 'מעבר לשלב'}
              </span>
            </div>
          </div>

          <div className="p-4 md:p-6 text-right" dir="rtl">
            <div className="p-4 md:p-6 bg-stone-50/50 rounded-2xl">
              {selectedIngredients.length > 0 ? (
                <NutritionLabel 
                  servingSizes={servingSizes}
                  onRemoveServing={(id) => setServingSizes(servingSizes.filter(s => s.id !== id))}
                  selectedNutrients={selectedLabelNutrients}
                  getLabelValue={getLabelValue}
                  onFocusSection={handleFocusSection}
                  activeStep={activeStep}
                  onSaveVersion={(currentRecipeId || initialRecipe?.id) ? handleSaveLabelVersion : undefined}
                  labelVersions={labelVersions}
                  onLoadVersion={handleLoadLabelVersion}
                  isArabicEnabledProp={isArabicEnabled}
                  onArabicEnabledChange={setIsArabicEnabled}
                  ingredients={selectedIngredients}
                  totalWeight={totalWeight}
                  netWeight={netWeight}
                  isPrintIngredientsEnabled={isPrintIngredientsEnabled}
                  setIsPrintIngredientsEnabled={setIsPrintIngredientsEnabled}
                  isPrintLabelEnabled={isPrintLabelEnabled}
                  setIsPrintLabelEnabled={setIsPrintLabelEnabled}
                  isPrintFopEnabled={isPrintFopEnabled}
                  setIsPrintFopEnabled={setIsPrintFopEnabled}
                  isPrintAllergensEnabled={isPrintAllergensEnabled}
                  setIsPrintAllergensEnabled={setIsPrintAllergensEnabled}
                  isPrintDeclarationsEnabled={isPrintDeclarationsEnabled}
                  setIsPrintDeclarationsEnabled={setIsPrintDeclarationsEnabled}
                  allergenUsage={allergenUsage}
                  containsAllergens={containsAllergens}
                  mayContainAllergens={mayContainAllergens}
                  allergens={expandedAllergens}
                  kosherCertifications={kosherCertifications}
                  kosherType={kosherType}
                  isPrintKosherEnabled={isPrintKosherEnabled}
                  setIsPrintKosherEnabled={setIsPrintKosherEnabled}
                  isPrintEntitiesEnabled={isPrintEntitiesEnabled}
                  setIsPrintEntitiesEnabled={setIsPrintEntitiesEnabled}
                  isPrintPreparationInstructionsEnabled={isPrintPreparationInstructionsEnabled}
                  setIsPrintPreparationInstructionsEnabled={setIsPrintPreparationInstructionsEnabled}
                  selectedDeclarations={selectedDeclarations}
                  declarations={declarations}
                  isIngredientInProductName={isIngredientInProductName}
                  showServingOnLabel={showServingOnLabel}
                  isLiquid={isLiquid}
                  recipeDensity={recipeDensity}
                  recipeName={name}
                  recipeDescription={labelInstructions}
                  entities={recipeEntities}
                  useByDays={useByDays}
                  bestBeforeDays={bestBeforeDays}
                  shelfLifeAfterOpeningDays={shelfLifeAfterOpeningDays}
                  productionDate={productionDate}
                  onShelfLifeChange={(data) => {
                    if (data.useByDays !== undefined) setUseByDays(data.useByDays);
                    if (data.bestBeforeDays !== undefined) setBestBeforeDays(data.bestBeforeDays);
                    if (data.shelfLifeAfterOpeningDays !== undefined) setShelfLifeAfterOpeningDays(data.shelfLifeAfterOpeningDays);
                  }}
                  onDeclarationsChange={(newDecs) => setSelectedDeclarations(newDecs)}
                  isPrintExpirationEnabled={isPrintExpirationEnabled}
                  setIsPrintExpirationEnabled={setIsPrintExpirationEnabled}
                  isDateOmitedWithImprintText={isDateOmitedWithImprintText}
                  setIsDateOmitedWithImprintText={setIsDateOmitedWithImprintText}
                  shelfLifeAiRecommendation={shelfLifeAiRecommendation}
                  isShelfLifeFromAi={isShelfLifeFromAi}
                  calorieCalculationMethod={calorieCalculationMethod}
                  setCalorieCalculationMethod={setCalorieCalculationMethod}
                  energyValues={energyValues}
                  aiError={aiError}
                  setAiError={setAiError}
                  onShowCalculationDetails={handleShowCalculationFromLabel}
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

          {/* Step Footer */}
          <div className={`p-6 border-t flex flex-col sm:flex-row items-center justify-between gap-4 transition-all duration-500 ${
            activeStep === 'label_design' ? 'bg-emerald-50/10 border-emerald-100' : 'bg-stone-50/40 border-stone-100'
          }`}>
            <span className="text-xs font-bold text-stone-500">סוף שלב 10: ניהול בניית תווית</span>
            <span className="text-xs text-stone-400 font-semibold">המתכון הושלם בהצלחה ומוכן לייצור!</span>
          </div>
        </div>

          </div>
        </div>
      </div>
    </div>

      {/* Footer */}
      {readOnly && (
        <div className="px-8 py-5 bg-stone-50 border-t border-stone-200 flex justify-end gap-4 shrink-0">
          <button 
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 text-stone-600 font-bold hover:bg-stone-100 rounded-xl transition-all border border-stone-200 cursor-pointer"
          >
            סגור
          </button>
        </div>
      )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Minimized Floating Bar */}
      {isMinimized && (
        <div 
          className="fixed bottom-6 right-6 z-[60000] flex items-center gap-4 bg-stone-900 border border-stone-800 shadow-2xl p-4 rounded-[1.5rem] text-white animate-in slide-in-from-bottom-5 duration-300"
          dir="rtl"
        >
          <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center shrink-0 shadow-md shadow-emerald-900/20">
            <ChefHat className="w-5 h-5 text-white" />
          </div>
          <div className="flex flex-col min-w-[120px] max-w-[200px] select-none text-right">
            <span className="text-[10px] text-stone-400 font-extrabold uppercase tracking-widest">עריכת מתכון פעילה</span>
            <span className="text-sm font-bold truncate text-white" title={name}>{name || 'מתכון ללא שם'}</span>
          </div>
          <div className="flex items-center gap-2 border-r border-stone-800 pr-4 mr-2">
            <button
              type="button"
              onClick={() => setIsMinimized(false)}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black rounded-lg transition-all flex items-center gap-1.5 cursor-pointer shadow-md shadow-emerald-900/10"
              title="שחזר חלון"
            >
              <Maximize2 className="w-3.5 h-3.5 shrink-0" />
              <span>שחזר</span>
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="p-2 bg-stone-800 hover:bg-stone-750 text-stone-300 hover:text-white rounded-lg transition-all cursor-pointer disabled:opacity-50"
              title="שמירה מהירה"
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleHeaderClose}
              className="p-2 bg-stone-800 hover:bg-rose-950 hover:text-rose-400 text-stone-400 rounded-lg transition-all cursor-pointer"
              title="סגור מתכון"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

    {/* Exit Confirmation Modal */}
    <AnimatePresence>
      {showExitConfirm && (
        <div className="fixed inset-0 z-[120000] flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm pointer-events-auto" dir="rtl">
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl p-8 border border-stone-100 animate-in fade-in zoom-in-95 duration-200"
          >
            <div className="w-14 h-14 bg-amber-50 rounded-2xl flex items-center justify-center text-amber-600 mx-auto mb-6">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-black text-stone-900 mb-2 text-center font-rubik">השינויים האחרונים במתכון לא נשמרו</h3>
            <p className="text-sm text-stone-500 mb-8 text-center leading-relaxed font-semibold">
              האם ברצונך לשמור את השינויים שביצעת במתכון לפני היציאה?
            </p>
            
            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={async () => {
                  setShowExitConfirm(false);
                  await handleSave();
                }}
                className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl text-sm transition-all shadow-lg shadow-emerald-200 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>כן, שמור שינויים</span>
              </button>
              
              <button
                type="button"
                onClick={() => {
                  setShowExitConfirm(false);
                  onClose();
                }}
                className="w-full py-3.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-extrabold rounded-xl text-sm transition-all border border-rose-100 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>צא ללא שמירה</span>
              </button>
              
              <button
                type="button"
                onClick={() => setShowExitConfirm(false)}
                className="w-full py-3.5 bg-stone-100 hover:bg-stone-200 text-stone-600 font-extrabold rounded-xl text-sm transition-all flex items-center justify-center gap-1 cursor-pointer"
              >
                <span>ביטול (חזור לעריכה)</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>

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
                  {selectedIngredients.filter(ing => !ing.isServingScenario).map((ing, idx, arr) => {
                    // Check if this ingredient contains any of the selected "contains" allergens
                    const isAllergen = allergens.some(a => {
                      if (!containsAllergens.includes(a.id!)) return false;
                      const usage = allergenUsage[a.id!];
                      return usage?.contains.has(ing.nameHe);
                    });
                    
                    const qidPct = Math.round((ing.weight / (totalWeight || 1)) * 100);
                    const isQidNeeded = ing.showQidOnLabel !== undefined ? ing.showQidOnLabel : isIngredientInProductName(ing.nameHe);
                    const qidValue = isQidNeeded ? ` (${qidPct}%)` : '';
                    
                    return (
                      <span key={`${ing.instanceId || idx}`} style={{ fontWeight: isAllergen ? 'bold' : 'normal' }}>
                        {ing.nameHe}{qidValue}{idx < arr.length - 1 ? ', ' : '.'}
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
                        {containsAllergens.map(id => expandedAllergens.find(a => a.id === id)?.name_he || id).join(', ')}.
                      </div>
                    )}
                    {mayContainAllergens.length > 0 && (
                      <div style={{ marginTop: '0.5mm' }}>
                        <span style={{ fontWeight: 'bold' }}>עלול להכיל: </span>
                        {mayContainAllergens.map(id => expandedAllergens.find(a => a.id === id)?.name_he || id).join(', ')}.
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
                        <React.Fragment key={req.item_he}>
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

                {/* Date & Storage */}
                {isPrintExpirationEnabled && (
                  <div style={{ fontSize: `${fonts.date}mm`, marginTop: '1mm', borderTop: '0.1mm dashed black', paddingTop: '1mm' }}>
                    <div style={{ fontWeight: 'bold', marginBottom: '0.5mm' }}>תאריכי ייצור ותפוגה:</div>
                    {isDateOmitedWithImprintText ? (
                      <>
                        תאריך ייצור: התאריך מוטבע על גבי האריזה ({new Date().toLocaleDateString('he-IL')})
                        <br />
                        {bestBeforeDays ? (
                          <span>עדיף להשתמש לפני: התאריך מוטבע על גבי האריזה ({new Date(Date.now() + bestBeforeDays * 86400000).toLocaleDateString('he-IL')})</span>
                        ) : (
                          <span>לשימוש עד: התאריך מוטבע על גבי האריזה ({useByDays ? new Date(Date.now() + useByDays * 86400000).toLocaleDateString('he-IL') : "____"})</span>
                        )}
                      </>
                    ) : (
                      <>
                        תאריך ייצור: {new Date().toLocaleDateString('he-IL')}
                        <br />
                        {useByDays ? (
                          <span>לשימוש עד: {new Date(Date.now() + useByDays * 86400000).toLocaleDateString('he-IL')}</span>
                        ) : bestBeforeDays ? (
                          <span>עדיף להשתמש לפני: {new Date(Date.now() + bestBeforeDays * 86400000).toLocaleDateString('he-IL')}</span>
                        ) : (
                          <span>לשימוש עד: ____</span>
                        )}
                      </>
                    )}
                    
                    {(selectedDeclarations.length > 0) && (
                      <div style={{ marginTop: '1mm', borderTop: '0.1mm solid #eee', paddingTop: '1mm' }}>
                        <div style={{ fontWeight: 'bold', marginBottom: '0.5mm' }}>תנאי אחסון והצהרות חיי מדף:</div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1mm' }}>
                          {(() => {
                            const shelfLifeKeywords = ['קירור', 'הקפאה', 'יבש', 'מוצל', 'פתיחה', 'תאריך', 'תוקף', 'אחסון', 'טמפרטורה', 'סגור'];
                            let decs = selectedDeclarations.map(id => declarations.find(d => d.id === id)?.text || id)
                              .filter(text => shelfLifeKeywords.some(kw => text.includes(kw)));
                            
                            if (shelfLifeAfterOpeningDays) {
                              decs.push(`מומלץ לצרוך בתוך ${shelfLifeAfterOpeningDays} ימים מהפתיחה`);
                            }
                            
                            return Array.from(new Set(decs)).join(', ');
                          })()}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Declarations (Choking Warnings, Regulatory Claims, General) */}
                {isPrintDeclarationsEnabled && selectedDeclarations.length > 0 && (
                  <div style={{ fontSize: `${fonts.date || 2.5}mm`, marginTop: '1mm', borderTop: '0.1mm dashed black', paddingTop: '1mm' }}>
                    {(() => {
                      const warningKeywords = ["אזהרה", "חנק", "סכנה", "تحذير"];
                      const kosherKeywords = ["כשר", "חלבי", "פרווה", "בשרי", "רבנות", 'בד"צ', "חוג", "השגחת", "מהדרין"];
                      const shelfLifeKeywords = ["קירור", "הקפאה", "יבש", "מוצל", "פתיחה", "תאריך", "תוקף", "אחסון", "טמפרטורה", "סגור"];

                      const warningsList: string[] = [];
                      const shelfLifeList: string[] = [];
                      const othersList: string[] = [];

                      selectedDeclarations.forEach((id) => {
                        const decl = declarations.find((d) => d.id === id);
                        let text = decl?.text || id;
                        if (text === "אזהרה: סכנת חנק לילדים מתחת לגיל 5" || (text.includes("סכנת חנק") && !text.includes("خطر الاختناק"))) {
                          text = `אזהרה: סכנת חנק לילדים מתחת לגיל 5 / تحذير: خطر الاختناق للأطفال دون سن 5 سنوات`;
                        }

                        if (warningKeywords.some((kw) => text.includes(kw))) {
                          warningsList.push(text);
                        } else if (shelfLifeKeywords.some((kw) => text.includes(kw))) {
                          shelfLifeList.push(text);
                        } else if (!kosherKeywords.some((kw) => text.includes(kw))) {
                          othersList.push(text);
                        }
                      });

                      if (shelfLifeAfterOpeningDays) {
                        const openingText = `מומלץ לצרוך בתוך ${shelfLifeAfterOpeningDays} ימים מהפתיחה`;
                        if (!shelfLifeList.includes(openingText)) {
                          shelfLifeList.push(openingText);
                        }
                      }

                      return (
                        <>
                          {warningsList.length > 0 && (
                            <div style={{ border: '0.4mm solid black', padding: '0.8mm', marginBottom: '1mm', textAlign: 'center', fontWeight: 'bold' }}>
                              ⚠️ {warningsList.join(", ")}
                            </div>
                          )}
                          {shelfLifeList.length > 0 && (
                            <div style={{ marginBottom: '1mm' }}>
                              <strong>תנאי אחסון והצהרות חיי מדף:</strong> {shelfLifeList.join(", ")}
                            </div>
                          )}
                          {othersList.length > 0 && (
                            <div>
                              <strong>הצהרות נוספות / סימון חובה:</strong> {othersList.join(", ")}
                            </div>
                          )}
                        </>
                      );
                    })()}
                  </div>
                )}

                {/* Kosher section */}
                {isPrintKosherEnabled && (kosherType || kosherCertifications.length > 0) && (
                  <div style={{ fontSize: `${fonts.date || 2.5}mm`, marginTop: '1mm', borderTop: '0.1mm dashed black', paddingTop: '1mm' }}>
                    {(() => {
                      let typeText = "";
                      if (kosherType === "parve") typeText = "פרווה";
                      if (kosherType === "dairy") typeText = "חלבי";
                      if (kosherType === "meat") typeText = "בשרי";
                      
                      return (
                        <div>
                          <strong>כשרות:</strong> {typeText ? <span style={{ fontWeight: 'black', border: '0.1mm solid black', padding: '0.1mm 1mm', marginLeft: '1.5mm', display: 'inline-block' }}>כשר {typeText}</span> : ""}
                          {kosherCertifications.length > 0 && <span style={{ fontStyle: 'italic' }}>בהשגחת {kosherCertifications.join(", ")}</span>}
                        </div>
                      );
                    })()}
                  </div>
                )}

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
    {renderCalculationModal()}
    {renderPrepInstructionsModal()}
    {renderLabelInstructionsModal()}
  </>
);
};
