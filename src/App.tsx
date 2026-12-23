/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, Component, useMemo } from 'react';
import { 
  collection, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  getDocs,
  doc, 
  query, 
  orderBy,
  where,
  or,
  runTransaction,
  serverTimestamp,
  getDoc,
  setDoc,
  getDocFromServer,
  writeBatch,
  enableNetwork,
  disableNetwork,
  increment,
  limit
} from 'firebase/firestore';
import { 
  signInWithPopup, 
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updatePassword,
  updateProfile,
  GoogleAuthProvider, 
  onAuthStateChanged, 
  signOut,
  User
} from 'firebase/auth';
import { db, auth, getSecondaryAuth } from './firebase';
import {
  normalizeUsername,
  isValidUsername,
  usernameToInternalEmail,
  isInternalUsernameEmail,
  extractUsernameFromEmail,
  generateStrongPassword,
  hashPasswordOnServer
} from './utils/usernameAuth';
import { cleanFirestoreData } from './utils/firestore';
import localConfig from '../firebase-applet-config.json';
import { MANDATORY_NUTRIENTS, OPTIONAL_NUTRIENTS, ALL_NUTRIENTS, translateNutrientId } from './constants/nutrients';
import { CATEGORIES, getCategoryHebrew, normalizeCategory } from './constants/categories';
import { 
  safeLocalStorageGet, 
  safeLocalStorageGetJSON, 
  safeLocalStorageSet, 
  safeLocalStorageSetJSON 
} from './utils/safeStorage';
import { parseXmlIngredients, ParsedXmlFoodItem } from './utils/xml-food-parser';
import { authFetch } from './utils/authFetch';
import {
  EncryptedBackupEnvelope,
  isEncryptedBackupEnvelope,
  encryptBackupPayload,
  decryptBackupPayload,
  formatByteSize
} from './utils/backupCrypto';

export const ISRAELI_MANDATORY_NUTRIENTS = [
  { id: 'water_g', labelHe: 'מים', unitHe: 'גרם', labelEn: 'Water', unitEn: 'g' },
  { id: 'energy_kcal', labelHe: 'אנרגיה / קלוריות', unitHe: 'קק״ל', labelEn: 'Energy', unitEn: 'kcal' },
  { id: 'fat_g', labelHe: 'סך השומנים', unitHe: 'גרם', labelEn: 'Total Fat', unitEn: 'g' },
  { id: 'saturated_fat_g', labelHe: 'חומצות שומן רוויות', unitHe: 'גרם', labelEn: 'Saturated Fat', unitEn: 'g' },
  { id: 'trans_fat_g', labelHe: 'חומצות שומן טראנס', unitHe: 'גרם', labelEn: 'Trans Fat', unitEn: 'g' },
  { id: 'cholesterol_mg', labelHe: 'כולסטרול', unitHe: 'מ״ג', labelEn: 'Cholesterol', unitEn: 'mg' },
  { id: 'carbs_g', labelHe: 'סך הפחמימות', unitHe: 'גרם', labelEn: 'Total Carbohydrate', unitEn: 'g' },
  { id: 'sugars_g', labelHe: 'סוכרים', unitHe: 'גרם', labelEn: 'Sugars', unitEn: 'g' },
  { id: 'protein_g', labelHe: 'חלבון', unitHe: 'גרם', labelEn: 'Protein', unitEn: 'g' },
  { id: 'sodium_mg', labelHe: 'נתרן', unitHe: 'מ״ג', labelEn: 'Sodium', unitEn: 'mg' },
];

export const ISRAELI_OPTIONAL_LIST = [
  { id: 'water_g', labelHe: 'מים', unitHe: 'גרם', labelEn: 'Water', unitEn: 'g', type: 'ערך תזונתי' },
  { id: 'fiber_g', labelHe: 'סיבים תזונתיים', unitHe: 'גרם', labelEn: 'Fiber', unitEn: 'g', type: 'ערך תזונתי' },
  { id: 'calcium_mg', labelHe: 'סידן', unitHe: 'מ״ג', labelEn: 'Calcium', unitEn: 'mg', type: 'מינרל' },
  { id: 'iron_mg', labelHe: 'ברזל', unitHe: 'מ״ג', labelEn: 'Iron', unitEn: 'mg', type: 'מינרל' },
  { id: 'potassium_mg', labelHe: 'אשלגן', unitHe: 'מ״ג', labelEn: 'Potassium', unitEn: 'mg', type: 'מינרל' },
  { id: 'magnesium_mg', labelHe: 'מגנזיום', unitHe: 'מ״ג', labelEn: 'Magnesium', unitEn: 'mg', type: 'מינרל' },
  { id: 'zinc_mg', labelHe: 'אבץ', unitHe: 'מ״ג', labelEn: 'Zinc', unitEn: 'mg', type: 'מינרל' },
  { id: 'phosphorus_mg', labelHe: 'זרחן', unitHe: 'מ״ג', labelEn: 'Phosphorus', unitEn: 'mg', type: 'מינרל' },
  { id: 'vitamin_a_mcg', labelHe: 'ויטמין A', unitHe: 'מק״ג', labelEn: 'Vitamin A', unitEn: 'mcg', type: 'ויטמין' },
  { id: 'vitamin_c_mg', labelHe: 'ויטמין C', unitHe: 'מ״ג', labelEn: 'Vitamin C', unitEn: 'mg', type: 'ויטמין' },
  { id: 'vitamin_d_mcg', labelHe: 'ויטמין D', unitHe: 'מק״ג', labelEn: 'Vitamin D', unitEn: 'mcg', type: 'ויטמין' },
  { id: 'vitamin_e_mg', labelHe: 'ויטמין E', unitHe: 'מ״ג', labelEn: 'Vitamin E', unitEn: 'mg', type: 'ויטמין' },
  { id: 'vitamin_b1_mg', labelHe: 'ויטמין B1 / תיאמין', unitHe: 'מ״ג', labelEn: 'Thiamin (B1)', unitEn: 'mg', type: 'ויטמין' },
  { id: 'vitamin_b2_mg', labelHe: 'ויטמין B2 / ריבופלבין', unitHe: 'מ״ג', labelEn: 'Riboflavin (B2)', unitEn: 'mg', type: 'ויטמין' },
  { id: 'vitamin_b3_mg', labelHe: 'ויטמין B3 / ניאצין', unitHe: 'מ״ג', labelEn: 'Niacin (B3)', unitEn: 'mg', type: 'ויטמין' },
  { id: 'vitamin_b6_mg', labelHe: 'ויטמין B6', unitHe: 'מ״ג', labelEn: 'Vitamin B6', unitEn: 'mg', type: 'ויטמין' },
  { id: 'vitamin_b12_mcg', labelHe: 'ויטמין B12', unitHe: 'מק״ג', labelEn: 'Vitamin B12', unitEn: 'mcg', type: 'ויטמין' },
  { id: 'folic_acid_mcg', labelHe: 'חומצה פולית', unitHe: 'מק״ג', labelEn: 'Folic Acid', unitEn: 'mcg', type: 'ויטמין' },
  { id: 'monounsaturated_fat_g', labelHe: 'חומצות שומן חד בלתי רוויות', unitHe: 'גרם', labelEn: 'Monounsaturated Fat', unitEn: 'g', type: 'ערך תזונתי' },
  { id: 'polyunsaturated_fat_g', labelHe: 'חומצות שומן רב בלתי רוויות', unitHe: 'גרם', labelEn: 'Polyunsaturated Fat', unitEn: 'g', type: 'ערך תזונתי' },
  { id: 'omega_3_g', labelHe: 'אומגה 3', unitHe: 'גרם', labelEn: 'Omega 3', unitEn: 'g', type: 'ערך תזונתי' },
  { id: 'omega_6_g', labelHe: 'אומגה 6', unitHe: 'גרם', labelEn: 'Omega 6', unitEn: 'g', type: 'ערך תזונתי' },
];
import { 
  Plus, 
  Search, 
  Edit2, 
  Trash2, 
  LogOut, 
  LogIn, 
  ChefHat,
  Filter,
  Layers,
  X,
  Save,
  Loader2,
  Database,
  Languages,
  AlertCircle,
  CheckCircle2,
  Check,
  CheckSquare,
  Square,
  WifiOff,
  Upload,
  FileUp,
  FileText,
  Share2,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  RefreshCw,
  BookOpen,
  Calculator,
  Info,
  Scale,
  Ruler,
  Settings,
  Settings2 as Wrench,
  LayoutDashboard,
  LayoutGrid,
  List,
  ArrowUpDown,
  Users,
  User as UserIcon,
  Building2,
  Lock,
  Unlock,
  Globe,
  Sparkles,
  ShieldAlert,
  Activity,
  ListOrdered,
  Folder,
  Hash,
  MessageSquare,
  Clock,
  Award,
  Sliders,
  EyeOff,
  ShieldCheck,
  Shield,
  Download,
  FileDown,
  Megaphone,
  Tag,
  GripHorizontal,
  ScanSearch,
  History,
  RotateCcw,
  KeyRound,
  Eye,
  Copy,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { UsdaImportService } from './services/usda/usda-import-service';
import { FoodRepository } from './services/usda/food-repository';
import { UsdaFood } from './services/usda/usda-types';
import { smartSearch, SearchResult, translateDescription } from './utils/food-search';
import { evaluateSearchMatch } from './utils/search-engine';
import { getNumericId } from './utils/recipe-utils';
import { 
  Food, 
  Recipe, 
  FoodServing, 
  FoodNutrient, 
  CookingFactor, 
  FoodAdditive,
  FoodCategory,
  AdditiveLimit,
  SubIngredient,
  AllergenMaster,
  AllergenKeyword,
  AppTab,
  Declaration,
  PermissionType,
  UserPermissions,
  SystemUser,
  GlobalUserSettings,
  UserGroup
} from './types';
import { RecipeBuilder } from './components/RecipeBuilder';
import { CookingFactorsManager } from './components/CookingFactorsManager';
import { FoodAdditivesManager } from './components/FoodAdditivesManager';
import { FoodCategoriesManager } from './components/FoodCategoriesManager';
import { AllergenManager } from './components/AllergenManager';
import { DeclarationManager } from './components/DeclarationManager';
import TicketsManager from './components/TicketsManager';
import NotificationBell from './components/NotificationBell';
import { FontMaintenance } from './components/FontMaintenance';
import { MinimalMarkingMaintenance } from './components/MinimalMarkingMaintenance';
import { RegulatoryRulesManager } from './components/RegulatoryRulesManager';
import { SaaSSettings } from './components/SaaSSettings';
import { PdfSpecUploader } from './components/PdfSpecUploader';
import { QuickLabel } from './components/QuickLabel';
import { LabelInspector } from './components/LabelInspector';
import { RecipeDocumentImportModal } from './components/RecipeDocumentImportModal';
import { IngredientComparisonModal } from './components/IngredientComparisonModal';
import { ANNEX_II_ALLERGENS, INITIAL_ALLERGEN_KEYWORDS } from './constants/allergens';
import { resolveLabelAllergenIds } from './components/NutritionLabel';
import cookingFactorsJson from './constants/cooking_factors.json';
import { FloatingNotificationContainer } from './components/FloatingNotification';
import { notify, showNotification } from './utils/notification';
import {
  GroupMaintenanceRecord,
  MaintenanceGroupContext,
  mergeMaintenanceItems,
  saveMaintenanceRecord
} from './utils/groupMaintenance';

// --- Static Fallbacks for Quota Limits ---
const DEFAULT_COOKING_FACTORS: CookingFactor[] = (cookingFactorsJson as any[]).map((cf, i) => ({
  id: `static_cf_${i}`,
  category: cf.category || 'General',
  process_name_he: cf.process_name_he,
  process_name_en: cf.process_name_en || '',
  yield_factor: cf.yield_factor,
  description: cf.description || ''
}));

const DEFAULT_FOOD_ADDITIVES: FoodAdditive[] = [
  { e_number: 'E202', name_he: 'פוטסיום סורבט', name_en: 'Potassium Sorbate', category_he: 'משמר', notes_he: 'נפוץ בריבות, רטבים ומאפים', is_allergen: false },
  { e_number: 'E211', name_he: 'סודיום בנזואט', name_en: 'Sodium Benzoate', category_he: 'משמר', notes_he: 'מוגבל בכמות לפי קטגוריית מוצר', is_allergen: false },
  { e_number: 'E300', name_he: 'חומצה אסקורבית', name_en: 'Ascorbic Acid', category_he: 'נוגד חמצון', notes_he: 'ויטמין C', is_allergen: false },
  { e_number: 'E330', name_he: 'חומצת לימון', name_en: 'Citric Acid', category_he: 'מווסת חומציות', notes_he: 'שימוש נרחב מאוד', is_allergen: false },
  { e_number: 'E415', name_he: 'קסנתן גאם', name_en: 'Xanthan Gum', category_he: 'מייצב ומסמיך', notes_he: 'GMP - מאושר ברוב המזונות', is_allergen: false },
  { e_number: 'E440', name_he: 'פקטין', name_en: 'Pectin', category_he: 'מייצב ומקריש', notes_he: 'חיוני לייצור ריבות', is_allergen: false },
  { e_number: 'E412', name_he: 'גואר גאם', name_en: 'Guar Gum', category_he: 'מסמיך', notes_he: 'מקור צמחי', is_allergen: false },
  { e_number: 'E407', name_he: 'קראגינן', name_en: 'Carrageenan', category_he: 'מייצב', notes_he: 'נפוץ במוצרי חלב ורטבים', is_allergen: false },
  { e_number: 'E422', name_he: 'גליצרול', name_en: 'Glycerol', category_he: 'חומר הלחה', notes_he: 'שומר על רכות במאפים', is_allergen: false },
  { e_number: 'E500', name_he: 'סודיום קרבונט', name_en: 'Sodium Carbonates', category_he: 'מתפיח', notes_he: 'אבקת אפייה / סודה לשתייה', is_allergen: false },
  { e_number: 'E150d', name_he: 'קרמל סולפיט אמוניה', name_en: 'Caramel IV', category_he: 'צבע מאכל', notes_he: 'מכיל סולפיטים - חשד לאלרגן בריכוז גבוה', is_allergen: true },
  { e_number: 'E160a', name_he: 'בטא-קרוטן', name_en: 'Beta-carotene', category_he: 'צבע מאכל', notes_he: 'צבע צהוב-כתום טבעי', is_allergen: false },
  { e_number: 'E162', name_he: 'אדום סלק', name_en: 'Beetroot Red', category_he: 'צבע מאכל', notes_he: 'צבע אדום טבעי', is_allergen: false },
  { e_number: 'E220', name_he: 'גופרית דו-חמצנית', name_en: 'Sulphur Dioxide', category_he: 'משמר', notes_he: 'אלרגן חובה לסימון (סולפיטים)', is_allergen: true },
  { e_number: 'E621', name_he: 'מונוסודיום גלוטמט', name_en: 'Monosodium Glutamate', category_he: 'מחזק טעם', notes_he: 'נפוץ בתבלינים וחטיפים', is_allergen: false },
  { e_number: 'E950', name_he: 'אצסולפאם K', name_en: 'Acesulfame K', category_he: 'ממתיק', notes_he: 'ממתיק מלאכותי', is_allergen: false },
  { e_number: 'E955', name_he: 'סוכרלוז', name_en: 'Sucralose', category_he: 'ממתיק', notes_he: 'יציב בחום', is_allergen: false },
  { e_number: 'E322', name_he: 'לציטין', name_en: 'Lecithin', category_he: 'מתחלב', notes_he: 'בדרך כלל מסויה - אלרגן חובה לסימון', is_allergen: true },
  { e_number: 'E450', name_he: 'דיפוספטים', name_en: 'Diphosphates', category_he: 'מתפיח ומייצב', notes_he: 'נפוץ בבשרים ומאפים', is_allergen: false },
  { e_number: 'E471', name_he: 'מונו ודי-גליצרידים', name_en: 'Mono- and diglycerides', category_he: 'מתחלב', notes_he: 'משפר מרקם בלחם וגלידות', is_allergen: false }
].map((add, i) => ({
  id: `static_add_${i}`,
  ...add
}));

const DEFAULT_FOOD_CATEGORIES: FoodCategory[] = [
  { id: '1', category_name_he: 'משקאות קלים', description: 'משקאות לא אלכוהוליים בטעמים' },
  { id: '2', category_name_he: 'מוצרי מאפה', description: 'לחמים, עוגות ומאפים' },
  { id: '3', category_name_he: 'ממתקים', description: 'סוכריות, שוקולד ומוצרי קקאו' },
  { id: '4', category_name_he: 'שימורי פירות וירקות', description: 'פירות וירקות מעובדים וארוזים' },
  { id: '5', category_name_he: 'מוצרי בשר', description: 'בשר טחון, מעובד או מוכן לאכילה' },
  { id: '6', category_name_he: 'שמנים ושומנים', description: 'מרגרינה, שמנים ותחליפי שמן' },
  { id: '7', category_name_he: 'מוצרי חלב', description: 'גבינות, שמנת וקינוחי חלב' },
  { id: '8', category_name_he: 'רטבים ותבלינים', description: 'מיונז, קטשופ ותערובות תיבול' },
  { id: '9', category_name_he: 'גלידות וקינוחים', description: 'גלידות, קרחונים וקינוחים קפואים' },
  { id: '10', category_name_he: 'חטיפים', description: 'חטיפים על בסיס דגנים או תפוחי אדמה' }
];

const DEFAULT_ALLERGENS: AllergenMaster[] = [
  ...ANNEX_II_ALLERGENS.map(a => ({
    id: a.id,
    name_he: a.name_he,
    name_en: a.name_en,
    eu_ref_code: a.eu_ref_code,
    is_active: a.is_active
  })),
  {
    id: 'coconut',
    name_he: 'קוקוס',
    name_en: 'Coconut',
    eu_ref_code: 'Custom',
    is_active: true
  }
];

const SUB_ALLERGENS_MAP_HE: Record<string, string> = {
  '1_wheat': 'חיטה (גלוטן)',
  '1_spelt': 'כוסמין (גלוטן)',
  '1_kamut': 'קמוט (גלוטן)',
  '1_rye': 'שיפון (גלוטן)',
  '1_barley': 'שעורה (גלוטן)',
  '1_oats': 'שיבולת שועל (גלוטן)',
  '8_almond': 'שקד',
  '8_hazelnut': 'אגוז לוז',
  '8_walnut': 'אגוז מלך',
  '8_cashew': 'אגוז קשיו',
  '8_pecan': 'אגוז פקאן',
  '8_brazil': 'אגוז ברזיל',
  '8_pistachio': 'פיסטוק',
  '8_macadamia': 'אגוז מקדמיה',
  'coconut': 'קוקוס',
  'custom_coconut': 'קוקוס'
};

const resolveRecipeAllergenIds = (
  allergenIds: string[],
  recipeName?: string,
  ingredients?: any[]
): string[] => {
  if (!allergenIds || allergenIds.length === 0) return [];
  const resolved = new Set<string>();

  const nameToSearch = `${recipeName || ''} ${ingredients?.map(ing => ing?.nameHe || ing?.name || '').join(' ') || ''}`.toLowerCase();

  allergenIds.forEach(id => {
    if (id === '1') {
      let added = false;
      if (nameToSearch.includes('חיטה')) { resolved.add('1_wheat'); added = true; }
      if (nameToSearch.includes('כוסמין')) { resolved.add('1_spelt'); added = true; }
      if (nameToSearch.includes('קמוט')) { resolved.add('1_kamut'); added = true; }
      if (nameToSearch.includes('שיפון')) { resolved.add('1_rye'); added = true; }
      if (nameToSearch.includes('שעורה')) { resolved.add('1_barley'); added = true; }
      if (nameToSearch.includes('שיבולת שועל') || nameToSearch.includes('שבולת שועל')) { resolved.add('1_oats'); added = true; }
      if (!added) resolved.add('1_wheat');
    } else if (id === '8') {
      let added = false;
      if (nameToSearch.includes('שקד')) { resolved.add('8_almond'); added = true; }
      if (nameToSearch.includes('לוז')) { resolved.add('8_hazelnut'); added = true; }
      if (nameToSearch.includes('מלך')) { resolved.add('8_walnut'); added = true; }
      if (nameToSearch.includes('קשיו')) { resolved.add('8_cashew'); added = true; }
      if (nameToSearch.includes('פקאן')) { resolved.add('8_pecan'); added = true; }
      if (nameToSearch.includes('ברזיל')) { resolved.add('8_brazil'); added = true; }
      if (nameToSearch.includes('פיסטוק')) { resolved.add('8_pistachio'); added = true; }
      if (nameToSearch.includes('מקדמיה')) { resolved.add('8_macadamia'); added = true; }
      if (!added) resolved.add('8_almond');
    } else {
      resolved.add(id);
    }
  });

  return Array.from(resolved);
};

const getAllergenDisplayNameHe = (id: string, allergensList: AllergenMaster[]): string => {
  if (SUB_ALLERGENS_MAP_HE[id]) return SUB_ALLERGENS_MAP_HE[id];
  const allergen = allergensList.find(a => String(a.id) === String(id));
  if (allergen?.name_he) return allergen.name_he;
  if (id === 'coconut' || id.toLowerCase().includes('coconut') || id.includes('קוקוס')) return 'קוקוס';
  if (id.startsWith('custom-allergen-') || id.startsWith('custom_allergen_')) return 'אלרגן מותאם';
  return id;
};

const DEFAULT_ALLERGEN_KEYWORDS: AllergenKeyword[] = Object.entries(INITIAL_ALLERGEN_KEYWORDS).flatMap(([allergen_id, list]) =>
  list.map((kw, idx) => ({
    id: `static_kw_${allergen_id}_${idx}`,
    allergen_id,
    keyword: kw.keyword,
    is_exemption: kw.is_exemption,
    notes: kw.notes
  }))
);

const DEFAULT_DECLARATIONS_LIST: Declaration[] = [
  'ללא שומן',
  'ללא שומן רווי',
  'דל כולסטרול',
  'ללא סוכרים',
  'דל נתרן',
  'מופחת נתרן',
  'מופחת קלוריות',
  'עשיר בסידן',
  'עשיר בברזל',
  'ללא חומר משמר',
  'מרכיבים טבעיים',
  'לשמור במקום קריר יבש ומוצל',
  'כדי לשמור על פריכות יש לסגור היטב',
  'עלול להכיל עצמות',
  'בתוספת ממתיק(ים)',
  'דל שומן',
  'דל שומן רווי',
  'ללא שומן טראנס',
  'דל סוכרים',
  'ללא תוספת מלח',
  'דל מאוד בנתרן',
  'עשיר בחלבונים',
  'עשיר בסיבים',
  'ללא גלוטן',
  'ללא צבעי מאכל',
  'לאחר הפתיחה לשמור בכלי אטום',
  'מוצר בהקפאה יש לשמור ב 18- מעלות',
  'צריכת ילדים מומלצת בהשגחת מבוגר',
  'צריכה מופרזת עלולה לגרום לפעילות מעיים מוגברת',
  'בתוספת סוכר(ים) וממתיק(ים)',
  'מופחת שומן',
  'ללא כולסטרול',
  'מופחת כולסטרול',
  'ללא תוספת סוכר',
  'ללא נתרן',
  'דל קלוריות',
  'מקור לחלבונים',
  'מקור לסיבים',
  'ללא חלב',
  'ללא ביצים',
  'ללא בוטנים',
  'ללא אגוזים',
  'ללא סויה',
  'ללא שומשום',
  'טבעי',
  'מומלץ לשמור בקירור',
  'מוצר בצינון יש לשמור בקירור של 1-4 מעלות',
  'אזהרה: סכנת חנק לילדים מתחת לגיל 5',
  'כמות קפאין גבוהה. לא מומלץ לנשים בהריון וילדים',
  'מכיל מקור של פנילאלנין'
].map((text, i) => ({
  id: `static_decl_${i}`,
  text,
  category: 'כללי'
}));

const DEFAULT_ADDITIVE_LIMITS: AdditiveLimit[] = [
  { id: 'static_lim_1', additive_id: 'E202', category_id: '1', max_level_mg_kg: 1000, is_gmp: false },
  { id: 'static_lim_2', additive_id: 'E211', category_id: '1', max_level_mg_kg: 150, is_gmp: false },
  { id: 'static_lim_3', additive_id: 'E202', category_id: '2', max_level_mg_kg: 2000, is_gmp: false },
  { id: 'static_lim_4', additive_id: 'E202', category_id: '4', max_level_mg_kg: 1000, is_gmp: false },
  { id: 'static_lim_5', additive_id: 'E300', category_id: '2', is_gmp: true },
  { id: 'static_lim_6', additive_id: 'E330', category_id: '2', is_gmp: true }
];

const DEFAULT_FOODS: Food[] = [
  {
    id: `static_food_flour`,
    source: 'USDA',
    sourceRecordId: '123456',
    dataType: 'sr_legacy',
    nameEn: 'Wheat flour, white',
    nameHe: 'קמח חיטה לבן',
    category: 'מוצרי מאפה',
    baseUnit: 'g',
    publicationDate: '2023-01-01',
    lastSyncedAt: new Date().toISOString(),
    containsAllergens: ['1'],
    mayContainAllergens: [],
    nutrients: [
      { code: 'energy_kcal', name_en: 'Energy', name_he: 'אנרגיה', value: 364, unit_en: 'kcal', unit_he: 'קלוריות', basis: '100g' },
      { code: 'protein_g', name_en: 'Protein', name_he: 'חלבונים', value: 10.3, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'carbs_g', name_en: 'Total Carbohydrate', name_he: 'סך הפחמימות', value: 76.3, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'sugars_g', name_en: 'Sugars', name_he: 'סוכרים', value: 0.27, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'fat_g', name_en: 'Total Fat', name_he: 'סך השומנים', value: 0.98, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'saturated_fat_g', name_en: 'Saturated Fat', name_he: 'חומצות שומן רוויות', value: 0.15, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'sodium_mg', name_en: 'Sodium', name_he: 'נתרן', value: 2, unit_en: 'mg', unit_he: 'מיליגרם', basis: '100g' }
    ],
    nutrientsSummary: {
      energy_kcal: 364,
      protein_g: 10.3,
      carbs_g: 76.3,
      sugars_g: 0.27,
      fat_g: 0.98,
      saturated_fat_g: 0.15,
      sodium_mg: 2
    }
  },
  {
    id: `static_food_sugar`,
    source: 'USDA',
    sourceRecordId: '123457',
    dataType: 'sr_legacy',
    nameEn: 'Sugar, granulated',
    nameHe: 'סוכר לבן',
    category: 'ממתקים',
    baseUnit: 'g',
    publicationDate: '2023-01-01',
    lastSyncedAt: new Date().toISOString(),
    containsAllergens: [],
    mayContainAllergens: [],
    nutrients: [
      { code: 'energy_kcal', name_en: 'Energy', name_he: 'אנרגיה', value: 387, unit_en: 'kcal', unit_he: 'קלוריות', basis: '100g' },
      { code: 'protein_g', name_en: 'Protein', name_he: 'חלבונים', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'carbs_g', name_en: 'Total Carbohydrate', name_he: 'סך הפחמימות', value: 99.98, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'sugars_g', name_en: 'Sugars', name_he: 'סוכרים', value: 99.98, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'fat_g', name_en: 'Total Fat', name_he: 'סך השומנים', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'saturated_fat_g', name_en: 'Saturated Fat', name_he: 'חומצות שומן רוויות', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'sodium_mg', name_en: 'Sodium', name_he: 'נתרן', value: 1, unit_en: 'mg', unit_he: 'מיליגרם', basis: '100g' }
    ],
    nutrientsSummary: {
      energy_kcal: 387,
      protein_g: 0,
      carbs_g: 99.98,
      sugars_g: 99.98,
      fat_g: 0,
      saturated_fat_g: 0,
      sodium_mg: 1
    }
  },
  {
    id: `static_food_water`,
    source: 'USDA',
    sourceRecordId: '123458',
    dataType: 'sr_legacy',
    nameEn: 'Water, tap',
    nameHe: 'מים',
    category: 'משקאות קלים',
    baseUnit: 'g',
    publicationDate: '2023-01-01',
    lastSyncedAt: new Date().toISOString(),
    containsAllergens: [],
    mayContainAllergens: [],
    nutrients: [
      { code: 'energy_kcal', name_en: 'Energy', name_he: 'אנרגיה', value: 0, unit_en: 'kcal', unit_he: 'קלוריות', basis: '100g' },
      { code: 'protein_g', name_en: 'Protein', name_he: 'חלבונים', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'carbs_g', name_en: 'Total Carbohydrate', name_he: 'סך הפחמימות', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'sugars_g', name_en: 'Sugars', name_he: 'סוכרים', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'fat_g', name_en: 'Total Fat', name_he: 'סך השומנים', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'saturated_fat_g', name_en: 'Saturated Fat', name_he: 'חומצות שומן רוויות', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'sodium_mg', name_en: 'Sodium', name_he: 'נתרן', value: 0, unit_en: 'mg', unit_he: 'מיליגרם', basis: '100g' }
    ],
    nutrientsSummary: {
      energy_kcal: 0,
      protein_g: 0,
      carbs_g: 0,
      sugars_g: 0,
      fat_g: 0,
      saturated_fat_g: 0,
      sodium_mg: 0
    }
  },
  {
    id: `static_food_oil`,
    source: 'USDA',
    sourceRecordId: '123459',
    dataType: 'sr_legacy',
    nameEn: 'Canola oil',
    nameHe: 'שמן קנולה',
    category: 'שמנים ושומנים',
    baseUnit: 'g',
    publicationDate: '2023-01-01',
    lastSyncedAt: new Date().toISOString(),
    containsAllergens: [],
    mayContainAllergens: [],
    nutrients: [
      { code: 'energy_kcal', name_en: 'Energy', name_he: 'אנרגיה', value: 884, unit_en: 'kcal', unit_he: 'קלוריות', basis: '100g' },
      { code: 'protein_g', name_en: 'Protein', name_he: 'חלבונים', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'carbs_g', name_en: 'Total Carbohydrate', name_he: 'סך הפחמימות', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'sugars_g', name_en: 'Sugars', name_he: 'סוכרים', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'fat_g', name_en: 'Total Fat', name_he: 'סך השומנים', value: 100, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'saturated_fat_g', name_en: 'Saturated Fat', name_he: 'חומצות שומן רוויות', value: 7.37, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'sodium_mg', name_en: 'Sodium', name_he: 'נתרן', value: 0, unit_en: 'mg', unit_he: 'מיליגרם', basis: '100g' }
    ],
    nutrientsSummary: {
      energy_kcal: 884,
      protein_g: 0,
      carbs_g: 0,
      sugars_g: 0,
      fat_g: 100,
      saturated_fat_g: 7.37,
      sodium_mg: 0
    }
  },
  {
    id: `static_food_salt`,
    source: 'USDA',
    sourceRecordId: '123460',
    dataType: 'sr_legacy',
    nameEn: 'Salt, table',
    nameHe: 'מלח שולחני',
    category: 'רטבים ותבלינים',
    baseUnit: 'g',
    publicationDate: '2023-01-01',
    lastSyncedAt: new Date().toISOString(),
    containsAllergens: [],
    mayContainAllergens: [],
    nutrients: [
      { code: 'energy_kcal', name_en: 'Energy', name_he: 'אנרגיה', value: 0, unit_en: 'kcal', unit_he: 'קלוריות', basis: '100g' },
      { code: 'protein_g', name_en: 'Protein', name_he: 'חלבונים', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'carbs_g', name_en: 'Total Carbohydrate', name_he: 'סך הפחמימות', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'sugars_g', name_en: 'Sugars', name_he: 'סוכרים', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'fat_g', name_en: 'Total Fat', name_he: 'סך השומנים', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'saturated_fat_g', name_en: 'Saturated Fat', name_he: 'חומצות שומן רוויות', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'sodium_mg', name_en: 'Sodium', name_he: 'נתרן', value: 38758, unit_en: 'mg', unit_he: 'מיליגרם', basis: '100g' }
    ],
    nutrientsSummary: {
      energy_kcal: 0,
      protein_g: 0,
      carbs_g: 0,
      sugars_g: 0,
      fat_g: 0,
      saturated_fat_g: 0,
      sodium_mg: 38758
    }
  },
  {
    id: `static_food_strawberry`,
    source: 'USDA',
    sourceRecordId: '123461',
    dataType: 'sr_legacy',
    nameEn: 'Strawberries, raw',
    nameHe: 'תות שדה טרי',
    category: 'שימורי פירות וירקות',
    baseUnit: 'g',
    publicationDate: '2023-01-01',
    lastSyncedAt: new Date().toISOString(),
    containsAllergens: [],
    mayContainAllergens: [],
    nutrients: [
      { code: 'energy_kcal', name_en: 'Energy', name_he: 'אנרגיה', value: 32, unit_en: 'kcal', unit_he: 'קלוריות', basis: '100g' },
      { code: 'protein_g', name_en: 'Protein', name_he: 'חלבונים', value: 0.67, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'carbs_g', name_en: 'Total Carbohydrate', name_he: 'סך הפחמימות', value: 7.68, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'sugars_g', name_en: 'Sugars', name_he: 'סוכרים', value: 4.89, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'fat_g', name_en: 'Total Fat', name_he: 'סך השומנים', value: 0.3, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'saturated_fat_g', name_en: 'Saturated Fat', name_he: 'חומצות שומן רוויות', value: 0.015, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'sodium_mg', name_en: 'Sodium', name_he: 'נתרן', value: 1, unit_en: 'mg', unit_he: 'מיליגרם', basis: '100g' }
    ],
    nutrientsSummary: {
      energy_kcal: 32,
      protein_g: 0.67,
      carbs_g: 7.68,
      sugars_g: 4.89,
      fat_g: 0.3,
      saturated_fat_g: 0.015,
      sodium_mg: 1
    }
  },
  {
    id: `static_food_milk`,
    source: 'USDA',
    sourceRecordId: '123462',
    dataType: 'sr_legacy',
    nameEn: 'Milk, whole, 3.25% milkfat',
    nameHe: 'חלב בקר 3%',
    category: 'מוצרי חלב',
    baseUnit: 'g',
    publicationDate: '2023-01-01',
    lastSyncedAt: new Date().toISOString(),
    containsAllergens: ['7'],
    mayContainAllergens: [],
    nutrients: [
      { code: 'energy_kcal', name_en: 'Energy', name_he: 'אנרגיה', value: 61, unit_en: 'kcal', unit_he: 'קלוריות', basis: '100g' },
      { code: 'protein_g', name_en: 'Protein', name_he: 'חלבונים', value: 3.15, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'carbs_g', name_en: 'Total Carbohydrate', name_he: 'סך הפחמימות', value: 4.8, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'sugars_g', name_en: 'Sugars', name_he: 'סוכרים', value: 5.05, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'fat_g', name_en: 'Total Fat', name_he: 'סך השומנים', value: 3.25, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'saturated_fat_g', name_en: 'Saturated Fat', name_he: 'חומצות שומן רוויות', value: 1.86, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'sodium_mg', name_en: 'Sodium', name_he: 'נתרן', value: 44, unit_en: 'mg', unit_he: 'מיליגרם', basis: '100g' }
    ],
    nutrientsSummary: {
      energy_kcal: 61,
      protein_g: 3.15,
      carbs_g: 4.8,
      sugars_g: 5.05,
      fat_g: 3.25,
      saturated_fat_g: 1.86,
      sodium_mg: 44
    }
  },
  {
    id: `static_food_yeast`,
    source: 'USDA',
    sourceRecordId: '123463',
    dataType: 'sr_legacy',
    nameEn: 'Yeast, dry',
    nameHe: 'שמרים יבשים',
    category: 'מוצרי מאפה',
    baseUnit: 'g',
    publicationDate: '2023-01-01',
    lastSyncedAt: new Date().toISOString(),
    containsAllergens: [],
    mayContainAllergens: [],
    nutrients: [
      { code: 'energy_kcal', name_en: 'Energy', name_he: 'אנרגיה', value: 325, unit_en: 'kcal', unit_he: 'קלוריות', basis: '100g' },
      { code: 'protein_g', name_en: 'Protein', name_he: 'חלבונים', value: 40.4, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'carbs_g', name_en: 'Total Carbohydrate', name_he: 'סך הפחמימות', value: 41.2, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'sugars_g', name_en: 'Sugars', name_he: 'סוכרים', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'fat_g', name_en: 'Total Fat', name_he: 'סך השומנים', value: 7.6, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'saturated_fat_g', name_en: 'Saturated Fat', name_he: 'חומצות שומן רוויות', value: 1.4, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
      { code: 'sodium_mg', name_en: 'Sodium', name_he: 'נתרן', value: 51, unit_en: 'mg', unit_he: 'מיליגרם', basis: '100g' }
    ],
    nutrientsSummary: {
      energy_kcal: 325,
      protein_g: 40.4,
      carbs_g: 41.2,
      sugars_g: 0,
      fat_g: 7.6,
      saturated_fat_g: 1.4,
      sodium_mg: 51
    }
  }
];

const DEFAULT_RECIPES: Recipe[] = [
  {
    id: 'static_recipe_bread',
    name: 'לחם לבן מסורתי',
    totalWeight: 1000,
    status: 'active',
    userId: 'default',
    isCompositeIngredient: false,
    ingredients: [
      {
        instanceId: 'bread_ing_1',
        foodId: 'static_food_flour',
        nameHe: 'קמח חיטה לבן',
        weight: 600,
        nutrients: [
          { code: 'energy_kcal', name_en: 'Energy', name_he: 'אנרגיה', value: 364, unit_en: 'kcal', unit_he: 'קלוריות', basis: '100g' },
          { code: 'protein_g', name_en: 'Protein', name_he: 'חלבונים', value: 10.3, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
          { code: 'carbs_g', name_en: 'Total Carbohydrate', name_he: 'סך הפחמימות', value: 76.3, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
          { code: 'sugars_g', name_en: 'Sugars', name_he: 'סוכרים', value: 0.27, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
          { code: 'fat_g', name_en: 'Total Fat', name_he: 'סך השומנים', value: 0.98, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
          { code: 'saturated_fat_g', name_en: 'Saturated Fat', name_he: 'חומצות שומן רוויות', value: 0.15, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
          { code: 'sodium_mg', name_en: 'Sodium', name_he: 'נתרן', value: 2, unit_en: 'mg', unit_he: 'מיליגרם', basis: '100g' }
        ]
      },
      {
        instanceId: 'bread_ing_2',
        foodId: 'static_food_water',
        nameHe: 'מים',
        weight: 370,
        nutrients: [
          { code: 'energy_kcal', name_en: 'Energy', name_he: 'אנרגיה', value: 0, unit_en: 'kcal', unit_he: 'קלוריות', basis: '100g' },
          { code: 'protein_g', name_en: 'Protein', name_he: 'חלבונים', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
          { code: 'carbs_g', name_en: 'Total Carbohydrate', name_he: 'סך הפחמימות', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
          { code: 'sugars_g', name_en: 'Sugars', name_he: 'סוכרים', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
          { code: 'fat_g', name_en: 'Total Fat', name_he: 'סך השומנים', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
          { code: 'saturated_fat_g', name_en: 'Saturated Fat', name_he: 'חומצות שומן רוויות', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
          { code: 'sodium_mg', name_en: 'Sodium', name_he: 'נתרן', value: 0, unit_en: 'mg', unit_he: 'מיליגרם', basis: '100g' }
        ]
      },
      {
        instanceId: 'bread_ing_3',
        foodId: 'static_food_yeast',
        nameHe: 'שמרים יבשים',
        weight: 15,
        nutrients: [
          { code: 'energy_kcal', name_en: 'Energy', name_he: 'אנרגיה', value: 325, unit_en: 'kcal', unit_he: 'קלוריות', basis: '100g' },
          { code: 'protein_g', name_en: 'Protein', name_he: 'חלבונים', value: 40.4, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
          { code: 'carbs_g', name_en: 'Total Carbohydrate', name_he: 'סך הפחמימות', value: 41.2, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
          { code: 'sugars_g', name_en: 'Sugars', name_he: 'סוכרים', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
          { code: 'fat_g', name_en: 'Total Fat', name_he: 'סך השומנים', value: 7.6, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
          { code: 'saturated_fat_g', name_en: 'Saturated Fat', name_he: 'חומצות שומן רוויות', value: 1.4, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
          { code: 'sodium_mg', name_en: 'Sodium', name_he: 'נתרן', value: 51, unit_en: 'mg', unit_he: 'מיליגרם', basis: '100g' }
        ]
      },
      {
        instanceId: 'bread_ing_4',
        foodId: 'static_food_salt',
        nameHe: 'מלח שולחני',
        weight: 15,
        nutrients: [
          { code: 'energy_kcal', name_en: 'Energy', name_he: 'אנרגיה', value: 0, unit_en: 'kcal', unit_he: 'קלוריות', basis: '100g' },
          { code: 'protein_g', name_en: 'Protein', name_he: 'חלבונים', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
          { code: 'carbs_g', name_en: 'Total Carbohydrate', name_he: 'סך הפחמימות', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
          { code: 'sugars_g', name_en: 'Sugars', name_he: 'סוכרים', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
          { code: 'fat_g', name_en: 'Total Fat', name_he: 'סך השומנים', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
          { code: 'saturated_fat_g', name_en: 'Saturated Fat', name_he: 'חומצות שומן רוויות', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
          { code: 'sodium_mg', name_en: 'Sodium', name_he: 'נתרן', value: 38758, unit_en: 'mg', unit_he: 'מיליגרם', basis: '100g' }
        ]
      }
    ],
    nutrientsSummary: {
      energy_kcal: 224,
      protein_g: 6.8,
      carbs_g: 46.5,
      sugars_g: 0.16,
      fat_g: 0.7,
      saturated_fat_g: 0.1,
      sodium_mg: 582
    },
    labelConfig: {
      selectedNutrients: ['energy_kcal', 'protein_g', 'carbs_g', 'sugars_g', 'fat_g', 'saturated_fat_g', 'sodium_mg'],
      servingSize: 100,
      showLabel: true
    }
  },
  {
    id: 'static_recipe_jam',
    name: 'ריבת תות שדה',
    totalWeight: 1000,
    status: 'active',
    userId: 'default',
    isCompositeIngredient: false,
    ingredients: [
      {
        instanceId: 'jam_ing_1',
        foodId: 'static_food_strawberry',
        nameHe: 'תות שדה טרי',
        weight: 600,
        nutrients: [
          { code: 'energy_kcal', name_en: 'Energy', name_he: 'אנרגיה', value: 32, unit_en: 'kcal', unit_he: 'קלוריות', basis: '100g' },
          { code: 'protein_g', name_en: 'Protein', name_he: 'חלבונים', value: 0.67, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
          { code: 'carbs_g', name_en: 'Total Carbohydrate', name_he: 'סך הפחמימות', value: 7.68, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
          { code: 'sugars_g', name_en: 'Sugars', name_he: 'סוכרים', value: 4.89, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
          { code: 'fat_g', name_en: 'Total Fat', name_he: 'סך השומנים', value: 0.3, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
          { code: 'saturated_fat_g', name_en: 'Saturated Fat', name_he: 'חומצות שומן רוויות', value: 0.015, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
          { code: 'sodium_mg', name_en: 'Sodium', name_he: 'נתרן', value: 1, unit_en: 'mg', unit_he: 'מיליגרם', basis: '100g' }
        ]
      },
      {
        instanceId: 'jam_ing_2',
        foodId: 'static_food_sugar',
        nameHe: 'סוכר לבן',
        weight: 400,
        nutrients: [
          { code: 'energy_kcal', name_en: 'Energy', name_he: 'אנרגיה', value: 387, unit_en: 'kcal', unit_he: 'קלוריות', basis: '100g' },
          { code: 'protein_g', name_en: 'Protein', name_he: 'חלבונים', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
          { code: 'carbs_g', name_en: 'Total Carbohydrate', name_he: 'סך הפחמימות', value: 99.98, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
          { code: 'sugars_g', name_en: 'Sugars', name_he: 'סוכרים', value: 99.98, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
          { code: 'fat_g', name_en: 'Total Fat', name_he: 'סך השומנים', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
          { code: 'saturated_fat_g', name_en: 'Saturated Fat', name_he: 'חומצות שומן רוויות', value: 0, unit_en: 'g', unit_he: 'גרם', basis: '100g' },
          { code: 'sodium_mg', name_en: 'Sodium', name_he: 'נתרן', value: 1, unit_en: 'mg', unit_he: 'מיליגרם', basis: '100g' }
        ]
      }
    ],
    nutrientsSummary: {
      energy_kcal: 174,
      protein_g: 0.4,
      carbs_g: 44.6,
      sugars_g: 42.9,
      fat_g: 0.18,
      saturated_fat_g: 0.01,
      sodium_mg: 1
    },
    labelConfig: {
      selectedNutrients: ['energy_kcal', 'protein_g', 'carbs_g', 'sugars_g', 'fat_g', 'saturated_fat_g', 'sodium_mg'],
      servingSize: 100,
      showLabel: true
    }
  }
];

// --- Error Handling ---
const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
  READ: 'read'
} as const;

type OperationType = typeof OperationType[keyof typeof OperationType];

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errorMessage = error instanceof Error ? error.message : String(error);
  const lowerMessage = errorMessage.toLowerCase();
  
  // Check for quota exceeded error in a robust, case-insensitive way
  const isQuotaExceeded = lowerMessage.includes('quota') || 
                          lowerMessage.includes('resource-exhausted') ||
                          lowerMessage.includes('מכסת');

  let hebrewErrorMessage = errorMessage;
  if (isQuotaExceeded) {
    if (operationType === OperationType.LIST || operationType === OperationType.READ) {
      hebrewErrorMessage = 'מכסת הקריאה היומית של Firestore הסתיימה. אם שידרגת לתוכנית Blaze כרגע, ייתכן שיידרשו מספר דקות לעדכון המערכת. נסה לרענן את הדף.';
    } else {
      hebrewErrorMessage = 'מכסת הכתיבה היומית של Firestore הסתיימה. אם שידרגת לתוכנית Blaze כרגע, ייתכן שיידרשו מספר דקות לעדכון המערכת. נסה לרענן את הדף.';
    }
  }

  const errInfo: FirestoreErrorInfo = {
    error: hebrewErrorMessage,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  }
  
  console.error('Firestore Error Details:', errInfo);

  if (isQuotaExceeded) {
    // Notify the UI using a custom event and return gracefully to avoid crashing the app
    const event = new CustomEvent('firestore-quota-exceeded', { 
      detail: { 
        message: hebrewErrorMessage,
        operationType 
      } 
    });
    window.dispatchEvent(event);
    return;
  }
  
  // If it's a regular error, we throw to let ErrorBoundary catch if it's top-level
  throw new Error(JSON.stringify(errInfo));
}

// --- Types moved to src/types.ts ---

const ALL_NUTRIENTS_LIST = [...MANDATORY_NUTRIENTS, ...OPTIONAL_NUTRIENTS];
const ALL_NUTRIENTS_WITH_CLEAN_ID = ALL_NUTRIENTS.map(n => ({
  ...n,
  cleanId: n.id.replace(/_(g|mg|mcg|kcal|teaspoons)$/, '')
}));

// --- Error Boundary ---
interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: any;
}

class ErrorBoundary extends (React.Component as any) {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: any) {
    return { hasError: true, error };
  }

  componentDidCatch(error: any, errorInfo: any) {
    console.error("ErrorBoundary caught an error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      let errorMessage = "משהו השתבש. אנא נסה לרענן את הדף.";
      let isQuotaError = false;

      try {
        const errorData = JSON.parse(this.state.error.message);
        errorMessage = errorData.error;
        if (errorMessage.includes('מכסת הכתיבה היומית') || errorMessage.includes('מכסת הקריאה היומית')) {
          isQuotaError = true;
        }
      } catch (e) {
        errorMessage = this.state.error?.message || errorMessage;
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4 font-sans" dir="rtl">
          <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 text-center border border-red-100">
            <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-6">
              <AlertTriangle className="w-8 h-8 text-red-500" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-4">אופס! משהו השתבש</h1>
            <p className="text-gray-600 mb-8 leading-relaxed">
              {errorMessage}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="w-full py-3 px-6 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl transition-all shadow-lg shadow-blue-200 flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-5 h-5" />
              רענן את הדף
            </button>
            {isQuotaError && (
              <p className="mt-6 text-sm text-gray-400">
                המכסה תתאפס בחצות (זמן ארה"ב).
              </p>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default function AppWithErrorBoundary() {
  return (
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}

function StringListInput({
  label,
  placeholder,
  values = [],
  onChange,
  icon: Icon
}: {
  label: string;
  placeholder: string;
  values: string[];
  onChange: (newValues: string[]) => void;
  icon?: any;
}) {
  const [input, setInput] = useState('');

  const handleAdd = () => {
    if (input.trim() && !values.includes(input.trim())) {
      onChange([...values, input.trim()]);
      setInput('');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAdd();
    }
  };

  const handleRemove = (index: number) => {
    onChange(values.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-2">
      <label className="block text-xs font-black text-stone-500 uppercase tracking-widest px-1 flex items-center gap-1">
        {Icon && <Icon className="w-3.5 h-3.5 text-stone-400" />}
        {label}
      </label>
      <div className="flex gap-2">
        <input
          type="text"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="flex-1 px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl focus:bg-white focus:border-emerald-500/30 focus:ring-4 focus:ring-emerald-500/5 outline-none transition-all text-sm font-semibold text-stone-800 placeholder:text-stone-300"
        />
        <button
          type="button"
          onClick={handleAdd}
          className="p-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-xl transition-all cursor-pointer border border-emerald-100 flex items-center justify-center shrink-0"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>
      {values && values.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1.5">
          {values.map((val, idx) => (
            <span
              key={`${val}-${idx}`}
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-stone-100 border border-stone-200 hover:border-stone-300 text-stone-700 text-xs font-black rounded-lg transition-all"
            >
              {val}
              <button
                type="button"
                onClick={() => handleRemove(idx)}
                className="hover:bg-stone-200 p-0.5 rounded text-stone-400 hover:text-stone-700 transition-colors shrink-0"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [currentUserPermissions, setCurrentUserPermissions] = useState<UserPermissions>(() => {
    return safeLocalStorageGetJSON<UserPermissions>('cached_user_permissions', {
      dashboard: 'read',
      recipes: 'read',
      foods: 'write',
      maintenance: 'read',
      labelCheck: 'write',
      users: 'none',
      settings: 'none',
      help: 'read',
      tickets: 'write'
    });
  });
  const [currentUserProfile, setCurrentUserProfile] = useState<SystemUser | null>(() => {
    return safeLocalStorageGetJSON<SystemUser | null>('cached_user_profile', null);
  });

  // Main Admin (Albert) who sees and manages all groups, vs Group Admin who manages only their specific group
  const isSuperAdmin = Boolean(user?.email && user.email.toLowerCase() === '061albert@gmail.com');
  const isGroupAdmin = Boolean(!isSuperAdmin && isAdmin);

  const hasPermission = (module: keyof UserPermissions, type: 'read' | 'write' = 'read') => {
    if (isAdmin) return true;
    if (module === 'users') return false; // רק ADMIN (ראשי או קבוצתי) יכול לגשת לניהול משתמשים
    if (module === 'foods') return true; // הוספת רכיב מוצגת ושמושית לכל המשתמשים
    if (module === 'labelCheck') {
      const perm = currentUserPermissions?.labelCheck;
      if (perm === 'none') return false;
      if (type === 'write') return perm === 'write' || perm === undefined;
      return true;
    }
    if (!currentUserPermissions) return false;
    const perm = currentUserPermissions[module];
    if (perm === 'none') return false;
    if (type === 'write') return perm === 'write';
    return true; // read or write
  };

  const getRecipeUserDisplay = (recipe: Recipe) => {
    // Try to find the user in the loaded users list first
    const foundUser = users.find(u => u.uid === recipe.userId || u.id === recipe.userId);
    if (foundUser) {
      return {
        displayName: foundUser.displayName || 'משתמש',
        email: foundUser.email
      };
    }
    
    // Fallback to fields on the recipe if present
    if (recipe.creatorName || recipe.creatorEmail) {
      return {
        displayName: recipe.creatorName || 'משתמש',
        email: recipe.creatorEmail || ''
      };
    }
    
    // Fallback to logged in user if it's their own recipe
    if (user && recipe.userId === user.uid) {
      return {
        displayName: user.displayName || currentUserProfile?.displayName || 'אני',
        email: user.email || ''
      };
    }
    
    return {
      displayName: 'משתמש מערכת',
      email: ''
    };
  };

  const getRecipeStickers = (recipe: Recipe) => {
    const stickers: { type: 'red' | 'green'; name: string; key: string }[] = [];
    if (!recipe.totalWeight || recipe.totalWeight <= 0) return stickers;

    const totalWeight = recipe.totalWeight;
    const nutrients = recipe.nutrientsSummary || {};
    const sodiumVal = ((nutrients['sodium_mg'] || 0) * 100) / totalWeight;
    const sugarVal = ((nutrients['sugars_g'] || 0) * 100) / totalWeight;
    const satFatVal = ((nutrients['saturated_fat_g'] || 0) * 100) / totalWeight;

    // Check liquid status
    const isLiquid = recipe.labelConfig?.calorieCalculationMethod === 'formulated' || false;
    const threshSodium = isLiquid ? 100 : 400;
    const threshSugars = isLiquid ? 5 : 13.5;
    const threshSatFat = isLiquid ? 3 : 5;

    const hasHighSodium = sodiumVal >= threshSodium;
    const hasHighSugar = sugarVal >= threshSugars;
    const hasHighSatFat = satFatVal >= threshSatFat;

    if (hasHighSodium) {
      stickers.push({ type: 'red', name: 'נתרן גבוה', key: 'sodium' });
    }
    if (hasHighSugar) {
      stickers.push({ type: 'red', name: 'סוכר גבוה', key: 'sugar' });
    }
    if (hasHighSatFat) {
      stickers.push({ type: 'red', name: 'שומן רווי גבוה', key: 'satFat' });
    }

    // Green stamp
    const hasAnyRed = hasHighSodium || hasHighSugar || hasHighSatFat;
    const explicitlyGreen = (recipe.labelConfig as any)?.fopGreenSelected || false;
    const naturallyGreen = !hasAnyRed && sodiumVal <= 120 && sugarVal <= 5 && satFatVal <= 1.5;

    if (explicitlyGreen || naturallyGreen) {
      stickers.push({ type: 'green', name: 'סימון ירוק', key: 'green' });
    }

    return stickers;
  };

  const getFoodUserDisplay = (food: Food) => {
    // Try to find the user in the loaded users list first
    const foundUser = users.find(u => u.uid === food.userId || u.id === food.userId);
    if (foundUser) {
      return {
        displayName: foundUser.displayName || 'משתמש',
        email: foundUser.email
      };
    }
    
    // Fallback to logged in user if it's their own food
    if (user && food.userId === user.uid) {
      return {
        displayName: user.displayName || currentUserProfile?.displayName || 'אני',
        email: user.email || ''
      };
    }
    
    return {
      displayName: 'מערכת (גלובלי)',
      email: ''
    };
  };

  const normalizeFoodSourceName = (src?: string | null): string => {
    const trimmed = (src || '').trim();
    if (
      trimmed === 'שקד(מישי בוטיק שוקולד אלכסנדר)' ||
      trimmed === 'שקד (מישי בוטיק שוקולד אלכסנדר)'
    ) {
      return 'מישי בוטיק שוקולד אלכסנדר';
    }
    return src || '';
  };
  const migratedFoodSourcesRef = useRef<Set<string>>(new Set());

  const [isAuthReady, setIsAuthReady] = useState(false);
  const [foods, setFoods] = useState<Food[]>(() => {
    const cached = safeLocalStorageGetJSON<Food[]>('cached_foods', []);
    if (cached && cached.length > 0) {
      return cached.map(f => ({ ...f, source: normalizeFoodSourceName(f.source) as any }));
    }
    return DEFAULT_FOODS;
  });
  const [rawFoods, setRawFoods] = useState<Food[]>(() => {
    const cached = safeLocalStorageGetJSON<Food[]>('cached_foods', []);
    if (cached && cached.length > 0) {
      return cached.map(f => ({ ...f, source: normalizeFoodSourceName(f.source) as any }));
    }
    return DEFAULT_FOODS;
  });
  const [users, setUsers] = useState<any[]>([]);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');
  const [selectedSearchFoodId, setSelectedSearchFoodId] = useState<string | null>(null);
  const [subIngredientSearch, setSubIngredientSearch] = useState('');
  const [translatedSearchTerm, setTranslatedSearchTerm] = useState('');
  const [translationError, setTranslationError] = useState<string | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);
  // הגדרות גובה חלון תוצאות חיפוש: ברירת מחדל בינוני, מינימום רגיל (לא ניתן להקטין יותר מרגיל), מקסימום עד גודל מרבי
  const DEFAULT_FOOD_SEARCH_HEIGHT = 520;
  const MIN_FOOD_SEARCH_HEIGHT = 350;
  const [foodSearchMaxHeight, setFoodSearchMaxHeight] = useState<number>(DEFAULT_FOOD_SEARCH_HEIGHT);
  const isDraggingFoodSearchResize = useRef<boolean>(false);
  const startFoodDragY = useRef<number>(0);
  const startFoodDragHeight = useRef<number>(DEFAULT_FOOD_SEARCH_HEIGHT);

  const handleStartResizeFoodSearch = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
    isDraggingFoodSearchResize.current = true;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    startFoodDragY.current = clientY;
    startFoodDragHeight.current = foodSearchMaxHeight;

    const onMouseMove = (moveEvent: MouseEvent | TouchEvent) => {
      if (!isDraggingFoodSearchResize.current) return;
      const currentY = 'touches' in moveEvent ? moveEvent.touches[0].clientY : moveEvent.clientY;
      const deltaY = currentY - startFoodDragY.current;
      const maxAllowedHeight = Math.max(820, Math.floor(window.innerHeight * 0.88));
      const newHeight = Math.max(MIN_FOOD_SEARCH_HEIGHT, Math.min(maxAllowedHeight, startFoodDragHeight.current + deltaY));
      setFoodSearchMaxHeight(newHeight);
    };

    const onMouseUp = () => {
      isDraggingFoodSearchResize.current = false;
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
  const [isTranslating, setIsTranslating] = useState(false);
  const translationCache = useRef<Record<string, string>>({});
  const [selectedCategory, setSelectedCategory] = useState('הכל');
  const [sourceFilter, setSourceFilter] = useState<string>('all');

  useEffect(() => {
    if (!searchTerm.trim()) {
      setDebouncedSearchTerm('');
      return;
    }
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
    }, 150);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const availableCustomSources = React.useMemo(() => {
    const standardSources = new Set(['USDA', 'ISR', 'IL', 'USER', 'RECIPE', 'ALL', '']);
    const customSet = new Set<string>();
    foods.forEach(f => {
      const src = (f.source || '').trim();
      if (src && !standardSources.has(src.toUpperCase())) {
        customSet.add(src);
      }
    });
    return Array.from(customSet).sort((a, b) => a.localeCompare(b, 'he'));
  }, [foods]);

  const availableCategories = React.useMemo(() => {
    const cats = new Set(foods.map(f => f.category).filter(Boolean));
    const uniqueHebrew = new Map<string, string>(); // Hebrew -> English (one of them)
    cats.forEach(cat => {
      const he = getCategoryHebrew(cat as string);
      if (!uniqueHebrew.has(he)) {
        uniqueHebrew.set(he, cat as string);
      }
    });
    return Array.from(uniqueHebrew.entries())
      .map(([he, en]) => ({ he, en }))
      .sort((a, b) => a.he.localeCompare(b.he, 'he'));
  }, [foods]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showRecipeDocumentImporter, setShowRecipeDocumentImporter] = useState(false);
  const [initialFormData, setInitialFormData] = useState<any>(null);
  const [showFoodExitConfirm, setShowFoodExitConfirm] = useState(false);
  const [isBulkImportOpen, setIsBulkImportOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [isProcessingBulk, setIsProcessingBulk] = useState(false);
  const [bulkProgress, setBulkProgress] = useState({ current: 0, total: 0 });
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [bulkSuccess, setBulkSuccess] = useState<number | null>(null);
  const [showJsonTemplate, setShowJsonTemplate] = useState(false);
  const [isXmlImportOpen, setIsXmlImportOpen] = useState(false);
  const [xmlSourceName, setXmlSourceName] = useState('');
  const [xmlContent, setXmlContent] = useState('');
  const [isProcessingXml, setIsProcessingXml] = useState(false);
  const [xmlProgress, setXmlProgress] = useState({ current: 0, total: 0 });
  const [xmlError, setXmlError] = useState<string | null>(null);
  const [xmlSuccess, setXmlSuccess] = useState<number | null>(null);
  const [xmlImportedPreview, setXmlImportedPreview] = useState<Array<{
    id: string;
    nameHe: string;
    nutrientCount: number;
    sampleNutrients?: Array<{ nameHe: string; value: number; unitHe: string }>;
  }>>([]);
  const xmlFileInputRef = useRef<HTMLInputElement | null>(null);
  const [editingFood, setEditingFood] = useState<Food | null>(null);
  const [lastAddedFood, setLastAddedFood] = useState<Food | null>(null);
  const [builtRecipesHistory, setBuiltRecipesHistory] = useState<Recipe[]>([]);
  const [isEditMode, setIsEditMode] = useState(false);
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    const cached = safeLocalStorageGet('cached_foods');
    return !cached;
  });
  const [toast, _setToast] = useState<{ message: string, type: 'success' | 'error' | 'info' | 'warning' } | null>(null);
  const setToast = (val: { message: string, type: 'success' | 'error' | 'info' | 'warning' } | null) => {
    _setToast(val);
    if (val && val.message) {
      showNotification(val.message, val.type as any);
    }
  };
  const unlockFoodOnSaveRef = useRef<boolean>(false);
  const [foodToDelete, setFoodToDelete] = useState<Food | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [dashboardActivityGroupFilter, setDashboardActivityGroupFilter] = useState<string>('all');
  const [dashboardActivityScope, setDashboardActivityScope] = useState<'my' | 'all'>('my');
  const [dashboardActivityFilter, setDashboardActivityFilter] = useState<'all' | 'locked' | 'recipes' | 'foods'>('all');
  const [selectedActivityUnlockKeys, setSelectedActivityUnlockKeys] = useState<string[]>([]);
  const [isBulkUnlocking, setIsBulkUnlocking] = useState(false);
  const [maintenanceTab, setMaintenanceTab] = useState<'cooking_factors' | 'food_additives' | 'allergens' | 'food_categories' | 'declarations' | 'font_standards' | 'minimal_marking' | 'regulatory_rules'>('cooking_factors');
  const [maintenanceGroupFilter, setMaintenanceGroupFilter] = useState<string>('all');
  const [groupMaintenanceItems, setGroupMaintenanceItems] = useState<GroupMaintenanceRecord[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>(() => {
    const cached = safeLocalStorageGetJSON<Recipe[]>('cached_recipes', []);
    if (cached && cached.length > 0) return cached;
    return DEFAULT_RECIPES;
  });
  const [rawRecipes, setRawRecipes] = useState<Recipe[]>(() => {
    const cached = safeLocalStorageGetJSON<Recipe[]>('cached_recipes', []);
    if (cached && cached.length > 0) return cached;
    return DEFAULT_RECIPES;
  });
  const [systemCookingFactors, setSystemCookingFactors] = useState<CookingFactor[]>(() => 
    safeLocalStorageGetJSON('cached_cooking_factors', DEFAULT_COOKING_FACTORS)
  );
  const [systemFoodAdditives, setSystemFoodAdditives] = useState<FoodAdditive[]>(() => 
    safeLocalStorageGetJSON('cached_food_additives', DEFAULT_FOOD_ADDITIVES)
  );
  const [systemFoodCategories, setSystemFoodCategories] = useState<FoodCategory[]>(() => 
    safeLocalStorageGetJSON('cached_food_categories', DEFAULT_FOOD_CATEGORIES)
  );
  const [systemAdditiveLimits, setSystemAdditiveLimits] = useState<AdditiveLimit[]>(() => 
    safeLocalStorageGetJSON('cached_additive_limits', DEFAULT_ADDITIVE_LIMITS)
  );
  const [systemAllergens, setSystemAllergens] = useState<AllergenMaster[]>(() => 
    safeLocalStorageGetJSON('cached_allergens_master', DEFAULT_ALLERGENS)
  );
  const [systemAllergenKeywords, setSystemAllergenKeywords] = useState<AllergenKeyword[]>(() => 
    safeLocalStorageGetJSON('cached_allergen_keywords', DEFAULT_ALLERGEN_KEYWORDS)
  );
  const [systemDeclarations, setSystemDeclarations] = useState<Declaration[]>(() => 
    safeLocalStorageGetJSON('cached_declarations', DEFAULT_DECLARATIONS_LIST)
  );

  // Merge baseline system maintenance items with strictly group-scoped additions & overrides
  const maintenanceMergeOptions = useMemo(() => ({
    isSuperAdmin,
    selectedGroupFilter: isSuperAdmin ? maintenanceGroupFilter : (currentUserProfile?.group || 'יזמים'),
    userGroup: currentUserProfile?.group || 'יזמים',
    userGroupId: currentUserProfile?.groupId || 'group-entrepreneurs'
  }), [isSuperAdmin, maintenanceGroupFilter, currentUserProfile?.group, currentUserProfile?.groupId]);

  const cookingFactors = useMemo(
    () => mergeMaintenanceItems(systemCookingFactors, groupMaintenanceItems, 'cooking_factors', maintenanceMergeOptions),
    [systemCookingFactors, groupMaintenanceItems, maintenanceMergeOptions]
  );
  const foodAdditives = useMemo(
    () => mergeMaintenanceItems(systemFoodAdditives, groupMaintenanceItems, 'food_additives', maintenanceMergeOptions),
    [systemFoodAdditives, groupMaintenanceItems, maintenanceMergeOptions]
  );
  const foodCategories = useMemo(
    () => mergeMaintenanceItems(systemFoodCategories, groupMaintenanceItems, 'food_categories', maintenanceMergeOptions),
    [systemFoodCategories, groupMaintenanceItems, maintenanceMergeOptions]
  );
  const additiveLimits = useMemo(
    () => mergeMaintenanceItems(systemAdditiveLimits, groupMaintenanceItems, 'additive_limits', maintenanceMergeOptions),
    [systemAdditiveLimits, groupMaintenanceItems, maintenanceMergeOptions]
  );
  const allergens = useMemo(
    () => mergeMaintenanceItems(systemAllergens, groupMaintenanceItems, 'allergens_master', maintenanceMergeOptions),
    [systemAllergens, groupMaintenanceItems, maintenanceMergeOptions]
  );
  const allergenKeywords = useMemo(
    () => mergeMaintenanceItems(systemAllergenKeywords, groupMaintenanceItems, 'allergen_keywords', maintenanceMergeOptions),
    [systemAllergenKeywords, groupMaintenanceItems, maintenanceMergeOptions]
  );
  const declarations = useMemo(
    () => mergeMaintenanceItems(systemDeclarations, groupMaintenanceItems, 'declarations', maintenanceMergeOptions),
    [systemDeclarations, groupMaintenanceItems, maintenanceMergeOptions]
  );

  const processUnmatchedAllergens = async (unmatchedList: string[]): Promise<string[]> => {
    if (!unmatchedList || unmatchedList.length === 0) return [];
    const ids: string[] = [];
    
    // Match against existing system + group allergens
    const updatedAllergensList = [...allergens];
    const effectiveCtx: MaintenanceGroupContext = {
      isSuperAdmin,
      userGroup: currentUserProfile?.group || 'יזמים',
      userGroupId: currentUserProfile?.groupId || 'group-entrepreneurs',
      selectedGroupFilter: isSuperAdmin ? maintenanceGroupFilter : (currentUserProfile?.group || 'יזמים')
    };
    
    for (const nameHe of unmatchedList) {
      const trimmed = nameHe.trim();
      if (!trimmed) continue;
      
      // Look for a case-insensitive, robust match in existing allergens
      const existing = updatedAllergensList.find(a => {
        const normalizedAHe = a.name_he.toLowerCase().replace(/[^a-z0-9א-ת]/g, '');
        const normalizedTrimmed = trimmed.toLowerCase().replace(/[^a-z0-9א-ת]/g, '');
        const matchHe = normalizedAHe === normalizedTrimmed;
        
        const normalizedAEn = a.name_en ? a.name_en.toLowerCase().replace(/[^a-z0-9א-ת]/g, '') : '';
        const matchEn = a.name_en && normalizedAEn === normalizedTrimmed;
        
        return matchHe || matchEn;
      });
      
      if (existing) {
        if (existing.id) {
          ids.push(existing.id);
        }
      } else {
        // Create custom allergen (writes to group_maintenance for group users, or system for SuperAdmin in system/all mode)
        const newAllergenPayload = {
          name_he: trimmed,
          name_en: trimmed,
          eu_ref_code: 'Custom',
          is_active: true,
          source: 'COMPONENT'
        };
        
        try {
          const savedDocId = await saveMaintenanceRecord('allergens_master', newAllergenPayload, null, effectiveCtx);
          const resolvedId =
            isSuperAdmin && (maintenanceGroupFilter === 'all' || maintenanceGroupFilter === 'system')
              ? savedDocId
              : `gm_${savedDocId}`;
          updatedAllergensList.push({ id: resolvedId, ...newAllergenPayload });
          ids.push(resolvedId);
        } catch (err) {
          console.error("Failed to save custom allergen from spec:", err);
        }
      }
    }
    
    return ids;
  };
  const expandedAllergens = React.useMemo(() => {
    const result: AllergenMaster[] = [];
    const seen = new Set<string>();
    allergens.forEach(a => {
      if (!a.id) return;
      if (seen.has(a.id)) return;
      seen.add(a.id);

      if (a.id === '1') {
        const sub1 = [
          { id: '1_wheat', name_he: 'חיטה (גלוטן)', name_en: 'Wheat (gluten)', eu_ref_code: 'Annex II 1a', is_active: true },
          { id: '1_spelt', name_he: 'כוסמין (גלוטן)', name_en: 'Spelt (gluten)', eu_ref_code: 'Annex II 1b', is_active: true },
          { id: '1_kamut', name_he: 'קמוט (גלוטן)', name_en: 'Kamut (gluten)', eu_ref_code: 'Annex II 1c', is_active: true },
          { id: '1_rye', name_he: 'שיפון (גלוטן)', name_en: 'Rye (gluten)', eu_ref_code: 'Annex II 1d', is_active: true },
          { id: '1_barley', name_he: 'שעורה (גלוטן)', name_en: 'Barley (gluten)', eu_ref_code: 'Annex II 1e', is_active: true },
          { id: '1_oats', name_he: 'שיבולת שועל (גלוטן)', name_en: 'Oats (gluten)', eu_ref_code: 'Annex II 1f', is_active: true }
        ];
        sub1.forEach(sub => {
          if (!seen.has(sub.id)) {
            seen.add(sub.id);
            result.push(sub);
          }
        });
      } else if (a.id === '8') {
        const sub8 = [
          { id: '8_almond', name_he: 'שקד', name_en: 'Almond', eu_ref_code: 'Annex II 8a', is_active: true },
          { id: '8_hazelnut', name_he: 'אגוז לוז', name_en: 'Hazelnut', eu_ref_code: 'Annex II 8b', is_active: true },
          { id: '8_walnut', name_he: 'אגוז מלך', name_en: 'Walnut', eu_ref_code: 'Annex II 8c', is_active: true },
          { id: '8_cashew', name_he: 'אגוז קשיו', name_en: 'Cashew', eu_ref_code: 'Annex II 8d', is_active: true },
          { id: '8_pecan', name_he: 'אגוז פקאן', name_en: 'Pecan', eu_ref_code: 'Annex II 8e', is_active: true },
          { id: '8_brazil', name_he: 'אגוז ברזיל', name_en: 'Brazil nut', eu_ref_code: 'Annex II 8f', is_active: true },
          { id: '8_pistachio', name_he: 'פיסטוק', name_en: 'Pistachio', eu_ref_code: 'Annex II 8g', is_active: true },
          { id: '8_macadamia', name_he: 'אגוז מקדמיה', name_en: 'Macadamia', eu_ref_code: 'Annex II 8h', is_active: true }
        ];
        sub8.forEach(sub => {
          if (!seen.has(sub.id)) {
            seen.add(sub.id);
            result.push(sub);
          }
        });
      } else {
        result.push(a);
      }
    });
    return result;
  }, [allergens]);
  const [isSeeding, setIsSeeding] = useState(false);
  const [newCustomAllergenHe, setNewCustomAllergenHe] = useState('');
  const [newCustomAllergenEn, setNewCustomAllergenEn] = useState('');
  const [customAllergenError, setCustomAllergenError] = useState('');
  const [customAllergenSuccess, setCustomAllergenSuccess] = useState('');
  const getSubscriptionState = (profile: any) => {
    if (!profile) return { isExpired: false, daysRemaining: null, totalDays: null };
    if (!profile.subscriptionDuration) return { isExpired: false, daysRemaining: null, totalDays: null };
    if (!profile.createdAt) return { isExpired: false, daysRemaining: profile.subscriptionDuration, totalDays: profile.subscriptionDuration };

    const createdTime = profile.createdAt.seconds 
      ? profile.createdAt.seconds * 1000 
      : (profile.createdAt.toDate ? profile.createdAt.toDate().getTime() : new Date(profile.createdAt).getTime());

    const expiryTime = createdTime + (profile.subscriptionDuration * 24 * 60 * 60 * 1000);
    const now = Date.now();
    const diffTime = expiryTime - now;
    const daysRemaining = Math.max(0, Math.ceil(diffTime / (24 * 60 * 60 * 1000)));
    const isExpired = diffTime <= 0;

    return { isExpired, daysRemaining, totalDays: profile.subscriptionDuration };
  };

  const handleAiAnalysisRun = async (): Promise<boolean> => {
    if (!user) return false;
    if (isAdmin) return true; // Admin bypasses limits
    
    // 1. Subscription duration / expiry check
    const sub = getSubscriptionState(currentUserProfile);
    if (sub.isExpired) {
      notify.error('פג תוקפו של המנוי שלך. לא ניתן לבצע פעולות AI. אנא פנה למנהל המערכת לחידוש המנוי.');
      return false;
    }

    // 2. Limit check
    if (currentUserProfile && currentUserProfile.aiAnalysisLimit !== null && currentUserProfile.aiAnalysisLimit !== undefined) {
      const allowedLimit = currentUserProfile.aiAnalysisLimit;
      const currentCount = currentUserProfile.aiAnalysisCount || 0;
      if (currentCount >= allowedLimit) {
        notify.warning(`הגעת למגבלת השימוש בבינה מלאכותית (${allowedLimit} ניתוחים). פנה למנהל לשדרוג חבילה.`);
        return false;
      }
    }

    // 3. Allowed: Increment in Firestore
    try {
      const userRef = doc(db, 'users', user.uid);
      await updateDoc(userRef, {
        aiAnalysisCount: increment(1)
      });
      return true;
    } catch (e) {
      console.error("Failed to increment aiAnalysisCount in Firestore:", e);
      if (currentUserProfile) {
        setCurrentUserProfile({
          ...currentUserProfile,
          aiAnalysisCount: (currentUserProfile.aiAnalysisCount || 0) + 1
        });
      }
      return true;
    }
  };

  const [activeRecipeEditors, setActiveRecipeEditors] = useState<{ id: string; initialRecipe: Recipe | null; returnToFoodModalFood?: Food | null; returnTab?: AppTab }[]>([]);
  const [lastRecipeId, setLastRecipeId] = useState<string | null>(null);

  useEffect(() => {
    if (activeTab === 'recipes' && lastRecipeId) {
      const timer = setTimeout(() => {
        const el = document.getElementById(`recipe-card-${lastRecipeId}`) || document.getElementById(`recipe-row-${lastRecipeId}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [activeTab, lastRecipeId]);

  const isSameUserGroup = (itemGroup?: string | null, itemGroupId?: string | null, itemUserId?: string | null, itemCreatorEmail?: string | null): boolean => {
    const userGrp = (currentUserProfile?.group || 'יזמים').trim();
    const userGrpId = currentUserProfile?.groupId || 'group-entrepreneurs';

    const itemGrp = (itemGroup || 'יזמים').trim();
    const itemGrpId = itemGroupId || 'group-entrepreneurs';

    // Direct match of group id or name
    if (itemGrpId === userGrpId || itemGrp === userGrp) return true;

    // Default group equivalence
    const isUserDefault = userGrp === 'יזמים' || userGrpId === 'group-entrepreneurs';
    const isItemDefault = itemGrp === 'יזמים' || itemGrpId === 'group-entrepreneurs' || !itemGroup;
    if (isUserDefault && isItemDefault) return true;

    // Check if item creator belongs to the user's group
    const creator = users.find(u => 
      (itemUserId && (u.uid === itemUserId || u.id === itemUserId)) || 
      (itemCreatorEmail && u.email?.toLowerCase() === itemCreatorEmail.toLowerCase()) ||
      (!itemUserId && !itemCreatorEmail && u.email?.toLowerCase() === '061albert@gmail.com')
    );
    if (creator) {
      const cGrp = (creator.group || 'יזמים').trim();
      const cGrpId = creator.groupId || 'group-entrepreneurs';
      if (cGrpId === userGrpId || cGrp === userGrp) return true;
      if (isUserDefault && (cGrp === 'יזמים' || cGrpId === 'group-entrepreneurs' || !creator.group)) return true;
    }

    return false;
  };

  const canEditRecipe = (recipe?: Recipe | null): boolean => {
    if (!recipe) return true;
    if (!user) return false;
    // Check lock status: if locked by another user and not admin, cannot edit
    if (recipe.isLocked && recipe.lockedByUid && recipe.lockedByUid !== user.uid) {
      if (!isAdmin) return false;
    }
    if (isAdmin) return true;
    if (recipe.userId === user.uid || (recipe.creatorEmail && recipe.creatorEmail.toLowerCase() === user.email?.toLowerCase())) return true;
    if (recipe.distributedTo?.includes(user.uid) || recipe.sharedWith?.includes(user.uid)) return true;
    if (isSameUserGroup(recipe.group, recipe.groupId, recipe.userId, recipe.creatorEmail)) return true;
    return false;
  };

  const canEditFood = (food?: Food | null): boolean => {
    if (!food) return true;
    if (food.source !== 'USER' && !food.userId) return false;
    if (!user) return false;
    // Check lock status: if locked by another user and not admin, cannot edit
    if (food.isLocked && food.lockedByUid && food.lockedByUid !== user.uid) {
      if (!isAdmin) return false;
    }
    if (isAdmin) return true;
    if (food.userId === user.uid || (food.creatorEmail && food.creatorEmail.toLowerCase() === user.email?.toLowerCase())) return true;
    if (food.distributedTo?.includes(user.uid) || food.sharedWith?.includes(user.uid)) return true;
    if (isSameUserGroup(food.group, food.groupId, food.userId, food.creatorEmail)) return true;
    return false;
  };

  const handleToggleLock = async (type: 'recipe' | 'food', item: Recipe | Food) => {
    if (!user) {
      setToast({ message: 'יש להתחבר למערכת כדי לנעול פריט', type: 'error' });
      setTimeout(() => setToast(null), 3000);
      return;
    }
    const itemId = item.id;
    if (!itemId) return;

    const isCurrentlyLocked = !!item.isLocked;
    const isLockedByMe = item.lockedByUid === user.uid;
    const isOwner = (item as any).userId === user.uid;

    if (isCurrentlyLocked && !isLockedByMe && !isAdmin && !isOwner) {
      setToast({ 
        message: `הפריט נעול כעת לעריכה ע״י ${item.lockedByName || item.lockedByEmail || 'משתמש אחר'}`, 
        type: 'error' 
      });
      setTimeout(() => setToast(null), 3500);
      return;
    }

    try {
      const collectionName = type === 'recipe' ? 'recipes' : 'foods';
      const docRef = doc(db, collectionName, itemId);

      if (isCurrentlyLocked) {
        // Unlocking
        const updates: any = {
          isLocked: false,
          lockedByUid: null,
          lockedByName: null,
          lockedByEmail: null,
          lockedAt: null
        };
        await updateDoc(docRef, updates);

        if (type === 'recipe') {
          setRecipes(prev => prev.map(r => r.id === itemId ? { ...r, ...updates } : r));
          setActiveRecipeEditors(prev => prev.map(e => {
            if (e.initialRecipe?.id === itemId) {
              return { ...e, initialRecipe: { ...e.initialRecipe, ...updates } };
            }
            return e;
          }));
        } else {
          setFoods(prev => {
            const updated = prev.map(f => f.id === itemId ? { ...f, ...updates } : f);
            safeLocalStorageSetJSON('cached_foods', updated);
            return updated;
          });
          if (editingFood?.id === itemId) {
            setEditingFood(prev => prev ? { ...prev, ...updates } : null);
          }
        }

        setToast({ 
          message: isAdmin && !isLockedByMe 
            ? 'נעילת הפריט שוחררה בהצלחה על ידי המנהל' 
            : (isOwner && !isLockedByMe ? 'נעילת הפריט שוחררה על ידי בעל הפריט' : 'נעילת הפריט שוחררה בהצלחה'), 
          type: 'success' 
        });
      } else {
        // Locking
        const lockData: any = {
          isLocked: true,
          lockedByUid: user.uid,
          lockedByName: user.displayName || user.email || 'משתמש',
          lockedByEmail: user.email || '',
          lockedAt: new Date().toISOString()
        };
        await updateDoc(docRef, lockData);

        if (type === 'recipe') {
          setRecipes(prev => prev.map(r => r.id === itemId ? { ...r, ...lockData } : r));
          setActiveRecipeEditors(prev => prev.map(e => {
            if (e.initialRecipe?.id === itemId) {
              return { ...e, initialRecipe: { ...e.initialRecipe, ...lockData } };
            }
            return e;
          }));
        } else {
          setFoods(prev => prev.map(f => f.id === itemId ? { ...f, ...lockData } : f));
          if (editingFood?.id === itemId) {
            setEditingFood(prev => prev ? { ...prev, ...lockData } : null);
          }
        }

        setToast({ 
          message: 'הפריט ננעל בהצלחה לעריכה בלעדית שלך', 
          type: 'success' 
        });
      }
      setTimeout(() => setToast(null), 3000);
    } catch (error) {
      console.error('Error toggling lock:', error);
      setToast({ message: 'שגיאה בעדכון מצב נעילת הפריט', type: 'error' });
      setTimeout(() => setToast(null), 3000);
    }
  };

  const handleLockItem = async (type: 'recipe' | 'food', item: Recipe | Food, silent: boolean = false) => {
    if (!user || !item.id || item.isLocked) return;
    const lockData = {
      isLocked: true,
      lockedByUid: user.uid,
      lockedByName: user.displayName || user.email || 'משתמש',
      lockedByEmail: user.email || '',
      lockedAt: new Date().toISOString()
    };
    try {
      const collectionName = type === 'recipe' ? 'recipes' : 'foods';
      await updateDoc(doc(db, collectionName, item.id), lockData);
      if (type === 'recipe') {
        setRecipes(prev => prev.map(r => r.id === item.id ? { ...r, ...lockData } : r));
        setActiveRecipeEditors(prev => prev.map(e => {
          if (e.initialRecipe?.id === item.id) {
            return { ...e, initialRecipe: { ...e.initialRecipe, ...lockData } };
          }
          return e;
        }));
      } else {
        setFoods(prev => prev.map(f => f.id === item.id ? { ...f, ...lockData } : f));
        if (editingFood?.id === item.id) {
          setEditingFood(prev => prev ? { ...prev, ...lockData } : null);
        }
      }
      if (!silent) {
        setToast({ message: `${type === 'recipe' ? 'המתכון' : 'הרכיב'} ננעל בהצלחה לעריכה בלעדית`, type: 'success' });
        setTimeout(() => setToast(null), 3000);
      }
    } catch (err) {
      console.error('Failed to auto-lock item:', err);
    }
  };

  const handleUnlockRecipeAndIngredients = async (recipe: Recipe, ingredientFoodIds: string[] = []) => {
    if (!user) return;
    const unlockUpdates = {
      isLocked: false,
      lockedByUid: null,
      lockedByName: null,
      lockedByEmail: null,
      lockedAt: null
    };

    try {
      const batch = writeBatch(db);
      let count = 0;

      const existingInRecipeState = recipes.find(r => r.id === recipe.id);
      const isLockedByMe = recipe.lockedByUid === user.uid || existingInRecipeState?.lockedByUid === user.uid;
      const isMyRecipe = recipe.userId === user.uid || existingInRecipeState?.userId === user.uid;

      if (recipe.id && (isLockedByMe || isAdmin || isMyRecipe)) {
        batch.update(doc(db, 'recipes', recipe.id), unlockUpdates);
        count++;
      }

      const ingIdsToUnlock = ingredientFoodIds.filter(Boolean);
      const lockedUserFoods = foods.filter(f => 
        ingIdsToUnlock.includes(f.id) && 
        f.isLocked && 
        (f.lockedByUid === user.uid || isAdmin || f.userId === user.uid)
      );

      for (const f of lockedUserFoods) {
        batch.update(doc(db, 'foods', f.id), unlockUpdates);
        count++;
      }

      if (count > 0) {
        await batch.commit();
      }

      if (recipe.id) {
        setRecipes(prev => prev.map(r => r.id === recipe.id ? { ...r, ...unlockUpdates } : r));
        setActiveRecipeEditors(prev => prev.map(e => {
          if (e.initialRecipe?.id === recipe.id) {
            return { ...e, initialRecipe: { ...e.initialRecipe, ...unlockUpdates } };
          }
          return e;
        }));
      }

      if (lockedUserFoods.length > 0) {
        const foodIdsSet = new Set(lockedUserFoods.map(f => f.id));
        setFoods(prev => prev.map(f => foodIdsSet.has(f.id) ? { ...f, ...unlockUpdates } : f));
      }

      setToast({ 
        message: `נעילת המתכון ו-${lockedUserFoods.length} רכיבים שוחררה בהצלחה. כעת שאר המשתמשים יכולים לערוך.`, 
        type: 'success' 
      });
      setTimeout(() => setToast(null), 3500);
    } catch (err) {
      console.error('Error unlocking recipe and ingredients:', err);
      setToast({ message: 'שגיאה בשחרור נעילת המתכון והרכיבים', type: 'error' });
      setTimeout(() => setToast(null), 3000);
    }
  };

  const handleUnlockAllMyItems = async (type: 'all' | 'recipes' | 'foods' = 'all') => {
    if (!user) return;
    const unlockUpdates = {
      isLocked: false,
      lockedByUid: null,
      lockedByName: null,
      lockedByEmail: null,
      lockedAt: null
    };

    try {
      const batch = writeBatch(db);
      let count = 0;
      const recipesToUnlock = (type === 'all' || type === 'recipes') 
        ? recipes.filter(r => r.isLocked && (r.lockedByUid === user.uid || (isAdmin && r.lockedByUid))) 
        : [];
      const foodsToUnlock = (type === 'all' || type === 'foods') 
        ? foods.filter(f => f.isLocked && (f.lockedByUid === user.uid || (isAdmin && f.lockedByUid))) 
        : [];

      for (const r of recipesToUnlock) {
        batch.update(doc(db, 'recipes', r.id), unlockUpdates);
        count++;
      }
      for (const f of foodsToUnlock) {
        batch.update(doc(db, 'foods', f.id), unlockUpdates);
        count++;
      }

      if (count === 0) {
        setToast({ message: 'אין כעת פריטים נעולים לשחרור', type: 'info' });
        setTimeout(() => setToast(null), 3000);
        return;
      }

      await batch.commit();

      if (recipesToUnlock.length > 0) {
        const rIds = new Set(recipesToUnlock.map(r => r.id));
        setRecipes(prev => prev.map(r => rIds.has(r.id) ? { ...r, ...unlockUpdates } : r));
        setActiveRecipeEditors(prev => prev.map(e => {
          if (e.initialRecipe?.id && rIds.has(e.initialRecipe.id)) {
            return { ...e, initialRecipe: { ...e.initialRecipe, ...unlockUpdates } };
          }
          return e;
        }));
      }

      if (foodsToUnlock.length > 0) {
        const fIds = new Set(foodsToUnlock.map(f => f.id));
        setFoods(prev => prev.map(f => fIds.has(f.id) ? { ...f, ...unlockUpdates } : f));
        if (editingFood?.id && fIds.has(editingFood.id)) {
          setEditingFood(prev => prev ? { ...prev, ...unlockUpdates } : null);
        }
      }

      setToast({ 
        message: `כל הנעילות שוחררו בהצלחה (${recipesToUnlock.length} מתכונים, ${foodsToUnlock.length} רכיבים).`, 
        type: 'success' 
      });
      setTimeout(() => setToast(null), 3500);
    } catch (err) {
      console.error('Error unlocking all items:', err);
      setToast({ message: 'שגיאה בשחרור כל הנעילות', type: 'error' });
      setTimeout(() => setToast(null), 3000);
    }
  };

  const handleBulkUnlockActivities = async (keysToUnlock?: string[]) => {
    if (!user) return;
    const targets = keysToUnlock || selectedActivityUnlockKeys;
    if (targets.length === 0) {
      setToast({ message: 'לא נבחרו פריטים לשחרור נעילה', type: 'info' });
      setTimeout(() => setToast(null), 3000);
      return;
    }

    setIsBulkUnlocking(true);
    const unlockUpdates = {
      isLocked: false,
      lockedByUid: null,
      lockedByName: null,
      lockedByEmail: null,
      lockedAt: null
    };

    try {
      const batch = writeBatch(db);
      const recipeIdsToUnlock: string[] = [];
      const foodIdsToUnlock: string[] = [];

      targets.forEach(key => {
        const [type, id] = key.split(':');
        if (type === 'recipe') {
          const r = recipes.find(item => item.id === id);
          if (r && (r.lockedByUid === user.uid || isAdmin)) {
            recipeIdsToUnlock.push(id);
          }
        } else if (type === 'food') {
          const f = foods.find(item => item.id === id);
          if (f && (f.lockedByUid === user.uid || isAdmin)) {
            foodIdsToUnlock.push(id);
          }
        }
      });

      if (recipeIdsToUnlock.length === 0 && foodIdsToUnlock.length === 0) {
        setToast({ message: 'לא נמצאו פריטים שניתן לשחרר את נעילתם מתוך הנבחרים', type: 'info' });
        setTimeout(() => setToast(null), 3000);
        setIsBulkUnlocking(false);
        return;
      }

      for (const id of recipeIdsToUnlock) {
        batch.update(doc(db, 'recipes', id), unlockUpdates);
      }
      for (const id of foodIdsToUnlock) {
        batch.update(doc(db, 'foods', id), unlockUpdates);
      }

      await batch.commit();

      if (recipeIdsToUnlock.length > 0) {
        const rIds = new Set(recipeIdsToUnlock);
        setRecipes(prev => prev.map(r => rIds.has(r.id) ? { ...r, ...unlockUpdates } : r));
        setActiveRecipeEditors(prev => prev.map(e => {
          if (e.initialRecipe?.id && rIds.has(e.initialRecipe.id)) {
            return { ...e, initialRecipe: { ...e.initialRecipe, ...unlockUpdates } };
          }
          return e;
        }));
      }

      if (foodIdsToUnlock.length > 0) {
        const fIds = new Set(foodIdsToUnlock);
        setFoods(prev => prev.map(f => fIds.has(f.id) ? { ...f, ...unlockUpdates } : f));
        if (editingFood?.id && fIds.has(editingFood.id)) {
          setEditingFood(prev => prev ? { ...prev, ...unlockUpdates } : null);
        }
      }

      const totalCount = recipeIdsToUnlock.length + foodIdsToUnlock.length;
      setSelectedActivityUnlockKeys(prev => prev.filter(k => !targets.includes(k)));
      setToast({ 
        message: `נעילת ${totalCount} פריטים שוחררה בהצלחה`, 
        type: 'success' 
      });
      setTimeout(() => setToast(null), 3500);
    } catch (err) {
      console.error('Error in handleBulkUnlockActivities:', err);
      setToast({ message: 'שגיאה בשחרור נעילת הפריטים שנבחרו', type: 'error' });
      setTimeout(() => setToast(null), 3000);
    } finally {
      setIsBulkUnlocking(false);
    }
  };

  const myLockedRecipes = useMemo(() => {
    if (!user) return [];
    return recipes.filter(r => r.isLocked && (r.lockedByUid === user.uid || (isAdmin && r.lockedByUid)));
  }, [recipes, user, isAdmin]);

  const myLockedFoods = useMemo(() => {
    if (!user) return [];
    return foods.filter(f => f.isLocked && (f.lockedByUid === user.uid || (isAdmin && f.lockedByUid)));
  }, [foods, user, isAdmin]);

  const totalLockedByMe = myLockedRecipes.length + myLockedFoods.length;

  const openRecipeEditor = (
    recipe: Recipe | null = null,
    options?: { returnToFoodModalFood?: Food | null; returnTab?: AppTab }
  ) => {
    if (recipe && recipe.id) {
      setLastRecipeId(recipe.id);
    }
    if (!recipe && !isAdmin) {
      // Create new recipe check
      const sub = getSubscriptionState(currentUserProfile);
      if (sub.isExpired) {
        notify.error('פג תוקפו של המנוי שלך. לא ניתן ליצור מתכונים חדשים. אנא פנה למנהל המערכת.');
        return;
      }
      if (currentUserProfile && currentUserProfile.recipeCreationLimit !== null && currentUserProfile.recipeCreationLimit !== undefined) {
        const userRecipesCount = recipes.filter(r => r.userId === user?.uid).length;
        if (userRecipesCount >= currentUserProfile.recipeCreationLimit) {
          notify.warning(`הגעת למגבלת יצירת המתכונים שלך (${currentUserProfile.recipeCreationLimit} מתכונים). אנא פנה למנהל המערכת לשדרוג החבילה.`);
          return;
        }
      }
    }

    // Auto-lock when user works on their recipe or shared editable recipe
    let recipeToOpen = recipe;
    if (recipe && recipe.id && user) {
      if (!recipe.isLocked && canEditRecipe(recipe)) {
        const lockData = {
          isLocked: true,
          lockedByUid: user.uid,
          lockedByName: user.displayName || user.email || 'משתמש',
          lockedByEmail: user.email || '',
          lockedAt: new Date().toISOString()
        };
        recipeToOpen = { ...recipe, ...lockData };

        // Update Firestore in background
        handleLockItem('recipe', recipe, true);

        setToast({ 
          message: 'המתכון ננעל לעריכה שלך. שאר המשתמשים במצב צפייה בלבד.', 
          type: 'success' 
        });
        setTimeout(() => setToast(null), 3500);
      }
    }

    // If recipe is already being edited, focus that editor and update return options if provided
    if (recipeToOpen && recipeToOpen.id) {
      const existing = activeRecipeEditors.find(e => e.initialRecipe?.id === recipeToOpen.id);
      if (existing) {
        const updatedExisting = options
          ? {
              ...existing,
              returnToFoodModalFood: options.returnToFoodModalFood ?? existing.returnToFoodModalFood,
              returnTab: options.returnTab ?? existing.returnTab,
            }
          : existing;
        setActiveRecipeEditors(prev => [...prev.filter(e => e.id !== existing.id), updatedExisting]);
        return;
      }
    }
    setActiveRecipeEditors(prev => [
      ...prev,
      {
        id: `editor-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        initialRecipe: recipeToOpen,
        returnToFoodModalFood: options?.returnToFoodModalFood ?? null,
        returnTab: options?.returnTab,
      }
    ]);
  };

  const closeRecipeEditor = (editorId: string) => {
    const editor = activeRecipeEditors.find(e => e.id === editorId);
    if (editor?.initialRecipe?.id) {
      setLastRecipeId(editor.initialRecipe.id);
    }
    setActiveRecipeEditors(prev => prev.filter(e => e.id !== editorId));
    if (editor?.returnToFoodModalFood) {
      setFoodRecipesModalFood(editor.returnToFoodModalFood);
      setActiveTab(editor.returnTab || 'foods');
    } else if (editor?.returnTab) {
      setActiveTab(editor.returnTab);
    } else {
      setActiveTab('recipes');
    }
  };

  const handleApplyRecipeFromDocument = async (importedData: any) => {
    const cleanRecipeName = (importedData.name || '')
      .replace(/\s*\(?מתכון\s+DUMMY\)?\s*/gi, '')
      .replace(/\s*\(?DUMMY\)?\s*/gi, '')
      .trim() || 'מתכון חדש';

    const importedRecipe: Recipe = {
      name: cleanRecipeName,
      foodName: importedData.foodName || '',
      sku: importedData.sku || 'לא קיים',
      totalWeight: importedData.totalWeight || 100,
      packageNetWeight: importedData.packageNetWeight,
      packageNetWeightUnit: importedData.packageNetWeightUnit || 'g',
      ingredients: importedData.ingredients || [],
      nutrientsSummary: {},
      userId: user?.uid || '',
      containsAllergens: importedData.containsAllergens || [],
      mayContainAllergens: importedData.mayContainAllergens || [],
      allergenExplanations: importedData.allergenExplanations || {},
      declarations: importedData.selectedDeclarations || [],
      status: 'draft',
      kosherType: importedData.kosherType || null,
      kosherCertification: importedData.kosherCertification || '',
      kosherCertifications: importedData.kosherCertification ? [importedData.kosherCertification] : []
    };

    if (importedData.autoSave) {
      try {
        const docRef = await addDoc(collection(db, 'recipes'), cleanFirestoreData({
          ...importedRecipe,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        }));
        importedRecipe.id = docRef.id;
        notify.success('המתכון נשמר בהצלחה כטיוטה ונפתח לעריכה!');
      } catch (saveErr) {
        console.error('Error auto-saving imported recipe:', saveErr);
      }
    }

    openRecipeEditor(importedRecipe);
    setShowRecipeDocumentImporter(false);
  };
  const focusRecipeEditor = (editorId: string) => {
    setActiveRecipeEditors(prev => {
      const existing = prev.find(e => e.id === editorId);
      if (existing) {
        return [...prev.filter(e => e.id !== editorId), existing];
      }
      return prev;
    });
  };
  const [isFoodCreatedFromRecipe, setIsFoodCreatedFromRecipe] = useState(false);
  const [newlyCreatedFoodForRecipe, setNewlyCreatedFoodForRecipe] = useState<Food | null>(null);
  const [recipeToDelete, setRecipeToDelete] = useState<Recipe | null>(null);
  const [userToEditPermissions, setUserToEditPermissions] = useState<SystemUser | null>(null);
  const [selectedUserActivity, setSelectedUserActivity] = useState<SystemUser | null>(null);
  const [userActivityActiveTab, setUserActivityActiveTab] = useState<'recipes' | 'foods'>('recipes');
  const [isAddUserModalOpen, setIsAddUserModalOpen] = useState(false);
  
  // Global User Settings States (Admin Controlled)
  const [globalUserSettings, setGlobalUserSettings] = useState<GlobalUserSettings>(() => {
    const saved = localStorage.getItem('global_user_settings');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse global_user_settings', e);
      }
    }
    return {
      hideQuickLabel: false,
      hideFoodsModuleForUsers: false,
      defaultRecipeLimit: null,
      disableExportForUsers: false,
      requireAdminRecipeApproval: false,
      disableServingScenarioForUsers: false,
      allowStandardNameForUsers: false,
      allowIngredientNutrientOverrides: false,
    };
  });
  const [isGlobalSettingsModalOpen, setIsGlobalSettingsModalOpen] = useState(false);
  const [isSavingGlobalSettings, setIsSavingGlobalSettings] = useState(false);
  const [globalSettingsToast, setGlobalSettingsToast] = useState<string | null>(null);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isSavingFood, setIsSavingFood] = useState(false);
  const [isDeduplicating, setIsDeduplicating] = useState(false);
  const [recipeToShare, setRecipeToShare] = useState<Recipe | null>(null);
  const [foodToShare, setFoodToShare] = useState<Food | null>(null);
  const [shareTargetUserId, setShareTargetUserId] = useState<string>('');
  const [isSharing, setIsSharing] = useState(false);
  const [newUserAuthMethod, setNewUserAuthMethod] = useState<'password' | 'google' | 'both'>('password');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserUsername, setNewUserUsername] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserPasswordConfirm, setNewUserPasswordConfirm] = useState('');
  const [showNewUserPassword, setShowNewUserPassword] = useState(false);
  const [isCreatingUser, setIsCreatingUser] = useState(false);
  const [createdUserCredentialsBanner, setCreatedUserCredentialsBanner] = useState<{
    username: string;
    displayName: string;
    group: string;
    password: string;
    linkedGmail?: string;
  } | null>(null);
  const [newUserName, setNewUserName] = useState('');
  const [newUserGroup, setNewUserGroup] = useState('');
  const [newUserRole, setNewUserRole] = useState<'user' | 'group_admin'>('user');
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [isPasswordLoggingIn, setIsPasswordLoggingIn] = useState(false);
  const [editCurrentPassword, setEditCurrentPassword] = useState('');
  const [editNewPassword, setEditNewPassword] = useState('');
  const [editNewPasswordConfirm, setEditNewPasswordConfirm] = useState('');
  const [isUpdatingUserPassword, setIsUpdatingUserPassword] = useState(false);
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [backupScopeGroup, setBackupScopeGroup] = useState<string>('all');
  const [includeCustomSourceFoodsInBackup, setIncludeCustomSourceFoodsInBackup] = useState(true);
  const [isCreatingCloudBackup, setIsCreatingCloudBackup] = useState(false);
  const [isRestoringBackup, setIsRestoringBackup] = useState(false);
  const [restoreProgress, setRestoreProgress] = useState<{ current: number; total: number }>({ current: 0, total: 0 });
  const [cloudBackups, setCloudBackups] = useState<any[]>([]);
  const [encryptBackupEnabled, setEncryptBackupEnabled] = useState<boolean>(true);
  const [backupEncryptPassword, setBackupEncryptPassword] = useState<string>('');
  const [backupEncryptPasswordConfirm, setBackupEncryptPasswordConfirm] = useState<string>('');
  const [isExportingBackup, setIsExportingBackup] = useState<boolean>(false);
  const [pendingEncryptedBackup, setPendingEncryptedBackup] = useState<{
    fileName: string;
    envelope: EncryptedBackupEnvelope;
  } | null>(null);
  const [backupDecryptPassword, setBackupDecryptPassword] = useState<string>('');
  const [backupDecryptError, setBackupDecryptError] = useState<string | null>(null);
  const [isDecryptingBackup, setIsDecryptingBackup] = useState<boolean>(false);
  const [pendingRestorePayload, setPendingRestorePayload] = useState<{
    fileName?: string;
    createdAt?: string;
    scopeGroup?: string;
    recipes: Recipe[];
    foods: Food[];
  } | null>(null);
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [recipeViewMode, setRecipeViewMode] = useState<'grid' | 'table'>('table');
  const [recipeSearchTerm, setRecipeSearchTerm] = useState('');
  const [recipeSortConfig, setRecipeSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' }>({ key: 'updatedAt', direction: 'desc' });
  const [foodViewMode, setFoodViewMode] = useState<'grid' | 'table'>('table');
  const [foodSortConfig, setFoodSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' }>({ key: 'nameHe', direction: 'asc' });
  const [selectedFoodIds, setSelectedFoodIds] = useState<string[]>([]);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [isImportDropdownOpen, setIsImportDropdownOpen] = useState(false);

  const [foodColWidths, setFoodColWidths] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {
      edit: 52,
      nameHe: 260,
      source: 110,
      actions: 132,
    };
    ALL_NUTRIENTS.forEach(n => {
      const wideIds = ['fiber_g', 'saturated_fat_g', 'trans_fat_g', 'cholesterol_mg', 'sugar_alcohols_g', 'sugar_teaspoons', 'folic_acid_mcg'];
      initial[`nutrient_${n.id}`] = wideIds.includes(n.id) ? 136 : 122;
    });
    return initial;
  });

  const [recipeColWidths, setRecipeColWidths] = useState<Record<string, number>>({
    name: 300,
    user: 210,
    ingredients: 300,
    status: 130,
    createdAt: 130,
    actions: 100,
  });

  const startTableColResize = (
    e: React.MouseEvent,
    tableType: 'foods' | 'recipes',
    colKey: string,
    defaultWidth: number,
    minWidth = 48
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const currentWidths = tableType === 'foods' ? foodColWidths : recipeColWidths;
    const startWidth = currentWidths[colKey] || defaultWidth;

    const onMouseMove = (moveEvent: MouseEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const newWidth = Math.max(minWidth, startWidth - deltaX);
      if (tableType === 'foods') {
        setFoodColWidths(prev => ({ ...prev, [colKey]: newWidth }));
      } else {
        setRecipeColWidths(prev => ({ ...prev, [colKey]: newWidth }));
      }
    };

    const onMouseUp = () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  };

  // Groups Management States
  const [groups, setGroups] = useState<UserGroup[]>(() => {
    const cached = safeLocalStorageGetJSON<UserGroup[]>('cached_groups', []);
    if (cached && cached.length > 0) return cached;
    return [{ id: 'group-entrepreneurs', name: 'יזמים', description: 'קבוצת ברירת מחדל ליזמים ומשתמשים חדשים', isDefault: true }];
  });
  const [selectedGroupFilter, setSelectedGroupFilter] = useState<string>('all');
  const [foodGroupFilter, setFoodGroupFilter] = useState<string>('all');
  const [userManagementGroupFilter, setUserManagementGroupFilter] = useState<string>('all');
  const [userManagementSearchTerm, setUserManagementSearchTerm] = useState<string>('');
  const loadedUserFiltersUidRef = useRef<string | null>(null);
  const isApplyingSavedFiltersRef = useRef<boolean>(false);

  const hasCustomRecipeFilter = useMemo(() => {
    return Boolean(
      recipeSearchTerm.trim() ||
      (isSuperAdmin && selectedGroupFilter !== 'all')
    );
  }, [recipeSearchTerm, isSuperAdmin, selectedGroupFilter]);

  const handleResetFoodFilters = () => {
    setSearchTerm('');
    setDebouncedSearchTerm('');
    setSelectedCategory('הכל');
    setSourceFilter('all');
    setFoodGroupFilter('all');
    setSelectedSearchFoodId(null);
    setShowSuggestions(false);
    setFoodSortConfig({ key: 'nameHe', direction: 'asc' });
  };

  const handleResetRecipeFilters = () => {
    setRecipeSearchTerm('');
    setSelectedGroupFilter('all');
    setRecipeSortConfig({ key: 'updatedAt', direction: 'desc' });
  };

  // Load saved filters per user on login / initialization
  useEffect(() => {
    const uid = user?.uid;
    if (!uid) {
      loadedUserFiltersUidRef.current = null;
      return;
    }
    if (loadedUserFiltersUidRef.current === uid) return;

    const storageKey = `nutricalc_user_filters_${uid}`;
    const saved = safeLocalStorageGetJSON<any>(storageKey, null);
    if (saved) {
      isApplyingSavedFiltersRef.current = true;
      if (saved.foods) {
        if (typeof saved.foods.searchTerm === 'string') {
          setSearchTerm(saved.foods.searchTerm);
          setDebouncedSearchTerm(saved.foods.searchTerm);
        }
        if (typeof saved.foods.sourceFilter === 'string') setSourceFilter(normalizeFoodSourceName(saved.foods.sourceFilter));
        if (typeof saved.foods.selectedCategory === 'string') setSelectedCategory(saved.foods.selectedCategory);
        if (typeof saved.foods.foodGroupFilter === 'string') setFoodGroupFilter(saved.foods.foodGroupFilter);
        if (saved.foods.foodViewMode === 'table' || saved.foods.foodViewMode === 'grid') setFoodViewMode(saved.foods.foodViewMode);
        if (saved.foods.foodSortConfig?.key) setFoodSortConfig(saved.foods.foodSortConfig);
      }
      if (saved.recipes) {
        if (typeof saved.recipes.recipeSearchTerm === 'string') setRecipeSearchTerm(saved.recipes.recipeSearchTerm);
        if (typeof saved.recipes.selectedGroupFilter === 'string') setSelectedGroupFilter(saved.recipes.selectedGroupFilter);
        if (saved.recipes.recipeViewMode === 'table' || saved.recipes.recipeViewMode === 'grid') setRecipeViewMode(saved.recipes.recipeViewMode);
        if (saved.recipes.recipeSortConfig?.key) setRecipeSortConfig(saved.recipes.recipeSortConfig);
      }
      loadedUserFiltersUidRef.current = uid;
      setTimeout(() => {
        isApplyingSavedFiltersRef.current = false;
      }, 50);
    }
  }, [user?.uid]);

  // Persist filters per user to localStorage immediately and Firestore debounced
  useEffect(() => {
    const uid = user?.uid;
    if (!uid || isApplyingSavedFiltersRef.current) return;

    const filterPayload = {
      foods: {
        searchTerm,
        sourceFilter,
        selectedCategory,
        foodGroupFilter,
        foodViewMode,
        foodSortConfig,
      },
      recipes: {
        recipeSearchTerm,
        selectedGroupFilter,
        recipeViewMode,
        recipeSortConfig,
      },
      updatedAt: Date.now(),
    };

    loadedUserFiltersUidRef.current = uid;
    safeLocalStorageSetJSON(`nutricalc_user_filters_${uid}`, filterPayload);

    const syncTimer = setTimeout(() => {
      updateDoc(doc(db, 'users', uid), {
        savedFilters: filterPayload
      }).catch(() => {
        // Ignore transient offline/permission errors for background filter sync
      });
    }, 800);

    return () => clearTimeout(syncTimer);
  }, [
    user?.uid,
    searchTerm,
    sourceFilter,
    selectedCategory,
    foodGroupFilter,
    foodViewMode,
    foodSortConfig,
    recipeSearchTerm,
    selectedGroupFilter,
    recipeViewMode,
    recipeSortConfig,
  ]);

  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<UserGroup | null>(null);
  const [groupFormName, setGroupFormName] = useState('');
  const [groupFormDescription, setGroupFormDescription] = useState('');
  const [isSavingGroup, setIsSavingGroup] = useState(false);

  // Distribution Modal States
  const [distributionItem, setDistributionItem] = useState<{ type: 'recipe' | 'food'; item: Recipe | Food } | null>(null);
  const [selectedDistributedUserIds, setSelectedDistributedUserIds] = useState<string[]>([]);
  const [isSavingDistribution, setIsSavingDistribution] = useState(false);

  const [isFoodComparisonOpen, setIsFoodComparisonOpen] = useState(false);
  const [comparedFoods, setComparedFoods] = useState<Food[]>([]);
  const [foodRecipesModalFood, setFoodRecipesModalFood] = useState<Food | null>(null);
  const [foodRecipesSearchTerm, setFoodRecipesSearchTerm] = useState('');

  // Automatic lookup map: food.id -> list of recipes containing this ingredient
  const foodRecipesMap = useMemo(() => {
    const map = new Map<
      string,
      {
        recipe: Recipe;
        totalIngredientWeight: number;
        percentageOfRecipe: number;
        occurrencesCount: number;
        isSubIngredientOnly: boolean;
      }[]
    >();

    if (!recipes || recipes.length === 0 || !foods || foods.length === 0) {
      return map;
    }

    // Build fast indexes for foods by id, sourceRecordId, and normalized Hebrew name
    const foodIdLookup = new Map<string, string>();
    const foodNameLookup = new Map<string, string[]>();

    foods.forEach(f => {
      if (!f || !f.id) return;
      foodIdLookup.set(String(f.id), f.id);
      if (f.sourceRecordId !== undefined && f.sourceRecordId !== null && String(f.sourceRecordId).trim() !== '') {
        const recKey = String(f.sourceRecordId).trim();
        if (!foodIdLookup.has(recKey)) {
          foodIdLookup.set(recKey, f.id);
        }
      }
      const normName = (f.nameHe || f.nameEn || '').trim().toLowerCase();
      if (normName) {
        const list = foodNameLookup.get(normName) || [];
        list.push(f.id);
        foodNameLookup.set(normName, list);
      }
    });

    recipes.forEach(recipe => {
      if (!recipe) return;
      const activeIngs = (recipe.ingredients || []).filter(ing => ing && !ing.isReplaced);
      const calcTotalWeight =
        activeIngs.reduce((sum, ing) => sum + (Number(ing.weight) || 0), 0) ||
        Number(recipe.totalWeight) ||
        100;

      // Track per-food usage within this single recipe
      const perFoodInRecipe = new Map<
        string,
        { weight: number; count: number; hasDirect: boolean; hasSub: boolean }
      >();

      const recordMatch = (matchedFoodId: string, weight: number, isDirect: boolean) => {
        const prev = perFoodInRecipe.get(matchedFoodId) || {
          weight: 0,
          count: 0,
          hasDirect: false,
          hasSub: false,
        };
        prev.weight += weight;
        prev.count += 1;
        if (isDirect) prev.hasDirect = true;
        else prev.hasSub = true;
        perFoodInRecipe.set(matchedFoodId, prev);
      };

      const checkSubIngredients = (subs: SubIngredient[] | undefined, parentWeight: number) => {
        if (!subs || !Array.isArray(subs)) return;
        subs.forEach(sub => {
          if (!sub) return;
          const subWeight =
            sub.weight !== undefined
              ? Number(sub.weight) || 0
              : sub.percentage !== undefined
                ? (parentWeight * (Number(sub.percentage) || 0)) / 100
                : sub.weightPer100g !== undefined
                  ? (parentWeight * (Number(sub.weightPer100g) || 0)) / 100
                  : 0;

          const directId = sub.foodId ? foodIdLookup.get(String(sub.foodId).trim()) : undefined;
          if (directId) {
            recordMatch(directId, subWeight, false);
          } else {
            const normSubName = (sub.nameHe || '').trim().toLowerCase();
            const byName = normSubName ? foodNameLookup.get(normSubName) : undefined;
            if (byName && byName.length === 1) {
              recordMatch(byName[0], subWeight, false);
            }
          }

          if (sub.subIngredients && sub.subIngredients.length > 0) {
            checkSubIngredients(sub.subIngredients, subWeight);
          }
        });
      };

      activeIngs.forEach(ing => {
        const w = Number(ing.weight) || 0;
        const rawFoodId = ing.foodId !== undefined && ing.foodId !== null ? String(ing.foodId).trim() : '';
        const directId = rawFoodId ? foodIdLookup.get(rawFoodId) : undefined;

        if (directId) {
          recordMatch(directId, w, true);
        } else {
          // Fallback by exact Hebrew name if foodId wasn't matched directly
          const normName = (ing.nameHe || ing.originalName || '').trim().toLowerCase();
          const byName = normName ? foodNameLookup.get(normName) : undefined;
          if (byName) {
            byName.forEach(fId => recordMatch(fId, w, true));
          }
        }

        if (ing.subIngredients && ing.subIngredients.length > 0) {
          checkSubIngredients(ing.subIngredients, w);
        }
      });

      perFoodInRecipe.forEach((stats, fId) => {
        const pct = calcTotalWeight > 0 ? (stats.weight / calcTotalWeight) * 100 : 0;
        const list = map.get(fId) || [];
        list.push({
          recipe,
          totalIngredientWeight: Number(stats.weight.toFixed(2)),
          percentageOfRecipe: Number(pct.toFixed(1)),
          occurrencesCount: stats.count,
          isSubIngredientOnly: !stats.hasDirect && stats.hasSub,
        });
        map.set(fId, list);
      });
    });

    return map;
  }, [recipes, foods]);

  const toggleCompareFood = (food: Food) => {
    setComparedFoods(prev => {
      const exists = prev.some(f => f.id === food.id);
      if (exists) {
        return prev.filter(f => f.id !== food.id);
      }
      return [...prev, food];
    });
  };

  const toggleSelectFood = (id: string) => {
    setSelectedFoodIds(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const handleBulkDeleteSelectedFoods = async () => {
    if (selectedFoodIds.length === 0) return;
    
    // Build context description based on active source and search filters
    const filterContextParts: string[] = [];
    if (sourceFilter !== 'all') {
      const srcDisplay = sourceFilter === 'USER' ? 'רכיבים שהוספתי' : sourceFilter === 'ISR' ? 'מאגר ישראלי' : sourceFilter === 'USDA' ? 'USDA' : sourceFilter;
      filterContextParts.push(`מקור: "${srcDisplay}"`);
    }
    const currentSearch = (searchTerm || debouncedSearchTerm).trim();
    if (currentSearch) {
      filterContextParts.push(`חיפוש: "${currentSearch}"`);
    }
    const filterDesc = filterContextParts.length > 0 ? ` (על פי סינון ${filterContextParts.join(' ו-')})` : '';

    if (!window.confirm(`האם אתה בטוח שברצונך למחוק ${selectedFoodIds.length} רכיבים שסומנו${filterDesc}? פעולה זו היא בלתי הפיכה ותמחק את הרכיבים מהמאגר לצמיתות.`)) {
      return;
    }
    
    setIsBulkDeleting(true);
    const countToDelete = selectedFoodIds.length;
    const idsToDelete = [...selectedFoodIds];
    
    try {
      const BATCH_SIZE = 400;
      for (let i = 0; i < idsToDelete.length; i += BATCH_SIZE) {
        const chunk = idsToDelete.slice(i, i + BATCH_SIZE);
        const batch = writeBatch(db);
        chunk.forEach(id => {
          const foodRef = doc(db, 'foods', id);
          batch.delete(foodRef);
        });
        await batch.commit();
      }

      // Optimistic updates
      setDeletedFoodIds(prev => {
        const next = new Set(prev);
        idsToDelete.forEach(id => next.add(id));
        return next;
      });
      setFoods(prev => prev.filter(f => !idsToDelete.includes(f.id)));
      setRawFoods(prev => prev.filter(f => !idsToDelete.includes(f.id)));
      setSelectedFoodIds([]);
      
      setToast({ message: `נמחקו בהצלחה ${countToDelete} רכיבים מהמאגר${filterDesc}`, type: 'success' });
      setTimeout(() => setToast(null), 3500);
    } catch (error) {
      console.error('Error bulk deleting foods:', error);
      handleFirestoreError(error, OperationType.DELETE, 'foods');
      setToast({ message: 'שגיאה במחיקת הרכיבים. וודא שיש לך הרשאות מתאימות.', type: 'error' });
      setTimeout(() => setToast(null), 3500);
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const [quotaError, setQuotaError] = useState<string | null>(null);

  useEffect(() => {
    const handleQuotaErrorEvent = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (customEvent.detail?.message) {
        setQuotaError(customEvent.detail.message);
      }
    };
    window.addEventListener('firestore-quota-exceeded', handleQuotaErrorEvent);
    return () => {
      window.removeEventListener('firestore-quota-exceeded', handleQuotaErrorEvent);
    };
  }, []);

  // Scroll restoration
  const scrollPositionRef = useRef(0);

  useEffect(() => {
    if (activeRecipeEditors.length > 0 || isModalOpen) {
      scrollPositionRef.current = window.scrollY;
    } else {
      // Restore scroll position after modal closes
      if (scrollPositionRef.current > 0) {
        const targetPos = scrollPositionRef.current;
        // Small delay to ensure the background has re-rendered if needed
        const timer = setTimeout(() => {
          window.scrollTo({ top: targetPos, behavior: 'instant' });
          scrollPositionRef.current = 0;
        }, 100);
        return () => clearTimeout(timer);
      }
    }
  }, [activeRecipeEditors, isModalOpen]);

  // USDA Import States
  const [isDebugMinimized, setIsDebugMinimized] = useState(false);
  const [importSource, setImportSource] = useState<'USDA' | 'ISR' | null>(null);
  const [isUsdaImportMinimized, setIsUsdaImportMinimized] = useState(false);
  const [usdaFile, setUsdaFile] = useState<File | null>(null);
  const navItems = [
    { id: 'dashboard', label: 'לוח בקרה', icon: LayoutDashboard },
    { id: 'recipes', label: 'מנהל מתכונים', icon: BookOpen },
    { id: 'foods', label: 'מאגר רכיבים', icon: Database },
    { id: 'maintenance', label: 'תחזוקה', icon: Wrench },
    { id: 'label-check', label: 'בדיקת תווית', icon: ScanSearch },
    { id: 'users', label: 'ניהול משתמשים', icon: Users },
    { id: 'tickets', label: 'פניות ותמיכה', icon: MessageSquare },
    { id: 'settings', label: 'הגדרות', icon: Settings },
    { id: 'help', label: 'עזרה', icon: Info },
  ] as { id: AppTab; label: string; icon: any }[];

  const sortedRecipes = React.useMemo(() => {
    let result = [...recipes];

    if (isSuperAdmin && selectedGroupFilter && selectedGroupFilter !== 'all') {
      result = result.filter(recipe => (recipe.group || 'יזמים') === selectedGroupFilter);
    }

    const activeSearch = recipeSearchTerm.trim().toLowerCase();
    if (activeSearch) {
      result = result.filter(recipe => {
        const idMatch = (recipe.id || '').toLowerCase().includes(activeSearch);
        const numericIdMatch = getNumericId(recipe.id).includes(activeSearch);
        const skuMatch = (recipe.sku || '').toLowerCase().includes(activeSearch);
        const nameMatch = (recipe.name || '').toLowerCase().includes(activeSearch) || 
                          (recipe.nameArabic || '').toLowerCase().includes(activeSearch);
        const projectMatch = (recipe.projectName || '').toLowerCase().includes(activeSearch);
        const groupMatch = (recipe.group || 'יזמים').toLowerCase().includes(activeSearch);
        const companyMatch = (recipe.companyName || (recipe as any).company_name || '').toLowerCase().includes(activeSearch);
        
        return idMatch || numericIdMatch || skuMatch || nameMatch || projectMatch || groupMatch || companyMatch;
      });
    }

    return result.sort((a, b) => {
      let valA: any = a[recipeSortConfig.key as keyof Recipe];
      let valB: any = b[recipeSortConfig.key as keyof Recipe];

      // Handle nutrient fields
      if (recipeSortConfig.key.startsWith('nutrient_')) {
        const field = recipeSortConfig.key.replace('nutrient_', '');
        valA = a.nutrientsSummary?.[field] || 0;
        valB = b.nutrientsSummary?.[field] || 0;
      }

      // Handle Timestamp fields comparison
      if (recipeSortConfig.key === 'updatedAt' || recipeSortConfig.key === 'createdAt') {
        if (recipeSortConfig.key === 'createdAt') {
          valA = a.createdAt || a.updatedAt;
          valB = b.createdAt || b.updatedAt;
        }
        const getTime = (val: any) => {
          if (!val) return 0;
          if (typeof val.toDate === 'function') return val.toDate().getTime();
          if (val.seconds !== undefined) return val.seconds * 1000 + (val.nanoseconds || 0) / 1000000;
          const parsed = new Date(val);
          return isNaN(parsed.getTime()) ? 0 : parsed.getTime();
        };
        const timeA = getTime(valA);
        const timeB = getTime(valB);
        if (timeA < timeB) return recipeSortConfig.direction === 'asc' ? -1 : 1;
        if (timeA > timeB) return recipeSortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      }

      if (valA < valB) return recipeSortConfig.direction === 'asc' ? -1 : 1;
      if (valA > valB) return recipeSortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });
  }, [recipes, recipeSortConfig, recipeSearchTerm, selectedGroupFilter, isSuperAdmin]);

  const toggleRecipeSort = (key: string) => {
    setRecipeSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const toggleFoodSort = (key: string) => {
    setFoodSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };
  const maintenanceGroupContext: MaintenanceGroupContext = useMemo(() => ({
    isSuperAdmin,
    userGroup: currentUserProfile?.group || 'יזמים',
    userGroupId: currentUserProfile?.groupId || 'group-entrepreneurs',
    selectedGroupFilter: isSuperAdmin ? maintenanceGroupFilter : (currentUserProfile?.group || 'יזמים'),
    groups: groups.map(g => ({ id: g.id, name: g.name }))
  }), [isSuperAdmin, currentUserProfile?.group, currentUserProfile?.groupId, maintenanceGroupFilter, groups]);

  const dashboardStats = useMemo(() => {
    const activeGroupFilter = isSuperAdmin && dashboardActivityGroupFilter && dashboardActivityGroupFilter !== 'all'
      ? dashboardActivityGroupFilter
      : null;

    const scopedRecipes = activeGroupFilter
      ? recipes.filter(r => (r.group || 'יזמים') === activeGroupFilter)
      : recipes;

    const scopedFoods = activeGroupFilter
      ? foods.filter(f =>
          f.source === 'USDA' ||
          f.source === 'IL' ||
          f.source === 'ISR' ||
          (f.source !== 'USER' && f.source !== 'recipe' && !f.userId) ||
          (f.group || 'יזמים') === activeGroupFilter
        )
      : foods;

    return {
      totalRecipes: scopedRecipes.length,
      activeRecipes: scopedRecipes.filter(r => r.status === 'active').length,
      totalFoods: scopedFoods.length,
      labelsGenerated: scopedRecipes.filter(r => r.labelConfig?.showLabel).length
    };
  }, [recipes, foods, isSuperAdmin, dashboardActivityGroupFilter]);

  const addSubIngredient = (food: any) => {
    const newSubs = [
      ...formData.subIngredients,
      {
        foodId: food.id,
        nameHe: food.nameHe,
        weightPer100g: 0,
        percentage: 0,
        QUIDString: '0% מתוך נטו'
      }
    ];

    const equalWeight = Math.min(100, 100 / newSubs.length);
    const updatedSubs = newSubs.map(s => ({
      ...s,
      weightPer100g: equalWeight,
      percentage: equalWeight,
      QUIDString: `${Math.round(equalWeight)}% מתוך נטו`
    }));

    setFormData(prev => ({
      ...prev,
      subIngredients: updatedSubs
    }));
    setSubIngredientSearch('');
  };

  const removeSubIngredient = (index: number) => {
    setFormData(prev => ({
      ...prev,
      subIngredients: prev.subIngredients.filter((_, i) => i !== index)
    }));
  };

  const updateSubIngredient = (index: number, field: 'weightPer100g' | 'percentage' | 'wastePercentage' | 'netWeight', value: number) => {
    const newSubs = [...formData.subIngredients];
    
    if (field === 'wastePercentage') {
      newSubs[index].wastePercentage = value;
    } else if (field === 'netWeight') {
      newSubs[index].netWeight = value;
    } else {
      // Calculate current sum excluding the ingredient being updated
      const currentSum = newSubs.reduce((acc, sub, idx) => {
        if (idx === index) return acc;
        return acc + (Number(sub.percentage) || 0);
      }, 0);

      // Cap the value so total does not exceed 100
      const constrainedValue = Math.min(value, Math.max(0, 100 - currentSum));
      
      if (field === 'weightPer100g') {
        newSubs[index].weightPer100g = constrainedValue;
        newSubs[index].percentage = constrainedValue;
      } else {
        newSubs[index].percentage = constrainedValue;
        newSubs[index].weightPer100g = constrainedValue;
      }
      
      // Update QUIDString AS IS for manual edits too
      const rounded = Math.round(newSubs[index].percentage || 0);
      if (rounded > 100) {
        newSubs[index].QUIDString = `שימשו ${rounded} גרם ל-100 גרם מוצר`;
        // Force percentage to undefined for concentrated ingredients per user request
        newSubs[index].percentage = undefined;
      } else if (rounded > 0) {
        newSubs[index].QUIDString = `${rounded}% מתוך נטו`;
      } else {
        newSubs[index].QUIDString = undefined;
      }
    }
    
    setFormData(prev => ({ ...prev, subIngredients: newSubs }));
  };

  const [isProcessingUsda, setIsProcessingUsda] = useState(false);
  const [isFixingUsda, setIsFixingUsda] = useState(false);
  const [usdaProgress, setUsdaProgress] = useState({ current: 0, total: 0 });
  const [usdaSuccess, setUsdaSuccess] = useState(0);
  const [usdaErrors, setUsdaErrors] = useState(0);
  const [usdaErrorMsg, setUsdaErrorMsg] = useState<string | null>(null);
  const [usdaLog, setUsdaLog] = useState<{ id?: string; name?: string; error: string }[]>([]);
  const [isClearingData, setIsClearingData] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteCount, setDeleteCount] = useState<number | null>(null);
  const [expandedNutrients, setExpandedNutrients] = useState<Record<string, boolean>>({});
  const [aliasesText, setAliasesText] = useState('');

  const [customNutrientMetadata, setCustomNutrientMetadata] = useState<Record<string, { labelHe: string, unitHe: string, labelEn?: string, unitEn?: string, type?: string }>>({});
  const [showAddNutrientForm, setShowAddNutrientForm] = useState(false);
  const [activeAddNutrientId, setActiveAddNutrientId] = useState('');
  const [customNutrientNameHe, setCustomNutrientNameHe] = useState('');
  const [customNutrientType, setCustomNutrientType] = useState('ערך תזונתי');
  const [customNutrientUnitHe, setCustomNutrientUnitHe] = useState('גרם');
  const [customNutrientUnitHeOther, setCustomNutrientUnitHeOther] = useState('');
  const [customNutrientValue, setCustomNutrientValue] = useState('');

  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const usdaFileInputRef = React.useRef<HTMLInputElement>(null);
  const searchRef = React.useRef<HTMLDivElement>(null);
  const foodTableContainerRef = React.useRef<HTMLDivElement>(null);
  const recipeTableContainerRef = React.useRef<HTMLDivElement>(null);

  const [formData, setFormData] = useState({
    id: '',
    source: 'USER',
    sourceRecordId: Date.now(),
    dataType: 'Manual',
    nameEn: '',
    nameHe: '',
    originalName: '',
    description: '',
    descriptionHe: '',
    category: 'Vegetables',
    baseUnit: '100g',
    ingredientsText: '',
    brand: '',
    barcode: '',
    aliases: { he: [] } as { he: string[] },
    manufacturerSupplier: '',
    manufacturerRawMaterialName: '',
    manufacturerSku: '',
    publicationDate: new Date().toISOString().split('T')[0],
    nutrients: MANDATORY_NUTRIENTS.reduce((acc, n) => ({ ...acc, [n.id]: '' }), {} as Record<string, string | number>),
    servings: [] as FoodServing[],
    subIngredients: [] as SubIngredient[],
    calculateNutrientsFromSubIngredients: false,
    containsAllergens: [] as string[],
    mayContainAllergens: [] as string[],
    isPublic: false,
    sharedWith: [] as string[],
    countryOfOrigin: '',
    physicalChemicalProps: [] as string[],
    microbiologicalLimits: [] as string[],
    shelfLifeDuration: '' as string | number,
    shelfLifeUnit: 'days' as 'days' | 'months',
    foodCertifications: [] as string[],
    foodDeclarations: [] as string[]
  });

  const calculatedSubNutrients = useMemo(() => {
    if (!formData.calculateNutrientsFromSubIngredients || formData.subIngredients.length === 0) return null;
    
    const calculated: Record<string, number> = {};
    ALL_NUTRIENTS.forEach(n => calculated[n.id] = 0);
    
    formData.subIngredients.forEach(sub => {
      const subFood = foods.find(f => f.id === sub.foodId);
      if (subFood && subFood.nutrients) {
        subFood.nutrients.forEach(n => {
          calculated[n.code] = (calculated[n.code] || 0) + (n.value * sub.weightPer100g / 100);
        });
      }
    });
    return calculated;
  }, [formData.calculateNutrientsFromSubIngredients, formData.subIngredients, foods]);

  // --- Auth ---
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      console.log("Auth state changed:", user ? `User logged in: ${user.email}` : "No user logged in");
      setUser(user);
      setIsAuthReady(true);
      if (user) {
        const adminEmail = '061albert@gmail.com';
        const isUserAdmin = user.email?.toLowerCase() === adminEmail.toLowerCase();
        console.log(`User admin status: ${isUserAdmin} (Email: ${user.email})`);
        setIsAdmin(isUserAdmin);

        // Sync user profile
        try {
          const userDocRef = doc(db, 'users', user.uid);
          // Try to get from cache first to avoid "offline" errors if possible
          let userDoc;
          try {
            userDoc = await getDoc(userDocRef);
          } catch (getDocError: any) {
            console.warn("getDoc failed, trying getDocFromServer...", getDocError);
            if (window.navigator.onLine) {
              userDoc = await getDocFromServer(userDocRef);
            } else {
              throw getDocError;
            }
          }

          // Check if there is a pre-invited user record by email or linkedGmail (created by Admin before first login)
          let hasAdminPreRegistration = false;
          let invitedDisplayName: string | null = null;
          let invitedRole: 'admin' | 'group_admin' | 'user' | null = null;
          let invitedStatus: 'active' | 'suspended' | null = null;
          let invitedGroup: string | null = null;
          let invitedGroupId: string | null = null;
          let invitedPermissions: UserPermissions | null = null;
          let invitedExtraFields: Record<string, any> = {};

          if (user.email) {
            try {
              const cleanLoginEmail = user.email.trim().toLowerCase();
              let emailSnap = await getDocs(query(collection(db, 'users'), where('email', '==', cleanLoginEmail)));
              if (emailSnap.empty && user.email.trim() !== cleanLoginEmail) {
                emailSnap = await getDocs(query(collection(db, 'users'), where('email', '==', user.email.trim())));
              }
              for (const d of emailSnap.docs) {
                if (d.id !== user.uid) {
                  hasAdminPreRegistration = true;
                  const invData = d.data();
                  if (invData.displayName) invitedDisplayName = invData.displayName;
                  if (invData.role) invitedRole = invData.role;
                  if (invData.status) invitedStatus = invData.status;
                  if (invData.group && invData.group !== 'יזמים') {
                    invitedGroup = invData.group;
                    invitedGroupId = invData.groupId || `group-${invData.group}`;
                  } else if (!invitedGroup && invData.group) {
                    invitedGroup = invData.group;
                    invitedGroupId = invData.groupId || 'group-entrepreneurs';
                  }
                  if (invData.permissions) {
                    invitedPermissions = invData.permissions;
                  }
                  invitedExtraFields = {
                    ...(invData.aiAnalysisLimit !== undefined ? { aiAnalysisLimit: invData.aiAnalysisLimit } : {}),
                    ...(invData.recipeCreationLimit !== undefined ? { recipeCreationLimit: invData.recipeCreationLimit } : {}),
                    ...(invData.isSupportAllowed !== undefined ? { isSupportAllowed: invData.isSupportAllowed } : {}),
                    ...(invData.subscriptionDuration !== undefined ? { subscriptionDuration: invData.subscriptionDuration } : {}),
                    ...(invData.disableServingScenario !== undefined ? { disableServingScenario: invData.disableServingScenario } : {}),
                    ...(invData.allowStandardName !== undefined ? { allowStandardName: invData.allowStandardName } : {}),
                  };
                  try {
                    await deleteDoc(doc(db, 'users', d.id));
                  } catch (delErr) {
                    console.warn('Could not delete duplicate pre-invited user doc:', delErr);
                  }
                }
              }

              // Also check if Admin linked this Gmail to a combined username+password account (do NOT delete the parent doc)
              if (!hasAdminPreRegistration && !isInternalUsernameEmail(cleanLoginEmail)) {
                const linkedSnap = await getDocs(query(collection(db, 'users'), where('linkedGmail', '==', cleanLoginEmail)));
                for (const d of linkedSnap.docs) {
                  if (d.id !== user.uid) {
                    const invData = d.data();
                    if (invData.isPreRegisteredByAdmin) {
                      hasAdminPreRegistration = true;
                      if (invData.displayName) invitedDisplayName = invData.displayName;
                      if (invData.role) invitedRole = invData.role;
                      if (invData.status) invitedStatus = invData.status;
                      if (invData.group) {
                        invitedGroup = invData.group;
                        invitedGroupId = invData.groupId || (invData.group === 'יזמים' ? 'group-entrepreneurs' : `group-${invData.group}`);
                      }
                      if (invData.permissions) {
                        invitedPermissions = invData.permissions;
                      }
                      invitedExtraFields = {
                        username: invData.username || extractUsernameFromEmail(invData.email),
                        linkedGmail: cleanLoginEmail,
                        linkedPasswordUid: d.id,
                        isLinkedGmailProfile: true,
                        authMethod: 'google',
                        ...(invData.aiAnalysisLimit !== undefined ? { aiAnalysisLimit: invData.aiAnalysisLimit } : {}),
                        ...(invData.recipeCreationLimit !== undefined ? { recipeCreationLimit: invData.recipeCreationLimit } : {}),
                        ...(invData.isSupportAllowed !== undefined ? { isSupportAllowed: invData.isSupportAllowed } : {}),
                        ...(invData.subscriptionDuration !== undefined ? { subscriptionDuration: invData.subscriptionDuration } : {}),
                        ...(invData.disableServingScenario !== undefined ? { disableServingScenario: invData.disableServingScenario } : {}),
                        ...(invData.allowStandardName !== undefined ? { allowStandardName: invData.allowStandardName } : {}),
                      };
                      break;
                    }
                  }
                }
              }
            } catch (emailErr) {
              console.warn('Could not check pre-invited user docs by email:', emailErr);
            }
          }

          if (!userDoc.exists()) {
            // Strict check: A non-admin user CANNOT log in unless pre-registered by an Admin
            if (!isUserAdmin && !hasAdminPreRegistration) {
              console.warn(`Unauthorized login attempt blocked for unregistered account: ${user.email}`);
              await signOut(auth);
              setUser(null);
              setIsAdmin(false);
              setCurrentUserPermissions(null);
              setCurrentUserProfile(null);
              const isUsernameAcct = isInternalUsernameEmail(user.email);
              setLoginError(
                isUsernameAcct
                  ? `הגישה חסומה: שם המשתמש (${extractUsernameFromEmail(user.email)}) אינו מוגדר במערכת או הוסר. רק משתמש שהוגדר על ידי Admin מורשה להתחבר.`
                  : `הגישה חסומה: המשתמש (${user.email}) אינו מוגדר במערכת. רק משתמש שהוגדר מראש על ידי מנהל המערכת (ADMIN) לפי כתובת ה-Gmail שלו מורשה להתחבר.`
              );
              return;
            }

            if (invitedStatus === 'suspended' && !isUserAdmin) {
              await signOut(auth);
              setUser(null);
              setIsAdmin(false);
              setCurrentUserPermissions(null);
              setCurrentUserProfile(null);
              setLoginError('חשבונך הושעה. פנה למנהל המערכת לבירור.');
              return;
            }

            const isInvitedAdminRole = isUserAdmin || invitedRole === 'group_admin' || invitedRole === 'admin';
            const initialPermissions: UserPermissions = invitedPermissions || (isInvitedAdminRole ? {
              dashboard: 'write',
              recipes: 'write',
              foods: 'write',
              maintenance: 'write',
              labelCheck: 'write',
              users: 'write',
              settings: 'write',
              help: 'write',
              tickets: 'write'
            } : {
              dashboard: 'read',
              recipes: 'write',
              foods: 'write',
              maintenance: 'read',
              labelCheck: 'write',
              users: 'none',
              settings: 'read',
              help: 'read',
              tickets: 'write'
            });

            const cachedGrps = safeLocalStorageGetJSON<UserGroup[]>('cached_groups', []);
            const activeDefaultGrp = cachedGrps.find(g => g.isDefault) || cachedGrps[0] || { id: 'group-entrepreneurs', name: 'יזמים' };

            await setDoc(userDocRef, {
              uid: user.uid,
              email: (user.email || '').toLowerCase(),
              displayName: invitedDisplayName || user.displayName || (user.email ? user.email.split('@')[0] : 'משתמש'),
              photoURL: user.photoURL,
              role: isUserAdmin ? 'admin' : (invitedRole || 'user'),
              status: invitedStatus || 'active',
              permissions: initialPermissions,
              group: invitedGroup || activeDefaultGrp.name,
              groupId: invitedGroupId || activeDefaultGrp.id,
              isPreRegisteredByAdmin: true,
              ...invitedExtraFields,
              createdAt: serverTimestamp(),
              lastLogin: serverTimestamp()
            });
            setIsAdmin(isInvitedAdminRole);
            setCurrentUserPermissions(initialPermissions);
          } else {
            const data = userDoc.data();
            const updates: any = {
              uid: user.uid,
              lastLogin: serverTimestamp(),
              displayName: user.displayName || data.displayName || data.username || extractUsernameFromEmail(user.email) || 'משתמש',
              photoURL: user.photoURL || data.photoURL || null
            };
            if (invitedGroup && (!data.group || data.group === 'יזמים')) {
              updates.group = invitedGroup;
              updates.groupId = invitedGroupId || `group-${invitedGroup}`;
            } else if (!data.group) {
              updates.group = 'יזמים';
              updates.groupId = 'group-entrepreneurs';
            }
            if (isUserAdmin && data.role !== 'admin') {
              updates.role = 'admin';
            } else if (invitedRole && invitedRole !== data.role && !isUserAdmin) {
              updates.role = invitedRole;
            }

            const effectiveRole = updates.role || data.role || 'user';
            const effectiveIsAdmin = isUserAdmin || effectiveRole === 'admin' || effectiveRole === 'group_admin' || effectiveRole === 'administrator' || effectiveRole === 'manager';
            setIsAdmin(effectiveIsAdmin);

            // Ensure permissions exist
            if (invitedPermissions && !effectiveIsAdmin) {
              updates.permissions = invitedPermissions;
              setCurrentUserPermissions(invitedPermissions);
            } else if (!data.permissions) {
              updates.permissions = effectiveIsAdmin ? {
                dashboard: 'write',
                recipes: 'write',
                foods: 'write',
                maintenance: 'write',
                users: 'write',
                settings: 'write',
                help: 'write',
                tickets: 'write'
              } : {
                dashboard: 'read',
                recipes: 'read',
                foods: 'write',
                maintenance: 'read',
                users: 'none',
                settings: 'read',
                help: 'read',
                tickets: 'write'
              };
              setCurrentUserPermissions(updates.permissions);
            } else {
              setCurrentUserPermissions(data.permissions);
            }

            if (data.status === 'suspended') {
              console.log("User is suspended, logging out");
              await signOut(auth);
              setUser(null);
              setIsAdmin(false);
              setCurrentUserPermissions(null);
              notify.error("חשבונך הושעה. פנה למנהל המערכת לבירור.");
              return;
            }

            await updateDoc(userDocRef, updates);
          }
        } catch (error: any) {
          console.error('Error syncing user profile:', error);
          if (error?.message?.includes('offline')) {
            console.warn('Firestore is offline. Check Project ID and Database ID in firebase-applet-config.json');
          }
        }
      } else {
        setIsAdmin(false);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) {
      setCurrentUserProfile(null);
      return;
    }
    const unsubscribe = onSnapshot(doc(db, 'users', user.uid), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        const role = data.role || 'user';
        const effectiveIsAdmin = (user.email?.toLowerCase() === '061albert@gmail.com') || role === 'admin' || role === 'group_admin' || role === 'administrator' || role === 'manager';
        setIsAdmin(effectiveIsAdmin);
        if (data.permissions) {
          setCurrentUserPermissions(data.permissions);
          safeLocalStorageSetJSON('cached_user_permissions', data.permissions);
        } else if (effectiveIsAdmin) {
          const adminPerms: UserPermissions = {
            dashboard: 'write',
            recipes: 'write',
            foods: 'write',
            maintenance: 'write',
            users: 'write',
            settings: 'write',
            help: 'write',
            tickets: 'write'
          };
          setCurrentUserPermissions(adminPerms);
          safeLocalStorageSetJSON('cached_user_permissions', adminPerms);
        }
        const profileData: SystemUser = {
          id: docSnap.id,
          uid: data.uid || docSnap.id,
          email: data.email || user.email || '',
          username: data.username || extractUsernameFromEmail(data.email || user.email) || undefined,
          authMethod: data.authMethod || (isInternalUsernameEmail(data.email || user.email) ? 'password' : 'google'),
          isPreRegisteredByAdmin: data.isPreRegisteredByAdmin ?? true,
          passwordUpdatedAt: data.passwordUpdatedAt,
          displayName: data.displayName || user.displayName || data.username || '',
          photoURL: data.photoURL || user.photoURL || '',
          role: data.role || 'user',
          permissions: data.permissions,
          status: data.status || 'active',
          group: data.group || 'יזמים',
          groupId: data.groupId || 'group-entrepreneurs',
          createdAt: data.createdAt,
          lastLogin: data.lastLogin,
          aiAnalysisLimit: data.aiAnalysisLimit ?? null,
          recipeCreationLimit: data.recipeCreationLimit ?? null,
          isSupportAllowed: data.isSupportAllowed ?? true,
          subscriptionDuration: data.subscriptionDuration ?? null,
          aiAnalysisCount: data.aiAnalysisCount ?? 0,
        };
        setCurrentUserProfile(profileData);
        safeLocalStorageSetJSON('cached_user_profile', profileData);

        if (data.savedFilters && loadedUserFiltersUidRef.current !== user.uid) {
          const localSaved = safeLocalStorageGetJSON<any>(`nutricalc_user_filters_${user.uid}`, null);
          const remoteSaved = data.savedFilters;
          const shouldApplyRemote = !localSaved || ((remoteSaved.updatedAt || 0) > (localSaved.updatedAt || 0));
          const activeSaved = shouldApplyRemote ? remoteSaved : localSaved;
          if (activeSaved) {
            isApplyingSavedFiltersRef.current = true;
            if (activeSaved.foods) {
              if (typeof activeSaved.foods.searchTerm === 'string') {
                setSearchTerm(activeSaved.foods.searchTerm);
                setDebouncedSearchTerm(activeSaved.foods.searchTerm);
              }
              if (typeof activeSaved.foods.sourceFilter === 'string') setSourceFilter(normalizeFoodSourceName(activeSaved.foods.sourceFilter));
              if (typeof activeSaved.foods.selectedCategory === 'string') setSelectedCategory(activeSaved.foods.selectedCategory);
              if (typeof activeSaved.foods.foodGroupFilter === 'string') setFoodGroupFilter(activeSaved.foods.foodGroupFilter);
              if (activeSaved.foods.foodViewMode === 'table' || activeSaved.foods.foodViewMode === 'grid') setFoodViewMode(activeSaved.foods.foodViewMode);
              if (activeSaved.foods.foodSortConfig?.key) setFoodSortConfig(activeSaved.foods.foodSortConfig);
            }
            if (activeSaved.recipes) {
              if (typeof activeSaved.recipes.recipeSearchTerm === 'string') setRecipeSearchTerm(activeSaved.recipes.recipeSearchTerm);
              if (typeof activeSaved.recipes.selectedGroupFilter === 'string') setSelectedGroupFilter(activeSaved.recipes.selectedGroupFilter);
              if (activeSaved.recipes.recipeViewMode === 'table' || activeSaved.recipes.recipeViewMode === 'grid') setRecipeViewMode(activeSaved.recipes.recipeViewMode);
              if (activeSaved.recipes.recipeSortConfig?.key) setRecipeSortConfig(activeSaved.recipes.recipeSortConfig);
            }
            safeLocalStorageSetJSON(`nutricalc_user_filters_${user.uid}`, activeSaved);
            loadedUserFiltersUidRef.current = user.uid;
            setTimeout(() => {
              isApplyingSavedFiltersRef.current = false;
            }, 50);
          }
        }
      } else {
        // Fallback profile if document doesn't exist yet/offline
        const fallbackProfile: SystemUser = {
          id: user.uid,
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || 'משתמש',
          photoURL: user.photoURL || '',
          role: isAdmin ? 'admin' : 'user',
          group: 'יזמים',
          groupId: 'group-entrepreneurs',
          createdAt: null,
          lastLogin: null,
          aiAnalysisLimit: null,
          recipeCreationLimit: null,
          isSupportAllowed: true,
          subscriptionDuration: null,
          aiAnalysisCount: 0,
        };
        setCurrentUserProfile(fallbackProfile);
        safeLocalStorageSetJSON('cached_user_profile', fallbackProfile);
      }
    }, (error) => {
      console.error("Error loading currentUserProfile:", error);
    });
    return () => unsubscribe();
  }, [user?.uid]);

  // Real-time group settings synchronization for shared workspaces, brand profile, and regulatory defaults
  useEffect(() => {
    if (!currentUserProfile?.group) return;
    const gId = currentUserProfile.groupId || (currentUserProfile.group === 'יזמים' ? 'group-entrepreneurs' : `group-${encodeURIComponent(currentUserProfile.group)}`);
    const unsubscribe = onSnapshot(doc(db, 'group_settings', gId), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.workspaces && Array.isArray(data.workspaces) && data.workspaces.length > 0) {
          safeLocalStorageSetJSON('saas_workspaces', data.workspaces);
        }
        if (data.activeWorkspaceId) {
          safeLocalStorageSet('saas_active_workspace_id', data.activeWorkspaceId);
        }
        if (data.orgName) safeLocalStorageSet('saas_org_name', data.orgName);
        if (data.orgEmail) safeLocalStorageSet('saas_org_email', data.orgEmail);
        if (data.orgPhone) safeLocalStorageSet('saas_org_phone', data.orgPhone);
        if (data.orgId) safeLocalStorageSet('saas_org_id', data.orgId);
        if (data.orgAddress) safeLocalStorageSet('saas_org_address', data.orgAddress);
        if (data.businesses && Array.isArray(data.businesses)) {
          safeLocalStorageSetJSON('saas_businesses', data.businesses);
        }
        if (data.defaultBusinessId) {
          safeLocalStorageSet('saas_default_business_id', data.defaultBusinessId);
        }
        if (data.companyNames && Array.isArray(data.companyNames)) {
          safeLocalStorageSetJSON('saas_company_names', data.companyNames);
        }
        if (data.defaultUnit) safeLocalStorageSet('saas_default_unit', data.defaultUnit);
        if (data.lossMethod) safeLocalStorageSet('saas_loss_method', data.lossMethod);
        if (data.defaultLang) safeLocalStorageSet('saas_default_lang', data.defaultLang);
        if (data.aiOnLoad !== undefined) safeLocalStorageSet('saas_ai_onload', data.aiOnLoad.toString());
        if (data.pdfHeader) safeLocalStorageSet('saas_pdf_header', data.pdfHeader);
        window.dispatchEvent(new Event('storage'));
        window.dispatchEvent(new Event('workspaceChange'));
      }
    }, (err) => {
      console.warn('Error syncing group_settings in App:', err);
    });
    return () => unsubscribe();
  }, [currentUserProfile?.groupId, currentUserProfile?.group]);

  const handleAddUser = async (
    email: string,
    displayName?: string,
    selectedGroupName?: string,
    selectedRole: 'user' | 'group_admin' = 'user',
    authMethod: 'google' | 'password' | 'both' = 'both',
    usernameInput?: string,
    passwordInput?: string,
    passwordConfirmInput?: string
  ) => {
    if (!isAdmin || !user) {
      notify.error('רק מנהל מערכת (Admin) מורשה ליצור משתמשים.');
      return;
    }

    setIsCreatingUser(true);
    try {
      // SuperAdmin or Group Admin (within their own group) can assign 'user' or 'group_admin'
      const finalRole: 'user' | 'group_admin' = (isSuperAdmin || isGroupAdmin) ? selectedRole : 'user';
      const defaultGrp = groups.find(g => g.isDefault) || groups[0] || { id: 'group-entrepreneurs', name: 'יזמים' };
      const effectiveGroupName = isSuperAdmin
        ? selectedGroupName
        : (currentUserProfile?.group || defaultGrp.name);
      const targetGrp = (effectiveGroupName ? groups.find(g => g.name === effectiveGroupName) : null) || defaultGrp;
      const isGroupAdminRole = finalRole === 'group_admin';

      const defaultPermissions: UserPermissions = isGroupAdminRole ? {
        dashboard: 'write',
        recipes: 'write',
        foods: 'write',
        maintenance: 'write',
        labelCheck: 'write',
        users: 'write',
        settings: 'write',
        help: 'write',
        tickets: 'write'
      } : {
        dashboard: 'read',
        recipes: 'write',
        foods: 'write',
        maintenance: 'read',
        labelCheck: 'write',
        users: 'none',
        settings: 'read',
        help: 'read',
        tickets: 'write'
      };

      if (authMethod === 'password' || authMethod === 'both') {
        const cleanUsername = normalizeUsername(usernameInput || '');
        if (!isValidUsername(cleanUsername)) {
          notify.warning('שם המשתמש חייב להכיל 3–32 תווים באנגלית, ספרות או תווים . _ - (לדוגמה: danny_chef)');
          return;
        }
        const rawPassword = passwordInput || '';
        if (rawPassword.length < 8) {
          notify.warning('הסיסמה חייבת להכיל לפחות 8 תווים');
          return;
        }
        if (passwordConfirmInput !== undefined && rawPassword !== passwordConfirmInput) {
          notify.warning('הסיסמאות אינן תואמות');
          return;
        }

        const cleanLinkedGmail = email.trim().toLowerCase();
        if (cleanLinkedGmail && !cleanLinkedGmail.includes('@')) {
          notify.warning('כתובת ה-Gmail שהוזנה אינה תקינה (או השאר ריק כדי ליצור משתמש ללא Gmail)');
          return;
        }
        if (cleanLinkedGmail && cleanLinkedGmail.includes('@')) {
          if (isSuperAdmin) {
            const [dupEmailSnap, dupLinkedSnap] = await Promise.all([
              getDocs(query(collection(db, 'users'), where('email', '==', cleanLinkedGmail))),
              getDocs(query(collection(db, 'users'), where('linkedGmail', '==', cleanLinkedGmail)))
            ]);
            if (!dupEmailSnap.empty || !dupLinkedSnap.empty) {
              notify.warning('משתמש עם כתובת Gmail זו כבר מוגדר במערכת');
              return;
            }
          } else {
            const dupLocal = users.some(
              u => (u.email || '').trim().toLowerCase() === cleanLinkedGmail || (u.linkedGmail || '').trim().toLowerCase() === cleanLinkedGmail
            );
            if (dupLocal) {
              notify.warning('משתמש עם כתובת Gmail זו כבר מוגדר בקבוצה זו');
              return;
            }
          }
        }

        const internalAuthEmail = usernameToInternalEmail(cleanUsername);

        if (isSuperAdmin) {
          const existingSnap = await getDocs(query(collection(db, 'users'), where('username', '==', cleanUsername)));
          if (!existingSnap.empty) {
            notify.warning(`שם המשתמש "${cleanUsername}" כבר תפוס במערכת`);
            return;
          }
        } else {
          const existsInGroup = users.some(
            u => (u.username || extractUsernameFromEmail(u.email)).toLowerCase() === cleanUsername
          );
          if (existsInGroup) {
            notify.warning(`שם המשתמש "${cleanUsername}" כבר מוגדר בקבוצה זו`);
            return;
          }
        }

        const finalDisplayName = (displayName || '').trim() || cleanUsername;
        const hasValidLinkedGmail = Boolean(cleanLinkedGmail && cleanLinkedGmail.includes('@'));
        const resolvedAuthMethod: 'password' | 'both' = hasValidLinkedGmail ? 'both' : 'password';

        // 1. Hash password on the server using salted scrypt before saving anything to Firestore
        const hashedCred = await hashPasswordOnServer(rawPassword);

        // 2. Provision the Firebase Auth account via an isolated secondary Auth instance (preserves Admin's session)
        const secondaryAuth = getSecondaryAuth();
        let createdUid = '';
        try {
          const cred = await createUserWithEmailAndPassword(secondaryAuth, internalAuthEmail, rawPassword);
          createdUid = cred.user.uid;
          await updateProfile(cred.user, { displayName: finalDisplayName }).catch(() => {});
        } catch (authErr: any) {
          const code = authErr?.code;
          if (code === 'auth/email-already-in-use') {
            notify.warning(`שם המשתמש "${cleanUsername}" כבר קיים במערכת האימות. בחר שם משתמש אחר.`);
            return;
          }
          if (code === 'auth/operation-not-allowed') {
            notify.error('כניסה בסיסמה טרם הופעלה בהגדרות ספקי האימות (Email/Password).');
            return;
          }
          if (code === 'auth/weak-password') {
            notify.warning('הסיסמה חלשה מדי. בחר סיסמה חזקה יותר (לפחות 8 תווים).');
            return;
          }
          throw authErr;
        } finally {
          await signOut(secondaryAuth).catch(() => {});
        }

        // 3. Save non-secret user profile in users/{uid} (NO plaintext password or hash)
        await setDoc(doc(db, 'users', createdUid), {
          uid: createdUid,
          email: internalAuthEmail,
          username: cleanUsername,
          ...(hasValidLinkedGmail ? { linkedGmail: cleanLinkedGmail } : {}),
          authMethod: resolvedAuthMethod,
          displayName: finalDisplayName,
          role: finalRole,
          status: 'active',
          group: targetGrp.name,
          groupId: targetGrp.id,
          isPreRegisteredByAdmin: true,
          createdByAdminUid: user.uid,
          permissions: defaultPermissions,
          createdAt: serverTimestamp(),
          passwordUpdatedAt: serverTimestamp(),
          lastLogin: null
        });

        // 4. Save salted scrypt hash + username metadata in isolated Admin-only collection user_credentials/{uid}
        await setDoc(doc(db, 'user_credentials', createdUid), {
          uid: createdUid,
          username: cleanUsername,
          authEmail: internalAuthEmail,
          ...(hasValidLinkedGmail ? { linkedGmail: cleanLinkedGmail } : {}),
          displayName: finalDisplayName,
          group: targetGrp.name,
          groupId: targetGrp.id,
          passwordHash: hashedCred.hash,
          passwordSalt: hashedCred.salt,
          hashAlgorithm: hashedCred.algorithm,
          createdByAdminUid: user.uid,
          createdByAdminEmail: user.email || '',
          createdAt: serverTimestamp(),
          passwordUpdatedAt: serverTimestamp()
        });

        setCreatedUserCredentialsBanner({
          username: cleanUsername,
          displayName: finalDisplayName,
          group: targetGrp.name,
          password: rawPassword,
          ...(hasValidLinkedGmail ? { linkedGmail: cleanLinkedGmail } : {})
        });
        setIsAddUserModalOpen(false);
        setNewUserUsername('');
        setNewUserPassword('');
        setNewUserPasswordConfirm('');
        setShowNewUserPassword(false);
        setNewUserEmail('');
        setNewUserName('');
        setNewUserGroup('');
        setNewUserRole('user');
        setToast({
          message: hasValidLinkedGmail
            ? `המשתמש "${finalDisplayName}" (@${cleanUsername} + ${cleanLinkedGmail}) נוצר בהצלחה עבור קבוצת "${targetGrp.name}".`
            : `המשתמש "${finalDisplayName}" (@${cleanUsername}) נוצר בהצלחה עבור קבוצת "${targetGrp.name}" עם הצפנת סיסמה מאובטחת.`,
          type: 'success'
        });
        setTimeout(() => setToast(null), 5000);
        return;
      }

      // Google (Gmail) pre-registration flow
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes('@')) {
        notify.warning('נא להזין כתובת Gmail תקינה');
        return;
      }

      if (isSuperAdmin) {
        const q = query(collection(db, 'users'), where('email', '==', cleanEmail));
        const snap = await getDocs(q);
        if (!snap.empty) {
          notify.warning('משתמש עם כתובת Gmail זו כבר מוגדר במערכת');
          return;
        }
      } else {
        const existsInGroup = users.some(u => (u.email || '').trim().toLowerCase() === cleanEmail);
        if (existsInGroup) {
          notify.warning('משתמש עם כתובת Gmail זו כבר מוגדר בקבוצה זו');
          return;
        }
      }

      const finalDisplayName = (displayName || '').trim() || cleanEmail.split('@')[0];

      await addDoc(collection(db, 'users'), {
        email: cleanEmail,
        authMethod: 'google',
        displayName: finalDisplayName,
        role: finalRole,
        status: 'active',
        group: targetGrp.name,
        groupId: targetGrp.id,
        isPreRegisteredByAdmin: true,
        createdByAdminUid: user.uid,
        permissions: defaultPermissions,
        createdAt: serverTimestamp(),
        lastLogin: null
      });
      setIsAddUserModalOpen(false);
      setNewUserEmail('');
      setNewUserName('');
      setNewUserGroup('');
      setNewUserRole('user');
      setToast({
        message: isGroupAdminRole
          ? `מנהל הקבוצה (ADMIN) "${finalDisplayName}" (${cleanEmail}) נוסף עבור קבוצת "${targetGrp.name}" בלבד!`
          : `המשתמש "${finalDisplayName}" (${cleanEmail}) נוסף לקבוצת "${targetGrp.name}" וכעת מורשה להתחבר`,
        type: 'success'
      });
      setTimeout(() => setToast(null), 4000);
    } catch (error: any) {
      if (error?.message && !String(error?.code || '').startsWith('permission')) {
        notify.error(error.message);
      } else {
        handleFirestoreError(error, OperationType.CREATE, 'users');
      }
    } finally {
      setIsCreatingUser(false);
    }
  };

  const handleUpdatePasswordUserPassword = async (targetUser: SystemUser) => {
    if (!isAdmin || !user) return;
    const uname = targetUser.username || extractUsernameFromEmail(targetUser.email);
    if (!uname) {
      notify.error('לא ניתן לעדכן סיסמה למשתמש Google.');
      return;
    }
    if (!editCurrentPassword) {
      notify.warning('נא להזין את הסיסמה הנוכחית של המשתמש כדי לעדכן לסיסמה חדשה.');
      return;
    }
    if (editNewPassword.length < 8) {
      notify.warning('הסיסמה החדשה חייבת להכיל לפחות 8 תווים.');
      return;
    }
    if (editNewPassword !== editNewPasswordConfirm) {
      notify.warning('הסיסמה החדשה ואימות הסיסמה אינם תואמים.');
      return;
    }

    setIsUpdatingUserPassword(true);
    const secondaryAuth = getSecondaryAuth();
    try {
      const authEmail = usernameToInternalEmail(uname);
      const hashedCred = await hashPasswordOnServer(editNewPassword);

      const cred = await signInWithEmailAndPassword(secondaryAuth, authEmail, editCurrentPassword);
      await updatePassword(cred.user, editNewPassword);

      const targetUid = targetUser.uid || targetUser.id;
      await setDoc(doc(db, 'user_credentials', targetUid), {
        uid: targetUid,
        username: uname,
        authEmail,
        displayName: targetUser.displayName || uname,
        group: targetUser.group || 'יזמים',
        groupId: targetUser.groupId || 'group-entrepreneurs',
        passwordHash: hashedCred.hash,
        passwordSalt: hashedCred.salt,
        hashAlgorithm: hashedCred.algorithm,
        updatedByAdminUid: user.uid,
        updatedByAdminEmail: user.email || '',
        passwordUpdatedAt: serverTimestamp()
      }, { merge: true });

      await updateDoc(doc(db, 'users', targetUid), {
        passwordUpdatedAt: serverTimestamp()
      });

      setCreatedUserCredentialsBanner({
        username: uname,
        displayName: targetUser.displayName || uname,
        group: targetUser.group || 'יזמים',
        password: editNewPassword
      });
      setEditCurrentPassword('');
      setEditNewPassword('');
      setEditNewPasswordConfirm('');
      setToast({ message: `הסיסמה של @${uname} עודכנה והוצפנה בהצלחה.`, type: 'success' });
      setTimeout(() => setToast(null), 4000);
    } catch (err: any) {
      const code = err?.code;
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
        notify.error('הסיסמה הנוכחית שהוזנה אינה נכונה.');
      } else {
        notify.error(err?.message || 'שגיאה בעדכון הסיסמה');
      }
    } finally {
      await signOut(secondaryAuth).catch(() => {});
      setIsUpdatingUserPassword(false);
    }
  };

  const syncUserItemsToGroup = async (targetUserId: string, groupName: string, gId: string) => {
    try {
      const targetUser = users.find(u => u.id === targetUserId || u.uid === targetUserId);
      const targetUid = targetUser?.uid || targetUserId;
      const targetEmail = targetUser?.email?.toLowerCase() || '';
      const isTargetAdmin = targetEmail === '061albert@gmail.com' || targetUser?.role === 'admin';

      const batch = writeBatch(db);
      let opsCount = 0;

      const affectedRecipeIds = new Set<string>();
      rawRecipes.forEach(r => {
        if (!r.id) return;
        const matchesUser =
          r.userId === targetUserId ||
          r.userId === targetUid ||
          (targetEmail && r.creatorEmail?.toLowerCase() === targetEmail) ||
          (isTargetAdmin && !r.userId);
        if (matchesUser && (r.group !== groupName || r.groupId !== gId)) {
          affectedRecipeIds.add(r.id);
          if (opsCount < 450) {
            batch.update(doc(db, 'recipes', r.id), { group: groupName, groupId: gId });
            opsCount++;
          }
        }
      });

      const affectedFoodIds = new Set<string>();
      rawFoods.forEach(f => {
        if (!f.id || (f.source !== 'USER' && f.source !== 'recipe' && !f.userId)) return;
        const matchesUser =
          f.userId === targetUserId ||
          f.userId === targetUid ||
          (targetEmail && f.creatorEmail?.toLowerCase() === targetEmail);
        if (matchesUser && (f.group !== groupName || f.groupId !== gId)) {
          affectedFoodIds.add(f.id);
          if (opsCount < 450) {
            batch.update(doc(db, 'foods', f.id), { group: groupName, groupId: gId });
            opsCount++;
          }
        }
      });

      if (opsCount > 0) {
        await batch.commit();
      }
      if (affectedRecipeIds.size > 0) {
        setRawRecipes(prev => prev.map(r => (r.id && affectedRecipeIds.has(r.id)) ? { ...r, group: groupName, groupId: gId } : r));
        setRecipes(prev => prev.map(r => (r.id && affectedRecipeIds.has(r.id)) ? { ...r, group: groupName, groupId: gId } : r));
      }
      if (affectedFoodIds.size > 0) {
        setRawFoods(prev => prev.map(f => affectedFoodIds.has(f.id) ? { ...f, group: groupName, groupId: gId } : f));
        setFoods(prev => prev.map(f => affectedFoodIds.has(f.id) ? { ...f, group: groupName, groupId: gId } : f));
      }
    } catch (syncErr) {
      console.warn('Could not sync user items to new group:', syncErr);
    }
  };

  const handleUpdateUserPermissions = async (
    userId: string, 
    permissions: UserPermissions,
    extraData?: Partial<SystemUser>
  ) => {
    try {
      const updates: any = { permissions };
      if (extraData) {
        updates.aiAnalysisLimit = extraData.aiAnalysisLimit !== undefined ? extraData.aiAnalysisLimit : null;
        updates.recipeCreationLimit = extraData.recipeCreationLimit !== undefined ? extraData.recipeCreationLimit : null;
        updates.isSupportAllowed = extraData.isSupportAllowed !== undefined ? extraData.isSupportAllowed : true;
        updates.subscriptionDuration = extraData.subscriptionDuration !== undefined ? extraData.subscriptionDuration : null;
        updates.disableServingScenario = extraData.disableServingScenario !== undefined ? extraData.disableServingScenario : false;
        updates.allowStandardName = extraData.allowStandardName !== undefined ? extraData.allowStandardName : false;
        if (isSuperAdmin && extraData.group !== undefined) {
          updates.group = extraData.group;
          updates.groupId = extraData.groupId || groups.find(g => g.name === extraData.group)?.id || (extraData.group === 'יזמים' ? 'group-entrepreneurs' : `group-${extraData.group}`);
        }
        // SuperAdmin (any group) or Group Admin (within own group, excluding SuperAdmin and self) can toggle between 'user' and 'group_admin'
        const isTargetSuperAdmin = extraData.email?.toLowerCase() === '061albert@gmail.com';
        const canChangeTargetRole =
          !isTargetSuperAdmin &&
          userId !== user?.uid &&
          (isSuperAdmin || isGroupAdmin);
        if (canChangeTargetRole && extraData.role && (extraData.role === 'user' || extraData.role === 'group_admin')) {
          updates.role = extraData.role;
          if (extraData.role === 'group_admin') {
            updates.permissions = {
              ...permissions,
              dashboard: 'write',
              recipes: 'write',
              foods: 'write',
              maintenance: 'write',
              labelCheck: 'write',
              users: 'write',
              settings: 'write',
              help: 'write',
              tickets: 'write'
            };
          } else {
            updates.permissions = {
              ...permissions,
              users: 'none'
            };
          }
        }
        if (extraData.linkedGmail !== undefined) {
          const cleanLinked = extraData.linkedGmail.trim().toLowerCase();
          updates.linkedGmail = cleanLinked || '';
          if (extraData.authMethod === 'password' || extraData.authMethod === 'both' || isInternalUsernameEmail(extraData.email)) {
            updates.authMethod = cleanLinked ? 'both' : 'password';
          }
        }
      }
      await updateDoc(doc(db, 'users', userId), updates);
      // Keep any linked Gmail shadow profile in sync with permissions/group/role changes
      const linkedShadow = users.find(u => u.linkedPasswordUid === userId);
      if (linkedShadow && linkedShadow.id) {
        const shadowUpdates: any = { ...updates };
        delete shadowUpdates.authMethod;
        await updateDoc(doc(db, 'users', linkedShadow.id), shadowUpdates).catch(() => {});
      }
      setUsers(prev => prev.map(u => {
        if (u.id === userId || u.uid === userId) return { ...u, ...updates };
        if (u.linkedPasswordUid === userId) {
          const shadowUpdates = { ...updates };
          delete shadowUpdates.authMethod;
          return { ...u, ...shadowUpdates };
        }
        return u;
      }));
      if (currentUserProfile && (currentUserProfile.id === userId || currentUserProfile.uid === userId || user?.uid === userId)) {
        setCurrentUserProfile(prev => prev ? { ...prev, ...updates } : prev);
      }
      if (updates.group && updates.groupId) {
        await syncUserItemsToGroup(userId, updates.group, updates.groupId);
      }
      setUserToEditPermissions(null);
      setToast({ message: 'פרטי המשתמש, תפקיד הניהול, שיוך הקבוצה וההרשאות עודכנו בהצלחה', type: 'success' });
      setTimeout(() => setToast(null), 3000);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
    }
  };

  const handleToggleGroupAdminRole = async (targetUser: SystemUser) => {
    if (!isAdmin || !user) return;
    const targetId = targetUser.id || targetUser.uid;
    if (!targetId) return;
    if (targetUser.email?.toLowerCase() === '061albert@gmail.com') {
      notify.warning('לא ניתן לשנות את הרשאת מנהל המערכת הראשי');
      return;
    }
    if (targetId === user.uid) {
      notify.warning('לא ניתן לשנות את תפקיד הניהול של עצמך');
      return;
    }

    const currentlyGroupAdmin = targetUser.role === 'group_admin' || targetUser.role === 'admin';
    const nextRole: 'user' | 'group_admin' = currentlyGroupAdmin ? 'user' : 'group_admin';
    const grpName = targetUser.group || currentUserProfile?.group || 'יזמים';

    const confirmMsg = nextRole === 'group_admin'
      ? `להפוך את ${targetUser.displayName || targetUser.email} למנהל קבוצת "${grpName}"?\nמנהל קבוצה יכול לבצע ולהעלות גיבויים, להוסיף/להסיר משתמשים ולנהל הרשאות עבור קבוצה זו בלבד.`
      : `להסיר את הרשאת מנהל הקבוצה מ-${targetUser.displayName || targetUser.email} ולהחזירו למשתמש רגיל?`;

    if (!window.confirm(confirmMsg)) return;

    const nextPermissions: UserPermissions = nextRole === 'group_admin'
      ? {
          dashboard: 'write',
          recipes: 'write',
          foods: 'write',
          maintenance: 'write',
          labelCheck: 'write',
          users: 'write',
          settings: 'write',
          help: 'write',
          tickets: 'write'
        }
      : {
          ...(targetUser.permissions || {
            dashboard: 'read',
            recipes: 'write',
            foods: 'write',
            maintenance: 'read',
            labelCheck: 'write',
            settings: 'none',
            help: 'read',
            tickets: 'write'
          }),
          users: 'none',
          settings: 'none'
        };

    try {
      const updates = { role: nextRole, permissions: nextPermissions };
      await updateDoc(doc(db, 'users', targetId), updates);
      setUsers(prev => prev.map(u => (u.id === targetId || u.uid === targetId) ? { ...u, ...updates } : u));
      setToast({
        message: nextRole === 'group_admin'
          ? `${targetUser.displayName || targetUser.email} הוגדר בהצלחה כמנהל קבוצת "${grpName}"`
          : `הרשאת מנהל הקבוצה הוסרה מ-${targetUser.displayName || targetUser.email}`,
        type: 'success'
      });
      setTimeout(() => setToast(null), 3500);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${targetId}`);
    }
  };

  const handleQuickAssignUserGroup = async (userId: string, groupName: string, groupId?: string) => {
    if (!isSuperAdmin) {
      setToast({ message: 'רק מנהל המערכת הראשי (Albert) מורשה להעביר משתמשים בין קבוצות', type: 'warning' });
      setTimeout(() => setToast(null), 3000);
      return;
    }
    try {
      const gId = groupId || groups.find(g => g.name === groupName)?.id || (groupName === 'יזמים' ? 'group-entrepreneurs' : `group-${groupName}`);
      const updates = {
        group: groupName,
        groupId: gId
      };
      await updateDoc(doc(db, 'users', userId), updates);
      setUsers(prev => prev.map(u => (u.id === userId || u.uid === userId) ? { ...u, ...updates } : u));
      if (currentUserProfile && (currentUserProfile.id === userId || currentUserProfile.uid === userId || user?.uid === userId)) {
        setCurrentUserProfile(prev => prev ? { ...prev, ...updates } : prev);
      }
      await syncUserItemsToGroup(userId, groupName, gId);
      setToast({ message: `המשתמש שוייך בהצלחה לקבוצת "${groupName}"`, type: 'success' });
      setTimeout(() => setToast(null), 3000);
    } catch (error) {
      console.error('Error assigning user to group:', error);
      setToast({ message: 'שגיאה בשיוך המשתמש לקבוצה', type: 'error' });
      setTimeout(() => setToast(null), 3000);
    }
  };

  // --- Backup & Restore System for Recipes & Added Ingredients (ADMIN Only) ---
  const effectiveBackupGroupScope = useMemo(() => {
    if (!isSuperAdmin) {
      return (currentUserProfile?.group || 'יזמים').trim();
    }
    return backupScopeGroup;
  }, [isSuperAdmin, backupScopeGroup, currentUserProfile?.group]);

  const backupFilteredRecipes = useMemo(() => {
    if (!isAdmin) return [];
    const baseList = isSuperAdmin ? rawRecipes : recipes;
    if (isSuperAdmin && effectiveBackupGroupScope === 'all') {
      return baseList;
    }
    return baseList.filter(r => (r.group || 'יזמים').trim() === effectiveBackupGroupScope.trim());
  }, [isAdmin, isSuperAdmin, rawRecipes, recipes, effectiveBackupGroupScope]);

  const backupFilteredFoods = useMemo(() => {
    if (!isAdmin) return [];
    const baseList = isSuperAdmin ? rawFoods : foods;
    const scopeTrimmed = effectiveBackupGroupScope.trim();
    const targetGroupObj = groups.find(g => g.name.trim() === scopeTrimmed);
    const targetGroupId = targetGroupObj?.id || (!isSuperAdmin ? currentUserProfile?.groupId : undefined);

    // Build set of member UIDs & emails belonging to the target group (for strict group-user attribution)
    const groupMemberUids = new Set<string>();
    const groupMemberEmails = new Set<string>();
    if (scopeTrimmed !== 'all') {
      users.forEach(u => {
        const uGrp = (u.group || 'יזמים').trim();
        const matchesGrp = uGrp === scopeTrimmed || (targetGroupId && u.groupId === targetGroupId);
        if (matchesGrp) {
          if (u.uid) groupMemberUids.add(u.uid);
          if (u.id) groupMemberUids.add(u.id);
          if (u.email) groupMemberEmails.add(u.email.toLowerCase());
        }
      });
    }

    return baseList.filter(f => {
      const src = (f.source || '').trim().toUpperCase();
      const idStr = String(f.id || '');
      // Always exclude standard national/system food catalogs (USDA, IL, ISR, MOH)
      if (src === 'USDA' || src === 'ISR' || src === 'IL' || idStr.startsWith('moh-')) return false;
      // Exclude global public XML catalog foods that were not created by a user as a custom/group ingredient
      if (f.isPublic && src !== 'USER' && src !== 'RECIPE') return false;

      const isUserOrRecipeFood = src === 'USER' || src === 'RECIPE' || Boolean(f.userId);
      if (!isUserOrRecipeFood && !includeCustomSourceFoodsInBackup) return false;
      if (isSuperAdmin && scopeTrimmed === 'all') return true;

      const foodGroupMatches =
        (f.group || 'יזמים').trim() === scopeTrimmed ||
        Boolean(targetGroupId && f.groupId === targetGroupId);
      if (!foodGroupMatches) return false;

      // If this group has resolved members and food has a creator, ensure it was created by a group member or belongs to the group
      if (f.userId && groupMemberUids.size > 0 && !groupMemberUids.has(f.userId)) {
        const creatorEmailMatch = f.creatorEmail && groupMemberEmails.has(f.creatorEmail.toLowerCase());
        if (!creatorEmailMatch && !f.groupId) return false;
      }
      return true;
    });
  }, [isAdmin, isSuperAdmin, rawFoods, foods, effectiveBackupGroupScope, includeCustomSourceFoodsInBackup, groups, users, currentUserProfile?.groupId]);

  useEffect(() => {
    if (!isAuthReady || !user || !isAdmin) {
      setCloudBackups([]);
      return;
    }
    if (!isSuperAdmin && !currentUserProfile) {
      return;
    }

    if (isSuperAdmin) {
      const q = query(collection(db, 'system_backups'));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as any));
        list.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
        setCloudBackups(list);
      }, (err) => {
        console.warn('Could not listen to system_backups:', err);
      });
      return () => unsubscribe();
    }

    const myGrp = (currentUserProfile?.group || 'יזמים').trim();
    const myGrpId = currentUserProfile?.groupId || 'group-entrepreneurs';
    const byGroupIdMap = new Map<string, any>();
    const byGroupNameMap = new Map<string, any>();

    const publishMerged = () => {
      const merged = new Map<string, any>();
      byGroupIdMap.forEach((v, k) => merged.set(k, v));
      byGroupNameMap.forEach((v, k) => merged.set(k, v));
      const list = Array.from(merged.values());
      list.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
      setCloudBackups(list);
    };

    const unsub1 = onSnapshot(
      query(collection(db, 'system_backups'), where('groupId', '==', myGrpId)),
      (snapshot) => {
        byGroupIdMap.clear();
        snapshot.docs.forEach(d => byGroupIdMap.set(d.id, { id: d.id, ...d.data() }));
        publishMerged();
      },
      (err) => console.warn('Could not listen to system_backups (groupId):', err)
    );

    const unsub2 = onSnapshot(
      query(collection(db, 'system_backups'), where('group', '==', myGrp)),
      (snapshot) => {
        byGroupNameMap.clear();
        snapshot.docs.forEach(d => byGroupNameMap.set(d.id, { id: d.id, ...d.data() }));
        publishMerged();
      },
      (err) => console.warn('Could not listen to system_backups (group):', err)
    );

    return () => {
      unsub1();
      unsub2();
    };
  }, [isAuthReady, user?.uid, isAdmin, isSuperAdmin, currentUserProfile?.group, currentUserProfile?.groupId]);

  const handleDownloadBackupJson = async (options?: { forcePlain?: boolean }) => {
    if (!isAdmin || isExportingBackup) return;
    const useEncryption = !options?.forcePlain && encryptBackupEnabled;
    if (useEncryption) {
      if (!backupEncryptPassword || backupEncryptPassword.length < 6) {
        setToast({ message: 'להורדת קובץ גיבוי מוצפן יש להזין סיסמה באורך 6 תווים לפחות', type: 'warning' });
        setTimeout(() => setToast(null), 4000);
        return;
      }
      if (backupEncryptPassword !== backupEncryptPasswordConfirm) {
        setToast({ message: 'אימות הסיסמה אינו תואם — אנא וודא ששתי הסיסמאות זהות', type: 'warning' });
        setTimeout(() => setToast(null), 4000);
        return;
      }
    }

    setIsExportingBackup(true);
    try {
      const now = new Date();
      const dateSlug = now.toISOString().slice(0, 19).replace(/[:T]/g, '-');
      const groupSlug = effectiveBackupGroupScope === 'all' ? 'all-groups' : effectiveBackupGroupScope;
      const payload = {
        backupType: 'nutricalc_recipes_and_ingredients_backup',
        version: '3.0',
        createdAt: now.toISOString(),
        createdByEmail: user?.email || '',
        createdByRole: isSuperAdmin ? 'super_admin' : 'group_admin',
        scopeGroup: effectiveBackupGroupScope,
        recipesCount: backupFilteredRecipes.length,
        foodsCount: backupFilteredFoods.length,
        recipes: backupFilteredRecipes,
        foods: backupFilteredFoods
      };

      const outputObj = useEncryption
        ? await encryptBackupPayload(payload, backupEncryptPassword)
        : payload;
      const fileName = useEncryption
        ? `nutricalc-backup-${groupSlug}-${dateSlug}.enc.json`
        : `nutricalc-backup-${groupSlug}-${dateSlug}.json`;

      const blob = new Blob([JSON.stringify(outputObj, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      if (useEncryption) {
        setBackupEncryptPassword('');
        setBackupEncryptPasswordConfirm('');
      }

      setToast({
        message: useEncryption
          ? `קובץ גיבוי מוצפן (AES-256) הורד בהצלחה (${backupFilteredRecipes.length} מתכונים ו-${backupFilteredFoods.length} רכיבים)`
          : `קובץ הגיבוי הורד בהצלחה (${backupFilteredRecipes.length} מתכונים ו-${backupFilteredFoods.length} רכיבים)`,
        type: 'success'
      });
      setTimeout(() => setToast(null), 4500);
    } catch (err: any) {
      console.error('Error exporting backup file:', err);
      setToast({ message: err?.message || 'שגיאה ביצירת קובץ הגיבוי', type: 'error' });
      setTimeout(() => setToast(null), 4000);
    } finally {
      setIsExportingBackup(false);
    }
  };

  const handleCreateCloudBackupSnapshot = async () => {
    if (!isAdmin || !user || isCreatingCloudBackup) return;
    setIsCreatingCloudBackup(true);
    try {
      const nowIso = new Date().toISOString();
      const targetGroupName = effectiveBackupGroupScope === 'all' ? (currentUserProfile?.group || 'יזמים') : effectiveBackupGroupScope;
      const targetGroupId = groups.find(g => g.name === targetGroupName)?.id || currentUserProfile?.groupId || 'group-entrepreneurs';

      const recipesJson = JSON.stringify(backupFilteredRecipes);
      const foodsJson = JSON.stringify(backupFilteredFoods);
      const combinedPayloadJson = JSON.stringify({
        recipes: backupFilteredRecipes,
        foods: backupFilteredFoods
      });
      const sizeBytes = new TextEncoder().encode(combinedPayloadJson).length;

      // Firestore max doc size is 1 MiB. For backups > 650 KB, split cleanly into chunk sub-documents.
      const SINGLE_DOC_THRESHOLD_BYTES = 650_000;
      const CHUNK_CHAR_LIMIT = 450_000;

      if (sizeBytes <= SINGLE_DOC_THRESHOLD_BYTES) {
        await addDoc(collection(db, 'system_backups'), {
          createdAt: nowIso,
          createdByUid: user.uid,
          createdByEmail: user.email || '',
          createdByName: currentUserProfile?.displayName || user.displayName || user.email || 'ADMIN',
          scopeGroup: effectiveBackupGroupScope,
          group: targetGroupName,
          groupId: targetGroupId,
          recipesCount: backupFilteredRecipes.length,
          foodsCount: backupFilteredFoods.length,
          sizeBytes,
          isChunked: false,
          chunkCount: 0,
          recipesJson,
          foodsJson
        });
      } else {
        const chunks: string[] = [];
        for (let i = 0; i < combinedPayloadJson.length; i += CHUNK_CHAR_LIMIT) {
          chunks.push(combinedPayloadJson.slice(i, i + CHUNK_CHAR_LIMIT));
        }

        const parentRef = await addDoc(collection(db, 'system_backups'), {
          createdAt: nowIso,
          createdByUid: user.uid,
          createdByEmail: user.email || '',
          createdByName: currentUserProfile?.displayName || user.displayName || user.email || 'ADMIN',
          scopeGroup: effectiveBackupGroupScope,
          group: targetGroupName,
          groupId: targetGroupId,
          recipesCount: backupFilteredRecipes.length,
          foodsCount: backupFilteredFoods.length,
          sizeBytes,
          isChunked: true,
          chunkCount: chunks.length
        });

        const BATCH_LIMIT = 400;
        for (let i = 0; i < chunks.length; i += BATCH_LIMIT) {
          const batch = writeBatch(db);
          chunks.slice(i, i + BATCH_LIMIT).forEach((chunkData, offset) => {
            const idx = i + offset;
            batch.set(doc(db, 'system_backups', parentRef.id, 'chunks', String(idx)), {
              index: idx,
              data: chunkData
            });
          });
          await batch.commit();
        }
      }

      setToast({
        message: `נקודת שחזור בענן נשמרה בהצלחה (${backupFilteredRecipes.length} מתכונים, ${backupFilteredFoods.length} רכיבים • ${formatByteSize(sizeBytes)})`,
        type: 'success'
      });
      setTimeout(() => setToast(null), 4000);
    } catch (error) {
      console.error('Error creating cloud backup snapshot:', error);
      setToast({ message: 'שגיאה בשמירת נקודת השחזור בענן. מומלץ להוריד קובץ גיבוי מוצפן למחשב/ענן הארגוני.', type: 'error' });
      setTimeout(() => setToast(null), 4500);
    } finally {
      setIsCreatingCloudBackup(false);
    }
  };

  const handleDeleteCloudBackup = async (backupDoc: any) => {
    if (!isAdmin) return;
    const backupId = typeof backupDoc === 'string' ? backupDoc : backupDoc?.id;
    if (!backupId) return;
    try {
      if (backupDoc?.isChunked) {
        const chunksSnap = await getDocs(collection(db, 'system_backups', backupId, 'chunks'));
        if (!chunksSnap.empty) {
          const batch = writeBatch(db);
          chunksSnap.docs.forEach(d => batch.delete(d.ref));
          await batch.commit();
        }
      }
      await deleteDoc(doc(db, 'system_backups', backupId));
      setToast({ message: 'נקודת הגיבוי בענן נמחקה', type: 'info' });
      setTimeout(() => setToast(null), 3000);
    } catch (error) {
      console.error('Error deleting cloud backup:', error);
      setToast({ message: 'שגיאה במחיקת גיבוי הענן', type: 'error' });
      setTimeout(() => setToast(null), 3000);
    }
  };

  const handleBackupFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(String(event.target?.result || '{}'));

        if (isEncryptedBackupEnvelope(parsed)) {
          setPendingRestorePayload(null);
          setBackupDecryptPassword('');
          setBackupDecryptError(null);
          setPendingEncryptedBackup({
            fileName: file.name,
            envelope: parsed
          });
          return;
        }

        const parsedRecipes = Array.isArray(parsed.recipes) ? parsed.recipes : [];
        const parsedFoods = Array.isArray(parsed.foods) ? parsed.foods : [];
        if (parsedRecipes.length === 0 && parsedFoods.length === 0) {
          setToast({ message: 'קובץ הגיבוי אינו מכיל מתכונים או רכיבים לשחזור', type: 'warning' });
          setTimeout(() => setToast(null), 3500);
          return;
        }
        setPendingEncryptedBackup(null);
        setPendingRestorePayload({
          fileName: file.name,
          createdAt: parsed.createdAt || new Date().toISOString(),
          scopeGroup: parsed.scopeGroup || 'לא צוין',
          recipes: parsedRecipes,
          foods: parsedFoods
        });
      } catch (err) {
        console.error('Failed to parse backup JSON:', err);
        setToast({ message: 'קובץ הגיבוי אינו תקין (נדרש קובץ JSON או קובץ גיבוי מוצפן .enc.json שיוצא מהמערכת)', type: 'error' });
        setTimeout(() => setToast(null), 3500);
      } finally {
        if (backupFileInputRef.current) {
          backupFileInputRef.current.value = '';
        }
      }
    };
    reader.readAsText(file);
  };

  const handleDecryptPendingBackup = async () => {
    if (!pendingEncryptedBackup || isDecryptingBackup) return;
    setIsDecryptingBackup(true);
    setBackupDecryptError(null);
    try {
      const decrypted = await decryptBackupPayload(pendingEncryptedBackup.envelope, backupDecryptPassword);
      const parsedRecipes = Array.isArray(decrypted?.recipes) ? decrypted.recipes : [];
      const parsedFoods = Array.isArray(decrypted?.foods) ? decrypted.foods : [];
      if (parsedRecipes.length === 0 && parsedFoods.length === 0) {
        setBackupDecryptError('הקובץ פוענח אך אינו מכיל מתכונים או רכיבים לשחזור');
        return;
      }
      setPendingRestorePayload({
        fileName: `${pendingEncryptedBackup.fileName} (פוענח AES-256)`,
        createdAt: decrypted.createdAt || pendingEncryptedBackup.envelope.meta?.createdAt,
        scopeGroup: decrypted.scopeGroup || pendingEncryptedBackup.envelope.meta?.scopeGroup || 'לא צוין',
        recipes: parsedRecipes,
        foods: parsedFoods
      });
      setPendingEncryptedBackup(null);
      setBackupDecryptPassword('');
    } catch (err: any) {
      setBackupDecryptError(err?.message || 'סיסמת הפענוח שגויה');
    } finally {
      setIsDecryptingBackup(false);
    }
  };

  const handlePrepareCloudRestore = async (backupDoc: any) => {
    try {
      let parsedRecipes: Recipe[] = [];
      let parsedFoods: Food[] = [];

      if (backupDoc.isChunked) {
        const chunksSnap = await getDocs(collection(db, 'system_backups', backupDoc.id, 'chunks'));
        const orderedChunks = chunksSnap.docs
          .map(d => d.data() as { index: number; data: string })
          .sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
        const combinedJson = orderedChunks.map(c => c.data || '').join('');
        const parsed = JSON.parse(combinedJson);
        parsedRecipes = Array.isArray(parsed.recipes) ? parsed.recipes : [];
        parsedFoods = Array.isArray(parsed.foods) ? parsed.foods : [];
      } else {
        parsedRecipes = backupDoc.recipesJson ? JSON.parse(backupDoc.recipesJson) : (Array.isArray(backupDoc.recipes) ? backupDoc.recipes : []);
        parsedFoods = backupDoc.foodsJson ? JSON.parse(backupDoc.foodsJson) : (Array.isArray(backupDoc.foods) ? backupDoc.foods : []);
      }

      setPendingEncryptedBackup(null);
      setPendingRestorePayload({
        fileName: `נקודת שחזור בענן (${new Date(backupDoc.createdAt).toLocaleString('he-IL')})`,
        createdAt: backupDoc.createdAt,
        scopeGroup: backupDoc.scopeGroup || backupDoc.group || 'יזמים',
        recipes: parsedRecipes,
        foods: parsedFoods
      });
    } catch (err) {
      console.error('Error parsing cloud backup snapshot:', err);
      setToast({ message: 'שגיאה בקריאת נתוני גיבוי הענן', type: 'error' });
      setTimeout(() => setToast(null), 3000);
    }
  };

  const handleConfirmRestoreBackup = async () => {
    if (!isAdmin || !user || !pendingRestorePayload || isRestoringBackup) return;
    setIsRestoringBackup(true);
    try {
      const adminGrp = (currentUserProfile?.group || 'יזמים').trim();
      const adminGrpId = currentUserProfile?.groupId || groups.find(g => g.name === adminGrp)?.id || 'group-entrepreneurs';

      // Track existing IDs belonging to the current group so Group Admins never collide with another group's doc ID
      const existingGroupRecipeIds = new Set(recipes.map(r => r.id).filter(Boolean));
      const existingGroupFoodIds = new Set(foods.filter(f => (f.group || 'יזמים').trim() === adminGrp || f.groupId === adminGrpId).map(f => f.id));

      const safeGroupSlug = adminGrpId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'grp';

      const recipesToRestore = pendingRestorePayload.recipes.map((r, idx) => {
        const targetGroup = isSuperAdmin ? (r.group || adminGrp) : adminGrp;
        const targetGroupId = isSuperAdmin
          ? (r.groupId || groups.find(g => g.name === targetGroup)?.id || 'group-entrepreneurs')
          : adminGrpId;
        const resolvedId = isSuperAdmin
          ? (r.id || `restored-recipe-${Date.now()}-${idx}`)
          : (r.id && existingGroupRecipeIds.has(r.id)
              ? r.id
              : `${safeGroupSlug}-rec-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`);
        return {
          ...r,
          id: resolvedId,
          group: targetGroup,
          groupId: targetGroupId,
          isPublic: isSuperAdmin ? Boolean(r.isPublic) : false,
          userId: isSuperAdmin ? (r.userId || user.uid) : user.uid
        };
      });

      const foodsToRestore = pendingRestorePayload.foods.map((f, idx) => {
        const targetGroup = isSuperAdmin ? (f.group || adminGrp) : adminGrp;
        const targetGroupId = isSuperAdmin
          ? (f.groupId || groups.find(g => g.name === targetGroup)?.id || 'group-entrepreneurs')
          : adminGrpId;
        const resolvedId = isSuperAdmin
          ? (f.id || `restored-food-${Date.now()}-${idx}`)
          : (f.id && existingGroupFoodIds.has(f.id)
              ? f.id
              : `${safeGroupSlug}-food-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`);
        return {
          ...f,
          id: resolvedId,
          group: targetGroup,
          groupId: targetGroupId,
          isPublic: isSuperAdmin ? Boolean(f.isPublic) : false,
          userId: isSuperAdmin ? (f.userId || user.uid) : user.uid
        };
      });

      const allOps: Array<{ col: 'recipes' | 'foods'; id: string; data: any }> = [
        ...recipesToRestore.map(r => ({ col: 'recipes' as const, id: r.id!, data: cleanFirestoreData(r) })),
        ...foodsToRestore.map(f => ({ col: 'foods' as const, id: f.id, data: cleanFirestoreData(f) }))
      ];

      setRestoreProgress({ current: 0, total: allOps.length });

      const CHUNK_SIZE = 350;
      for (let i = 0; i < allOps.length; i += CHUNK_SIZE) {
        const chunk = allOps.slice(i, i + CHUNK_SIZE);
        const batch = writeBatch(db);
        chunk.forEach(op => {
          batch.set(doc(db, op.col, op.id), op.data, { merge: true });
        });
        await batch.commit();
        setRestoreProgress({ current: Math.min(i + chunk.length, allOps.length), total: allOps.length });
      }

      setPendingRestorePayload(null);
      setToast({
        message: `השחזור הושלם בהצלחה! שוחזרו ${recipesToRestore.length} מתכונים ו-${foodsToRestore.length} רכיבים למסד הנתונים.`,
        type: 'success'
      });
      setTimeout(() => setToast(null), 5000);
    } catch (error) {
      console.error('Error restoring backup:', error);
      setToast({ message: 'שגיאה בשחזור הנתונים למסד הנתונים', type: 'error' });
      setTimeout(() => setToast(null), 4000);
    } finally {
      setIsRestoringBackup(false);
    }
  };

  const handleSaveGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupFormName.trim() || isSavingGroup) return;
    setIsSavingGroup(true);
    try {
      const trimmedName = groupFormName.trim();
      const trimmedDesc = groupFormDescription.trim();
      if (editingGroup) {
        const oldName = editingGroup.name;
        const groupId = editingGroup.id;
        const groupRef = doc(db, 'groups', groupId);
        const updates = {
          id: groupId,
          name: trimmedName,
          description: trimmedDesc,
          isDefault: Boolean(editingGroup.isDefault || groupId === 'group-entrepreneurs'),
          updatedAt: serverTimestamp()
        };

        // Use setDoc with merge: true so if document didn't exist in Firestore, it is created
        await setDoc(groupRef, updates, { merge: true });

        // Update local state immediately
        setGroups(prev => prev.map(g => g.id === groupId ? { ...g, ...updates } : g));

        // If group name changed, synchronize affected users, recipes, foods, and settings
        if (oldName !== trimmedName) {
          const defaultGrp = groups.find(g => g.isDefault || g.id === 'group-entrepreneurs');
          const isTargetDefault = editingGroup.isDefault || groupId === 'group-entrepreneurs';

          const affectedUsers = users.filter(u => 
            u.groupId === groupId || 
            u.group === oldName || 
            (isTargetDefault && (!u.group || u.group === 'יזמים' || u.group === defaultGrp?.name))
          );

          if (affectedUsers.length > 0) {
            try {
              const batch = writeBatch(db);
              affectedUsers.forEach(u => {
                const uId = u.uid || u.id;
                if (uId) {
                  batch.update(doc(db, 'users', uId), { 
                    group: trimmedName,
                    groupId: groupId 
                  });
                }
              });
              await batch.commit();
            } catch (batchErr) {
              console.warn('Could not batch update user docs for renamed group:', batchErr);
            }

            setUsers(prev => prev.map(u => 
              (u.groupId === groupId || u.group === oldName || (isTargetDefault && (!u.group || u.group === 'יזמים' || u.group === defaultGrp?.name)))
                ? { ...u, group: trimmedName, groupId: groupId }
                : u
            ));
          }

          // Update current user profile if in this group
          if (currentUserProfile && (currentUserProfile.groupId === groupId || currentUserProfile.group === oldName || (isTargetDefault && (!currentUserProfile.group || currentUserProfile.group === 'יזמים')))) {
            setCurrentUserProfile(prev => prev ? { ...prev, group: trimmedName, groupId: groupId } : prev);
          }

          // Update recipes & foods in memory and persist in Firestore
          setRecipes(prev => prev.map(r => (r.groupId === groupId || r.group === oldName) ? { ...r, group: trimmedName, groupId: groupId } : r));
          setFoods(prev => prev.map(f => (f.groupId === groupId || f.group === oldName) ? { ...f, group: trimmedName, groupId: groupId } : f));

          // Also persist group name update to recipes in Firestore in background
          try {
            const affectedRecipes = recipes.filter(r => r.groupId === groupId || r.group === oldName);
            if (affectedRecipes.length > 0) {
              const rBatch = writeBatch(db);
              affectedRecipes.slice(0, 300).forEach(r => {
                if (r.id) {
                  rBatch.update(doc(db, 'recipes', r.id), { group: trimmedName, groupId: groupId });
                }
              });
              await rBatch.commit();
            }
          } catch (rErr) {
            console.warn('Could not batch update recipes in Firestore:', rErr);
          }

          // Also persist group name update to user foods in Firestore in background
          try {
            const affectedFoods = foods.filter(f => (f.groupId === groupId || f.group === oldName) && (f.source === 'USER' || f.userId));
            if (affectedFoods.length > 0) {
              const fBatch = writeBatch(db);
              affectedFoods.slice(0, 300).forEach(f => {
                if (f.id) {
                  fBatch.update(doc(db, 'foods', f.id), { group: trimmedName, groupId: groupId });
                }
              });
              await fBatch.commit();
            }
          } catch (fErr) {
            console.warn('Could not batch update foods in Firestore:', fErr);
          }

          // Sync group_settings doc
          try {
            const groupSettingsRef = doc(db, 'group_settings', groupId);
            await setDoc(groupSettingsRef, {
              groupId: groupId,
              groupName: trimmedName,
              updatedAt: serverTimestamp()
            }, { merge: true });
          } catch (settingsErr) {
            console.warn('Could not sync group_settings for renamed group:', settingsErr);
          }
        }

        setToast({ message: `קבוצת "${trimmedName}" עודכנה בהצלחה`, type: 'success' });
      } else {
        const newGroupId = `group-${Date.now()}`;
        const newGroupData = {
          id: newGroupId,
          name: trimmedName,
          description: trimmedDesc,
          isDefault: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        };
        await setDoc(doc(db, 'groups', newGroupId), newGroupData);
        setGroups(prev => [...prev, newGroupData]);
        setNewUserGroup(trimmedName);
        setToast({ message: `קבוצת "${trimmedName}" נוצרה בהצלחה`, type: 'success' });
      }
      setIsGroupModalOpen(false);
      setEditingGroup(null);
      setGroupFormName('');
      setGroupFormDescription('');
      setTimeout(() => setToast(null), 3000);
    } catch (error: any) {
      console.error('Error saving group:', error);
      const errMsg = error?.message ? `: ${error.message}` : '';
      setToast({ message: `שגיאה בשמירת הקבוצה${errMsg}`, type: 'error' });
      setTimeout(() => setToast(null), 4000);
    } finally {
      setIsSavingGroup(false);
    }
  };

  const handleSetDefaultGroup = async (targetGroupId: string, targetGroupName: string) => {
    try {
      const batch = writeBatch(db);
      groups.forEach(g => {
        const shouldBeDefault = g.id === targetGroupId;
        batch.set(doc(db, 'groups', g.id), {
          id: g.id,
          name: g.name,
          description: g.description || '',
          isDefault: shouldBeDefault,
          updatedAt: serverTimestamp()
        }, { merge: true });
      });
      await batch.commit();
      const updated = groups.map(g => ({ ...g, isDefault: g.id === targetGroupId }));
      setGroups(updated);
      safeLocalStorageSetJSON('cached_groups', updated);
      setToast({ message: `קבוצת "${targetGroupName}" הוגדרה כקבוצת ברירת המחדל`, type: 'success' });
      setTimeout(() => setToast(null), 3000);
    } catch (error: any) {
      console.error('Error setting default group:', error);
      setToast({ message: 'שגיאה בעדכון קבוצת ברירת המחדל', type: 'error' });
      setTimeout(() => setToast(null), 3000);
    }
  };

  const handleDeleteGroup = async (groupId: string, groupName: string) => {
    if (groups.length <= 1) {
      notify.warning('לא ניתן למחוק את הקבוצה היחידה במערכת — חייבת להישאר לפחות קבוצה אחת פעילה');
      return;
    }
    const remainingGroups = groups.filter(g => g.id !== groupId && g.name !== groupName);
    const targetGrp = remainingGroups.find(g => g.isDefault) || remainingGroups[0];
    if (!targetGrp) {
      notify.warning('לא נמצאה קבוצה חלופית להעברת המשתמשים');
      return;
    }

    try {
      const affectedUsers = users.filter(u => u.groupId === groupId || u.group === groupName || (groupName === 'יזמים' && !u.group));
      if (affectedUsers.length > 0) {
        try {
          const batch = writeBatch(db);
          affectedUsers.forEach(u => {
            const uId = u.uid || u.id;
            if (uId) {
              batch.update(doc(db, 'users', uId), {
                group: targetGrp.name,
                groupId: targetGrp.id
              });
            }
          });
          await batch.commit();
        } catch (batchErr) {
          console.warn('Could not update user documents during group delete:', batchErr);
        }
      }

      // Also migrate recipes & foods that belonged to the deleted group
      try {
        const affectedRecipes = rawRecipes.filter(r => r.groupId === groupId || r.group === groupName || (groupName === 'יזמים' && !r.group));
        if (affectedRecipes.length > 0) {
          const rBatch = writeBatch(db);
          affectedRecipes.slice(0, 400).forEach(r => {
            if (r.id) {
              rBatch.update(doc(db, 'recipes', r.id), { group: targetGrp.name, groupId: targetGrp.id });
            }
          });
          await rBatch.commit();
        }
      } catch (rErr) {
        console.warn('Could not migrate recipes during group delete:', rErr);
      }

      try {
        const affectedFoods = rawFoods.filter(f => (f.groupId === groupId || f.group === groupName) && (f.source === 'USER' || f.userId));
        if (affectedFoods.length > 0) {
          const fBatch = writeBatch(db);
          affectedFoods.slice(0, 400).forEach(f => {
            if (f.id) {
              fBatch.update(doc(db, 'foods', f.id), { group: targetGrp.name, groupId: targetGrp.id });
            }
          });
          await fBatch.commit();
        }
      } catch (fErr) {
        console.warn('Could not migrate foods during group delete:', fErr);
      }

      // Ensure targetGrp is saved in Firestore and marked as default if needed
      const wasDeletedDefault = groups.find(g => g.id === groupId)?.isDefault || groupId === 'group-entrepreneurs';
      if (wasDeletedDefault || remainingGroups.length === 1) {
        await setDoc(doc(db, 'groups', targetGrp.id), {
          id: targetGrp.id,
          name: targetGrp.name,
          description: targetGrp.description || '',
          isDefault: true,
          updatedAt: serverTimestamp()
        }, { merge: true });
      }

      try {
        if (groupId === 'group-entrepreneurs' || groupName === 'יזמים') {
          await setDoc(doc(db, 'groups', 'group-entrepreneurs'), {
            id: 'group-entrepreneurs',
            name: 'יזמים',
            isDeleted: true,
            isDefault: false,
            updatedAt: serverTimestamp()
          }, { merge: true });
        } else {
          await deleteDoc(doc(db, 'groups', groupId));
        }
      } catch (delDocErr) {
        console.warn('Group doc might not have existed in Firestore:', delDocErr);
      }

      const nextGroups = remainingGroups.map((g, i) => (g.id === targetGrp.id && (wasDeletedDefault || remainingGroups.length === 1)) ? { ...g, isDefault: true } : g);
      setGroups(nextGroups);
      safeLocalStorageSetJSON('cached_groups', nextGroups);
      setUsers(prev => prev.map(u => (u.groupId === groupId || u.group === groupName || (groupName === 'יזמים' && !u.group)) ? { ...u, group: targetGrp.name, groupId: targetGrp.id } : u));
      setRawRecipes(prev => prev.map(r => (r.groupId === groupId || r.group === groupName) ? { ...r, group: targetGrp.name, groupId: targetGrp.id } : r));
      setRecipes(prev => prev.map(r => (r.groupId === groupId || r.group === groupName) ? { ...r, group: targetGrp.name, groupId: targetGrp.id } : r));
      if (currentUserProfile && (currentUserProfile.groupId === groupId || currentUserProfile.group === groupName)) {
        setCurrentUserProfile(prev => prev ? { ...prev, group: targetGrp.name, groupId: targetGrp.id } : prev);
      }
      setToast({ message: `קבוצת "${groupName}" הוסרה וכל המשתמשים והמתכונים שוייכו לקבוצת "${targetGrp.name}"`, type: 'success' });
      setTimeout(() => setToast(null), 3500);
    } catch (error: any) {
      console.error('Error deleting group:', error);
      const errMsg = error?.message ? `: ${error.message}` : '';
      setToast({ message: `שגיאה במחיקת הקבוצה${errMsg}`, type: 'error' });
      setTimeout(() => setToast(null), 4000);
    }
  };

  const handleToggleUserSuspension = async (userId: string, currentStatus?: string) => {
    try {
      const newStatus = currentStatus === 'suspended' ? 'active' : 'suspended';
      await updateDoc(doc(db, 'users', userId), { status: newStatus });
      const linkedShadow = users.find(u => u.linkedPasswordUid === userId);
      if (linkedShadow?.id) {
        await updateDoc(doc(db, 'users', linkedShadow.id), { status: newStatus }).catch(() => {});
      }
      if (userToEditPermissions && userToEditPermissions.id === userId) {
        setUserToEditPermissions({ ...userToEditPermissions, status: newStatus as any });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (!window.confirm('האם אתה בטוח שברצונך למחוק משתמש זה? פעולה זו אינה ניתנת לביטול.')) return;
    try {
      await deleteDoc(doc(db, 'users', userId));
      await deleteDoc(doc(db, 'user_credentials', userId)).catch(() => {});
      const linkedShadow = users.find(u => u.linkedPasswordUid === userId);
      if (linkedShadow?.id) {
        await deleteDoc(doc(db, 'users', linkedShadow.id)).catch(() => {});
      }
      setUserToEditPermissions(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${userId}`);
    }
  };

  const openDistributionModal = (type: 'recipe' | 'food', item: Recipe | Food) => {
    setDistributionItem({ type, item });
    setSelectedDistributedUserIds(item.distributedTo || []);
  };

  const handleSaveDistribution = async () => {
    if (!distributionItem || isSavingDistribution) return;
    setIsSavingDistribution(true);
    try {
      const { type, item } = distributionItem;
      const docId = item.id;
      if (!docId) return;
      const collectionName = type === 'recipe' ? 'recipes' : 'foods';
      const updates: any = {
        distributedTo: selectedDistributedUserIds,
        sharedWith: Array.from(new Set([...(item.sharedWith || []), ...selectedDistributedUserIds]))
      };
      if (type === 'recipe') {
        updates.updatedAt = serverTimestamp();
      } else {
        updates.last_synced_at = serverTimestamp();
      }
      await updateDoc(doc(db, collectionName, docId), updates);

      if (type === 'recipe') {
        setRecipes(prev => prev.map(r => r.id === docId ? { ...r, ...updates, updatedAt: new Date() } : r));
      } else {
        setFoods(prev => prev.map(f => f.id === docId ? { ...f, ...updates } : f));
      }

      setToast({ message: 'הרשאות העריכה הופצו בהצלחה לחברי הקבוצה', type: 'success' });
      setTimeout(() => setToast(null), 3000);
      setDistributionItem(null);
      setSelectedDistributedUserIds([]);
    } catch (error) {
      console.error('Error saving distribution:', error);
      notify.error('שגיאה בשמירת הפצת הרשאות');
    } finally {
      setIsSavingDistribution(false);
    }
  };

  const handleLogin = async () => {
    setLoginError(null);
    const provider = new GoogleAuthProvider();
    // Force account selection to help bypass some cache issues
    provider.setCustomParameters({ prompt: 'select_account' });
    
    try {
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      const code = error?.code;
      const isUserCancellation =
        code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request';

      if (!isUserCancellation) {
        console.error('Login error:', error);
      }

      let HebrewErrorMessage = 'שגיאה בהתחברות. אנא נסה שוב.';

      if (code === 'auth/popup-closed-by-user') {
        HebrewErrorMessage = 'חלון ההתחברות נסגר לפני סיום התהליך. אנא נסה שוב, וודא שאתה מאשר את ההתחברות בחלון שנפתח. אם החלון נסגר אוטומטית, מומלץ לפתוח את האפליקציה בלשונית חדשה.';
      } else if (code === 'auth/cancelled-popup-request') {
        HebrewErrorMessage = 'בקשת ההתחברות בוטלה. אנא המתן לסיום הפעולה הקודמת.';
      } else if (code === 'auth/popup-blocked') {
        HebrewErrorMessage = 'הדפדפן חסם את החלון הקופץ. אנא אפשר חלונות קופצים עבור אתר זה.';
      } else if (code === 'auth/unauthorized-domain') {
        HebrewErrorMessage = 'auth/unauthorized-domain'; // Keep this for the special UI block
      } else {
        HebrewErrorMessage = `שגיאה: ${code || error?.message || 'שגיאה לא ידועה'}`;
      }

      setLoginError(HebrewErrorMessage);
    }
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);

    const cleanUsername = normalizeUsername(loginUsername);
    if (!isValidUsername(cleanUsername)) {
      setLoginError('נא להזין שם משתמש תקין (אותיות באנגלית, ספרות או . _ -).');
      return;
    }
    if (!loginPassword || loginPassword.length < 6) {
      setLoginError('נא להזין סיסמה תקינה.');
      return;
    }

    setIsPasswordLoggingIn(true);
    try {
      const internalEmail = usernameToInternalEmail(cleanUsername);
      await signInWithEmailAndPassword(auth, internalEmail, loginPassword);
      setLoginPassword('');
    } catch (error: any) {
      const code = error?.code;
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found' || code === 'auth/invalid-email') {
        setLoginError('שם משתמש או סיסמה שגויים.');
      } else if (code === 'auth/too-many-requests') {
        setLoginError('בוצעו יותר מדי ניסיונות התחברות כושלים. נא להמתין מספר דקות ולנסות שוב.');
      } else if (code === 'auth/operation-not-allowed') {
        setLoginError('התחברות באמצעות שם משתמש וסיסמה אינה זמינה כרגע. נא לפנות למנהל המערכת.');
      } else if (code === 'auth/user-disabled') {
        setLoginError('חשבון זה מושבת. נא לפנות למנהל המערכת.');
      } else {
        setLoginError(`שגיאה בהתחברות: ${code || error?.message || 'שגיאה לא ידועה'}`);
      }
    } finally {
      setIsPasswordLoggingIn(false);
    }
  };

  const handleLogout = () => {
    try {
      localStorage.removeItem('cached_recipes');
      localStorage.removeItem('cached_foods');
    } catch {
      // ignore storage errors
    }
    setRawRecipes([]);
    setRecipes([]);
    setRawFoods([]);
    setFoods([]);
    return signOut(auth);
  };

  const handleNavigateToRecipe = (recipeId: string) => {
    setActiveTab('recipes');
    const recipe = recipes.find(r => r.id === recipeId);
    if (recipe) {
      openRecipeEditor(recipe);
    }
  };

  const handleShareRecipe = async (recipe: Recipe, targetUserId: string) => {
    if (!isAdmin) return;
    setIsSharing(true);
    try {
      if (targetUserId === 'all') {
        const allUserUids = users.map(u => u.uid || u.id).filter(Boolean);
        await updateDoc(doc(db, 'recipes', recipe.id!), {
          isPublic: true,
          sharedWith: allUserUids,
          updatedAt: serverTimestamp()
        });
        notify.success('המתכון פורסם/הועבר בהצלחה לכלל המשתמשים במערכת');
      } else if (targetUserId) {
        // Transfer existing recipe to the selected user (change owner/userId)
        const targetUser = users.find(u => u.id === targetUserId || u.uid === targetUserId);
        const currentShared = recipe.sharedWith || [];
        const updatedSharedWith = Array.from(new Set([...currentShared, targetUserId]));

        await updateDoc(doc(db, 'recipes', recipe.id!), {
          userId: targetUserId,
          sharedWith: updatedSharedWith,
          isPublic: false, // Available to target user
          creatorName: targetUser?.displayName || recipe.creatorName || 'משתמש',
          creatorEmail: targetUser?.email || recipe.creatorEmail || '',
          originalAuthorId: user?.uid || null,
          updatedAt: serverTimestamp()
        });
        notify.success('המתכון הועבר בהצלחה למשתמש');
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `recipes/${recipe.id}`);
    } finally {
      setIsSharing(false);
      setIsShareModalOpen(false);
      setRecipeToShare(null);
    }
  };

  const handleShareFood = async (food: Food, targetUserId: string) => {
    if (!isAdmin) return;
    setIsSharing(true);
    try {
      if (targetUserId === 'all') {
        const allUserUids = users.map(u => u.uid || u.id).filter(Boolean);
        await updateDoc(doc(db, 'foods', food.id), {
          isPublic: true,
          sharedWith: allUserUids,
          last_synced_at: serverTimestamp()
        });
        notify.success('הרכיב פורסם/הועבר בהצלחה לכלל המשתמשים במערכת');
      } else if (targetUserId) {
        // Transfer existing food component to the selected user (change owner/userId)
        const currentShared = food.sharedWith || [];
        const updatedSharedWith = Array.from(new Set([...currentShared, targetUserId]));

        await updateDoc(doc(db, 'foods', food.id), {
          userId: targetUserId,
          sharedWith: updatedSharedWith,
          isPublic: false,
          originalAuthorId: user?.uid || null,
          last_synced_at: serverTimestamp()
        });
        notify.success('הרכיב הועבר בהצלחה למשתמש');
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `foods/${food.id}`);
    } finally {
      setIsSharing(false);
      setIsShareModalOpen(false);
      setFoodToShare(null);
    }
  };

  const handlePublishFoodGlobal = async (food: Food, makePublic: boolean) => {
    setIsSharing(true);
    try {
      await updateDoc(doc(db, 'foods', food.id), {
        isPublic: makePublic,
        last_synced_at: serverTimestamp()
      });
      notify.success(makePublic ? 'הרכיב פורסם לכולם בהצלחה' : 'הרכיב הוחזר למצב פרטי בהצלחה');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `foods/${food.id}`);
    } finally {
      setIsSharing(false);
      setIsShareModalOpen(false);
      setFoodToShare(null);
    }
  };

  const handlePublishRecipeGlobal = async (recipe: Recipe, makePublic: boolean) => {
    setIsSharing(true);
    try {
      await updateDoc(doc(db, 'recipes', recipe.id!), {
        isPublic: makePublic,
        updatedAt: serverTimestamp()
      });
      notify.success(makePublic ? 'המתכון פורסם לכולם בהצלחה' : 'המתכון הוחזר למצב פרטי בהצלחה');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `recipes/${recipe.id}`);
    } finally {
      setIsSharing(false);
      setIsShareModalOpen(false);
      setRecipeToShare(null);
    }
  };

  const handleSaveRecipe = async (recipe: Recipe) => {
    try {
      const { id, ...recipeData } = recipe;
      const userGroup = currentUserProfile?.group || 'יזמים';
      const userGroupId = currentUserProfile?.groupId || 'group-entrepreneurs';
      const enrichedRecipeData = {
        ...recipeData,
        creatorName: recipeData.creatorName || user?.displayName || currentUserProfile?.displayName || 'משתמש',
        creatorEmail: recipeData.creatorEmail || user?.email || currentUserProfile?.email || '',
        userId: recipeData.userId || user?.uid,
        group: recipeData.group || userGroup,
        groupId: recipeData.groupId || userGroupId,
        distributedTo: recipeData.distributedTo || [],
      };
      const cleanedData = cleanFirestoreData(enrichedRecipeData);
      
      if (id) {
        const existingRecipe = recipes.find(r => r.id === id);
        if (existingRecipe?.isLocked && existingRecipe.lockedByUid && existingRecipe.lockedByUid !== user?.uid && !isAdmin) {
          const msg = `מתכון זה נעול לעריכה על ידי ${existingRecipe.lockedByName || existingRecipe.lockedByEmail || 'משתמש אחר'}. לא ניתן לשמור שינויים.`;
          notify.error(msg);
          throw new Error(msg);
        }
        await updateDoc(doc(db, 'recipes', id), { ...cleanedData, updatedAt: serverTimestamp() });
        setRecipes(prev => prev.map(r => r.id === id ? { ...r, ...cleanedData, updatedAt: new Date() } : r));
        setActiveRecipeEditors(prev => prev.map(e => {
          if (e.initialRecipe?.id === id) {
            return { ...e, initialRecipe: { ...e.initialRecipe, ...cleanedData, id } };
          }
          return e;
        }));
        setLastRecipeId(id);
        return id;
      } else {
        if (!isAdmin && currentUserProfile && currentUserProfile.recipeCreationLimit !== null && currentUserProfile.recipeCreationLimit !== undefined) {
          const userRecipesCount = recipes.filter(r => r.userId === user?.uid).length;
          if (userRecipesCount >= currentUserProfile.recipeCreationLimit) {
            const limitMsg = `הגעת למגבלת יצירת המתכונים שלך (${currentUserProfile.recipeCreationLimit} מתכונים). אנא פנה למנהל המערכת לשדרוג החבילה.`;
            notify.warning(limitMsg);
            throw new Error(limitMsg);
          }
        }
        const docRef = await addDoc(collection(db, 'recipes'), { ...cleanedData, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
        const newRecipe = { id: docRef.id, ...cleanedData, createdAt: new Date() } as Recipe;
        setRecipes(prev => [...prev, newRecipe]);
        setActiveRecipeEditors(prev => prev.map(e => {
          if (!e.initialRecipe?.id) {
            return { ...e, initialRecipe: newRecipe };
          }
          return e;
        }));
        setLastRecipeId(docRef.id);
        return docRef.id;
      }
    } catch (error) {
      handleFirestoreError(error, recipe.id ? OperationType.UPDATE : OperationType.CREATE, 'recipes');
    }
  };

  const handleDeleteRecipe = async (recipeId: string) => {
    try {
      await deleteDoc(doc(db, 'recipes', recipeId));
      setRecipeToDelete(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `recipes/${recipeId}`);
    }
  };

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

      map['energy_kcal'] = formulated;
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

  const handleSyncRecipeToFood = async (recipe: Recipe) => {
    try {
      if (!recipe.id) return;
      
      const foodsRef = collection(db, 'foods');
      const existingSyncedFood =
        (recipe.linkedFoodId ? foods.find(f => f.id === recipe.linkedFoodId) : undefined) ||
        foods.find(f => f.recipeId === recipe.id);
      
      const finalNutrientsMap = getFinalLabelNutrients(recipe);

      const nutrientsList = ALL_NUTRIENTS.map(nutrient => {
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

      const subIngredients = (recipe.ingredients || []).map(ing => mapSubIngredientSafely({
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

      const foodData = {
        source: 'USER',
        sourceRecordId: recipe.id,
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
        recipeId: recipe.id,
        isCompositeIngredient: true,
        containsAllergens: resolveLabelAllergenIds(recipe.containsAllergens || [], recipe.name),
        mayContainAllergens: resolveLabelAllergenIds(recipe.mayContainAllergens || [], recipe.name),
        userId: recipe.userId || user?.uid || '',
        group: recipe.group || currentUserProfile?.group || 'יזמים',
        groupId: recipe.groupId || currentUserProfile?.groupId || 'group-entrepreneurs',
        isPublic: false
      };

      const cleanedFoodData = cleanFirestoreData(foodData);
      let foodId = '';

      if (existingSyncedFood?.id) {
        const docId = existingSyncedFood.id;
        const foodDocRef = doc(db, 'foods', docId);
        await updateDoc(foodDocRef, cleanedFoodData);
        foodId = docId;
      } else {
        const docRef = await addDoc(foodsRef, {
          ...cleanedFoodData,
          id: ''
        });
        await updateDoc(docRef, { id: docRef.id });
        foodId = docRef.id;
      }

      if (foodId && recipe.linkedFoodId !== foodId) {
        await updateDoc(doc(db, 'recipes', recipe.id), {
          linkedFoodId: foodId,
          updatedAt: serverTimestamp()
        });
      }
      
      notify.success('המתכון סונכרן בהצלחה למאגר הרכיבים!');
    } catch (err: any) {
      console.error("Failed to sync recipe in App:", err);
      notify.error('סנכרון נכשל: ' + err.message);
    }
  };

  // Silent background auto-sync for composite recipes
  useEffect(() => {
    if (!isAuthReady || !user || recipes.length === 0 || foods.length === 0) return;
    
    const silentSync = async () => {
      // Clean up/delete foods that are linked to recipes which are NO LONGER composite ingredients
      const foodsToRemove = foods.filter(f => 
        f.recipeId && 
        f.userId === user.uid && 
        !recipes.some(r => r.id === f.recipeId && r.isCompositeIngredient)
      );
      
      if (foodsToRemove.length > 0) {
        console.log(`Found ${foodsToRemove.length} orphaned composite foods in database. Deleting...`);
        for (const food of foodsToRemove) {
          try {
            await deleteDoc(doc(db, 'foods', food.id));
            console.log(`Deleted orphaned composite food: ${food.nameHe}`);
          } catch (err) {
            console.error(`Failed to delete orphaned food: ${food.nameHe}`, err);
          }
        }
      }

      const unsyncedRecipes = recipes.filter(r => 
        r.isCompositeIngredient && 
        r.userId === user.uid && 
        !foods.some(f => f.recipeId === r.id)
      );
      
      if (unsyncedRecipes.length > 0) {
        console.log(`Found ${unsyncedRecipes.length} unsynced composite recipes. Auto-syncing...`);
        for (const recipe of unsyncedRecipes) {
          try {
            const foodsRef = collection(db, 'foods');
            
            const finalNutrientsMap = getFinalLabelNutrients(recipe);

            const nutrientsList = ALL_NUTRIENTS.map(nutrient => {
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

            const subIngredients = (recipe.ingredients || []).map(ing => mapSubIngredientSafely({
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

            const foodData = {
              source: 'USER',
              sourceRecordId: recipe.id,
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
              recipeId: recipe.id,
              isCompositeIngredient: true,
              containsAllergens: resolveLabelAllergenIds(recipe.containsAllergens || [], recipe.name),
              mayContainAllergens: resolveLabelAllergenIds(recipe.mayContainAllergens || [], recipe.name),
              userId: recipe.userId || user?.uid || '',
              group: recipe.group || currentUserProfile?.group || 'יזמים',
              groupId: recipe.groupId || currentUserProfile?.groupId || 'group-entrepreneurs',
              isPublic: false
            };

            const cleanedFoodData = cleanFirestoreData(foodData);
            const existingSyncedFood =
              (recipe.linkedFoodId ? foods.find(f => f.id === recipe.linkedFoodId) : undefined) ||
              foods.find(f => f.recipeId === recipe.id);
            let foodId = '';

            if (existingSyncedFood?.id) {
              const docId = existingSyncedFood.id;
              const foodDocRef = doc(db, 'foods', docId);
              await updateDoc(foodDocRef, cleanedFoodData);
              foodId = docId;
            } else {
              const docRef = await addDoc(foodsRef, {
                ...cleanedFoodData,
                id: ''
              });
              await updateDoc(docRef, { id: docRef.id });
              foodId = docRef.id;
            }

            if (foodId && recipe.linkedFoodId !== foodId) {
              await updateDoc(doc(db, 'recipes', recipe.id), {
                linkedFoodId: foodId,
                updatedAt: serverTimestamp()
              });
            }
            console.log(`Successfully auto-synced recipe: ${recipe.name}`);
          } catch (err: any) {
            console.error(`Failed to auto-sync recipe ${recipe.name}:`, err);
            if (err.code === 'permission-denied') {
              console.error(`Permission denied for user ${user?.email} on recipe ${recipe.id}`);
            }
          }
        }
      }
    };
    
    const timer = setTimeout(() => {
      silentSync();
    }, 2000);
    
    return () => clearTimeout(timer);
  }, [isAuthReady, user, recipes, foods]);

  const [isOffline, setIsOffline] = useState(false);
  const [isInIframe, setIsInIframe] = useState(false);
  const [isRetryingConnection, setIsRetryingConnection] = useState(false);

  // --- Firestore Connection Test ---
  const testConnection = async (retryCount = 0) => {
    if (!db) {
      console.error("Firestore DB instance is not initialized!");
      setIsOffline(true);
      return;
    }

    try {
      console.log(`Testing Firestore connection (attempt ${retryCount + 1})... Browser online:`, window.navigator.onLine);
      
      // Try to fetch a non-existent doc to test connection
      // We use getDocFromServer to force a network request
      const testDocRef = doc(db, '_connection_test_', 'ping');
      await getDocFromServer(testDocRef);
      
      console.log("Firestore connection test: SUCCESS (or document not found, which is fine)");
      setIsOffline(false);
      setQuotaError(null);
    } catch (error: any) {
      console.warn("Firestore connection test result:", error);
      
      // If it's a "permission-denied", "not-found", or "unauthenticated", it means we ARE connected to the server
      if (error?.code === 'permission-denied' || error?.code === 'not-found' || error?.code === 'unauthenticated' || error?.message?.toLowerCase().includes('permission') || error?.message?.toLowerCase().includes('unauthenticated')) {
        console.log("Firestore is online (received response from server):", error.code || error.message);
        setIsOffline(false);
        return;
      }

      const isOfflineError = 
        error?.message?.includes('the client is offline') || 
        error?.code === 'unavailable' || 
        (error?.message?.includes('Failed to get document') && !error?.message?.toLowerCase().includes('permission') && !error?.message?.toLowerCase().includes('unauthenticated')) ||
        error?.message?.includes('network') ||
        !window.navigator.onLine;

      if (isOfflineError) {
        if (retryCount < 4) {
          const waitMs = 3000 + retryCount * 1000;
          console.log(`Connection test failed, retrying in ${waitMs / 1000}s... (${retryCount + 1}/5)`);
          await new Promise(resolve => setTimeout(resolve, waitMs));
          return testConnection(retryCount + 1);
        }
        console.warn("Firebase Connection Warning: The client is offline or server unreachable. Operating in cached/offline state.");
        setIsOffline(true);
      } else if (error?.message?.includes('Quota exceeded') || error?.message?.includes('resource-exhausted')) {
        setQuotaError('מכסת הקריאה היומית הסתיימה. אם שידרגת ל-Blaze כרגע, ייתכן שיידרשו מספר דקות לעדכון. נסה ללחוץ על "התחבר מחדש".');
      } else {
        console.error("Unexpected Firestore error during connection test:", error);
      }
    }
  };

  const handleReconnect = async () => {
    setIsRetryingConnection(true);
    setQuotaError(null);
    console.log("Manual reconnect triggered...");
    try {
      // Force termination and restart of the SDK connection
      await disableNetwork(db);
      console.log("Network disabled.");
      await new Promise(resolve => setTimeout(resolve, 500));
      await enableNetwork(db);
      console.log("Network enabled.");
      
      // Re-test connection
      await testConnection();
    } catch (e) {
      console.error("Reconnect failed:", e);
    } finally {
      setIsRetryingConnection(false);
    }
  };

  useEffect(() => {
    setIsInIframe(window.self !== window.top);
    
    const handleBrowserOnline = () => {
      console.log("Browser is back online, testing Firestore...");
      testConnection();
    };
    const handleBrowserOffline = () => {
      console.log("Browser is offline.");
      setIsOffline(true);
    };

    window.addEventListener('online', handleBrowserOnline);
    window.addEventListener('offline', handleBrowserOffline);

    if (isAuthReady) {
      testConnection();
    }

    // Auto healing: retry background connection test periodically every 12 seconds if marked offline
    const intervalId = setInterval(() => {
      if (isOffline && isAuthReady) {
        console.log("Firestore marked offline. Running background periodic check...");
        testConnection();
      }
    }, 12000);

    return () => {
      window.removeEventListener('online', handleBrowserOnline);
      window.removeEventListener('offline', handleBrowserOffline);
      clearInterval(intervalId);
    };
  }, [isAuthReady, isOffline]);

  // --- Data Fetching ---
  useEffect(() => {
    if (!isAuthReady || !user) {
      setUsers([]);
      return;
    }
    if (!isSuperAdmin && !currentUserProfile) {
      return;
    }

    const handleUsersError = (error: any) => {
      const msg = (error?.message || '').toLowerCase();
      const isQuota = msg.includes('quota') || msg.includes('resource-exhausted') || msg.includes('מכסת');
      if (isQuota) {
        console.warn("Firestore Quota exceeded - using offline fallback for users");
        setQuotaError('מכסת הקריאה היומית של Firestore הסתיימה. רשימת המשתמשים תעבוד מקומית.');
        if (user) {
          setUsers([{
            id: user.uid,
            uid: user.uid,
            email: user.email || '',
            displayName: user.displayName || 'משתמש',
            role: isSuperAdmin ? 'admin' : (isGroupAdmin ? 'group_admin' : 'user'),
            createdAt: new Date().toISOString(),
            lastLogin: new Date().toISOString()
          }]);
        }
      } else {
        console.error("Error in users snapshot:", error);
      }
    };

    const sortAndSetUsers = (usersList: SystemUser[]) => {
      const sorted = [...usersList].sort((a, b) => {
        const tA = a.lastLogin?.toDate ? a.lastLogin.toDate().getTime() : (a.lastLogin ? new Date(a.lastLogin).getTime() : 0);
        const tB = b.lastLogin?.toDate ? b.lastLogin.toDate().getTime() : (b.lastLogin ? new Date(b.lastLogin).getTime() : 0);
        return (isNaN(tB) ? 0 : tB) - (isNaN(tA) ? 0 : tA);
      });
      setUsers(Array.from(new Map(sorted.map(item => [item.id, item])).values()));
    };

    // Only Main ADMIN (SuperAdmin) queries all users across all groups.
    // Group Admins and regular users query STRICTLY their own group at the Firestore database level.
    if (isSuperAdmin) {
      const q = query(collection(db, 'users'));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        setQuotaError(null);
        const usersData = snapshot.docs.map(docSnap => {
          const d = docSnap.data();
          return { ...d, id: docSnap.id, uid: d.uid || docSnap.id } as SystemUser;
        });
        sortAndSetUsers(usersData);
      }, handleUsersError);
      return () => unsubscribe();
    }

    const myGrp = (currentUserProfile?.group || 'יזמים').trim();
    const myGrpId = currentUserProfile?.groupId || 'group-entrepreneurs';
    const buckets = new Map<string, Map<string, SystemUser>>();

    const mergeAndPublish = () => {
      const merged = new Map<string, SystemUser>();
      if (currentUserProfile) {
        merged.set(currentUserProfile.id || user.uid, currentUserProfile);
      }
      buckets.forEach((bucket) => {
        bucket.forEach((item, key) => merged.set(key, item));
      });
      sortAndSetUsers(Array.from(merged.values()));
    };

    const subscribeBucket = (bucketKey: string, q: any) => {
      buckets.set(bucketKey, new Map());
      return onSnapshot(q, (snapshot: any) => {
        setQuotaError(null);
        const nextMap = new Map<string, SystemUser>();
        snapshot.docs.forEach((docSnap: any) => {
          const d = docSnap.data();
          nextMap.set(docSnap.id, { ...d, id: docSnap.id, uid: d.uid || docSnap.id } as SystemUser);
        });
        buckets.set(bucketKey, nextMap);
        mergeAndPublish();
      }, handleUsersError);
    };

    const unsubs = [
      subscribeBucket('groupId', query(collection(db, 'users'), where('groupId', '==', myGrpId))),
      subscribeBucket('group', query(collection(db, 'users'), where('group', '==', myGrp)))
    ];
    return () => unsubs.forEach(u => u());
  }, [isAuthReady, user?.uid, isAdmin, isSuperAdmin, isGroupAdmin, currentUserProfile?.group, currentUserProfile?.groupId]);

  // Listen to Global User Settings in Firestore
  useEffect(() => {
    if (!isAuthReady || !user) return;
    const docRef = doc(db, 'system_settings', 'global');
    const unsubscribe = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data() as GlobalUserSettings;
        setGlobalUserSettings(data);
        safeLocalStorageSetJSON('global_user_settings', data);
      }
    }, (error) => {
      console.warn("Could not listen to system_settings/global:", error);
    });
    return () => unsubscribe();
  }, [isAuthReady, user?.uid]);

  // Redirect if Quick Label is disabled globally and user is currently on quick-label
  useEffect(() => {
    if (globalUserSettings.hideQuickLabel && activeTab === 'quick-label') {
      setActiveTab('dashboard');
    }
  }, [globalUserSettings.hideQuickLabel, activeTab]);

  const handleSaveGlobalUserSettings = async (updatedSettings: GlobalUserSettings) => {
    setIsSavingGlobalSettings(true);
    setGlobalUserSettings(updatedSettings);
    safeLocalStorageSetJSON('global_user_settings', updatedSettings);
    
    try {
      const docRef = doc(db, 'system_settings', 'global');
      await setDoc(docRef, {
        ...updatedSettings,
        updatedAt: serverTimestamp(),
        updatedBy: user?.email || user?.uid || 'admin'
      }, { merge: true });
      setGlobalSettingsToast('ההגדרות הגורפות עודכנו ונשמרו בהצלחה לכל המשתמשים!');
    } catch (error) {
      console.error("Error saving global user settings to Firestore:", error);
      setGlobalSettingsToast('ההגדרות עודכנו ונשמרו מקומית בדפדפן.');
    } finally {
      setIsSavingGlobalSettings(false);
      setTimeout(() => setGlobalSettingsToast(null), 4000);
    }
  };

  useEffect(() => {
    if (!isAuthReady || !user) {
      if (isAuthReady && !user) {
        setFoods([]);
        setRawFoods([]);
      }
      setIsLoading(false);
      return;
    }

    if (!isSuperAdmin && !currentUserProfile) {
      return;
    }

    // Only show loading if we don't already have foods in memory / cache
    if (rawFoods.length === 0) {
      setIsLoading(true);
    }

    const mapFoodDoc = (foodDoc: any, docsToMigrateSource: string[]): Food => {
      const data = foodDoc.data();
      const normalizedSource = normalizeFoodSourceName(data.source);
      if (
        isSuperAdmin &&
        data.source &&
        normalizedSource !== data.source &&
        !migratedFoodSourcesRef.current.has(foodDoc.id)
      ) {
        migratedFoodSourcesRef.current.add(foodDoc.id);
        docsToMigrateSource.push(foodDoc.id);
      }
      return {
        id: foodDoc.id,
        source: normalizedSource,
        sourceRecordId: data.sourceRecordId || data.source_record_id,
        dataType: data.dataType || data.data_type,
        nameEn: data.nameEn || data.name_en,
        nameHe: data.nameHe || data.name_he,
        originalName: data.originalName || data.original_name || '',
        labelDisplayDescription: data.labelDisplayDescription || data.label_display_description || '',
        description: data.description,
        descriptionHe: data.descriptionHe || data.description_he || null,
        category: data.category,
        baseUnit: data.baseUnit || data.base_unit,
        ingredientsText: data.ingredientsText || data.ingredients_text,
        ingredientsTextHe: data.ingredientsTextHe || data.ingredients_text_he || null,
        brand: data.brand,
        barcode: data.barcode,
        manufacturerSupplier: data.manufacturerSupplier || data.manufacturer_supplier || '',
        manufacturerRawMaterialName: data.manufacturerRawMaterialName || data.manufacturer_raw_material_name || '',
        manufacturerSku: data.manufacturerSku || data.manufacturer_sku || '',
        publicationDate: data.publicationDate || data.publication_date,
        aliases: data.aliases && data.aliases.he ? data.aliases : (Array.isArray(data.aliases) ? { he: data.aliases } : { he: [] }),
        lastSyncedAt: data.lastSyncedAt || data.last_synced_at,
        recipeId: data.recipeId || data.recipe_id,
        calculateNutrientsFromSubIngredients: data.calculateNutrientsFromSubIngredients || data.calculate_nutrients_from_sub_ingredients || false,
        nutrients: data.nutrients ? data.nutrients.map((n: any) => {
          const translation = translateNutrientId(n.code);
          const labelHe = n.nameHe || n.name_he || translation.label || n.code;
          const labelEn = n.nameEn || n.name_en || n.name || n.code;
          const uHe = n.unitHe || n.unit_he || translation.unit || '';
          const uEn = n.unitEn || n.unit_en || n.unit || '';
          return {
            code: n.code,
            nameEn: labelEn,
            nameHe: labelHe,
            name_en: labelEn,
            name_he: labelHe,
            value: n.value,
            unitEn: uEn,
            unitHe: uHe,
            unit_en: uEn,
            unit_he: uHe,
            basis: n.basis || '100g'
          };
        }) : (data.nutrients_summary ? Object.entries(data.nutrients_summary).map(([code, info]: [string, any]) => {
          const translation = translateNutrientId(code);
          const labelHe = info.nameHe || info.name_he || translation.label || code;
          const labelEn = info.nameEn || info.name_en || info.name || code;
          const uHe = info.unitHe || info.unit_he || translation.unit || '';
          const uEn = info.unitEn || info.unit_en || info.unit || '';
          return {
            code,
            nameEn: labelEn,
            nameHe: labelHe,
            name_en: labelEn,
            name_he: labelHe,
            value: info.value,
            unitEn: uEn,
            unitHe: uHe,
            unit_en: uEn,
            unit_he: uHe,
            basis: '100g'
          };
        }) : []),
        nutrientsSummary: data.nutrientsSummary || (data.nutrients ? data.nutrients.reduce((acc: any, n: any) => ({ ...acc, [n.code]: n.value }), {}) : (data.nutrients_summary ? Object.entries(data.nutrients_summary).reduce((acc: any, [code, info]: [string, any]) => ({ ...acc, [code]: info.value }), {}) : {})),
        servings: (data.servings || data.servings_list) ? (data.servings || data.servings_list).map((s: any) => ({
          amount: s.amount,
          unit: s.unit,
          gramWeight: s.gramWeight || s.gram_weight
        })) : [],
        containsAllergens: data.containsAllergens || data.contains_allergens || [],
        mayContainAllergens: data.mayContainAllergens || data.may_contain_allergens || [],
        isPublic: data.isPublic || false,
        sharedWith: data.sharedWith || [],
        distributedTo: data.distributedTo || [],
        group: data.group || 'יזמים',
        groupId: data.groupId || 'group-entrepreneurs',
        userId: data.userId || null,
        creatorName: data.creatorName || data.creator_name || null,
        creatorEmail: data.creatorEmail || data.creator_email || null,
        countryOfOrigin: data.countryOfOrigin || data.country_of_origin || '',
        foodDeclarations: data.foodDeclarations || data.food_declarations || [],
        shelfLifeDuration: data.shelfLifeDuration || data.shelf_life_duration || null,
        shelfLifeUnit: data.shelfLifeUnit || data.shelf_life_unit || 'days',
        subIngredients: data.subIngredients || data.sub_ingredients || [],
        foodCertifications: data.foodCertifications || data.food_certifications || [],
        isLocked: data.isLocked || false,
        lockedByUid: data.lockedByUid || null,
        lockedByName: data.lockedByName || null,
        lockedByEmail: data.lockedByEmail || null,
        lockedAt: data.lockedAt || null
      } as Food;
    };

    const handleFoodsError = (error: any) => {
      const msg = (error?.message || '').toLowerCase();
      const isQuota = msg.includes('quota') || msg.includes('resource-exhausted') || msg.includes('מכסת');
      if (isQuota) {
        console.warn("Firestore Quota exceeded - using offline fallback for foods");
        setQuotaError('מכסת הקריאה היומית של Firestore הסתיימה. הופעלה עבודה אופליין עבור רשימת הרכיבים.');
        const cached = safeLocalStorageGetJSON<Food[]>('cached_foods', []);
        if (cached && cached.length > 0) {
          setRawFoods(cached);
        } else {
          setRawFoods(DEFAULT_FOODS);
        }
      } else {
        console.error("Error in foods snapshot:", error);
        handleFirestoreError(error, OperationType.LIST, 'foods');
      }
      setIsLoading(false);
    };

    if (isSuperAdmin) {
      const q = query(collection(db, 'foods'));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        setQuotaError(null);
        try {
          const docsToMigrateSource: string[] = [];
          const foodsData = snapshot.docs.map((foodDoc) => mapFoodDoc(foodDoc, docsToMigrateSource));
          if (docsToMigrateSource.length > 0) {
            (async () => {
              try {
                const CHUNK_SIZE = 400;
                for (let i = 0; i < docsToMigrateSource.length; i += CHUNK_SIZE) {
                  const chunk = docsToMigrateSource.slice(i, i + CHUNK_SIZE);
                  const batch = writeBatch(db);
                  chunk.forEach((docId) => {
                    batch.update(doc(db, 'foods', docId), {
                      source: 'מישי בוטיק שוקולד אלכסנדר'
                    });
                  });
                  await batch.commit();
                }
              } catch (migrationErr) {
                console.warn('Could not persist source rename to Firestore:', migrationErr);
              }
            })();
          }
          const uniqueRaw: Food[] = Array.from(new Map<string, Food>(foodsData.map(item => [item.id, item])).values());
          setRawFoods(uniqueRaw);
          safeLocalStorageSetJSON('cached_foods', uniqueRaw);
          setIsLoading(false);
        } catch (err) {
          console.error('Error processing onSnapshot data:', err);
          handleFirestoreError(err, OperationType.LIST, 'foods');
          setIsLoading(false);
        }
      }, handleFoodsError);
      return () => unsubscribe();
    }

    // Strict database-level group isolation for non-SuperAdmin:
    // Only fetch standard national catalogs (USDA/IL/ISR), explicitly public foods, own foods,
    // foods shared/distributed directly to this user, and foods belonging to this user's own group.
    const myGrp = (currentUserProfile?.group || 'יזמים').trim();
    const myGrpId = currentUserProfile?.groupId || 'group-entrepreneurs';
    const buckets = new Map<string, Map<string, Food>>();

    const mergeAndPublishFoods = () => {
      const merged = new Map<string, Food>();
      buckets.forEach((bucket) => {
        bucket.forEach((item, key) => merged.set(key, item));
      });
      const uniqueRaw = Array.from(merged.values());
      setRawFoods(uniqueRaw);
      safeLocalStorageSetJSON('cached_foods', uniqueRaw);
      setIsLoading(false);
    };

    const subscribeFoodBucket = (bucketKey: string, q: any) => {
      buckets.set(bucketKey, new Map());
      return onSnapshot(q, (snapshot: any) => {
        setQuotaError(null);
        const nextMap = new Map<string, Food>();
        const dummyMigrate: string[] = [];
        snapshot.docs.forEach((foodDoc: any) => {
          const mapped = mapFoodDoc(foodDoc, dummyMigrate);
          nextMap.set(mapped.id, mapped);
        });
        buckets.set(bucketKey, nextMap);
        mergeAndPublishFoods();
      }, handleFoodsError);
    };

    // Non-SuperAdmin strictly receives System catalogs (USDA, IL, ISR) + custom foods created in their own group ONLY
    const unsubs = [
      subscribeFoodBucket('catalog', query(collection(db, 'foods'), where('source', 'in', ['USDA', 'IL', 'ISR']))),
      subscribeFoodBucket('groupId', query(collection(db, 'foods'), where('groupId', '==', myGrpId))),
      subscribeFoodBucket('group', query(collection(db, 'foods'), where('group', '==', myGrp)))
    ];

    return () => unsubs.forEach(u => u());
  }, [isAuthReady, user?.uid, isSuperAdmin, currentUserProfile?.group, currentUserProfile?.groupId]);

  // --- Client-side filtering & sorting for foods (in-memory, immediate) ---
  useEffect(() => {
    if (!user && isAuthReady) {
      setFoods([]);
      return;
    }
    if (rawFoods.length === 0) return;

    const visibleFoods = rawFoods.filter(food => {
      // System catalogs (USDA, IL, ISR) are always visible to all groups
      if (food.source === 'USDA' || food.source === 'IL' || food.source === 'ISR') return true;
      if (food.source !== 'USER' && food.source !== 'recipe' && !food.userId) return true;
      if (isSuperAdmin) return true;
      // Custom / group-created foods are strictly isolated to the user's own group
      return isSameUserGroup(food.group, food.groupId, food.userId, food.creatorEmail);
    });

    visibleFoods.sort((a, b) => {
      const nameA = (a.nameHe || a.nameEn || '').toLowerCase();
      const nameB = (b.nameHe || b.nameEn || '').toLowerCase();
      return nameA.localeCompare(nameB, 'he');
    });

    const uniqueFoods: Food[] = Array.from(
      new Map<string, Food>(
        visibleFoods.map(item => {
          // Pre-index nutrients into nutrientsSummary once for O(1) table rendering
          if (item.nutrients && Array.isArray(item.nutrients) && item.nutrients.length > 0) {
            const summary: Record<string, number> = { ...(item.nutrientsSummary || {}) };
            for (let i = 0; i < item.nutrients.length; i++) {
              const n: any = item.nutrients[i];
              if (n && typeof n.value === 'number') {
                const key = n.code || n.id;
                if (key && summary[key] === undefined) {
                  summary[key] = n.value;
                }
              }
            }
            return [item.id, { ...item, nutrientsSummary: summary as any }];
          }
          return [item.id, item];
        })
      ).values()
    );
    setFoods(uniqueFoods);
  }, [rawFoods, isAdmin, isSuperAdmin, user?.uid, user?.email, currentUserProfile?.group, currentUserProfile?.groupId, users, isAuthReady]);

  // --- Recipe Fetching (real-time listener for all signed-in users, filtered by group/ownership) ---
  const repairedRecipeGroupsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!isAuthReady || !user) {
      if (isAuthReady && !user) {
        setRecipes([]);
        setRawRecipes([]);
      }
      return;
    }

    const mapDocToRecipe = (docSnap: any): Recipe => {
      const data = docSnap.data();
      const rawContains = data.containsAllergens || data.contains_allergens || [];
      const rawMayContain = data.mayContainAllergens || data.may_contain_allergens || [];
      return {
        id: docSnap.id,
        ...data,
        group: data.group || 'יזמים',
        groupId: data.groupId || 'group-entrepreneurs',
        distributedTo: data.distributedTo || [],
        containsAllergens: resolveRecipeAllergenIds(rawContains, data.name, data.ingredients),
        mayContainAllergens: resolveRecipeAllergenIds(rawMayContain, data.name, data.ingredients),
      } as Recipe;
    };

    const handleSnapshotError = (error: any) => {
      const msg = (error?.message || '').toLowerCase();
      const isQuota = msg.includes('quota') || msg.includes('resource-exhausted') || msg.includes('מכסת');
      if (isQuota) {
        console.warn("Firestore Quota exceeded - using offline fallback for recipes");
        setQuotaError('מכסת הקריאה היומית של Firestore הסתיימה. הופעלה עבודה אופליין עבור המתכונים שלך.');
        const cached = safeLocalStorageGetJSON<Recipe[]>('cached_recipes', []);
        if (cached && cached.length > 0) {
          setRawRecipes(cached);
        } else {
          setRawRecipes(DEFAULT_RECIPES);
        }
      } else {
        console.error("Error in recipes snapshot:", error);
        handleFirestoreError(error, OperationType.LIST, 'recipes');
      }
    };

    if (!isSuperAdmin && !currentUserProfile) {
      return;
    }

    if (isSuperAdmin) {
      const q = query(collection(db, 'recipes'));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        setQuotaError(null);
        const recipeList = snapshot.docs.map(mapDocToRecipe);
        const uniqueRaw: Recipe[] = Array.from(new Map<string, Recipe>(recipeList.map(item => [item.id, item])).values());
        setRawRecipes(uniqueRaw);
        safeLocalStorageSetJSON('cached_recipes', uniqueRaw);
      }, handleSnapshotError);
      return () => unsubscribe();
    }

    // Strict database-level group isolation for non-SuperAdmin:
    // Only fetch recipes belonging to this user's own group, owned by this user, explicitly public,
    // or explicitly shared/distributed to this user.
    const myGrp = (currentUserProfile?.group || 'יזמים').trim();
    const myGrpId = currentUserProfile?.groupId || 'group-entrepreneurs';
    const buckets = new Map<string, Map<string, Recipe>>();

    const mergeAndPublishRecipes = () => {
      const merged = new Map<string, Recipe>();
      buckets.forEach((bucket) => {
        bucket.forEach((item, key) => merged.set(key, item));
      });
      const uniqueRaw = Array.from(merged.values());
      setRawRecipes(uniqueRaw);
      safeLocalStorageSetJSON('cached_recipes', uniqueRaw);
    };

    const subscribeRecipeBucket = (bucketKey: string, q: any) => {
      buckets.set(bucketKey, new Map());
      return onSnapshot(q, (snapshot: any) => {
        setQuotaError(null);
        const nextMap = new Map<string, Recipe>();
        snapshot.docs.forEach((docSnap: any) => {
          const mapped = mapDocToRecipe(docSnap);
          if (mapped.id) nextMap.set(mapped.id, mapped);
        });
        buckets.set(bucketKey, nextMap);
        mergeAndPublishRecipes();
      }, handleSnapshotError);
    };

    // Non-SuperAdmin strictly receives recipes from their own group ONLY
    const unsubs = [
      subscribeRecipeBucket('groupId', query(collection(db, 'recipes'), where('groupId', '==', myGrpId))),
      subscribeRecipeBucket('group', query(collection(db, 'recipes'), where('group', '==', myGrp)))
    ];

    return () => unsubs.forEach(u => u());
  }, [isAuthReady, user?.uid, isSuperAdmin, currentUserProfile?.group, currentUserProfile?.groupId]);

  // --- Client-side filtering & sorting for recipes (in-memory, immediate) ---
  useEffect(() => {
    if (!user && isAuthReady) {
      setRecipes([]);
      return;
    }
    if (rawRecipes.length === 0) {
      setRecipes([]);
      return;
    }

    const recipesToRepairInDb: { id: string; group: string; groupId: string }[] = [];

    // Resolve effective group from creator if the recipe currently has default 'יזמים' but its creator belongs to a specific work group (e.g. 'YAA')
    const resolvedRawRecipes = rawRecipes.map(recipe => {
      const rGrp = (recipe.group || 'יזמים').trim();
      const isDefaultRecipeGroup = !recipe.group || rGrp === 'יזמים' || recipe.groupId === 'group-entrepreneurs';

      if (isDefaultRecipeGroup && users.length > 0) {
        const creator = users.find(u =>
          (recipe.userId && (u.uid === recipe.userId || u.id === recipe.userId)) ||
          (recipe.creatorEmail && u.email?.toLowerCase() === recipe.creatorEmail.toLowerCase()) ||
          (!recipe.userId && u.email?.toLowerCase() === '061albert@gmail.com')
        );
        if (creator && creator.group && creator.group.trim() !== 'יזמים') {
          const creatorGroup = creator.group.trim();
          const creatorGroupId = creator.groupId || groups.find(g => g.name === creatorGroup)?.id || `group-${creatorGroup}`;
          if (recipe.id && !repairedRecipeGroupsRef.current.has(`${recipe.id}:${creatorGroup}`)) {
            repairedRecipeGroupsRef.current.add(`${recipe.id}:${creatorGroup}`);
            recipesToRepairInDb.push({ id: recipe.id, group: creatorGroup, groupId: creatorGroupId });
          }
          return {
            ...recipe,
            group: creatorGroup,
            groupId: creatorGroupId
          };
        }
      }
      return recipe;
    });

    if (recipesToRepairInDb.length > 0 && isSuperAdmin) {
      (async () => {
        try {
          const batch = writeBatch(db);
          recipesToRepairInDb.slice(0, 400).forEach(item => {
            batch.update(doc(db, 'recipes', item.id), {
              group: item.group,
              groupId: item.groupId
            });
          });
          await batch.commit();
        } catch (err) {
          console.warn('Could not persist repaired recipe group from creator:', err);
        }
      })();
    }

    const visibleRecipes = resolvedRawRecipes.filter(recipe => {
      if (isSuperAdmin) return true;
      // Group users see strictly recipes belonging to their own group ONLY
      return isSameUserGroup(recipe.group, recipe.groupId, recipe.userId, recipe.creatorEmail);
    });

    visibleRecipes.sort((a, b) => {
      const timeA = new Date(a.updatedAt || a.createdAt || (a as any).lastSavedAt || 0).getTime();
      const timeB = new Date(b.updatedAt || b.createdAt || (b as any).lastSavedAt || 0).getTime();
      return timeB - timeA;
    });

    const uniqueRecipes: Recipe[] = Array.from(new Map<string, Recipe>(visibleRecipes.map(item => [item.id, item])).values());
    setRecipes(uniqueRecipes);
    setActiveRecipeEditors(prev => prev.map(editor => {
      if (!editor.initialRecipe?.id) return editor;
      const updated = uniqueRecipes.find(r => r.id === editor.initialRecipe?.id);
      if (updated && (updated.isLocked !== editor.initialRecipe.isLocked || updated.lockedByUid !== editor.initialRecipe.lockedByUid)) {
        return { ...editor, initialRecipe: { ...editor.initialRecipe, ...updated } };
      }
      return editor;
    }));
  }, [rawRecipes, isAdmin, isSuperAdmin, user?.uid, user?.email, currentUserPermissions?.recipes, currentUserProfile?.group, currentUserProfile?.groupId, users, groups, isAuthReady]);

  // --- Groups Fetching ---
  useEffect(() => {
    if (!isAuthReady || !user) return;
    if (!isSuperAdmin && !currentUserProfile) return;

    // Only SuperAdmin fetches the full list of all groups across the platform.
    // Group Admins and regular users only read their own group document.
    if (!isSuperAdmin) {
      const myGroupName = (currentUserProfile?.group || 'יזמים').trim();
      const myGroupId = currentUserProfile?.groupId || 'group-entrepreneurs';
      const fallbackGroup: UserGroup = {
        id: myGroupId,
        name: myGroupName,
        description: myGroupName === 'יזמים' ? 'קבוצת ברירת מחדל ליזמים ומשתמשים חדשים' : `קבוצת עבודה (${myGroupName})`,
        isDefault: true
      };
      setGroups([fallbackGroup]);

      const unsubscribe = onSnapshot(doc(db, 'groups', myGroupId), (docSnap) => {
        if (docSnap.exists() && !(docSnap.data() as any).isDeleted) {
          setGroups([{ id: docSnap.id, ...(docSnap.data() as any) } as UserGroup]);
        } else {
          setGroups([fallbackGroup]);
        }
      }, (error) => {
        console.warn('Error listening to own group document in Firestore:', error);
      });
      return () => unsubscribe();
    }

    const unsubscribe = onSnapshot(collection(db, 'groups'), (snapshot) => {
      const rawDocs = snapshot.docs.map(docSnap => ({
        id: docSnap.id,
        ...docSnap.data()
      } as UserGroup & { isDeleted?: boolean }));

      const dbGroups: UserGroup[] = rawDocs.filter(g => !g.isDeleted);
      const wasEntDeleted = rawDocs.some(g => (g.id === 'group-entrepreneurs' || g.name === 'יזמים') && g.isDeleted);
      const hasEntInDb = dbGroups.some(g => g.id === 'group-entrepreneurs' || g.name === 'יזמים');

      const defaultEntGroup: UserGroup = {
        id: 'group-entrepreneurs',
        name: 'יזמים',
        description: 'קבוצת ברירת מחדל ליזמים ומשתמשים חדשים',
        isDefault: !dbGroups.some(g => g.isDefault)
      };

      let combined: UserGroup[] = [...dbGroups];
      if (!hasEntInDb && !wasEntDeleted) {
        combined = [defaultEntGroup, ...combined];
      }

      // Also include any group assigned to existing users so no user's group is ever hidden from SuperAdmin
      users.forEach(u => {
        const uGrpName = (u.group || '').trim();
        if (uGrpName && !combined.some(g => g.name === uGrpName)) {
          if (uGrpName === 'יזמים' && wasEntDeleted) return;
          combined.push({
            id: u.groupId || (uGrpName === 'יזמים' ? 'group-entrepreneurs' : `group-${uGrpName}`),
            name: uGrpName,
            description: uGrpName === 'יזמים' ? 'קבוצת ברירת מחדל ליזמים ומשתמשים חדשים' : `קבוצת עבודה (${uGrpName})`,
            isDefault: false
          });
        }
      });

      if (combined.length === 0) {
        combined = [{ ...defaultEntGroup, isDefault: true }];
      } else if (!combined.some(g => g.isDefault)) {
        combined = combined.map((g, idx) => idx === 0 ? { ...g, isDefault: true } : g);
      }

      setGroups(combined);
      safeLocalStorageSetJSON('cached_groups', combined);
    }, (error) => {
      console.warn('Error listening to groups in Firestore:', error);
    });
    return () => unsubscribe();
  }, [isAuthReady, user?.uid, isSuperAdmin, currentUserProfile?.group, currentUserProfile?.groupId, users]);

  // --- Seeding Cooking Factors (Global Admin only, optimized with limit(1) and cache check) ---
  useEffect(() => {
    const seedCookingFactors = async () => {
      if (!isSuperAdmin || isSeeding) return;
      if (safeLocalStorageGet('seed_checked_factors_v2') === 'true') return;
      
      try {
        const factorsRef = collection(db, 'cooking_factors');
        const snapshot = await getDocs(query(factorsRef, limit(1)));
        
        if (snapshot.empty) {
          console.log("Seeding cooking factors...");
          setIsSeeding(true);
          const defaultFactors = [
            { process_name_he: 'אפייה', process_name_en: 'Baking', yield_factor: 0.9, category: 'General' },
            { process_name_he: 'צלייה', process_name_en: 'Roasting', yield_factor: 0.75, category: 'General' },
            { process_name_he: 'צמצום ריבה', process_name_en: 'Jam Reduction', yield_factor: 0.6, category: 'General' },
            { process_name_he: 'קליה/טוסט', process_name_en: 'Roasting/Toast', yield_factor: 0.85, category: 'General' }
          ];

          for (const factor of defaultFactors) {
            await addDoc(factorsRef, {
              ...factor,
              created_at: serverTimestamp()
            });
          }
          console.log("Seeding completed successfully.");
        }
        safeLocalStorageSet('seed_checked_factors_v2', 'true');
      } catch (error) {
        console.error("Error checking/seeding cooking factors:", error);
      } finally {
        setIsSeeding(false);
      }
    };

    if (isSuperAdmin && isAuthReady) {
      seedCookingFactors();
    }
  }, [isSuperAdmin, isAuthReady]);

  // --- Seeding Food Additives (Global Admin only, optimized with limit(1) and cache check) ---
  useEffect(() => {
    const seedFoodAdditives = async () => {
      if (!isSuperAdmin || isSeeding) return;
      if (safeLocalStorageGet('seed_checked_additives_v2') === 'true') return;
      
      try {
        const additivesRef = collection(db, 'food_additives');
        const snapshot = await getDocs(query(additivesRef, limit(1)));
        
        if (snapshot.empty) {
          console.log("Seeding food additives...");
          setIsSeeding(true);
          const defaultAdditives = [
            { e_number: 'E202', name_he: 'פוטסיום סורבט', name_en: 'Potassium Sorbate', category_he: 'משמר', notes_he: 'נפוץ בריבות, רטבים ומאפים', is_allergen: false },
            { e_number: 'E211', name_he: 'סודיום בנזואט', name_en: 'Sodium Benzoate', category_he: 'משמר', notes_he: 'מוגבל בכמות לפי קטגוריית מוצר', is_allergen: false },
            { e_number: 'E300', name_he: 'חומצה אסקורבית', name_en: 'Ascorbic Acid', category_he: 'נוגד חמצון', notes_he: 'ויטמין C', is_allergen: false },
            { e_number: 'E330', name_he: 'חומצת לימון', name_en: 'Citric Acid', category_he: 'מווסת חומציות', notes_he: 'שימוש נרחב מאוד', is_allergen: false },
            { e_number: 'E415', name_he: 'קסנתן גאם', name_en: 'Xanthan Gum', category_he: 'מייצב ומסמיך', notes_he: 'GMP - מאושר ברוב המזונות', is_allergen: false },
            { e_number: 'E440', name_he: 'פקטין', name_en: 'Pectin', category_he: 'מייצב ומקריש', notes_he: 'חיוני לייצור ריבות', is_allergen: false },
            { e_number: 'E412', name_he: 'גואר גאם', name_en: 'Guar Gum', category_he: 'מסמיך', notes_he: 'מקור צמחי', is_allergen: false },
            { e_number: 'E407', name_he: 'קראגינן', name_en: 'Carrageenan', category_he: 'מייצב', notes_he: 'נפוץ במוצרי חלב ורטבים', is_allergen: false },
            { e_number: 'E422', name_he: 'גליצרול', name_en: 'Glycerol', category_he: 'חומר הלחה', notes_he: 'שומר על רכות במאפים', is_allergen: false },
            { e_number: 'E500', name_he: 'סודיום קרבונט', name_en: 'Sodium Carbonates', category_he: 'מתפיח', notes_he: 'אבקת אפייה / סודה לשתייה', is_allergen: false },
            { e_number: 'E150d', name_he: 'קרמל סולפיט אמוניה', name_en: 'Caramel IV', category_he: 'צבע מאכל', notes_he: 'מכיל סולפיטים - חשד לאלרגן בריכוז גבוה', is_allergen: true },
            { e_number: 'E160a', name_he: 'בטא-קרוטן', name_en: 'Beta-carotene', category_he: 'צבע מאכל', notes_he: 'צבע צהוב-כתום טבעי', is_allergen: false },
            { e_number: 'E162', name_he: 'אדום סלק', name_en: 'Beetroot Red', category_he: 'צבע מאכל', notes_he: 'צבע אדום טבעי', is_allergen: false },
            { e_number: 'E220', name_he: 'גופרית דו-חמצנית', name_en: 'Sulphur Dioxide', category_he: 'משמר', notes_he: 'אלרגן חובה לסימון (סולפיטים)', is_allergen: true },
            { e_number: 'E621', name_he: 'מונוסודיום גלוטמט', name_en: 'Monosodium Glutamate', category_he: 'מחזק טעם', notes_he: 'נפוץ בתבלינים וחטיפים', is_allergen: false },
            { e_number: 'E950', name_he: 'אצסולפאם K', name_en: 'Acesulfame K', category_he: 'ממתיק', notes_he: 'ממתיק מלאכותי', is_allergen: false },
            { e_number: 'E955', name_he: 'סוכרלוז', name_en: 'Sucralose', category_he: 'ממתיק', notes_he: 'יציב בחום', is_allergen: false },
            { e_number: 'E322', name_he: 'לציטין', name_en: 'Lecithin', category_he: 'מתחלב', notes_he: 'בדרך כלל מסויה - אלרגן חובה לסימון', is_allergen: true },
            { e_number: 'E450', name_he: 'דיפוספטים', name_en: 'Diphosphates', category_he: 'מתפיח ומייצב', notes_he: 'נפוץ בבשרים ומאפים', is_allergen: false },
            { e_number: 'E471', name_he: 'מונו ודי-גליצרידים', name_en: 'Mono- and diglycerides', category_he: 'מתחלב', notes_he: 'משפר מרקם בלחם וגלידות', is_allergen: false }
          ];

          for (const additive of defaultAdditives) {
            await addDoc(additivesRef, {
              ...additive,
              created_at: serverTimestamp()
            });
          }
          console.log("Food additives seeding completed successfully.");
        }
        safeLocalStorageSet('seed_checked_additives_v2', 'true');
      } catch (error) {
        console.error("Error checking/seeding food additives:", error);
      } finally {
        setIsSeeding(false);
      }
    };

    if (isSuperAdmin && isAuthReady) {
      seedFoodAdditives();
    }
  }, [isSuperAdmin, isAuthReady]);

  // --- Seeding Food Categories (Global Admin only, optimized with limit(1) and cache check) ---
  useEffect(() => {
    const seedFoodCategories = async () => {
      if (!isSuperAdmin || isSeeding) return;
      if (safeLocalStorageGet('seed_checked_categories_v2') === 'true') return;
      
      try {
        const categoriesRef = collection(db, 'food_categories');
        const snapshot = await getDocs(query(categoriesRef, limit(1)));
        
        if (snapshot.empty) {
          console.log("Seeding food categories...");
          setIsSeeding(true);
          const defaultCategories = [
            { id: '1', category_name_he: 'משקאות קלים', description: 'משקאות לא אלכוהוליים בטעמים' },
            { id: '2', category_name_he: 'מוצרי מאפה', description: 'לחמים, עוגות ומאפים' },
            { id: '3', category_name_he: 'ממתקים', description: 'סוכריות, שוקולד ומוצרי קקאו' },
            { id: '4', category_name_he: 'שימורי פירות וירקות', description: 'פירות וירקות מעובדים וארוזים' },
            { id: '5', category_name_he: 'מוצרי בשר', description: 'בשר טחון, מעובד או מוכן לאכילה' },
            { id: '6', category_name_he: 'שמנים ושומנים', description: 'מרגרינה, שמנים ותחליפי שמן' },
            { id: '7', category_name_he: 'מוצרי חלב', description: 'גבינות, שמנת וקינוחי חלב' },
            { id: '8', category_name_he: 'רטבים ותבלינים', description: 'מיונז, קטשופ ותערובות תיבול' },
            { id: '9', category_name_he: 'גלידות וקינוחים', description: 'גלידות, קרחונים וקינוחים קפואים' },
            { id: '10', category_name_he: 'חטיפים', description: 'חטיפים על בסיס דגנים או תפוחי אדמה' }
          ];

          for (const cat of defaultCategories) {
            const { id, ...data } = cat;
            await setDoc(doc(db, 'food_categories', id), data);
          }
          console.log("Food categories seeding completed successfully.");
        }
        safeLocalStorageSet('seed_checked_categories_v2', 'true');
      } catch (error) {
        console.error("Error checking/seeding food categories:", error);
      } finally {
        setIsSeeding(false);
      }
    };

    if (isSuperAdmin && isAuthReady) {
      seedFoodCategories();
    }
  }, [isSuperAdmin, isAuthReady]);

  // --- Cooking Factors Fetching (System Baseline) ---
  useEffect(() => {
    if (!isAuthReady || !user) {
      if (isAuthReady && !user) {
        setSystemCookingFactors([]);
      }
      return;
    }

    const q = query(collection(db, 'cooking_factors'), orderBy('process_name_he', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setQuotaError(null);
      const factorsList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as CookingFactor));
      const uniqueFactorsMap = new Map<string, CookingFactor>();
      factorsList.forEach(item => {
        const key = `${item.process_name_he}_${item.yield_factor}`;
        if (!uniqueFactorsMap.has(key)) {
          uniqueFactorsMap.set(key, item);
        }
      });
      const uniqueList = Array.from(uniqueFactorsMap.values());
      setSystemCookingFactors(uniqueList);
      safeLocalStorageSetJSON('cached_cooking_factors', uniqueList);
    }, (error) => {
      const msg = error.message.toLowerCase();
      const isQuota = msg.includes('quota') || msg.includes('resource-exhausted') || msg.includes('מכסת');
      if (isQuota) {
        console.warn("Firestore Quota exceeded - using offline fallback for cooking factors");
        setQuotaError('מכסת הקריאה היומית של Firestore הסתיימה. הופעלו מקדמי בישול כברירת מחדל.');
        setSystemCookingFactors(DEFAULT_COOKING_FACTORS);
      } else {
        console.error("Error in cooking factors snapshot:", error);
        handleFirestoreError(error, OperationType.LIST, 'cooking_factors');
      }
    });

    return () => unsubscribe();
  }, [isAuthReady, user?.uid]);

  // --- Food Additives Fetching (System Baseline) ---
  useEffect(() => {
    if (!isAuthReady || !user) {
      if (isAuthReady && !user) {
        setSystemFoodAdditives([]);
      }
      return;
    }

    const q = query(collection(db, 'food_additives'), orderBy('e_number', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setQuotaError(null);
      const additivesList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as FoodAdditive));
      const uniqueAdditives = Array.from(new Map(additivesList.map(item => [item.id, item])).values());
      setSystemFoodAdditives(uniqueAdditives);
      safeLocalStorageSetJSON('cached_food_additives', uniqueAdditives);
    }, (error) => {
      const msg = error.message.toLowerCase();
      const isQuota = msg.includes('quota') || msg.includes('resource-exhausted') || msg.includes('מכסת');
      if (isQuota) {
        console.warn("Firestore Quota exceeded - using offline fallback for food additives");
        setQuotaError('מכסת הקריאה היומית של Firestore הסתיימה. הופעלו תוספי מזון כברירת מחדל.');
        setSystemFoodAdditives(DEFAULT_FOOD_ADDITIVES);
      } else {
        console.error("Error in food additives snapshot:", error);
        handleFirestoreError(error, OperationType.LIST, 'food_additives');
      }
    });

    return () => unsubscribe();
  }, [isAuthReady, user?.uid]);

  // --- Food Categories Fetching (System Baseline) ---
  useEffect(() => {
    if (!isAuthReady || !user) {
      if (isAuthReady && !user) {
        setSystemFoodCategories([]);
      }
      return;
    }

    const q = query(collection(db, 'food_categories'), orderBy('category_name_he', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setQuotaError(null);
      const categoriesList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as FoodCategory));
      const uniqueCategoriesMap = new Map<string, FoodCategory>();
      categoriesList.forEach(item => {
        if (!uniqueCategoriesMap.has(item.category_name_he)) {
          uniqueCategoriesMap.set(item.category_name_he, item);
        }
      });
      const uniqueCats = Array.from(uniqueCategoriesMap.values());
      setSystemFoodCategories(uniqueCats);
      safeLocalStorageSetJSON('cached_food_categories', uniqueCats);
    }, (error) => {
      const msg = error.message.toLowerCase();
      const isQuota = msg.includes('quota') || msg.includes('resource-exhausted') || msg.includes('מכסת');
      if (isQuota) {
        console.warn("Firestore Quota exceeded - using offline fallback for food categories");
        setQuotaError('מכסת הקריאה היומית של Firestore הסתיימה. הופעלו קטגוריות מזון כברירת מחדל.');
        setSystemFoodCategories(DEFAULT_FOOD_CATEGORIES);
      } else {
        console.error("Error in food categories snapshot:", error);
        handleFirestoreError(error, OperationType.LIST, 'food_categories');
      }
    });

    return () => unsubscribe();
  }, [isAuthReady, user?.uid]);

  // --- Additive Limits Fetching (System Baseline) ---
  useEffect(() => {
    if (!isAuthReady || !user) {
      if (isAuthReady && !user) {
        setSystemAdditiveLimits([]);
      }
      return;
    }

    const q = query(collection(db, 'additive_limits'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setQuotaError(null);
      const limitsList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AdditiveLimit));
      const uniqueLimits = Array.from(new Map(limitsList.map(item => [item.id, item])).values());
      setSystemAdditiveLimits(uniqueLimits);
      safeLocalStorageSetJSON('cached_additive_limits', uniqueLimits);
    }, (error) => {
      const msg = error.message.toLowerCase();
      const isQuota = msg.includes('quota') || msg.includes('resource-exhausted') || msg.includes('מכסת');
      if (isQuota) {
        console.warn("Firestore Quota exceeded - using offline fallback for additive limits");
        setQuotaError('מכסת הקריאה היומית של Firestore הסתיימה. הופעלו מגבלות תוספי מזון כברירת מחדל.');
        setSystemAdditiveLimits(DEFAULT_ADDITIVE_LIMITS);
      } else {
        console.error("Error in additive limits snapshot:", error);
        handleFirestoreError(error, OperationType.LIST, 'additive_limits');
      }
    });

    return () => unsubscribe();
  }, [isAuthReady, user?.uid]);

  // --- Allergens, Keywords & Declarations Fetching (System Baseline) ---
  useEffect(() => {
    if (!isAuthReady || !user) {
      if (isAuthReady && !user) {
        setSystemAllergens([]);
        setSystemAllergenKeywords([]);
      }
      return;
    }

    const qAllergens = query(collection(db, 'allergens_master'));
    const unsubscribeAllergens = onSnapshot(qAllergens, (snapshot) => {
      setQuotaError(null);
      const allergenList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AllergenMaster));
      const uniqueAllergens = Array.from(new Map(allergenList.map(item => [item.id, item])).values());
      uniqueAllergens.sort((a, b) => (a.eu_ref_code || '').localeCompare(b.eu_ref_code || ''));
      if (!uniqueAllergens.some(a => a.id === 'coconut' || a.name_he === 'קוקוס')) {
        uniqueAllergens.push({
          id: 'coconut',
          name_he: 'קוקוס',
          name_en: 'Coconut',
          eu_ref_code: 'Custom',
          is_active: true
        });
      }
      setSystemAllergens(uniqueAllergens);
      safeLocalStorageSetJSON('cached_allergens_master', uniqueAllergens);
    }, (error) => {
      const msg = error.message.toLowerCase();
      const isQuota = msg.includes('quota') || msg.includes('resource-exhausted') || msg.includes('מכסת');
      if (isQuota) {
        console.warn("Firestore Quota exceeded - using offline fallback for allergens");
        setQuotaError('מכסת הקריאה היומית של Firestore הסתיימה. הופעלו אלרגנים כברירת מחדל.');
        setSystemAllergens(DEFAULT_ALLERGENS);
      } else {
        console.error("Error in allergens snapshot:", error);
        handleFirestoreError(error, OperationType.LIST, 'allergens_master');
      }
    });

    const qKeywords = query(collection(db, 'allergen_keywords'));
    const unsubscribeKeywords = onSnapshot(qKeywords, (snapshot) => {
      setQuotaError(null);
      const keywordsList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AllergenKeyword));
      const uniqueKeywords = Array.from(new Map(keywordsList.map(item => [item.id, item])).values());
      setSystemAllergenKeywords(uniqueKeywords);
      safeLocalStorageSetJSON('cached_allergen_keywords', uniqueKeywords);
    }, (error) => {
      const msg = error.message.toLowerCase();
      const isQuota = msg.includes('quota') || msg.includes('resource-exhausted') || msg.includes('מכסת');
      if (isQuota) {
        console.warn("Firestore Quota exceeded - using offline fallback for allergen keywords");
        setQuotaError('מכסת הקריאה היומית של Firestore הסתיימה. הופעלו מילות מפתח לאלרגנים כברירת מחדל.');
        setSystemAllergenKeywords(DEFAULT_ALLERGEN_KEYWORDS);
      } else {
        console.error("Error in keywords snapshot:", error);
        handleFirestoreError(error, OperationType.LIST, 'allergen_keywords');
      }
    });

    const qDeclarations = query(collection(db, 'declarations'), orderBy('text', 'asc'));
    const unsubscribeDeclarations = onSnapshot(qDeclarations, (snapshot) => {
      setQuotaError(null);
      const declarationsList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Declaration));
      const uniqueDeclarations = Array.from(new Map(declarationsList.map(item => [item.id, item])).values());
      setSystemDeclarations(uniqueDeclarations);
      safeLocalStorageSetJSON('cached_declarations', uniqueDeclarations);
    }, (error) => {
      const msg = error.message.toLowerCase();
      const isQuota = msg.includes('quota') || msg.includes('resource-exhausted') || msg.includes('מכסת');
      if (isQuota) {
        console.warn("Firestore Quota exceeded - using offline fallback for declarations");
        setQuotaError('מכסת הקריאה היומית של Firestore הסתיימה. הופעלו הצהרות ברירת מחדל.');
        setSystemDeclarations(DEFAULT_DECLARATIONS_LIST);
      } else {
        console.error("Error in declarations snapshot:", error);
        handleFirestoreError(error, OperationType.LIST, 'declarations');
      }
    });

    return () => {
      unsubscribeAllergens();
      unsubscribeKeywords();
      unsubscribeDeclarations();
    };
  }, [isAuthReady, user?.uid]);

  // --- Group-Scoped Maintenance Additions & Overrides Fetching ---
  useEffect(() => {
    if (!isAuthReady || !user) {
      setGroupMaintenanceItems([]);
      return;
    }

    if (isSuperAdmin) {
      const unsub = onSnapshot(
        collection(db, 'group_maintenance'),
        (snap) => {
          const items = snap.docs.map(d => ({ id: d.id, ...(d.data() as any) } as GroupMaintenanceRecord));
          setGroupMaintenanceItems(items);
        },
        (err) => {
          console.warn('Error listening to group_maintenance (SuperAdmin):', err);
        }
      );
      return () => unsub();
    }

    if (!currentUserProfile) return;
    const myGrp = (currentUserProfile.group || 'יזמים').trim();
    const myGrpId = currentUserProfile.groupId || (myGrp === 'יזמים' ? 'group-entrepreneurs' : `group-${myGrp}`);

    const buckets = new Map<string, Map<string, GroupMaintenanceRecord>>();
    const publishMerged = () => {
      const merged = new Map<string, GroupMaintenanceRecord>();
      buckets.forEach((m) => m.forEach((rec, id) => merged.set(id, rec)));
      setGroupMaintenanceItems(Array.from(merged.values()));
    };

    const subscribeBucket = (key: string, q: any) =>
      onSnapshot(
        q,
        (snap: any) => {
          const next = new Map<string, GroupMaintenanceRecord>();
          snap.docs.forEach((d: any) => {
            next.set(d.id, { id: d.id, ...(d.data() as any) } as GroupMaintenanceRecord);
          });
          buckets.set(key, next);
          publishMerged();
        },
        (err: any) => {
          console.warn(`Error listening to group_maintenance (${key}):`, err);
        }
      );

    const unsubs = [
      subscribeBucket('groupId', query(collection(db, 'group_maintenance'), where('groupId', '==', myGrpId))),
      subscribeBucket('group', query(collection(db, 'group_maintenance'), where('group', '==', myGrp)))
    ];

    return () => unsubs.forEach(u => u());
  }, [isAuthReady, user?.uid, isSuperAdmin, currentUserProfile?.group, currentUserProfile?.groupId]);

  // --- Debounce Search ---
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const renderSubIngredients = (subs: SubIngredient[], depth = 0, parentId = 'root') => {
    return subs.map((sub, idx) => (
      <React.Fragment key={`${parentId}-${sub.foodId || sub.nameHe}-${idx}`}>
        <div 
          className="grid grid-cols-12 gap-4 px-6 py-4 items-center hover:bg-stone-50/50 transition-colors"
          style={{ paddingRight: `${24 + depth * 20}px` }}
        >
          <div className="col-span-6 flex items-center gap-2">
            {depth > 0 && <span className="text-stone-300">↳</span>}
            <span className={`font-bold ${depth === 0 ? 'text-stone-900' : 'text-stone-600'}`}>{sub.nameHe}</span>
            {sub.subIngredients && sub.subIngredients.length > 0 && (
              <span className="text-[8px] bg-stone-100 text-stone-500 px-1.5 rounded-full uppercase tracking-tighter shrink-0">מורכב</span>
            )}
          </div>
          <div className="col-span-3 text-center font-mono text-sm text-stone-600">
            {sub.percentage !== undefined && sub.percentage !== null ? `${sub.percentage}%` : ""}
          </div>
          <div className="col-span-3 text-left">
            {sub.QUIDString ? (
              <span className="text-xs font-black text-orange-600 bg-orange-50 px-2 py-1 rounded-lg border border-orange-100 inline-block">
                {sub.QUIDString}
              </span>
            ) : null}
          </div>
        </div>
        {sub.subIngredients && sub.subIngredients.length > 0 && renderSubIngredients(sub.subIngredients, depth + 1, sub.foodId || sub.nameHe)}
      </React.Fragment>
    ));
  };

  const handleAddNewCustomAllergen = async () => {
    setCustomAllergenError('');
    setCustomAllergenSuccess('');
    
    const nameHeTrimmed = newCustomAllergenHe.trim();
    if (!nameHeTrimmed) {
      setCustomAllergenError('נא למלא שם אלרגן בעברית');
      return;
    }

    const nameEnTrimmed = newCustomAllergenEn.trim() || nameHeTrimmed;
    
    try {
      // Check if it already exists (case-insensitive)
      const exists = allergens.some(a => 
        a.name_he.toLowerCase() === nameHeTrimmed.toLowerCase() || 
        (a.name_en && a.name_en.toLowerCase() === nameEnTrimmed.toLowerCase())
      );
      if (exists) {
        setCustomAllergenError('אלרגן זה כבר קיים ברשימה');
        return;
      }

      const newAllergenPayload = {
        name_he: nameHeTrimmed,
        name_en: nameEnTrimmed,
        eu_ref_code: 'Custom',
        is_active: true,
        source: 'COMPONENT'
      };

      const savedDocId = await saveMaintenanceRecord('allergens_master', newAllergenPayload, null, maintenanceGroupContext);
      const resolvedAllergenId =
        isSuperAdmin && (maintenanceGroupFilter === 'all' || maintenanceGroupFilter === 'system')
          ? savedDocId
          : `gm_${savedDocId}`;

      // Successfully added!
      setCustomAllergenSuccess('האלרגן נוסף בהצלחה לרשימה ומכיל סומן עבורו!');
      
      // Auto-select this allergen inside containsAllergens of formData
      setFormData(prev => ({
        ...prev,
        containsAllergens: [...prev.containsAllergens, resolvedAllergenId]
      }));

      setNewCustomAllergenHe('');
      setNewCustomAllergenEn('');
    } catch (err) {
      console.error("Error adding custom allergen: ", err);
      setCustomAllergenError('שגיאה בשמירת האלרגן החדש במערכת.');
    }
  };

  // --- Handlers ---
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || isSavingFood) return;

    // Validation
    if (!formData.nameHe?.trim()) {
      notify.warning('נא להזין שם בעברית');
      return;
    }
    if (!formData.category) {
      notify.warning('נא לבחור קטגוריה');
      return;
    }

    setIsSavingFood(true);
    const foodId = formData.id || `user-${Date.now()}`;
    const foodRef = doc(db, 'foods', foodId);

    // Calculate nutrients from sub-ingredients if requested
    let finalNutrients: Record<string, number> = {};
    if (formData.calculateNutrientsFromSubIngredients && formData.subIngredients.length > 0) {
      const calculated: Record<string, number> = {};
      MANDATORY_NUTRIENTS.forEach(n => calculated[n.id] = 0);
      
      formData.subIngredients.forEach(sub => {
        const subFood = foods.find(f => f.id === sub.foodId);
        if (subFood && subFood.nutrients) {
          subFood.nutrients.forEach(n => {
            calculated[n.code] = (calculated[n.code] || 0) + (n.value * sub.weightPer100g / 100);
          });
        }
      });
      finalNutrients = calculated;
    } else {
      Object.entries(formData.nutrients).forEach(([code, val]) => {
        finalNutrients[code] = parseFloat(val as string) || 0;
      });
    }

    // Nutrient validation: at least one nutrient must be > 0
    const hasNutrient = Object.values(finalNutrients).some((val: any) => (Number(val) || 0) > 0);
    if (!hasNutrient) {
      notify.warning('יש להזין לפחות ערך תזונתי אחד הגדול מ-0');
      setIsSavingFood(false);
      return;
    }

    const isNewFood = !editingFood;
    const isFromRecipe = isFoodCreatedFromRecipe || (isNewFood && activeRecipeEditors.length > 0);
    const shouldAutoLockNewFood = isFromRecipe && isNewFood && !unlockFoodOnSaveRef.current && !!user;

    try {
      await runTransaction(db, async (transaction) => {
        // 2. Prepare nutrients
        const nutrients: any[] = Object.entries(finalNutrients).map(([code, value]) => {
          const nutrientInfo = ALL_NUTRIENTS.find(n => n.id === code) || 
                               ISRAELI_MANDATORY_NUTRIENTS.find(n => n.id === code) || 
                               ISRAELI_OPTIONAL_LIST.find(n => n.id === code) || 
                               customNutrientMetadata[code];
          return {
            food_id: foodId,
            code,
            source_nutrient_id: 0,
            name_en: nutrientInfo?.labelEn || (nutrientInfo as any)?.label || code,
            name_he: nutrientInfo?.labelHe || '',
            value,
            unit_en: nutrientInfo?.unitEn || (nutrientInfo as any)?.unit || '',
            unit_he: nutrientInfo?.unitHe || '',
            basis: '100g'
          };
        });

        // 2.5 Prepare nutrients summary
        const nutrientsSummary: Record<string, any> = {};
        nutrients.forEach(n => {
          nutrientsSummary[n.code] = {
            value: n.value,
            unit_en: n.unit_en,
            unit_he: n.unit_he,
            name_en: n.name_en,
            name_he: n.name_he
          };
        });

        // 3. Prepare servings
        const servings: any[] = formData.servings.map(s => ({
          food_id: foodId,
          amount: s.amount,
          unit: s.unit || null,
          gram_weight: s.gramWeight
        }));

        // 1. Prepare food data (mapping camelCase to snake_case for DB)
        if (editingFood && editingFood.isLocked && editingFood.lockedByUid && editingFood.lockedByUid !== user?.uid && !isAdmin) {
          const msg = `רכיב זה נעול לעריכה על ידי ${editingFood.lockedByName || editingFood.lockedByEmail || 'משתמש אחר'}. לא ניתן לשמור שינויים.`;
          notify.error(msg);
          setIsSavingFood(false);
          return;
        }

        const foodData = {
          id: foodId,
          source: formData.source || 'USER',
          source_record_id: formData.sourceRecordId || Date.now(),
          data_type: formData.dataType || 'Manual',
          name_en: formData.nameEn?.trim() || '',
          name_he: formData.nameHe || null,
          originalName: formData.originalName || '',
          original_name: formData.originalName || '',
          labelDisplayDescription: formData.labelDisplayDescription?.trim() || '',
          label_display_description: formData.labelDisplayDescription?.trim() || null,
          description: formData.description || '',
          description_he: formData.descriptionHe || null,
          category: normalizeCategory(formData.category),
          base_unit: formData.baseUnit || '100g',
          ingredients_text: formData.ingredientsText || null,
          brand: formData.brand || null,
          barcode: formData.barcode || null,
          aliases: formData.aliases || { he: [] },
          manufacturer_supplier: formData.manufacturerSupplier || null,
          manufacturer_raw_material_name: formData.manufacturerRawMaterialName || null,
          manufacturer_sku: formData.manufacturerSku || null,
          publication_date: formData.publicationDate || new Date().toISOString().split('T')[0],
          last_synced_at: serverTimestamp(),
          sub_ingredients: formData.subIngredients || [],
          isLocked: shouldAutoLockNewFood ? true : (unlockFoodOnSaveRef.current ? false : (editingFood?.isLocked || false)),
          lockedByUid: shouldAutoLockNewFood ? user?.uid || null : (unlockFoodOnSaveRef.current ? null : (editingFood?.lockedByUid || null)),
          lockedByName: shouldAutoLockNewFood ? (user?.displayName || user?.email || 'משתמש') : (unlockFoodOnSaveRef.current ? null : (editingFood?.lockedByName || null)),
          lockedByEmail: shouldAutoLockNewFood ? (user?.email || '') : (unlockFoodOnSaveRef.current ? null : (editingFood?.lockedByEmail || null)),
          lockedAt: shouldAutoLockNewFood ? new Date().toISOString() : (unlockFoodOnSaveRef.current ? null : (editingFood?.lockedAt || null)),
          userId: editingFood ? (editingFood.userId || user?.uid) : user?.uid,
          creatorName: editingFood ? (editingFood.creatorName || getFoodUserDisplay(editingFood).displayName) : (user?.displayName || user?.email?.split('@')[0] || 'משתמש'),
          creatorEmail: editingFood ? (editingFood.creatorEmail || user?.email || '') : (user?.email || ''),
          group: editingFood ? (editingFood.group || currentUserProfile?.group || 'יזמים') : (currentUserProfile?.group || 'יזמים'),
          groupId: editingFood ? (editingFood.groupId || currentUserProfile?.groupId || 'group-entrepreneurs') : (currentUserProfile?.groupId || 'group-entrepreneurs'),
          distributedTo: editingFood ? (editingFood.distributedTo || []) : [],
          isPublic: formData.isPublic || false,
          sharedWith: formData.sharedWith || [],
          calculate_nutrients_from_sub_ingredients: formData.calculateNutrientsFromSubIngredients || false,
          nutrients,
          nutrients_summary: nutrientsSummary,
          servings,
          contains_allergens: formData.containsAllergens || [],
          may_contain_allergens: formData.mayContainAllergens || [],
          countryOfOrigin: formData.countryOfOrigin || '',
          country_of_origin: formData.countryOfOrigin || '',
          physicalChemicalProps: formData.physicalChemicalProps || [],
          physical_chemical_props: formData.physicalChemicalProps || [],
          microbiologicalLimits: formData.microbiologicalLimits || [],
          microbiological_limits: formData.microbiologicalLimits || [],
          shelfLifeDuration: formData.shelfLifeDuration !== '' ? Number(formData.shelfLifeDuration) : null,
          shelf_life_duration: formData.shelfLifeDuration !== '' ? Number(formData.shelfLifeDuration) : null,
          shelfLifeUnit: formData.shelfLifeUnit || 'days',
          shelf_life_unit: formData.shelfLifeUnit || 'days',
          foodCertifications: formData.foodCertifications || [],
          food_certifications: formData.foodCertifications || [],
          foodDeclarations: formData.foodDeclarations || [],
          food_declarations: formData.foodDeclarations || []
        };

        // 4. Upsert food
        transaction.set(foodRef, foodData);

        // Convert to Food type (camelCase)
        const newFood: Food = {
          id: foodId,
          source: foodData.source as any,
          sourceRecordId: foodData.source_record_id,
          dataType: foodData.data_type,
          nameEn: foodData.name_en,
          nameHe: foodData.name_he || '',
          originalName: foodData.originalName,
          labelDisplayDescription: foodData.labelDisplayDescription || '',
          description: foodData.description,
          descriptionHe: foodData.description_he || '',
          category: foodData.category,
          baseUnit: foodData.base_unit,
          ingredientsText: foodData.ingredients_text || '',
          brand: foodData.brand || '',
          barcode: foodData.barcode || '',
          aliases: foodData.aliases,
          manufacturerSupplier: foodData.manufacturer_supplier || '',
          manufacturerRawMaterialName: foodData.manufacturer_raw_material_name || '',
          manufacturerSku: foodData.manufacturer_sku || '',
          publicationDate: foodData.publication_date,
          lastSyncedAt: foodData.last_synced_at || null,
          subIngredients: foodData.sub_ingredients,
          calculateNutrientsFromSubIngredients: foodData.calculate_nutrients_from_sub_ingredients,
          nutrients: nutrients.map(n => ({
            code: n.code,
            name_en: n.name_en,
            name_he: n.name_he,
            value: n.value,
            unit_en: n.unit_en,
            unit_he: n.unit_he,
            basis: n.basis
          })),
          nutrientsSummary: Object.entries(nutrientsSummary).reduce((acc: any, [code, info]: [string, any]) => {
            acc[code] = info.value;
            return acc;
          }, {}),
          servings: servings.map(s => ({
            amount: s.amount,
            unit: s.unit,
            gramWeight: s.gram_weight
          })),
          containsAllergens: foodData.contains_allergens,
          mayContainAllergens: foodData.may_contain_allergens,
          isPublic: foodData.isPublic || false,
          sharedWith: foodData.sharedWith || [],
          userId: foodData.userId || null,
          group: foodData.group,
          groupId: foodData.groupId,
          distributedTo: foodData.distributedTo,
          creatorName: foodData.creatorName,
          creatorEmail: foodData.creatorEmail,
          countryOfOrigin: foodData.countryOfOrigin,
          physicalChemicalProps: foodData.physicalChemicalProps,
          microbiologicalLimits: foodData.microbiologicalLimits,
          shelfLifeDuration: foodData.shelfLifeDuration !== null ? foodData.shelfLifeDuration : undefined,
          shelfLifeUnit: foodData.shelfLifeUnit,
          foodCertifications: foodData.foodCertifications,
          foodDeclarations: foodData.foodDeclarations,
          isLocked: foodData.isLocked,
          lockedByUid: foodData.lockedByUid,
          lockedByName: foodData.lockedByName,
          lockedByEmail: foodData.lockedByEmail,
          lockedAt: foodData.lockedAt
        };

        // If we are in recipe builder or document importer, pass the brand new ingredient back
        if ((activeRecipeEditors.length > 0 || showRecipeDocumentImporter || isFoodCreatedFromRecipe) && !editingFood) {
          setNewlyCreatedFoodForRecipe(newFood);
          console.log("App.tsx: Setting lastAddedFood to newly created food:", newFood);
          setLastAddedFood(newFood);
        } else {
          setLastAddedFood(newFood);
        }

        // We NO LONGER delete from food_servings or food_nutrients here
        // to save on write quota. The new data is self-contained in the 'foods' document.
        // We also NO LONGER save to 'food_raw_data' to save on write quota.
      });
      if (unlockFoodOnSaveRef.current) {
        setToast({ message: 'הרכיב נשמר והנעילה שוחררה בהצלחה. כעת חברי הקבוצה יכולים לערוך אותו.', type: 'success' });
        setTimeout(() => setToast(null), 3500);
      } else if (shouldAutoLockNewFood) {
        setToast({ message: 'הרכיב החדש נוצר וננעל אוטומטית לעריכתך', type: 'success' });
        setTimeout(() => setToast(null), 3500);
      }
      unlockFoodOnSaveRef.current = false;
      closeModal();
    } catch (error) {
      unlockFoodOnSaveRef.current = false;
      handleFirestoreError(error, editingFood ? OperationType.UPDATE : OperationType.CREATE, 'foods');
    } finally {
      setIsSavingFood(false);
    }
  };

  const handleDelete = async (food: Food) => {
    setFoodToDelete(food);
  };

  const [isDeleting, setIsDeleting] = useState(false);
  const [deletedFoodIds, setDeletedFoodIds] = useState<Set<string>>(new Set());

  const confirmDelete = async () => {
    if (!foodToDelete) return;
    const foodId = foodToDelete.id;
    setIsDeleting(true);
    
    // Optimistic update: Add to deletedFoodIds
    setDeletedFoodIds(prev => new Set(prev).add(foodId));
    
    try {
      const foodRef = doc(db, 'foods', foodId);
      await deleteDoc(foodRef);
      
      // If this was a composite ingredient, update the corresponding recipe
      if (foodToDelete.recipeId) {
        console.log(`Food was linked to recipe ${foodToDelete.recipeId}. Updating recipe status...`);
        const recipeRef = doc(db, 'recipes', foodToDelete.recipeId);
        try {
          await updateDoc(recipeRef, {
            isCompositeIngredient: false,
            linkedFoodId: null
          });
        } catch (recipeError) {
          console.error('Error updating linked recipe:', recipeError);
          // We don't fail the whole operation if recipe update fails (e.g. recipe already deleted)
        }
      }
      
      setFoodToDelete(null);
      closeModal();
      setToast({ message: 'הרכיב נמחק בהצלחה', type: 'success' });
      setTimeout(() => setToast(null), 3000);
    } catch (error) {
      // Rollback optimistic update
      setDeletedFoodIds(prev => {
        const next = new Set(prev);
        next.delete(foodId);
        return next;
      });
      handleFirestoreError(error, OperationType.DELETE, 'foods');
      setToast({ message: 'שגיאה במחיקת הרכיב', type: 'error' });
      setTimeout(() => setToast(null), 3000);
    } finally {
      setIsDeleting(false);
    }
  };

  const checkFoodChanged = (currentData: any, initialData: any) => {
    if (!initialData) return false;
    
    // Compare basic fields
    if ((currentData.source || 'USER') !== (initialData.source || 'USER')) return true;
    if ((currentData.nameHe || '') !== (initialData.nameHe || '')) return true;
    if ((currentData.nameEn || '') !== (initialData.nameEn || '')) return true;
    if ((currentData.originalName || '') !== (initialData.originalName || '')) return true;
    if ((currentData.labelDisplayDescription || '') !== (initialData.labelDisplayDescription || '')) return true;
    if ((currentData.descriptionHe || '') !== (initialData.descriptionHe || '')) return true;
    if ((currentData.description || '') !== (initialData.description || '')) return true;
    if ((currentData.category || '') !== (initialData.category || '')) return true;
    if ((currentData.baseUnit || '100g') !== (initialData.baseUnit || '100g')) return true;
    if ((currentData.ingredientsText || '') !== (initialData.ingredientsText || '')) return true;
    if ((currentData.brand || '') !== (initialData.brand || '')) return true;
    if ((currentData.barcode || '') !== (initialData.barcode || '')) return true;
    if (!!currentData.calculateNutrientsFromSubIngredients !== !!initialData.calculateNutrientsFromSubIngredients) return true;
    if (!!currentData.isPublic !== !!initialData.isPublic) return true;
    if ((currentData.countryOfOrigin || '') !== (initialData.countryOfOrigin || '')) return true;
    if ((currentData.shelfLifeDuration || '') !== (initialData.shelfLifeDuration || '')) return true;
    if ((currentData.shelfLifeUnit || 'days') !== (initialData.shelfLifeUnit || 'days')) return true;
    if (JSON.stringify(currentData.physicalChemicalProps || []) !== JSON.stringify(initialData.physicalChemicalProps || [])) return true;
    if (JSON.stringify(currentData.microbiologicalLimits || []) !== JSON.stringify(initialData.microbiologicalLimits || [])) return true;
    if (JSON.stringify(currentData.foodCertifications || []) !== JSON.stringify(initialData.foodCertifications || [])) return true;
    if (JSON.stringify(currentData.foodDeclarations || []) !== JSON.stringify(initialData.foodDeclarations || [])) return true;
    
    // Compare nutrients
    const currentNutrients = currentData.nutrients || {};
    const initialNutrients = initialData.nutrients || {};
    const allKeys = new Set([...Object.keys(currentNutrients), ...Object.keys(initialNutrients)]);
    for (const key of allKeys) {
      const curVal = currentNutrients[key] !== undefined ? String(currentNutrients[key]).trim() : '';
      const initVal = initialNutrients[key] !== undefined ? String(initialNutrients[key]).trim() : '';
      if (curVal !== initVal) {
        return true;
      }
    }
    
    // Compare list arrays length and contents
    if (JSON.stringify(currentData.containsAllergens || []) !== JSON.stringify(initialData.containsAllergens || [])) return true;
    if (JSON.stringify(currentData.mayContainAllergens || []) !== JSON.stringify(initialData.mayContainAllergens || [])) return true;
    if (JSON.stringify(currentData.subIngredients || []) !== JSON.stringify(initialData.subIngredients || [])) return true;
    if (JSON.stringify(currentData.servings || []) !== JSON.stringify(initialData.servings || [])) return true;
    if (JSON.stringify(currentData.sharedWith || []) !== JSON.stringify(initialData.sharedWith || [])) return true;
    
    return false;
  };

  const handleExitWithoutCancel = () => {
    if (checkFoodChanged(formData, initialFormData)) {
      setShowFoodExitConfirm(true);
    } else {
      closeModal();
    }
  };

  const openModal = (food?: Food, initialName?: string) => {
    let data;
    const localCustomMeta: Record<string, any> = {};
    if (food) {
      if (food.nutrients) {
        food.nutrients.forEach(n => {
          const isMandatory = ISRAELI_MANDATORY_NUTRIENTS.some(mn => mn.id === n.code);
          const isPredefinedOptional = ISRAELI_OPTIONAL_LIST.some(on => on.id === n.code);
          if (!isMandatory && !isPredefinedOptional) {
            localCustomMeta[n.code] = {
              labelHe: (n as any).nameHe || n.name_he || n.name_en || n.code,
              labelEn: (n as any).nameEn || n.name_en || n.name_he || n.code,
              unitHe: (n as any).unitHe || n.unit_he || n.unit_en || '',
              unitEn: (n as any).unitEn || n.unit_en || n.unit_he || '',
              type: 'אחר'
            };
          }
        });
      }
      setCustomNutrientMetadata(localCustomMeta);

      setEditingFood(food);
      setIsEditMode(false);
      data = {
        id: food.id,
        source: food.source,
        sourceRecordId: food.sourceRecordId,
        dataType: food.dataType || 'Manual',
        nameEn: food.nameEn || '',
        nameHe: food.nameHe || '',
        originalName: food.originalName || '',
        labelDisplayDescription: food.labelDisplayDescription || '',
        description: food.description || '',
        descriptionHe: food.descriptionHe || '',
        category: normalizeCategory(food.category),
        baseUnit: food.baseUnit || '100g',
        ingredientsText: food.ingredientsText || '',
        brand: food.brand || '',
        barcode: food.barcode || '',
        publicationDate: food.publicationDate || new Date().toISOString().split('T')[0],
        aliases: (food.aliases && food.aliases.he) ? food.aliases : { he: [] },
        manufacturerSupplier: food.manufacturerSupplier || '',
        manufacturerRawMaterialName: food.manufacturerRawMaterialName || '',
        manufacturerSku: food.manufacturerSku || '',
        subIngredients: food.subIngredients || [],
        calculateNutrientsFromSubIngredients: food.calculateNutrientsFromSubIngredients || false,
        nutrients: {
          ...ISRAELI_MANDATORY_NUTRIENTS.reduce((acc, n) => ({ ...acc, [n.id]: 0 }), {} as Record<string, string | number>),
          ...(food.nutrientsSummary ? Object.fromEntries(
            Object.entries(food.nutrientsSummary).map(([k, v]: [string, any]) => [
              k, 
              typeof v === 'object' && v !== null && 'value' in v ? v.value : v
            ])
          ) : {}),
          ...(food.nutrients ? food.nutrients.reduce((acc, n: any) => ({ ...acc, [n.code || n.id]: n.value !== undefined ? n.value : (n.amount !== undefined ? n.amount : 0) }), {} as Record<string, string | number>) : {})
        },
        servings: food.servings || [],
        containsAllergens: food.containsAllergens || [],
        mayContainAllergens: food.mayContainAllergens || [],
        isPublic: food.isPublic || false,
        sharedWith: food.sharedWith || [],
        countryOfOrigin: food.countryOfOrigin || '',
        physicalChemicalProps: food.physicalChemicalProps || [],
        microbiologicalLimits: food.microbiologicalLimits || [],
        shelfLifeDuration: food.shelfLifeDuration !== undefined ? food.shelfLifeDuration : '',
        shelfLifeUnit: food.shelfLifeUnit || 'days',
        foodCertifications: food.foodCertifications || [],
        foodDeclarations: food.foodDeclarations || []
      };

      if (food.nutrients) {
        const waterNut = food.nutrients.find((n: any) => n.code === 'water_g' || n.code === 'water' || n.id === 'water_g' || n.id === 'water');
        if (waterNut && (waterNut.value !== undefined || (waterNut as any).amount !== undefined)) {
          data.nutrients['water_g'] = waterNut.value !== undefined ? waterNut.value : (waterNut as any).amount;
        }
      }
      if (food.nutrientsSummary) {
        const summaryObj = food.nutrientsSummary as Record<string, any>;
        const rawWater = summaryObj.water_g ?? summaryObj.water;
        if (rawWater !== undefined && (data.nutrients['water_g'] === undefined || data.nutrients['water_g'] === 0)) {
          data.nutrients['water_g'] = typeof rawWater === 'object' && rawWater !== null && 'value' in rawWater ? rawWater.value : rawWater;
        }
      }
    } else {
      setCustomNutrientMetadata({});
      setEditingFood(null);
      setIsEditMode(true);
      data = {
        id: '',
        source: 'USER',
        sourceRecordId: Date.now(),
        dataType: 'Manual',
        nameEn: '',
        nameHe: initialName || '',
        originalName: '',
        labelDisplayDescription: '',
        description: '',
        descriptionHe: '',
        category: '',
        baseUnit: '100g',
        ingredientsText: '',
        brand: '',
        barcode: '',
        publicationDate: new Date().toISOString().split('T')[0],
        aliases: { he: [] },
        manufacturerSupplier: '',
        manufacturerRawMaterialName: '',
        manufacturerSku: '',
        subIngredients: [] as SubIngredient[],
        calculateNutrientsFromSubIngredients: false,
        nutrients: ISRAELI_MANDATORY_NUTRIENTS.reduce((acc, n) => ({ ...acc, [n.id]: 0 }), {} as Record<string, string | number>),
        servings: [] as FoodServing[],
        containsAllergens: [] as string[],
        mayContainAllergens: [] as string[],
        isPublic: false,
        sharedWith: [] as string[],
        countryOfOrigin: '',
        physicalChemicalProps: [] as string[],
        microbiologicalLimits: [] as string[],
        shelfLifeDuration: '',
        shelfLifeUnit: 'days',
        foodCertifications: [] as string[],
        foodDeclarations: [] as string[]
      };
    }
    setShowAddNutrientForm(false);
    setActiveAddNutrientId('');
    setCustomNutrientNameHe('');
    setCustomNutrientType('ערך תזונתי');
    setCustomNutrientUnitHe('גרם');
    setCustomNutrientUnitHeOther('');
    setCustomNutrientValue('');

    const textVal = (food && food.aliases && food.aliases.he) ? food.aliases.he.join(', ') : '';
    setAliasesText(textVal);
    setFormData(data as any);
    setInitialFormData(JSON.parse(JSON.stringify(data)));
    setShowFoodExitConfirm(false);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setShowFoodExitConfirm(false);
    setEditingFood(null);
    setIsFoodCreatedFromRecipe(false);
  };

  const updateNutrient = (id: string, value: string) => {
    const numValue = parseFloat(value) || 0;
    setFormData(prev => ({
      ...prev,
      nutrients: {
        ...prev.nutrients,
        [id]: numValue
      }
    }));
  };

  const addOptionalNutrient = (id: string) => {
    if (formData.nutrients[id] !== undefined) return;
    setFormData(prev => ({
      ...prev,
      nutrients: {
        ...prev.nutrients,
        [id]: 0
      }
    }));
  };

  const removeNutrient = (id: string) => {
    if (ISRAELI_MANDATORY_NUTRIENTS.some(n => n.id === id)) return;
    setFormData(prev => {
      const newNutrients = { ...prev.nutrients };
      delete newNutrients[id];
      return { ...prev, nutrients: newNutrients };
    });
  };

  const handleAddNewNutrient = () => {
    if (!activeAddNutrientId) {
      notify.warning('נא לבחור ערך מהרשימה או לבחור באפשרות הוספה ידנית');
      return;
    }

    let code = activeAddNutrientId;
    let labelHe = '';
    let unitHe = '';
    let type = 'ערך תזונתי';

    if (activeAddNutrientId === 'custom') {
      if (!customNutrientNameHe.trim()) {
        notify.warning('נא להזין שם עבור הערך המותאם אישית');
        return;
      }
      code = 'custom_' + Date.now();
      labelHe = customNutrientNameHe;
      unitHe = customNutrientUnitHe === 'יחידה אחרת' ? customNutrientUnitHeOther : customNutrientUnitHe;
      type = customNutrientType;

      setCustomNutrientMetadata(prev => ({
        ...prev,
        [code]: {
          labelHe,
          labelEn: labelHe,
          unitHe,
          unitEn: unitHe === 'גרם' ? 'g' : unitHe === 'מ״ג' ? 'mg' : unitHe === 'מק״ג' ? 'mcg' : 'kcal',
          type
        }
      }));
    } else {
      const predefined = ISRAELI_OPTIONAL_LIST.find(o => o.id === activeAddNutrientId);
      if (!predefined) return;
      labelHe = predefined.labelHe;
      unitHe = predefined.unitHe;
      type = predefined.type || 'ערך תזונתי';
    }

    const numericVal = parseFloat(customNutrientValue) || 0;

    setFormData(prev => ({
      ...prev,
      nutrients: {
        ...prev.nutrients,
        [code]: numericVal
      }
    }));

    // Reset fields
    setShowAddNutrientForm(false);
    setActiveAddNutrientId('');
    setCustomNutrientNameHe('');
    setCustomNutrientType('ערך תזונתי');
    setCustomNutrientUnitHe('גרם');
    setCustomNutrientUnitHeOther('');
    setCustomNutrientValue('');
  };

  const copyJsonTemplate = () => {
    const template = [
      {
        "name": "שם הרכיב",
        "category": "ירקות",
        "unit": "100 גרם",
        "nutrients": {
          "energy": 0,
          "protein": 0,
          "carbs": 0,
          "sugars": 0,
          "fat": 0,
          "saturated_fat": 0,
          "sodium": 0
        }
      }
    ];
    navigator.clipboard.writeText(JSON.stringify(template, null, 2));
    notify.success('התבנית הועתקה ללוח!');
  };

  // Helper to clean AI JSON responses (shared by bulk import and XML import)
  const cleanJsonResponse = (text: string) => {
    if (!text) return "";
    
    const firstBracket = text.indexOf('[');
    const firstBrace = text.indexOf('{');
    
    // If both exist, pick the one that starts first
    if (firstBracket !== -1 && (firstBrace === -1 || firstBracket < firstBrace)) {
      const lastBracket = text.lastIndexOf(']');
      if (lastBracket > firstBracket) {
        const candidate = text.substring(firstBracket, lastBracket + 1);
        try { JSON.parse(candidate); return candidate; } catch (e) {}
      }
    }
    
    if (firstBrace !== -1) {
      const lastBrace = text.lastIndexOf('}');
      if (lastBrace > firstBrace) {
        const candidate = text.substring(firstBrace, lastBrace + 1);
        try { JSON.parse(candidate); return candidate; } catch (e) {}
      }
    }

    return text.replace(/```json\n?|```/g, '').trim();
  };

  const handleBulkImport = async () => {
    if (!bulkText.trim()) return;
    if (!user) {
      setBulkError('עליך להיות מחובר כדי לייבא רכיבים.');
      return;
    }
    
    setIsProcessingBulk(true);
    setBulkError(null);
    setBulkSuccess(null);
    setBulkProgress({ current: 0, total: 0 });
    
    try {
      let importedIngredients: any[] = [];

      // Helper to detect if text is primarily English
      const isEnglish = (text: string) => {
        const englishChars = text.match(/[a-zA-Z]/g);
        const hebrewChars = text.match(/[\u0590-\u05FF]/g);
        return (englishChars?.length || 0) > (hebrewChars?.length || 0);
      };

      const isEnglishInput = isEnglish(bulkText);

      // 1. Try to parse as direct JSON first (only if not primarily English, as AI is better at translating English USDA data)
      if (!isEnglishInput) {
        try {
          const cleanedText = cleanJsonResponse(bulkText);
          if (cleanedText.startsWith('{') || cleanedText.startsWith('[')) {
            const parsed = JSON.parse(cleanedText);
            console.log('Parsed as JSON:', parsed);
            let potential: any[] = [];
            if (Array.isArray(parsed)) {
              potential = parsed;
            } else if (typeof parsed === 'object' && parsed !== null) {
              // Check for common wrapper properties
              if (Array.isArray(parsed.ingredients)) potential = parsed.ingredients;
              else if (Array.isArray(parsed.data)) potential = parsed.data;
              else if (Array.isArray(parsed.foods)) potential = parsed.foods;
              else potential = [parsed];
            }
            
            // Check for USDA schema
            const usdaIngredients = potential.filter(item => 
              item && typeof item === 'object' && (item.foodClass || item.fdcId || (item.foodNutrients && Array.isArray(item.foodNutrients)))
            ).map(usda => {
              const nutrients: Record<string, number> = {};
              if (Array.isArray(usda.foodNutrients)) {
                usda.foodNutrients.forEach((fn: any) => {
                  if (fn.nutrient && fn.amount !== undefined) {
                    const name = fn.nutrient.name.toLowerCase();
                    const unit = fn.nutrient.unitName?.toLowerCase();
                    // Map USDA nutrient names to our IDs
                    if (name.includes('energy')) {
                      // Prefer kcal over kJ
                      if (unit === 'kcal' || !nutrients.energy) nutrients.energy = fn.amount;
                    }
                    else if (name.includes('protein')) nutrients.protein = fn.amount;
                    else if (name.includes('carbohydrate')) nutrients.carbs = fn.amount;
                    else if (name.includes('sugars, total')) nutrients.sugars = fn.amount;
                    else if (name.includes('total lipid (fat)')) nutrients.fat = fn.amount;
                    else if (name.includes('fatty acids, total saturated')) nutrients.saturated_fat = fn.amount;
                    else if (name.includes('sodium')) nutrients.sodium = fn.amount;
                    else if (name.includes('fiber')) nutrients.fiber = fn.amount;
                    else if (name.includes('cholesterol')) nutrients.cholesterol = fn.amount;
                    else if (name.includes('fatty acids, total trans')) nutrients.trans_fat = fn.amount;
                    else if (name.includes('calcium')) nutrients.calcium = fn.amount;
                    else if (name.includes('iron')) nutrients.iron = fn.amount;
                    else if (name.includes('magnesium')) nutrients.magnesium = fn.amount;
                    else if (name.includes('potassium')) nutrients.potassium = fn.amount;
                    else if (name.includes('zinc')) nutrients.zinc = fn.amount;
                    else if (name.includes('phosphorus')) nutrients.phosphorus = fn.amount;
                  }
                });
              }

              return {
                name: usda.description || usda.name || 'רכיב ללא שם',
                category: normalizeCategory(usda.foodCategory?.description || usda.category),
                unit: '100 גרם',
                nutrients
              };
            });

            if (usdaIngredients.length > 0) {
              console.log('Detected USDA format');
              importedIngredients = usdaIngredients;
            } else {
              // Only accept if it looks like our internal ingredient format
              importedIngredients = potential.filter(item => 
                item && typeof item === 'object' && (item.name || item.description) && (item.nutrients || item.foodNutrients)
              ).map(item => {
                // Normalize if it's almost our format but not quite
                if (item.name && item.nutrients) return item;
                return {
                  name: item.name || item.description || 'רכיב ללא שם',
                  category: normalizeCategory(item.category),
                  unit: item.unit || '100 גרם',
                  nutrients: item.nutrients || {}
                };
              });
              if (importedIngredients.length > 0) {
                console.log('Detected internal or compatible format');
              }
            }
          }
        } catch (jsonError) {
          console.log('Not direct JSON or invalid format, trying other formats', jsonError);
        }
      }

      // 2. Try to parse as CSV/TSV text if it looks like a table (and not primarily English)
      if (importedIngredients.length === 0 && !isEnglishInput) {
        const lines = bulkText.split('\n').filter(l => l.trim());
        if (lines.length > 0) {
          const firstLine = lines[0];
          const isCSV = firstLine.includes(',');
          const isTSV = firstLine.includes('\t');

          if (isCSV || isTSV) {
            console.log('Detected potential table format');
            try {
              const separator = isTSV ? '\t' : ',';
              const headers = firstLine.split(separator).map(h => h.trim().replace(/^"|"$/g, ''));
              
              // If only one line, we can't really parse as table with headers
              if (lines.length > 1) {
                importedIngredients = lines.slice(1).map(line => {
                  const values = line.split(separator).map(v => v.trim().replace(/^"|"$/g, ''));
                  const obj: any = { nutrients: {} };
                  headers.forEach((header, index) => {
                    const val = values[index];
                    if (!val) return;
                    
                    if (header === 'Name' || header === 'שם' || header === 'רכיב') obj.name = val;
                    else if (header === 'Category' || header === 'קטגוריה') obj.category = val;
                    else if (header === 'Unit' || header === 'יחידה') obj.unit = val;
                    else {
                      const nutrient = ALL_NUTRIENTS.find(n => n.label === header || n.id === header);
                      if (nutrient) obj.nutrients[nutrient.id] = parseFloat(val) || 0;
                    }
                  });
                  return obj;
                }).filter(item => item.name && Object.keys(item.nutrients).length > 0);
              }
            } catch (tableErr) {
              console.log('Table parsing failed, falling back to AI');
            }
          }
        }
      }

      // 3. Fallback to AI processing if not JSON/Table or parsing failed OR if input is primarily English
      if (importedIngredients.length === 0) {
        console.log('Falling back to AI processing (or English input detected)');
        
        // Split text into chunks by lines to avoid cutting an ingredient in half
        const CHUNK_SIZE = 10000;
        const bulkLines = bulkText.split('\n');
        const textChunks: string[] = [];
        let currentChunk = "";
        
        for (const line of bulkLines) {
          if ((currentChunk.length + line.length) > CHUNK_SIZE && currentChunk.length > 0) {
            textChunks.push(currentChunk);
            currentChunk = "";
          }
          currentChunk += line + "\n";
        }
        if (currentChunk.trim()) {
          textChunks.push(currentChunk);
        }

        setBulkProgress({ current: 0, total: textChunks.length });

        // Process chunks in parallel for speed
        const chunkPromises = textChunks.map(async (chunk, i) => {
          let retryCount = 0;
          const maxRetries = 3;
          let success = false;
          let chunkIngredients: any[] = [];

          while (retryCount < maxRetries && !success) {
            try {
              const response = await authFetch('/api/ai/analyze', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                  prompt: `
                    You are a professional nutrition data extractor and translator. 
                    Extract ingredients from the provided text and translate ALL fields to natural, professional Hebrew.
                    
                    For EACH ingredient found, create an object with:
                    - name: The FULL professional Hebrew name (exactly as it appears on a food label).
                      Example: "גבינה מותכת בסגנון אמריקאי מועשרת בוויטמין D"
                    - aliases: A JSON array of 3-5 common Hebrew nicknames or short names. 
                      IMPORTANT: Aliases must be specific. Do NOT return generic names like "גבינה" if the description is more specific.
                      Example: ["גבינה אמריקאית", "גבינה מותכת", "גבינה מועשרת", "פרוסות גבינה"]
                    - description: Any additional Hebrew details or context.
                    - ingredients: A Hebrew list of ingredients (if available).
                    - category: One of [Vegetables, Fruits, Meat, Fish, Dairy, Grains, Spices, Oils, Legumes, Nuts, Sweets, Beverages, Snacks, Other]. Choose the best fit.
                    - unit: The unit of measurement in Hebrew (e.g., "100 גרם", "יחידה", "כף"). Default to "100 גרם".
                    - nutrients: A map of nutrient IDs to numeric values (numbers only). 
                      IDs: [energy_kcal, protein_g, carbs_g, sugars_g, fat_g, saturated_fat_g, sodium_mg, fiber_g, cholesterol_mg, trans_fat_g, calcium_mg, iron_mg, magnesium_mg, potassium_mg, zinc_mg, phosphorus_mg]
                    
                    IMPORTANT: 
                    1. If a nutrient value is missing, omit it from the nutrients object.
                    2. ALL text fields MUST be in Hebrew.
                    3. Return a JSON array of these objects.
                    
                    Text to process:
                    ${chunk}
                  `,
                  model: "gemini-3.5-flash",
                  config: {
                    responseMimeType: "application/json",
                    responseSchema: {
                      type: 'ARRAY',
                      items: {
                        type: 'OBJECT',
                        properties: {
                          name: { type: 'STRING' },
                          aliases: {
                            type: 'ARRAY',
                            items: { type: 'STRING' }
                          },
                          description: { type: 'STRING' },
                          ingredients: { type: 'STRING' },
                          category: { type: 'STRING' },
                          unit: { type: 'STRING' },
                          nutrients: { type: 'OBJECT' }
                        },
                        required: ["name", "aliases", "description"]
                      }
                    }
                  }
                })
              });

              if (!response.ok) {
                throw new Error(`API error: ${response.status}`);
              }

              const data = await response.json();
              const textResponse = data.text;
              if (textResponse) {
                const cleaned = cleanJsonResponse(textResponse);
                const parsed = JSON.parse(cleaned);
                
                if (Array.isArray(parsed)) {
                  chunkIngredients = parsed;
                } else if (typeof parsed === 'object' && parsed !== null) {
                  if (Array.isArray(parsed.ingredients)) chunkIngredients = parsed.ingredients;
                  else if (Array.isArray(parsed.data)) chunkIngredients = parsed.data;
                  else if (Array.isArray(parsed.foods)) chunkIngredients = parsed.foods;
                  else chunkIngredients = [parsed];
                }
                success = true;
              }
            } catch (err: any) {
              console.error(`Error processing chunk ${i}:`, err);
              const isRateLimit = err?.message?.includes('429') || err?.status === 429 || JSON.stringify(err).includes('429');
              
              if (isRateLimit && retryCount < maxRetries - 1) {
                retryCount++;
                const delay = Math.pow(2, retryCount) * 2000 + Math.random() * 1000;
                console.warn(`Rate limit hit for chunk ${i}. Retrying in ${Math.round(delay)}ms... (Attempt ${retryCount}/${maxRetries})`);
                await new Promise(r => setTimeout(r, delay));
              } else {
                throw err;
              }
            }
          }
          
          setBulkProgress(prev => ({ ...prev, current: prev.current + 1 }));
          return chunkIngredients;
        });

        const results = await Promise.all(chunkPromises);
        importedIngredients = results.flat();
      }
      
      if (!importedIngredients || importedIngredients.length === 0) {
        throw new Error('No ingredients found to import');
      }
      
      setBulkProgress({ current: 0, total: importedIngredients.length });
      
      let successCount = 0;
      const BATCH_LIMIT = 500; // Max batch size for efficiency
      
      for (let i = 0; i < importedIngredients.length; i += BATCH_LIMIT) {
        const batch = writeBatch(db);
        const chunk = importedIngredients.slice(i, i + BATCH_LIMIT);
        
        for (const item of chunk) {
          if (!item || typeof item !== 'object') continue;
          
          const foodId = item.id || `usda-${item.fdcId || Date.now() + Math.random()}`;
          const foodRef = doc(db, 'foods', foodId);
          
          const nutrients: any[] = item.nutrients ? Object.entries(item.nutrients).map(([code, value]) => {
            // Normalize common nutrient codes to match our internal IDs
            let normalizedCode = code;
            if (code === 'energy') normalizedCode = 'energy_kcal';
            else if (code === 'protein') normalizedCode = 'protein_g';
            else if (code === 'carbs' || code === 'carbohydrate') normalizedCode = 'carbs_g';
            else if (code === 'sugars') normalizedCode = 'sugars_g';
            else if (code === 'fat' || code === 'lipids') normalizedCode = 'fat_g';
            else if (code === 'saturated_fat') normalizedCode = 'saturated_fat_g';
            else if (code === 'sodium') normalizedCode = 'sodium_mg';
            else if (code === 'fiber') normalizedCode = 'fiber_g';
            else if (code === 'cholesterol') normalizedCode = 'cholesterol_mg';
            else if (code === 'trans_fat') normalizedCode = 'trans_fat_g';
            else if (code === 'calcium') normalizedCode = 'calcium_mg';
            else if (code === 'iron') normalizedCode = 'iron_mg';
            else if (code === 'magnesium') normalizedCode = 'magnesium_mg';
            else if (code === 'potassium') normalizedCode = 'potassium_mg';
            else if (code === 'zinc') normalizedCode = 'zinc_mg';
            else if (code === 'phosphorus') normalizedCode = 'phosphorus_mg';

            const nutrientInfo = ALL_NUTRIENTS.find(n => 
              n.id === normalizedCode || 
              n.id === code || 
              n.id === `${code}_g` || 
              n.id === `${code}_mg` || 
              n.id === `${code}_mcg`
            );
            
            return {
              food_id: foodId,
              code: normalizedCode,
              name_en: nutrientInfo?.labelEn || nutrientInfo?.label || code,
              name_he: nutrientInfo?.labelHe || '',
              value: typeof value === 'number' ? value : parseFloat(value as string) || 0,
              unit_en: nutrientInfo?.unitEn || nutrientInfo?.unit || '',
              unit_he: nutrientInfo?.unitHe || '',
              basis: '100g'
            };
          }) : [];

          const servings: any[] = Array.isArray(item.servings) ? item.servings.map((s: any) => ({
            food_id: foodId,
            amount: s.amount || 1,
            unit: s.unit || null,
            gram_weight: s.gramWeight || s.gram_weight || 0
          })) : [];

          const foodData: any = {
            id: foodId,
            source: item.source || 'USDA',
            source_record_id: item.fdcId || item.sourceRecordId || 0,
            data_type: item.dataType || item.foodClass || 'Foundation',
            name_en: item.nameEn || item.description || item.name || 'Unknown',
            name_he: item.nameHe || item.name || '',
            description: item.description || '',
            description_he: item.descriptionHe || item.description || '',
            category: normalizeCategory(item.category || item.foodCategory?.description),
            base_unit: item.baseUnit || item.unit || '100g',
            ingredients_text: item.ingredientsText || item.ingredients || '',
            ingredients_text_he: item.ingredientsTextHe || item.ingredients || '',
            brand: item.brand || '',
            barcode: item.barcode || '',
            publication_date: item.publicationDate || new Date().toISOString().split('T')[0],
            last_synced_at: serverTimestamp(),
            aliases: { he: Array.isArray(item.aliases) ? item.aliases : [] },
            nutrients,
            servings
          };

          batch.set(foodRef, foodData);
          successCount++;
        }
        
        try {
          await batch.commit();
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, 'foods');
        }
        setBulkProgress({ current: Math.min(i + BATCH_LIMIT, importedIngredients.length), total: importedIngredients.length });
      }
      
      setBulkSuccess(successCount);
      setBulkText('');
      // Close after a short delay
      setTimeout(() => {
        setIsBulkImportOpen(false);
        setBulkSuccess(null);
      }, 3000);
    } catch (error) {
      console.error('Bulk import error:', error);
      setBulkError(error instanceof Error ? error.message : 'שגיאה בעיבוד הנתונים. וודא שהטקסט בפורמט תקין ונסה שוב.');
    } finally {
      setIsProcessingBulk(false);
    }
  };

  const handleXmlFileLoad = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = ev.target?.result as string;
      if (content) {
        setXmlContent(content);
        setXmlError(null);
        setXmlSuccess(null);
        setXmlImportedPreview([]);
      }
    };
    reader.onerror = () => {
      setXmlError('שגיאה בקריאת קובץ ה-XML.');
    };
    reader.readAsText(file);
    if (xmlFileInputRef.current) xmlFileInputRef.current.value = '';
  };

  const handleXmlImport = async () => {
    if (!isAdmin || !user) {
      setXmlError('פעולה זו מורשית למשתמש ADMIN בלבד.');
      return;
    }

    const customSource = xmlSourceName.trim();
    if (!customSource) {
      setXmlError('אנא הכנס את שם המקור לפני ביצוע הייבוא.');
      return;
    }

    if (!xmlContent.trim()) {
      setXmlError('אנא הדבק את תוכן ה-XML בחלון לפני ביצוע הייבוא.');
      return;
    }

    setIsProcessingXml(true);
    setXmlError(null);
    setXmlSuccess(null);
    setXmlImportedPreview([]);
    setXmlProgress({ current: 0, total: 0 });

    try {
      let parsedItems: ParsedXmlFoodItem[] = [];
      try {
        parsedItems = parseXmlIngredients(xmlContent, customSource);
      } catch (parseErr: any) {
        console.warn('Direct XML parser error, attempting AI XML extraction:', parseErr);
      }

      // Fallback to AI extraction if the XML uses a non-standard/complex structure
      if (parsedItems.length === 0) {
        const response = await authFetch('/api/ai/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: `Extract all food ingredients and their nutritional values per 100g from the following XML content.
Return a JSON array where each object has:
- nameHe: Hebrew name of the ingredient (translate to Hebrew if only in English)
- nameEn: English name of the ingredient (if available)
- code: Record ID or code if present in the XML
- category: Category name
- brand: Brand or manufacturer if present
- barcode: Barcode if present
- nutrients: Object mapping nutrient keys to numeric values per 100g. Use keys from: [energy_kcal, protein_g, carbs_g, sugars_g, fat_g, saturated_fat_g, trans_fat_g, cholesterol_mg, sodium_mg, fiber_g, water_g, calcium_mg, iron_mg, magnesium_mg, potassium_mg, zinc_mg, phosphorus_mg, sugar_alcohols_g, starches_g, vitamin_a_mcg, vitamin_c_mg, vitamin_d_mcg, vitamin_e_mg, vitamin_k_mcg, vitamin_b1_mg, vitamin_b2_mg, vitamin_b3_mg, vitamin_b6_mg, vitamin_b9_mcg, folic_acid_mcg, vitamin_b12_mcg].

XML Content:
${xmlContent.slice(0, 30000)}`,
            model: 'gemini-3.1-flash-lite',
            config: {
              responseMimeType: 'application/json',
              thinkingConfig: { thinkingBudget: 0 }
            }
          })
        });

        if (response.ok) {
          const data = await response.json();
          const cleaned = cleanJsonResponse(data.text || '[]');
          const aiList = JSON.parse(cleaned || '[]');
          const arr = Array.isArray(aiList) ? aiList : (aiList.items || aiList.foods || aiList.ingredients || []);
          const sourceSlug = customSource.toLowerCase().replace(/[^a-z0-9\u0590-\u05FF]+/g, '-') || 'xml';

          arr.forEach((raw: any, idx: number) => {
            const nameHe = (raw.nameHe || raw.name || raw.nameEn || '').trim();
            const nameEn = (raw.nameEn || raw.nameHe || raw.name || '').trim();
            if (!nameHe && !nameEn) return;
            const recId = raw.code || raw.id || `${Date.now()}-${idx + 1}`;
            const foodId = `xml-${sourceSlug}-${String(recId).replace(/[^a-zA-Z0-9\u0590-\u05FF_-]/g, '_')}-${idx}`;
            const nutrients: ParsedXmlFoodItem['nutrients'] = [];
            const nutrients_summary: ParsedXmlFoodItem['nutrients_summary'] = {};
            const nutrientsSummary: Record<string, number> = {};

            if (raw.nutrients && typeof raw.nutrients === 'object') {
              Object.entries(raw.nutrients).forEach(([k, v]) => {
                const val = typeof v === 'number' ? v : parseFloat(String(v));
                if (isNaN(val)) return;
                const nutrientInfo = ALL_NUTRIENTS.find(n => n.id === k);
                const translation = translateNutrientId(k);
                const name_en = nutrientInfo?.labelEn || k;
                const name_he = nutrientInfo?.labelHe || translation.label || k;
                const unit_en = nutrientInfo?.unitEn || 'g';
                const unit_he = nutrientInfo?.unitHe || translation.unit || 'גרם';

                nutrients.push({
                  food_id: foodId,
                  code: k,
                  name_en,
                  name_he,
                  nameEn: name_en,
                  nameHe: name_he,
                  value: val,
                  unit_en,
                  unit_he,
                  unitEn: unit_en,
                  unitHe: unit_he,
                  basis: '100g'
                });
                nutrients_summary[k] = {
                  value: val,
                  unit_en,
                  unit_he,
                  name_en,
                  name_he,
                  unitEn: unit_en,
                  unitHe: unit_he,
                  nameEn: name_en,
                  nameHe: name_he
                };
                nutrientsSummary[k] = val;
              });
            }

            parsedItems.push({
              id: foodId,
              source: customSource,
              sourceRecordId: recId,
              nameHe: nameHe || nameEn,
              nameEn: nameEn || nameHe,
              description: nameEn || nameHe,
              descriptionHe: nameHe || nameEn,
              category: normalizeCategory(raw.category),
              baseUnit: '100g',
              ingredientsText: raw.ingredients || '',
              brand: raw.brand || '',
              barcode: raw.barcode || '',
              aliases: { he: Array.isArray(raw.aliases) ? raw.aliases : [] },
              nutrients,
              nutrients_summary,
              nutrientsSummary
            });
          });
        }
      }

      if (parsedItems.length === 0) {
        throw new Error('לא נמצאו רכיבים תקינים בתוכן ה-XML שהודבק. וודא שה-XML מכיל תגיות שם רכיב וערכים תזונתיים.');
      }

      setXmlProgress({ current: 0, total: parsedItems.length });

      let importedCount = 0;
      const BATCH_LIMIT = 400;

      for (let i = 0; i < parsedItems.length; i += BATCH_LIMIT) {
        const batch = writeBatch(db);
        const chunk = parsedItems.slice(i, i + BATCH_LIMIT);

        for (const item of chunk) {
          const foodRef = doc(db, 'foods', item.id);
          const foodData: any = {
            id: item.id,
            source: customSource,
            source_record_id: item.sourceRecordId,
            sourceRecordId: item.sourceRecordId,
            catalog_item_code: item.catalogItemCode || item.sourceRecordId || '',
            catalogItemCode: item.catalogItemCode || item.sourceRecordId || '',
            manufacturerSku: item.catalogItemCode || item.sourceRecordId || '',
            data_type: 'XML Import',
            dataType: 'XML Import',
            name_en: item.nameEn || item.nameHe,
            nameEn: item.nameEn || item.nameHe,
            name_he: item.nameHe || item.nameEn,
            nameHe: item.nameHe || item.nameEn,
            label_display_description: (item as any).labelDisplayDescription || '',
            labelDisplayDescription: (item as any).labelDisplayDescription || '',
            description: item.description || '',
            description_he: item.descriptionHe || item.nameHe || '',
            descriptionHe: item.descriptionHe || item.nameHe || '',
            category: item.category,
            base_unit: item.baseUnit || '100g',
            baseUnit: item.baseUnit || '100g',
            ingredients_text: item.ingredientsText || '',
            ingredientsText: item.ingredientsText || '',
            brand: item.brand || '',
            barcode: item.barcode || '',
            publication_date: new Date().toISOString().split('T')[0],
            last_synced_at: serverTimestamp(),
            aliases: item.aliases,
            nutrients: item.nutrients,
            nutrients_summary: item.nutrients_summary,
            nutrientsSummary: item.nutrientsSummary,
            isPublic: true,
            userId: user.uid,
            creatorName: currentUserProfile?.displayName || user.displayName || 'ADMIN',
            creatorEmail: user.email || ''
          };

          batch.set(foodRef, foodData);
          importedCount++;
        }

        try {
          await batch.commit();
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, 'foods');
        }

        setXmlProgress({
          current: Math.min(i + BATCH_LIMIT, parsedItems.length),
          total: parsedItems.length
        });

        await new Promise(resolve => setTimeout(resolve, 40));
      }

      setXmlSuccess(importedCount);
      setXmlImportedPreview(
        parsedItems.slice(0, 50).map(item => ({
          id: item.id,
          nameHe: item.nameHe || item.nameEn,
          nutrientCount: item.nutrients.length,
          sampleNutrients: item.nutrients.slice(0, 8).map(n => ({
            nameHe: (n as any).nameHe || n.name_he,
            value: n.value,
            unitHe: (n as any).unitHe || n.unit_he
          }))
        }))
      );
      setSourceFilter(customSource);
      notify.success(`הייבוא עבר בהצלחה! יובאו ${importedCount} רכיבים תחת המקור "${customSource}".`);
    } catch (err: any) {
      console.error('XML import error:', err);
      setXmlError(err.message || 'שגיאה בייבוא נתוני ה-XML. אנא בדוק את תקינות התוכן.');
    } finally {
      setIsProcessingXml(false);
    }
  };

  useEffect(() => {
    if (!importSource) {
      setShowDeleteConfirm(false);
    }
  }, [importSource]);

  const handleClearAllData = async (source?: 'USDA' | 'ISR' | 'USER') => {
    console.log(`Starting clear process for ${source || 'ALL'}...`);
    setIsClearingData(true);
    setDeleteCount(null);
    setUsdaErrorMsg(null);
    try {
      const repository = new FoodRepository();
      let count = 0;
      
      if (source) {
        count = await repository.clearBySource(source);
        setFoods(prev => prev.filter(f => f.source !== source));
      } else {
        count = await repository.clearAllData();
        setFoods([]);
        setRecipes([]);
      }
      
      setDeleteCount(count);
      setShowDeleteConfirm(false);
      // Auto-hide count after 8 seconds
      setTimeout(() => setDeleteCount(null), 8000);
    } catch (error) {
      console.error('Failed to clear data:', error);
      const errorMsg = error instanceof Error ? error.message : String(error);
      if (errorMsg.includes('insufficient permissions')) {
        setUsdaErrorMsg('שגיאה: אין לך הרשאות מתאימות למחיקת נתונים. רק מנהל מערכת יכול לבצע פעולה זו.');
      } else {
        setUsdaErrorMsg(`שגיאה במחיקת הנתונים: ${errorMsg}`);
      }
    } finally {
      setIsClearingData(false);
    }
  };

  const handleDeduplicateFoods = async () => {
    setIsDeduplicating(true);
    try {
      // Find user-created foods from the existing food list
      const userFoods = foods.filter(f => f.source === 'USER' || f.userId);
      const groups: Record<string, Food[]> = {};
      
      userFoods.forEach(food => {
        const key = (food.nameHe || '').trim().toLowerCase();
        if (!key) return;
        if (!groups[key]) groups[key] = [];
        groups[key].push(food);
      });

      const duplicatesToMerge = Object.entries(groups).filter(([_, list]) => list.length > 1);

      if (duplicatesToMerge.length === 0) {
        notify.info('לא נמצאו רכיבים כפולים במאגר שלך (רכיבים בעלי שם זהה בעברית)!');
        setIsDeduplicating(false);
        return;
      }

      let deletedCount = 0;
      let mergedCount = 0;

      for (const [_, list] of duplicatesToMerge) {
        // Sort by value/quality: presence of sub-ingredients and number of defined nutrients
        list.sort((a, b) => {
          const scoreA = (a.subIngredients?.length || 0) * 10 + Object.keys(a.nutrientsSummary || {}).length;
          const scoreB = (b.subIngredients?.length || 0) * 10 + Object.keys(b.nutrientsSummary || {}).length;
          return scoreB - scoreA; // highest score first (primary)
        });

        const primary = list[0];
        const duplicates = list.slice(1);

        // Delete all duplicates
        for (const duplicate of duplicates) {
          await deleteDoc(doc(db, 'foods', duplicate.id));
          deletedCount++;
        }
        mergedCount++;
      }

      notify.success(`בהצלחה! בוצע מיזוג עבור ${mergedCount} רכיבים כפולים. נמחקו ${deletedCount} רשומות כפולות מיותרות.`);
    } catch (error) {
      console.error('Error deduplicating foods:', error);
      notify.error('שגיאה במהלך מיזוג הרכיבים הכפולים. נא לנסות שנית.');
    } finally {
      setIsDeduplicating(false);
    }
  };

  const handleUsdaFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isCSV = file.name.toLowerCase().endsWith('.csv');
    const isJSON = file.name.toLowerCase().endsWith('.json');

    if (importSource === 'ISR') {
      if (isCSV) {
        setUsdaFile(file);
        setUsdaErrorMsg(null);
      } else {
        setUsdaErrorMsg('אנא בחר קובץ CSV תקין של המאגר הישראלי');
        setUsdaFile(null);
      }
    } else {
      if (isJSON) {
        setUsdaFile(file);
        setUsdaErrorMsg(null);
      } else {
        setUsdaErrorMsg('אנא בחר קובץ JSON תקין של USDA');
        setUsdaFile(null);
      }
    }
  };

  const startUsdaAliasFix = async () => {
    setIsFixingUsda(true);
    setUsdaSuccess(0);
    setUsdaErrors(0);
    setUsdaErrorMsg(null);
    setUsdaProgress({ current: 0, total: 0 });

    try {
      const { FoodFixerService } = await import('./services/usda/food-fixer-service');
      const fixer = new FoodFixerService();
      await fixer.fixAllUsdaAliases((current, total) => {
        setUsdaProgress({ current, total });
        setUsdaSuccess(current); // Using success as current for display
      });
    } catch (error) {
      setUsdaErrorMsg(error instanceof Error ? error.message : 'שגיאה בתיקון כינויים');
    } finally {
      setIsFixingUsda(false);
    }
  };

  const parseCSV = (text: string) => {
    const lines = text.split(/\r?\n/);
    if (lines.length === 0) return [];
    
    // Remove BOM if present
    const headerLine = lines[0].replace(/^\uFEFF/, '');
    const header = headerLine.split(',').map(h => h.trim());
    const results = [];
    
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      
      const values = [];
      let current = '';
      let inQuotes = false;
      
      for (let j = 0; j < line.length; j++) {
        const char = line[j];
        if (char === '"') {
          if (inQuotes && line[j+1] === '"') {
            current += '"';
            j++; // Skip next quote
          } else {
            inQuotes = !inQuotes;
          }
        } else if (char === ',' && !inQuotes) {
          values.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }
      values.push(current.trim());
      
      const obj: any = {};
      header.forEach((h, index) => {
        if (h) obj[h] = values[index];
      });
      results.push(obj);
    }
    return results;
  };

  const startUsdaImport = async () => {
    if (!usdaFile || !importSource) return;

    setIsProcessingUsda(true);
    setUsdaProgress({ current: 0, total: 0 });
    setUsdaSuccess(0);
    setUsdaErrors(0);
    setUsdaErrorMsg(null);
    setUsdaLog([]);

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const text = e.target?.result as string;
        let data: any;
        if (importSource === 'ISR') {
          try {
            data = parseCSV(text);
          } catch (csvErr) {
            throw new Error('שגיאה בפענוח קובץ ה-CSV. וודא שהפורמט תקין.');
          }
        } else {
          try {
            data = JSON.parse(text);
          } catch (parseErr) {
            throw new Error('שגיאה בפענוח קובץ ה-JSON. וודא שהפורמט תקין.');
          }
        }
        
        let foods: any[] = [];
        if (Array.isArray(data)) {
          foods = data;
        } else if (typeof data === 'object' && data !== null) {
          // Handle common USDA JSON wrapper objects
          const wrapperKeys = ['FoundationFoods', 'SurveyFoods', 'BrandedFoods', 'SRLegacyFoods', 'foods', 'Foods', 'FoodData', 'data', 'Data'];
          const foundKey = wrapperKeys.find(key => Array.isArray(data[key]));
          
          if (foundKey) {
            foods = data[foundKey];
          } else if (data.fdcId || data.fdc_id || data.id || data.code) {
            // Single food object
            foods = [data];
          } else {
            // Try to find any array property if no common keys match
            const anyArrayKey = Object.keys(data).find(key => Array.isArray(data[key]));
            if (anyArrayKey) {
              foods = data[anyArrayKey];
            } else {
              // Maybe it's an object of objects? (e.g. { "123": { ... }, "456": { ... } })
              const entries = Object.entries(data);
              if (entries.length > 0 && typeof entries[0][1] === 'object' && entries[0][1] !== null) {
                foods = entries.map(([key, val]) => {
                  const food = { ...(val as any) };
                  if (!food.fdcId && !food.fdc_id && !food.id && !food.ID && !food.FdcId && !food.code) {
                    food.fdcId = key;
                  }
                  return food;
                });
              } else {
                throw new Error('לא נמצאו נתוני רכיבים תקינים בקובץ.');
              }
            }
          }
        }
        
        if (foods.length === 0) {
          throw new Error('הקובץ ריק או שאינו מכיל רכיבים.');
        }
        
        // Pre-process foods to ensure they have IDs and descriptions
        const validFoods = foods.filter(f => f && typeof f === 'object').map(f => {
          let foodData = f;
          if (!foodData.fdcId && !foodData.fdc_id && !foodData.code && foodData.food && typeof foodData.food === 'object') {
            foodData = foodData.food;
          }
          
          // ID detection
          if (foodData.fdcId === undefined && foodData.fdc_id === undefined && foodData.code === undefined) {
            const idKeys = ['fdcId', 'fdc_id', 'FdcId', 'FDCID', 'id', 'ID', 'ndb_number', 'ndbNumber', 'code', 'Code'];
            const foundIdKey = idKeys.find(key => foodData[key] !== undefined && foodData[key] !== null);
            if (foundIdKey) foodData.fdcId = foodData[foundIdKey];
          }
          
          // Description detection
          if (!foodData.description) {
            const nameKeys = ['description', 'name', 'name_en', 'food_name', 'foodName', 'english_name', 'shmmitzrach'];
            const foundNameKey = nameKeys.find(key => foodData[key] !== undefined && foodData[key] !== null);
            if (foundNameKey) foodData.description = String(foundNameKey === 'shmmitzrach' ? foodData[foundNameKey] : foodData[foundNameKey]);
          }
          
          return foodData;
        }).filter(f => (f.fdcId !== undefined || f.fdc_id !== undefined || f.code !== undefined || f.Code !== undefined) && f.description);

        const skippedCount = foods.length - validFoods.length;
        if (skippedCount > 0) {
          setUsdaLog(prev => [...prev, { error: `דולגו ${skippedCount} רכיבים ללא מזהה או תיאור תקין.` }]);
        }

        setUsdaProgress({ current: 0, total: validFoods.length });
        
        const importService = new UsdaImportService();
        
        let finalErrorCount = 0;
        try {
          await importService.importUsdaFoodsBatch(validFoods, (progress) => {
            setUsdaProgress({ current: progress.current, total: progress.total });
            setUsdaSuccess(progress.successCount);
            setUsdaErrors(progress.errorCount);
            finalErrorCount = progress.errorCount;
            if (progress.lastError) {
              setUsdaLog(prev => [...prev, { error: progress.lastError! }]);
            }
          }, 20, importSource); // Batch size of 20 for better progress feedback
        } catch (importErr: any) {
          const errorMsg = importErr instanceof Error ? importErr.message : String(importErr);
          if (errorMsg.includes('Quota exceeded')) {
            setUsdaErrorMsg('מכסת הכתיבה היומית של Firestore הסתיימה. הייבוא הופסק.');
          } else {
            setUsdaErrorMsg(`שגיאה במהלך הייבוא: ${errorMsg}`);
          }
        }

        if (finalErrorCount > 0) {
          setUsdaErrorMsg(`הייבוא הושלם עם ${finalErrorCount} שגיאות. בדוק את הלוג לפרטים.`);
        }
      } catch (err: any) {
        setUsdaErrorMsg(err.message || 'שגיאה בלתי צפויה במהלך הייבוא.');
      } finally {
        setIsProcessingUsda(false);
      }
    };
    reader.readAsText(usdaFile);
  };
  const downloadUsdaLog = () => {
    if (usdaLog.length === 0) return;
    
    const content = usdaLog.map(log => 
      `ID: ${log.id || 'N/A'}\nName: ${log.name || 'N/A'}\nError: ${log.error}\n-------------------`
    ).join('\n');
    
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `usda_import_errors_${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const [isTranslatingFood, setIsTranslatingFood] = useState<Record<string, boolean>>({});

  const translateFood = async (food: any) => {
    if (isTranslatingFood[food.id]) return;
    
    setIsTranslatingFood(prev => ({ ...prev, [food.id]: true }));
    let retryCount = 0;
    const maxRetries = 3;
    const baseDelay = 2000;

    while (retryCount < maxRetries) {
      try {
        const response = await authFetch('/api/ai/analyze', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            prompt: `
              Translate the following food information from English to Hebrew.
              Name: ${food.nameEn}
              Description: ${food.description || 'N/A'}
              Ingredients: ${food.ingredientsText || 'N/A'}
              
              Return a JSON object with:
              - nameHe: The Hebrew name.
              - descriptionHe: The Hebrew description.
              - ingredientsTextHe: The Hebrew ingredients list.
              
              Ensure the translation is natural and accurate for a nutrition context.
            `,
            model: "gemini-3.5-flash",
            config: {
              responseMimeType: "application/json",
              responseSchema: {
                type: "OBJECT",
                properties: {
                  nameHe: { type: "STRING" },
                  descriptionHe: { type: "STRING" },
                  ingredientsTextHe: { type: "STRING" }
                },
                required: ["nameHe", "descriptionHe", "ingredientsTextHe"]
              }
            }
          })
        });

        if (!response.ok) {
          throw new Error(`API error: ${response.status}`);
        }

        const data = await response.json();
        const result = JSON.parse(data.text);
        
        // Update Firestore
        const foodRef = doc(db, 'foods', food.id);
        await updateDoc(foodRef, {
          name_he: result.nameHe,
          description_he: result.descriptionHe,
          ingredients_text_he: result.ingredientsTextHe,
          last_synced_at: serverTimestamp()
        });
        break; // Success, exit loop
      } catch (err: any) {
        const isRateLimit = err?.message?.includes('429') || err?.status === 429 || JSON.stringify(err).includes('429');
        
        if (isRateLimit && retryCount < maxRetries - 1) {
          retryCount++;
          const delay = Math.pow(2, retryCount) * baseDelay + Math.random() * 1000;
          console.warn(`Rate limit hit for food translation ${food.id}. Retrying in ${Math.round(delay)}ms... (Attempt ${retryCount}/${maxRetries})`);
          await new Promise(resolve => setTimeout(resolve, delay));
          continue;
        }

        console.error('Error translating food:', err);
        if (err?.message?.toLowerCase().includes('quota') || err?.message?.toLowerCase().includes('exhausted')) {
          // You could set a global error here if needed
        }
        break; // Non-retryable error or max retries reached
      }
    }
    setIsTranslatingFood(prev => ({ ...prev, [food.id]: false }));
  };

  // --- Translation & Suggestions ---
  useEffect(() => {
    const translateSearch = async () => {
      const term = searchTerm.trim();
      if (!term) {
        setTranslatedSearchTerm('');
        setTranslationError(null);
        return;
      }

      // Check cache first
      if (translationCache.current[term]) {
        setTranslatedSearchTerm(translationCache.current[term]);
        setTranslationError(null);
        return;
      }

      // Check if input is Hebrew (basic check)
      const isHebrew = /[\u0590-\u05FF]/.test(term);
      if (!isHebrew) {
        setTranslatedSearchTerm('');
        setTranslationError(null);
        return;
      }

      setIsTranslating(true);
      setTranslationError(null);
      
      let retryCount = 0;
      const maxRetries = 3;
      const baseDelay = 1500;

      while (retryCount < maxRetries) {
        try {
          const response = await authFetch('/api/ai/analyze', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              prompt: `You are a professional Food Technologist and database expert. Translate the following Hebrew food name to its standard English name as it would appear in a professional food database like USDA (FoodData Central).
              
              Your goal is to be inclusive of all relevant forms of the ingredient.
              Include:
              1. The primary English names (e.g., "חומוס" -> "Chickpeas", "Garbanzo beans").
              2. Common processed forms or derivatives (e.g., "Hummus" for spread, "Chickpea flour").
              3. Database formatting (e.g., "Chickpeas, canned", "Garbanzo beans, mature seeds").
              4. Technical synonyms used in databases (e.g., "Sugars, granulated", "Oil, vegetable").
              
              CRITICAL: 
              - Do NOT include broad category names like "Beans", "Legumes", "Vegetables", or "Grains" as standalone variations.
              - Only include specific names that identify this exact ingredient.
              - If the ingredient is "חומוס", do NOT return "Beans" as a variation; return "Chickpeas" or "Garbanzo beans".
              
              Hebrew name: "${term}"
              Translate this food recipe name from Hebrew to professional English: "${term}"
              Return ONLY a comma-separated list of 4-6 English variations that cover the whole spectrum of this ingredient.`,
              model: "gemini-3.5-flash"
            })
          });

          if (!response.ok) {
            throw new Error(`API error: ${response.status}`);
          }

          const data = await response.json();
          const translation = data.text?.trim() || '';
          if (translation) {
            translationCache.current[term] = translation;
            setTranslatedSearchTerm(translation);
          }
          break; // Success
        } catch (error: any) {
          const isQuota = error?.message?.toLowerCase().includes('quota') || error?.message?.toLowerCase().includes('exhausted');
          const isRateLimit = error?.message?.includes('429') || error?.status === 429 || JSON.stringify(error).includes('429');
          
          if (isQuota) {
            setTranslationError("מכסת ה-AI הסתיימה. נסה שוב מחר.");
            break;
          }

          if (isRateLimit && retryCount < maxRetries - 1) {
            retryCount++;
            const delay = Math.pow(2, retryCount) * baseDelay + Math.random() * 500;
            console.warn(`Rate limit hit for search translation. Retrying in ${Math.round(delay)}ms... (Attempt ${retryCount}/${maxRetries})`);
            await new Promise(resolve => setTimeout(resolve, delay));
            continue;
          }

          console.error('Translation error:', error);
          if (isRateLimit) {
            setTranslationError('Translation quota exceeded. Please try again in a few minutes.');
          } else {
            setTranslationError('Translation failed. Please check your connection.');
          }
          break;
        }
      }
      setIsTranslating(false);
    };

    const timer = setTimeout(translateSearch, 500);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    setIsBulkImportOpen(true);
    setIsProcessingBulk(true);
    setBulkProgress({ current: 0, total: 0 });
    setBulkError(null);

    const reader = new FileReader();
    
    reader.onerror = () => {
      setBulkError('שגיאה בקריאת הקובץ. ייתכן שהקובץ גדול מדי או פגום.');
      setIsProcessingBulk(false);
    };

    reader.onload = async (event) => {
      const text = event.target?.result as string;
      
      try {
        // 1. Parse data more efficiently
        let data: any[] = [];
        if (file.name.endsWith('.json')) {
          try {
            data = JSON.parse(text);
          } catch (e) {
            throw new Error('קובץ JSON לא תקין');
          }
          if (!Array.isArray(data)) data = [data];
        } else if (file.name.endsWith('.csv')) {
          const lines = text.split(/\r?\n/).filter(l => l.trim());
          if (lines.length < 2) throw new Error('קובץ CSV ריק או לא תקין');
          
          const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
          
          // Use a simple loop instead of .map to save memory on huge files
          for (let i = 1; i < lines.length; i++) {
            const values = lines[i].split(',').map(v => v.trim().replace(/^"|"$/g, ''));
            const obj: any = { nutrients: {} };
            headers.forEach((header, index) => {
              const val = values[index];
              if (!val) return;
              const cleanHeader = header.trim();
              if (cleanHeader === 'Name' || cleanHeader === 'שם' || cleanHeader === 'רכיב') obj.name = val;
              else if (cleanHeader === 'Category' || cleanHeader === 'קטגוריה') obj.category = val;
              else if (cleanHeader === 'Unit' || cleanHeader === 'יחידה') obj.unit = val;
              else {
                const nutrient = ALL_NUTRIENTS.find(n => n.label === cleanHeader || n.id === cleanHeader);
                if (nutrient) obj.nutrients[nutrient.id] = parseFloat(val) || 0;
              }
            });
            if (obj.name) data.push(obj);
          }
        } else {
          throw new Error('פורמט קובץ לא נתמך. אנא השתמש ב-CSV או JSON.');
        }

        // 1.5 Filter and sanitize data
        data = data.filter(item => item && typeof item === 'object' && item.name && typeof item.name === 'string' && item.name.trim());
        data = data.map(item => {
          const sanitizedNutrients: Record<string, number> = {};
          if (item.nutrients && typeof item.nutrients === 'object') {
            Object.entries(item.nutrients).forEach(([key, val]) => {
              const numVal = typeof val === 'number' ? val : parseFloat(val as string);
              if (!isNaN(numVal)) {
                sanitizedNutrients[key] = numVal;
              }
            });
          }
          return {
            name: item.name.trim(),
            category: normalizeCategory(item.category),
            unit: (item.unit || '100 גרם').trim(),
            nutrients: sanitizedNutrients
          };
        });

        if (data.length === 0) throw new Error('לא נמצאו נתונים תקינים בקובץ (וודא שיש עמודת "שם" או "Name" עם תוכן)');

        // 2. Quota Warning
        if (data.length > 20000) {
          const proceed = window.confirm(`שים לב: הקובץ מכיל ${data.length.toLocaleString()} רכיבים. המכסה היומית החינמית של גוגל היא 20,000 כתיבות. הייבוא עלול להיעצר באמצע. האם להמשיך?`);
          if (!proceed) {
            setIsProcessingBulk(false);
            setIsBulkImportOpen(false);
            return;
          }
        }

        setBulkProgress({ current: 0, total: data.length });
        
        let count = 0;
        const BATCH_LIMIT = 500;
        
        // 3. Process in chunks with breathing room for the UI
        for (let i = 0; i < data.length; i += BATCH_LIMIT) {
          const batch = writeBatch(db);
          const chunk = data.slice(i, i + BATCH_LIMIT);
          
          for (const item of chunk) {
            const foodId = item.id || `file-${Date.now() + Math.random()}`;
            const foodRef = doc(db, 'foods', foodId);
            
            const nutrients: any[] = [];
            if (item.nutrients) {
              Object.entries(item.nutrients).forEach(([code, value]) => {
                const nutrientInfo = ALL_NUTRIENTS.find(n => n.id === code || n.id === `${code}_g` || n.id === `${code}_mg` || n.id === `${code}_mcg`);
                nutrients.push({
                  code,
                  name_en: nutrientInfo?.labelEn || nutrientInfo?.label || code,
                  name_he: nutrientInfo?.labelHe || '',
                  value: typeof value === 'number' ? value : parseFloat(value as string) || 0,
                  unit_en: nutrientInfo?.unitEn || nutrientInfo?.unit || '',
                  unit_he: nutrientInfo?.unitHe || '',
                  basis: '100g'
                });
              });
            }

            const foodData: any = {
              id: foodId,
              source: item.source || 'FILE',
              source_record_id: item.sourceRecordId || 0,
              data_type: item.dataType || 'Imported',
              name_en: item.nameEn || item.name || 'Unknown',
              name_he: item.nameHe || '',
              description: item.description || '',
              category: normalizeCategory(item.category),
              base_unit: item.baseUnit || item.unit || '100g',
              ingredients_text: item.ingredientsText || '',
              brand: item.brand || '',
              barcode: item.barcode || '',
              publication_date: item.publicationDate || new Date().toISOString().split('T')[0],
              last_synced_at: serverTimestamp(),
              nutrients,
              userId: user?.uid || '',
              creatorName: currentUserProfile?.displayName || user?.displayName || 'משתמש',
              creatorEmail: user?.email || '',
              group: currentUserProfile?.group || 'יזמים',
              groupId: currentUserProfile?.groupId || 'group-entrepreneurs',
              isPublic: isSuperAdmin && ['USDA', 'IL', 'ISR'].includes(item.source || '')
            };

            batch.set(foodRef, foodData);
            count++;
          }
          
          try {
            await batch.commit();
          } catch (error) {
            handleFirestoreError(error, OperationType.WRITE, 'foods');
          }
          setBulkProgress({ current: Math.min(i + BATCH_LIMIT, data.length), total: data.length });
          
          // Give the UI a chance to update and prevent browser freeze
          await new Promise(resolve => setTimeout(resolve, 50));
        }
        
        setBulkSuccess(count);
        setTimeout(() => {
          setBulkSuccess(null);
          setIsBulkImportOpen(false);
        }, 3000);
      } catch (err: any) {
        console.error('File import error:', err);
        setBulkError(err.message || 'שגיאה בייבוא הקובץ. וודא שהפורמט תקין.');
        setTimeout(() => setBulkError(null), 5000);
      } finally {
        setIsProcessingBulk(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };

    // Use setTimeout to allow the UI to show the modal before the heavy read starts
    setTimeout(() => {
      reader.readAsText(file);
    }, 100);
  };

  const [visibleFoodCount, setVisibleFoodCount] = useState<number>(80);

  const hasCustomFoodFilter = React.useMemo(() => {
    return Boolean(
      selectedSearchFoodId ||
      searchTerm.trim() || 
      debouncedSearchTerm.trim() || 
      sourceFilter !== 'all' || 
      selectedCategory !== 'הכל' ||
      (isSuperAdmin && foodGroupFilter !== 'all')
    );
  }, [selectedSearchFoodId, searchTerm, debouncedSearchTerm, sourceFilter, selectedCategory, isSuperAdmin, foodGroupFilter]);

  const isFoodFilterActive = React.useMemo(() => {
    return true;
  }, []);

  useEffect(() => {
    setVisibleFoodCount(80);
  }, [debouncedSearchTerm, sourceFilter, foodGroupFilter, selectedCategory]);

  const searchResult = React.useMemo<SearchResult>(() => {
    const activeSearchTerm = (debouncedSearchTerm || searchTerm).trim();
    
    // Pre-filter by category, source, group and optimistic deletion for performance
    const categoryAndSourceFilteredFoods = foods.filter(f => {
      if (deletedFoodIds.has(f.id)) return false;

      // Fast path for non-super-admin: check system repository first before O(U) group lookup
      if (!isSuperAdmin) {
        const isSystemRepo = f.source === 'USDA' || f.source === 'ISR' || f.source === 'IL' || (f.source !== 'USER' && !f.userId);
        if (!isSystemRepo) {
          const isOwner = f.userId === user?.uid || (f.creatorEmail && f.creatorEmail.toLowerCase() === user?.email?.toLowerCase());
          const isPublic = !!f.isPublic;
          const isDistributed = !!(f.distributedTo?.includes(user?.uid || '') || f.sharedWith?.includes(user?.uid || ''));
          const isGroupMemberFood = isSameUserGroup(f.group, f.groupId, f.userId, f.creatorEmail);
          if (!isOwner && !isPublic && !isDistributed && !isGroupMemberFood) {
            return false;
          }
        }
      }
      if (isSuperAdmin && foodGroupFilter && foodGroupFilter !== 'all' && (f.source === 'USER' || f.source === 'recipe')) {
        if ((f.group || 'יזמים') !== foodGroupFilter) {
          return false;
        }
      }
      const categoryMatch = selectedCategory === 'הכל' || getCategoryHebrew(f.category) === getCategoryHebrew(selectedCategory);
      const isUserSource = f.source === 'USER' || f.source === 'recipe';
      const sourceMatch = sourceFilter === 'all' || 
                          f.source === sourceFilter ||
                          (sourceFilter === 'USER' && isUserSource);
      return categoryMatch && sourceMatch;
    });

    if (!activeSearchTerm) {
      const initialMatches = categoryAndSourceFilteredFoods
        .map(f => ({ 
          food: f, 
          interpreted_meaning: f.nameEn || f.description || '', 
          relevance_score: 100, 
          reason: 'Filtered list' 
        }));
      return { 
        query: activeSearchTerm, 
        is_ambiguous: false, 
        matches: initialMatches 
      };
    }
    
    return smartSearch(activeSearchTerm, categoryAndSourceFilteredFoods, translatedSearchTerm);
  }, [foods, debouncedSearchTerm, searchTerm, isFoodFilterActive, translatedSearchTerm, selectedCategory, sourceFilter, foodGroupFilter, user, isAdmin, currentUserProfile, users, deletedFoodIds]);

  const suggestionFoods = React.useMemo(() => {
    const matches = searchResult.matches.map(m => m.food);
    return Array.from(new Map(matches.map(f => [f.id, f])).values()) as Food[];
  }, [searchResult]);

  const filteredFoods = React.useMemo(() => {
    if (!isFoodFilterActive) return [];
    if (selectedSearchFoodId) {
      const single = foods.find(f => f.id === selectedSearchFoodId && !deletedFoodIds.has(f.id));
      if (single) return [single];
    }
    const matches = searchResult.matches.map(m => m.food);
    const deduplicated = Array.from(new Map(matches.map(f => [f.id, f])).values()) as Food[];
    
    const activeSearchTerm = (debouncedSearchTerm || searchTerm).trim();
    const isDefaultSort = foodSortConfig.key === 'nameHe' && foodSortConfig.direction === 'asc';

    if (activeSearchTerm && isDefaultSort) {
      // Keep the exact order of searchResult.matches (which is already sorted by relevance_score)
      const matchIndexMap = new Map<string | number, number>(
        searchResult.matches.map((m, index) => [m.food.id, index])
      );
      return deduplicated.sort((a, b) => {
        const idxA = matchIndexMap.get(a.id) ?? 999999;
        const idxB = matchIndexMap.get(b.id) ?? 999999;
        return idxA - idxB;
      });
    }

    if (isDefaultSort) {
      return deduplicated;
    }

    const sortField = foodSortConfig.key.startsWith('nutrient_') ? foodSortConfig.key.replace('nutrient_', '') : '';
    const cleanSortField = sortField ? sortField.replace(/_(g|mg|mcg|kcal|teaspoons)$/, '') : '';

    return deduplicated.sort((a, b) => {
      let valA: any;
      let valB: any;

      if (sortField) {
        valA = (a.nutrientsSummary as any)?.[sortField] ?? (a.nutrientsSummary as any)?.[cleanSortField] ?? 0;
        valB = (b.nutrientsSummary as any)?.[sortField] ?? (b.nutrientsSummary as any)?.[cleanSortField] ?? 0;
      } else {
        valA = a[foodSortConfig.key as keyof Food] ?? '';
        valB = b[foodSortConfig.key as keyof Food] ?? '';
      }

      if (valA < valB) return foodSortConfig.direction === 'asc' ? -1 : 1;
      if (valA > valB) return foodSortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });
  }, [searchResult, foodSortConfig, debouncedSearchTerm, searchTerm, isFoodFilterActive, selectedSearchFoodId, foods, deletedFoodIds]);

  const displayedFoods = React.useMemo(() => {
    return filteredFoods.slice(0, visibleFoodCount);
  }, [filteredFoods, visibleFoodCount]);

  const areAllFilteredSelected = React.useMemo(() => {
    return filteredFoods.length > 0 && filteredFoods.every(f => selectedFoodIds.includes(f.id));
  }, [filteredFoods, selectedFoodIds]);

  const selectedFilteredCount = React.useMemo(() => {
    return filteredFoods.filter(f => selectedFoodIds.includes(f.id)).length;
  }, [filteredFoods, selectedFoodIds]);

  const handleToggleSelectAllFiltered = () => {
    if (filteredFoods.length === 0) return;
    const allFilteredIds = filteredFoods.map(f => f.id);
    const areAllSelected = allFilteredIds.every(id => selectedFoodIds.includes(id));
    
    if (areAllSelected) {
      setSelectedFoodIds(prev => prev.filter(id => !allFilteredIds.includes(id)));
    } else {
      setSelectedFoodIds(prev => Array.from(new Set([...prev, ...allFilteredIds])));
    }
  };

  if (!isAuthReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAF9]">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-10 h-10 animate-spin text-emerald-700" />
          <p className="text-stone-400 font-bold animate-pulse">NutriCalc Pro בטעינה...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAF9] p-4" dir="rtl">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full bg-white rounded-3xl shadow-xl p-8 text-center border border-slate-200/80"
        >
          <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <ChefHat className="w-10 h-10 text-emerald-600" />
          </div>
          <h1 className="text-3xl font-bold text-stone-900 mb-2">מערכת ניהול מתכונים</h1>
          <p className="text-stone-500 mb-8">על פי התקן הרגולטורי הישראלי</p>
          
          {isOffline && (
            <div className="mb-6 p-4 bg-amber-50 border border-amber-100 rounded-2xl text-amber-700 text-sm font-medium flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <WifiOff className="w-5 h-5 shrink-0" />
                <div className="text-right">
                  <p className="font-bold">The Firestore is offline.</p>
                  <p className="opacity-80 text-right">Please update the firebase configuration in firebase-applet-config.json with Project ID: {localConfig.projectId} and make sure all domains end with .com</p>
                </div>
              </div>
              <div className="text-xs bg-white/50 p-3 rounded-xl text-right leading-relaxed space-y-2">
                <p>
                  זה קורה בדרך כלל בגלל חסימה של אנטי-וירוס (כמו <strong>Avast</strong>) או בגלל הגדרות רשת. 
                </p>
                <div className="p-2 bg-stone-100 rounded-lg font-mono text-[10px] flex justify-between items-center">
                  <span>{localConfig.projectId}</span>
                  <span className="text-stone-400">Project ID</span>
                </div>
                {isInIframe && (
                  <div className="p-3 bg-amber-100/50 rounded-xl border border-amber-200 text-amber-800 font-bold">
                    ⚠️ האפליקציה רצה בתוך iFrame, מה שחוסם לעיתים את החיבור ל-Firebase.
                  </div>
                )}
                <p className="font-bold text-stone-900 border-t border-stone-200 pt-2">
                  פתרון מומלץ: לחץ על כפתור ה-<strong>"Open in new tab"</strong> בפינה הימנית העליונה של ה-Preview.
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <button 
                  onClick={handleReconnect}
                  disabled={isRetryingConnection}
                  className="w-full py-3 bg-emerald-600 text-white rounded-xl text-sm font-bold hover:bg-emerald-700 transition-all flex items-center justify-center gap-2 disabled:opacity-50 shadow-lg shadow-emerald-200"
                >
                  {isRetryingConnection ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                  נסה להתחבר מחדש
                </button>
              </div>
            </div>
          )}

          {loginError && (
            <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-2xl text-red-600 text-sm font-medium flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <div className="text-right">
                  <p className="font-bold">שגיאת התחברות:</p>
                  <p className="opacity-80">{loginError}</p>
                </div>
              </div>
              
              {loginError === 'auth/unauthorized-domain' && (
                <div className="mt-2 p-4 bg-white rounded-2xl border-2 border-red-200 shadow-sm">
                  <p className="text-sm text-red-800 mb-3 font-bold leading-tight">
                    הדומיין של ה-Preview חייב להיות מאושר ב-Firebase Console.
                  </p>
                  <div className="space-y-3">
                    <div className="p-2 bg-stone-50 rounded-lg border border-stone-200 font-mono text-[10px] break-all select-all">
                      {window.location.hostname}
                    </div>
                    <button 
                      onClick={() => {
                        const domain = window.location.hostname;
                        navigator.clipboard.writeText(domain);
                        notify.info('הדומיין ' + domain + ' הועתק! עכשיו כנס ל-Firebase Console והוסף אותו ב-Authorized Domains.');
                      }}
                      className="w-full py-3 bg-red-600 text-white rounded-xl text-sm font-bold hover:bg-red-700 transition-all flex items-center justify-center gap-2 shadow-md active:scale-95"
                    >
                      <Database className="w-4 h-4" />
                      העתק דומיין להוספה ב-Firebase
                    </button>
                    <a 
                      href={`https://console.firebase.google.com/project/${localConfig.projectId}/authentication/settings`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block text-center text-[10px] text-red-500 underline hover:text-red-700 font-bold"
                    >
                      פתח את הגדרות Firebase (Authorized Domains)
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Option 1: Standard Username & Password Login (Admin-provisioned accounts only) */}
          <form onSubmit={handlePasswordLogin} className="space-y-3.5 text-right mb-5">
            <div>
              <label className="block text-xs font-black text-stone-600 mb-1.5">שם משתמש</label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-stone-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  dir="ltr"
                  autoComplete="username"
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  placeholder="username"
                  className="w-full pr-10 pl-3.5 py-3 bg-stone-50 border border-stone-200 rounded-xl text-sm font-bold text-stone-900 text-left focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition-all"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-black text-stone-600 mb-1.5">סיסמה</label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-stone-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showLoginPassword ? 'text' : 'password'}
                  dir="ltr"
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pr-10 pl-10 py-3 bg-stone-50 border border-stone-200 rounded-xl text-sm font-bold text-stone-900 text-left focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((prev) => !prev)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 cursor-pointer"
                  title={showLoginPassword ? 'הסתר סיסמה' : 'הצג סיסמה'}
                >
                  {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={isPasswordLoggingIn || !loginUsername.trim() || !loginPassword}
              className="w-full flex items-center justify-center gap-2.5 bg-emerald-700 hover:bg-emerald-800 text-white py-3.5 rounded-2xl font-bold transition-all active:scale-95 shadow-md disabled:opacity-50 cursor-pointer"
            >
              {isPasswordLoggingIn ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>מתחבר...</span>
                </>
              ) : (
                <>
                  <KeyRound className="w-4 h-4" />
                  <span>התחבר עם שם משתמש וסיסמה</span>
                </>
              )}
            </button>
          </form>

          <div className="relative flex items-center justify-center my-4">
            <div className="border-t border-stone-200 w-full" />
            <span className="bg-white px-3 text-xs font-bold text-stone-400 shrink-0">או</span>
            <div className="border-t border-stone-200 w-full" />
          </div>

          {/* Option 2: Standard Gmail Login */}
          <button
            onClick={handleLogin}
            className="w-full flex items-center justify-center gap-3 bg-stone-900 text-white py-3.5 rounded-2xl font-semibold hover:bg-stone-800 transition-all active:scale-95 shadow-lg cursor-pointer"
          >
            <LogIn className="w-5 h-5" />
            התחבר עם Gmail
          </button>

          <p className="text-[11px] text-stone-400 font-bold text-center mt-4">
            שמות משתמש, סיסמאות, כתובות Gmail והרשאות מוגדרים על ידי Admin בלבד
          </p>
        </motion.div>
      </div>
    );
  }

  const renderDashboard = () => (
    <div className="space-y-6 lg:space-y-4 pt-6 md:pt-8 lg:pt-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-2xl md:text-3xl lg:text-[18px] font-black text-stone-900 leading-tight">שלום, {user?.displayName?.split(' ')[0] || 'משתמש'}</h2>
            {!isSuperAdmin && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-emerald-50 text-emerald-800 border border-emerald-200">
                <Users className="w-3 h-3 text-emerald-600" />
                <span>קבוצה: {currentUserProfile?.group || 'יזמים'}</span>
              </span>
            )}
          </div>
          <p className="text-xs lg:text-[10px] text-stone-500 font-medium mt-0.5">
            {isSuperAdmin
              ? (dashboardActivityGroupFilter === 'all'
                  ? 'סקירת מערכת מלאה לכל הקבוצות. השתמש בפילטור הקבוצה לצפייה בנתוני קבוצה ספציפית.'
                  : `מציג נתוני לוח בקרה ופעילות עבור קבוצת "${dashboardActivityGroupFilter}".`)
              : `ברוך הבא ל-NutriCalc Pro. הנה סקירה של נתוני הקבוצה שלך (${currentUserProfile?.group || 'יזמים'}).`}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => openRecipeEditor()}
            className="h-9 md:h-10 px-3.5 md:px-4 flex items-center justify-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold transition-all active:scale-95 shadow-sm hover:shadow-md text-xs whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>מתכון חדש</span>
          </button>
          <button
            onClick={() => openModal()}
            className="h-9 md:h-10 px-3.5 md:px-4 flex items-center justify-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold transition-all active:scale-95 shadow-sm hover:shadow-md text-xs whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>רכיב חדש</span>
          </button>
        </div>
      </div>

      {/* Top-level Global Admin Group Filter Bar (filters KPIs + Activity) */}
      {isSuperAdmin && groups.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap p-3 bg-amber-50/75 border border-amber-200 rounded-2xl">
          <span className="text-xs font-black text-amber-900 flex items-center gap-1.5 shrink-0">
            <Users className="w-4 h-4 text-amber-700" />
            <span>פילטור לוח בקרה לפי קבוצה (ADMIN):</span>
          </span>
          <button
            type="button"
            onClick={() => setDashboardActivityGroupFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
              dashboardActivityGroupFilter === 'all'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-white text-stone-700 hover:bg-amber-100/60 border border-amber-200'
            }`}
          >
            כל הקבוצות ({recipes.length})
          </button>
          {groups.map((g, gIdx) => {
            const grpRecipeCount = recipes.filter(r => (r.group || 'יזמים') === g.name).length;
            const isSelected = dashboardActivityGroupFilter === g.name;
            return (
              <button
                key={`dash-top-grp-${g.id || 'grp'}-${gIdx}`}
                type="button"
                onClick={() => {
                  setDashboardActivityGroupFilter(g.name);
                  setDashboardActivityScope('all');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  isSelected
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-white text-stone-700 hover:bg-amber-100/60 border border-amber-200'
                }`}
              >
                <span>{g.name}</span>
                <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-full ${
                  isSelected ? 'bg-amber-700 text-white' : 'bg-stone-100 text-stone-600'
                }`}>
                  {grpRecipeCount}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-3">
        {[
          { label: 'סה"כ מתכונים', value: dashboardStats.totalRecipes, icon: BookOpen, textColor: 'text-emerald-700', bgColor: 'bg-emerald-600/15' },
          { label: 'מתכונים פעילים', value: dashboardStats.activeRecipes, icon: CheckCircle2, textColor: 'text-emerald-600', bgColor: 'bg-emerald-600/15' },
          { label: 'רכיבים במערכת', value: dashboardStats.totalFoods, icon: Database, textColor: 'text-purple-600', bgColor: 'bg-purple-600/15' },
          { label: 'תוויות שהופקו', value: dashboardStats.labelsGenerated, icon: FileText, textColor: 'text-amber-600', bgColor: 'bg-amber-600/15' },
        ].map((stat, i) => (
          <div key={stat.label} className="bg-white p-5 h-28 rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-md transition-all duration-200 flex items-center justify-between group">
            <div className="flex flex-col justify-center text-right">
              <p className="text-gray-500 text-sm font-semibold leading-tight">{stat.label}</p>
              <p className="text-2xl font-bold text-stone-900 mt-1.5 leading-none">{stat.value}</p>
            </div>
            <div className={`w-14 h-14 rounded-xl flex items-center justify-center ${stat.bgColor} ${stat.textColor} shrink-0 group-hover:scale-105 transition-transform duration-200`}>
              <stat.icon className="w-7 h-7" />
            </div>
          </div>
        ))}
      </div>

      <div className="w-full mt-8 lg:mt-6">
        <div className="bg-white rounded-2xl lg:rounded-xl border border-slate-200/80 shadow-sm p-5 lg:p-4">
          {(() => {
            const getTimestamp = (val: any) => {
              if (!val) return new Date(0);
              if (typeof val === 'object' && val.toDate) {
                try {
                  return val.toDate();
                } catch {
                  return new Date(0);
                }
              }
              try {
                const d = new Date(val);
                return isNaN(d.getTime()) ? new Date(0) : d;
              } catch {
                return new Date(0);
              }
            };

            const getUserInfo = (userId: string | null | undefined) => {
              if (!userId) return { name: 'מערכת', role: 'מנהל', group: 'יזמים' };
              if (userId === user?.uid) {
                return {
                  name: user.displayName || user.email || 'משתמש',
                  role: isAdmin ? 'מנהל' : 'משתמש',
                  group: currentUserProfile?.group || 'יזמים'
                };
              }
              const found = users.find(u => u.id === userId || u.uid === userId);
              if (found) {
                return {
                  name: found.displayName || found.email || 'משתמש',
                  role: found.role === 'admin' ? 'מנהל' : 'משתמש',
                  group: found.group || 'יזמים'
                };
              }
              return { name: 'משתמש', role: 'משתמש', group: 'יזמים' };
            };

            const myGroupName = (currentUserProfile?.group || 'יזמים').trim();
            const myGroupId = currentUserProfile?.groupId || (myGroupName === 'יזמים' ? 'group-entrepreneurs' : `group-${myGroupName}`);

            const isUserInTargetGroup = (
              uid: string | null | undefined,
              email: string | null | undefined,
              targetGrpName: string,
              targetGrpId: string
            ): boolean => {
              const normTargetName = (targetGrpName || '').trim();
              const normTargetId = (targetGrpId || '').trim();
              if (!normTargetName && !normTargetId) return false;

              const normEmail = (email || '').trim().toLowerCase();
              if ((uid && uid === user?.uid) || (normEmail && user?.email && normEmail === user.email.toLowerCase())) {
                return (
                  (Boolean(myGroupName) && myGroupName === normTargetName) ||
                  (Boolean(myGroupId) && myGroupId === normTargetId)
                );
              }

              const found = users.find(u =>
                (uid && (u.uid === uid || u.id === uid)) ||
                (normEmail && ((u.email || '').toLowerCase() === normEmail || (u.linkedGmail || '').toLowerCase() === normEmail))
              );
              if (!found) return false;
              const foundGrpName = (found.group || 'יזמים').trim();
              const foundGrpId = (found.groupId || (foundGrpName === 'יזמים' ? 'group-entrepreneurs' : `group-${foundGrpName}`)).trim();
              return (
                (Boolean(foundGrpName) && foundGrpName === normTargetName) ||
                (Boolean(foundGrpId) && foundGrpId === normTargetId)
              );
            };

            // Build activities (exclude static offline placeholders and unlocked system catalog items)
            const recipeActs = recipes
              .filter(recipe => !String(recipe.id || '').startsWith('static_recipe_'))
              .map((recipe, rIdx) => {
                const uInfo = getUserInfo(recipe.userId);
                const group = (recipe.group || uInfo.group || 'יזמים').trim();
                const groupId = recipe.groupId || (group === 'יזמים' ? 'group-entrepreneurs' : `group-${group}`);
                const timestamp = getTimestamp(recipe.lockedAt || recipe.updatedAt || recipe.createdAt);
                const isLocked = Boolean(recipe.isLocked);
                const isLockedByMe = isLocked && recipe.lockedByUid === user?.uid;
                const canUnlock = isLocked && (isLockedByMe || isAdmin);

                return {
                  key: `recipe:${recipe.id || 'no-id'}:${rIdx}`,
                  type: 'recipe' as const,
                  id: recipe.id,
                  name: recipe.name,
                  timestamp,
                  userId: recipe.userId,
                  group,
                  groupId,
                  isSystemCatalog: false,
                  isLocked,
                  isLockedByMe,
                  canUnlock,
                  lockedByName: recipe.lockedByName || (recipe.lockedByUid === user?.uid ? (user?.displayName || user?.email || 'אתה') : 'משתמש אחר'),
                  data: recipe
                };
              });

            const foodActs = foods
              .filter(f => {
                if (String(f.id || '').startsWith('static_food_')) return false;
                const isSystemCatalog = f.source === 'USDA' || f.source === 'IL' || f.source === 'ISR';
                if (isSystemCatalog) {
                  // System catalog foods only belong in activity if actively locked
                  return Boolean(f.isLocked);
                }
                return f.source === 'USER' || f.source === 'recipe' || Boolean(f.isLocked);
              })
              .map((food, fIdx) => {
                const isSystemCatalog = food.source === 'USDA' || food.source === 'IL' || food.source === 'ISR';
                const uInfo = getUserInfo(food.isLocked ? (food.lockedByUid || food.userId) : food.userId);
                const group = (isSystemCatalog ? uInfo.group : (food.group || uInfo.group || 'יזמים')).trim();
                const groupId = isSystemCatalog
                  ? (group === 'יזמים' ? 'group-entrepreneurs' : `group-${group}`)
                  : (food.groupId || (group === 'יזמים' ? 'group-entrepreneurs' : `group-${group}`));
                const timestamp = getTimestamp(food.lockedAt || food.lastSyncedAt || food.publicationDate || (food as any).updatedAt || (food as any).createdAt);
                const isLocked = Boolean(food.isLocked);
                const isLockedByMe = isLocked && food.lockedByUid === user?.uid;
                const canUnlock = isLocked && (isLockedByMe || isAdmin);

                return {
                  key: `food:${food.id || 'no-id'}:${fIdx}`,
                  type: 'food' as const,
                  id: food.id,
                  name: food.nameHe || food.nameEn || 'רכיב ללא שם',
                  timestamp,
                  userId: food.userId,
                  group,
                  groupId,
                  isSystemCatalog,
                  isLocked,
                  isLockedByMe,
                  canUnlock,
                  lockedByName: food.lockedByName || (food.lockedByUid === user?.uid ? (user?.displayName || user?.email || 'אתה') : 'משתמש אחר'),
                  data: food
                };
              });

            const isActivityOwnedOrLockedByGroup = (
              act: any,
              targetGrpName: string,
              targetGrpId: string
            ): boolean => {
              const normTargetName = (targetGrpName || '').trim();
              const normTargetId = (targetGrpId || '').trim();

              const lockedByTargetGroup = Boolean(
                act.isLocked &&
                isUserInTargetGroup(act.data?.lockedByUid, act.data?.lockedByEmail, normTargetName, normTargetId)
              );

              // System catalog foods (USDA/IL/ISR) are NEVER "created" by a group — only show if locked by this group
              if (act.isSystemCatalog) {
                return lockedByTargetGroup;
              }

              const docGroup = (act.data?.group || '').trim();
              const docGroupId = (act.data?.groupId || '').trim();
              const explicitGroupMatch =
                (Boolean(docGroup) && docGroup === normTargetName) ||
                (Boolean(docGroupId) && docGroupId === normTargetId);

              const creatorInGroup = isUserInTargetGroup(
                act.data?.userId || act.userId,
                act.data?.creatorEmail,
                normTargetName,
                normTargetId
              );

              if (explicitGroupMatch) return true;
              // Legacy fallback ONLY when document has no explicit group fields at all
              if (!docGroup && !docGroupId && creatorInGroup) return true;
              return lockedByTargetGroup;
            };

            let combined = [...recipeActs, ...foodActs].sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

            // Determine if activity belongs to the current user in the system
            const isCurrentUserActivity = (act: any) => {
              if (!user) return false;
              const uid = user.uid;
              const email = user.email?.toLowerCase();
              if (act.isSystemCatalog) {
                return Boolean(act.isLockedByMe);
              }
              if (act.userId === uid || act.data?.userId === uid) return true;
              if (act.data?.creatorEmail && email && act.data.creatorEmail.toLowerCase() === email) return true;
              if (act.isLockedByMe) return true;
              return false;
            };

            // Strict group scoping:
            // - Non-SuperAdmin ALWAYS sees ONLY items created or locked by their own group
            // - SuperAdmin sees all groups or filters strictly to the selected group
            if (!isSuperAdmin) {
              combined = combined.filter(act => isActivityOwnedOrLockedByGroup(act, myGroupName, myGroupId));
              if (dashboardActivityScope === 'my') {
                combined = combined.filter(isCurrentUserActivity);
              }
            } else if (dashboardActivityGroupFilter && dashboardActivityGroupFilter !== 'all') {
              const matchedGrp = groups.find(g => g.name === dashboardActivityGroupFilter);
              const targetGrpId = matchedGrp?.id || (dashboardActivityGroupFilter === 'יזמים' ? 'group-entrepreneurs' : `group-${dashboardActivityGroupFilter}`);
              combined = combined.filter(act => isActivityOwnedOrLockedByGroup(act, dashboardActivityGroupFilter, targetGrpId));
            } else if (dashboardActivityScope === 'my') {
              combined = combined.filter(isCurrentUserActivity);
            }

            // Stats before type filtering
            const totalCount = combined.length;
            const lockedCount = combined.filter(a => a.isLocked).length;
            const myLockedCount = combined.filter(a => a.isLockedByMe).length;
            const recipeCount = combined.filter(a => a.type === 'recipe').length;
            const foodCount = combined.filter(a => a.type === 'food').length;

            // Type filter
            let filteredActs = combined;
            if (dashboardActivityFilter === 'locked') {
              filteredActs = filteredActs.filter(a => a.isLocked);
            } else if (dashboardActivityFilter === 'recipes') {
              filteredActs = filteredActs.filter(a => a.type === 'recipe');
            } else if (dashboardActivityFilter === 'foods') {
              filteredActs = filteredActs.filter(a => a.type === 'food');
            }

            // Slice to reasonable max to prevent DOM lag while showing plenty of recent work
            const displayedActs = filteredActs.slice(0, 30);

            // Unlockable items in the currently filtered view
            const unlockableVisibleActs = displayedActs.filter(act => act.canUnlock);
            const unlockableKeys = unlockableVisibleActs.map(act => act.key);
            const isAllUnlockableSelected = unlockableKeys.length > 0 && unlockableKeys.every(k => selectedActivityUnlockKeys.includes(k));

            const handleToggleSelectAll = () => {
              if (isAllUnlockableSelected) {
                setSelectedActivityUnlockKeys(prev => prev.filter(k => !unlockableKeys.includes(k)));
              } else {
                setSelectedActivityUnlockKeys(prev => Array.from(new Set([...prev, ...unlockableKeys])));
              }
            };

            const handleToggleItemSelection = (key: string) => {
              setSelectedActivityUnlockKeys(prev => 
                prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
              );
            };

            return (
              <div className="space-y-4">
                {/* Header & Controls */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pb-3 border-b border-stone-100">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base lg:text-sm font-black text-stone-900">פעילות אחרונה במערכת</h3>
                      <span className="text-[11px] font-bold px-2 py-0.5 bg-stone-100 text-stone-700 rounded-full">
                        {filteredActs.length} {filteredActs.length === 1 ? 'פריט' : 'פריטים'}
                      </span>
                      {myLockedCount > 0 && (
                        <span className="text-[11px] font-black px-2.5 py-0.5 bg-amber-100 text-amber-900 border border-amber-300 rounded-full flex items-center gap-1">
                          <Lock className="w-3 h-3 text-amber-700" />
                          <span>{myLockedCount} נעולים על ידך</span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-stone-500 font-medium mt-0.5">
                      {isSuperAdmin && dashboardActivityGroupFilter !== 'all'
                        ? `מציג את הפעילות בקבוצת "${dashboardActivityGroupFilter}"`
                        : dashboardActivityScope === 'my'
                          ? 'מציג אך ורק את הפעילויות והפריטים שלך'
                          : isSuperAdmin
                            ? 'מציג את כלל הפעילויות במערכת בחלוקה לקבוצות עבודה'
                            : `מציג את כלל הפעילויות בקבוצה שלך (${currentUserProfile?.group || 'יזמים'})`
                      }
                    </p>
                  </div>

                  {/* Filter controls */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Scope toggle: own activity vs full group (or all users for SuperAdmin) */}
                    <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-xl">
                      <button
                        type="button"
                        onClick={() => setDashboardActivityScope('my')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                          dashboardActivityScope === 'my'
                            ? 'bg-white text-stone-900 shadow-2xs'
                            : 'text-stone-500 hover:text-stone-900'
                        }`}
                      >
                        הפעילות שלי
                      </button>
                      <button
                        type="button"
                        onClick={() => setDashboardActivityScope('all')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                          dashboardActivityScope === 'all'
                            ? 'bg-white text-stone-900 shadow-2xs'
                            : 'text-stone-500 hover:text-stone-900'
                        }`}
                      >
                        {isSuperAdmin ? 'כלל המשתמשים' : 'כלל הקבוצה'}
                      </button>
                    </div>

                    {/* Filter tabs: all, locked, recipes, foods */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setDashboardActivityFilter('all')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          dashboardActivityFilter === 'all'
                            ? 'bg-stone-900 text-white shadow-2xs'
                            : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                        }`}
                      >
                        הכל ({totalCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setDashboardActivityFilter('locked')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                          dashboardActivityFilter === 'locked'
                            ? 'bg-amber-600 text-white shadow-2xs'
                            : lockedCount > 0
                              ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200/80'
                              : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                        }`}
                      >
                        <Lock className="w-3 h-3" />
                        <span>נעולים ({lockedCount})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDashboardActivityFilter('recipes')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          dashboardActivityFilter === 'recipes'
                            ? 'bg-blue-600 text-white shadow-2xs'
                            : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                        }`}
                      >
                        מתכונים ({recipeCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setDashboardActivityFilter('foods')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          dashboardActivityFilter === 'foods'
                            ? 'bg-purple-600 text-white shadow-2xs'
                            : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                        }`}
                      >
                        רכיבים ({foodCount})
                      </button>
                    </div>
                  </div>
                </div>

                {/* Admin Group Filter Bar (Super Admin Only) */}
                {isSuperAdmin && dashboardActivityScope === 'all' && (
                  <div className="flex items-center gap-2 flex-wrap p-2.5 bg-stone-50/90 border border-stone-200/70 rounded-xl">
                    <span className="text-xs font-black text-stone-700 flex items-center gap-1 shrink-0">
                      <Users className="w-3.5 h-3.5 text-stone-500" />
                      <span>סינון לפי קבוצת עבודה:</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setDashboardActivityGroupFilter('all')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
                        dashboardActivityGroupFilter === 'all'
                          ? 'bg-blue-600 text-white shadow-2xs'
                          : 'bg-white text-stone-600 hover:bg-stone-100 border border-stone-200'
                      }`}
                    >
                      כל הקבוצות
                    </button>
                    {groups.map((g, gIdx) => {
                      const grpCount = [...recipeActs, ...foodActs].filter(a => isActivityOwnedOrLockedByGroup(a, g.name, g.id)).length;
                      return (
                        <button
                          key={`dash-grp-${g.id || 'grp'}-${gIdx}`}
                          type="button"
                          onClick={() => setDashboardActivityGroupFilter(g.name)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                            dashboardActivityGroupFilter === g.name
                              ? 'bg-blue-600 text-white shadow-2xs'
                              : 'bg-white text-stone-600 hover:bg-stone-100 border border-stone-200'
                          }`}
                        >
                          <span>{g.name}</span>
                          <span className={`text-[10px] font-black px-1.5 py-0.2 rounded-full ${
                            dashboardActivityGroupFilter === g.name ? 'bg-blue-700 text-white' : 'bg-stone-100 text-stone-600'
                          }`}>
                            {grpCount}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Bulk Unlock Action Toolbar */}
                {unlockableVisibleActs.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-amber-50/90 border border-amber-200 rounded-xl">
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-2 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={isAllUnlockableSelected}
                          onChange={handleToggleSelectAll}
                          className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 border-amber-300 cursor-pointer accent-amber-600"
                        />
                        <span className="text-xs font-black text-amber-950">
                          סמן את כל הפריטים הנעולים הניתנים לשחרור ({unlockableVisibleActs.length})
                        </span>
                      </label>
                      {selectedActivityUnlockKeys.length > 0 && (
                        <span className="text-xs font-black text-amber-800 bg-amber-200/80 px-2 py-0.5 rounded-md">
                          נבחרו {selectedActivityUnlockKeys.length} פריטים
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {selectedActivityUnlockKeys.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedActivityUnlockKeys([])}
                          className="px-2.5 py-1.5 text-stone-600 hover:text-stone-900 bg-white hover:bg-stone-50 border border-stone-200 rounded-lg text-xs font-bold transition-all cursor-pointer"
                        >
                          בטל בחירה
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={selectedActivityUnlockKeys.length === 0 || isBulkUnlocking}
                        onClick={() => handleBulkUnlockActivities()}
                        className="px-4 py-1.5 bg-amber-600 hover:bg-amber-700 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl text-xs font-black flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
                      >
                        {isBulkUnlocking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Unlock className="w-3.5 h-3.5" />}
                        <span>שחרר נעילה באופן גורף ({selectedActivityUnlockKeys.length})</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Activities List */}
                <div className="space-y-2 lg:space-y-1.5 max-h-[620px] overflow-y-auto pr-0.5">
                  {displayedActs.length === 0 ? (
                    <div className="py-8 text-center bg-stone-50 rounded-xl border border-dashed border-stone-200">
                      <p className="text-stone-500 text-xs font-bold">
                        {dashboardActivityFilter === 'locked' 
                          ? 'אין כעת פריטים נעולים להצגה.' 
                          : isSuperAdmin && dashboardActivityGroupFilter !== 'all'
                            ? `לא נמצאו פעילויות עבור קבוצת "${dashboardActivityGroupFilter}".`
                            : 'אין פעילויות אחרונות להצגה.'
                        }
                      </p>
                      <p className="text-stone-400 text-[11px] mt-1">
                        {!isAdmin && 'כאשר תיצור או תעדכן מתכונים ורכיבים, הם יופיעו כאן באופן אוטומטי.'}
                      </p>
                    </div>
                  ) : (
                    displayedActs.map((act, actIdx) => {
                      const userInfo = getUserInfo(act.userId);
                      const dateStr = act.timestamp.toLocaleDateString('he-IL');
                      const timeStr = act.timestamp.toLocaleTimeString('he-IL', {
                        hour: '2-digit',
                        minute: '2-digit'
                      });
                      const formattedDate = `${dateStr} | ${timeStr}`;
                      const isSelected = selectedActivityUnlockKeys.includes(act.key);

                      return (
                        <div 
                          key={`${act.key}-${actIdx}`} 
                          className={`flex items-center justify-between p-3 lg:p-2 bg-stone-50/70 hover:bg-stone-100/90 rounded-xl border transition-all cursor-pointer group ${
                            isSelected 
                              ? 'border-amber-400 bg-amber-50/50 shadow-2xs ring-1 ring-amber-300' 
                              : act.isLockedByMe 
                                ? 'border-amber-200/90 bg-amber-50/20' 
                                : 'border-stone-100 hover:border-stone-200'
                          }`}
                          onClick={() => {
                            if (act.type === 'food') {
                              setActiveTab('foods'); openModal(act.data);
                            } else {
                              setActiveTab('recipes'); openRecipeEditor(act.data);
                            }
                          }}
                        >
                          <div className="flex items-center gap-3 lg:gap-2.5 min-w-0 flex-1">
                            {/* Checkbox for selective bulk unlock */}
                            {act.canUnlock ? (
                              <div 
                                className="shrink-0 p-1 cursor-pointer"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleItemSelection(act.key);
                                }}
                                title="סמן לשחרור נעילה גורף"
                              >
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => {}} // handled by click container
                                  className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 border-amber-300 cursor-pointer accent-amber-600"
                                />
                              </div>
                            ) : (
                              <div className="w-5 shrink-0" />
                            )}

                            {/* Icon */}
                            <div className={`w-8 h-8 lg:w-7 lg:h-7 rounded-lg flex items-center justify-center border shrink-0 ${
                              act.type === 'food' 
                                ? 'bg-purple-50 text-purple-600 border-purple-100' 
                                : 'bg-blue-50 text-blue-600 border-blue-100'
                            }`}>
                              {act.type === 'food' ? <Database className="w-4 h-4 lg:w-3.5 lg:h-3.5" /> : <FileText className="w-4 h-4 lg:w-3.5 lg:h-3.5" />}
                            </div>

                            {/* Info */}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <p className="text-xs lg:text-[12px] font-black text-stone-900 leading-snug truncate max-w-xs md:max-w-md">
                                  {act.name}
                                </p>
                                <span className={`text-[10px] lg:text-[9px] font-black px-2 py-0.5 rounded-full border leading-none shrink-0 ${
                                  act.type === 'food'
                                    ? 'bg-purple-50 text-purple-700 border-purple-200'
                                    : 'bg-blue-50 text-blue-700 border-blue-200'
                                }`}>
                                  {act.type === 'food' ? 'רכיב' : 'מתכון'}
                                </span>

                                {/* Group Badge */}
                                <span className="text-[10px] lg:text-[9px] font-bold px-2 py-0.5 bg-stone-100 text-stone-600 rounded-md border border-stone-200 shrink-0">
                                  קבוצת: {act.group}
                                </span>

                                {/* LOCK STATUS BADGE - Crucial requirement */}
                                {act.isLockedByMe ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-amber-100 text-amber-950 border border-amber-300 rounded-lg text-[11px] font-black shrink-0 shadow-2xs">
                                    <Lock className="w-3 h-3 text-amber-700 shrink-0" />
                                    <span>נעול על ידך לעריכה</span>
                                  </span>
                                ) : act.isLocked ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-rose-50 text-rose-800 border border-rose-200 rounded-lg text-[11px] font-bold shrink-0">
                                    <Lock className="w-3 h-3 text-rose-500 shrink-0" />
                                    <span>נעול ע״י {act.lockedByName}</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200/70 rounded-lg text-[10px] font-bold shrink-0">
                                    <Unlock className="w-2.5 h-2.5 text-emerald-500 shrink-0" />
                                    <span>פתוח לעריכה</span>
                                  </span>
                                )}
                              </div>

                              <p className="text-[10px] lg:text-[9.5px] text-gray-500 mt-1 lg:mt-0.5 font-medium leading-tight flex items-center gap-1.5 flex-wrap">
                                <span>
                                  {act.type === 'food' ? 'רכיב מזון במאגר' : 'מתכון קולינרי'}
                                </span>
                                <span>•</span>
                                <span>
                                  על ידי <strong className="text-stone-700 font-bold">{userInfo.name}</strong> ({userInfo.role})
                                </span>
                                {act.isLocked && act.data?.lockedAt && (
                                  <>
                                    <span>•</span>
                                    <span className="text-amber-800 font-medium">ננעל: {getTimestamp(act.data.lockedAt).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}</span>
                                  </>
                                )}
                              </p>
                            </div>
                          </div>

                          {/* Left / Action side */}
                          <div className="flex items-center gap-2.5 lg:gap-2 shrink-0 pl-1">
                            {/* Individual Quick Unlock Button if lockable */}
                            {act.canUnlock && (
                              <button
                                type="button"
                                title={isAdmin && !act.isLockedByMe ? "שחרר נעילת מנהל" : "שחרר נעילת פריט"}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleLock(act.type, act.data);
                                }}
                                className={`px-2.5 py-1 rounded-lg text-xs font-black transition-all flex items-center gap-1 border shadow-2xs cursor-pointer ${
                                  act.isLockedByMe
                                    ? 'bg-amber-100 hover:bg-amber-200 text-amber-900 border-amber-300'
                                    : 'bg-rose-100 hover:bg-rose-200 text-rose-900 border-rose-300'
                                }`}
                              >
                                <Unlock className="w-3.5 h-3.5" />
                                <span>{isAdmin && !act.isLockedByMe ? 'שחרר מנהל' : 'שחרר'}</span>
                              </button>
                            )}

                            <span className="text-[11px] lg:text-[10px] text-gray-400 font-medium font-sans tracking-tight text-left" dir="ltr">
                              {formattedDate}
                            </span>
                            <ChevronLeft className="w-3.5 h-3.5 text-stone-300 group-hover:text-blue-500 transition-colors shrink-0" />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <div className="flex h-screen bg-[#F8FAF9] text-[#1E293B] font-sans overflow-hidden" dir="rtl">
      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsMobileMenuOpen(false)}
            className="fixed inset-0 bg-stone-900/40 backdrop-blur-sm z-[60] sm:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside className={`
        fixed inset-y-0 right-0 z-[70] h-full bg-white border-l border-slate-200/80 shadow-2xl flex flex-col shrink-0
        transform transition-all duration-300 ease-in-out
        sm:relative sm:translate-x-0 sm:shadow-xl
        ${isSidebarCollapsed ? 'sm:w-0 sm:opacity-0 sm:pointer-events-none sm:overflow-hidden sm:border-l-0' : 'w-72'}
        ${isMobileMenuOpen ? 'translate-x-0' : 'translate-x-full sm:translate-x-0'}
      `}>
        <div className="w-72 h-full flex flex-col shrink-0">
          <div className="p-8 relative">
            <button 
              onClick={() => setIsMobileMenuOpen(false)}
              className="sm:hidden absolute left-4 top-8 p-2 text-stone-400 hover:text-stone-600 rounded-xl"
            >
              <X className="w-5 h-5" />
            </button>
            <button 
              onClick={() => setIsSidebarCollapsed(true)}
              className="hidden sm:flex absolute left-4 top-8 p-1.5 text-stone-400 hover:text-stone-650 hover:bg-stone-50 border border-slate-200/80 rounded-xl transition-all cursor-pointer"
              title="סגור סרגל"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <div 
              onClick={() => {
                setActiveTab('dashboard');
                setIsMobileMenuOpen(false);
              }}
              className="flex items-center gap-4 cursor-pointer group select-none"
              title="חזור ללוח בקרה"
            >
              <div className="w-12 h-12 bg-emerald-700 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-emerald-100 group-hover:scale-105 transition-transform">
                <ChefHat className="w-7 h-7" />
              </div>
              <div>
                <h1 className="text-[20px] font-bold text-slate-900 leading-tight group-hover:text-emerald-700 transition-colors">NutriCalc Pro</h1>
                <p className="text-[11px] font-medium text-stone-400 uppercase tracking-widest leading-none mt-1">V 2.0 PREMIUM</p>
              </div>
            </div>
          </div>

          <nav className="flex-1 px-4 space-y-1 overflow-y-auto">
            {navItems.filter(item => {
              if (item.id === 'foods' && globalUserSettings.hideFoodsModuleForUsers && !isAdmin) {
                return false;
              }
              const moduleKey = item.id === 'builder' ? 'recipes' : item.id === 'label-check' ? 'labelCheck' : item.id as keyof UserPermissions;
              return hasPermission(moduleKey);
            }).map(item => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-4 px-6 py-4 rounded-xl transition-all group ${
                  activeTab === item.id 
                    ? 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-sm font-semibold' 
                    : 'text-slate-600 hover:bg-stone-50 hover:text-stone-600 font-medium'
                }`}
              >
                <item.icon className={`w-5 h-5 transition-colors ${activeTab === item.id ? 'text-white' : 'text-slate-400 group-hover:text-stone-400'}`} />
                <span className="text-[14px]">{item.label}</span>
              </button>
            ))}


          </nav>

          {/* Quick Label Button - hidden if disabled globally by Admin */}
          {!globalUserSettings.hideQuickLabel && (
            <div className="px-4 pb-4">
              <button
                onClick={() => setActiveTab('quick-label')}
                className={`w-full flex items-center gap-4 px-6 py-4 rounded-xl transition-all group border ${
                  activeTab === 'quick-label' 
                    ? 'bg-amber-50 text-amber-700 border-amber-200 shadow-sm font-semibold' 
                    : 'text-slate-600 hover:bg-stone-50 hover:text-stone-600 font-medium border-transparent'
                }`}
              >
                <Sparkles className={`w-5 h-5 transition-colors ${activeTab === 'quick-label' ? 'text-amber-600' : 'text-slate-400 group-hover:text-stone-400'}`} />
                <span className="text-[14px]">תווית מהירה</span>
              </button>
            </div>
          )}

          <div className="p-6 border-t border-stone-100 text-center text-[11px] font-bold text-stone-400">
            <span>NutriCalc Pro © {new Date().getFullYear()}</span>
          </div>
        </div>
      </aside>

      {/* Floating Restore Sidebar Tab for Desktop */}
      {isSidebarCollapsed && (
        <button
          onClick={() => setIsSidebarCollapsed(false)}
          className="hidden sm:flex fixed right-0 top-1/2 -translate-y-1/2 z-[80] bg-white hover:bg-stone-50 border border-stone-200 border-r-0 rounded-l-2xl p-3 shadow-lg text-stone-500 hover:text-blue-600 transition-all cursor-pointer items-center justify-center"
          title="פתח סרגל"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-full overflow-hidden relative">
        {globalUserSettings.systemNoticeBanner && (
          <div className="bg-amber-500 text-stone-950 px-6 py-2 text-xs font-black flex items-center justify-between shadow-sm z-40 border-b border-amber-600 shrink-0">
            <div className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 shrink-0 text-amber-950" />
              <span>{globalUserSettings.systemNoticeBanner}</span>
            </div>
            <span className="text-[10px] bg-amber-600/30 px-2 py-0.5 rounded font-bold">הודעת מערכת גורפת</span>
          </div>
        )}
        <AnimatePresence>
          {quotaError && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="bg-amber-50 border-b border-amber-200 p-4 md:p-6 z-50 shrink-0 text-slate-800"
            >
              <div className="max-w-6xl mx-auto flex flex-col md:flex-row gap-4 items-start justify-between">
                <div className="flex gap-3 leading-relaxed">
                  <div className="p-2 bg-amber-100 text-amber-600 rounded-xl mt-0.5">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-amber-900 text-[15px] mb-1">
                      שדרגת לתוכנית Blaze אך המכסה של גוגל עדיין מוגבלת? הנה הסיבה והפתרון:
                    </h4>
                    <p className="text-[13px] text-amber-800 font-medium mb-3">
                      מכיוון שהמכסה החינמית נגמרה, רק רשימת הרכיבים (370 פריטים) הספיקה להיטען ראשונה. שאר הנתונים (קטגוריות, מגבלות, מתכונים ועוד) נחסמו על ידי גוגל ויעלו ברגע שתשחרר את המגבלה.
                    </p>
                    <div className="bg-white/70 border border-amber-200/50 rounded-xl p-3 text-[12px] space-y-1.5 font-medium text-amber-900/90 shadow-sm">
                      <div className="flex gap-1.5 items-center">
                        <span className="w-1.5 h-1.5 bg-amber-500 rounded-full" />
                        <span>לוקח לגוגל מספר דקות עד מספר שעות לסנכרן רשתית את עדכון החשבון לתוכנית ה-Blaze.</span>
                      </div>
                      <div className="flex gap-1.5 items-center">
                        <span className="w-1.5 h-1.5 bg-amber-500 rounded-full" />
                        <span><strong>שים לב!</strong> אם מוגדר ב-Google Cloud Console תקציב יומי (Spending Cap) בגובה $0 או נמוך, גוגל תמשיך להגביל אותך למכסה החינמית כהגנה מפני חיובים.</span>
                      </div>
                      <div className="flex gap-1.5 items-center">
                        <span className="w-1.5 h-1.5 bg-amber-500 rounded-full" />
                        <span>יש לגשת ללשונית "Quotas" (מכסות) ב-Google Cloud תחת API של Firestore ולהסיר מגבלות יומיות מותאמות אישית.</span>
                      </div>
                    </div>
                  </div>
                </div>
                
                <div className="flex flex-col sm:flex-row md:flex-col gap-2 w-full md:w-auto shrink-0 justify-end pt-2">
                  <a 
                    href="https://console.firebase.google.com/project/gen-lang-client-0745025405/firestore/databases/ai-studio-02242e0c-ceef-4f67-aea2-cb22e5d3a257/data?openUpgradeDialog=true"
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md shadow-blue-200 transition-all text-center"
                  >
                    פתור מגבלת מכסה ב-Firebase Console ➜
                  </a>
                  <div className="flex gap-2">
                    <button 
                      onClick={handleReconnect}
                      disabled={isRetryingConnection}
                      className="flex-1 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl transition-all disabled:opacity-50"
                    >
                      {isRetryingConnection ? 'בודק חיבור...' : 'נסה להתחבר מחדש'}
                    </button>
                    <button 
                      onClick={() => window.location.reload()}
                      className="flex-1 px-3 py-1.5 bg-white border border-amber-300 text-amber-700 hover:bg-amber-50 font-bold text-xs rounded-xl transition-all"
                    >
                      רענן דף ↺
                    </button>
                  </div>
                </div>
              </div>
              <div className="max-w-6xl mx-auto flex justify-end mt-1">
                <button 
                  onClick={() => setQuotaError(null)} 
                  className="text-[11px] font-bold text-amber-600 hover:text-amber-800 hover:underline flex items-center gap-1"
                >
                  הסתר התראה זו ✕
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Global Top Bar */}
        <header className="sticky top-0 z-40 h-16 bg-white border-b border-slate-200/80 flex items-center justify-between px-6 shrink-0">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setIsMobileMenuOpen(true)}
              className="sm:hidden p-2 text-stone-500 hover:text-emerald-700 hover:bg-stone-50 rounded-xl transition-all"
            >
              <List className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center text-sm font-semibold">
              <span className="text-slate-800 font-black text-base">
                {activeTab === 'quick-label' ? 'תווית מהירה' : (navItems.find(item => item.id === activeTab)?.label || 'לוח בקרה')}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Admin Backup & Restore Quick Action */}
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  if (!isSuperAdmin) {
                    setBackupScopeGroup(currentUserProfile?.group || 'יזמים');
                  }
                  setIsBackupModalOpen(true);
                }}
                className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-xl text-xs font-black transition-all cursor-pointer shadow-2xs"
                title={isSuperAdmin ? 'גיבוי ושחזור רכיבים ומתכונים (ADMIN ראשי - כל הקבוצות)' : `גיבוי ושחזור רכיבים ומתכונים (ADMIN קבוצת ${currentUserProfile?.group || 'יזמים'})`}
              >
                <Database className="w-3.5 h-3.5 text-indigo-600" />
                <span>גיבוי ושחזור (BACKUP)</span>
              </button>
            )}

            {/* User Profile */}
            {user && (
              <div className="relative">
                <button
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  className="flex items-center gap-2.5 p-1 bg-transparent border-none shadow-none hover:bg-stone-50/50 rounded-xl transition-all cursor-pointer focus:outline-none"
                >
                  {user.photoURL ? (
                    <img 
                      src={user.photoURL} 
                      alt={user.displayName || ''} 
                      className="w-8 h-8 rounded-full border border-stone-150 shadow-xs object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center font-black text-sm border border-blue-100 shrink-0">
                      {user.displayName ? user.displayName.trim().charAt(0) : 'א'}
                    </div>
                  )}
                  <div className="text-right flex flex-col justify-center">
                    <div className="flex items-center gap-1.5 justify-end">
                      <p className="text-xs sm:text-sm font-black text-slate-800 leading-none">{currentUserProfile?.displayName || user.displayName || 'משתמש'}</p>
                      <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-black px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-800 border border-indigo-200/80 shadow-2xs leading-none whitespace-nowrap">
                        <Users className="w-3 h-3 text-indigo-600 shrink-0" />
                        <span>קבוצת {(currentUserProfile?.group && groups.some(g => g.name === currentUserProfile.group)) ? currentUserProfile.group : (groups.find(g => g.isDefault)?.name || groups[0]?.name || currentUserProfile?.group || 'יזמים')}</span>
                      </span>
                    </div>
                    <p className="text-[9px] sm:text-[10px] text-stone-400 font-bold mt-1 max-w-[150px] truncate hidden sm:block" dir="ltr">
                      {isInternalUsernameEmail(user.email)
                        ? `@${currentUserProfile?.username || extractUsernameFromEmail(user.email)}`
                        : user.email}
                    </p>
                  </div>
                  <ChevronDown className={`w-3.5 h-3.5 text-stone-400 transition-transform duration-200 ${isUserMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                <AnimatePresence>
                  {isUserMenuOpen && (
                    <>
                      <div 
                        className="fixed inset-0 z-40" 
                        onClick={() => setIsUserMenuOpen(false)} 
                      />
                      <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                        transition={{ duration: 0.15 }}
                        className="absolute left-0 mt-2 w-60 bg-white rounded-xl border border-stone-200 shadow-xl z-50 overflow-hidden py-1"
                      >
                        <div className="px-4 py-2.5 border-b border-stone-100">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-black text-slate-800">{currentUserProfile?.displayName || user.displayName || 'משתמש'}</p>
                            <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-800 border border-indigo-200 whitespace-nowrap">
                              <Users className="w-3 h-3 text-indigo-600 shrink-0" />
                              <span>קבוצת {(currentUserProfile?.group && groups.some(g => g.name === currentUserProfile.group)) ? currentUserProfile.group : (groups.find(g => g.isDefault)?.name || groups[0]?.name || currentUserProfile?.group || 'יזמים')}</span>
                            </span>
                          </div>
                          <p className="text-[10px] text-stone-400 font-medium truncate mt-1" dir="ltr">
                            {isInternalUsernameEmail(user.email)
                              ? `@${currentUserProfile?.username || extractUsernameFromEmail(user.email)}`
                              : user.email}
                          </p>
                        </div>
                        
                        <button
                          onClick={() => {
                            setIsUserMenuOpen(false);
                            handleLogout();
                          }}
                          className="w-full flex items-center gap-2.5 px-4 py-2 text-right text-xs font-bold text-red-650 hover:bg-red-50/40 transition-all cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5 text-red-500" />
                          <span>התנתק מהמערכת</span>
                        </button>
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* Notification Bell */}
            {user && (
              <NotificationBell 
                user={user} 
                isAdmin={isAdmin} 
                isSuperAdmin={isSuperAdmin}
                userGroup={currentUserProfile?.group || 'יזמים'}
                userGroupId={currentUserProfile?.groupId || 'group-entrepreneurs'}
                groups={groups}
                onSwitchTab={(tab) => setActiveTab(tab as any)} 
              />
            )}
          </div>
        </header>

        {/* Collaborative Locked Items Banner - Hidden in label-check tab per user request */}
        {totalLockedByMe > 0 && activeTab !== 'label-check' && (
          <div className="bg-amber-500/10 border-b border-amber-500/20 px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs font-semibold text-amber-950 shrink-0">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-amber-500/20 flex items-center justify-center text-amber-700 shrink-0">
                <Lock className="w-3.5 h-3.5" />
              </div>
              <span>
                יש לך <strong>{totalLockedByMe}</strong> פריטים נעולים לעריכה שלך
                {myLockedRecipes.length > 0 && ` (${myLockedRecipes.length} מתכונים)`}
                {myLockedFoods.length > 0 && ` (${myLockedFoods.length} רכיבים)`}.
                שאר חברי הקבוצה במצב צפייה בלבד עד לשחרור הנעילה.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleUnlockAllMyItems('all')}
                className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-black flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>שחרר את כל הפריטים הנעולים שלי ({totalLockedByMe})</span>
              </button>
            </div>
          </div>
        )}

        <div className={`flex-1 ${activeTab === 'foods' || activeTab === 'recipes' ? 'overflow-hidden flex flex-col' : 'overflow-y-auto'} p-4 sm:p-6 bg-[#F8FAF9]`}>
          {activeTab === 'dashboard' && renderDashboard()}
          {activeTab === 'quick-label' && <QuickLabel userId={user?.uid} allFoods={foods} onAddNewIngredient={(name) => openModal(undefined, name)} onSave={handleSaveRecipe} lastAddedFood={lastAddedFood} onClearLastAddedFood={() => setLastAddedFood(null)} onViewRecipe={handleNavigateToRecipe} />}
          {activeTab === 'help' && (
            <div className="max-w-4xl mx-auto space-y-12 py-10" dir="rtl">
              <div className="text-center space-y-4">
                <div className="w-20 h-20 bg-emerald-100 rounded-3xl flex items-center justify-center text-emerald-600 mx-auto shadow-xl shadow-emerald-50">
                  <Info className="w-10 h-10" />
                </div>
                <h1 className="text-4xl font-black text-stone-900 leading-tight">מרכז העזרה והדרכה</h1>
                <p className="text-lg text-stone-500 font-medium max-w-2xl mx-auto">כאן תוכל למצוא מידע על השימוש במערכת NutriCalc Pro, ניהול מתכונים וחישוב ערכים תזונתיים.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-sm hover:shadow-xl transition-all duration-500 group">
                  <div className="w-12 h-12 bg-blue-50 rounded-2xl flex items-center justify-center text-blue-600 mb-6 group-hover:scale-110 transition-transform">
                    <BookOpen className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl font-black text-stone-900 mb-2">ניהול מתכונים</h3>
                  <p className="text-stone-500 text-sm leading-relaxed">
                    במערכת זו תוכלו לבנות מתכונים מורכבים הכוללים רכיבים ממאגר הנתונים. המערכת מחשבת באופן אוטומטי את הערכים התזונתיים לכל 100 גרם וליחידה.
                  </p>
                </div>

                <div className="bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-sm hover:shadow-xl transition-all duration-500 group">
                  <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600 mb-6 group-hover:scale-110 transition-transform">
                    <Database className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl font-black text-stone-900 mb-2">מאגר רכיבים</h3>
                  <p className="text-stone-500 text-sm leading-relaxed">
                    {hasPermission('foods', 'write') 
                      ? 'ניתן להוסיף רכיבים חדשים למאגר או לייבא נתונים ממאגרים חיצוניים כמו USDA. כל רכיב כולל פירוט מלא של חלבונים, פחמימות, שומנים ואלרגנים.'
                      : 'חפש במאגר רכיבים של ארה"ב וישראל והוסף רכיבים שלך. המידע כולל פירוט מלא של חלבונים, פחמימות, שומנים ואלרגנים.'}
                  </p>
                </div>

                <div className="bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-sm hover:shadow-xl transition-all duration-500 group">
                  <div className="w-12 h-12 bg-amber-50 rounded-2xl flex items-center justify-center text-amber-600 mb-6 group-hover:scale-110 transition-transform">
                    <Scale className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl font-black text-stone-900 mb-2">שינוי משקל בבישול</h3>
                  <p className="text-stone-500 text-sm leading-relaxed">
                    המערכת תומכת בחישוב אובדן נוזלים או ספיגת שמן במהלך הבישול, מה שמשפיע על ריכוז הערכים התזונתיים במוצר הסופי.
                  </p>
                </div>

                <div className="bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-sm hover:shadow-xl transition-all duration-500 group">
                  <div className="w-12 h-12 bg-red-50 rounded-2xl flex items-center justify-center text-red-600 mb-6 group-hover:scale-110 transition-transform">
                    <Settings className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl font-black text-stone-900 mb-2">הגדרות מתקדמות</h3>
                  <p className="text-stone-500 text-sm leading-relaxed">
                    בדף ההגדרות ניתן לנהל הצהרות בריאותיות, אלרגנים, קטגוריות ופרמטרים של תחזוקת המערכת.
                  </p>
                </div>
              </div>

              <div className="bg-stone-900 text-white p-10 rounded-[3rem] shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl -mr-32 -mt-32" />
                <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-8">
                  <div className="space-y-4 text-right">
                    <h3 className="text-2xl font-black italic">צריכים עזרה נוספת?</h3>
                    <p className="text-stone-400 font-medium">צוות התמיכה שלנו זמין עבורכם לכל שאלה או בעיה טכנית.</p>
                  </div>
                  <button className="px-8 py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black transition-all shadow-lg shadow-emerald-900/40">
                    צור קשר עם התמיכה
                  </button>
                </div>
              </div>
            </div>
          )}
          
          {activeTab === 'foods' && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* Success Alert for Deletion */}
            <AnimatePresence>
              {deleteCount !== null && (
                <motion.div
                  initial={{ opacity: 0, y: -20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="mb-4 p-4 bg-red-50 border-2 border-red-100 rounded-2xl flex items-center justify-between shadow-lg shadow-red-100/50 shrink-0"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-red-100 rounded-xl flex items-center justify-center text-red-600">
                      <Trash2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-black text-red-900 leading-tight">הנתונים נמחקו בהצלחה</h3>
                      <p className="text-xs text-red-600 font-bold">נמחקו {deleteCount} מסמכים מהמאגר (רכיבים ומתכונים).</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => setDeleteCount(null)}
                    className="p-2 hover:bg-red-100 rounded-xl transition-colors text-red-400"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Foods Header */}
            <div className="flex items-center justify-between border-b border-stone-150 pb-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <Database className="w-6 h-6 text-emerald-600 shrink-0" />
                <h2 className="text-xl font-bold text-stone-900 font-sans">
                  מאגר רכיבים {isFoodFilterActive ? `(${filteredFoods.length} תוצאות)` : `(${foods.length})`}
                </h2>
              </div>
              
              <div className="flex items-center gap-2">
                {myLockedFoods.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleUnlockAllMyItems('foods')}
                    className="h-8 px-2.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-lg font-bold transition-all text-xs flex items-center gap-1.5 cursor-pointer shadow-2xs"
                    title="שחרר את כל הרכיבים שנעולים לעריכה שלך"
                  >
                    <Unlock className="w-3.5 h-3.5 text-amber-600" />
                    <span>שחרר נעילת רכיבים שלי ({myLockedFoods.length})</span>
                  </button>
                )}
                <div className="flex bg-white p-0.5 rounded-lg border border-slate-200/80">
                  <button
                    onClick={() => setFoodViewMode('grid')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-all font-bold text-xs cursor-pointer ${foodViewMode === 'grid' ? 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs' : 'text-stone-500 hover:text-stone-700'}`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>כרטיסיות</span>
                  </button>
                  <button
                    onClick={() => setFoodViewMode('table')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-all font-bold text-xs cursor-pointer ${foodViewMode === 'table' ? 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs' : 'text-stone-500 hover:text-stone-700'}`}
                  >
                    <List className="w-3.5 h-3.5" />
                    <span>טבלה</span>
                  </button>
                </div>

                {hasPermission('foods', 'write') && (
                  <button
                    type="button"
                    onClick={() => openModal()}
                    className="bg-emerald-700 hover:bg-emerald-800 text-white h-8.5 px-3.5 rounded-lg font-bold transition-all active:scale-95 shadow-sm hover:shadow-md shrink-0 flex items-center gap-1.5 cursor-pointer text-xs"
                  >
                    <Plus className="w-4 h-4" />
                    <span>הוסף רכיב חדש</span>
                  </button>
                )}
              </div>
            </div>

            {/* Controls */}
            <div className="mt-3 flex flex-col gap-3 shrink-0" ref={searchRef}>
              <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 w-full">
                {/* Search Input Container */}
                <div className="relative flex-1 h-10">
                  <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                  <input
                    type="text"
                    placeholder="חפש רכיבים (אנגלית או עברית)..."
                    value={searchTerm}
                    onChange={(e) => {
                      setSearchTerm(e.target.value);
                      setSelectedSearchFoodId(null);
                      setShowSuggestions(false);
                    }}
                    onFocus={() => {
                      setShowSuggestions(false);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        setShowSuggestions(false);
                      }
                    }}
                    className="w-full h-full pr-10 pl-10 bg-white border border-stone-200 rounded-lg focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/5 outline-none transition-all text-sm font-bold text-stone-800"
                    dir="rtl"
                  />
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                    {searchTerm && (
                      <button
                        onClick={() => {
                          setSearchTerm('');
                          setSelectedSearchFoodId(null);
                          setShowSuggestions(false);
                        }}
                        className="p-1 text-stone-400 hover:text-stone-600 hover:bg-stone-100 rounded-md transition-all cursor-pointer"
                        title="נקה חיפוש"
                      >
                        <Plus className="w-3.5 h-3.5 rotate-45" />
                      </button>
                    )}
                    {isTranslating && <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-500" />}
                  </div>
                </div>

                {/* Source Filter */}
                <div className="relative w-full md:w-44 h-10">
                  <Database className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-stone-400 pointer-events-none" />
                  <select
                    value={sourceFilter}
                    onChange={(e) => {
                      setSourceFilter(e.target.value);
                      setSelectedSearchFoodId(null);
                    }}
                    className="w-full h-full pr-9 pl-8 bg-white border border-stone-200 rounded-lg appearance-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/5 outline-none transition-all cursor-pointer font-bold text-xs text-stone-700"
                  >
                    <option value="all">כל המקורות</option>
                    <option value="USDA">מאגר USDA (בינלאומי)</option>
                    <option value="ISR">מאגר ISR (ישראלי)</option>
                    <option value="USER">רכיבים שהוספתי</option>
                    {availableCustomSources.map((src) => (
                      <option key={`food-src-opt-${src}`} value={src}>
                        מקור: {src}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-stone-400 pointer-events-none" />
                </div>

                {/* Group Filter (Super Admin Only; Group Admin sees their locked group badge) */}
                {isSuperAdmin ? (
                  <div className="relative w-full md:w-44 h-10">
                    <Users className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-stone-400 pointer-events-none" />
                    <select
                      value={foodGroupFilter}
                      onChange={(e) => {
                        setFoodGroupFilter(e.target.value);
                        setSelectedSearchFoodId(null);
                      }}
                      className="w-full h-full pr-9 pl-8 bg-white border border-stone-200 rounded-lg appearance-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/5 outline-none transition-all cursor-pointer font-bold text-xs text-stone-700"
                    >
                      <option value="all">כל הקבוצות</option>
                      {groups.map((g, gIdx) => (
                        <option key={`food-grp-opt-${g.id || 'grp'}-${gIdx}`} value={g.name}>קבוצת {g.name}</option>
                      ))}
                    </select>
                    <ChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-stone-400 pointer-events-none" />
                  </div>
                ) : isGroupAdmin ? (
                  <div className="h-10 px-3 bg-indigo-50 border border-indigo-200 text-indigo-800 rounded-lg flex items-center gap-1.5 text-xs font-black shrink-0" title="הנך מוגדר כמנהל קבוצה זו בלבד">
                    <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                    <span>ADMIN קבוצת {currentUserProfile?.group || 'יזמים'}</span>
                  </div>
                ) : null}

                {/* Reset Filters Button */}
                <button
                  type="button"
                  onClick={handleResetFoodFilters}
                  disabled={!hasCustomFoodFilter && foodSortConfig.key === 'nameHe' && foodSortConfig.direction === 'asc'}
                  className={`h-10 px-3.5 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 shrink-0 border transition-all ${
                    hasCustomFoodFilter || foodSortConfig.key !== 'nameHe' || foodSortConfig.direction !== 'asc'
                      ? 'bg-red-50 hover:bg-red-100 text-red-700 border-red-200 cursor-pointer shadow-2xs active:scale-95'
                      : 'bg-stone-50 text-stone-400 border-stone-200 cursor-not-allowed opacity-70'
                  }`}
                  title="איפוס פילטור ומיון במאגר רכיבים"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>איפוס פילטור</span>
                </button>
              </div>

              {/* Suggestions Popup */}
              {showSuggestions && searchTerm.trim() !== '' && (
                <div className="relative w-full">
                  <div className="absolute z-50 left-0 right-0 mt-1 bg-white border border-stone-150 rounded-lg shadow-[0_10px_30px_rgba(0,0,0,0.1)] overflow-hidden flex flex-col" dir="rtl">
                    {/* Header showing match count */}
                    <div className="px-4 py-2 bg-stone-50 border-b border-stone-100 flex items-center justify-between gap-3">
                      <span className="text-xs font-bold text-stone-600">
                        תוצאות חיפוש עבור "{searchTerm}" ({suggestionFoods.length} נמצאו):
                      </span>
                      {hasPermission('foods', 'write') && (
                        <button
                          onClick={() => {
                            openModal(undefined, searchTerm);
                            setShowSuggestions(false);
                          }}
                          className="text-xs font-bold text-[#2563EB] hover:text-blue-700 hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          צור רכיב חדש
                        </button>
                      )}
                    </div>

                    {/* Scrollable list with dynamic height */}
                    <div 
                      style={{ maxHeight: `${foodSearchMaxHeight}px` }}
                      className="overflow-y-auto divide-y divide-stone-50 transition-[max-height] duration-150"
                    >
                      {suggestionFoods.length > 0 ? (
                        suggestionFoods.map((food) => {
                          const hasWritePerm = hasPermission('foods', 'write');
                          return (
                            <div
                              key={food.id}
                              onClick={() => {
                                setSelectedSearchFoodId(food.id);
                                setSearchTerm(food.nameHe || food.nameEn || '');
                                setShowSuggestions(false);
                              }}
                              className="px-4 py-3 hover:bg-emerald-50/40 transition-colors flex items-center justify-between gap-4 cursor-pointer group"
                            >
                              <div className="flex-1 min-w-0 text-right">
                                <h4 className="text-xs font-bold text-stone-900 leading-tight group-hover:text-[#2563EB] transition-colors">
                                  {food.nameHe || food.nameEn}
                                </h4>
                                {food.nameEn && food.nameEn !== food.nameHe && (
                                  <p className="text-[10px] text-stone-400 font-medium italic mt-0.5 leading-none">
                                    {food.nameEn}
                                  </p>
                                )}
                                <div className="flex flex-wrap items-center gap-1 mt-1.5">
                                  <span className={`px-1.5 py-0.5 text-[8px] font-bold rounded border leading-none ${
                                    food.source === 'USER'
                                      ? 'bg-purple-50 text-purple-700 border-purple-100'
                                      : food.source === 'ISR'
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                                        : food.source === 'USDA'
                                          ? 'bg-blue-50 text-blue-700 border-blue-100'
                                          : 'bg-indigo-50 text-indigo-700 border-indigo-100'
                                  }`}>
                                    {food.source === 'USER' ? 'רכיב שלי' : food.source === 'ISR' ? 'מאגר ישראלי' : food.source === 'USDA' ? 'USDA' : food.source}
                                  </span>

                                  {food.category && (
                                    <span className="px-1.5 py-0.5 bg-stone-100 text-stone-500 border border-stone-200 text-[8px] font-bold rounded leading-none">
                                      {getCategoryHebrew(food.category)}
                                    </span>
                                  )}

                                  <span className="px-1.5 py-0.5 bg-amber-50 text-amber-700 border border-amber-100 text-[8px] font-bold rounded leading-none">
                                    {Math.round(food.nutrientsSummary?.energy_kcal || 0)} קק״ל
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                {(() => {
                                  const recipeUsages = foodRecipesMap.get(food.id) || [];
                                  const recipeCount = recipeUsages.length;
                                  return (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setFoodRecipesModalFood(food);
                                        setFoodRecipesSearchTerm('');
                                        setShowSuggestions(false);
                                      }}
                                      title={
                                        recipeCount > 0
                                          ? `קיים ב-${recipeCount} מתכונים — לחץ לצפייה ומעבר למתכון`
                                          : 'לא משויך למתכונים (לחץ לבדיקה)'
                                      }
                                      className={`p-1.5 rounded border transition-colors cursor-pointer flex items-center gap-1 text-[10px] font-bold ${
                                        recipeCount > 0
                                          ? 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100'
                                          : 'bg-white hover:bg-stone-100 text-stone-400 hover:text-stone-600 border-stone-200'
                                      }`}
                                    >
                                      <ChefHat className="w-3.5 h-3.5" />
                                      {recipeCount > 0 && <span className="tabular-nums">{recipeCount}</span>}
                                    </button>
                                  );
                                })()}
                                {hasWritePerm && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openModal(food);
                                      setShowSuggestions(false);
                                    }}
                                    title="ערוך רכיב"
                                    className="p-1.5 hover:bg-stone-100 rounded text-stone-400 hover:text-[#2563EB] transition-colors cursor-pointer"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <span className="text-[10px] font-bold text-stone-400 group-hover:text-[#2563EB] transition-colors pl-1">
                                  הצג רכיב
                                </span>
                                <ChevronLeft className="w-3.5 h-3.5 text-stone-300 group-hover:text-[#2563EB] group-hover:translate-x-[-2px] transition-all" />
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <div className="p-6 text-center text-stone-400">
                          <p className="text-xs font-bold">לא נמצאו רכיבים תואמים לחיפוש שלך.</p>
                        </div>
                      )}

                      {hasPermission('foods', 'write') && (
                        <div
                          onClick={() => {
                            openModal(undefined, searchTerm);
                            setShowSuggestions(false);
                          }}
                          className="px-4 py-3 bg-blue-50/40 hover:bg-blue-50 transition-colors flex items-center justify-between gap-3 cursor-pointer border-t border-blue-100/30"
                        >
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600 shrink-0 shadow-3xs">
                              <Plus className="w-4 h-4 font-bold" />
                            </div>
                            <div className="text-right">
                              <p className="text-xs font-bold text-blue-900 leading-none">לא מצאת את הרכיב?</p>
                              <p className="text-[10px] text-blue-700 font-medium mt-1 leading-none">
                                לחץ כאן כדי ליצור רכיב חדש בשם: <span className="underline font-bold">"{searchTerm}"</span>
                              </p>
                            </div>
                          </div>
                          <ChevronLeft className="w-3.5 h-3.5 text-blue-400" />
                        </div>
                      )}
                    </div>

                    {/* Bottom Resize Drag Bar - משיכה בלבד של המשתמש מעלה ומטה */}
                    <div 
                      onMouseDown={handleStartResizeFoodSearch}
                      onTouchStart={handleStartResizeFoodSearch}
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
              )}
            </div>

            {/* Sub-Header Actions */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-t border-stone-100 pt-2.5 mt-3 mb-3 shrink-0">
              <div className="text-xs font-bold text-stone-500 flex items-center gap-2 flex-wrap">
                {isFoodFilterActive ? (
                  <>
                    <span className="flex items-center gap-1.5 flex-wrap">
                      <span>
                        נמצאו <span className="font-black text-stone-900">{filteredFoods.length}</span> רכיבים בסינון
                      </span>
                      {filteredFoods.length > visibleFoodCount && (
                        <span className="text-stone-400 font-medium"> (מציג {displayedFoods.length} ראשונים)</span>
                      )}
                      <span>מתוך <span className="font-black text-stone-900">{foods.length}</span> במאגר</span>
                    </span>

                    {/* Active filter badges */}
                    <div className="flex items-center gap-1.5 flex-wrap mr-1">
                      {sourceFilter !== 'all' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-blue-50 text-blue-700 border border-blue-200 flex items-center gap-1">
                          <Database className="w-2.5 h-2.5" />
                          <span>מקור: {sourceFilter === 'USER' ? 'רכיבים שהוספתי' : sourceFilter === 'ISR' ? 'מאגר ישראלי' : sourceFilter === 'USDA' ? 'USDA' : sourceFilter}</span>
                        </span>
                      )}
                      {(searchTerm || debouncedSearchTerm).trim() && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                          <Search className="w-2.5 h-2.5" />
                          <span>חיפוש: "{(searchTerm || debouncedSearchTerm).trim()}"</span>
                        </span>
                      )}
                      {selectedCategory !== 'הכל' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-stone-100 text-stone-700 border border-stone-200">
                          קטגוריה: {selectedCategory}
                        </span>
                      )}
                      {isSuperAdmin && foodGroupFilter !== 'all' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-purple-50 text-purple-700 border border-purple-200 flex items-center gap-1">
                          <Users className="w-2.5 h-2.5" />
                          <span>קבוצה: {foodGroupFilter}</span>
                        </span>
                      )}
                    </div>

                    {hasCustomFoodFilter && (
                      <button
                        type="button"
                        onClick={handleResetFoodFilters}
                        className="px-2 py-0.5 bg-stone-100 hover:bg-red-50 text-stone-600 hover:text-red-700 rounded text-[11px] font-extrabold flex items-center gap-1 cursor-pointer transition-colors border border-stone-200"
                      >
                        <X className="w-3 h-3" />
                        <span>איפוס פילטור</span>
                      </button>
                    )}
                  </>
                ) : (
                  <span>סנן לפי חיפוש או מקור להצגת כרטיסיות רכיבים (<span className="font-bold text-stone-900">{foods.length}</span> רכיבים קיימים במאגר)</span>
                )}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {/* Dedicated bulk select for deletion button based on current filter */}
                {isFoodFilterActive && filteredFoods.length > 0 && hasPermission('foods', 'write') && (
                  <button
                    type="button"
                    onClick={handleToggleSelectAllFiltered}
                    className={`px-3 py-1.5 rounded-xl font-black text-xs flex items-center gap-2 transition-all cursor-pointer border shadow-2xs select-none active:scale-95 ${
                      areAllFilteredSelected
                        ? 'bg-amber-100 text-amber-950 border-amber-300 hover:bg-amber-200'
                        : 'bg-white text-stone-800 border-stone-200 hover:border-red-400 hover:bg-red-50/60 hover:text-red-700'
                    }`}
                    title={areAllFilteredSelected ? 'בטל את הסימון של כל הרכיבים המסוננים' : `סמן את כל ${filteredFoods.length} הרכיבים בסינון למחיקה`}
                  >
                    {areAllFilteredSelected ? (
                      <CheckSquare className="w-4 h-4 text-amber-800 shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-stone-400 shrink-0" />
                    )}
                    <span>
                      {areAllFilteredSelected
                        ? `בטל סימון גורף (${filteredFoods.length} מסומנים)`
                        : `סמן גורף למחיקה על פי סינון (${filteredFoods.length} רכיבים)`}
                    </span>
                  </button>
                )}

                {/* Conditional bulk actions (only visible when selectedFoodIds.length > 0) */}
                {selectedFoodIds.length > 0 && (
                  <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 p-1.5 px-3 rounded-xl animate-fadeIn shadow-2xs">
                    <span className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
                      <span>סומנו:</span>
                      <strong className="font-mono text-sm text-indigo-700">{selectedFoodIds.length}</strong>
                      {selectedFilteredCount > 0 && selectedFilteredCount !== selectedFoodIds.length && (
                        <span className="text-[10px] font-bold text-slate-600">({selectedFilteredCount} בסינון)</span>
                      )}
                    </span>
                    {hasPermission('foods', 'write') && (
                      <button
                        type="button"
                        onClick={handleBulkDeleteSelectedFoods}
                        disabled={isBulkDeleting}
                        className="flex items-center gap-1.5 bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg font-black text-xs transition-all shadow-xs cursor-pointer active:scale-95 disabled:opacity-50"
                        title="מחק לצמיתות את כל הרכיבים המסומנים"
                      >
                        {isBulkDeleting ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>מוחק...</span>
                          </>
                        ) : (
                          <>
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>מחיקה גורפת ({selectedFoodIds.length})</span>
                          </>
                        )}
                      </button>
                    )}
                    {hasPermission('foods', 'write') && (
                      <button
                        type="button"
                        onClick={handleDeduplicateFoods}
                        disabled={isDeduplicating}
                        className="flex items-center gap-1 bg-amber-500 hover:bg-amber-600 text-white px-2.5 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer"
                        title="מיזוג כפילויות רכיבים"
                      >
                        {isDeduplicating ? 'ממזג...' : 'מיזוג כפילויות'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setSelectedFoodIds([])}
                      className="text-xs font-bold text-stone-500 hover:text-stone-800 hover:underline px-1 cursor-pointer"
                    >
                      ביטול
                    </button>
                  </div>
                )}

                {/* Import split-button (Admin only) */}
                {isAdmin && (
                  <div className="relative inline-block text-right">
                    <div className="flex items-center rounded-lg border border-stone-200 overflow-hidden shadow-3xs bg-white">
                      <button
                        onClick={() => setImportSource('USDA')}
                        className="h-8 px-3 bg-stone-50 hover:bg-stone-100 text-stone-700 text-xs font-bold transition-all flex items-center gap-1.5 border-l border-stone-200 cursor-pointer"
                      >
                        <Database className="w-3.5 h-3.5 text-stone-500" />
                        <span>ייבוא רכיבים</span>
                      </button>
                      <button
                        onClick={() => setIsImportDropdownOpen(!isImportDropdownOpen)}
                        className="h-8 px-1.5 bg-stone-50 hover:bg-stone-100 text-stone-700 transition-colors flex items-center justify-center cursor-pointer"
                      >
                        <ChevronDown className="w-3.5 h-3.5 text-stone-500" />
                      </button>
                    </div>

                    {isImportDropdownOpen && (
                      <>
                        <div className="fixed inset-0 z-30" onClick={() => setIsImportDropdownOpen(false)} />
                        <div className="absolute left-0 mt-1.5 w-48 bg-white border border-stone-150 rounded-lg shadow-lg z-40 py-1 text-right">
                          <button
                            onClick={() => {
                              setImportSource('USDA');
                              setIsImportDropdownOpen(false);
                            }}
                            className="w-full text-right px-3 py-2 hover:bg-stone-50 text-xs font-bold text-stone-700 flex items-center gap-2 cursor-pointer"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                            ייבוא USDA (בינלאומי)
                          </button>
                          <button
                            onClick={() => {
                              setImportSource('ISR');
                              setIsImportDropdownOpen(false);
                            }}
                            className="w-full text-right px-3 py-2 hover:bg-stone-50 text-xs font-bold text-stone-700 flex items-center gap-2 cursor-pointer"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            ייבוא ישראלי (ISR)
                          </button>
                          {isAdmin && (
                            <button
                              onClick={() => {
                                setIsXmlImportOpen(true);
                                setXmlError(null);
                                setXmlSuccess(null);
                                setIsImportDropdownOpen(false);
                              }}
                              className="w-full text-right px-3 py-2 hover:bg-purple-50 text-xs font-bold text-purple-800 flex items-center gap-2 cursor-pointer border-t border-stone-100"
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-purple-600" />
                              ייבוא רכיבים מ-XML
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            {isLoading ? (
              <div className="flex justify-center py-20">
                <div className="flex flex-col items-center gap-4">
                  <Loader2 className="w-10 h-10 animate-spin text-emerald-600" />
                  <p className="text-stone-500 font-medium">טוען נתונים...</p>
                </div>
              </div>
            ) : !isFoodFilterActive ? (
              <div className="text-center py-16 px-6 bg-white rounded-3xl border border-stone-200 shadow-xs max-w-3xl mx-auto my-4" dir="rtl">
                <div className="w-16 h-16 bg-emerald-50 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-emerald-100 text-emerald-600 shadow-2xs">
                  <Filter className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-black text-stone-900 mb-2 font-sans">
                  סנן או חפש כדי להציג את כרטיסיות הרכיבים
                </h3>
                <p className="text-sm text-stone-500 font-medium max-w-md mx-auto">
                  הקלד מילת חיפוש בשדה החיפוש למעלה כדי לאתר רכיבים במאגר
                </p>
              </div>
            ) : filteredFoods.length > 0 ? (
              <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
                {isTranslating && (
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="absolute -top-10 right-0 flex items-center gap-2 text-emerald-600 text-xs font-bold"
                  >
                    <Loader2 className="w-3 h-3 animate-spin" />
                    מעדכן תוצאות עם תרגום מקצועי...
                  </motion.div>
                )}

                {selectedSearchFoodId && (
                  <div className="mb-3 p-3 bg-emerald-50/80 border border-emerald-200/90 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-950 shadow-xs shrink-0" dir="rtl">
                    <div className="flex items-center gap-2.5">
                      <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                      <span className="font-medium">
                        מציג רכיב נבחר:{" "}
                        <strong className="font-extrabold text-emerald-900 text-sm">
                          {foods.find(f => f.id === selectedSearchFoodId)?.nameHe || foods.find(f => f.id === selectedSearchFoodId)?.nameEn || 'רכיב נבחר'}
                        </strong>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSearchFoodId(null);
                      }}
                      className="px-3 py-1.5 bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-xl transition-all font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-2xs active:scale-95"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>הצג את כל תוצאות החיפוש</span>
                    </button>
                  </div>
                )}

                {foodViewMode === 'grid' ? (
                  <div className="flex-1 min-h-0 overflow-y-auto no-right-scrollbar pb-2">
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
                    <AnimatePresence mode="popLayout">
                      {displayedFoods.map((food, fIdx) => (
                      <motion.div
                        layout
                        key={`food-card-${food.id || 'food'}-${fIdx}`}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ duration: 0.2 }}
                        whileHover={{ y: -4, transition: { duration: 0.1 } }}
                        className={`bg-white rounded-2xl border p-4 shadow-sm hover:shadow-xl transition-all group cursor-pointer relative overflow-hidden flex flex-col h-full ${
                          food.isLocked
                            ? food.lockedByUid === user?.uid
                              ? 'border-amber-300 ring-1 ring-amber-200'
                              : 'border-rose-300 ring-1 ring-rose-200 bg-rose-50/20'
                            : 'border-stone-100'
                        }`}
                        onClick={() => openModal(food)}
                      >
                      <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-2xl -mr-12 -mt-12 group-hover:bg-emerald-500/10 transition-colors" />
                      
                      <div className="relative z-10">
                        <div className="flex justify-between items-start mb-3">
                          <div className="flex flex-wrap gap-1 items-center">
                            <input
                              type="checkbox"
                              checked={selectedFoodIds.includes(food.id)}
                              onChange={() => toggleSelectFood(food.id)}
                              onClick={(e) => e.stopPropagation()}
                              className="w-3.5 h-3.5 rounded border-stone-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer mr-0.5 ml-1.5 shrink-0"
                            />
                            <span className="px-2 py-1 bg-stone-100 text-stone-500 text-[9px] font-black rounded-full uppercase leading-tight border border-stone-200/50">
                              {getCategoryHebrew(food.category)}
                            </span>
                            <span className={`px-2 py-1 ${
                              food.dataType === 'recipe' || food.dataType === 'Composite' || food.source === 'recipe'
                                ? 'bg-amber-50 text-amber-600 border-amber-100' 
                                : food.source === 'USER'
                                  ? 'bg-purple-50 text-purple-600 border-purple-100'
                                  : food.source === 'ISR' 
                                    ? 'bg-emerald-50 text-emerald-600 border-emerald-100' 
                                    : food.source === 'USDA'
                                      ? 'bg-blue-50 text-blue-600 border-blue-100'
                                      : 'bg-indigo-50 text-indigo-600 border-indigo-100'
                            } text-[9px] font-black rounded-full border uppercase leading-tight`}>
                              {food.dataType === 'recipe' || food.dataType === 'Composite' || food.source === 'recipe'
                                ? 'מתכון' 
                                : food.source === 'USER' 
                                  ? 'רכיב שלי' 
                                  : food.source === 'ISR'
                                    ? 'מאגר ישראלי'
                                    : food.source === 'USDA'
                                      ? 'USDA'
                                      : food.source}
                            </span>
                            {(food.dataType === 'XML Import' || String(food.id || '').startsWith('xml-') || (food.source && food.source !== 'USDA' && food.source !== 'ISR' && food.source !== 'USER' && food.source !== 'recipe')) && (food.sourceRecordId || food.id) && (
                              <span className="px-2 py-1 bg-indigo-50 text-indigo-700 border border-indigo-100 text-[9px] font-mono font-black rounded-full uppercase leading-tight">
                                SYS ID: {food.sourceRecordId || food.id}
                              </span>
                            )}
                            {(() => {
                              const foodUser = getFoodUserDisplay(food);
                              if (foodUser.displayName !== 'מערכת (גלובלי)') {
                                return (
                                  <span className="px-2 py-1 bg-violet-50 text-violet-700 border border-violet-100 text-[9px] font-black rounded-full uppercase leading-tight flex items-center gap-1">
                                    <UserIcon className="w-2.5 h-2.5 shrink-0" />
                                    ע״י: {food.creatorName || foodUser.displayName}
                                  </span>
                                );
                              }
                              return null;
                            })()}
                            {food.isLocked && (
                              <span className={`px-2.5 py-1 text-[9.5px] font-black rounded-full border flex items-center gap-1 shadow-3xs ${
                                food.lockedByUid === user?.uid 
                                  ? 'bg-amber-50 text-amber-900 border-amber-300' 
                                  : 'bg-rose-100 text-rose-900 border-rose-300 font-bold'
                              }`}>
                                <Lock className={`w-3 h-3 shrink-0 ${food.lockedByUid === user?.uid ? 'text-amber-700' : 'text-rose-700'}`} />
                                <span>{food.lockedByUid === user?.uid ? 'נעול על ידך' : `נעול ע״י ${food.lockedByName || food.lockedByEmail || 'משתמש אחר'}`}</span>
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {(() => {
                              const isCompared = comparedFoods.some(f => f.id === food.id);
                              const recipeUsages = foodRecipesMap.get(food.id) || [];
                              const recipeCount = recipeUsages.length;
                              return (
                                <>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setFoodRecipesModalFood(food);
                                      setFoodRecipesSearchTerm('');
                                    }}
                                    className={`px-1.5 py-1.5 rounded-lg transition-all shadow-3xs border cursor-pointer flex items-center gap-1 ${
                                      recipeCount > 0
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100 font-bold'
                                        : 'text-stone-400 hover:text-stone-600 hover:bg-stone-100 bg-white border-stone-200'
                                    }`}
                                    title={
                                      recipeCount > 0
                                        ? `קיים ב-${recipeCount} מתכונים: ${recipeUsages.slice(0, 4).map(u => u.recipe.name).join(', ')}${recipeCount > 4 ? '...' : ''} (לחץ לצפייה ומעבר למתכון)`
                                        : 'לא משויך למתכונים (לחץ לבדיקה)'
                                    }
                                  >
                                    <ChefHat className="w-3.5 h-3.5 shrink-0" />
                                    {recipeCount > 0 && (
                                      <span className="text-[10px] leading-none tabular-nums font-bold">{recipeCount}</span>
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleCompareFood(food);
                                    }}
                                    className={`p-1.5 rounded-lg transition-all shadow-3xs border cursor-pointer ${
                                      isCompared
                                        ? 'bg-[#002f5c] text-white border-[#002f5c]'
                                        : 'text-stone-500 hover:text-[#002f5c] hover:bg-indigo-50 bg-white border-stone-200 hover:border-indigo-200'
                                    }`}
                                    title={isCompared ? 'הרכיב נמצא בחלון ההשוואה (לחץ להסרה)' : 'סמן רכיב להשוואה'}
                                  >
                                    <Scale className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              );
                            })()}
                            {hasPermission('foods', 'write') && (
                              <button 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleLock('food', food);
                                }}
                                disabled={food.isLocked && food.lockedByUid !== user?.uid && !isAdmin && food.userId !== user?.uid}
                                className={`p-1.5 rounded-lg transition-all shadow-3xs border cursor-pointer ${
                                  food.isLocked
                                    ? food.lockedByUid === user?.uid
                                      ? 'text-amber-700 bg-amber-50 border-amber-300 hover:bg-amber-100'
                                      : (isAdmin || food.userId === user?.uid)
                                        ? 'text-rose-700 bg-rose-50 border-rose-300 hover:bg-rose-100'
                                        : 'text-rose-400 bg-rose-50 border-rose-200 cursor-not-allowed opacity-80'
                                    : 'text-stone-500 hover:text-amber-600 hover:bg-amber-50 bg-white border-stone-200 hover:border-amber-200'
                                }`}
                                title={
                                  food.isLocked
                                    ? food.lockedByUid === user?.uid
                                      ? 'נעול על ידך - לחץ לשחרור נעילה'
                                      : (isAdmin || food.userId === user?.uid)
                                        ? `נעול לעריכה ע״י ${food.lockedByName || food.lockedByEmail || 'משתמש'}. לחץ לשחרור נעילה`
                                        : `נעול לעריכה ע״י ${food.lockedByName || food.lockedByEmail || 'משתמש'}`
                                    : 'נעל רכיב לעריכה בלעדית שלך'
                                }
                              >
                                {food.isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                              </button>
                            )}
                            {hasPermission('foods', 'write') && (isAdmin || food.userId === user?.uid || isSameUserGroup(food.group, (food as any).groupId, food.userId, (food as any).creatorEmail) || food.source === 'USER') && (
                              <button 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (food.isLocked && food.lockedByUid !== user?.uid && !isAdmin) return;
                                  handleDelete(food);
                                }}
                                disabled={food.isLocked && food.lockedByUid !== user?.uid && !isAdmin}
                                className={`p-1.5 rounded-lg transition-all shadow-3xs border cursor-pointer ${
                                  food.isLocked && food.lockedByUid !== user?.uid && !isAdmin
                                    ? 'text-stone-300 bg-stone-50 border-stone-100 cursor-not-allowed opacity-50'
                                    : 'text-stone-500 hover:text-red-600 hover:bg-red-50 bg-white border-stone-200 hover:border-red-200'
                                }`}
                                title={
                                  food.isLocked && food.lockedByUid !== user?.uid && !isAdmin
                                    ? `רכיב זה נעול לעריכה ע״י ${food.lockedByName || 'משתמש אחר'}`
                                    : 'מחק רכיב'
                                }
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="space-y-1 mb-4">
                          <h3 className="text-sm md:text-base font-black text-stone-900 leading-tight group-hover:text-emerald-600 transition-colors">
                            {food.nameHe || food.nameEn}
                          </h3>
                          {(() => {
                            const foodUser = getFoodUserDisplay(food);
                            if (foodUser.displayName !== 'מערכת (גלובלי)') {
                              return (
                                <div className="flex items-center gap-1.5 mt-1 mb-1.5 px-2 py-0.5 bg-stone-50 border border-stone-100 rounded-lg w-fit">
                                  <UserIcon className="w-2.5 h-2.5 text-stone-400 shrink-0" />
                                  <div className="flex flex-col text-right leading-none font-sans">
                                    <span className="text-[9px] font-bold text-stone-700">{foodUser.displayName}</span>
                                  </div>
                                </div>
                              );
                            }
                            return null;
                          })()}
                          {food.descriptionHe && (
                            <p className="text-sm text-stone-600 font-bold leading-snug line-clamp-2">{food.descriptionHe}</p>
                          )}
                          {food.nameEn && food.nameEn !== food.nameHe && (
                            <p className="text-xs text-stone-400 font-medium italic tracking-wide">{food.nameEn}</p>
                          )}
                          {food.brand && (
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 text-emerald-700 rounded-md text-[10px] font-black uppercase leading-tight border border-emerald-100">
                              <Info className="w-2.5 h-2.5" />
                              {food.brand}
                            </div>
                          )}

                          {/* Card Allergens */}
                          {((food.containsAllergens && food.containsAllergens.length > 0) || 
                            (food.mayContainAllergens && food.mayContainAllergens.length > 0)) && (
                            <div className="flex flex-col gap-1 mt-2.5">
                              {food.containsAllergens && food.containsAllergens.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1">
                                  <span className="text-[10px] font-black text-red-700 shrink-0">מכיל:</span>
                                  {food.containsAllergens.map((id, i) => (
                                    <span key={`card-contains-${id}-${i}`} className="px-2 py-0.5 bg-red-50 text-red-700 border border-red-100 rounded-md text-[9px] font-black leading-tight max-w-full truncate">
                                      {getAllergenDisplayNameHe(id, allergens)}
                                    </span>
                                  ))}
                                </div>
                              )}
                              {food.mayContainAllergens && food.mayContainAllergens.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1">
                                  <span className="text-[10px] font-black text-amber-700 shrink-0">עלול להכיל:</span>
                                  {food.mayContainAllergens.map((id, i) => (
                                    <span key={`card-may-${id}-${i}`} className="px-2 py-0.5 bg-amber-50 text-amber-700 border border-amber-100 rounded-md text-[9px] font-black leading-tight max-w-full truncate">
                                      {getAllergenDisplayNameHe(id, allergens)}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="mt-auto pt-4 flex items-center justify-end border-t border-stone-100/50">
                          <div className="flex items-center gap-2 text-emerald-600 font-black text-xs uppercase tracking-wider group-hover:translate-x-[-4px] transition-transform">
                            <span>צפה בפרטים</span>
                            <ChevronLeft className="w-4 h-4" />
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
                </div>
                {filteredFoods.length > visibleFoodCount && (
                  <div className="flex justify-center gap-3 mt-6 pb-2">
                    <button
                      type="button"
                      onClick={() => setVisibleFoodCount(prev => prev + 500)}
                      className="px-6 py-2.5 bg-white hover:bg-stone-50 border border-stone-200 hover:border-blue-500 hover:text-blue-700 text-stone-700 rounded-xl font-bold text-xs transition-all shadow-xs flex items-center gap-2 cursor-pointer"
                    >
                      <span>הצג עוד רכיבים (מוצגים {displayedFoods.length} מתוך {filteredFoods.length})</span>
                      <ChevronDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setVisibleFoodCount(filteredFoods.length)}
                      className="px-6 py-2.5 bg-[#eef5ff] hover:bg-[#e1edfd] border border-[#c7dbf4] text-[#1e293b] rounded-xl font-bold text-xs transition-all shadow-xs flex items-center gap-2 cursor-pointer"
                    >
                      <span>הצג את כל הרכיבים ({filteredFoods.length})</span>
                    </button>
                  </div>
                )}
                </div>
                ) : (
                  <div className="bg-white rounded-lg border border-slate-200/80 overflow-hidden shadow-sm flex-1 min-h-0 flex flex-col font-heebo">
                    {/* Top bar */}
                    <div className="bg-white border-b border-slate-200/80 px-3 py-2 flex items-center justify-between text-[13px] font-semibold text-slate-700 select-none shrink-0">
                      <div className="flex items-center gap-3">
                        <span>« מאגר רכיבים — תצוגת טבלה</span>
                      </div>
                      <span className="text-[12px] font-normal text-slate-600">ערכים ל-100 גרם</span>
                    </div>

                    <div 
                      id="foods-table-scroll-container"
                      ref={foodTableContainerRef}
                      onScroll={(e) => {
                        const target = e.currentTarget;
                        if (
                          visibleFoodCount < filteredFoods.length &&
                          target.scrollTop + target.clientHeight >= target.scrollHeight - 400
                        ) {
                          setVisibleFoodCount(prev => Math.min(filteredFoods.length, prev + 80));
                        }
                      }}
                      className="flex-1 min-h-0 overflow-auto relative no-right-scrollbar"
                    >
                      {(() => {
                        const actionsColWidth = foodColWidths.actions || 132;
                        const editColWidth = foodColWidths.edit || 52;
                        const nameColWidth = foodColWidths.nameHe || 260;
                        const sourceColWidth = foodColWidths.source || 110;

                        const getShortUnitHe = (unitHe: string) => {
                          if (unitHe === 'מיליגרם') return 'מ״ג';
                          if (unitHe === 'מיקרוגרם') return 'מק״ג';
                          if (unitHe === 'קק"ל') return 'קק״ל';
                          return unitHe;
                        };

                        const getCompactNutrientLabelHe = (id: string, labelHe: string) => {
                          const compactMap: Record<string, string> = {
                            saturated_fat_g: 'שומן רווי',
                            trans_fat_g: 'שומן טראנס',
                            carbs_g: 'פחמימות',
                            fat_g: 'שומנים',
                            vitamin_b1_mg: 'ויטמין B1',
                            vitamin_b2_mg: 'ויטמין B2',
                            vitamin_b3_mg: 'ויטמין B3',
                            vitamin_b9_mcg: 'ויטמין B9',
                          };
                          return compactMap[id] || labelHe;
                        };

                        return (
                          <table
                            className="text-right border-collapse table-fixed font-sans text-xs font-normal bg-white"
                            style={{
                              width: `${actionsColWidth + editColWidth + nameColWidth + sourceColWidth + ALL_NUTRIENTS.reduce((acc, n) => acc + (foodColWidths[`nutrient_${n.id}`] || 122), 0)}px`,
                              minWidth: '100%'
                            }}
                          >
                            <colgroup>
                              <col style={{ width: `${actionsColWidth}px` }} />
                              <col style={{ width: `${editColWidth}px` }} />
                              <col style={{ width: `${nameColWidth}px` }} />
                              <col style={{ width: `${sourceColWidth}px` }} />
                              {ALL_NUTRIENTS.map(n => (
                                <col key={`food-col-${n.id}`} style={{ width: `${foodColWidths[`nutrient_${n.id}`] || 122}px` }} />
                              ))}
                            </colgroup>
                            <thead className="sticky top-0 z-20 bg-slate-50 font-sans shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700 font-sans">
                                <th
                                  style={{ width: `${actionsColWidth}px`, right: 0 }}
                                  className="sticky top-0 right-0 z-30 bg-slate-50 border-b border-slate-200 border-l border-l-slate-200/60 py-3 px-3 text-center text-xs font-semibold text-slate-700 font-sans align-middle select-none overflow-hidden"
                                >
                                  <span className="truncate block text-xs font-semibold text-slate-700 font-sans">פעולות</span>
                                  <div
                                    onMouseDown={(e) => startTableColResize(e, 'foods', 'actions', 132, 96)}
                                    onClick={(e) => e.stopPropagation()}
                                    title="גרור לשינוי רוחב העמודה"
                                    className="absolute left-0 top-0 bottom-0 w-2 cursor-col-resize z-30 group/resizer flex items-center justify-start"
                                  >
                                    <div className="w-[3px] h-full bg-transparent group-hover/resizer:bg-slate-400 group-active/resizer:bg-slate-600 transition-colors" />
                                  </div>
                                </th>
                                <th
                                  style={{ width: `${editColWidth}px`, right: `${actionsColWidth}px` }}
                                  className="sticky top-0 z-30 bg-slate-50 border-b border-slate-200 border-l border-l-slate-200/60 py-3 px-3 text-center shrink-0 text-xs font-semibold text-slate-700 font-sans align-middle select-none overflow-hidden"
                                >
                                  <div className="flex flex-col items-center justify-center gap-0.5 truncate">
                                    <input
                                      type="checkbox"
                                      checked={areAllFilteredSelected}
                                      onChange={handleToggleSelectAllFiltered}
                                      className="w-3.5 h-3.5 rounded border-slate-300 text-emerald-700 focus:ring-0 cursor-pointer"
                                      title={areAllFilteredSelected ? 'בטל סימון גורף של תוצאות הסינון' : `סמן גורף למחיקה על פי סינון (${filteredFoods.length} רכיבים)`}
                                    />
                                  </div>
                                  <div
                                    onMouseDown={(e) => startTableColResize(e, 'foods', 'edit', 52, 40)}
                                    onClick={(e) => e.stopPropagation()}
                                    title="גרור לשינוי רוחב העמודה"
                                    className="absolute left-0 top-0 bottom-0 w-2 cursor-col-resize z-30 group/resizer flex items-center justify-start"
                                  >
                                    <div className="w-[3px] h-full bg-transparent group-hover/resizer:bg-slate-400 group-active/resizer:bg-slate-600 transition-colors" />
                                  </div>
                                </th>
                                <th 
                                  style={{ width: `${nameColWidth}px`, right: `${actionsColWidth + editColWidth}px` }}
                                  className="sticky top-0 z-30 bg-slate-50 border-b border-slate-200 border-l border-l-slate-200/60 py-3 px-3 text-xs font-semibold text-slate-700 font-sans cursor-pointer hover:bg-slate-100/80 transition-colors align-middle select-none overflow-hidden shadow-[-4px_0_6px_-2px_rgba(0,0,0,0.05)]"
                                  onClick={() => toggleFoodSort('nameHe')}
                                >
                                  <div className="flex items-center justify-between gap-2 truncate">
                                    <span className="truncate text-xs font-semibold text-slate-700 font-sans">חומר גלם</span>
                                    <ArrowUpDown className={`w-3 h-3 shrink-0 ${foodSortConfig.key === 'nameHe' ? 'text-slate-800' : 'text-slate-400'}`} />
                                  </div>
                                  <div
                                    onMouseDown={(e) => startTableColResize(e, 'foods', 'nameHe', 260, 140)}
                                    onClick={(e) => e.stopPropagation()}
                                    title="גרור לשינוי רוחב העמודה"
                                    className="absolute left-0 top-0 bottom-0 w-2 cursor-col-resize z-30 group/resizer flex items-center justify-start"
                                  >
                                    <div className="w-[3px] h-full bg-transparent group-hover/resizer:bg-slate-400 group-active/resizer:bg-slate-600 transition-colors" />
                                  </div>
                                </th>
                                <th 
                                  style={{ width: `${sourceColWidth}px` }}
                                  className="sticky top-0 z-20 bg-slate-50 border-b border-slate-200 border-l border-l-slate-200/60 py-3 px-3 text-xs font-semibold text-slate-700 font-sans cursor-pointer hover:bg-slate-100/80 transition-colors align-middle text-center whitespace-nowrap relative select-none overflow-hidden"
                                  onClick={() => toggleFoodSort('source')}
                                >
                                  <div className="flex items-center justify-center gap-1 truncate">
                                    <span className="truncate text-xs font-semibold text-slate-700 font-sans">מאגר</span>
                                    <ArrowUpDown className={`w-3 h-3 shrink-0 ${foodSortConfig.key === 'source' ? 'text-slate-800' : 'text-slate-400'}`} />
                                  </div>
                                  <div
                                    onMouseDown={(e) => startTableColResize(e, 'foods', 'source', 110, 64)}
                                    onClick={(e) => e.stopPropagation()}
                                    title="גרור לשינוי רוחב העמודה"
                                    className="absolute left-0 top-0 bottom-0 w-2 cursor-col-resize z-30 group/resizer flex items-center justify-start"
                                  >
                                    <div className="w-[3px] h-full bg-transparent group-hover/resizer:bg-slate-400 group-active/resizer:bg-slate-600 transition-colors" />
                                  </div>
                                </th>
                                {ALL_NUTRIENTS.map(n => {
                                  const shortUnit = getShortUnitHe(n.unitHe);
                                  const compactLabel = getCompactNutrientLabelHe(n.id, n.labelHe);
                                  const fullTooltip = `${n.labelHe} (${shortUnit})`;
                                  return (
                                    <th 
                                      key={`nutrient-col-${n.id}`}
                                      style={{ width: `${foodColWidths[`nutrient_${n.id}`] || 122}px` }}
                                      className="sticky top-0 z-20 bg-slate-50 border-b border-slate-200 border-l border-l-slate-200/60 py-3 px-3 text-xs font-semibold text-slate-700 font-sans text-left whitespace-nowrap cursor-pointer hover:bg-slate-100/80 transition-colors align-middle relative select-none overflow-hidden"
                                      onClick={() => toggleFoodSort(`nutrient_${n.id}`)}
                                      title={fullTooltip}
                                    >
                                      <div className="flex items-center justify-end gap-1 whitespace-nowrap">
                                        <span className="font-semibold text-slate-800">{compactLabel}</span>
                                        <span className="text-[11px] font-normal text-slate-500 mr-1 shrink-0">({shortUnit})</span>
                                      </div>
                                      <div
                                        onMouseDown={(e) => startTableColResize(e, 'foods', `nutrient_${n.id}`, 122, 72)}
                                        onClick={(e) => e.stopPropagation()}
                                        title="גרור לשינוי רוחב העמודה"
                                        className="absolute left-0 top-0 bottom-0 w-2 cursor-col-resize z-30 group/resizer flex items-center justify-start"
                                      >
                                        <div className="w-[3px] h-full bg-transparent group-hover/resizer:bg-slate-400 group-active/resizer:bg-slate-600 transition-colors" />
                                      </div>
                                    </th>
                                  );
                                })}
                              </tr>
                            </thead>
                            <tbody>
                              {displayedFoods.map((food, idx) => {
                                const isSelected = selectedFoodIds.includes(food.id);
                                const rawSource = food.source || 'USER';
                                const sourceBadgeLabel =
                                  rawSource === 'USDA'
                                    ? 'ארה"ב'
                                    : rawSource === 'ISR'
                                      ? 'ישראלי'
                                      : rawSource === 'USER'
                                        ? 'משתמש'
                                        : rawSource;
                                const sourceTooltip =
                                  rawSource === 'USDA'
                                    ? 'מאגר USDA (ארה"ב)'
                                    : rawSource === 'ISR'
                                      ? 'מאגר משרד הבריאות (ישראלי)'
                                      : rawSource === 'USER'
                                        ? 'רכיב משתמש'
                                        : `מאגר: ${rawSource}`;
                                const sourceBadgeStyle =
                                  rawSource === 'ISR'
                                    ? 'bg-sky-50 text-sky-700 border-sky-200/80'
                                    : rawSource === 'USDA'
                                      ? 'bg-indigo-50 text-indigo-700 border-indigo-200/80'
                                      : rawSource === 'USER'
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                                        : 'bg-slate-100 text-slate-700 border-slate-200/80';

                                const allergenParts: string[] = [];
                                if (food.containsAllergens && food.containsAllergens.length > 0) {
                                  allergenParts.push(`מכיל: ${food.containsAllergens.map(id => getAllergenDisplayNameHe(id, allergens)).join(', ')}`);
                                }
                                if (food.mayContainAllergens && food.mayContainAllergens.length > 0) {
                                  allergenParts.push(`עלול להכיל: ${food.mayContainAllergens.map(id => getAllergenDisplayNameHe(id, allergens)).join(', ')}`);
                                }
                                const allergensMetaText = allergenParts.join(' | ');

                                return (
                                  <tr 
                                    key={`food-grid-item-${food.id || 'item'}-${idx}`} 
                                    className={`border-b border-slate-100 hover:bg-slate-50/80 transition-colors cursor-pointer group ${isSelected ? 'bg-sky-50/70' : 'bg-white'}`}
                                    onClick={() => openModal(food)}
                                  >
                                    <td
                                      style={{ right: 0 }}
                                      className={`sticky right-0 z-10 py-2.5 px-2 text-center border-l border-slate-100 align-middle overflow-hidden transition-colors ${isSelected ? 'bg-sky-50 group-hover:bg-sky-100/70' : 'bg-white group-hover:bg-slate-50/80'}`}
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <div className="flex gap-1 justify-center items-center">
                                        {(() => {
                                          const isCompared = comparedFoods.some(f => f.id === food.id);
                                          const recipeUsages = foodRecipesMap.get(food.id) || [];
                                          const recipeCount = recipeUsages.length;
                                          return (
                                            <>
                                              <button
                                                type="button"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  setFoodRecipesModalFood(food);
                                                  setFoodRecipesSearchTerm('');
                                                }}
                                                className={`rounded p-1 transition-colors cursor-pointer flex items-center gap-0.5 ${
                                                  recipeCount > 0
                                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-300 hover:bg-emerald-100 px-1.5 py-0.5 font-bold'
                                                    : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100'
                                                }`}
                                                title={
                                                  recipeCount > 0
                                                    ? `קיים ב-${recipeCount} מתכונים: ${recipeUsages.slice(0, 4).map(u => u.recipe.name).join(', ')}${recipeCount > 4 ? '...' : ''} (לחץ לצפייה ומעבר למתכון)`
                                                    : 'לא משויך למתכונים (לחץ לבדיקה)'
                                                }
                                              >
                                                <ChefHat className="w-3.5 h-3.5 shrink-0" />
                                                {recipeCount > 0 && (
                                                  <span className="text-[10px] leading-none tabular-nums font-bold">{recipeCount}</span>
                                                )}
                                              </button>
                                              <button
                                                type="button"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  toggleCompareFood(food);
                                                }}
                                                className={`rounded p-1 transition-colors cursor-pointer ${
                                                  isCompared
                                                    ? 'bg-[#002f5c] text-white'
                                                    : 'text-slate-500 hover:text-[#002f5c] hover:bg-slate-100'
                                                }`}
                                                title={isCompared ? 'הרכיב נמצא בחלון ההשוואה (לחץ להסרה)' : 'סמן רכיב להשוואה (יוכנס לחלון ההשוואה)'}
                                              >
                                                <Scale className="w-3.5 h-3.5" />
                                              </button>
                                            </>
                                          );
                                        })()}
                                        {hasPermission('foods', 'write') && (
                                          <button
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleToggleLock('food', food);
                                            }}
                                            disabled={food.isLocked && food.lockedByUid !== user?.uid && !isAdmin && food.userId !== user?.uid}
                                            className={`rounded p-1 transition-colors cursor-pointer ${
                                              food.isLocked
                                                ? food.lockedByUid === user?.uid
                                                  ? 'text-amber-700 bg-amber-50 border border-amber-300 hover:bg-amber-100'
                                                  : (isAdmin || food.userId === user?.uid)
                                                    ? 'text-rose-700 bg-rose-50 border border-rose-300 hover:bg-rose-100'
                                                    : 'text-rose-400 bg-rose-50 border border-rose-200 cursor-not-allowed opacity-80'
                                                : 'text-slate-500 hover:text-amber-600 hover:bg-slate-100'
                                            }`}
                                            title={
                                              food.isLocked
                                                ? food.lockedByUid === user?.uid
                                                  ? 'נעול על ידך - לחץ לשחרור נעילה'
                                                  : (isAdmin || food.userId === user?.uid)
                                                    ? `נעול לעריכה ע״י ${food.lockedByName || food.lockedByEmail || 'משתמש'}. לחץ לשחרור נעילה`
                                                    : `נעול לעריכה ע״י ${food.lockedByName || food.lockedByEmail || 'משתמש'}`
                                                : 'נעל רכיב לעריכה בלעדית שלך'
                                            }
                                          >
                                            {food.isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                                          </button>
                                        )}
                                        {hasPermission('foods', 'write') && (isAdmin || food.userId === user?.uid || isSameUserGroup(food.group, (food as any).groupId, food.userId, (food as any).creatorEmail) || food.source === 'USER') && (
                                          <button
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              if (food.isLocked && food.lockedByUid !== user?.uid && !isAdmin) return;
                                              setFoodToDelete(food);
                                            }}
                                            disabled={food.isLocked && food.lockedByUid !== user?.uid && !isAdmin}
                                            className={`rounded p-1 transition-colors cursor-pointer ${
                                              food.isLocked && food.lockedByUid !== user?.uid && !isAdmin
                                                ? 'text-slate-300 cursor-not-allowed opacity-50'
                                                : 'text-slate-500 hover:text-red-600 hover:bg-slate-100'
                                            }`}
                                            title={
                                              food.isLocked && food.lockedByUid !== user?.uid && !isAdmin
                                                ? `רכיב זה נעול לעריכה ע״י ${food.lockedByName || 'משתמש אחר'}`
                                                : 'מחק רכיב'
                                            }
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        )}
                                      </div>
                                    </td>
                                    <td
                                      style={{ right: `${actionsColWidth}px` }}
                                      className={`sticky z-10 py-2.5 px-3 text-center shrink-0 border-l border-slate-100 align-middle overflow-hidden transition-colors ${isSelected ? 'bg-sky-50 group-hover:bg-sky-100/70' : 'bg-white group-hover:bg-slate-50/80'}`}
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={isSelected}
                                        onChange={() => toggleSelectFood(food.id)}
                                        className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600 focus:ring-0 cursor-pointer"
                                      />
                                    </td>
                                    <td
                                      style={{ right: `${actionsColWidth + editColWidth}px` }}
                                      className={`sticky z-10 py-2.5 px-3 border-l border-slate-100 align-middle overflow-hidden transition-colors shadow-[-4px_0_6px_-2px_rgba(0,0,0,0.05)] ${isSelected ? 'bg-sky-50 group-hover:bg-sky-100/70' : 'bg-white group-hover:bg-slate-50/80'}`}
                                    >
                                      <div className="flex items-center gap-1.5 flex-wrap overflow-hidden">
                                        <span
                                          className="text-sm font-semibold text-slate-900 leading-snug truncate"
                                          title={food.nameHe || food.nameEn}
                                        >
                                          {food.nameHe || food.nameEn}
                                        </span>
                                        {food.isLocked && (
                                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded border bg-amber-50 text-amber-900 border-amber-300 shrink-0">
                                            {food.lockedByUid === user?.uid ? 'נעול על ידך' : `נעול`}
                                          </span>
                                        )}
                                      </div>
                                      {allergensMetaText && (
                                        <span
                                          className="text-[11px] text-slate-500 font-normal truncate max-w-[220px] block mt-0.5"
                                          title={allergensMetaText}
                                        >
                                          {allergensMetaText}
                                        </span>
                                      )}
                                    </td>
                                    <td className="py-2.5 px-3 text-center border-l border-slate-100 align-middle whitespace-nowrap overflow-hidden">
                                      <span
                                        className={`inline-block max-w-full truncate px-2 py-0.5 rounded-md text-[11px] font-medium border ${sourceBadgeStyle}`}
                                        title={sourceTooltip}
                                      >
                                        {sourceBadgeLabel}
                                      </span>
                                    </td>
                                    {ALL_NUTRIENTS_WITH_CLEAN_ID.map(n => {
                                      const summary = food.nutrientsSummary as Record<string, number> | undefined;
                                      const val = summary?.[n.id] ?? summary?.[n.cleanId];
                                      const numericVal = typeof val === 'number'
                                        ? (n.id === 'energy_kcal' || n.id === 'sodium_mg' ? Math.round(val) : Number(val.toFixed(1)))
                                        : 0;
                                      const isZero = numericVal === 0;
                                      return (
                                        <td
                                          key={`food-${food.id}-${n.id}`}
                                          className={`py-2.5 px-3 text-left tabular-nums border-l border-slate-100 align-middle overflow-hidden truncate ${
                                            isZero ? 'text-slate-300 text-xs font-normal' : 'text-slate-800 font-normal text-xs'
                                          }`}
                                        >
                                          {numericVal}
                                        </td>
                                      );
                                    })}
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        );
                      })()}
                    </div>

                    {/* Fixed bottom bar */}
                    <div className="bg-white border-t border-slate-200/80 px-3 py-2 flex flex-wrap items-center justify-between gap-3 text-[13px] font-normal text-slate-700 shrink-0 select-none">
                      <div className="flex items-center gap-2">
                        {filteredFoods.length > visibleFoodCount && (
                          <>
                            <button
                              type="button"
                              onClick={() => setVisibleFoodCount(prev => prev + 500)}
                              className="px-2.5 py-0.5 bg-white hover:bg-slate-50 border border-slate-200 rounded text-xs font-semibold text-slate-700 hover:text-blue-700 hover:border-blue-400 transition-colors cursor-pointer"
                            >
                              הצג עוד רכיבים
                            </button>
                            <button
                              type="button"
                              onClick={() => setVisibleFoodCount(filteredFoods.length)}
                              className="px-2.5 py-0.5 bg-[#eef5ff] hover:bg-[#e1edfd] border border-[#c7dbf4] rounded text-xs font-semibold text-[#1e293b] transition-colors cursor-pointer"
                            >
                              הצג את כל הרכיבים ({filteredFoods.length})
                            </button>
                          </>
                        )}
                      </div>
                      <div className="text-[13px] font-normal text-slate-600">
                        מציג 1 - {displayedFoods.length} מתוך {filteredFoods.length}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-20 bg-white rounded-3xl border border-dashed border-stone-300">
                <div className="w-16 h-16 bg-stone-50 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Search className="w-8 h-8 text-stone-300" />
                </div>
                <h3 className="text-xl font-bold text-stone-900 mb-2">לא נמצאו רכיבים</h3>
                <p className="text-stone-500 max-w-xs mx-auto mb-4">
                  לא נמצאו רכיבים התואמים לחיפוש או הסינון שלך. נסה להשתמש במונחי חיפוש אחרים או לבחור מקור שונה.
                </p>
                {searchTerm.trim() !== '' && hasPermission('foods', 'write') && (
                  <button
                    type="button"
                    onClick={() => openModal(undefined, searchTerm)}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[#2563EB] hover:bg-blue-700 text-white rounded-lg font-bold text-xs transition-all cursor-pointer shadow-xs"
                  >
                    <Plus className="w-4 h-4" />
                    <span>צור רכיב חדש בשם "{searchTerm}"</span>
                  </button>
                )}
              </div>
            )}
          </div>
          )}

          {activeTab === 'recipes' && (
            <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-hidden">
              {/* Recipes Tab Title & Stats */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-stone-150 pb-3 shrink-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <BookOpen className="w-6 h-6 text-emerald-600 shrink-0" />
                  <h2 className="text-xl font-bold text-stone-900 font-sans flex flex-wrap items-center gap-2">
                    <span>מנהל מתכונים ({recipes.length})</span>
                    <span className="text-stone-300 text-xs font-normal hidden xs:inline">•</span>
                    <span className="text-xs font-semibold px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-100/80 rounded-full flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full"></span>
                      {recipes.filter(r => r.status === 'active').length} פעילים
                    </span>
                    <span className="text-xs font-semibold px-2 py-0.5 bg-amber-50 text-amber-700 border border-amber-100/80 rounded-full flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 bg-amber-500 rounded-full"></span>
                      {recipes.filter(r => r.status !== 'active' && r.status !== 'archived').length} בפיתוח
                    </span>
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  {myLockedRecipes.length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleUnlockAllMyItems('recipes')}
                      className="h-10 px-3 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-lg font-bold transition-all text-xs flex items-center gap-1.5 cursor-pointer shadow-2xs"
                      title="שחרר את כל המתכונים שנעולים לעריכה שלך"
                    >
                      <Unlock className="w-4 h-4 text-amber-600" />
                      <span>שחרר נעילת מתכונים שלי ({myLockedRecipes.length})</span>
                    </button>
                  )}
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!isSuperAdmin) {
                          setBackupScopeGroup(currentUserProfile?.group || 'יזמים');
                        }
                        setIsBackupModalOpen(true);
                      }}
                      className="h-10 px-3.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-lg font-bold transition-all text-xs flex items-center gap-1.5 cursor-pointer shadow-2xs shrink-0"
                      title="גיבוי ושחזור מתכונים ורכיבים שנוספו (ADMIN בלבד)"
                    >
                      <Database className="w-4 h-4 text-indigo-600" />
                      <span>גיבוי ושחזור</span>
                    </button>
                  )}
                  <button
                    onClick={() => setShowRecipeDocumentImporter(true)}
                    className="bg-emerald-700 hover:bg-emerald-800 text-white h-10 px-3.5 rounded-lg font-bold transition-all active:scale-95 shadow-sm hover:shadow-md shrink-0 flex items-center gap-1.5 cursor-pointer text-xs"
                    title="העלאת מתכון מתוך מסמך PDF, Excel, Word, TXT או תמונה"
                  >
                    <FileUp className="w-4 h-4" />
                    <span>העלאת מתכון ממסמך</span>
                  </button>
                  <button
                    onClick={() => openRecipeEditor()}
                    className="bg-emerald-700 hover:bg-emerald-800 text-white h-10 px-4 rounded-lg font-bold transition-all active:scale-95 shadow-sm hover:shadow-md shrink-0 flex items-center gap-1.5 cursor-pointer text-xs"
                  >
                    <Plus className="w-4 h-4" />
                    <span>מתכון חדש</span>
                  </button>
                </div>
              </div>

              {/* Recipes Tab Filters Row */}
              <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 w-full shrink-0">
                {/* Search Input Container */}
                <div className="relative flex-1 h-10">
                  <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                  <input
                    type="text"
                    value={recipeSearchTerm}
                    onChange={(e) => setRecipeSearchTerm(e.target.value)}
                    placeholder="חפש מתכון לפי שם..."
                    className="w-full h-full pr-10 pl-10 bg-white border border-stone-200 rounded-lg text-sm focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/5 transition-all font-sans font-bold placeholder:text-stone-400 text-stone-850"
                  />
                  {recipeSearchTerm && (
                    <button
                      onClick={() => setRecipeSearchTerm('')}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 font-bold"
                    >
                      ×
                    </button>
                  )}
                </div>

                {/* Group Filter (Super Admin Only; Group Admin sees their locked group badge) */}
                {isSuperAdmin ? (
                  <div className="relative w-full md:w-48 h-10">
                    <Users className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-stone-400 pointer-events-none" />
                    <select
                      value={selectedGroupFilter}
                      onChange={(e) => setSelectedGroupFilter(e.target.value)}
                      className="w-full h-full pr-9 pl-8 bg-white border border-stone-200 rounded-lg appearance-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/5 outline-none transition-all cursor-pointer font-bold text-xs text-stone-700"
                    >
                      <option value="all">כל הקבוצות ({recipes.length})</option>
                      {groups.map((g, gIdx) => {
                        const count = recipes.filter(r => (r.group || 'יזמים') === g.name).length;
                        return (
                          <option key={`recipe-grp-opt-${g.id || 'grp'}-${gIdx}`} value={g.name}>
                            קבוצת {g.name} ({count})
                          </option>
                        );
                      })}
                    </select>
                    <ChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-stone-400 pointer-events-none" />
                  </div>
                ) : isGroupAdmin ? (
                  <div className="h-10 px-3 bg-indigo-50 border border-indigo-200 text-indigo-800 rounded-lg flex items-center gap-1.5 text-xs font-black shrink-0" title="הנך מוגדר כמנהל קבוצה זו בלבד">
                    <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                    <span>ADMIN קבוצת {currentUserProfile?.group || 'יזמים'}</span>
                  </div>
                ) : null}

                {/* Reset Recipe Filters Button */}
                <button
                  type="button"
                  onClick={handleResetRecipeFilters}
                  disabled={!hasCustomRecipeFilter && recipeSortConfig.key === 'updatedAt' && recipeSortConfig.direction === 'desc'}
                  className={`h-10 px-3.5 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 shrink-0 border transition-all ${
                    hasCustomRecipeFilter || recipeSortConfig.key !== 'updatedAt' || recipeSortConfig.direction !== 'desc'
                      ? 'bg-red-50 hover:bg-red-100 text-red-700 border-red-200 cursor-pointer shadow-2xs active:scale-95'
                      : 'bg-stone-50 text-stone-400 border-stone-200 cursor-not-allowed opacity-70'
                  }`}
                  title="איפוס פילטור ומיון במנהל מתכונים"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>איפוס פילטור</span>
                </button>

                {/* View Mode Toggle and Total Recipes Display (Left / end of row) */}
                <div className="flex items-center gap-3 shrink-0 h-10 bg-white border border-slate-200/80 px-3 rounded-lg">
                  <span className="text-xs font-bold text-stone-500 whitespace-nowrap">
                    מוצגים {sortedRecipes.length} מתכונים
                  </span>
                  <div className="h-4 w-px bg-slate-200/80" />
                  <div className="flex bg-stone-100 p-0.5 rounded-lg border border-slate-200/80 h-8 items-center">
                    <button
                      onClick={() => setRecipeViewMode('grid')}
                      className={`p-1.5 rounded-md transition-all cursor-pointer ${recipeViewMode === 'grid' ? 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-3xs' : 'text-stone-400 hover:text-stone-600'}`}
                      title="תצוגת גריד"
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setRecipeViewMode('table')}
                      className={`p-1.5 rounded-md transition-all cursor-pointer ${recipeViewMode === 'table' ? 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-3xs' : 'text-stone-400 hover:text-stone-600'}`}
                      title="תצוגת טבלה"
                    >
                      <List className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Active Recipe Filters Badges */}
              {hasCustomRecipeFilter && (
                <div className="flex items-center gap-2 flex-wrap text-xs font-bold text-stone-500 bg-stone-50/70 border border-stone-200/60 rounded-lg px-3 py-2 shrink-0">
                  <span>סינון פעיל ({sortedRecipes.length} מתוך {recipes.length}):</span>
                  {recipeSearchTerm.trim() && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                      <Search className="w-2.5 h-2.5" />
                      <span>חיפוש: "{recipeSearchTerm.trim()}"</span>
                    </span>
                  )}
                  {isSuperAdmin && selectedGroupFilter !== 'all' && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-purple-50 text-purple-700 border border-purple-200 flex items-center gap-1">
                      <Users className="w-2.5 h-2.5" />
                      <span>קבוצה: {selectedGroupFilter}</span>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleResetRecipeFilters}
                    className="px-2 py-0.5 bg-white hover:bg-red-50 text-stone-600 hover:text-red-700 rounded text-[11px] font-extrabold flex items-center gap-1 cursor-pointer transition-colors border border-stone-200 mr-auto"
                  >
                    <X className="w-3 h-3" />
                    <span>נקה סינון</span>
                  </button>
                </div>
              )}

              {/* Main Content Area */}
              {sortedRecipes.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="text-center py-16 bg-white border border-slate-200/80 rounded-2xl p-8 shadow-2xs max-w-md mx-auto"
                >
                  <Search className="w-10 h-10 text-slate-300 mx-auto mb-4" />
                  <h3 className="text-lg font-black text-slate-900">לא נמצאו מתכונים</h3>
                  <p className="text-sm text-slate-500 mt-2 leading-relaxed">
                    {recipeSearchTerm
                      ? `לא נמצאו מתכונים התואמים לחיפוש של: "${recipeSearchTerm}".`
                      : 'אין מתכונים להצגה כרגע.'}
                    <br />
                    נסה לשנות את הסינון או לאפס את החיפוש.
                  </p>
                  <button
                    onClick={() => {
                      setRecipeSearchTerm('');
                      if (isSuperAdmin) setSelectedGroupFilter('all');
                    }}
                    className="mt-6 bg-slate-50 hover:bg-slate-100 text-slate-900 border border-slate-200/80 px-6 py-2 rounded-xl text-sm font-semibold transition-all active:scale-95 cursor-pointer"
                  >
                    אפס סינונים
                  </button>
                </motion.div>
              ) : recipeViewMode === 'grid' ? (
                <div className="flex-1 min-h-0 overflow-y-auto no-right-scrollbar pb-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3 max-w-full">
                  {sortedRecipes.map((recipe, index) => (
                    <motion.div
                      id={recipe.id ? `recipe-card-${recipe.id}` : undefined}
                      key={`recipe-grid-${recipe.id || 'no-id'}-${index}`}
                      layout
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.04, duration: 0.35, ease: "easeOut" }}
                      whileHover={{ y: -3 }}
                      className={`group bg-white border ${
                        lastRecipeId === recipe.id 
                          ? 'ring-2 ring-emerald-500 border-emerald-500 bg-emerald-50/20' 
                          : recipe.isLocked
                            ? recipe.lockedByUid === user?.uid
                              ? 'border-amber-300 ring-1 ring-amber-200'
                              : 'border-rose-300 ring-1 ring-rose-200 bg-rose-50/20'
                            : 'border-slate-200/80'
                      } rounded-xl overflow-hidden shadow-3xs hover:shadow-2xs transition-all duration-300 flex flex-col h-full cursor-pointer relative font-heebo w-full max-w-sm mx-auto`}
                      onClick={() => openRecipeEditor(recipe)}
                    >
                      <div className="p-2.5 flex flex-col justify-between flex-1 h-full min-h-[180px] relative">
                        <div className="relative">
                          
                          {/* Control buttons */}
                          <div className="absolute top-0 left-0.5 flex gap-1 z-10">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                openRecipeEditor(recipe);
                              }}
                              className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-all shadow-3xs bg-white border border-slate-200/80 cursor-pointer"
                              title="ערוך מתכון"
                            >
                              <Edit2 className="w-3 h-3" />
                            </button>
                            {/* Lock/Unlock Button */}
                            {hasPermission('recipes', 'write') && (isAdmin || canEditRecipe(recipe) || recipe.isLocked) && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleLock('recipe', recipe);
                                }}
                                disabled={recipe.isLocked && recipe.lockedByUid !== user?.uid && !isAdmin && recipe.userId !== user?.uid}
                                className={`p-1.5 rounded-lg transition-all shadow-3xs border cursor-pointer ${
                                  recipe.isLocked
                                    ? recipe.lockedByUid === user?.uid
                                      ? 'text-amber-700 bg-amber-50 border-amber-300 hover:bg-amber-100'
                                      : (isAdmin || recipe.userId === user?.uid)
                                        ? 'text-rose-700 bg-rose-50 border-rose-300 hover:bg-rose-100'
                                        : 'text-rose-400 bg-rose-50 border-rose-200 cursor-not-allowed opacity-80'
                                    : 'border-slate-200/80 bg-white text-slate-500 hover:text-amber-600 hover:bg-amber-50'
                                }`}
                                title={
                                  recipe.isLocked
                                    ? recipe.lockedByUid === user?.uid
                                      ? 'נעול על ידך - לחץ לשחרור נעילה'
                                      : (isAdmin || recipe.userId === user?.uid)
                                        ? `נעול לעריכה ע״י ${recipe.lockedByName || recipe.lockedByEmail || 'משתמש'}. לחץ לשחרור נעילה`
                                        : `נעול לעריכה ע״י ${recipe.lockedByName || recipe.lockedByEmail || 'משתמש'}`
                                    : 'נעל מתכון לעריכה בלעדית שלך'
                                }
                              >
                                {recipe.isLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                              </button>
                            )}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setRecipeToDelete(recipe);
                              }}
                              className="p-1.5 text-slate-500 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all shadow-3xs bg-white border border-slate-200/80 cursor-pointer"
                              title="מחק מתכון"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1.5 mt-6 flex-1 flex flex-col justify-between">
                          {/* Detailed rows listed sequentially under each other */}
                          <div className="bg-slate-50/70 rounded-lg p-2 border border-slate-200/80 space-y-1.5">
                              
                              {/* שם מתכון מסחרי */}
                              <div className="flex flex-col gap-1 pb-2 border-b border-slate-200/80">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-base font-black text-slate-900 leading-tight group-hover:text-emerald-700 transition-colors font-heebo">
                                    {recipe.name}
                                  </span>
                                </div>
                                {recipe.foodName && recipe.foodName !== recipe.name && (
                                  <div className="flex items-center gap-1 mt-0.5 text-[11px] text-emerald-800 font-medium bg-emerald-50/80 px-1.5 py-0.5 rounded border border-emerald-100">
                                    <span className="text-[9px] font-bold text-emerald-600">שם מזון:</span>
                                    <span className="truncate">{recipe.foodName}</span>
                                  </div>
                                )}
                                {(recipe.companyName || (recipe as any).company_name) && (
                                  <div className="flex items-center gap-1 mt-0.5 text-[11px] text-slate-800 font-semibold bg-slate-100/90 px-1.5 py-0.5 rounded border border-slate-200/80 w-fit">
                                    <Building2 className="w-3 h-3 text-slate-600 shrink-0" />
                                    <span className="text-[9px] font-bold text-slate-600">חברה:</span>
                                    <span className="truncate">{recipe.companyName || (recipe as any).company_name}</span>
                                  </div>
                                )}
                                {recipe.isLocked && (
                                  <div className={`flex items-center gap-1.5 mt-1 text-[10px] font-black px-2.5 py-1 rounded-lg border w-fit shadow-3xs ${
                                    recipe.lockedByUid === user?.uid 
                                      ? 'bg-amber-50 text-amber-900 border-amber-300' 
                                      : 'bg-rose-100 text-rose-900 border-rose-300 font-bold'
                                  }`}>
                                    <Lock className={`w-3 h-3 shrink-0 ${recipe.lockedByUid === user?.uid ? 'text-amber-700' : 'text-rose-700'}`} />
                                    <span>{recipe.lockedByUid === user?.uid ? 'נעול על ידך' : `נעול ע״י ${recipe.lockedByName || recipe.lockedByEmail || 'משתמש אחר'}`}</span>
                                  </div>
                                )}
                              </div>

                              {/* 4. סטטוס מתכון */}
                              <div className="flex items-center justify-between gap-2 pb-0.5">
                                <span className="text-[11px] font-bold text-slate-500">סטטוס מתכון</span>
                                <span className={`inline-flex items-center px-2 py-0.5 rounded-md font-medium text-[11px] whitespace-nowrap leading-tight border ${
                                  recipe.status === 'active' 
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80' 
                                    : recipe.status === 'archived'
                                      ? 'bg-slate-100 text-slate-600 border-slate-200/80'
                                      : 'bg-amber-50 text-amber-700 border-amber-200/80'
                                }`}>
                                  {recipe.status === 'active' ? 'מאושר לייצור' : recipe.status === 'archived' ? 'בארכיון' : 'בפיתוח'}
                                </span>
                              </div>

                              {/* 5. תאריך בניה ותאריך עדכון אחרון */}
                              {(() => {
                                const formatDate = (dateVal: any) => {
                                  if (!dateVal) return '—';
                                  if (typeof dateVal?.toDate === 'function') {
                                    const d = dateVal.toDate();
                                    return d.toLocaleDateString('he-IL', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ' ' + d.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
                                  }
                                  if (dateVal.seconds) {
                                    const d = new Date(dateVal.seconds * 1000);
                                    return d.toLocaleDateString('he-IL', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ' ' + d.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
                                  }
                                  const parsed = new Date(dateVal);
                                  if (!isNaN(parsed.getTime())) {
                                    return parsed.toLocaleDateString('he-IL', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ' ' + parsed.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
                                  }
                                  return '—';
                                };

                                return (
                                  <>
                                    <div className="flex items-center justify-between gap-2 border-t border-slate-200/80 pt-2 pb-1.5 border-b border-dashed border-slate-200/80">
                                      <span className="text-[11px] font-bold text-slate-500">תאריך בניה</span>
                                      <span className="text-[11px] font-medium text-slate-800 tabular-nums">
                                        {formatDate(recipe.createdAt)}
                                      </span>
                                    </div>
                                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-dashed border-slate-200/80">
                                      <span className="text-[11px] font-bold text-slate-500">תאריך עדכון אחרון</span>
                                      <span className="text-[11px] font-medium text-slate-800 tabular-nums">
                                        {formatDate(recipe.updatedAt)}
                                      </span>
                                    </div>
                                  </>
                                );
                              })()}

                              {/* 6. שם משתמש */}
                              {(() => {
                                const recipeUser = getRecipeUserDisplay(recipe);
                                return (
                                  <div className="flex items-center justify-between gap-2 pt-0.5">
                                    <span className="text-[11px] font-bold text-slate-500">שם משתמש (יוצר)</span>
                                    <span className="text-[11px] font-medium text-slate-800 flex items-center gap-1.5 bg-white border border-slate-200/80 px-2 py-0.5 rounded-md">
                                      <UserIcon className="w-3 h-3 text-slate-500 shrink-0" />
                                      {recipeUser.displayName}
                                    </span>
                                  </div>
                                );
                              })()}

                            </div>

                          </div>

                          <div className="pt-4 mt-4 border-t border-slate-200/80 flex justify-end items-center">
                            <div className="flex items-center gap-1.5 text-emerald-700 font-bold text-xs group-hover:translate-x-[-4px] transition-transform">
                              צפה בפרטים
                              <ChevronLeft className="w-4 h-4 text-emerald-700" />
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
            ) : (
              <div className="bg-white rounded-lg border border-slate-200/80 overflow-hidden shadow-sm flex-1 min-h-0 flex flex-col font-sans">
                {/* Top bar */}
                <div className="bg-white border-b border-slate-200/80 px-3 py-2 flex items-center justify-between text-[13px] font-semibold text-slate-700 select-none shrink-0">
                  <span>« מנהל מתכונים — תצוגת טבלה</span>
                  <span className="text-[12px] font-normal text-slate-600">סה״כ {sortedRecipes.length} מתכונים</span>
                </div>

                <div
                  id="recipes-table-scroll-container"
                  ref={recipeTableContainerRef}
                  className="flex-1 min-h-0 overflow-auto relative no-right-scrollbar"
                >
                  {(() => {
                    const actionsColWidth = recipeColWidths.actions || 100;
                    const nameColWidth = recipeColWidths.name || 300;
                    const statusColWidth = recipeColWidths.status || 130;
                    const userColWidth = recipeColWidths.user || 210;
                    const ingredientsColWidth = recipeColWidths.ingredients || 300;
                    const createdAtColWidth = recipeColWidths.createdAt || 130;

                    return (
                      <table
                        className="text-right border-collapse table-fixed font-sans text-[13px] font-normal bg-white"
                        style={{
                          width: `${actionsColWidth + nameColWidth + statusColWidth + userColWidth + ingredientsColWidth + createdAtColWidth}px`,
                          minWidth: '100%'
                        }}
                      >
                        <colgroup>
                          <col style={{ width: `${actionsColWidth}px` }} />
                          <col style={{ width: `${nameColWidth}px` }} />
                          <col style={{ width: `${statusColWidth}px` }} />
                          <col style={{ width: `${userColWidth}px` }} />
                          <col style={{ width: `${ingredientsColWidth}px` }} />
                          <col style={{ width: `${createdAtColWidth}px` }} />
                        </colgroup>
                        <thead className="sticky top-0 z-20 bg-slate-50 font-sans shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                          <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 font-sans">
                            <th
                              style={{ width: `${actionsColWidth}px`, right: 0 }}
                              className="sticky top-0 right-0 z-30 bg-slate-50 border-b border-slate-200 border-l border-l-slate-200/60 py-3 px-3 text-center text-xs font-semibold text-slate-600 font-sans align-middle whitespace-nowrap select-none overflow-hidden"
                            >
                              <span className="truncate block text-xs font-semibold text-slate-600 font-sans">פעולות</span>
                              <div
                                onMouseDown={(e) => startTableColResize(e, 'recipes', 'actions', 100, 72)}
                                onClick={(e) => e.stopPropagation()}
                                title="גרור לשינוי רוחב העמודה"
                                className="absolute left-0 top-0 bottom-0 w-2 cursor-col-resize z-30 group/resizer flex items-center justify-start"
                              >
                                <div className="w-[3px] h-full bg-transparent group-hover/resizer:bg-slate-400 group-active/resizer:bg-slate-600 transition-colors" />
                              </div>
                            </th>
                            <th
                              style={{ width: `${nameColWidth}px`, right: `${actionsColWidth}px` }}
                              className="sticky top-0 z-30 bg-slate-50 border-b border-slate-200 border-l border-l-slate-200/60 py-3 px-3 text-xs font-semibold text-slate-600 font-sans cursor-pointer hover:bg-slate-100/80 transition-colors align-middle select-none overflow-hidden shadow-[-2px_0_4px_-2px_rgba(15,23,42,0.08)]"
                              onClick={() => toggleRecipeSort('name')}
                            >
                              <div className="flex items-center justify-between gap-2 truncate">
                                <span className="truncate text-xs font-semibold text-slate-600 font-sans">שם המתכון</span>
                                <ArrowUpDown className={`w-3 h-3 shrink-0 ${recipeSortConfig.key === 'name' ? 'text-slate-800' : 'text-slate-400'}`} />
                              </div>
                              <div
                                onMouseDown={(e) => startTableColResize(e, 'recipes', 'name', 300, 140)}
                                onClick={(e) => e.stopPropagation()}
                                title="גרור לשינוי רוחב העמודה"
                                className="absolute left-0 top-0 bottom-0 w-2 cursor-col-resize z-30 group/resizer flex items-center justify-start"
                              >
                                <div className="w-[3px] h-full bg-transparent group-hover/resizer:bg-slate-400 group-active/resizer:bg-slate-600 transition-colors" />
                              </div>
                            </th>
                            <th
                              style={{ width: `${statusColWidth}px` }}
                              className="sticky top-0 z-20 bg-slate-50 border-b border-slate-200 border-l border-l-slate-200/60 py-3 px-3 text-xs font-semibold text-slate-600 font-sans cursor-pointer hover:bg-slate-100/80 transition-colors align-middle text-center whitespace-nowrap relative select-none overflow-hidden"
                              onClick={() => toggleRecipeSort('status')}
                            >
                              <div className="flex items-center justify-center gap-1 truncate">
                                <span className="truncate text-xs font-semibold text-slate-600 font-sans">סטטוס</span>
                                <ArrowUpDown className={`w-3 h-3 shrink-0 ${recipeSortConfig.key === 'status' ? 'text-slate-800' : 'text-slate-400'}`} />
                              </div>
                              <div
                                onMouseDown={(e) => startTableColResize(e, 'recipes', 'status', 130, 80)}
                                onClick={(e) => e.stopPropagation()}
                                title="גרור לשינוי רוחב העמודה"
                                className="absolute left-0 top-0 bottom-0 w-2 cursor-col-resize z-30 group/resizer flex items-center justify-start"
                              >
                                <div className="w-[3px] h-full bg-transparent group-hover/resizer:bg-slate-400 group-active/resizer:bg-slate-600 transition-colors" />
                              </div>
                            </th>
                            <th
                              style={{ width: `${userColWidth}px` }}
                              className="sticky top-0 z-20 bg-slate-50 border-b border-slate-200 border-l border-l-slate-200/60 py-3 px-3 text-xs font-semibold text-slate-600 font-sans align-middle whitespace-nowrap relative select-none overflow-hidden"
                            >
                              <span className="truncate block text-xs font-semibold text-slate-600 font-sans">יוצר / משתמש</span>
                              <div
                                onMouseDown={(e) => startTableColResize(e, 'recipes', 'user', 210, 110)}
                                onClick={(e) => e.stopPropagation()}
                                title="גרור לשינוי רוחב העמודה"
                                className="absolute left-0 top-0 bottom-0 w-2 cursor-col-resize z-30 group/resizer flex items-center justify-start"
                              >
                                <div className="w-[3px] h-full bg-transparent group-hover/resizer:bg-slate-400 group-active/resizer:bg-slate-600 transition-colors" />
                              </div>
                            </th>
                            <th
                              style={{ width: `${ingredientsColWidth}px` }}
                              className="sticky top-0 z-20 bg-slate-50 border-b border-slate-200 border-l border-l-slate-200/60 py-3 px-3 text-xs font-semibold text-slate-600 font-sans align-middle relative select-none overflow-hidden"
                            >
                              <span className="truncate block text-xs font-semibold text-slate-600 font-sans">רכיבים עיקריים</span>
                              <div
                                onMouseDown={(e) => startTableColResize(e, 'recipes', 'ingredients', 300, 120)}
                                onClick={(e) => e.stopPropagation()}
                                title="גרור לשינוי רוחב העמודה"
                                className="absolute left-0 top-0 bottom-0 w-2 cursor-col-resize z-30 group/resizer flex items-center justify-start"
                              >
                                <div className="w-[3px] h-full bg-transparent group-hover/resizer:bg-slate-400 group-active/resizer:bg-slate-600 transition-colors" />
                              </div>
                            </th>
                            <th
                              style={{ width: `${createdAtColWidth}px` }}
                              className="sticky top-0 z-20 bg-slate-50 border-b border-slate-200 border-l border-l-slate-200/60 py-3 px-3 text-xs font-semibold text-slate-600 font-sans text-left cursor-pointer hover:bg-slate-100/80 transition-colors align-middle whitespace-nowrap relative select-none overflow-hidden"
                              onClick={() => toggleRecipeSort('createdAt')}
                            >
                              <div className="flex items-center justify-between gap-2 truncate">
                                <span className="truncate text-xs font-semibold text-slate-600 font-sans">תאריך בניה</span>
                                <ArrowUpDown className={`w-3 h-3 shrink-0 ${recipeSortConfig.key === 'createdAt' ? 'text-slate-800' : 'text-slate-400'}`} />
                              </div>
                              <div
                                onMouseDown={(e) => startTableColResize(e, 'recipes', 'createdAt', 130, 95)}
                                onClick={(e) => e.stopPropagation()}
                                title="גרור לשינוי רוחב העמודה"
                                className="absolute left-0 top-0 bottom-0 w-2 cursor-col-resize z-30 group/resizer flex items-center justify-start"
                              >
                                <div className="w-[3px] h-full bg-transparent group-hover/resizer:bg-slate-400 group-active/resizer:bg-slate-600 transition-colors" />
                              </div>
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {sortedRecipes.map((recipe, index) => {
                            const isLastActive = lastRecipeId === recipe.id;
                            const statusLabel =
                              recipe.status === 'active'
                                ? 'מאושר לייצור'
                                : recipe.status === 'archived'
                                  ? 'בארכיון'
                                  : 'בפיתוח';
                            const statusBadgeStyle =
                              recipe.status === 'active'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60 rounded-full px-2.5 py-0.5 text-xs font-medium'
                                : recipe.status === 'archived'
                                  ? 'bg-slate-100 text-slate-600 border border-slate-200/60 rounded-full px-2.5 py-0.5 text-xs font-medium'
                                  : 'bg-amber-50 text-amber-700 border border-amber-200/60 rounded-full px-2.5 py-0.5 text-xs font-medium';

                            const ingredientNames = recipe.ingredients.map(ing => ing.nameHe).filter(Boolean);
                            const ingredientsText = ingredientNames.join(', ');

                            const metaParts: string[] = [];
                            if (recipe.foodName && recipe.foodName !== recipe.name) {
                              metaParts.push(`שם מזון: ${recipe.foodName}`);
                            }
                            const compName = recipe.companyName || (recipe as any).company_name;
                            if (compName) {
                              metaParts.push(`חברה: ${compName}`);
                            }
                            if (recipe.containsAllergens && recipe.containsAllergens.length > 0) {
                              metaParts.push(`מכיל: ${recipe.containsAllergens.map(id => getAllergenDisplayNameHe(id, allergens)).join(', ')}`);
                            }
                            if (recipe.mayContainAllergens && recipe.mayContainAllergens.length > 0) {
                              metaParts.push(`עלול להכיל: ${recipe.mayContainAllergens.map(id => getAllergenDisplayNameHe(id, allergens)).join(', ')}`);
                            }
                            const metaSummaryText = metaParts.join(' | ');

                            const parsedDateInfo = (() => {
                              const dateVal: any = recipe.createdAt || recipe.updatedAt;
                              if (!dateVal) return null;
                              let d: Date | null = null;
                              if (typeof dateVal?.toDate === 'function') {
                                d = dateVal.toDate();
                              } else if (dateVal.seconds) {
                                d = new Date(dateVal.seconds * 1000);
                              } else {
                                const parsed = new Date(dateVal);
                                if (!isNaN(parsed.getTime())) d = parsed;
                              }
                              if (!d) return null;
                              const dd = String(d.getDate()).padStart(2, '0');
                              const mm = String(d.getMonth() + 1).padStart(2, '0');
                              const yyyy = d.getFullYear();
                              const hh = String(d.getHours()).padStart(2, '0');
                              const min = String(d.getMinutes()).padStart(2, '0');
                              return {
                                dateStr: `${dd}/${mm}/${yyyy}`,
                                timeStr: `${hh}:${min}`,
                              };
                            })();

                            return (
                              <tr
                                id={recipe.id ? `recipe-row-${recipe.id}` : undefined}
                                key={`recipe-table-row-${recipe.id || 'no-id'}-${index}`}
                                className={`border-b border-slate-100 hover:bg-slate-50/80 transition-colors cursor-pointer group ${isLastActive ? 'bg-sky-50/70' : 'bg-white'}`}
                                onClick={() => openRecipeEditor(recipe)}
                              >
                                <td
                                  style={{ right: 0 }}
                                  className={`sticky right-0 z-10 py-2.5 px-3 text-center border-l border-slate-100 align-middle overflow-hidden transition-colors ${isLastActive ? 'bg-sky-50 group-hover:bg-sky-100/70' : 'bg-white group-hover:bg-slate-50/80'}`}
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <div className="flex gap-1 justify-center items-center">
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        openRecipeEditor(recipe);
                                      }}
                                      className="p-1 rounded border text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 bg-white border-slate-200 transition-colors cursor-pointer"
                                      title="ערוך מתכון"
                                    >
                                      <Edit2 className="w-3.5 h-3.5" />
                                    </button>
                                    {hasPermission('recipes', 'write') && (isAdmin || canEditRecipe(recipe) || recipe.isLocked) && (
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleToggleLock('recipe', recipe);
                                        }}
                                        disabled={recipe.isLocked && recipe.lockedByUid !== user?.uid && !isAdmin && recipe.userId !== user?.uid}
                                        className={`p-1 rounded border transition-colors cursor-pointer ${
                                          recipe.isLocked
                                            ? recipe.lockedByUid === user?.uid
                                              ? 'text-amber-700 bg-amber-50 border-amber-300 hover:bg-amber-100'
                                              : (isAdmin || recipe.userId === user?.uid)
                                                ? 'text-rose-700 bg-rose-50 border-rose-300 hover:bg-rose-100'
                                                : 'text-rose-400 bg-rose-50 border-rose-200 cursor-not-allowed opacity-80'
                                            : 'text-slate-500 hover:text-amber-600 hover:bg-amber-50 bg-white border-slate-200'
                                        }`}
                                        title={
                                          recipe.isLocked
                                            ? recipe.lockedByUid === user?.uid
                                              ? 'נעול על ידך - לחץ לשחרור נעילה'
                                              : (isAdmin || recipe.userId === user?.uid)
                                                ? `נעול לעריכה ע״י ${recipe.lockedByName || recipe.lockedByEmail || 'משתמש'}. לחץ לשחרור נעילה`
                                                : `נעול לעריכה ע״י ${recipe.lockedByName || recipe.lockedByEmail || 'משתמש'}`
                                            : 'נעל מתכון לעריכה בלעדית שלך'
                                        }
                                      >
                                        {recipe.isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                                      </button>
                                    )}
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setRecipeToDelete(recipe);
                                      }}
                                      className="p-1 rounded border text-slate-500 hover:text-red-600 hover:bg-red-50 bg-white border-slate-200 hover:border-red-200 transition-colors cursor-pointer"
                                      title="מחק מתכון"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                                <td
                                  style={{ right: `${actionsColWidth}px` }}
                                  className={`sticky z-10 py-2.5 px-3 border-l border-slate-100 align-middle overflow-hidden transition-colors shadow-[-2px_0_4px_-2px_rgba(15,23,42,0.06)] ${isLastActive ? 'bg-sky-50 group-hover:bg-sky-100/70' : 'bg-white group-hover:bg-slate-50/80'}`}
                                >
                                  <div className="flex items-center gap-1.5 flex-wrap overflow-hidden">
                                    <span
                                      className="text-sm font-semibold text-slate-900 leading-snug truncate"
                                      title={recipe.name}
                                    >
                                      {recipe.name}
                                    </span>
                                    {recipe.isCompositeIngredient && (
                                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded border bg-sky-50 text-sky-700 border-sky-200/80 shrink-0">
                                        רכיב מורכב
                                      </span>
                                    )}
                                    {recipe.isLocked && (
                                      <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded border shrink-0 ${
                                        recipe.lockedByUid === user?.uid
                                          ? 'bg-amber-50 text-amber-900 border-amber-300'
                                          : 'bg-rose-50 text-rose-900 border-rose-300'
                                      }`}>
                                        {recipe.lockedByUid === user?.uid ? 'נעול על ידך' : 'נעול'}
                                      </span>
                                    )}
                                  </div>
                                  {(metaSummaryText || (recipe.isCompositeIngredient && !foods.some(f => f.recipeId === recipe.id))) && (
                                    <div
                                      className="text-[11px] text-slate-500 font-normal truncate max-w-xs mt-0.5"
                                      title={metaSummaryText || undefined}
                                    >
                                      {metaSummaryText}
                                      {recipe.isCompositeIngredient && !foods.some(f => f.recipeId === recipe.id) && (
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleSyncRecipeToFood(recipe);
                                          }}
                                          className="text-[10px] font-medium text-red-700 bg-red-50 hover:bg-red-100 px-1.5 py-0.5 rounded border border-red-200 cursor-pointer transition-colors mr-1"
                                          title="לחץ כאן כדי לסנכרן את המתכון למאגר הרכיבים"
                                        >
                                          סנכרן למאגר ⚠️
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 text-center border-l border-slate-100 align-middle whitespace-nowrap overflow-hidden">
                                  <span
                                    className={`inline-block max-w-full truncate ${statusBadgeStyle}`}
                                    title={`סטטוס מתכון: ${statusLabel}`}
                                  >
                                    {statusLabel}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 border-l border-slate-100 align-middle whitespace-nowrap text-[13px] font-normal text-slate-800">
                                  {(() => {
                                    const recipeUser = getRecipeUserDisplay(recipe);
                                    const groupLabel = recipe.group || 'יזמים';
                                    return (
                                      <div className="flex items-center gap-1.5" title={`${recipeUser.displayName} (${groupLabel})`}>
                                        <span className="text-[13px] font-normal text-slate-800 whitespace-nowrap">{recipeUser.displayName}</span>
                                        <span className="inline-block shrink-0 px-1.5 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-600 border border-slate-200/80">
                                          {groupLabel}
                                        </span>
                                      </div>
                                    );
                                  })()}
                                </td>
                                <td
                                  className="py-2.5 px-3 border-l border-slate-100 align-middle overflow-hidden"
                                  title={ingredientsText || 'אין רכיבים'}
                                >
                                  {ingredientNames.length > 0 ? (
                                    <div className="flex flex-wrap items-center">
                                      {ingredientNames.map((ingName, i) => (
                                        <span
                                          key={`rec-ing-badge-${recipe.id || index}-${i}`}
                                          className="inline-flex text-[11px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded mr-1 mb-1"
                                        >
                                          {ingName}
                                        </span>
                                      ))}
                                    </div>
                                  ) : (
                                    <span className="text-slate-400 text-xs">—</span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 text-left border-l border-slate-100 align-middle whitespace-nowrap overflow-hidden">
                                  {parsedDateInfo ? (
                                    <div className="flex flex-col items-end leading-tight">
                                      <span className="text-xs font-medium text-slate-800 tabular-nums" dir="ltr">
                                        {parsedDateInfo.dateStr}
                                      </span>
                                      <span className="text-[11px] text-slate-400 tabular-nums mt-0.5" dir="ltr">
                                        {parsedDateInfo.timeStr}
                                      </span>
                                    </div>
                                  ) : (
                                    <span className="text-slate-400 text-xs">—</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    );
                  })()}
                </div>

                {/* Fixed bottom bar */}
                <div className="bg-white border-t border-slate-200/80 px-3 py-2 flex flex-wrap items-center justify-end gap-3 text-[13px] font-normal text-slate-700 shrink-0 select-none">
                  <div className="text-[13px] font-normal text-slate-600">
                    מציג 1 - {sortedRecipes.length} מתוך {recipes.length}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'maintenance' && (
          <div className="space-y-8">
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-8 border-b border-stone-200 pb-8">
              <div className="space-y-4 max-w-2xl">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-xs font-bold uppercase tracking-wider">
                  <Wrench className="w-3.5 h-3.5" />
                  תחזוקת מערכת
                </div>
                <h2 className="text-xl font-bold text-stone-900 font-sans">הגדרות ותחזוקה</h2>
                <p className="text-xl text-stone-500 font-medium leading-relaxed">
                  נהל מקדמי אידוי, תוספי מזון, קטגוריות ואלרגנים במקום אחד.
                </p>
              </div>
            </div>

            {/* Maintenance Group Filter (Global Admin) or Group Scope Info (Group User) */}
            {isSuperAdmin ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-amber-50/80 border border-amber-200 rounded-2xl">
                <div className="flex items-center gap-2 text-amber-900">
                  <Users className="w-4 h-4 text-amber-700 shrink-0" />
                  <span className="text-xs font-black">פילטור נתוני תחזוקה לפי קבוצה (ADMIN):</span>
                  <span className="text-[11px] font-medium text-amber-800 hidden md:inline">
                    {maintenanceGroupFilter === 'all'
                      ? 'מציג נתוני מערכת + תוספות מכל הקבוצות (שמירה חדשה תישמר כנתון מערכת)'
                      : maintenanceGroupFilter === 'system'
                        ? 'מציג נתוני מערכת בסיסיים בלבד'
                        : `מציג נתוני מערכת + עדכוני קבוצת "${maintenanceGroupFilter}" (שמירה חדשה תשויך לקבוצה זו)`}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setMaintenanceGroupFilter('all')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                      maintenanceGroupFilter === 'all'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'bg-white text-stone-700 hover:bg-amber-100/60 border border-amber-200'
                    }`}
                  >
                    כל הקבוצות + מערכת
                  </button>
                  <button
                    type="button"
                    onClick={() => setMaintenanceGroupFilter('system')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      maintenanceGroupFilter === 'system'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'bg-white text-stone-700 hover:bg-amber-100/60 border border-amber-200'
                    }`}
                  >
                    נתוני מערכת בלבד
                  </button>
                  {groups.map((g, gIdx) => {
                    const count = groupMaintenanceItems.filter(r => r.group === g.name || r.groupId === g.id).length;
                    const active = maintenanceGroupFilter === g.name;
                    return (
                      <button
                        key={`maint-grp-${g.id || 'g'}-${gIdx}`}
                        type="button"
                        onClick={() => setMaintenanceGroupFilter(g.name)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                          active
                            ? 'bg-amber-600 text-white shadow-xs'
                            : 'bg-white text-stone-700 hover:bg-amber-100/60 border border-amber-200'
                        }`}
                      >
                        <span>{g.name}</span>
                        {count > 0 && (
                          <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-full ${
                            active ? 'bg-amber-700 text-white' : 'bg-stone-100 text-stone-600'
                          }`}>
                            +{count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 px-4 py-2.5 bg-emerald-50/70 border border-emerald-200 rounded-2xl text-xs text-emerald-900 font-bold">
                <Users className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  מציג את נתוני המערכת הבסיסיים יחד עם הנתונים שנוספו או עודכנו בקבוצה שלך (<strong>{currentUserProfile?.group || 'יזמים'}</strong>) בלבד.
                </span>
              </div>
            )}

            <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
              {[
                { id: 'cooking_factors', label: 'מקדמי בישול', icon: Scale },
                { id: 'food_additives', label: 'תוספי מזון', icon: Info },
                { id: 'allergens', label: 'אלרגנים', icon: AlertTriangle },
                { id: 'food_categories', label: 'קטגוריות מזון', icon: Filter },
                { id: 'declarations', label: 'הצהרות וסימונים', icon: FileText },
                { id: 'font_standards', label: 'תקני גודל גופן', icon: Ruler },
                { id: 'minimal_marking', label: 'סימון מזערי', icon: ListOrdered },
                { id: 'regulatory_rules', label: 'כללים', icon: ShieldCheck },
              ].map(sub => (
                <button
                  key={sub.id}
                  onClick={() => setMaintenanceTab(sub.id as any)}
                  className={`flex items-center gap-3 px-6 py-3 rounded-xl font-bold transition-all whitespace-nowrap ${
                    maintenanceTab === sub.id 
                      ? 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-lg shadow-emerald-100' 
                      : 'bg-white border border-slate-200/80 text-stone-500 hover:bg-stone-50'
                  }`}
                >
                  <sub.icon className="w-4 h-4" />
                  {sub.label}
                </button>
              ))}
            </div>

            <div className="bg-white rounded-[2.5rem] border border-slate-200/80 shadow-sm overflow-hidden min-h-[500px]">
              {maintenanceTab === 'cooking_factors' && (
                <CookingFactorsManager
                  isOpen={true}
                  onClose={() => {}}
                  readOnly={!hasPermission('maintenance', 'write')}
                  factorsProp={cookingFactors}
                  groupContext={maintenanceGroupContext}
                />
              )}
              {maintenanceTab === 'food_additives' && (
                <FoodAdditivesManager 
                  additives={foodAdditives} 
                  limits={additiveLimits}
                  categories={foodCategories}
                  isAdmin={isAdmin} 
                  readOnly={!hasPermission('maintenance', 'write')}
                  groupContext={maintenanceGroupContext}
                />
              )}
              {maintenanceTab === 'allergens' && (
                <AllergenManager 
                  allergens={allergens}
                  keywords={allergenKeywords}
                  isAdmin={isAdmin}
                  readOnly={!hasPermission('maintenance', 'write')}
                  groupContext={maintenanceGroupContext}
                />
              )}
              {maintenanceTab === 'food_categories' && (
                <FoodCategoriesManager
                  isOpen={true}
                  onClose={() => {}}
                  readOnly={!hasPermission('maintenance', 'write')}
                  categoriesProp={foodCategories}
                  groupContext={maintenanceGroupContext}
                />
              )}
              {maintenanceTab === 'declarations' && (
                <DeclarationManager
                  readOnly={!hasPermission('maintenance', 'write')}
                  declarationsProp={declarations}
                  groupContext={maintenanceGroupContext}
                />
              )}
              {maintenanceTab === 'font_standards' && <FontMaintenance />}
              {maintenanceTab === 'minimal_marking' && <MinimalMarkingMaintenance />}
              {maintenanceTab === 'regulatory_rules' && (
                <RegulatoryRulesManager 
                  readOnly={!hasPermission('maintenance', 'write')} 
                  currentUserEmail={user?.email || currentUserProfile?.displayName || 'מנהל מערכת'} 
                />
              )}
            </div>
          </div>
        )}

        {activeTab === 'label-check' && (
          <LabelInspector 
            isAdmin={isAdmin}
            isSuperAdmin={isSuperAdmin}
            userGroup={currentUserProfile?.group || 'יזמים'}
            userGroupId={currentUserProfile?.groupId || 'group-entrepreneurs'}
            groups={groups}
            onNavigateToRecipes={(draft) => {
              if (draft) {
                handleSaveRecipe(draft as any);
              }
              setActiveTab('recipes');
            }}
          />
        )}

        {activeTab === 'users' && isAdmin && (
          <div className="space-y-10">
            {/* Notification Toast for Global Settings */}
            {globalSettingsToast && (
              <div className="bg-emerald-600 text-white px-6 py-4 rounded-2xl shadow-xl flex items-center justify-between font-bold text-sm">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-200" />
                  <span>{globalSettingsToast}</span>
                </div>
              </div>
            )}

            {/* Users Header */}
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-8 border-b border-stone-200 pb-10">
              <div className="space-y-3 max-w-2xl">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-xs font-black uppercase tracking-wider">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {isSuperAdmin
                    ? 'ניהול ראשי — כל הקבוצות והמשתמשים (Albert ADMIN)'
                    : `ניהול קבוצת ${currentUserProfile?.group || 'יזמים'} (ADMIN קבוצתי)`}
                </div>
                <h2 className="text-4xl sm:text-5xl font-black text-stone-900 leading-tight">
                  {isSuperAdmin ? 'ניהול משתמשים, קבוצות וגיבוי מערכת' : `ניהול משתמשי קבוצת ${currentUserProfile?.group || 'יזמים'} וגיבוי נתונים`}
                </h2>
                <p className="text-base sm:text-lg text-stone-500 font-medium leading-relaxed">
                  {isSuperAdmin
                    ? 'רק מנהל המערכת הראשי (albert) רואה את כל הקבוצות, יכול לקרוא ולכתוב בכל הקבוצות, וליצור משתמש מסוג ADMIN עבור קבוצה מסוימת בלבד.'
                    : `הנך מוגדר כ-ADMIN עבור קבוצת "${currentUserProfile?.group || 'יזמים'}" בלבד. באפשרותך לנהל את המשתמשים, המתכונים, הרכיבים וגיבויי הנתונים של קבוצה זו.`}
                </p>
              </div>
              
              <div className="flex flex-wrap gap-3 w-full lg:w-auto items-center">
                <button
                  type="button"
                  onClick={() => {
                    setBackupScopeGroup(isSuperAdmin ? 'all' : (currentUserProfile?.group || 'יזמים'));
                    setIsBackupModalOpen(true);
                  }}
                  className="flex-1 lg:flex-none bg-indigo-700 hover:bg-indigo-800 text-white px-5 py-3.5 rounded-2xl font-bold transition-all shadow-lg shadow-indigo-100 flex items-center justify-center gap-2.5 cursor-pointer"
                >
                  <Database className="w-5 h-5" />
                  <span>גיבוי ושחזור מתכונים ורכיבים (BACKUP)</span>
                </button>
                <button 
                  onClick={() => {
                    const defaultGrp = groups.find(g => g.isDefault) || groups[0];
                    setNewUserGroup(
                      isSuperAdmin
                        ? (userManagementGroupFilter !== 'all' ? userManagementGroupFilter : (defaultGrp?.name || 'יזמים'))
                        : (currentUserProfile?.group || defaultGrp?.name || 'יזמים')
                    );
                    setNewUserRole('user');
                    setNewUserAuthMethod('password');
                    setIsAddUserModalOpen(true);
                  }}
                  className="flex-1 lg:flex-none bg-emerald-700 hover:bg-emerald-800 text-white px-6 py-3.5 rounded-2xl font-bold transition-all shadow-lg shadow-emerald-100 flex items-center justify-center gap-2.5 cursor-pointer"
                >
                  <Plus className="w-5 h-5" />
                  <span>הוסף משתמש (Gmail)</span>
                </button>
                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingGroup(null);
                      setGroupFormName('');
                      setGroupFormDescription('');
                      setIsGroupModalOpen(true);
                    }}
                    className="flex-1 lg:flex-none bg-amber-600 hover:bg-amber-700 text-white px-6 py-3.5 rounded-2xl font-bold transition-all shadow-lg shadow-amber-100 flex items-center justify-center gap-2.5 cursor-pointer"
                  >
                    <Users className="w-5 h-5" />
                    <span>הוסף קבוצה חדשה</span>
                  </button>
                )}
                <div className="flex items-center gap-3 bg-white border border-slate-200/80 px-4 py-3 rounded-2xl shadow-sm">
                  <div className="text-center px-2">
                    <p className="text-[10px] font-black text-stone-400 uppercase tracking-widest">
                      {isSuperAdmin ? 'סה"כ משתמשים' : 'משתמשים בקבוצה'}
                    </p>
                    <p className="text-xl font-black text-stone-900 leading-none mt-1">{users.length}</p>
                  </div>
                  {isSuperAdmin && (
                    <>
                      <div className="w-px h-8 bg-stone-200" />
                      <div className="text-center px-2">
                        <p className="text-[10px] font-black text-stone-400 uppercase tracking-widest">סה"כ קבוצות</p>
                        <p className="text-xl font-black text-amber-700 leading-none mt-1">{groups.length}</p>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Dedicated Admin Backup & Restore Summary Card */}
            <div className="bg-gradient-to-l from-indigo-950 via-slate-900 to-indigo-900 text-white rounded-[2.5rem] p-6 sm:p-8 shadow-xl border border-indigo-800/60 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
              <div className="flex items-start gap-4">
                <div className="w-14 h-14 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center shrink-0 text-indigo-300">
                  <Database className="w-7 h-7" />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/30 border border-indigo-400/40 text-indigo-200 text-[10px] font-black uppercase tracking-wider">
                      הרשאת ADMIN בלבד
                    </span>
                    <span className="text-xs font-bold text-indigo-300">
                      {isSuperAdmin ? 'גישה לכל הקבוצות במערכת' : `מוגבל לקבוצת "${currentUserProfile?.group || 'יזמים'}" בלבד`}
                    </span>
                  </div>
                  <h3 className="text-xl sm:text-2xl font-black text-white">
                    גיבוי ושחזור מתכונים ורכיבי הקבוצה (Backup & Restore)
                  </h3>
                  <p className="text-xs sm:text-sm text-indigo-200/90 font-medium max-w-3xl leading-relaxed">
                    גיבוי ממוקד של מתכוני הקבוצה ({backupFilteredRecipes.length}) והרכיבים שנוצרו על ידי משתמשי הקבוצה בלבד ({backupFilteredFoods.length}, ללא מאגרי USDA/משרד הבריאות) — לקובץ מוצפן בסיסמה (AES-256) לשמירה מאובטחת באחסון חיצוני, או כנקודת שחזור מהירה בענן.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setBackupScopeGroup(isSuperAdmin ? (userManagementGroupFilter !== 'all' ? userManagementGroupFilter : 'all') : (currentUserProfile?.group || 'יזמים'));
                    setIsBackupModalOpen(true);
                  }}
                  className="flex-1 lg:flex-none px-5 py-3 bg-white text-indigo-950 hover:bg-indigo-50 rounded-2xl font-black text-xs transition-all flex items-center justify-center gap-2 shadow-md cursor-pointer"
                >
                  <Lock className="w-4 h-4 text-emerald-700" />
                  <span>ייצוא גיבוי מוצפן / העלאת גיבוי</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBackupScopeGroup(isSuperAdmin ? (userManagementGroupFilter !== 'all' ? userManagementGroupFilter : 'all') : (currentUserProfile?.group || 'יזמים'));
                    setIsBackupModalOpen(true);
                  }}
                  className="flex-1 lg:flex-none px-5 py-3 bg-indigo-600 hover:bg-indigo-500 text-white border border-indigo-400/40 rounded-2xl font-black text-xs transition-all flex items-center justify-center gap-2 shadow-md cursor-pointer"
                >
                  <History className="w-4 h-4" />
                  <span>מרכז גיבוי ושחזור ({cloudBackups.length} נקודות ענן)</span>
                </button>
              </div>
            </div>

            {/* 1. Work Groups Management Section (Strictly Main Admin / Albert Only) */}
            {isSuperAdmin && (
            <div className="bg-white border border-stone-200 rounded-[2.5rem] p-6 sm:p-8 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-stone-100">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 border border-amber-200/60 flex items-center justify-center shrink-0">
                    <Users className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-stone-900">כל קבוצות העבודה במערכת ({groups.length})</h3>
                    <p className="text-xs text-stone-500 font-bold mt-0.5">
                      כל משתמש משויך לקבוצת עבודה אחת. לחץ על קבוצה כדי לסנן את רשימת המשתמשים שלה, או הוסף קבוצה חדשה.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingGroup(null);
                    setGroupFormName('');
                    setGroupFormDescription('');
                    setIsGroupModalOpen(true);
                  }}
                  className="px-5 py-2.5 bg-amber-600 text-white rounded-xl font-black text-xs hover:bg-amber-700 transition-all flex items-center gap-2 shadow-sm self-start sm:self-auto cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>הוסף קבוצה חדשה</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {groups.map((g, gIdx) => {
                  const defaultGrp = groups.find(grp => grp.isDefault) || groups[0];
                  const isDefaultGroup = Boolean(g.isDefault || (defaultGrp && g.id === defaultGrp.id));
                  const groupMembers = users.filter(u => {
                    const resolvedGrp = (u.group && groups.some(grp => grp.name === u.group))
                      ? u.group
                      : (u.group || defaultGrp?.name || 'יזמים');
                    return resolvedGrp === g.name || u.groupId === g.id;
                  });
                  const isSelectedFilter = userManagementGroupFilter === g.name;

                  return (
                    <div
                      key={`group-mgr-card-${g.id || 'grp'}-${gIdx}`}
                      onClick={() => setUserManagementGroupFilter(isSelectedFilter ? 'all' : g.name)}
                      className={`p-5 rounded-2xl border transition-all flex flex-col justify-between space-y-4 cursor-pointer ${
                        isSelectedFilter
                          ? 'bg-amber-50/70 border-amber-400 ring-2 ring-amber-400/20 shadow-sm'
                          : 'bg-stone-50/70 border-stone-200/80 hover:border-amber-300 hover:bg-white'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-black text-base text-stone-900">קבוצת {g.name}</span>
                              {isDefaultGroup ? (
                                <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-200">
                                  ברירת מחדל
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSetDefaultGroup(g.id, g.name);
                                  }}
                                  className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-stone-200/70 hover:bg-amber-100 text-stone-600 hover:text-amber-800 transition-colors cursor-pointer"
                                  title="הגדר קבוצה זו כברירת מחדל למשתמשים חדשים"
                                >
                                  קבע כברירת מחדל
                                </button>
                              )}
                            </div>
                            <p className="text-xs text-stone-500 font-medium mt-1 line-clamp-2">
                              {g.description || (g.name === 'יזמים' ? 'קבוצת ברירת מחדל ליזמים ומשתמשים כלליים' : `קבוצת עבודה ארגונית (${g.name})`)}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              title="ערוך שם ותיאור הקבוצה"
                              onClick={() => {
                                setEditingGroup(g);
                                setGroupFormName(g.name);
                                setGroupFormDescription(g.description || '');
                                setIsGroupModalOpen(true);
                              }}
                              className="px-2.5 py-1.5 text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200/80 rounded-xl transition-all flex items-center gap-1 text-xs font-black cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5 text-amber-600" />
                              <span>ערוך</span>
                            </button>
                            {groups.length > 1 && (
                              <button
                                type="button"
                                title="מחק קבוצה והעבר את המשתמשים והמתכונים לקבוצה הפעילה"
                                onClick={() => handleDeleteGroup(g.id, g.name)}
                                className="p-1.5 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Preview of assigned users in this group with direct Group Admin badge & quick toggle */}
                        <div className="pt-2 space-y-2" onClick={(e) => e.stopPropagation()}>
                          {groupMembers.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {groupMembers.slice(0, 6).map((member, mIdx) => {
                                const isMemberSuper = member.email?.toLowerCase() === '061albert@gmail.com';
                                const isMemberGrpAdmin = member.role === 'group_admin' || member.role === 'admin';
                                return (
                                  <span
                                    key={`grp-mem-${g.id}-${member.id || mIdx}`}
                                    className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-lg border ${
                                      isMemberSuper
                                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                        : isMemberGrpAdmin
                                          ? 'bg-indigo-50 border-indigo-200 text-indigo-800'
                                          : 'bg-white border-stone-200 text-stone-700'
                                    }`}
                                  >
                                    {isMemberGrpAdmin || isMemberSuper ? (
                                      <ShieldCheck className="w-3 h-3 text-indigo-600 shrink-0" />
                                    ) : (
                                      <UserIcon className="w-3 h-3 text-amber-600 shrink-0" />
                                    )}
                                    <span className="truncate max-w-[110px]">{member.displayName || member.email?.split('@')[0] || 'משתמש'}</span>
                                    {!isMemberSuper && (
                                      <button
                                        type="button"
                                        onClick={() => handleToggleGroupAdminRole(member)}
                                        title={isMemberGrpAdmin ? 'הסר ממנהל קבוצה' : 'הפוך למנהל קבוצה'}
                                        className={`mr-0.5 px-1.5 py-0.2 rounded text-[9px] font-black transition-colors cursor-pointer ${
                                          isMemberGrpAdmin
                                            ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                                            : 'bg-stone-100 text-stone-600 hover:bg-indigo-100 hover:text-indigo-800'
                                        }`}
                                      >
                                        {isMemberGrpAdmin ? 'מנהל' : '+מנהל'}
                                      </button>
                                    )}
                                  </span>
                                );
                              })}
                              {groupMembers.length > 6 && (
                                <span className="text-[11px] font-black text-stone-500 px-1.5 py-0.5">
                                  +{groupMembers.length - 6} נוספים
                                </span>
                              )}
                            </div>
                          ) : (
                            <p className="text-[11px] text-stone-400 font-medium italic">אין משתמשים משויכים לקבוצה זו כעת</p>
                          )}
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-stone-200/60 flex items-center justify-between gap-2 text-xs">
                        <span className="text-stone-500 font-bold truncate">
                          {isSelectedFilter ? 'מציג משתמשי קבוצה זו בלבד' : 'לחץ לסינון משתמשי הקבוצה'}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => {
                              setBackupScopeGroup(g.name);
                              setIsBackupModalOpen(true);
                            }}
                            title={`גיבוי ושחזור לקבוצת ${g.name} בלבד`}
                            className="px-2 py-0.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-black text-[11px] flex items-center gap-1 cursor-pointer"
                          >
                            <Database className="w-3 h-3" />
                            <span>גיבוי</span>
                          </button>
                          <span className="font-black text-stone-800 bg-white px-2.5 py-0.5 rounded-lg border border-stone-200/60">
                            {groupMembers.length} משתמשים
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            )}

            {/* 2. Users List & Per-User Group Assignment Section */}
            <div className="space-y-6">
              <div className="bg-white border border-stone-200 rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                {isSuperAdmin ? (
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-black text-stone-700 flex items-center gap-1.5 ml-2">
                      <Users className="w-4 h-4 text-emerald-600" />
                      <span>סינון משתמשים לפי קבוצה:</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setUserManagementGroupFilter('all')}
                      className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                        userManagementGroupFilter === 'all'
                          ? 'bg-stone-900 text-white shadow-sm'
                          : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                      }`}
                    >
                      כל הקבוצות ({users.length})
                    </button>
                    {groups.map((g, idx) => {
                      const defaultGrp = groups.find(grp => grp.isDefault) || groups[0];
                      const count = users.filter(u => {
                        const resolvedGrp = (u.group && groups.some(grp => grp.name === u.group))
                          ? u.group
                          : (u.group || defaultGrp?.name || 'יזמים');
                        return resolvedGrp === g.name || u.groupId === g.id;
                      }).length;
                      return (
                        <button
                          key={`usr-filter-grp-${g.id || idx}`}
                          type="button"
                          onClick={() => setUserManagementGroupFilter(g.name)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                            userManagementGroupFilter === g.name
                              ? 'bg-amber-600 text-white shadow-sm'
                              : 'bg-amber-50/70 text-amber-900 border border-amber-200/80 hover:bg-amber-100'
                          }`}
                        >
                          <span>קבוצת {g.name}</span>
                          <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                            userManagementGroupFilter === g.name ? 'bg-amber-700 text-white' : 'bg-white text-amber-800'
                          }`}>
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex items-center gap-2.5">
                    <span className="px-3.5 py-2 rounded-xl bg-amber-50 text-amber-900 border border-amber-200 text-xs font-black flex items-center gap-2">
                      <Users className="w-4 h-4 text-amber-600" />
                      <span>משתמשי קבוצת {currentUserProfile?.group || 'יזמים'} ({users.length})</span>
                    </span>
                  </div>
                )}

                <div className="relative w-full lg:w-80">
                  <Search className="w-4 h-4 text-stone-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={userManagementSearchTerm}
                    onChange={(e) => setUserManagementSearchTerm(e.target.value)}
                    placeholder="חפש משתמש לפי שם, אימייל או קבוצה..."
                    className="w-full pr-10 pl-8 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold text-stone-800 focus:bg-white focus:border-emerald-500 outline-none transition-all"
                  />
                  {userManagementSearchTerm && (
                    <button
                      type="button"
                      onClick={() => setUserManagementSearchTerm('')}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* One-time credentials handoff card after Admin creates/updates a password user */}
              {createdUserCredentialsBanner && (
                <div className="p-5 rounded-3xl bg-emerald-50 border-2 border-emerald-300 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-emerald-900 font-black text-sm">
                      <KeyRound className="w-4 h-4 text-emerald-700" />
                      <span>פרטי התחברות חד-פעמיים עבור {createdUserCredentialsBanner.displayName} (קבוצת {createdUserCredentialsBanner.group})</span>
                    </div>
                    <p className="text-xs text-emerald-800 font-bold">
                      הסיסמה נשמרה במסד הנתונים בצורה מוצפנת (scrypt) בלבד ולא תוצג שוב לאחר סגירת הודעה זו. העתק ומסור למשתמש:
                    </p>
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <span className="px-3 py-1.5 bg-white border border-emerald-200 rounded-xl text-xs font-mono font-black text-stone-900" dir="ltr">
                        Username: {createdUserCredentialsBanner.username}
                      </span>
                      <span className="px-3 py-1.5 bg-white border border-emerald-200 rounded-xl text-xs font-mono font-black text-stone-900" dir="ltr">
                        Password: {createdUserCredentialsBanner.password}
                      </span>
                      {createdUserCredentialsBanner.linkedGmail && (
                        <span className="px-3 py-1.5 bg-white border border-emerald-200 rounded-xl text-xs font-mono font-black text-stone-900" dir="ltr">
                          Gmail: {createdUserCredentialsBanner.linkedGmail}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const gmailLine = createdUserCredentialsBanner.linkedGmail ? `\nGmail: ${createdUserCredentialsBanner.linkedGmail}` : '';
                        const text = `פרטי התחברות ל-NutriCalc Pro (קבוצת ${createdUserCredentialsBanner.group}):\nשם משתמש: ${createdUserCredentialsBanner.username}\nסיסמה: ${createdUserCredentialsBanner.password}${gmailLine}`;
                        navigator.clipboard.writeText(text);
                        setToast({ message: 'פרטי ההתחברות הועתקו ללוח', type: 'success' });
                        setTimeout(() => setToast(null), 2500);
                      }}
                      className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>העתק פרטים</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCreatedUserCredentialsBanner(null)}
                      className="px-3 py-2.5 bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-200 rounded-xl text-xs font-black cursor-pointer"
                    >
                      סגור
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
                {users
                  .filter(u => {
                    // Hide duplicate shadow Gmail profile when primary combined account is shown
                    if (u.isLinkedGmailProfile && u.linkedPasswordUid && users.some(p => (p.uid || p.id) === u.linkedPasswordUid)) {
                      return false;
                    }
                    const defaultGrp = groups.find(grp => grp.isDefault) || groups[0];
                    const resolvedGrp = (u.group && groups.some(grp => grp.name === u.group))
                      ? u.group
                      : (u.group || defaultGrp?.name || 'יזמים');
                    if (userManagementGroupFilter !== 'all' && resolvedGrp !== userManagementGroupFilter && u.groupId !== userManagementGroupFilter) {
                      return false;
                    }
                    if (userManagementSearchTerm.trim()) {
                      const q = userManagementSearchTerm.trim().toLowerCase();
                      const matchName = (u.displayName || '').toLowerCase().includes(q);
                      const matchEmail = (u.email || '').toLowerCase().includes(q);
                      const matchLinkedGmail = (u.linkedGmail || '').toLowerCase().includes(q);
                      const matchUsername = (u.username || extractUsernameFromEmail(u.email)).toLowerCase().includes(q);
                      const matchGroup = resolvedGrp.toLowerCase().includes(q);
                      return matchName || matchEmail || matchLinkedGmail || matchUsername || matchGroup;
                    }
                    return true;
                  })
                  .map((u, uIdx) => {
                    const defaultGrp = groups.find(g => g.isDefault) || groups[0];
                    const userResolvedGroup = (u.group && groups.some(g => g.name === u.group))
                      ? u.group
                      : (u.group || defaultGrp?.name || 'יזמים');
                    const isPasswordUser = u.authMethod === 'password' || u.authMethod === 'both' || isInternalUsernameEmail(u.email);
                    const resolvedUsername = u.username || extractUsernameFromEmail(u.email);

                    return (
                      <div key={`user-mgmt-${u.uid || u.id || 'u'}-${uIdx}`} className="bg-white border border-stone-200 rounded-[2rem] p-7 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between gap-4 mb-5">
                            <div className="flex items-center gap-4 min-w-0">
                              {u.photoURL ? (
                                <img 
                                  src={u.photoURL} 
                                  alt={u.displayName || ''} 
                                  className="w-14 h-14 rounded-2xl border-2 border-stone-50 shadow-sm shrink-0"
                                  referrerPolicy="no-referrer"
                                />
                              ) : (
                                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${isPasswordUser ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-stone-100 text-stone-400'}`}>
                                  {isPasswordUser ? <KeyRound className="w-6 h-6" /> : <UserIcon className="w-7 h-7" />}
                                </div>
                              )}
                              <div className="min-w-0">
                                <h3 className="text-lg font-black text-stone-900 leading-tight truncate">{u.displayName || resolvedUsername || (u.email ? u.email.split('@')[0] : 'משתמש')}</h3>
                                {isPasswordUser ? (
                                  <div className="space-y-1 mt-0.5">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="text-xs text-emerald-700 font-mono font-black" dir="ltr">@{resolvedUsername}</span>
                                      <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                                        {u.linkedGmail ? 'סיסמה + Gmail' : 'שם משתמש וסיסמה'}
                                      </span>
                                    </div>
                                    {u.linkedGmail && (
                                      <p className="text-[11px] text-stone-500 font-bold truncate" dir="ltr">{u.linkedGmail}</p>
                                    )}
                                  </div>
                                ) : (
                                  <p className="text-xs text-stone-400 font-bold truncate mt-0.5" dir="ltr">{u.email}</p>
                                )}
                              </div>
                            </div>
                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest shrink-0 ${
                              u.email?.toLowerCase() === '061albert@gmail.com'
                                ? 'bg-emerald-700 text-white border border-emerald-800 shadow-xs'
                                : (u.role === 'group_admin' || u.role === 'admin')
                                  ? 'bg-indigo-100 text-indigo-800 border border-indigo-200'
                                  : 'bg-stone-100 text-stone-600'
                            }`}>
                              {u.email?.toLowerCase() === '061albert@gmail.com'
                                ? 'ADMIN ראשי (כל הקבוצות)'
                                : (u.role === 'group_admin' || u.role === 'admin')
                                  ? `ADMIN קבוצת ${userResolvedGroup}`
                                  : 'משתמש'}
                            </span>
                          </div>

                          {/* Prominent Per-User Group Assignment Box */}
                          <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/90 mb-5 space-y-2">
                            <div className="flex items-center justify-between">
                              <label className="text-xs font-black text-amber-950 flex items-center gap-1.5">
                                <Users className="w-4 h-4 text-amber-700" />
                                <span>שיוך המשתמש לקבוצת עבודה:</span>
                              </label>
                              <span className="text-[10px] font-bold text-amber-700 bg-white/80 px-2 py-0.5 rounded-md border border-amber-200/60">
                                {isSuperAdmin ? 'שיוך אישי' : 'קבוצה קבועה'}
                              </span>
                            </div>
                            <select
                              value={userResolvedGroup}
                              disabled={!isSuperAdmin}
                              onChange={(e) => handleQuickAssignUserGroup(u.id || u.uid, e.target.value)}
                              className="w-full px-3.5 py-2.5 rounded-xl text-xs font-black bg-white text-stone-900 border border-amber-300 shadow-2xs focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed"
                            >
                              {groups.map((g, gIdx) => (
                                <option key={`user-grp-${u.id || u.uid || uIdx}-${g.id || 'g'}-${gIdx}`} value={g.name}>
                                  קבוצת {g.name}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="space-y-2.5 text-xs">
                            <div className="flex justify-between items-center py-2 border-b border-stone-100">
                              <span className="text-[11px] font-black text-stone-400">סטטוס חשבון</span>
                              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                                u.status === 'suspended' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
                              }`}>
                                {u.status === 'suspended' ? 'מושהה' : 'פעיל'}
                              </span>
                            </div>
                            <div className="flex justify-between items-center py-2 border-b border-stone-100">
                              <span className="text-[11px] font-black text-stone-400">התחברות אחרונה</span>
                              <span className="text-xs font-bold text-stone-600">
                                {u.lastLogin?.toDate ? u.lastLogin.toDate().toLocaleString('he-IL') : 'טרם התחבר'}
                              </span>
                            </div>
                            <div className="flex justify-between items-center py-2 border-b border-stone-100">
                              <span className="text-[11px] font-black text-stone-400">מתכונים שנבנו</span>
                              <span className={`text-xs font-bold ${
                                u.recipeCreationLimit !== null && u.recipeCreationLimit !== undefined && recipes.filter(r => r.userId === u.uid || r.userId === u.id).length >= u.recipeCreationLimit
                                  ? 'text-red-500 font-black'
                                  : 'text-stone-700'
                              }`}>
                                {recipes.filter(r => r.userId === u.uid || r.userId === u.id).length} מתכונים
                                {u.recipeCreationLimit !== null && u.recipeCreationLimit !== undefined ? ` (מתוך ${u.recipeCreationLimit})` : ''}
                              </span>
                            </div>
                            <div className="flex justify-between items-center py-2">
                              <span className="text-[11px] font-black text-stone-400">רכיבים שהתווספו</span>
                              <span className="text-xs font-bold text-stone-700">
                                {foods.filter(f => f.userId === u.uid || f.userId === u.id).length} רכיבים
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="pt-5 mt-4 border-t border-stone-100 flex flex-col gap-2">
                          {u.email?.toLowerCase() !== '061albert@gmail.com' && (u.id || u.uid) !== user?.uid && (
                            <button
                              type="button"
                              onClick={() => handleToggleGroupAdminRole(u)}
                              className={`w-full py-2.5 rounded-xl font-black text-xs transition-all flex items-center justify-center gap-2 cursor-pointer border ${
                                (u.role === 'group_admin' || u.role === 'admin')
                                  ? 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100'
                                  : 'bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700 shadow-xs'
                              }`}
                            >
                              <ShieldCheck className="w-4 h-4" />
                              <span>
                                {(u.role === 'group_admin' || u.role === 'admin')
                                  ? `הסר ממנהל קבוצת ${userResolvedGroup}`
                                  : `הפוך למנהל קבוצת ${userResolvedGroup}`}
                              </span>
                            </button>
                          )}
                          <div className="flex items-center gap-2">
                            <button 
                              onClick={() => setUserToEditPermissions(u)}
                              className="flex-1 py-2.5 bg-stone-900 text-white rounded-xl font-bold text-xs hover:bg-stone-800 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                            >
                              <Settings className="w-4 h-4" />
                              <span>ניהול והרשאות</span>
                            </button>
                            {u.email?.toLowerCase() !== '061albert@gmail.com' && (u.id || u.uid) !== user?.uid && (isSuperAdmin || (u.role !== 'group_admin' && u.role !== 'admin')) && (
                              <button
                                type="button"
                                onClick={() => handleDeleteUser(u.id || u.uid)}
                                title="הסר משתמש מהקבוצה"
                                className="px-3 py-2.5 bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                                <span>הסר</span>
                              </button>
                            )}
                          </div>
                          <button 
                            onClick={() => {
                              setSelectedUserActivity(u);
                              setUserActivityActiveTab('recipes');
                            }}
                            className="w-full py-2.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl font-bold text-xs hover:bg-emerald-100 transition-all flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <List className="w-4 h-4" />
                            <span>הצג פעילות משתמש</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>

            {/* 3. Global User Settings Section - Strictly Main Admin Controls */}
            {isSuperAdmin && (
            <div className="bg-white border border-slate-200/80 rounded-[2.5rem] p-8 md:p-10 shadow-sm space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-100 pb-6">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 bg-amber-50 rounded-2xl flex items-center justify-center text-amber-600 border border-amber-100/50 shadow-sm">
                    <Sliders className="w-7 h-7" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-black text-stone-900">הגדרות גורפות לכל המשתמשים במערכת</h3>
                    <p className="text-sm text-stone-500 font-medium">קבע כללים ומגבלות גורפות שיחולו באופן מיידי על כלל המשתמשים במערכת (מנהל בלבד)</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => handleSaveGlobalUserSettings(globalUserSettings)}
                    disabled={isSavingGlobalSettings}
                    className="bg-emerald-700 hover:bg-emerald-800 text-white px-8 py-3.5 rounded-2xl font-bold text-sm transition-all shadow-md shadow-emerald-100 flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    {isSavingGlobalSettings ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>שומר...</span>
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4" />
                        <span>שמור הגדרות גורפות</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {/* Toggle 1: Quick Label Hide */}
                <div className={`p-6 rounded-2xl border transition-all ${
                  globalUserSettings.hideQuickLabel 
                    ? 'bg-amber-50/70 border-amber-300 shadow-sm' 
                    : 'bg-stone-50/50 border-stone-200 hover:border-stone-300'
                }`}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className={`p-2.5 rounded-xl ${globalUserSettings.hideQuickLabel ? 'bg-amber-500 text-white' : 'bg-stone-200 text-stone-600'}`}>
                        <Sparkles className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-extrabold text-stone-900 text-base">הסתרת "תווית מהירה"</h4>
                        <p className="text-xs text-stone-500 font-medium mt-0.5">Quick Label Visibility</p>
                      </div>
                    </div>
                    
                    <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-1">
                      <input
                        type="checkbox"
                        checked={!!globalUserSettings.hideQuickLabel}
                        onChange={(e) => {
                          const updated = { ...globalUserSettings, hideQuickLabel: e.target.checked };
                          setGlobalUserSettings(updated);
                        }}
                        className="sr-only peer"
                      />
                      <div className="w-12 h-6 bg-stone-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-0 peer-checked:after:-translate-x-6 peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:right-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-600"></div>
                    </label>
                  </div>

                  <p className="text-xs text-stone-600 leading-relaxed font-medium mt-4">
                    {globalUserSettings.hideQuickLabel 
                      ? 'אפשרות "תווית מהירה" מוסתרת כעת בסרגל הצדי ובמפרט אצל כל המשתמשים במערכת.'
                      : 'אפשרות "תווית מהירה" מוצגת ונגישה בסרגל הכלים לכל המשתמשים.'}
                  </p>
                  <div className="mt-3 pt-3 border-t border-stone-200/60 flex items-center gap-1.5 text-[11px] font-bold text-stone-500">
                    <EyeOff className="w-3.5 h-3.5 text-amber-600" />
                    <span>הגדרה גורפת לכל המשתמשים</span>
                  </div>
                </div>

                {/* Toggle 2: Restrict Foods Module */}
                <div className={`p-6 rounded-2xl border transition-all ${
                  globalUserSettings.hideFoodsModuleForUsers 
                    ? 'bg-blue-50/70 border-blue-300 shadow-sm' 
                    : 'bg-stone-50/50 border-stone-200 hover:border-stone-300'
                }`}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className={`p-2.5 rounded-xl ${globalUserSettings.hideFoodsModuleForUsers ? 'bg-blue-600 text-white' : 'bg-stone-200 text-stone-600'}`}>
                        <Database className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-extrabold text-stone-900 text-base">הסתרת מאגר הרכיבים</h4>
                        <p className="text-xs text-stone-500 font-medium mt-0.5">Restrict Food Repository</p>
                      </div>
                    </div>
                    
                    <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-1">
                      <input
                        type="checkbox"
                        checked={!!globalUserSettings.hideFoodsModuleForUsers}
                        onChange={(e) => {
                          const updated = { ...globalUserSettings, hideFoodsModuleForUsers: e.target.checked };
                          setGlobalUserSettings(updated);
                        }}
                        className="sr-only peer"
                      />
                      <div className="w-12 h-6 bg-stone-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-0 peer-checked:after:-translate-x-6 peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:right-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                    </label>
                  </div>

                  <p className="text-xs text-stone-600 leading-relaxed font-medium mt-4">
                    {globalUserSettings.hideFoodsModuleForUsers 
                      ? 'מאגר הרכיבים מוסתר עבור משתמשים רגילים ומוצג למנהלים בלבד.'
                      : 'מאגר הרכיבים נגיש לכל המשתמשים בהתאם להרשאות האישיות.'}
                  </p>
                  <div className="mt-3 pt-3 border-t border-stone-200/60 flex items-center gap-1.5 text-[11px] font-bold text-stone-500">
                    <Lock className="w-3.5 h-3.5 text-blue-600" />
                    <span>חסימת גישה למשתמשים רגילים</span>
                  </div>
                </div>

                {/* Toggle 3: Disable Export PDF */}
                <div className={`p-6 rounded-2xl border transition-all ${
                  globalUserSettings.disableExportForUsers 
                    ? 'bg-rose-50/70 border-rose-300 shadow-sm' 
                    : 'bg-stone-50/50 border-stone-200 hover:border-stone-300'
                }`}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className={`p-2.5 rounded-xl ${globalUserSettings.disableExportForUsers ? 'bg-rose-600 text-white' : 'bg-stone-200 text-stone-600'}`}>
                        <FileDown className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-extrabold text-stone-900 text-base">חסימת ייצוא PDF</h4>
                        <p className="text-xs text-stone-500 font-medium mt-0.5">Disable Export Downloads</p>
                      </div>
                    </div>
                    
                    <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-1">
                      <input
                        type="checkbox"
                        checked={!!globalUserSettings.disableExportForUsers}
                        onChange={(e) => {
                          const updated = { ...globalUserSettings, disableExportForUsers: e.target.checked };
                          setGlobalUserSettings(updated);
                        }}
                        className="sr-only peer"
                      />
                      <div className="w-12 h-6 bg-stone-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-0 peer-checked:after:-translate-x-6 peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:right-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-rose-600"></div>
                    </label>
                  </div>

                  <p className="text-xs text-stone-600 leading-relaxed font-medium mt-4">
                    {globalUserSettings.disableExportForUsers 
                      ? 'ייצוא קובצי PDF ומפרטים מורדים חסום למשתמשים רגילים.'
                      : 'אפשרות ייצוא דוחות וקובצי PDF זמינה לכל המשתמשים.'}
                  </p>
                  <div className="mt-3 pt-3 border-t border-stone-200/60 flex items-center gap-1.5 text-[11px] font-bold text-stone-500">
                    <ShieldCheck className="w-3.5 h-3.5 text-rose-600" />
                    <span>אבטחת הורדת מפרטים</span>
                  </div>
                </div>

                {/* Input 4: Default Recipe Limit */}
                <div className="p-6 bg-stone-50/50 rounded-2xl border border-stone-200 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-emerald-100 text-emerald-700 rounded-xl">
                      <BookOpen className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-extrabold text-stone-900 text-base">מגבלת מתכונים ברירת מחדל</h4>
                      <p className="text-xs text-stone-500 font-medium">Default Recipe Creation Limit</p>
                    </div>
                  </div>

                  <div className="pt-2">
                    <select
                      value={globalUserSettings.defaultRecipeLimit === null ? 'unlimited' : globalUserSettings.defaultRecipeLimit}
                      onChange={(e) => {
                        const val = e.target.value === 'unlimited' ? null : parseInt(e.target.value, 10);
                        setGlobalUserSettings({ ...globalUserSettings, defaultRecipeLimit: val });
                      }}
                      className="w-full bg-white border border-stone-200 rounded-xl px-4 py-2.5 font-bold text-sm text-stone-800 focus:ring-2 focus:ring-emerald-500 outline-none"
                    >
                      <option value="unlimited">ללא הגבלה (אינסוף מתכונים)</option>
                      <option value="5">מגבלה של 5 מתכונים</option>
                      <option value="10">מגבלה של 10 מתכונים</option>
                      <option value="25">מגבלה של 25 מתכונים</option>
                      <option value="50">מגבלה של 50 מתכונים</option>
                      <option value="100">מגבלה של 100 מתכונים</option>
                    </select>
                  </div>
                  <p className="text-[11px] text-stone-500 font-medium">
                    תקרת יצירת מתכונים למשתמשים במערכת, אלא אם הוגדר אחרת בפרופיל האישי.
                  </p>
                </div>

                {/* Toggle 5: Admin Approval */}
                <div className={`p-6 rounded-2xl border transition-all ${
                  globalUserSettings.requireAdminRecipeApproval 
                    ? 'bg-purple-50/70 border-purple-300 shadow-sm' 
                    : 'bg-stone-50/50 border-stone-200 hover:border-stone-300'
                }`}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className={`p-2.5 rounded-xl ${globalUserSettings.requireAdminRecipeApproval ? 'bg-purple-600 text-white' : 'bg-stone-200 text-stone-600'}`}>
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-extrabold text-stone-900 text-base">דרישת אישור מנהל</h4>
                        <p className="text-xs text-stone-500 font-medium mt-0.5">Require Admin Approval</p>
                      </div>
                    </div>
                    
                    <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-1">
                      <input
                        type="checkbox"
                        checked={!!globalUserSettings.requireAdminRecipeApproval}
                        onChange={(e) => {
                          const updated = { ...globalUserSettings, requireAdminRecipeApproval: e.target.checked };
                          setGlobalUserSettings(updated);
                        }}
                        className="sr-only peer"
                      />
                      <div className="w-12 h-6 bg-stone-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-0 peer-checked:after:-translate-x-6 peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:right-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600"></div>
                    </label>
                  </div>

                  <p className="text-xs text-stone-600 leading-relaxed font-medium mt-4">
                    {globalUserSettings.requireAdminRecipeApproval 
                      ? 'מתכונים שנוצרו על ידי משתמשים יידרשו אישור מנהל לפני פרסומם.'
                      : 'מתכונים שנוצרו מאושרים ופעילים באופן אוטומטי.'}
                  </p>
                </div>

                {/* Toggle: Disable Serving Scenario */}
                <div className={`p-6 rounded-2xl border transition-all ${
                  globalUserSettings.disableServingScenarioForUsers 
                    ? 'bg-amber-50/70 border-amber-300 shadow-sm' 
                    : 'bg-stone-50/50 border-stone-200 hover:border-stone-300'
                }`}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className={`p-2.5 rounded-xl ${globalUserSettings.disableServingScenarioForUsers ? 'bg-amber-600 text-white' : 'bg-stone-200 text-stone-600'}`}>
                        <EyeOff className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-extrabold text-stone-900 text-base">ביטול תרחיש מנה</h4>
                        <p className="text-xs text-stone-500 font-medium mt-0.5">Disable Serving Scenario Column</p>
                      </div>
                    </div>
                    
                    <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-1">
                      <input
                        type="checkbox"
                        checked={!!globalUserSettings.disableServingScenarioForUsers}
                        onChange={(e) => {
                          const updated = { ...globalUserSettings, disableServingScenarioForUsers: e.target.checked };
                          setGlobalUserSettings(updated);
                        }}
                        className="sr-only peer"
                      />
                      <div className="w-12 h-6 bg-stone-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-0 peer-checked:after:-translate-x-6 peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:right-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-600"></div>
                    </label>
                  </div>

                  <p className="text-xs text-stone-600 leading-relaxed font-medium mt-4">
                    {globalUserSettings.disableServingScenarioForUsers 
                      ? 'עמודת תרחיש מנה מוסתרת כעת מטבלת המתכון למשתמשים רגילים.'
                      : 'עמודת תרחיש מנה מוצגת כרגיל בטבלת המתכון למשתמשים.'}
                  </p>
                </div>

                {/* Input: Standard Name for Ingredients */}
                <div className={`p-6 rounded-2xl border transition-all ${
                  globalUserSettings.allowStandardNameForUsers 
                    ? 'bg-blue-50/40 border-blue-200' 
                    : 'bg-stone-50/50 border-stone-200 hover:border-stone-300'
                }`}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className={`p-2.5 rounded-xl ${globalUserSettings.allowStandardNameForUsers ? 'bg-blue-600 text-white' : 'bg-stone-200 text-stone-600'}`}>
                        <Tag className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-extrabold text-stone-900 text-base">הוספת שם תקני לרכיבים</h4>
                        <p className="text-xs text-stone-500 font-medium mt-0.5">Allow Standard Name for Ingredients (Default: Disabled)</p>
                      </div>
                    </div>
                    
                    <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-1">
                      <input
                        type="checkbox"
                        checked={!!globalUserSettings.allowStandardNameForUsers}
                        onChange={(e) => {
                          const updated = { ...globalUserSettings, allowStandardNameForUsers: e.target.checked };
                          setGlobalUserSettings(updated);
                        }}
                        className="sr-only peer"
                      />
                      <div className="w-12 h-6 bg-stone-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-0 peer-checked:after:-translate-x-6 peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:right-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                    </label>
                  </div>

                  <p className="text-xs text-stone-600 leading-relaxed font-medium mt-4">
                    {globalUserSettings.allowStandardNameForUsers 
                      ? 'הוספת שם תקני מאופשרת כעת למשתמשים בטבלת רשימת הרכיבים.'
                      : 'ברירת מחדל: לא ניתן להוסיף שם תקני לרכיבים. שם תקני מוסתר מטבלת הרכיבים והרווחים בעמודה מצומצמים.'}
                  </p>
                </div>

                {/* Toggle: Allow Ingredient Nutrient & Vitamin Overrides */}
                <div className={`p-6 rounded-2xl border transition-all ${
                  globalUserSettings.allowIngredientNutrientOverrides 
                    ? 'bg-emerald-50/40 border-emerald-300 shadow-xs' 
                    : 'bg-stone-50/50 border-stone-200 hover:border-stone-300'
                }`}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className={`p-2.5 rounded-xl ${globalUserSettings.allowIngredientNutrientOverrides ? 'bg-emerald-600 text-white' : 'bg-stone-200 text-stone-600'}`}>
                        <Sliders className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-extrabold text-stone-900 text-base">עדכון ערכים תזונתיים וויטמינים ברכיבים</h4>
                        <p className="text-xs text-stone-500 font-medium mt-0.5">Ingredient Nutrient & Vitamin Overrides</p>
                      </div>
                    </div>
                    
                    <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-1">
                      <input
                        type="checkbox"
                        checked={!!globalUserSettings.allowIngredientNutrientOverrides}
                        onChange={(e) => {
                          const updated = { ...globalUserSettings, allowIngredientNutrientOverrides: e.target.checked };
                          setGlobalUserSettings(updated);
                        }}
                        className="sr-only peer"
                      />
                      <div className="w-12 h-6 bg-stone-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-0 peer-checked:after:-translate-x-6 peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:right-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                    </label>
                  </div>

                  <p className="text-xs text-stone-600 leading-relaxed font-medium mt-4">
                    {globalUserSettings.allowIngredientNutrientOverrides 
                      ? 'מאופשר: משתמשים יכולים לעדכן את ערכי הרכיבים ל-100 גרם בטבלת רשימת הרכיבים (בתוך מסגרת). מחיקת ערך ששונה תשחזר מיידית את הערך המקורי של הרכיב.'
                      : 'ברירת מחדל (כבוי): לא ניתן לעדכן. הערכים התזונתיים והויטמינים ל-100 גרם מתוך הרכיבים מוצגים ללא מסגרת.'}
                  </p>
                </div>

                {/* Input 6: System Notice Banner */}
                <div className="p-6 bg-stone-50/50 rounded-2xl border border-stone-200 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-amber-100 text-amber-800 rounded-xl">
                      <Megaphone className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-extrabold text-stone-900 text-base">הודעה גורפת במערכת</h4>
                      <p className="text-xs text-stone-500 font-medium">System Announcement Banner</p>
                    </div>
                  </div>

                  <input
                    type="text"
                    placeholder="הכנס הודעה בולטת שתופיע בראש המסך (אופציונלי)..."
                    value={globalUserSettings.systemNoticeBanner || ''}
                    onChange={(e) => {
                      setGlobalUserSettings({ ...globalUserSettings, systemNoticeBanner: e.target.value });
                    }}
                    className="w-full bg-white border border-stone-200 rounded-xl px-4 py-2.5 text-xs font-bold text-stone-800 focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                  <p className="text-[11px] text-stone-500 font-medium">
                    הודעה זו תופיע באופן בולט בראש המסך לכל המשתמשים הרשומים.
                  </p>
                </div>
              </div>
            </div>
            )}
          </div>
        )}

        {activeTab === 'settings' && (
          <SaaSSettings 
            isAdmin={isAdmin} 
            isSuperAdmin={isSuperAdmin}
            currentUserProfile={currentUserProfile}
            userRecipesCount={recipes.filter(r => r.userId === user?.uid).length}
            groups={groups}
            onNavigateToUsers={() => setActiveTab('users')}
          />
        )}

        {activeTab === 'tickets' && (
          <TicketsManager 
            isAdmin={isAdmin} 
            isSuperAdmin={isSuperAdmin}
            recipes={recipes}
            systemUsers={users}
            currentUserProfile={currentUserProfile}
            groups={groups}
          />
        )}

        </div>
      </div>
    </div>

      {/* Add User Modal */}
      <AnimatePresence>
        {isAddUserModalOpen && (
          <div className="fixed inset-0 z-[100] bg-stone-900/40 backdrop-blur-sm flex items-center justify-center p-4" dir="rtl">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-[2.5rem] w-full max-w-md overflow-hidden shadow-2xl shadow-stone-900/20"
            >
              <div className="p-8 border-b border-stone-50 bg-stone-50/50">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-blue-100">
                      <Plus className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-xl font-black text-stone-900">הוספת משתמש חדש</h3>
                      <p className="text-[10px] text-stone-400 font-bold uppercase tracking-widest mt-0.5">Invite Team Member</p>
                    </div>
                  </div>
                  <button onClick={() => setIsAddUserModalOpen(false)} className="p-2 text-stone-400 hover:text-stone-600 transition-colors">
                    <X className="w-6 h-6" />
                  </button>
                </div>
              </div>
              <div className="p-8 space-y-5 max-h-[70vh] overflow-y-auto">
                {/* Auth Method Selector: Username+Password (no Gmail required) / Gmail Only */}
                <div className="grid grid-cols-2 gap-1.5 p-1.5 bg-stone-100 rounded-2xl">
                  <button
                    type="button"
                    onClick={() => setNewUserAuthMethod('password')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      newUserAuthMethod !== 'google'
                        ? 'bg-emerald-700 text-white shadow-sm'
                        : 'text-stone-500 hover:text-stone-800'
                    }`}
                  >
                    <KeyRound className="w-3.5 h-3.5 shrink-0" />
                    <span>שם משתמש וסיסמה</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewUserAuthMethod('google')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      newUserAuthMethod === 'google'
                        ? 'bg-stone-900 text-white shadow-sm'
                        : 'text-stone-500 hover:text-stone-800'
                    }`}
                  >
                    <LogIn className="w-3.5 h-3.5 shrink-0" />
                    <span>Gmail בלבד</span>
                  </button>
                </div>

                <div>
                  <label className="text-xs font-black text-stone-600 uppercase tracking-widest block mb-2">
                    שם מלא לתצוגה
                  </label>
                  <input 
                    type="text"
                    value={newUserName}
                    onChange={(e) => setNewUserName(e.target.value)}
                    placeholder="לדוגמה: ישראל ישראלי"
                    className="w-full p-3.5 bg-stone-50 border border-stone-200 rounded-2xl font-bold text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                  />
                </div>

                {newUserAuthMethod !== 'google' && (
                  <div className="space-y-4">
                    <div>
                      <label className="text-xs font-black text-stone-600 uppercase tracking-widest block mb-2">
                        שם משתמש להתחברות <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={newUserUsername}
                        onChange={(e) => setNewUserUsername(e.target.value)}
                        placeholder="danny_chef"
                        className="w-full p-3.5 bg-stone-50 border border-stone-200 rounded-2xl font-mono font-bold text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition-all text-left"
                      />
                      <p className="text-[11px] text-stone-400 font-bold mt-1">
                        3–32 תווים באנגלית, ספרות או תווים . _ - (ללא רווחים)
                      </p>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="text-xs font-black text-stone-600 uppercase tracking-widest">
                          סיסמה <span className="text-rose-500">*</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            const pwd = generateStrongPassword(12);
                            setNewUserPassword(pwd);
                            setNewUserPasswordConfirm(pwd);
                            setShowNewUserPassword(true);
                          }}
                          className="text-[11px] font-black text-emerald-700 hover:text-emerald-800 flex items-center gap-1 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>צור סיסמה חזקה</span>
                        </button>
                      </div>
                      <div className="relative">
                        <input
                          type={showNewUserPassword ? 'text' : 'password'}
                          dir="ltr"
                          value={newUserPassword}
                          onChange={(e) => setNewUserPassword(e.target.value)}
                          placeholder="לפחות 8 תווים"
                          className="w-full p-3.5 pl-10 bg-stone-50 border border-stone-200 rounded-2xl font-mono font-bold text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition-all text-left"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewUserPassword(p => !p)}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 cursor-pointer"
                        >
                          {showNewUserPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-black text-stone-600 uppercase tracking-widest block mb-2">
                        אימות סיסמה <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type={showNewUserPassword ? 'text' : 'password'}
                        dir="ltr"
                        value={newUserPasswordConfirm}
                        onChange={(e) => setNewUserPasswordConfirm(e.target.value)}
                        placeholder="הזן סיסמה שוב"
                        className="w-full p-3.5 bg-stone-50 border border-stone-200 rounded-2xl font-mono font-bold text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition-all text-left"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="text-xs font-black text-stone-600 uppercase tracking-widest">
                          כתובת Gmail נוספת
                        </label>
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-stone-100 text-stone-500">
                          אופציונלי — ללא חובת Gmail
                        </span>
                      </div>
                      <input 
                        type="email"
                        dir="ltr"
                        value={newUserEmail}
                        onChange={(e) => setNewUserEmail(e.target.value)}
                        placeholder="אופציונלי: user@gmail.com"
                        className="w-full p-3.5 bg-stone-50 border border-stone-200 rounded-2xl font-bold text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-left"
                      />
                      <p className="text-[11px] text-stone-400 font-bold mt-1">
                        ניתן להשאיר ריק כדי ליצור משתמש עם שם משתמש וסיסמה בלבד ללא Gmail.
                      </p>
                    </div>
                  </div>
                )}

                {newUserAuthMethod === 'google' && (
                  <div>
                    <label className="text-xs font-black text-stone-600 uppercase tracking-widest block mb-2">
                      כתובת Gmail להתחברות <span className="text-rose-500">*</span>
                    </label>
                    <input 
                      type="email"
                      dir="ltr"
                      value={newUserEmail}
                      onChange={(e) => setNewUserEmail(e.target.value)}
                      placeholder="user@gmail.com"
                      className="w-full p-3.5 bg-stone-50 border border-stone-200 rounded-2xl font-bold text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-left"
                    />
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-black text-stone-600 uppercase tracking-widest">
                      שיוך לקבוצת עבודה
                    </label>
                    {isSuperAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingGroup(null);
                          setGroupFormName('');
                          setGroupFormDescription('');
                          setIsGroupModalOpen(true);
                        }}
                        className="text-xs font-black text-amber-700 hover:text-amber-800 flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>הוסף קבוצה חדשה</span>
                      </button>
                    )}
                  </div>
                  <select
                    value={isSuperAdmin ? (newUserGroup || (groups.find(g => g.isDefault)?.name || groups[0]?.name || 'יזמים')) : (currentUserProfile?.group || 'יזמים')}
                    disabled={!isSuperAdmin}
                    onChange={(e) => setNewUserGroup(e.target.value)}
                    className="w-full p-3.5 bg-amber-50/70 border border-amber-200 rounded-2xl font-black text-sm text-amber-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed"
                  >
                    {groups.map((g, idx) => (
                      <option key={`add-user-grp-${g.id || idx}`} value={g.name}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Role Selection — SuperAdmin or Group Admin (within own group) can assign regular user or Group Admin */}
                {isAdmin && (
                  <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-black text-indigo-950 flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-indigo-700" />
                        <span>תפקיד המשתמש בקבוצה:</span>
                      </label>
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 border border-indigo-200">
                        {isSuperAdmin ? 'מנהל ראשי' : 'מנהל קבוצה'}
                      </span>
                    </div>
                    <select
                      value={newUserRole}
                      onChange={(e) => setNewUserRole(e.target.value as 'user' | 'group_admin')}
                      className="w-full p-3 bg-white border border-indigo-300 rounded-xl font-black text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                    >
                      <option value="user">משתמש רגיל בקבוצה</option>
                      <option value="group_admin">
                        מנהל קבוצת "{isSuperAdmin ? (newUserGroup || (groups.find(g => g.isDefault)?.name || groups[0]?.name || 'יזמים')) : (currentUserProfile?.group || 'יזמים')}"
                      </option>
                    </select>
                    <p className="text-[11px] text-indigo-800 font-bold leading-relaxed">
                      {newUserRole === 'group_admin'
                        ? 'מנהל קבוצה יוכל לבצע ולהעלות גיבויים, להוסיף/להסיר משתמשים ולתת הרשאות עבור קבוצה זו בלבד (ללא גישה לקבוצות אחרות).'
                        : 'משתמש רגיל יוכל לעבוד על מתכוני הקבוצה בהתאם להרשאות הקריאה/כתיבה שיוגדרו לו.'}
                    </p>
                  </div>
                )}

                <div className="p-4 bg-blue-50 rounded-2xl border border-blue-100 flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                  <p className="text-xs text-blue-700 font-bold leading-relaxed">
                    {newUserAuthMethod !== 'google'
                      ? 'הסיסמה מוצפנת בשרת ושמורה באופן מאובטח ומבודד (ללא טקסט גלוי). אין צורך בכתובת Gmail — המשתמש יוכל להתחבר עם שם משתמש וסיסמה אל הקבוצה שנבחרה בלבד.'
                      : 'רק משתמש שהוגדר מראש על ידי מנהל המערכת או מנהל הקבוצה לפי כתובת ה-Gmail שלו יוכל להתחבר למערכת. המשתמש ישויך אוטומטית לקבוצה שנבחרה.'}
                  </p>
                </div>
              </div>
              <div className="p-8 bg-stone-50/50 border-t border-stone-50 space-y-3">
                {newUserAuthMethod !== 'google' && (newUserUsername.length > 0 || newUserPassword.length > 0) && (
                  !isValidUsername(newUserUsername) ? (
                    <p className="text-[11px] text-amber-700 font-bold text-center">
                      שם המשתמש חייב להכיל 3–32 תווים באנגלית, ספרות או . _ - בלבד.
                    </p>
                  ) : newUserPassword.length < 8 ? (
                    <p className="text-[11px] text-amber-700 font-bold text-center">
                      הסיסמה חייבת להכיל לפחות 8 תווים.
                    </p>
                  ) : newUserPassword !== newUserPasswordConfirm ? (
                    <p className="text-[11px] text-rose-600 font-bold text-center">
                      הסיסמה ואימות הסיסמה אינן תואמות.
                    </p>
                  ) : (newUserEmail.trim() && !newUserEmail.includes('@')) ? (
                    <p className="text-[11px] text-rose-600 font-bold text-center">
                      כתובת ה-Gmail האופציונלית אינה תקינה (או השאר ריק).
                    </p>
                  ) : null
                )}
                <div className="flex gap-4">
                  <button 
                    type="button"
                    onClick={() => {
                      setIsAddUserModalOpen(false);
                      setNewUserEmail('');
                      setNewUserUsername('');
                      setNewUserPassword('');
                      setNewUserPasswordConfirm('');
                      setShowNewUserPassword(false);
                      setNewUserName('');
                      setNewUserRole('user');
                    }}
                    className="flex-1 py-4 text-stone-400 font-black uppercase tracking-wider hover:text-stone-600 transition-colors cursor-pointer"
                  >
                    ביטול
                  </button>
                  <button 
                    type="button"
                    onClick={() => handleAddUser(
                      newUserEmail,
                      newUserName,
                      isSuperAdmin ? (newUserGroup || (groups.find(g => g.isDefault)?.name || groups[0]?.name)) : (currentUserProfile?.group || 'יזמים'),
                      newUserRole,
                      newUserAuthMethod === 'google' ? 'google' : (newUserEmail.trim() ? 'both' : 'password'),
                      newUserUsername,
                      newUserPassword,
                      newUserPasswordConfirm
                    )}
                    disabled={
                      isCreatingUser ||
                      (newUserAuthMethod === 'google'
                        ? (!newUserEmail || !newUserEmail.includes('@'))
                        : (!isValidUsername(newUserUsername) || newUserPassword.length < 8 || newUserPassword !== newUserPasswordConfirm || (Boolean(newUserEmail.trim()) && !newUserEmail.includes('@'))))
                    }
                    className="flex-[2] py-4 bg-blue-600 text-white rounded-2xl font-black uppercase tracking-wider shadow-lg shadow-blue-100 hover:bg-blue-700 transition-all disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
                  >
                    {isCreatingUser ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>יוצר משתמש...</span>
                      </>
                    ) : (
                      <span>הוסף משתמש</span>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Admin Backup & Restore Modal (Recipes & Added Ingredients) */}
      <AnimatePresence>
        {isBackupModalOpen && isAdmin && (
          <div className="fixed inset-0 z-[110] bg-stone-900/50 backdrop-blur-sm flex items-center justify-center p-4" dir="rtl">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-[2.5rem] w-full max-w-4xl overflow-hidden shadow-2xl shadow-stone-900/30 max-h-[90vh] flex flex-col"
            >
              {/* Modal Header */}
              <div className="p-7 sm:p-8 bg-gradient-to-l from-indigo-950 via-slate-900 to-indigo-900 text-white flex items-center justify-between shrink-0">
                <div className="flex items-center gap-4">
                  <div className="w-13 h-13 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-300 shrink-0">
                    <Database className="w-7 h-7" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/30 border border-indigo-400/40 text-indigo-200 text-[10px] font-black uppercase tracking-wider">
                        ADMIN BACKUP & RESTORE
                      </span>
                      <span className="text-xs font-bold text-indigo-300">
                        {isSuperAdmin ? 'מנהל ראשי (כל הקבוצות)' : `מנהל קבוצת ${currentUserProfile?.group || 'יזמים'}`}
                      </span>
                    </div>
                    <h3 className="text-2xl font-black mt-1">גיבוי ושחזור מתכונים ורכיבים שנוספו</h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsBackupModalOpen(false);
                    setPendingRestorePayload(null);
                  }}
                  className="p-2 text-indigo-200 hover:text-white rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {/* Modal Content */}
              <div className="p-6 sm:p-8 overflow-y-auto space-y-6 bg-stone-50/40 flex-1">
                {/* Group Scope Filter (Super Admin can pick All Groups or a specific group; Group Admin is locked to their group) */}
                <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <label className="text-sm font-black text-stone-900 flex items-center gap-2">
                      <Users className="w-4 h-4 text-indigo-600" />
                      <span>טווח קבוצת עבודה לגיבוי ושחזור:</span>
                    </label>
                    <p className="text-xs text-stone-500 font-medium">
                      {isSuperAdmin
                        ? 'כמנהל ראשי (albert), באפשרותך לגבות ולשחזר את כל הקבוצות במערכת או לבחור קבוצה ספציפית.'
                        : `כמנהל קבוצה, הגיבוי והשחזור מופעלים עבור קבוצת "${effectiveBackupGroupScope}" בלבד.`}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {isSuperAdmin ? (
                      <select
                        value={backupScopeGroup}
                        onChange={(e) => setBackupScopeGroup(e.target.value)}
                        className="px-4 py-2.5 bg-indigo-50/70 border border-indigo-200 rounded-xl font-black text-xs text-indigo-950 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                      >
                        <option value="all">כל הקבוצות במערכת ({groups.length})</option>
                        {groups.map((g, idx) => (
                          <option key={`bkp-grp-${g.id || idx}`} value={g.name}>
                            קבוצת {g.name} בלבד
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="px-4 py-2.5 bg-amber-50 border border-amber-200 rounded-xl font-black text-xs text-amber-900">
                        קבוצת {effectiveBackupGroupScope} בלבד
                      </span>
                    )}
                    <div className="flex items-center gap-2 bg-stone-100 px-3.5 py-2 rounded-xl text-xs font-black text-stone-800">
                      <span>{backupFilteredRecipes.length} מתכונים</span>
                      <span className="text-stone-300">|</span>
                      <span>{backupFilteredFoods.length} רכיבים שנוספו</span>
                    </div>
                  </div>
                </div>

                {/* Progress Indicator during Cloud Snapshot or Restore */}
                {isRestoringBackup && restoreProgress.total > 0 && (
                  <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center gap-3 text-indigo-900 font-black text-xs">
                    <Loader2 className="w-5 h-5 animate-spin text-indigo-600 shrink-0" />
                    <span>משחזר נתונים למסד הנתונים: {restoreProgress.current} מתוך {restoreProgress.total}...</span>
                  </div>
                )}

                {/* Pending Encrypted File Password Prompt */}
                {pendingEncryptedBackup && (
                  <div className="p-6 rounded-3xl bg-indigo-50 border-2 border-indigo-300 shadow-md space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                          <Lock className="w-6 h-6" />
                        </div>
                        <div>
                          <h4 className="text-base font-black text-indigo-950">
                            קובץ גיבוי מוצפן (AES-256) — נדרשת סיסמת פענוח
                          </h4>
                          <p className="text-xs text-indigo-800 font-bold mt-0.5">
                            קובץ: {pendingEncryptedBackup.fileName}
                            {pendingEncryptedBackup.envelope.meta?.scopeGroup ? ` • קבוצת ${pendingEncryptedBackup.envelope.meta.scopeGroup}` : ''}
                            {` • ${pendingEncryptedBackup.envelope.meta?.recipesCount ?? 0} מתכונים, ${pendingEncryptedBackup.envelope.meta?.foodsCount ?? 0} רכיבים`}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setPendingEncryptedBackup(null);
                          setBackupDecryptPassword('');
                          setBackupDecryptError(null);
                        }}
                        className="text-indigo-700 hover:text-indigo-950 p-1 cursor-pointer"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3">
                      <input
                        type="password"
                        value={backupDecryptPassword}
                        onChange={(e) => {
                          setBackupDecryptPassword(e.target.value);
                          setBackupDecryptError(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleDecryptPendingBackup();
                        }}
                        placeholder="הזן את סיסמת ההצפנה של קובץ הגיבוי..."
                        className="flex-1 px-4 py-2.5 bg-white border border-indigo-300 rounded-xl text-xs font-bold text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <button
                        type="button"
                        disabled={isDecryptingBackup || !backupDecryptPassword}
                        onClick={handleDecryptPendingBackup}
                        className="px-6 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-black shadow-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                      >
                        {isDecryptingBackup ? <Loader2 className="w-4 h-4 animate-spin" /> : <Unlock className="w-4 h-4" />}
                        <span>פענח והצג לשחזור</span>
                      </button>
                    </div>

                    {backupDecryptError && (
                      <p className="text-xs font-black text-red-700 bg-red-50 border border-red-200 px-3.5 py-2 rounded-xl">
                        {backupDecryptError}
                      </p>
                    )}
                  </div>
                )}

                {/* Pending Restore Confirmation Box */}
                {pendingRestorePayload && (
                  <div className="p-6 rounded-3xl bg-amber-50 border-2 border-amber-300 shadow-md space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                          <History className="w-6 h-6" />
                        </div>
                        <div>
                          <h4 className="text-base font-black text-amber-950">
                            אישור שחזור נתונים למסד הנתונים ({pendingRestorePayload.fileName || 'גיבוי'})
                          </h4>
                          <p className="text-xs text-amber-800 font-bold mt-0.5">
                            נמצאו בגיבוי: {pendingRestorePayload.recipes.length} מתכונים ו-{pendingRestorePayload.foods.length} רכיבים של הקבוצה
                            {pendingRestorePayload.scopeGroup && pendingRestorePayload.scopeGroup !== 'all' ? ` (קבוצת ${pendingRestorePayload.scopeGroup})` : ''}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPendingRestorePayload(null)}
                        className="text-amber-700 hover:text-amber-950 p-1 cursor-pointer"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <p className="text-xs text-amber-900 font-medium bg-white/80 p-3.5 rounded-2xl border border-amber-200">
                      השחזור ישמור ויעדכן את המתכונים והרכיבים ישירות במסד הנתונים (Firestore) תחת {isSuperAdmin ? 'הקבוצות המשויכות להן' : `קבוצת "${effectiveBackupGroupScope}" בלבד`}.
                    </p>

                    <div className="flex items-center justify-end gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setPendingRestorePayload(null)}
                        className="px-4 py-2.5 rounded-xl bg-white border border-amber-300 text-amber-900 text-xs font-black hover:bg-amber-100 transition-colors cursor-pointer"
                      >
                        ביטול
                      </button>
                      <button
                        type="button"
                        disabled={isRestoringBackup}
                        onClick={handleConfirmRestoreBackup}
                        className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-md flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                      >
                        {isRestoringBackup ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                        <span>הפעל שחזור כעת למסד הנתונים</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Two Main Columns: 1. Encrypted Local/External File Backup & Restore, 2. Chunked Cloud Snapshot */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Card 1: Encrypted / Plain File Export & Import */}
                  <div className="bg-white p-6 rounded-3xl border border-stone-200 shadow-xs flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-black">
                          <Lock className="w-3.5 h-3.5" />
                          <span>גיבוי מאובטח לקובץ (מומלץ)</span>
                        </div>
                        <span className="text-[10px] font-black text-emerald-700 bg-emerald-50/70 px-2 py-0.5 rounded-md border border-emerald-200">
                          AES-256-GCM
                        </span>
                      </div>
                      <h4 className="text-lg font-black text-stone-900">הורדת גיבוי מוצפן לשמירה חיצונית או שחזור מקובץ</h4>
                      <p className="text-xs text-stone-500 font-medium leading-relaxed">
                        כולל אך ורק את מתכוני הקבוצה והרכיבים שנוצרו על ידי משתמשי הקבוצה (ללא מאגרי USDA/משרד הבריאות). מומלץ לשמור את הקובץ המוצפן בתיקיית Google Drive / OneDrive ארגונית או שרת גיבוי נפרד.
                      </p>
                    </div>

                    {/* AES-256 Password Protection Controls */}
                    <div className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-200/80 space-y-2.5">
                      <label className="flex items-center justify-between gap-2 cursor-pointer">
                        <span className="text-xs font-black text-emerald-950 flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4 text-emerald-700" />
                          <span>הצפן קובץ גיבוי בסיסמה (AES-256)</span>
                        </span>
                        <input
                          type="checkbox"
                          checked={encryptBackupEnabled}
                          onChange={(e) => setEncryptBackupEnabled(e.target.checked)}
                          className="w-4 h-4 accent-emerald-700 rounded cursor-pointer"
                        />
                      </label>

                      {encryptBackupEnabled && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                          <input
                            type="password"
                            value={backupEncryptPassword}
                            onChange={(e) => setBackupEncryptPassword(e.target.value)}
                            placeholder="סיסמת הצפנה (6+ תווים)"
                            className="px-3 py-2 bg-white border border-emerald-300 rounded-xl text-xs font-bold text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          />
                          <input
                            type="password"
                            value={backupEncryptPasswordConfirm}
                            onChange={(e) => setBackupEncryptPasswordConfirm(e.target.value)}
                            placeholder="אימות סיסמה"
                            className="px-3 py-2 bg-white border border-emerald-300 rounded-xl text-xs font-bold text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          />
                        </div>
                      )}
                    </div>

                    <div className="space-y-2.5 pt-1">
                      <button
                        type="button"
                        disabled={isExportingBackup}
                        onClick={() => handleDownloadBackupJson()}
                        className="w-full py-3.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white rounded-2xl font-black text-xs transition-all flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
                      >
                        {isExportingBackup ? <Loader2 className="w-4 h-4 animate-spin" /> : (encryptBackupEnabled ? <Lock className="w-4 h-4" /> : <Download className="w-4 h-4" />)}
                        <span>
                          {encryptBackupEnabled
                            ? `הורד גיבוי מוצפן (.enc.json) — ${backupFilteredRecipes.length} מתכונים, ${backupFilteredFoods.length} רכיבים`
                            : `הורד קובץ גיבוי JSON (${backupFilteredRecipes.length} מתכונים, ${backupFilteredFoods.length} רכיבים)`}
                        </span>
                      </button>

                      <label className="w-full py-3.5 px-4 bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-300 border-dashed rounded-2xl font-black text-xs transition-all flex items-center justify-center gap-2 cursor-pointer">
                        <Upload className="w-4 h-4 text-indigo-600" />
                        <span>העלה ושחזר מקובץ גיבוי (.enc.json או .json)</span>
                        <input
                          ref={backupFileInputRef}
                          type="file"
                          accept=".json,application/json"
                          onChange={handleBackupFileSelect}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Card 2: Chunked Cloud Snapshot in Firestore */}
                  <div className="bg-white p-6 rounded-3xl border border-stone-200 shadow-xs flex flex-col justify-between space-y-5">
                    <div className="space-y-2">
                      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-black">
                        <Database className="w-3.5 h-3.5" />
                        <span>נקודת שחזור מהירה בענן (Cloud Snapshot)</span>
                      </div>
                      <h4 className="text-lg font-black text-stone-900">שמירת נקודת שחזור קבוצתית במסד הנתונים</h4>
                      <p className="text-xs text-stone-500 font-medium leading-relaxed">
                        יוצר נקודת שחזור חתומה בזמן עם תמיכה אוטומטית בפיצול גיבויים גדולים מעבר ל-1MB, מבודדת אך ורק לקבוצה שלך. מומלץ לשלב עם הורדת קובץ מוצפן לאחסון חיצוני.
                      </p>
                    </div>

                    <div className="space-y-3 pt-2">
                      <button
                        type="button"
                        disabled={isCreatingCloudBackup}
                        onClick={handleCreateCloudBackupSnapshot}
                        className="w-full py-3.5 px-4 bg-indigo-700 hover:bg-indigo-800 text-white rounded-2xl font-black text-xs transition-all flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
                      >
                        {isCreatingCloudBackup ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>יוצר נקודת גיבוי בענן...</span>
                          </>
                        ) : (
                          <>
                            <Save className="w-4 h-4" />
                            <span>צור נקודת שחזור חדשה בענן כעת</span>
                          </>
                        )}
                      </button>
                      <p className="text-[11px] text-stone-400 font-bold text-center">
                        מבודד ברמת מסד הנתונים — נגיש אך ורק למנהל הקבוצה ולמנהל הראשי.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Saved Cloud Backups History Table */}
                <div className="bg-white rounded-3xl border border-stone-200 shadow-xs overflow-hidden">
                  <div className="p-5 border-b border-stone-100 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <History className="w-5 h-5 text-indigo-600" />
                      <h4 className="text-base font-black text-stone-900">
                        היסטוריית נקודות שחזור בענן ({cloudBackups.length})
                      </h4>
                    </div>
                    <span className="text-xs font-bold text-stone-400">
                      לחץ על "שחזר" כדי לטעון את המתכונים והרכיבים מנקודת הזמן שנבחרה
                    </span>
                  </div>

                  {cloudBackups.length === 0 ? (
                    <div className="p-8 text-center text-stone-400 font-bold text-xs">
                      טרם נוצרו נקודות גיבוי בענן עבור {isSuperAdmin ? 'המערכת' : `קבוצת ${effectiveBackupGroupScope}`}. לחץ על "צור נקודת שחזור חדשה בענן כעת" למעלה.
                    </div>
                  ) : (
                    <div className="divide-y divide-stone-100 max-h-64 overflow-y-auto">
                      {cloudBackups.map((bkp) => (
                        <div key={bkp.id} className="p-4 px-5 hover:bg-stone-50/80 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-black text-xs text-stone-900">
                                {bkp.createdAt ? new Date(bkp.createdAt).toLocaleString('he-IL') : 'גיבוי מערכת'}
                              </span>
                              <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-black">
                                {bkp.scopeGroup === 'all' ? 'כל הקבוצות' : `קבוצת ${bkp.scopeGroup || bkp.group}`}
                              </span>
                              {bkp.sizeBytes > 0 && (
                                <span className="px-2 py-0.5 rounded-md bg-stone-100 text-stone-600 text-[10px] font-bold">
                                  {formatByteSize(bkp.sizeBytes)}{bkp.isChunked ? ` (${bkp.chunkCount} חלקים)` : ''}
                                </span>
                              )}
                              <span className="text-[11px] font-bold text-stone-400" dir="ltr">
                                ({bkp.createdByEmail})
                              </span>
                            </div>
                            <p className="text-xs text-stone-600 font-bold">
                              כולל <span className="text-indigo-700 font-black">{bkp.recipesCount || 0} מתכונים</span> ו-<span className="text-emerald-700 font-black">{bkp.foodsCount || 0} רכיבים של הקבוצה</span>
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handlePrepareCloudRestore(bkp)}
                              className="px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-xl text-xs font-black transition-colors flex items-center gap-1.5 cursor-pointer"
                            >
                              <History className="w-3.5 h-3.5" />
                              <span>שחזר מגיבוי זה</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCloudBackup(bkp)}
                              className="p-2 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors cursor-pointer"
                              title="מחק נקודת גיבוי"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit Permissions Modal */}
      <AnimatePresence>
        {userToEditPermissions && (
          <div className="fixed inset-0 z-[100] bg-stone-900/40 backdrop-blur-sm flex items-center justify-center p-4" dir="rtl">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-[2.5rem] w-full max-w-2xl overflow-hidden shadow-2xl shadow-stone-900/20 max-h-[90vh] flex flex-col"
            >
              <div className="p-8 border-b border-stone-100 bg-stone-900 text-white shrink-0">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-6">
                    {userToEditPermissions.photoURL ? (
                      <img 
                        src={userToEditPermissions.photoURL} 
                        alt={userToEditPermissions.displayName || ''} 
                        className="w-16 h-16 rounded-2xl border-2 border-white/10 shadow-xl"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-2xl bg-white/10 flex items-center justify-center">
                        <UserIcon className="w-8 h-8 text-white/40" />
                      </div>
                    )}
                    <div>
                      <h3 className="text-2xl font-black">{userToEditPermissions.displayName || 'משתמש חדש'}</h3>
                      <p className="text-sm font-bold text-stone-400" dir="ltr">
                        {isInternalUsernameEmail(userToEditPermissions.email)
                          ? `@${userToEditPermissions.username || extractUsernameFromEmail(userToEditPermissions.email)}${userToEditPermissions.linkedGmail ? ` • ${userToEditPermissions.linkedGmail}` : ''}`
                          : userToEditPermissions.email}
                      </p>
                    </div>
                  </div>
                  <button onClick={() => setUserToEditPermissions(null)} className="p-2 text-stone-400 hover:text-white transition-colors">
                    <X className="w-6 h-6" />
                  </button>
                </div>
              </div>
              
              <div className="p-8 overflow-y-auto space-y-8 bg-stone-50/30">
                {/* Work Group Selection - Top Priority in User Modal */}
                <div className="bg-amber-50/80 p-6 rounded-3xl border-2 border-amber-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-sm shrink-0">
                      <Users className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-lg font-black text-stone-900 leading-tight">שיוך המשתמש לקבוצת עבודה</p>
                      <p className="text-xs text-stone-600 font-bold mt-0.5">
                        {isSuperAdmin
                          ? 'בחר לאיזו קבוצת עבודה המשתמש משויך (מתכונים, רכיבים והגדרות קבוצה)'
                          : `המשתמש משויך לקבוצת "${currentUserProfile?.group || 'יזמים'}" (רק מנהל ראשי albert יכול להעביר בין קבוצות)`}
                      </p>
                    </div>
                  </div>
                  <div className="w-full sm:w-64">
                    <select
                      value={(userToEditPermissions.group && groups.some(g => g.name === userToEditPermissions.group)) ? userToEditPermissions.group : (userToEditPermissions.group || groups.find(g => g.isDefault)?.name || 'יזמים')}
                      disabled={!isSuperAdmin}
                      onChange={(e) => {
                        const grpName = e.target.value;
                        const grp = groups.find(g => g.name === grpName);
                        setUserToEditPermissions({
                          ...userToEditPermissions,
                          group: grpName,
                          groupId: grp?.id || (grpName === 'יזמים' ? 'group-entrepreneurs' : `group-${grpName}`)
                        });
                      }}
                      className="w-full px-4 py-3 bg-white border border-amber-300 rounded-2xl font-black text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer shadow-2xs disabled:opacity-75 disabled:cursor-not-allowed"
                    >
                      {groups.map((g, gIdx) => (
                        <option key={`perm-grp-${g.id || 'g'}-${gIdx}`} value={g.name}>קבוצת {g.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Group Admin Role Assignment — SuperAdmin (any group) or Group Admin (own group, excluding self) */}
                {isAdmin && userToEditPermissions.email?.toLowerCase() !== '061albert@gmail.com' && (userToEditPermissions.id || userToEditPermissions.uid) !== user?.uid && (
                  <div className="bg-indigo-50/80 p-6 rounded-3xl border-2 border-indigo-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-sm shrink-0">
                        <ShieldCheck className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-lg font-black text-stone-900 leading-tight">הגדרת תפקיד מנהל קבוצה (Group Admin)</p>
                          <span className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 text-[10px] font-black">
                            קבוצת {userToEditPermissions.group || 'יזמים'} בלבד
                          </span>
                        </div>
                        <p className="text-xs text-stone-600 font-bold mt-0.5">
                          מנהל קבוצה יכול לבצע ולהעלות גיבויים, להוסיף ולהסיר משתמשים ולתת הרשאות אך ורק עבור קבוצת "{userToEditPermissions.group || 'יזמים'}".
                        </p>
                      </div>
                    </div>
                    <div className="w-full sm:w-64 shrink-0">
                      <select
                        value={(userToEditPermissions.role === 'group_admin' || userToEditPermissions.role === 'admin') ? 'group_admin' : 'user'}
                        onChange={(e) => {
                          const selectedRole = e.target.value as 'user' | 'group_admin';
                          const updatedPerms: UserPermissions = selectedRole === 'group_admin'
                            ? {
                                dashboard: 'write',
                                recipes: 'write',
                                foods: 'write',
                                maintenance: 'write',
                                labelCheck: 'write',
                                users: 'write',
                                settings: 'write',
                                help: 'write',
                                tickets: 'write',
                              }
                            : {
                                ...(userToEditPermissions.permissions || {
                                  dashboard: 'read',
                                  recipes: 'write',
                                  foods: 'read',
                                  maintenance: 'read',
                                  labelCheck: 'write',
                                  settings: 'none',
                                  help: 'read',
                                  tickets: 'write',
                                }),
                                users: 'none',
                              };
                          setUserToEditPermissions({
                            ...userToEditPermissions,
                            role: selectedRole,
                            permissions: updatedPerms,
                          });
                        }}
                        className="w-full px-4 py-3 bg-white border border-indigo-300 rounded-2xl font-black text-xs text-indigo-950 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer shadow-2xs"
                      >
                        <option value="user">משתמש רגיל בקבוצה</option>
                        <option value="group_admin">מנהל קבוצת "{userToEditPermissions.group || 'יזמים'}" בלבד</option>
                      </select>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4">
                  {[
                    { id: 'dashboard', label: 'לוח בקרה', icon: LayoutDashboard },
                    { id: 'recipes', label: 'מנהל מתכונים', icon: BookOpen },
                    { id: 'foods', label: 'מאגר רכיבים', icon: Database },
                    { id: 'maintenance', label: 'תחזוקה', icon: Wrench },
                    { id: 'labelCheck', label: 'בדיקת תווית', icon: ScanSearch },
                    { id: 'tickets', label: 'פניות ותמיכה', icon: MessageSquare },
                    { id: 'settings', label: 'הגדרות', icon: Settings },
                    { id: 'help', label: 'עזרה', icon: Info },
                  ].map((module) => {
                    const currentPerm = userToEditPermissions.permissions?.[module.id as keyof UserPermissions] || 'none';
                    return (
                      <div key={module.id} className="bg-white p-6 rounded-3xl border border-stone-100 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                            currentPerm === 'write' ? 'bg-emerald-50 text-emerald-600' : 
                            currentPerm === 'read' ? 'bg-blue-50 text-blue-600' : 
                            'bg-stone-50 text-stone-400'
                          }`}>
                            <module.icon className="w-6 h-6" />
                          </div>
                          <div>
                            <p className="text-lg font-black text-stone-900 leading-tight">{module.label}</p>
                            <p className="text-[10px] text-stone-400 font-bold uppercase tracking-widest mt-0.5">
                              {currentPerm === 'write' ? 'גישה מלאה' : currentPerm === 'read' ? 'צפייה בלבד' : 'אין גישה'}
                            </p>
                          </div>
                        </div>
                        
                        <div className="flex p-1 bg-stone-100 rounded-2xl w-full sm:w-auto">
                          {(['none', 'read', 'write'] as const).map((p) => (
                            <button
                              key={p}
                              onClick={() => {
                                const newPerms = { ...(userToEditPermissions.permissions || {}) } as UserPermissions;
                                // ensure defaults if missing
                                if (!newPerms.dashboard) {
                                  newPerms.dashboard = newPerms.dashboard || 'read';
                                  newPerms.recipes = newPerms.recipes || 'read';
                                  newPerms.foods = newPerms.foods || 'read';
                                  newPerms.maintenance = newPerms.maintenance || 'read';
                                  newPerms.labelCheck = newPerms.labelCheck || 'write';
                                  newPerms.users = 'none';
                                  newPerms.settings = newPerms.settings || 'none';
                                  newPerms.help = newPerms.help || 'read';
                                  newPerms.tickets = newPerms.tickets || 'write';
                                }
                                const permKey = module.id === 'label-check' ? 'labelCheck' : module.id as keyof UserPermissions;
                                newPerms[permKey] = p;
                                setUserToEditPermissions({ ...userToEditPermissions, permissions: newPerms });
                              }}
                              className={`flex-1 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                                currentPerm === p 
                                  ? (p === 'write' ? 'bg-emerald-600 text-white shadow-lg' : 
                                     p === 'read' ? 'bg-blue-600 text-white shadow-lg' : 
                                     'bg-stone-400 text-white shadow-lg')
                                  : 'text-stone-400 hover:text-stone-600'
                              }`}
                            >
                              {p === 'none' ? 'ללא' : p === 'read' ? 'צפייה' : 'כתיבה'}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Advanced Multi-Tenant SaaS Limits */}
                <div className="pt-8 border-t border-stone-200 space-y-6 text-right">
                  <div className="flex items-center gap-2 mb-4">
                    <Sparkles className="w-5 h-5 text-indigo-600 animate-pulse" />
                    <h4 className="text-lg font-black text-stone-900">מגבלות חבילה ותמיכה (SaaS)</h4>
                  </div>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    {/* AI Analyses Limit */}
                    <div className="space-y-2">
                      <label className="block text-xs font-black text-stone-500 uppercase tracking-widest px-1 font-bold">מגבלת ניתוחי רגולציה AI</label>
                      <div className="flex gap-2">
                        <select
                          value={userToEditPermissions.aiAnalysisLimit === null || userToEditPermissions.aiAnalysisLimit === undefined ? 'unlimited' : 'limited'}
                          onChange={(e) => {
                            const val = e.target.value;
                            setUserToEditPermissions({
                              ...userToEditPermissions,
                              aiAnalysisLimit: val === 'unlimited' ? null : 50
                            });
                          }}
                          className="flex-1 px-4 py-3 bg-white border border-stone-200 rounded-xl font-bold text-sm text-stone-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 cursor-pointer"
                        >
                          <option value="unlimited">ללא הגבלה (ברירת מחדל)</option>
                          <option value="limited">הגדרת מגבלה כמותית</option>
                        </select>
                        {(userToEditPermissions.aiAnalysisLimit !== null && userToEditPermissions.aiAnalysisLimit !== undefined) && (
                          <input
                            type="number"
                            min="1"
                            value={userToEditPermissions.aiAnalysisLimit ?? 50}
                            onChange={(e) => {
                              const val = parseInt(e.target.value, 10);
                              setUserToEditPermissions({
                                ...userToEditPermissions,
                                aiAnalysisLimit: isNaN(val) ? 0 : val
                              });
                            }}
                            className="w-24 px-4 py-3 bg-white border border-stone-200 rounded-xl font-bold text-center text-sm font-mono text-stone-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500"
                          />
                        )}
                      </div>
                    </div>

                    {/* Recipes Creation Limit */}
                    <div className="space-y-2">
                      <label className="block text-xs font-black text-stone-500 uppercase tracking-widest px-1 font-bold">מגבלת יצירת מתכונים חדשים</label>
                      <div className="flex gap-2">
                        <select
                          value={userToEditPermissions.recipeCreationLimit === null || userToEditPermissions.recipeCreationLimit === undefined ? 'unlimited' : 'limited'}
                          onChange={(e) => {
                            const val = e.target.value;
                            setUserToEditPermissions({
                              ...userToEditPermissions,
                              recipeCreationLimit: val === 'unlimited' ? null : 10
                            });
                          }}
                          className="flex-1 px-4 py-3 bg-white border border-stone-200 rounded-xl font-bold text-sm text-stone-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 cursor-pointer"
                        >
                          <option value="unlimited">ללא הגבלה (ברירת מחדל)</option>
                          <option value="limited">הגדרת מגבלה כמותית</option>
                        </select>
                        {(userToEditPermissions.recipeCreationLimit !== null && userToEditPermissions.recipeCreationLimit !== undefined) && (
                          <input
                            type="number"
                            min="1"
                            value={userToEditPermissions.recipeCreationLimit ?? 10}
                            onChange={(e) => {
                              const val = parseInt(e.target.value, 10);
                              setUserToEditPermissions({
                                ...userToEditPermissions,
                                recipeCreationLimit: isNaN(val) ? 0 : val
                              });
                            }}
                            className="w-24 px-4 py-3 bg-white border border-stone-200 rounded-xl font-bold text-center text-sm font-mono text-stone-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500"
                          />
                        )}
                      </div>
                    </div>

                    {/* Support Authorization */}
                    <div className="space-y-2">
                      <label className="block text-xs font-black text-stone-500 uppercase tracking-widest px-1 font-bold">גישה לשירותי תמיכה</label>
                      <select
                        value={userToEditPermissions.isSupportAllowed !== false ? 'allowed' : 'blocked'}
                        onChange={(e) => {
                          const val = e.target.value;
                          setUserToEditPermissions({
                            ...userToEditPermissions,
                            isSupportAllowed: val === 'allowed'
                          });
                        }}
                        className="w-full px-4 py-3 bg-white border border-stone-200 rounded-xl font-bold text-sm text-stone-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 cursor-pointer"
                      >
                        <option value="allowed">מאופשר (ברירת מחדל)</option>
                        <option value="blocked">חסום (ללא תמיכה)</option>
                      </select>
                    </div>

                    {/* Serving Scenario Option (תרחיש מנה) */}
                    <div className="space-y-2">
                      <label className="block text-xs font-black text-stone-500 uppercase tracking-widest px-1 font-bold">תצוגת תרחיש מנה בטבלת המתכון</label>
                      <select
                        value={userToEditPermissions.disableServingScenario ? 'disabled' : 'enabled'}
                        onChange={(e) => {
                          const val = e.target.value;
                          setUserToEditPermissions({
                            ...userToEditPermissions,
                            disableServingScenario: val === 'disabled'
                          });
                        }}
                        className="w-full px-4 py-3 bg-white border border-stone-200 rounded-xl font-bold text-sm text-stone-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 cursor-pointer"
                      >
                        <option value="enabled">מוצג בטבלה (ברירת מחדל)</option>
                        <option value="disabled">מבוטל (מוסתר מטבלת המתכון)</option>
                      </select>
                      <p className="text-[11px] text-stone-400 px-1 font-medium">
                        מבטל את עמודת תרחיש מנה בטבלת הרכיבים של המתכון עבור משתמש זה.
                      </p>
                    </div>

                    {/* Standard Name Option (שם תקני) */}
                    <div className="space-y-2">
                      <label className="block text-xs font-black text-stone-500 uppercase tracking-widest px-1 font-bold">הוספת שם תקני לרכיבים</label>
                      <select
                        value={userToEditPermissions.allowStandardName ? 'enabled' : 'disabled'}
                        onChange={(e) => {
                          const val = e.target.value;
                          setUserToEditPermissions({
                            ...userToEditPermissions,
                            allowStandardName: val === 'enabled'
                          });
                        }}
                        className="w-full px-4 py-3 bg-white border border-stone-200 rounded-xl font-bold text-sm text-stone-800 focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500 cursor-pointer"
                      >
                        <option value="disabled">מבוטל - לא ניתן להוסיף (ברירת מחדל)</option>
                        <option value="enabled">מאופשר - ניתן להוסיף שם תקני</option>
                      </select>
                      <p className="text-[11px] text-stone-400 px-1 font-medium">
                        מאפשר או חוסם את היכולת להוסיף שם תקני לרכיבים בטבלת הרכיבים עבור משתמש זה.
                      </p>
                    </div>

                    {/* Subscription Duration Limit */}
                    <div className="space-y-2">
                      <label className="block text-xs font-black text-stone-500 uppercase tracking-widest px-1 font-bold">תוקף והגבלת זמן מנוי</label>
                      <div className="flex gap-2">
                        <select
                          value={
                            userToEditPermissions.subscriptionDuration === null || userToEditPermissions.subscriptionDuration === undefined 
                              ? 'unlimited' 
                              : (userToEditPermissions.subscriptionDuration === 30 || userToEditPermissions.subscriptionDuration === 365)
                                ? userToEditPermissions.subscriptionDuration.toString()
                                : 'custom'
                          }
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === 'unlimited') {
                              setUserToEditPermissions({ ...userToEditPermissions, subscriptionDuration: null });
                            } else if (val === '30') {
                              setUserToEditPermissions({ ...userToEditPermissions, subscriptionDuration: 30 });
                            } else if (val === '365') {
                              setUserToEditPermissions({ ...userToEditPermissions, subscriptionDuration: 365 });
                            } else {
                              setUserToEditPermissions({ ...userToEditPermissions, subscriptionDuration: 90 });
                            }
                          }}
                          className="flex-1 px-4 py-3 bg-white border border-stone-200 rounded-xl font-bold text-sm text-stone-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 cursor-pointer"
                        >
                          <option value="unlimited">ללא הגבלת זמן (ברירת מחדל)</option>
                          <option value="30">מוגבל ל-30 יום (חודש התנסות)</option>
                          <option value="365">מוגבל ל-365 יום (שנה)</option>
                          <option value="custom">מספר ימים מותאם אישית...</option>
                        </select>
                        {(userToEditPermissions.subscriptionDuration !== null && userToEditPermissions.subscriptionDuration !== undefined &&
                         userToEditPermissions.subscriptionDuration !== 30 && 
                         userToEditPermissions.subscriptionDuration !== 365) && (
                          <div className="flex items-center gap-1.5 min-w-[110px]">
                            <input
                              type="number"
                              min="1"
                              value={userToEditPermissions.subscriptionDuration ?? 90}
                              onChange={(e) => {
                                const val = parseInt(e.target.value, 10);
                                setUserToEditPermissions({
                                  ...userToEditPermissions,
                                  subscriptionDuration: isNaN(val) ? 0 : val
                                });
                              }}
                              className="w-16 px-3 py-3 bg-white border border-stone-200 rounded-xl font-bold text-center text-sm font-mono text-stone-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500"
                            />
                            <span className="text-xs font-black text-stone-400">ימים</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Admin Password & Linked Gmail Section (for Username/Password users) */}
                {(userToEditPermissions.authMethod === 'password' || userToEditPermissions.authMethod === 'both' || isInternalUsernameEmail(userToEditPermissions.email)) && (
                  <div className="pt-8 border-t border-stone-200 space-y-4">
                    <div className="p-6 rounded-3xl bg-blue-50/60 border border-blue-200 space-y-3">
                      <p className="text-sm font-black text-stone-900">כתובת Gmail משויכת להתחברות (אופציונלי)</p>
                      <p className="text-xs text-stone-600 font-bold">
                        הגדרת כתובת Gmail מאפשרת למשתמש להתחבר גם באמצעות Gmail וגם באמצעות שם משתמש וסיסמה אל אותה הקבוצה ואותן ההרשאות.
                      </p>
                      <input
                        type="email"
                        dir="ltr"
                        value={userToEditPermissions.linkedGmail || ''}
                        onChange={(e) => setUserToEditPermissions({
                          ...userToEditPermissions,
                          linkedGmail: e.target.value
                        })}
                        placeholder="user@gmail.com"
                        className="w-full px-3.5 py-2.5 bg-white border border-blue-200 rounded-xl text-xs font-bold text-stone-900 text-left focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      />
                    </div>
                    <div className="p-6 rounded-3xl bg-emerald-50/70 border border-emerald-200 space-y-4">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
                            <KeyRound className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-base font-black text-stone-900">
                              עדכון סיסמה למשתמש <span className="font-mono text-emerald-800" dir="ltr">@{userToEditPermissions.username || extractUsernameFromEmail(userToEditPermissions.email)}</span>
                            </p>
                            <p className="text-xs text-stone-600 font-bold">
                              רק Admin יכול להחליף סיסמה. הסיסמה החדשה מוצפנת בשרת (scrypt) ונשמרת באוסף מבודד.
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const pwd = generateStrongPassword(12);
                            setEditNewPassword(pwd);
                            setEditNewPasswordConfirm(pwd);
                          }}
                          className="text-xs font-black text-emerald-700 hover:text-emerald-900 bg-white border border-emerald-200 px-3 py-1.5 rounded-xl flex items-center gap-1 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>צור סיסמה חזקה</span>
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <input
                          type="password"
                          dir="ltr"
                          value={editCurrentPassword}
                          onChange={(e) => setEditCurrentPassword(e.target.value)}
                          placeholder="סיסמה נוכחית"
                          className="px-3.5 py-2.5 bg-white border border-stone-200 rounded-xl text-xs font-mono font-bold text-stone-900 text-left focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        />
                        <input
                          type="text"
                          dir="ltr"
                          value={editNewPassword}
                          onChange={(e) => setEditNewPassword(e.target.value)}
                          placeholder="סיסמה חדשה (8+ תווים)"
                          className="px-3.5 py-2.5 bg-white border border-stone-200 rounded-xl text-xs font-mono font-bold text-stone-900 text-left focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        />
                        <input
                          type="text"
                          dir="ltr"
                          value={editNewPasswordConfirm}
                          onChange={(e) => setEditNewPasswordConfirm(e.target.value)}
                          placeholder="אימות סיסמה חדשה"
                          className="px-3.5 py-2.5 bg-white border border-stone-200 rounded-xl text-xs font-mono font-bold text-stone-900 text-left focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        />
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={isUpdatingUserPassword || !editCurrentPassword || editNewPassword.length < 8 || editNewPassword !== editNewPasswordConfirm}
                          onClick={() => handleUpdatePasswordUserPassword(userToEditPermissions)}
                          className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-black flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                        >
                          {isUpdatingUserPassword ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <KeyRound className="w-3.5 h-3.5" />}
                          <span>עדכן והצפן סיסמה</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* User Status and Delete Actions */}
                <div className="pt-8 border-t border-stone-200">
                  <div className="flex flex-col sm:flex-row gap-4">
                    <button 
                      onClick={() => handleToggleUserSuspension(userToEditPermissions.id, userToEditPermissions.status)}
                      className={`flex-1 py-4 rounded-2xl font-black uppercase tracking-wider transition-all flex items-center justify-center gap-3 ${
                        userToEditPermissions.status === 'suspended' 
                          ? 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100'
                          : 'bg-amber-50 text-amber-600 hover:bg-amber-100'
                      }`}
                    >
                      {userToEditPermissions.status === 'suspended' ? <Unlock className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
                      {userToEditPermissions.status === 'suspended' ? 'בטל השהייה' : 'השהה משתמש'}
                    </button>
                    <button 
                      onClick={() => handleDeleteUser(userToEditPermissions.id)}
                      className="flex-1 py-4 bg-red-50 text-red-600 rounded-2xl font-black uppercase tracking-wider hover:bg-red-100 transition-all flex items-center justify-center gap-3"
                    >
                      <Trash2 className="w-5 h-5" />
                      מחיקת משתמש
                    </button>
                  </div>
                </div>
              </div>

              <div className="p-8 bg-stone-50 border-t border-stone-100 flex gap-4 shrink-0">
                <button 
                  onClick={() => setUserToEditPermissions(null)}
                  className="flex-1 py-4 text-stone-400 font-black uppercase tracking-wider hover:text-stone-600 transition-colors"
                >
                  ביטול
                </button>
                <button 
                  onClick={() => handleUpdateUserPermissions(userToEditPermissions.id, userToEditPermissions.permissions!, userToEditPermissions)}
                  className="flex-[2] py-4 bg-emerald-600 text-white rounded-2xl font-black uppercase tracking-wider shadow-lg shadow-emerald-100 hover:bg-emerald-700 transition-all"
                >
                  עדכן הרשאות
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* User Activity Modal */}
      <AnimatePresence>
        {selectedUserActivity && (
          <div className="fixed inset-0 z-[100] bg-stone-900/40 backdrop-blur-sm flex items-center justify-center p-4 shadow-2xl" dir="rtl">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-[2.5rem] w-full max-w-4xl overflow-hidden shadow-2xl shadow-stone-900/40 max-h-[90vh] flex flex-col"
            >
              {/* Header */}
              <div className="p-8 border-b border-stone-100 bg-stone-900 text-white shrink-0">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-6">
                    {selectedUserActivity.photoURL ? (
                      <img 
                        src={selectedUserActivity.photoURL} 
                        alt={selectedUserActivity.displayName || ''} 
                        className="w-16 h-16 rounded-2xl border-2 border-white/10 shadow-xl"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-2xl bg-white/10 flex items-center justify-center text-white/50">
                        <UserIcon className="w-8 h-8" />
                      </div>
                    )}
                    <div>
                      <div className="flex items-center gap-3">
                        <h3 className="text-2xl font-black">{selectedUserActivity.displayName || 'משתמש'}</h3>
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                          selectedUserActivity.role === 'admin' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-white/10 text-stone-300'
                        }`}>
                          {selectedUserActivity.role === 'admin' ? 'מנהל' : 'משתמש'}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-stone-400 mt-0.5">{selectedUserActivity.email}</p>
                    </div>
                  </div>
                  <button onClick={() => setSelectedUserActivity(null)} className="p-2 text-stone-400 hover:text-white transition-colors">
                    <X className="w-6 h-6" />
                  </button>
                </div>
              </div>

              {/* Tabs */}
              <div className="flex border-b border-stone-200 bg-stone-50/50 px-8 py-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setUserActivityActiveTab('recipes')}
                  className={`relative py-4 px-6 font-black text-sm tracking-wide gap-2 flex items-center transition-all ${
                    userActivityActiveTab === 'recipes' ? 'text-emerald-600' : 'text-stone-400 hover:text-stone-600'
                  }`}
                >
                  <BookOpen className="w-4 h-4" />
                  <span>מתכונים ({recipes.filter(r => r.userId === selectedUserActivity.uid || r.userId === selectedUserActivity.id).length})</span>
                  {userActivityActiveTab === 'recipes' && (
                    <motion.div layoutId="userActivityActiveTabLine" className="absolute bottom-0 left-0 right-0 h-1 bg-emerald-600 rounded-full" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setUserActivityActiveTab('foods')}
                  className={`relative py-4 px-6 font-black text-sm tracking-wide gap-2 flex items-center transition-all ${
                    userActivityActiveTab === 'foods' ? 'text-emerald-600' : 'text-stone-400 hover:text-stone-600'
                  }`}
                >
                  <Database className="w-4 h-4" />
                  <span>רכיבים שנוספו במאגר ({foods.filter(f => f.userId === selectedUserActivity.uid || f.userId === selectedUserActivity.id).length})</span>
                  {userActivityActiveTab === 'foods' && (
                    <motion.div layoutId="userActivityActiveTabLine" className="absolute bottom-0 left-0 right-0 h-1 bg-emerald-600 rounded-full" />
                  )}
                </button>
              </div>

              {/* Content body */}
              <div className="p-8 overflow-y-auto flex-1 bg-stone-50/30">
                {userActivityActiveTab === 'recipes' && (
                  <div className="space-y-4">
                    {recipes.filter(r => r.userId === selectedUserActivity.uid || r.userId === selectedUserActivity.id).length === 0 ? (
                      <div className="text-center py-12 bg-white rounded-3xl border border-stone-100 p-8">
                        <BookOpen className="w-12 h-12 text-stone-300 mx-auto mb-4" />
                        <p className="text-stone-500 font-bold">לא נמצאו מתכונים שנוצרו על ידי משתמש זה.</p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white">
                        <table className="w-full text-right border-collapse">
                          <thead>
                            <tr className="bg-stone-50 text-stone-400 text-[10px] uppercase font-black tracking-widest border-b border-stone-100">
                              <th className="p-4">שם המתכון</th>
                              <th className="p-4 text-center">משקל נטו</th>
                              <th className="p-4 text-center">סטטוס</th>
                              <th className="p-4">עודכן לאחרונה</th>
                              <th className="p-4 text-center">פעולות</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-stone-100">
                            {recipes.filter(r => r.userId === selectedUserActivity.uid || r.userId === selectedUserActivity.id).map((r, rIdx) => (
                              <tr key={`user-act-rec-${r.id || 'r'}-${rIdx}`} className="hover:bg-stone-50/30 transition-colors">
                                <td className="p-4 font-black text-stone-800 text-sm">{r.name}</td>
                                <td className="p-4 text-center text-xs font-bold text-stone-600">{r.netWeight || r.totalWeight || 0} גרם</td>
                                <td className="p-4 text-center">
                                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                    r.status === 'active' 
                                      ? 'bg-emerald-50 text-emerald-700' 
                                      : r.status === 'archived'
                                        ? 'bg-stone-50 text-stone-600'
                                        : 'bg-amber-50 text-amber-700'
                                  }`}>
                                    {r.status === 'active' ? 'מאושר לייצור' : r.status === 'archived' ? 'בארכיון' : 'בפיתוח'}
                                  </span>
                                </td>
                                <td className="p-4 text-xs font-bold text-stone-400">
                                  {r.updatedAt?.seconds 
                                    ? new Date(r.updatedAt.seconds * 1000).toLocaleString('he-IL') 
                                    : (r.updatedAt?.toDate ? r.updatedAt.toDate().toLocaleString('he-IL') : 'לא ידוע')}
                                </td>
                                <td className="p-4 text-center">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedUserActivity(null);
                                      setActiveTab('recipes');
                                      openRecipeEditor(r);
                                    }}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-black rounded-lg transition-colors"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                    עריכה בבונה
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {userActivityActiveTab === 'foods' && (
                  <div className="space-y-4">
                    {foods.filter(f => f.userId === selectedUserActivity.uid || f.userId === selectedUserActivity.id).length === 0 ? (
                      <div className="text-center py-12 bg-white rounded-3xl border border-stone-100 p-8">
                        <Database className="w-12 h-12 text-stone-300 mx-auto mb-4" />
                        <p className="text-stone-500 font-bold">לא נמצאו רכיבים שהתווספו על ידי משתמש זה.</p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white">
                        <table className="w-full text-right border-collapse">
                          <thead>
                            <tr className="bg-stone-50 text-stone-400 text-[10px] uppercase font-black tracking-widest border-b border-stone-100">
                              <th className="p-4">שם הרכיב (עברית)</th>
                              <th className="p-4">שם באנגלית</th>
                              <th className="p-4">קטגוריה</th>
                              <th className="p-4 text-center">מקור</th>
                              <th className="p-4 text-center">פעולות</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-stone-100">
                            {foods.filter(f => f.userId === selectedUserActivity.uid || f.userId === selectedUserActivity.id).map((f, fIdx) => (
                              <tr key={`user-act-food-${f.id || 'f'}-${fIdx}`} className="hover:bg-stone-50/30 transition-colors">
                                <td className="p-4 font-black text-stone-800 text-sm">
                                  <div className="flex flex-col">
                                    <span>{f.nameHe}</span>
                                    {f.brand && <span className="text-[10px] font-bold text-emerald-600">מותג: {f.brand}</span>}
                                  </div>
                                </td>
                                <td className="p-4 text-xs font-bold text-stone-500">{f.nameEn || '-'}</td>
                                <td className="p-4 text-xs font-bold text-stone-600">{getCategoryHebrew(f.category)}</td>
                                <td className="p-4 text-center">
                                  <span className="px-2 py-0.5 rounded-md bg-stone-100 text-stone-600 text-[10px] font-black uppercase">
                                    {f.source === 'USER' ? 'משתמש' : f.source === 'recipe' ? 'מתכון' : f.source}
                                  </span>
                                </td>
                                <td className="p-4 text-center">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedUserActivity(null);
                                      setActiveTab('foods');
                                      openModal(f);
                                    }}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-black rounded-lg transition-colors"
                                  >
                                    <Search className="w-3.5 h-3.5" />
                                    ערוך במאגר
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="p-6 bg-stone-50 border-t border-stone-100 flex justify-end shrink-0">
                <button 
                  type="button"
                  onClick={() => setSelectedUserActivity(null)}
                  className="px-6 py-3 bg-stone-900 text-white rounded-xl font-bold text-sm hover:bg-stone-800 transition-all shadow-md"
                >
                  סגור
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Work Group Management Modal */}
      <AnimatePresence>
        {isGroupModalOpen && (
          <div className="fixed inset-0 z-[110] bg-stone-900/50 backdrop-blur-sm flex items-center justify-center p-4" dir="rtl">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-[2rem] w-full max-w-md overflow-hidden shadow-2xl border border-stone-100 flex flex-col"
            >
              <div className="p-6 bg-stone-900 text-white flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black">{editingGroup ? 'עריכת קבוצת עבודה' : 'הוספת קבוצת עבודה חדשה'}</h3>
                    <p className="text-xs text-stone-400 font-bold">הגדרת קבוצה לחלוקת מתכונים ורכיבים</p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setIsGroupModalOpen(false);
                    setEditingGroup(null);
                    setGroupFormName('');
                    setGroupFormDescription('');
                  }}
                  className="p-2 text-stone-400 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveGroup} className="p-6 space-y-4">
                <div>
                  <label className="block text-xs font-black text-stone-700 uppercase tracking-wider mb-1.5">
                    שם הקבוצה <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={groupFormName}
                    onChange={(e) => setGroupFormName(e.target.value)}
                    placeholder="לדוגמה: יזמים, מחקר ופיתוח, שיווק..."
                    className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl font-bold text-sm text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black text-stone-700 uppercase tracking-wider mb-1.5">
                    תיאור הקבוצה (אופציונלי)
                  </label>
                  <textarea
                    rows={3}
                    value={groupFormDescription}
                    onChange={(e) => setGroupFormDescription(e.target.value)}
                    placeholder="תיאור קצר של מטרת הקבוצה או החברים בה..."
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl font-medium text-sm text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 resize-none"
                  />
                </div>

                <div className="pt-4 border-t border-stone-100 flex gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setIsGroupModalOpen(false);
                      setEditingGroup(null);
                      setGroupFormName('');
                      setGroupFormDescription('');
                    }}
                    className="flex-1 py-3 text-stone-500 font-bold hover:bg-stone-100 rounded-xl transition-all text-sm"
                  >
                    ביטול
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingGroup || !groupFormName.trim()}
                    className="flex-1 py-3 bg-amber-600 text-white rounded-xl font-black text-sm shadow-md hover:bg-amber-700 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isSavingGroup ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                    <span>{editingGroup ? 'שמור שינויים' : 'צור קבוצה'}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Distribution Modal */}
      <AnimatePresence>
        {distributionItem && (
          <div className="fixed inset-0 z-[110] bg-stone-900/50 backdrop-blur-sm flex items-center justify-center p-4" dir="rtl">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-[2.5rem] w-full max-w-xl overflow-hidden shadow-2xl border border-stone-100 flex flex-col max-h-[85vh]"
            >
              <div className="p-6 bg-stone-900 text-white flex items-center justify-between shrink-0">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
                    <Users className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-black">הפצת הרשאות עריכה</h3>
                    <p className="text-xs text-stone-400 font-bold">
                      {distributionItem.type === 'recipe' ? 'מתכון: ' : 'רכיב: '}
                      <span className="text-white">
                        {(distributionItem.item as any).name || (distributionItem.item as any).nameHe || 'פריט ללא שם'}
                      </span>
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setDistributionItem(null)}
                  className="p-2 text-stone-400 hover:text-white transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-4">
                <div className="p-4 bg-amber-50/70 border border-amber-200/60 rounded-2xl">
                  <div className="flex items-center gap-2 text-amber-900 font-black text-sm mb-1">
                    <Info className="w-4 h-4 text-amber-700" />
                    <span>קבוצת שיוך: {distributionItem.item.group || 'יזמים'}</span>
                  </div>
                  <p className="text-xs text-amber-800 leading-relaxed font-medium">
                    חברי הקבוצה המסומנים להלן יוכלו לצפות, לערוך ולשמור שינויים ב{distributionItem.type === 'recipe' ? 'מתכון' : 'רכיב'} זה במקביל אליך.
                  </p>
                </div>

                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-black text-stone-500 uppercase tracking-wider">חברי הקבוצה</span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const targetGroup = distributionItem.item.group || 'יזמים';
                        const groupUserIds = users
                          .filter(u => ((u.group || 'יזמים') === targetGroup) && u.uid !== user?.uid && u.id !== user?.uid)
                          .map(u => u.uid || u.id);
                        setSelectedDistributedUserIds(groupUserIds);
                      }}
                      className="text-xs font-black text-amber-700 hover:underline"
                    >
                      בחר הכל
                    </button>
                    <span className="text-stone-300">|</span>
                    <button
                      type="button"
                      onClick={() => setSelectedDistributedUserIds([])}
                      className="text-xs font-black text-stone-400 hover:underline"
                    >
                      נקה הכל
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {(() => {
                    const targetGroup = distributionItem.item.group || 'יזמים';
                    const groupMembers = users.filter(u => {
                      const uGroup = u.group || 'יזמים';
                      const isSelf = (u.uid === user?.uid || u.id === user?.uid);
                      return uGroup === targetGroup && !isSelf;
                    });

                    if (groupMembers.length === 0) {
                      return (
                        <div className="py-8 text-center text-stone-400 font-bold text-sm bg-stone-50 rounded-2xl">
                          לא נמצאו משתמשים נוספים בקבוצה זו.
                        </div>
                      );
                    }

                    return groupMembers.map((u, uIdx) => {
                      const uId = u.uid || u.id;
                      const isSelected = selectedDistributedUserIds.includes(uId);

                      return (
                        <div
                          key={`dist-user-${uId || 'u'}-${uIdx}`}
                          onClick={() => {
                            setSelectedDistributedUserIds(prev =>
                              prev.includes(uId) ? prev.filter(id => id !== uId) : [...prev, uId]
                            );
                          }}
                          className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                            isSelected
                              ? 'bg-amber-50/50 border-amber-300 shadow-sm'
                              : 'bg-white border-stone-100 hover:border-stone-200'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all ${
                              isSelected ? 'bg-amber-600 border-amber-600 text-white' : 'border-stone-300'
                            }`}>
                              {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                            </div>
                            <div>
                              <p className="text-sm font-black text-stone-800">{u.displayName || 'משתמש'}</p>
                              <p className="text-xs text-stone-400 font-medium">{u.email}</p>
                            </div>
                          </div>
                          <span className={`text-[10px] font-black px-2 py-0.5 rounded-md ${
                            isSelected ? 'bg-amber-100 text-amber-800' : 'bg-stone-100 text-stone-500'
                          }`}>
                            {isSelected ? 'מורשה עריכה' : 'צפייה בלבד'}
                          </span>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>

              <div className="p-6 bg-stone-50 border-t border-stone-100 flex gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setDistributionItem(null)}
                  className="flex-1 py-3.5 text-stone-500 font-bold hover:bg-stone-100 rounded-2xl transition-all text-sm"
                >
                  ביטול
                </button>
                <button
                  type="button"
                  onClick={handleSaveDistribution}
                  disabled={isSavingDistribution}
                  className="flex-[2] py-3.5 bg-amber-600 text-white rounded-2xl font-black text-sm shadow-lg shadow-amber-100 hover:bg-amber-700 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isSavingDistribution ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>שמור הרשאות עריכה ({selectedDistributedUserIds.length})</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* USDA Import Modal */}
      <AnimatePresence>
        {isUsdaImportMinimized && isProcessingUsda && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            onClick={() => {
              setIsUsdaImportMinimized(false);
              setImportSource('USDA'); // Default to USDA if minimized was USDA
            }}
            className="fixed bottom-6 right-6 left-6 sm:left-auto sm:w-96 bg-blue-900 text-white p-4 rounded-2xl shadow-2xl z-[100] cursor-pointer hover:bg-blue-800 transition-all border border-blue-700/50 backdrop-blur-md"
            dir="rtl"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
                <span className="text-sm font-bold">מייבא נתוני USDA...</span>
              </div>
              <span className="text-xs font-mono">{Math.round((usdaProgress.current / usdaProgress.total) * 100)}%</span>
            </div>
            <div className="w-full bg-blue-950 rounded-full h-1.5 overflow-hidden">
              <motion.div 
                className="bg-blue-400 h-full"
                animate={{ width: `${(usdaProgress.current / usdaProgress.total) * 100}%` }}
              />
            </div>
            <div className="flex justify-between mt-2 text-[10px] font-bold text-blue-300">
              <span>{usdaProgress.current} / {usdaProgress.total}</span>
              <span>הצלחות: {usdaSuccess} | שגיאות: {usdaErrors}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {importSource && (
          <div className="fixed inset-0 z-[100] bg-stone-900/40 backdrop-blur-sm overflow-hidden flex items-center justify-center p-4" dir="rtl">
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                className="relative w-full max-w-2xl max-h-[90vh] bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col"
              >
                <div className={`p-6 border-b border-stone-100 flex items-center justify-between shrink-0 ${importSource === 'ISR' ? 'bg-emerald-900' : 'bg-blue-900'} text-white`}>
                  <div className="flex items-center gap-3">
                    <Database className={`w-6 h-6 ${importSource === 'ISR' ? 'text-emerald-400' : 'text-blue-400'}`} />
                    <h2 className="text-xl font-bold">
                      {importSource === 'ISR' ? 'ייבוא מאגר ישראלי' : 'ייבוא נתוני USDA'}
                    </h2>
                  </div>
                  <div className="flex items-center gap-2">
                    {isProcessingUsda && (
                      <button 
                        onClick={() => {
                          setImportSource(null);
                          setIsUsdaImportMinimized(true);
                        }} 
                        className={`p-2 ${importSource === 'ISR' ? 'hover:bg-emerald-800' : 'hover:bg-blue-800'} rounded-full transition-colors`}
                        title="מזער"
                      >
                        <ChevronDown className="w-5 h-5" />
                      </button>
                    )}
                    <button onClick={() => {
                      setImportSource(null);
                      setIsUsdaImportMinimized(false);
                    }} className={`p-2 ${importSource === 'ISR' ? 'hover:bg-emerald-800' : 'hover:bg-blue-800'} rounded-full transition-colors`}>
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                <div className="p-6 space-y-6 overflow-y-auto flex-1">
                  <div className="space-y-4">
                    <p className="text-sm text-stone-600">
                      {importSource === 'ISR' 
                        ? 'בחר קובץ CSV של המאגר הישראלי כדי לייבא רכיבים וערכים תזונתיים.'
                        : 'בחר קובץ JSON של USDA FoodData Central כדי לייבא רכיבים, ערכים תזונתיים ומנות.'}
                    </p>
                    
                    <div 
                      onClick={() => usdaFileInputRef.current?.click()}
                      className={`border-2 border-dashed rounded-3xl p-10 text-center cursor-pointer transition-all ${
                        usdaFile 
                          ? (importSource === 'ISR' ? 'border-emerald-500 bg-emerald-50' : 'border-blue-500 bg-blue-50') 
                          : (importSource === 'ISR' ? 'border-stone-200 hover:border-emerald-400 hover:bg-stone-50' : 'border-stone-200 hover:border-blue-400 hover:bg-stone-50')
                      }`}
                    >
                      <input
                        type="file"
                        ref={usdaFileInputRef}
                        onChange={handleUsdaFileChange}
                        accept={importSource === 'ISR' ? ".csv" : ".json"}
                        className="hidden"
                      />
                      <div className="flex flex-col items-center gap-3">
                        <div className={`w-16 h-16 rounded-2xl flex items-center justify-center ${usdaFile ? (importSource === 'ISR' ? 'bg-emerald-500 text-white' : 'bg-blue-500 text-white') : 'bg-stone-100 text-stone-400'}`}>
                          <FileUp className="w-8 h-8" />
                        </div>
                        {usdaFile ? (
                          <div>
                            <p className={`font-bold ${importSource === 'ISR' ? 'text-emerald-900' : 'text-blue-900'}`}>{usdaFile.name}</p>
                            <p className={`text-xs ${importSource === 'ISR' ? 'text-emerald-600' : 'text-blue-600'}`}>{(usdaFile.size / 1024 / 1024).toFixed(2)} MB</p>
                          </div>
                        ) : (
                          <div>
                            <p className="font-bold text-stone-900">לחץ לבחירת קובץ {importSource === 'ISR' ? 'CSV' : 'JSON'}</p>
                            <p className="text-xs text-stone-500">או גרור את הקובץ לכאן</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                {(isProcessingUsda || isFixingUsda) && (
                  <div className={`p-6 ${importSource === 'ISR' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-blue-50 text-blue-700 border-blue-100'} rounded-3xl border space-y-4`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span className="font-bold">{isFixingUsda ? 'מתקן כינויים...' : 'מעבד נתונים...'}</span>
                      </div>
                      <span className="font-mono text-sm">{usdaProgress.current} / {usdaProgress.total}</span>
                    </div>
                    <div className={`w-full ${importSource === 'ISR' ? 'bg-emerald-200' : 'bg-blue-200'} rounded-full h-3 overflow-hidden`}>
                      <motion.div 
                        className={`${importSource === 'ISR' ? 'bg-emerald-600' : 'bg-blue-600'} h-full`}
                        initial={{ width: 0 }}
                        animate={{ width: `${(usdaProgress.current / usdaProgress.total) * 100}%` }}
                      />
                    </div>
                    {!isFixingUsda && (
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="text-emerald-600">הצלחות: {usdaSuccess}</span>
                        <span className="text-red-600">שגיאות: {usdaErrors}</span>
                      </div>
                    )}
                    {!isFixingUsda && usdaLog.length > 0 && (
                      <button
                        onClick={downloadUsdaLog}
                        className={`mt-2 text-xs ${importSource === 'ISR' ? 'text-emerald-600' : 'text-blue-600'} hover:underline flex items-center gap-1`}
                      >
                        <FileText className="w-3 h-3" />
                        הורד קובץ לוג שגיאות
                      </button>
                    )}
                  </div>
                )}

                {!isProcessingUsda && usdaSuccess > 0 && (
                  <div className="p-6 bg-emerald-50 text-emerald-700 rounded-3xl border border-emerald-100 flex flex-col gap-2">
                    <div className="flex items-center gap-3">
                      <Save className="w-6 h-6" />
                      <p className="font-bold">הייבוא הושלם!</p>
                    </div>
                    <p className="text-sm">
                      עובדו בהצלחה {usdaSuccess} רכיבים.
                      {usdaErrors > 0 && ` נמצאו ${usdaErrors} שגיאות בתהליך.`}
                    </p>
                  </div>
                )}

                {usdaErrorMsg && (
                  <div className="p-6 bg-red-50 text-red-700 rounded-3xl border border-red-100 flex items-center gap-3">
                    <AlertCircle className="w-6 h-6 shrink-0" />
                    <p className="text-sm font-bold">{usdaErrorMsg}</p>
                  </div>
                )}
              </div>

              <div className="p-6 bg-stone-50 border-t border-stone-100 flex justify-between items-center shrink-0">
                <button
                  onClick={startUsdaAliasFix}
                  disabled={isProcessingUsda || isFixingUsda}
                  className="px-6 py-3 text-emerald-600 font-bold hover:bg-emerald-50 rounded-2xl transition-all disabled:opacity-50 flex items-center gap-2 border border-emerald-100"
                >
                  <RefreshCw className={`w-4 h-4 ${isFixingUsda ? 'animate-spin' : ''}`} />
                  תקן כינויים קיימים
                </button>
                <div className="flex gap-3">
                  <button
                    onClick={() => {
                      setImportSource(null);
                      setUsdaFile(null);
                      setUsdaSuccess(0);
                      setUsdaErrors(0);
                      setUsdaErrorMsg(null);
                    }}
                    className="px-6 py-3 text-stone-600 font-semibold hover:bg-stone-200 rounded-2xl transition-all"
                  >
                    סגור
                  </button>
                  <button
                    onClick={startUsdaImport}
                    disabled={!usdaFile || isProcessingUsda || isFixingUsda}
                    className={`px-8 py-3 ${importSource === 'ISR' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-600 hover:bg-blue-700'} text-white font-bold rounded-2xl transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg ${importSource === 'ISR' ? 'shadow-emerald-200' : 'shadow-blue-200'}`}
                  >
                    {isProcessingUsda ? 'מייבא...' : 'התחל ייבוא'}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {isBulkImportOpen && (
          <div className="fixed inset-0 z-[100] bg-stone-900/40 backdrop-blur-sm overflow-hidden flex items-center justify-center p-4" dir="rtl">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-2xl max-h-[90vh] bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col"
            >
              <div className="p-6 border-b border-stone-100 flex items-center justify-between shrink-0 bg-stone-900 text-white">
                <div className="flex items-center gap-3">
                  <Database className="w-6 h-6 text-emerald-400" />
                  <h2 className="text-xl font-bold">ייבוא המוני של רכיבים</h2>
                </div>
                <button onClick={() => setIsBulkImportOpen(false)} className="p-2 hover:bg-stone-800 rounded-full transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-4 overflow-y-auto flex-1 text-right" dir="rtl">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-stone-600">
                    הדבק כאן את נתוני הרכיבים בפורמט JSON (מערך של אובייקטים).
                  </p>
                  <button 
                    onClick={copyJsonTemplate}
                    className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100 transition-colors"
                  >
                    <Save className="w-3 h-3" />
                    העתק תבנית JSON
                  </button>
                </div>
                
                <textarea
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  disabled={isProcessingBulk}
                  placeholder='[{"name": "תפוח", "category": "פירות", "unit": "100 גרם", "nutrients": {"energy": 52}}]'
                  className="w-full h-64 p-4 bg-stone-50 border border-stone-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 focus:border-transparent outline-none transition-all resize-none font-mono text-sm disabled:opacity-50 text-right"
                  dir="ltr"
                />

                {isProcessingBulk && bulkProgress.total > 0 && (
                  <div className="p-4 bg-emerald-50 text-emerald-700 rounded-2xl border border-emerald-100">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-bold">מייבא רכיבים...</span>
                      <span className="text-sm font-mono">{bulkProgress.current} / {bulkProgress.total}</span>
                    </div>
                    <div className="w-full bg-emerald-200 rounded-full h-2 overflow-hidden">
                      <motion.div 
                        className="bg-emerald-600 h-full"
                        initial={{ width: 0 }}
                        animate={{ width: `${(bulkProgress.current / bulkProgress.total) * 100}%` }}
                      />
                    </div>
                  </div>
                )}

                {isProcessingBulk && bulkProgress.total === 0 && (
                  <div className="p-4 bg-stone-100 text-stone-600 rounded-2xl border border-stone-200 flex items-center gap-3">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <p className="text-sm font-medium">מנתח נתונים בעזרת בינה מלאכותית... (זה עשוי לקחת רגע)</p>
                  </div>
                )}

                {bulkError && (
                  <div className="p-4 bg-red-50 text-red-700 rounded-2xl flex items-center gap-3 border border-red-100">
                    <AlertCircle className="w-5 h-5 shrink-0" />
                    <p className="text-sm font-medium">{bulkError}</p>
                  </div>
                )}

                {bulkSuccess !== null && (
                  <div className="p-4 bg-emerald-50 text-emerald-700 rounded-2xl flex items-center gap-3 border border-emerald-100">
                    <Save className="w-5 h-5 shrink-0" />
                    <p className="text-sm font-medium">הייבוא הושלם! {bulkSuccess} רכיבים נוספו בהצלחה.</p>
                  </div>
                )}
              </div>

              <div className="p-6 bg-stone-50 border-t border-stone-100 flex justify-end gap-3 shrink-0">
                <button
                  onClick={() => setIsBulkImportOpen(false)}
                  className="px-6 py-3 text-stone-600 font-semibold hover:bg-stone-200 rounded-2xl transition-all"
                >
                  ביטול
                </button>
                <button
                  onClick={handleBulkImport}
                  disabled={isProcessingBulk || !bulkText.trim()}
                  className="flex items-center gap-2 bg-emerald-600 text-white px-8 py-3 rounded-2xl font-bold hover:bg-emerald-700 transition-all active:scale-95 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isProcessingBulk ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>מעבד נתונים...</span>
                    </>
                  ) : (
                    <>
                      <Languages className="w-5 h-5" />
                      <span>עבד וייבא נתונים</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isAdmin && isXmlImportOpen && (
          <div className="fixed inset-0 z-[100] bg-stone-900/50 backdrop-blur-sm overflow-hidden flex items-center justify-center p-4" dir="rtl">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-3xl max-h-[92vh] bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col border border-stone-200"
            >
              <div className="p-6 border-b border-stone-100 flex items-center justify-between shrink-0 bg-purple-950 text-white">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-purple-800/80 flex items-center justify-center border border-purple-700">
                    <Database className="w-5 h-5 text-purple-300" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-xl font-bold">ייבוא רכיבים מפורמט XML</h2>
                      <span className="px-2 py-0.5 text-[10px] font-black bg-purple-700 text-purple-100 rounded-full uppercase tracking-wider">
                        ADMIN בלבד
                      </span>
                    </div>
                    <p className="text-xs text-purple-200 mt-0.5">
                      הגדר את שם המקור והדבק את תוכן ה-XML לייבוא הרכיבים והערכים התזונתיים שלהם
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    if (!isProcessingXml) {
                      setIsXmlImportOpen(false);
                      setXmlError(null);
                      setXmlSuccess(null);
                    }
                  }}
                  className="p-2 hover:bg-purple-900 rounded-full transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-5 overflow-y-auto flex-1 text-right" dir="rtl">
                {/* Step 1: Custom Source Name Input */}
                <div className="p-4 bg-purple-50/60 border border-purple-200 rounded-2xl space-y-2">
                  <label className="block text-sm font-black text-purple-950">
                    1. שם המקור עבור הרכיבים המיובאים <span className="text-red-500">*</span>
                  </label>
                  <p className="text-xs text-stone-600">
                    הזן את שם המקור לפני הייבוא. כל הרכיבים שיעלו עם הערכים התזונתיים שלהם יקבלו את שם המקור הזה, ולאחר מכן ניתן יהיה לפלטר לפיו בחיפוש רכיבים:
                  </p>
                  <input
                    type="text"
                    value={xmlSourceName}
                    onChange={(e) => {
                      setXmlSourceName(e.target.value);
                      if (xmlError) setXmlError(null);
                    }}
                    disabled={isProcessingXml}
                    placeholder="לדוגמה: צמרת, משרד הבריאות, ספק חומרי גלם..."
                    className="w-full px-4 py-2.5 bg-white border border-purple-300 rounded-xl focus:ring-2 focus:ring-purple-600 focus:border-transparent outline-none transition-all font-bold text-sm text-stone-900 placeholder:font-normal placeholder:text-stone-400"
                  />
                </div>

                {/* Step 2: Empty Window for XML Content */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <label className="block text-sm font-black text-stone-800">
                      2. תוכן XML של הרכיבים והערכים התזונתיים <span className="text-red-500">*</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="file"
                        ref={xmlFileInputRef}
                        onChange={handleXmlFileLoad}
                        accept=".xml,text/xml,application/xml"
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => xmlFileInputRef.current?.click()}
                        disabled={isProcessingXml}
                        className="text-xs font-bold text-purple-700 hover:text-purple-900 bg-purple-50 hover:bg-purple-100 px-3 py-1.5 rounded-xl border border-purple-200 transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <FileUp className="w-3.5 h-3.5" />
                        <span>טען תוכן מקובץ XML (אופציונלי)</span>
                      </button>
                      {xmlContent.trim() && (
                        <button
                          type="button"
                          onClick={() => setXmlContent('')}
                          disabled={isProcessingXml}
                          className="text-xs font-bold text-stone-500 hover:text-red-600 bg-stone-100 hover:bg-red-50 px-2.5 py-1.5 rounded-xl border border-stone-200 transition-colors cursor-pointer"
                        >
                          נקה חלון
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-stone-500">
                    העתק והדבק כאן את תוכן ה-XML המכיל את הרכיבים והערכים התזונתיים שלהם (ל-100 גרם):
                  </p>
                  <textarea
                    value={xmlContent}
                    onChange={(e) => {
                      setXmlContent(e.target.value);
                      if (xmlError) setXmlError(null);
                    }}
                    disabled={isProcessingXml}
                    placeholder={'<foods>\n  <food>\n    <name_he>קמח חיטה מלא</name_he>\n    <category>דגנים</category>\n    <energy_kcal>340</energy_kcal>\n    <protein_g>13.2</protein_g>\n    <carbs_g>72.0</carbs_g>\n    <sugars_g>0.4</sugars_g>\n    <fat_g>2.5</fat_g>\n    <saturated_fat_g>0.4</saturated_fat_g>\n    <sodium_mg>2</sodium_mg>\n    <fiber_g>10.7</fiber_g>\n  </food>\n</foods>'}
                    className="w-full h-72 p-4 bg-stone-50 border border-stone-200 rounded-2xl focus:ring-2 focus:ring-purple-600 focus:border-transparent outline-none transition-all resize-y font-mono text-xs disabled:opacity-50 text-left leading-relaxed"
                    dir="ltr"
                  />
                </div>

                {isProcessingXml && xmlProgress.total > 0 && (
                  <div className="p-5 bg-purple-50 text-purple-900 rounded-2xl border-2 border-purple-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-black flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin text-purple-600" />
                        סטטוס ייבוא: מייבא רכיבים למאגר תחת המקור "{xmlSourceName.trim()}"...
                      </span>
                      <span className="text-sm font-mono font-black bg-white px-3 py-1 rounded-xl border border-purple-200">
                        {xmlProgress.current} / {xmlProgress.total} רכיבים
                      </span>
                    </div>
                    <div className="w-full bg-purple-200 rounded-full h-3 overflow-hidden">
                      <motion.div
                        className="bg-purple-600 h-full"
                        initial={{ width: 0 }}
                        animate={{ width: `${(xmlProgress.current / xmlProgress.total) * 100}%` }}
                      />
                    </div>
                  </div>
                )}

                {isProcessingXml && xmlProgress.total === 0 && (
                  <div className="p-5 bg-purple-50/70 text-purple-900 rounded-2xl border border-purple-200 flex items-center gap-3">
                    <Loader2 className="w-5 h-5 animate-spin text-purple-600" />
                    <p className="text-sm font-black">סטטוס ייבוא: מפענח את תוכן ה-XML ומחלץ רכיבים וערכים תזונתיים...</p>
                  </div>
                )}

                {xmlError && (
                  <div className="p-5 bg-red-50 text-red-800 rounded-2xl border-2 border-red-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
                        <span className="text-sm font-black">סטטוס ייבוא: הייבוא נכשל</span>
                      </div>
                      <span className="px-2.5 py-0.5 bg-red-100 text-red-700 rounded-full text-xs font-black">
                        0 רכיבים יובאו
                      </span>
                    </div>
                    <p className="text-xs font-bold text-red-700 pr-7">{xmlError}</p>
                  </div>
                )}

                {xmlSuccess !== null && (
                  <div className="p-5 bg-emerald-50 text-emerald-950 rounded-2xl border-2 border-emerald-300 space-y-4 shadow-sm">
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                          <Check className="w-6 h-6 stroke-[3]" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-base font-black text-emerald-900">סטטוס ייבוא: עבר בהצלחה!</span>
                            <span className="px-2.5 py-0.5 bg-emerald-600 text-white rounded-full text-xs font-black">
                              הושלם 100%
                            </span>
                          </div>
                          <p className="text-xs font-bold text-emerald-700 mt-0.5">
                            כל הרכיבים נשמרו במאגר הרכיבים תחת המקור "{xmlSourceName.trim()}"
                          </p>
                        </div>
                      </div>
                      <div className="bg-white px-4 py-2.5 rounded-xl border border-emerald-200 text-center shadow-xs">
                        <span className="block text-[10px] font-black text-stone-400 uppercase">רכיבים שיובאו בהצלחה</span>
                        <span className="text-2xl font-black text-emerald-700 font-mono">{xmlSuccess}</span>
                      </div>
                    </div>

                    {xmlImportedPreview.length > 0 && (
                      <div className="bg-white/95 rounded-2xl border border-emerald-200 p-4 space-y-3 shadow-xs">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-black text-stone-700">
                            פירוט רכיבים וערכים תזונתיים שנגזרו ({xmlImportedPreview.length}{xmlSuccess > xmlImportedPreview.length ? ` מתוך ${xmlSuccess}` : ''}):
                          </p>
                          <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100/70 px-2.5 py-0.5 rounded-full border border-emerald-200">
                            הערכים נשמרו ל-100 גרם
                          </span>
                        </div>
                        <div className="max-h-56 overflow-y-auto divide-y divide-emerald-100 pr-1 text-xs">
                          {xmlImportedPreview.map((item, idx) => (
                            <div key={item.id} className="py-2.5 space-y-1.5 first:pt-1 last:pb-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-black text-stone-900 truncate">
                                  {idx + 1}. {item.nameHe}
                                </span>
                                <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-lg border border-emerald-200 shrink-0">
                                  {item.nutrientCount} ערכים תזונתיים
                                </span>
                              </div>
                              {item.sampleNutrients && item.sampleNutrients.length > 0 && (
                                <div className="flex flex-wrap gap-1.5 pt-0.5">
                                  {item.sampleNutrients.map((nut, nIdx) => (
                                    <span
                                      key={nIdx}
                                      className="inline-flex items-center gap-1 text-[11px] font-medium bg-stone-50 hover:bg-emerald-50 text-stone-800 px-2 py-0.5 rounded-md border border-stone-200 transition-colors"
                                      title={`${nut.nameHe}: ${nut.value} ${nut.unitHe}`}
                                    >
                                      <span className="text-stone-600 font-medium">{nut.nameHe}:</span>
                                      <span className="font-black text-emerald-700 font-mono" dir="ltr">
                                        {nut.value} {nut.unitHe}
                                      </span>
                                    </span>
                                  ))}
                                  {item.nutrientCount > item.sampleNutrients.length && (
                                    <span className="text-[10px] text-stone-400 self-center font-bold px-1">
                                      +{item.nutrientCount - item.sampleNutrients.length} נוספים
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setXmlContent('');
                          setXmlSuccess(null);
                          setXmlImportedPreview([]);
                          setXmlError(null);
                        }}
                        className="px-4 py-2 bg-white hover:bg-emerald-100/60 text-emerald-800 border border-emerald-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                      >
                        ייבוא תוכן XML נוסף
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsXmlImportOpen(false);
                          setXmlContent('');
                          setXmlSuccess(null);
                          setXmlImportedPreview([]);
                          setXmlError(null);
                          setActiveTab('foods');
                        }}
                        className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black shadow-sm transition-colors cursor-pointer"
                      >
                        סגור והצג במאגר הרכיבים ({xmlSuccess} רכיבים)
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-6 bg-stone-50 border-t border-stone-100 flex items-center justify-between gap-3 shrink-0">
                <div className="text-xs font-bold text-stone-500">
                  {xmlSuccess !== null ? (
                    <span className="text-emerald-700 font-black">
                      ✓ סטטוס: הייבוא עבר בהצלחה ({xmlSuccess} רכיבים יובאו למקור "{xmlSourceName.trim()}")
                    </span>
                  ) : xmlError ? (
                    <span className="text-red-600 font-black">
                      ✗ סטטוס: הייבוא נכשל - בדוק את הודעת השגיאה למעלה
                    </span>
                  ) : !xmlSourceName.trim() ? (
                    <span className="text-amber-700">* יש להזין את שם המקור כדי לאפשר את הייבוא</span>
                  ) : !xmlContent.trim() ? (
                    <span>הדבק תוכן XML בחלון למעלה</span>
                  ) : (
                    <span className="text-purple-700">מוכן לייבוא תחת המקור: "{xmlSourceName.trim()}"</span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (!isProcessingXml) {
                        setIsXmlImportOpen(false);
                        setXmlError(null);
                        setXmlSuccess(null);
                        setXmlImportedPreview([]);
                      }
                    }}
                    disabled={isProcessingXml}
                    className="px-6 py-3 text-stone-600 font-semibold hover:bg-stone-200 rounded-2xl transition-all cursor-pointer disabled:opacity-50"
                  >
                    {xmlSuccess !== null ? 'סגור' : 'ביטול'}
                  </button>
                  <button
                    type="button"
                    onClick={handleXmlImport}
                    disabled={isProcessingXml || !xmlSourceName.trim() || !xmlContent.trim()}
                    className="flex items-center gap-2 bg-purple-700 text-white px-8 py-3 rounded-2xl font-bold hover:bg-purple-800 transition-all active:scale-95 shadow-lg shadow-purple-200 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {isProcessingXml ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span>מייבא מ-XML...</span>
                      </>
                    ) : (
                      <>
                        <Database className="w-5 h-5" />
                        <span>ייבא רכיבים מ-XML</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[150000] flex items-center justify-center p-4" dir="rtl">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={handleExitWithoutCancel}
              className="absolute inset-0 bg-stone-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.98, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 10 }}
              transition={{ type: 'spring', damping: 30, stiffness: 400 }}
              className="relative w-full max-w-2xl bg-white rounded-[2.5rem] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col font-sans"
            >
              <div className="p-8 border-b border-stone-100 flex items-center justify-between shrink-0 bg-white">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600">
                    {editingFood ? <Edit2 className="w-6 h-6" /> : <Plus className="w-6 h-6" />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                       <h2 className="text-2xl font-black text-stone-900 leading-tight">
                        {editingFood ? (isEditMode ? 'עריכת רכיב' : 'פרטי רכיב') : 'הוספת רכיב חדש'}
                      </h2>
                      {(editingFood?.dataType === 'recipe' || editingFood?.dataType === 'Composite' || editingFood?.source === 'recipe') && (
                        <span className="px-2 py-0.5 bg-amber-50 text-amber-600 border border-amber-100 text-[8px] font-black rounded-full uppercase tracking-widest">
                          RECIPE ID: {editingFood.sourceRecordId || editingFood.id}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-stone-400 font-medium mt-1">
                      {editingFood ? 'עדכן את פרטי הרכיב והערכים התזונתיים' : 'הזן פרטי רכיב חדש למאגר הנתונים'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {editingFood?.id && hasPermission('foods', 'write') && (isAdmin || canEditFood(editingFood) || editingFood.userId === user?.uid) && (
                    <button
                      type="button"
                      onClick={() => handleToggleLock('food', editingFood)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border cursor-pointer ${
                        editingFood.isLocked
                          ? editingFood.lockedByUid === user?.uid
                            ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                            : 'bg-rose-50 text-rose-800 border-rose-300 hover:bg-rose-100'
                          : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-amber-50 hover:text-amber-800 hover:border-amber-200'
                      }`}
                      title={
                        editingFood.isLocked
                          ? editingFood.lockedByUid === user?.uid
                            ? 'נעול על ידך - לחץ לשחרור נעילה'
                            : 'נעול ע״י משתמש אחר'
                          : 'נעל רכיב זה לעריכה בלעדית שלך'
                      }
                    >
                      {editingFood.isLocked ? <Lock className="w-3.5 h-3.5 text-amber-600" /> : <Unlock className="w-3.5 h-3.5 text-stone-400" />}
                      <span>
                        {editingFood.isLocked
                          ? (editingFood.lockedByUid === user?.uid ? 'שחרר נעילה' : 'נעול')
                          : 'נעל רכיב'}
                      </span>
                    </button>
                  )}
                  <button 
                    onClick={handleExitWithoutCancel} 
                    className="p-3 hover:bg-stone-50 text-stone-400 hover:text-stone-900 rounded-2xl transition-all border border-transparent hover:border-stone-100 cursor-pointer"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>
              </div>

              {/* Locked Ingredient Banner */}
              {editingFood?.isLocked && (
                <div className={`px-8 py-2.5 flex items-center justify-between border-b text-xs font-bold shrink-0 ${
                  editingFood.lockedByUid === user?.uid 
                    ? 'bg-amber-50 border-amber-200 text-amber-900' 
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}>
                  <div className="flex items-center gap-2">
                    <Lock className={`w-4 h-4 ${editingFood.lockedByUid === user?.uid ? 'text-amber-600' : 'text-rose-600'} shrink-0`} />
                    <span>
                      {editingFood.lockedByUid === user?.uid 
                        ? 'רכיב זה נעול על ידך לעריכה בלעדית.' 
                        : `רכיב זה נעול כעת לעריכה על ידי ${editingFood.lockedByName || editingFood.lockedByEmail || 'משתמש אחר'}. הנך במצב צפייה בלבד.`
                      }
                    </span>
                  </div>
                  {(editingFood.lockedByUid === user?.uid || isAdmin) && (
                    <button
                      type="button"
                      onClick={() => handleToggleLock('food', editingFood)}
                      className="px-2.5 py-1 bg-white hover:bg-stone-50 rounded-lg border border-stone-200 text-[11px] font-extrabold cursor-pointer transition-all shadow-xs"
                    >
                      {isAdmin && editingFood.lockedByUid !== user?.uid ? 'שחרר נעילת מנהל' : 'שחרר נעילה'}
                    </button>
                  )}
                </div>
              )}

              {isEditMode ? (
                <form onSubmit={handleSubmit} className="flex flex-col overflow-hidden h-full">
                  <div className="p-8 space-y-10 overflow-y-auto flex-1">
                    {!editingFood && (
                      <div className="space-y-4 mb-6">
                        <div className="flex items-center gap-2">
                          <div className="w-1.5 h-6 bg-blue-500 rounded-full" />
                          <h3 className="text-lg font-black text-stone-900">ייבוא מהיר ממפרט רכיב (PDF, תמונה, Word DOC)</h3>
                        </div>
                        <PdfSpecUploader 
                          isAdmin={isAdmin}
                          onParsed={async (parsedData) => {
                            if (parsedData.aliases?.he) {
                              setAliasesText(parsedData.aliases.he.join(', '));
                            } else if (parsedData.nameHe) {
                              setAliasesText(parsedData.nameHe);
                            }
                            
                            // Process unmatched contains and may contain allergens
                            const newlyCreatedContainsIds = await processUnmatchedAllergens([...(parsedData.unmatchedContainsAllergens || []), ...(parsedData.allergens_info?.contains || [])]);
                            const newlyCreatedMayContainIds = await processUnmatchedAllergens([...(parsedData.unmatchedMayContainAllergens || []), ...(parsedData.allergens_info?.may_contain || [])]);
                            
                            setFormData(prev => {
                              const updatedNutrients = { ...prev.nutrients };
                              if (parsedData.nutrients) {
                                Object.entries(parsedData.nutrients).forEach(([key, value]) => {
                                  if (value !== undefined && value !== null) {
                                    updatedNutrients[key] = String(value);
                                  }
                                });
                              }
                              
                              const finalContains = Array.from(new Set([
                                ...(parsedData.containsAllergens || prev.containsAllergens),
                                ...newlyCreatedContainsIds
                              ]));
                              const finalMayContain = Array.from(new Set([
                                ...(parsedData.mayContainAllergens || prev.mayContainAllergens),
                                ...newlyCreatedMayContainIds
                              ]));
                              
                              return {
                                ...prev,
                                nameHe: parsedData.nameHe || prev.nameHe,
                                nameEn: parsedData.nameEn || prev.nameEn,
                                brand: parsedData.brand || prev.brand,
                                barcode: parsedData.barcode || prev.barcode,
                                descriptionHe: parsedData.descriptionHe || prev.descriptionHe,
                                description: parsedData.descriptionHe || prev.descriptionHe,
                                ingredientsText: parsedData.ingredientsText || prev.ingredientsText,
                                countryOfOrigin: parsedData.countryOfOrigin || prev.countryOfOrigin,
                                shelfLifeDuration: parsedData.shelfLifeDuration || parsedData.shelf_life?.duration || prev.shelfLifeDuration,
                                shelfLifeUnit: parsedData.shelfLifeUnit || parsedData.shelf_life?.unit || prev.shelfLifeUnit || 'days',
                                containsAllergens: finalContains,
                                mayContainAllergens: finalMayContain,

                                 foodDeclarations: [
                                   ...(parsedData.foodDeclarations || prev.foodDeclarations || []),
                                   parsedData.storageConditions ? `אחסון: ${parsedData.storageConditions}` : null,
                                   parsedData.shelfLifeDuration !== null && parsedData.shelfLifeDuration !== undefined && parsedData.shelfLifeUnit ? `חיי מדף: ${parsedData.shelfLifeDuration} ${parsedData.shelfLifeUnit}` : null
                                 ].filter(Boolean) as string[],
                                 subIngredients: (parsedData.subIngredients || parsedData.sub_ingredients || (Array.isArray(parsedData.ingredients) ? parsedData.ingredients.map(i => typeof i === 'string' ? {nameHe: i, foodId: `custom-${i}-${Date.now()}`, weightPer100g: 0, percentage: 0, showOnLabel: true} : i) : []) || prev.subIngredients || []),
                                 storageConditions: parsedData.storageConditions || prev.storageConditions,
                                manufacturerSupplier: parsedData.manufacturerSupplier || prev.manufacturerSupplier,
                                manufacturerRawMaterialName: parsedData.manufacturerRawMaterialName || prev.manufacturerRawMaterialName,
                                manufacturerSku: parsedData.manufacturerSku || prev.manufacturerSku,
                                aliases: parsedData.aliases || prev.aliases,
                                category: parsedData.category || 'Other',
                                nutrients: updatedNutrients
                              };
                            });
                          }}
                        />
                      </div>
                    )}
                    {/* Basic Info Section */}
                    <div className="space-y-6">
                      <div className="flex items-center gap-2 mb-4">
                        <div className="w-1.5 h-6 bg-emerald-500 rounded-full" />
                        <h3 className="text-lg font-black text-stone-900">מידע בסיסי</h3>
                      </div>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                        <div className="sm:col-span-2 group">
                          <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">שם הרכיב (עברית)</label>
                          <input
                            required
                            type="text"
                            value={formData.nameHe}
                            onChange={e => setFormData({ ...formData, nameHe: e.target.value })}
                            className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-emerald-500/20 focus:ring-4 focus:ring-emerald-500/5 outline-none transition-all text-lg font-bold text-stone-900 placeholder:text-stone-300"
                            placeholder="לדוגמה: חזה עוף"
                          />
                        </div>

                        <div className="sm:col-span-2 group">
                          <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">
                            שם הרכיב (אנגלית) <span className="text-[10px] font-normal text-stone-400/80">(אופציונלי)</span>
                          </label>
                          <input
                            type="text"
                            value={formData.nameEn}
                            onChange={e => {
                              const cleanedVal = e.target.value.replace(/[^a-zA-Z0-9\s\-\(\)\,\.\/\&\'\"\_]/g, '');
                              setFormData({ ...formData, nameEn: cleanedVal });
                            }}
                            className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-emerald-500/20 focus:ring-4 focus:ring-emerald-500/5 outline-none transition-all text-lg font-bold text-stone-900 placeholder:text-stone-300"
                            placeholder="לדוגמה: Chicken Breast (מאפשר אנגלית בלבד - אופציונלי)"
                          />
                        </div>

                        <div className="sm:col-span-2 group text-right" dir="rtl">
                          <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1 text-right">שם תקני (שם מהמאגר/רכיב מקורי)</label>
                          <input
                            type="text"
                            value={formData.originalName || ''}
                            onChange={e => setFormData({ ...formData, originalName: e.target.value })}
                            className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-emerald-500/20 focus:ring-4 focus:ring-emerald-500/5 outline-none transition-all text-lg font-bold text-stone-900 placeholder:text-stone-300 text-right font-sans"
                            placeholder="לדוגמה: Chicken, breast, meat only, raw (ניתן להשאיר ריק)"
                          />
                        </div>

                        <div className="sm:col-span-2 group text-right" dir="rtl">
                          <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-1 px-1 text-right">
                            תיאור לתצוגה בתווית <span className="text-[10px] font-normal text-stone-400/80">(אופציונלי)</span>
                          </label>
                          <span className="block text-[10px] text-emerald-700 font-bold mb-2 px-1">
                            שדה זה יופיע כשם הרכיב AS IS ברשימת הרכיבים בתווית (אם יושאר ריק יוצג שם הרכיב הרגיל)
                          </span>
                          <input
                            type="text"
                            value={formData.labelDisplayDescription || ''}
                            onChange={e => setFormData({ ...formData, labelDisplayDescription: e.target.value })}
                            className="w-full px-5 py-4 bg-emerald-50/40 border-2 border-emerald-100/80 rounded-[1.25rem] focus:bg-white focus:border-emerald-500/30 focus:ring-4 focus:ring-emerald-500/10 outline-none transition-all text-base font-bold text-stone-900 placeholder:text-stone-300 text-right font-sans"
                            placeholder="לדוגמה: מרציפן (מכיל: שקדים (52%), סוכר, מים, סוכר אינוורטי)"
                          />
                        </div>

                        <div className="sm:col-span-2 group">
                          <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">תיאור מקצועי (עברית)</label>
                          <textarea
                            value={formData.descriptionHe || ''}
                            onChange={e => setFormData({ ...formData, descriptionHe: e.target.value })}
                            className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-emerald-500/20 focus:ring-4 focus:ring-emerald-500/5 outline-none transition-all font-bold text-stone-800 placeholder:text-stone-300 min-h-[100px]"
                            placeholder="תיאור מפורט של הרכיב..."
                          />
                        </div>

                        <div className="sm:col-span-2 group">
                          <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-1 px-1">כינויים נוספים</label>
                          <span className="block text-[10px] text-stone-400 font-bold mb-2 px-1">הזן כינויים נוספים מופרדים בפסיקים (ניתן להוסיף רווחים, תווים מכל סוג ואותיות בעברית ובאנגלית)</span>
                          <input
                            type="text"
                            value={aliasesText}
                            onChange={e => {
                              const val = e.target.value;
                              setAliasesText(val);
                              const parsedAliases = val.split(',')
                                .map(s => s.trim())
                                .filter(Boolean);
                              setFormData(prev => ({
                                  ...prev,
                                  aliases: {
                                    he: parsedAliases
                                  }
                              }));
                            }}
                            className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-emerald-500/20 focus:ring-4 focus:ring-emerald-500/5 outline-none transition-all font-bold text-stone-800 placeholder:text-stone-300"
                            placeholder="לדוגמה: חזה עוף טרי, Chicken Breast, שניצל חזה עוף"
                          />
                        </div>

                        <div className="sm:col-span-2 group">
                          <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-3 px-1">קטגוריות (בחר אחת או יותר)</label>
                          {(() => {
                            const selectedCats = formData.category
                              ? formData.category.split(',').map((s: string) => s.trim()).filter((s: string) => s.length > 0)
                              : [];
                            return (
                              <div className="flex flex-wrap gap-2 p-4 bg-stone-50 rounded-[1.25rem] border border-stone-200/40">
                                {CATEGORIES.map(cat => {
                                  const isSelected = selectedCats.includes(cat.id);
                                  return (
                                    <button
                                      key={cat.id}
                                      type="button"
                                      onClick={() => {
                                        let newList;
                                        if (isSelected) {
                                          newList = selectedCats.filter((id: string) => id !== cat.id);
                                        } else {
                                          newList = [...selectedCats, cat.id];
                                        }
                                        setFormData(prev => ({ ...prev, category: newList.join(', ') }));
                                      }}
                                      className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                                        isSelected
                                          ? 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-sm ring-2 ring-emerald-500/10'
                                          : 'bg-white text-stone-600 border border-slate-200/80 hover:bg-stone-100 hover:text-stone-800'
                                      }`}
                                    >
                                      {cat.he}
                                    </button>
                                  );
                                })}
                              </div>
                            );
                          })()}
                        </div>

                        <div className="group font-bold">
                          <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">מקור</label>
                          <select
                            value={formData.source || 'USER'}
                            onChange={e => setFormData({ ...formData, source: e.target.value })}
                            className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-emerald-500/20 focus:ring-4 focus:ring-emerald-500/5 outline-none transition-all font-bold text-stone-800 cursor-pointer"
                          >
                            <option value="USER">רכיבים שהוספתי (USER)</option>
                            <option value="ISR">מאגר ISR (ישראלי)</option>
                            <option value="USDA">מאגר USDA (בינלאומי)</option>
                            {availableCustomSources.map(src => (
                              <option key={src} value={src}>{src}</option>
                            ))}
                            {formData.source &&
                              formData.source !== 'USER' &&
                              formData.source !== 'ISR' &&
                              formData.source !== 'USDA' &&
                              !availableCustomSources.includes(formData.source) && (
                                <option value={formData.source}>
                                  {formData.source === 'recipe' ? 'מתכון (recipe)' : formData.source}
                                </option>
                              )}
                          </select>
                        </div>

                        <div className="group font-bold">
                          <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">שם יצרן</label>
                          <input
                            type="text"
                            value={formData.brand}
                            onChange={e => setFormData({ ...formData, brand: e.target.value })}
                            className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-emerald-500/20 focus:ring-4 focus:ring-emerald-500/5 outline-none transition-all font-bold text-stone-800 placeholder:text-stone-300"
                            placeholder="אופציונלי"
                          />
                        </div>

                        <div className="group font-bold">
                          <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">ספק</label>
                          <input
                            type="text"
                            value={formData.manufacturerSupplier}
                            onChange={e => setFormData({ ...formData, manufacturerSupplier: e.target.value })}
                            className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-emerald-500/20 focus:ring-4 focus:ring-emerald-500/5 outline-none transition-all font-bold text-stone-800 placeholder:text-stone-300"
                            placeholder="שם היצרן או הספק (אופציונלי)"
                          />
                        </div>

                        {/* Country of Origin */}
                        <div className="group font-bold">
                          <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1 flex items-center gap-1.5">
                            <Globe className="w-3.5 h-3.5 text-stone-400" />
                            ארץ ייצור
                          </label>
                          <input
                            type="text"
                            value={formData.countryOfOrigin || ''}
                            onChange={e => setFormData({ ...formData, countryOfOrigin: e.target.value })}
                            className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-emerald-500/20 focus:ring-4 focus:ring-emerald-500/5 outline-none transition-all font-bold text-stone-800 placeholder:text-stone-300"
                            placeholder="לדוגמה: ישראל, גרמניה (אופציונלי)"
                          />
                        </div>

                        <div className="group font-bold">
                          <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">שם חומר גלם אצל היצרן</label>
                          <input
                            type="text"
                            value={formData.manufacturerRawMaterialName}
                            onChange={e => setFormData({ ...formData, manufacturerRawMaterialName: e.target.value })}
                            className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-emerald-500/20 focus:ring-4 focus:ring-emerald-500/5 outline-none transition-all font-bold text-stone-800 placeholder:text-stone-300"
                            placeholder="שם חומר הגלם אצל היצרן (אופציונלי)"
                          />
                        </div>

                        <div className="group font-bold">
                          <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">מק"ט אצל היצרן</label>
                          <input
                            type="text"
                            value={formData.manufacturerSku}
                            onChange={e => setFormData({ ...formData, manufacturerSku: e.target.value })}
                            className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-emerald-500/20 focus:ring-4 focus:ring-emerald-500/5 outline-none transition-all font-bold text-stone-800 placeholder:text-stone-300 font-mono"
                            placeholder="מקט אצל היצרן (אופציונלי)"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Extended Info Section */}
                    <div className="space-y-6">
                      <div className="flex items-center gap-2 mb-4">
                        <div className="w-1.5 h-6 bg-blue-500 rounded-full" />
                        <h3 className="text-lg font-black text-stone-900">מדדים, מאפיינים ותעודות</h3>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-stone-50 p-6 rounded-[2.5rem] border border-stone-100">
                        {/* Shelf Life */}
                        <div className="group font-bold">
                          <label className="block text-xs font-black text-stone-500 uppercase tracking-widest mb-2 px-1 flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-stone-400" />
                            חיי מדף
                          </label>
                          <div className="flex gap-2">
                            <input
                              type="number"
                              min="0"
                              value={formData.shelfLifeDuration || ''}
                              onChange={e => setFormData({ ...formData, shelfLifeDuration: e.target.value })}
                              className="flex-1 px-5 py-4 bg-white border border-stone-200 rounded-[1.25rem] focus:border-emerald-500/30 focus:ring-4 focus:ring-emerald-500/5 outline-none transition-all font-bold text-stone-850 placeholder:text-stone-300"
                              placeholder="כמות (אופציונלי)"
                            />
                            <select
                              value={formData.shelfLifeUnit || 'days'}
                              onChange={e => setFormData({ ...formData, shelfLifeUnit: e.target.value as any })}
                              className="px-4 py-4 bg-white border border-stone-200 rounded-[1.25rem] focus:border-emerald-500/30 focus:ring-4 focus:ring-emerald-500/5 outline-none transition-all font-bold text-stone-850 cursor-pointer"
                            >
                              <option value="days">ימים</option>
                              <option value="months">חודשים</option>
                            </select>
                          </div>
                        </div>

                        <div className="md:col-span-2 border-t border-stone-200/50 my-2" />

                        {/* Declarations */}
                        <div className="md:col-span-2">
                          <StringListInput
                            label="הצהרות (Declarations)"
                            placeholder="הזן הצהרה (לדוגמה: ללא גלוטן, טבעוני, Non-GMO) ולחץ +"
                            values={formData.foodDeclarations || []}
                            onChange={newVals => setFormData({ ...formData, foodDeclarations: newVals })}
                            icon={FileText}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Allergens Section */}
                    <div className="space-y-6">
                      <div className="flex items-center gap-2 mb-4">
                        <div className="w-1.5 h-6 bg-red-500 rounded-full" />
                        <h3 className="text-lg font-black text-stone-900">מידע על אלרגנים</h3>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 bg-stone-50 p-6 rounded-[2rem] border border-stone-100">
                        {/* Combined Allergens List */}
                        <div className="space-y-4">
                          <div className="flex items-center gap-2 px-1">
                            <AlertTriangle className="w-4 h-4 text-stone-600" />
                            <h4 className="text-sm font-black text-stone-700 uppercase tracking-widest">בחירת אלרגנים</h4>
                          </div>
                          <div className="grid grid-cols-1 gap-2">
                            {(() => {
                              const seenIds = new Set();
                              return expandedAllergens.filter(a => {
                                if (!a.id || seenIds.has(a.id)) return false;
                                seenIds.add(a.id);
                                return true;
                              });
                            })().map((allergen, index) => {
                              const isContains = formData.containsAllergens.includes(allergen.id!);
                              const isMayContain = formData.mayContainAllergens.includes(allergen.id!);
                              const status = isContains ? 'contains' : isMayContain ? 'mayContain' : 'none';

                              const setStatus = (targetStatus: 'contains' | 'mayContain' | 'none') => {
                                  let nextContains = formData.containsAllergens.filter(id => id !== allergen.id);
                                  let nextMayContain = formData.mayContainAllergens.filter(id => id !== allergen.id);
                                  
                                  if (targetStatus === 'contains') {
                                      nextContains.push(allergen.id!);
                                  } else if (targetStatus === 'mayContain') {
                                      nextMayContain.push(allergen.id!);
                                  }
                                  
                                  setFormData(prev => ({ 
                                      ...prev, 
                                      containsAllergens: nextContains,
                                      mayContainAllergens: nextMayContain 
                                  }));
                              };

                              return (
                                <div 
                                  key={`allergen-edit-${allergen.id || index}`}
                                  className="flex items-center justify-between p-3 rounded-xl border border-stone-200 bg-white"
                                >
                                    <div className="flex flex-col">
                                      <span className="text-sm font-bold text-stone-900 leading-none">{allergen.name_he}</span>
                                      <span className="text-[10px] text-stone-400 font-bold uppercase mt-1">{allergen.name_en}</span>
                                      {allergen.id && allergen.id.startsWith('custom-allergen-') && (
                                        <span className="text-[8px] bg-stone-100 text-stone-600 font-black px-1.5 py-0.5 rounded-md mt-1 w-max">אלרגן מותאם</span>
                                      )}
                                    </div>
                                    
                                    <div className="flex gap-1.5">
                                        <button 
                                            type="button"
                                            onClick={() => setStatus('contains')}
                                            className={`text-[10px] font-black px-3 py-1.5 rounded-lg transition-all ${
                                                status === 'contains' ? 'bg-red-600 text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                                            }`}
                                        >
                                            מכיל
                                        </button>
                                        <button 
                                            type="button"
                                            onClick={() => setStatus('mayContain')}
                                            className={`text-[10px] font-black px-3 py-1.5 rounded-lg transition-all ${
                                                status === 'mayContain' ? 'bg-amber-500 text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                                            }`}
                                        >
                                            עלול
                                        </button>
                                        <button 
                                            type="button"
                                            onClick={() => setStatus('none')}
                                            className={`text-[10px] font-black px-3 py-1.5 rounded-lg transition-all ${
                                                status === 'none' ? 'bg-emerald-600 text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                                            }`}
                                        >
                                            ללא
                                        </button>
                                    </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Add missing allergen under the checkboxes */}
                      <div className="bg-stone-50 p-6 rounded-[2rem] border border-stone-200 shadow-sm mt-4">
                        <div className="flex items-center gap-2 mb-3">
                          <Plus className="w-4 h-4 text-emerald-600" />
                          <h4 className="text-xs font-black text-stone-600 uppercase tracking-widest leading-none">חסר אלרגן ברשימה? הוספת אלרגן חדש (ברמה הכללית)</h4>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-3">
                          <input
                            type="text"
                            placeholder="שם האלרגן החדש בעברית... (לדוגמה: פשתן)"
                            value={newCustomAllergenHe}
                            onChange={(e) => setNewCustomAllergenHe(e.target.value)}
                            className="flex-1 px-4 py-3 bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 font-bold text-sm text-stone-800"
                          />
                          <input
                            type="text"
                            placeholder="שם באנגלית... (לדוגמה: Flaxseed)"
                            value={newCustomAllergenEn}
                            onChange={(e) => setNewCustomAllergenEn(e.target.value)}
                            className="flex-1 px-4 py-3 bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 font-bold text-sm text-stone-800"
                          />
                          <button
                            type="button"
                            onClick={handleAddNewCustomAllergen}
                            className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl text-sm transition-all shadow-sm shrink-0 flex items-center justify-center gap-1.5 cursor-pointer font-sans"
                          >
                            <Plus className="w-4 h-4" />
                            <span>הוסף לרשימה</span>
                          </button>
                        </div>
                        {customAllergenError && (
                          <p className="text-xs text-red-650 font-bold mt-2 mr-1">{customAllergenError}</p>
                        )}
                        {customAllergenSuccess && (
                          <p className="text-xs text-emerald-600 font-bold mt-2 mr-1">{customAllergenSuccess}</p>
                        )}
                      </div>
                    </div>

                    {/* Nutrients Section */}
                    <div className="space-y-6">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                          <div className="w-1.5 h-6 bg-blue-500 rounded-full" />
                          <h3 className="text-lg font-black text-stone-900">ערכים תזונתיים וערך מים (ל-100 גרם)</h3>
                        </div>
                        {formData.calculateNutrientsFromSubIngredients ? (
                          <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest bg-emerald-50 px-3 py-1 rounded-full flex items-center gap-1 font-sans">
                            <Calculator className="w-3 h-3" />
                            מחושב אוטומטית מתתי-רכיבים
                          </span>
                        ) : (
                          <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest bg-stone-100 px-3 py-1 rounded-full font-sans">
                            ערכי חובה ורמת לחות/מים
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
                        {ISRAELI_MANDATORY_NUTRIENTS.map(nutrient => (
                          <div key={nutrient.id} className="group">
                            <label className="block text-[10px] font-black text-stone-450 uppercase tracking-widest mb-2 px-1 truncate">
                              {nutrient.labelHe}
                            </label>
                            <div className="relative">
                              <input
                                type="number"
                                step="any"
                                disabled={formData.calculateNutrientsFromSubIngredients}
                                value={formData.calculateNutrientsFromSubIngredients && calculatedSubNutrients 
                                  ? (calculatedSubNutrients[nutrient.id] !== undefined ? calculatedSubNutrients[nutrient.id]?.toFixed(1) : '0') 
                                  : (formData.nutrients[nutrient.id] !== undefined ? formData.nutrients[nutrient.id] : '0')}
                                onChange={e => {
                                  const val = e.target.value;
                                  setFormData({
                                    ...formData,
                                    nutrients: { ...formData.nutrients, [nutrient.id]: val }
                                  });
                                }}
                                className={`w-full px-4 py-4 ${formData.calculateNutrientsFromSubIngredients ? 'bg-emerald-50/50 text-emerald-700' : 'bg-stone-50 text-stone-900'} border-2 border-transparent rounded-2xl focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 outline-none transition-all font-black text-center`}
                              />
                              <span className="absolute left-3 bottom-2 text-[8px] font-black text-stone-300 uppercase">{nutrient.unitHe}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Optional/Added Nutrients List */}
                    {Object.entries(formData.nutrients).some(([id]) => !ISRAELI_MANDATORY_NUTRIENTS.some(mn => mn.id === id)) && (
                      <div className="space-y-6 pt-4 border-t border-stone-100">
                        <div className="flex items-center gap-2 mb-2">
                          <div className="w-1.5 h-6 bg-amber-500 rounded-full" />
                          <h3 className="text-lg font-black text-stone-900">ערכים תזונתיים נוספים שנוספו לרכיב</h3>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                          {Object.entries(formData.nutrients)
                            .filter(([id]) => !ISRAELI_MANDATORY_NUTRIENTS.some(mn => mn.id === id))
                            .map(([id, value], optIdx) => {
                              const predefined = ISRAELI_OPTIONAL_LIST.find(on => on.id === id);
                              const custom = customNutrientMetadata[id];
                              const label = predefined?.labelHe || custom?.labelHe || id;
                              const unit = predefined?.unitHe || custom?.unitHe || '';
                              return (
                                <div key={`opt-nutr-${id}-${optIdx}`} className="relative group p-4 bg-amber-50/30 rounded-2xl border border-amber-500/10">
                                  <button
                                    type="button"
                                    onClick={() => removeNutrient(id)}
                                    className="absolute -top-2 -left-2 w-6 h-6 bg-red-100 hover:bg-red-500 hover:text-white text-red-600 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-sm opacity-0 group-hover:opacity-100 z-10"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                  <label className="block text-[10px] font-black text-stone-500 uppercase tracking-widest mb-2 px-1 truncate">
                                    {label}
                                  </label>
                                  <div className="relative">
                                    <input
                                      type="number"
                                      step="any"
                                      disabled={formData.calculateNutrientsFromSubIngredients}
                                      value={formData.calculateNutrientsFromSubIngredients && calculatedSubNutrients 
                                        ? (calculatedSubNutrients[id] !== undefined ? calculatedSubNutrients[id]?.toFixed(1) : value) 
                                        : value}
                                      onChange={e => {
                                        const val = e.target.value;
                                        setFormData({
                                          ...formData,
                                          nutrients: { ...formData.nutrients, [id]: val }
                                        });
                                      }}
                                      className="w-full px-4 py-4 bg-white border-2 border-stone-100 rounded-2xl focus:border-amber-500/20 focus:ring-4 focus:ring-amber-500/5 outline-none transition-all font-black text-center text-stone-900"
                                    />
                                    <span className="absolute left-3 bottom-2 text-[8px] font-black text-stone-300 uppercase">{unit}</span>
                                  </div>
                                </div>
                              );
                            })}
                        </div>
                      </div>
                    )}

                    {/* Add Additional Nutrient Control block */}
                    <div className="pt-4 border-t border-stone-100 space-y-4">
                      {!showAddNutrientForm ? (
                        <button
                          type="button"
                          onClick={() => setShowAddNutrientForm(true)}
                          className="px-6 py-3 bg-stone-150 hover:bg-stone-200 text-stone-700 font-bold text-xs rounded-xl transition-all flex items-center gap-2 cursor-pointer border border-stone-200 font-sans"
                        >
                          <Plus className="w-4 h-4" />
                          הוסף ערך תזונתי נוסף
                        </button>
                      ) : (
                        <div className="p-6 bg-stone-50 rounded-2xl border-2 border-stone-200/50 space-y-4 animate-in fade-in duration-200">
                          <div className="flex items-center justify-between">
                            <h4 className="text-sm font-black text-stone-800">הוספת ערך תזונתי / ויטמין / מינרל</h4>
                            <button
                              type="button"
                              onClick={() => setShowAddNutrientForm(false)}
                              className="text-stone-400 hover:text-stone-600 transition-colors"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div>
                              <label className="block text-[10px] font-black text-stone-500 uppercase tracking-widest mb-1.5 px-1">
                                בחר ערך תזונתי או ידני
                              </label>
                              <select
                                value={activeAddNutrientId}
                                onChange={e => {
                                  setActiveAddNutrientId(e.target.value);
                                  const predefined = ISRAELI_OPTIONAL_LIST.find(on => on.id === e.target.value);
                                  if (predefined) {
                                    setCustomNutrientType(predefined.type || 'ערך תזונתי');
                                    setCustomNutrientUnitHe(predefined.unitHe || 'גרם');
                                  }
                                }}
                                className="w-full px-4 py-3 bg-white border border-stone-200 rounded-xl outline-none focus:border-blue-500 text-sm font-bold"
                              >
                                <option value="">-- בחר ערך מהרשימה --</option>
                                {ISRAELI_OPTIONAL_LIST
                                  .filter(on => formData.nutrients[on.id] === undefined)
                                  .map(on => (
                                    <option key={on.id} value={on.id}>
                                      {on.labelHe} ({on.unitHe}) - {on.type}
                                    </option>
                                  ))}
                                <option value="custom" className="text-blue-600 font-black">+ הוספת ערך חדש באופן ידני...</option>
                              </select>
                            </div>

                            <div>
                              <label className="block text-[10px] font-black text-stone-500 uppercase tracking-widest mb-1.5 px-1">
                                ערך מספרי (ל-100 גרם)
                              </label>
                              <input
                                type="number"
                                step="any"
                                value={customNutrientValue}
                                onChange={e => setCustomNutrientValue(e.target.value)}
                                placeholder="0"
                                className="w-full px-4 py-3 bg-white border border-stone-200 rounded-xl outline-none focus:border-blue-500 text-sm font-bold text-center"
                              />
                            </div>

                            <div className="flex items-end">
                              {activeAddNutrientId && activeAddNutrientId !== 'custom' && (
                                <button
                                  type="button"
                                  onClick={handleAddNewNutrient}
                                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl transition-all cursor-pointer uppercase tracking-widest font-sans"
                                >
                                  הוסף לרשימה
                                </button>
                              )}
                            </div>
                          </div>

                          {activeAddNutrientId === 'custom' && (
                            <div className="p-4 bg-white/70 rounded-xl border border-stone-150 space-y-4 animate-in slide-in-from-top duration-200">
                              <h5 className="text-xs font-black text-stone-700">פרטי הערך המותאם אישית</h5>
                              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                <div>
                                  <label className="block text-[10px] font-black text-stone-400 uppercase tracking-widest mb-1.5 px-1">
                                    שם הערך (עברית)
                                  </label>
                                  <input
                                    type="text"
                                    value={customNutrientNameHe}
                                    onChange={e => setCustomNutrientNameHe(e.target.value)}
                                    placeholder="לדוגמא: ויטמין K"
                                    className="w-full px-4 py-3 bg-white border border-stone-200 rounded-xl outline-none focus:border-blue-500 text-sm font-bold"
                                  />
                                </div>

                                <div>
                                  <label className="block text-[10px] font-black text-stone-400 uppercase tracking-widest mb-1.5 px-1">
                                    סוג הערך
                                  </label>
                                  <select
                                    value={customNutrientType}
                                    onChange={e => setCustomNutrientType(e.target.value)}
                                    className="w-full px-4 py-3 bg-white border border-stone-200 rounded-xl outline-none focus:border-blue-500 text-sm font-bold"
                                  >
                                    <option value="ערך תזונתי">ערך תזונתי</option>
                                    <option value="ויטמין">ויטמין</option>
                                    <option value="מינרל">מינרל</option>
                                    <option value="אחר">אחר</option>
                                  </select>
                                </div>

                                <div>
                                  <label className="block text-[10px] font-black text-stone-400 uppercase tracking-widest mb-1.5 px-1">
                                    יחידת מידה
                                  </label>
                                  <select
                                    value={customNutrientUnitHe}
                                    onChange={e => setCustomNutrientUnitHe(e.target.value)}
                                    className="w-full px-4 py-3 bg-white border border-stone-200 rounded-xl outline-none focus:border-blue-500 text-sm font-bold"
                                  >
                                    <option value="גרם">גרם</option>
                                    <option value="מ״ג">מ״ג</option>
                                    <option value="מק״ג">מק״ג</option>
                                    <option value="קק״ל">קק״ל</option>
                                    <option value="יחידה אחרת">יחידה אחרת...</option>
                                  </select>
                                </div>

                                {customNutrientUnitHe === 'יחידה אחרת' && (
                                  <div>
                                    <label className="block text-[10px] font-black text-stone-400 uppercase tracking-widest mb-1.5 px-1">
                                      ציין יחידה אחרת
                                    </label>
                                    <input
                                      type="text"
                                      value={customNutrientUnitHeOther}
                                      onChange={e => setCustomNutrientUnitHeOther(e.target.value)}
                                      placeholder="יחידה מותאמת אישית"
                                      className="w-full px-4 py-3 bg-white border border-stone-200 rounded-xl outline-none focus:border-blue-500 text-sm font-bold"
                                    />
                                  </div>
                                )}
                              </div>

                              <div className="flex justify-end pt-2">
                                <button
                                  type="button"
                                  onClick={handleAddNewNutrient}
                                  className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs rounded-xl transition-all cursor-pointer uppercase tracking-widest font-sans"
                                >
                                  שמור והוסף ערך
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Sub-ingredients Section */}
                    <div className="space-y-6">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                          <div className="w-1.5 h-6 bg-orange-500 rounded-full" />
                          <h3 className="text-lg font-black text-stone-900">רכיבים (תתי רכיבים)</h3>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-stone-500">חשב ערכים מתתי רכיבים</span>
                          <button
                            type="button"
                            onClick={() => setFormData({ ...formData, calculateNutrientsFromSubIngredients: !formData.calculateNutrientsFromSubIngredients })}
                            className={`w-12 h-6 rounded-full transition-all relative ${formData.calculateNutrientsFromSubIngredients ? 'bg-emerald-500' : 'bg-stone-200'}`}
                          >
                            <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${formData.calculateNutrientsFromSubIngredients ? 'left-1' : 'left-7'}`} />
                          </button>
                        </div>
                      </div>

                      <div className="relative">
                        <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-stone-400" />
                        <input
                          type="text"
                          value={subIngredientSearch}
                          onChange={e => setSubIngredientSearch(e.target.value)}
                          className="w-full pr-12 pl-4 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-orange-500/20 focus:ring-4 focus:ring-orange-500/5 outline-none transition-all font-bold text-stone-800 placeholder:text-stone-300"
                          placeholder="חפש רכיב להוספה כתת-רכיב..."
                        />
                        
                        {subIngredientSearch && (
                          <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-stone-200 rounded-2xl shadow-xl z-50 max-h-60 overflow-y-auto">
                            {foods
                              .map(f => {
                                const nameTargets = [f.nameHe, f.nameEn].filter(Boolean);
                                const aliasesList = f.aliases?.he || (Array.isArray(f.aliases) ? f.aliases : []);
                                const aliasTargets = Array.isArray(aliasesList) ? aliasesList.filter(Boolean) : [];
                                const nameEval = evaluateSearchMatch(subIngredientSearch, nameTargets);
                                const aliasEval = evaluateSearchMatch(subIngredientSearch, aliasTargets);
                                const catEval = evaluateSearchMatch(subIngredientSearch, [f.category].filter(Boolean));
                                if (!nameEval.matched && !aliasEval.matched && !catEval.matched) return null;
                                const isName = nameEval.matched;
                                const score = isName ? nameEval.score + 100000 : (aliasEval.matched ? aliasEval.score + 10000 : catEval.score);
                                return { food: f, isName, score };
                              })
                              .filter((item): item is NonNullable<typeof item> => item !== null)
                              .sort((a, b) => {
                                if (a.isName !== b.isName) return (b.isName ? 1 : 0) - (a.isName ? 1 : 0);
                                return b.score - a.score;
                              })
                              .map(item => item.food)
                              .slice(0, 5)
                              .map((f, fIdx) => (
                              <button
                                key={`${f.id}-${fIdx}`}
                                type="button"
                                onClick={() => addSubIngredient(f)}
                                className="w-full px-4 py-3 text-right hover:bg-orange-50 transition-colors border-b border-stone-100 last:border-0"
                              >
                                <p className="font-bold text-stone-900">{f.nameHe}</p>
                                <p className="text-[10px] text-stone-400">{f.category}</p>
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={() => addSubIngredient({ id: `custom-${Date.now()}`, nameHe: subIngredientSearch })}
                              className="w-full px-4 py-3 text-right hover:bg-blue-50 transition-colors text-blue-600 font-bold flex items-center gap-2"
                            >
                              <Plus className="w-4 h-4" />
                              הוסף "{subIngredientSearch}" כרכיב מותאם אישית
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="space-y-3">
                        {formData.subIngredients.map((sub, idx) => (
                          <div key={`main-form-sub-${idx}-${sub.id || sub.foodId || 'new'}`} className="flex items-center gap-4 p-4 bg-stone-50 rounded-2xl border border-stone-100">
                            <div className="flex-1">
                              <p className="font-bold text-stone-900">{sub.nameHe}</p>
                              <p className="text-[10px] text-stone-400 font-semibold">תת-רכיב</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <div className="flex flex-col items-center">
                                <label className="text-[10px] font-bold text-stone-400 mb-1">גרם ל-100ג</label>
                                <input
                                  type="number"
                                  step="any"
                                  value={sub.weightPer100g}
                                  onChange={e => updateSubIngredient(idx, 'weightPer100g', parseFloat(e.target.value) || 0)}
                                  className="w-20 px-2 py-1 bg-white border border-stone-200 rounded-lg text-center font-bold outline-none focus:ring-2 focus:ring-orange-500"
                                />
                              </div>
                              <div className="flex flex-col items-center">
                                <label className="text-[10px] font-bold text-stone-400 mb-1">אחוז (%)</label>
                                <input
                                  type="number"
                                  step="any"
                                  value={sub.percentage ?? ''}
                                  onChange={e => updateSubIngredient(idx, 'percentage', parseFloat(e.target.value) || 0)}
                                  className="w-20 px-2 py-1 bg-white border border-stone-200 rounded-lg text-center font-bold outline-none focus:ring-2 focus:ring-orange-500"
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() => removeSubIngredient(idx)}
                                className="p-2 text-stone-400 hover:text-red-500 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-5 h-5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>


                  </div>

                  <div className="p-8 bg-stone-50 border-t border-stone-100 flex justify-end gap-4 shrink-0">
                    <button
                      type="button"
                      onClick={closeModal}
                      className="px-8 py-4 text-stone-500 font-black hover:bg-stone-100 rounded-[1.25rem] transition-all text-sm uppercase tracking-widest cursor-pointer"
                    >
                      ביטול
                    </button>
                    {editingFood?.isLocked && (editingFood.lockedByUid === user?.uid || isAdmin) && (
                      <button
                        type="button"
                        disabled={isSavingFood}
                        onClick={(e) => {
                          unlockFoodOnSaveRef.current = true;
                          const form = (e.currentTarget as HTMLButtonElement).form;
                          if (form) form.requestSubmit();
                        }}
                        className="px-6 py-4 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-black rounded-[1.25rem] transition-all shadow-xl shadow-emerald-200 flex items-center gap-2 text-sm uppercase tracking-wider cursor-pointer"
                        title="שמור שינויים ושחרר את הנעילה כדי שמשתמשים אחרים יוכלו לערוך"
                      >
                        <Unlock className="w-5 h-5 text-emerald-200" />
                        עדכן ושחרר נעילה
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={isSavingFood}
                      className="px-12 py-4 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-black rounded-[1.25rem] transition-all shadow-xl shadow-emerald-200 flex items-center gap-3 text-sm uppercase tracking-widest cursor-pointer"
                    >
                      {isSavingFood ? (
                        <>
                          <Loader2 className="w-5 h-5 animate-spin" />
                          שומר...
                        </>
                      ) : (
                        <>
                          <Save className="w-5 h-5" />
                          {editingFood ? 'עדכן רכיב' : 'שמור רכיב'}
                        </>
                      )}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-col overflow-hidden h-full">
                  <div className="p-8 space-y-10 overflow-y-auto flex-1">
                    {/* View Mode Content */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                      <div className="space-y-8">
                        <div>
                          <p className="text-[10px] font-black text-stone-400 uppercase tracking-widest mb-2">שם הרכיב</p>
                          <h3 className="text-3xl font-black text-stone-900 leading-tight">{editingFood?.nameHe}</h3>
                          {editingFood?.nameEn && (
                            <p className="text-lg text-stone-400 font-medium italic mt-1">{editingFood.nameEn}</p>
                          )}
                          {editingFood?.originalName?.trim() && (
                            <div className="mt-4 p-4 bg-amber-50/40 border border-amber-100/60 rounded-2xl text-right" dir="rtl">
                              <p className="text-[10px] font-black text-stone-400 uppercase tracking-widest mb-1.5">שם תקני (שם מהמאגר/רכיב מקורי)</p>
                              <p className="text-sm font-black text-stone-800 leading-relaxed font-sans">{editingFood.originalName}</p>
                            </div>
                          )}
                          {editingFood?.labelDisplayDescription?.trim() && (
                            <div className="mt-4 p-4 bg-emerald-50/50 border border-emerald-200/70 rounded-2xl text-right" dir="rtl">
                              <p className="text-[10px] font-black text-emerald-700 uppercase tracking-widest mb-1.5">תיאור לתצוגה בתווית (AS IS)</p>
                              <p className="text-sm font-black text-stone-900 leading-relaxed font-sans">{editingFood.labelDisplayDescription}</p>
                            </div>
                          )}
                          {editingFood?.descriptionHe && (
                            <p className="text-stone-600 font-medium mt-4 leading-relaxed bg-stone-50 p-4 rounded-2xl border border-stone-100 font-sans">
                              {editingFood.descriptionHe}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <span className="px-4 py-2 bg-emerald-50 text-emerald-700 rounded-xl text-xs font-black uppercase tracking-widest border border-emerald-100">
                            {getCategoryHebrew(editingFood?.category)}
                          </span>
                          {editingFood?.source && (
                            <span className="px-4 py-2 bg-purple-50 text-purple-700 rounded-xl text-xs font-black uppercase tracking-widest border border-purple-100">
                              מקור: {editingFood.source === 'USER' ? 'רכיבים שהוספתי (USER)' : editingFood.source === 'ISR' ? 'מאגר ISR (ישראלי)' : editingFood.source === 'USDA' ? 'מאגר USDA' : editingFood.source === 'recipe' ? 'מתכון' : editingFood.source}
                            </span>
                          )}
                          {editingFood?.brand?.trim() && (
                            <span className="px-4 py-2 bg-blue-50 text-blue-700 rounded-xl text-xs font-black uppercase tracking-widest border border-blue-100">
                              יצרן: {editingFood.brand}
                            </span>
                          )}
                          {console.log('editingFood countryOfOrigin:', editingFood?.countryOfOrigin)}
                          {editingFood?.countryOfOrigin?.trim() && (
                            <span className="px-4 py-2 bg-orange-50 text-orange-700 rounded-xl text-xs font-black uppercase tracking-widest border border-orange-100 flex items-center gap-1.5">
                              <Globe className="w-3.5 h-3.5 text-orange-500" />
                              ארץ ייצור: {editingFood.countryOfOrigin}
                            </span>
                          )}
                          {(editingFood?.sourceRecordId || editingFood?.id) && (
                            <span className={`px-4 py-2 ${
                              editingFood.dataType === 'recipe' || editingFood.dataType === 'Composite' || editingFood.source === 'recipe'
                                ? 'bg-amber-50 text-amber-600 border-amber-100' 
                                : editingFood.dataType === 'XML Import' || String(editingFood.id || '').startsWith('xml-') || (editingFood.source !== 'USDA' && editingFood.source !== 'ISR' && editingFood.source !== 'USER')
                                  ? 'bg-indigo-50 text-indigo-700 border-indigo-100'
                                  : editingFood.source === 'USER'
                                    ? 'bg-purple-50 text-purple-600 border-purple-100'
                                    : 'bg-stone-100 text-stone-600 border-stone-200'
                            } rounded-xl text-xs font-mono font-bold border`}>
                              {editingFood.dataType === 'recipe' || editingFood.dataType === 'Composite' || editingFood.source === 'recipe'
                                ? 'RECIPE ID' 
                                : editingFood.dataType === 'XML Import' || String(editingFood.id || '').startsWith('xml-')
                                  ? 'SYS ID'
                                  : editingFood.source === 'USER'
                                    ? 'MY ID'
                                    : editingFood.source === 'ISR'
                                      ? 'ISR ID'
                                      : editingFood.source === 'USDA'
                                        ? 'USDA ID'
                                        : 'SYS ID'}: {editingFood.sourceRecordId || editingFood.id}
                            </span>
                          )}
                        </div>

                        {editingFood?.aliases?.he && Array.isArray(editingFood.aliases.he) && editingFood.aliases.he.length > 0 && (
                          <div>
                            <p className="text-[10px] font-black text-stone-400 uppercase tracking-widest mb-3">כינויים נוספים</p>
                            <div className="flex flex-wrap gap-2">
                              {editingFood.aliases.he.map((alias, i) => (
                                <span key={i} className="px-3 py-1.5 bg-stone-50 text-stone-600 rounded-lg text-sm font-bold border border-stone-100">
                                  {alias}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Allergens Display block */}
                        <div className="space-y-3 bg-stone-50 border border-stone-100 p-5 rounded-[1.5rem] mt-4">
                          <h4 className="text-xs font-black text-stone-500 uppercase tracking-widest flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 text-stone-400 animate-pulse" />
                            רגישויות ואלרגנים של הרכיב
                          </h4>
                          {((editingFood?.containsAllergens && editingFood.containsAllergens.length > 0) || 
                            (editingFood?.mayContainAllergens && editingFood.mayContainAllergens.length > 0)) ? (
                            <div className="space-y-2.5">
                              {editingFood.containsAllergens && editingFood.containsAllergens.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[11px] font-black text-red-700 shrink-0">מכיל:</span>
                                  <div className="flex flex-wrap gap-1">
                                    {editingFood.containsAllergens.map((id, idIdx) => (
                                      <span key={`view-contains-${id}-${idIdx}`} className="px-2.5 py-1 bg-red-50 text-red-700 border border-red-150/60 rounded-lg text-xs font-black whitespace-nowrap">
                                        {getAllergenDisplayNameHe(id, allergens)}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}
                              {editingFood.mayContainAllergens && editingFood.mayContainAllergens.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[11px] font-black text-amber-700 shrink-0">עלול להכיל:</span>
                                  <div className="flex flex-wrap gap-1">
                                    {editingFood.mayContainAllergens.map((id, idIdx) => (
                                      <span key={`view-may-${id}-${idIdx}`} className="px-2.5 py-1 bg-amber-50 text-amber-700 border border-amber-150/60 rounded-lg text-xs font-black whitespace-nowrap">
                                        {getAllergenDisplayNameHe(id, allergens)}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          ) : (
                            <p className="text-xs text-stone-400 font-black">לא סומנו אלרגנים עבור רכיב זה</p>
                          )}
                        </div>

                        {/* Manufacturer & Sku & Original Name details block */}
                        {((editingFood?.brand?.trim()) ||
                          (editingFood?.manufacturerSupplier?.trim()) ||
                          (editingFood?.countryOfOrigin?.trim()) ||
                          (editingFood?.manufacturerRawMaterialName?.trim()) ||
                          (editingFood?.manufacturerSku?.trim())) && (
                          <div className="space-y-4 bg-stone-50 border border-stone-100 p-5 rounded-[1.5rem] mt-4">
                            <h4 className="text-xs font-black text-stone-500 uppercase tracking-widest flex items-center gap-1.5">
                              <Info className="w-3.5 h-3.5 text-stone-400" />
                              פרטי יצרן וספק
                            </h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3.5 text-xs font-sans">
                              {editingFood?.brand?.trim() && (
                                <div className="flex justify-between items-center py-1 border-b border-stone-200/40">
                                  <span className="font-bold text-stone-400">יצרן</span>
                                  <span className="font-black text-stone-850">{editingFood.brand}</span>
                                </div>
                              )}
                              {editingFood?.manufacturerSupplier?.trim() && (
                                <div className="flex justify-between items-center py-1 border-b border-stone-200/40">
                                  <span className="font-bold text-stone-400">ספק</span>
                                  <span className="font-black text-stone-850">{editingFood.manufacturerSupplier}</span>
                                </div>
                              )}
                              {editingFood?.countryOfOrigin?.trim() && (
                                <div className="flex justify-between items-center py-1 border-b border-stone-200/40">
                                  <span className="font-bold text-stone-400">ארץ ייצור</span>
                                  <span className="font-black text-stone-850">{editingFood.countryOfOrigin}</span>
                                </div>
                              )}
                              {editingFood?.manufacturerRawMaterialName?.trim() && (
                                <div className="flex justify-between items-center py-1 border-b border-stone-200/40">
                                  <span className="font-bold text-stone-400">שם חומר גלם אצל היצרן</span>
                                  <span className="font-black text-stone-850">{editingFood.manufacturerRawMaterialName}</span>
                                </div>
                              )}
                              {editingFood?.manufacturerSku?.trim() && (
                                <div className="flex justify-between items-center py-1 border-b border-stone-200/40">
                                  <span className="font-bold text-stone-400">מק"ט אצל היצרן</span>
                                  <span className="font-black text-stone-850 font-mono">{editingFood.manufacturerSku}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Extended characteristics and quality parameters display block */}
                        {((editingFood?.shelfLifeDuration !== undefined && editingFood?.shelfLifeDuration !== null && String(editingFood.shelfLifeDuration) !== '') ||
                          (editingFood?.foodDeclarations && editingFood.foodDeclarations.length > 0)) && (
                          <div className="space-y-4 bg-stone-50 border border-stone-100 p-5 rounded-[1.5rem] mt-4">
                            <h4 className="text-xs font-black text-stone-500 uppercase tracking-widest flex items-center gap-1.5">
                              <Award className="w-3.5 h-3.5 text-stone-400" />
                              מדדים ותעודות איכות
                            </h4>
                            <div className="grid grid-cols-1 gap-3.5 text-xs font-sans">
                              {editingFood?.shelfLifeDuration !== undefined && editingFood?.shelfLifeDuration !== null && String(editingFood.shelfLifeDuration) !== '' && (
                                <div className="flex justify-between items-center py-1 border-b border-stone-200/40">
                                  <span className="font-bold text-stone-400 flex items-center gap-1">
                                    <Clock className="w-3.5 h-3.5" />
                                    חיי מדף
                                  </span>
                                  <span className="font-black text-stone-800">
                                    {editingFood.shelfLifeDuration} {editingFood.shelfLifeUnit === 'months' ? 'חודשים' : 'ימים'}
                                  </span>
                                </div>
                              )}

                              {editingFood?.foodDeclarations && editingFood.foodDeclarations.length > 0 && (
                                <div className="py-1 space-y-1.5">
                                  <span className="font-bold text-stone-400 flex items-center gap-1">
                                    <FileText className="w-3.5 h-3.5" />
                                    הצהרות
                                  </span>
                                  <div className="flex flex-wrap gap-1">
                                    {editingFood.foodDeclarations.map((val, idx) => (
                                      <span key={`declaration-${val}-${idx}`} className="px-2 py-1 bg-blue-50 border border-blue-150/50 rounded-lg font-black text-blue-800">
                                        {val}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="bg-gradient-to-br from-emerald-800 to-emerald-950 rounded-[2rem] p-8 text-white shadow-2xl relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/10 rounded-full blur-3xl -mr-16 -mt-16" />
                        <div className="relative z-10">
                          <h4 className="text-lg font-black mb-6 flex items-center gap-2">
                            <Calculator className="w-5 h-5 text-emerald-400" />
                            ערכים ל-100 גרם
                          </h4>
                          <div className="grid grid-cols-2 gap-4 sm:gap-6">
                            {MANDATORY_NUTRIENTS.map(nutrient => (
                              <div key={nutrient.id} className="bg-white/10 p-4 rounded-2xl border border-white/10 backdrop-blur-sm flex flex-col justify-between">
                                <p className="text-[10px] text-emerald-200/60 uppercase font-black tracking-widest mb-1 truncate">{nutrient.labelHe}</p>
                                <div className="flex flex-col">
                                  <span className="text-2xl font-black text-white leading-tight font-rubik">
                                    {editingFood?.nutrientsSummary?.[nutrient.id] || 0}
                                  </span>
                                  <span className="text-[11px] font-bold text-emerald-200/70 leading-normal mt-0.5">
                                    {nutrient.unitHe}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Sub-ingredients List in View Mode */}
                    {editingFood?.subIngredients && editingFood.subIngredients.length > 0 && (
                      <div className="space-y-6">
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center gap-2">
                            <div className="w-1.5 h-6 bg-orange-500 rounded-full" />
                            <h3 className="text-lg font-black text-stone-900">הרכב רכיב (תתי-רכיבים)</h3>
                          </div>
                          <div className="flex items-center gap-1 text-[10px] font-black text-stone-400 uppercase tracking-widest bg-stone-100 px-3 py-1 rounded-full">
                            <Info className="w-3 h-3" />
                            סימון כמות רכיב (QUID)
                          </div>
                        </div>
                        
                        <div className="bg-white rounded-[1.5rem] border border-stone-200 overflow-hidden shadow-sm">
                          <div className="grid grid-cols-12 gap-4 px-6 py-3 bg-stone-50 border-b border-stone-200 text-[10px] font-black text-stone-400 uppercase tracking-widest">
                            <div className="col-span-6">שם תת-רכיב</div>
                            <div className="col-span-3 text-center">אחוז במוצר</div>
                            <div className="col-span-3 text-left">ניסוח סימון</div>
                          </div>
                          <div className="divide-y divide-stone-100">
                            {renderSubIngredients(editingFood.subIngredients)}
                          </div>
                          <div className="px-6 py-3 bg-amber-50/30 border-t border-stone-100">
                            <p className="text-[9px] text-amber-800 leading-relaxed font-semibold">
                              <span className="font-bold">הערת רגולציה:</span> אחוז הרכיב (QUID) מחושב מתוך המשקל הנטו הסופי של המוצר. עבור רכיבים מרוכזים (מעל 100%), הניסוח משתנה ל-"שימשו X גרם להכנת 100 גרם מוצר".
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Full Nutrients List in View Mode */}
                    <div className="space-y-6">
                      <div className="flex items-center gap-2 mb-4">
                        <div className="w-1.5 h-6 bg-amber-500 rounded-full" />
                        <h3 className="text-lg font-black text-stone-900">פירוט רכיבים מלא</h3>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                        {editingFood?.nutrients && editingFood.nutrients.length > 0 ? (
                          editingFood.nutrients
                            .filter(n => (n.value || 0) > 0 || n.code === 'water_g')
                            .map(nutrient => (
                              <div key={nutrient.code} className="p-4 bg-stone-50 rounded-2xl border border-stone-100 hover:bg-white hover:shadow-md transition-all flex flex-col justify-between">
                                <p className="text-[10px] text-stone-450 uppercase font-black tracking-widest mb-1 truncate">
                                  {(() => {
                                    const info = translateNutrientId(nutrient.code);
                                    return info.isTranslated ? info.label : (nutrient.name_he || nutrient.name_en || nutrient.code);
                                  })()}
                                </p>
                                <div className="flex flex-col">
                                  <span className="text-lg font-black text-stone-900 leading-tight font-rubik">
                                    {nutrient.value || 0}
                                  </span>
                                  <span className="text-[11px] font-bold text-stone-400 leading-normal mt-0.5">
                                    {(() => {
                                      const info = translateNutrientId(nutrient.code);
                                      return info.isTranslated ? info.unit : (nutrient.unit_he || '');
                                    })()}
                                  </span>
                                </div>
                              </div>
                            ))
                        ) : (
                          ALL_NUTRIENTS.filter(n => (editingFood?.nutrientsSummary?.[n.id] || 0) > 0 || n.id === 'water_g').map(nutrient => (
                            <div key={nutrient.id} className="p-4 bg-stone-50 rounded-2xl border border-stone-100 hover:bg-white hover:shadow-md transition-all flex flex-col justify-between">
                              <p className="text-[10px] text-stone-450 uppercase font-black tracking-widest mb-1 truncate">{nutrient.labelHe}</p>
                              <div className="flex flex-col">
                                <span className="text-lg font-black text-stone-900 leading-tight font-rubik">
                                  {editingFood?.nutrientsSummary?.[nutrient.id] || 0}
                                </span>
                                <span className="text-[11px] font-bold text-stone-400 leading-normal mt-0.5">
                                  {nutrient.unitHe}
                                </span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="p-8 bg-stone-50 border-t border-stone-100 flex items-center justify-between gap-4 shrink-0">
                    <div>
                      {editingFood?.id && hasPermission('foods', 'write') && (isAdmin || editingFood.userId === user?.uid || editingFood.distributedTo?.includes(user?.uid || '') || canEditFood(editingFood)) && (
                        <button
                          type="button"
                          onClick={() => handleToggleLock('food', editingFood)}
                          disabled={editingFood.isLocked && editingFood.lockedByUid !== user?.uid && !isAdmin && editingFood.userId !== user?.uid}
                          className={`px-5 py-3 rounded-2xl text-xs font-black transition-all flex items-center gap-2 border cursor-pointer ${
                            editingFood.isLocked
                              ? editingFood.lockedByUid === user?.uid
                                ? 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200'
                                : (isAdmin || editingFood.userId === user?.uid)
                                  ? 'bg-rose-100 text-rose-900 border-rose-300 hover:bg-rose-200'
                                  : 'bg-rose-50 text-rose-400 border-rose-200 cursor-not-allowed opacity-80'
                              : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100 shadow-xs'
                          }`}
                          title={
                            editingFood.isLocked
                              ? editingFood.lockedByUid === user?.uid
                                ? 'נעול על ידך - לחץ לשחרור נעילה'
                                : (isAdmin || editingFood.userId === user?.uid)
                                  ? `נעול לעריכה ע״י ${editingFood.lockedByName || editingFood.lockedByEmail || 'משתמש'}. לחץ לשחרור נעילה`
                                  : `נעול לעריכה ע״י ${editingFood.lockedByName || editingFood.lockedByEmail || 'משתמש'}`
                              : 'נעל רכיב לעריכה בלעדית שלך'
                          }
                        >
                          {editingFood.isLocked ? <Lock className="w-4 h-4 text-amber-600" /> : <Unlock className="w-4 h-4 text-stone-400" />}
                          <span>
                            {editingFood.isLocked
                              ? editingFood.lockedByUid === user?.uid
                                ? 'שחרר נעילת רכיב'
                                : (isAdmin || editingFood.userId === user?.uid)
                                  ? 'שחרר נעילה'
                                  : `נעול ע״י ${editingFood.lockedByName || editingFood.lockedByEmail || 'משתמש'}`
                              : 'נעל רכיב לעריכה'}
                          </span>
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-4">
                      <button
                        onClick={closeModal}
                        className="px-8 py-4 text-stone-500 font-black hover:bg-stone-100 rounded-[1.25rem] transition-all text-sm uppercase tracking-widest cursor-pointer font-sans"
                      >
                        סגור
                      </button>
                      {hasPermission('foods', 'write') && canEditFood(editingFood) && (
                        <button
                          onClick={() => {
                            if (editingFood && editingFood.id && !editingFood.isLocked && canEditFood(editingFood)) {
                              handleLockItem('food', editingFood, false);
                            }
                            setIsEditMode(true);
                          }}
                          className="px-12 py-4 bg-stone-900 text-white font-black rounded-[1.25rem] hover:bg-stone-800 transition-all shadow-xl shadow-stone-200 flex items-center gap-3 text-sm uppercase tracking-widest cursor-pointer font-sans"
                        >
                          <Edit2 className="w-5 h-5" />
                          ערוך רכיב
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Recipe Delete Confirmation */}
      <AnimatePresence>
        {recipeToDelete && (
          <div className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-sm shadow-2xl flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md bg-white rounded-3xl p-8 shadow-2xl text-center"
            >
              <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-6">
                <Trash2 className="w-8 h-8 text-red-500" />
              </div>
              <h3 className="text-xl font-bold text-stone-900 mb-2">מחיקת מתכון</h3>
              <p className="text-stone-500 mb-8">האם אתה בטוח שברצונך למחוק את המתכון "{recipeToDelete.name}"? פעולה זו אינה ניתנת לביטול.</p>
              <div className="flex gap-4">
                <button
                  onClick={() => setRecipeToDelete(null)}
                  className="flex-1 py-3 bg-stone-100 text-stone-600 font-bold rounded-xl hover:bg-stone-200 transition-all"
                >
                  ביטול
                </button>
                <button
                  onClick={() => handleDeleteRecipe(recipeToDelete.id!)}
                  className="flex-1 py-3 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 transition-all shadow-lg shadow-red-200"
                >
                  מחק מתכון
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Recipe and Food Share/Transfer Modal */}
      <AnimatePresence>
        {isShareModalOpen && (recipeToShare || foodToShare) && (
          <div className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-sm shadow-2xl flex items-center justify-center p-4" dir="rtl">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md bg-white rounded-3xl p-8 shadow-2xl text-right"
            >
              <button 
                onClick={() => {
                  setIsShareModalOpen(false);
                  setRecipeToShare(null);
                  setFoodToShare(null);
                }}
                className="absolute top-6 left-6 p-2 text-stone-400 hover:text-stone-600 rounded-xl hover:bg-stone-100 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
              
              <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mb-6">
                <Share2 className="w-8 h-8 text-blue-600" />
              </div>
              
              <h3 className="text-2xl font-black text-stone-900 mb-2">
                {recipeToShare ? 'שיתוף / העברת מתכון' : 'שיתוף / העברת רכיב'}
              </h3>
              <p className="text-stone-500 mb-8 font-medium italic">
                "{recipeToShare ? recipeToShare.name : (foodToShare?.nameHe || foodToShare?.nameEn)}"
              </p>
              
              <div className="space-y-6">
                {/* 1. Global Publishing */}
                <div className="p-5 bg-stone-50 rounded-2xl border border-stone-200 space-y-3">
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-emerald-600" />
                    <h4 className="text-sm font-black text-stone-900">פרסום לכולם (גלובלי)</h4>
                  </div>
                  <p className="text-xs text-stone-500 leading-relaxed">
                    פרסום פריט זה יאפשר לכלל המשתמשים במערכת לצפות בו ולהשתמש בו במידות ומתכונים שלהם במצב קריאה - אך הם לא יוכלו לערוך או למחוק אותו. הבעלות על הפריט נשארת אצלך.
                  </p>
                  
                  {foodToShare && (
                    <button
                      onClick={() => handlePublishFoodGlobal(foodToShare, !foodToShare.isPublic)}
                      disabled={isSharing}
                      className={`w-full py-3 px-4 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-2 border ${
                        foodToShare.isPublic 
                          ? 'bg-rose-50 border-rose-100 text-rose-600 hover:bg-rose-100' 
                          : 'bg-emerald-50 border-emerald-100 text-emerald-700 hover:bg-emerald-100'
                      }`}
                    >
                      {foodToShare.isPublic ? (
                        <>
                          <Lock className="w-3.5 h-3.5" />
                          בטל פרסום לכולם (הפוך לפרטי של הבעלים)
                        </>
                      ) : (
                        <>
                          <Globe className="w-3.5 h-3.5" />
                          פרסם לכולם (ציבורי)
                        </>
                      )}
                    </button>
                  )}

                  {recipeToShare && (
                    <button
                      onClick={() => handlePublishRecipeGlobal(recipeToShare, !recipeToShare.isPublic)}
                      disabled={isSharing}
                      className={`w-full py-3 px-4 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-2 border ${
                        recipeToShare.isPublic 
                          ? 'bg-rose-50 border-rose-100 text-rose-600 hover:bg-rose-100' 
                          : 'bg-emerald-50 border-emerald-100 text-emerald-700 hover:bg-emerald-100'
                      }`}
                    >
                      {recipeToShare.isPublic ? (
                        <>
                          <Lock className="w-3.5 h-3.5" />
                          בטל פרסום לכולם (הפוך לפרטי של הבעלים)
                        </>
                      ) : (
                        <>
                          <Globe className="w-3.5 h-3.5" />
                          פרסם לכולם (ציבורי)
                        </>
                      )}
                    </button>
                  )}
                </div>

                {/* 2. Direct Transfer */}
                <div className="p-5 bg-stone-50 rounded-2xl border border-stone-200 space-y-3">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-blue-600" />
                    <h4 className="text-sm font-black text-stone-900">העברת בעלות ישירה</h4>
                  </div>
                  <p className="text-xs text-stone-500 leading-relaxed">
                    העבר את הבעלות על פריט זה ישירות למשתמש יעד. הפריט יקבל את ה-userId של משתמש היעד והופך לפרטי עבורו בלבד.
                  </p>
                  
                  {isAdmin ? (
                    <div className="space-y-3 pt-2">
                      <select 
                        value={shareTargetUserId}
                        onChange={(e) => setShareTargetUserId(e.target.value)}
                        className="w-full p-3 bg-white border border-stone-200 rounded-xl text-xs text-stone-900 outline-none focus:ring-2 focus:ring-blue-500 transition-all font-medium"
                      >
                        <option value="">בחר משתמש יעד מתוך הרשימה...</option>
                        {users.filter(u => (u.uid || u.id) !== user?.uid).map((u, uIdx) => (
                          <option key={`share-user-${u.uid || u.id || 'u'}-${uIdx}`} value={u.uid || u.id}>{u.email} ({u.displayName || 'משתמש'})</option>
                        ))}
                      </select>

                      <button
                        onClick={() => {
                          if (recipeToShare) {
                            handleShareRecipe(recipeToShare, shareTargetUserId);
                          } else if (foodToShare) {
                            handleShareFood(foodToShare, shareTargetUserId);
                          }
                        }}
                        disabled={!shareTargetUserId || isSharing}
                        className="w-full py-3 bg-stone-900 text-white font-bold text-xs rounded-xl hover:bg-blue-600 transition-all shadow-md disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                      >
                        {isSharing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ChevronLeft className="w-4 h-4" />}
                        שנה בעלות והעבר למשתמש הנבחר
                      </button>
                    </div>
                  ) : (
                    <div className="p-3 bg-amber-50 text-amber-700 text-[10px] font-bold rounded-xl border border-amber-100 flex items-center justify-center leading-none">
                      רק מנהל מערכת רשאי להעביר בעלות של פריט למשתמש אחר.
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>


      {/* Ingredient Exit Confirmation Modal */}
      <AnimatePresence>
        {showFoodExitConfirm && (
          <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-sm" dir="rtl">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl p-8 border border-stone-100 animate-in fade-in zoom-in-95 duration-200"
            >
              <div className="w-14 h-14 bg-amber-50 rounded-2xl flex items-center justify-center text-amber-600 mx-auto mb-6">
                <AlertTriangle className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-black text-stone-900 mb-2 text-center">השינויים האחרונים ברכיב לא נשמרו</h3>
              <p className="text-sm text-stone-500 mb-8 text-center leading-relaxed font-semibold">
                האם ברצונך לשמור את השינויים שביצעת ברכיב לפני היציאה?
              </p>
              
              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  onClick={async () => {
                    setShowFoodExitConfirm(false);
                    const mockEvent = { preventDefault: () => {} } as React.FormEvent;
                    await handleSubmit(mockEvent);
                  }}
                  className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl text-sm transition-all shadow-lg shadow-emerald-200 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>כן, שמור שינויים</span>
                </button>

                {editingFood?.isLocked && (editingFood.lockedByUid === user?.uid || isAdmin) && (
                  <button
                    type="button"
                    onClick={async () => {
                      unlockFoodOnSaveRef.current = true;
                      setShowFoodExitConfirm(false);
                      const mockEvent = { preventDefault: () => {} } as React.FormEvent;
                      await handleSubmit(mockEvent);
                    }}
                    className="w-full py-3.5 bg-emerald-700 hover:bg-emerald-800 text-white font-black rounded-xl text-sm transition-all shadow-lg shadow-emerald-200 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Unlock className="w-4 h-4 text-emerald-200" />
                    <span>שמור שינויים ושחרר נעילה</span>
                  </button>
                )}
                
                <button
                  type="button"
                  onClick={() => {
                    setShowFoodExitConfirm(false);
                    closeModal();
                  }}
                  className="w-full py-3 bg-stone-100 hover:bg-stone-200 text-stone-700 font-extrabold rounded-xl text-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>צא ללא שמירה</span>
                </button>

                {editingFood?.isLocked && (editingFood.lockedByUid === user?.uid || isAdmin) && (
                  <button
                    type="button"
                    onClick={async () => {
                      setShowFoodExitConfirm(false);
                      if (editingFood) {
                        await handleToggleLock('food', editingFood);
                      }
                      closeModal();
                    }}
                    className="w-full py-3 bg-amber-50 hover:bg-amber-100 text-amber-800 font-extrabold rounded-xl text-sm transition-all border border-amber-200 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Unlock className="w-4 h-4" />
                    <span>שחרר נעילה וצא ללא שמירה</span>
                  </button>
                )}
                
                <button
                  type="button"
                  onClick={() => setShowFoodExitConfirm(false)}
                  className="w-full py-2.5 text-stone-500 hover:text-stone-800 font-bold rounded-xl text-xs transition-all flex items-center justify-center gap-1 cursor-pointer"
                >
                  <span>ביטול (חזור לעריכה)</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {foodToDelete && (
          <div key="food-delete-modal" className="fixed inset-0 z-[110] bg-stone-900/40 backdrop-blur-sm overflow-hidden flex items-center justify-center p-4" dir="rtl">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl p-8 text-center"
            >
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <Trash2 className="w-8 h-8 text-red-600" />
              </div>
              <h2 className="text-2xl font-bold text-stone-900 mb-2">מחיקת רכיב</h2>
              <p className="text-stone-500 mb-8">
                האם אתה בטוח שברצונך למחוק את <span className="font-bold text-stone-900">"{foodToDelete.nameHe || foodToDelete.nameEn}"</span>? 
                פעולה זו אינה ניתנת לביטול.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setFoodToDelete(null)}
                  className="flex-1 px-6 py-3 bg-stone-100 text-stone-600 font-semibold rounded-2xl hover:bg-stone-200 transition-all"
                >
                  ביטול
                </button>
                <button
                  onClick={confirmDelete}
                  disabled={isDeleting}
                  className="flex-1 px-6 py-3 bg-red-600 text-white font-semibold rounded-2xl hover:bg-red-700 transition-all active:scale-95 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {isDeleting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      מוחק...
                    </>
                  ) : 'מחק לצמיתות'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Active Recipe Editors */}
      {activeRecipeEditors.map((editor, index) => (
        <RecipeBuilder
          key={editor.id}
          isOpen={true}
          onClose={() => closeRecipeEditor(editor.id)}
          onSave={handleSaveRecipe}
          foods={foods}
          additives={foodAdditives}
          foodCategories={foodCategories}
          additiveLimits={additiveLimits}
          initialRecipe={editor.initialRecipe}
          userId={user?.uid || ''}
          onAddNewIngredient={(name) => {
            setIsFoodCreatedFromRecipe(true);
            openModal(undefined, name);
          }}
          onViewFood={(food) => openModal(food)}
          onFocus={() => focusRecipeEditor(editor.id)}
          systemUsers={users}
          newlyCreatedIngredient={newlyCreatedFoodForRecipe}
          onClearNewlyCreatedIngredient={() => setNewlyCreatedFoodForRecipe(null)}
          cookingFactors={cookingFactors}
          allergens={allergens}
          allergenKeywords={allergenKeywords}
          declarations={declarations}
          readOnly={!hasPermission('recipes', 'write') || !canEditRecipe(editor.initialRecipe)}
          isAdmin={isAdmin}
          isSuperAdmin={isSuperAdmin}
          maintenanceGroupContext={maintenanceGroupContext}
          globalUserSettings={globalUserSettings}
          currentUserProfile={currentUserProfile}
          zIndex={150 + index * 10}
          minimizedOffset={index * 40}
          onAiAnalysisRun={handleAiAnalysisRun}
          onToggleLock={(recipe) => handleToggleLock('recipe', recipe)}
          onUnlockRecipeAndIngredients={handleUnlockRecipeAndIngredients}
        />
      ))}

      {/* Floating Notification System */}
      <FloatingNotificationContainer />

      {/* Global Recipe Document Importer Modal */}
      <RecipeDocumentImportModal
        isOpen={showRecipeDocumentImporter}
        onClose={() => setShowRecipeDocumentImporter(false)}
        foods={foods}
        allergens={allergens}
        declarations={declarations}
        onAddNewIngredient={(name) => {
          setIsFoodCreatedFromRecipe(true);
          openModal(undefined, name);
        }}
        newlyCreatedIngredient={newlyCreatedFoodForRecipe}
        onClearNewlyCreatedIngredient={() => setNewlyCreatedFoodForRecipe(null)}
        onApplyRecipe={handleApplyRecipeFromDocument}
      />

      {/* Foods Database Ingredient Comparison Modal */}
      <IngredientComparisonModal
        isOpen={isFoodComparisonOpen}
        onOpen={() => setIsFoodComparisonOpen(true)}
        onClose={() => setIsFoodComparisonOpen(false)}
        foods={foods}
        additives={foodAdditives}
        allergens={allergens}
        expandedAllergens={allergens}
        comparedFoods={comparedFoods}
        onComparedFoodsChange={setComparedFoods}
        onViewFood={(food) => openModal(food)}
        showFloatingBarWhenClosed={activeTab === 'foods'}
      />

      {/* Recipes Containing Selected Food Modal (איפה קיים הרכיב במתכונים) */}
      <AnimatePresence>
        {foodRecipesModalFood && !activeRecipeEditors.some(e => e.returnToFoodModalFood?.id === foodRecipesModalFood.id) && (
          <div
            className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
            dir="rtl"
            onClick={() => setFoodRecipesModalFood(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-3xl bg-white rounded-2xl shadow-2xl border border-slate-200/90 overflow-hidden flex flex-col max-h-[85vh] font-heebo"
            >
              {(() => {
                const currentFood = foods.find(f => f.id === foodRecipesModalFood.id) || foodRecipesModalFood;
                const usages = foodRecipesMap.get(currentFood.id) || [];
                const searchClean = foodRecipesSearchTerm.trim().toLowerCase();
                const filteredUsages = searchClean
                  ? usages.filter(u => {
                      const rName = (u.recipe.name || '').toLowerCase();
                      const rFoodName = (u.recipe.foodName || '').toLowerCase();
                      const rSku = (u.recipe.sku || '').toLowerCase();
                      const rComp = (u.recipe.companyName || (u.recipe as any).company_name || '').toLowerCase();
                      return (
                        rName.includes(searchClean) ||
                        rFoodName.includes(searchClean) ||
                        rSku.includes(searchClean) ||
                        rComp.includes(searchClean)
                      );
                    })
                  : usages;

                const rawSource = currentFood.source || 'USER';
                const sourceBadgeLabel =
                  rawSource === 'USDA'
                    ? 'מאגר USDA'
                    : rawSource === 'ISR'
                      ? 'מאגר ישראלי'
                      : rawSource === 'USER'
                        ? 'רכיב משתמש'
                        : rawSource;

                return (
                  <>
                    {/* Modal Header */}
                    <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 ${
                          usages.length > 0
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-100 text-slate-500 border-slate-200'
                        }`}>
                          <ChefHat className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-base font-bold text-slate-900 truncate">
                              שיוך רכיב למתכונים במערכת
                            </h3>
                            <span className={`px-2 py-0.5 rounded-full text-xs font-bold border ${
                              usages.length > 0
                                ? 'bg-emerald-100/80 text-emerald-800 border-emerald-300'
                                : 'bg-slate-100 text-slate-600 border-slate-200'
                            }`}>
                              {usages.length > 0 ? `קיים ב-${usages.length} מתכונים` : 'ללא מתכונים משויכים'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-1 text-xs text-slate-600 truncate">
                            <span className="font-semibold text-slate-800 truncate" title={currentFood.nameHe || currentFood.nameEn}>
                              רכיב: {currentFood.nameHe || currentFood.nameEn}
                            </span>
                            <span className="text-slate-300">•</span>
                            <span className="px-1.5 py-0.5 bg-white border border-slate-200 rounded text-[11px] text-slate-600 shrink-0">
                              {sourceBadgeLabel}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            openModal(currentFood);
                          }}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          כרטיס רכיב
                        </button>
                        <button
                          type="button"
                          onClick={() => setFoodRecipesModalFood(null)}
                          className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
                          title="סגור חלון"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>
                    </div>

                    {/* Search filter when multiple recipes exist */}
                    {usages.length > 1 && (
                      <div className="px-6 py-3 bg-white border-b border-slate-100 shrink-0">
                        <div className="relative">
                          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={foodRecipesSearchTerm}
                            onChange={(e) => setFoodRecipesSearchTerm(e.target.value)}
                            placeholder="סנן מתכונים לפי שם מתכון, שם מסחרי, מק״ט או חברה..."
                            className="w-full pr-9 pl-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:bg-white transition-colors"
                          />
                          {foodRecipesSearchTerm && (
                            <button
                              type="button"
                              onClick={() => setFoodRecipesSearchTerm('')}
                              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Modal Body: Recipes List */}
                    <div className="flex-1 overflow-y-auto p-6">
                      {usages.length === 0 ? (
                        <div className="py-12 px-4 text-center bg-slate-50/70 rounded-2xl border border-dashed border-slate-200">
                          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                            <ChefHat className="w-6 h-6" />
                          </div>
                          <h4 className="text-sm font-bold text-slate-800 mb-1">
                            הרכיב "{currentFood.nameHe || currentFood.nameEn}" אינו מופיע באף מתכון כרגע
                          </h4>
                          <p className="text-xs text-slate-500 max-w-md mx-auto">
                            ברגע שהרכיב יתווסף לטבלת הרכיבים במתכון כלשהו במערכת, האייקון במאגר הרכיבים יסומן אוטומטית ורשימת המתכונים תוצג כאן.
                          </p>
                        </div>
                      ) : filteredUsages.length === 0 ? (
                        <div className="py-10 text-center text-slate-500 text-xs font-medium">
                          לא נמצאו מתכונים התואמים לחיפוש "{foodRecipesSearchTerm}".
                        </div>
                      ) : (
                        <div className="border border-slate-200/80 rounded-xl overflow-hidden bg-white">
                          <table className="w-full text-right border-collapse font-sans">
                            <thead>
                              <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 text-xs font-semibold">
                                <th className="py-2.5 px-3 border-l border-slate-200/60">שם המתכון</th>
                                <th className="py-2.5 px-3 border-l border-slate-200/60 w-36">חברה / יוצר</th>
                                <th className="py-2.5 px-3 border-l border-slate-200/60 w-36 text-left">כמות במתכון</th>
                                <th className="py-2.5 px-3 border-l border-slate-200/60 w-24 text-center">סטטוס</th>
                                <th className="py-2.5 px-3 w-28 text-center">מעבר למתכון</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-[13px]">
                              {filteredUsages.map((usage, uIdx) => {
                                const recipe = usage.recipe;
                                const company = (recipe.companyName || (recipe as any).company_name || '').trim();
                                const creatorDisplay = recipe.creatorName || getRecipeUserDisplay(recipe).displayName;

                                return (
                                  <tr
                                    key={`food-recipe-usage-${recipe.id || uIdx}`}
                                    onClick={() => {
                                      openRecipeEditor(recipe, {
                                        returnToFoodModalFood: currentFood,
                                        returnTab: activeTab,
                                      });
                                    }}
                                    className="hover:bg-slate-50 transition-colors cursor-pointer group"
                                  >
                                    <td className="py-2.5 px-3 border-l border-slate-100 align-middle">
                                      <div className="flex items-center gap-2">
                                        <span className="font-medium text-slate-900 group-hover:text-emerald-700 transition-colors">
                                          {recipe.name || 'מתכון ללא שם'}
                                        </span>
                                        {usage.isSubIngredientOnly && (
                                          <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-medium">
                                            תת-רכיב
                                          </span>
                                        )}
                                        {recipe.isLocked && (
                                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px]">
                                            <Lock className="w-2.5 h-2.5" />
                                            <span>{recipe.lockedByUid === user?.uid ? 'נעול על ידך' : 'נעול'}</span>
                                          </span>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                                        {recipe.foodName && recipe.foodName !== recipe.name && (
                                          <span className="truncate">שם מזון: {recipe.foodName}</span>
                                        )}
                                        {recipe.sku && recipe.sku !== 'לא קיים' && (
                                          <span>מק״ט: {recipe.sku}</span>
                                        )}
                                      </div>
                                    </td>
                                    <td className="py-2.5 px-3 border-l border-slate-100 align-middle text-xs text-slate-600">
                                      {company && (
                                        <div className="font-medium text-slate-800 truncate">{company}</div>
                                      )}
                                      <div className="text-[11px] text-slate-500 truncate">{creatorDisplay}</div>
                                    </td>
                                    <td className="py-2.5 px-3 border-l border-slate-100 align-middle text-left tabular-nums">
                                      <div className="font-medium text-slate-800">
                                        {usage.totalIngredientWeight} גרם
                                      </div>
                                      <div className="text-[11px] text-slate-500">
                                        {usage.percentageOfRecipe}% מהמתכון
                                      </div>
                                    </td>
                                    <td className="py-2.5 px-3 border-l border-slate-100 align-middle text-center">
                                      <span className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                                        recipe.status === 'active'
                                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                          : 'bg-slate-100 text-slate-600 border-slate-200'
                                      }`}>
                                        {recipe.status === 'active' ? 'פעיל' : 'טיוטה'}
                                      </span>
                                    </td>
                                    <td className="py-2.5 px-3 align-middle text-center">
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          openRecipeEditor(recipe, {
                                            returnToFoodModalFood: currentFood,
                                            returnTab: activeTab,
                                          });
                                        }}
                                        className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer shadow-2xs"
                                      >
                                        <span>למתכון</span>
                                        <ChevronLeft className="w-3.5 h-3.5" />
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* Modal Footer */}
                    <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 shrink-0">
                      <span>לחיצה על מתכון תפתח אותו לעריכה/צפייה. סגירת המתכון תחזיר אותך לחלון זה.</span>
                      <button
                        type="button"
                        onClick={() => setFoodRecipesModalFood(null)}
                        className="px-4 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold transition-colors cursor-pointer"
                      >
                        סגור
                      </button>
                    </div>
                  </>
                );
              })()}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}


