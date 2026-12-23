import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { authFetch } from '../utils/authFetch';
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
  PlusCircle,
  Search, 
  Trash2, 
  Save, 
  Calculator, 
  Calendar,
  Clock,
  ChevronDown, 
  ChevronUp,
  Info,
  ChefHat,
  Loader2,
  Sparkles,
  Package,
  Folder,
  ChevronLeft,
  ChevronRight,
  Mouse,
  MousePointerClick,
  Scroll,
  Maximize2,
  Minimize2,
  Building2,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Eye,
  EyeOff,
  RefreshCw,
  RotateCcw,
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
  Droplet,
  Droplets,
  Utensils,
  PieChart,
  FileCheck,
  ListChecks,
  Copy,
  Unlock,
  Settings,
  FileUp,
  ClipboardPaste,
  Star,
} from 'lucide-react';
import { cleanFirestoreData } from '../utils/firestore';
import { PackagingAiService, ShelfLifeRecommendation } from '../services/ai/packaging-service';
import { 
  getRegulatoryStandard, 
  setRegulatoryStandard,
  getStandardCodeHe, 
  getStandardNameHe,
  isFlavoringIngredient,
  getAllowManualRuleChecks,
  setAllowManualRuleChecks
} from '../utils/regulatoryStandard';
import { safeLocalStorageGet, safeLocalStorageSet } from '../utils/safeStorage';
import { db, auth } from '../firebase';
import { collection, addDoc, updateDoc, deleteDoc, doc, serverTimestamp, setDoc, query, where, getDocs, orderBy, onSnapshot } from 'firebase/firestore';
import { Food, Recipe, RecipeIngredient, CookingFactor, FoodAdditive, FoodCategory, AdditiveLimit, SubIngredient, FoodNutrient, AllergenMaster, AllergenKeyword, LabelVersion, Declaration, EntityDetail, CustomServing, GlobalUserSettings, SystemUser, BusinessProfile } from '../types';
import { ALL_NUTRIENTS, MANDATORY_NUTRIENTS } from '../constants/nutrients';
import { expandWorkspaceAllergenIds } from '../constants/allergens';
import { SUB_ALLERGENS_MAP_HE } from '../utils/allergenUtils';
import { notify } from '../utils/notification';
import { CATEGORIES, getCategoryHebrew as getStandardCategoryHebrew, normalizeCategory } from '../constants/categories';
import { NUTRITION_LABELING_REQUIREMENTS, LabelRequirement } from '../constants/labelingRequirements';
import { getNumericId, applyStandardRounding, getStandardCatalogName, resolveIngredientNameFromFood } from '../utils/recipe-utils';
import { getDisplayItemsForStandard, formatNutrientNameWithUnit, STANDARD_1169_LABELING_REQUIREMENTS } from '../utils/nutritionStandardUtils';
import { formatNutrientValue } from './IngredientsSection';
import { NutritionLabel, resolveLabelAllergenIds } from './NutritionLabel';
import { AllergenLabel } from './AllergenLabel';
import { AllergensTable, AllergenTableItem, AllergenDeclarationLevel } from './AllergensTable';
import { LabelClaimsManager, LabelClaimItem, ClaimCategory } from './LabelClaimsManager';
import { IngredientsSection } from './IngredientsSection';
import { ProcessYieldModal } from './ProcessYieldModal';
import { ServingAndLabelDilution } from './ServingAndLabelDilution';
import { AuditReport } from './AuditReport';
import { RecipeDocumentImportModal } from './RecipeDocumentImportModal';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { evaluateSearchMatch, sanitizeFoodAliases } from '../utils/search-engine';
import { WorkspacePicker } from './WorkspacePicker';
import { MaintenanceGroupContext, saveMaintenanceRecord } from '../utils/groupMaintenance';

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
    const response = await authFetch('/api/ai/analyze', {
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

const PRECAUTIONARY_CLAUSE_SPLIT_REGEX =
  /עלול\s+להכיל|עלולה\s+להכיל|עלולים\s+להכיל|עשוי\s+להכיל|עשויה\s+להכיל|עשויים\s+להכיל|עקבות\s+של|סביבת\s+עבודה|may\s+contain|traces\s+of/i;

function extractMainIngredientContent(rawText: string): string {
  if (!rawText) return '';
  return rawText.split(PRECAUTIONARY_CLAUSE_SPLIT_REGEX)[0] || '';
}

const ALLERGEN_EXTRA_SEARCH_TERMS: Record<string, string[]> = {
  '1_wheat': ['חיטה', 'חיטת', 'wheat'],
  '1_spelt': ['כוסמין', 'spelt'],
  '1_kamut': ['קמוט', 'kamut'],
  '1_rye': ['שיפון', 'rye'],
  '1_barley': ['שעורה', 'שעורת', 'barley'],
  '1_oats': ['שיבולת שועל', 'שבולת שועל', 'oats', 'oat'],
  '2': ['סרטנים', 'סרטן', 'שרימפס', 'לובסטר', 'חסילון', 'חסילונים', 'crustacean', 'crustaceans'],
  '3': ['ביצים', 'ביצה', 'ביצת', 'חלמון', 'חלבון ביצה', 'egg', 'eggs'],
  '4': ['דגים', 'דג', 'fish'],
  '5': ['בוטנים', 'בוטן', 'בוטני', 'peanut', 'peanuts'],
  '6': ['סויה', 'soy', 'soya', 'soybean', 'soybeans'],
  '7': ['חלב', 'milk'],
  '8_almond': ['שקד', 'שקדים', 'almond', 'almonds'],
  '8_hazelnut': ['אגוז לוז', 'אגוזי לוז', 'לוז', 'hazelnut', 'hazelnuts'],
  '8_walnut': ['אגוז מלך', 'אגוזי מלך', 'walnut', 'walnuts'],
  '8_cashew': ['אגוז קשיו', 'אגוזי קשיו', 'קשיו', 'cashew', 'cashews'],
  '8_pecan': ['אגוז פקאן', 'אגוזי פקאן', 'פקאן', 'pecan', 'pecans'],
  '8_brazil': ['אגוז ברזיל', 'אגוזי ברזיל', 'brazil nut', 'brazil nuts'],
  '8_pistachio': ['פיסטוק', 'פיסטוקים', 'pistachio', 'pistachios'],
  '8_macadamia': ['אגוז מקדמיה', 'אגוזי מקדמיה', 'מקדמיה', 'macadamia'],
  '9': ['סלרי', 'כרפס', 'celery'],
  '10': ['חרדל', 'mustard'],
  '11': ['שומשום', 'שמשום', 'טחינה', 'sesame'],
  '12': ['גופרית דו-חמצנית', 'גופרית דו חמצנית', 'דו-תחמוצת הגופרית', 'סולפיט', 'סולפיטים', 'sulphite', 'sulphites', 'sulfite', 'sulfites', 'sulphur dioxide', 'sulfur dioxide'],
  '13': ['תורמוס', 'לופין', 'lupin', 'lupine'],
  '14': ['רכיכות', 'רכיכה', 'צדפה', 'צדפות', 'mollusc', 'molluscs', 'mollusk', 'mollusks'],
  'coconut': ['קוקוס', 'coconut']
};

const GENERIC_ALLERGEN_STOP_WORDS = new Set([
  'אלרגן',
  'מותאם',
  'אלרגן מותאם',
  'גלוטן',
  'דגנים',
  'המכילים',
  'המכילים גלוטן',
  'אגוזים',
  'אגוז',
  'custom',
  'allergen',
  'custom allergen',
  'gluten',
  'nuts',
  'nut',
  'seeds',
  'seed',
  'cereals',
  'containing',
  'and',
  'or'
]);

const HEBREW_TO_FINAL_MAP: Record<string, string> = {
  'נ': 'ן',
  'מ': 'ם',
  'פ': 'ף',
  'כ': 'ך',
  'צ': 'ץ'
};

const HEBREW_FROM_FINAL_MAP: Record<string, string> = {
  'ן': 'נ',
  'ם': 'מ',
  'ף': 'פ',
  'ך': 'כ',
  'ץ': 'צ'
};

function addHebrewMorphologyVariants(term: string, out: Set<string>) {
  const trimmed = term.trim();
  if (!trimmed || trimmed.includes(' ') || !/^[\u0590-\u05FF]+$/.test(trimmed)) return;

  // Plural -> Singular (e.g. ערמונים -> ערמון, שקדים -> שקד, בוטנים -> בוטן)
  if (trimmed.endsWith('ים') && trimmed.length >= 5) {
    const stem = trimmed.slice(0, -2);
    const last = stem[stem.length - 1];
    const singular = stem.slice(0, -1) + (HEBREW_TO_FINAL_MAP[last] || last);
    if (singular.length >= 3) out.add(singular);
  }
  // Singular -> Plural (e.g. צנובר -> צנוברים, שקד -> שקדים)
  if (!trimmed.endsWith('ים') && !trimmed.endsWith('ות') && !trimmed.endsWith('ה') && trimmed.length >= 3) {
    const last = trimmed[trimmed.length - 1];
    const base = trimmed.slice(0, -1) + (HEBREW_FROM_FINAL_MAP[last] || last);
    out.add(`${base}ים`);
  }
  // Feminine singular ending in ה -> construct ת (e.g. אפונה -> אפונת, ביצה -> ביצת)
  if (trimmed.endsWith('ה') && trimmed.length >= 4) {
    out.add(`${trimmed.slice(0, -1)}ת`);
  }
}

function extractAllergenSearchTerms(allergen: AllergenMaster): string[] {
  const terms = new Set<string>();
  const id = allergen.id || '';

  // For built-in sub-allergens and standard IDs, use curated terms to avoid cross-triggering (e.g. generic "גלוטן" on all 6 cereals)
  if (id && ALLERGEN_EXTRA_SEARCH_TERMS[id]) {
    ALLERGEN_EXTRA_SEARCH_TERMS[id].forEach(t => terms.add(t.toLowerCase()));
    return Array.from(terms);
  }

  const collectFromLabel = (raw?: string) => {
    if (!raw) return;
    const cleaned = raw
      .replace(/\(גלוטן\)|\(gluten\)/gi, '')
      .trim()
      .toLowerCase();
    if (!cleaned) return;

    const parts = cleaned
      .split(/[/,()|;]+/)
      .map(p => p.trim())
      .filter(Boolean);

    parts.forEach(part => {
      if (part.length < 2) return;
      if (GENERIC_ALLERGEN_STOP_WORDS.has(part)) return;
      terms.add(part);
      addHebrewMorphologyVariants(part, terms);

      // For simple English singular words (length >= 3), also add basic plural
      if (/^[a-z]+$/.test(part) && part.length >= 3 && !part.endsWith('s')) {
        terms.add(`${part}s`);
      }
    });
  };

  collectFromLabel(allergen.name_he);
  collectFromLabel(allergen.name_en);

  return Array.from(terms);
}

function stripNegatedTermMentions(lowerText: string, term: string): string {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  const hePrefix = '(?:(?:ו|ש|כ|ל|ב|מ)?ה|ו(?:ב|ל|מ|כ|ש)?|ש(?:ב|ל|מ|כ)?|כש|מ|ב|ל|כ)?';
  const isHebrew = /[\u0590-\u05FF]/.test(term);

  let result = lowerText;
  if (isHebrew) {
    const heNegRegex = new RegExp(
      `(?:ללא|נטול|נטולת|נטולי|אינו\\s+מכיל|אינה\\s+מכילה|אינם\\s+מכילים|ללא\\s+תוספת|ללא\\s+שיירי|ללא\\s+רכיבי|ללא\\s+מוצרי)\\s+(?:[\\u0590-\\u05FF]+\\s+)?${hePrefix}${escaped}(?=$|[^\\u0590-\\u05FF])`,
      'gi'
    );
    result = result.replace(heNegRegex, ' ');
  } else {
    const enNegRegex = new RegExp(
      `(?:\\b(?:without|free\\s+of|no\\s+added|no)\\s+(?:[a-z]+\\s+)?${escaped}\\b|\\b${escaped}[\\s-]+free\\b)`,
      'gi'
    );
    result = result.replace(enNegRegex, ' ');
  }
  return result;
}

function isAllergenTermMatchedInText(rawText: string, term: string, allergenId?: string): boolean {
  if (!rawText || !term) return false;
  const mainText = extractMainIngredientContent(rawText);
  if (!mainText) return false;

  const lowerTerm = term.trim().toLowerCase();
  if (lowerTerm.length < 2) return false;

  // Always delegate Milk ('7') to strict dairy safeguards
  if (allergenId === '7' || lowerTerm === 'חלב' || lowerTerm === 'milk') {
    if (lowerTerm === 'milk') {
      const sanitizedEn = stripNegatedTermMentions(mainText.toLowerCase(), 'milk')
        .replace(/\b(?:soy|soya|almond|coconut|oat|rice|cashew|hemp|pea|plant|vegan|non-dairy|nondairy)\s+milk\b/gi, 'PLANT_MILK')
        .replace(/\bcoconut\s+cream\b/gi, 'PLANT_CREAM');
      return /(?:^|[^a-z0-9])milk(?:$|[^a-z0-9])/i.test(sanitizedEn);
    }
    return isKeywordMatched(mainText, lowerTerm, '7');
  }

  const sanitizedText = stripNegatedTermMentions(mainText.toLowerCase(), lowerTerm);
  const escaped = lowerTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');

  if (/[\u0590-\u05FF]/.test(lowerTerm)) {
    // Hebrew word-boundary check allowing standard Hebrew proclitic prefixes (ה, ו, ב, ל, מ, כ, ש, וה, וב, ול, ומ, וכ, שה, שב, של, שמ, כש, לה, בה, מה, כה)
    const hePrefix = '(?:(?:ו|ש|כ|ל|ב|מ)?ה|ו(?:ב|ל|מ|כ|ש)?|ש(?:ב|ל|מ|כ)?|כש|מ|ב|ל|כ)?';
    const heRegex = new RegExp(`(?:^|[^\\u0590-\\u05FF])${hePrefix}${escaped}(?:$|[^\\u0590-\\u05FF])`, 'i');
    return heRegex.test(sanitizedText);
  }

  // English / Latin word-boundary check
  const enRegex = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i');
  return enRegex.test(sanitizedText);
}

function isKeywordMatched(text: string, keyword: string, allergenId?: string): boolean {
  if (!text || !keyword) return false;
  const mainContent = extractMainIngredientContent(text);
  if (!mainContent) return false;
  const lowerText = mainContent.toLowerCase();
  const lowerKw = keyword.toLowerCase();

  // Explicit handling for dairy products keywords (including user typo "מצור חלב")
  if (lowerKw === 'מוצר חלב' || lowerKw === 'מוצרי חלב' || lowerKw === 'מצור חלב') {
    return /(?:מוצר|מוצרי|מצור)\s*חלב/.test(lowerText);
  }

  // Explicit handling for soy milk
  if (lowerKw === 'חלב סויה' || lowerKw === 'משקה סויה') {
    return /(?:חלב|משקה|מעדן)\s*סויה/.test(lowerText);
  }

  if (!lowerText.includes(lowerKw)) {
    // Check if searching for milk and text has dairy product phrase
    if ((lowerKw === 'חלב' || allergenId === '7') && /(?:מוצר|מוצרי|מצור)\s*חלב/.test(lowerText)) {
      return true;
    }
    // Check if searching for soy and text has soy milk
    if ((lowerKw === 'סויה' || allergenId === '6') && /(?:חלב|משקה|מעדן)\s*סויה/.test(lowerText)) {
      return true;
    }
    return false;
  }

  // Safeguard against negative statements: "ללא גלוטן", "ללא חלב", "נטול סויה", "אינו מכיל בוטנים", etc.
  const escapedKw = lowerKw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const negationRegex = new RegExp(`(?:ללא|נטול|נטולת|נטולי|אינו מכיל|אינה מכילה|ללא תוספת|ללא שיירי|ללא רכיבי|ללא מוצרי)\\s+(?:[\\u0590-\\u05FF]+\\s+)?${escapedKw}`, 'i');
  if (negationRegex.test(lowerText)) {
    const stripped = lowerText.replace(new RegExp(`(?:ללא|נטול|נטולת|נטולי|אינו מכיל|אינה מכילה|ללא תוספת|ללא שיירי|ללא רכיבי|ללא מוצרי)\\s+(?:[\\u0590-\\u05FF]+\\s+)?${escapedKw}`, 'gi'), '');
    if (!stripped.includes(lowerKw)) {
      return false;
    }
  }

  // Safeguard for Milk ('7' / 'חלב'):
  // 1. If text contains dairy product terms ("מוצר חלב", "מוצרי חלב", "מצור חלב"): it is milk!
  // 2. Do NOT match "מתחלב" / "מתחלבים" / "תחליב" / "תחליבים" / "תחליבי" (emulsifiers in Hebrew are derived from root ח-ל-ב, e.g. "מתחלב: לציטין סויה", but are NOT milk!)
  // 3. Do NOT match plant-based milks like "חלב סויה", "חלב שקדים", "חלב קוקוס", "חלב שיבולת שועל", "חלב אורז", "חלב צמחי"
  // 4. Do NOT match plant fats like "חמאת קקאו", "חמאת בוטנים", "חמאת שקדים", "שמנת צמחית"
  // 5. Do NOT match "חלבון" unless it explicitly specifies milk / dairy protein
  if (lowerKw === 'חלב' || allergenId === '7') {
    if (/(?:מוצר|מוצרי|מצור)\s*חלב/.test(lowerText)) {
      return true;
    }

    const textSanitized = lowerText
      .replace(/מתחלבי?[םת]?/g, 'EMULSIFIER')
      .replace(/תחליבי?[םת]?/g, 'EMULSION')
      .replace(/חלב\s*(?:סויה|שקדים|קוקוס|שיבולת\s*שועל|שבולת\s*שועל|אורז|קשיו|אגוזים|לוז|שומשום|אפונה|טבעוני|צמחי)/g, 'PLANT_MILK')
      .replace(/משקה\s*(?:סויה|שקדים|קוקוס|שיבולת\s*שועל|שבולת\s*שועל|אורז|קשיו|שיבולת|שקדים|צמחי)/g, 'PLANT_BEVERAGE')
      .replace(/חמאת\s*(?:קקאו|בוטנים|שקדים|אגוזים|שומשום|קוקוס)/g, 'PLANT_FAT')
      .replace(/שמנת\s*(?:צמחית|קוקוס|סויה)/g, 'PLANT_CREAM')
      .replace(/גבינה\s*(?:טבעונית|צמחית|סויה|קשיו)/g, 'PLANT_CHEESE')
      .replace(/יוגורט\s*(?:סויה|טבעוני|צמחי|קוקוס)/g, 'PLANT_YOGURT')
      .replace(/חלבון\s+חלב/g, 'MILK_PROTEIN')
      .replace(/חלבון\s+מי\s+גבינה/g, 'MILK_PROTEIN')
      .replace(/חלבוני\s+חלב/g, 'MILK_PROTEIN')
      .replace(/חלבוני\s+מי\s+גבינה/g, 'MILK_PROTEIN')
      .replace(/חלבוני[םת]?/g, 'PROTEIN')
      .replace(/חלבון/g, 'PROTEIN');

    const milkWordRegex = /(?:^|[^\u0590-\u05FF])(?:ו|ש|כ|ל|ב|מ|ה)*(?:חלב|שמנת|גבינה|גבינת|חמאה|יוגורט|לקטוז|קזאין|מי\s+גבינה|אבקת\s+חלב|שוקולד\s+חלב)(?:[^\u0590-\u05FF]|$)|MILK_PROTEIN/;
    if (!milkWordRegex.test(textSanitized)) {
      return false;
    }
  }

  // Safeguard for Gluten / Wheat ("לתת"):
  if (lowerKw === 'לתת') {
    const isMalt = /(?:תמצית\s+לתת|קמח\s+לתת|לתת\s+שעורה|לתת\s+חיטה|גרגרי\s+לתת|סירופ\s+לתת|(?:^|[^\u0590-\u05FF])לתת(?:[^\u0590-\u05FF]|$))/.test(lowerText);
    const isVerb = /לתת\s+(?:ל|לנוח|להתקרר|לתפוח|לערבב|מענה|טעם)/.test(lowerText);
    if (isVerb && !isMalt) return false;
  }

  return true;
}

interface AutoDeclarationMatch {
  ruleKey: string;
  declId: string;
  fallbackDecl: Declaration;
  label: string;
  reason: string;
  ingredients: string[];
}

interface AutoDeclarationEvaluation {
  activeById: Record<string, AutoDeclarationMatch>;
  activeList: AutoDeclarationMatch[];
  allRuleDeclIds: Record<string, string>;
  nutStatus: {
    hasNuts: boolean;
    hasNutsNotFlour: boolean;
    nutIngredientsNonFlour: string[];
    nutIngredientsFlourOnly: string[];
  };
  chokingIngredients: string[];
  hasChokingHazard: boolean;
}

function collectIngredientMainTextsForRules(ing: RecipeIngredient, food?: Food): string[] {
  const rawTexts: string[] = [];
  if (ing.nameHe) rawTexts.push(ing.nameHe);
  if (ing.originalName) rawTexts.push(ing.originalName);
  if (ing.labelDisplayDescription) rawTexts.push(ing.labelDisplayDescription);
  if ((ing as any).subIngredientsText) rawTexts.push((ing as any).subIngredientsText);
  if ((ing as any).componentsText) rawTexts.push((ing as any).componentsText);
  if (food?.nameHe) rawTexts.push(food.nameHe);
  if (food?.nameEn) rawTexts.push(food.nameEn);
  if (food?.labelDisplayDescription) rawTexts.push(food.labelDisplayDescription);
  if ((food as any)?.subIngredientsText) rawTexts.push((food as any).subIngredientsText);
  if ((food as any)?.componentsText) rawTexts.push((food as any).componentsText);

  const extractSubs = (subs: any[]) => {
    if (!subs || !Array.isArray(subs)) return;
    for (const sub of subs) {
      if (sub.nameHe) rawTexts.push(sub.nameHe);
      if (sub.originalName) rawTexts.push(sub.originalName);
      if (sub.nameEn) rawTexts.push(sub.nameEn);
      if (sub.labelDisplayDescription) rawTexts.push(sub.labelDisplayDescription);
      if (sub.subIngredients && Array.isArray(sub.subIngredients)) {
        extractSubs(sub.subIngredients);
      }
    }
  };
  if (ing.subIngredients && Array.isArray(ing.subIngredients)) {
    extractSubs(ing.subIngredients);
  }

  return rawTexts
    .map(t => extractMainIngredientContent(t).trim())
    .filter(Boolean);
}

function mentionsNutKeywordForChoking(text: string): boolean {
  if (!text) return false;
  let lower = text.toLowerCase().trim();
  // Exclude nutmeg ("אגוז מוסקט") which is a spice, not a tree nut
  if (lower.includes('מוסקט') || lower.includes('nutmeg')) {
    lower = lower.replace(/אגוז\s+מוסקט|מוסקט|nutmeg/g, '');
  }
  const nutKeywords = [
    'אגוז', 'שקד', 'פקאן', 'קשיו', 'פיסטוק', 'בוטן', 'מקדמיה', 'ברזיל', 'לוז', 'צנובר', 'ערמון', 'אילסר',
    'walnut', 'almond', 'pecan', 'cashew', 'pistachio', 'peanut', 'macadamia', 'hazelnut', 'chestnut'
  ];
  return nutKeywords.some(kw => lower.includes(kw));
}

function isNutExemptFromChokingText(text: string): boolean {
  if (!text) return false;
  const lower = text.toLowerCase().trim();

  // Disqualify if it explicitly has pieces, whole nuts, crunchy bits, or non-flour parts
  const hasPiecesOrWhole = /(שלם|שלמים|שלמות|חתיכות|שברים|פרוס|פרוסים|קצוץ|קצוצים|גרוס|גרוסים|שבבים|קראנץ|קראנצ'י|pieces|whole|chopped|sliced|crushed|crunchy)/i.test(lower);
  if (hasPiecesOrWhole) return false;

  // Nut flour / powder / meal
  const isDirectNutFlour =
    /קמח\s+([^\s,]+\s+)?(שקד|שקדים|אגוז|אגוזים|לוז|בוטן|בוטנים|פקאן|קשיו|פיסטוק|מקדמיה|ברזיל|ערמון|ערמונים)/i.test(lower) ||
    /(אבקת|אבקה)\s+(שקד|שקדים|אגוז|אגוזים|לוז|בוטן|בוטנים|פקאן|קשיו|פיסטוק)/i.test(lower) ||
    /(שקד|שקדים|אגוז|אגוזים|לוז|בוטן|בוטנים|פקאן|קשיו|פיסטוק)\s+(טחון|טחונים|טחונה)\s+(דק\s+)?לקמח/i.test(lower) ||
    /(almond|nut|walnut|pecan|cashew|pistachio|peanut|hazelnut|macadamia)\s+(flour|meal|powder)/i.test(lower) ||
    lower.startsWith('קמח שקד') || lower.startsWith('קמח אגוז') || lower.startsWith('קמח בוטנ') || lower.startsWith('קמח לוז') || lower.startsWith('קמח פקאן') || lower.startsWith('קמח פיסטוק') || lower.startsWith('קמח קשיו');

  if (isDirectNutFlour) return true;

  // Liquid / oil / extract / plant milk / smooth puree forms of nuts
  const isLiquidOrPuree =
    /(?:שמן|חלב|משקה|תמצית|מחית)\s+(?:[^\s,]+\s+)?(שקד|שקדים|אגוז|אגוזים|לוז|בוטן|בוטנים|פקאן|קשיו|פיסטוק|מקדמיה|ברזיל|ערמון|ערמונים)/i.test(lower) ||
    /(almond|nut|walnut|pecan|cashew|pistachio|peanut|hazelnut|macadamia)\s+(oil|milk|extract|puree|beverage|drink)/i.test(lower);

  return isLiquidOrPuree;
}

function isWholeNonNutChokingItem(text: string): boolean {
  if (!text) return false;
  const lower = text.toLowerCase().trim();

  // Exclude liquid, oil, syrup, powder, puree, flour, extract, or grape-sugar forms
  if (/(?:שמן|מיץ|רכז|חומץ|תמצית|סירופ|סוכר\s+ענבים|עלי\s+גפן|קמח|אבקת|אבקה|מחית|ממרח|טחון|טחונים|טחונה|oil|juice|concentrate|vinegar|extract|syrup|flour|powder|puree|paste)/i.test(lower)) {
    return false;
  }

  const chokingTerms = [
    'פופקורן', 'popcorn',
    'ענבים', 'ענב', 'grapes', 'grape',
    'צימוקים', 'צימוק', 'raisins', 'raisin',
    'חמוציות', 'חמוצית', 'cranberries', 'cranberry',
    'סוכריות קשות', 'סוכריה קשה', 'סוכרייה קשה', 'hard candy', 'hard candies',
    'עגבניות שרי', 'עגבניית שרי', 'cherry tomato', 'cherry tomatoes',
    'פיצוחים',
    'גרעיני חמנייה', 'גרעיני חמניה', 'זרעי חמנייה', 'זרעי חמניה',
    'גרעיני דלעת', 'זרעי דלעת', 'גרעיני אבטיח',
    'sunflower seeds', 'pumpkin seeds',
    'מרשמלו', 'marshmallow',
    'סוכריות גומי', 'gummy'
  ];

  return chokingTerms.some(term => isAllergenTermMatchedInText(lower, term));
}

function matchesAnyRegulationTerm(texts: string[], terms: string[]): boolean {
  return texts.some(txt => terms.some(term => isAllergenTermMatchedInText(txt, term)));
}

function evaluateAutoDeclarations(
  selectedIngredients: RecipeIngredient[],
  foods: Food[],
  baseDeclarations: Declaration[]
): AutoDeclarationEvaluation {
  const activeIngredients = selectedIngredients.filter(
    ing => !ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false
  );

  const findOrFallback = (predicate: (d: Declaration) => boolean, fallback: Declaration): Declaration => {
    return baseDeclarations.find(predicate) || fallback;
  };

  const chokingDecl = findOrFallback(
    d => d.id === 'decl_choking' || d.id === 'choking' || d.text.includes('חנק'),
    { id: 'decl_choking', text: 'אזהרה: סכנת חנק לילדים מתחת לגיל 5', category: 'בטיחות' }
  );
  const honeyDecl = findOrFallback(
    d => d.text.includes('דבש') && (d.text.includes('תינוק') || d.text.includes('גיל שנה')),
    { id: 'decl_honey_infants', text: 'אין לתת דבש לתינוקות מתחת לגיל שנה', category: 'בטיחות' }
  );
  const aspartameDecl = findOrFallback(
    d => d.text.includes('פנילאלנין') || d.text.includes('אספרטיים'),
    { id: 'decl_phenylalanine', text: 'מכיל מקור של פנילאלנין', category: 'בטיחות' }
  );
  const polyolsDecl = findOrFallback(
    d => d.text.includes('פעילות מעיים') || d.text.includes('רב-כהליים') || d.text.includes('רב כהליים'),
    { id: 'decl_polyols', text: 'צריכה מופרזת עלולה לגרום לפעילות מעיים מוגברת', category: 'בטיחות' }
  );
  const caffeineDecl = findOrFallback(
    d => d.text.includes('קפאין'),
    { id: 'decl_caffeine', text: 'כמות קפאין גבוהה. לא מומלץ לנשים בהריון וילדים', category: 'בטיחות' }
  );
  const licoriceDecl = findOrFallback(
    d => d.text.includes('ליקוריץ') || d.text.includes('שוש קירח'),
    { id: 'decl_licorice', text: 'מכיל ליקוריץ (שוש) - אנשים הסובלים מיתר לחץ דם צריכים להימנע מצריכה מופרזת', category: 'בטיחות' }
  );
  const azoColorsDecl = findOrFallback(
    d => d.text.includes('צבעי מאכל') && (d.text.includes('קשב') || d.text.includes('פעילות')),
    { id: 'decl_azo_colors', text: 'המוצר מכיל צבעי מאכל העלולים להשפיע לרעה על פעילות וקשב בילדים', category: 'בטיחות' }
  );
  const pitsDecl = findOrFallback(
    d => d.text.includes('חרצנים'),
    { id: 'decl_pits', text: 'עלול להכיל חרצנים או שברי חרצנים', category: 'בטיחות' }
  );

  const allRuleDeclIds: Record<string, string> = {
    choking: chokingDecl.id || 'decl_choking',
    honey_infants: honeyDecl.id || 'decl_honey_infants',
    aspartame: aspartameDecl.id || 'decl_phenylalanine',
    polyols: polyolsDecl.id || 'decl_polyols',
    caffeine: caffeineDecl.id || 'decl_caffeine',
    licorice: licoriceDecl.id || 'decl_licorice',
    azo_colors: azoColorsDecl.id || 'decl_azo_colors',
    pits: pitsDecl.id || 'decl_pits'
  };

  if (activeIngredients.length === 0) {
    return {
      activeById: {},
      activeList: [],
      allRuleDeclIds,
      nutStatus: {
        hasNuts: false,
        hasNutsNotFlour: false,
        nutIngredientsNonFlour: [],
        nutIngredientsFlourOnly: []
      },
      chokingIngredients: [],
      hasChokingHazard: false
    };
  }

  const nonFlourNutIngs = new Set<string>();
  const flourOnlyNutIngs = new Set<string>();
  const otherChokingIngs = new Set<string>();
  const honeyIngs = new Set<string>();
  const aspartameIngs = new Set<string>();
  const polyolIngs = new Set<string>();
  let polyolWeight = 0;
  let totalActiveWeight = 0;
  const caffeineIngs = new Set<string>();
  const licoriceIngs = new Set<string>();
  const azoColorIngs = new Set<string>();
  const pitIngs = new Set<string>();

  const ASPARTAME_TERMS = ['אספרטיים', 'אספרטם', 'aspartame', 'e951', 'e-951', 'e 951', 'e962', 'e-962', 'e 962'];
  const POLYOL_TERMS = [
    'מלטיטול', 'סורביטול', 'קסיליטול', 'אריתריטול', 'איזומאלט', 'לקטיטול', 'מניטול', 'פוליגליציטול',
    'רב-כהליים', 'רב כהליים',
    'maltitol', 'sorbitol', 'xylitol', 'erythritol', 'isomalt', 'lactitol', 'mannitol',
    'e420', 'e-420', 'e421', 'e-421', 'e953', 'e-953', 'e965', 'e-965', 'e966', 'e-966', 'e967', 'e-967', 'e968', 'e-968'
  ];
  const CAFFEINE_TERMS = ['קפאין', 'caffeine', 'גוארנה', 'guarana'];
  const LICORICE_TERMS = ['ליקוריץ', 'ליקריץ', 'שוש קירח', 'תמצית שוש', 'גליציריזין', 'licorice', 'liquorice', 'glycyrrhizin'];
  const AZO_COLOR_TERMS = [
    'e102', 'e-102', 'e 102', 'טרטרזין', 'tartrazine',
    'e104', 'e-104', 'e 104', 'צהוב כינולין', 'quinoline yellow',
    'e110', 'e-110', 'e 110', 'סאנסט ילו', 'צהוב שקיעה', 'sunset yellow',
    'e122', 'e-122', 'e 122', 'אזרובין', 'קרמואזין', 'carmoisine', 'azorubine',
    'e124', 'e-124', 'e 124', 'פונסו 4r', 'ponceau 4r',
    'e129', 'e-129', 'e 129', 'אדום אלורה', 'allura red'
  ];
  const PIT_FRUIT_TERMS = [
    'תמרים', 'תמר', 'זיתים', 'זית', 'שזיפים מיובשים', 'שזיף מיובש', 'דובדבנים', 'דובדבן',
    'dates', 'olives', 'prunes', 'cherries'
  ];
  const PIT_EXEMPT_REGEX = /(?:שמן|סילאן|סירופ|מיץ|רכז|חומץ|תמצית|אבקת|אבקה|קמח|רוטב|סוכר|oil|syrup|juice|concentrate|vinegar|extract|powder|flour|sauce|sugar)/i;

  activeIngredients.forEach(ing => {
    const weight = Number(ing.weight) || 0;
    if (weight > 0) totalActiveWeight += weight;

    const food = foods.find(f => f.id === ing.foodId || (f.recipeId && f.recipeId === ing.foodId));
    const ingDisplayName = ing.nameHe || food?.nameHe || ing.originalName || 'רכיב';
    const itemTexts = collectIngredientMainTextsForRules(ing, food);

    // 1a. Nuts & Peanuts choking check
    let ingHasAnyNut = false;
    let ingHasNonFlourNut = false;
    let ingHasFlourNut = false;

    itemTexts.forEach(txt => {
      if (mentionsNutKeywordForChoking(txt)) {
        ingHasAnyNut = true;
        if (isNutExemptFromChokingText(txt)) {
          ingHasFlourNut = true;
        } else {
          ingHasNonFlourNut = true;
        }
      }
    });

    const hasNutAllergenTag = [
      ...(ing.containsAllergens || []),
      ...(((ing as any).allergens as any[]) || []),
      ...(food?.containsAllergens || []),
      ...(((food as any)?.allergens as any[]) || []),
      ...(((food as any)?.annexAllergens as any[]) || [])
    ].some(a => {
      const id = typeof a === 'string' ? a : a?.id;
      return id === '8' || String(id).startsWith('8_') || id === '5' || String(id).startsWith('5_');
    });

    if (hasNutAllergenTag && !ingHasAnyNut) {
      ingHasAnyNut = true;
      if (isNutExemptFromChokingText(ingDisplayName)) {
        ingHasFlourNut = true;
      } else {
        ingHasNonFlourNut = true;
      }
    }

    if (ingHasAnyNut) {
      if (ingHasNonFlourNut) {
        nonFlourNutIngs.add(ingDisplayName);
      } else if (ingHasFlourNut) {
        flourOnlyNutIngs.add(ingDisplayName);
      }
    }

    // 1b. Non-nut whole choking items (popcorn, grapes, raisins, cranberries, seeds, hard candies, cherry tomatoes, marshmallows)
    if (itemTexts.some(txt => isWholeNonNutChokingItem(txt))) {
      otherChokingIngs.add(ingDisplayName);
    }

    // 2. Honey for infants under 1 year
    if (matchesAnyRegulationTerm(itemTexts, ['דבש', 'honey'])) {
      honeyIngs.add(ingDisplayName);
    }

    // 3. Phenylalanine / Aspartame
    if (matchesAnyRegulationTerm(itemTexts, ASPARTAME_TERMS)) {
      aspartameIngs.add(ingDisplayName);
    }

    // 4. Polyols (> 10% total recipe weight)
    if (matchesAnyRegulationTerm(itemTexts, POLYOL_TERMS)) {
      polyolIngs.add(ingDisplayName);
      polyolWeight += weight;
    }

    // 5. Added Caffeine / Guarana (excluding decaf)
    const hasCaffeine = itemTexts.some(txt => {
      if (/(?:נטול\s+קפאין|ללא\s+קפאין|decaf|decaffeinated|caffeine[\s-]+free)/i.test(txt)) return false;
      return CAFFEINE_TERMS.some(term => isAllergenTermMatchedInText(txt, term));
    });
    if (hasCaffeine) {
      caffeineIngs.add(ingDisplayName);
    }

    // 6. Licorice
    if (matchesAnyRegulationTerm(itemTexts, LICORICE_TERMS)) {
      licoriceIngs.add(ingDisplayName);
    }

    // 7. Southampton Six Azo Food Colors
    if (matchesAnyRegulationTerm(itemTexts, AZO_COLOR_TERMS)) {
      azoColorIngs.add(ingDisplayName);
    }

    // 8. Stone-fruit pits (dates, olives, prunes, cherries — excluding oils/syrups/extracts/powders)
    const hasPitFruit = itemTexts.some(txt => {
      if (PIT_EXEMPT_REGEX.test(txt)) return false;
      return PIT_FRUIT_TERMS.some(term => isAllergenTermMatchedInText(txt, term));
    });
    if (hasPitFruit) {
      pitIngs.add(ingDisplayName);
    }
  });

  const nutIngredientsNonFlour = Array.from(nonFlourNutIngs);
  const nutIngredientsFlourOnly = Array.from(flourOnlyNutIngs).filter(name => !nonFlourNutIngs.has(name));
  const combinedChokingIngs = Array.from(new Set([...nutIngredientsNonFlour, ...Array.from(otherChokingIngs)]));

  const activeList: AutoDeclarationMatch[] = [];
  const activeById: Record<string, AutoDeclarationMatch> = {};

  const registerActive = (match: AutoDeclarationMatch) => {
    activeList.push(match);
    activeById[match.declId] = match;
  };

  if (combinedChokingIngs.length > 0) {
    const hasNutsTrigger = nutIngredientsNonFlour.length > 0;
    const hasOtherTrigger = otherChokingIngs.size > 0;
    const reason =
      hasNutsTrigger && hasOtherTrigger
        ? 'המתכון מכיל אגוזים ורכיבים שלמים בעלי סכנת חנק לילדים מתחת לגיל 5'
        : hasNutsTrigger
        ? 'המתכון מכיל אגוזים/בוטנים שאינם בצורת קמח - סומנה אוטומטית אזהרת חנק לילדים מתחת לגיל 5'
        : 'המתכון מכיל רכיבים שלמים בעלי סכנת חנק (כגון פופקורן, ענבים, צימוקים, חמוציות או גרעינים) - סומנה אוטומטית אזהרת חנק לילדים מתחת לגיל 5';
    registerActive({
      ruleKey: 'choking',
      declId: allRuleDeclIds.choking,
      fallbackDecl: chokingDecl,
      label: 'אזהרת חנק לילדים מתחת לגיל 5',
      reason,
      ingredients: combinedChokingIngs
    });
  }

  if (honeyIngs.size > 0) {
    registerActive({
      ruleKey: 'honey_infants',
      declId: allRuleDeclIds.honey_infants,
      fallbackDecl: honeyDecl,
      label: 'אזהרת דבש לתינוקות',
      reason: 'המתכון מכיל דבש - נדרשת אזהרה שאין לתת דבש לתינוקות מתחת לגיל שנה',
      ingredients: Array.from(honeyIngs)
    });
  }

  if (aspartameIngs.size > 0) {
    registerActive({
      ruleKey: 'aspartame',
      declId: allRuleDeclIds.aspartame,
      fallbackDecl: aspartameDecl,
      label: 'מקור פנילאלנין (אספרטיים)',
      reason: 'המתכון מכיל אספרטיים (E951/E962) - חובה לציין מקור של פנילאלנין',
      ingredients: Array.from(aspartameIngs)
    });
  }

  const polyolPercent = totalActiveWeight > 0 ? (polyolWeight / totalActiveWeight) * 100 : 0;
  if (polyolIngs.size > 0 && polyolPercent > 10) {
    registerActive({
      ruleKey: 'polyols',
      declId: allRuleDeclIds.polyols,
      fallbackDecl: polyolsDecl,
      label: 'ממתיקים רב-כהליים (>10%)',
      reason: `המתכון מכיל ממתיקים רב-כהליים בשיעור של כ-${polyolPercent.toFixed(1)}% (מעל 10%) - חובה לציין אזהרת פעילות מעיים מוגברת`,
      ingredients: Array.from(polyolIngs)
    });
  }

  if (caffeineIngs.size > 0) {
    registerActive({
      ruleKey: 'caffeine',
      declId: allRuleDeclIds.caffeine,
      fallbackDecl: caffeineDecl,
      label: 'אזהרת קפאין',
      reason: 'המתכון מכיל תוספת קפאין או גוארנה - נדרשת אזהרת קפאין לנשים בהריון וילדים',
      ingredients: Array.from(caffeineIngs)
    });
  }

  if (licoriceIngs.size > 0) {
    registerActive({
      ruleKey: 'licorice',
      declId: allRuleDeclIds.licorice,
      fallbackDecl: licoriceDecl,
      label: 'אזהרת ליקוריץ (שוש)',
      reason: 'המתכון מכיל ליקוריץ (שוש) - נדרשת אזהרה לבעלי יתר לחץ דם',
      ingredients: Array.from(licoriceIngs)
    });
  }

  if (azoColorIngs.size > 0) {
    registerActive({
      ruleKey: 'azo_colors',
      declId: allRuleDeclIds.azo_colors,
      fallbackDecl: azoColorsDecl,
      label: 'אזהרת צבעי מאכל בילדים',
      reason: 'המתכון מכיל צבעי מאכל מסוג Azo (E102/E104/E110/E122/E124/E129) המחייבים אזהרת השפעה על פעילות וקשב בילדים',
      ingredients: Array.from(azoColorIngs)
    });
  }

  if (pitIngs.size > 0) {
    registerActive({
      ruleKey: 'pits',
      declId: allRuleDeclIds.pits,
      fallbackDecl: pitsDecl,
      label: 'אזהרת חרצנים',
      reason: 'המתכון מכיל פירות מגולענים/בעלי חרצנים (כגון תמרים, זיתים, שזיפים מיובשים או דובדבנים)',
      ingredients: Array.from(pitIngs)
    });
  }

  return {
    activeById,
    activeList,
    allRuleDeclIds,
    nutStatus: {
      hasNuts: nutIngredientsNonFlour.length > 0 || nutIngredientsFlourOnly.length > 0,
      hasNutsNotFlour: nutIngredientsNonFlour.length > 0,
      nutIngredientsNonFlour,
      nutIngredientsFlourOnly
    },
    chokingIngredients: combinedChokingIngs,
    hasChokingHazard: combinedChokingIngs.length > 0
  };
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
  const src = source.toLowerCase().trim();
  if (src === 'usda' || src.includes('ארה"ב')) return 'ארה"ב';
  if (src === 'isr' || src === 'il' || src.includes('ישראלי')) return 'ישראלי';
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

export type StepId = 'recipe_name' | 'ingredients' | 'serving_dilution' | 'allergens' | 'declarations' | 'shelf_life' | 'producer' | 'kosher' | 'label_design' | 'audit_report';

export const RECIPE_BUILDER_STEPS: { id: StepId; num: number; label: string; icon: any; desc: string }[] = [
  { id: 'recipe_name', num: 1, label: 'נתוני מוצר', icon: Tag, desc: 'נתוני מוצר, יצרן, כשרות ובדיקת תקינות' },
  { id: 'ingredients', num: 2, label: 'רכיבים', icon: Layers, desc: 'חומרי גלם, QUID ומשקלים' },
  { id: 'serving_dilution', num: 3, label: 'חישוב מנות ודילול', icon: Calculator, desc: 'דילול, מנות ואחוזי לחות' },
  { id: 'allergens', num: 4, label: 'אלרגניים', icon: AlertTriangle, desc: 'אלרגניים והנחיות סימון' },
  { id: 'declarations', num: 5, label: 'הצהרות', icon: FileText, desc: 'הצהרות רגולטוריות ותנאים' },
  { id: 'shelf_life', num: 6, label: 'מידע ותאריכי תפוגה', icon: Calendar, desc: 'תאריכי ייצור, פג תוקף וחיי מדף' },
  { id: 'label_design', num: 7, label: 'בניית תווית', icon: Eye, desc: 'עיצוב התווית ופרמטרים' },
  { id: 'audit_report', num: 8, label: 'דוח אנליזה ותאימות', icon: ShieldCheck, desc: 'בקרת תאימות רגולטורית ואנליזה' },
];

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
  isSuperAdmin?: boolean;
  maintenanceGroupContext?: MaintenanceGroupContext;
  zIndex?: number;
  minimizedOffset?: number;
  onAiAnalysisRun?: () => Promise<boolean>;
  globalUserSettings?: GlobalUserSettings;
  currentUserProfile?: SystemUser | null;
  onToggleLock?: (recipe: Recipe) => Promise<void> | void;
  onUnlockRecipeAndIngredients?: (recipe: Recipe, ingredientFoodIds: string[]) => Promise<void> | void;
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
  isSuperAdmin = false,
  maintenanceGroupContext,
  zIndex = 150,
  minimizedOffset = 0,
  onAiAnalysisRun,
  globalUserSettings,
  currentUserProfile,
  onToggleLock,
  onUnlockRecipeAndIngredients,
}) => {
  const [name, setName] = useState('');
  const [foodName, setFoodName] = useState<string>(initialRecipe?.foodName || '');
  const [showCommercialNameOnLabel, setShowCommercialNameOnLabel] = useState<boolean>(initialRecipe?.showCommercialNameOnLabel ?? true);
  const [showFoodNameOnLabel, setShowFoodNameOnLabel] = useState<boolean>(initialRecipe?.showFoodNameOnLabel ?? true);
  const [currentRecipeId, setCurrentRecipeId] = useState<string | undefined>(initialRecipe?.id);
  const [activeStd, setActiveStd] = useState(() => getRegulatoryStandard());
  const [allowManualRuleChecks, setAllowManualRuleChecksState] = useState(() => getAllowManualRuleChecks());

  const hideServingScenario = useMemo(() => {
    if (currentUserProfile?.disableServingScenario !== undefined) {
      return !!currentUserProfile.disableServingScenario;
    }
    if (!isAdmin && globalUserSettings?.disableServingScenarioForUsers) {
      return true;
    }
    if (typeof window !== 'undefined' && localStorage.getItem('saas_disable_serving_scenario') === 'true') {
      return true;
    }
    return false;
  }, [currentUserProfile?.disableServingScenario, isAdmin, globalUserSettings?.disableServingScenarioForUsers]);

  const allowStandardName = useMemo(() => {
    if (currentUserProfile?.allowStandardName !== undefined) {
      return !!currentUserProfile.allowStandardName;
    }
    if (globalUserSettings?.allowStandardNameForUsers !== undefined) {
      return !!globalUserSettings.allowStandardNameForUsers;
    }
    return false; // ברירת המחדל לא ניתן להוסיף
  }, [currentUserProfile?.allowStandardName, globalUserSettings?.allowStandardNameForUsers]);

  const allowIngredientNutrientOverrides = useMemo(() => {
    if (currentUserProfile?.allowIngredientNutrientOverrides !== undefined) {
      return !!currentUserProfile.allowIngredientNutrientOverrides;
    }
    if (globalUserSettings?.allowIngredientNutrientOverrides !== undefined) {
      return !!globalUserSettings.allowIngredientNutrientOverrides;
    }
    return false; // ברירת מחדל לא לעדכן
  }, [currentUserProfile?.allowIngredientNutrientOverrides, globalUserSettings?.allowIngredientNutrientOverrides]);

  useEffect(() => {
    const handleStdChange = () => setActiveStd(getRegulatoryStandard());
    const handleRuleChecksChange = () => setAllowManualRuleChecksState(getAllowManualRuleChecks());
    window.addEventListener('storage', handleStdChange);
    window.addEventListener('storage', handleRuleChecksChange);
    window.addEventListener('regulatoryStandardChange', handleStdChange);
    window.addEventListener('allowManualRuleChecksChange', handleRuleChecksChange);
    return () => {
      window.removeEventListener('storage', handleStdChange);
      window.removeEventListener('storage', handleRuleChecksChange);
      window.removeEventListener('regulatoryStandardChange', handleStdChange);
      window.removeEventListener('allowManualRuleChecksChange', handleRuleChecksChange);
    };
  }, []);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [showUnlockOnExitConfirm, setShowUnlockOnExitConfirm] = useState(false);
  const [isUserModified, setIsUserModified] = useState(false);

  const markUserModified = () => {
    setIsUserModified(true);
  };

  useEffect(() => {
    if (isOpen) {
      setIsUserModified(false);
    }
  }, [isOpen, initialRecipe]);
  const [isPublic, setIsPublic] = useState(initialRecipe?.isPublic || false);
  const [sharedWith, setSharedWith] = useState<string[]>(initialRecipe?.sharedWith || []);
  const [showSharingPanel, setShowSharingPanel] = useState(false);
  const [totalWeight, setTotalWeight] = useState<number>(0);
  const [activeEditingColumn, setActiveEditingColumn] = useState<'weight' | 'percentage' | null>('weight');
  const [ingredientWeightUnit, setIngredientWeightUnit] = useState<'g' | 'kg'>(initialRecipe?.ingredientWeightUnit || 'g');
  const [totalNormalizedWeightOverride, setTotalNormalizedWeightOverride] = useState<number | undefined>(undefined);
  const [netWeight, setNetWeight] = useState<number | undefined>(undefined);
  const [packageNetWeight, setPackageNetWeight] = useState<number | undefined>(initialRecipe?.packageNetWeight ?? (initialRecipe?.labelConfig as any)?.packageNetWeight ?? initialRecipe?.packagingWeightGrams ?? 0);
  const [packageNetWeightUnit, setPackageNetWeightUnit] = useState<'g' | 'kg' | 'ml' | 'l'>(
    initialRecipe?.packageNetWeightUnit ?? (initialRecipe?.labelConfig as any)?.packageNetWeightUnit ?? (initialRecipe?.isLiquid ? 'ml' : 'g')
  );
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
  const [isProcessYieldModalOpen, setIsProcessYieldModalOpen] = useState(false);
  const [isDocumentImportModalOpen, setIsDocumentImportModalOpen] = useState(false);
  const [documentImportInitialMode, setDocumentImportInitialMode] = useState<'file' | 'text'>('file');
  const pendingAutoSaveDraftRef = useRef<boolean>(false);
  const [activeWsId, setActiveWsId] = useState<string>((initialRecipe as any)?.workspaceId || 'none');
  const [workspaceStorageVersion, setWorkspaceStorageVersion] = useState(0);
  const [userRemovedMayContain, setUserRemovedMayContain] = useState<Set<string>>(new Set());
  const initialContainsRef = useRef<string[]>([]);
  const initialMayRef = useRef<string[]>([]);
  const mainContentScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    safeLocalStorageSet('saas_active_workspace_id', activeWsId);
  }, [activeWsId]);

  useEffect(() => {
    const handleStorage = () => setWorkspaceStorageVersion(v => v + 1);
    window.addEventListener('storage', handleStorage);
    window.addEventListener('workspaceChanged', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('workspaceChanged', handleStorage);
    };
  }, []);

  const [isServingCookingFactorOpen, setIsServingCookingFactorOpen] = useState(false);
  const [recipeOverrideMode, setRecipeOverrideMode] = useState<'net' | 'loss'>('net');
  const [processChangeDirection, setProcessChangeDirection] = useState<'loss' | 'gain'>('loss');
  const [useCalculatedNormalizedWeight, setUseCalculatedNormalizedWeight] = useState(true);
  const [multiplier, setMultiplier] = useState<number>(1);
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
  const [isPrintFontStandardsEnabled, setIsPrintFontStandardsEnabled] = useState(true);
  const [showWeightLossExplanation, setShowWeightLossExplanation] = useState(false);
  const [showGrossTooltip, setShowGrossTooltip] = useState(false);
  const [showNetTooltip, setShowNetTooltip] = useState(false);
  const [showLossTooltip, setShowLossTooltip] = useState(false);
  const [showPahatInfo, setShowPahatInfo] = useState(false);
  const [showTosefetInfo, setShowTosefetInfo] = useState(false);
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
  const [isAutoScannerEnabled, setIsAutoScannerEnabled] = useState<boolean>(true);
  const [isAiAllergenEnabled, setIsAiAllergenEnabled] = useState<boolean>(false);
  const [allergenSearchQuery, setAllergenSearchQuery] = useState('');
  const [customAllergens, setCustomAllergens] = useState<AllergenMaster[]>([]);
  const [quickAddAllergenText, setQuickAddAllergenText] = useState('');
  const [quickAddType, setQuickAddType] = useState<'contains' | 'mayContain'>('contains');
  const [isQuickAddDropdownOpen, setIsQuickAddDropdownOpen] = useState(false);
  const [showCustomAllergenInput, setShowCustomAllergenInput] = useState<boolean>(false);
  const [selectedDeclarations, setSelectedDeclarations] = useState<string[]>([]);
  const [customDeclarations, setCustomDeclarations] = useState<Declaration[]>([]);
  const [declarationSearchQuery, setDeclarationSearchQuery] = useState<string>('');
  const [newDeclarationInput, setNewDeclarationInput] = useState<string>('');
  const [showCustomDeclInput, setShowCustomDeclInput] = useState<boolean>(false);

  const baseDeclarations = useMemo(() => {
    const combined = [...(declarations || []), ...customDeclarations];
    if (combined.length === 0) return [];

    const seenIds = new Set<string>();
    const seenTexts = new Set<string>();
    const list: Declaration[] = [];
    combined.forEach(d => {
      const idKey = (d.id || '').trim();
      const textKey = (d.text || '').trim().toLowerCase();
      if (!textKey) return;
      if ((idKey && seenIds.has(idKey)) || seenTexts.has(textKey)) return;
      if (idKey) seenIds.add(idKey);
      seenTexts.add(textKey);
      list.push(d);
    });
    return list;
  }, [declarations, customDeclarations]);

  const autoDeclarationEval = useMemo(
    () => evaluateAutoDeclarations(selectedIngredients, foods, baseDeclarations),
    [selectedIngredients, foods, baseDeclarations]
  );

  const allDeclarations = useMemo(() => {
    const list = [...baseDeclarations];
    const existingIds = new Set(list.map(d => (d.id || '').trim()).filter(Boolean));
    const existingTexts = new Set(list.map(d => (d.text || '').trim().toLowerCase()).filter(Boolean));

    autoDeclarationEval.activeList.forEach(match => {
      const fb = match.fallbackDecl;
      const fbId = (fb.id || '').trim();
      const fbText = (fb.text || '').trim().toLowerCase();
      if ((fbId && existingIds.has(fbId)) || existingTexts.has(fbText)) return;
      if (fbId) existingIds.add(fbId);
      existingTexts.add(fbText);
      list.push(fb);
    });

    return list;
  }, [baseDeclarations, autoDeclarationEval]);

  const displayedAvailableDeclarations = useMemo(() => {
    if (!declarationSearchQuery.trim()) return allDeclarations;
    const q = declarationSearchQuery.trim().toLowerCase();
    return allDeclarations.filter(d => 
      d.text.toLowerCase().includes(q) || 
      (d.category && d.category.toLowerCase().includes(q))
    );
  }, [allDeclarations, declarationSearchQuery]);

  const handleDeleteDeclaration = (id: string) => {
    setSelectedDeclarations(prev => prev.filter(dId => dId !== id));
    setManuallySelectedDeclarations(prev => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    setManuallyUnselectedDeclarations(prev => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const handleToggleDeclaration = (decl: Declaration) => {
    const isSelected = selectedDeclarations.includes(decl.id!);
    if (isSelected) {
      handleDeleteDeclaration(decl.id!);
    } else {
      setSelectedDeclarations(prev => [...prev, decl.id!]);
      setManuallySelectedDeclarations(prev => {
        const next = new Set(prev);
        next.add(decl.id!);
        return next;
      });
      setManuallyUnselectedDeclarations(prev => {
        const next = new Set(prev);
        next.delete(decl.id!);
        return next;
      });
    }
  };

  const handleCustomDeclSubmit = async (overrideText?: string) => {
    const textToAdd = (overrideText !== undefined ? overrideText : newDeclarationInput).trim();
    if (!textToAdd) return;
    const existing = allDeclarations.find(d => d.text.trim().toLowerCase() === textToAdd.toLowerCase());
    let targetId = existing?.id;
    if (!targetId) {
      const effectiveCtx: MaintenanceGroupContext = maintenanceGroupContext || {
        isSuperAdmin,
        userGroup: currentUserProfile?.group || 'יזמים',
        userGroupId: currentUserProfile?.groupId || 'group-entrepreneurs',
        selectedGroupFilter: isSuperAdmin ? 'all' : (currentUserProfile?.group || 'יזמים')
      };
      const payload = {
        text: textToAdd,
        category: 'כללי',
        explanation: ''
      };
      try {
        const savedDocId = await saveMaintenanceRecord('declarations', payload, null, effectiveCtx);
        targetId = effectiveCtx.isSuperAdmin && (!effectiveCtx.selectedGroupFilter || effectiveCtx.selectedGroupFilter === 'all' || effectiveCtx.selectedGroupFilter === 'system')
          ? savedDocId
          : `gm_${savedDocId}`;
        const newDecl: Declaration = {
          id: targetId,
          ...payload
        };
        setCustomDeclarations(prev => [...prev, newDecl]);
        notify.success('הצהרה חדשה נוספה ונשמרה לשימוש במתכונים של הקבוצה');
      } catch (err) {
        console.error('Error saving new declaration to maintenance table:', err);
        targetId = `local_decl_${Date.now()}`;
        setCustomDeclarations(prev => [...prev, { id: targetId, ...payload }]);
      }
    }
    setSelectedDeclarations(prev => prev.includes(targetId!) ? prev : [...prev, targetId!]);
    setManuallySelectedDeclarations(prev => {
      const next = new Set(prev);
      next.add(targetId!);
      return next;
    });
    setManuallyUnselectedDeclarations(prev => {
      const next = new Set(prev);
      next.delete(targetId!);
      return next;
    });
    setNewDeclarationInput('');
    setShowCustomDeclInput(false);
    if (overrideText !== undefined) {
      setDeclarationSearchQuery('');
    }
  };


  const [showDeclarationsSection, setShowDeclarationsSection] = useState(false);
  const [isDeclarationAiLoading, setIsDeclarationAiLoading] = useState(false);
  const [declarationAiSuggestions, setDeclarationAiSuggestions] = useState<Record<string, string>>({});
  const [productDescription, setProductDescription] = useState<string>('');
  const [servingProductDescription, setServingProductDescription] = useState<string>('');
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
  const [manuallyUnselectedDeclarations, setManuallyUnselectedDeclarations] = useState<Set<string>>(new Set());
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

  const activeWorkspaceAllergens = useMemo(() => {
    if (!activeWsId || activeWsId === 'none') {
      return [];
    }
    const saved = localStorage.getItem('saas_workspaces');
    let rawIds: string[] = [];
    if (saved) {
      try {
        const list = JSON.parse(saved);
        const ws = list.find((w: any) => w.id === activeWsId);
        if (ws && ws.riskSources) {
          rawIds = ws.riskSources.flatMap((rs: any) => rs.allergenIds || []);
        }
      } catch { rawIds = []; }
    } else {
      rawIds = activeWsId === 'ws-1' ? ['7', '8', '6'] : activeWsId === 'ws-2' ? ['11'] : [];
    }
    return expandWorkspaceAllergenIds(rawIds);
  }, [activeWsId, workspaceStorageVersion]);

  useEffect(() => {
    if (activeWsId !== 'none' && activeWorkspaceAllergens.length > 0) {
      setMayContainAllergens(prev => {
        const needed = activeWorkspaceAllergens.filter(
          id => !containsAllergens.includes(id) && !userRemovedMayContain.has(id)
        );
        if (needed.length === 0) return prev;
        const combined = Array.from(new Set([...prev, ...needed]));
        if (JSON.stringify(combined) === JSON.stringify(prev)) return prev;
        return combined;
      });
      setManuallySelectedAllergens(prev => {
        const next = new Set(prev);
        activeWorkspaceAllergens.forEach(id => {
          if (!containsAllergens.includes(id) && !userRemovedMayContain.has(id)) {
            next.add(id);
          }
        });
        return next;
      });
      setIsPrintAllergensEnabled(true);
    }
  }, [activeWorkspaceAllergens, activeWsId, containsAllergens, userRemovedMayContain]);

  const handleAddAllergenToRecipe = (
    existingId: string | null,
    nameHe: string,
    targetType: 'contains' | 'mayContain'
  ) => {
    let allergenId = existingId;

    if (!allergenId) {
      const found = expandedAllergens.find(
        a => a.name_he.trim().toLowerCase() === nameHe.trim().toLowerCase()
      );
      if (found) {
        allergenId = found.id!;
      } else {
        const isCoconut = nameHe.trim() === 'קוקוס' || nameHe.trim().toLowerCase() === 'coconut';
        allergenId = isCoconut ? 'coconut' : `custom_allergen_${Date.now()}`;
        const newCustom: AllergenMaster = {
          id: allergenId,
          name_he: isCoconut ? 'קוקוס' : nameHe.trim(),
          name_en: isCoconut ? 'Coconut' : nameHe.trim(),
          eu_ref_code: 'Custom',
          is_active: true
        };
        setCustomAllergens(prev => [...prev, newCustom]);
        try {
          setDoc(doc(db, 'allergens_master', allergenId), {
            ...newCustom,
            createdAt: new Date().toISOString()
          });
        } catch (err) {
          console.warn("Could not save custom allergen to Firestore:", err);
        }
      }
    }

    if (targetType === 'contains') {
      setContainsAllergens(prev => prev.includes(allergenId!) ? prev : [...prev, allergenId!]);
      setMayContainAllergens(prev => prev.filter(id => id !== allergenId));
    } else {
      setMayContainAllergens(prev => prev.includes(allergenId!) ? prev : [...prev, allergenId!]);
      setContainsAllergens(prev => prev.filter(id => id !== allergenId));
    }

    setManuallySelectedAllergens(prev => {
      const next = new Set(prev);
      next.add(allergenId!);
      return next;
    });
  };

  const [showNameRules, setShowNameRules] = useState(false);
  const [regulatoryRulesDb, setRegulatoryRulesDb] = useState<Array<{ id: number; standard_number: string; rule_description: string; guideline: string; updated_at?: string }>>([]);

  const fetchRegulatoryRulesFromDb = async (stdOverride?: string) => {
    try {
      const targetStd = stdOverride || activeStd || '1169';
      const res = await authFetch(`/api/regulatory-rules?standard=${encodeURIComponent(targetStd)}`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setRegulatoryRulesDb(data);
          return data;
        }
      }
    } catch (e) {
      console.warn('Could not load regulatory_rules for RecipeBuilder:', e);
    }
    return regulatoryRulesDb;
  };

  useEffect(() => {
    if (isOpen) {
      fetchRegulatoryRulesFromDb(activeStd);
    }
  }, [isOpen, activeStd, showNameRules]);

  const [showPredictionRules, setShowPredictionRules] = useState(false);
  const [showAllergenRules, setShowAllergenRules] = useState(false);
  const [showShelfLifeRules, setShowShelfLifeRules] = useState(false);
  const [showDeclarationRules, setShowDeclarationRules] = useState(false);
  const [showProducerRules, setShowProducerRules] = useState(false);
  const [isProducerAiLoading, setIsProducerAiLoading] = useState(false);
  const [producerAiRecommendation, setProducerAiRecommendation] = useState<string | null>(null);
  const [detailModalEntity, setDetailModalEntity] = useState<EntityDetail | null>(null);

  const [activeStep, setActiveStep] = useState<StepId>('recipe_name');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [navigationMode, setNavigationMode] = useState<'stepped' | 'scroll'>('stepped');
  const [isWheelNavEnabled, setIsWheelNavEnabled] = useState<boolean>(true);
  const [stepToast, setStepToast] = useState<{ step: { id: StepId; num: number; label: string }; dir: 'next' | 'prev' } | null>(null);
  const toastTimerRef = useRef<NodeJS.Timeout | null>(null);

  const handleNavigationModeChange = (mode: 'stepped' | 'scroll') => {
    setNavigationMode(mode);
    try {
      localStorage.setItem('recipe_builder_nav_mode', mode);
    } catch (e) {}
    if (mode === 'scroll') {
      setTimeout(() => {
        scrollToSection(activeStep);
      }, 50);
    } else {
      if (mainContentScrollRef.current) {
        mainContentScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  const showStepToast = (step: { id: StepId; num: number; label: string }, dir: 'next' | 'prev') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setStepToast({ step, dir });
    toastTimerRef.current = setTimeout(() => {
      setStepToast(null);
    }, 1300);
  };

  const currentStepIndex = useMemo(() => {
    return RECIPE_BUILDER_STEPS.findIndex(s => s.id === activeStep);
  }, [activeStep]);

  const prevStep = currentStepIndex > 0 ? RECIPE_BUILDER_STEPS[currentStepIndex - 1] : null;
  const nextStep = currentStepIndex < RECIPE_BUILDER_STEPS.length - 1 ? RECIPE_BUILDER_STEPS[currentStepIndex + 1] : null;

  const goToNextStep = () => {
    const idx = RECIPE_BUILDER_STEPS.findIndex(s => s.id === activeStep);
    if (idx < RECIPE_BUILDER_STEPS.length - 1) {
      const next = RECIPE_BUILDER_STEPS[idx + 1];
      handleStepClick(next.id);
    }
  };

  const goToPrevStep = () => {
    const idx = RECIPE_BUILDER_STEPS.findIndex(s => s.id === activeStep);
    if (idx > 0) {
      const prev = RECIPE_BUILDER_STEPS[idx - 1];
      handleStepClick(prev.id);
    }
  };

  const getStepStatus = (stepId: StepId): 'completed' | 'pending' => {
    const hasIngredients = Boolean(selectedIngredients && selectedIngredients.length > 0);

    switch (stepId) {
      case 'recipe_name':
        return name && name.trim().length > 0 ? 'completed' : 'pending';
      case 'ingredients':
        return hasIngredients ? 'completed' : 'pending';
      case 'serving_dilution':
        return hasIngredients && ((servingSizes && servingSizes.length > 0) || netWeight !== undefined || servingNetWeight !== undefined)
          ? 'completed'
          : 'pending';
      case 'allergens': {
        const hasSelectedAllergen = Boolean(
          (containsAllergens && containsAllergens.length > 0) ||
          (mayContainAllergens && mayContainAllergens.length > 0) ||
          (manuallySelectedAllergens && manuallySelectedAllergens.size > 0)
        );
        return hasIngredients && hasSelectedAllergen ? 'completed' : 'pending';
      }
      case 'declarations':
        return (selectedDeclarations && selectedDeclarations.length > 0) || 
               (manuallySelectedDeclarations && manuallySelectedDeclarations.size > 0) 
               ? 'completed' : 'pending';
      case 'shelf_life':
        return useByDays !== undefined || bestBeforeDays !== undefined || shelfLifeAfterOpeningDays !== undefined ? 'completed' : 'pending';
      case 'producer':
        return hasIngredients && recipeEntities && recipeEntities.length > 0 ? 'completed' : 'pending';
      case 'kosher':
        return Boolean(
          kosherType !== null ||
          (kosherCertifications && kosherCertifications.length > 0) ||
          (kosherCertification && kosherCertification.trim().length > 0) ||
          (selectedKosherTemp && selectedKosherTemp !== '__custom__' && selectedKosherTemp.trim().length > 0)
        ) ? 'completed' : 'pending';
      case 'label_design':
        return hasIngredients ? 'completed' : 'pending';
      case 'audit_report': {
        const priorSteps: StepId[] = [
          'recipe_name',
          'ingredients',
          'serving_dilution',
          'allergens',
          'declarations',
          'shelf_life',
          'label_design'
        ];
        return priorSteps.every(id => getStepStatus(id) === 'completed') ? 'completed' : 'pending';
      }
      default:
        return 'pending';
    }
  };

  const isProgrammaticScrollRef = useRef(false);
  const scrollTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const STEP_ELEMENT_IDS: Record<StepId, string> = {
    recipe_name: 'recipe-name-section-container',
    ingredients: 'ingredients-section-container',
    serving_dilution: 'output-section',
    allergens: 'allergens-section',
    declarations: 'declarations-section',
    shelf_life: 'shelf-life-section',
    producer: 'entities-section',
    kosher: 'kosher-section',
    label_design: 'preview-section',
    audit_report: 'audit-report-section'
  };

  const handleStepClick = (stepId: StepId) => {
    const resolvedStepId: StepId = (stepId === 'producer' || stepId === 'kosher') ? 'recipe_name' : stepId;
    setActiveStep(resolvedStepId);
    if (resolvedStepId === 'allergens') {
      setShowAllergensSection(true);
    } else if (resolvedStepId === 'declarations') {
      setShowDeclarationsSection(true);
    }

    const stepObj = RECIPE_BUILDER_STEPS.find(s => s.id === resolvedStepId) || { id: resolvedStepId, num: 1, label: '' };
    showStepToast(stepObj, 'next');

    if (navigationMode === 'stepped') {
      if (stepId === 'producer' || stepId === 'kosher') {
        const targetId = stepId === 'producer' ? 'entities-section' : 'kosher-section';
        setTimeout(() => {
          const el = document.getElementById(targetId);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
      } else if (mainContentScrollRef.current) {
        mainContentScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      }
      if (resolvedStepId === 'audit_report') {
        setTimeout(() => {
          const auditEl = document.getElementById('audit-report-section');
          if (auditEl) auditEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 120);
      }
    } else {
      scrollToSection(stepId);
    }
  };

  const scrollToSection = (sectionId: StepId) => {
    const resolvedStepId: StepId = (sectionId === 'producer' || sectionId === 'kosher') ? 'recipe_name' : sectionId;
    setActiveStep(resolvedStepId);
    if (resolvedStepId === 'allergens') {
      setShowAllergensSection(true);
    } else if (resolvedStepId === 'declarations') {
      setShowDeclarationsSection(true);
    }

    if (navigationMode === 'stepped') {
      if (sectionId === 'producer' || sectionId === 'kosher') {
        const targetId = sectionId === 'producer' ? 'entities-section' : 'kosher-section';
        setTimeout(() => {
          const el = document.getElementById(targetId);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
      } else if (mainContentScrollRef.current) {
        mainContentScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      }
      if (resolvedStepId === 'audit_report') {
        setTimeout(() => {
          const auditEl = document.getElementById('audit-report-section');
          if (auditEl) auditEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 120);
      }
      return;
    }

    isProgrammaticScrollRef.current = true;
    if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
    scrollTimeoutRef.current = setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, 850);

    const elId = STEP_ELEMENT_IDS[sectionId];
    if (elId) {
      const element = document.getElementById(elId);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }

    if (resolvedStepId === 'audit_report') {
      setTimeout(() => {
        const auditEl = document.getElementById('audit-report-section');
        if (auditEl) auditEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    }

    // Auto-scroll the step button in the sidebar into view
    setTimeout(() => {
      const btn = document.getElementById(`step-btn-${resolvedStepId}`);
      if (btn) {
        btn.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }, 50);
  };

  const activeStepRef = useRef(activeStep);
  useEffect(() => {
    activeStepRef.current = activeStep;
  }, [activeStep]);

  const handleScroll = () => {
    if (navigationMode === 'stepped') return;
    if (isProgrammaticScrollRef.current) return;
    const container = mainContentScrollRef.current;
    if (!container) return;

    const containerRect = container.getBoundingClientRect();
    const probeY = containerRect.top + 160;

    let matchedStep: StepId = 'recipe_name';
    for (const step of RECIPE_BUILDER_STEPS) {
      const elId = STEP_ELEMENT_IDS[step.id];
      const el = elId ? document.getElementById(elId) : null;
      if (el) {
        const rect = el.getBoundingClientRect();
        if (rect.top <= probeY) {
          matchedStep = step.id;
        }
      }
    }

    if (matchedStep && matchedStep !== activeStepRef.current) {
      setActiveStep(matchedStep);
      const btn = document.getElementById(`step-btn-${matchedStep}`);
      if (btn) {
        btn.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  };

  const handleFocusSection = (sectionKey: string) => {
    let targetId = '';
    let targetStep: StepId | null = null;
    if (sectionKey === "ingredients") {
      targetId = "ingredients-section-container";
      targetStep = "ingredients";
    } else if (sectionKey === "allergens") {
      setShowAllergensSection(true);
      targetId = "allergens-section";
      targetStep = "allergens";
    } else if (sectionKey === "declarations") {
      setShowDeclarationsSection(true);
      targetId = "declarations-section";
      targetStep = "declarations";
    } else if (sectionKey === "kosher") {
      targetId = "kosher-section";
      targetStep = "recipe_name";
    } else if (sectionKey === "entities" || sectionKey === "producer") {
      targetId = "entities-section";
      targetStep = "recipe_name";
    } else if (sectionKey === "audit_report") {
      targetId = "audit-report-section";
      targetStep = "audit_report";
    }

    if (targetStep) {
      handleStepClick(targetStep);
    }

    if (targetId && (navigationMode === 'scroll' || targetId === 'kosher-section' || targetId === 'entities-section')) {
      setTimeout(() => {
        const element = document.getElementById(targetId);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' });
          element.classList.add('ring-4', 'ring-emerald-500/30', 'transition-all', 'duration-500');
          setTimeout(() => {
            element.classList.remove('ring-4', 'ring-emerald-500/30');
          }, 2000);
        }
      }, 100);
    }
  };

  const syncRecipeToFoodItem = async (recipeId: string, recipe: Recipe): Promise<string> => {
    try {
      const foodsRef = collection(db, 'foods');
      const existingSyncedFood =
        (recipe.linkedFoodId ? foods.find(f => f.id === recipe.linkedFoodId) : undefined) ||
        foods.find(f => f.recipeId === recipeId);
      
      const getFinalLabelNutrients = (r: Recipe): Record<string, number> => {
        const map: Record<string, number> = {};
        const netW = r.netWeight;
        const totalW = r.totalWeight;
        const defaultFactor = 100 / (netW || totalW || 1);
        const nutSummary = r.nutrientsSummary || {};
        const useLabVals = r.labelConfig?.useLabValues || {};
        const labVals = r.labelConfig?.labValues || {};
        const calorieCalcMethod = r.labelConfig?.calorieCalculationMethod || 'formulated';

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

      const subIngredients: SubIngredient[] = recipe.ingredients.filter(ing => !ing.isReplaced && ing.showOnLabel !== false).map(ing => mapSubIngredientSafely({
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
        group: recipe.group || initialRecipe?.group || 'יזמים',
        groupId: recipe.groupId || initialRecipe?.groupId || 'group-entrepreneurs',
        isPublic: false
      };

      const cleanedFoodData = cleanFirestoreData(foodData);

      if (existingSyncedFood?.id) {
        const docId = existingSyncedFood.id;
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
      const ingredientsList = selectedIngredients.filter(ing => !ing.isReplaced && ing.showOnLabel !== false).map(ing => ing.nameHe);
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
      notify.error(friendlyError);
    } finally {
      setIsServingAiLoading(false);
    }
  };

  const handleShelfLifeAiRecommend = async () => {
    setIsShelfLifeAiRecommending(true);
    try {
      const ingredientsList = selectedIngredients.filter(ing => !ing.isReplaced && ing.showOnLabel !== false).map(ing => ing.nameHe);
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
      notify.error(friendlyError);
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
      const dec = allDeclarations.find(d => d.id === id);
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
          const dec = allDeclarations.find(d => d.id === id);
          const textToTest = dec ? dec.text : id;
          return !shelfLifeKeywords.some(kw => textToTest.includes(kw));
        });

        // 2. Add only the AI recommended declarations (mapped to their master IDs)
        if (shelfLifeAiRecommendation.recommended_declarations) {
          shelfLifeAiRecommendation.recommended_declarations.forEach(recText => {
            const matchingMaster = allDeclarations.find(d => d.text === recText);
            const idToAdd = matchingMaster ? matchingMaster.id : recText;
            
            if (!matchingMaster) {
              setCustomDeclarations(cPrev => cPrev.some(c => c.id === recText) ? cPrev : [...cPrev, { id: recText, text: recText, category: 'custom' }]);
            }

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

    selectedIngredients.filter(ing => !ing.isReplaced && ing.showOnLabel !== false).forEach(ing => {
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
    const baseIds = ['water_g', 'energy_kcal', 'protein_g', 'fat_g'];

    if (!isTableColumnsExpanded) {
      return baseIds
        .map(id => ALL_NUTRIENTS.find(n => n.id === id))
        .filter((n): n is (typeof ALL_NUTRIENTS)[number] => Boolean(n));
    }

    const mandatoryIds = [
      'water_g',
      'energy_kcal',
      'protein_g',
      'fat_g',
      'saturated_fat_g',
      'trans_fat_g',
      'cholesterol_mg',
      'carbs_g',
      'sugars_g',
      'sodium_mg'
    ];

    // 1. Get the mandatory nutrients in exact display order (continuing after fat_g)
    const mandatoryNutrients = mandatoryIds
      .map(id => ALL_NUTRIENTS.find(n => n.id === id))
      .filter((n): n is (typeof ALL_NUTRIENTS)[number] => Boolean(n));

    // 2. Get the active optional nutrients from ALL_NUTRIENTS
    const optionalNutrients = ALL_NUTRIENTS.filter(
      n => !mandatoryIds.includes(n.id) && activeOptionalNutrientIds.includes(n.id)
    );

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
  const [customKosherInput, setCustomKosherInput] = useState<string>('');
  const [customKosherOptions, setCustomKosherOptions] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('saas_custom_kosher_options');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });

  useEffect(() => {
    const loadCustomKosher = () => {
      try {
        const saved = localStorage.getItem('saas_custom_kosher_options');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            setCustomKosherOptions(parsed);
            return;
          }
        }
      } catch {}
    };
    loadCustomKosher();
    window.addEventListener('storage', loadCustomKosher);
    return () => window.removeEventListener('storage', loadCustomKosher);
  }, [isOpen]);

  const handleAddCustomKosher = (textOverride?: string) => {
    const trimmed = (textOverride !== undefined ? textOverride : customKosherInput).trim();
    if (!trimmed) return;
    if (!kosherCertifications.includes(trimmed)) {
      setKosherCertifications(prev => [...prev, trimmed]);
    }
    if (!customKosherOptions.includes(trimmed)) {
      const updated = [...customKosherOptions, trimmed];
      setCustomKosherOptions(updated);
      try {
        localStorage.setItem('saas_custom_kosher_options', JSON.stringify(updated));
        window.dispatchEvent(new Event('storage'));
      } catch {}
    }
    setCustomKosherInput('');
    if (selectedKosherTemp === '__custom__') {
      setSelectedKosherTemp('');
    }
  };

  const handleRemoveCustomKosherFromSavedList = (optToRemove: string) => {
    const updated = customKosherOptions.filter(o => o !== optToRemove);
    setCustomKosherOptions(updated);
    try {
      localStorage.setItem('saas_custom_kosher_options', JSON.stringify(updated));
      window.dispatchEvent(new Event('storage'));
    } catch {}
  };
  const [sku, setSku] = useState<string>('');
  const [companyName, setCompanyName] = useState<string>(initialRecipe?.companyName || (initialRecipe as any)?.company_name || '');
  const [labelNotes, setLabelNotes] = useState<string>(initialRecipe?.labelNotes ?? (initialRecipe?.labelConfig as any)?.labelNotes ?? '');
  const [availableCompanyNames, setAvailableCompanyNames] = useState<string[]>(() => {
    try {
      const namesSet = new Set<string>();
      const saved = localStorage.getItem('saas_company_names');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) parsed.forEach(n => { if (typeof n === 'string' && n.trim()) namesSet.add(n.trim()); });
      }
      const savedBiz = localStorage.getItem('saas_businesses');
      if (savedBiz) {
        const parsed = JSON.parse(savedBiz);
        if (Array.isArray(parsed)) parsed.forEach((b: any) => { if (b?.name && typeof b.name === 'string') namesSet.add(b.name.trim()); });
      }
      return Array.from(namesSet);
    } catch {}
    return [];
  });

  useEffect(() => {
    const loadCompanies = () => {
      try {
        const namesSet = new Set<string>();
        const saved = localStorage.getItem('saas_company_names');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) parsed.forEach(n => { if (typeof n === 'string' && n.trim()) namesSet.add(n.trim()); });
        }
        const savedBiz = localStorage.getItem('saas_businesses');
        if (savedBiz) {
          const parsed = JSON.parse(savedBiz);
          if (Array.isArray(parsed)) parsed.forEach((b: any) => { if (b?.name && typeof b.name === 'string') namesSet.add(b.name.trim()); });
        }
        setAvailableCompanyNames(Array.from(namesSet));
      } catch {
        setAvailableCompanyNames([]);
      }
    };
    loadCompanies();
    window.addEventListener('storage', loadCompanies);
    return () => window.removeEventListener('storage', loadCompanies);
  }, [isOpen]);
  const [packagingWeightGrams, setPackagingWeightGrams] = useState<number | undefined>(undefined);
  const [recipeEntities, setRecipeEntities] = useState<EntityDetail[]>([]);
  const [newEntity, setNewEntity] = useState<Partial<EntityDetail>>({ type: 'manufacturer', name: '', address: '' });
  const [showSettingsEntityModal, setShowSettingsEntityModal] = useState(false);
  const [settingsSelectedType, setSettingsSelectedType] = useState<EntityDetail['type']>('manufacturer');
  const [selectedEntityBusinessId, setSelectedEntityBusinessId] = useState<string>('');
  const [includePhoneInSettingsAddress, setIncludePhoneInSettingsAddress] = useState(true);
  const [useByDays, setUseByDays] = useState<number | undefined>(undefined);
  const [shelfLifeAfterOpeningDays, setShelfLifeAfterOpeningDays] = useState<number | undefined>(undefined);
  const [calorieCalculationMethod, setCalorieCalculationMethod] = useState<'formulated' | 'lab'>('formulated');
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
    reason?: string;
    ingredientChecks?: {
      ingredientName: string;
      isMentionedInFoodName: boolean;
      isQidRequired: boolean;
      isQidMarked: boolean;
      percentage?: string;
      status: 'compliant' | 'missing_qid' | 'not_in_recipe' | 'warning';
      note?: string;
    }[];
    ingredientNamingIssues?: string[];
  } | null>(null);
  const [complianceError, setComplianceError] = useState<string | null>(null);

  // Handler for applying recipe data extracted from uploaded documents or pasted text
  const handleApplyImportedRecipe = async (importedData: any) => {
    markUserModified();
    setDevelopmentStatus(importedData.status || 'draft');
    if (importedData.name) setName(importedData.name);
    if (importedData.foodName) setFoodName(importedData.foodName);
    if (importedData.sku) setSku(importedData.sku);
    if (importedData.companyName || importedData.company_name) setCompanyName(importedData.companyName || importedData.company_name);
    if (importedData.totalWeight) setTotalWeight(importedData.totalWeight);
    if (importedData.packageNetWeight !== undefined) setPackageNetWeight(importedData.packageNetWeight);
    if (importedData.packageNetWeightUnit) setPackageNetWeightUnit(importedData.packageNetWeightUnit);
    
    if (Array.isArray(importedData.ingredients) && importedData.ingredients.length > 0) {
      const sortedIngredients = [...importedData.ingredients].sort(
        (a, b) => (Number(b.weight) || 0) - (Number(a.weight) || 0)
      );
      setSelectedIngredients(sortedIngredients);
    }
    
    if (Array.isArray(importedData.containsAllergens)) {
      setContainsAllergens(importedData.containsAllergens);
    }
    if (Array.isArray(importedData.mayContainAllergens)) {
      setMayContainAllergens(importedData.mayContainAllergens);
    }
    if (importedData.allergenExplanations) {
      setAllergenExplanations(importedData.allergenExplanations);
    }
    if (Array.isArray(importedData.selectedDeclarations)) {
      setSelectedDeclarations(importedData.selectedDeclarations);
    }
    if (importedData.kosherType) {
      setKosherType(importedData.kosherType);
    }
    if (Array.isArray(importedData.kosherCertifications) && importedData.kosherCertifications.length > 0) {
      setKosherCertifications(importedData.kosherCertifications);
    } else if (importedData.kosherCertification) {
      setKosherCertifications([importedData.kosherCertification]);
    }

    setActiveStep('recipe_name');
    notify.success('המתכון נבנה בהצלחה במנהל המתכונים בסטטוס טיוטה!');

    if (importedData.autoSave) {
      pendingAutoSaveDraftRef.current = true;
    }
  };

  useEffect(() => {
    if (pendingAutoSaveDraftRef.current && name.trim() && selectedIngredients.length > 0) {
      pendingAutoSaveDraftRef.current = false;
      handleSave();
    }
  }, [name, selectedIngredients, developmentStatus]);

  const complianceCacheRef = useRef<Map<string, any>>(new Map());

  // Helper to build a stable cache key for name compliance check (invalidates automatically when Maintenance rules change)
  const getComplianceCacheKey = (
    recipeName: string,
    ingredients: RecipeIngredient[],
    std: string,
    weight?: number,
    rulesList?: Array<{ id: number; updated_at?: string; rule_description?: string }>
  ) => {
    const cleanName = recipeName.trim().toLowerCase();
    const sortedIngs = (ingredients || [])
      .filter(i => !i.isReplaced && !i.isServingScenario && i.showOnLabel !== false)
      .map(i => `${(i.nameHe || '').trim().toLowerCase()}:${Math.round(i.weight || 0)}`)
      .sort()
      .join('|');
    const roundedWeight = Math.round(weight || 0);
    const activeRules = rulesList || regulatoryRulesDb;
    const rulesSig = (activeRules || [])
      .map(r => `${r.id}:${r.updated_at || ''}:${(r.rule_description || '').slice(0, 12)}`)
      .join('|');
    return `${std}:::${cleanName}:::${roundedWeight}:::${sortedIngs}:::${rulesSig}`;
  };

  // Load compliance cache from sessionStorage on mount
  useEffect(() => {
    try {
      const stored = JSON.parse(sessionStorage.getItem('food_name_compliance_cache') || '{}');
      Object.entries(stored).forEach(([k, v]) => {
        complianceCacheRef.current.set(k, v);
      });
    } catch {}
  }, []);

  const checkNameCompliance = async (forceRefresh = false) => {
    const targetFoodName = (foodName && foodName.trim()) ? foodName.trim() : '';
    if (!targetFoodName) {
      setComplianceError('אנא הזן שם מתכון לתווית (שם מזון) לפני הבדיקה.');
      return;
    }
    if (selectedIngredients.length === 0) {
      setComplianceError('רשימת הרכיבים ריקה. לא ניתן לבצע בדיקת תאימות.');
      return;
    }

    // Always fetch latest rules from Maintenance table so any added/edited rule under 1169 or 1145 is immediately injected
    const liveRules = await fetchRegulatoryRulesFromDb(activeStd);
    const finalProductWeight = netWeight && netWeight > 0 ? netWeight : totalWeight;
    const cacheKey = getComplianceCacheKey(targetFoodName, selectedIngredients, activeStd, finalProductWeight, liveRules);

    // Consistency check: if there is no change in product name, ingredients, or maintenance rules, return the identical verified result
    if (!forceRefresh && complianceCacheRef.current.has(cacheKey)) {
      const cached = complianceCacheRef.current.get(cacheKey);
      setIsCheckingCompliance(true);
      setComplianceError(null);
      setTimeout(() => {
        const updatedIngredients = autoMarkQidForFeaturedIngredients(selectedIngredients, targetFoodName);
        setSelectedIngredients(updatedIngredients);
        setComplianceResult(cached);
        setIsCheckingCompliance(false);
      }, 250);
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
    const updatedIngredients = autoMarkQidForFeaturedIngredients(selectedIngredients, targetFoodName);
    setSelectedIngredients(updatedIngredients);

    try {
      const finalProductWeight = netWeight && netWeight > 0 ? netWeight : totalWeight;
      const weightType = netWeight && netWeight > 0 ? 'משקל סופי אחרי בישול/עיבוד (נטו)' : 'סה"כ משקל חומרי גלם';
      
      // Calculate detailed ingredients info for AI compliance check
      const ingredientsDetail = updatedIngredients.filter(ing => !ing.isReplaced && !ing.isServingScenario && ing.showOnLabel !== false).map((ing, idx) => {
        const percentage = ((ing.weight / finalProductWeight) * 100).toFixed(1);
        const isFlavor = isFlavoringIngredient(ing);
        const flavorTag = isFlavor ? ' [רכיב טעם/ריח - פטור מ-QUID]' : '';
        const qidStatus = ing.showQidOnLabel 
          ? `[סומן QUID: ${percentage}%]` 
          : (isFlavor ? '[פטור מ-QUID (רכיב טעם)]' : `[לא סומן QUID]`);
        const subList = (ing.subIngredients && ing.subIngredients.length > 0) 
          ? ` (רכיבי משנה: ${ing.subIngredients.map(s => s.nameHe).join(', ')})`
          : '';
        return `${idx + 1}. ${ing.nameHe}${subList} - משקל: ${ing.weight} גרם, אחוז: ${percentage}% ${qidStatus}${flavorTag}`;
      }).join('\n');

      const dynamicRulesBlock = Array.isArray(liveRules) && liveRules.length > 0
        ? `\nטבלת כללים פעילה מתוך תחזוקת המערכת (תקן ${activeStd}) - חובה לאכוף ולבדוק כל כלל מהרשימה הבאה:\n` +
          liveRules.map((r, i) => `${i + 1}. ${r.rule_description}: ${r.guideline}`).join('\n') + '\n'
        : '';
      
      const prompt = `
אתה בודק רגולטורי מומחה ומדויק לתוויות מזון על פי ${activeStd === '1169' ? 'תקן ישראלי ת"י 1169 (בהתאמה לתקנה אירופית EU 1169/2011)' : 'תקן ישראלי ת"י 1145 (סימון מזון ארוז מראש) והנחיות משרד הבריאות וחוק הגנת הצרכן'}.
עליך לבדוק את שם המזון וכן לבדוק את רשימת הרכיבים לפי כללי הרגולציה המחייבים וטבלת הכללים שבתחזוקה.

שם המזון לבדיקה (שם לתווית לפי התקן): "${targetFoodName}"
${name && name.trim() !== targetFoodName.trim() ? `שם מסחרי של המתכון: "${name.trim()}"\n` : ''}
רשימת הרכיבים במתכון (${weightType}: ${finalProductWeight} גרם):
${ingredientsDetail}
${dynamicRulesBlock}
כללי הבדיקה המחייבים לשם המזון ולרשימת הרכיבים:
1. כלל סימון כמותי של רכיבים (QUID - Quantitative Ingredient Declaration - סעיף 8.2 בת"י 1145 / תקנה 1169):
   - במקרה ששם המזון כולל את שמו של אחד הרכיבים במתכון (או נגזרת שלו, כגון: "עוגת שוקולד" כוללת שוקולד/שוקולד מריר, "יוגורט תות" כולל תות, "רוטב עגבניות עם שום" כולל עגבניות ושום, "עוגת תפוחים" כוללת תפוח, "חטיף בוטנים" כולל בוטנים), חובה לסמן את ה-QUID (אחוז כמותי מדויק) של אותו רכיב ברשימת הרכיבים!
   - בדוק עבור כל רכיב הנזכר בשם המזון: האם הוא סומן ל-QUID ברשימת הרכיבים ([סומן QUID: X%]). אם רכיב מוזכר בשם אך מופיע כ-[לא סומן QUID], סמן אותו עם סטטוס missing_qid וציין זאת כליקוי מחייב לתיקון.
   - פטור מלא לרכיבי טעם וחומרי טעם וריח (Flavorings): במקרה של רכיב שהוא טעמים, חומרי טעם וריח, או תמציות טעם (כגון: "חומרי טעם וריח", "חומר טעם", "תמצית וניל", "תמצית טעם", "טעמים", "חומרי טעם", "flavoring", או כל רכיב המסומן כ-[פטור מ-QUID (רכיב טעם)]) - אין צורך לציין QUID! רכיבי טעם פטורים לחלוטין מחובת סימון כמותי (סעיף 8.2.2 בת"י 1145 ונספח VIII בתקנה 1169). אסור לקבוע missing_qid או לדרוש QUID עבור רכיב טעם/ריח בשום מקרה (עבור רכיב כזה: isQidRequired: false, status: 'compliant').
   - אם רכיב נזכר בשם המזון אך אינו קיים כלל ברשימת הרכיבים (או קיים רק כחומרי טעם וריח/תמצית בלבד): חל איסור לקרוא למוצר בשם הרכיב או "עם [רכיב]", ויש לתקן את שם המזון ל-"בטעם [רכיב]" (למשל: "עוגה בטעם תות"). במקרה של שימוש במילה "בטעם...", חומרי הטעם והריח פטורים מסימון QUID.

2. כלל 'עם' מול 'בטעם':
   - שימוש במילה "עם [רכיב]" (לדוגמה: "עוגה עם שוקולד", "ופל עם אגוזים") מחייב הימצאות ממשית של הרכיב ברשימת הרכיבים בכמות משמעותית ולא רק כחומר טעם.
   - אם משתמשים רק בתמצית או חומר טעם וריח ללא רכיב אמיתי - חובה להשתמש ב"בטעם".

3. כלל איסור אחוזים (%) בתוך שם המזון עצמו:
   - חל איסור לציין סימון אחוזים (%), סוגריים עם אחוזים או מספר עם % בתוך שם המזון עצמו (לדוגמה: אסור "עוגת שוקולד 20%"). אחוזי ה-QUID יצוינו אך ורק ברשימת הרכיבים.

4. כלל תקינות שמות הרכיבים לפי התקן (סעיף 8.1 בת"י 1145 / תקן 1169):
   - רכיבי המתכון ברשימה חייבים להיות נקובים בשמם המקובל והתקני בעברית (למשל: "קמח חיטה" ולא "קמח", "שמן סויה" ולא "שמן", שמות רשמיים ולא סלנג או שמות מותגים מסחריים).
   - רכיב מורכב (כגון שוקולד, ריבה, מרגרינה) חייב לכלול בסוגריים את פירוט תת-רכיביו.

5. כלל סדר יורד של הרכיבים לפי משקל (סעיף 8.1.2 בת"י 1145 / תקן 1169):
   - רשימת הרכיבים חייבת להיות ערוכה בסדר כמותי יורד לפי משקלם בעת הכנת המזון. רכיב הנזכר בשם המוצר לא יהיה בכמות אפסית או זניחה ומטעה.

6. כלל פטור לרכיב בודד ומניעת הטעיה:
   - מוצר המורכב מ-100% רכיב יחיד (כגון: 100% שמן זית, 100% דבש) פטור מסימון רשימת רכיבים ומ-QUID, ושם המזון תקין לחלוטין.

7. אכיפת כללי טבלת הכללים בתחזוקה:
   - בדוק את שם המוצר והרכיבים גם מול כל אחד מהכללים הנוספים שהוזרקו לעיל מטבלת הכללים בתחזוקה (תקן ${activeStd}). אם כלל כלשהו מופר, ציין זאת ב-issues וב-explanation.

הנחיות לפלט (חובה למלא במדויק):
- ב-isValid: קבע true אם שם המזון תקין וכל הרכיבים המוזכרים בשם המזון מסומנים ל-QUID ואין ליקויים ברכיבים. אם יש ליקוי בשם, חסר סימון QUID לרכיב מוזכר, או רכיב בשם שאינו קיים במתכון - קבע false.
- ב-ingredientChecks: עבור כל רכיב במתכון שנזכר בשם המזון (או רכיב מרכזי), ציין:
  * ingredientName: שם הרכיב
  * isMentionedInFoodName: האם מוזכר בשם המזון
  * isQidRequired: האם נדרש סימון QUID
  * isQidMarked: האם סומן בפועל ל-QUID במתכון
  * percentage: אחוז הרכיב
  * status: 'compliant' (תקין ומסומן), 'missing_qid' (נזכר בשם אך חסר סימון QUID), 'not_in_recipe' (מוזכר בשם אך חסר במתכון), 'warning' (אזהרה)
  * note: הערה קצרה
- ב-issues: פירוט כל הליקויים שנמצאו בשם המזון או ברכיבים לפי הכללים.
- ב-recommendations: המלצות מעשיות לתיקון.
- ב-correctedName: אם שם המזון דורש תיקון (למשל הוספת "בטעם" או הסרת %), הצע שם תקין. אם השם תקין ורק נדרש סימון QUID ברכיבים, החזר מחרוזת ריקה.
- ב-reason ו-explanation: הסבר תמציתי ומנומק של תוצאות הבדיקה.
`;

      const responseSchema = {
        type: "OBJECT",
        properties: {
          isValid: { 
            type: "BOOLEAN", 
            description: "האם שם המזון והרכיבים עומדים בכללי הרגולציה וה-QUID (true) או שיש ליקויים (false)" 
          },
          reason: { 
            type: "STRING", 
            description: "סיכום ממצאי הבדיקה של שם המזון והרכיבים" 
          },
          issues: {
            type: "ARRAY",
            items: { type: "STRING" },
            description: "רשימת ליקויים שנמצאו בשם המזון או ברכיבים (כולל דרישות QUID ושמות רכיבים)"
          },
          recommendations: {
            type: "ARRAY",
            items: { type: "STRING" },
            description: "המלצות פעולה לתיקון שם המזון או סימוני הרכיבים"
          },
          correctedName: { 
            type: "STRING", 
            description: "הצעה לשם מזון מתוקן ותקני במידת הצורך" 
          },
          explanation: { 
            type: "STRING", 
            description: "נימוק רגולטורי מפורט מתוך הכללים" 
          },
          ingredientChecks: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                ingredientName: { type: "STRING", description: "שם הרכיב בעברית" },
                isMentionedInFoodName: { type: "BOOLEAN", description: "האם הרכיב מוזכר בשם המזון" },
                isQidRequired: { type: "BOOLEAN", description: "האם חלה חובת סימון כמותי QUID לפי הכללים" },
                isQidMarked: { type: "BOOLEAN", description: "האם הרכיב מסומן בפועל ל-QUID במתכון" },
                percentage: { type: "STRING", description: "אחוז הרכיב במתכון" },
                status: { 
                  type: "STRING", 
                  enum: ["compliant", "missing_qid", "not_in_recipe", "warning"],
                  description: "סטטוס התאימות של הרכיב" 
                },
                note: { type: "STRING", description: "הערת רגולציה עבור הרכיב" }
              },
              required: ["ingredientName", "isMentionedInFoodName", "isQidRequired", "isQidMarked", "status"]
            },
            description: "תוצאות בדיקת הרכיבים וסימון ה-QUID"
          },
          ingredientNamingIssues: {
            type: "ARRAY",
            items: { type: "STRING" },
            description: "הערות על שמות רכיבים שאינם תקניים לפי התקן (אם יש)"
          }
        },
        required: ["isValid", "reason", "issues", "recommendations", "correctedName", "explanation"]
      };

      const result = await callAiAnalyze(prompt, { 
        responseSchema, 
        recipeName: targetFoodName,
        temperature: 0,
        seed: 42
      });
      const data = extractJsonData(result.text);
      if (data) {
        // Enforce flavoring exemption across AI results: flavorings NEVER require QUID
        if (data.ingredientChecks && Array.isArray(data.ingredientChecks)) {
          data.ingredientChecks = data.ingredientChecks.map((c: any) => {
            if (isFlavoringIngredient(c.ingredientName)) {
              return {
                ...c,
                isQidRequired: false,
                status: 'compliant' as const,
                note: c.note ? `${c.note} (פטור מ-QUID בהיותו רכיב טעם)` : 'רכיב טעם פטור מחובת סימון כמותי (QUID)'
              };
            }
            return c;
          });
        }
        if (data.issues && Array.isArray(data.issues)) {
          data.issues = data.issues.filter((iss: string) => {
            const mentionsFlavor = isFlavoringIngredient(iss) || iss.includes('טעם וריח') || iss.includes('חומרי טעם') || iss.includes('תמצית טעם') || iss.includes('תמציות');
            const mentionsQid = iss.toLowerCase().includes('qid') || iss.includes('סימון כמותי') || iss.includes('אחוז');
            return !(mentionsFlavor && mentionsQid);
          });
        }

        // Automatically sync QUID for any non-flavoring ingredient that is mentioned in the food name
        setSelectedIngredients(prev => {
          let hasChange = false;
          const synced = prev.map(ing => {
            if (isFlavoringIngredient(ing)) {
              // Flavorings are strictly exempt from QUID
              return ing;
            }
            if (ing.qidManualOverride) {
              return ing;
            }
            const mentionedInAi = data.ingredientChecks?.some(
              (c: any) => !isFlavoringIngredient(c.ingredientName) && (c.ingredientName === ing.nameHe || ing.nameHe.includes(c.ingredientName) || c.ingredientName.includes(ing.nameHe)) && (c.isMentionedInFoodName || c.isQidRequired)
            );
            const isMatch = mentionedInAi || isIngredientInProductName(ing.nameHe, targetFoodName);
            if (isMatch && !ing.showQidOnLabel) {
              hasChange = true;
              return { ...ing, showQidOnLabel: true };
            }
            return ing;
          });
          return hasChange ? synced : prev;
        });

        if (data.isValid) {
          data.reason = '';
          data.correctedName = '';
          data.explanation = '';
          data.issues = [];
        } else if (data.correctedName && data.correctedName.trim() === targetFoodName.trim()) {
          data.correctedName = '';
        }

        // If the only issue was missing QUID and we just marked it, mark data as compliant!
        if (!data.isValid && data.ingredientChecks && data.ingredientChecks.length > 0) {
          const onlyQidIssue = (data.issues || []).every((iss: string) => 
            iss.toLowerCase().includes('qid') || iss.includes('סימון כמותי') || iss.includes('אחוז')
          );
          const nameLooksValid = !data.correctedName || data.correctedName.trim() === '' || data.correctedName.trim() === targetFoodName.trim();
          if (onlyQidIssue && nameLooksValid) {
            data.ingredientChecks = data.ingredientChecks.map((c: any) => ({
              ...c,
              isQidMarked: true,
              status: 'compliant'
            }));
            data.isValid = true;
            data.reason = 'שם המזון עומד בדרישות, וכל הרכיבים המוזכרים בו סומנו כנדרש ל-QUID.';
            data.issues = [];
          }
        }

        complianceCacheRef.current.set(cacheKey, data);
        try {
          const stored = JSON.parse(sessionStorage.getItem('food_name_compliance_cache') || '{}');
          stored[cacheKey] = data;
          sessionStorage.setItem('food_name_compliance_cache', JSON.stringify(stored));
        } catch {}
      }
      setComplianceResult(data);
    } catch (err) {
      console.error('Compliance check failed:', err);
      const friendlyError = formatAiError(err);
      setComplianceError(friendlyError);
      notify.error(friendlyError);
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
    const recipeGroupId = initialRecipe.groupId || 'group-entrepreneurs';
    const recipeGroup = initialRecipe.group || 'יזמים';
    const buckets = new Map<string, Map<string, LabelVersion>>();

    const getTimeMs = (v: any) => {
      if (!v?.createdAt) return 0;
      if (typeof v.createdAt?.toMillis === 'function') return v.createdAt.toMillis();
      if (typeof v.createdAt?.seconds === 'number') return v.createdAt.seconds * 1000;
      const ms = new Date(v.createdAt).getTime();
      return isNaN(ms) ? 0 : ms;
    };

    const mergeAndPublish = () => {
      const merged = new Map<string, LabelVersion>();
      buckets.forEach((bucket) => {
        bucket.forEach((item, key) => {
          if (item.recipeId === initialRecipe.id) {
            merged.set(key, item);
          }
        });
      });
      const sorted = Array.from(merged.values()).sort((a, b) => getTimeMs(b) - getTimeMs(a));
      setLabelVersions(sorted);
      setIsVersionsLoading(false);
    };

    const handleErr = (e: any) => {
      console.error("Error in label versions snapshot:", e);
      const msg = (e?.message || '').toLowerCase();
      if (msg.includes('quota exceeded') || msg.includes('resource-exhausted')) {
        console.warn("Label versions quota exceeded");
      } else {
        handleFirestoreError(e, OperationType.LIST, 'label_versions');
      }
      setIsVersionsLoading(false);
    };

    const subscribeBucket = (bucketKey: string, q: any) => {
      buckets.set(bucketKey, new Map());
      return onSnapshot(q, (snapshot: any) => {
        const nextMap = new Map<string, LabelVersion>();
        snapshot.docs.forEach((docSnap: any) => {
          nextMap.set(docSnap.id, { id: docSnap.id, ...docSnap.data() } as LabelVersion);
        });
        buckets.set(bucketKey, nextMap);
        mergeAndPublish();
      }, handleErr);
    };

    const unsubs = [
      subscribeBucket('groupId', query(collection(db, 'label_versions'), where('groupId', '==', recipeGroupId))),
      subscribeBucket('group', query(collection(db, 'label_versions'), where('group', '==', recipeGroup))),
      ...(userId ? [subscribeBucket('owner', query(collection(db, 'label_versions'), where('userId', '==', userId)))] : [])
    ];

    return () => unsubs.forEach(u => u());
  }, [initialRecipe?.id, initialRecipe?.groupId, initialRecipe?.group, userId, showNutritionLabel, showAllergenLabel]);

  const handleSaveAllergenLabelVersion = async (title: string) => {
    if (!initialRecipe?.id) return;
    try {
      const versionData: any = {
        recipeId: initialRecipe.id,
        title,
        type: 'allergen',
        userId,
        group: initialRecipe.group || 'יזמים',
        groupId: initialRecipe.groupId || 'group-entrepreneurs',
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
        packageNetWeight,
        packageNetWeightUnit,
        config: {
          calorieCalculationMethod,
          packageNetWeight,
          packageNetWeightUnit,
          netWeight,
        },
        userId,
        group: initialRecipe.group || 'יזמים',
        groupId: initialRecipe.groupId || 'group-entrepreneurs',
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
    if ((version as any).packageNetWeight !== undefined) {
      setPackageNetWeight((version as any).packageNetWeight);
    } else if ((version.config as any)?.packageNetWeight !== undefined) {
      setPackageNetWeight((version.config as any).packageNetWeight);
    }
    if ((version as any).packageNetWeightUnit) {
      setPackageNetWeightUnit((version as any).packageNetWeightUnit);
    } else if ((version.config as any)?.packageNetWeightUnit) {
      setPackageNetWeightUnit((version.config as any).packageNetWeightUnit);
    }
    if (version.config) {
      if (version.config.calorieCalculationMethod) setCalorieCalculationMethod(version.config.calorieCalculationMethod === 'lab' ? 'lab' : 'formulated');
      if ((version.config as any).useLabValues) setUseLabValues((version.config as any).useLabValues);
      if ((version.config as any).labValues) setLabValues((version.config as any).labValues);
    }
    if (version.servingSizes && version.servingSizes.length > 0) {
      setCurrentServingInput(version.servingSizes[0]);
    }
  };

  const isIngredientInProductName = (
    ingName: string | string[] | undefined,
    currentName?: string,
    standardName?: string | string[]
  ) => {
    // Flavorings (חומרי טעם וריח / טעמים / תמציות) are exempt from QUID under SI 1145 and EU 1169
    if (isFlavoringIngredient(ingName, standardName)) {
      return false;
    }

    // Determine the product/food names to check against:
    // If currentName is provided, test it; otherwise test both foodName and name.
    const namesToTest: string[] = [];
    if (currentName !== undefined && currentName.trim() !== '') {
      namesToTest.push(currentName.trim());
    } else {
      if (foodName && foodName.trim() !== '') namesToTest.push(foodName.trim());
      if (name && name.trim() !== '') namesToTest.push(name.trim());
    }
    if (namesToTest.length === 0) return false;

    // Normalization functions
    const normalizePunctuation = (str: string) => {
      return str
        .toLowerCase()
        .replace(/["'׳״\-.,+?!;:\/()\[\]]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    };

    // Hebrew descriptive words / stopwords that don't constitute the core ingredient identity
    const STOPWORDS = new Set([
      'טרי', 'טריים', 'טריה', 'טריות',
      'קפוא', 'קפואים', 'קפואה', 'קפואות',
      'יבש', 'יבשים', 'יבשה', 'יבשות',
      'טחון', 'טחונים', 'טחונה', 'טחונות',
      'אבקת', 'אבקה',
      'מגורר', 'מגוררים', 'מגוררת', 'מגוררות',
      'מבושל', 'מבושלים', 'מבושלת', 'מבושלות',
      'קלוי', 'קלויים', 'קלויה', 'קלויות',
      'מיובש', 'מיובשים', 'מיובשת', 'מיובשות',
      'מעובד', 'מעובדים', 'מזוכך', 'מזוככים',
      'איכותי', 'מובחר', 'טהור', 'אמיתי',
      'גולמי', 'גולמית', 'טבעי', 'טבעית'
    ]);

    // Strip Hebrew prefixes (ב, כ, ל, מ, ש, ה, ו, וה, וש, וב, וכ, ול, ומ)
    const stripHebrewPrefixes = (w: string): string => {
      let word = w;
      if (word.length >= 5) {
        if (word.startsWith('וה') || word.startsWith('וש') || word.startsWith('וב') || word.startsWith('ול') || word.startsWith('ומ') || word.startsWith('וכ') || word.startsWith('מה') || word.startsWith('שה')) {
          word = word.slice(2);
        }
      }
      if (word.length >= 4) {
        if (/^[הובכלמש]/.test(word)) {
          word = word.slice(1);
        }
      }
      return word;
    };

    // Strip Hebrew suffixes (ים, ות, י, ת, ה, יות)
    const stripHebrewSuffixes = (w: string): string => {
      let word = w;
      if (word.length >= 5 && word.endsWith('יות')) {
        return word.slice(0, -3);
      }
      if (word.length >= 5 && (word.endsWith('ים') || word.endsWith('ות'))) {
        return word.slice(0, -2);
      }
      if (word.length >= 4 && (word.endsWith('ים') || word.endsWith('ות') || word.endsWith('ית'))) {
        return word.slice(0, -2);
      }
      if (word.length >= 4 && (word.endsWith('י') || word.endsWith('ת') || word.endsWith('ה'))) {
        return word.slice(0, -1);
      }
      return word;
    };

    // Candidate ingredient names to check
    const namesToCheck: string[] = [];
    if (typeof ingName === 'string') namesToCheck.push(ingName);
    else if (Array.isArray(ingName)) namesToCheck.push(...ingName);

    if (typeof standardName === 'string') namesToCheck.push(standardName);
    else if (Array.isArray(standardName)) namesToCheck.push(...standardName);

    const validIngredientNames = namesToCheck.filter(Boolean);
    if (validIngredientNames.length === 0) return false;

    // Check match against a specific testName
    const testOneProductName = (testStr: string) => {
      const normRecipe = normalizePunctuation(testStr);
      if (!normRecipe) return false;

      const recipeRawWords = normRecipe.split(' ').filter(w => w.length > 0 && !STOPWORDS.has(w));
      const recipeStemmedWords = recipeRawWords.map(w => {
        const strippedPrefix = stripHebrewPrefixes(w);
        const stem = stripHebrewSuffixes(strippedPrefix);
        return { original: w, strippedPrefix, stem };
      });

      return validIngredientNames.some(targetName => {
        if (!targetName) return false;
        const normTarget = normalizePunctuation(targetName);
        if (normTarget.length < 2) return false;

        // 1. Exact or direct substring inclusion
        if (normRecipe.includes(normTarget) || normTarget.includes(normRecipe)) {
          return true;
        }

        const targetRawWords = normTarget.split(' ').filter(w => w.length > 0 && !STOPWORDS.has(w));
        const targetStemmedWords = targetRawWords.map(w => {
          const strippedPrefix = stripHebrewPrefixes(w);
          const stem = stripHebrewSuffixes(strippedPrefix);
          return { original: w, strippedPrefix, stem };
        });

        // 2. Multi-word phrase matching with prefix support
        for (let i = 0; i <= recipeRawWords.length - targetRawWords.length; i++) {
          let sequenceMatch = true;
          for (let j = 0; j < targetRawWords.length; j++) {
            const rWord = recipeRawWords[i + j];
            const tWord = targetRawWords[j];
            const rStem = recipeStemmedWords[i + j];
            const tStem = targetStemmedWords[j];

            const matches = 
              rWord === tWord ||
              rStem.strippedPrefix === tStem.strippedPrefix ||
              (rStem.stem.length >= 3 && tStem.stem.length >= 3 && (rStem.stem === tStem.stem || rStem.stem.startsWith(tStem.stem) || tStem.stem.startsWith(rStem.stem)));

            if (!matches) {
              sequenceMatch = false;
              break;
            }
          }
          if (sequenceMatch && targetRawWords.length > 0) return true;
        }

        // 3. Significant word matching:
        // E.g. recipe name: "עוגת שוקולד", ingredient: "שוקולד מריר 60%" -> "שוקולד" matches!
        // E.g. recipe name: "רוטב עגבניות עם שום", ingredient: "עגבניות מרוסקות" -> "עגבניות" stem matches!
        // E.g. recipe name: "יוגורט תות", ingredient: "תות שדה קפוא" -> "תות" matches!
        const GENERIC_BASE_WORDS = new Set(['שמן', 'מים', 'קמח', 'סוכר', 'מלח']);

        return targetStemmedWords.some(t => {
          if (t.original.length < 3) return false;
          // If it's a generic word (like שמן), only match if the recipe contains that word specifically
          if (GENERIC_BASE_WORDS.has(t.strippedPrefix) || GENERIC_BASE_WORDS.has(t.stem)) {
            return recipeStemmedWords.some(r => r.original === t.original);
          }

          return recipeStemmedWords.some(r => {
            if (r.original.length < 3) return false;

            // Direct word or prefix equality
            if (r.original === t.original || r.strippedPrefix === t.strippedPrefix) return true;

            // Word endsWith with Hebrew prefix
            if (r.original.endsWith(t.original) && r.original.length - t.original.length <= 3) {
              const pfx = r.original.slice(0, r.original.length - t.original.length);
              if (/^[הובכלמש]+$/.test(pfx)) return true;
            }
            if (t.original.endsWith(r.original) && t.original.length - r.original.length <= 3) {
              const pfx = t.original.slice(0, t.original.length - r.original.length);
              if (/^[הובכלמש]+$/.test(pfx)) return true;
            }

            // Stem equality (e.g., תפוח / תפוחים, שוקולד / שוקולדים, עגבניה / עגבניות, אגוז / אגוזים)
            if (r.stem.length >= 3 && t.stem.length >= 3) {
              if (r.stem === t.stem) return true;
              if (r.stem.length >= 4 && t.stem.length >= 4 && (r.stem.startsWith(t.stem) || t.stem.startsWith(r.stem))) return true;
            }

            return false;
          });
        });
      });
    };

    return namesToTest.some(testStr => testOneProductName(testStr));
  };

  const autoMarkQidForFeaturedIngredients = (ingredientsList: RecipeIngredient[], currentName?: string) => {
    if (ingredientsList.length === 0) return ingredientsList;
    const testName = currentName !== undefined ? currentName : ((foodName && foodName.trim()) ? foodName.trim() : (name || ''));
    return ingredientsList.map(ing => {
      let updatedSubIngredients = ing.subIngredients;
      if (ing.subIngredients && ing.subIngredients.length > 0) {
        updatedSubIngredients = ing.subIngredients.map(sub => {
          if (isFlavoringIngredient(sub)) {
            return {
              ...sub,
              showQidOnLabel: sub.qidManualOverride ? sub.showQidOnLabel : false
            };
          }
          const isSubMatch = isIngredientInProductName(sub.nameHe, testName);
          if (isSubMatch) {
            return { ...sub, showQidOnLabel: true };
          }
          if (sub.qidManualOverride) {
            return sub;
          }
          return { ...sub, showQidOnLabel: false };
        });
      }

      if (ing.isServingScenario || ing.isReplaced || ing.showOnLabel === false || isFlavoringIngredient(ing)) {
        return {
          ...ing,
          showQidOnLabel: (ing.isReplaced || ing.showOnLabel === false) ? false : (ing.qidManualOverride ? ing.showQidOnLabel : false),
          percentage: (ing.isReplaced || ing.showOnLabel === false) ? undefined : (ing.qidManualOverride ? ing.percentage : undefined),
          QUIDString: (ing.isReplaced || ing.showOnLabel === false) ? undefined : (ing.qidManualOverride ? ing.QUIDString : undefined),
          subIngredients: updatedSubIngredients
        };
      }
      
      if (ing.qidManualOverride) {
        return {
          ...ing,
          subIngredients: updatedSubIngredients
        };
      }

      const isMatch = isIngredientInProductName(
        ing.nameHe,
        testName,
        [ing.originalName || '', ...(ing.originalNamesList || [])].filter(Boolean)
      );

      if (isMatch) {
        return {
          ...ing,
          showQidOnLabel: true,
          subIngredients: updatedSubIngredients
        };
      }

      return {
        ...ing,
        showQidOnLabel: false,
        subIngredients: updatedSubIngredients
      };
    });
  };

  const escapeRegExp = (str: string): string => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  const parsePercentFromName = (ingName: string | undefined): number | undefined => {
    if (!name || !ingName) return undefined;
    const cleanName = name.toLowerCase().trim();
    const words = ingName.toLowerCase().split(/[\s,.\-()\[\]{}]+/).filter(w => w.length >= 3);
    if (words.length === 0) return undefined;
    
    for (const word of words) {
      const escapedWord = escapeRegExp(word);
      if (!escapedWord) continue;
      // Check for word followed by (X%) or X% in name
      const regex1 = new RegExp(`${escapedWord}\\s*\\(?\\s*(\\d+(?:\\.\\d+)?)\\s*%\\s*\\)?`, 'i');
      const match1 = cleanName.match(regex1);
      if (match1 && match1[1]) {
        return parseFloat(match1[1]);
      }
      // Check for (X%) followed by word
      const regex2 = new RegExp(`\\(?\\s*(\\d+(?:\\.\\d+)?)\\s*%\\s*\\)?\\s*${escapedWord}`, 'i');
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
      const words = ingName.split(/[\s,.\-()\[\]{}]+/).filter(w => w.length >= 3);
      if (words.length === 0) return prevName;
      
      let updatedName = prevName;
      const wordInName = words.find(w => new RegExp(escapeRegExp(w), 'i').test(updatedName));
      if (wordInName) {
        const escapedWordInName = escapeRegExp(wordInName);
        const pattern = new RegExp(`(${escapedWordInName}[\\u0590-\\u05fe\\s\\-]*)\\(\\s*\\d+(?:\\.\\d+)?\\s*%\\s*\\)`, 'i');
        const match = updatedName.match(pattern);
        
        if (match) {
          updatedName = updatedName.replace(pattern, `$1(${correctPercentage}%)`);
        } else {
          const wordPattern = new RegExp(`(${escapedWordInName})`, 'i');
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
      .filter(ing => !ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false)
      .forEach(ing => {
        const isQidNeeded = isIngredientInProductName(
          ing.nameHe,
          undefined,
          [ing.originalName || '', ...(ing.originalNamesList || [])].filter(Boolean)
        );
      if (!isQidNeeded) return;
      
      const currentNet = netWeight || totalWeight;
      if (currentNet <= 0) return;
      const rounded = Math.round((ing.weight / currentNet) * 100);
      
      const words = ing.nameHe.split(/[\s,.\-()\[\]{}]+/).filter(w => w.length >= 3);
      if (words.length === 0) return;
      
      const wordInName = words.find(w => new RegExp(escapeRegExp(w), 'i').test(updatedName));
      if (wordInName) {
        const escapedWordInName = escapeRegExp(wordInName);
        const pattern = new RegExp(`(${escapedWordInName}[\\u0590-\\u05fe\\s\\-]*)\\(\\s*\\d+(?:\\.\\d+)?\\s*%\\s*\\)`, 'i');
        const match = updatedName.match(pattern);
        
        if (match) {
          updatedName = updatedName.replace(pattern, `$1(${rounded}%)`);
        } else {
          const wordPattern = new RegExp(`(${escapedWordInName})`, 'i');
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
    if (!result.some(r => r.id === 'coconut' || r.name_he === 'קוקוס')) {
      result.push({
        id: 'coconut',
        name_he: 'קוקוס',
        name_en: 'Coconut',
        eu_ref_code: 'Custom',
        is_active: true
      });
    }
    customAllergens.forEach(ca => {
      if (!result.some(r => r.id === ca.id)) {
        result.push(ca);
      }
    });
    return result;
  }, [allergens, customAllergens]);

  // Helper to extract all names/texts from an ingredient including its DB food and sub-ingredients recursively
  const getIngredientAndSubIngredientNames = (ing: RecipeIngredient, food?: Food): string[] => {
    const names: string[] = [];
    if (ing.nameHe) names.push(ing.nameHe);
    if (ing.originalName) names.push(ing.originalName);
    if (ing.labelDisplayDescription) names.push(ing.labelDisplayDescription);
    if ((ing as any).subIngredientsText) names.push((ing as any).subIngredientsText);
    if ((ing as any).componentsText) names.push((ing as any).componentsText);
    if (food?.nameHe) names.push(food.nameHe);
    if (food?.nameEn) names.push(food.nameEn);
    if (food?.labelDisplayDescription) names.push(food.labelDisplayDescription);
    if ((food as any)?.subIngredientsText) names.push((food as any).subIngredientsText);
    if ((food as any)?.componentsText) names.push((food as any).componentsText);

    const extractSubs = (subs: any[]) => {
      if (!subs || !Array.isArray(subs)) return;
      for (const sub of subs) {
        if (sub.nameHe) names.push(sub.nameHe);
        if (sub.originalName) names.push(sub.originalName);
        if (sub.nameEn) names.push(sub.nameEn);
        if (sub.labelDisplayDescription) names.push(sub.labelDisplayDescription);
        if (sub.subIngredients && Array.isArray(sub.subIngredients)) {
          extractSubs(sub.subIngredients);
        }
      }
    };

    if (ing.subIngredients && Array.isArray(ing.subIngredients)) {
      extractSubs(ing.subIngredients);
    }

    return names;
  };

  const allergenUsage = useMemo<Record<string, { contains: Set<string>, mayContain: Set<string> }>>(() => {
    const usage: Record<string, { contains: Set<string>, mayContain: Set<string> }> = {};
    const activeAllergensWithTerms = expandedAllergens
      .filter(a => a.id && a.is_active !== false)
      .map(a => ({
        allergen: a,
        id: a.id!,
        terms: extractAllergenSearchTerms(a)
      }))
      .filter(entry => entry.terms.length > 0);

    selectedIngredients
      .filter(ing => !ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false)
      .forEach(ing => {
        const food = foods.find(f => f.id === ing.foodId);
        const ingName = (ing.nameHe || '').toLowerCase();

        // 1. Explicit allergens configured next to the ingredient or on DB food
        const rawContains = Array.from(new Set([
          ...(ing.containsAllergens || []),
          ...(food?.containsAllergens || []),
          ...((ing as any).contains_allergens || [])
        ])).filter(Boolean);

        const rawMay = Array.from(new Set([
          ...(ing.mayContainAllergens || []),
          ...(food?.mayContainAllergens || []),
          ...((ing as any).may_contain_allergens || [])
        ])).filter(Boolean);

        // Helper to expand parent IDs like '1' (Gluten) and '8' (Nuts) based on ingredient name
        const expandToSubAllergens = (allergenId: string) => {
          const subIds: string[] = [];
          if (allergenId === '1') {
            if (ingName.includes('חיטה')) subIds.push('1_wheat');
            if (ingName.includes('כוסמין')) subIds.push('1_spelt');
            if (ingName.includes('קמוט')) subIds.push('1_kamut');
            if (ingName.includes('שיפון')) subIds.push('1_rye');
            if (ingName.includes('שעורה')) subIds.push('1_barley');
            if (ingName.includes('שיבולת שועל') || ingName.includes('שבולת שועל')) subIds.push('1_oats');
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
          return subIds;
        };

        // Determine if ingredient is a plant-based soy product (e.g. "חלב סויה", "משקה סויה", "מעדן סויה")
        const isSoyMilkProduct = ingName.includes('חלב סויה') || ingName.includes('משקה סויה') || ingName.includes('מעדן סויה');

        // Add explicit contains
        rawContains.forEach(allergenId => {
          // Safeguard: If the product is explicitly soy milk, it must NOT inherit milk ('7')
          if (isSoyMilkProduct && allergenId === '7') {
            return;
          }
          const subIds = expandToSubAllergens(allergenId);
          subIds.forEach(subId => {
            if (!usage[subId]) usage[subId] = { contains: new Set(), mayContain: new Set() };
            usage[subId].contains.add(ing.nameHe);
          });
        });

        // Add explicit mayContain
        rawMay.forEach(allergenId => {
          const subIds = expandToSubAllergens(allergenId);
          subIds.forEach(subId => {
            if (!usage[subId]) usage[subId] = { contains: new Set(), mayContain: new Set() };
            if (!usage[subId].contains.has(ing.nameHe)) {
              usage[subId].mayContain.add(ing.nameHe);
            }
          });
        });

        // 2. Comprehensive system text analysis (CONTAINS ONLY — "מכיל בלבד")
        // Checks ingredient names, descriptions, DB food names, and sub-ingredients against BOTH
        // allergen_keywords AND every active allergen in expandedAllergens (including custom/maintenance allergens such as "דבש")
        const allNames = getIngredientAndSubIngredientNames(ing, food);
        allNames.forEach(rawItemName => {
          const mainItemText = extractMainIngredientContent(rawItemName);
          if (!mainItemText.trim()) return;
          const itemLower = mainItemText.toLowerCase();
          const triggeredByKeywords = new Set<string>();
          const exemptedAllergens = new Set<string>();

          // 2a. Configured keyword rules & regulatory exemptions
          allergenKeywords.forEach(kw => {
            if (isKeywordMatched(itemLower, kw.keyword, kw.allergen_id as string)) {
              const subId = getSubAllergenId(kw.allergen_id as string, kw.keyword);
              if (kw.is_exemption) {
                exemptedAllergens.add(subId);
                exemptedAllergens.add(kw.allergen_id as string);
              } else {
                triggeredByKeywords.add(subId);
              }
            }
          });

          // 2b. Direct system scan against all active allergens in expandedAllergens (e.g., "דבש", "קוקוס", etc.)
          activeAllergensWithTerms.forEach(({ id: allergenId, terms }) => {
            const parentId = allergenId.startsWith('1_') ? '1' : allergenId.startsWith('8_') ? '8' : allergenId;
            if (exemptedAllergens.has(allergenId) || exemptedAllergens.has(parentId)) return;
            if (allergenId === '7' && (isSoyMilkProduct || /(?:חלב|משקה|מעדן)\s*סויה/.test(itemLower))) return;

            if (terms.some(term => isAllergenTermMatchedInText(itemLower, term, allergenId))) {
              triggeredByKeywords.add(allergenId);
            }
          });

          // Special direct check: "מוצר חלב", "מוצרי חלב", "מצור חלב"
          if (/(?:מוצר|מוצרי|מצור)\s*חלב/.test(itemLower)) {
            triggeredByKeywords.add('7');
          }

          // Special direct check: "חלב סויה", "משקה סויה", "מעדן סויה"
          if (/(?:חלב|משקה|מעדן)\s*סויה/.test(itemLower)) {
            triggeredByKeywords.add('6');
            triggeredByKeywords.delete('7');
          }

          triggeredByKeywords.forEach(allergenId => {
            const parentId = allergenId.startsWith('1_') ? '1' : allergenId.startsWith('8_') ? '8' : allergenId;
            if (!exemptedAllergens.has(allergenId) && !exemptedAllergens.has(parentId)) {
              // Extra safety: if allergen is milk ('7') but item is soy milk or plant milk without dairy, skip milk
              if (allergenId === '7' && (isSoyMilkProduct || /(?:חלב|משקה)\s*סויה/.test(itemLower))) {
                return;
              }
              if (!usage[allergenId]) usage[allergenId] = { contains: new Set(), mayContain: new Set() };
              usage[allergenId].contains.add(ing.nameHe);
              // Strict mutual exclusion: if present as 'contains', never keep as 'mayContain' for this ingredient
              usage[allergenId].mayContain.delete(ing.nameHe);
            }
          });
        });

        // Final cleanup for this ingredient: if it is soy milk, guarantee it didn't attach to Milk ('7')
        if (isSoyMilkProduct && usage['7']) {
          usage['7'].contains.delete(ing.nameHe);
        }
      });

    return usage;
  }, [selectedIngredients, allergenKeywords, foods, expandedAllergens]);

  const analyzeSingleIngredientAllergens = (ingredientNameHe: string, foodId: string) => {
    const detected: { name: string; reason: string }[] = [];
    const mainIngText = extractMainIngredientContent(ingredientNameHe);
    const ingName = mainIngText.toLowerCase();
    const food = foods.find(f => f.id === foodId);

    const isSoyMilkProduct = ingName.includes('חלב סויה') || ingName.includes('משקה סויה') || ingName.includes('מעדן סויה');

    const hasExplicitContains = food?.containsAllergens !== undefined && food?.containsAllergens !== null;
    const hasExplicitMay = food?.mayContainAllergens !== undefined && food?.mayContainAllergens !== null;

    if (hasExplicitContains || hasExplicitMay) {
      food?.containsAllergens?.forEach(allergenId => {
        if (isSoyMilkProduct && allergenId === '7') return;
        const subId = getSubAllergenId(allergenId, ingredientNameHe);
        const allergen = expandedAllergens.find(a => a.id === subId);
        if (allergen) {
          if (!detected.some(d => d.name === allergen.name_he)) {
            detected.push({
              name: allergen.name_he,
              reason: `הצהרת ספק "מכיל" במאגר`
            });
          }
        }
      });
      food?.mayContainAllergens?.forEach(allergenId => {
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

    // Keyword & text analysis (CONTAINS ONLY)
    const exemptedIds = new Set<string>();
    allergenKeywords.forEach(kw => {
      if (isKeywordMatched(ingName, kw.keyword, kw.allergen_id as string)) {
        if (isSoyMilkProduct && (kw.allergen_id === '7' || kw.keyword === 'חלב')) return;
        const subId = getSubAllergenId(kw.allergen_id as string, kw.keyword);
        if (kw.is_exemption) {
          exemptedIds.add(subId);
          exemptedIds.add(kw.allergen_id as string);
          return;
        }
        const allergen = expandedAllergens.find(a => a.id === subId);
        if (allergen) {
          if (!detected.some(d => d.name === allergen.name_he)) {
            detected.push({
              name: allergen.name_he,
              reason: `זיהוי ברכיב: "${kw.keyword}"`
            });
          }
        }
      }
    });

    // Direct match against all active allergens in expandedAllergens (e.g., "דבש", "קוקוס", etc.)
    const candidateTexts = [mainIngText, food?.nameHe || '', food?.nameEn || '', food?.labelDisplayDescription || '']
      .map(t => extractMainIngredientContent(t))
      .filter(Boolean);
    expandedAllergens.forEach(allergen => {
      if (!allergen.id || allergen.is_active === false) return;
      const parentId = allergen.id.startsWith('1_') ? '1' : allergen.id.startsWith('8_') ? '8' : allergen.id;
      if (exemptedIds.has(allergen.id) || exemptedIds.has(parentId)) return;
      if (isSoyMilkProduct && allergen.id === '7') return;

      const terms = extractAllergenSearchTerms(allergen);
      const matchedTerm = terms.find(term =>
        candidateTexts.some(txt => isAllergenTermMatchedInText(txt, term, allergen.id))
      );
      if (matchedTerm && !detected.some(d => d.name === allergen.name_he)) {
        detected.push({
          name: allergen.name_he,
          reason: `זיהוי אוטומטי ברכיב: "${matchedTerm}"`
        });
      }
    });

    if (/(?:מוצר|מוצרי|מצור)\s*חלב/.test(ingName)) {
      const milkAllergen = expandedAllergens.find(a => a.id === '7');
      if (milkAllergen && !detected.some(d => d.name === milkAllergen.name_he)) {
        detected.push({
          name: milkAllergen.name_he,
          reason: `זיהוי מוצר חלב ברכיב`
        });
      }
    }

    if (isSoyMilkProduct) {
      const soyAllergen = expandedAllergens.find(a => a.id === '6');
      if (soyAllergen && !detected.some(d => d.name === soyAllergen.name_he)) {
        detected.push({
          name: soyAllergen.name_he,
          reason: `זיהוי חלב סויה ברכיב`
        });
      }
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
      const targetAllergen = expandedAllergens.find(a => a.id === allergenId);
      const targetTerms = targetAllergen ? extractAllergenSearchTerms(targetAllergen) : [];

      selectedIngredients.filter(ing => !ing.isReplaced && !ing.isServingScenario && ing.showOnLabel !== false).forEach(ing => {
        const food = foods.find(f => f.id === ing.foodId);
        const ingName = ing.nameHe.toLowerCase();
        const allMainTexts = getIngredientAndSubIngredientNames(ing, food)
          .map(t => extractMainIngredientContent(t))
          .filter(Boolean);

        // 1. Keyword check
        allergenKeywords.forEach(kw => {
          if (allMainTexts.some(txt => isKeywordMatched(txt, kw.keyword, kw.allergen_id as string))) {
            const subId = getSubAllergenId(kw.allergen_id as string, kw.keyword);
            if (subId === allergenId && !kw.is_exemption) {
              kwIngs.push(ing.nameHe);
              matchedKws.push(kw.keyword);
            }
          }
        });

        // 1b. Direct allergen name/term check against ingredient texts
        if (targetTerms.length > 0) {
          const matchedTerm = targetTerms.find(term =>
            allMainTexts.some(txt => isAllergenTermMatchedInText(txt, term, allergenId))
          );
          if (matchedTerm) {
            kwIngs.push(ing.nameHe);
            matchedKws.push(matchedTerm);
          }
        }

        // 2. Database check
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
        explanation += `זיהוי מערכת "${uniqueKws.join(', ')}" (ברכיב: ${uniqueKwIngs.join(', ')})`;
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
        source: uniqueKws.length > 0 ? 'System Ingredient Scan' : 'Database mapping'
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
    const nextContains = new Set<string>(containsAllergens);
    const nextMayContain = new Set<string>(mayContainAllergens);
    const nextExplanations: Record<string, { source: string; explanation: string }> = { ...allergenExplanations };
    let changed = false;

    // 1. Mark allergens detected from active ingredients as "מכיל" (CONTAINS ONLY for system text scan;
    //    explicit supplier DB mayContain still respects userRemovedMayContain)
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

        const ingredients = Array.from(usage.contains);
        const explanationText = `מקור: ${ingredients.join(', ')}`;
        if (
          !nextExplanations[id] ||
          nextExplanations[id].source !== 'ingredient' ||
          nextExplanations[id].explanation !== explanationText
        ) {
          nextExplanations[id] = {
            source: 'ingredient',
            explanation: explanationText
          };
          changed = true;
        }
      } else if (
        usage.mayContain.size > 0 &&
        !nextContains.has(id) &&
        !userRemovedMayContain.has(id)
      ) {
        if (!nextMayContain.has(id)) {
          nextMayContain.add(id);
          changed = true;
        }

        const ingredients = Array.from(usage.mayContain);
        const explanationText = `מקור (עלול להכיל): ${ingredients.join(', ')}`;
        if (
          !nextExplanations[id] ||
          nextExplanations[id].source !== 'ingredient' ||
          nextExplanations[id].explanation !== explanationText
        ) {
          nextExplanations[id] = {
            source: 'ingredient',
            explanation: explanationText
          };
          changed = true;
        }
      }
    });

    // 2. Clean up stale auto-detected 'ingredient' contains allergens when their source ingredient was removed
    //    (Only for allergens currently loaded in expandedAllergens and not manually selected by the user)
    if (expandedAllergens.length > 0) {
      const loadedAllergenIds = new Set<string>(expandedAllergens.map(a => a.id).filter((id): id is string => Boolean(id)));
      Array.from(nextContains).forEach((id: string) => {
        const hasCurrentUsage = Boolean(allergenUsage[id]?.contains && allergenUsage[id].contains.size > 0);
        if (
          !hasCurrentUsage &&
          loadedAllergenIds.has(id) &&
          allergenExplanations[id]?.source === 'ingredient' &&
          !manuallySelectedAllergens.has(id)
        ) {
          nextContains.delete(id);
          delete nextExplanations[id];
          changed = true;
        }
      });
    }

    if (changed) {
      setContainsAllergens(Array.from(nextContains));
      setMayContainAllergens(Array.from(nextMayContain));
      setAllergenExplanations(nextExplanations);
    }
  }, [
    allergenUsage,
    containsAllergens,
    mayContainAllergens,
    allergenExplanations,
    manuallySelectedAllergens,
    userRemovedMayContain,
    expandedAllergens
  ]);

  const getSourceInfo = useCallback((allergenId: string): {
    type: 'ingredient' | 'workspace' | 'manual';
    label: string;
    ingredients: string[];
  } => {
    // 1. Check if derived from recipe ingredients (usage or explicit configuration)
    const usage = allergenUsage[allergenId];
    const containsIngs: string[] = usage ? Array.from(usage.contains).map((x: any) => String(x)) : [];
    const mayContainIngs: string[] = usage ? Array.from(usage.mayContain).map((x: any) => String(x)) : [];

    const directIngs: string[] = [];
    selectedIngredients
      .filter(ing => !ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false)
      .forEach(ing => {
        const food = foods.find(f => f.id === ing.foodId);
        const ingContains = Array.from(new Set([
          ...(ing.containsAllergens || []),
          ...(food?.containsAllergens || []),
          ...((ing as any).contains_allergens || [])
        ])).filter(Boolean);
        const ingMay = Array.from(new Set([
          ...(ing.mayContainAllergens || []),
          ...(food?.mayContainAllergens || []),
          ...((ing as any).may_contain_allergens || [])
        ])).filter(Boolean);

        const subMatches = (idList: string[]) => {
          if (idList.includes(allergenId)) return true;
          if (allergenId.startsWith('1_') && idList.includes('1')) return true;
          if (allergenId.startsWith('8_') && idList.includes('8')) return true;
          return false;
        };

        if (subMatches(ingContains) || subMatches(ingMay)) {
          directIngs.push(ing.nameHe);
        }
      });

    const combinedIngs: string[] = Array.from(new Set<string>([...containsIngs, ...mayContainIngs, ...directIngs]));
    if (combinedIngs.length > 0) {
      return {
        type: 'ingredient',
        label: 'מרכיב',
        ingredients: combinedIngs
      };
    }

    // 2. Check if from active workspace (when workspace is not 'none')
    if (activeWsId && activeWsId !== 'none' && activeWorkspaceAllergens.includes(allergenId)) {
      return {
        type: 'workspace',
        label: 'סביבת עבודה',
        ingredients: []
      };
    }

    // 3. User manual selection
    return {
      type: 'manual',
      label: 'סומן ידנית על ידי המשתמש',
      ingredients: []
    };
  }, [allergenUsage, selectedIngredients, foods, activeWsId, activeWorkspaceAllergens]);

  const getSourceLabel = (allergenId: string) => {
    return getSourceInfo(allergenId).label;
  };

  const renderOriginBadge = (allergenId: string, showIngredients: boolean = false) => {
    const info = getSourceInfo(allergenId);
    if (info.type === 'workspace') {
      return (
        <span
          className="inline-flex items-center px-2 py-0.5 rounded bg-indigo-100 text-indigo-900 text-[10px] font-black border border-indigo-200 shrink-0 shadow-2xs"
          title="מקור: סביבת עבודה (קו ייצור)"
        >
          סביבת עבודה
        </span>
      );
    }
    if (info.type === 'manual') {
      return (
        <span
          className="inline-flex items-center px-2 py-0.5 rounded bg-purple-100 text-purple-900 text-[10px] font-black border border-purple-200 shrink-0 shadow-2xs"
          title="מקור: סומן ידנית על ידי המשתמש"
        >
          סומן ידנית על ידי המשתמש
        </span>
      );
    }
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-950 text-[10px] font-black border border-emerald-200 shrink-0 shadow-2xs"
        title={info.ingredients.length > 0 ? `מקור: מרכיב (${info.ingredients.join(', ')})` : 'מקור: מרכיב במתכון'}
      >
        <span>מרכיב</span>
        {showIngredients && info.ingredients.length > 0 && (
          <span className="text-emerald-800 font-bold opacity-90 max-w-[140px] truncate">
            ({info.ingredients.join(', ')})
          </span>
        )}
      </span>
    );
  };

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
    const activeIngredients = selectedIngredients.filter(ing => !ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false);
    if (activeIngredients.length === 0) return false;

    // Collect all names across active ingredients AND sub-ingredients
    const allItemNames: string[] = [];
    activeIngredients.forEach(ing => {
      const names = getIngredientAndSubIngredientNames(ing);
      allItemNames.push(...names);
    });

    // 1. Swallowing / choking fruit or candy check across ingredients and sub-ingredients
    const chokingKeywords = [
      'ענבים', 'פופקורן', 'סוכריות קשות', 'סוכריה קשה', 'צימוק', 'צימוקים', 'חמוציות', 'עגבניות שרי'
    ];
    const hasWholeChokingFruitOrCandy = allItemNames.some(itemName => {
      const nameLower = itemName.toLowerCase();
      return chokingKeywords.some(kw => nameLower.includes(kw)) && !isGroundOrProcessedForChoking(itemName);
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

    // 3. Fallback raw ingredient names in recipe in case allergen is not ticked but ingredient or sub-ingredient name implies whole nuts
    const rawNutsKeywords = ['שקד', 'בוטן', 'שומשום', 'פקאן', 'פיסטוק', 'אגוז לוז', 'אגוז מלך', 'קשיו', 'מקדמיה', 'ברזיל'];
    const hasWholeNutInIngredients = allItemNames.some(itemName => {
      const nameLower = itemName.toLowerCase();
      return rawNutsKeywords.some(kw => nameLower.includes(kw)) && !isGroundOrProcessedForChoking(itemName);
    });

    if (hasWholeNutInIngredients) return true;

    return false;
  };

  // Helper to check if a text mentions nuts of any kind
  const mentionsNuts = (text: string): boolean => {
    if (!text) return false;
    const lower = text.toLowerCase().trim();
    // Exclude nutmeg ("אגוז מוסקט") which is a spice, not a tree nut
    if (lower.includes('מוסקט') || lower.includes('nutmeg')) {
      const withoutNutmeg = lower.replace(/אגוז\s+מוסקט|מוסקט|nutmeg/g, '');
      const nutKeywords = [
        'אגוז', 'שקד', 'פקאן', 'קשיו', 'פיסטוק', 'בוטן', 'מקדמיה', 'ברזיל', 'לוז', 'צנובר', 'ערמון', 'אילסר',
        'walnut', 'almond', 'pecan', 'cashew', 'pistachio', 'peanut', 'macadamia', 'hazelnut', 'chestnut'
      ];
      return nutKeywords.some(kw => withoutNutmeg.includes(kw));
    }
    const nutKeywords = [
      'אגוז', 'שקד', 'פקאן', 'קשיו', 'פיסטוק', 'בוטן', 'מקדמיה', 'ברזיל', 'לוז', 'צנובר', 'ערמון', 'אילסר',
      'walnut', 'almond', 'pecan', 'cashew', 'pistachio', 'peanut', 'macadamia', 'hazelnut', 'chestnut'
    ];
    return nutKeywords.some(kw => lower.includes(kw));
  };

  // Helper to check if a text specifically represents nut flour (e.g. "קמח שקדים", "almond flour", etc.)
  const isNutFlourText = (text: string): boolean => {
    if (!text) return false;
    const lower = text.toLowerCase().trim();

    // Must mention flour or powder or meal
    const mentionsFlour = lower.includes('קמח') || lower.includes('flour') || lower.includes('meal') || lower.includes('אבקת') || lower.includes('אבקה');
    if (!mentionsFlour) return false;

    // Disqualify if it explicitly has pieces, whole nuts, or non-flour parts
    const hasPiecesOrWhole = /(שלם|שלמים|שלמות|חתיכות|שברים|פרוס|פרוסים|קצוץ|קצוצים|גרוס|גרוסים|שבבים|pieces|whole|chopped|sliced|crushed)/i.test(lower);
    if (hasPiecesOrWhole) return false;

    // In Hebrew: "קמח שקדים", "קמח אגוזים", "קמח אגוזי לוז", "קמח בוטנים", "קמח פקאן", "אבקת שקדים", "שקדים טחונים לקמח", etc.
    // Or in English: "almond flour", "peanut flour", etc.
    const isDirectNutFlour = (
      /קמח\s+([^\s,]+\s+)?(שקד|שקדים|אגוז|אגוזים|לוז|בוטן|בוטנים|פקאן|קשיו|פיסטוק|מקדמיה|ברזיל|ערמון|ערמונים)/i.test(lower) ||
      /(אבקת|אבקה)\s+(שקד|שקדים|אגוז|אגוזים|לוז|בוטן|בוטנים|פקאן|קשיו|פיסטוק)/i.test(lower) ||
      /(שקד|שקדים|אגוז|אגוזים|לוז|בוטן|בוטנים|פקאן|קשיו|פיסטוק)\s+(טחון|טחונים|טחונה)\s+(דק\s+)?לקמח/i.test(lower) ||
      /(almond|nut|walnut|pecan|cashew|pistachio|peanut|hazelnut|macadamia)\s+(flour|meal|powder)/i.test(lower) ||
      lower.startsWith('קמח שקד') || lower.startsWith('קמח אגוז') || lower.startsWith('קמח בוטנ') || lower.startsWith('קמח לוז') || lower.startsWith('קמח פקאן') || lower.startsWith('קמח פיסטוק') || lower.startsWith('קמח קשיו')
    );

    return isDirectNutFlour;
  };

  // Detect nuts in recipe and determine whether any nuts are present that are NOT in flour form
  const checkRecipeNutsStatus = useCallback(() => {
    return autoDeclarationEval.nutStatus;
  }, [autoDeclarationEval]);

  // The choking hazard declaration object and id
  const chokingDeclId = autoDeclarationEval.allRuleDeclIds.choking || 'decl_choking';

  const prevAutoRuleKeysRef = useRef<Record<string, string>>({});

  // Automatically sync all triggered regulatory declarations (choking hazards, honey for infants,
  // phenylalanine/aspartame, polyols > 10%, caffeine, licorice, azo food colors, pits)
  useEffect(() => {
    const activeByRuleKey: Record<string, AutoDeclarationMatch> = {};
    autoDeclarationEval.activeList.forEach(match => {
      activeByRuleKey[match.ruleKey] = match;
    });

    const newlyTriggeredIdsToClearUnselected: string[] = [];

    const ruleEntries = Object.entries(autoDeclarationEval.allRuleDeclIds) as [string, string][];

    ruleEntries.forEach(([ruleKey, declId]) => {
      const activeMatch = activeByRuleKey[ruleKey];
      const currentKey = activeMatch ? [...activeMatch.ingredients].sort().join('|') : '';
      const prevKey = prevAutoRuleKeysRef.current[ruleKey] || '';

      if (currentKey !== prevKey) {
        if (activeMatch) {
          newlyTriggeredIdsToClearUnselected.push(declId);
        }
        prevAutoRuleKeysRef.current[ruleKey] = currentKey;
      }
    });

    if (newlyTriggeredIdsToClearUnselected.length > 0) {
      setManuallyUnselectedDeclarations(prev => {
        const hasAny = newlyTriggeredIdsToClearUnselected.some(id => prev.has(id));
        if (!hasAny) return prev;
        const next = new Set(prev);
        newlyTriggeredIdsToClearUnselected.forEach(id => next.delete(id));
        return next;
      });
    }

    setSelectedDeclarations(prev => {
      let next = prev;
      let changed = false;

      ruleEntries.forEach(([ruleKey, declId]) => {
        const activeMatch = activeByRuleKey[ruleKey];
        if (activeMatch) {
          const isEffectivelyUnselected =
            manuallyUnselectedDeclarations.has(declId) &&
            !newlyTriggeredIdsToClearUnselected.includes(declId);
          if (!isEffectivelyUnselected && !next.includes(declId)) {
            if (!changed) {
              next = [...prev];
              changed = true;
            }
            next.push(declId);
          }
        } else {
          if (!manuallySelectedDeclarations.has(declId) && next.includes(declId)) {
            if (!changed) {
              next = [...prev];
              changed = true;
            }
            next = next.filter(id => id !== declId);
          }
        }
      });

      return changed ? next : prev;
    });
  }, [autoDeclarationEval, manuallyUnselectedDeclarations, manuallySelectedDeclarations]);

  const getDeclarationSourceInfo = useCallback((declId: string): {
    type: 'auto_choking' | 'auto_regulatory' | 'manual';
    label: string;
    ingredients: string[];
    reason?: string;
  } => {
    const autoMatch = autoDeclarationEval.activeById[declId];
    if (autoMatch) {
      return {
        type: autoMatch.ruleKey === 'choking' ? 'auto_choking' : 'auto_regulatory',
        label: `אוטומטי (${autoMatch.label})`,
        ingredients: autoMatch.ingredients,
        reason: autoMatch.reason
      };
    }

    return {
      type: 'manual',
      label: 'סומן ידנית',
      ingredients: []
    };
  }, [autoDeclarationEval]);

  // Display first all auto-marked declarations (if active), then manual declarations
  const sortedSelectedDeclarations = useMemo(() => {
    const autoList: string[] = [];
    const manualList: string[] = [];

    selectedDeclarations.forEach(id => {
      const sourceInfo = getDeclarationSourceInfo(id);
      if (sourceInfo.type === 'auto_choking' || sourceInfo.type === 'auto_regulatory') {
        autoList.push(id);
      } else {
        manualList.push(id);
      }
    });

    return [...autoList, ...manualList];
  }, [selectedDeclarations, getDeclarationSourceInfo]);

  const renderDeclarationSourceBadge = (declId: string, showIngredients: boolean = true) => {
    const info = getDeclarationSourceInfo(declId);
    if (info.type === 'auto_choking' || info.type === 'auto_regulatory') {
      return (
        <span
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-950 text-[10px] font-black border border-amber-300 shrink-0 shadow-2xs"
          title={
            info.reason
              ? `${info.reason}${info.ingredients.length > 0 ? ` (${info.ingredients.join(', ')})` : ''}`
              : info.label
          }
        >
          <AlertTriangle className="w-3 h-3 text-amber-700 shrink-0" />
          <span>{info.label}</span>
          {showIngredients && info.ingredients.length > 0 && (
            <span className="text-amber-800 font-bold opacity-90 max-w-[140px] truncate">
              ({info.ingredients.join(', ')})
            </span>
          )}
        </span>
      );
    }
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-100 text-blue-900 text-[10px] font-black border border-blue-200 shrink-0 shadow-2xs"
        title="מקור: סומן ידנית על ידי המשתמש"
      >
        <User className="w-3 h-3 text-blue-700 shrink-0" />
        <span>סומן ידנית</span>
      </span>
    );
  };

  const isOrderCorrect = useMemo(() => {
    let foundServing = false;
    for (const ing of selectedIngredients) {
      if (ing.isServingScenario) {
        foundServing = true;
      } else if (foundServing) {
        return false; // Non-serving-scenario ingredient appeared after a serving-scenario ingredient
      }
    }

    const standardIngs = selectedIngredients.filter(ing => !ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false);
    const servingIngs = selectedIngredients.filter(ing => ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false);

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
  /*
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
  */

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

    selectedIngredients.filter(ing => !ing.isReplaced && ing.showOnLabel !== false).forEach(ing => {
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
  // in real time whenever the statutory food name, commercial recipe name, or ingredients list changes.
  useEffect(() => {
    if (selectedIngredients.length === 0) return;
    
    let changed = false;
    const targetFoodName = (foodName && foodName.trim()) ? foodName.trim() : (name || '');
    
    const updatedIngredients = selectedIngredients.map(ing => {
      const isMatch = targetFoodName
        ? isIngredientInProductName(
            ing.nameHe,
            targetFoodName,
            [ing.originalName || '', ...(ing.originalNamesList || [])].filter(Boolean)
          )
        : false;
      let updatedSubIngredients = ing.subIngredients;
      let subChanged = false;
      if (ing.subIngredients && ing.subIngredients.length > 0) {
        const mappedSub = ing.subIngredients.map(sub => {
          const isSubMatch = targetFoodName ? isIngredientInProductName(sub.nameHe, targetFoodName) : false;
          if (isSubMatch && !sub.showQidOnLabel) {
            subChanged = true;
            return { ...sub, showQidOnLabel: true };
          }
          if (sub.qidManualOverride) {
            return sub;
          }
          if (!isSubMatch && sub.showQidOnLabel) {
            subChanged = true;
            return { ...sub, showQidOnLabel: false };
          }
          return sub;
        });
        if (subChanged) {
          updatedSubIngredients = mappedSub;
          changed = true;
        }
      }

      if (ing.qidManualOverride) {
        if (subChanged) {
          return {
            ...ing,
            subIngredients: updatedSubIngredients
          };
        }
        return ing;
      }

      if (isMatch && !ing.showQidOnLabel) {
        changed = true;
        return {
          ...ing,
          showQidOnLabel: true,
          subIngredients: updatedSubIngredients
        };
      }

      if (!isMatch && ing.showQidOnLabel) {
        changed = true;
        return {
          ...ing,
          showQidOnLabel: false,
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
  }, [foodName, name, selectedIngredients]);

  // Dynamic synchronization of composite sub-ingredients, nutrients, allergens and food details from foods database
  useEffect(() => {
    if (foods.length === 0 || selectedIngredients.length === 0) return;

    const cleanMissingName = (str: string | undefined): string =>
      (str || '')
        .replace(/\s*\(לא קיים במאגר\)\s*/g, '')
        .replace(/["'״׳]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();

    const stripSubQidFields = (subs: SubIngredient[] | undefined) =>
      (subs || []).map(({ showQidOnLabel, qidManualOverride, ...rest }: any) => rest);

    let changed = false;
    const updatedIngredients = selectedIngredients.map(ing => {
      const isMissingIng =
        (ing as any).matchStatus === 'none' ||
        String(ing.foodId || '').startsWith('temp_missing_') ||
        Boolean(ing.nameHe && ing.nameHe.includes('לא קיים במאגר'));

      const isRealDbFood = (f: Food) =>
        !String(f.id || '').startsWith('temp_missing_') &&
        !Boolean(f.nameHe && f.nameHe.includes('לא קיים במאגר'));

      let dbFood = foods.find(
        f => isRealDbFood(f) && (f.id === ing.foodId || (f.recipeId && f.recipeId === ing.foodId))
      );
      if (!dbFood && isMissingIng) {
        const targetCleanName = cleanMissingName((ing as any).rawName || ing.originalName || ing.nameHe);
        if (targetCleanName) {
          dbFood = foods.find(f => isRealDbFood(f) && cleanMissingName(f.nameHe) === targetCleanName);
        }
      }
      if (!dbFood) return ing;

      let ingChanged = false;
      const newIng = { ...ing };

      // 0. If this ingredient was previously marked as missing ("לא קיים במאגר") and now exists in foods, clear the missing indicator and link it
      if (isMissingIng) {
        const cleanedDbName = (dbFood.nameHe || '').replace(/\s*\(לא קיים במאגר\)\s*/g, '').trim();
        const cleanedIngName = (ing.nameHe || '').replace(/\s*\(לא קיים במאגר\)\s*/g, '').trim();
        const resolvedName = cleanedDbName || cleanedIngName;
        if (
          newIng.foodId !== dbFood.id ||
          newIng.nameHe !== resolvedName ||
          (newIng as any).matchStatus !== undefined
        ) {
          newIng.foodId = dbFood.id;
          newIng.nameHe = resolvedName;
          newIng.originalName = resolvedName;
          delete (newIng as any).matchStatus;
          (newIng as any).matchedFoodName = resolvedName;
          (newIng as any).matchedFoodSource = dbFood.source;
          ingChanged = true;
        }
      }

      // 1. Sync composite sub-ingredients (preserve recipe-level showQidOnLabel / qidManualOverride to avoid loop with QUID useEffect)
      const dbSubsCleanJson = JSON.stringify(stripSubQidFields(dbFood.subIngredients));
      const ingSubsCleanJson = JSON.stringify(stripSubQidFields(ing.subIngredients));
      if (
        dbSubsCleanJson !== ingSubsCleanJson ||
        Boolean(dbFood.isCompositeIngredient) !== Boolean(ing.isCompositeIngredient)
      ) {
        const existingSubs = ing.subIngredients || [];
        newIng.isCompositeIngredient = !!dbFood.isCompositeIngredient;
        newIng.subIngredients = (dbFood.subIngredients || []).map((dbSub, idx) => {
          const prevSub =
            existingSubs.find(s => s.id && dbSub.id && s.id === dbSub.id) ||
            existingSubs.find(s => s.nameHe === dbSub.nameHe) ||
            existingSubs[idx];
          return {
            ...dbSub,
            ...(prevSub?.showQidOnLabel !== undefined ? { showQidOnLabel: prevSub.showQidOnLabel } : {}),
            ...(prevSub?.qidManualOverride !== undefined ? { qidManualOverride: prevSub.qidManualOverride } : {}),
          };
        });
        ingChanged = true;
      }

      // 2. Sync nutrients & moisture/solids if updated in database (respecting any local nutrientOverrides)
      if (dbFood.nutrients && dbFood.nutrients.length > 0) {
        const overrides = (ing as any).nutrientOverrides as Record<string, number> | undefined;
        const expectedNutrients = overrides && Object.keys(overrides).length > 0
          ? dbFood.nutrients.map(n =>
              overrides[n.code] !== undefined ? { ...n, value: overrides[n.code] } : n
            )
          : dbFood.nutrients;
        const expectedNutrientsJson = JSON.stringify(expectedNutrients);
        const ingNutrientsJson = JSON.stringify(ing.nutrients || []);
        if (expectedNutrientsJson !== ingNutrientsJson) {
          const waterNutrient = expectedNutrients.find((n: any) => n.code === 'water_g');
          const water_100g = waterNutrient ? Number(waterNutrient.value) || 0 : 0;
          const solids = (newIng.weight || 0) * (1 - water_100g / 100);
          newIng.nutrients = expectedNutrients;
          newIng.water_100g = water_100g;
          newIng.solids = solids;
          ingChanged = true;
        }
      }

      // 3. Sync name if updated in database (do not overwrite imported similar annotations)
      const isAnnotatedSimilar = (newIng as any).matchStatus === 'similar' || newIng.nameHe?.includes('דומה במאגר');
      if (!isAnnotatedSimilar && dbFood.nameHe && dbFood.nameHe !== newIng.nameHe && (newIng.nameHe === newIng.originalName || !newIng.originalName)) {
        const cleanedDbName = dbFood.nameHe.replace(/\s*\(לא קיים במאגר\)\s*/g, '').trim();
        if (cleanedDbName && cleanedDbName !== newIng.nameHe) {
          newIng.nameHe = cleanedDbName;
          const stdName = dbFood.originalName || (dbFood as any).original_name || getStandardCatalogName(cleanedDbName);
          newIng.originalName = stdName || cleanedDbName;
          ingChanged = true;
        }
      }

      // 4. Sync allergens
      const dbContainsJson = JSON.stringify(dbFood.containsAllergens || []);
      const ingContainsJson = JSON.stringify(ing.containsAllergens || []);
      const dbMayJson = JSON.stringify(dbFood.mayContainAllergens || []);
      const ingMayJson = JSON.stringify(ing.mayContainAllergens || []);
      if (dbContainsJson !== ingContainsJson || dbMayJson !== ingMayJson) {
        newIng.containsAllergens = dbFood.containsAllergens || [];
        newIng.mayContainAllergens = dbFood.mayContainAllergens || [];
        ingChanged = true;
      }

      // 5. Sync labelDisplayDescription from database
      const dbLabelDesc = (dbFood.labelDisplayDescription || '').trim();
      const ingLabelDesc = (ing.labelDisplayDescription || '').trim();
      if (dbLabelDesc !== ingLabelDesc) {
        newIng.labelDisplayDescription = dbLabelDesc;
        ingChanged = true;
      }

      if (ingChanged) {
        changed = true;
        return newIng;
      }
      return ing;
    });

    if (changed) {
      setSelectedIngredients(updatedIngredients);
    }
  }, [foods, selectedIngredients]);

  // Handle newly created ingredient from search (skip if created inside the Document Import Modal)
  useEffect(() => {
    if (isDocumentImportModalOpen) return;
    if (newlyCreatedIngredient && onClearNewlyCreatedIngredient) {
      const cleanName = (str: string | undefined) =>
        (str || '').replace(/\s*\(לא קיים במאגר\)\s*/g, '').replace(/["'״׳]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
      const newCleanName = cleanName(newlyCreatedIngredient.nameHe);

      const alreadyExistsOrMissingMatch = selectedIngredients.some(ing => {
        if (ing.foodId === newlyCreatedIngredient.id) return true;
        const isMissing = (ing as any).matchStatus === 'none' || String(ing.foodId || '').startsWith('temp_missing_') || Boolean(ing.nameHe && ing.nameHe.includes('לא קיים במאגר'));
        if (isMissing && newCleanName && cleanName((ing as any).rawName || ing.originalName || ing.nameHe) === newCleanName) {
          return true;
        }
        return false;
      });

      if (!alreadyExistsOrMissingMatch) {
        addIngredient(newlyCreatedIngredient);
      }
      onClearNewlyCreatedIngredient();
      setSearchTerm('');
    }
  }, [newlyCreatedIngredient, onClearNewlyCreatedIngredient, selectedIngredients, isDocumentImportModalOpen]);

  useEffect(() => {
    if (initialRecipe) {
      setCurrentRecipeId(initialRecipe.id);
      setName(initialRecipe.name);
      setFoodName(initialRecipe.foodName || '');
      setShowCommercialNameOnLabel(initialRecipe.showCommercialNameOnLabel ?? (initialRecipe.labelConfig as any)?.showCommercialNameOnLabel ?? true);
      setShowFoodNameOnLabel(initialRecipe.showFoodNameOnLabel ?? (initialRecipe.labelConfig as any)?.showFoodNameOnLabel ?? true);
      setIngredientWeightUnit(initialRecipe.ingredientWeightUnit || 'g');
      setNetWeight(initialRecipe.netWeight);
      setPackageNetWeight(initialRecipe.packageNetWeight ?? (initialRecipe.labelConfig as any)?.packageNetWeight ?? initialRecipe.packagingWeightGrams ?? 0);
      setPackageNetWeightUnit(initialRecipe.packageNetWeightUnit ?? (initialRecipe.labelConfig as any)?.packageNetWeightUnit ?? (initialRecipe.isLiquid ? 'ml' : 'g'));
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
        const waterNutrient = ing.nutrients?.find(n => n.code === 'water_g');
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
        setIsPrintFontStandardsEnabled(initialRecipe.labelConfig.printFontStandardsEnabled ?? true);
        setCalorieCalculationMethod(initialRecipe.labelConfig.calorieCalculationMethod === 'lab' ? 'lab' : 'formulated');
        setUseLabValues(initialRecipe.labelConfig.useLabValues || {});
        setLabValues(initialRecipe.labelConfig.labValues || {});
        setUseServingLabValues(initialRecipe.labelConfig.useServingLabValues || {});
        setServingLabValues(initialRecipe.labelConfig.servingLabValues || {});
      }
      const recipeWsId = (initialRecipe as any)?.workspaceId || 'none';
      setActiveWsId(recipeWsId);
      const initialContains = initialRecipe.containsAllergens || (initialRecipe as any).contains_allergens || [];
      const initialMay = initialRecipe.mayContainAllergens || (initialRecipe as any).may_contain_allergens || [];
      setContainsAllergens(initialContains);
      const mergedInitialMay = Array.from(new Set([
        ...initialMay.filter((id: string) => !initialContains.includes(id)),
        ...(recipeWsId !== 'none' ? activeWorkspaceAllergens.filter(id => !initialContains.includes(id)) : [])
      ]));
      setMayContainAllergens(mergedInitialMay);
      initialContainsRef.current = initialContains;
      initialMayRef.current = mergedInitialMay;
      setManuallySelectedAllergens(new Set(mergedInitialMay));
      if (mergedInitialMay.length > 0) {
        setIsPrintAllergensEnabled(true);
      }
      setAllergenExplanations(initialRecipe.allergenExplanations || {});

      // Recover and register custom allergens from initialRecipe and its ingredients
      try {
        const allReferencedAllergenIds = new Set<string>([
          ...initialContains,
          ...mergedInitialMay,
          ...((initialRecipe.ingredients || []) as any[]).flatMap((ing: any) => [
            ...(ing.containsAllergens || []),
            ...(ing.mayContainAllergens || [])
          ])
        ]);

        const masterAllergenIds = new Set(allergens.map(a => a.id));
        const extraCustomAllergens: AllergenMaster[] = [];
        allReferencedAllergenIds.forEach(id => {
          if (!id || id === '?' || id === 'undefined' || id === 'null' || masterAllergenIds.has(id)) return;
          const matchingIng = (initialRecipe.ingredients || []).find(
            (ing: any) => (ing.containsAllergens || []).includes(id) || (ing.mayContainAllergens || []).includes(id)
          );
          const ingName = matchingIng ? `${matchingIng.nameHe || ''} ${matchingIng.originalName || ''}`.toLowerCase() : '';

          let nameHe = SUB_ALLERGENS_MAP_HE[id];
          if (!nameHe) {
            if (id === 'coconut' || id.toLowerCase().includes('coconut') || id.includes('קוקוס') || ingName.includes('קוקוס')) {
              nameHe = 'קוקוס';
            } else if (id.startsWith('custom-allergen-') || id.startsWith('custom_allergen_')) {
              nameHe = 'אלרגן מותאם';
            } else {
              nameHe = id;
            }
          }

          extraCustomAllergens.push({
            id,
            name_he: nameHe,
            name_en: nameHe === 'קוקוס' ? 'Coconut' : nameHe,
            eu_ref_code: 'Custom',
            is_active: true
          });
        });

        if (extraCustomAllergens.length > 0) {
          setCustomAllergens(prev => {
            const combined = [...prev];
            extraCustomAllergens.forEach(eca => {
              if (!combined.some(c => c.id === eca.id)) combined.push(eca);
            });
            return combined;
          });
        }
      } catch (err) {
        console.warn("Could not recover custom allergens from initialRecipe:", err);
      }

      setSelectedDeclarations(initialRecipe.declarations || []);
      setManuallyUnselectedDeclarations(new Set());
      if (initialRecipe.declarations && Array.isArray(initialRecipe.declarations)) {
        const masterIds = new Set(declarations.map(d => d.id));
        const extraCustoms: Declaration[] = [];
        initialRecipe.declarations.forEach(item => {
          if (!masterIds.has(item)) {
            extraCustoms.push({ id: item, text: item, category: 'custom' });
          }
        });
        if (extraCustoms.length > 0) {
          setCustomDeclarations(prev => {
            const combined = [...prev];
            extraCustoms.forEach(ec => {
              if (!combined.some(c => c.id === ec.id)) combined.push(ec);
            });
            return combined;
          });
        }
      }
      
      // New weights and output fields
      setProductionDate(initialRecipe.productionDate || '');
      setBestBeforeDays(initialRecipe.bestBeforeDays);
      setKosherCertification(initialRecipe.kosherCertification || '');
      const loadedKosherCerts = (Array.isArray(initialRecipe.kosherCertifications) && initialRecipe.kosherCertifications.length > 0)
        ? initialRecipe.kosherCertifications
        : (initialRecipe.kosherCertification ? [initialRecipe.kosherCertification] : []);
      setKosherCertifications(loadedKosherCerts);
      setKosherType(initialRecipe.kosherType || null);
      setSku(initialRecipe.sku || '');
      setCompanyName(initialRecipe.companyName || (initialRecipe as any)?.company_name || '');
      setPackagingWeightGrams(initialRecipe.packagingWeightGrams);
      setRecipeEntities(initialRecipe.entities || []);
      setUseByDays(initialRecipe.useByDays);
      setShelfLifeAfterOpeningDays(initialRecipe.shelfLifeAfterOpeningDays);
      setProductDescription(initialRecipe.productDescription || '');
      setServingProductDescription(initialRecipe.servingProductDescription || '');
      setLabelInstructions(initialRecipe.labelInstructions || '');
      setLabelNotes(initialRecipe.labelNotes ?? (initialRecipe.labelConfig as any)?.labelNotes ?? '');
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
      if (initialRecipe.complianceResult && initialRecipe.name) {
        const initW = initialRecipe.netWeight && initialRecipe.netWeight > 0 ? initialRecipe.netWeight : (initialRecipe.totalWeight || 0);
        const initKey = getComplianceCacheKey(initialRecipe.name, initialRecipe.ingredients || [], activeStd, initW);
        complianceCacheRef.current.set(initKey, initialRecipe.complianceResult);
      }
      setNameBeforeCompliance(null);
    } else {
      setCurrentRecipeId(undefined);
      setName('');
      setFoodName('');
      setShowCommercialNameOnLabel(true);
      setShowFoodNameOnLabel(true);
      setNetWeight(undefined);
      setPackageNetWeight(undefined);
      setPackageNetWeightUnit('g');
      setSelectedCookingFactorId('');
      setSelectedFoodCategoryId('');
      setSelectedIngredients([]);
      setExpandedIngredientIndices([]);
      setIsCompositeIngredient(false);
      setLinkedFoodId(undefined);
      setContainsAllergens([]);
      setActiveWsId('none');
      setMayContainAllergens([]);
      setManuallySelectedAllergens(new Set());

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
      setCompanyName('');
      setPackagingWeightGrams(undefined);
      setRecipeEntities([]);
      setUseByDays(undefined);
      setShelfLifeAfterOpeningDays(undefined);
      setProductDescription('');
      setLabelInstructions('');
      setLabelNotes('');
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
      setIngredientWeightUnit('g');
    }
    setNavigationMode('stepped');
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
         const totalWater = selectedIngredients.filter(ing => !ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false).reduce((sum, ing) => sum + (ing.weight * (ing.water_100g || 0) / 100), 0);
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
      .filter(ing => ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false)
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
    return parseFloat((Math.abs(totalWeight - currentNet) / totalWeight * 100).toFixed(2));
  }, [totalWeight, netWeight]);

  const calculatedServingLossPercentage = useMemo(() => {
    if (servingScenarioIngredientsGross <= 0) return 0;
    const currentServingNet = servingNetWeight !== undefined ? servingNetWeight : servingGross;
    return parseFloat((Math.abs(servingGross - currentServingNet) / servingScenarioIngredientsGross * 100).toFixed(2));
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
      if (netWeight !== undefined && totalWeight > 0) {
        if (netWeight > totalWeight) {
          setProcessChangeDirection('gain');
        } else if (netWeight < totalWeight) {
          setProcessChangeDirection('loss');
        }
      }
    }
  }, [calculatedLossPercentage, recipeOverrideMode, netWeight, totalWeight]);

  // Sync manualServingLossPercent when in net mode or calculated changes
  useEffect(() => {
    if (servingOverrideMode === 'net') {
      setManualServingLossPercent(calculatedServingLossPercentage);
    }
  }, [calculatedServingLossPercentage, servingOverrideMode]);

  // Apply manualLossPercent to netWeight when in loss mode
  useEffect(() => {
    if (recipeOverrideMode === 'loss' && manualLossPercent !== undefined && totalWeight > 0) {
      if (manualLossPercent === 0) {
        if (netWeight !== undefined) {
          setNetWeight(undefined);
        }
        return;
      }
      const factor = processChangeDirection === 'gain'
        ? 1 + (manualLossPercent / 100)
        : 1 - (manualLossPercent / 100);
      const computedNet = Math.round(totalWeight * factor);
      if (computedNet !== netWeight) {
        setNetWeight(computedNet);
      }
    }
  }, [recipeOverrideMode, manualLossPercent, totalWeight, netWeight, processChangeDirection]);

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
         const totalWaterServing = selectedIngredients.filter(ing => ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false).reduce((sum, ing) => sum + (ing.weight * (ing.water_100g || 0) / 150), 0);
         // Divide by 100 (corrected standard formula math)
         const correctedTotalWaterServing = selectedIngredients.filter(ing => ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false).reduce((sum, ing) => sum + (ing.weight * (ing.water_100g || 0) / 100), 0);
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
    if (activeEditingColumn === 'percentage') {
      return;
    }
    const calculatedWeight = selectedIngredients
      .filter(ing => !ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false)
      .reduce((sum, ing) => sum + (ing.weight || 0), 0);
    
    // Only update if the difference is significant (more than 0.01)
    if (Math.abs(totalWeight - calculatedWeight) > 0.01) {
      setTotalWeight(Math.round(calculatedWeight * 1000) / 1000);
    }
  }, [selectedIngredients, totalWeight, activeEditingColumn]);

  const totalSolids = useMemo(() => {
    return selectedIngredients
      .filter(ing => !ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false)
      .reduce((sum, ing) => sum + (ing.solids || 0), 0);
  }, [selectedIngredients]);

  const servingTotalSolids = useMemo(() => {
    const baseSolids = totalSolids;
    const servingIngSolids = selectedIngredients
      .filter(ing => ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false)
      .reduce((sum, ing) => sum + (ing.solids || 0), 0);
    return baseSolids + servingIngSolids;
  }, [totalSolids, selectedIngredients]);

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
      setError(`חוסר היתכנות פיזיקלית: המשקל הסופי (${netWeight} גרם) אינו יכול להיות קטן מסך המוצקים (${Math.round(totalSolids)} גרם)`);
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

      const nameTargets = [f.nameHe, f.nameEn, f.originalName].filter(Boolean);
      const aliasTargets = sanitizeFoodAliases(f.nameHe, f.aliases);

      const nameEval = evaluateSearchMatch(searchTerm, nameTargets);
      const aliasEval = evaluateSearchMatch(searchTerm, aliasTargets);

      if (!nameEval.matched && !aliasEval.matched) return null;

      const isNameMatch = nameEval.matched;
      const score = isNameMatch ? nameEval.score : aliasEval.score;

      return { 
        type: 'food' as const, 
        data: f,
        matchedName: f.nameHe || f.nameEn || '',
        score,
        isNameMatch
      };
    }).filter((item): item is NonNullable<typeof item> => item !== null);

    const additiveResults = additives.map(a => {
      const evalResult = evaluateSearchMatch(searchTerm, [a.e_number, a.name_he, a.name_en]);
      if (!evalResult.matched) return null;

      return { 
        type: 'additive' as const, 
        data: a, 
        matchedName: `${a.e_number} - ${a.name_he}`,
        score: evalResult.score,
        isNameMatch: true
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

    // Sort unique results:
    // 1. Prioritize results matching by ingredient name first, then results matching by additional aliases
    // 2. Sort by relevance score within the same tier
    // 3. Fallback to alphabetical primary names
    uniqueResults.sort((a, b) => {
      const aIsName = a.isNameMatch ? 1 : 0;
      const bIsName = b.isNameMatch ? 1 : 0;
      if (aIsName !== bIsName) {
        return bIsName - aIsName;
      }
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

      const activeAllergensWithTerms = expandedAllergens
        .filter(a => a.id && a.is_active !== false)
        .map(a => ({
          allergen: a,
          id: a.id!,
          terms: extractAllergenSearchTerms(a)
        }))
        .filter(entry => entry.terms.length > 0);

      selectedIngredients.filter(ing => !ing.isReplaced && !ing.isServingScenario && ing.showOnLabel !== false).forEach(ing => {
        // 1. System text & keyword analysis (CONTAINS ONLY — "מכיל בלבד")
        const food = foods.find(f => f.id === ing.foodId);
        const ingName = ing.nameHe.toLowerCase();
        const isSoyMilkProduct = ingName.includes('חלב סויה') || ingName.includes('משקה סויה') || ingName.includes('מעדן סויה');
        const allMainTexts = getIngredientAndSubIngredientNames(ing, food)
          .map(t => extractMainIngredientContent(t))
          .filter(Boolean);

        // Find all allergens potentially triggered by keywords or allergen names in this ingredient
        const triggeredByKeywords = new Set<string>();
        const exemptedAllergens = new Set<string>();
        const triggerReasonByAllergen: Record<string, string> = {};

        allMainTexts.forEach(mainTxt => {
          const txtLower = mainTxt.toLowerCase();

          allergenKeywords.forEach(kw => {
            if (isKeywordMatched(txtLower, kw.keyword, kw.allergen_id as string)) {
              if (isSoyMilkProduct && (kw.allergen_id === '7' || kw.keyword === 'חלב')) return;
              const subId = getSubAllergenId(kw.allergen_id as string, kw.keyword);
              if (kw.is_exemption) {
                exemptedAllergens.add(subId);
                exemptedAllergens.add(kw.allergen_id as string);
              } else {
                triggeredByKeywords.add(subId);
                if (!triggerReasonByAllergen[subId]) triggerReasonByAllergen[subId] = kw.keyword;
              }
            }
          });

          activeAllergensWithTerms.forEach(({ id: allergenId, terms }) => {
            const parentId = allergenId.startsWith('1_') ? '1' : allergenId.startsWith('8_') ? '8' : allergenId;
            if (exemptedAllergens.has(allergenId) || exemptedAllergens.has(parentId)) return;
            if (allergenId === '7' && (isSoyMilkProduct || /(?:חלב|משקה|מעדן)\s*סויה/.test(txtLower))) return;

            const matchedTerm = terms.find(term => isAllergenTermMatchedInText(txtLower, term, allergenId));
            if (matchedTerm) {
              triggeredByKeywords.add(allergenId);
              if (!triggerReasonByAllergen[allergenId]) triggerReasonByAllergen[allergenId] = matchedTerm;
            }
          });

          if (/(?:מוצר|מוצרי|מצור)\s*חלב/.test(txtLower)) {
            triggeredByKeywords.add('7');
          }

          if (/(?:חלב|משקה|מעדן)\s*סויה/.test(txtLower)) {
            triggeredByKeywords.add('6');
            triggeredByKeywords.delete('7');
          }
        });

        triggeredByKeywords.forEach(allergenId => {
          const parentId = allergenId.startsWith('1_') ? '1' : allergenId.startsWith('8_') ? '8' : allergenId;
          if (!exemptedAllergens.has(allergenId) && !exemptedAllergens.has(parentId)) {
            if (allergenId === '7' && isSoyMilkProduct) return;
            const allergen = expandedAllergens.find(a => a.id === allergenId);
            if (allergen && allergen.id) {
              if (!nextContains.includes(allergen.id)) {
                nextContains.push(allergen.id);
                // Remove from may contain if it was there
                const mcIdx = nextMayContain.indexOf(allergen.id);
                if (mcIdx !== -1) nextMayContain.splice(mcIdx, 1);

                nextExplanations[allergen.id] = {
                  source: 'ingredient',
                  explanation: `מרכיב "${ing.nameHe}" מכיל אלרגן זה (${triggerReasonByAllergen[allergenId] || allergen.name_he})`
                };
              }
            }
          }
        });
      });

      selectedIngredients.filter(ing => !ing.isReplaced && !ing.isServingScenario && ing.showOnLabel !== false).forEach(ing => {
        const ingName = ing.nameHe.toLowerCase();
        const isSoyMilkProduct = ingName.includes('חלב סויה') || ingName.includes('משקה סויה') || ingName.includes('מעדן סויה');
        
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
          if (isSoyMilkProduct && allergenId === '7') return;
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

      const uniqueContains = Array.from(new Set(nextContains));
      setContainsAllergens(uniqueContains);
      setMayContainAllergens(Array.from(new Set(nextMayContain)).filter(id => !uniqueContains.includes(id)));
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
      const ingredientList = selectedIngredients.filter(i => !i.isReplaced && !i.isServingScenario && i.showOnLabel !== false).map(i => `${i.nameHe} (${i.weight}g)`).join(', ');
      
      const prompt = `You are a food safety team expert in food labeling standard ${activeStd === '1169' ? 'EU 1169' : 'SI 1145'}.
Analyze the following ingredient list and predict ALL potential allergens contained (contains) or potentially present by cross-contamination (may contain) according to the standard.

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
      selectedIngredients.filter(ing => !ing.isReplaced && !ing.isServingScenario && ing.showOnLabel !== false).forEach(ing => {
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
      notify.error(friendlyError);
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
      const ingredientList = selectedIngredients.filter(i => !i.isReplaced && !i.isServingScenario && i.showOnLabel !== false).map(i => `${i.nameHe} (${i.weight}g)`).join(', ');
      const nutrientSummaryPer100: Record<string, number> = {};
      const per100Factor = 100 / (netWeight || totalWeight);
      
      Object.entries(nutrientsSummary).forEach(([code, val]) => {
        nutrientSummaryPer100[code] = (val as number) * per100Factor;
      });

      const prompt = `You are a food regulatory expert specializing in ${activeStd === '1169' ? 'European Standard EU 1169' : 'Israeli Standard 1145 (SI 1145)'} for food labeling.
      Task: Analyze the recipe and its nutrients (presented per 100g of final product) and determine which health declarations, warnings, or labeling requirements apply based on ${activeStd === '1169' ? 'EU 1169' : 'SI 1145'}.
      
      Recipe name: "${name}"
      
      Constituent Elements:
      - Ingredients (scaled for full batch): ${ingredientList}
      - Selected Allergens: ${containsAllergens.map(id => expandedAllergens.find(a => a.id === id)?.name_he).filter(Boolean).join(', ')}
      - Nutrient Values (PER 100g of final product): ${JSON.stringify(nutrientSummaryPer100)}
      - Final Product Net Weight: ${netWeight || totalWeight}g
      
      Available Declarations in our system:
      ${allDeclarations.map(d => `- ${d.text} (ID: ${d.id})`).join('\n')}
      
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
            if (!next.includes(id) && !manuallyUnselectedDeclarations.has(id)) {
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
      notify.error(friendlyError);
    } finally {
      setIsDeclarationAiLoading(false);
    }
  };

  const analyzeProducersWithAi = async () => {
    if (onAiAnalysisRun) {
      const allowed = await onAiAnalysisRun();
      if (!allowed) return;
    }

    setIsProducerAiLoading(true);
    setProducerAiRecommendation(null);
    setAiError(null);
    try {
      const prompt = `You are a food regulatory labeling expert specializing in Israeli Standard SI 1145 (ת"י 1145) for manufacturer/marketer/importer/origin details.
Recipe Name: "${name}"
Current Registered Entities: ${JSON.stringify(recipeEntities)}

Task: Analyze the current registered entities for this recipe according to Israeli Standard SI 1145 requirements:
1. Every food product must clearly state manufacturer/marketer/importer/packer and country of origin details.
2. If manufactured locally in Israel, it must state manufacturer name and full Israeli address.
3. If imported, it must state importer name and Israeli address, plus country of origin ("מיוצר ב...").
4. If marketer, it must state "מיוצר עבור..." or "משווק על ידי...".
5. Provide actionable recommendations or missing required entity types in Hebrew.

Format response as raw JSON:
{
  "recommendations": "המלצות בעברית לגבי תאימות לתקן 1145, חסרים או תיקונים נדרשים בסימון היצרן/המשווק/היבואן/ארץ הייצור"
}
`;

      const aiResponse = await callAiAnalyze(prompt, { responseMimeType: "application/json" });
      const parsed = JSON.parse(aiResponse.text || aiResponse.result || "{}");
      if (parsed.recommendations) {
        setProducerAiRecommendation(parsed.recommendations);
      } else {
        setProducerAiRecommendation("כל גורמי היצרן/משווק שנרשמו נבדקו ונמצאו תואמים לדרישות תקן ת\"י 1145.");
      }
    } catch (error: any) {
      console.error("AI Producer analysis failed:", error);
      const friendlyError = formatAiError(error);
      setAiError(friendlyError);
      notify.error(friendlyError);
    } finally {
      setIsProducerAiLoading(false);
    }
  };

    const renderEntityDetailModal = () => {
    if (!detailModalEntity) return null;

    const typeLabel = detailModalEntity.type === 'manufacturer' ? 'יצרן' :
                      detailModalEntity.type === 'marketer' ? 'חברה משווקת' :
                      detailModalEntity.type === 'packer' ? 'חברה שארזה' :
                      detailModalEntity.type === 'importer' ? 'יבואן' : 'ארץ ייצור';

    const typeRuleDesc = detailModalEntity.type === 'manufacturer' 
      ? 'חובה לציין את שם היצרן וכתובתו המלאה בישראל (רחוב, מספר בית, עיר, טלפון).'
      : detailModalEntity.type === 'marketer'
      ? 'כאשר המוצר מיוצר עבור משווק/מותג פרטי, יופיע בתווית "מיוצר עבור" או "משווק על ידי" בצירוף כתובת המשווק בישראל.'
      : detailModalEntity.type === 'packer'
      ? 'כאשר המוצר נארז מחדש בישראל, יופיע בתווית "נארז על ידי" או "ארוז על ידי" בתוספת שם האורז וכתובתו.'
      : detailModalEntity.type === 'importer'
      ? 'במוצר מיובא, חובה לציין את שם היבואן וכתובתו בישראל בצד ארץ הייצור.'
      : 'חובה לציין את ארץ הייצור המקורית של המוצר ("מיוצר ב...").';

    return (
      <AnimatePresence>
        <div className="fixed inset-0 z-[120000] flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm pointer-events-auto" dir="rtl">
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl p-6 sm:p-8 border border-stone-100 text-right space-y-6"
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-emerald-100 text-emerald-700 rounded-2xl flex items-center justify-center border border-emerald-200 shrink-0">
                  <Building2 className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-[10px] font-black px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-full border border-emerald-200 uppercase tracking-wider">
                    {typeLabel}
                  </span>
                  <h3 className="text-lg font-black text-stone-900 mt-1">{detailModalEntity.name}</h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailModalEntity(null)}
                className="p-2 text-stone-400 hover:text-stone-600 hover:bg-stone-100 rounded-xl transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="bg-stone-50 p-4 rounded-2xl border border-stone-200/80 space-y-1">
                <span className="text-[10px] font-black text-stone-400 uppercase tracking-wider block">כתובת ופרטי התקשרות הרשומים</span>
                <p className="text-sm font-bold text-stone-800">{detailModalEntity.address || 'לא צוינה כתובת'}</p>
              </div>

              <div className="bg-emerald-50/70 p-4 rounded-2xl border border-emerald-200/80 space-y-1">
                <div className="flex items-center gap-1.5 text-emerald-900 mb-1">
                  <Info className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span className="text-xs font-black">דרישת תקן ת"י 1145 לסוג גורם זה</span>
                </div>
                <p className="text-xs text-emerald-900/90 leading-relaxed font-medium">{typeRuleDesc}</p>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => setDetailModalEntity(null)}
                className="w-full py-3 bg-stone-900 hover:bg-stone-800 text-white font-black rounded-xl text-xs transition-all shadow-md cursor-pointer"
              >
                סגור פירוט
              </button>
            </div>
          </motion.div>
        </div>
      </AnimatePresence>
    );
  };

  const renderSettingsEntityModal = () => {
    if (!showSettingsEntityModal) return null;

    let businessesList: BusinessProfile[] = [];
    try {
      const saved = localStorage.getItem('saas_businesses');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          businessesList = parsed;
        }
      }
    } catch (e) {
      console.warn('Failed parsing saas_businesses:', e);
    }

    const defaultBizId = localStorage.getItem('saas_default_business_id') || (businessesList.find(b => b.isDefault)?.id || (businessesList[0]?.id || ''));

    if (businessesList.length === 0) {
      const orgName = localStorage.getItem('saas_org_name') || 'מעבדת פיתוח מזון NutriLabs';
      const orgAddress = localStorage.getItem('saas_org_address') || 'דרך מנחם בגין 121, תל אביב';
      const orgPhone = localStorage.getItem('saas_org_phone') || '';
      const orgEmail = localStorage.getItem('saas_org_email') || '';
      const orgId = localStorage.getItem('saas_org_id') || '';
      businessesList = [{
        id: 'default',
        name: orgName,
        address: orgAddress,
        phone: orgPhone,
        email: orgEmail,
        orgId: orgId,
        isDefault: true
      }];
    }

    const currentBizId = selectedEntityBusinessId || defaultBizId;
    const activeBiz = businessesList.find(b => b.id === currentBizId) || businessesList[0];

    const formattedAddress = (includePhoneInSettingsAddress && activeBiz.phone)
      ? `${activeBiz.address || ''} | טלפון: ${activeBiz.phone}`
      : (activeBiz.address || '');

    const handleAddDirectly = () => {
      const newEnt: EntityDetail = {
        id: `entity-${Date.now()}`,
        type: settingsSelectedType,
        name: activeBiz.name,
        address: formattedAddress,
      };
      setRecipeEntities(prev => [...prev, newEnt]);
      setShowSettingsEntityModal(false);
    };

    const handleLoadToForm = () => {
      setNewEntity({
        type: settingsSelectedType,
        name: activeBiz.name,
        address: formattedAddress,
      });
      setShowSettingsEntityModal(false);
    };

    return (
      <AnimatePresence>
        <div className="fixed inset-0 z-[120000] flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm pointer-events-auto" dir="rtl">
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl p-6 sm:p-8 border border-stone-100 text-right space-y-5"
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-emerald-100 text-emerald-700 rounded-2xl flex items-center justify-center border border-emerald-200 shrink-0">
                  <Building2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-black text-stone-900">הוספת גורם מתוך הגדרות העסק</h3>
                  <p className="text-xs text-stone-500 font-medium">בחר עסק מתוך הפרופילים המוגדרים והוסף אותו לתווית</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSettingsEntityModal(false)}
                className="p-2 text-stone-400 hover:text-stone-600 hover:bg-stone-100 rounded-xl transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* בחירת עסק כאשר יש יותר מעסק אחד */}
            {businessesList.length > 1 && (
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-stone-700 block">
                  בחר עסק ({businessesList.length} עסקים מוגדרים):
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto p-1">
                  {businessesList.map(biz => {
                    const isSelected = biz.id === activeBiz.id;
                    const isDef = biz.isDefault || biz.id === defaultBizId;
                    return (
                      <button
                        key={biz.id}
                        type="button"
                        onClick={() => setSelectedEntityBusinessId(biz.id)}
                        className={`p-3 rounded-xl border text-right transition-all cursor-pointer flex flex-col justify-between ${
                          isSelected 
                            ? 'bg-emerald-50 border-emerald-500 shadow-xs ring-2 ring-emerald-500/20' 
                            : 'bg-stone-50/60 border-stone-200 hover:border-stone-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-black text-xs text-stone-900 truncate">{biz.name}</span>
                          {isDef && (
                            <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 shrink-0 flex items-center gap-0.5">
                              <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-600" /> ברירת מחדל
                            </span>
                          )}
                        </div>
                        {biz.orgId && <span className="text-[10px] font-mono text-stone-400 mt-0.5">ח.פ: {biz.orgId}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Details Preview from Selected Business */}
            <div className="bg-stone-50 p-4 rounded-2xl border border-stone-200/80 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black text-emerald-700 uppercase tracking-wider block">
                  פרטי העסק הנבחר
                </span>
                {(activeBiz.isDefault || activeBiz.id === defaultBizId) && (
                  <span className="text-[10px] font-black text-amber-700 bg-amber-100/80 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <Star className="w-3 h-3 fill-amber-500 text-amber-600" /> עסק ראשי
                  </span>
                )}
              </div>
              <div className="text-sm font-black text-stone-900">{activeBiz.name}</div>
              {activeBiz.address && (
                <div className="text-xs text-stone-600 font-medium leading-relaxed">{activeBiz.address}</div>
              )}
              {activeBiz.phone && (
                <div className="text-xs text-stone-500 font-medium">טלפון: {activeBiz.phone}</div>
              )}
              {activeBiz.email && (
                <div className="text-xs text-stone-500 font-medium">דוא״ל: {activeBiz.email}</div>
              )}
              {activeBiz.orgId && (
                <div className="text-[11px] text-stone-400 font-medium">ח.פ / עוסק מורשה: {activeBiz.orgId}</div>
              )}
            </div>

            {/* Role / Entity Type Selection */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-stone-700 block">בחר תפקיד להוספה בתווית:</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { type: 'manufacturer', label: 'יצרן (מיוצר ע״י)' },
                  { type: 'marketer', label: 'חברה משווקת (מיוצר עבור)' },
                  { type: 'packer', label: 'חברה שארזה (נארז ע״י)' },
                  { type: 'importer', label: 'יבואן (מיובא ע״י)' },
                ].map(opt => (
                  <button
                    key={opt.type}
                    type="button"
                    onClick={() => setSettingsSelectedType(opt.type as any)}
                    className={`px-3 py-2.5 rounded-xl text-xs font-bold border transition-all text-right cursor-pointer ${
                      settingsSelectedType === opt.type
                        ? 'bg-emerald-50 border-emerald-400 text-emerald-900 shadow-sm ring-1 ring-emerald-400'
                        : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Phone option toggle */}
            {activeBiz.phone && (
              <label className="flex items-center gap-2 cursor-pointer select-none bg-stone-50/70 p-2.5 rounded-xl border border-stone-200/60">
                <input
                  type="checkbox"
                  checked={includePhoneInSettingsAddress}
                  onChange={(e) => setIncludePhoneInSettingsAddress(e.target.checked)}
                  className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                />
                <span className="text-xs font-medium text-stone-700">כלול מספר טלפון בפרטי הכתובת בתווית</span>
              </label>
            )}

            {/* Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-stone-100 flex-wrap">
              <button
                type="button"
                onClick={() => setShowSettingsEntityModal(false)}
                className="px-3.5 py-2 text-xs font-bold text-stone-500 hover:text-stone-700 hover:bg-stone-100 rounded-xl transition-all cursor-pointer"
              >
                ביטול
              </button>
              <button
                type="button"
                onClick={handleLoadToForm}
                className="px-3.5 py-2 text-xs font-bold text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-xl transition-all cursor-pointer"
              >
                העתק לטופס
              </button>
              <button
                type="button"
                onClick={handleAddDirectly}
                className="px-4 py-2 text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md shadow-emerald-200 transition-all active:scale-95 cursor-pointer"
              >
                הוסף ישירות למתכון
              </button>
            </div>
          </motion.div>
        </div>
      </AnimatePresence>
    );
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
      const servingIngredients = selectedIngredients.filter(ing => ing.isServingScenario && !ing.isReplaced);
      servingIngredients.forEach(ing => {
        const n = ing.nutrients?.find((nu: any) => (nu.code || nu.id) === nutrientId) as any;
        const valPer100 = n ? (n.value !== undefined ? n.value : (n.amount ?? 0)) : 0;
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
        const n = ing.nutrients?.find((nu: any) => (nu.code || nu.id) === nutrientId) as any;
        const valPer100 = n ? (n.value !== undefined ? n.value : (n.amount ?? 0)) : 0;
        return sum + ((valPer100 * (ing.weight || 0)) / 100);
      }, 0);

      currentNetWeight = servingNetWeight !== undefined ? servingNetWeight : totalRawWeight;
      const weightLost = totalRawWeight - currentNetWeight;
      weightLostMessage = weightLost > 0
        ? ` הפער של ${Math.abs(weightLost).toFixed(0)} גרם (כ-${(((Math.abs(weightLost))/totalRawWeight)*100).toFixed(1)}%) נובע מאיבוד או ספיחת נוזלים בתרחיש המנה.`
        : " משקל המנה הסופי זהה למשקל רכיבי המנה.";
    } else {
      // --- Base Recipe Calculations ---
      const baseIngredients = selectedIngredients.filter(ing => !ing.isServingScenario && !ing.isReplaced);
      baseIngredients.forEach(ing => {
        const n = ing.nutrients?.find((nu: any) => (nu.code || nu.id) === nutrientId) as any;
        const valPer100 = n ? (n.value !== undefined ? n.value : (n.amount ?? 0)) : 0;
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
        const n = ing.nutrients?.find((nu: any) => (nu.code || nu.id) === nutrientId) as any;
        const valPer100 = n ? (n.value !== undefined ? n.value : (n.amount ?? 0)) : 0;
        return sum + ((valPer100 * (ing.weight || 0)) / 100);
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
            const n = ing.nutrients?.find((nu: any) => (nu.code || nu.id) === nutId) as any;
            const val = n ? (n.value !== undefined ? n.value : (n.amount ?? 0)) : 0;
            return sum + (val * (ing.weight || 0) / 100);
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
            const n = ing.nutrients?.find((nu: any) => (nu.code || nu.id) === nutId) as any;
            const val = n ? (n.value !== undefined ? n.value : (n.amount ?? 0)) : 0;
            return sum + (val * (ing.weight || 0) / 100);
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
              <div className="bg-stone-50 rounded-[2rem] border border-stone-200 overflow-x-auto shadow-sm">
                <table className="w-full text-right text-sm border-collapse font-sans">
                  <thead>
                    <tr className="bg-stone-100 border-b border-stone-200 font-sans">
                      <th className="py-2 px-3 font-black text-stone-600 text-right font-sans sticky top-0 right-0 z-20 bg-stone-100">רכיב</th>
                      <th className="py-2 px-3 font-black text-stone-600 text-center font-sans sticky top-0 right-[56px] z-20 bg-stone-100">משקל (גרם)</th>
                      <th className="py-2 px-3 font-black text-stone-600 text-center font-sans sticky top-0 z-10 bg-stone-100">ערך ל-100ג'</th>
                      <th className="py-2 px-3 font-black text-stone-600 text-center font-sans sticky top-0 z-10 bg-stone-100">סה"כ תרומה</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 font-sans">
                    {contributingItems.map((item, idx) => {
                      return (
                        <tr key={`calculation-item-${item.nameHe}-${item.weight}-${idx}`} className={item.isBaseRecipeRow ? "bg-amber-50/50 hover:bg-amber-100/50 transition-colors" : "hover:bg-white transition-colors"}>
                          <td className="py-2 px-3 font-bold text-stone-700 font-sans">
                            {item.nameHe}
                            {item.isBaseRecipeRow && (
                              <span className="mr-2 text-[10px] text-amber-800 bg-amber-150 px-1.5 py-0.5 rounded font-black">
                                מתכון בסיס
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-center font-mono text-stone-400 font-bold">{item.weight.toFixed(1)}</td>
                          <td className="py-2 px-3 text-center font-mono text-stone-400">{formatNutrientValue(item.valuePer100g)}</td>
                          <td className="py-2 px-3 text-center font-black text-emerald-600 font-mono">
                            {formatNutrientValue(item.contrib, showCalculationDetails.code)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot className="bg-emerald-50/50 font-black border-t-2 border-emerald-100 font-sans">
                    <tr className="font-sans">
                      <td className="py-2 px-3 text-emerald-900 font-bold font-sans">
                        <div>{isServing ? "סיכום ביניים לתרחיש (ברוטו)" : "סיכום ביניים (ברוטו)"}</div>
                        <div className="text-[10px] text-stone-500 font-bold mt-1">
                          {isServing 
                            ? `(${baseIngredientsCount} רכיבי בסיס, ${servingIngredientsCount} רכיבי תרחיש)`
                            : `(${baseIngredientsCount} רכיבי בסיס)`}
                        </div>
                      </td>
                      <td className="py-2 px-3 text-center text-emerald-900 font-mono font-bold">{formatNutrientValue(totalRawWeight)}</td>
                      <td className="py-2 px-3 text-center text-stone-300 font-bold">-</td>
                      <td className="py-2 px-3 text-center text-emerald-700 bg-emerald-100/50 font-mono font-black">
                        {formatNutrientValue(totalNutrientValueRaw, showCalculationDetails.code)} {showCalculationDetails.unit}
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
                    <span className="text-2xl font-black text-stone-700">{formatNutrientValue(displayRawValue100, nutrientId)}</span>
                    <span className="text-xs font-bold text-stone-400 mb-1">{showCalculationDetails.unit}</span>
                  </div>
                </div>
                <div className="p-6 bg-blue-50/50 rounded-[2rem] border border-blue-250 flex flex-col items-center justify-center space-y-2 relative overflow-hidden">
                  <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest">{labelAfter}</p>
                  <div className="flex items-end gap-1">
                    <span className="text-2xl font-black text-blue-700 drop-shadow-sm">{formatNutrientValue(displayValue100, nutrientId)}</span>
                    <span className="text-xs font-bold text-blue-400 mb-1">{showCalculationDetails.unit}</span>
                  </div>
                </div>
                {modalUsesLabOverride ? (
                  <div className="p-6 bg-indigo-50 rounded-[2rem] border border-indigo-200 flex flex-col items-center justify-center space-y-2 relative overflow-hidden ring-4 ring-indigo-550/15">
                    <div className="absolute top-0 right-0 px-2.5 py-0.5 bg-indigo-600 text-white text-[9px] font-black uppercase tracking-tighter rounded-bl-xl shadow-md">פעיל בסימון</div>
                    <p className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">{labelOverride}</p>
                    <div className="flex items-end gap-1">
                      <span className="text-2xl font-black text-indigo-700 drop-shadow-sm">{formatNutrientValue(isLiquid ? modalLabValue * densityFactor : modalLabValue, nutrientId)}</span>
                      <span className="text-xs font-bold text-indigo-400 mb-1">{showCalculationDetails.unit}</span>
                    </div>
                  </div>
                ) : (
                  targetWeight !== 100 && (
                    <div className="p-6 bg-emerald-50 rounded-[2rem] border border-emerald-200 flex flex-col items-center justify-center space-y-2 relative overflow-hidden">
                      <div className="absolute top-0 right-0 px-3 py-1 bg-emerald-600 text-white text-[9px] font-black uppercase tracking-tighter rounded-bl-xl shadow-md">מנה נבחרת</div>
                      <p className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">ערך במנה ({targetWeight}{isLiquid ? 'מ"ל' : "ג'"})</p>
                      <div className="flex items-end gap-1">
                        <span className="text-2xl font-black text-emerald-700 drop-shadow-sm">{formatNutrientValue(finalValueInTarget, nutrientId)}</span>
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
                        {formatNutrientValue((actualFormulatedEnergy * densityFactor * currentServingInput) / 100, nutrientId)}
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
                  <span className="font-black text-emerald-700 bg-white px-2.5 py-1 rounded border border-emerald-100 shadow-sm">{formatNutrientValue(finalValueInTarget, nutrientId)} {showCalculationDetails.unit}</span>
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

              {/* Conditional explanation of change between before and after preparation */}
              {(() => {
                const hasPreparationChange = Math.abs(rawValuePer100 - finalValuePer100) > 0.001;
                if (!hasPreparationChange) return null;

                return (
                  <div className="p-6 bg-blue-50/40 rounded-[2rem] border border-blue-200/80 mt-6 space-y-4 font-sans animate-in fade-in slide-in-from-top-4 duration-300 text-right">
                    <div className="flex items-center gap-2 text-blue-900 font-extrabold text-sm">
                      <Scale className="w-5 h-5 text-blue-600 shrink-0" />
                      <span>פירוט חישוב שקלול יחסי והשוואה (לפני מול לאחר הכנה) עבור {showCalculationDetails.label}:</span>
                    </div>
                    <div className="text-xs text-stone-700 leading-relaxed space-y-3 font-sans">
                      <p className="font-medium">
                        בשל תהליך הכנת המוצר (בישול/טיגון ואידוי מים), סך משקל המוצר השתנה מ-
                        <strong className="font-bold text-stone-900">{totalRawWeight.toFixed(1)} גרם</strong> ברוטו (משקל חומרי הגלם) ל-
                        <strong className="font-bold text-stone-900">{currentNetWeight.toFixed(1)} גרם</strong> נטו (משקל מוגמר),
                        דבר המשנה את ריכוז הנוטריינטים ל-100 גרם מוגמר.
                      </p>
                      
                      <div className="bg-white p-4 rounded-2xl border border-blue-100 space-y-2.5">
                        <span className="text-[11px] font-black text-blue-900 block">שלבי חישוב הריכוז:</span>
                        
                        {nutrientId === 'water_g' ? (
                          <div className="space-y-2 font-mono text-[11px] text-stone-800 leading-relaxed text-right" dir="rtl">
                            <p>
                              <strong className="font-sans text-stone-600">1. חישוב פחת המים:</strong> סך המים ההתחלתי ברכיבים (
                              <span className="font-bold">{totalNutrientValueRaw.toFixed(2)} ג'</span>) פחות הפרש המשקל שהתאדה (
                              <span className="font-bold">{(totalRawWeight - currentNetWeight).toFixed(2)} ג'</span>) ={" "}
                              <strong className="text-blue-700">{Math.max(0, totalNutrientValueRaw - (totalRawWeight - currentNetWeight)).toFixed(2)} ג'</strong> מים שנותרו במוצר לאחר הכנה.
                            </p>
                            <p>
                              <strong className="font-sans text-stone-600">2. שקלול יחסי לאחר הכנה ל-100 גרם:</strong>
                              <br />
                              <span className="block mt-1 bg-stone-50 p-2 rounded text-center font-bold font-sans text-stone-900" dir="ltr">
                                ({Math.max(0, totalNutrientValueRaw - (totalRawWeight - currentNetWeight)).toFixed(2)} ג' מים / {currentNetWeight.toFixed(1)} ג' משקל מוגמר) × 100 = {finalValuePer100.toFixed(2)}% ({finalValuePer100.toFixed(2)} ג')
                              </span>
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-2 font-mono text-[11px] text-stone-800 leading-relaxed text-right" dir="rtl">
                            <p>
                              <strong className="font-sans text-stone-600">1. שקלול יחסי לפני הכנה (ל-100 גרם ברוטו):</strong>
                              <br />
                              סך תרומת ה-{showCalculationDetails.label} מחומרי הגלם (
                              <span className="font-bold">{totalNutrientValueRaw.toFixed(2)} {showCalculationDetails.unit}</span>) חלקי סך משקל חומרי הגלם (
                              <span className="font-bold">{totalRawWeight.toFixed(1)} ג'</span>) כפול 100:
                              <span className="block mt-1 bg-stone-50 p-2 rounded text-center font-bold font-sans text-stone-900" dir="ltr">
                                ({totalNutrientValueRaw.toFixed(2)} / {totalRawWeight.toFixed(1)}) × 100 = {rawValuePer100.toFixed(2)} {showCalculationDetails.unit}
                              </span>
                            </p>
                            <p>
                              <strong className="font-sans text-stone-600">2. שקלול יחסי לאחר הכנה (ל-100 גרם נטו):</strong>
                              <br />
                              סך תרומת ה-{showCalculationDetails.label} נותרת קבועה (
                              <span className="font-bold">{totalNutrientValueRaw.toFixed(2)} {showCalculationDetails.unit}</span>) אך היא מתחלקת כעת במשקל המוגמר המצומצם (
                              <span className="font-bold">{currentNetWeight.toFixed(1)} ג'</span>) כפול 100:
                              <span className="block mt-1 bg-stone-50 p-2 rounded text-center font-bold font-sans text-stone-900" dir="ltr">
                                ({totalNutrientValueRaw.toFixed(2)} / {currentNetWeight.toFixed(1)}) × 100 = {finalValuePer100.toFixed(2)} {showCalculationDetails.unit}
                              </span>
                            </p>
                            <p className="font-sans text-[11px] text-stone-600">
                              מכיוון שמשקל התערובת ירד, ריכוז ה-{showCalculationDetails.label} ל-100 גרם עלה באופן יחסי פי{" "}
                              <strong className="text-stone-900 font-bold">{(totalRawWeight / currentNetWeight).toFixed(2)}</strong>.
                            </p>
                          </div>
                        )}
                      </div>
                      
                      <div className="p-3 bg-white rounded-xl border border-blue-100/60 flex items-center justify-between text-[11px] text-blue-950 font-bold">
                        <span>ההפרש שנוצר בעקבות ההכנה:</span>
                        <span className="font-sans text-xs bg-blue-100/60 px-2.5 py-1 rounded-full font-black text-blue-700">
                          {finalValuePer100 > rawValuePer100 ? "+" : ""}{(finalValuePer100 - rawValuePer100).toFixed(2)} {showCalculationDetails.unit} ({(((finalValuePer100 - rawValuePer100) / (rawValuePer100 || 1)) * 100).toFixed(1)}%)
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })()}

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
                        * המערכת מחליפה באופן מיידי את הנתון ומעדכנת את כל התרשימים, ערכי האנרגיה Atwater, וחישוב המנות בהתאם לנתון המעבדה על מנת להבטיח את אמינות התווית ועמידה כחוק ב{getStandardNameHe(activeStd)}.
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

            {/* Step 4: Regulatory Standards Rounding Rules */}
            <section className="space-y-4 text-right mt-8 border-t border-stone-200 pt-6">
              <div className="flex items-center gap-3 text-amber-600">
                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-amber-100 font-black text-xs">4</div>
                <h4 className="font-black text-lg">חוקי עיגול ודרישות סימון ({getStandardNameHe(activeStd)})</h4>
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
                  <h5 className="font-extrabold text-sm text-stone-850">טבלת חוקי עיגול תזונתיים רשמית ({getStandardNameHe(activeStd)}):</h5>
                  <div className="overflow-x-auto rounded-2xl border border-stone-200">
                    <table className="w-full text-right text-xs border-collapse">
                      <thead>
                        <tr className="bg-stone-50 border-b border-stone-200 text-stone-700 font-black">
                          <th className="p-3">רכיב תזונתי</th>
                          <th className="p-3 text-center">טווח ערך מחושב</th>
                          <th className="p-3 text-center">כלל עיגול על פי {getStandardCodeHe(activeStd)}</th>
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
                          <td className="p-3 font-bold text-stone-800">אנרגיה (קק"ל)</td>
                          <td className="p-3 text-center text-[11px]">כל ערך</td>
                          <td className="p-3 text-center text-[11px]">מעוגל ל-1 קק"ל הקרובה (מספר שלם)</td>
                          <td className="p-3 text-center font-mono text-[11px]">235.4 קק״ל 🡠 <strong>235 קק״ל</strong></td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Informative text about standard */}
                <div className="p-3.5 bg-stone-50 rounded-xl border border-stone-200 text-[10.5px] leading-relaxed text-stone-500 font-medium">
                  <p>
                    * מטרת כללי העיגול ב{getStandardNameHe(activeStd)} היא למנוע דימוי שגוי של דיוק מעבדתי מופרז (מכיוון שלחומרי גלם טבעיים יש שונות ביולוגית רבה), ולאפשר לצרכנים לקבל מידע פשוט, קריא וברור על הרכב המזון ללא שברי גרמים זניחים.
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
              <label className="text-[12px] font-black text-stone-500 uppercase tracking-wider block">הזן טקסט הוראות שימוש לתווית (עד 50 תווים):</label>
              <textarea
                value={tempLabelInstructions}
                onChange={(e) => setTempLabelInstructions(e.target.value.slice(0, 50))}
                className="w-full min-h-[100px] bg-stone-50 border border-stone-200 rounded-2xl p-4 text-sm font-semibold text-stone-800 focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all placeholder:text-stone-300 resize-none leading-relaxed"
                placeholder="רשום פה הוראות הכנה קצרות לתווית (עד 50 תווים)..."
                maxLength={50}
              />
              <div className="flex justify-between items-center px-1">
                <span className="text-[10px] text-stone-400 font-bold">הוראות אלה ישולבו בתווית הסימון התזונתי</span>
                <span className={`text-[11px] font-black tracking-wide ${
                  tempLabelInstructions.length >= 45 ? 'text-red-500' : tempLabelInstructions.length >= 38 ? 'text-amber-500' : 'text-stone-400'
                }`}>
                  {tempLabelInstructions.length}/50 תווים
                </span>
              </div>
            </div>

            {/* Presets Badges */}
            <div className="space-y-2">
              <span className="text-[11px] font-bold text-stone-400 block text-right">ביטויים נפוצים לתוויות (לחץ להוספה מהירה):</span>
              <div className="flex flex-wrap gap-1.5 justify-start" style={{ direction: 'rtl' }}>
                {commonLabelPhrases.map((phrase, i) => (
                  <button
                    key={`phrase-${phrase}-${i}`}
                    type="button"
                    onClick={() => {
                      const current = tempLabelInstructions.trim();
                      if (!current) {
                        setTempLabelInstructions(phrase.slice(0, 50));
                      } else {
                        const separator = current.endsWith('.') || current.endsWith(',') ? ' ' : ', ';
                        const combined = `${current}${separator}${phrase}`.slice(0, 50);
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
                markUserModified();
                setLabelInstructions(tempLabelInstructions.slice(0, 50));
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

    const { targetName, standardName, labelDisplayDescription } = resolveIngredientNameFromFood(food, customName);
    const newIng: RecipeIngredient = {
      instanceId: `ing-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      foodId: food.id,
      nameHe: targetName,
      originalName: standardName || undefined,
      labelDisplayDescription: labelDisplayDescription || '',
      weight,
      nutrients: food.nutrients || [],
      originalNutrients: food.nutrients ? JSON.parse(JSON.stringify(food.nutrients)) : [],
      water_100g,
      solids,
      subIngredients: food.subIngredients,
      originalIndex: selectedIngredients.length,
      isCompositeIngredient: food.isCompositeIngredient,
      showOnLabel: true,
      isAdditive: false,
      useConversion: false,
      originalAmount: undefined,
      originalUnit: 'g',
      density: undefined,
      originalConversionDetail: undefined,
      previousManualWeight: weight,
      containsAllergens: food.containsAllergens ? [...food.containsAllergens] : [],
      mayContainAllergens: food.mayContainAllergens ? [...food.mayContainAllergens] : []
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
    const ingToRemove = selectedIngredients[index];
    if (!ingToRemove) return;

    let nextIngs = [...selectedIngredients];

    // If removing a replacement ingredient, restore the original ingredient it replaced
    if (ingToRemove.isReplacementForInstanceId) {
      nextIngs = nextIngs.map((ing) => {
        if (ing.instanceId === ingToRemove.isReplacementForInstanceId) {
          const { isReplaced, replacedByInstanceId, ...rest } = ing;
          return rest;
        }
        return ing;
      });
    }

    // If removing the original (replaced) ingredient directly, also remove its replacement
    if (ingToRemove.isReplaced && ingToRemove.replacedByInstanceId) {
      nextIngs = nextIngs.filter(ing => ing.instanceId !== ingToRemove.replacedByInstanceId);
    }

    // Remove target ingredient
    nextIngs = nextIngs.filter(ing => ing.instanceId !== ingToRemove.instanceId);

    setSelectedIngredients(autoMarkQidForFeaturedIngredients(nextIngs, name));
  };

  const replaceIngredient = (index: number, newFood: Food, ratio?: number) => {
    const current = selectedIngredients[index];
    if (!current || !newFood) return;
    const targetWeight = Number(((current.weight || 100) * (ratio || 1.0)).toFixed(3));
    const waterNutrient = newFood.nutrients?.find(n => n.code === 'water_g');
    const water_100g = waterNutrient ? waterNutrient.value : 0;
    const solids = targetWeight * (1 - water_100g / 100);

    const replacementInstanceId = `ing-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    const { targetName, standardName, labelDisplayDescription } = resolveIngredientNameFromFood(newFood);

    const newIng: RecipeIngredient = {
      instanceId: replacementInstanceId,
      foodId: newFood.id,
      nameHe: targetName,
      originalName: standardName || undefined,
      labelDisplayDescription: labelDisplayDescription || '',
      weight: targetWeight,
      nutrients: newFood.nutrients || [],
      water_100g,
      solids,
      subIngredients: newFood.subIngredients,
      originalIndex: index + 1,
      isCompositeIngredient: newFood.isCompositeIngredient,
      showOnLabel: true,
      isAdditive: false,
      containsAllergens: newFood.containsAllergens || [],
      mayContainAllergens: newFood.mayContainAllergens || [],
      isServingScenario: current.isServingScenario || false,
      isReplacementForInstanceId: current.instanceId,
    };

    const updatedCurrent: RecipeIngredient = {
      ...current,
      isReplaced: true,
      replacedByInstanceId: replacementInstanceId,
    };

    const nextIngs = [...selectedIngredients];
    nextIngs[index] = updatedCurrent;
    nextIngs.splice(index + 1, 0, newIng);

    setSelectedIngredients(autoMarkQidForFeaturedIngredients(nextIngs, name));
  };

  const updateIngredientWeight = (index: number, weight: number | undefined) => {
    let finalWeight = weight;
    if (finalWeight === undefined || isNaN(finalWeight) || finalWeight < 0) {
      finalWeight = 0;
    }

    const editedIng = selectedIngredients[index];
    const isEditedIngActive = editedIng && !editedIng.isServingScenario && !editedIng.isReplaced && editedIng.showOnLabel !== false;
    const otherWeightsSum = selectedIngredients
      .filter((ing, i) => i !== index && !ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false)
      .reduce((sum, ing) => sum + (ing.weight || 0), 0);
    const newTotalWeight = isEditedIngActive ? otherWeightsSum + finalWeight : otherWeightsSum;

    const nextIngredients = selectedIngredients.map((ing, i) => {
      if (i !== index) {
        let newPct = ing.grossPercentage;
        if (newPct !== undefined && newTotalWeight > 0 && !ing.isReplaced && ing.showOnLabel !== false) {
          newPct = Number((((ing.weight || 0) / newTotalWeight) * 100).toFixed(3));
        }
        return {
          ...ing,
          grossPercentage: newPct
        };
      }
      const solids = finalWeight * (1 - (ing.water_100g || 0) / 100);
      const newPct = (isEditedIngActive && newTotalWeight > 0) ? Number(((finalWeight / newTotalWeight) * 100).toFixed(3)) : undefined;
      return {
        ...ing,
        weight: finalWeight,
        solids,
        previousManualWeight: finalWeight,
        grossPercentage: ing.grossPercentage !== undefined ? newPct : undefined
      };
    });
    setSelectedIngredients(nextIngredients);
    setTotalNormalizedWeightOverride(undefined);
    setError(null);
  };

  const updateIngredientNormalizedWeight = (index: number, normalizedWeight: number | undefined) => {
    const nextIngredients = selectedIngredients.map((ing, i) => {
      if (i === index) {
        return {
          ...ing,
          normalizedWeight
        };
      }
      return ing;
    });
    setSelectedIngredients(nextIngredients);
    setTotalNormalizedWeightOverride(undefined);
  };

  useEffect(() => {
    const activeMultiplier = multiplier;

    const standardIngs = selectedIngredients.filter(ing => !ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false);
    const oldTotal = standardIngs.reduce((sum, ing) => sum + (ing.weight ?? 0), 0);

    let targetTotal: number;
    if (useCalculatedNormalizedWeight) {
      if (totalNormalizedWeightOverride !== undefined) {
        targetTotal = Number((totalNormalizedWeightOverride * activeMultiplier).toFixed(3));
      } else {
        targetTotal = Number((oldTotal * activeMultiplier).toFixed(3));
      }
    } else {
      if (totalNormalizedWeightOverride !== undefined) {
        targetTotal = totalNormalizedWeightOverride;
      } else {
        targetTotal = Number((oldTotal * activeMultiplier).toFixed(3));
      }
    }

    setSelectedIngredients(prev => {
      let hasChanges = false;
      const updated = prev.map(ing => {
        if (ing.isServingScenario || ing.isReplaced || ing.showOnLabel === false) return ing;

        const pct = oldTotal > 0 ? ((ing.weight ?? 0) / oldTotal) * 100 : 0;
        const newNormalizedWeight = Number(((pct * targetTotal) / 100).toFixed(3));

        if (ing.normalizedWeight !== newNormalizedWeight) {
          hasChanges = true;
          return {
            ...ing,
            normalizedWeight: newNormalizedWeight
          };
        }
        return ing;
      });

      return hasChanges ? updated : prev;
    });
  }, [useCalculatedNormalizedWeight, totalNormalizedWeightOverride, multiplier, selectedIngredients]);

  const updateTotalNormalizedWeight = (newTotal: number, ingredientIndices: number[]) => {
    const standardIngs = selectedIngredients.filter(ing => !ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false);
    const currentSum = standardIngs.reduce((sum, ing) => sum + (ing.weight ?? 0), 0);

    const nextIngredients = selectedIngredients.map((ing) => {
      if (ing.isServingScenario || ing.isReplaced || ing.showOnLabel === false) return ing;

      const pct = currentSum > 0 ? ((ing.weight ?? 0) / currentSum) * 100 : 0;
      const newNormalizedWeight = Number(((pct * newTotal) / 100).toFixed(3));

      if (ingredientIndices.includes(ing.originalIndex)) {
        return {
          ...ing,
          normalizedWeight: newNormalizedWeight,
          grossPercentage: ing.grossPercentage
        };
      }
      return {
        ...ing,
        grossPercentage: ing.grossPercentage
      };
    });
    setSelectedIngredients(nextIngredients);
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
      setTotalNormalizedWeightOverride(undefined);
      setError(null);
      return;
    }

    finalPct = Math.max(0, Math.min(100, finalPct));

    let currentTotal = Number(totalWeight.toFixed(3));
    if (currentTotal <= 0 || !currentTotal || isNaN(currentTotal)) {
      currentTotal = 100;
    }

    const nextIngredients = selectedIngredients.map((ing, i) => {
      if (ing.isServingScenario || ing.isReplaced || ing.showOnLabel === false) return ing;
      
      if (i === index) {
        const targetWeight = Number(((finalPct / 100) * currentTotal).toFixed(3));
        return {
          ...ing,
          weight: targetWeight,
          solids: targetWeight * (1 - (ing.water_100g || 0) / 100),
          grossPercentage: Number(finalPct.toFixed(3)),
          isGrossPercentageManual: true
        };
      }
      
      return ing;
    });

    setSelectedIngredients(nextIngredients);
    setTotalNormalizedWeightOverride(undefined);
    
    // Recalculate total weight based on new weights.
    // const newTotalWeight = nextIngredients.reduce((sum, ing) => sum + (ing.isServingScenario ? 0 : (ing.weight || 0)), 0);
    // setTotalWeight(Math.round(newTotalWeight * 1000) / 1000);
    setError(null);
  };

  const updateTotalWeight = (newTotalWeight: number) => {
    let finalTotalWeight = Math.abs(newTotalWeight - 100) < 0.00001 ? 100 : newTotalWeight;
    if (finalTotalWeight === undefined || isNaN(finalTotalWeight) || finalTotalWeight <= 0) {
      return;
    }

    const standardIngs = selectedIngredients.filter(ing => !ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false);
    const currentSum = standardIngs.reduce((sum, ing) => sum + (ing.weight || 0), 0);

    let nextIngredients = selectedIngredients.map((ing) => {
      if (ing.isServingScenario || ing.isReplaced || ing.showOnLabel === false) return ing;
      
      let newWeight = 0;
      if (currentSum > 0) {
        newWeight = Number(((ing.weight / currentSum) * finalTotalWeight).toFixed(3));
      } else if (standardIngs.length > 0) {
        newWeight = Number((finalTotalWeight / standardIngs.length).toFixed(3));
      }

      return {
        ...ing,
        weight: newWeight,
        solids: newWeight * (1 - (ing.water_100g || 0) / 100),
        grossPercentage: ing.grossPercentage
      };
    });

    // Ensure the sum of standard ingredients' weights is exactly equal to finalTotalWeight
    const standardNextIngs = nextIngredients.filter(ing => !ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false);
    const currentNextSum = standardNextIngs.reduce((sum, ing) => sum + (ing.weight || 0), 0);
    const diff = finalTotalWeight - currentNextSum;

    if (standardNextIngs.length > 0 && Math.abs(diff) > 0.00001) {
      // Find the ingredient among standardNextIngs with the maximum weight to adjust
      let maxWeightVal = -1;
      let maxWeightIndexInOriginal = -1;
      
      for (let i = 0; i < nextIngredients.length; i++) {
        const ing = nextIngredients[i];
        if (!ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false && (ing.weight > maxWeightVal)) {
          maxWeightVal = ing.weight;
          maxWeightIndexInOriginal = i;
        }
      }

      if (maxWeightIndexInOriginal !== -1) {
        const targetIng = nextIngredients[maxWeightIndexInOriginal];
        const adjustedWeight = Number((targetIng.weight + diff).toFixed(3));
        nextIngredients[maxWeightIndexInOriginal] = {
          ...targetIng,
          weight: adjustedWeight,
          solids: adjustedWeight * (1 - (targetIng.water_100g || 0) / 100)
        };
      }
    }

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

  const updateIngredientNutrient = (ingIndex: number, nutrientCode: string, newValue: number | null | undefined) => {
    const newIngs = [...selectedIngredients];
    const ing = { ...newIngs[ingIndex] };

    // Find original value from food or ing.originalNutrients
    const originalFood = foods?.find(f => f.id === ing.foodId);
    const originalNutrient = (ing.originalNutrients || originalFood?.nutrients)?.find(
      n => n.code === nutrientCode || n.id === nutrientCode
    );
    const originalVal = originalNutrient 
      ? (originalNutrient.value !== undefined 
          ? originalNutrient.value 
          : (originalNutrient as any).amount !== undefined 
            ? (originalNutrient as any).amount 
            : 0) 
      : 0;

    const nutrientOverrides = { ...(ing.nutrientOverrides || {}) };

    let effectiveValue: number;
    if (newValue === null || newValue === undefined || isNaN(Number(newValue))) {
      // User erased value -> restore original!
      delete nutrientOverrides[nutrientCode];
      effectiveValue = originalVal;
    } else {
      nutrientOverrides[nutrientCode] = Number(newValue);
      effectiveValue = Number(newValue);
    }

    ing.nutrientOverrides = Object.keys(nutrientOverrides).length > 0 ? nutrientOverrides : undefined;
    
    const currentNutrients = ing.nutrients || [];
    const existingNutrient = currentNutrients.find(n => n.code === nutrientCode || n.id === nutrientCode);

    let newNutrients;
    if (existingNutrient) {
      newNutrients = currentNutrients.map(n => {
        if (n.code === nutrientCode || n.id === nutrientCode) {
          return { ...n, value: effectiveValue, amount: effectiveValue };
        }
        return n;
      });
    } else {
      newNutrients = [
        ...currentNutrients,
        {
          code: nutrientCode,
          name: nutrientCode,
          value: effectiveValue,
          amount: effectiveValue,
          unit: ''
        }
      ];
    }

    ing.nutrients = newNutrients;

    // Special handling for water_g to update solids
    if (nutrientCode === 'water_g') {
      ing.water_100g = effectiveValue;
      ing.solids = ing.weight * (1 - effectiveValue / 100);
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
    newIngs[index].qidManualOverride = true;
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
      .filter(ing => !ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false)
      .forEach(ing => {
        ing.nutrients?.forEach((n: any) => {
          const code = n.code || n.id;
          if (!code) return;
          const val = n.value !== undefined ? n.value : (n.amount ?? 0);
          summary[code] = (summary[code] || 0) + (val * (ing.weight || 0) / 100);
        });
      });
    return summary;
  }, [selectedIngredients]);

  const postDilutionSummary = useMemo(() => {
    const summary: Record<string, number> = {};
    selectedIngredients
      .filter(ing => !ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false)
      .forEach(ing => {
        ing.nutrients?.forEach((n: any) => {
          const code = n.code || n.id;
          if (!code) return;
          const val = n.value !== undefined ? n.value : (n.amount ?? 0);
          summary[code] = (summary[code] || 0) + (val * (ing.weight || 0) / 100);
        });
      });
    return summary;
  }, [selectedIngredients]);

  const postDilutionNetWeight = useMemo(() => {
    if (servingNetWeight !== undefined) {
      return servingNetWeight;
    }
    const servingScenarioWeightSum = selectedIngredients
      .filter(ing => ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false)
      .reduce((sum, ing) => sum + ing.weight, 0);
    return (netWeight || totalWeight) + servingScenarioWeightSum;
  }, [selectedIngredients, netWeight, totalWeight, servingNetWeight]);

  const hasServingScenarioIngredients = useMemo(() => {
    return selectedIngredients.some(ing => ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false);
  }, [selectedIngredients]);

  useEffect(() => {
    setNewServingUnit('g');
  }, []);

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

    const effectiveWeight = (netWeight && netWeight > 0)
      ? netWeight
      : (totalWeight && totalWeight > 0
          ? totalWeight
          : selectedIngredients.filter(ing => !ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false).reduce((sum, ing) => sum + (ing.weight || 0), 0));
    const factor = effectiveWeight > 0 ? (100 / effectiveWeight) : 1;
    const rawSugars = (nutrientsSummary['sugars_g'] ?? nutrientsSummary['sugars'] ?? nutrientsSummary['sugar'] ?? 0);
    const labSugars = (useLabValues['sugars_g'] && labValues['sugars_g'] !== undefined) ? labValues['sugars_g'] : undefined;
    const sugars100g = labSugars !== undefined ? labSugars : (rawSugars * factor);

    // 3. Other CONDITIONAL items from JSON
    if (req.status_en === 'CONDITIONAL') {
      if (req.item_he === 'כפיות סוכר' || req.code === 'sugar_teaspoons') {
        return sugars100g >= 2;
      }
      if (req.item_he === 'רב-כהליים' || req.code === 'sugar_alcohols_g') {
        const rawPolyols = (nutrientsSummary['sugar_alcohols_g'] ?? nutrientsSummary['sugar_alcohols'] ?? nutrientsSummary['polyols'] ?? 0);
        const labPolyols = (useLabValues['sugar_alcohols_g'] && labValues['sugar_alcohols_g'] !== undefined) ? labValues['sugar_alcohols_g'] : undefined;
        const polyols100g = labPolyols !== undefined ? labPolyols : (rawPolyols * factor);
        return polyols100g >= 0.5;
      }
    }

    // 4. OPTIONAL_CONDITIONAL (Vitamins/Minerals)
    // According to JSON: "Only allowed if meeting thresholds in 3rd schedule"
    // For simplicity, we treat as optional for user selection unless they are mandatory in specific categories
    
    return false;
  };

  const selectedLabelNutrients = useMemo(() => {
    const next = new Set<string>();
    
    // Check 1145 requirements
    NUTRITION_LABELING_REQUIREMENTS.forEach(req => {
      if (isNutrientMandatory(req)) {
        next.add(req.item_he);
      }
    });

    // Also check 1169 requirements
    STANDARD_1169_LABELING_REQUIREMENTS.forEach(req => {
      if (isNutrientMandatory(req)) {
        next.add(req.item_he);
      }
    });

    // Check sugars directly to be 100% sure 'כפיות סוכר' is included if sugars >= 2g
    const effectiveWeight = (netWeight && netWeight > 0)
      ? netWeight
      : (totalWeight && totalWeight > 0
          ? totalWeight
          : selectedIngredients.filter(ing => !ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false).reduce((sum, ing) => sum + (ing.weight || 0), 0));
    const factor = effectiveWeight > 0 ? (100 / effectiveWeight) : 1;
    const rawSugars = (nutrientsSummary['sugars_g'] ?? nutrientsSummary['sugars'] ?? nutrientsSummary['sugar'] ?? 0);
    const labSugars = (useLabValues['sugars_g'] && labValues['sugars_g'] !== undefined) ? labValues['sugars_g'] : undefined;
    const sugars100g = labSugars !== undefined ? labSugars : (rawSugars * factor);

    if (sugars100g >= 2) {
      next.add('כפיות סוכר');
    }
    
    // Add manually selected ones
    manuallySelectedNutrients.forEach(n => next.add(n));
    
    return next;
  }, [
    manuallySelectedNutrients,
    nutrientsSummary,
    netWeight,
    totalWeight,
    selectedIngredients,
    useLabValues,
    labValues,
    activeStd
  ]);

  // Fetch minimal nutrition marking values
  useEffect(() => {
    const fetchMinimalMarkingValues = async () => {
      try {
        const response = await authFetch('/api/minimal-marking-values');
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
        const actualFormatted = parseFloat(actualVal.toFixed(3));

        let explanation = "";
        const activeUnit = activeServing?.unit || (isLiquid ? 'ml' : 'g');
        const targetDesc = showServingOnLabel && currentServingInput !== 100
          ? `במנה של ${currentServingInput} ${activeUnit === 'ml' ? 'מ"ל' : 'גרם'}`
          : `ל-100 ${isLiquid ? 'מ"ל' : 'גרם'}`;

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

  const formatNutrientValue = (val: number, nutrientId?: string) => {
    if (val === undefined || val === null || isNaN(val)) return '0';
    if (val === 0) return '0';
    // Show up to 3 decimal places, but remove trailing zeros
    return parseFloat(val.toFixed(3)).toString();
  };

  const getMarkingReasonText = (nutrientId: string, labelName: string) => {
    const req = NUTRITION_LABELING_REQUIREMENTS.find(r => r.item_he === labelName);
    const isMandatory = req ? isNutrientMandatory(req) : false;
    if (isMandatory) {
      return `רכיב זה הוא רכיב חובה בסימון תזונתי על פי ${getStandardNameHe(activeStd)}.`;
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
    const protein = map['protein_g'] || 0;
    const fat = map['fat_g'] || 0;
    const carbs = map['carbs_g'] || 0;
    const fiber = map['fiber_g'] || 0;
    const alcohol = map['alcohol_g'] || 0;
    const polyols = map['sugar_alcohols_g'] || 0;

    const formulated = (protein * 4) + (Math.max(0, carbs - polyols) * 4) + (fat * 9) + (polyols * 2.4) + (alcohol * 7) + (fiber * 2);
    const labValEnergy = (useLabValues['energy_kcal'] && labValues['energy_kcal'] !== undefined) ? labValues['energy_kcal'] : undefined;

    if (calorieCalculationMethod === 'lab' && labValEnergy !== undefined) {
      map['energy_kcal'] = labValEnergy;
    } else {
      map['energy_kcal'] = formulated;
    }

    // Always ensure sugar_teaspoons is calculated per 100g
    map['sugar_teaspoons'] = (map['sugars_g'] || 0) / 4;

    return map;
  }, [nutrientsSummary, netWeight, totalWeight, useLabValues, labValues, calorieCalculationMethod]);

  const energyValues = useMemo(() => {
    const protein = effectiveNutrients100g['protein_g'] || 0;
    const fat = effectiveNutrients100g['fat_g'] || 0;
    const carbs = effectiveNutrients100g['carbs_g'] || 0;
    const fiber = effectiveNutrients100g['fiber_g'] || 0;
    const alcohol = effectiveNutrients100g['alcohol_g'] || 0;
    const polyols = effectiveNutrients100g['sugar_alcohols_g'] || 0;

    const formulated = (protein * 4) + (Math.max(0, carbs - polyols) * 4) + (fat * 9) + (polyols * 2.4) + (alcohol * 7) + (fiber * 2);

    return { 
      standard: formulated, 
      formulated 
    };
  }, [effectiveNutrients100g]);

  const getServingScenarioValuePer100g = (nutrientId: string): number => {
    if (nutrientId === 'energy_kcal') {
      const scenarioLabVal = (useServingLabValues['energy_kcal'] && servingLabValues['energy_kcal'] !== undefined)
        ? servingLabValues['energy_kcal']
        : ((useLabValues['energy_kcal'] && labValues['energy_kcal'] !== undefined) ? labValues['energy_kcal'] : undefined);

      if (calorieCalculationMethod === 'lab' && scenarioLabVal !== undefined) {
        return scenarioLabVal;
      }
      return getServingScenarioFormulatedEnergy100g();
    }

    const baseNetWeight = netWeight || totalWeight;
    const baseValuePer100g = useLabValues[nutrientId] && labValues[nutrientId] !== undefined
      ? (labValues[nutrientId] || 0)
      : (effectiveNutrients100g[nutrientId] || 0);
    const baseContrib = (baseNetWeight * baseValuePer100g) / 100;

    const servingIngredientsContrib = selectedIngredients
      .filter(ing => ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false)
      .reduce((sum, ing) => {
        const n = ing.nutrients?.find((nu: any) => (nu.code || nu.id) === nutrientId) as any;
        const val = n ? (n.value !== undefined ? n.value : (n.amount ?? 0)) : 0;
        return sum + (val * (ing.weight || 0) / 100);
      }, 0);

    const totalNutrientValueRaw = baseContrib + servingIngredientsContrib;

    const servingIngredientsGross = selectedIngredients
      .filter(ing => ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false)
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
    const defaultFactor = 100 / (baseNetWeight || 1);
    const baseEnergy100g = (nutrientsSummary['energy_kcal'] || 0) * defaultFactor;
    const baseContrib = (baseNetWeight * baseEnergy100g) / 100;

    const servingIngredientsContrib = selectedIngredients
      .filter(ing => ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false)
      .reduce((sum, ing) => {
        const n = ing.nutrients?.find((nu: any) => (nu.code || nu.id) === 'energy_kcal') as any;
        const val = n ? (n.value !== undefined ? n.value : (n.amount ?? 0)) : 0;
        return sum + (val * (ing.weight || 0) / 100);
      }, 0);

    const totalEnergyRaw = baseContrib + servingIngredientsContrib;

    const servingIngredientsGross = selectedIngredients
      .filter(ing => ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false)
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
    if (unit && (unit.includes('קילוג\'אול') || unit.includes('קק"ל') || unit.toLowerCase() === 'kcal' || unit === 'קלוריות' || unit.toLowerCase().includes('kj'))) {
      return 'קלוריות';
    }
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
            : getServingScenarioFormulatedEnergy100g();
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
        // Standard column (per 100g or 100ml)
        if (isLiquid && recipeDensity && recipeDensity > 0) {
          return baseValPer100g * recipeDensity;
        }
        return baseValPer100g;
      } else {
        // Custom serving column (converted to grams first if ml)
        const sUnit = matchingServing.unit || (isLiquid ? 'ml' : 'g');
        let servingGrams = matchingServing.weight;
        if (sUnit === 'ml') {
          servingGrams = matchingServing.weight * (recipeDensity && recipeDensity > 0 ? recipeDensity : 1);
        }
        return (baseValPer100g * servingGrams) / 100;
      }
    };

    let rawValue = 0;

    if (req.item_he === 'אנרגיה (קלוריות)' || req.item_he === 'אנרגיה' || req.priority === 1) {
      rawValue = getNutrientVal('energy_kcal');
    } else if (req.item_he === 'כפיות סוכר' || req.code === 'sugar_teaspoons' || req.item_en === 'Teaspoons of Sugar') {
      const sugars = getNutrientVal('sugars_g') || getNutrientVal('sugars') || 0;
      rawValue = sugars / 4;
    } else if (req.is_calculated) {
      if (req.item_he === 'כפיות סוכר') {
        const sugars = getNutrientVal('sugars_g') || getNutrientVal('sugars') || 0;
        rawValue = sugars / 4;
      }
    } else {
      const labelToCode: Record<string, string> = {
        'אנרגיה': 'energy_kcal',
        'אנרגיה (קלוריות)': 'energy_kcal',
        'אנרגיה (קק"ל)': 'energy_kcal',
        'סך השומנים': 'fat_g',
        'שומנים': 'fat_g',
        'חומצות שומן רוויות': 'saturated_fat_g',
        'רוויים': 'saturated_fat_g',
        'חד בלתי רווי': 'monounsaturated_fat_g',
        'חומצות שומן חד בלתי רוויות': 'monounsaturated_fat_g',
        'רב בלתי רווי': 'polyunsaturated_fat_g',
        'חומצות שומן רב בלתי רוויות': 'polyunsaturated_fat_g',
        'חומצות שומן טראנס': 'trans_fat_g',
        'כולסטרול': 'cholesterol_mg',
        'נתרן': 'sodium_mg',
        'מלח נתרן': 'sodium_mg',
        'מלח': 'sodium_mg',
        'סך הפחמימות': 'carbs_g',
        'פחמימות': 'carbs_g',
        'סוכרים': 'sugars_g',
        'רב-כהליים': 'sugar_alcohols_g',
        'רב כוהליים': 'sugar_alcohols_g',
        'עמילנים': 'starch_g',
        'עמילן': 'starch_g',
        'סיבים תזונתיים': 'fiber_g',
        'סיבים': 'fiber_g',
        'חלבונים': 'protein_g',
        'חלבון': 'protein_g'
      };
      
      let code = req.code || labelToCode[req.item_he];
      if (!code) {
        code = labelToCode[req.item_he];
      }
      if (!code) {
        const nutrient = ALL_NUTRIENTS.find(n => n.labelHe === req.item_he);
        if (nutrient) code = nutrient.id;
      }

      if (code) {
        rawValue = getNutrientVal(code);
      }
    }

    // Standard Rounding Rules from Point 3
    if (req.rounding_rule === 'round_to_nearest_whole_calorie') {
      return Math.round(rawValue).toString();
    }
    
    if (req.item_he === 'כפיות סוכר' || req.code === 'sugar_teaspoons' || req.rounding_rule === 'fractional_teaspoon_threshold_rounding') {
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
    if (req.status_en === 'OPTIONAL' && rawValue === 0 && req.item_he !== 'כפיות סוכר') {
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
    if (!isUserModified) return false;
    
    if (!initialRecipe) {
      return (
        name.trim() !== '' ||
        selectedIngredients.length > 0 ||
        netWeight !== undefined ||
        selectedCookingFactorId !== '' ||
        selectedFoodCategoryId !== '' ||
        labelInstructions.trim() !== '' ||
        productDescription.trim() !== '' ||
        servingProductDescription.trim() !== '' ||
        servingSizes.length > 0 ||
        kosherCertifications.length > 0 ||
        kosherType !== null ||
        sku.trim() !== '' ||
        companyName.trim() !== '' ||
        labelNotes.trim() !== ''
      );
    }
    
    if (name.trim() !== (initialRecipe.name || '').trim()) return true;
    if (isPublic !== !!initialRecipe.isPublic) return true;
    if ((netWeight ?? null) !== (initialRecipe.netWeight ?? null)) return true;
    if ((packageNetWeight ?? null) !== (initialRecipe.packageNetWeight ?? (initialRecipe.labelConfig as any)?.packageNetWeight ?? initialRecipe.packagingWeightGrams ?? null)) return true;
    if (packageNetWeightUnit !== (initialRecipe.packageNetWeightUnit ?? (initialRecipe.labelConfig as any)?.packageNetWeightUnit ?? (initialRecipe.isLiquid ? 'ml' : 'g'))) return true;
    if (selectedCookingFactorId !== (initialRecipe.cooking_factor_id || '')) return true;
    if (selectedFoodCategoryId !== (initialRecipe.food_category_id || '')) return true;
    if (servingCookingFactorId !== (initialRecipe.serving_cooking_factor_id || '')) return true;
    if (servingFoodCategoryId !== (initialRecipe.serving_food_category_id || '')) return true;
    if ((servingNetWeight ?? null) !== (initialRecipe.serving_net_weight ?? null)) return true;
    if (developmentStatus !== (initialRecipe.status || 'draft')) return true;
    if (isCompositeIngredient !== !!initialRecipe.isCompositeIngredient) return true;
    if (isLiquid !== !!initialRecipe.isLiquid) return true;
    if (labelInstructions.trim() !== (initialRecipe.labelInstructions || '').trim()) return true;
    if (labelNotes.trim() !== (initialRecipe.labelNotes ?? (initialRecipe.labelConfig as any)?.labelNotes ?? '').trim()) return true;
    if (productDescription.trim() !== (initialRecipe.productDescription || '').trim()) return true;
    if (servingProductDescription.trim() !== (initialRecipe.servingProductDescription || '').trim()) return true;
    if ((bestBeforeDays ?? null) !== (initialRecipe.bestBeforeDays ?? null)) return true;
    if ((useByDays ?? null) !== (initialRecipe.useByDays ?? null)) return true;
    if ((shelfLifeAfterOpeningDays ?? null) !== (initialRecipe.shelfLifeAfterOpeningDays ?? null)) return true;
    if (kosherType !== (initialRecipe.kosherType || null)) return true;
    if (sku.trim() !== (initialRecipe.sku || '').trim()) return true;
    if (companyName.trim() !== ((initialRecipe.companyName || (initialRecipe as any)?.company_name || '')).trim()) return true;
    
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
    
    const initContains = initialContainsRef.current.length > 0 ? initialContainsRef.current : (initialRecipe.containsAllergens || (initialRecipe as any).contains_allergens || []);
    const initMayContain = initialMayRef.current.length > 0 ? initialMayRef.current : (initialRecipe.mayContainAllergens || (initialRecipe as any).may_contain_allergens || []);
    if (JSON.stringify([...containsAllergens].sort()) !== JSON.stringify([...initContains].sort())) return true;
    if (JSON.stringify([...mayContainAllergens].sort()) !== JSON.stringify([...initMayContain].sort())) return true;

    const initDeclarations = initialRecipe.declarations || [];
    if (JSON.stringify([...selectedDeclarations].sort()) !== JSON.stringify([...initDeclarations].sort())) return true;
    
    return false;
  };

  const handleHeaderClose = () => {
    if (checkRecipeChanged()) {
      setShowExitConfirm(true);
    } else if (initialRecipe?.id && initialRecipe.isLocked && initialRecipe.lockedByUid === userId && onUnlockRecipeAndIngredients) {
      setShowUnlockOnExitConfirm(true);
    } else {
      onClose();
    }
  };

  const handleSaveAndUnlockAll = async () => {
    const savedId = await handleSave();
    if (savedId) {
      if (onUnlockRecipeAndIngredients) {
        const ingIds = selectedIngredients.map(ing => ing.foodId || (ing as any).id).filter(Boolean);
        await onUnlockRecipeAndIngredients({ ...(initialRecipe || {}), id: savedId } as Recipe, ingIds);
      }
      onClose();
    }
  };

  const handleUnlockAllFromHeader = async () => {
    if (onUnlockRecipeAndIngredients) {
      const recipeToUnlock = { ...(initialRecipe || {}), id: currentRecipeId || initialRecipe?.id } as Recipe;
      if (recipeToUnlock.id) {
        const ingIds = selectedIngredients.map(ing => ing.foodId || (ing as any).id).filter(Boolean);
        await onUnlockRecipeAndIngredients(recipeToUnlock, ingIds);
      }
    }
  };

  const handleSave = async () => {
    if (!name.trim()) {
      notify.warning('אנא הזן שם מתכון לשמירה.');
      return;
    }

    if (selectedIngredients.length > 0 && totalWeight <= 0) {
      notify.warning('אנא ודא שמשקל הרכיבים במתכון תקין וגדול מ-0.');
      return;
    }

    if (error) {
      notify.error(error);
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

    if (developmentStatus !== 'draft' && selectedIngredients.length > 0 && missingMust.length > 0) {
      if (!confirm(`שים לב: חסרים ערכי חובה לתווית: ${missingMust.map(m => m.item_he).join(', ')}. האם להמשיך בשמירה בכל זאת?`)) {
        return;
      }
    }

    // Re-check order here to ensure it uses latest state
    const checkOrderCorrect = (ingredients: any[]) => {
      let foundServing = false;
      for (const ing of ingredients) {
        if (ing.isServingScenario) {
          foundServing = true;
        } else if (foundServing) {
          return false;
        }
      }

      const standardIngs = ingredients.filter(ing => !ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false);
      for (let i = 0; i < standardIngs.length - 1; i++) {
        if (standardIngs[i].weight < standardIngs[i + 1].weight) {
          return false;
        }
      }
      return true;
    };

    const isOrderCorrect = checkOrderCorrect(selectedIngredients);
    let validationWarning = null;
    if (!isOrderCorrect) {
      validationWarning = 'שים לב: סדר הרכיבים אינו יורד לפי משקל. יש לסדר את הרכיבים מהכמות הגדולה לקטנה לפני השמירה.';
      if (developmentStatus !== 'draft') {
        setError(validationWarning);
        return;
      }
    }

    setIsSaving(true);
    try {
      const recipe: any = {
        name,
        foodName: (foodName && foodName.trim()) ? foodName.trim() : '',
        showCommercialNameOnLabel,
        showFoodNameOnLabel,
        totalWeight,
        netWeight,
        packageNetWeight: packageNetWeight !== undefined ? packageNetWeight : null,
        packageNetWeightUnit: packageNetWeightUnit || (isLiquid ? 'ml' : 'g'),
        cooking_factor_id: selectedCookingFactorId || null,
        food_category_id: selectedFoodCategoryId || null,
        ingredients: selectedIngredients.map(ing => {
          if (ing.isServingScenario || ing.isReplaced || ing.showOnLabel === false) {
            return {
              ...ing,
              percentage: undefined,
              QUIDString: undefined
            };
          }
          const isQidNeeded = ing.showQidOnLabel !== undefined ? ing.showQidOnLabel : isIngredientInProductName(ing.nameHe, undefined, [ing.originalName || '', ...(ing.originalNamesList || [])].filter(Boolean));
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
        ingredientWeightUnit: ingredientWeightUnit || 'g',
        isCompositeIngredient,
        status: developmentStatus,
        linkedFoodId: linkedFoodId || null,
        isPublic,
        sharedWith,
        originalAuthorId: initialRecipe?.userId !== userId ? initialRecipe?.userId : (initialRecipe?.originalAuthorId || null),
        labelConfig: {
          foodName: (foodName && foodName.trim()) ? foodName.trim() : '',
          showCommercialNameOnLabel,
          showFoodNameOnLabel,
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
          printFontStandardsEnabled: isPrintFontStandardsEnabled,
          calorieCalculationMethod: calorieCalculationMethod,
          packageNetWeight: packageNetWeight !== undefined ? packageNetWeight : null,
          packageNetWeightUnit: packageNetWeightUnit || (isLiquid ? 'ml' : 'g'),
          useLabValues: useLabValues,
          labValues: labValues,
          useServingLabValues: useServingLabValues,
          servingLabValues: servingLabValues,
          labelNotes: labelNotes
        },
        containsAllergens,
        mayContainAllergens,
        declarations: selectedDeclarations,
        allergenExplanations,
        productionDate,
        bestBeforeDays,
        kosherCertification: kosherCertifications.length > 0
          ? kosherCertifications[0]
          : (selectedKosherTemp && selectedKosherTemp !== '__custom__' ? selectedKosherTemp : (kosherCertification || '')),
        kosherCertifications: kosherCertifications.length > 0
          ? kosherCertifications
          : (selectedKosherTemp && selectedKosherTemp !== '__custom__'
              ? [selectedKosherTemp]
              : (kosherCertification ? [kosherCertification] : [])),
        kosherType,
        sku,
        companyName: companyName.trim() || undefined,
        company_name: companyName.trim() || undefined,
        labelInstructions,
        labelNotes,
        packagingWeightGrams: packageNetWeight !== undefined ? packageNetWeight : (packagingWeightGrams ?? null),
        entities: recipeEntities,
        serving_cooking_factor_id: servingCookingFactorId || null,
        serving_food_category_id: servingFoodCategoryId || null,
        serving_net_weight: servingNetWeight !== undefined ? servingNetWeight : null,
        useByDays,
        shelfLifeAfterOpeningDays,
        productDescription,
        servingProductDescription,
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

      const recipeIdToUse = currentRecipeId || initialRecipe?.id;
      
      if (recipeIdToUse) {
        recipe.id = recipeIdToUse;
        if (initialRecipe?.userId) {
          recipe.userId = initialRecipe.userId;
        }
        if (initialRecipe?.sharedWith) {
          recipe.sharedWith = initialRecipe.sharedWith;
        }
        if (initialRecipe?.group) {
          recipe.group = initialRecipe.group;
        }
        if (initialRecipe?.groupId) {
          recipe.groupId = initialRecipe.groupId;
        }
        if (initialRecipe?.creatorEmail) {
          recipe.creatorEmail = initialRecipe.creatorEmail;
        }
        if (initialRecipe?.creatorName) {
          recipe.creatorName = initialRecipe.creatorName;
        }
        if (initialRecipe?.distributedTo) {
          recipe.distributedTo = initialRecipe.distributedTo;
        }
        if (initialRecipe?.createdAt) {
          recipe.createdAt = initialRecipe.createdAt;
        }
        if (initialRecipe?.originalAuthorId) {
          recipe.originalAuthorId = initialRecipe.originalAuthorId;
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
        setIsUserModified(false);
        
        let msg = 'המתכון נשמר בהצלחה.';
        if (developmentStatus === 'draft' && validationWarning) {
          msg += `\n\nאזהרה: ${validationWarning}`;
        }
        setSuccessMessage(msg);
        setTimeout(() => {
          setSuccessMessage(null);
        }, 3000); // Increased timeout slightly for longer messages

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
            const matchingFoods = foods.filter(
              f => f.recipeId === savedRecipeId || (linkedFoodId && f.id === linkedFoodId)
            );
            if (matchingFoods.length > 0) {
              for (const syncedFood of matchingFoods) {
                await deleteDoc(doc(db, 'foods', syncedFood.id));
              }
              console.log(`Deleted recipe food sync item for recipeId ${savedRecipeId} because it is no longer composite`);
            }
          } catch (err) {
            console.error("Failed to delete synchronized food item:", err);
          }
        }
        return savedRecipeId;
      }
      return null;
    } catch (err: any) {
      console.error('Save failed:', err);
      setError('חלה שגיאה בשמירת המתכון: ' + err.message);
      return null;
    } finally {
      setIsSaving(false);
    }
  };

  const getAiRecommendations = async () => {
    if (!name.trim() && selectedIngredients.length === 0) {
      notify.warning('אנא הזן שם מתכון או הוסף רכיבים כדי לקבל המלצות AI.');
      return;
    }

    if (onAiAnalysisRun) {
      const allowed = await onAiAnalysisRun();
      if (!allowed) return;
    }

    setIsAiLoading(true);
    setAiError(null);

    try {
      const ingredientsList = selectedIngredients.filter(ing => !ing.isReplaced && ing.showOnLabel !== false).map(ing => ing.nameHe).join(', ');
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

  const displayRecipeName = (name && name.trim()) || (initialRecipe?.name && initialRecipe.name.trim()) || '';

  return (
    <>
      <AnimatePresence>
        {!isMinimized && (
          <div 
            className={`fixed inset-0 z-[50000] flex items-center justify-center transition-all duration-300 ${isMaximized ? 'p-0' : 'p-1 sm:p-1.5'} bg-stone-900/60 backdrop-blur-sm pointer-events-auto`} 
            dir="rtl"
            style={{ zIndex }}
          >
            <motion.div
              onChange={markUserModified}
              onInput={markUserModified}
              initial={{ opacity: 0, scale: 0.98, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 6 }}
              className={`relative bg-stone-50 flex flex-col border border-stone-200/90 transition-all duration-300 ${
                isMaximized 
                  ? 'w-full h-dvh max-w-full rounded-none m-0 shadow-none' 
                  : 'w-full max-w-[99vw] xl:max-w-[98.5vw] h-[98.5dvh] rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden'
              }`}
            >
              {/* Header */}
              <div className="sticky top-0 z-50 bg-stone-900 px-2.5 sm:px-3.5 md:px-4 xl:px-6 py-1.5 sm:py-2 xl:py-2.5 text-white flex flex-row flex-wrap lg:flex-nowrap items-center justify-between gap-2 sm:gap-2.5 xl:gap-3 shrink-0 border-b border-stone-800 overflow-x-auto custom-sticker-scrollbar">
                <div className="flex items-center gap-2 sm:gap-2.5 xl:gap-3 text-right shrink min-w-0 flex-1">
                  <div className="w-7 h-7 sm:w-8 sm:h-8 md:w-9 md:h-9 xl:w-11 xl:h-11 bg-emerald-600 rounded-xl xl:rounded-2xl flex items-center justify-center shadow-lg shadow-emerald-950/40 shrink-0 transition-all">
                    <ChefHat className="w-3.5 h-3.5 sm:w-4 sm:h-4 md:w-5 md:h-5 xl:w-6 xl:h-6 text-white" />
                  </div>
                  <div className="flex flex-col min-w-0 flex-1">
                    <h3 
                      className="text-xs sm:text-[13px] md:text-sm lg:text-[15px] xl:text-lg font-black tracking-tight leading-tight truncate flex items-center gap-1 sm:gap-1.5 transition-all"
                      title={displayRecipeName ? `${initialRecipe ? 'עדכון מתכון וסימון תווית' : 'פיתוח מתכון חדש וסימון תווית'}: ${displayRecipeName}` : undefined}
                    >
                      <span className="shrink-0 hidden xl:inline">
                        {initialRecipe ? 'עדכון מתכון וסימון תווית' : 'פיתוח מתכון חדש וסימון תווית'}
                      </span>
                      <span className="shrink-0 xl:hidden text-stone-300 font-bold">
                        {initialRecipe ? 'מתכון' : 'מתכון חדש'}
                      </span>
                      {displayRecipeName ? (
                        <>
                          <span className="text-stone-400 font-bold shrink-0">:</span>
                          <span className="text-amber-300 font-black truncate text-xs sm:text-[13px] md:text-sm lg:text-[15px] xl:text-lg" dir="auto">
                            {displayRecipeName}
                          </span>
                        </>
                      ) : null}
                    </h3>
                    <p className="text-[9px] xl:text-[10px] text-emerald-400 font-extrabold mt-0.5 max-w-md leading-snug hidden xl:block truncate">
                      מערכת בינת המזון - חישוב ערכים תזונתיים וסימון תווית אוטומטי מלא לפי {getStandardCodeHe(activeStd)}
                    </p>
                  </div>
                </div>
                
                {/* Control Panel / Toolbar */}
                <div className="flex items-center gap-1.5 sm:gap-2 xl:gap-2.5 shrink-0">
                  
                  {/* שלב פיתוח - Stage Selection */}
                  <div className="flex items-center gap-1 sm:gap-1.5 bg-stone-850 px-2 sm:px-2.5 xl:px-3 py-1 sm:py-1.5 rounded-lg xl:rounded-xl border border-stone-800 shrink-0">
                    <span className="text-[10px] xl:text-[11px] font-extrabold text-stone-400 hidden sm:inline">שלב פיתוח:</span>
                    <select
                      value={developmentStatus}
                      onChange={(e) => setDevelopmentStatus(e.target.value as any)}
                      className="bg-transparent text-stone-200 text-[10px] sm:text-[11px] xl:text-xs font-bold focus:outline-none cursor-pointer border-none p-0 pr-0.5 select-none"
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
                    className={`px-2 sm:px-2.5 xl:px-3 py-1 sm:py-1.5 rounded-lg xl:rounded-xl text-[10px] sm:text-[11px] xl:text-xs font-extrabold border transition-all flex items-center gap-1 sm:gap-1.5 cursor-pointer shrink-0 ${
                      isCompositeIngredient 
                        ? 'bg-amber-600/25 border-amber-500/50 text-amber-300 shadow-md' 
                        : 'bg-stone-850 hover:bg-stone-800 border-stone-800 text-stone-400 hover:text-stone-350'
                    }`}
                    title="הקש לסימון מתכון זה כרכיב מורכב"
                  >
                    <Layers className="w-3 h-3 xl:w-3.5 xl:h-3.5 shrink-0" />
                    <span>רכיב מורכב</span>
                  </button>

                  <div className="h-5 xl:h-6 w-[1px] bg-stone-800 hidden md:block shrink-0" />

                  {/* מנגנון נעילת מתכון - Recipe Locking Mechanism */}
                  {initialRecipe?.id && (
                    <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                      {initialRecipe.isLocked ? (
                        initialRecipe.lockedByUid === userId ? (
                          <div className="flex items-center gap-1 sm:gap-1.5 bg-amber-950/50 border border-amber-500/40 text-amber-300 px-2 sm:px-2.5 xl:px-3 py-1 sm:py-1.5 rounded-lg xl:rounded-xl text-[10px] sm:text-[11px] xl:text-xs font-bold shrink-0">
                            <Lock className="w-3 h-3 xl:w-3.5 xl:h-3.5 text-amber-400" />
                            <span>נעול על ידך</span>
                            {onToggleLock ? (
                              <button
                                type="button"
                                onClick={() => onToggleLock(initialRecipe)}
                                className="mr-0.5 sm:mr-1 px-1.5 sm:px-2 xl:px-2.5 py-0.5 bg-amber-500/25 hover:bg-amber-500/40 text-amber-200 rounded-md xl:rounded-lg text-[10px] xl:text-[11px] font-extrabold flex items-center gap-1 cursor-pointer transition-all border border-amber-500/30"
                                title="שחרר נעילת מתכון"
                              >
                                <Unlock className="w-2.5 h-2.5 xl:w-3 xl:h-3" />
                                <span>שחרר נעילה</span>
                              </button>
                            ) : null}
                          </div>
                        ) : (
                          <div className="flex items-center gap-1 sm:gap-1.5 bg-rose-950/50 border border-rose-500/40 text-rose-300 px-2 sm:px-2.5 xl:px-3 py-1 sm:py-1.5 rounded-lg xl:rounded-xl text-[10px] sm:text-[11px] xl:text-xs font-bold shrink-0">
                            <Lock className="w-3 h-3 xl:w-3.5 xl:h-3.5 text-rose-400" />
                            <span>נעול ע״י {initialRecipe.lockedByName || initialRecipe.lockedByEmail || 'משתמש אחר'}</span>
                            {isAdmin && onToggleLock && (
                              <button
                                type="button"
                                onClick={() => onToggleLock(initialRecipe)}
                                className="mr-0.5 sm:mr-1 px-1.5 sm:px-2 py-0.5 bg-rose-500/20 hover:bg-rose-500/40 text-rose-200 rounded-md xl:rounded-lg text-[10px] xl:text-[11px] font-extrabold underline cursor-pointer transition-all"
                                title="שחרר נעילת מנהל"
                              >
                                שחרר נעילת מנהל
                              </button>
                            )}
                          </div>
                        )
                      ) : (
                        onToggleLock && !readOnly && (
                          <button
                            type="button"
                            onClick={() => onToggleLock(initialRecipe)}
                            className="px-2 sm:px-2.5 xl:px-3 py-1 sm:py-1.5 bg-stone-850 hover:bg-stone-800 border border-stone-800 hover:border-stone-700 text-stone-300 hover:text-white rounded-lg xl:rounded-xl text-[10px] sm:text-[11px] xl:text-xs font-bold transition-all flex items-center gap-1 sm:gap-1.5 cursor-pointer shrink-0"
                            title="נעל מתכון לעריכה בלעדית שלך (משתמשים אחרים יוכלו לצפות בלבד)"
                          >
                            <Lock className="w-3 h-3 xl:w-3.5 xl:h-3.5 text-stone-400" />
                            <span>נעל מתכון</span>
                          </button>
                        )
                      )}
                    </div>
                  )}

                  {/* כפתורי שמירה והעלאת קובץ */}
                  {!readOnly && (
                    <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                      {(!initialRecipe?.id && !currentRecipeId) && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setDocumentImportInitialMode('file');
                              setIsDocumentImportModalOpen(true);
                            }}
                            className="px-2 sm:px-2.5 xl:px-3 py-1 sm:py-1.5 xl:py-2 bg-stone-800 hover:bg-stone-750 text-emerald-300 hover:text-white font-bold rounded-lg xl:rounded-xl text-[10px] sm:text-[11px] xl:text-xs transition-all flex items-center gap-1 sm:gap-1.5 cursor-pointer border border-emerald-500/30 hover:border-emerald-500/60 shadow-sm shrink-0 select-none"
                            title="העלאת מתכון מתוך מסמך PDF, Excel, Word, TXT או תמונה"
                          >
                            <FileUp className="w-3 h-3 xl:w-3.5 xl:h-3.5 text-emerald-400 shrink-0" />
                            <span className="hidden md:inline">העלאת מתכון ממסמך</span>
                            <span className="md:hidden">מסמך</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDocumentImportInitialMode('text');
                              setIsDocumentImportModalOpen(true);
                            }}
                            className="px-2 sm:px-2.5 xl:px-3 py-1 sm:py-1.5 xl:py-2 bg-stone-800 hover:bg-stone-750 text-teal-300 hover:text-white font-bold rounded-lg xl:rounded-xl text-[10px] sm:text-[11px] xl:text-xs transition-all flex items-center gap-1 sm:gap-1.5 cursor-pointer border border-teal-500/30 hover:border-teal-500/60 shadow-sm shrink-0 select-none"
                            title="פתיחת חלון להדבקת שם המתכון, רשימת הרכיבים והמשקלים ובניית המתכון בטיוטה"
                          >
                            <ClipboardPaste className="w-3 h-3 xl:w-3.5 xl:h-3.5 text-teal-400 shrink-0" />
                            <span className="hidden lg:inline">הדבקת מתכון (רכיבים ומשקלים)</span>
                            <span className="lg:hidden">הדבקת מתכון</span>
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={handleSave}
                        disabled={isSaving}
                        className="px-2.5 sm:px-3 xl:px-3.5 py-1 sm:py-1.5 xl:py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-650 text-white font-extrabold rounded-lg xl:rounded-xl text-[10px] sm:text-[11px] xl:text-xs transition-all flex items-center gap-1 sm:gap-1.5 cursor-pointer shadow-md shadow-emerald-950/20 shrink-0 select-none"
                        title="שמור מתכון"
                      >
                        {isSaving ? <Loader2 className="w-3 h-3 xl:w-3.5 xl:h-3.5 animate-spin" /> : <Save className="w-3 h-3 xl:w-3.5 xl:h-3.5" />}
                        <span>שמור מתכון</span>
                      </button>
                      {initialRecipe?.isLocked && initialRecipe.lockedByUid === userId && onUnlockRecipeAndIngredients && (
                        <button
                          type="button"
                          onClick={handleSaveAndUnlockAll}
                          disabled={isSaving}
                          className="px-2 sm:px-2.5 xl:px-3 py-1 sm:py-1.5 xl:py-2 bg-amber-600 hover:bg-amber-500 disabled:bg-amber-700 text-white font-extrabold rounded-lg xl:rounded-xl text-[10px] sm:text-[11px] xl:text-xs transition-all flex items-center gap-1 sm:gap-1.5 cursor-pointer shadow-md shadow-amber-950/20 shrink-0 select-none"
                          title="שמור מתכון ושחרר את נעילת המתכון והרכיבים בסיום העבודה עבור שאר חברי הצוות"
                        >
                          <Unlock className="w-3 h-3 xl:w-3.5 xl:h-3.5" />
                          <span className="hidden sm:inline">שמור ושחרר נעילה</span>
                          <span className="sm:hidden">שמור ושחרר</span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Window controlling options: Minimize, Maximize, Close */}
                  <div className="flex items-center gap-0.5 sm:gap-1 bg-stone-850 p-0.5 sm:p-1 rounded-lg xl:rounded-xl border border-stone-800 shrink-0">
                    {/* Minimize Option */}
                    <button
                      type="button"
                      onClick={() => setIsMinimized(true)}
                      className="p-1 sm:p-1.5 text-stone-400 hover:text-white hover:bg-stone-800 rounded-md xl:rounded-lg transition-all cursor-pointer"
                      title="מזער חלון"
                    >
                      <Minus className="w-3.5 h-3.5 xl:w-4 xl:h-4" />
                    </button>

                    {/* Expand/Maximize Option */}
                    {!isIngredientsExpanded && (
                      <>
                        <button
                          type="button"
                          onClick={() => setIsMaximized(!isMaximized)}
                          className="p-1 sm:p-1.5 text-stone-400 hover:text-white hover:bg-stone-800 rounded-md xl:rounded-lg transition-all cursor-pointer"
                          title={isMaximized ? "חלון רגיל" : "מסך מלא"}
                        >
                          {isMaximized ? <Minimize2 className="w-3.5 h-3.5 xl:w-4 xl:h-4" /> : <Maximize2 className="w-3.5 h-3.5 xl:w-4 xl:h-4" />}
                        </button>

                        <div className="w-[1px] h-3.5 xl:h-4 bg-stone-800" />

                        {/* Close Option */}
                        <button
                          type="button"
                          onClick={handleHeaderClose}
                          className="p-1 sm:p-1.5 text-stone-400 hover:text-rose-400 hover:bg-stone-850 rounded-md xl:rounded-lg transition-all cursor-pointer"
                          title="סגור חלון"
                        >
                          <X className="w-3.5 h-3.5 xl:w-4 xl:h-4" />
                        </button>
                      </>
                    )}
                  </div>

                </div>
              </div>

          {/* Locked by another user banner */}
          {initialRecipe?.id && initialRecipe.isLocked && initialRecipe.lockedByUid !== userId && !isAdmin && (
            <div className="bg-amber-950/90 border-b border-amber-600/40 text-amber-200 px-5 py-2.5 flex items-center justify-between text-xs font-bold shrink-0 z-20">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  מתכון זה נעול כעת לעריכה על ידי {initialRecipe.lockedByName || initialRecipe.lockedByEmail || 'משתמש אחר'}. הנך במצב צפייה בלבד (Read-Only) ולא ניתן לשמור שינויים עד לשחרור הנעילה.
                </span>
              </div>
            </div>
          )}

          {/* Sticky Success/Error Notification */}
          <AnimatePresence>
            {successMessage && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="fixed top-20 right-4 z-[100] w-80 bg-emerald-50 border border-emerald-200 shadow-xl rounded-xl overflow-hidden"
              >
                <div className="px-4 py-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 text-emerald-800 font-bold">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    <p className="text-sm">
                      {successMessage}
                    </p>
                  </div>
                  <button 
                    onClick={() => setSuccessMessage(null)}
                    className="p-1 hover:bg-emerald-100 rounded-full transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4 text-emerald-600" />
                  </button>
                </div>
              </motion.div>
            )}
            {error && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="fixed top-20 right-4 z-[100] w-80 bg-rose-50 border border-rose-200 shadow-xl rounded-xl overflow-hidden"
              >
                <div className="px-4 py-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 text-rose-800 font-bold">
                    <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
                    <p className="text-sm">
                      {error}
                    </p>
                  </div>
                  <button 
                    onClick={() => setError(null)}
                    className="p-1 hover:bg-rose-100 rounded-full transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4 text-rose-600" />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Floating Step Change Notification on Wheel / Navigation */}
          <AnimatePresence>
            {stepToast && (
              <motion.div
                initial={{ opacity: 0, y: -20, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.95 }}
                transition={{ duration: 0.18 }}
                className="fixed top-14 left-1/2 -translate-x-1/2 z-[70000] pointer-events-none bg-stone-900/90 text-white backdrop-blur-md px-4 py-2 rounded-full shadow-2xl flex items-center gap-2.5 border border-stone-700/60"
                dir="rtl"
              >
                <div className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center font-black text-[11px] shadow-sm shrink-0">
                  {stepToast.step.num}
                </div>
                <span className="text-xs font-black">{stepToast.step.label}</span>
                <span className="text-[10px] font-bold text-stone-300">
                  {navigationMode === 'stepped' ? '• מעבר לשלב הנבחר' : (stepToast.dir === 'next' ? '• מעבר לשלב הבא' : '• מעבר לשלב הקודם')}
                </span>
                {navigationMode === 'stepped' ? (
                  <MousePointerClick className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                ) : (
                  <Mouse className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                )}
              </motion.div>
            )}
          </AnimatePresence>

          <div ref={mainContentScrollRef} onScroll={handleScroll} className={`flex-1 min-h-0 ${navigationMode === 'stepped' && activeStep === 'ingredients' ? 'overflow-y-auto md:overflow-y-hidden flex flex-col p-1.5 lg:p-2 pt-1' : 'overflow-y-auto p-2 lg:p-3 pt-1 lg:pt-1.5'} relative scroll-smooth`}>
            <div className={`w-full flex flex-col md:flex-row gap-2.5 lg:gap-4 ${navigationMode === 'stepped' && activeStep === 'ingredients' ? 'flex-1 min-h-0 items-stretch' : 'items-start'}`}>
              
              {/* Sticky Stepper Sidebar/Topbar */}
              <div className={`w-full md:shrink-0 md:sticky md:top-2 h-fit md:self-start z-30 mb-3 md:mb-0 transition-all duration-300 ${
                isSidebarCollapsed ? 'md:w-16 lg:w-20' : 'md:w-48 lg:w-56 xl:w-64'
              }`}>
                <div className="bg-white/95 border border-stone-200/80 rounded-[2rem] shadow-[0_4px_20px_rgba(0,0,0,0.02)] text-right flex flex-col justify-start overflow-hidden backdrop-blur-md">
                  
                  {/* Sticky Header - Mode switcher and sidebar controls (without steps title) */}
                  <div className="p-2.5 lg:p-3 border-b border-stone-100 flex items-center justify-between bg-white z-10 select-none shrink-0 gap-2">
                    {!isSidebarCollapsed ? (
                      <>
                        {/* Navigation Mode Switcher: Click vs Scroll */}
                        <div className="flex items-center bg-stone-100/90 p-0.5 rounded-xl border border-stone-200/80 text-[11px] font-bold shadow-2xs">
                          <button
                            type="button"
                            onClick={() => handleNavigationModeChange('stepped')}
                            className={`px-3 py-1 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                              navigationMode === 'stepped'
                                ? 'bg-emerald-600 text-white shadow-xs font-black'
                                : 'text-stone-500 hover:text-stone-800'
                            }`}
                            title="מעבר בלחיצה: מציג את השלב שנבחר בלבד ללא צורך בגלילה"
                          >
                            <MousePointerClick className="w-3.5 h-3.5 shrink-0" />
                            <span>בלחיצה</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleNavigationModeChange('scroll')}
                            className={`px-3 py-1 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                              navigationMode === 'scroll'
                                ? 'bg-emerald-600 text-white shadow-xs font-black'
                                : 'text-stone-500 hover:text-stone-800'
                            }`}
                            title="גלילה רציפה: מציג את כל שלבי המתכון ברצף"
                          >
                            <Scroll className="w-3.5 h-3.5 shrink-0" />
                            <span>גלילה</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => setIsSidebarCollapsed(true)}
                          className="p-1.5 hover:bg-stone-50 rounded-xl text-stone-400 hover:text-stone-700 transition-colors cursor-pointer shrink-0"
                          title="צמצם חלון שלבים"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <div className="flex items-center justify-between w-full">
                        <button
                          type="button"
                          onClick={() => handleNavigationModeChange(navigationMode === 'stepped' ? 'scroll' : 'stepped')}
                          className={`p-1.5 rounded-xl transition-all flex items-center justify-center cursor-pointer border ${
                            navigationMode === 'stepped'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-stone-50 text-stone-600 border-stone-200'
                          }`}
                          title={navigationMode === 'stepped' ? 'מצב מעבר בלחיצה פעיל - לחץ למעבר לגלילה' : 'מצב גלילה פעיל - לחץ למעבר ללחיצה'}
                        >
                          {navigationMode === 'stepped' ? <MousePointerClick className="w-3.5 h-3.5" /> : <Scroll className="w-3.5 h-3.5" />}
                        </button>

                        <button
                          type="button"
                          onClick={() => setIsSidebarCollapsed(false)}
                          className="p-1.5 hover:bg-stone-50 rounded-xl text-stone-400 hover:text-stone-700 transition-colors cursor-pointer shrink-0"
                          title="הצג חלון שלבים"
                        >
                          <ChevronLeft className="w-4 h-4 rotate-180" />
                        </button>
                      </div>
                    )}
                  </div>
                  
                  {/* Scrollable list of steps */}
                  <div 
                    className={`py-2 px-2.5 lg:px-3 text-right flex gap-1.5 custom-sticker-scrollbar transition-all duration-300 overscroll-contain overscroll-y-contain ${
                    isSidebarCollapsed 
                      ? 'hidden md:flex md:flex-col md:overflow-y-auto md:max-h-[calc(100dvh-14.5rem)]' 
                      : 'flex flex-row overflow-x-auto md:flex-col md:overflow-y-auto md:max-h-[calc(100dvh-14.5rem)]'
                  }`}>
                    {RECIPE_BUILDER_STEPS.map((step, idx) => {
                      const Icon = step.icon;
                      const isActive = activeStep === step.id;
                      return (
                        <button
                          key={step.id}
                          id={`step-btn-${step.id}`}
                          type="button"
                          onClick={() => handleStepClick(step.id)}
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
                          {idx < RECIPE_BUILDER_STEPS.length - 1 && (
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
              <div className={`flex-1 min-w-0 w-full flex flex-col ${navigationMode === 'stepped' && activeStep === 'ingredients' ? 'min-h-0 h-full' : 'space-y-3'}`}>
                <div className={`w-full flex flex-col ${navigationMode === 'stepped' && activeStep === 'ingredients' ? 'flex-1 min-h-0' : 'space-y-3'}`}>
              
              {/* Main Editor Section */}
              <div className={`flex flex-col ${navigationMode === 'stepped' && activeStep === 'ingredients' ? 'flex-1 min-h-0' : 'space-y-3'}`}>

                      <div 
                        id="recipe-name-section-container" 
                        className={`font-sans rounded-2xl border transition-all duration-300 bg-white mb-2 ${
                          navigationMode === 'stepped' && activeStep !== 'recipe_name' ? 'hidden' : ''
                        } ${
                          navigationMode === 'stepped' ? 'flex flex-col justify-between' : ''
                        } ${
                          activeStep === 'recipe_name' 
                            ? 'border-emerald-300/80 shadow-md ring-1 ring-emerald-500/20' 
                            : 'border-stone-200/80 hover:border-stone-300'
                        }`}
                      >
                        {/* Step Header */}
                        <div 
                          onClick={() => handleStepClick('recipe_name')}
                          className={`py-2 px-4 border-b text-right flex items-center justify-between transition-all duration-300 cursor-pointer ${
                            activeStep === 'recipe_name' ? 'bg-gradient-to-r from-emerald-50/70 via-emerald-50/40 to-emerald-50/10 border-emerald-200' : 'bg-stone-50/80 hover:bg-stone-100 border-stone-100'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <div className="w-7.5 h-7.5 rounded-lg bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-600/20 shrink-0">
                              <Tag className="w-3.5 h-3.5" />
                            </div>
                            <div>
                              <span className="text-sm font-semibold text-slate-800">נתוני מוצר</span>
                              <span className="hidden sm:inline-block text-xs font-normal text-slate-500 mr-2">
                                {allowManualRuleChecks 
                                  ? `(הגדרת שם המזון, יצרן, כשרות לפי ${activeStd === '1169' ? 'תקן 1169' : 'ת"י 1145'} ובדיקת תאימות AI)`
                                  : `(הגדרת שם המזון, השם המסחרי, יצרן וכשרות לפי ${activeStd === '1169' ? 'תקן 1169' : 'ת"י 1145'})`
                                }
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="p-3.5 sm:p-5 lg:p-6 space-y-4 text-right flex-1 flex flex-col" dir="rtl">
                          {/* Desktop / Laptop Widescreen Grid */}
                          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                            
                            {/* RIGHT COLUMN: שם מתכון, קטגוריה ופרטי מוצר */}
                            <div className={allowManualRuleChecks ? "lg:col-span-7 xl:col-span-7 flex flex-col gap-4" : "lg:col-span-12 xl:col-span-12 flex flex-col gap-4"}>
                              
                              {/* Quick Recipe Upload from Document or Text Paste Banner (Only for NEW recipes) */}
                              {(!initialRecipe?.id && !currentRecipeId) && (
                                <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-white rounded-2xl p-4 border border-emerald-200/90 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-right">
                                  <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                                      <FileUp className="w-5 h-5" />
                                    </div>
                                    <div>
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <h4 className="text-xs sm:text-sm font-black text-emerald-950">
                                          העלאת מתכון ממסמך או הדבקת רשימת רכיבים ומשקלים
                                        </h4>
                                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-200 text-emerald-900 font-bold">
                                          בנייה אוטומטית בטיוטה
                                        </span>
                                      </div>
                                      <p className="text-[11px] text-emerald-800/90 mt-0.5 font-medium">
                                        העלה קובץ (PDF, Excel, Word, תמונה) או פתח חלון להדבקת שם המתכון, רשימת הרכיבים והמשקלים לבנייה אוטומטית במנהל המתכונים בסטטוס טיוטה.
                                      </p>
                                    </div>
                                  </div>

                                  <div className="w-full sm:w-auto flex flex-wrap items-center gap-2 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setDocumentImportInitialMode('file');
                                        setIsDocumentImportModalOpen(true);
                                      }}
                                      className="flex-1 sm:flex-initial px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl shadow-xs hover:shadow-md transition-all flex items-center justify-center gap-1.5 shrink-0 cursor-pointer active:scale-95"
                                    >
                                      <FileUp className="w-4 h-4" />
                                      <span>העלה מסמך</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setDocumentImportInitialMode('text');
                                        setIsDocumentImportModalOpen(true);
                                      }}
                                      className="flex-1 sm:flex-initial px-3.5 py-2 bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 font-black text-xs rounded-xl shadow-xs hover:shadow-md transition-all flex items-center justify-center gap-1.5 shrink-0 cursor-pointer active:scale-95"
                                    >
                                      <ClipboardPaste className="w-4 h-4 text-emerald-600" />
                                      <span>הדבק מתכון (שם, רכיבים ומשקלים)</span>
                                    </button>
                                  </div>
                                </div>
                              )}

                              {/* Main Card: הגדרת שם המתכון */}
                              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-stone-200/90 shadow-[0_2px_12px_rgba(0,0,0,0.02)] flex flex-col gap-4 text-right">

                                {/* שורה ראשונה: שם מתכון מסחרי, שם חברה ומק"ט מוצר (SKU) צמודים זה לצד זה */}
                                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
                                  {/* שדה 1: שם מתכון מסחרי */}
                                  <div className="sm:col-span-6 lg:col-span-6 xl:col-span-6 flex flex-col">
                                    <div className="flex items-center justify-between px-1">
                                      <label className="text-[13px] font-medium text-slate-700 flex items-center gap-1.5 mb-1.5">
                                        <span>שם מתכון מסחרי</span>
                                        <span className="text-rose-500 text-xs">*</span>
                                      </label>
                                      <span className="text-[11px] font-normal text-slate-400 select-none mb-1.5">
                                        {name.length} תווים
                                      </span>
                                    </div>
                                    <div className="relative group">
                                      <input 
                                        type="text" 
                                        value={name}
                                        onChange={(e) => {
                                          const newName = e.target.value;
                                          setName(newName);
                                          setIsComplianceApplied(false);
                                          if (complianceResult && newName.trim().toLowerCase() !== name.trim().toLowerCase()) {
                                            setComplianceResult(null);
                                          }
                                        }}
                                        onBlur={() => {
                                          const syncedName = autoSyncRecipeName(name, selectedIngredients, netWeight, totalWeight);
                                          setName(syncedName);
                                          setSelectedIngredients(prev => autoMarkQidForFeaturedIngredients(prev, syncedName));
                                        }}
                                        className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white shadow-sm focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-colors text-[13px] font-normal text-slate-900 placeholder:text-slate-400 placeholder:text-xs outline-none text-right"
                                        placeholder="לדוגמה: עוגת שמרים שוקולד עם אגוזי לוז..."
                                      />
                                      {name && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setName('');
                                            setIsComplianceApplied(false);
                                            setComplianceResult(null);
                                          }}
                                          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                                          title="נקה שם מסחרי"
                                        >
                                          <X className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                    <p className="text-[11px] font-normal text-slate-500 mt-1.5 leading-relaxed pr-1">
                                      שם המוצר השיווקי או המסחרי.
                                    </p>
                                  </div>

                                  {/* שדה 2: שם חברה (אופציונלי) */}
                                  <div className="sm:col-span-3 lg:col-span-3 xl:col-span-3 flex flex-col">
                                    <div className="flex items-center justify-between px-1">
                                      <label className="text-[13px] font-medium text-slate-700 flex items-center gap-1.5 mb-1.5">
                                        <Building2 className="w-3.5 h-3.5 text-slate-500" />
                                        <span>שם חברה</span>
                                        <span className="text-[11px] text-slate-400 font-normal">(אופציונלי)</span>
                                      </label>
                                    </div>
                                    <div className="relative group">
                                      <select
                                        value={companyName}
                                        onChange={(e) => {
                                          markUserModified();
                                          setCompanyName(e.target.value);
                                        }}
                                        className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white shadow-sm focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-colors text-[13px] font-normal text-slate-900 outline-none text-right cursor-pointer"
                                      >
                                        <option value=""></option>
                                        {companyName && !availableCompanyNames.includes(companyName) && (
                                          <option value={companyName}>{companyName}</option>
                                        )}
                                        {availableCompanyNames.map((comp) => (
                                          <option key={comp} value={comp}>
                                            {comp}
                                          </option>
                                        ))}
                                      </select>
                                      {companyName && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            markUserModified();
                                            setCompanyName('');
                                          }}
                                          className="absolute left-7 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                                          title="נקה שם חברה"
                                        >
                                          <X className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                    <p className="text-[11px] font-normal text-slate-500 mt-1.5 leading-relaxed pr-1">
                                      בחירת שם חברה מתוך הרשימה שהוגדרה בהגדרות.
                                    </p>
                                  </div>

                                  {/* מק"ט מוצר (SKU) */}
                                  <div className="sm:col-span-3 lg:col-span-3 xl:col-span-3 flex flex-col">
                                    <div className="flex items-center justify-between px-1">
                                      <label className="text-[13px] font-medium text-slate-700 flex items-center gap-1.5 mb-1.5">
                                        <Hash className="w-3.5 h-3.5 text-slate-500" />
                                        <span>מק"ט מוצר (SKU)</span>
                                      </label>
                                      <span className="text-[11px] font-normal text-slate-400 select-none mb-1.5">
                                        {(sku || '').length} תווים
                                      </span>
                                    </div>
                                    <div className="relative group">
                                      <input 
                                        type="text" 
                                        value={sku}
                                        onChange={(e) => setSku(e.target.value)}
                                        className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white shadow-sm focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-colors font-mono text-xs font-normal text-slate-900 placeholder:text-slate-400 placeholder:text-xs outline-none text-right"
                                        placeholder="למשל: PRD-10042..."
                                      />
                                      {sku && (
                                        <button
                                          type="button"
                                          onClick={() => setSku('')}
                                          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                                          title="נקה מק״ט"
                                        >
                                          <X className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                    <p className="text-[11px] font-normal text-slate-500 mt-1.5 leading-relaxed pr-1">
                                      קוד פריט / מק״ט לזיהוי.
                                    </p>
                                  </div>
                                </div>

                                {/* שדה 2: שם מתכון לתווית (שם מזון) על פי התקן - מותאם בדיוק לגודל ולרוחב של שם המתכון המסחרי */}
                                <div className="pt-2 border-t border-stone-100">
                                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
                                    {/* שדה 2: שם מזון לפי התקן (תואם בדיוק לעמודת שם המתכון המסחרי) */}
                                    <div className="sm:col-span-6 lg:col-span-6 xl:col-span-6 flex flex-col">
                                      <div className="flex items-center justify-between px-1">
                                        <label className="text-[13px] font-medium text-slate-700 flex items-center gap-1.5 mb-1.5">
                                          <FileText className="w-3.5 h-3.5 text-emerald-600" />
                                          <span>שם מתכון לתווית (שם מזון) על פי התקן</span>
                                          <span className="text-rose-500 text-xs">*</span>
                                        </label>
                                        <span className="text-[11px] font-normal text-slate-400 select-none mb-1.5">
                                          {(foodName || '').length} תווים
                                        </span>
                                      </div>
                                      <div className="relative group">
                                        <input 
                                          type="text" 
                                          value={foodName}
                                          onChange={(e) => {
                                            const val = e.target.value;
                                            setFoodName(val);
                                            setIsComplianceApplied(false);
                                            if (complianceResult && val.trim().toLowerCase() !== foodName.trim().toLowerCase()) {
                                              setComplianceResult(null);
                                            }
                                          }}
                                          className={`w-full h-10 px-3 rounded-lg border bg-white shadow-sm focus:ring-1 focus:ring-emerald-600 transition-colors text-[13px] font-normal text-slate-900 placeholder:text-slate-400 placeholder:text-xs outline-none text-right ${
                                            complianceResult
                                              ? complianceResult.isValid
                                                ? 'border-emerald-400 focus:border-emerald-600'
                                                : 'border-amber-400 focus:border-amber-600'
                                              : 'border-slate-300 focus:border-emerald-600'
                                          }`}
                                          placeholder="הזן שם מזון רשמי לפי התקן (לדוגמה: עוגת שמרים במילוי שוקולד)..."
                                        />
                                        <div className="absolute left-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                                          {!foodName && name && (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setFoodName(name);
                                                setIsComplianceApplied(false);
                                                setComplianceResult(null);
                                              }}
                                              className="text-[10px] font-bold text-stone-500 hover:text-emerald-700 bg-stone-100 hover:bg-emerald-50 px-2 py-1 rounded-md border border-stone-200 flex items-center gap-1 transition-colors cursor-pointer"
                                              title="העתק מהשם המסחרי"
                                            >
                                              <Copy className="w-3 h-3" />
                                              <span>העתק משם מסחרי</span>
                                            </button>
                                          )}
                                          {foodName && (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setFoodName('');
                                                setIsComplianceApplied(false);
                                                setComplianceResult(null);
                                              }}
                                              className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                                              title="נקה שם מזון"
                                            >
                                              <X className="w-3.5 h-3.5" />
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                      <p className="text-[11px] font-normal text-slate-500 mt-1.5 leading-relaxed pr-1">
                                        שם המזון כפי שיופיע בתווית הסימון. לפי {activeStd === '1169' ? 'תקן 1169' : 'תקן 1145'}, אין לכלול סימון אחוזים (%) בתוך השם עצמו.
                                      </p>

                                      {/* דוח תוצאות בדיקת תקינות AI צמוד ישירות לשדה שם המזון */}
                                      {complianceError && (
                                        <div className="mt-2 p-2.5 bg-red-50/90 border border-red-200 rounded-xl flex items-start gap-2 text-red-700 text-xs font-bold">
                                          <AlertCircle className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
                                          <div className="flex-1 leading-snug">{complianceError}</div>
                                          <button onClick={() => setComplianceError(null)} className="text-red-400 hover:text-red-600 cursor-pointer">
                                            <X className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      )}

                                      {complianceResult && (
                                        <div className={`mt-2.5 p-3.5 rounded-xl border transition-all shadow-xs ${
                                          complianceResult.isValid 
                                            ? 'bg-emerald-50/90 border-emerald-300 text-emerald-950' 
                                            : 'bg-amber-50/95 border-amber-300 text-amber-950'
                                        }`}>
                                          <div className="flex items-center justify-between gap-2 pb-2 border-b border-black/5">
                                            <div className="flex items-center gap-2">
                                              {complianceResult.isValid ? (
                                                <div className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                                </div>
                                              ) : (
                                                <div className="w-5 h-5 rounded-full bg-amber-600 text-white flex items-center justify-center shrink-0">
                                                  <AlertTriangle className="w-3.5 h-3.5" />
                                                </div>
                                              )}
                                              <span className="text-xs font-black">
                                                דוח בדיקת AI לשם המזון ({getStandardNameHe(activeStd)})
                                              </span>
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                              <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                                                complianceResult.isValid 
                                                  ? 'bg-emerald-200/80 text-emerald-800' 
                                                  : 'bg-amber-200 text-amber-900'
                                              }`}>
                                                {complianceResult.isValid ? 'תואם לתקן ✓' : 'נדרש תיקון/התאמה'}
                                              </span>
                                              <button
                                                type="button"
                                                onClick={() => setComplianceResult(null)}
                                                className="text-stone-400 hover:text-stone-600 p-0.5 cursor-pointer"
                                                title="סגור דוח זה"
                                              >
                                                <X className="w-3.5 h-3.5" />
                                              </button>
                                            </div>
                                          </div>

                                          {/* נימוק והסבר תמציתי */}
                                          {(complianceResult.reason || complianceResult.explanation) && (
                                            <p className="text-[11px] font-semibold mt-2 leading-relaxed text-stone-800">
                                              {complianceResult.reason || complianceResult.explanation}
                                            </p>
                                          )}

                                          {/* ליקויים שנמצאו */}
                                          {complianceResult.issues && complianceResult.issues.length > 0 && (
                                            <div className="mt-2 space-y-1">
                                              <span className="text-[10.5px] font-bold text-amber-900 block">ליקויים שנמצאו לפי כללי התקן:</span>
                                              <ul className="space-y-1 text-[11px] text-amber-900/90 list-disc list-inside bg-white/70 p-2 rounded-lg border border-amber-200/60">
                                                {complianceResult.issues.map((issue: string, idx: number) => (
                                                  <li key={idx} className="leading-snug">{issue}</li>
                                                ))}
                                              </ul>
                                            </div>
                                          )}

                                          {/* הצעת שם מתוקן עם כפתור אימוץ מיידי */}
                                          {!complianceResult.isValid && complianceResult.correctedName && complianceResult.correctedName.trim() !== '' && complianceResult.correctedName.trim() !== ((foodName && foodName.trim()) ? foodName.trim() : '') && (
                                            <div className="mt-2.5 bg-white/95 border border-emerald-300 rounded-xl p-2.5 shadow-xs flex items-center justify-between gap-2 flex-wrap">
                                              <div className="flex-1 min-w-[180px]">
                                                <span className="text-[10px] font-black text-emerald-800 flex items-center gap-1 mb-0.5">
                                                  <Sparkles className="w-3 h-3 text-emerald-600" />
                                                  הצעה לשם מתוקן ותקני (AI):
                                                </span>
                                                <span className="text-xs font-black text-stone-900 block">
                                                  {complianceResult.correctedName}
                                                </span>
                                              </div>
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  if (complianceResult.correctedName) {
                                                    setNameBeforeCompliance((foodName && foodName.trim()) ? foodName.trim() : '');
                                                    const corrected = complianceResult.correctedName;
                                                    setFoodName(corrected);
                                                    setSelectedIngredients(prev => autoMarkQidForFeaturedIngredients(prev, corrected));
                                                    setIsComplianceApplied(true);
                                                    const approvedResult = { ...complianceResult, isValid: true, reason: 'שם המזון עודכן לשם התקני שהוצע על ידי ה-AI.', issues: [], recommendations: [], correctedName: '', explanation: '' };
                                                    setComplianceResult(approvedResult);
                                                    const finalWeight = netWeight && netWeight > 0 ? netWeight : totalWeight;
                                                    const newKey = getComplianceCacheKey(corrected, selectedIngredients, activeStd, finalWeight);
                                                    complianceCacheRef.current.set(newKey, approvedResult);
                                                    try {
                                                      const stored = JSON.parse(sessionStorage.getItem('food_name_compliance_cache') || '{}');
                                                      stored[newKey] = approvedResult;
                                                      sessionStorage.setItem('food_name_compliance_cache', JSON.stringify(stored));
                                                    } catch {}
                                                  }
                                                }}
                                                className="px-2.5 py-1 bg-emerald-600 text-white text-[10.5px] font-black rounded-lg hover:bg-emerald-700 transition-all cursor-pointer shadow-xs shrink-0"
                                              >
                                                אמץ שם מוצע זה ✓
                                              </button>
                                            </div>
                                          )}

                                          {/* סטטוס QUID מהיר לרכיבים המוזכרים בשם */}
                                          {complianceResult.ingredientChecks && complianceResult.ingredientChecks.length > 0 && (
                                            <div className="mt-2.5 pt-2 border-t border-black/5">
                                              <div className="flex items-center justify-between gap-1 mb-1.5">
                                                <span className="text-[10.5px] font-bold text-stone-700 flex items-center gap-1">
                                                  <ListChecks className="w-3 h-3 text-emerald-600" />
                                                  סימון כמותי (QUID) לרכיבי השם:
                                                </span>
                                                {complianceResult.ingredientChecks.some(c => !isFlavoringIngredient(c.ingredientName) && (c.status === 'missing_qid' || (!c.isQidMarked && c.isMentionedInFoodName))) && (
                                                  <button
                                                    type="button"
                                                    onClick={() => {
                                                      const targetFood = (foodName && foodName.trim()) ? foodName.trim() : '';
                                                      const mentionedNames = complianceResult.ingredientChecks
                                                        ?.filter(c => !isFlavoringIngredient(c.ingredientName) && (c.status === 'missing_qid' || c.isMentionedInFoodName || c.isQidRequired))
                                                        .map(c => c.ingredientName) || [];
                                                      
                                                      setSelectedIngredients(prev => prev.map(ing => {
                                                        if (isFlavoringIngredient(ing)) return ing;
                                                        const shouldMark = mentionedNames.some(m => 
                                                          !isFlavoringIngredient(m) && (m === ing.nameHe || ing.nameHe.includes(m) || m.includes(ing.nameHe))
                                                        ) || isIngredientInProductName(ing.nameHe, targetFood);
                                                        return shouldMark ? { ...ing, showQidOnLabel: true } : ing;
                                                      }));

                                                      setComplianceResult(prev => {
                                                        if (!prev) return null;
                                                        const updatedChecks = (prev.ingredientChecks || []).map(c => {
                                                          if (isFlavoringIngredient(c.ingredientName)) {
                                                            return { ...c, isQidRequired: false, status: 'compliant' as const };
                                                          }
                                                          return (c.status === 'missing_qid' || c.isMentionedInFoodName)
                                                            ? { ...c, isQidMarked: true, status: 'compliant' as const }
                                                            : c;
                                                        });
                                                        const nameLooksValid = !prev.correctedName || prev.correctedName.trim() === '' || prev.correctedName.trim() === targetFood;
                                                        return {
                                                          ...prev,
                                                          ingredientChecks: updatedChecks,
                                                          isValid: nameLooksValid ? true : prev.isValid,
                                                          issues: prev.issues.filter(i => !i.toLowerCase().includes('qid') && !i.includes('סימון כמותי') && !i.includes('אחוז'))
                                                        };
                                                      });
                                                    }}
                                                    className="text-[9.5px] font-black px-2 py-0.5 bg-amber-600 hover:bg-amber-700 text-white rounded cursor-pointer"
                                                  >
                                                    סמן QUID לכולם
                                                  </button>
                                                )}
                                              </div>
                                              <div className="flex flex-wrap gap-1.5">
                                                {complianceResult.ingredientChecks.map((chk, idx) => {
                                                  const isFlavor = isFlavoringIngredient(chk.ingredientName);
                                                  return (
                                                    <span 
                                                      key={idx}
                                                      className={`text-[10px] px-2 py-0.5 rounded-md border flex items-center gap-1 font-bold ${
                                                        isFlavor
                                                          ? 'bg-stone-100 border-stone-200 text-stone-600'
                                                          : chk.status === 'compliant' || chk.isQidMarked
                                                            ? 'bg-emerald-100/90 border-emerald-300 text-emerald-900'
                                                            : 'bg-amber-100 border-amber-300 text-amber-900'
                                                      }`}
                                                    >
                                                      {isFlavor ? (
                                                        <Info className="w-2.5 h-2.5 text-stone-500" />
                                                      ) : chk.status === 'compliant' || chk.isQidMarked ? (
                                                        <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
                                                      ) : (
                                                        <AlertCircle className="w-2.5 h-2.5 text-amber-600" />
                                                      )}
                                                      <span>{chk.ingredientName}</span>
                                                      {chk.percentage && <span>({chk.percentage}%)</span>}
                                                      <span className="font-normal opacity-80">
                                                        {isFlavor ? 'פטור מ-QUID' : (chk.status === 'compliant' || chk.isQidMarked ? '✓' : 'חסר')}
                                                      </span>
                                                    </span>
                                                  );
                                                })}
                                              </div>
                                            </div>
                                          )}
                                        </div>
                                      )}
                                    </div>

                                    {/* שדה 3: הוראות שימוש לתווית (מועבר לכאן מיד אחרי שם המתכון לתווית) */}
                                    <div className="sm:col-span-6 lg:col-span-6 xl:col-span-6 flex flex-col">
                                      <div className="flex items-center justify-between px-1">
                                        <label className="text-[13px] font-medium text-slate-700 flex items-center gap-1.5 mb-1.5">
                                          <Package className="w-3.5 h-3.5 text-blue-600" />
                                          <span>הוראות שימוש לתווית</span>
                                        </label>
                                        <div className="flex items-center gap-2 mb-1.5">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setTempLabelInstructions(labelInstructions.slice(0, 50));
                                              setIsLabelInstructionsOpen(true);
                                            }}
                                            className="text-[11px] font-bold text-blue-600 hover:text-blue-700 hover:underline transition-colors cursor-pointer"
                                            title="פתח חלון עריכה וביטויים נפוצים"
                                          >
                                            ביטויים נפוצים
                                          </button>
                                          <span className="text-[11px] font-normal text-slate-400 select-none">
                                            {labelInstructions.length}/50 תווים
                                          </span>
                                        </div>
                                      </div>
                                      <div className="relative group">
                                        <input
                                          type="text"
                                          value={labelInstructions}
                                          maxLength={50}
                                          onChange={(e) => {
                                            markUserModified();
                                            setLabelInstructions(e.target.value.slice(0, 50));
                                          }}
                                          className="w-full h-10 px-3 pl-9 rounded-lg border border-slate-300 bg-white shadow-sm focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-colors text-[13px] font-normal text-slate-900 placeholder:text-slate-400 placeholder:text-xs outline-none text-right"
                                          placeholder="לדוגמה: חימום במיקרוגל למשך 2 דקות, הוספת מים רותחים..."
                                        />
                                        {labelInstructions && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              markUserModified();
                                              setLabelInstructions('');
                                            }}
                                            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                                            title="נקה הוראות שימוש"
                                          >
                                            <X className="w-3.5 h-3.5" />
                                          </button>
                                        )}
                                      </div>
                                      <p className="text-[11px] font-normal text-slate-500 mt-1.5 leading-relaxed pr-1">
                                        הנחיות הכנה, חימום במיקרוגל, אפייה או הוספת מים (מופיע בתווית המוצר).
                                      </p>
                                    </div>
                                  </div>
                                </div>

                                {/* תיאור והערות פיתוח */}
                                <div className="flex flex-col pt-1 border-t border-stone-100">
                                  <label className="text-[13px] font-medium text-slate-700 flex items-center gap-1.5 mb-1.5">
                                    <FileText className="w-3.5 h-3.5 text-slate-500" />
                                    <span>תיאור המתכון והערות פיתוח פנימיות</span>
                                  </label>
                                  <textarea
                                    value={productDescription}
                                    onChange={(e) => setProductDescription(e.target.value)}
                                    rows={3}
                                    className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white shadow-sm focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-colors text-[13px] font-normal text-slate-900 placeholder:text-slate-400 placeholder:text-xs outline-none text-right resize-none"
                                    placeholder="הזן תיאור כללי, מפרט המוצר, אופי הטעמים או הערות חשובות לצוות הפיתוח..."
                                  />
                                </div>
                              </div>
                            </div>

                            {/* LEFT COLUMN: לוח תקינות AI וכללי רגולציה (lg:col-span-5 xl:col-span-5) */}
                            {allowManualRuleChecks && (
                              <div className="lg:col-span-5 xl:col-span-5 flex flex-col gap-4">
                              
                              {/* CARD: מרכז בדיקת תקינות AI */}
                              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-stone-200/90 shadow-[0_2px_12px_rgba(0,0,0,0.02)] flex flex-col gap-3.5 text-right">
                                <div className="flex items-center justify-between pb-2 border-b border-stone-100">
                                  <div className="flex items-center gap-2">
                                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                                    <h4 className="text-xs font-black text-stone-800">בדיקת תאימות AI לשם המזון</h4>
                                  </div>
                                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/60">
                                    {getStandardNameHe(activeStd)}
                                  </span>
                                </div>

                                <p className="text-[11px] text-stone-500 leading-relaxed">
                                  ניתוח מול {activeStd === '1169' ? 'תקן 1169 (EU 1169)' : 'תקן ישראלי 1145'} להבטחת עמידה בכללי סימון רכיבים מודגשים (QUID), שימוש ב"עם" מול "בטעם", ומניעת הטעיית צרכנים.
                                </p>

                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      checkNameCompliance();
                                    }}
                                    disabled={isCheckingCompliance}
                                    className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-black border transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm ${
                                      isComplianceApplied 
                                        ? 'bg-emerald-600 border-emerald-500 text-white shadow-emerald-500/20' 
                                        : isCheckingCompliance
                                          ? 'bg-stone-100 border-stone-200 text-stone-400'
                                          : 'bg-emerald-50 border-emerald-300 text-emerald-700 hover:bg-emerald-100'
                                    }`}
                                  >
                                    {isCheckingCompliance ? (
                                      <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        <span>בודק תאימות ל-{activeStd}...</span>
                                      </>
                                    ) : (
                                      <>
                                        <ShieldAlert className="w-4 h-4 text-emerald-600" />
                                        <span>{isComplianceApplied ? 'שם נבדק ומאושר ✓' : 'הפעל בדיקת תקינות השם'}</span>
                                      </>
                                    )}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => setShowNameRules(!showNameRules)}
                                    className={`w-11 h-[42px] rounded-xl border transition-all flex items-center justify-center cursor-pointer shadow-xs shrink-0 ${
                                      showNameRules
                                        ? 'bg-emerald-600 border-emerald-500 text-white shadow-emerald-500/20'
                                        : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'
                                    }`}
                                    title={showNameRules ? `הסתר 5 כללי הזהב (${activeStd === '1169' ? 'תקן 1169' : 'ת"י 1145'})` : `הצג 5 כללי הזהב (${activeStd === '1169' ? 'תקן 1169' : 'ת"י 1145'})`}
                                  >
                                    {showNameRules ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                  </button>
                                </div>

                                {/* Results or Errors */}
                                {complianceError && (
                                  <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2 text-red-700 text-xs font-bold">
                                    <AlertCircle className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
                                    <div className="flex-1">{complianceError}</div>
                                    <button onClick={() => setComplianceError(null)} className="text-red-400 hover:text-red-600 cursor-pointer">
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                )}

                                {complianceResult && (
                                  <div className={`p-4 rounded-xl border ${complianceResult.isValid ? 'bg-emerald-50/80 border-emerald-200' : 'bg-amber-50/80 border-amber-200'}`}>
                                    <div className="flex items-start gap-2.5">
                                      {complianceResult.isValid ? (
                                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                      ) : (
                                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                                      )}
                                      <div className="flex-1">
                                        <div className="text-xs font-black text-stone-900">
                                          {complianceResult.isValid ? 'שם המזון עומד בדרישות התקן' : 'שם המזון אינו עומד בדרישות התקן'}
                                        </div>

                                        {!complianceResult.isValid && (
                                          <>
                                            {(complianceResult.reason || complianceResult.explanation) && (
                                              <p className="text-[11px] font-semibold text-amber-900/90 leading-relaxed mt-1">
                                                {complianceResult.reason || complianceResult.explanation}
                                              </p>
                                            )}

                                            {complianceResult.issues && complianceResult.issues.length > 0 && (
                                              <ul className="mt-2 space-y-1 text-[11px] text-amber-800 list-disc list-inside">
                                                {complianceResult.issues.map((issue: string, idx: number) => (
                                                  <li key={idx}>{issue}</li>
                                                ))}
                                              </ul>
                                            )}
                                          </>
                                        )}

                                        {/* תצוגת בדיקת רכיבים וסימון כמותי QUID */}
                                        {complianceResult.ingredientChecks && complianceResult.ingredientChecks.length > 0 && (
                                          <div className="mt-3 bg-white/95 border border-stone-200 rounded-xl p-3 shadow-xs space-y-2">
                                            <div className="flex items-center justify-between gap-2 border-b border-stone-100 pb-1.5">
                                              <span className="text-[11px] font-black text-stone-800 flex items-center gap-1.5">
                                                <ListChecks className="w-3.5 h-3.5 text-emerald-600" />
                                                בדיקת רכיבים וסימון כמותי (QUID)
                                              </span>
                                              {complianceResult.ingredientChecks.some(c => !isFlavoringIngredient(c.ingredientName) && (c.status === 'missing_qid' || (!c.isQidMarked && c.isMentionedInFoodName))) && (
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    const targetFood = (foodName && foodName.trim()) ? foodName.trim() : '';
                                                    const mentionedNames = complianceResult.ingredientChecks
                                                      ?.filter(c => !isFlavoringIngredient(c.ingredientName) && (c.status === 'missing_qid' || c.isMentionedInFoodName || c.isQidRequired))
                                                      .map(c => c.ingredientName) || [];
                                                    
                                                    setSelectedIngredients(prev => prev.map(ing => {
                                                      if (isFlavoringIngredient(ing)) return ing;
                                                      const shouldMark = mentionedNames.some(m => 
                                                        !isFlavoringIngredient(m) && (m === ing.nameHe || ing.nameHe.includes(m) || m.includes(ing.nameHe))
                                                      ) || isIngredientInProductName(ing.nameHe, targetFood);
                                                      return shouldMark ? { ...ing, showQidOnLabel: true } : ing;
                                                    }));

                                                    setComplianceResult(prev => {
                                                      if (!prev) return null;
                                                      const updatedChecks = (prev.ingredientChecks || []).map(c => {
                                                        if (isFlavoringIngredient(c.ingredientName)) {
                                                          return { ...c, isQidRequired: false, status: 'compliant' as const };
                                                        }
                                                        return (c.status === 'missing_qid' || c.isMentionedInFoodName)
                                                          ? { ...c, isQidMarked: true, status: 'compliant' as const }
                                                          : c;
                                                      });
                                                      const nameLooksValid = !prev.correctedName || prev.correctedName.trim() === '' || prev.correctedName.trim() === targetFood;
                                                      return {
                                                        ...prev,
                                                        ingredientChecks: updatedChecks,
                                                        isValid: nameLooksValid ? true : prev.isValid,
                                                        issues: prev.issues.filter(i => !i.toLowerCase().includes('qid') && !i.includes('סימון כמותי') && !i.includes('אחוז'))
                                                      };
                                                    });
                                                  }}
                                                  className="px-2 py-0.5 bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-black rounded-lg transition-all cursor-pointer flex items-center gap-1 shadow-xs"
                                                >
                                                  <CheckCircle2 className="w-3 h-3" />
                                                  <span>סמן QUID לכל המוזכרים</span>
                                                </button>
                                              )}
                                            </div>

                                            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
                                              {complianceResult.ingredientChecks.map((chk, cIdx) => {
                                                const isFlavor = isFlavoringIngredient(chk.ingredientName);
                                                return (
                                                <div 
                                                  key={cIdx} 
                                                  className={`p-2 rounded-lg border text-[11px] flex items-center justify-between gap-2 ${
                                                    isFlavor
                                                      ? 'bg-stone-50/90 border-stone-200 text-stone-700'
                                                      : chk.status === 'compliant' || chk.isQidMarked
                                                        ? 'bg-emerald-50/60 border-emerald-200 text-emerald-950'
                                                        : chk.status === 'missing_qid'
                                                          ? 'bg-amber-50 border-amber-300 text-amber-950 font-bold'
                                                          : 'bg-stone-50 border-stone-200 text-stone-800'
                                                  }`}
                                                >
                                                  <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                                                    {isFlavor ? (
                                                      <Info className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                                                    ) : chk.status === 'compliant' || chk.isQidMarked ? (
                                                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                                    ) : (
                                                      <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                                    )}
                                                    <span className="font-bold truncate">{chk.ingredientName}</span>
                                                    {chk.percentage && (
                                                      <span className="text-[10px] px-1.5 py-0.2 bg-stone-100 text-stone-700 rounded font-semibold shrink-0">
                                                        {chk.percentage}%
                                                      </span>
                                                    )}
                                                    {isFlavor && (
                                                      <span className="text-[9px] px-1.5 py-0.2 bg-stone-200 text-stone-700 rounded-full font-bold shrink-0">
                                                        פטור מ-QUID (טעם)
                                                      </span>
                                                    )}
                                                    {chk.isMentionedInFoodName && !isFlavor && (
                                                      <span className="text-[9px] px-1.5 py-0.2 bg-emerald-100 text-emerald-800 rounded-full font-black shrink-0">
                                                        מוזכר בשם
                                                      </span>
                                                    )}
                                                  </div>

                                                  <div className="flex items-center gap-1.5 shrink-0">
                                                    {isFlavor ? (
                                                      <span className="text-[10px] text-stone-500 font-medium">פטור מ-QUID</span>
                                                    ) : chk.status === 'compliant' || chk.isQidMarked ? (
                                                      <span className="text-[10px] text-emerald-700 font-black">QUID מסומן ✓</span>
                                                    ) : (
                                                      <button
                                                        type="button"
                                                        onClick={() => {
                                                          setSelectedIngredients(prev => prev.map(ing => {
                                                            if (ing.nameHe === chk.ingredientName || ing.nameHe.includes(chk.ingredientName) || chk.ingredientName.includes(ing.nameHe)) {
                                                              return { ...ing, showQidOnLabel: true };
                                                            }
                                                            return ing;
                                                          }));
                                                          setComplianceResult(prev => {
                                                            if (!prev) return null;
                                                            const updated = (prev.ingredientChecks || []).map(c => 
                                                              c.ingredientName === chk.ingredientName
                                                                ? { ...c, isQidMarked: true, status: 'compliant' as const }
                                                                : c
                                                            );
                                                            return { ...prev, ingredientChecks: updated };
                                                          });
                                                        }}
                                                        className="px-2 py-0.5 bg-amber-600 hover:bg-amber-700 text-white text-[9px] font-black rounded cursor-pointer"
                                                      >
                                                        סמן QUID
                                                      </button>
                                                    )}
                                                  </div>
                                                </div>
                                              );
                                            })}
                                            </div>
                                          </div>
                                        )}

                                        {/* הערות על שמות רכיבים שאינם תקניים לפי התקן */}
                                        {complianceResult.ingredientNamingIssues && complianceResult.ingredientNamingIssues.length > 0 && (
                                          <div className="mt-2.5 p-2.5 rounded-lg bg-amber-50/90 border border-amber-200 text-amber-900 text-[11px]">
                                            <div className="font-bold flex items-center gap-1 mb-1">
                                              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                                              <span>הערות לשמות רכיבים לפי התקן (ת"י 1145):</span>
                                            </div>
                                            <ul className="list-disc list-inside space-y-0.5 text-[10.5px]">
                                              {complianceResult.ingredientNamingIssues.map((issue, idx) => (
                                                <li key={idx}>{issue}</li>
                                              ))}
                                            </ul>
                                          </div>
                                        )}

                                        {!complianceResult.isValid && !isComplianceApplied && complianceResult.correctedName && complianceResult.correctedName.trim() !== '' && complianceResult.correctedName.trim() !== ((foodName && foodName.trim()) ? foodName.trim() : '') && (
                                          <div className="mt-3 bg-white/90 border border-emerald-300 rounded-xl p-3 shadow-xs">
                                            <div className="flex items-center justify-between gap-2 mb-1.5">
                                              <span className="text-[10px] font-black text-emerald-800 flex items-center gap-1">
                                                <Sparkles className="w-3 h-3 text-emerald-600" />
                                                הצעה לשם מתוקן לפי תקן:
                                              </span>
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  if (complianceResult.correctedName) {
                                                    setNameBeforeCompliance((foodName && foodName.trim()) ? foodName.trim() : '');
                                                    const corrected = complianceResult.correctedName;
                                                    setFoodName(corrected);
                                                    setSelectedIngredients(prev => autoMarkQidForFeaturedIngredients(prev, corrected));
                                                    setIsComplianceApplied(true);
                                                    const approvedResult = { ...complianceResult, isValid: true, reason: '', issues: [], recommendations: [], correctedName: '', explanation: '' };
                                                    setComplianceResult(approvedResult);
                                                    const finalWeight = netWeight && netWeight > 0 ? netWeight : totalWeight;
                                                    const newKey = getComplianceCacheKey(corrected, selectedIngredients, activeStd, finalWeight);
                                                    complianceCacheRef.current.set(newKey, approvedResult);
                                                    try {
                                                      const stored = JSON.parse(sessionStorage.getItem('food_name_compliance_cache') || '{}');
                                                      stored[newKey] = approvedResult;
                                                      sessionStorage.setItem('food_name_compliance_cache', JSON.stringify(stored));
                                                    } catch {}
                                                  }
                                                }}
                                                className="px-3 py-1 bg-emerald-600 text-white text-[10px] font-black rounded-lg hover:bg-emerald-700 transition-all cursor-pointer"
                                              >
                                                אמץ שם זה
                                              </button>
                                            </div>
                                            <p className="text-sm font-black text-emerald-950">{complianceResult.correctedName}</p>
                                            {complianceResult.explanation && (
                                              <p className="text-[10px] font-medium text-stone-600 mt-1 italic leading-tight">
                                                {complianceResult.explanation}
                                              </p>
                                            )}
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </div>

                              {/* CARD: כללי רגולציה לבחירת שם מזון ובדיקת תאימות - מסונכרן בזמן אמת עם טבלת כללים בתחזוקה */}
                              {showNameRules && (
                                <div className="bg-white rounded-2xl p-4 sm:p-5 border border-stone-200/90 shadow-[0_2px_12px_rgba(0,0,0,0.02)] flex flex-col gap-3 text-right animate-in fade-in duration-200">
                                  <div className="flex items-center justify-between pb-2 border-b border-stone-100 flex-wrap gap-2">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <Info className="w-4 h-4 text-blue-600 shrink-0" />
                                      <h4 className="text-xs font-black text-stone-800">
                                        טבלת כללים מחייבים לשם המזון, רכיבים ובדיקות תאימות ({activeStd === '1169' ? 'תקן 1169' : 'ת"י 1145'})
                                      </h4>
                                      <span className="text-[10px] px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-bold border border-blue-200">
                                        מוזרק ישירות מטבלת כללים בתחזוקה ({regulatoryRulesDb.length} כללים)
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => fetchRegulatoryRulesFromDb(activeStd)}
                                        className="text-stone-500 hover:text-blue-600 px-2 py-1 rounded-lg hover:bg-stone-100 text-[10px] font-bold transition-all cursor-pointer flex items-center gap-1"
                                        title="רענן כללים מטבלת התחזוקה"
                                      >
                                        <RotateCcw className="w-3 h-3" />
                                        <span>רענן כללים</span>
                                      </button>
                                      <button 
                                        type="button" 
                                        onClick={() => setShowNameRules(false)}
                                        className="text-stone-400 hover:text-stone-600 p-1 rounded-lg hover:bg-stone-100 transition-all cursor-pointer"
                                        title="סגור כללים"
                                      >
                                        <EyeOff className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                  <div className="space-y-2 text-[11px] text-stone-700 leading-relaxed font-semibold max-h-80 overflow-y-auto pr-1">
                                    {regulatoryRulesDb.length > 0 ? (
                                      regulatoryRulesDb.map((rule, idx) => (
                                        <div key={rule.id || idx} className="p-2.5 rounded-lg bg-stone-50 border border-stone-100 flex items-start justify-between gap-2">
                                          <div className="flex items-start gap-2">
                                            <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-black text-[10px] shrink-0 mt-0.5">
                                              {idx + 1}
                                            </span>
                                            <div>
                                              <strong className="text-stone-900">{rule.rule_description}:</strong>{' '}
                                              <span>{rule.guideline}</span>
                                            </div>
                                          </div>
                                          {rule.updated_at && (
                                            <span className="text-[9px] text-stone-400 shrink-0 font-normal">
                                              {rule.updated_at}
                                            </span>
                                          )}
                                        </div>
                                      ))
                                    ) : (
                                      <div className="p-2 rounded-lg bg-stone-50 border border-stone-100 flex items-start gap-2">
                                        <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-black text-[10px] shrink-0 mt-0.5">1</span>
                                        <div><strong className="text-stone-900">סימון QUID לרכיב נזכר ופטור לרכיבי טעם:</strong> במקרה ששם המזון כולל את שמו של אחד הרכיבים, חובה לסמן את ה-QUID (אחוז כמותי) של אותו רכיב ברשימת הרכיבים. <span className="text-emerald-800 font-bold">ברכיב שהוא טעמים / חומרי טעם וריח / תמצית טעם אין צורך לציין QUID (פטור מסימון כמותי).</span></div>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Sub-section: יצרן (Producer / Marketer / Importer Details) */}
                        <div
                          id="entities-section"
                          className="rounded-2xl border border-emerald-200/80 transition-all duration-300 overflow-hidden bg-white shadow-xs"
                        >
                          <div
                            className="py-2.5 px-4 border-b border-emerald-200/80 text-right flex items-center justify-between bg-gradient-to-r from-emerald-50/70 via-emerald-50/40 to-emerald-50/10"
                          >
                            <div className="flex items-center gap-2.5">
                              <div className="w-7.5 h-7.5 bg-emerald-600 text-white rounded-lg flex items-center justify-center shadow-md shadow-emerald-600/20 shrink-0">
                                <Building2 className="w-3.5 h-3.5" />
                              </div>
                              <div>
                                <h3 className="text-xs sm:text-sm font-black text-stone-800 tracking-tight">יצרן</h3>
                                <p className="text-[10px] text-stone-500 font-bold">הגדרת זהות היצרן, המשווק, האורז, היבואן וארץ המקור להדפסה על גבי התווית לפי תקן ת"י 1145</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {allowManualRuleChecks && (
                                <>
                                  <button
                                    type="button"
                                    onClick={analyzeProducersWithAi}
                                    disabled={isProducerAiLoading}
                                    className="py-1.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition-all shadow-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                                    title="ניתוח תאימות לתקן 1145"
                                  >
                                    {isProducerAiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-emerald-200" />}
                                    <span className="hidden sm:inline">ניתוח AI (ת"י 1145)</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setShowProducerRules(!showProducerRules)}
                                    className={`p-1.5 rounded-xl border transition-all cursor-pointer ${
                                      showProducerRules
                                        ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                        : 'text-stone-500 hover:text-stone-700 border-stone-200 bg-white hover:bg-stone-50'
                                    }`}
                                    title="הצג כללים והסברים לתקן"
                                  >
                                    <Eye className="w-4 h-4" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="p-4 sm:p-5 lg:p-6 space-y-5 text-right" dir="rtl">
                            {/* Rules Panel */}
                            {allowManualRuleChecks && (
                              <AnimatePresence>
                                {showProducerRules && (
                                  <motion.div
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: 'auto' }}
                                    exit={{ opacity: 0, height: 0 }}
                                    className="overflow-hidden"
                                  >
                                    <div className="bg-emerald-50/70 border border-emerald-200 p-5 rounded-3xl text-right space-y-2">
                                      <h6 className="text-xs sm:text-sm font-black text-emerald-900 flex items-center gap-2">
                                        <Eye className="w-4 h-4 text-emerald-700" />
                                        דגשי תקן ת"י 1145 לסימון יצרן, משווק, יבואן וארץ ייצור:
                                      </h6>
                                      <ul className="text-xs text-emerald-800 leading-relaxed font-semibold list-disc list-inside space-y-1.5">
                                        <li><strong className="text-emerald-950">ייצור מקומי בישראל:</strong> חובה לציין את שם היצרן וכתובתו המלאה בישראל (רחוב, מספר, עיר, טלפון).</li>
                                        <li><strong className="text-emerald-950">מוצר מיוצר עבור משווק:</strong> יצוין המינוח "מיוצר עבור" בצמוד לשם המשווק וכתובתו.</li>
                                        <li><strong className="text-emerald-950">מוצר מיובא:</strong> חובה לציין "מיובא על ידי" בצירוף שם היבואן וכתובתו בישראל, וכן לציין את ארץ הייצור ("מיוצר ב...").</li>
                                        <li><strong className="text-emerald-950">אריזה מחדש:</strong> במוצר שנארז מחדש בארץ, יצוין "נארז על ידי" ושם החברה האורזת.</li>
                                      </ul>
                                    </div>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            )}

                            {/* AI Recommendation Banner */}
                            {allowManualRuleChecks && producerAiRecommendation && (
                              <div className="bg-emerald-50 border border-emerald-200 p-4 sm:p-5 rounded-3xl space-y-2 text-right">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2 text-emerald-900 font-black text-xs">
                                    <Sparkles className="w-4 h-4 text-emerald-600" />
                                    <span>תוצאת ניתוח AI לתאימות ת"י 1145</span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setProducerAiRecommendation(null)}
                                    className="text-stone-400 hover:text-stone-600 text-xs font-bold transition-colors cursor-pointer"
                                  >
                                    סגור
                                  </button>
                                </div>
                                <p className="text-xs text-stone-700 leading-relaxed font-bold">{producerAiRecommendation}</p>
                              </div>
                            )}

                            {/* Main Producer Grid */}
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                              <div className="lg:col-span-12 space-y-5 flex flex-col justify-between bg-stone-50/70 p-4 sm:p-5 rounded-2xl border border-stone-200/80">
                                <div className="space-y-4">
                                  <div className="flex items-center justify-between pb-3.5 border-b border-stone-200/60 flex-wrap gap-2">
                                    <div className="flex items-center gap-3">
                                      <div className="w-9 h-9 bg-emerald-100 text-emerald-700 rounded-xl flex items-center justify-center border border-emerald-200/60 shrink-0">
                                        <Building2 className="w-4.5 h-4.5" />
                                      </div>
                                      <div>
                                        <h4 className="font-black text-stone-800 text-sm sm:text-base">הוספת גורם אחראי למוצר</h4>
                                        <p className="text-xs text-stone-500 font-medium">בחר סוג גורם והזן את שם החברה והכתובת המלאה</p>
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => setShowSettingsEntityModal(true)}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
                                      title="בחר והוסף פרטי יצרן מתוך הגדרות המערכת"
                                    >
                                      <Building2 className="w-3.5 h-3.5 text-emerald-600" />
                                      <span>הוסף מההגדרות</span>
                                    </button>
                                  </div>

                                  {/* Form Controls */}
                                  <div className="bg-white rounded-2xl p-4 sm:p-5 border border-stone-200 shadow-sm space-y-4">
                                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                                      {/* Entity Type Selector */}
                                      <div className="md:col-span-3 space-y-1.5">
                                        <label className="text-xs font-bold text-stone-700 block">סוג גורם</label>
                                        <select
                                          value={newEntity.type}
                                          onChange={(e) => setNewEntity({ ...newEntity, type: e.target.value as any })}
                                          className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3 py-2.5 text-xs font-bold text-stone-900 outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all cursor-pointer"
                                        >
                                          <option value="manufacturer">יצרן</option>
                                          <option value="marketer">חברה משווקת</option>
                                          <option value="packer">חברה שארזה</option>
                                          <option value="importer">יבואן</option>
                                          <option value="origin">ארץ ייצור</option>
                                        </select>
                                      </div>

                                      {/* Name Input */}
                                      <div className="md:col-span-4 space-y-1.5">
                                        <label className="text-xs font-bold text-stone-700 block">שם / תיאור החברה</label>
                                        <input
                                          type="text"
                                          value={newEntity.name || ''}
                                          onChange={(e) => setNewEntity({ ...newEntity, name: e.target.value })}
                                          placeholder={newEntity.type === 'origin' ? 'למשל: ישראל' : 'שם החברה...'}
                                          className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2 text-xs font-bold text-stone-900 outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                                        />
                                      </div>

                                      {/* Address Input */}
                                      <div className="md:col-span-4 space-y-1.5">
                                        <div className="flex items-center justify-between">
                                          <label className="text-xs font-bold text-stone-700 block">כתובת ופרטי התקשרות</label>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              let orgName = localStorage.getItem('saas_org_name') || 'מעבדת פיתוח מזון NutriLabs';
                                              let orgAddress = localStorage.getItem('saas_org_address') || 'דרך מנחם בגין 121, תל אביב';
                                              let orgPhone = localStorage.getItem('saas_org_phone') || '';
                                              try {
                                                const savedBiz = localStorage.getItem('saas_businesses');
                                                const defId = localStorage.getItem('saas_default_business_id');
                                                if (savedBiz) {
                                                  const list: BusinessProfile[] = JSON.parse(savedBiz);
                                                  const def = (defId && list.find(b => b.id === defId)) || list.find(b => b.isDefault) || list[0];
                                                  if (def) {
                                                    orgName = def.name;
                                                    orgAddress = def.address || orgAddress;
                                                    orgPhone = def.phone || '';
                                                  }
                                                }
                                              } catch {}
                                              setNewEntity(prev => ({
                                                ...prev,
                                                name: orgName,
                                                address: orgPhone ? `${orgAddress} | טלפון: ${orgPhone}` : orgAddress
                                              }));
                                            }}
                                            className="text-[10px] font-bold text-emerald-700 hover:text-emerald-900 hover:underline cursor-pointer"
                                            title="טען שם וכתובת של עסק ברירת המחדל מהגדרות המערכת"
                                          >
                                            טען מההגדרות
                                          </button>
                                        </div>
                                        <input
                                          type="text"
                                          value={newEntity.address || ''}
                                          onChange={(e) => setNewEntity({ ...newEntity, address: e.target.value })}
                                          placeholder="רחוב, עיר, טלפון..."
                                          className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2 text-xs font-bold text-stone-900 outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                                        />
                                      </div>

                                      {/* Add Button */}
                                      <div className="md:col-span-1">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            if (newEntity.name) {
                                              setRecipeEntities([...recipeEntities, { ...newEntity } as EntityDetail]);
                                              setNewEntity({ type: 'manufacturer', name: '', address: '' });
                                            }
                                          }}
                                          disabled={!newEntity.name}
                                          className="w-full h-10 flex items-center justify-center bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 disabled:opacity-30 disabled:hover:bg-emerald-600 transition-all shadow-md shadow-emerald-200 active:scale-95 cursor-pointer"
                                          title="הוסף גורם"
                                        >
                                          <Plus className="w-5 h-5" />
                                        </button>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Registered Entities Cards Grid */}
                                  <div className="space-y-3">
                                    <h5 className="text-xs font-black text-stone-700 uppercase tracking-wider flex items-center gap-1.5">
                                      <span>גורמים רשומים בתווית ({recipeEntities.length})</span>
                                    </h5>

                                    {recipeEntities.length > 0 ? (
                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        {recipeEntities.map((entity, entityIdx) => (
                                          <div
                                            key={`entity-${entityIdx}`}
                                            onDoubleClick={() => setDetailModalEntity(entity)}
                                            title="לחץ לחיצה כפולה לצפייה בפירוט המלא והנחיות התקן"
                                            className="group relative flex items-start justify-between gap-3 bg-white border border-stone-200 p-4 rounded-2xl shadow-sm hover:border-emerald-300 hover:shadow-md transition-all cursor-pointer"
                                          >
                                            <div className="flex items-start gap-3 min-w-0">
                                              <div className="w-9 h-9 bg-emerald-50 text-emerald-700 rounded-xl flex items-center justify-center shrink-0 border border-emerald-100">
                                                <Building2 className="w-4 h-4" />
                                              </div>
                                              <div className="flex flex-col min-w-0">
                                                <span className="text-[10px] font-black text-emerald-700 uppercase tracking-wide">
                                                  {entity.type === 'manufacturer' ? 'יצרן' :
                                                   entity.type === 'marketer' ? 'חברה משווקת' :
                                                   entity.type === 'packer' ? 'חברה שארזה' :
                                                   entity.type === 'importer' ? 'יבואן' : 'ארץ ייצור'}
                                                </span>
                                                <span className="text-sm font-black text-stone-900 truncate">{entity.name}</span>
                                                {entity.address && (
                                                  <span className="text-xs text-stone-500 font-medium truncate mt-0.5">{entity.address}</span>
                                                )}
                                              </div>
                                            </div>
                                            <button
                                              type="button"
                                              onClick={() => setRecipeEntities(recipeEntities.filter((_, i) => i !== entityIdx))}
                                              className="p-1.5 text-stone-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all shrink-0 cursor-pointer"
                                              title="מחק גורם"
                                            >
                                              <Trash2 className="w-4 h-4" />
                                            </button>
                                          </div>
                                        ))}
                                      </div>
                                    ) : (
                                      <div className="text-center py-6 bg-white/60 rounded-2xl border border-dashed border-stone-300 space-y-3">
                                        <Building2 className="w-8 h-8 text-stone-300 mx-auto" />
                                        <div>
                                          <p className="text-xs font-bold text-stone-600">טרם הוגדרו פרטי יצרן או משווק למתכון</p>
                                          <p className="text-[11px] text-stone-400 mt-0.5">הזן פרטים בטופס למעלה או בחר להוסיף מתוך הגדרות המערכת</p>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => setShowSettingsEntityModal(true)}
                                          className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
                                        >
                                          <Building2 className="w-4 h-4 text-emerald-600" />
                                          <span>בחר והוסף מתוך הגדרות המערכת</span>
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Sub-section: כשרות (Kosher) */}
                        <div
                          id="kosher-section"
                          className="rounded-2xl border border-emerald-200/80 transition-all duration-300 overflow-hidden bg-white shadow-xs"
                        >
                          <div
                            className="py-2.5 px-4 border-b border-emerald-200/80 text-right flex items-center justify-between bg-gradient-to-r from-emerald-50/70 via-emerald-50/40 to-emerald-50/10"
                          >
                            <div className="flex items-center gap-2.5">
                              <div className="w-7.5 h-7.5 bg-emerald-600 text-white rounded-lg flex items-center justify-center shadow-md shadow-emerald-600/20 shrink-0">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </div>
                              <div>
                                <h3 className="text-xs sm:text-sm font-black text-stone-800 tracking-tight">כשרות</h3>
                                <p className="text-[10px] text-stone-500 font-bold">סיווג כשרות המתכון, בחירת גופי השגחה והוספת כשרויות מותאמות אישית</p>
                              </div>
                            </div>
                          </div>

                          <div className="p-4 sm:p-5 lg:p-6 space-y-5 text-right" dir="rtl">
                            <div className="bg-stone-50/70 rounded-2xl p-4 sm:p-6 border border-stone-200/80 space-y-5">
                              <div className="space-y-5">
                                {/* סיווג כשרות */}
                                <div className="space-y-3 text-right">
                                  <label className="text-[13px] font-black text-slate-700 uppercase tracking-wide block px-1">סיווג כשרות המתכון</label>
                                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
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
                                          className={`py-3 px-4 rounded-xl border text-sm font-black transition-all duration-150 text-center flex items-center justify-center cursor-pointer ${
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

                                <div className="space-y-4">
                                  {/* בחירה מתוך הרשימה הקיימת */}
                                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                                    <div className="md:col-span-10 lg:col-span-11 space-y-2">
                                      <label className="text-[13px] font-semibold text-slate-600 uppercase tracking-wide block px-1">
                                        בחירת סוג כשרות / גוף משגיח מתוך הרשימה
                                      </label>
                                      <select
                                        value={selectedKosherTemp}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          if (val && val !== '__custom__') {
                                            if (!kosherCertifications.includes(val)) {
                                              setKosherCertifications(prev => [...prev, val]);
                                            }
                                            setSelectedKosherTemp('');
                                          } else {
                                            setSelectedKosherTemp(val);
                                          }
                                        }}
                                        className="w-full bg-white border border-stone-200 rounded-2xl px-4 py-3.5 text-sm font-bold text-stone-900 outline-none focus:ring-4 focus:ring-emerald-500/5 focus:border-emerald-500 transition-all shadow-xs"
                                      >
                                        <option value="">בחר סוג כשרות להוספה...</option>
                                        {customKosherOptions.length > 0 && (
                                          <optgroup label="כשרויות שנוספו על ידי המשתמש">
                                            {customKosherOptions.map((customOpt) => (
                                              <option key={`custom-opt-${customOpt}`} value={customOpt}>
                                                {customOpt}
                                              </option>
                                            ))}
                                          </optgroup>
                                        )}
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
                                          <option value="__custom__">+ הוסף כשרות חדשה שלא קיימת ברשימה...</option>
                                        </optgroup>
                                      </select>
                                    </div>
                                    <div className="md:col-span-2 lg:col-span-1">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (selectedKosherTemp && selectedKosherTemp !== '__custom__' && !kosherCertifications.includes(selectedKosherTemp)) {
                                            setKosherCertifications([...kosherCertifications, selectedKosherTemp]);
                                            setSelectedKosherTemp('');
                                          }
                                        }}
                                        disabled={!selectedKosherTemp || selectedKosherTemp === '__custom__' || kosherCertifications.includes(selectedKosherTemp)}
                                        className="w-full h-full min-h-[46px] flex items-center justify-center bg-emerald-600 text-white rounded-2xl hover:bg-emerald-700 disabled:opacity-30 disabled:hover:bg-emerald-600 transition-all shadow-md shadow-emerald-200 cursor-pointer"
                                        title="הוסף כשרות מהרשימה"
                                      >
                                        <Plus className="w-5 h-5" />
                                      </button>
                                    </div>
                                  </div>

                                  {/* הוספת כשרות מותאמת אישית שלא ברשימה */}
                                  <div className={`p-4 rounded-2xl border transition-all ${
                                    selectedKosherTemp === '__custom__'
                                      ? 'bg-emerald-50/70 border-emerald-400 ring-2 ring-emerald-500/20'
                                      : 'bg-white border-stone-200'
                                  }`}>
                                    <label className="text-xs font-black text-stone-700 flex items-center gap-1.5 mb-2">
                                      <PlusCircle className="w-4 h-4 text-emerald-600" />
                                      <span>הוספת כשרות / גוף משגיח שלא קיים ברשימה (הזנה ידנית ע״י המשתמש):</span>
                                    </label>
                                    <div className="flex flex-col sm:flex-row gap-2.5">
                                      <input
                                        type="text"
                                        value={customKosherInput}
                                        onChange={(e) => setCustomKosherInput(e.target.value)}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                            e.preventDefault();
                                            handleAddCustomKosher();
                                          }
                                        }}
                                        placeholder="הקלד כשרות חדשה (למשל: רבנות מקומית חולון, בד״ץ הרב רובין, כשר לפסח...)"
                                        className="flex-1 bg-stone-50 focus:bg-white border border-stone-200 rounded-xl px-4 py-2.5 text-sm font-bold text-stone-900 outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => handleAddCustomKosher()}
                                        disabled={!customKosherInput.trim()}
                                        className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-stone-200 disabled:text-stone-400 text-white rounded-xl font-black text-xs flex items-center justify-center gap-1.5 transition-all shadow-sm cursor-pointer disabled:cursor-not-allowed shrink-0"
                                      >
                                        <Plus className="w-4 h-4" />
                                        <span>הוסף לרשימה ולמתכון</span>
                                      </button>
                                    </div>
                                    <p className="text-[11px] text-stone-400 font-medium mt-1.5">
                                      כל כשרות שתוסיף כאן תצורף מיד למתכון הנוכחי ותישמר ברשימת הבחירה לשימוש חוזר במתכונים הבאים.
                                    </p>

                                    {customKosherOptions.length > 0 && (
                                      <div className="mt-3 pt-2.5 border-t border-stone-100 flex items-center gap-2 flex-wrap">
                                        <span className="text-[11px] font-bold text-stone-500">כשרויות שמורות שהוספת (לחץ לבחירה במתכון):</span>
                                        {customKosherOptions.map((cOpt) => {
                                          const isAlreadyInRecipe = kosherCertifications.includes(cOpt);
                                          return (
                                            <div
                                              key={`saved-custom-${cOpt}`}
                                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border transition-all ${
                                                isAlreadyInRecipe
                                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800 shadow-2xs'
                                                  : 'bg-stone-50 border-stone-200 text-stone-700 hover:border-emerald-300'
                                              }`}
                                            >
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  if (isAlreadyInRecipe) {
                                                    setKosherCertifications(kosherCertifications.filter(c => c !== cOpt));
                                                  } else {
                                                    setKosherCertifications([...kosherCertifications, cOpt]);
                                                  }
                                                }}
                                                className="inline-flex items-center gap-1 cursor-pointer hover:underline"
                                                title={isAlreadyInRecipe ? 'פעיל במתכון (לחץ להסרה מהמתכון)' : 'לחץ להוספה למתכון הנוכחי'}
                                              >
                                                {isAlreadyInRecipe ? (
                                                  <Check className="w-3 h-3 text-emerald-600 stroke-[3]" />
                                                ) : (
                                                  <Plus className="w-3 h-3 text-stone-400" />
                                                )}
                                                <span>{cOpt}</span>
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => handleRemoveCustomKosherFromSavedList(cOpt)}
                                                className="text-stone-400 hover:text-rose-600 transition-colors p-0.5 cursor-pointer"
                                                title={`הסר את "${cOpt}" מרשימת הבחירה השמורה`}
                                              >
                                                <X className="w-3 h-3" />
                                              </button>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {/* כשרויות שנבחרו למתכון הנוכחי */}
                                {kosherCertifications.length > 0 && (
                                  <div className="mt-4 pt-4 border-t border-stone-200/60 space-y-2">
                                    <span className="text-xs font-black text-stone-700 block">
                                      כשרויות פעילות במתכון זה ({kosherCertifications.length}):
                                    </span>
                                    <div className="flex flex-wrap gap-2.5">
                                      {kosherCertifications.map((cert, certIdx) => (
                                        <div
                                          key={`cert-${certIdx}`}
                                          className="group flex items-center gap-3 bg-white border border-emerald-200 px-4 py-2.5 rounded-2xl shadow-xs hover:border-emerald-400 transition-all"
                                        >
                                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                          <span className="text-xs font-bold text-stone-800">{cert}</span>
                                          <button
                                            type="button"
                                            onClick={() => setKosherCertifications(kosherCertifications.filter((_, i) => i !== certIdx))}
                                            className="p-1.5 text-stone-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all cursor-pointer"
                                            title="הסר מהמתכון"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>

                        </div>

                      </div> {/* Close Step 1 outer container */}

                      {/* STEP 2: Ingredients List */}
                      <div 
                        id="ingredients-section-container" 
                        className={`rounded-2xl border transition-all duration-300 bg-white ${
                          navigationMode === 'stepped' && activeStep !== 'ingredients' ? 'hidden' : ''
                        } ${
                          navigationMode === 'stepped'
                            ? 'flex-1 min-h-0 flex flex-col overflow-hidden mb-0'
                            : 'mb-2'
                        } ${
                          activeStep === 'ingredients' 
                            ? 'border-emerald-300/80 shadow-md ring-1 ring-emerald-500/20' 
                            : 'border-stone-200/80 hover:border-stone-300'
                        }`}
                      >
                        {/* Step 2 Header */}
                        <div 
                          onClick={() => handleStepClick('ingredients')}
                          className={`py-1 px-3 border-b text-right flex items-center justify-between transition-all duration-300 cursor-pointer shrink-0 ${
                            activeStep === 'ingredients' ? 'bg-gradient-to-r from-emerald-50/70 via-emerald-50/40 to-emerald-50/10 border-emerald-200' : 'bg-stone-50/80 hover:bg-stone-100 border-stone-100'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <div className="w-5 h-5 rounded-md bg-emerald-600 text-white flex items-center justify-center shadow-sm shadow-emerald-600/20 shrink-0">
                              <Layers className="w-3 h-3" />
                            </div>
                            <span className="text-xs sm:text-sm font-black text-stone-800">רכיבים</span>
                          </div>
                        </div>

                        <div className="p-1.5 text-right flex flex-col flex-1 min-h-0 overflow-hidden" dir="rtl">

                        <IngredientsSection
                          activeEditingColumn={activeEditingColumn}
                          setActiveEditingColumn={setActiveEditingColumn}
                          ingredientWeightUnit={ingredientWeightUnit}
                          setIngredientWeightUnit={setIngredientWeightUnit}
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
                          setIsLiquid={(val: boolean) => {
                            setIsLiquid(val);
                            if (val && (!recipeDensity || recipeDensity <= 0)) {
                              setRecipeDensity(1);
                              setDensityMlG(1);
                            }
                          }}
                          recipeDensity={recipeDensity}
                          setRecipeDensity={setRecipeDensity}
                          recipeDensityType={recipeDensityType}
                          setRecipeDensityType={setRecipeDensityType}
                          setDensityMlG={setDensityMlG}
                          visibleNutrients={visibleNutrients}
                          expandedIngredientIndices={expandedIngredientIndices}
                          setExpandedIngredientIndices={setExpandedIngredientIndices}
                          updateIngredientWeight={updateIngredientWeight}
                          updateIngredientConversion={updateIngredientConversion}
                          updateIngredientGrossPercentage={updateIngredientGrossPercentage}
                          updateIngredientNormalizedWeight={updateIngredientNormalizedWeight}
                          updateTotalWeight={updateTotalWeight}
                          updateTotalNormalizedWeight={updateTotalNormalizedWeight}
                          updateIngredientShowOnLabel={updateIngredientShowOnLabel}
                          updateIngredientShowQidOnLabel={updateIngredientShowQidOnLabel}
                          updateIngredientOriginalName={updateIngredientOriginalName}
                           updateIngredientServingScenario={updateIngredientServingScenario}
                          hideServingScenario={hideServingScenario}
                          allowStandardName={allowStandardName}
                          allowIngredientNutrientOverrides={allowIngredientNutrientOverrides}
                          totalNormalizedWeightOverride={totalNormalizedWeightOverride}
                          setTotalNormalizedWeightOverride={setTotalNormalizedWeightOverride}
                          useCalculatedNormalizedWeight={useCalculatedNormalizedWeight}
                          multiplier={multiplier}
                          setMultiplier={setMultiplier}
                          setUseCalculatedNormalizedWeight={setUseCalculatedNormalizedWeight}
                          isIngredientInProductName={isIngredientInProductName}
                          updateIngredientNutrient={updateIngredientNutrient}
                          removeIngredient={removeIngredient}
                          replaceIngredient={replaceIngredient}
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
                          setCalorieCalculationMethod={setCalorieCalculationMethod}
                          servingNetWeight={servingNetWeight}
                          setShowCalculationDetails={setShowCalculationDetails}
                          onOpenProcessYieldModal={() => setIsProcessYieldModalOpen(true)}
                          activeLossPercentage={activeLossPercentage}
                        />
                      </div>

                      {/* Process Yield Modal */}
                      <ProcessYieldModal
                        isOpen={isProcessYieldModalOpen}
                        onClose={() => setIsProcessYieldModalOpen(false)}
                        selectedCookingFactorId={selectedCookingFactorId}
                        setSelectedCookingFactorId={setSelectedCookingFactorId}
                        cookingFactors={cookingFactors}
                        recipeOverrideMode={recipeOverrideMode}
                        setRecipeOverrideMode={setRecipeOverrideMode}
                        activeLossPercentage={activeLossPercentage}
                        productDescription={productDescription}
                        setProductDescription={setProductDescription}
                        totalWeight={totalWeight}
                        totalSolids={totalSolids}
                        netWeight={netWeight}
                        setNetWeight={setNetWeight}
                        manualLossPercent={manualLossPercent}
                        setManualLossPercent={setManualLossPercent}
                        processChangeDirection={processChangeDirection}
                        setProcessChangeDirection={setProcessChangeDirection}
                        isLiquid={isLiquid}
                        recipeDensity={recipeDensity}
                        handleLossPercentageChange={handleLossPercentageChange}
                        updateTotalWeight={updateTotalWeight}
                        hasServingScenarioIngredients={hasServingScenarioIngredients}
                        servingCookingFactorId={servingCookingFactorId}
                        setServingCookingFactorId={setServingCookingFactorId}
                        servingOverrideMode={servingOverrideMode}
                        setServingOverrideMode={setServingOverrideMode}
                        activeServingLossPercentage={activeServingLossPercentage}
                        servingGross={servingGross}
                        servingNetWeight={servingNetWeight}
                        setServingNetWeight={setServingNetWeight}
                        manualServingLossPercent={manualServingLossPercent}
                        setManualServingLossPercent={setManualServingLossPercent}
                        servingScenarioIngredientsGross={servingScenarioIngredientsGross}
                        baseRecipeNet={baseRecipeNet}
                        isServingLiquid={isServingLiquid}
                        servingDensity={servingDensity}
                        servingDensityType={servingDensityType}
                        setServingDensityType={setServingDensityType}
                        servingTotalSolids={servingTotalSolids}
                        servingLossGrams={servingLossGrams}
                        handleServingLossPercentageChange={handleServingLossPercentageChange}
                        servingProductDescription={servingProductDescription}
                        setServingProductDescription={setServingProductDescription}
                      />
                  </div>
            <div 
              id="output-section" 
              className={`rounded-2xl border transition-all duration-300 overflow-hidden bg-white mb-2 ${
                navigationMode === 'stepped' && activeStep !== 'serving_dilution' ? 'hidden' : ''
              } ${
                navigationMode === 'stepped' ? 'flex flex-col' : ''
              } ${
                activeStep === 'serving_dilution' 
                  ? 'border-emerald-300/80 shadow-md ring-1 ring-emerald-500/20' 
                  : 'border-stone-200/80 hover:border-stone-300'
              }`}
            >
              {/* Step Header */}
              <div 
                onClick={() => handleStepClick('serving_dilution')}
                className={`py-2 px-4 border-b text-right flex items-center justify-between transition-all duration-300 cursor-pointer ${
                  activeStep === 'serving_dilution' ? 'bg-gradient-to-r from-emerald-50/70 via-emerald-50/40 to-emerald-50/10 border-emerald-200' : 'bg-stone-50/80 hover:bg-stone-100 border-stone-100'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7.5 h-7.5 rounded-lg bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-600/20 shrink-0">
                    <Calculator className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-xs sm:text-sm font-black text-stone-800">חישוב מנות ודילול</span>
                </div>
              </div>

              <div className="p-3 md:p-3.5 space-y-3 text-right" dir="rtl">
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
                useLabValues={useLabValues}
                labValues={labValues}
                useServingLabValues={useServingLabValues}
                servingLabValues={servingLabValues}
                nutrientsSummary={nutrientsSummary}
                netWeight={netWeight}
                totalWeight={totalWeight}
              />
              </div>


            </div>

            {/* Nutritional Value Management (Formerly Allergens) Section */}
            <div 
              id="allergens-section" 
              className={`rounded-2xl border transition-all duration-300 overflow-hidden bg-white mb-2 ${
                navigationMode === 'stepped' && activeStep !== 'allergens' ? 'hidden' : ''
              } ${
                navigationMode === 'stepped' ? 'flex flex-col' : ''
              } ${
                activeStep === 'allergens' 
                  ? 'border-emerald-300/80 shadow-md ring-1 ring-emerald-500/20' 
                  : 'border-stone-200/80 hover:border-stone-300'
              }`}
            >
              {/* Step Header */}
              <div 
                onClick={() => handleStepClick('allergens')}
                className={`py-2 px-4 border-b text-right flex items-center justify-between transition-all duration-300 cursor-pointer ${
                  activeStep === 'allergens' ? 'bg-gradient-to-r from-emerald-50/70 via-emerald-50/40 to-emerald-50/10 border-emerald-200' : 'bg-stone-50/80 hover:bg-stone-100 border-stone-100'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7.5 h-7.5 rounded-lg bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-600/20 shrink-0">
                    <AlertTriangle className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-xs sm:text-sm font-black text-stone-800">אלרגניים</span>
                </div>
              </div>

              <div className="p-6 md:p-8 space-y-6 text-right" dir="rtl">
                <div className="space-y-8">
                    <div className="flex flex-col gap-4 p-4 bg-white/50 rounded-2xl border border-stone-100">
                      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
                        <p className="text-xs text-stone-500 font-medium leading-relaxed max-w-lg">
                          ניהול הערכים התזונתיים והאלרגנים מאפשר לך לזהות באופן אוטומטי רכיבים המחייבים סימון לפי מילות מפתח והצהרות ספקים.
                        </p>
                        <div className="flex flex-wrap gap-2 shrink-0 items-center">
                          <button
                            type="button"
                            onClick={() => {
                              const nextState = !isAutoScannerEnabled;
                              setIsAutoScannerEnabled(nextState);
                              if (nextState) {
                                analyzeAllergens();
                              }
                            }}
                            disabled={isAllergenAnalysisLoading || selectedIngredients.length === 0}
                            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all border shadow-sm disabled:opacity-50 ${
                              isAutoScannerEnabled
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                                : 'bg-stone-100 text-stone-600 border-stone-200 hover:bg-stone-200'
                            }`}
                          >
                            {isAllergenAnalysisLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Calculator className="w-3.5 h-3.5 text-emerald-600" />}
                            סורק אוטומטי לפי רכיבים: {isAutoScannerEnabled ? 'כן' : 'לא'}
                          </button>
                          {allowManualRuleChecks && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  const nextState = !isAiAllergenEnabled;
                                  setIsAiAllergenEnabled(nextState);
                                  if (nextState) {
                                    analyzeAllergensWithAi();
                                  }
                                }}
                                disabled={isAiLoading || selectedIngredients.length === 0}
                                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all border shadow-sm disabled:opacity-50 ${
                                  isAiAllergenEnabled
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                                    : 'bg-stone-100 text-stone-600 border-stone-200 hover:bg-stone-200'
                                }`}
                              >
                                {isAiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-emerald-600" />}
                                ניתוח AI: {isAiAllergenEnabled ? 'כן' : 'לא'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setShowAllergenRules(!showAllergenRules)}
                                className={`p-2.5 rounded-xl border transition-all ${
                                  showAllergenRules 
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-300 shadow-xs' 
                                    : 'text-stone-500 hover:text-stone-700 border-stone-200 bg-white hover:bg-stone-50'
                                }`}
                                title="הסבר על כללי המלצת ה-AI לזיהוי אלרגנים"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {allowManualRuleChecks && (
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
                                  שלבי הניתוח המפורטים של ה-AI לרשימת אלרגנים במתכון:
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
                      )}
                    </div>

                    {allowManualRuleChecks && allergenAiMessage && (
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





                    {/* Workspace Allergen Selection & Loading Picker */}
                    {(() => {
                      try {
                        const savedWorkspaces = localStorage.getItem('saas_workspaces');
                        
                        // Seed data for rendering if user hasn't opened settings yet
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
                        const isNoWorkspace = !activeWsId || activeWsId === 'none';
                        const activeWs = isNoWorkspace ? null : workspacesList.find((w: any) => w.id === activeWsId);
                        
                        // Collect allergen IDs in activeWs if one is selected
                        const rawActiveWsIds: string[] = [];
                        if (activeWs && activeWs.riskSources) {
                          activeWs.riskSources.forEach((rs: any) => {
                            if (rs.allergenIds && Array.isArray(rs.allergenIds)) {
                              rs.allergenIds.forEach((id: string) => rawActiveWsIds.push(id));
                            }
                          });
                        }
                        const wsAllergenIds = isNoWorkspace ? [] : expandWorkspaceAllergenIds(rawActiveWsIds);
                        const wsAllergenList = wsAllergenIds.map(id => {
                          const found = expandedAllergens.find((a: any) => a.id === id);
                          if (found) return { id, name_he: found.name_he };
                          if (id === '8') return { id, name_he: 'אגוזים (כל סוגי האגוזים)' };
                          if (id === '1') return { id, name_he: 'דגנים מכילים גלוטן (כל הסוגים)' };
                          const parent = allergens.find((a: any) => a.id === id);
                          return {
                            id,
                            name_he: parent?.name_he || id
                          };
                        });

                        return (
                          <div className="bg-indigo-50/50 p-4.5 rounded-2xl border border-indigo-150 space-y-3.5 text-right font-sans shadow-2xs">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                              <div className="space-y-1">
                                <h4 className="text-xs font-black text-indigo-950 flex items-center gap-1.5">
                                  <Layers className="w-4 h-4 text-indigo-600" />
                                  <span>טעינת אלרגנים מסביבת העבודה הפעילה / הגדרות מפעל קו ייצור</span>
                                </h4>
                                <p className="text-[11px] text-indigo-800/90 font-bold leading-relaxed">
                                  בחר סביבת עבודה מהגדרות המפעל וטען את אלרגני קו הייצור אל תוך סיווג <strong>"עלול להכיל"</strong>, או השאר על <strong>"ללא סביבת עבודה"</strong>.
                                </p>
                              </div>

                              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                                {/* Workspace Selector Dropdown with No Workspace default */}
                                <select
                                  value={activeWsId || 'none'}
                                  onChange={(e) => setActiveWsId(e.target.value)}
                                  className="px-3 py-2 bg-white border border-indigo-200 rounded-xl text-xs font-bold text-indigo-950 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 shadow-2xs cursor-pointer text-right min-w-[220px]"
                                >
                                  <option value="none">ללא סביבת עבודה (ברירת מחדל)</option>
                                  {workspacesList.map((ws: any) => (
                                    <option key={`ws-select-${ws.id}`} value={ws.id}>
                                      {ws.name}
                                    </option>
                                  ))}
                                </select>

                                <button
                                  type="button"
                                  disabled={isNoWorkspace}
                                  onClick={() => {
                                    if (activeWs && activeWs.riskSources) {
                                      const rawWsIds: string[] = [];
                                      activeWs.riskSources.forEach((rs: any) => {
                                        if (rs.allergenIds && Array.isArray(rs.allergenIds)) {
                                          rs.allergenIds.forEach((id: string) => rawWsIds.push(id));
                                        }
                                      });

                                      const uniqueExpandedWsIds = expandWorkspaceAllergenIds(rawWsIds);
                                      const finalIds: string[] = [...mayContainAllergens];
                                      const blockedNames: string[] = [];
                                      
                                      uniqueExpandedWsIds.forEach((id) => {
                                        const hasContains = containsAllergens.includes(id) || (allergenUsage[id]?.contains?.size > 0);
                                        if (hasContains) {
                                          const name = expandedAllergens.find((a: any) => a.id === id)?.name_he || id;
                                          blockedNames.push(name);
                                        } else {
                                          if (!finalIds.includes(id)) {
                                            finalIds.push(id);
                                          }
                                        }
                                      });
                                      
                                      setUserRemovedMayContain(new Set());
                                      setMayContainAllergens(finalIds);
                                      setManuallySelectedAllergens(prev => {
                                        const next = new Set(prev);
                                        uniqueExpandedWsIds.forEach(id => {
                                          if (!blockedNames.includes(expandedAllergens.find((a: any) => a.id === id)?.name_he || '')) {
                                            next.add(id);
                                          }
                                        });
                                        return next;
                                      });

                                      // Enable print/marking on label
                                      setIsPrintAllergensEnabled(true);

                                      if (blockedNames.length > 0) {
                                        notify.info(`האלרגנים הבאים הושמטו מ"עלול להכיל" מכיוון שהם כבר קיימים ב"מכיל" (ברכיבים או בבחירה ידנית):\n${blockedNames.join(', ')}`);
                                      }
                                    }
                                  }}
                                  className={isNoWorkspace ? "bg-stone-200 text-stone-400 px-4 py-2 text-xs font-bold rounded-xl transition-all shrink-0 cursor-not-allowed flex items-center justify-center gap-1.5" : "bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white px-4 py-2 text-xs font-bold rounded-xl transition-all shadow-xs shrink-0 cursor-pointer flex items-center justify-center gap-1.5"}
                                >
                                  <Layers className="w-3.5 h-3.5" />
                                  <span>{isNoWorkspace ? "בחר סביבה כדי לטעון" : "טען אלרגנים מסביבה נבחרת ל\"עלול להכיל\""}</span>
                                </button>
                              </div>
                            </div>

                            {/* Workspace Display Info & Found Allergen Badges */}
                            {isNoWorkspace ? (
                              <div className="bg-white/90 p-3 rounded-xl border border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                                <div className="flex items-center gap-2">
                                  <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                                  <span className="text-xs font-bold text-stone-700">
                                    נבחר <strong>"ללא סביבת עבודה"</strong> – רשימת האלרגנים במתכון מושפעת אך ורק מרכיבי המתכון וניתוחם, ובחירות ידניות.
                                  </span>
                                </div>
                                <span className="text-[10.5px] font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg shrink-0 border border-emerald-200">
                                  ללא סיכון סביבתי נוסף
                                </span>
                              </div>
                            ) : (
                              <div className="bg-white/80 p-3 rounded-xl border border-indigo-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-[11px] font-black text-indigo-900 shrink-0">
                                    אלרגנים שנמצאו בסביבה ({activeWs?.name}):
                                  </span>
                                  {wsAllergenList.length > 0 ? (
                                    wsAllergenList.map(a => (
                                      <span
                                        key={`ws-badge-${a.id}`}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 text-amber-900 border border-amber-200 rounded-lg text-xs font-bold shadow-2xs"
                                      >
                                        <span className="w-1.5 h-1.5 bg-amber-500 rounded-full shrink-0" />
                                        <span>עלול להכיל: <strong>{a.name_he}</strong></span>
                                      </span>
                                    ))
                                  ) : (
                                    <span className="text-xs text-stone-400 italic">לא הוגדרו אלרגנים בסביבה זו.</span>
                                  )}
                                </div>

                                {wsAllergenList.length > 0 && (
                                  <span className="text-[10.5px] font-bold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg shrink-0 border border-indigo-150">
                                    סה״כ {wsAllergenList.length} אלרגנים בסביבה
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      } catch (e) {
                        console.error('Error rendering workspace allergen picker:', e);
                      }
                      return null;
                    })()}

                    <div className="pt-2">
                      <AllergensTable
                        activeStandard={activeStd === '1169' ? '1169' : '1145'}
                        items={expandedAllergens.map((allergen): AllergenTableItem => {
                          const id = allergen.id!;
                          const isContains = containsAllergens.includes(id);
                          const isMayContain = mayContainAllergens.includes(id);
                          const status: AllergenDeclarationLevel = isContains
                            ? 'contains'
                            : isMayContain
                            ? 'mayContain'
                            : 'none';
                          const srcInfo = getSourceInfo(id);
                          const hasDirectContainsUsage = Boolean(
                            allergenUsage[id]?.contains && allergenUsage[id].contains.size > 0
                          );
                          const isDirectIngredient = isContains && hasDirectContainsUsage;
                          const chokingStatus = checkIfAllergenExemptFromChoking(id, allergen.name_he);

                          return {
                            id,
                            nameHe: allergen.name_he,
                            nameEn: allergen.name_en,
                            euRefCode: allergen.eu_ref_code,
                            status,
                            source: srcInfo.type,
                            isDirectIngredient,
                            sourceIngredients: srcInfo.ingredients,
                            chokingNote:
                              chokingStatus.isProne && chokingStatus.isExempt
                                ? 'ללא סכנת חנק (קמח/טחון)'
                                : null,
                            isCustom: allergen.eu_ref_code === 'Custom'
                          };
                        })}
                        onStatusChange={(id, nextStatus) => {
                          if (nextStatus === 'contains') {
                            setContainsAllergens((prev) => (prev.includes(id) ? prev : [...prev, id]));
                            setMayContainAllergens((prev) => prev.filter((item) => item !== id));
                            setManuallySelectedAllergens((prev) => {
                              const next = new Set(prev);
                              next.add(id);
                              return next;
                            });
                          } else if (nextStatus === 'mayContain') {
                            setUserRemovedMayContain((prev) => {
                              const next = new Set(prev);
                              next.delete(id);
                              return next;
                            });
                            setMayContainAllergens((prev) => (prev.includes(id) ? prev : [...prev, id]));
                            setContainsAllergens((prev) => prev.filter((item) => item !== id));
                            setManuallySelectedAllergens((prev) => {
                              const next = new Set(prev);
                              next.add(id);
                              return next;
                            });
                          } else {
                            setUserRemovedMayContain((prev) => {
                              const next = new Set(prev);
                              next.add(id);
                              return next;
                            });
                            setContainsAllergens((prev) => prev.filter((item) => item !== id));
                            setMayContainAllergens((prev) => prev.filter((item) => item !== id));
                            setManuallySelectedAllergens((prev) => {
                              const next = new Set(prev);
                              next.add(id);
                              return next;
                            });
                          }
                        }}
                        onResetRow={(id) => {
                          setUserRemovedMayContain((prev) => {
                            const next = new Set(prev);
                            next.add(id);
                            return next;
                          });
                          setContainsAllergens((prev) => prev.filter((item) => item !== id));
                          setMayContainAllergens((prev) => prev.filter((item) => item !== id));
                          setManuallySelectedAllergens((prev) => {
                            const next = new Set(prev);
                            next.add(id);
                            return next;
                          });
                        }}
                        onAddCustomAllergen={(nameHe, initialStatus) => {
                          const matched = expandedAllergens.find(
                            (a) => a.name_he.trim().toLowerCase() === nameHe.trim().toLowerCase()
                          );
                          if (matched) {
                            handleAddAllergenToRecipe(matched.id!, matched.name_he, initialStatus);
                          } else {
                            handleAddAllergenToRecipe(null, nameHe, initialStatus);
                          }
                        }}
                      />
                    </div>
                  </div>
            </div>


          </div>

          {/* Declarations Management Section */}
          <div 
            id="declarations-section" 
            className={`rounded-2xl border transition-all duration-300 overflow-hidden bg-white mb-2 ${
              navigationMode === 'stepped' && activeStep !== 'declarations' ? 'hidden' : ''
            } ${
              navigationMode === 'stepped' ? 'flex flex-col' : ''
            } ${
              activeStep === 'declarations' 
                ? 'border-emerald-300/80 shadow-md ring-1 ring-emerald-500/20' 
                : 'border-stone-200/80 hover:border-stone-300'
            }`}
          >
            {/* Step Header */}
            <div 
              onClick={() => handleStepClick('declarations')}
              className={`py-2 px-4 border-b text-right flex items-center justify-between transition-all duration-300 cursor-pointer ${
                activeStep === 'declarations' ? 'bg-gradient-to-r from-emerald-50/70 via-emerald-50/40 to-emerald-50/10 border-emerald-200' : 'bg-stone-50/80 hover:bg-stone-100 border-stone-100'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-7.5 h-7.5 rounded-lg bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-600/20 shrink-0">
                  <FileText className="w-3.5 h-3.5" />
                </div>
                <span className="text-xs sm:text-sm font-black text-stone-800">הצהרות</span>
              </div>
            </div>

            <div className="p-3 md:p-4 space-y-3 text-right" dir="rtl">
              <div className="space-y-4">
                {(() => {
                  const nutStatus = checkRecipeNutsStatus();
                  const classifyClaimCategory = (text: string, rawCat?: string): ClaimCategory => {
                    const cat = (rawCat || '').trim();
                    if (cat === 'safety' || cat.includes('בטיחות') || cat.includes('אזהר')) return 'safety';
                    if (cat === 'nutrition' || cat.includes('תזונ') || cat.includes('בריאות')) return 'nutrition';
                    if (cat === 'storage' || cat.includes('אחסון') || cat.includes('החזקה')) return 'storage';

                    const t = text.toLowerCase();
                    if (
                      ['אזהרה', 'חנק', 'סכנה', 'אספרטיים', 'פנילאלנין', 'קפאין', 'ממתיק', 'רב-כהליים', 'דבש', 'תינוקות', 'ליקוריץ', 'סולפיט', 'חרצנים', 'קליפה', 'צבעי מאכל', 'גולמי', 'מופשר'].some(k => t.includes(k))
                    ) {
                      return 'safety';
                    }
                    if (
                      ['דל ', 'ללא ', 'מופחת', 'עשיר ', 'מקור ל', 'גלוטן', 'סוכר', 'נתרן', 'שומן', 'כולסטרול', 'קלוריות', 'סיבים', 'חלבון', 'טבעוני', 'מן הצומח', 'דגנים מלאים', 'משמרים', 'מונוסודיום'].some(k => t.includes(k))
                    ) {
                      return 'nutrition';
                    }
                    return 'storage';
                  };

                  const inferLocationNote = (text: string, cat: ClaimCategory, explanation?: string): string => {
                    if (explanation && explanation.trim()) return explanation.trim();
                    if (text.includes('סכנת חנק')) return 'חובה במסגרת מודגשת בגב או בחזית האריזה';
                    if (text.includes('קפאין')) return 'חובה בחזית האריזה באותיות מודגשות';
                    if (text.includes('אספרטיים') || text.includes('רב-כהליים')) return 'בסמוך לרשימת הרכיבים';
                    if (cat === 'safety') return 'בסמוך לרשימת הרכיבים / אזהרות';
                    if (cat === 'nutrition') return 'מותנה בעמידה בספי תקנות ההצהרות התזונתיות';
                    return 'בהוראות אחסון ושימוש על התווית';
                  };

                  const mappedClaims: LabelClaimItem[] = allDeclarations.map((decl, idx) => {
                    const id = decl.id || `decl-${idx}`;
                    const isSelected = selectedDeclarations.includes(id);
                    const sourceInfo = getDeclarationSourceInfo(id);
                    const isAuto = sourceInfo.type === 'auto_choking' || sourceInfo.type === 'auto_regulatory';
                    const category = classifyClaimCategory(decl.text, decl.category);
                    const isOverridden = isAuto && manuallyUnselectedDeclarations.has(id);

                    return {
                      id,
                      text: decl.text,
                      category,
                      selected: isSelected,
                      source: isAuto ? 'auto' : 'manual',
                      autoIngredients: isAuto ? sourceInfo.ingredients : undefined,
                      autoReason: isAuto ? sourceInfo.reason : undefined,
                      placementNote: inferLocationNote(decl.text, category, decl.explanation),
                      overrideReason: isOverridden ? 'אושר ידנית במתכון' : undefined,
                      aiSuggestion: declarationAiSuggestions[id],
                    };
                  });

                  const activeAutoAlerts = autoDeclarationEval.activeList
                    .filter(match => !manuallyUnselectedDeclarations.has(match.declId))
                    .map(match => {
                      const declObj = allDeclarations.find(d => d.id === match.declId) || match.fallbackDecl;
                      return {
                        id: match.declId,
                        text: declObj.text,
                        label: match.label,
                        reason: match.reason,
                        ingredients: match.ingredients
                      };
                    });

                  return (
                    <LabelClaimsManager
                      items={mappedClaims}
                      smartAlertInfo={{
                        hasChokingHazard: autoDeclarationEval.hasChokingHazard && !manuallyUnselectedDeclarations.has(chokingDeclId),
                        nutIngredientsNonFlour: autoDeclarationEval.chokingIngredients,
                        nutIngredientsFlourOnly: nutStatus.nutIngredientsFlourOnly,
                        autoAlerts: activeAutoAlerts,
                      }}
                      onToggleClaim={(claimId, _nextSelected, overrideJustification) => {
                        const decl = allDeclarations.find(d => d.id === claimId);
                        if (!decl) return;
                        if (overrideJustification) {
                          notify.info(`עקיפת אזהרה אוטומטית תועדה: ${overrideJustification}`);
                        }
                        handleToggleDeclaration(decl);
                      }}
                      onClearAll={() => {
                        const autoIds = selectedDeclarations.filter(id => {
                          const t = getDeclarationSourceInfo(id).type;
                          return t === 'auto_choking' || t === 'auto_regulatory';
                        });
                        const manualIds = selectedDeclarations.filter(id => {
                          const t = getDeclarationSourceInfo(id).type;
                          return t !== 'auto_choking' && t !== 'auto_regulatory';
                        });
                        setManuallyUnselectedDeclarations(prev => {
                          const next = new Set(prev);
                          manualIds.forEach(id => next.add(id));
                          return next;
                        });
                        setSelectedDeclarations(autoIds);
                        setManuallySelectedDeclarations(new Set());
                      }}
                      onAddCustomClaim={(text) => {
                        handleCustomDeclSubmit(text);
                      }}
                      onRunAiAnalysis={allowManualRuleChecks ? analyzeDeclarationsWithAi : undefined}
                      isAiLoading={isDeclarationAiLoading}
                      aiSummaryMessage={declarationAiMessage}
                      onDismissAiSummary={() => setDeclarationAiMessage(null)}
                    />
                  );
                })()}

                  </div>
            </div>


          </div>

          {/* Section 2: Expiry & Shelf Life */}
          <div 
            id="shelf-life-section" 
            className={`rounded-3xl border transition-all duration-300 overflow-hidden bg-white mb-2 ${
              navigationMode === 'stepped' && activeStep !== 'shelf_life' ? 'hidden' : ''
            } ${
              navigationMode === 'stepped' ? 'flex flex-col' : ''
            } ${
              activeStep === 'shelf_life' 
                ? 'border-emerald-300/80 shadow-md ring-1 ring-emerald-500/20' 
                : 'border-stone-200/80 hover:border-stone-300'
            }`}
          >
            {/* Step Header Bar */}
            <div 
              onClick={() => handleStepClick('shelf_life')}
              className={`py-2 px-4 border-b text-right flex items-center justify-between transition-all duration-300 cursor-pointer ${
                activeStep === 'shelf_life' ? 'bg-gradient-to-r from-emerald-50/70 via-emerald-50/40 to-emerald-50/10 border-emerald-200' : 'bg-stone-50/80 hover:bg-stone-100 border-stone-100'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-7.5 h-7.5 bg-emerald-600 text-white rounded-lg flex items-center justify-center shadow-md shadow-emerald-600/20 shrink-0">
                  <Calendar className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-black text-stone-800 tracking-tight">מידע ותאריכי תפוגה</h3>
                  <p className="text-[10px] text-stone-500 font-bold">חישוב חיי מדף, סיווג רגישות ותאריכים מותאמים לתווית לפי תקן ת"י 1145</p>
                </div>
              </div>
            </div>

            <div className={`p-4 sm:p-6 lg:p-8 space-y-6 text-right ${activeStep === 'shelf_life' ? 'lg:flex-1 lg:flex lg:flex-col lg:justify-between' : ''}`} dir="rtl">
              
              {/* Rules Explanation Panel */}
              {allowManualRuleChecks && (
                <AnimatePresence>
                  {showShelfLifeRules && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="bg-emerald-50/70 border border-emerald-200 p-5 rounded-3xl text-right space-y-2">
                        <h6 className="text-xs sm:text-sm font-black text-emerald-900 flex items-center gap-2">
                          <Eye className="w-4 h-4 text-emerald-700" />
                          כללי המלצת AI למידע ותאריכי תפוגה במתכון:
                        </h6>
                        <ul className="text-xs text-emerald-800 leading-relaxed font-semibold list-disc list-inside space-y-1.5">
                          <li><strong className="text-emerald-950">הערכת פרמטרי שימור כימיים ופיזיקליים:</strong> אנליזה של רמות ה-pH (חומציות), אחוז המלחים והסוכרים, וחומרים משמרים פעילים לקביעת זמינות המים ($a_w$) ורגישות המוצר לקלקול מיקרוביולוגי.</li>
                          <li><strong className="text-emerald-950">סיווג רגישות המזון וקביעת סוג ההצהרה:</strong> הבחנה חוקית בין מוצרים רגישים המתקלקלים במהירות הדורשים הצהרת "לשימוש עד" (Use By) לבין מוצרים יציבים שאינם מהווים סכנה בריאותית מהירה, הדורשים "עדיף להשתמש לפני" (Best Before).</li>
                          <li><strong className="text-emerald-950">קביעת תנאי אחסון מבוססי שרשרת קור:</strong> הגדרת טמפרטורה ותנאי סביבה מדויקים (קירור 0-4°C, הגנה מאור שמש, הקפאה במינוס 18°C) להבטחת בטיחות המוצר.</li>
                          <li><strong className="text-emerald-950">פרוטוקול קלקול לאחר פתיחה (Period After Opening):</strong> הערכת קצב חדירת החמצן והלחות הלא-רצויה לאחר הסרת החותם, לגזירת המלצה מספרית על ימי השימוש המרביים שנותרו למוצר לאחר פתיחתו הראשונה.</li>
                        </ul>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              )}

              {/* Main Full-Window Desktop Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch lg:flex-1">
                
                {/* Right Column: Inputs & Form Controls */}
                <div className="lg:col-span-7 xl:col-span-8 space-y-6 flex flex-col justify-between bg-stone-50/70 p-5 sm:p-6 rounded-3xl border border-stone-200/80">
                  <div>
                    <div className="flex items-center justify-between mb-6 pb-4 border-b border-stone-200/60">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-emerald-100 text-emerald-700 rounded-2xl flex items-center justify-center border border-emerald-200/60 shrink-0">
                          <Calendar className="w-5 h-5" />
                        </div>
                        <div>
                          <h4 className="font-black text-stone-800 text-base">הזנת נתוני תאריכים וחיי מדף</h4>
                          <p className="text-xs text-stone-500 font-medium">הזן את הימים לחישוב תפוגה או היעזר במנוע ה-AI המותאם לרגישות המתכון</p>
                        </div>
                      </div>
                    </div>

                    {/* Form Inputs Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-6">
                      
                      {/* Production Date */}
                      <div className="space-y-1.5 bg-white p-4 rounded-2xl border border-stone-200 shadow-sm">
                        <label className="text-xs font-bold text-stone-700 block">תאריך ייצור</label>
                        <input 
                          type="date"
                          value={productionDate}
                          onChange={(e) => setProductionDate(e.target.value)}
                          className="w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-2.5 text-sm font-bold text-stone-900 outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                        />
                      </div>

                      {/* Best Before Days */}
                      <div className="space-y-1.5 bg-white p-4 rounded-2xl border border-stone-200 shadow-sm">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <label className="text-xs font-bold text-stone-700 block">מומלץ לשימוש עד (ימים)</label>
                            {isShelfLifeFromAi && bestBeforeDays !== undefined && (
                              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                            )}
                          </div>
                          <div className="relative">
                            <button 
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                setShowNonSensitiveTooltip(!showNonSensitiveTooltip);
                              }}
                              onMouseEnter={() => setShowNonSensitiveTooltip(true)}
                              onMouseLeave={() => setShowNonSensitiveTooltip(false)}
                              className="flex items-center gap-1 group cursor-help transition-all"
                            >
                              <span className="text-[9px] font-black px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded-md group-hover:bg-emerald-200 transition-colors">מוצר לא רגיש</span>
                              <Info className="w-3.5 h-3.5 text-emerald-600 opacity-60 group-hover:opacity-100 transition-opacity" />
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
                                    מוצר מזון שאינו דורש תנאי אחסון מבוקרים (קירור או הקפאה) כדי למנוע התפתחות חיידקים או קלקול.
                                  </p>
                                  <div className="bg-emerald-50/50 rounded-xl p-3 border border-emerald-100/50">
                                    <div className="flex items-center gap-1.5 mb-2">
                                      <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                      <span className="text-[10px] font-black text-emerald-800 uppercase tracking-wider">דוגמאות נפוצות:</span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                      {['פסטה ואורז', 'קטניות יבשות', 'שימורים (סגורים)', 'סוכר ומלח', 'שמנים צמחיים', 'דגני בוקר', 'משקאות קלים', 'תבלינים'].map((example, exIdx) => (
                                        <div key={`ex-dry-${example}-${exIdx}`} className="flex items-center gap-1 text-[10px] text-emerald-700/80 font-medium">
                                          <span className="text-emerald-400">•</span>
                                          {example}
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                  <div className="absolute -bottom-1.5 left-4 w-3 h-3 bg-white border-r border-b border-stone-100 rotate-45" />
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        </div>
                        <input 
                          type="number" dir="rtl"
                          value={bestBeforeDays || ''}
                          onChange={(e) => {
                            const val = e.target.value ? Number(e.target.value) : undefined;
                            if (val !== bestBeforeDays) {
                              setUseByDays(undefined);
                              setIsShelfLifeFromAi(false);
                              setShelfLifeAiRecommendation(null);
                              setSelectedDeclarations(prev => prev.filter(id => {
                                const dec = allDeclarations.find(d => d.id === id);
                                const textToTest = dec ? dec.text : id;
                                return !shelfLifeKeywords.some(kw => textToTest.includes(kw));
                              }));
                            }
                            setBestBeforeDays(val);
                          }}
                          className="w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-2.5 text-sm font-bold text-stone-900 outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                          placeholder="למשל: 365"
                        />
                      </div>

                      {/* Use By Days */}
                      <div className="space-y-1.5 bg-white p-4 rounded-2xl border border-stone-200 shadow-sm">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold text-stone-700 block">לשימוש עד (ימים)</label>
                          <div className="relative">
                            <button 
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                setShowSensitiveTooltip(!showSensitiveTooltip);
                              }}
                              onMouseEnter={() => setShowSensitiveTooltip(true)}
                              onMouseLeave={() => setShowSensitiveTooltip(false)}
                              className="flex items-center gap-1 group cursor-help transition-all"
                            >
                              <span className="text-[9px] font-black px-2 py-0.5 bg-amber-100 text-amber-700 rounded-md group-hover:bg-amber-200 transition-colors">מוצר רגיש</span>
                              <Info className="w-3.5 h-3.5 text-amber-600 opacity-60 group-hover:opacity-100 transition-opacity" />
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
                                    מוצרי מזון בעלי רגישות גבוהה להתפתחות חיידקים, הדורשים קירור או הקפאה.
                                  </p>
                                  <div className="bg-amber-50/50 rounded-xl p-3 border border-amber-100/50">
                                    <div className="flex items-center gap-1.5 mb-2">
                                      <div className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                                      <span className="text-[10px] font-black text-amber-800 uppercase tracking-wider">דוגמאות נפוצות:</span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                      {['בשר ומוצריו', 'דגים ופירות ים', 'מוצרי חלב', 'ביצים ומוצריהן', 'סלטים מוכנים לקירור', 'מזון קפוא', 'פירות וירקות חתוכים', 'קינוחי קצפת'].map((example, exIdx) => (
                                        <div key={`ex-sens-${example}-${exIdx}`} className="flex items-center gap-1 text-[10px] text-amber-700/80 font-medium">
                                          <span className="text-amber-400">•</span>
                                          {example}
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                  <div className="absolute -bottom-1.5 left-4 w-3 h-3 bg-white border-r border-b border-stone-100 rotate-45" />
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        </div>
                        <input 
                          type="number" dir="rtl"
                          value={useByDays || ''}
                          onChange={(e) => {
                            const val = e.target.value ? Number(e.target.value) : undefined;
                            if (val !== useByDays) {
                              setBestBeforeDays(undefined);
                              setIsShelfLifeFromAi(false);
                              setShelfLifeAiRecommendation(null);
                              setSelectedDeclarations(prev => prev.filter(id => {
                                const dec = allDeclarations.find(d => d.id === id);
                                const textToTest = dec ? dec.text : id;
                                return !shelfLifeKeywords.some(kw => textToTest.includes(kw));
                              }));
                            }
                            setUseByDays(val);
                          }}
                          className="w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-2.5 text-sm font-bold text-stone-900 outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                          placeholder="למשל: 7"
                        />
                      </div>

                      {/* Period After Opening */}
                      <div className="space-y-1.5 bg-white p-4 rounded-2xl border border-stone-200 shadow-sm">
                        <label className="text-xs font-bold text-stone-700 block">שימוש לאחר פתיחה (ימים)</label>
                        <input 
                          type="number" dir="rtl"
                          value={shelfLifeAfterOpeningDays || ''}
                          onChange={(e) => {
                            const val = e.target.value ? Number(e.target.value) : undefined;
                            if (val !== shelfLifeAfterOpeningDays) {
                              setIsShelfLifeFromAi(false);
                              setShelfLifeAiRecommendation(null);
                              setSelectedDeclarations(prev => prev.filter(id => {
                                const dec = allDeclarations.find(d => d.id === id);
                                const textToTest = dec ? dec.text : id;
                                return !shelfLifeKeywords.some(kw => textToTest.includes(kw));
                              }));
                            }
                            setShelfLifeAfterOpeningDays(val);
                          }}
                          className="w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-2.5 text-sm font-bold text-stone-900 outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                          placeholder="אם רלוונטי"
                        />
                      </div>

                    </div>

                    {/* Imprint Text Checkbox Card */}
                    <div className="bg-white p-4 sm:p-5 rounded-2xl border border-emerald-200/80 shadow-sm flex items-center justify-between gap-4 mb-6">
                      <div className="flex items-center gap-3">
                        <input 
                          type="checkbox"
                          id="isDateOmitedWithImprintText"
                          checked={isDateOmitedWithImprintText}
                          onChange={(e) => setIsDateOmitedWithImprintText(e.target.checked)}
                          className="w-5 h-5 rounded-md text-emerald-600 border-stone-300 focus:ring-emerald-500 cursor-pointer accent-emerald-600"
                        />
                        <label htmlFor="isDateOmitedWithImprintText" className="text-xs sm:text-sm font-bold text-stone-800 select-none cursor-pointer">
                          <span>הצג בתווית ניסוח הטבעה: </span>
                          <span className="text-emerald-700 font-extrabold underline decoration-emerald-300 mr-1">"התאריך מוטבע על גבי האריזה"</span>
                        </label>
                      </div>
                      <span className="text-[10px] font-black px-2.5 py-1 bg-emerald-50 text-emerald-700 rounded-full border border-emerald-100 hidden sm:inline-block">תקן ת"י 1145</span>
                    </div>
                  </div>

                  {/* Live Label Expiry Text Preview Card */}
                  <div className="bg-emerald-950 text-white p-5 rounded-2xl border border-emerald-800 shadow-lg space-y-2">
                    <div className="flex items-center justify-between border-b border-emerald-800/80 pb-2">
                      <span className="text-[11px] font-black text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Eye className="w-3.5 h-3.5" /> תצוגה מקדימה בלייב של ניסוח התפוגה בתווית
                      </span>
                      <span className="text-[10px] text-emerald-300 font-bold">הדפסה על המוצר</span>
                    </div>
                    <div className="text-sm sm:text-base font-extrabold text-stone-100 py-1 space-y-1">
                      {useByDays ? (
                        <p className="text-emerald-300">
                          לשימוש עד: {isDateOmitedWithImprintText ? 'התאריך מוטבע על גבי האריזה' : (productionDate ? new Date(new Date(productionDate).getTime() + useByDays * 86400000).toLocaleDateString('he-IL') : `כ-${useByDays} ימים מיום הייצור`)}
                        </p>
                      ) : bestBeforeDays ? (
                        <p className="text-emerald-300">
                          עדיף להשתמש לפני: {isDateOmitedWithImprintText ? 'התאריך מוטבע על גבי האריזה' : (productionDate ? new Date(new Date(productionDate).getTime() + bestBeforeDays * 86400000).toLocaleDateString('he-IL') : `כ-${bestBeforeDays} ימים מיום הייצור`)}
                        </p>
                      ) : isDateOmitedWithImprintText ? (
                        <p className="text-emerald-300">התאריך מוטבע על גבי האריזה</p>
                      ) : (
                        <p className="text-stone-400 text-xs italic">טרם הוזנו ימי תפוגה או ניסוח הטבעה</p>
                      )}

                      {shelfLifeAfterOpeningDays && (
                        <p className="text-xs text-emerald-400/90 font-bold">
                          • לשימוש בתוך {shelfLifeAfterOpeningDays} ימים מיום הפתיחה
                        </p>
                      )}

                      {productionDate && (
                        <p className="text-xs text-stone-300 font-medium">
                          • תאריך ייצור: {new Date(productionDate).toLocaleDateString('he-IL')}
                        </p>
                      )}
                    </div>
                  </div>

                </div>

                {/* Left Column: AI Recommendation & Standard Overview */}
                <div className="lg:col-span-5 xl:col-span-4 space-y-6 flex flex-col justify-between">
                  
                  {/* AI Recommendation Result or Trigger Banner */}
                  {allowManualRuleChecks && (
                    shelfLifeAiRecommendation ? (
                      <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-3xl p-5 space-y-4 shadow-sm">
                        <div className="flex items-center justify-between border-b border-emerald-200/60 pb-3">
                          <div className="flex items-center gap-2 text-emerald-900">
                            <Sparkles className="w-4 h-4 text-emerald-600" />
                            <span className="font-black text-xs uppercase tracking-wider">תוצאות המלצת AI לחיי מדף</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setShowShelfLifeRules(!showShelfLifeRules)}
                              className={`p-1.5 rounded-xl border transition-all cursor-pointer ${
                                showShelfLifeRules 
                                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300' 
                                  : 'text-stone-500 hover:text-stone-700 border-stone-200 bg-white hover:bg-stone-50'
                              }`}
                              title="הסבר על כללי המלצת ה-AI לחיי מדף"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            {!isShelfLifeFromAi && (
                              <button
                                type="button"
                                onClick={() => setShelfLifeAiRecommendation(null)}
                                className="text-stone-400 hover:text-stone-600 text-xs font-bold transition-colors cursor-pointer"
                              >
                                סגור
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="space-y-3">
                          {/* Sensitivity */}
                          <div className="bg-white rounded-2xl p-3.5 border border-stone-200 shadow-sm space-y-1">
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
                          <div className="bg-white rounded-2xl p-3.5 border border-stone-200 shadow-sm space-y-1">
                            <span className="text-[10px] font-black text-stone-400 block">תוקף מומלץ על פי AI</span>
                            <div className="text-xs text-stone-800 space-y-1 font-bold">
                              <div>מומלץ לשימוש עד: <span className="text-emerald-700 font-extrabold">{shelfLifeAiRecommendation.best_before_days} ימים</span></div>
                              {shelfLifeAiRecommendation.shelf_life_after_opening_days && (
                                <div>שימוש לאחר פתיחה: <span className="text-emerald-700 font-extrabold">{shelfLifeAiRecommendation.shelf_life_after_opening_days} ימים</span></div>
                              )}
                            </div>
                          </div>

                          {/* Scientific Explanation */}
                          <div className="bg-white rounded-2xl p-3.5 border border-stone-200 shadow-sm">
                            <span className="text-[10px] font-black text-stone-400 block mb-1">נימוק מדעי ותנאי שימור</span>
                            <p className="text-[11px] text-stone-700 font-medium leading-relaxed">{shelfLifeAiRecommendation.explanation}</p>
                          </div>

                          {/* Apply or Undo Action */}
                          <div className="pt-2">
                            {isShelfLifeFromAi ? (
                              <div className="space-y-2">
                                <span className="text-xs font-bold text-emerald-700 flex items-center justify-center gap-1">
                                  <Check className="w-4 h-4" /> ההמלצה מיושמת כעת במתכון
                                </span>
                                <button
                                  type="button"
                                  onClick={() => undoShelfLifeRecommendation()}
                                  className="w-full py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl text-xs font-black transition-all cursor-pointer"
                                >
                                  ביטול המלצת AI
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => acceptShelfLifeRecommendation()}
                                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-emerald-200 flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <Check className="w-4 h-4" /> החל והזן את הערכים
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-gradient-to-br from-emerald-600 to-emerald-800 text-white p-6 rounded-3xl shadow-lg space-y-4 text-right flex flex-col justify-between">
                        <div className="space-y-2">
                          <div className="w-10 h-10 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center text-white mb-3">
                            <Sparkles className="w-5 h-5" />
                          </div>
                          <h5 className="font-black text-base text-white">ניתוח AI חכם לחיי מדף</h5>
                          <p className="text-xs text-emerald-100/90 leading-relaxed font-medium">
                            מנוע ה-AI בוחן את מרכיבי המתכון, זמינות המים, אחוז החומציות והחומרים המשמרים כדי להמליץ על סיווג רגישות ותוקף מדויק.
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handleShelfLifeAiRecommend}
                            disabled={isShelfLifeAiRecommending}
                            className="flex-1 py-3 bg-white hover:bg-emerald-50 text-emerald-900 rounded-xl text-xs font-black transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                          >
                            {isShelfLifeAiRecommending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-emerald-600" />}
                            הפעל המלצת AI מותאמת
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowShelfLifeRules(!showShelfLifeRules)}
                            className={`p-3 rounded-xl border transition-all cursor-pointer ${
                              showShelfLifeRules 
                                ? 'bg-white text-emerald-900 border-white shadow-xs' 
                                : 'text-white/80 hover:text-white border-white/30 bg-white/10 hover:bg-white/20'
                            }`}
                            title="הסבר על כללי המלצת ה-AI לחיי מדף"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )
                  )}

                  {/* Israeli Standard Reference Card */}
                  <div className="bg-stone-100/80 p-5 rounded-3xl border border-stone-200 space-y-3">
                    <div className="flex items-center gap-2 text-stone-800">
                      <Info className="w-4 h-4 text-emerald-600 shrink-0" />
                      <h6 className="font-black text-xs">דגשים לתקן סימון תאריכים ת"י 1145</h6>
                    </div>
                    <ul className="text-[11px] text-stone-600 space-y-2 font-medium leading-relaxed list-disc list-inside">
                      <li>מוצרים רגישים לקלקול מיקרוביולוגי חובה לסמן במינוח: <strong className="text-stone-800">"לשימוש עד"</strong>.</li>
                      <li>מוצרים יציבים שאינם רגישים יסומנו במינוח: <strong className="text-stone-800">"עדיף להשתמש לפני"</strong>.</li>
                      <li>אם התאריך מוטבע בנפרד (כגון על מכסה או תחתית פחית), יש לסמן צ'קבוקס הטבעה.</li>
                    </ul>
                  </div>

                </div>

              </div>

            </div>



          </div>

        {/* Nutrition Label Block - Integrated */}
        <div 
          id="preview-section" 
          className={`rounded-2xl border transition-all duration-300 overflow-hidden bg-white mb-2 ${
            navigationMode === 'stepped' && activeStep !== 'label_design' ? 'hidden' : ''
          } ${
            navigationMode === 'stepped' ? 'flex flex-col' : ''
          } ${
            activeStep === 'label_design' 
              ? 'border-emerald-300/80 shadow-md ring-1 ring-emerald-500/20' 
              : 'border-stone-200/80 hover:border-stone-300'
          }`}
        >
          {/* Step Header */}
          <div 
            onClick={() => handleStepClick('label_design')}
            className={`py-2 px-4 border-b text-right flex items-center justify-between transition-all duration-300 cursor-pointer ${
              activeStep === 'label_design' ? 'bg-gradient-to-r from-emerald-50/70 via-emerald-50/40 to-emerald-50/10 border-emerald-200' : 'bg-stone-50/80 hover:bg-stone-100 border-stone-100'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div className="w-7.5 h-7.5 bg-emerald-600 text-white rounded-lg flex items-center justify-center shadow-md shadow-emerald-600/20 shrink-0">
                <Eye className="w-3.5 h-3.5" />
              </div>
              <h3 className="text-xs sm:text-sm font-black text-stone-800 text-right">בניית תווית</h3>
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-[10px] font-black px-3 py-1 rounded-full ${
                activeStep === 'label_design' ? 'bg-emerald-100 text-emerald-700 animate-pulse' : 'bg-stone-100 text-stone-500'
              }`}>
                {activeStep === 'label_design' ? 'שלב פעיל' : 'מעבר לשלב'}
              </span>
            </div>
          </div>

          <div className="p-1.5 md:p-2.5 text-right" dir="rtl">
            <div className="p-2 md:p-3 bg-stone-50/50 rounded-2xl">
              {selectedIngredients.length > 0 ? (
                <NutritionLabel 
                  foods={foods}
                  onViewFood={onViewFood}
                  hideAuditReport={true}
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
                  packageNetWeight={packageNetWeight}
                  packageNetWeightUnit={packageNetWeightUnit}
                  onPackageNetWeightChange={(val, unit) => {
                    setPackageNetWeight(val);
                    if (unit) setPackageNetWeightUnit(unit);
                  }}
                  onPackageNetWeightUnitChange={(unit) => setPackageNetWeightUnit(unit)}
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
                  isPrintFontStandardsEnabled={isPrintFontStandardsEnabled}
                  setIsPrintFontStandardsEnabled={setIsPrintFontStandardsEnabled}
                  selectedDeclarations={selectedDeclarations}
                  declarations={allDeclarations}
                  isIngredientInProductName={isIngredientInProductName}
                  showServingOnLabel={showServingOnLabel}
                  isLiquid={isLiquid}
                  recipeDensity={recipeDensity}
                  recipeName={name}
                  foodName={foodName}
                  showCommercialNameOnLabel={showCommercialNameOnLabel}
                  setShowCommercialNameOnLabel={setShowCommercialNameOnLabel}
                  showFoodNameOnLabel={showFoodNameOnLabel}
                  setShowFoodNameOnLabel={setShowFoodNameOnLabel}
                  recipeDescription={labelInstructions}
                  labelNotes={labelNotes}
                  onLabelNotesChange={(val) => {
                    markUserModified();
                    setLabelNotes(val);
                  }}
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
                  nutritionStandard={activeStd}
                  onNutritionStandardChange={(std) => {
                    if (std === '1145' || std === '1169') {
                      setActiveStd(std);
                      setRegulatoryStandard(std);
                    }
                  }}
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

        {/* Step 11: דוח אנליזה ותאימות רגולטורית */}
        <div 
          id="audit-report-section" 
          className={`rounded-2xl border transition-all duration-300 overflow-hidden bg-white mb-2 ${
            navigationMode === 'stepped' && activeStep !== 'audit_report' ? 'hidden' : ''
          } ${
            navigationMode === 'stepped' ? 'flex flex-col' : ''
          } ${
            activeStep === 'audit_report' 
              ? 'border-emerald-300/80 shadow-md ring-1 ring-emerald-500/20' 
              : 'border-stone-200/80 hover:border-stone-300'
          }`}
        >
          {/* Step Header */}
          <div 
            onClick={() => handleStepClick('audit_report')}
            className={`py-2 px-4 border-b text-right flex items-center justify-between transition-all duration-300 cursor-pointer ${
              activeStep === 'audit_report' ? 'bg-gradient-to-r from-emerald-50/70 via-emerald-50/40 to-emerald-50/10 border-emerald-200' : 'bg-stone-50/80 hover:bg-stone-100 border-stone-100'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div className="w-7.5 h-7.5 bg-emerald-600 text-white rounded-lg flex items-center justify-center shadow-md shadow-emerald-600/20 shrink-0">
                <ShieldCheck className="w-3.5 h-3.5" />
              </div>
              <h3 className="text-xs sm:text-sm font-black text-stone-800 text-right">דוח אנליזה ותאימות</h3>
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-[10px] font-black px-3 py-1 rounded-full ${
                activeStep === 'audit_report' ? 'bg-emerald-100 text-emerald-700 animate-pulse' : 'bg-stone-100 text-stone-500'
              }`}>
                {activeStep === 'audit_report' ? 'שלב פעיל' : 'מעבר לשלב'}
              </span>
            </div>
          </div>

          <div className="p-1.5 md:p-2.5 text-right" dir="rtl">
            <div className="p-2 md:p-3 bg-stone-50/50 rounded-2xl">
              {selectedIngredients.length > 0 ? (
                <NutritionLabel 
                  foods={foods}
                  onViewFood={onViewFood}
                  onlyAuditReport={true}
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
                  packageNetWeight={packageNetWeight}
                  packageNetWeightUnit={packageNetWeightUnit}
                  onPackageNetWeightChange={(val, unit) => {
                    setPackageNetWeight(val);
                    if (unit) setPackageNetWeightUnit(unit);
                  }}
                  onPackageNetWeightUnitChange={(unit) => setPackageNetWeightUnit(unit)}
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
                  isPrintFontStandardsEnabled={isPrintFontStandardsEnabled}
                  setIsPrintFontStandardsEnabled={setIsPrintFontStandardsEnabled}
                  selectedDeclarations={selectedDeclarations}
                  declarations={allDeclarations}
                  isIngredientInProductName={isIngredientInProductName}
                  showServingOnLabel={showServingOnLabel}
                  isLiquid={isLiquid}
                  recipeDensity={recipeDensity}
                  recipeName={name}
                  foodName={foodName}
                  showCommercialNameOnLabel={showCommercialNameOnLabel}
                  setShowCommercialNameOnLabel={setShowCommercialNameOnLabel}
                  showFoodNameOnLabel={showFoodNameOnLabel}
                  setShowFoodNameOnLabel={setShowFoodNameOnLabel}
                  recipeDescription={labelInstructions}
                  labelNotes={labelNotes}
                  onLabelNotesChange={(val) => {
                    markUserModified();
                    setLabelNotes(val);
                  }}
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
                  nutritionStandard={activeStd}
                  onNutritionStandardChange={(std) => {
                    if (std === '1145' || std === '1169') {
                      setActiveStd(std);
                      setRegulatoryStandard(std);
                    }
                  }}
                  onShowCalculationDetails={handleShowCalculationFromLabel}
                />
              ) : (
                <div className="py-12 flex flex-col items-center justify-center text-center space-y-4">
                  <div className="w-16 h-16 bg-stone-100 rounded-full flex items-center justify-center text-stone-300">
                    <ShieldCheck className="w-8 h-8" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-stone-500">אין נתונים להפקת דוח אנליזה</p>
                    <p className="text-[10px] text-stone-400 font-medium">הוסף רכיבים כדי לחשב ערכים ולהפיק דוח אנליזה ובקרת תאימות</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

          </div>
        </div>
      </div>
    </div>
  </div>

      {/* Fixed Bottom Step Navigation Bar across all steps */}
      <div className="shrink-0 z-40 bg-white border-t border-stone-200 px-3 sm:px-5 py-1.5 sm:py-2 flex flex-col sm:flex-row items-center justify-between gap-2 text-right select-none shadow-[0_-2px_10px_rgba(0,0,0,0.03)]">
        {/* Previous Step Button */}
        <div className="w-full sm:w-auto flex justify-start">
          {prevStep ? (
            <button
              type="button"
              onClick={goToPrevStep}
              className="w-full sm:w-auto px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer shadow-2xs hover:shadow-xs group"
            >
              <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              <span className="text-stone-400 font-bold">הקודם:</span>
              <span>{prevStep.label}</span>
            </button>
          ) : (
            <div className="hidden sm:block text-[11px] text-stone-400 font-bold px-2">תחילת המתכון</div>
          )}
        </div>

        {/* Center Step Indicator & Mode Toggle */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 text-stone-600 text-xs font-bold bg-stone-50 px-4 py-1.5 rounded-2xl border border-stone-200/70">
          <span className="flex items-center gap-1.5 text-emerald-800 font-extrabold">
            {navigationMode === 'stepped' ? <MousePointerClick className="w-3.5 h-3.5 text-emerald-600" /> : <Scroll className="w-3.5 h-3.5 text-emerald-600" />}
            <span>שלב {currentStepIndex + 1} מתוך {RECIPE_BUILDER_STEPS.length}</span>
          </span>
          <span className="text-stone-300">•</span>
          <span className="text-stone-700 font-black">{RECIPE_BUILDER_STEPS[currentStepIndex]?.label}</span>
          <span className="text-stone-300">•</span>
          <div className="inline-flex items-center bg-stone-200/80 p-0.5 rounded-xl text-[10px]">
            <button
              type="button"
              onClick={() => handleNavigationModeChange('stepped')}
              className={`px-2.5 py-1 rounded-lg transition-all font-bold flex items-center gap-1 cursor-pointer ${
                navigationMode === 'stepped'
                  ? 'bg-white text-emerald-800 shadow-2xs font-black'
                  : 'text-stone-500 hover:text-stone-800'
              }`}
              title="מעבר בלחיצה: מציג את השלב הנבחר בלבד ללא צורך בגלילה"
            >
              <MousePointerClick className="w-3 h-3" />
              <span>מעבר בלחיצה</span>
            </button>
            <button
              type="button"
              onClick={() => handleNavigationModeChange('scroll')}
              className={`px-2.5 py-1 rounded-lg transition-all font-bold flex items-center gap-1 cursor-pointer ${
                navigationMode === 'scroll'
                  ? 'bg-white text-emerald-800 shadow-2xs font-black'
                  : 'text-stone-500 hover:text-stone-800'
              }`}
              title="גלילה רציפה: מציג את כל השלבים ברצף"
            >
              <Scroll className="w-3 h-3" />
              <span>גלילה רציפה</span>
            </button>
          </div>
        </div>

        {/* Next Step Button */}
        <div className="w-full sm:w-auto flex justify-end">
          {nextStep ? (
            <button
              type="button"
              onClick={goToNextStep}
              className="w-full sm:w-auto px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm shadow-emerald-600/20 group"
            >
              <span>{nextStep.label}</span>
              <span className="text-emerald-200 font-bold">:הבא</span>
              <ChevronLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
            </button>
          ) : (
            <div className="hidden sm:block text-[11px] text-emerald-600 font-bold px-2">סיום השלבים</div>
          )}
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
          className="fixed bottom-3 right-3 sm:bottom-6 sm:right-6 z-[60000] max-w-[calc(100vw-1.5rem)] flex items-center gap-2 sm:gap-3.5 xl:gap-4 bg-stone-900 border border-stone-800 shadow-2xl p-2.5 sm:p-3.5 xl:p-4 rounded-2xl xl:rounded-[1.5rem] text-white animate-in slide-in-from-bottom-5 duration-300"
          dir="rtl"
        >
          <div className="w-8 h-8 sm:w-9 sm:h-9 xl:w-10 xl:h-10 bg-emerald-600 rounded-xl flex items-center justify-center shrink-0 shadow-md shadow-emerald-900/20">
            <ChefHat className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
          </div>
          <div className="flex flex-col min-w-0 max-w-[130px] sm:max-w-[180px] xl:max-w-[220px] select-none text-right">
            <span className="text-[9px] sm:text-[10px] text-stone-400 font-extrabold uppercase tracking-widest truncate">עריכת מתכון פעילה</span>
            <span className="text-xs sm:text-[13px] xl:text-sm font-bold truncate text-white" title={name}>{name || 'מתכון ללא שם'}</span>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 border-r border-stone-800 pr-2.5 sm:pr-4 mr-1 sm:mr-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsMinimized(false)}
              className="px-2 sm:px-3 py-1 sm:py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] sm:text-xs font-black rounded-lg transition-all flex items-center gap-1 sm:gap-1.5 cursor-pointer shadow-md shadow-emerald-900/10"
              title="שחזר חלון"
            >
              <Maximize2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span>שחזר</span>
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="p-1.5 sm:p-2 bg-stone-800 hover:bg-stone-750 text-stone-300 hover:text-white rounded-lg transition-all cursor-pointer disabled:opacity-50"
              title="שמירה מהירה"
            >
              {isSaving ? <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-spin" /> : <Save className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
            </button>
            <button
              type="button"
              onClick={handleHeaderClose}
              className="p-1.5 sm:p-2 bg-stone-800 hover:bg-rose-950 hover:text-rose-400 text-stone-400 rounded-lg transition-all cursor-pointer"
              title="סגור מתכון"
            >
              <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>
        </div>
      )}

    {/* Exit Confirmation Modal (When unsaved changes exist) */}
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
            <p className="text-sm text-stone-500 mb-6 text-center leading-relaxed font-semibold">
              האם ברצונך לשמור את השינויים שביצעת במתכון לפני היציאה?
            </p>
            
            <div className="flex flex-col gap-2.5">
              {initialRecipe?.isLocked && initialRecipe.lockedByUid === userId && onUnlockRecipeAndIngredients ? (
                <>
                  <button
                    type="button"
                    onClick={async () => {
                      setShowExitConfirm(false);
                      const savedId = await handleSave();
                      if (savedId) {
                        const ingIds = selectedIngredients.map(ing => ing.foodId || (ing as any).id).filter(Boolean);
                        await onUnlockRecipeAndIngredients({ ...(initialRecipe || {}), id: savedId } as Recipe, ingIds);
                        onClose();
                      }
                    }}
                    className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl text-sm transition-all shadow-lg shadow-emerald-200 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Unlock className="w-4 h-4" />
                    <span>שמור שינויים ושחרר נעילה</span>
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      setShowExitConfirm(false);
                      const savedId = await handleSave();
                      if (savedId) {
                        onClose();
                      }
                    }}
                    className="w-full py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>שמור שינויים והשאר נעול</span>
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      setShowExitConfirm(false);
                      const ingIds = selectedIngredients.map(ing => ing.foodId || (ing as any).id).filter(Boolean);
                      const recipeToUnlock = { ...(initialRecipe || {}), id: currentRecipeId || initialRecipe?.id } as Recipe;
                      if (recipeToUnlock.id && onUnlockRecipeAndIngredients) {
                        await onUnlockRecipeAndIngredients(recipeToUnlock, ingIds);
                      }
                      onClose();
                    }}
                    className="w-full py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-extrabold rounded-xl text-xs transition-all border border-rose-100 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>צא ללא שמירה (שחרר נעילה)</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={async () => {
                      setShowExitConfirm(false);
                      const savedId = await handleSave();
                      if (savedId) {
                        onClose();
                      }
                    }}
                    className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl text-sm transition-all shadow-lg shadow-emerald-200 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>צא, שמור שינויים</span>
                  </button>
                  
                  <button
                    type="button"
                    onClick={() => {
                      setShowExitConfirm(false);
                      onClose();
                    }}
                    className="w-full py-3 bg-rose-50 hover:bg-rose-100 text-rose-700 font-extrabold rounded-xl text-xs transition-all border border-rose-100 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>צא ללא שמירה</span>
                  </button>
                </>
              )}
              
              <button
                type="button"
                onClick={() => setShowExitConfirm(false)}
                className="w-full py-2.5 text-stone-500 hover:text-stone-800 text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer mt-1"
              >
                <span>ביטול (חזור לעריכה)</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>

    {/* Unlock Prompt Modal on Exit (When no unsaved changes, but user locked the recipe) */}
    <AnimatePresence>
      {showUnlockOnExitConfirm && (
        <div className="fixed inset-0 z-[120000] flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm pointer-events-auto" dir="rtl">
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl p-8 border border-stone-100 animate-in fade-in zoom-in-95 duration-200"
          >
            <div className="w-14 h-14 bg-amber-50 rounded-2xl flex items-center justify-center text-amber-600 mx-auto mb-6">
              <Unlock className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-black text-stone-900 mb-2 text-center font-rubik">שחרור נעילת מתכון</h3>
            <p className="text-sm text-stone-600 mb-6 text-center leading-relaxed font-semibold">
              סיימת את העבודה על המתכון? האם לשחרר את הנעילה כך ששאר חברי הצוות יוכלו לערוך?
            </p>
            
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={async () => {
                  setShowUnlockOnExitConfirm(false);
                  if (onUnlockRecipeAndIngredients) {
                    const recipeToUnlock = { ...(initialRecipe || {}), id: currentRecipeId || initialRecipe?.id } as Recipe;
                    if (recipeToUnlock.id) {
                      const ingIds = selectedIngredients.map(ing => ing.foodId || (ing as any).id).filter(Boolean);
                      await onUnlockRecipeAndIngredients(recipeToUnlock, ingIds);
                    }
                  }
                  onClose();
                }}
                className="w-full py-3.5 bg-amber-600 hover:bg-amber-700 text-white font-black rounded-xl text-sm transition-all shadow-lg shadow-amber-200 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Unlock className="w-4 h-4" />
                <span>שחרר נעילה וסגור חלון</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowUnlockOnExitConfirm(false);
                  onClose();
                }}
                className="w-full py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>השאר נעול וסגור</span>
              </button>

              <button
                type="button"
                onClick={() => setShowUnlockOnExitConfirm(false)}
                className="w-full py-2 text-stone-400 hover:text-stone-700 text-xs font-bold transition-all flex items-center justify-center cursor-pointer mt-1"
              >
                <span>המשך בעבודה (ביטול)</span>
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
            const effectiveWeight = packageNetWeight !== undefined ? packageNetWeight : 0;
            const fonts = getStandardFontSizes(effectiveWeight);
            const unit = isLiquid
              ? (packageNetWeightUnit === 'l' ? 'l' : 'ml')
              : (packageNetWeightUnit === 'kg' ? 'kg' : 'g');
            let displayVal = Math.round(effectiveWeight).toString();
            let unitHeb = isLiquid ? 'מ"ל' : 'גרם';
            if (isLiquid) {
              const d = recipeDensity && recipeDensity > 0 ? recipeDensity : 1;
              const ml = effectiveWeight / d;
              if (unit === 'l') {
                displayVal = parseFloat((ml / 1000).toFixed(3)).toString();
                unitHeb = 'ליטר';
              } else {
                displayVal = Math.round(ml).toString();
                unitHeb = 'מ"ל';
              }
            } else {
              if (unit === 'kg') {
                displayVal = parseFloat((effectiveWeight / 1000).toFixed(3)).toString();
                unitHeb = 'ק"ג';
              } else {
                displayVal = Math.round(effectiveWeight).toString();
                unitHeb = 'גרם';
              }
            }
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
                    תכולה נטו: {displayVal} {unitHeb}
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
                    const isQidNeeded = ing.showQidOnLabel !== undefined ? ing.showQidOnLabel : isIngredientInProductName(ing.nameHe, undefined, [ing.originalName || '', ...(ing.originalNamesList || [])].filter(Boolean));
                    const qidValue = isQidNeeded ? ` (${qidPct}%)` : '';
                    
                    return (
                      <span key={`${ing.instanceId || idx}`} style={{ fontWeight: isAllergen ? 'bold' : 'normal' }}>
                        {ing.nameHe}{qidValue}{idx < arr.length - 1 ? ', ' : '.'}
                      </span>
                    );
                  })}

                  {activeStd === '1169' && (containsAllergens.length > 0 || mayContainAllergens.length > 0) && (
                    <div style={{ marginTop: '0.8mm', fontSize: `${fonts.ingredients_address}mm`, lineHeight: '1.2' }}>
                      {mayContainAllergens.length > 0 && (
                        <div style={{ marginBottom: '0.4mm' }}>
                          <span>עלול להכיל: </span>
                          {mayContainAllergens.map((id, idx) => {
                            const found = expandedAllergens.find(a => a.id === id);
                            const name = found?.name_he || SUB_ALLERGENS_MAP_HE[id] || (id.includes('קוקוס') ? 'קוקוס' : id);
                            return (
                              <span key={id} style={{ fontWeight: 'bold' }}>
                                {name}{idx < mayContainAllergens.length - 1 ? ', ' : '.'}
                              </span>
                            );
                          })}
                        </div>
                      )}
                      <div>! ראה אלרגנים בכתב מודגש</div>
                    </div>
                  )}
                </div>

                {/* Allergen Warning (Standard 1145 only) */}
                {activeStd !== '1169' && (containsAllergens.length > 0 || mayContainAllergens.length > 0) && (
                  <div style={{ fontSize: `${fonts.ingredients_address}mm`, borderTop: '0.1mm solid black', paddingTop: '1mm' }}>
                    {containsAllergens.length > 0 && (
                      <div>
                        <span style={{ fontWeight: 'bold' }}>מכיל: </span>
                        {containsAllergens.map(id => {
                          const found = expandedAllergens.find(a => a.id === id);
                          if (found?.name_he) return found.name_he;
                          if (SUB_ALLERGENS_MAP_HE[id]) return SUB_ALLERGENS_MAP_HE[id];
                          if (id === 'coconut' || id.toLowerCase().includes('coconut') || id.includes('קוקוס')) return 'קוקוס';
                          if (id.startsWith('custom-allergen-') || id.startsWith('custom_allergen_')) return 'אלרגן מותאם';
                          return id;
                        }).join(', ')}.
                      </div>
                    )}
                    {mayContainAllergens.length > 0 && (
                      <div style={{ marginTop: '0.5mm' }}>
                        <span style={{ fontWeight: 'bold' }}>עלול להכיל: </span>
                        {mayContainAllergens.map(id => {
                          const found = expandedAllergens.find(a => a.id === id);
                          if (found?.name_he) return found.name_he;
                          if (SUB_ALLERGENS_MAP_HE[id]) return SUB_ALLERGENS_MAP_HE[id];
                          if (id === 'coconut' || id.toLowerCase().includes('coconut') || id.includes('קוקוס')) return 'קוקוס';
                          if (id.startsWith('custom-allergen-') || id.startsWith('custom_allergen_')) return 'אלרגן מותאם';
                          return id;
                        }).join(', ')}.
                      </div>
                    )}
                  </div>
                )}

                {/* Nutrition Table (simplified for 1:1 export) */}
                <div style={{ border: '0.1mm solid black', marginTop: '1mm' }}>
                  <div style={{ fontSize: `${fonts.ingredients_address}mm`, padding: '0.5mm', background: '#eee', textAlign: 'center', fontWeight: 'bold', borderBottom: '0.1mm solid black' }}>
                    {activeStd === '1169' ? 'מידע תזונתי ב-100 גרם מזון' : 'סימון תזונתי ב-100 גרם מזון'}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', fontSize: `${fonts.ingredients_address}mm` }}>
                    {getDisplayItemsForStandard(activeStd, selectedLabelNutrients).map((req, idx) => {
                      const val = getLabelValue(req, 100);
                      const unitHe = translateUnit(req.unit);
                      
                      return (
                        <React.Fragment key={`${req.item_he}-${idx}`}>
                          <div style={{ padding: '0.3mm 0.5mm', borderBottom: '0.1mm solid #ddd', borderLeft: '0.1mm solid #ddd' }}>
                            <div style={{ display: 'flex', flexDirection: 'column' }}>
                              {(() => {
                                if (req.is_child) {
                                  const prefix = (req.parent_item_he || '').includes('פחמימות') || req.item_he === 'סוכרים' ? 'מתוכן:' : 'מתוכם:';
                                  return <span style={{ fontWeight: 'bold', fontSize: `${fonts.ingredients_address}mm` }}>{prefix}</span>;
                                }
                                return null;
                              })()}
                              <span style={{ fontWeight: req.is_child ? 'normal' : 'bold' }}>
                                {formatNutrientNameWithUnit(req.item_he, unitHe)}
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
                            let decs = selectedDeclarations.map(id => allDeclarations.find(d => d.id === id)?.text || id)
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
                        const decl = allDeclarations.find((d) => d.id === id);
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
                    תווית זו הופקה ביחס 1:1 (Scale 100%) בהתאם לתכולה נטו: {displayVal} {unitHeb}.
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
    {renderEntityDetailModal()}
    {renderSettingsEntityModal()}
    <RecipeDocumentImportModal
      isOpen={isDocumentImportModalOpen}
      onClose={() => setIsDocumentImportModalOpen(false)}
      foods={foods}
      allergens={allergens}
      declarations={declarations}
      onApplyRecipe={handleApplyImportedRecipe}
      onAddNewIngredient={onAddNewIngredient}
      newlyCreatedIngredient={newlyCreatedIngredient}
      onClearNewlyCreatedIngredient={onClearNewlyCreatedIngredient}
      initialMode={documentImportInitialMode}
    />
  </>
);
};
