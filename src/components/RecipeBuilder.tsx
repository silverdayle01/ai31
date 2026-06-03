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
import { collection, addDoc, updateDoc, doc, serverTimestamp, setDoc, query, where, getDocs, orderBy, onSnapshot } from 'firebase/firestore';
import { Food, Recipe, RecipeIngredient, CookingFactor, FoodAdditive, FoodCategory, AdditiveLimit, SubIngredient, FoodNutrient, AllergenMaster, AllergenKeyword, LabelVersion, Declaration, EntityDetail, CustomServing } from '../types';
import { ALL_NUTRIENTS, MANDATORY_NUTRIENTS } from '../constants/nutrients';
import { CATEGORIES, getCategoryHebrew as getStandardCategoryHebrew, normalizeCategory } from '../constants/categories';
import { NUTRITION_LABELING_REQUIREMENTS, LabelRequirement } from '../constants/labelingRequirements';
import { NutritionLabel } from './NutritionLabel';
import { AllergenLabel } from './AllergenLabel';
import { AuditReport } from './AuditReport';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

// AI helper for server-side analysis
const formatAiError = (error: any): string => {
  if (!error) return 'אירעה שגיאה בחיבור לשרת ה-AI. אנא נסה שוב.';
  const msg = typeof error === 'string' ? error : (error.message || '').toString();
  const lowercaseMsg = msg.toLowerCase();
  
  if (lowercaseMsg.includes('quota') || lowercaseMsg.includes('exhausted') || lowercaseMsg.includes('limit') || lowercaseMsg.includes('429')) {
    return 'חריגה ממכסת הקריאות של ה-AI (Gemini 3.5 Flash). כדי למנוע את הפסקת השירות עבור המשתמשים, באפשרותכם להפעיל מסלול בתשלום (Pay-as-you-go) ב-Google AI Studio על ידי הגדרת כרטיס אשראי לפרויקט.';
  }
  if (lowercaseMsg.includes('api key') || lowercaseMsg.includes('missing_api_key') || lowercaseMsg.includes('מפתח') || lowercaseMsg.includes('key')) {
    return 'מפתח ה-Gemini API אינו מוגדר כראוי או חסר במערכת. אנא ודאו שטענתם מפתח תקני ב-AI Studio Settings.';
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
      headers: { 'Content-Type': 'application/json' },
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
  const [nameArabic, setNameArabic] = useState<string>('');
  const [isPublic, setIsPublic] = useState(initialRecipe?.isPublic || false);
  const [sharedWith, setSharedWith] = useState<string[]>(initialRecipe?.sharedWith || []);
  const [showSharingPanel, setShowSharingPanel] = useState(false);
  const [totalWeight, setTotalWeight] = useState<number>(0);
  const [netWeight, setNetWeight] = useState<number | undefined>(undefined);
  const [selectedCookingFactorId, setSelectedCookingFactorId] = useState<string>('');
  const [selectedFoodCategoryId, setSelectedFoodCategoryId] = useState<string>('');
  const [selectedIngredients, setSelectedIngredients] = useState<RecipeIngredient[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchCategory, setSearchCategory] = useState<string>('הכל');
  const [searchSource, setSearchSource] = useState<string>('all');
  const [isFilterPopoverOpen, setIsFilterPopoverOpen] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showNutrientsSummary, setShowNutrientsSummary] = useState(false);
  const [showCalculationDetails, setShowCalculationDetails] = useState<{ nutrientId: string, label: string, unit: string, targetWeight?: number } | null>(null);
  const [servingSizes, setServingSizes] = useState<CustomServing[]>([]);
  const [newServingDesc, setNewServingDesc] = useState('');
  const [newServingWeight, setNewServingWeight] = useState<number | undefined>(undefined);
  const [newServingNum, setNewServingNum] = useState<number | undefined>(undefined);
  const [currentServingInput, setCurrentServingInput] = useState<number>(100);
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
  const [isLiquid, setIsLiquid] = useState<boolean>(false);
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
          (item.eNumber && item.eNumber.toLowerCase().includes(query)) ||
          (item.technologicalRole && item.technologicalRole.toLowerCase().includes(query)) ||
          (item.brand && item.brand.toLowerCase().includes(query))
        );
      });
  }, [selectedIngredients, ingredientFilterQuery]);
  const visibleNutrients = isTableColumnsExpanded 
    ? ALL_NUTRIENTS 
    : MANDATORY_NUTRIENTS.filter(n => n.id === 'water_g' || n.id === 'energy_kcal');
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
        2. דרישת QUID (סימון כמותי של רכיבים): 
           - אם שם המזון מדגיש רכיבי מזון מיוחדים בשמו (למשל: "עוגת שוקולד עם אגוזים"), חובה לציין את אחוז הרכיב בסוגריים בשם המוצר, צמוד לשם הרכיב.
           - עליך להשתמש באחוזים המדויקים שסופקו לך ברשימת הרכיבים עבור הרכיבים המודגשים.
        3. פטור מדרישת QUID במקרה שהמוצר בנוי מרכיב אחד בלבד:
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

      const result = await callAiAnalyze(prompt, { responseSchema });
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

  const isIngredientInProductName = (ingName: string | undefined) => {
    if (selectedIngredients.length <= 1) return false;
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
    if (!currentName || ingredients.length === 0) return currentName;
    
    if (ingredients.length === 1) {
      // In case there is only 1 ingredient, there is no need to indicate QUID on the recipe name.
      // Clean up any existing QUID (e.g. "Honey (100%)" or "Honey 100%" to just "Honey")
      let cleanName = currentName;
      cleanName = cleanName.replace(/\s*\(\s*\d+(?:\.\d+)?\s*%\s*\)/g, '');
      cleanName = cleanName.replace(/\s*\d+(?:\.\d+)?\s*%/g, '');
      return cleanName;
    }
    
    let updatedName = currentName;
    const currentNet = netW || totalW;
    if (currentNet <= 0) return currentName;
    
    // Sort ingredients by length of name descending to process longer/more specific phrases first
    const sortedIngs = [...ingredients]
      .filter(ing => ing && ing.nameHe)
      .sort((a, b) => b.nameHe.length - a.nameHe.length);
    
    for (const ing of sortedIngs) {
      const calculatedPct = Math.round((ing.weight / currentNet) * 100);
      const correctQidStr = `(${calculatedPct}%)`;
      
      const ingNameHeNorm = ing.nameHe.trim();
      
      // Check for exact substring first
      if (updatedName.includes(ingNameHeNorm)) {
        const escapedIng = ingNameHeNorm.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
        const regexWithParens = new RegExp(`(${escapedIng})\\s*\\(\\s*\\d+(?:\\.\\d+)?\\s*%\\s*\\)`, 'i');
        const regexWithoutParens = new RegExp(`(${escapedIng})\\s*\\d+(?:\\.\\d+)?\\s*%`, 'i');
        
        if (regexWithParens.test(updatedName)) {
          updatedName = updatedName.replace(regexWithParens, `$1 ${correctQidStr}`);
        } else if (regexWithoutParens.test(updatedName)) {
          updatedName = updatedName.replace(regexWithoutParens, `$1 ${correctQidStr}`);
        } else {
          const insertRegex = new RegExp(`(${escapedIng})`, 'i');
          updatedName = updatedName.replace(insertRegex, `$1 ${correctQidStr}`);
        }
        continue;
      }
      
      // Check significant words for partial / typos matching
      const ingWords = ingNameHeNorm.split(/[\s,.\-()]+/).filter(w => w.length >= 3);
      if (ingWords.length === 0) continue;
      
      const nameWords = updatedName.split(/\s+/);
      let startIndex = -1;
      let endIndex = -1;
      
      for (let i = 0; i < nameWords.length; i++) {
        const cleanWord = nameWords[i].replace(/[.,\-()]/g, '').trim();
        if (!cleanWord) continue;
        
        const matchesAnyIngWord = ingWords.some(iWord => {
          return cleanWord.includes(iWord) || iWord.includes(cleanWord) || getLevenshteinDistance(cleanWord, iWord) <= 1;
        });
        
        if (matchesAnyIngWord) {
          if (startIndex === -1) {
            startIndex = i;
          }
          endIndex = i;
        } else {
          if (startIndex !== -1) {
            break;
          }
        }
      }
      
      if (startIndex !== -1 && endIndex !== -1) {
        if (endIndex + 1 < nameWords.length) {
          const nextWord = nameWords[endIndex + 1];
          if (/^\(?[0-9]+%?\)?[.,]?$/.test(nextWord) || nextWord.includes('%')) {
            endIndex++;
          }
        }
        
        updatedName = [
          ...nameWords.slice(0, startIndex),
          `${ingNameHeNorm} ${correctQidStr}`,
          ...nameWords.slice(endIndex + 1)
        ].join(' ');
      }
    }
    
    return updatedName;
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
    selectedIngredients.forEach(ing => {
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

    selectedIngredients.forEach(ing => {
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
        explanation += `זוהה במאגר עבור: ${uniqueDbIngs.join(', ')}`;
      }

      if (!explanation) {
        explanation = `זוהה ברכיבים: ${containsIngs.join(', ')}`;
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
        explanation: `עלול להכיל (הצהרת ספק) ברכיבים: ${mayContainIngs.join(', ')}`,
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
    if (selectedIngredients.length === 0) return false;

    // 1. Swallowing / choking fruit or candy check
    const chokingKeywords = [
      'ענבים', 'פופקורן', 'סוכריות קשות', 'סוכריה קשה', 'צימוק', 'צימוקים', 'חמוציות', 'עגבניות שרי'
    ];
    const hasWholeChokingFruitOrCandy = selectedIngredients.some(ing => {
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
    const hasWholeNutInIngredients = selectedIngredients.some(ing => {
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

  // Keep the commercial recipe name synchronized with QUID percentages and exact spelling of ingredient names
  useEffect(() => {
    setName(prevName => {
      if (!prevName) return prevName;
      const synced = autoSyncRecipeName(prevName, selectedIngredients, netWeight, totalWeight);
      return synced !== prevName ? synced : prevName;
    });
  }, [selectedIngredients, netWeight, totalWeight]);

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
      setNameArabic(initialRecipe.nameArabic || '');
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
      setIsLiquid(initialRecipe.isLiquid || false);
      setIsShelfLifeFromAi(initialRecipe.isShelfLifeFromAi || false);
      setShelfLifeAiRecommendation(initialRecipe.shelfLifeAiRecommendation || null);
      setIsComplianceApplied(initialRecipe.isComplianceApplied || false);
      setComplianceResult(initialRecipe.complianceResult || null);
      setNameBeforeCompliance(null);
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
      setIsLiquid(false);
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
      const normalizedFCategory = normalizeCategory(f.category);
      const matchesCategory = searchCategory === 'הכל' || normalizedFCategory === searchCategory;
      const matchesSource = searchSource === 'all' || f.source === searchSource;
      if (!matchesCategory || !matchesSource) return false;

      // Strictly query against additional aliases ("כינויים נוספים"), NOT by the food item's name
      const aliasMatch = f.aliases?.he?.some(a => a.toLowerCase().includes(term));

      return aliasMatch;
    }).map(f => {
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
    ).map(a => ({ type: 'additive' as const, data: a, matchedName: `${a.e_number} - ${a.name_he}` }));

    const combined = [...foodResults, ...additiveResults];
    const seenNames = new Set<string>();
    const uniqueResults = [];

    for (const item of combined) {
      const nameKey = String(item.matchedName).trim().toLowerCase();
      if (!seenNames.has(nameKey)) {
        seenNames.add(nameKey);
        uniqueResults.push(item);
      }
    }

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
            if (!nextContains.includes(subId)) {
              nextContains.push(subId);
              const mcIdx = nextMayContain.indexOf(subId);
              if (mcIdx !== -1) nextMayContain.splice(mcIdx, 1);
              
              nextExplanations[subId] = {
                source: 'ingredient',
                explanation: `הרכיב "${ing.nameHe}" מוגדר במערכת כמכיל אלרגן זה`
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
            if (!nextContains.includes(subId) && !nextMayContain.includes(subId)) {
              nextMayContain.push(subId);
              nextExplanations[subId] = {
                source: 'ingredient',
                explanation: `הצהרת ספק: הרכיב "${ing.nameHe}" עלול להכיל אלרגן זה`
              };
            }
          });
        });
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
    if (onAiAnalysisRun) {
      const allowed = await onAiAnalysisRun();
      if (!allowed) return;
    }

    setIsAiLoading(true);
    setAiError(null);
    try {
      const ingredientDetailsList = selectedIngredients.map(ing => {
        const food = foods.find(f => f.id === ing.foodId);
        const containsList = Array.from(new Set([
          ...(food?.containsAllergens || []),
          ...((ing as any).containsAllergens || []),
          ...((ing as any).contains_allergens || [])
        ]));
        const mayContainList = Array.from(new Set([
          ...(food?.mayContainAllergens || []),
          ...((ing as any).mayContainAllergens || []),
          ...((ing as any).may_contain_allergens || [])
        ]));

        const containsNames = containsList
          .map(id => {
            const resolved = expandedAllergens.find(a => a.id === id);
            return resolved ? resolved.name_he : id;
          })
          .filter(Boolean)
          .join(', ');
        const mayContainNames = mayContainList
          .map(id => {
            const resolved = expandedAllergens.find(a => a.id === id);
            return resolved ? resolved.name_he : id;
          })
          .filter(Boolean)
          .join(', ');

        let detailStr = `- רכיב: "${ing.nameHe}"`;
        if (containsNames) {
          detailStr += ` (הגדרת רכיב - מכיל: ${containsNames})`;
        }
        if (mayContainNames) {
          detailStr += ` (הגדרת רכיב - עלול להכיל: ${mayContainNames})`;
        }
        return detailStr;
      }).join('\n');

      const prompt = `אתה מומחה רגולציה למזון לפי תקן ישראלי 1145.
      נתח את רשימת הרכיבים הבאה עבור אלרגנים בהתאם לדרישות תקן 1145 והרשימה המקובלת בישראל (הדומה ל-Annex II האירופי).
      
      שים לב! חלק מהרכיבים כבר מוגדרים במאגר או על ידי המשתמש עם אלרגנים ספציפיים (מכיל / עלול להכיל). עליך להסתמך עליהם ולהכליל אותם בתוצאה הכללית של המתכון!
      
      רשימת הרכיבים וההגדרות שלהם:
      ${ingredientDetailsList}
      
      עבור דגנים המכילים גלוטן ואגוזים, אל תחזיר את הקטגוריה הכללית, אלא סווג בדיוק לפי תתי-האלרגנים הספציפיים שהכי מתאימים לרכיב מרשימת המזהיים הבאה בלבד.
      
      זהה עבור כל רכיב איזה אלרגנים הוא מכיל או עלול להכיל. אם הגדרת הרכיב מראה שהוא מכיל או עלול להכיל אלרגן מסוים, עליך חובה להכליל את האלרגן הזה בתוצאת ה-JSON.
      
      החזר תוצאה במבנה JSON בלבד.
      
      מזהי אלרגנים (IDs) לשימוש (החזר את ה-ID המדויק מהרשימה מתחת):
      ${expandedAllergens.map(a => `"${a.id}" (שם: ${a.name_he})`).join('\n')}
      `;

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
            if (expandedAllergens.some(a => a.id === subId) && (!nextAiSuggestions[subId] || nextAiSuggestions[subId].type === 'may_contain')) {
              nextAiSuggestions[subId] = {
                source: 'ai',
                explanation: `הגדרת הרכיב: הרכיב "${ing.nameHe}" סומן כעלול להכיל אלרגן זה`,
                type: 'may_contain'
              };
            }
          });
        });
      });

      setAiSuggestions(nextAiSuggestions);

      // Clear manual marker for these suggested ones so they show as AI recommended
      const suggestedContains = Object.entries(nextAiSuggestions)
        .filter(([_, data]) => data.type === 'contains')
        .map(([id]) => id);
      const suggestedMayContain = Object.entries(nextAiSuggestions)
        .filter(([_, data]) => data.type === 'may_contain')
        .map(([id]) => id);

      setManuallySelectedAllergens(prev => {
        const next = new Set(prev);
        suggestedContains.forEach(id => next.delete(id));
        suggestedMayContain.forEach(id => next.delete(id));
        return next;
      });

      if (suggestedContains.length === 0 && suggestedMayContain.length === 0) {
        setAllergenAiMessage("שים לב: ניתוח ה-AI לא זיהה אלרגנים מומלצים על פי רכיבי המתכון הנוכחיים. באפשרותך לסמן אלרגנים ידנית ברשימה.");
      } else {
        setAllergenAiMessage(null);
      }

      // Auto-select AI suggested allergens
      if (suggestedContains.length > 0 || suggestedMayContain.length > 0) {
        setContainsAllergens(prev => {
          const next = [...prev];
          suggestedContains.forEach(id => {
            if (!next.includes(id)) next.push(id);
          });
          return next;
        });
        setMayContainAllergens(prev => {
          const next = [...prev];
          suggestedMayContain.forEach(id => {
            if (!next.includes(id) && !containsAllergens.includes(id)) next.push(id);
          });
          return next;
        });
      }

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
          CRITICAL Israeli regulation rule: If the nuts or seeds are finely ground, of a powdered state, or pureed (for example, if the ingredients specify 'קמח שקדים' / almond flour, 'מחית שקדים' / almond paste/puree, 'אבקת שקדים' / almond powder, 'שקדים טחונים' / 'שקד טחון' / ground almonds, or any similar powdered or thoroughly mashed states of other nuts like peanuts/hazelnuts), then the allergen/nut is NOT in its whole form and does NOT represent a choking hazard for children under 5. In these cases, you MUST NOT trigger, recommend, or suggest the choking warning ('אזהרת חנק').
      11. 'מכיל פנילאלנין' (Contains Phenylalanine): Required if Aspartame is present.
      12. 'צבע מאכל' (Food Color): Check if any E-numbers are artificial colors.
      13. 'חומר משמר' (Preservative): Check if any additives are preservatives.
      
      Instructions:
      Identify which declarations apply (from the matching IDs provided above based on SI 1145).
      Return a JSON array of objects. Each object must have "id" (the exact declaration ID string) and "explanation" (the reason why it applies, in Hebrew).
      Only include matching/applicable declarations in the array. If no declarations apply, return an empty array: [].
      `;

      const responseSchema = {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            id: { 
              type: "STRING", 
              description: "The declaration ID that applies. MUST be selected from the IDs provided above." 
            },
            explanation: { 
              type: "STRING", 
              description: "The explanation why this declaration is recommended based on SI 1145, in Hebrew." 
            }
          },
          required: ["id", "explanation"]
        }
      };

      const result = await callAiAnalyze(prompt, { responseSchema });
      const responseText = result.text || '[]';
      const parsedData = extractJsonData(responseText);
      
      const suggestions: Record<string, string> = {};
      if (Array.isArray(parsedData)) {
        parsedData.forEach((item: any) => {
          if (item && item.id) {
            suggestions[item.id] = item.explanation || '';
          }
        });
      } else if (parsedData && typeof parsedData === 'object') {
        Object.entries(parsedData).forEach(([key, val]) => {
          if (typeof val === 'string') {
            suggestions[key] = val;
          } else if (val && typeof val === 'object' && (val as any).explanation) {
            suggestions[key] = (val as any).explanation;
          }
        });
      }
      
      setDeclarationAiSuggestions(suggestions);
      
      const suggestedIds = Object.keys(suggestions);

      // Clear manual tracking for these AI suggested declarations so they display as AI recommended
      setManuallySelectedDeclarations(prev => {
        const next = new Set(prev);
        suggestedIds.forEach(id => next.delete(id));
        return next;
      });

      if (suggestedIds.length === 0) {
        setDeclarationAiMessage("שים לב: ניתוח ה-AI לא מצא הצהרות מומלצות על פי רכיבי וערכי המתכון הנוכחיים. באפשרותך לסמן הצהרות ידנית ברשימה.");
      } else {
        setDeclarationAiMessage(null);
      }
      
      // Auto-select suggested declarations
      if (suggestedIds.length > 0) {
        setSelectedDeclarations(prev => {
          const next = [...prev];
          suggestedIds.forEach(id => {
            if (!next.includes(id)) next.push(id);
          });
          return next;
        });
      }

    } catch (error: any) {
      console.error("AI Declaration analysis failed:", error);
      const friendlyError = formatAiError(error);
      setAiError(friendlyError);
      alert(friendlyError);
    } finally {
      setIsDeclarationAiLoading(false);
    }
  };

  const handleShowCalculationFromLabel = (label: string, weight: number) => {
    let nutrientId = Object.keys(LABEL_TO_CODE).find(key => LABEL_TO_CODE[key] === label);
    if (!nutrientId) {
      const nutrient = ALL_NUTRIENTS.find(n => n.labelHe === label);
      if (nutrient) nutrientId = nutrient.id;
    }
    
    if (nutrientId) {
       const nutrientDef = ALL_NUTRIENTS.find(n => n.id === nutrientId);
       if (nutrientDef) {
         setShowCalculationDetails({
           nutrientId,
           label: nutrientDef.labelHe,
           unit: nutrientDef.unitHe,
           targetWeight: weight
         });
       }
    }
  };

  const renderCalculationModal = () => {
    if (!showCalculationDetails) return null;

    const nutrientId = showCalculationDetails.nutrientId;
    const nutrientDef = ALL_NUTRIENTS.find(n => n.id === nutrientId);
    if (!nutrientDef) return null;

    // Calculate total raw weight and total nutrient value
    const totalRawWeight = selectedIngredients.reduce((sum, ing) => sum + (ing.weight || 0), 0);
    const totalNutrientValueRaw = selectedIngredients.reduce((sum, ing) => {
      const n = ing.nutrients.find(nu => nu.code === nutrientId);
      return sum + ((n?.value || 0) * (ing.weight || 0) / 100);
    }, 0);

    const rawValuePer100 = totalRawWeight > 0 ? (totalNutrientValueRaw / totalRawWeight) * 100 : 0;
    
    // We already have totalWeight and netWeight in scope
    const currentNetWeight = netWeight || totalWeight;
    let afterAmount = totalNutrientValueRaw;
    if (nutrientId === 'water_g') {
      const weightLost = totalWeight - currentNetWeight;
      afterAmount = Math.max(0, totalNutrientValueRaw - weightLost);
    }
    const finalValuePer100 = currentNetWeight > 0 ? (afterAmount * 100 / currentNetWeight) : rawValuePer100;

    const targetWeight = showCalculationDetails.targetWeight || 100;
    const finalValueInTarget = (finalValuePer100 * targetWeight) / 100;

    return createPortal(
      <div className="fixed inset-0 z-[100000] flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm shadow-2xl" onClick={() => setShowCalculationDetails(null)}>
        <motion.div 
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          className="bg-white rounded-[2.5rem] w-full max-w-2xl overflow-hidden shadow-2xl border border-stone-200"
          onClick={e => e.stopPropagation()}
        >
          <div className="bg-stone-900 p-8 text-white flex items-center justify-between">
            <div className="flex items-center gap-4 text-right">
              <div className="w-14 h-14 bg-emerald-600 rounded-2xl flex items-center justify-center shadow-lg shadow-emerald-900/40">
                <Calculator className="w-8 h-8" />
              </div>
              <div>
                <h3 className="text-2xl font-black tracking-tight">
                  פירוט חישוב: {showCalculationDetails.label}
                </h3>
                <p className="text-emerald-400 font-bold text-xs uppercase tracking-widest mt-1">אנליזה מלאה: לפני ואחרי הכנה</p>
              </div>
            </div>
            <button 
              onClick={() => setShowCalculationDetails(null)} 
              className="p-3 hover:bg-white/10 rounded-2xl transition-all active:scale-95"
            >
              <X className="w-8 h-8" />
            </button>
          </div>

          <div className="p-8 space-y-8 max-h-[70vh] overflow-y-auto custom-scrollbar" dir="rtl">
            {/* Step 1: Raw Ingredients Contribution */}
            <section className="space-y-4 text-right">
              <div className="flex items-center gap-3 text-emerald-600">
                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-emerald-100 font-black text-xs">1</div>
                <h4 className="font-black text-lg">תרומת חומרי גלם (לפני הכנה)</h4>
              </div>
              <div className="bg-stone-50 rounded-[2rem] border border-stone-200 overflow-hidden shadow-sm">
                <table className="w-full text-right text-sm border-collapse">
                  <thead>
                    <tr className="bg-stone-100 border-b border-stone-200">
                      <th className="p-4 font-black text-stone-600">רכיב</th>
                      <th className="p-4 font-black text-stone-600 text-center">משקל (גרם)</th>
                      <th className="p-4 font-black text-stone-600 text-center">ערך ל-100ג'</th>
                      <th className="p-4 font-black text-stone-600 text-center">סה"כ תרומה</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {selectedIngredients.map((ing, idx) => {
                      const n = ing.nutrients.find(nu => nu.code === nutrientId);
                      const contrib = ((n?.value || 0) * (ing.weight || 0) / 100);
                      return (
                        <tr key={`calculation-ing-${ing.id || idx}-${idx}-${ing.instanceId}`} className="hover:bg-white transition-colors">
                          <td className="p-4 font-bold text-stone-700">{ing.nameHe}</td>
                          <td className="p-4 text-center font-mono text-stone-400">{ing.weight?.toFixed(1)}</td>
                          <td className="p-4 text-center font-mono text-stone-400">{(n?.value || 0).toFixed(1)}</td>
                          <td className="p-4 text-center font-black text-emerald-600">
                            {contrib.toFixed(2)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot className="bg-emerald-50/50 font-black border-t-2 border-emerald-100">
                    <tr>
                      <td className="p-4 text-emerald-900">סיכום ביניים (ברוטו)</td>
                      <td className="p-4 text-center text-emerald-900">{totalRawWeight.toFixed(1)}</td>
                      <td className="p-4 text-center text-stone-300">-</td>
                      <td className="p-4 text-center text-emerald-700 bg-emerald-100/50">
                        {totalNutrientValueRaw.toFixed(2)} {showCalculationDetails.unit}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>

            {/* Step 2: Final Weight Adjustment */}
            <section className="space-y-4 text-right">
              <div className="flex items-center gap-3 text-blue-600">
                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-blue-100 font-black text-xs">2</div>
                <h4 className="font-black text-lg">שקלול יחסי (אחרי הכנה)</h4>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                <div className="p-6 bg-stone-50 rounded-[2rem] border border-stone-200 flex flex-col items-center justify-center space-y-2">
                  <p className="text-[10px] font-black text-stone-400 uppercase tracking-widest">לפני הכנה (ל-100ג')</p>
                  <div className="flex items-end gap-1">
                    <span className="text-3xl font-black text-stone-700">{formatNutrientValue(rawValuePer100)}</span>
                    <span className="text-sm font-bold text-stone-400 mb-1">{showCalculationDetails.unit}</span>
                  </div>
                </div>
                <div className="p-6 bg-blue-50 rounded-[2rem] border border-blue-200 flex flex-col items-center justify-center space-y-2 relative overflow-hidden">
                  <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest">אחרי הכנה (ל-100ג')</p>
                  <div className="flex items-end gap-1">
                    <span className="text-3xl font-black text-blue-700 drop-shadow-sm">{formatNutrientValue(finalValuePer100)}</span>
                    <span className="text-sm font-bold text-blue-400 mb-1">{showCalculationDetails.unit}</span>
                  </div>
                </div>
                {targetWeight !== 100 && (
                  <div className="p-6 bg-emerald-50 rounded-[2rem] border border-emerald-200 flex flex-col items-center justify-center space-y-2 relative overflow-hidden ring-4 ring-emerald-500/5">
                    <div className="absolute top-0 right-0 px-3 py-1 bg-emerald-600 text-white text-[9px] font-black uppercase tracking-tighter rounded-bl-xl shadow-lg shadow-emerald-900/20">מנה נבחרת</div>
                    <p className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">ערך במנה ({targetWeight}ג')</p>
                    <div className="flex items-end gap-1">
                      <span className="text-3xl font-black text-emerald-700 drop-shadow-sm">{formatNutrientValue(finalValueInTarget)}</span>
                      <span className="text-sm font-bold text-emerald-400 mb-1">{showCalculationDetails.unit}</span>
                    </div>
                  </div>
                )}
              </div>
              <div className="p-5 bg-amber-50 rounded-2xl border border-amber-100 text-[11px] text-amber-700 font-bold leading-relaxed flex gap-4 shadow-sm">
                <Info className="w-6 h-6 shrink-0 text-amber-500" />
                <p>
                  הערך הסופי מחושב על בסיס המשקל המוגמר ({currentNetWeight.toFixed(0)} גרם). 
                  {currentNetWeight !== totalRawWeight ? (
                    ` הפער של ${(Math.abs(currentNetWeight - totalRawWeight)).toFixed(0)} גרם (כ-${(((Math.abs(currentNetWeight - totalRawWeight))/totalRawWeight)*100).toFixed(1)}%) נובע מאיבוד או ספיחת נוזלים, דבר המשנה את ריכוז הערכים ל-100 גרם מוגמר.`
                  ) : (
                    ' משקל המוצר הסופי זהה למשקל חומרי הגלם.'
                  )}
                </p>
              </div>
            </section>
          </div>
          
          <div className="p-8 bg-stone-50 border-t border-stone-200 flex justify-end">
            <button 
              onClick={() => setShowCalculationDetails(null)}
              className="px-10 py-4 bg-stone-900 text-white rounded-2xl font-black hover:bg-stone-800 transition-all active:scale-95 shadow-xl shadow-stone-900/20 text-sm tracking-wide"
            >
              הבנתי, תודה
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
      weight,
      nutrients: food.nutrients || [],
      water_100g,
      solids,
      subIngredients: food.subIngredients,
      isCompositeIngredient: food.isCompositeIngredient,
      showOnLabel: true,
      isAdditive: false
    };
    setSelectedIngredients([...selectedIngredients, newIng]);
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
      eNumber: additive.e_number
    };
    setSelectedIngredients([...selectedIngredients, newIng]);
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

  const updateIngredientWeight = (index: number, weight: number) => {
    const nextIngredients = selectedIngredients.map((ing, i) => {
      if (i !== index) return ing;
      const solids = weight * (1 - (ing.water_100g || 0) / 100);
      return { ...ing, weight, solids };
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
          const data = await response.json();
          if (Array.isArray(data)) {
            setMinimalMarkingValues(data);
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
    const getNutrientVal = (code: string) => (effectiveNutrients100g[code] || 0) * weight / 100;

    let rawValue = 0;

    if (req.item_he === 'אנרגיה (קלוריות)' || req.item_he === 'אנרגיה' || req.priority === 1) {
      rawValue = (effectiveNutrients100g['energy_kcal'] || 0) * weight / 100;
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
        let isAllowed = true;
        if (onAiAnalysisRun) {
          isAllowed = await onAiAnalysisRun();
        }
        if (isAllowed) {
          const translateResponse = await callAiAnalyze(`Translate this food recipe name from Hebrew to professional English: "${currentRecipe.name}". Return ONLY the translation.`, { responseMimeType: "text/plain" });
          nameEn = translateResponse.text?.trim() || currentRecipe.name;
        }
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
        subIngredients: currentRecipe.isCompositeIngredient ? subIngredients : [],
        sub_ingredients: currentRecipe.isCompositeIngredient ? subIngredients : [],
        servings: [
          { amount: 1, unit: 'מנה (100 גרם)', gramWeight: 100 }
        ],
        isCompositeIngredient: !!currentRecipe.isCompositeIngredient,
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
          // Comprehensive override of oklch-based Tailwind base vars so computed styles fallback safely
          const styleOverride = clonedDoc.createElement('style');
          styleOverride.textContent = `
            :root, * {
              --background: #ffffff !important;
              --foreground: #0f172a !important;
              --card: #ffffff !important;
              --card-foreground: #0f172a !important;
              --border: #e2e8f0 !important;
              --input: #e2e8f0 !important;
            }
          `;
          clonedDoc.head.appendChild(styleOverride);

          // Deep clean all stylesheets
          const styles = clonedDoc.querySelectorAll('style');
          styles.forEach(s => {
            if (s.textContent?.includes('oklch')) {
              s.textContent = s.textContent.replace(/oklch\s*\([^)]+\)/g, '#1e293b');
            }
          });

          // Inline styles scan & sanitize
          const elementsWithInlineStyle = clonedDoc.querySelectorAll('[style]');
          elementsWithInlineStyle.forEach(el => {
            const styleAttr = el.getAttribute('style') || '';
            if (styleAttr.includes('oklch')) {
              el.setAttribute('style', styleAttr.replace(/oklch\s*\([^)]+\)/g, '#1e293b'));
            }
          });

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
        nameArabic,
        totalWeight,
        netWeight,
        cooking_factor_id: selectedCookingFactorId || null,
        food_category_id: selectedFoodCategoryId || null,
        ingredients: selectedIngredients.map(ing => {
          const currentNet = netWeight || totalWeight;
          const isQidNeeded = isIngredientInProductName(ing.nameHe);
          const parsedPercentageFromName = parsePercentFromName(ing.nameHe);
          
          const percentageValue = parsedPercentageFromName !== undefined ? parsedPercentageFromName : (currentNet > 0 ? (ing.weight / currentNet) * 100 : 0);
          const rounded = Math.round(percentageValue);
          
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
          let finalPercentage = parsedPercentageFromName !== undefined ? parsedPercentageFromName : ing.percentage;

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
        userId: (initialRecipe?.userId && isAdmin) ? initialRecipe.userId : userId,
        isCompositeIngredient,
        status,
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
          labValues: labValues
        },
        containsAllergens,
        mayContainAllergens,
        declarations: selectedDeclarations,
        allergenExplanations,
        // New weights and output fields
        productionDate,
        bestBeforeDays,
        kosherCertification: kosherCertifications.length > 0 ? kosherCertifications[0] : '',
        kosherCertifications,
        kosherType,
        sku,
        packagingWeightGrams,
        entities: recipeEntities,
        useByDays,
        shelfLifeAfterOpeningDays,
        productDescription,
        isLiquid,
        isShelfLifeFromAi,
        shelfLifeAiRecommendation,
        isComplianceApplied,
        complianceResult
      };

      // Ownership and Saving Logic:
      // 1. If user is Admin, they update the original recipe (userId stays same if it existed)
      // 2. If user is NOT Admin:
      //    a. If they are the owner (initialRecipe.userId === userId) -> update original
      //    b. If they are NOT the owner (initialRecipe.userId !== userId) AND it's a public recipe -> SAVE AS NEW (copy)
      
      const isOwner = initialRecipe?.userId === userId;
      const isShared = initialRecipe?.sharedWith?.includes(userId);
      
      if (initialRecipe?.id && (isAdmin || isOwner || isShared)) {
        recipe.id = initialRecipe.id;
        // Keep the original creator if admin or shared user is editing
        if ((isAdmin || isShared) && initialRecipe.userId) {
          recipe.userId = initialRecipe.userId;
        }
        // Preserve shared list if modifying original
        if (initialRecipe.sharedWith) {
          recipe.sharedWith = initialRecipe.sharedWith;
        }
      } else {
        // Saving as new (null ID) if not owner and not admin
        delete recipe.id;
        // Mark as current user's recipe
        recipe.userId = userId;
        // Keep track of original author if relevant
        if (initialRecipe?.userId && initialRecipe.userId !== userId) {
          recipe.originalAuthorId = initialRecipe.userId;
          recipe.isPublic = false; // The copy is private by default
        }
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

      if (initialRecipe) {
        setSuccessMessage('השינויים נשמרו בהצלחה');
        setTimeout(() => setSuccessMessage(null), 5000);
      } else {
        onClose();
      }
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

      const prompt = `
        נתון מתכון בשם "${name}" עם הרכיבים הבאים: ${ingredientsList}.
        
        אנא המלץ על הקטגוריה המתאימה ביותר ועל מקדם תהליך ההכנה המתאים ביותר מתוך הרשימות הבאות:
        
        קטגוריות מזון (משרד הבריאות - חובה לבחור מתוך הרשימה):
        ${categoriesList}
        
        מקדמי תהליך הכנה (חובה לבחור מתוך הרשימה):
        ${factorsList}
        
        החזר את התשובה בפורמט JSON בלבד.
        
        חשוב מאוד:
        1. ב-categoryId חובה להשתמש ב-ID המדויק מתוך רשימת הקטגוריות שסופקה.
        2. ב-cookingFactorId חובה להשתמש ב-ID המדויק מתוך רשימת המקדמים שסופקה.
        3. אם אין התאמה טובה למקדם הכנה, החזר מחרוזת ריקה ב-cookingFactorId.
      `;

      const responseSchema = {
        type: "OBJECT",
        properties: {
          categoryId: { type: "STRING" },
          cookingFactorId: { type: "STRING" },
          reasoning: { type: "STRING" }
        },
        required: ["categoryId", "cookingFactorId", "reasoning"]
      };

      const result = await callAiAnalyze(prompt, { responseSchema });
      const text = result.text;
      if (!text) throw new Error('Empty response from AI');
      
      const recommendation = extractJsonData(text);

      if (recommendation.categoryId) {
        setSelectedFoodCategoryId(recommendation.categoryId);
      }
      if (recommendation.cookingFactorId) {
        setSelectedCookingFactorId(recommendation.cookingFactorId);
      }
      
      if (recommendation.reasoning) {
        console.log('AI Reasoning:', recommendation.reasoning);
      }

    } catch (err: any) {
      console.error('AI Recommendation failed:', err);
      setAiError(formatAiError(err));
    } finally {
      setIsAiLoading(false);
    }
  };

  if (isMinimized) {
    return (
      <div 
        className="fixed bottom-4 left-4 flex flex-col gap-2 pointer-events-none" 
        style={{ 
          zIndex: zIndex + 50,
          transform: `translateY(${-minimizedOffset * 60}px)`,
          transition: 'transform 0.3s ease-out'
        }}
        dir="rtl"
      >
        <button
          onClick={() => setIsMinimized(false)}
          className="pointer-events-auto bg-emerald-600 text-white p-3 pr-4 rounded-2xl shadow-2xl hover:bg-emerald-700 transition-all flex items-center gap-3 group animate-in slide-in-from-left duration-300"
        >
          <ChefHat className="w-5 h-5" />
          <span className="font-bold text-sm whitespace-nowrap">עריכה: {name || 'ללא שם'}</span>
          <div className="bg-white/20 p-1 rounded-lg">
            <Maximize2 className="w-3.5 h-3.5" />
          </div>
        </button>
      </div>
    );
  }

  if (!isOpen) return null;

  return (
    <>
      <div 
        className="fixed inset-0 pointer-events-none" 
        style={{ zIndex }}
      >
        <AnimatePresence>
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className={`fixed inset-0 flex items-center justify-center transition-all duration-300 ${isMaximized ? "p-0" : "p-4 md:p-6 lg:p-8"}`}
          >
            {/* Backdrop area - catches clicks to focus current window */}
            <div 
              className="absolute inset-0 bg-stone-900/10 backdrop-blur-[2px] pointer-events-auto" 
              onMouseDown={() => {
                onViewFood(undefined as any);
              }}
            />

            <div
              dir="rtl"
              onMouseDown={(e) => {
                e.stopPropagation();
                onViewFood(undefined as any);
              }}
              className={`relative w-full bg-white shadow-2xl overflow-hidden flex flex-col transition-all duration-300 pointer-events-auto ${
                isMaximized 
                  ? 'h-full max-w-full rounded-none' 
                  : 'max-w-[98%] lg:max-w-[95%] xl:max-w-[1600px] rounded-3xl h-[95vh] md:h-[90vh]'
              }`}
            >
          {/* Header */}
          <div className="px-8 py-6 bg-emerald-600 text-white flex justify-between items-center shrink-0">
            <div className="flex items-center gap-3">
              <ChefHat className="w-8 h-8" />
              <h2 className="text-2xl font-bold font-rubik tracking-tight">{initialRecipe ? 'עריכת מתכון' : 'בניית מתכון חדש'}</h2>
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

          {/* Sticky Global AI Error Notification */}
          <AnimatePresence>
            {(aiError || complianceError) && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="bg-amber-100 border-b border-amber-200 overflow-hidden shrink-0"
              >
                <div className="px-8 py-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 text-amber-900">
                    <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0" />
                    <p className="text-xs font-black">
                      <span className="opacity-60 ml-1">שגיאת בינה מלאכותית:</span>
                      {aiError || complianceError}
                    </p>
                  </div>
                  <button 
                    onClick={() => {
                      setAiError(null);
                      setComplianceError(null);
                    }}
                    className="p-1.5 hover:bg-amber-200 rounded-full transition-colors"
                  >
                    <X className="w-4 h-4 text-amber-600" />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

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
                    className="p-1.5 hover:bg-emerald-100 rounded-full transition-colors"
                  >
                    <X className="w-4 h-4 text-emerald-600" />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex-1 overflow-y-auto p-4 lg:p-8 relative">
            <div className="w-full space-y-10">
              
              {/* Main Editor Section */}
              <div className="space-y-10">
                {/* Metadata Section - Professional Light Design */}
                <div className="bg-white rounded-[2.5rem] p-8 text-stone-900 shadow-[0_8px_40px_rgba(0,0,0,0.04)] border border-stone-100 relative overflow-hidden group">
                  {/* Decorative Elements - Subtle gradients */}
                  <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
                  <div className="absolute bottom-0 left-0 w-32 h-32 bg-blue-500/5 rounded-full blur-2xl translate-y-1/2 -translate-x-1/2" />
                  
                  <div className="relative z-10">
                    <div className="flex flex-col gap-8">
                      {/* Outer Name & Status Section Wrapper */}
                      <div className="flex flex-col gap-2 mb-4">
                        
                        {/* Main Name & Status Row Layout */}
                        <div className="flex flex-col sm:flex-row gap-4 sm:gap-6">
                          
                          {/* Development Status Block */}
                          <div className="w-full sm:w-48 flex flex-col gap-2 order-1 sm:order-2 shrink-0">
                            <div className="flex items-center gap-2 px-1">
                              <Activity className="w-3.5 h-3.5 text-stone-400" />
                              <label className="block text-xs sm:text-[11px] font-bold text-stone-500 uppercase tracking-wide">סטטוס פיתוח</label>
                            </div>
                            <select 
                              value={developmentStatus}
                              onChange={(e) => setDevelopmentStatus(e.target.value as any)}
                              className="w-full bg-gray-100 border border-gray-200 rounded-lg px-3 py-3 text-xs font-bold text-gray-700 outline-none appearance-none cursor-pointer transition-all hover:bg-gray-200 text-center"
                            >
                              <option value="draft">שלבי פיתוח (Draft)</option>
                              <option value="active">מאושר לייצור (Active)</option>
                              <option value="archived">בארכיון (Archived)</option>
                            </select>
                          </div>

                          {/* Commercial Recipe Name Block */}
                          <div className="flex-1 w-full flex flex-col gap-2 order-2 sm:order-1">
                            <div className="flex items-center gap-2 px-1">
                              <Tag className="w-3.5 h-3.5 text-emerald-500" />
                              <label className="block text-xs sm:text-[13px] font-semibold text-slate-600 uppercase tracking-wide">שם המתכון המסחרי</label>
                            </div>
                            <div className="relative group">
                              <div className="absolute -inset-1 bg-gradient-to-r from-blue-500/10 to-indigo-500/10 blur-xl group-focus-within:opacity-100 opacity-0 transition-opacity rounded-2xl" />
                              <input 
                                type="text" 
                                value={name}
                                onChange={(e) => {
                                  setName(e.target.value);
                                  setIsComplianceApplied(false);
                                }}
                                onBlur={() => {
                                  setName(prev => autoSyncRecipeName(prev, selectedIngredients, netWeight, totalWeight));
                                }}
                                className="w-full bg-white border border-gray-200 rounded-lg px-4 py-3 sm:px-6 sm:py-4 text-base sm:text-[22px] font-semibold text-stone-900 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all placeholder:text-gray-400 pr-4 pl-4 sm:pr-6 sm:pl-6 relative z-10"
                                placeholder="הזן שם מסחרי למתכון..."
                              />
                            </div>
                          </div>

                        </div>

                        {/* Compliance Action */}
                        <div className="flex justify-start items-center gap-3 pt-1">
                          <button
                            onClick={(e) => {
                              e.preventDefault();
                              checkNameCompliance();
                            }}
                            disabled={isCheckingCompliance}
                            className={`flex items-center gap-2 px-1 py-1 text-[11px] font-bold uppercase transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
                              isComplianceApplied 
                                ? 'text-emerald-700 hover:text-emerald-800' 
                                : 'text-blue-600 hover:text-blue-700 hover:underline'
                            }`}
                            title="בדיקת תאימות AI לשם המזון"
                          >
                            {isCheckingCompliance ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <>
                                <ShieldAlert className="w-4 h-4" />
                                <span>{isComplianceApplied ? 'שם נבדק ואוחל' : 'בדיקת תקינות השם'}</span>
                                {isComplianceApplied && <CheckCircle2 className="w-3.5 h-3.5" />}
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              setShowNameRules(!showNameRules);
                            }}
                            className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10px] font-black transition-all border ${
                              showNameRules 
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                                : 'text-stone-400 hover:text-stone-600 border-stone-200 hover:bg-stone-50'
                            }`}
                            title="הצגת כללי בינת המכונה עבור חלק זה"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>מידע על הכללים</span>
                          </button>
                        </div>
                      </div>

                      <AnimatePresence>
                        {showNameRules && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="overflow-hidden mt-3"
                          >
                            <div className="bg-emerald-50/40 border border-emerald-100/60 p-4 rounded-2xl text-right">
                              <h6 className="text-[11px] font-black text-emerald-800 mb-2 flex items-center gap-1.5">
                                <Eye className="w-3.5 h-3.5" />
                                שלבי הניתוח המפורטים של ה-AI לבדיקת תקינות השם (תקן 1145):
                              </h6>
                              <ul className="text-[10px] text-emerald-700/90 leading-relaxed font-semibold list-decimal list-inside space-y-2">
                                <li>
                                  <strong className="text-emerald-900">הצלבה סמנטית ואימות חומרי גלם (QUID):</strong> סורק את הנוכחות הממשית של כל פרי או רכיב המוצהר בשם המוצר (כגון "ריבת עגבניות שרי") ישירות מתוך רשימת חומרי הגלם המוזמנים למתכון.
                                </li>
                                <li>
                                  <strong className="text-emerald-900">חישוב אחוזים ושאילתת הצגת רכיבים בסוגריים:</strong> מחשב את אחוז המשקל היחסי המדויק של רכיב המפתח המודגש, ומנחה על חובת הוספת האחוז בסוגריים צמוד לשם הרכיב (כלל QUID) למניעת הטעייה.
                                </li>
                                <li>
                                  <strong className="text-emerald-950">פטור מדרישת QUID במקרה שהמוצר בנוי מרכיב אחד בלבד:</strong> במקרה שהמתכון/מוצר מורכב מרכיב אחד בלבד, אין כל צורך או חובה לציין את שיעורו האחוזי (QUID) על גבי שם המתכון המסחרי, והשם נדגש כתקין לחלוטין גם ללא ציון אחוזים.
                                </li>
                                <li>
                                  <strong className="text-emerald-900">איתור צורך בתוספת המילה "בטעם":</strong> מנתח את הימצאותם של חומרי טעם וריח או תמציות סינתטיות/טבעיות במקום פרי מלא, ומחייב הצגת המילים "בטעם [הנבחר]" אם מקור הטעם אינו פרי/רכיב ממשי.
                                </li>
                                <li>
                                  <strong className="text-emerald-900">בקרת כינויים רגולטוריים רשמיים:</strong> משווה את אחוז הרכיבים המרכזיים להגדרות התקנים הרשמיים בישראל לשיוך הכינוי המדויק ביותר (כגון קביעה האם המוצר הוא "מיץ סחוט", "משקה קל", "נקטר", "ממרח" או "ריבה").
                                </li>
                                <li>
                                  <strong className="text-emerald-900">מניעת ניסוחים מטעים והבטחות רפואיות:</strong> סורק ומזהה מילות סופרלטיב או ייחוס של תכונות ריפוי או מניעה של מחלות (האסורות לפי פקודת בריאות הציבור) ומציע חלופות קבילות משפטית.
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
                                  <div className="mt-4 p-4 bg-red-50 border border-red-100 rounded-2xl flex items-start gap-3">
                                    <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                                    <p className="text-sm font-bold text-red-700">{complianceError}</p>
                                    <button onClick={() => setComplianceError(null)} className="mr-auto text-red-400 hover:text-red-600">
                                      <X className="w-4 h-4" />
                                    </button>
                                  </div>
                                ) : complianceResult && (
                                  <div className={`mt-4 p-6 rounded-[1.75rem] border ${complianceResult.isValid ? 'bg-emerald-50 border-emerald-100' : 'bg-amber-50 border-amber-100 shadow-lg shadow-amber-500/5'}`}>
                                    <div className="flex items-start justify-between mb-4">
                                      <div className="flex items-center gap-3">
                                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${complianceResult.isValid ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-100 text-amber-600'}`}>
                                          {complianceResult.isValid ? <CircleCheck className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
                                        </div>
                                        <div>
                                           <h5 className={`text-sm font-black uppercase tracking-widest ${complianceResult.isValid ? 'text-emerald-700' : 'text-amber-700'}`}>
                                             {complianceResult.isValid ? 'שם המזון תקין' : 'נמצאו הערות לתקינות השם'}
                                           </h5>
                                           <p className="text-[10px] text-stone-400 font-bold uppercase tracking-tight">אנליזת AI על פי תקן 1145</p>
                                         </div>
                                       </div>
                                       <button onClick={() => setComplianceResult(null)} className="p-1 text-stone-400 hover:text-stone-600">
                                         <X className="w-5 h-5" />
                                       </button>
                                     </div>

                                     {complianceResult.issues.length > 0 && (
                                       <div className="space-y-2 mb-4 text-right">
                                          {complianceResult.issues.map((issue, i) => (
                                            <div key={i} className="flex items-start gap-2 text-xs font-bold text-amber-900 leading-tight">
                                            <div className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                                            {issue}
                                          </div>
                                        ))}
                                      </div>
                                    )}

                                    {complianceResult.correctedName && complianceResult.correctedName !== name && (
                                      <div className="mb-6 p-4 bg-white/60 rounded-2xl border border-emerald-100/50">
                                        <div className="flex items-center justify-between mb-3">
                                          <div className="flex items-center gap-2">
                                            <Wand2 className="w-4 h-4 text-emerald-500" />
                                            <span className="text-[10px] font-black text-emerald-700 uppercase tracking-widest">הצעה לשם מתוקן</span>
                                          </div>
                                          <button
                                            onClick={() => {
                                              if (complianceResult.correctedName) {
                                                setNameBeforeCompliance(name);
                                                setName(complianceResult.correctedName);
                                                setIsComplianceApplied(true);
                                                setComplianceResult(prev => prev ? { ...prev, isValid: true } : null);
                                              }
                                            }}
                                            className="px-4 py-2 bg-emerald-600 text-white text-[10px] font-black rounded-lg hover:bg-emerald-700 transition-all shadow-sm active:scale-95"
                                          >
                                            אמץ שם זה
                                          </button>
                                        </div>
                                        <p className="text-xl font-black text-emerald-900 mb-3">{complianceResult.correctedName}</p>
                                        {complianceResult.explanation && (
                                          <div className="p-3 bg-emerald-500/5 rounded-xl text-[11px] font-bold text-emerald-800 leading-relaxed italic">
                                            {complianceResult.explanation}
                                          </div>
                                        )}
                                      </div>
                                    )}

                                    {complianceResult.correctedName && complianceResult.correctedName === name && isComplianceApplied && (
                                      <div className="mb-6 p-4 bg-emerald-500/10 rounded-2xl border border-emerald-500/25">
                                        <div className="flex items-center justify-between mb-3">
                                          <div className="flex items-center gap-2">
                                            <Sparkles className="w-4 h-4 text-emerald-600 animate-pulse" />
                                            <span className="text-[10px] font-black text-emerald-700 uppercase tracking-widest">השם המומלץ אומץ בהצלחה</span>
                                          </div>
                                          <div className="flex items-center gap-2">
                                            <button
                                              onClick={() => {
                                                if (nameBeforeCompliance) {
                                                  setName(nameBeforeCompliance);
                                                }
                                                setIsComplianceApplied(false);
                                                setNameBeforeCompliance(null);
                                                setComplianceResult(prev => prev ? { ...prev, isValid: false } : null);
                                              }}
                                              className="px-3 py-1 bg-stone-150 text-stone-700 text-[10px] font-black rounded hover:bg-stone-200 transition-colors"
                                            >
                                              ביטול אימוץ
                                            </button>
                                            <span className="text-[10px] bg-emerald-600 text-white font-black px-2 py-1 rounded-md flex items-center gap-1">
                                              <Check className="w-3 h-3" /> מיושם
                                            </span>
                                          </div>
                                        </div>
                                        <p className="text-xl font-black text-emerald-950 mb-3">{complianceResult.correctedName}</p>
                                        {complianceResult.explanation && (
                                          <div className="p-3 bg-white/80 rounded-xl text-[11px] font-bold text-emerald-800 leading-relaxed italic">
                                            {complianceResult.explanation}
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </motion.div>
                            )}
                          </AnimatePresence>

                    {/* Secondary Fields Row */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
                      {/* SKU Field */}
                      <div className="md:col-span-8 flex flex-col space-y-2">
                        <div className="flex items-center gap-2 px-4">
                          <Hash className="w-3 h-3 text-stone-400" />
                          <label className="text-[13px] font-semibold text-slate-600 uppercase tracking-wide leading-none">מק"ט (קוד זיהוי פנימי)</label>
                        </div>
                        <div className="relative group flex-1">
                          <input 
                            type="text" 
                            value={sku}
                            onChange={(e) => setSku(e.target.value)}
                            className="w-full h-full bg-stone-50 border border-stone-100 rounded-2xl px-5 py-4 text-[16px] font-normal text-stone-800 focus:bg-white focus:border-emerald-500 outline-none transition-all placeholder:text-stone-300 shadow-sm pl-12"
                            placeholder="הזן קוד זיהוי..."
                          />
                          <button
                            onClick={(e) => {
                              e.preventDefault();
                              const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
                              const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
                              setSku(`SKU-${date}-${random}`);
                            }}
                            className="absolute left-3 top-1/2 -translate-y-1/2 p-2 text-stone-400 hover:text-emerald-600 transition-colors"
                            title="חולל מק״ט תקני"
                          >
                            <Sparkles className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Composite Toggle Field */}
                      <div className="md:col-span-4 flex flex-col space-y-2">
                        <div className="flex items-center gap-2 px-4">
                          <Layers className="w-3.5 h-3.5 text-stone-400" />
                          <label className="text-[13px] font-semibold text-slate-600 uppercase tracking-wide leading-none">רכיב מורכב (לשימוש במתכונים אחרים)</label>
                        </div>
                        <button 
                          onClick={(e) => {
                            e.preventDefault();
                            setIsCompositeIngredient(!isCompositeIngredient);
                          }}
                          className={`flex-1 flex items-center justify-between px-6 py-4 rounded-2xl border transition-all shadow-sm group/toggle ${
                            isCompositeIngredient 
                              ? 'bg-amber-50 border-amber-200' 
                              : 'bg-stone-50 border-stone-100 opacity-70 hover:opacity-100'
                          }`}
                        >
                          <div className="flex flex-col items-start pr-1">
                            <span className={`text-sm font-black block leading-none mb-1.5 ${
                              isCompositeIngredient ? 'text-amber-700' : 'text-stone-600'
                            }`}>{isCompositeIngredient ? 'רכיב מורכב פעיל' : 'רכיב רגיל'}</span>
                          </div>
                          
                          <div className={`w-12 h-6 rounded-full transition-all relative shrink-0 ${
                            isCompositeIngredient ? 'bg-amber-600 shadow-[0_0_12px_rgba(217,119,6,0.25)]' : 'bg-stone-200'
                          }`}>
                            <div className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow-sm transition-all ${
                              isCompositeIngredient ? 'right-7' : 'right-1'
                            }`} />
                          </div>
                        </button>
                      </div>
                    </div>

                    {/* Description Field - Replaced by Preparation Instructions */}
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 px-1">
                        <FileText className="w-3 h-3 text-stone-400" />
                        <label className="block text-[13px] font-semibold text-slate-600 uppercase tracking-wide">הוראות הכנה (עד 100 תווים)</label>
                      </div>
                        <input 
                          type="text" 
                          value={productDescription}
                          onChange={(e) => setProductDescription(e.target.value.slice(0, 100))}
                          className="w-full bg-transparent border-b-2 border-stone-100 py-1 text-[16px] font-normal text-stone-800 focus:border-emerald-500 outline-none transition-all placeholder:text-stone-200"
                          placeholder="רשום הוראות הכנה קצרות למוצר..."
                          maxLength={100}
                        />
                        <div className="text-[9px] text-stone-400 text-left">{productDescription.length}/100</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

                <div className="space-y-10">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-6 border-t border-stone-50">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[13px] font-semibold text-slate-600 uppercase tracking-wide">תהליך הכנה ובישול</label>
                        <div className="flex items-center gap-2">
                          <button 
                            onClick={getAiRecommendations}
                            disabled={isAiLoading || selectedIngredients.length === 0}
                            className="flex items-center gap-1 text-[10px] font-black text-emerald-600 hover:text-emerald-700 transition-colors disabled:opacity-30 border border-emerald-100/50 bg-emerald-50/30 px-2 py-0.5 rounded-lg"
                          >
                            <Sparkles className={`w-3 h-3 ${isAiLoading ? 'animate-spin' : ''}`} />
                            חיזוי בינה מלאכותית
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowPredictionRules(!showPredictionRules)}
                            className={`p-1 rounded-lg border transition-all ${
                              showPredictionRules 
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                                : 'text-stone-400 hover:text-stone-600 border-stone-100 hover:bg-stone-50'
                            }`}
                            title="הסבר על כללי המלצת ה-AI לחיזוי קטגוריה ופקטורים"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <AnimatePresence>
                        {showPredictionRules && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="overflow-hidden"
                          >
                            <div className="bg-emerald-50/40 border border-emerald-100/60 p-4 rounded-2xl text-right">
                              <h6 className="text-[11px] font-black text-emerald-800 mb-2 flex items-center gap-1.5">
                                <Eye className="w-3.5 h-3.5" />
                                שלבי הניתוח המפורטים של ה-AI לחיזוי קטגוריית מזון וגורמי עיבוד:
                              </h6>
                              <ul className="text-[10px] text-emerald-700/90 leading-relaxed font-semibold list-decimal list-inside space-y-2">
                                <li>
                                  <strong className="text-emerald-900">אומדן אובדן נוזלים וירידה במשקל (Moisture Loss):</strong> ה-AI מנתח את שיטת העבודה וההכנה של המתכון (אפייה, טיגון, צלייה, בישול ממושך, ייבוש) ומעריך מתמטית את אחוז המים שיתאדו לקבלת הרכב תזונתי מדויק ל-100 גרם מוגמר.
                                </li>
                                <li>
                                  <strong className="text-emerald-950">חישוב שימור ערכים תזונתיים (Nutrient Retention Matrix):</strong> מעריך במדויק את המנות והרגישות התרמית של המיקרו-נוטריינטים (כגון ויטמינים מסוימים הנהרסים בחום או שומנים הנספגים במהלך טיגון בשמן עמוק).
                                </li>
                                <li>
                                  <strong className="text-emerald-900">מיפוי לקטגוריה רשמית של משרד הבריאות:</strong> מפרק את רשימת הרכיבים ומשייך לקבוצת המזון המתאימה מתוך ההנחיות הרשמיות לסימון תזונתי (למשל: סלטים מוכנים, דברי מאפה, גבינות קשות) לצורך גזירת ספי סימונים שליליים.
                                </li>
                                <li>
                                  <strong className="text-emerald-900">זיהוי הצטמצמות של מוצקים מומסים (Brix) והתגבשות:</strong> בוחן שינויי פאזה צפויים במבנה הפיזיקלי של המזון, וממליץ על התאמות במאזן המים המוגדרים לקבלת תשואה ריאליסטית.
                                </li>
                              </ul>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <div className="relative">
                        <select 
                          value={selectedCookingFactorId}
                          onChange={(e) => setSelectedCookingFactorId(e.target.value)}
                          className="w-full bg-stone-50 text-stone-900 border border-stone-100 rounded-2xl px-5 py-4 font-bold text-sm focus:ring-4 focus:ring-emerald-500/5 focus:border-emerald-500 outline-none appearance-none cursor-pointer hover:bg-stone-100/50 transition-all text-right"
                        >
                          <option value="">ללא תהליך מוגדר (1.0)</option>
                          {cookingFactors.map((factor, fIdx) => (
                            <option key={factor.id || `factor-${fIdx}`} value={factor.id}>
                              {factor.process_name_he} ({factor.yield_factor})
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400 pointer-events-none" />
                      </div>
                    </div>

                    <div className="space-y-4">
                      <label className="text-[13px] font-semibold text-slate-600 uppercase tracking-wide block mb-1">קטגוריית מזון (רגולציה)</label>
                      <div className="relative">
                        <select 
                          value={selectedFoodCategoryId}
                          onChange={(e) => setSelectedFoodCategoryId(e.target.value)}
                          className="w-full bg-stone-50 text-stone-900 border border-stone-100 rounded-2xl px-5 py-4 font-bold text-sm focus:ring-4 focus:ring-emerald-500/5 focus:border-emerald-500 outline-none appearance-none cursor-pointer hover:bg-stone-100/50 transition-all text-right"
                        >
                          <option value="">בחר קטגוריה תואמת...</option>
                          {foodCategories.map((cat, cIdx) => (
                            <option key={cat.id || `cat-${cIdx}`} value={cat.id}>
                              {cat.category_name_he}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400 pointer-events-none" />
                      </div>
                    </div>

                    {/* Admin Only Sharing Controls */}
                    {isAdmin && (
                      <div className="pt-8 mt-8 border-t border-stone-100 flex flex-col gap-6">
                        <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
                          <div className="flex flex-wrap gap-4">
                            {/* Public Toggle */}
                            <button
                              onClick={() => setIsPublic(!isPublic)}
                              className={`flex items-center gap-3 px-6 py-3 rounded-2xl text-[13px] font-black tracking-wide transition-all shadow-sm ${
                                isPublic ? 'bg-emerald-600 text-white shadow-emerald-200' : 'bg-stone-100 text-stone-500 hover:bg-stone-200'
                              }`}
                            >
                              {isPublic ? <Languages className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                              {isPublic ? 'מתכון ציבורי (תבנית)' : 'הפוך למתכון ציבורי'}
                            </button>

                            {/* Sharing Panel Toggle */}
                            <button
                              onClick={() => setShowSharingPanel(!showSharingPanel)}
                              className={`flex items-center gap-3 px-6 py-3 rounded-2xl text-[13px] font-black tracking-wide transition-all shadow-sm ${
                                sharedWith.length > 0 ? 'bg-blue-600 text-white shadow-blue-200' : 'bg-stone-100 text-stone-500 hover:bg-stone-200'
                              }`}
                            >
                              <Users className="w-4 h-4" />
                              {sharedWith.length > 0 ? `${sharedWith.length} משתמשים משתפים` : 'שתף עם משתמש ספציפי'}
                            </button>
                          </div>

                          {/* Selected Users Summary */}
                          {sharedWith.length > 0 && (
                            <div className="flex -space-x-2 space-x-reverse">
                              {sharedWith.map((swId, idx) => {
                                const u = systemUsers.find(user => user.id === swId);
                                return (
                                  <div 
                                    key={`shared-avatar-${swId}-${idx}`} 
                                    className="w-10 h-10 rounded-full border-2 border-white bg-stone-200 overflow-hidden relative group/avatar shadow-sm" 
                                    title={u?.email}
                                  >
                                    {u?.photoURL ? (
                                      <img src={u.photoURL} alt="" className="w-full h-full object-cover" />
                                    ) : (
                                      <div className="w-full h-full flex items-center justify-center text-[10px] font-black text-stone-500 bg-stone-100">
                                        {u?.email?.[0].toUpperCase() || '?'}
                                      </div>
                                    )}
                                    <div className="absolute inset-0 bg-stone-900/40 opacity-0 group-hover/avatar:opacity-100 transition-opacity flex items-center justify-center">
                                      <button 
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setSharedWith(prev => prev.filter(id => id !== swId));
                                        }}
                                        className="text-white"
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    </div>
                                  </div>
                                )
                              })}
                            </div>
                          )}
                        </div>

                        {/* Sharing User Selection Panel */}
                        <AnimatePresence>
                          {showSharingPanel && isAdmin && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              className="p-8 bg-stone-50 rounded-[2rem] border border-stone-200 overflow-hidden shadow-inner"
                            >
                              <div className="flex items-center justify-between mb-6">
                                <div className="flex items-center gap-3">
                                  <div className="w-1.5 h-4 bg-blue-500 rounded-full" />
                                  <h4 className="text-sm font-black text-stone-800 uppercase tracking-[0.2em]">בחר משתמשים לשיתוף ועריכה משותפת</h4>
                                </div>
                                <button onClick={() => setShowSharingPanel(false)} className="p-2 hover:bg-stone-200 rounded-full transition-colors">
                                  <X className="w-4 h-4 text-stone-400" />
                                </button>
                              </div>
                              
                              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                                {systemUsers.filter(u => u.id !== userId).length === 0 ? (
                                  <div className="col-span-full py-8 text-center text-stone-400 text-sm font-medium border-2 border-dashed border-stone-200 rounded-[1.5rem]">
                                    אין משתמשים אחרים במערכת לשיתוף
                                  </div>
                                ) : (
                                  systemUsers.filter(u => u.id !== userId).map(u => {
                                    const isSelected = sharedWith.includes(u.id);
                                    return (
                                      <button
                                        key={`user-select-${u.id}`}
                                        onClick={() => {
                                          setSharedWith(prev => 
                                            prev.includes(u.id) ? prev.filter(id => id !== u.id) : [...prev, u.id]
                                          );
                                        }}
                                        className={`flex items-center gap-4 p-4 rounded-[1.5rem] border-2 transition-all text-right group ${
                                          isSelected 
                                            ? 'bg-blue-600 border-blue-600 text-white shadow-xl shadow-blue-100 scale-[1.02]' 
                                            : 'bg-white border-stone-100 text-stone-600 hover:border-blue-200 hover:bg-blue-50/10'
                                        }`}
                                      >
                                        <div className={`w-10 h-10 rounded-full overflow-hidden shrink-0 border-2 ${isSelected ? 'border-white/30' : 'border-stone-100'}`}>
                                          {u.photoURL ? (
                                            <img src={u.photoURL} alt="" className="w-full h-full object-cover" />
                                          ) : (
                                            <div className={`w-full h-full flex items-center justify-center text-xs font-black ${isSelected ? 'text-white' : 'text-stone-400'}`}>
                                              {u.email?.[0].toUpperCase()}
                                            </div>
                                          )}
                                        </div>
                                        <div className="flex flex-col truncate">
                                          <span className="text-xs font-black truncate">{u.displayName || u.email.split('@')[0]}</span>
                                          <span className={`text-[10px] font-bold truncate opacity-70 ${isSelected ? 'text-blue-50' : 'text-stone-400'}`}>
                                            {u.email}
                                          </span>
                                        </div>
                                        {isSelected && (
                                          <div className="mr-auto">
                                            <CheckCircle2 className="w-4 h-4 text-white" />
                                          </div>
                                        )}
                                      </button>
                                    )
                                  })
                                )}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    )}
                  </div>
                </div>

              {/* Weights Integrated Section */}

              {/* Weights Integrated Section */}
                  <div className="pt-8 border-t border-stone-50">
                    <div className="flex items-center justify-between mb-6">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-emerald-50 rounded-lg flex items-center justify-center">
                          <Scale className="w-4 h-4 text-emerald-600" />
                        </div>
                        <h4 className="text-[13px] font-semibold text-slate-600 uppercase tracking-wide">מערכת משקלים ותפוקה</h4>
                        <p className="text-[10px] text-emerald-600 font-bold mt-1 tracking-tight italic">* הערכי משקל יעודכנו רק אחרי בחירת רכיבים</p>
                      </div>
                      <div className="flex items-center gap-3 bg-stone-50 px-4 py-2 rounded-xl border border-stone-100">
                        <span className="text-[10px] font-black text-stone-500 uppercase tracking-widest">מתכון נוזלי?</span>
                        <button 
                          onClick={() => setIsLiquid(!isLiquid)}
                          className={`w-10 h-6 rounded-full transition-all relative ${isLiquid ? 'bg-emerald-600' : 'bg-stone-200'}`}
                        >
                          <div className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow-sm transition-all ${isLiquid ? 'right-5' : 'right-1'}`} />
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                      {/* Gross Weight */}
                      <div className="bg-stone-50/50 rounded-2xl p-5 border border-stone-100 group/weight hover:border-emerald-200 transition-all">
                        <span className="text-[13px] font-semibold text-slate-600 uppercase tracking-wide">משקל ברוטו (Gross)</span>
                        <div className="flex items-baseline gap-1">
                          <span className="text-3xl font-black text-stone-900 tabular-nums tracking-tighter">{Math.round(totalWeight)}</span>
                          <span className="text-[10px] font-bold text-stone-400 uppercase">{isLiquid ? 'מ"ל' : "ג'"}</span>
                        </div>
                      </div>

                      {/* Net Weight */}
                      <div className="bg-emerald-50 rounded-2xl p-5 border border-emerald-100 group/weight hover:border-emerald-300 transition-all">
                        <div className="flex items-center justify-between mb-2">
                          <div className="group relative flex items-center gap-1.5 cursor-help">
                            <span className="text-[13px] font-semibold text-emerald-700 uppercase tracking-wide">משקל נטו (Net)</span>
                            <Info className="w-3.5 h-3.5 text-emerald-400" />
                            <div className="absolute bottom-full right-0 mb-2 w-64 p-3 bg-stone-900 text-white text-[11px] rounded-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 shadow-xl leading-relaxed text-right">
                              <p>אם שוקלים את המוצר אחרי בישול או אפייה, יש לעדכן את משקל הנטו ידנית <strong>רק בתנאי</strong> שלא נבחר פקטור מוגדר מתוך תהליך הכנה ובישול.</p>
                              <p className="mt-1.5 text-emerald-400 font-bold">שימוש בפקטור בישול מעדכן את משקל הנטו אוטומטית.</p>
                              <div className="absolute bottom-[-4px] right-4 w-2 h-2 bg-stone-900 rotate-45"></div>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <input 
                            type="number" 
                            value={netWeight || ''}
                            onChange={(e) => setNetWeight(e.target.value ? Number(e.target.value) : undefined)}
                            disabled={!!selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1}
                            className={`bg-transparent text-[16px] font-normal text-emerald-900 w-full outline-none focus:ring-0 placeholder:text-emerald-200 tabular-nums tracking-tighter ${!!selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1 ? 'opacity-40 cursor-not-allowed' : ''}`}
                            placeholder={Math.round(totalWeight).toString()}
                          />
                          <span className="text-[10px] font-bold text-emerald-600 uppercase">{isLiquid ? 'מ"ל' : "ג'"}</span>
                        </div>
                      </div>

                      {/* Packaging Weight */}
                      <div className="bg-white rounded-2xl p-5 border border-stone-100 group/weight hover:border-blue-200 transition-all shadow-sm">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[13px] font-semibold text-slate-600 uppercase tracking-wide">משקל אריזה (Tare)</span>
                          <Package className="w-3 h-3 text-stone-300" />
                        </div>
                        <div className="flex items-center gap-1">
                          <input 
                            type="number" 
                            value={packagingWeightGrams || ''}
                            onChange={(e) => setPackagingWeightGrams(e.target.value ? Number(e.target.value) : undefined)}
                            placeholder="0"
                            className="bg-transparent text-[16px] font-normal text-stone-900 w-full outline-none focus:ring-4 focus:ring-blue-500/5 rounded-lg placeholder:text-stone-200 tabular-nums tracking-tighter transition-all"
                          />
                          <span className="text-[10px] font-bold text-stone-400 uppercase">ג'</span>
                        </div>
                      </div>

                      {/* Final Gross Weight (Calculated) */}
                      <div className="bg-stone-900 rounded-2xl p-5 border border-stone-800 group/weight transition-all">
                        <span className="text-[13px] font-semibold text-stone-400 uppercase tracking-wide">ברוטו למכירה (Net + Tare)</span>
                        <div className="flex items-baseline gap-1">
                          <span className="text-3xl font-black text-white tabular-nums tracking-tighter">
                            {Math.round((netWeight || totalWeight) + (packagingWeightGrams || 0))}
                          </span>
                          <span className="text-[10px] font-bold text-stone-500 uppercase">{isLiquid ? 'מ"ל' : "ג'"}</span>
                        </div>
                        <div className="mt-1 text-[8px] font-bold text-stone-500 uppercase tracking-widest bg-stone-800/50 px-2 py-0.5 rounded inline-block">
                          מחושב אוטומטית
                        </div>
                      </div>

                      {/* Shrinkage Display */}
                      <div className="bg-stone-50/50 rounded-2xl p-5 border border-stone-100 flex items-center justify-between group/weight hover:border-orange-200 transition-all">
                         <div className="flex flex-col">
                          <div className="flex items-center gap-1.5 mb-1">
                            <div className="group relative flex items-center gap-1.5 cursor-help">
                              <span className="text-[13px] font-semibold text-slate-600 uppercase tracking-wide">פחת תהליכי</span>
                              <Info className="w-3.5 h-3.5 text-stone-400" />
                              <div className="absolute bottom-full right-0 mb-2 w-64 p-3 bg-stone-900 text-white text-[11px] rounded-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 shadow-xl leading-relaxed text-right font-sans">
                                <p className="font-bold mb-1 font-rubik text-orange-400">כיצד מחושב אחוז הפחת?</p>
                                <p>אחוז הפחת מייצג את איבוד המשקל בתהליך הייצור (בישול, אפייה, אידוי וכו').</p>
                                <p className="mt-1.5 bg-stone-800 p-2 rounded text-[10px] font-mono border border-stone-700 leading-normal text-left" dir="ltr">
                                  % loss = [ (Gross - Net) / Gross ] × 100
                                </p>
                                <p className="mt-1.5 leading-normal">הפרש המשקל כאן הוא <strong className="text-orange-300 font-bold">{netWeight ? Math.abs(Math.round(totalWeight - netWeight)) : 0} ג'</strong> מתוך סה"כ משקל גולמי ({Math.round(totalWeight)} ג').</p>
                                <div className="absolute bottom-[-4px] right-4 w-2 h-2 bg-stone-900 rotate-45"></div>
                              </div>
                            </div>
                          </div>
                           <span className="text-xl font-black text-stone-800 tabular-nums">{netWeight ? Math.abs(Math.round(totalWeight - netWeight)) : 0} ג'</span>
                         </div>
                         {netWeight && netWeight !== totalWeight && (
                           <div className="bg-orange-50 text-orange-700 px-3 py-1 rounded-xl text-[10px] font-black border border-orange-100">
                             {Math.round((Math.abs(totalWeight - netWeight) / totalWeight) * 100)}%
                           </div>
                         )}
                      </div>
                    </div>

                    {/* Ingredient Addition & List Section - Moved here after Weights */}
                    <div className="pt-12 mt-12 border-t border-stone-100">
                      {/* Search Section */}
                      <div className="mb-14 relative">
                        <div className="flex flex-col px-2 gap-6 mb-8">
                          <div className="flex items-center justify-between">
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
                          </div>
                        </div>

                        <div className="relative group mb-8">
                          <div className="absolute -inset-1 bg-gradient-to-r from-emerald-500/10 to-teal-500/10 blur-2xl group-focus-within:opacity-100 opacity-0 transition-opacity rounded-[3rem]" />
                          <div className="relative flex flex-col bg-white border-2 border-stone-50 rounded-[2.5rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:shadow-[0_20px_50px_rgba(0,0,0,0.08)] hover:border-emerald-100 focus-within:border-emerald-500 focus-within:shadow-emerald-500/10 transition-all duration-500">
                            <div className="flex items-center w-full">
                              <div className="flex flex-1 items-center gap-6 pr-8">
                                <Search className={`w-7 h-7 transition-all duration-500 ${searchTerm ? 'text-emerald-500 scale-110' : 'text-stone-200'}`} />
                                <input 
                                  type="text" 
                                  value={searchTerm}
                                  onChange={(e) => setSearchTerm(e.target.value)}
                                  className="flex-1 py-6 bg-transparent outline-none text-[16px] font-normal text-stone-900 placeholder:text-gray-400 transition-all caret-emerald-500"
                                  placeholder="חפש רכיב לפי שם, ברקוד או מספר E..."
                                />
                              </div>
                              <div className="flex items-center gap-3 pl-4 pr-3">
                                {searchTerm && (
                                  <button onClick={() => setSearchTerm('')} className="p-3.5 text-stone-300 hover:text-stone-500 hover:bg-stone-50 rounded-2xl transition-all">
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
                                    {(searchCategory !== 'הכל' || searchSource !== 'all') && (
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
                                            <span className="font-rubik text-[14px] font-semibold text-[#2d3748]">מאפייני סינון חיפוש</span>
                                            <button 
                                              type="button" 
                                              onClick={() => {
                                                setSearchCategory('הכל');
                                                setSearchSource('all');
                                              }}
                                              className="text-[11px] font-bold text-red-500 hover:text-red-700 transition-colors"
                                            >
                                              איפוס סינונים
                                            </button>
                                          </div>
                                          
                                          <div className="space-y-4">
                                            <div className="space-y-1.5 flex flex-col items-start w-full">
                                              <label className="text-[11px] font-bold text-[#718096]">קטגוריית מזון</label>
                                              <div className="relative w-full">
                                                <select
                                                  value={searchCategory}
                                                  onChange={(e) => setSearchCategory(e.target.value)}
                                                  className="w-full pl-10 pr-4 py-2.5 bg-stone-50 hover:bg-stone-100/50 border border-stone-200 rounded-xl font-rubik text-xs font-semibold text-stone-800 outline-none cursor-pointer appearance-none text-right"
                                                >
                                                  <option value="הכל">כל הקטגוריות</option>
                                                  {CATEGORIES.map(cat => (
                                                    <option key={cat.id} value={cat.id}>{cat.he}</option>
                                                  ))}
                                                </select>
                                                <div className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-stone-400">
                                                  <ChevronDown className="w-4 h-4" />
                                                </div>
                                              </div>
                                            </div>

                                            <div className="space-y-1.5 flex flex-col items-start w-full">
                                              <label className="text-[11px] font-bold text-[#718096]">מאגר מידע מקור</label>
                                              <div className="relative w-full">
                                                <select
                                                  value={searchSource}
                                                  onChange={(e) => setSearchSource(e.target.value)}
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
                                          <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest px-3">תוצאות חיפוש ({filteredItems.length})</span>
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
                                                if (item.type === 'food') {
                                                  addIngredient(item.data);
                                                } else {
                                                  addAdditive(item.data);
                                                }
                                              }}
                                              className="w-full text-right p-4 hover:bg-stone-50/80 active:bg-stone-100 flex items-center justify-between transition-colors font-sans group border-b border-stone-50 last:border-b-0"
                                            >
                                              <div className="flex items-center gap-3">
                                                <div className={`w-2 h-2 rounded-full ${item.type === 'food' ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                                                <div className="flex flex-col">
                                                  <span className="text-sm font-black text-stone-850 leading-snug">{item.matchedName}</span>
                                                  {item.type === 'food' && (
                                                    <span className="text-[11px] text-stone-500 font-bold mt-0.5">
                                                      שם רכיב רשמי: <span className="font-extrabold text-stone-700">{item.data.nameHe}</span>
                                                    </span>
                                                  )}
                                                  {item.type === 'food' && item.data.aliases?.he && item.data.aliases.he.length > 0 && (
                                                    <div className="text-[11px] text-stone-550 mt-1 flex flex-wrap items-center gap-1.5">
                                                      <span className="font-extrabold text-stone-600 block shrink-0">כינויים נוספים:</span>
                                                      <div className="flex flex-wrap gap-1">
                                                        {item.data.aliases.he.map((alias, aIdx) => {
                                                          const isMatched = alias.toLowerCase().includes(searchTerm.toLowerCase());
                                                          return (
                                                            <span
                                                              key={aIdx}
                                                              className={`px-1.5 py-0.5 rounded-md text-[10px] font-black leading-none transition-all ${
                                                                isMatched
                                                                  ? 'bg-emerald-50 text-emerald-850 border border-emerald-200/60 shadow-sm font-extrabold'
                                                                  : 'bg-stone-50 text-stone-500 border border-stone-150'
                                                              }`}
                                                            >
                                                              {alias}
                                                            </span>
                                                          );
                                                        })}
                                                      </div>
                                                    </div>
                                                  )}
                                                  <div className="flex flex-wrap items-center gap-2 mt-1.5">
                                                    {item.type === 'food' ? (
                                                      <>
                                                        <span className="text-[10px] font-medium text-stone-550 bg-stone-50 border border-stone-100 rounded-md px-1.5 py-0.5">
                                                          מקור: {getSourceHebrew(item.data.source)}
                                                        </span>
                                                        <span className="text-[10px] font-medium text-stone-550 bg-stone-50 border border-stone-100 rounded-md px-1.5 py-0.5">
                                                          קטגוריה: {getCategoryHebrew(item.data.category)}
                                                        </span>
                                                        {(item.data.isCompositeIngredient || (item.data.subIngredients && item.data.subIngredients.length > 0)) && (
                                                          <span className="text-[10px] font-black text-amber-800 bg-amber-55 border border-amber-200 rounded-md px-1.5 py-0.5 shadow-sm">
                                                            רכיב מורכב
                                                          </span>
                                                        )}
                                                      </>
                                                    ) : (
                                                      <span className="text-[10px] font-medium text-amber-700 bg-amber-50 border border-amber-100 rounded-md px-1.5 py-0.5">
                                                        קטגוריה: {item.data.category_he || 'תוסף מזון'}
                                                      </span>
                                                    )}
                                                    {item.type === 'food' && item.data.brand && (
                                                      <span className="text-[9px] font-black bg-stone-100 px-1.5 py-0.5 rounded text-stone-550 border border-stone-200/40">{item.data.brand}</span>
                                                    )}
                                                    {item.type === 'food' && (
                                                      <>
                                                        {item.data.containsAllergens && item.data.containsAllergens.length > 0 && (
                                                          <span className="text-[9px] font-bold text-red-750 bg-red-50 border border-red-150 px-1.5 py-0.5 rounded-md flex items-center gap-0.5 shrink-0">
                                                            מכיל: {item.data.containsAllergens.map(id => expandedAllergens.find(a => a.id === id)?.name_he || allergens.find(a => a.id === id)?.name_he || id).join(', ')}
                                                          </span>
                                                        )}
                                                        {item.data.mayContainAllergens && item.data.mayContainAllergens.length > 0 && (
                                                          <span className="text-[9px] font-bold text-amber-700 bg-amber-50 border border-amber-100 px-1.5 py-0.5 rounded-md flex items-center gap-0.5 shrink-0">
                                                            עלול להכיל: {item.data.mayContainAllergens.map(id => expandedAllergens.find(a => a.id === id)?.name_he || allergens.find(a => a.id === id)?.name_he || id).join(', ')}
                                                          </span>
                                                        )}
                                                      </>
                                                    )}
                                                  </div>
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
                                          <span className="text-[11px] text-stone-500 font-bold">האם הרכיב הספציפי שחיפשת חסר?</span>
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
                                        <p className="text-sm font-semibold text-stone-500 leading-relaxed">לא נמצאו רכיבים או תוספים במאגר עבור "{searchTerm}"</p>
                                        <button
                                          type="button"
                                          onClick={() => onAddNewIngredient(searchTerm)}
                                          className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs rounded-2xl shadow-lg hover:shadow-emerald-500/10 transition-all active:scale-95 transform hover:-translate-y-0.5 animate-in fade-in duration-200"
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
                      </div>

                    {/* Ingredients List */}
                    {selectedIngredients.length > 0 ? (
                      <div className="grid grid-cols-1 gap-12 w-full mt-12 pt-12 border-t border-stone-105">
                        <div className={`space-y-6 w-full transition-all duration-300 ${
                          isIngredientsExpanded 
                            ? 'fixed inset-0 z-[60] bg-[#fafafb] p-4 md:p-8 flex flex-col justify-stretch overflow-hidden' 
                            : ''
                        }`}>
                          {/* Workspace Top Control Panel */}
                          <div className={`flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 md:p-6 rounded-[2rem] transition-all ${
                            isIngredientsExpanded 
                              ? 'bg-white border border-stone-200 shadow-md mb-4' 
                              : 'bg-stone-50 border border-stone-100'
                          }`}>
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                {isIngredientsExpanded && (
                                  <span className="flex h-2 w-2 relative">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                                  </span>
                                )}
                                <h3 className="text-xl md:text-2xl font-black text-stone-900 tracking-tight flex items-center gap-2.5">
                                  {isIngredientsExpanded ? 'סביבת עבודה מורחבת לעריכת רכיבים' : 'רשימת רכיבי המתכון'}
                                  <span className="text-xs font-black bg-stone-100 text-stone-600 px-3 py-1 rounded-full border border-stone-200/50">
                                    {selectedIngredients.length} רכיבים
                                  </span>
                                </h3>
                              </div>
                              <p className="text-stone-400 text-xs font-semibold uppercase tracking-widest leading-relaxed">
                                סדר הרכיבים בטבלה קובע את סדר הופעתם בתווית על פי חוק המזון
                              </p>
                            </div>

                            {/* Stats summary ribbon if expanded */}
                            {isIngredientsExpanded && (
                              <div className="flex flex-wrap items-center gap-4 bg-[#f8fafc] border border-stone-200/60 p-3 md:px-5 md:py-3 rounded-2xl md:rounded-[1.25rem]">
                                <div className="text-right">
                                  <span className="block text-[9px] font-black text-stone-400 uppercase tracking-wide">סה"כ משקל גולמי:</span>
                                  <span className="font-rubik text-sm font-black text-stone-800">{Math.round(totalWeight)} ג'</span>
                                </div>
                                <div className="w-px h-8 bg-stone-200" />
                                <div className="text-right">
                                  <span className="block text-[9px] font-black text-stone-400 uppercase tracking-wide">משקל מוצר סופי (נטו):</span>
                                  <span className="font-rubik text-sm font-black text-emerald-600">{netWeight || Math.round(totalWeight)} ג'</span>
                                </div>
                                {netWeight && netWeight !== totalWeight && (
                                  <>
                                    <div className="w-px h-8 bg-stone-200" />
                                    <div className="text-right">
                                      <span className="block text-[9px] font-black text-stone-400 uppercase tracking-wide">אידוי / איבוד נוזלים:</span>
                                      <span className="font-rubik text-sm font-black text-orange-600">
                                        {Math.abs(Math.round(totalWeight - netWeight))} ג' ({Math.round((Math.abs(totalWeight - netWeight) / totalWeight) * 100)}%)
                                      </span>
                                    </div>
                                  </>
                                )}
                              </div>
                            )}
                            
                            <div className="flex flex-wrap items-center gap-3">
                              {/* Search Table Input Component */}
                              <div className="relative">
                                <Search className="w-4 h-4 text-stone-400 absolute right-3.5 top-1/2 -translate-y-1/2 cursor-text" />
                                <input
                                  type="text"
                                  placeholder="חיפוש מהיר ברכיבים..."
                                  value={ingredientFilterQuery}
                                  onChange={(e) => setIngredientFilterQuery(e.target.value)}
                                  className="w-full sm:w-60 pr-10 pl-4 py-2 bg-white hover:bg-stone-50 border border-stone-200 focus:border-emerald-500 rounded-xl md:rounded-2xl text-xs font-semibold outline-none transition-all shadow-inner focus:ring-4 focus:ring-emerald-500/10 placeholder:text-stone-400/80"
                                />
                                {ingredientFilterQuery && (
                                  <button 
                                    onClick={() => setIngredientFilterQuery('')} 
                                    className="p-1 text-stone-400 hover:text-stone-700 absolute left-2 top-1/2 -translate-y-1/2 transition-colors"
                                    title="נקה חיפוש"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>

                              <div className="flex bg-stone-100 p-1 rounded-xl md:rounded-2xl border border-stone-200">
                                <button
                                  onClick={() => setIngredientsViewMode('table')}
                                  className={`p-2 rounded-lg md:rounded-xl transition-all ${ingredientsViewMode === 'table' ? 'bg-white text-emerald-600 shadow-sm' : 'text-stone-400 hover:text-stone-600'}`}
                                  title="תצוגת טבלה"
                                >
                                  <List className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => setIngredientsViewMode('cards')}
                                  className={`p-2 rounded-lg md:rounded-xl transition-all ${ingredientsViewMode === 'cards' ? 'bg-white text-emerald-600 shadow-sm' : 'text-stone-400 hover:text-stone-600'}`}
                                  title="תצוגת כרטיסים"
                                >
                                  <LayoutGrid className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => setIsIngredientsExpanded(!isIngredientsExpanded)}
                                  className={`p-2 rounded-lg md:rounded-xl transition-all ${isIngredientsExpanded ? 'bg-emerald-600 text-white shadow-md' : 'text-stone-400 hover:text-stone-600 hover:bg-stone-200'}`}
                                  title={isIngredientsExpanded ? "מזער טבלה" : "הגדל לתצוגת מסך מלא"}
                                >
                                  {isIngredientsExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                                </button>
                              </div>

                              {ingredientsViewMode === 'table' && (
                                <button
                                  onClick={() => setIsTableColumnsExpanded(!isTableColumnsExpanded)}
                                  className={`flex items-center gap-1.5 px-4 py-2 rounded-xl md:rounded-2xl text-xs font-black border transition-all ${
                                    isTableColumnsExpanded 
                                      ? 'bg-blue-600 border-blue-600 text-white shadow-sm hover:bg-blue-700' 
                                      : 'bg-white border-stone-200 text-stone-700 shadow-sm hover:bg-stone-50'
                                  }`}
                                  title={isTableColumnsExpanded ? "צמצם את תצוגת העמודות" : "הרחב את תצוגת העמודות (כולל ויטמינים ומינרלים)"}
                                >
                                  <SlidersHorizontal className="w-3.5 h-3.5" />
                                  <span>{isTableColumnsExpanded ? 'תצוגה מצומצמת' : 'הרחב עמודות'}</span>
                                </button>
                              )}

                              {selectedIngredients.length > 1 && (
                                <button
                                  onClick={autoSortIngredients}
                                  className={`flex items-center gap-1.5 px-4 py-2 rounded-xl md:rounded-2xl text-xs font-black transition-all border ${
                                    isOrderCorrect 
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100' 
                                      : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100 hover:border-amber-300 animate-pulse'
                                  }`}
                                  title="סדר את הרכיבים בסדר יורד על פי משקלם"
                                >
                                  <ArrowUpDown className="w-3.5 h-3.5" />
                                  <span>{isOrderCorrect ? 'מיון תקין' : 'מיון אוטומטי (יורד)'}</span>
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
                                initial={{ opacity: 0, scale: 0.98 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.98 }}
                                transition={{ duration: 0.2 }}
                                className={`bg-white rounded-[2rem] border border-stone-200 overflow-hidden shadow-lg shadow-stone-100/50 font-sans w-full ${
                                  isIngredientsExpanded ? 'flex-1 flex flex-col min-h-0' : ''
                                }`}
                              >
                                <div className={`overflow-x-auto overflow-y-auto w-full relative scrollbar-thin ${
                                  isIngredientsExpanded 
                                    ? 'flex-1' 
                                    : filteredSelectedIngredients.length > 4 
                                      ? 'max-h-[740px]' 
                                      : 'max-h-none'
                                }`}>
                                  <table className={`w-full text-right border-separate border-spacing-0 transition-all duration-300 ${isTableColumnsExpanded ? 'min-w-0 lg:min-w-[1600px] xl:min-w-[2400px]' : 'min-w-0 lg:min-w-[1000px]'}`} dir="rtl">
                                    <thead className="sticky top-0 z-40">
                                      <tr>
                                        <th className="sticky right-0 top-0 z-50 bg-[#f8fafc] py-3 px-2 md:p-4 text-center w-12 md:w-20 border-b border-stone-200 min-w-[3rem] md:min-w-[5rem] shadow-sm">
                                          <div className="flex flex-col items-center gap-0.5">
                                            <span className="font-rubik text-[11px] md:text-xs font-black text-[#1e293b] uppercase tracking-wider">סדר</span>
                                            <span className="hidden md:inline text-[10px] font-bold text-stone-400 uppercase tracking-widest whitespace-nowrap">סדר הופעה</span>
                                          </div>
                                        </th>
                                        <th className="sticky right-12 md:right-20 top-0 z-50 bg-[#f8fafc] p-3 md:p-4 text-right border-b border-stone-200 border-l border-stone-200/80 shadow-[3px_0_5px_-3px_rgba(0,0,0,0.05)]">
                                          <div className="flex flex-col items-start gap-0.5">
                                            <span className="font-rubik text-xs font-black text-[#1e293b] uppercase tracking-wider">שם הרכיב והרכב</span>
                                            <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest whitespace-nowrap">חומר גלם / תוסף מזון</span>
                                          </div>
                                        </th>
                                        <th className="sticky top-0 z-30 bg-[#f8fafc] p-4 text-center w-36 border-b border-stone-200">
                                          <div className="flex flex-col items-center gap-0.5">
                                            <span className="font-rubik text-xs font-black text-[#1e293b] uppercase tracking-wider">משקל רכיב</span>
                                            <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest whitespace-nowrap">(ג׳ או מ״ל)</span>
                                          </div>
                                        </th>
                                        {visibleNutrients.map((n, idx) => {
                                          const isMandatory = MANDATORY_NUTRIENTS.some(mn => mn.id === n.id);
                                          return (
                                            <th 
                                              key={`header-${n.id}-${idx}`} 
                                              className={`sticky top-0 z-30 p-4 text-center border-b border-stone-200 group/th relative hidden lg:table-cell ${
                                                isMandatory 
                                                  ? 'bg-[#f0fdf4] text-emerald-950 font-black' 
                                                  : 'bg-[#f0f9ff] text-blue-950 font-black'
                                              }`}
                                            >
                                              <div className="flex flex-col items-center gap-0.5">
                                                <span className="font-rubik text-xs font-black whitespace-nowrap">
                                                  {n.labelHe}
                                                </span>
                                                <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest whitespace-nowrap">
                                                  ({n.unitHe}){isMandatory && n.id !== 'water_g' ? ' - חובה' : ''}
                                                </span>
                                              </div>
                                            </th>
                                          );
                                        })}
                                        <th className="sticky top-0 z-30 bg-[#f8fafc] p-4 text-center w-28 border-b border-stone-200 group/qid relative">
                                          <div className="flex flex-col items-center gap-0.5">
                                            <div className="flex items-center gap-1 cursor-help justify-center">
                                              <span className="font-rubik text-xs font-black text-[#1e293b] uppercase tracking-wider">אחוז QUID</span>
                                              <Info className="w-3 h-3 text-stone-400" />
                                            </div>
                                            <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest whitespace-nowrap">(אחוז מהמוצר)</span>
                                          </div>
                                          <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 w-56 p-3 bg-[#0f172a] text-white text-[10px] font-medium rounded-xl opacity-0 pointer-events-none group-hover/qid:opacity-100 transition-all duration-200 z-50 shadow-2xl text-right leading-relaxed border border-slate-800">
                                            <div className="text-emerald-400 font-bold mb-1">כיצד מחושב QUID במוצר?</div>
                                            <div>משקל רכיב גולמי חלקי {netWeight && netWeight > 0 ? 'המשקל הסופי של המוצר לאחר בישול (נטו)' : 'סה"כ משקל חומרי הגלם במתכון'} כפול 100.</div>
                                          </div>
                                        </th>
                                        <th className="sticky top-0 z-30 bg-[#f8fafc] p-4 text-center w-24 border-b border-stone-200">
                                          <div className="flex flex-col items-center gap-0.5">
                                            <span className="font-rubik text-xs font-black text-[#1e293b] uppercase tracking-wider">בתווית?</span>
                                            <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest whitespace-nowrap">(סימון)</span>
                                          </div>
                                        </th>
                                        <th className="sticky top-0 z-30 bg-[#f8fafc] p-4 text-center w-24 border-b border-stone-200">
                                          <div className="flex flex-col items-center gap-0.5">
                                            <span className="font-rubik text-xs font-black text-[#1e293b] uppercase tracking-wider">הסרה</span>
                                            <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest whitespace-nowrap">(מחיקה)</span>
                                          </div>
                                        </th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-stone-100">
                                      {filteredSelectedIngredients.length === 0 ? (
                                        <tr>
                                          <td colSpan={6 + visibleNutrients.length} className="p-16 text-center text-stone-400 font-bold bg-stone-50/50">
                                            <div className="flex flex-col items-center gap-3">
                                              <Search className="w-10 h-10 text-stone-300 stroke-[1.5]" />
                                              <p className="text-base text-stone-500">לא נמצאו רכיבים התואמים את החיפוש</p>
                                              <button 
                                                onClick={() => setIngredientFilterQuery('')} 
                                                className="mt-2 text-xs text-blue-600 hover:text-blue-800 underline font-black"
                                              >
                                                נקה מסננים
                                              </button>
                                            </div>
                                          </td>
                                        </tr>
                                      ) : (
                                        filteredSelectedIngredients.map((ing, idx) => (
                                          <tr 
                                            key={`ing-row-${ing.instanceId || idx}-${idx}`} 
                                            className="group hover:bg-[#f8fafc] transition-colors duration-200 border-b border-stone-100"
                                          >
                                            {/* Order index cell */}
                                            <td className="sticky right-0 z-20 bg-white group-hover:bg-[#f8fafc] transition-colors p-2 md:p-3 w-12 md:w-20 text-center border-l border-stone-100/60 shadow-[3px_0_5px_-3px_rgba(0,0,0,0.02)]">
                                              <div className="flex flex-col items-center justify-center gap-1">
                                                <div className="flex flex-col -space-y-1">
                                                  <button
                                                    onClick={() => moveIngredient(ing.originalIndex, 'up')}
                                                    disabled={ing.originalIndex === 0}
                                                    className="p-1 text-stone-300 hover:text-emerald-600 hover:scale-110 active:scale-95 disabled:opacity-20 disabled:pointer-events-none transition-all"
                                                    title="הזז למעלה"
                                                  >
                                                    <ChevronUp className="w-3.5 h-3.5" />
                                                  </button>
                                                  <button
                                                    onClick={() => moveIngredient(ing.originalIndex, 'down')}
                                                    disabled={ing.originalIndex === selectedIngredients.length - 1}
                                                    className="p-1 text-stone-300 hover:text-emerald-600 hover:scale-110 active:scale-95 disabled:opacity-20 disabled:pointer-events-none transition-all"
                                                    title="הזז למטה"
                                                  >
                                                    <ChevronDown className="w-3.5 h-3.5" />
                                                  </button>
                                                </div>
                                                <span className="font-rubik text-[10px] md:text-xs font-black text-slate-700 bg-slate-100 px-1.5 md:px-2 py-0.5 rounded-md shadow-sm border border-slate-200/50">
                                                  {ing.originalIndex + 1}
                                                </span>
                                              </div>
                                            </td>

                                            {/* Ingredient Name with Rich Layout */}
                                            <td className="sticky right-12 md:right-20 z-20 bg-white group-hover:bg-[#f8fafc] transition-colors p-3 md:p-4 border-l border-stone-200 shadow-[4px_0_8px_-4px_rgba(0,0,0,0.04)]">
                                              <div className="space-y-1.5 md:space-y-2 max-w-[140px] sm:max-w-[200px] md:max-w-[400px]">
                                                <div className="flex flex-wrap items-center gap-2">
                                                  <button
                                                    onClick={() => {
                                                      const food = foods.find(f => f.id === ing.foodId);
                                                      if (food) onViewFood(food);
                                                    }}
                                                    className="text-right hover:text-emerald-700 transition-colors group/name flex-1 min-w-0"
                                                  >
                                                    <h4 
                                                      className="font-rubik text-15 font-black text-slate-800 tracking-tight leading-tight group-hover/name:text-emerald-700 transition-colors truncate"
                                                      title={ing.nameHe}
                                                    >
                                                      {ing.isAdditive ? (
                                                        `${ing.technologicalRole} (${ing.nameHe.includes(' - ') ? ing.nameHe.split(' - ')[1] : ing.nameHe}${ing.eNumber ? ` ${ing.eNumber}` : ''})`
                                                      ) : ing.nameHe}
                                                    </h4>
                                                  </button>
                                                  {ing.subIngredients && ing.subIngredients.length > 0 && (
                                                    <span className="text-[10px] px-2 py-0.5 rounded-lg bg-amber-50 text-amber-700 font-bold flex items-center gap-1 border border-amber-200/60 shrink-0">
                                                      <Layers className="w-2.5 h-2.5" />
                                                      מורכב
                                                    </span>
                                                  )}
                                                  <button
                                                    onClick={() => toggleIngredientExpansion(ing.originalIndex)}
                                                    className={`p-1 rounded-md text-stone-400 hover:text-emerald-600 hover:bg-emerald-50 transition-all ${
                                                      expandedIngredientIndices.includes(ing.originalIndex) ? 'bg-emerald-50 text-emerald-600' : ''
                                                    }`}
                                                    title="הצג הרכב מלא של הרכיב"
                                                  >
                                                    <Info className="w-3.5 h-3.5" />
                                                  </button>
                                                </div>

                                                {/* Row Ingredient Allergens Display */}
                                                {(() => {
                                                  const food = foods.find(f => f.id === ing.foodId);
                                                  const containsIds = Array.from(new Set([
                                                    ...(food?.containsAllergens || []),
                                                    ...((ing as any).containsAllergens || []),
                                                    ...((ing as any).contains_allergens || [])
                                                  ]));
                                                  const mayContainIds = Array.from(new Set([
                                                    ...(food?.mayContainAllergens || []),
                                                    ...((ing as any).mayContainAllergens || []),
                                                    ...((ing as any).may_contain_allergens || [])
                                                  ]));

                                                  if (containsIds.length === 0 && mayContainIds.length === 0) return null;

                                                  return (
                                                    <div className="flex flex-col gap-1 mt-1 text-[10px]">
                                                      {containsIds.length > 0 && (
                                                        <div className="flex flex-wrap items-center gap-1">
                                                          <span className="font-bold text-red-700 shrink-0">מכיל:</span>
                                                          {containsIds.map(id => {
                                                            const resolved = expandedAllergens.find(a => a.id === id) || allergens.find(a => a.id === id);
                                                            return (
                                                              <span key={`row-contains-${id}`} className="px-1.5 py-0.5 text-red-700 bg-red-50 rounded-md border border-red-100/50 leading-tight">
                                                                {resolved?.name_he || id}
                                                              </span>
                                                            );
                                                          })}
                                                        </div>
                                                      )}
                                                      {mayContainIds.length > 0 && (
                                                        <div className="flex flex-wrap items-center gap-1">
                                                          <span className="font-bold text-amber-700 shrink-0">עלול להכיל:</span>
                                                          {mayContainIds.map(id => {
                                                            const resolved = expandedAllergens.find(a => a.id === id) || allergens.find(a => a.id === id);
                                                            return (
                                                              <span key={`row-may-${id}`} className="px-1.5 py-0.5 text-amber-700 bg-amber-50 rounded-md border border-amber-100/50 leading-tight">
                                                                {resolved?.name_he || id}
                                                              </span>
                                                            );
                                                          })}
                                                        </div>
                                                      )}
                                                    </div>
                                                  );
                                                })()}

                                                <AnimatePresence mode="popout">
                                                  {expandedIngredientIndices.includes(ing.originalIndex) && (
                                                    <motion.div 
                                                      initial={{ height: 0, opacity: 0 }}
                                                      animate={{ height: 'auto', opacity: 1 }}
                                                      exit={{ height: 0, opacity: 0 }}
                                                      className="overflow-hidden"
                                                    >
                                                      <div className="bg-[#f8fafc] rounded-xl p-3 border border-slate-200 mt-2 block lg:hidden max-w-md">
                                                        <span className="block text-[10px] font-black text-slate-500 mb-1.5 uppercase tracking-wider text-right">עריכת ערכים תזונתיים ל-100 גרם:</span>
                                                        <div className="grid grid-cols-2 gap-2 mt-1" dir="rtl">
                                                          {visibleNutrients.map((n, nIdx) => {
                                                            const nutrient = ing.nutrients.find(nut => nut.code === n.id);
                                                            const valPer100 = nutrient ? nutrient.value : undefined;
                                                            const totalVal = valPer100 !== undefined ? (valPer100 * ing.weight / 100) : undefined;
                                                            return (
                                                              <div key={`m-nut-edit-${ing.instanceId || idx}-${n.id}-${nIdx}`} className="bg-white p-2 rounded-lg border border-stone-200 shadow-xxs flex flex-col justify-between">
                                                                <div className="flex justify-between items-center text-[10px] pb-1 border-b border-stone-100 mb-1">
                                                                  <span className="font-semibold text-slate-700 truncate max-w-[70px]">{n.labelHe}</span>
                                                                  <span className="text-stone-400 font-bold">({n.unitHe})</span>
                                                                </div>
                                                                <div className="space-y-1">
                                                                  <div className="flex items-center justify-between text-[11px]">
                                                                    <span className="text-stone-400">ל-100ג׳:</span>
                                                                    <input 
                                                                      type="number"
                                                                      value={valPer100 !== undefined ? Number(valPer100.toFixed(2)) : ''}
                                                                      onChange={(e) => updateIngredientNutrient(ing.originalIndex, n.id, Number(e.target.value))}
                                                                      className="w-12 bg-stone-50 border border-stone-200 rounded px-1 py-0.5 text-center font-rubik text-[10px] font-bold text-slate-800 outline-none focus:border-blue-500"
                                                                      placeholder="0"
                                                                    />
                                                                  </div>
                                                                  <div className="flex items-center justify-between text-[10px]">
                                                                    <span className="text-stone-500 font-medium">סה"כ:</span>
                                                                    <span className="font-semibold font-rubik text-slate-800">
                                                                      {totalVal !== undefined ? formatNutrientValue(totalVal) : '-'}
                                                                    </span>
                                                                  </div>
                                                                </div>
                                                              </div>
                                                            );
                                                          })}
                                                        </div>
                                                      </div>

                                                      <div className="bg-slate-50/80 rounded-xl p-3 border border-slate-200/50 mt-1 max-w-md">
                                                        <span className="block text-[10px] font-black text-slate-400 mb-1.5 uppercase tracking-wider">הרכב רכיב מורכב:</span>
                                                        {ing.subIngredients && ing.subIngredients.length > 0 ? (
                                                          <div className="flex flex-wrap gap-1.5">
                                                            {ing.subIngredients.map((sub, sIdx) => (
                                                              <span 
                                                                key={`sub-ing-${ing.instanceId || ing.originalIndex}-${sub.nameHe}-${sIdx}`} 
                                                                className="text-[11px] font-semibold text-stone-700 bg-white px-2 py-1 rounded-lg border border-stone-200/60 shadow-xxs"
                                                              >
                                                                {sub.nameHe} {sub.QUIDString}
                                                              </span>
                                                            ))}
                                                          </div>
                                                        ) : (
                                                          <p className="text-xs text-stone-400 font-medium">לא הוזנו רכיבי משנה</p>
                                                        )}
                                                      </div>
                                                    </motion.div>
                                                  )}
                                                </AnimatePresence>
                                              </div>
                                            </td>

                                            {/* Weight Input Box Column */}
                                            <td className="p-3">
                                              <div className="flex items-center justify-center gap-1.5 bg-slate-50 border border-stone-200/80 rounded-xl p-1.5 shadow-inner max-w-[140px] mx-auto">
                                                <button 
                                                  onClick={() => updateIngredientWeight(ing.originalIndex, Math.max(0, (ing.weight || 0) - 10))}
                                                  className="w-7 h-7 bg-white text-stone-600 hover:text-red-600 hover:bg-red-50 hover:shadow shadow-sm rounded-lg transition-all font-black text-sm flex items-center justify-center border border-stone-200"
                                                  title="הפחת 10 גרם"
                                                >
                                                  -
                                                </button>
                                                <input 
                                                  type="number" 
                                                  step="any"
                                                  min="0"
                                                  value={ing.weight ?? ''}
                                                  onChange={(e) => updateIngredientWeight(ing.originalIndex, Number(e.target.value))}
                                                  className="w-14 bg-transparent text-center font-rubik text-sm font-black text-slate-800 outline-none border-b border-transparent focus:border-emerald-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                                  title="משקל בגרמים"
                                                />
                                                <button 
                                                  onClick={() => updateIngredientWeight(ing.originalIndex, (ing.weight || 0) + 10)}
                                                  className="w-7 h-7 bg-white text-stone-600 hover:text-emerald-600 hover:bg-emerald-50 hover:shadow shadow-sm rounded-lg transition-all font-black text-sm flex items-center justify-center border border-stone-200"
                                                  title="הוסף 10 גרם"
                                                >
                                                  +
                                                </button>
                                              </div>
                                            </td>

                                            {/* Dynamic Nutrient Value Cells inside mapping */}
                                            {visibleNutrients.map((n, nIdx) => {
                                              const nutrient = ing.nutrients.find(nut => nut.code === n.id);
                                              const valPer100 = nutrient ? nutrient.value : undefined;
                                              const totalVal = valPer100 !== undefined ? (valPer100 * ing.weight / 100) : undefined;
                                              const isMandatory = MANDATORY_NUTRIENTS.some(mn => mn.id === n.id);
                                              
                                              return (
                                                <td 
                                                  key={`cell-${ing.instanceId || idx}-${n.id}-${nIdx}`} 
                                                  className={`p-3 text-center border-l border-r border-stone-100/50 hidden lg:table-cell ${
                                                    isMandatory ? 'bg-emerald-50/10' : 'bg-blue-50/10'
                                                  }`}
                                                >
                                                  <div className="space-y-2">
                                                    {n.id === 'energy_kcal' ? (
                                                      <div className="flex flex-col items-center">
                                                        <div className="text-center">
                                                          <span className="text-[10px] font-bold text-stone-400 block mb-0.5">סה"כ:</span>
                                                          <p className="font-rubik text-[15px] font-black text-slate-800 leading-none">
                                                            {totalVal !== undefined ? formatNutrientValue(totalVal) : '-'}
                                                          </p>
                                                        </div>
                                                        <p 
                                                          className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-lg mt-1 border border-emerald-100/60 cursor-help"
                                                          title={getCalorieBreakdown(ing.nutrients, ing.weight).result}
                                                        >
                                                          {getCalorieBreakdown(ing.nutrients, ing.weight).formulatedTotal} (מחושב)
                                                        </p>
                                                        <div className="mt-2 flex flex-col items-center">
                                                          <span className="text-[10px] font-bold text-stone-400 block mb-0.5">ל-100 ג׳:</span>
                                                          <input 
                                                            type="number"
                                                            value={valPer100 !== undefined ? Number(valPer100.toFixed(2)) : ''}
                                                            onChange={(e) => updateIngredientNutrient(ing.originalIndex, n.id, Number(e.target.value))}
                                                            className="w-16 bg-white border border-stone-200 hover:border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 rounded-lg px-1.5 py-1 font-rubik text-xs font-semibold text-slate-800 text-center outline-none transition-all shadow-sm"
                                                            placeholder="0"
                                                          />
                                                        </div>
                                                      </div>
                                                    ) : (
                                                      <div className="flex flex-col items-center">
                                                        <div className="text-center">
                                                          <span className="text-[10px] font-bold text-stone-400 block mb-0.5">סה"כ:</span>
                                                          <p className="font-rubik text-[15px] font-black text-slate-800 leading-none">
                                                            {totalVal !== undefined ? formatNutrientValue(totalVal) : '-'}
                                                          </p>
                                                        </div>
                                                        <div className="mt-2 flex flex-col items-center">
                                                          <span className="text-[10px] font-bold text-stone-400 block mb-0.5">ל-100 ג׳:</span>
                                                          <input 
                                                            type="number"
                                                            value={valPer100 !== undefined ? Number(valPer100.toFixed(2)) : ''}
                                                            onChange={(e) => updateIngredientNutrient(ing.originalIndex, n.id, Number(e.target.value))}
                                                            className="w-16 bg-white border border-stone-200 hover:border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 rounded-lg px-1.5 py-1 font-rubik text-xs font-semibold text-slate-800 text-center outline-none transition-all shadow-sm"
                                                            placeholder="0"
                                                          />
                                                        </div>
                                                      </div>
                                                    )}
                                                  </div>
                                                </td>
                                              );
                                            })}

                                            {/* QUID columns percentage */}
                                            <td className="p-3 text-center group/quid-cell relative">
                                              {(netWeight || totalWeight) > 0 && (() => {
                                                const parsedPct = parsePercentFromName(ing.nameHe);
                                                const calculatedPct = Math.round((ing.weight / (netWeight || totalWeight)) * 100);
                                                const displayPct = parsedPct !== undefined ? parsedPct : calculatedPct;
                                                const isMismatched = parsedPct !== undefined && parsedPct !== calculatedPct;
                                                
                                                return (
                                                  <>
                                                    <span 
                                                      className={`px-3 py-1 rounded-xl font-rubik text-sm font-black transition-all duration-300 border shadow-xxs ${
                                                        isIngredientInProductName(ing.nameHe) 
                                                          ? (isMismatched 
                                                              ? 'bg-red-50 text-red-700 border-red-200' 
                                                              : 'bg-amber-50 text-amber-800 border-amber-200')
                                                          : 'bg-stone-50 text-stone-800 border-stone-200'
                                                      }`}
                                                      title={isMismatched 
                                                        ? `אחוז ה-QUID בשם המוצר (${parsedPct}%) שונה מהאחוז המחושב לפי משקל (${calculatedPct}%).` 
                                                        : `חישוב: (${ing.weight}g / ${(netWeight || totalWeight)}g) * 100 = ${((ing.weight / (netWeight || totalWeight)) * 100).toFixed(1)}%`}
                                                    >
                                                      {displayPct}%
                                                    </span>
                                                    <div className="absolute top-1/2 -translate-y-1/2 right-full mr-2 w-56 p-3 bg-[#0f172a] text-white text-[10px] font-medium rounded-xl opacity-0 pointer-events-none group-hover/quid-cell:opacity-100 transition-all duration-200 z-50 shadow-2xl text-right leading-relaxed border border-slate-800">
                                                      <div className="text-emerald-400 font-bold mb-1">פירוט חישוב QUID:</div>
                                                      <div className="space-y-1">
                                                        <div>משקל רכיב גולמי: <strong>{ing.weight} גרם</strong></div>
                                                        <div>משקל בסיס לתווית: <strong>{(netWeight || totalWeight)} גרם</strong></div>
                                                        <div>אחוז מחושב: <strong className="text-amber-400">{((ing.weight / (netWeight || totalWeight)) * 100).toFixed(2)}%</strong></div>
                                                        {parsedPct !== undefined && (
                                                          <div className="pt-1 mt-1 border-t border-slate-750">
                                                            אחוז רשום בשם המוצר: <strong className={isMismatched ? 'text-red-400' : 'text-emerald-400'}>{parsedPct}%</strong>
                                                          </div>
                                                        )}
                                                      </div>
                                                    </div>
                                                  </>
                                                );
                                              })()}
                                            </td>

                                            {/* Show on Label Column Toggle */}
                                            <td className="p-3 text-center">
                                              <button
                                                onClick={() => updateIngredientShowOnLabel(ing.originalIndex, !ing.showOnLabel)}
                                                className={`p-2.5 rounded-xl transition-all duration-205 md:scale-105 border ${
                                                  ing.showOnLabel === false 
                                                    ? 'bg-red-50 text-red-600 border-red-200 hover:bg-red-100' 
                                                    : 'bg-emerald-55 text-emerald-600 border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 shadow-sm'
                                                }`}
                                                title={ing.showOnLabel === false ? 'הרכיב מוסתר מהרכיבים בתווית' : 'הרכיב מופיע בתווית'}
                                              >
                                                {ing.showOnLabel === false ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                              </button>
                                            </td>

                                            {/* Action Delete Column button */}
                                            <td className="p-3 text-center">
                                              <div className="flex justify-center">
                                                <button 
                                                  onClick={() => removeIngredient(ing.originalIndex)}
                                                  className="p-2.5 text-stone-300 hover:text-red-600 hover:bg-red-50 hover:shadow-sm hover:scale-110 active:scale-95 border border-transparent hover:border-red-100 rounded-xl transition-all"
                                                  title="מחק רכיב מהמתכון"
                                                >
                                                  <Trash2 className="w-4 h-4" />
                                                </button>
                                              </div>
                                            </td>
                                          </tr>
                                        ))
                                      )}
                                    </tbody>
                                    <tfoot className="sticky bottom-0 z-30 bg-[#fafafa]">
                                      {/* Row 1: Absolute Totals */}
                                      <tr className="border-t border-b border-stone-250/60 font-black bg-[#fafafa] shadow-inner">
                                        <td className="sticky right-0 z-35 bg-[#fafafa] p-3 md:p-4 text-center w-12 md:w-20 min-w-[3rem] md:min-w-[5rem] border-b border-stone-200 shadow-sm"></td>
                                        <td className="sticky right-12 md:right-20 z-35 bg-[#fafafa] p-3 md:p-4 text-right font-rubik text-xs md:text-sm font-black text-slate-800 border-l border-stone-200 border-b border-stone-200 shadow-[3px_0_5px_-3px_rgba(0,0,0,0.05)]">סה"כ ערכים במתכון (מנה מלאה):</td>
                                        <td className="p-4 text-center font-rubik text-base font-black text-emerald-600 border-l border-r border-stone-200/40 bg-[#fafafa]">{Math.round(totalWeight)} ג'</td>
                                        {visibleNutrients.map((n, idx) => {
                                          const total = selectedIngredients.reduce((sum, ing) => {
                                            const nutrient = ing.nutrients.find(nut => nut.code === n.id);
                                            return sum + (nutrient ? nutrient.value * ing.weight / 100 : 0);
                                          }, 0);
                                          return (
                                            <td key={`total-${n.id}-${idx}`} className="p-4 text-center font-rubik text-sm font-black text-[#1e293b] border-l border-r border-stone-200/30 bg-[#fafafa] hidden lg:table-cell">
                                              <div className="flex flex-col items-center gap-1">
                                                <span>{(total > 0 || (n.id === 'energy_kcal' && calculateSummaryCustomCalories() > 0)) ? formatNutrientValue(total) : '-'}</span>
                                                {n.id === 'energy_kcal' && (
                                                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-100/60" title="ערך מחושב לפי נוסחה (חלבון, שומן, פחמימה)">
                                                    {Math.round(calculateSummaryCustomCalories())} (מחושב)
                                                  </span>
                                                )}
                                              </div>
                                            </td>
                                          );
                                        })}
                                        {/* Placeholder cells for trailing columns (QUID, Show on Label, Delete) */}
                                        <td className="bg-[#fafafa] border-b border-stone-200 hidden lg:table-cell"></td>
                                        <td className="bg-[#fafafa] border-b border-stone-200 hidden lg:table-cell"></td>
                                        <td className="bg-[#fafafa] border-b border-stone-200 hidden lg:table-cell"></td>
                                      </tr>

                                      {/* Row 2: Values per 100g before preparation and cooking */}
                                      <tr className="border-b border-stone-200 font-bold bg-[#faf6eb] hover:bg-[#faf4e5] transition-colors">
                                        <td className="sticky right-0 z-35 bg-[#faf6eb] p-3 md:p-4 text-center w-12 md:w-20 min-w-[3rem] md:min-w-[5rem] border-b border-stone-150 shadow-sm"></td>
                                        <td className="sticky right-12 md:right-20 z-35 bg-[#faf6eb] p-3 md:p-4 text-right font-rubik text-xs md:text-sm font-bold text-amber-800 border-l border-stone-200 border-b border-stone-150 shadow-[3px_0_5px_-3px_rgba(0,0,0,0.05)]">ערכים ל-100 גרם לפני הכנה ובישול:</td>
                                        <td className="p-4 text-center font-rubik text-sm font-bold text-amber-600 border-l border-r border-stone-200/30 bg-[#faf6eb]">100 ג'</td>
                                        {visibleNutrients.map((n, idx) => {
                                          const total = selectedIngredients.reduce((sum, ing) => {
                                            const nutrient = ing.nutrients.find(nut => nut.code === n.id);
                                            return sum + (nutrient ? nutrient.value * ing.weight / 100 : 0);
                                          }, 0);
                                          const rawVal = totalWeight > 0 ? (total / totalWeight) * 100 : 0;
                                          const rawCustomEnergy = totalWeight > 0 ? (calculateSummaryCustomCalories() / totalWeight) * 100 : 0;
                                          return (
                                            <td key={`raw100-${n.id}-${idx}`} className="p-4 text-center font-rubik text-sm font-bold text-[#1e293b] border-l border-r border-stone-200/20 bg-[#faf6eb] hidden lg:table-cell">
                                              <div className="flex flex-col items-center gap-1">
                                                <span>{(rawVal > 0 || (n.id === 'energy_kcal' && rawCustomEnergy > 0)) ? formatNutrientValue(rawVal) : '-'}</span>
                                                {n.id === 'energy_kcal' && (
                                                  <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-100/60" title="ערך מחושב לפי נוסחה (חלבון, שומן, פחמימה)">
                                                    {Math.round(rawCustomEnergy)} (מחושב)
                                                  </span>
                                                )}
                                              </div>
                                            </td>
                                          );
                                        })}
                                        {/* Placeholder cells for trailing columns (QUID, Show on Label, Delete) */}
                                        <td className="bg-[#faf6eb] border-b border-stone-150 hidden lg:table-cell"></td>
                                        <td className="bg-[#faf6eb] border-b border-stone-150 hidden lg:table-cell"></td>
                                        <td className="bg-[#faf6eb] border-b border-stone-150 hidden lg:table-cell"></td>
                                      </tr>

                                      {/* Row 3: Final nutrition values per 100g after cooking and preparation */}
                                      <tr className="border-b-2 border-slate-300 font-black bg-[#f1f3fa] hover:bg-[#ebedf5] transition-colors">
                                        <td className="sticky right-0 z-35 bg-[#f1f3fa] p-3 md:p-4 text-center w-12 md:w-20 min-w-[3rem] md:min-w-[5rem] border-b border-slate-300 shadow-sm"></td>
                                        <td className="sticky right-12 md:right-20 z-35 bg-[#f1f3fa] p-3 md:p-4 text-right font-rubik text-xs md:text-sm font-black text-indigo-900 border-b border-slate-300 shadow-[3px_0_5px_-3px_rgba(0,0,0,0.05)]">ערכים תזונתיים סופיים ל-100 גרם (אחרי תהליך בישול והכנה):</td>
                                        <td className="p-4 text-center font-rubik text-base font-black text-indigo-650 bg-[#f1f3fa]">100 ג'</td>
                                        {visibleNutrients.map((n, idx) => {
                                          const total = selectedIngredients.reduce((sum, ing) => {
                                            const nutrient = ing.nutrients.find(nut => nut.code === n.id);
                                            return sum + (nutrient ? nutrient.value * ing.weight / 100 : 0);
                                          }, 0);
                                          const finalWeight = netWeight || totalWeight;
                                          const cookedVal = finalWeight > 0 ? (total / finalWeight) * 100 : 0;
                                          const cookedCustomEnergy = finalWeight > 0 ? (calculateSummaryCustomCalories() / finalWeight) * 100 : 0;
                                          return (
                                            <td key={`cooked100-${n.id}-${idx}`} className="p-4 text-center font-rubik text-sm font-black text-indigo-950 bg-[#f1f3fa] hidden lg:table-cell">
                                              <div className="flex flex-col items-center gap-1">
                                                <span>{(cookedVal > 0 || (n.id === 'energy_kcal' && cookedCustomEnergy > 0)) ? formatNutrientValue(cookedVal) : '-'}</span>
                                                {n.id === 'energy_kcal' && (
                                                  <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-lg border border-indigo-150" title="ערך מחושב לפי נוסחה (חלבון, שומן, פחמימה)">
                                                    {Math.round(cookedCustomEnergy)} (מחושב)
                                                  </span>
                                                )}
                                              </div>
                                            </td>
                                          );
                                        })}
                                        {/* Placeholder cells for trailing columns (QUID, Show on Label, Delete) */}
                                        <td className="bg-[#f1f3fa] border-b border-slate-300 hidden lg:table-cell"></td>
                                        <td className="bg-[#f1f3fa] border-b border-slate-300 hidden lg:table-cell"></td>
                                        <td className="bg-[#f1f3fa] border-b border-slate-300 hidden lg:table-cell"></td>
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
                                className="space-y-6 w-full"
                              >
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                                  {filteredSelectedIngredients.length === 0 ? (
                                    <div className="col-span-full p-20 bg-stone-50 border border-stone-200/60 rounded-[2rem] text-center">
                                      <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mx-auto mb-4 border border-stone-200 shadow-sm">
                                        <Search className="w-6 h-6 text-stone-300" />
                                      </div>
                                      <p className="text-stone-500 font-black text-sm">לא נמצאו רכיבים העונים לסינון החיפוש</p>
                                      <button 
                                        onClick={() => setIngredientFilterQuery("")} 
                                        className="mt-2 text-xs text-blue-600 hover:text-blue-800 underline font-extrabold"
                                      >
                                        אפס סינון חיפוש
                                      </button>
                                    </div>
                                  ) : (
                                    filteredSelectedIngredients.map((ing, idx) => {
                                      const originalIdx = ing.originalIndex;
                                      return (
                                        <div key={`s${ing.instanceId || idx}-${idx}`} className="bg-white rounded-[2rem] border border-stone-200 p-6 shadow-sm hover:shadow-md transition-all group relative overflow-hidden">
                                          <div className="absolute top-0 right-0 w-1 bg-emerald-500 h-full opacity-0 group-hover:opacity-100 transition-opacity" />
                                          
                                          <div className="flex justify-between items-start mb-4">
                                            <div className="flex items-center gap-3">
                                              <span className="w-8 h-8 bg-stone-100 rounded-lg flex items-center justify-center text-xs font-black text-stone-400">{idx + 1}</span>
                                              <div>
                                                <div className="flex items-center gap-2">
                                                  <button
                                                    onClick={() => {
                                                      const food = foods.find(f => f.id === ing.foodId);
                                                      if (food) onViewFood(food);
                                                    }}
                                                    className="text-right hover:text-emerald-700 transition-colors group/name"
                                                  >
                                                    <h5 
                                                      className="font-black text-stone-900 group-hover/name:text-emerald-700 transition-colors leading-tight border-b border-transparent hover:border-emerald-200"
                                                      title={ing.nameHe}
                                                    >
                                                      {ing.isAdditive ? (
                                                        `${ing.technologicalRole} (${ing.nameHe.includes(' - ') ? ing.nameHe.split(' - ')[1] : ing.nameHe}${ing.eNumber ? ` ${ing.eNumber}` : ''})`
                                                      ) : ing.nameHe}
                                                    </h5>
                                                  </button>
                                                  {ing.subIngredients && ing.subIngredients.length > 0 && (
                                                    <button
                                                      onClick={() => toggleIngredientExpansion(originalIdx)}
                                                      className={`p-1 rounded-md shrink-0 transition-all ${expandedIngredientIndices.includes(originalIdx) ? 'bg-amber-500 text-white' : 'bg-amber-50 text-amber-600 hover:bg-amber-100'}`}
                                                      title="צפה ברכיבים מורכבים"
                                                    >
                                                      <Layers className="w-3 h-3" />
                                                    </button>
                                                  )}
                                                  <button
                                                    onClick={() => toggleIngredientExpansion(originalIdx)}
                                                    className={`text-stone-300 hover:text-emerald-600 transition-colors ${expandedIngredientIndices.includes(originalIdx) ? 'text-emerald-600' : ''}`}
                                                  >
                                                    <Info className="w-3.5 h-3.5" />
                                                  </button>
                                                </div>
                                                <p className="text-[10px] text-stone-400 font-bold uppercase mt-0.5 tracking-widest">{ing.brand || 'חלבון/שומן'}</p>
                                                
                                                {/* Selected Ingredient Card Allergens Display */}
                                                {(() => {
                                                  const food = foods.find(f => f.id === ing.foodId);
                                                  const containsIds = Array.from(new Set([
                                                    ...(food?.containsAllergens || []),
                                                    ...((ing as any).containsAllergens || []),
                                                    ...((ing as any).contains_allergens || [])
                                                  ]));
                                                  const mayContainIds = Array.from(new Set([
                                                    ...(food?.mayContainAllergens || []),
                                                    ...((ing as any).mayContainAllergens || []),
                                                    ...((ing as any).may_contain_allergens || [])
                                                  ]));

                                                  if (containsIds.length === 0 && mayContainIds.length === 0) return null;

                                                  return (
                                                    <div className="flex flex-col gap-1 mt-2 text-[10px] text-right">
                                                      {containsIds.length > 0 && (
                                                        <div className="flex flex-wrap items-center gap-1">
                                                          <span className="font-extrabold text-red-700 shrink-0">מכיל:</span>
                                                          <div className="flex flex-wrap gap-1">
                                                            {containsIds.map(id => {
                                                              const resolved = expandedAllergens.find(a => a.id === id) || allergens.find(a => a.id === id);
                                                              return (
                                                                <span key={`card-contains-${id}`} className="px-1.5 py-0.5 text-red-700 bg-red-50 rounded-md border border-red-100/50 leading-tight font-bold">
                                                                  {resolved?.name_he || id}
                                                                </span>
                                                              );
                                                            })}
                                                          </div>
                                                        </div>
                                                      )}
                                                      {mayContainIds.length > 0 && (
                                                        <div className="flex flex-wrap items-center gap-1">
                                                          <span className="font-extrabold text-amber-700 shrink-0">עלול להכיל:</span>
                                                          <div className="flex flex-wrap gap-1">
                                                            {mayContainIds.map(id => {
                                                              const resolved = expandedAllergens.find(a => a.id === id) || allergens.find(a => a.id === id);
                                                              return (
                                                                <span key={`card-may-${id}`} className="px-1.5 py-0.5 text-amber-700 bg-amber-50 rounded-md border border-amber-100/50 leading-tight font-bold">
                                                                  {resolved?.name_he || id}
                                                                </span>
                                                              );
                                                            })}
                                                          </div>
                                                        </div>
                                                      )}
                                                    </div>
                                                  );
                                                })()}
                                              </div>
                                            </div>
                                            <div className="flex gap-1">
                                              <button
                                                type="button"
                                                onClick={() => moveIngredient(originalIdx, 'up')}
                                                disabled={originalIdx === 0}
                                                className="p-1.5 text-stone-300 hover:text-emerald-600 disabled:opacity-20 transition-colors"
                                              >
                                                <ChevronUp className="w-4 h-4" />
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => moveIngredient(originalIdx, 'down')}
                                                disabled={originalIdx === selectedIngredients.length - 1}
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
                                                  step="any"
                                                  min="0"
                                                  value={ing.weight ?? ''}
                                                  onChange={(e) => updateIngredientWeight(originalIdx, Number(e.target.value))}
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

                                            <AnimatePresence>
                                              {expandedIngredientIndices.includes(originalIdx) && (
                                                <motion.div
                                                  initial={{ height: 0, opacity: 0 }}
                                                  animate={{ height: 'auto', opacity: 1 }}
                                                  exit={{ height: 0, opacity: 0 }}
                                                  className="overflow-hidden pb-4"
                                                >
                                                  {ing.subIngredients && ing.subIngredients.length > 0 && (
                                                    <div className="space-y-2 mb-4">
                                                      <p className="text-[10px] font-black text-amber-600 uppercase tracking-widest">רכיבים מורכבים:</p>
                                                      <div className="flex flex-wrap gap-1">
                                                        {ing.subIngredients.map((sub, sIdx) => (
                                                          <span key={`sub-${ing.instanceId || idx}-${sIdx}`} className="text-[9px] font-bold bg-amber-50 text-amber-700 px-2 py-1 rounded-lg border border-amber-100">
                                                            {sub.nameHe} {sub.QUIDString}
                                                          </span>
                                                        ))}
                                                      </div>
                                                    </div>
                                                  )}
                                                  
                                                  <div className="border-t border-stone-100 pt-3 flex items-center justify-between text-xs text-stone-500">
                                                    <span className="font-bold">תפקיד טכנולוגי:</span>
                                                    <span>{ing.isAdditive ? ing.technologicalRole : 'רכיב מזון רגיל'}</span>
                                                  </div>
                                                  <div className="pt-2 flex items-center justify-between text-xs text-stone-500">
                                                    <span className="font-bold">מציג בתווית:</span>
                                                    <button
                                                      type="button"
                                                      onClick={() => updateIngredientShowOnLabel(originalIdx, !ing.showOnLabel)}
                                                      className={`px-2 py-1 rounded-md text-[10px] font-black tracking-wider transition-colors ${ing.showOnLabel !== false ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-100 text-stone-500'}`}
                                                    >
                                                      {ing.showOnLabel !== false ? 'כן' : 'לא'}
                                                    </button>
                                                  </div>
                                                  <div className="pt-3 flex justify-end">
                                                    <button
                                                      type="button"
                                                      onClick={() => removeIngredient(originalIdx)}
                                                      className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 text-red-600 hover:bg-red-100 border border-red-100 rounded-lg text-xs font-black transition-all"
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
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </div>
                    ) : null}

                    {/* Recipe Label Data Section */}
                      <div className="mt-16 pt-16 border-t border-stone-100 space-y-12">







                    </div>


          {/* Nutrients Summary - Detailed Comparison */}
          {selectedIngredients.length > 0 ? (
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
                      className="overflow-visible"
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
                            
                            const afterValForDisplay = effectiveNutrients100g[nutrient.id] !== undefined ? effectiveNutrients100g[nutrient.id] : afterVal;
                            const percentChange = beforeVal > 0 ? ((afterValForDisplay - beforeVal) / beforeVal * 100) : 0;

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
                                        unit: (nutrient as any).unitHe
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
                                            <p>כאשר אתה מזין "משקל נטו" ({formatNutrientValue(netWeight)}ג) הנמוך ממשקל חומרי הגלם הכולל, המערכת מזהה כי חל איבוד מים ברטיבות (למשל עקב אפייה, אידוי או בישול).</p>
                                          </div>

                                          <div>
                                            <p className="font-bold text-stone-800">3. התאמת ריכוז הרכיבים:</p>
                                            <p>עקב התאדות המים, ריכוז הרכיבים התזונתיים ל-100 גרם במתכון הסופי עולה באופן יחסי (למעט מים שמפחיתים את משקלם בהתאם).</p>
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

                    {/* Serving calculation and label dilution section */}
                    <div className="mt-8 bg-white p-6 rounded-3xl border border-stone-200 space-y-6">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-emerald-600 rounded-2xl flex items-center justify-center text-white shadow-lg">
                          <Calculator className="w-6 h-6" />
                        </div>
                        <div>
                          <h4 className="text-lg font-black text-stone-900 tracking-tight">חישוב לפי מנה ודילול תווית</h4>
                          <p className="text-[10px] text-stone-400 font-bold uppercase tracking-widest">בחירת גודל מנה וסימון ערכים לתווית</p>
                        </div>
                        <div className="mr-auto flex items-center gap-3 bg-stone-100 px-4 py-2 rounded-xl border border-stone-200">
                          <span className="text-[10px] font-black text-stone-500 uppercase tracking-widest">הפעל חישוב מנה ודילול?</span>
                          <button 
                            onClick={() => setShowServingOnLabel(!showServingOnLabel)}
                            className={`w-10 h-6 rounded-full transition-all relative ${showServingOnLabel ? 'bg-emerald-600' : 'bg-stone-200'}`}
                          >
                            <div className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow-sm transition-all ${showServingOnLabel ? 'right-5' : 'right-1'}`} />
                          </button>
                        </div>
                      </div>

                      <AnimatePresence>
                        {showServingOnLabel && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="overflow-hidden"
                          >
                            <div className="p-6 bg-emerald-50/50 rounded-2xl border border-emerald-100 space-y-6">
                              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                                <div className="md:col-span-4 space-y-2">
                                  <label className="text-[10px] font-black text-stone-400 uppercase tracking-widest block px-1">תיאור מנה (יחידה, כוס וכו')</label>
                                  <input 
                                    type="text" 
                                    value={newServingDesc}
                                    onChange={(e) => setNewServingDesc(e.target.value)}
                                    placeholder="תיאור המנה..."
                                    className="w-full bg-white border border-emerald-100 rounded-xl px-4 py-2.5 text-sm font-bold text-stone-900 outline-none focus:ring-2 focus:ring-emerald-500 transition-all placeholder:text-stone-300"
                                  />
                                </div>

                                <div className="md:col-span-3 space-y-2">
                                  <label className="text-[10px] font-black text-stone-400 uppercase tracking-widest block px-1">משקל מנה (גרם/מ"ל)</label>
                                  <div className="relative">
                                    <input 
                                      type="number" 
                                      value={newServingWeight || ''}
                                      onChange={(e) => setNewServingWeight(e.target.value ? Number(e.target.value) : undefined)}
                                      placeholder="0"
                                      className="w-full bg-white border border-emerald-100 rounded-xl px-4 py-2.5 text-sm font-bold text-stone-900 outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
                                    />
                                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-black text-stone-300 uppercase">{isLiquid ? 'מ"ל' : "ג'"}</div>
                                  </div>
                                </div>

                                <div className="md:col-span-3 space-y-2">
                                  <label className="text-[10px] font-black text-stone-400 uppercase tracking-widest block px-1">מספר מנות (אופציונלי)</label>
                                  <input 
                                    type="number" 
                                    value={newServingNum || ''}
                                    onChange={(e) => setNewServingNum(e.target.value ? Number(e.target.value) : undefined)}
                                    placeholder="1"
                                    className="w-full bg-white border border-emerald-100 rounded-xl px-4 py-2.5 text-sm font-bold text-stone-900 outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
                                  />
                                </div>

                                <div className="md:col-span-2">
                                  <button
                                    onClick={() => {
                                      if (newServingWeight && newServingWeight > 0) {
                                        const newServing: CustomServing = {
                                          id: Math.random().toString(36).substring(2, 9),
                                          description: newServingDesc || 'מנה',
                                          weight: newServingWeight,
                                          numServings: newServingNum
                                        };
                                        setServingSizes([...servingSizes, newServing]);
                                        setNewServingDesc('');
                                        setNewServingWeight(undefined);
                                        setNewServingNum(undefined);
                                      }
                                    }}
                                    disabled={!newServingWeight || newServingWeight <= 0}
                                    className="w-full h-[42px] flex items-center justify-center gap-2 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 disabled:opacity-30 transition-all shadow-md active:scale-95 text-xs font-black uppercase tracking-widest"
                                  >
                                    <Plus className="w-4 h-4" />
                                    הוסף מנה
                                  </button>
                                </div>
                              </div>

                              {/* Serving sizes management list */}
                              <div className="flex flex-wrap gap-3">
                                {/* 100g column is always there and locked */}
                                <button 
                                  key="column-100g" 
                                  onClick={() => setCurrentServingInput(100)}
                                  className={`flex items-center gap-3 px-4 py-2 rounded-2xl text-xs font-bold border transition-all shadow-sm ${currentServingInput === 100 ? 'bg-emerald-600 text-white border-emerald-700 ring-4 ring-emerald-500/10' : 'bg-white text-emerald-800 border-emerald-200 hover:border-emerald-400'}`}
                                >
                                  <LayoutGrid className={`w-4 h-4 ${currentServingInput === 100 ? 'text-emerald-200' : 'text-emerald-400'}`} />
                                  <div className="flex flex-col text-right">
                                    <span>100 {isLiquid ? 'מ"ל' : 'גרם'}</span>
                                    <span className={`text-[9px] uppercase font-black tracking-tighter ${currentServingInput === 100 ? 'text-emerald-100' : 'text-stone-400'}`}>ערכים ל-100 {isLiquid ? 'מ"ל' : "ג'"}</span>
                                  </div>
                                  <div className={`w-6 h-6 flex items-center justify-center ${currentServingInput === 100 ? 'opacity-40' : 'opacity-20'}`} title="עמודת 100 גרם היא חובה">
                                    <Lock className="w-3 h-3" />
                                  </div>
                                </button>

                                {/* Custom added servings */}
                                {servingSizes.map((serving) => (
                                  <div 
                                    key={serving.id} 
                                    className={`flex items-center gap-3 px-4 py-2 rounded-2xl text-xs font-bold border shadow-sm animate-in fade-in slide-in-from-bottom-1 transition-all ${currentServingInput === serving.weight ? 'bg-emerald-200 text-emerald-950 border-emerald-400 ring-4 ring-emerald-500/10' : 'bg-emerald-50/50 text-emerald-900 border-emerald-200 hover:border-emerald-300'}`}
                                  >
                                    <button 
                                      onClick={() => setCurrentServingInput(serving.weight)}
                                      className="flex items-center gap-3 text-right"
                                    >
                                      <Calculator className="w-4 h-4 text-emerald-600" />
                                      <div className="flex flex-col text-right">
                                        <span>{serving.description} ({serving.weight}{isLiquid ? 'מ"ל' : "ג'"})</span>
                                        {serving.numServings && <span className="text-[9px] text-emerald-600 uppercase font-black tracking-tighter">{serving.numServings} מנות</span>}
                                      </div>
                                    </button>
                                    <button 
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setServingSizes(servingSizes.filter(s => s.id !== serving.id));
                                        if (currentServingInput === serving.weight) setCurrentServingInput(100);
                                      }}
                                      className="w-6 h-6 flex items-center justify-center rounded-full transition-all hover:bg-white/50 text-stone-400 hover:text-red-500"
                                      title="הסר מהתווית"
                                    >
                                      <X className="w-4 h-4" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                {currentServingInput > 0 && (
                  <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
                    {ALL_NUTRIENTS.filter(n => (nutrientsSummary[n.id] !== undefined && nutrientsSummary[n.id] > 0) || n.id === 'water_g').map(nutrient => {
                      if (nutrient.id === 'energy_kcal') {
                        const standardAmount = nutrientsSummary['energy_kcal'] || 0;
                        const formulatedAmount = calculateSummaryCustomCalories();
                        const standardInServing = standardAmount * currentServingInput / (netWeight || totalWeight);
                        const formulatedInServing = formulatedAmount * currentServingInput / (netWeight || totalWeight);
                        
                        const labelName = LABEL_TO_CODE[nutrient.id];
                        const labelReq = labelName ? NUTRITION_LABELING_REQUIREMENTS.find(r => r.item_he === labelName) : null;
                        const isMandatory = labelReq ? isNutrientMandatory(labelReq) : false;
                        const isSelected = labelName ? manuallySelectedNutrients.has(labelName) : false;

                        return (
                          <div key={`summary-energy`} className={`bg-white/80 p-3 rounded-2xl border transition-all text-right col-span-2 ${isSelected ? 'border-emerald-300 shadow-sm' : 'border-emerald-100'}`}>
                            <div className="flex justify-between items-start mb-3 gap-2">
                               <div className="flex flex-col items-start overflow-hidden">
                                 <p className="text-[10px] font-black text-stone-500 uppercase tracking-widest">{nutrient.labelHe}</p>
                                 <span className="text-[8px] text-stone-300 font-black uppercase">בחר מקור לחישוב בתווית:</span>
                               </div>
                               {labelName && (
                                 <div className="flex items-center gap-1">
                                   <div className="relative group/tooltip inline-block z-10">
                                     <div className="p-0.5 rounded text-stone-400 hover:text-emerald-600 transition-colors cursor-help">
                                       <Info className="w-3.5 h-3.5" />
                                     </div>
                                     <div className="absolute right-0 bottom-full mb-1.5 hidden group-hover/tooltip:block bg-stone-900 text-white text-[10px] p-2.5 rounded-lg w-56 leading-normal z-[200] shadow-xl text-right pointer-events-none border border-stone-800 font-medium">
                                       אנרגיה (קלוריות) היא רכיב חובה בסימון תזונתי על פי תקן ישראלי 1145.
                                       <div className="absolute top-full right-2 border-4 border-transparent border-t-stone-900" />
                                     </div>
                                   </div>
                                   <div
                                     onClick={(e) => {
                                       e.stopPropagation();
                                       toggleLabelNutrient(labelName);
                                     }}
                                     className={`text-[8px] px-2 py-0.5 rounded-full font-bold uppercase shrink-0 cursor-pointer ${
                                       isMandatory 
                                         ? 'bg-emerald-100 text-emerald-700 pointer-events-none' 
                                         : isSelected 
                                           ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-200' 
                                           : 'bg-stone-100 text-stone-400 hover:bg-stone-200'
                                     }`}
                                   >
                                     {isMandatory ? 'חובה' : isSelected ? 'בתווית' : '+ תווית'}
                                   </div>
                                 </div>
                              )}
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <button 
                                onClick={() => setCalorieCalculationMethod('standard')}
                                className={`p-2 rounded-xl border transition-all text-right group relative overflow-hidden ${calorieCalculationMethod === 'standard' ? 'bg-emerald-50 border-emerald-200 ring-2 ring-emerald-500/5' : 'bg-stone-50/50 border-stone-100 hover:border-emerald-100'}`}
                              >
                                <p className={`text-[8px] font-black uppercase leading-none mb-1 ${calorieCalculationMethod === 'standard' ? 'text-emerald-500' : 'text-stone-400'}`}>לפי רכיבים</p>
                                <div className="flex flex-col items-start">
                                  <span className={`text-base font-black leading-none ${calorieCalculationMethod === 'standard' ? 'text-emerald-900' : 'text-stone-700'}`}>
                                    {formatNutrientValue(standardInServing)}
                                  </span>
                                  <span className="text-[8px] text-stone-400 font-bold mt-1">קלוריות</span>
                                </div>
                                {calorieCalculationMethod === 'standard' && (
                                  <div className="absolute top-0 left-0">
                                    <div className="bg-emerald-500 text-white p-0.5 rounded-br-lg shadow-sm">
                                      <CheckCircle2 className="w-2.5 h-2.5" />
                                    </div>
                                  </div>
                                )}
                              </button>

                              <button 
                                onClick={() => setCalorieCalculationMethod('formulated')}
                                className={`p-2 rounded-xl border transition-all text-right group relative overflow-hidden ${calorieCalculationMethod === 'formulated' ? 'bg-emerald-50 border-emerald-200 ring-2 ring-emerald-500/5' : 'bg-stone-50/50 border-stone-100 hover:border-emerald-100'}`}
                              >
                                <p className={`text-[8px] font-black uppercase leading-none mb-1 ${calorieCalculationMethod === 'formulated' ? 'text-emerald-500' : 'text-stone-400'}`}>לפי חישוב (4-4-9)</p>
                                <div className="flex flex-col items-start">
                                  <span className={`text-base font-black leading-none ${calorieCalculationMethod === 'formulated' ? 'text-emerald-900' : 'text-stone-700'}`}>
                                    {formatNutrientValue(formulatedInServing)}
                                  </span>
                                  <span className="text-[8px] text-stone-400 font-bold mt-1">קלוריות</span>
                                </div>
                                {calorieCalculationMethod === 'formulated' && (
                                  <div className="absolute top-0 left-0">
                                    <div className="bg-emerald-500 text-white p-0.5 rounded-br-lg shadow-sm">
                                      <CheckCircle2 className="w-2.5 h-2.5" />
                                    </div>
                                  </div>
                                )}
                              </button>
                            </div>
                            <button 
                               onClick={() => setShowCalculationDetails({ 
                                 nutrientId: nutrient.id, 
                                 label: nutrient.labelHe, 
                                 unit: nutrient.unitHe,
                                 targetWeight: currentServingInput
                               })}
                               className="w-full mt-2 py-1 text-[8px] font-black text-stone-300 uppercase hover:text-emerald-500 transition-colors border-t border-stone-100/50 text-center"
                            >
                               צפה בפירוט חישוב מלא
                            </button>
                          </div>
                        );
                      }

                      let amount = nutrientsSummary[nutrient.id] || 0;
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
                        <button 
                          key={`summary-${nutrient.id}`} 
                          onClick={() => setShowCalculationDetails({ 
                            nutrientId: nutrient.id, 
                            label: nutrient.labelHe, 
                            unit: nutrient.unitHe,
                            targetWeight: currentServingInput
                          })}
                          className={`bg-white/80 p-2 rounded-lg border transition-all text-right group ${isSelected ? 'border-emerald-300 shadow-sm' : 'border-emerald-100'} hover:border-emerald-500 hover:shadow-md cursor-pointer`}
                        >
                          <div className="flex justify-between items-start mb-1 gap-2">
                             <div className="flex flex-col items-start overflow-hidden">
                               <p className="text-[10px] text-stone-500 truncate w-full">{nutrient.labelHe}</p>
                               <span className="text-[8px] text-stone-300 font-black uppercase opacity-0 group-hover:opacity-100 transition-opacity">לחץ לפירוט</span>
                             </div>
                            {labelName && (
                              <div className="flex items-center gap-1">
                                {(() => {
                                  const tooltipText = getMarkingReasonText(nutrient.id, labelName);
                                  return tooltipText ? (
                                    <div className="relative group/tooltip inline-block z-10">
                                      <div className="p-0.5 rounded text-stone-400 hover:text-emerald-600 transition-colors cursor-help">
                                        <Info className="w-3.5 h-3.5" />
                                      </div>
                                      <div className="absolute right-0 bottom-full mb-1.5 hidden group-hover/tooltip:block bg-stone-900 text-white text-[10px] p-2.5 rounded-lg w-56 leading-normal z-[200] shadow-xl text-right pointer-events-none border border-stone-800 font-medium">
                                        {tooltipText}
                                        <div className="absolute top-full right-2 border-4 border-transparent border-t-stone-900" />
                                      </div>
                                    </div>
                                  ) : null;
                                })()}
                                <div
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleLabelNutrient(labelName);
                                  }}
                                  className={`text-[8px] px-1.5 py-0.5 rounded font-bold uppercase shrink-0 transition-colors ${
                                    isMandatory 
                                      ? 'bg-emerald-100 text-emerald-700 cursor-not-allowed pointer-events-none' 
                                      : isSelected 
                                        ? 'bg-emerald-500 text-white' 
                                        : 'bg-stone-100 text-stone-400 hover:bg-stone-200'
                                  }`}
                                  title={isMandatory ? 'חובה בתווית' : 'סמן להצגה בתווית'}
                                >
                                  {isMandatory ? 'חובה' : isSelected ? 'בתווית' : '+ תווית'}
                                </div>
                              </div>
                            )}
                          </div>
                          <div className="mt-1 flex flex-col items-start">
                            <span className="text-sm font-black text-emerald-900 leading-none">
                              {formatNutrientValue(valInServing)}
                            </span>
                            <span className="text-[9px] text-emerald-600/60 font-bold mt-1 leading-none">
                              {nutrient.unitHe}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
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
                              <span key={`notice-det-${i}`} className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-emerald-150 text-[10px] font-bold rounded-lg text-emerald-700 font-sans" title={det.reason}>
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
                    <div className="bg-gradient-to-r from-emerald-50/40 to-blue-50/40 p-4 rounded-2xl border border-emerald-100/60 flex flex-col md:flex-row items-center justify-between gap-4">
                      <div className="flex items-start gap-2.5 text-right">
                        <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center shrink-0 border border-emerald-200">
                          <CheckCircle2 className="w-4.5 h-4.5 text-emerald-600" />
                        </div>
                        <div className="space-y-0.5">
                          <h4 className="text-xs font-black text-stone-900 flex items-center gap-1.5">
                            סורק אלרגנים אוטומטי אקטיבי (רגולציית Annex II)
                            <span className="inline-flex h-2 w-2 relative">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                            </span>
                          </h4>
                          <p className="text-[10px] text-stone-500 font-medium leading-relaxed">
                            המערכת בודקת ומציעה הצהרות בכל פעם שנוסף רכיב על בסיס מילות מפתח והצהרות במאגר.
                          </p>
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
                          <div className="shrink-0 w-full md:w-auto flex md:justify-end">
                            {detectedList.length > 0 ? (
                              <div className="text-right space-y-1">
                                <span className="block text-[9px] font-black text-rose-500">זוהו ברכיבי המתכון ({detectedList.length}):</span>
                                <div className="flex flex-wrap gap-1 md:justify-end">
                                  {detectedList.map((name, i) => (
                                    <span key={`detected-pill-${i}`} className="px-1.5 py-0.5 bg-rose-50 border border-rose-100 text-rose-800 text-[9px] font-bold rounded-md">
                                      {name}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            ) : (
                              <span className="text-[9px] font-black text-emerald-600 bg-emerald-50 px-2 py-1 rounded-md border border-emerald-150">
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
                          return (
                            <div className="bg-indigo-50/40 p-4 rounded-2xl border border-indigo-100 flex flex-col sm:flex-row items-center justify-between gap-4 text-right">
                              <div className="space-y-0.5">
                                <h4 className="text-xs font-black text-indigo-950 flex items-center gap-1.5 font-sans">
                                  <Layers className="w-3.5 h-3.5 text-indigo-600" />
                                  טעינת אלרגנים מסוג “עלול להכיל” לפי סביבת עבודה
                                </h4>
                                <p className="text-[10px] text-indigo-700/80 font-bold leading-relaxed font-sans">
                                  בחר סביבה כדי לטעון אוטומטית את האלרגנים התואמים את מקורות הסיכון בסביבה הפעילה.
                                </p>
                              </div>
                              <div className="flex gap-2 w-full sm:w-auto shrink-0">
                                <select
                                  defaultValue={activeWsId}
                                  onChange={(e) => {
                                    const wsId = e.target.value;
                                    localStorage.setItem('saas_active_workspace_id', wsId);
                                    const wsObject = workspacesList.find((w: any) => w.id === wsId);
                                    if (wsObject && wsObject.riskSources) {
                                      const uniqueIds = new Set<string>();
                                      wsObject.riskSources.forEach((rs: any) => {
                                        if (rs.allergenIds && Array.isArray(rs.allergenIds)) {
                                          rs.allergenIds.forEach((id: string) => uniqueIds.add(id));
                                        }
                                      });
                                      setMayContainAllergens(Array.from(uniqueIds));
                                    }
                                  }}
                                  className="bg-white border border-stone-200 rounded-xl px-3 py-1.5 text-xs font-extrabold text-stone-850 focus:outline-none focus:ring-1 focus:ring-indigo-500 transition-all font-sans"
                                >
                                  {workspacesList.map((w: any) => (
                                    <option key={w.id} value={w.id}>
                                      {w.name}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const wsId = localStorage.getItem('saas_active_workspace_id') || activeWsId;
                                    const wsObject = workspacesList.find((w: any) => w.id === wsId);
                                    if (wsObject && wsObject.riskSources) {
                                      const uniqueIds = new Set<string>();
                                      wsObject.riskSources.forEach((rs: any) => {
                                        if (rs.allergenIds && Array.isArray(rs.allergenIds)) {
                                          rs.allergenIds.forEach((id: string) => uniqueIds.add(id));
                                        }
                                      });
                                      setMayContainAllergens(Array.from(uniqueIds));
                                    }
                                  }}
                                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 text-xs font-bold rounded-xl transition-all shadow-xs shrink-0"
                                >
                                  טען אלרגנים מחדש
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
                                  key={`allergen-tag-card-${allergen.id || index}`}
                                  onClick={() => {
                                    // Cycle state: None -> Contains -> May Contain -> None
                                    if (!isContains && !isMayContain) {
                                      // Transition to Contains
                                      setContainsAllergens(prev => [...prev, allergen.id!]);
                                      setMayContainAllergens(prev => prev.filter(id => id !== allergen.id));
                                    } else if (isContains) {
                                      // Transition to May Contain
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
                                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[8px] font-bold text-emerald-800 bg-emerald-50 animate-pulse border border-emerald-150">
                                            <Sparkles className="w-2.5 h-2.5 text-emerald-500" />
                                            AI מציע
                                          </span>
                                        )}
                                        {(countContains > 0 || countMayContain > 0) && (
                                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[8px] font-bold text-blue-800 bg-blue-50 border border-blue-150">
                                            <Database className="w-2.5 h-2.5 text-blue-500" />
                                            ברכיבים
                                          </span>
                                        )}
                                        {isManual && isSelected && (
                                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[8px] font-bold text-indigo-800 bg-indigo-50 border border-indigo-150">
                                            👤 ידני
                                          </span>
                                        )}
                                      </div>
                                      <span className="text-[9px] text-stone-400 font-bold font-mono uppercase tracking-tight">{allergen.eu_ref_code}</span>
                                    </div>

                                    {/* Allergen Name */}
                                    <div className="space-y-0.5 mb-3.5 text-right w-full">
                                      <h5 className={`text-xs font-black transition-colors ${isContains ? 'text-red-800' : isMayContain ? 'text-amber-800' : 'text-stone-700'}`}>
                                        {allergen.name_he}
                                      </h5>
                                      <p className="text-[10px] text-stone-400 leading-none font-bold uppercase truncate max-w-[150px]">{allergen.name_en}</p>
                                      {(() => {
                                        const chokingStatus = checkIfAllergenExemptFromChoking(allergen.id!, allergen.name_he);
                                        if (chokingStatus.isProne && chokingStatus.isExempt) {
                                          return (
                                            <div className="mt-1">
                                              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 text-[9px] font-black rounded-lg">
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
                                            <div className="mt-2 p-1.5 bg-rose-50/70 border border-rose-100 rounded-xl text-[9.5px] font-bold text-red-800 leading-normal text-right">
                                              <span className="flex items-center gap-1 font-black mb-0.5 text-[10px]">
                                                <AlertCircle className="w-2.5 h-2.5 text-red-500 shrink-0" />
                                                זיהוי אוטומטי (Annex II / מאגר):
                                              </span>
                                              <span className="text-[9px] text-red-700 font-semibold leading-relaxed block">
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
                                      className={`px-2 py-1.5 rounded-xl text-[10px] font-bold tracking-tight text-center transition-all ${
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
                                      className={`px-2 py-1.5 rounded-xl text-[10px] font-bold tracking-tight text-center transition-all ${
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
                            <table className="w-full text-right border-collapse text-xs">
                              <thead>
                                <tr className="bg-stone-50 border-b border-stone-250 text-stone-500 font-bold">
                                  <th className="py-3 px-4 text-right">שם אלרגן</th>
                                  <th className="py-3 px-4 text-center">קוד רפרנס</th>
                                  <th className="py-3 px-4 text-right">זיהוי ואנליזת רכיבים</th>
                                  <th className="py-3 px-4 text-center w-64">בחירת רמת סימון באריזה</th>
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
                                      <tr key={`allergen-table-row-${allergen.id || index}`} className={rowBgClass}>
                                        {/* Allergen Names */}
                                        <td className="py-3.5 px-4 text-right">
                                          <div className="flex flex-col">
                                            <span className={`text-[13px] font-black ${isContains ? 'text-red-800' : isMayContain ? 'text-amber-800' : 'text-stone-700'}`}>
                                              {allergen.name_he}
                                            </span>
                                            <span className="text-[10px] text-stone-400 font-bold uppercase tracking-tight mt-0.5">
                                              {allergen.name_en}
                                            </span>
                                            {(() => {
                                              const chokingStatus = checkIfAllergenExemptFromChoking(allergen.id!, allergen.name_he);
                                              if (chokingStatus.isProne && chokingStatus.isExempt) {
                                                return (
                                                  <div className="mt-1">
                                                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 text-[9px] font-black rounded-lg">
                                                      🛡️ ללא סכנת חנק (קמח/טחון)
                                                    </span>
                                                  </div>
                                                );
                                              }
                                              return null;
                                            })()}
                                          </div>
                                        </td>

                                        {/* Reference Code */}
                                        <td className="py-3.5 px-4 text-center font-mono text-[10px] font-extrabold text-stone-500 uppercase">
                                          {allergen.eu_ref_code}
                                        </td>

                                        {/* Auto-Detections and alerts */}
                                        <td className="py-3.5 px-4 text-right">
                                          <div className="flex flex-col gap-1.5">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                              {isAiRecommended && (
                                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[8px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-150 shrink-0">
                                                  <Sparkles className="w-2.5 h-2.5 text-emerald-500" />
                                                  מציע AI ✨
                                                </span>
                                              )}
                                              {(countContains > 0 || countMayContain > 0) && (
                                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[8px] font-bold text-blue-800 bg-blue-50 border border-blue-150 shrink-0">
                                                  <Database className="w-2.5 h-2.5 text-blue-500" />
                                                  ברכיבים ({countContains + countMayContain})
                                                </span>
                                              )}
                                              {(() => {
                                                const details = getAllergenDetectionDetails(allergen.id!);
                                                if (details && details.source === 'Annex II Keyword') {
                                                  return (
                                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[8px] font-bold text-red-800 bg-red-50 border border-red-150 shrink-0 animate-pulse">
                                                      <AlertTriangle className="w-2.5 h-2.5 text-red-500" />
                                                      Annex II
                                                    </span>
                                                  );
                                                }
                                                return null;
                                              })()}
                                              {isManual && isSelected && (
                                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[8px] font-bold text-indigo-800 bg-indigo-50 border border-indigo-150 shrink-0">
                                                  👤 ידני
                                                </span>
                                              )}
                                              {!isAiRecommended && countContains === 0 && countMayContain === 0 && !isSelected && (
                                                <span className="text-[10px] text-stone-450 font-medium">אין זיהויים</span>
                                              )}
                                            </div>
                                            {(() => {
                                              const details = getAllergenDetectionDetails(allergen.id!);
                                              if (details) {
                                                return (
                                                  <div className="text-[10px] text-red-800 font-bold bg-red-50/40 px-2.5 py-1.5 rounded-xl border border-red-100/50 mt-1 max-w-sm text-right">
                                                    <span className="font-extrabold text-[10.5px] block mb-0.5 font-sans">זיהוי אוטומטי (Annex II / מאגר):</span>
                                                    <span className="text-[9.5px] text-red-700 font-semibold leading-relaxed block">{details.explanation}</span>
                                                  </div>
                                                );
                                              }
                                              return null;
                                            })()}
                                          </div>
                                        </td>

                                        {/* Segmented Selection pills */}
                                        <td className="py-3.5 px-4">
                                          <div className="flex items-center justify-center gap-1 bg-stone-100 p-1 rounded-xl border border-stone-200">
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
                                              className={`flex-1 py-1.5 rounded-lg text-[9px] font-black transition-all text-center ${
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
                                              className={`flex-1 py-1.5 rounded-lg text-[9px] font-black transition-all text-center ${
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
                                              className={`px-3 py-1.5 rounded-lg text-[9px] font-black transition-all text-center ${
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

                      {/* Explicit Explanations and Mapping Log */}
                      {(containsAllergens.length > 0 || mayContainAllergens.length > 0) && (
                        <div className="bg-white/80 p-5 rounded-2xl border border-stone-150 space-y-3.5 mt-2">
                          <h4 className="text-xs font-black text-stone-800 flex items-center gap-1.5 border-b border-stone-100 pb-2">
                            <Info className="w-4 h-4 text-emerald-600" />
                            פירוט סיבות והסברים לאלרגנים שסומנו
                          </h4>
                          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                            {expandedAllergens.map(allergen => {
                              const isContains = containsAllergens.includes(allergen.id!);
                              const isMayContain = mayContainAllergens.includes(allergen.id!);
                              if (!isContains && !isMayContain) return null;

                              const typeText = isContains ? 'מכיל' : 'עלול להכיל';
                              const badgeStyle = isContains 
                                ? 'bg-red-50 text-red-700 border border-red-150' 
                                : 'bg-amber-50 text-amber-700 border border-amber-150';

                              const info = allergenExplanations[allergen.id!];
                              const aiSuggestion = aiSuggestions[allergen.id!];

                              return (
                                <div key={`explanation-${allergen.id}`} className="text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2 bg-stone-50/80 rounded-xl">
                                  <div className="flex items-center gap-2">
                                    <span className={`px-2 py-0.5 rounded-lg text-[9px] font-black ${badgeStyle}`}>
                                      {typeText}
                                    </span>
                                    <span className="font-bold text-stone-800">{allergen.name_he}</span>
                                    <span className="text-[10px] text-stone-400 font-medium font-mono">({allergen.name_en})</span>
                                  </div>
                                  <div className="text-[11px] text-stone-600 font-bold text-right">
                                    {info ? info.explanation : aiSuggestion ? `ניתוח AI: ${aiSuggestion.explanation}` : 'סומן ידנית על ידי המשתמש.'}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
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
                             <div key={`declaration-card-${declaration.id || idx}-${idx}`} className="relative group/card">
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

          {/* Section 2: Expiry & Shelf Life */}
          <div className="bg-white rounded-[2.5rem] border border-stone-100 shadow-sm p-8">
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
                            <div key={i} className="flex items-center gap-1.5 px-3 py-1.5 bg-stone-50 border border-stone-100 rounded-full text-[10px] font-black text-stone-700">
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
              <div className="space-y-2">
                <label className="text-[13px] font-semibold text-slate-600 uppercase tracking-wide block px-1">תאריך ייצור</label>
                <input 
                  type="date"
                  value={productionDate}
                  onChange={(e) => setProductionDate(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-100 rounded-2xl px-5 py-3.5 text-sm font-bold text-stone-900 outline-none focus:ring-4 focus:ring-emerald-500/5 focus:border-emerald-500 transition-all shadow-sm shadow-stone-100"
                />
              </div>

              <div className="space-y-2">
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

              <div className="space-y-2">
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

              <div className="space-y-2">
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

          {/* Section 4: Producer / Marketer / Importer Details */}
          <div className="bg-white rounded-[2.5rem] border border-stone-100 shadow-sm p-8 space-y-6">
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

          {/* Section 3: Kosher */}
          <div className="bg-white rounded-[2.5rem] border border-stone-100 shadow-sm p-8 space-y-6">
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

          {/* Section 4: Audit Report / פירוט שלבי חישוב ותקינות */}
          {selectedIngredients.length > 0 && (
            <AuditReport 
              recipeName={name}
              netWeight={netWeight}
              totalWeight={totalWeight}
              selectedIngredients={selectedIngredients}
              containsAllergens={containsAllergens}
              mayContainAllergens={mayContainAllergens}
              allergens={expandedAllergens}
              allergenUsage={allergenUsage}
              isLiquid={isLiquid}
              nutrientsSummary={nutrientsSummary}
              getLabelValue={getLabelValue}
            />
          )}

          {/* Nutrition Label Block - Integrated */}
          <div className="bg-white rounded-[2.5rem] border border-stone-100 shadow-sm overflow-hidden group transition-all hover:shadow-xl hover:border-emerald-100">
            <div className="p-8 border-b border-stone-50">
              <div className="flex items-center justify-between mb-4">
                <div>
                </div>
                <div className="flex items-center gap-6">
                </div>
              </div>
            </div>

            <div className="p-8 bg-stone-50/50">
              {selectedIngredients.length > 0 ? (
                <NutritionLabel 
                  servingSizes={servingSizes}
                  onRemoveServing={(id) => setServingSizes(servingSizes.filter(s => s.id !== id))}
                  selectedNutrients={selectedLabelNutrients}
                  getLabelValue={getLabelValue}
                  onSaveVersion={initialRecipe?.id ? handleSaveLabelVersion : undefined}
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
                  recipeName={name}
                  recipeDescription={productDescription}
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
      </div>
    </motion.div>
    </AnimatePresence>
    </div>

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
                      return usage?.contains.has(ing.nameHe);
                    });
                    
                    const qidBase = netWeight || totalWeight || 1;
                    const qidPct = Math.round((ing.weight / qidBase) * 100);
                    const isQidNeeded = isIngredientInProductName(ing.nameHe);
                    const qidValue = isQidNeeded ? ` (${qidPct}%)` : '';
                    
                    return (
                      <span key={`${ing.instanceId || idx}-${idx}`} style={{ fontWeight: isAllergen ? 'bold' : 'normal' }}>
                        {ing.nameHe}{qidValue}{idx < selectedIngredients.length - 1 ? ', ' : '.'}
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
                        <React.Fragment key={`${req.item_he}-${idx}`}>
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
                    תאריך ייצור: {new Date().toLocaleDateString('he-IL')}
                    <br />
                    {isDateOmitedWithImprintText ? (
                      bestBeforeDays ? (
                        <span>עדיף להשתמש לפני: התאריך מוטבע על גבי האריזה</span>
                      ) : (
                        <span>לשימוש עד: התאריך מוטבע על גבי האריזה</span>
                      )
                    ) : useByDays ? (
                      <span>לשימוש עד: {new Date(Date.now() + useByDays * 86400000).toLocaleDateString('he-IL')}</span>
                    ) : bestBeforeDays ? (
                      <span>עדיף להשתמש לפני: {new Date(Date.now() + bestBeforeDays * 86400000).toLocaleDateString('he-IL')}</span>
                    ) : (
                      <span>לשימוש עד: ____</span>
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
  </>
);
};
