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
  increment
} from 'firebase/firestore';
import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged, 
  signOut,
  User
} from 'firebase/auth';
import { db, auth } from './firebase';
import { cleanFirestoreData } from './utils/firestore';
import localConfig from '../firebase-applet-config.json';
import { MANDATORY_NUTRIENTS, OPTIONAL_NUTRIENTS, ALL_NUTRIENTS, translateNutrientId } from './constants/nutrients';
import { CATEGORIES, getCategoryHebrew, normalizeCategory } from './constants/categories';

export const ISRAELI_MANDATORY_NUTRIENTS = [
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
  SystemUser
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
import { SaaSSettings } from './components/SaaSSettings';
import { PdfSpecUploader } from './components/PdfSpecUploader';
import { ANNEX_II_ALLERGENS, INITIAL_ALLERGEN_KEYWORDS } from './constants/allergens';
import { resolveLabelAllergenIds } from './components/NutritionLabel';
import cookingFactorsJson from './constants/cooking_factors.json';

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

const DEFAULT_ALLERGENS: AllergenMaster[] = ANNEX_II_ALLERGENS.map(a => ({
  id: a.id,
  name_he: a.name_he,
  name_en: a.name_en,
  eu_ref_code: a.eu_ref_code,
  is_active: a.is_active
}));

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
  return allergen?.name_he || id;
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
  'בתוספת סוכר(ים) וממתיק(ים)'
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
              key={idx}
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
  const [currentUserPermissions, setCurrentUserPermissions] = useState<UserPermissions>({
    dashboard: 'read',
    recipes: 'read',
    foods: 'write',
    maintenance: 'read',
    users: 'none',
    settings: 'none',
    help: 'read',
    tickets: 'write'
  });
  const [currentUserProfile, setCurrentUserProfile] = useState<SystemUser | null>(null);

  const hasPermission = (module: keyof UserPermissions, type: 'read' | 'write' = 'read') => {
    if (isAdmin) return true;
    if (module === 'foods') return true; // הוספת רכיב מוצגת ושמושית לכל המשתמשים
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

  const [isAuthReady, setIsAuthReady] = useState(false);
  const [foods, setFoods] = useState<Food[]>(() => {
    const cached = localStorage.getItem('cached_foods');
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) {
        console.error("Failed to parse cached foods, using defaults:", e);
      }
    }
    return DEFAULT_FOODS;
  });
  const [users, setUsers] = useState<any[]>([]);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');
  const [subIngredientSearch, setSubIngredientSearch] = useState('');
  const [translatedSearchTerm, setTranslatedSearchTerm] = useState('');
  const [translationError, setTranslationError] = useState<string | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const translationCache = useRef<Record<string, string>>({});
  const [selectedCategory, setSelectedCategory] = useState('הכל');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'USDA' | 'ISR' | 'USER'>('all');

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
  const [initialFormData, setInitialFormData] = useState<any>(null);
  const [showFoodExitConfirm, setShowFoodExitConfirm] = useState(false);
  const [isBulkImportOpen, setIsBulkImportOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [isProcessingBulk, setIsProcessingBulk] = useState(false);
  const [bulkProgress, setBulkProgress] = useState({ current: 0, total: 0 });
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [bulkSuccess, setBulkSuccess] = useState<number | null>(null);
  const [showJsonTemplate, setShowJsonTemplate] = useState(false);
  const [editingFood, setEditingFood] = useState<Food | null>(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [foodToDelete, setFoodToDelete] = useState<Food | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [maintenanceTab, setMaintenanceTab] = useState<'cooking_factors' | 'food_additives' | 'allergens' | 'food_categories' | 'declarations' | 'font_standards' | 'minimal_marking'>('cooking_factors');
  const [recipes, setRecipes] = useState<Recipe[]>(() => {
    const cached = localStorage.getItem('cached_recipes');
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) {
        console.error("Failed to parse cached recipes, using defaults:", e);
      }
    }
    return DEFAULT_RECIPES;
  });
  const [cookingFactors, setCookingFactors] = useState<CookingFactor[]>(DEFAULT_COOKING_FACTORS);
  const [foodAdditives, setFoodAdditives] = useState<FoodAdditive[]>(DEFAULT_FOOD_ADDITIVES);
  const [foodCategories, setFoodCategories] = useState<FoodCategory[]>(DEFAULT_FOOD_CATEGORIES);
  const [additiveLimits, setAdditiveLimits] = useState<AdditiveLimit[]>(DEFAULT_ADDITIVE_LIMITS);
  const [allergens, setAllergens] = useState<AllergenMaster[]>(DEFAULT_ALLERGENS);
  const [allergenKeywords, setAllergenKeywords] = useState<AllergenKeyword[]>(DEFAULT_ALLERGEN_KEYWORDS);
  const [declarations, setDeclarations] = useState<Declaration[]>(DEFAULT_DECLARATIONS_LIST);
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
      alert('פג תוקפו של המנוי שלך. לא ניתן לבצע פעולות AI. אנא פנה למנהל המערכת לחידוש המנוי.');
      return false;
    }

    // 2. Limit check
    if (currentUserProfile && currentUserProfile.aiAnalysisLimit !== null && currentUserProfile.aiAnalysisLimit !== undefined) {
      const allowedLimit = currentUserProfile.aiAnalysisLimit;
      const currentCount = currentUserProfile.aiAnalysisCount || 0;
      if (currentCount >= allowedLimit) {
        alert(`הגעת למגבלת השימוש בבינה מלאכותית (${allowedLimit} ניתוחים). פנה למנהל לשדרוג חבילה.`);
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

  const [activeRecipeEditors, setActiveRecipeEditors] = useState<{ id: string, initialRecipe: Recipe | null }[]>([]);
  const openRecipeEditor = (recipe: Recipe | null = null) => {
    if (!recipe && !isAdmin) {
      // Create new recipe check
      const sub = getSubscriptionState(currentUserProfile);
      if (sub.isExpired) {
        alert('פג תוקפו של המנוי שלך. לא ניתן ליצור מתכונים חדשים. אנא פנה למנהל המערכת.');
        return;
      }
      if (currentUserProfile && currentUserProfile.recipeCreationLimit !== null && currentUserProfile.recipeCreationLimit !== undefined) {
        const userRecipesCount = recipes.filter(r => r.userId === user?.uid).length;
        if (userRecipesCount >= currentUserProfile.recipeCreationLimit) {
          alert(`הגעת למגבלת יצירת המתכונים שלך (${currentUserProfile.recipeCreationLimit} מתכונים). אנא פנה למנהל המערכת לשדרוג החבילה.`);
          return;
        }
      }
    }

    // If recipe is already being edited, focus that editor
    if (recipe && recipe.id) {
      const existing = activeRecipeEditors.find(e => e.initialRecipe?.id === recipe.id);
      if (existing) {
        // Move to end to bring to front
        setActiveRecipeEditors(prev => [...prev.filter(e => e.id !== existing.id), existing]);
        return;
      }
    }
    setActiveRecipeEditors(prev => [...prev, { id: `editor-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`, initialRecipe: recipe }]);
  };

  const closeRecipeEditor = (editorId: string) => {
    setActiveRecipeEditors(prev => prev.filter(e => e.id !== editorId));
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
  const [newlyCreatedFoodForRecipe, setNewlyCreatedFoodForRecipe] = useState<Food | null>(null);
  const [recipeToDelete, setRecipeToDelete] = useState<Recipe | null>(null);
  const [userToEditPermissions, setUserToEditPermissions] = useState<SystemUser | null>(null);
  const [selectedUserActivity, setSelectedUserActivity] = useState<SystemUser | null>(null);
  const [userActivityActiveTab, setUserActivityActiveTab] = useState<'recipes' | 'foods'>('recipes');
  const [isAddUserModalOpen, setIsAddUserModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isSavingFood, setIsSavingFood] = useState(false);
  const [isDeduplicating, setIsDeduplicating] = useState(false);
  const [recipeToShare, setRecipeToShare] = useState<Recipe | null>(null);
  const [foodToShare, setFoodToShare] = useState<Food | null>(null);
  const [shareTargetUserId, setShareTargetUserId] = useState<string>('');
  const [isSharing, setIsSharing] = useState(false);
  const [newUserEmail, setNewUserEmail] = useState('');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [recipeViewMode, setRecipeViewMode] = useState<'grid' | 'table'>('grid');
  const [recipeSearchTerm, setRecipeSearchTerm] = useState('');
  const [recipeSortConfig, setRecipeSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' }>({ key: 'updatedAt', direction: 'desc' });
  const [foodViewMode, setFoodViewMode] = useState<'grid' | 'table'>('grid');
  const [foodSortConfig, setFoodSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' }>({ key: 'nameHe', direction: 'asc' });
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
    { id: 'users', label: 'ניהול משתמשים', icon: Users },
    { id: 'tickets', label: 'פניות ותמיכה', icon: MessageSquare },
    { id: 'settings', label: 'הגדרות', icon: Settings },
    { id: 'help', label: 'עזרה', icon: Info },
  ] as { id: AppTab; label: string; icon: any }[];

  const sortedRecipes = React.useMemo(() => {
    let result = [...recipes];
    
    const activeSearch = recipeSearchTerm.trim().toLowerCase();
    if (activeSearch) {
      result = result.filter(recipe => {
        const idMatch = (recipe.id || '').toLowerCase().includes(activeSearch);
        const numericIdMatch = getNumericId(recipe.id).includes(activeSearch);
        const skuMatch = (recipe.sku || '').toLowerCase().includes(activeSearch);
        const nameMatch = (recipe.name || '').toLowerCase().includes(activeSearch) || 
                          (recipe.nameArabic || '').toLowerCase().includes(activeSearch);
        const projectMatch = (recipe.projectName || '').toLowerCase().includes(activeSearch);
        
        return idMatch || numericIdMatch || skuMatch || nameMatch || projectMatch;
      });
    }

    return result.sort((a, b) => {
      let valA: any = a[recipeSortConfig.key as keyof Recipe];
      let valB: any = b[recipeSortConfig.key as keyof Recipe];

      // Handle nutrient fields
      if (recipeSortConfig.key.startsWith('nutrient_')) {
        const field = recipeSortConfig.key.replace('nutrient_', '');
        valA = a.nutrientsSummary[field] || 0;
        valB = b.nutrientsSummary[field] || 0;
      }

      // Handle Timestamp fields comparison
      if (recipeSortConfig.key === 'updatedAt' || recipeSortConfig.key === 'createdAt') {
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
  }, [recipes, recipeSortConfig, recipeSearchTerm]);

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
  const dashboardStats = useMemo(() => {
    return {
      totalRecipes: recipes.length,
      activeRecipes: recipes.filter(r => r.status === 'active').length,
      totalFoods: foods.length,
      labelsGenerated: recipes.filter(r => r.labelConfig?.showLabel).length
    };
  }, [recipes, foods]);

  const addSubIngredient = (food: any) => {
    const newSub: SubIngredient = {
      foodId: food.id,
      nameHe: food.nameHe,
      weightPer100g: 0,
      percentage: 0,
      QUIDString: '0% מתוך נטו'
    };
    setFormData(prev => ({
      ...prev,
      subIngredients: [...prev.subIngredients, newSub]
    }));
    setSubIngredientSearch('');
  };

  const removeSubIngredient = (index: number) => {
    setFormData(prev => ({
      ...prev,
      subIngredients: prev.subIngredients.filter((_, i) => i !== index)
    }));
  };

  const updateSubIngredient = (index: number, field: 'weightPer100g' | 'percentage', value: number) => {
    const newSubs = [...formData.subIngredients];
    if (field === 'weightPer100g') {
      newSubs[index].weightPer100g = value;
      newSubs[index].percentage = value;
    } else {
      newSubs[index].percentage = value;
      newSubs[index].weightPer100g = value;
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

          if (!userDoc.exists()) {
            const initialPermissions: UserPermissions = isUserAdmin ? {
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

            await setDoc(userDocRef, {
              uid: user.uid,
              email: user.email,
              displayName: user.displayName,
              photoURL: user.photoURL,
              role: isUserAdmin ? 'admin' : 'user',
              permissions: initialPermissions,
              createdAt: serverTimestamp(),
              lastLogin: serverTimestamp()
            });
            setCurrentUserPermissions(initialPermissions);
          } else {
            const data = userDoc.data();
            const updates: any = {
              lastLogin: serverTimestamp(),
              displayName: user.displayName,
              photoURL: user.photoURL
            };
            if (isUserAdmin && data.role !== 'admin') {
              updates.role = 'admin';
            }
            // Ensure permissions exist
            if (!data.permissions) {
              updates.permissions = isUserAdmin ? {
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
              alert("חשבונך הושעה. פנה למנהל המערכת לבירור.");
              return;
            }

            await updateDoc(userDocRef, updates);
          }
        } catch (error: any) {
          console.error('Error syncing user profile:', error);
          if (error?.message?.includes('offline')) {
            console.error('CRITICAL: Firestore is offline. Check Project ID and Database ID in firebase-applet-config.json');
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
        setCurrentUserProfile({
          id: docSnap.id,
          email: data.email || user.email || '',
          displayName: data.displayName || user.displayName || '',
          photoURL: data.photoURL || user.photoURL || '',
          role: data.role || 'user',
          permissions: data.permissions,
          status: data.status || 'active',
          createdAt: data.createdAt,
          lastLogin: data.lastLogin,
          aiAnalysisLimit: data.aiAnalysisLimit ?? null,
          recipeCreationLimit: data.recipeCreationLimit ?? null,
          isSupportAllowed: data.isSupportAllowed ?? true,
          subscriptionDuration: data.subscriptionDuration ?? null,
          aiAnalysisCount: data.aiAnalysisCount ?? 0,
        });
      } else {
        // Fallback profile if document doesn't exist yet/offline
        setCurrentUserProfile({
          id: user.uid,
          email: user.email || '',
          displayName: user.displayName || 'משתמש',
          photoURL: user.photoURL || '',
          role: isAdmin ? 'admin' : 'user',
          createdAt: null,
          lastLogin: null,
          aiAnalysisLimit: null,
          recipeCreationLimit: null,
          isSupportAllowed: true,
          subscriptionDuration: null,
          aiAnalysisCount: 0,
        });
      }
    }, (error) => {
      console.error("Error loading currentUserProfile:", error);
    });
    return () => unsubscribe();
  }, [user, isAdmin]);

  const handleAddUser = async (email: string) => {
    try {
      const q = query(collection(db, 'users'), where('email', '==', email.toLowerCase()));
      const snap = await getDocs(q);
      if (!snap.empty) {
        alert('משתמש עם אימייל זה כבר קיים במערכת');
        return;
      }

      await addDoc(collection(db, 'users'), {
        email: email.toLowerCase(),
        role: 'user',
        permissions: {
          dashboard: 'read',
          recipes: 'read',
          foods: 'write',
          maintenance: 'read',
          users: 'none',
          settings: 'read',
          help: 'read',
          tickets: 'write'
        },
        createdAt: serverTimestamp(),
        lastLogin: null
      });
      setIsAddUserModalOpen(false);
      setNewUserEmail('');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'users');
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
      }
      await updateDoc(doc(db, 'users', userId), updates);
      setUserToEditPermissions(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
    }
  };

  const handleToggleUserSuspension = async (userId: string, currentStatus?: string) => {
    try {
      const newStatus = currentStatus === 'suspended' ? 'active' : 'suspended';
      await updateDoc(doc(db, 'users', userId), { status: newStatus });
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
      setUserToEditPermissions(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${userId}`);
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
      console.error('Login error:', error);
      let HebrewErrorMessage = 'שגיאה בהתחברות. אנא נסה שוב.';
      
      if (error.code === 'auth/popup-closed-by-user') {
        HebrewErrorMessage = 'חלון ההתחברות נסגר. אם לא סגרת אותו בעצמך, ייתכן שהאנטי-וירוס (Avast) חוסם אותו. נסה לפתוח את האפליקציה בלשונית חדשה.';
      } else if (error.code === 'auth/cancelled-popup-request') {
        HebrewErrorMessage = 'בקשת ההתחברות בוטלה. אנא המתן לסיום הפעולה הקודמת.';
      } else if (error.code === 'auth/popup-blocked') {
        HebrewErrorMessage = 'הדפדפן חסם את החלון הקופץ. אנא אפשר חלונות קופצים עבור אתר זה.';
      } else if (error.code === 'auth/popup-closed-by-user') {
        HebrewErrorMessage = 'חלון ההתחברות נסגר לפני סיום התהליך. אנא נסה שוב, וודא שאתה מאשר את ההתחברות בחלון שנפתח. מומלץ להשתמש ב-"Open in new tab" בפינה הימנית העליונה.';
      } else if (error.code === 'auth/unauthorized-domain') {
        HebrewErrorMessage = 'auth/unauthorized-domain'; // Keep this for the special UI block
      } else {
        HebrewErrorMessage = `שגיאה: ${error.code || error.message}`;
      }
      
      setLoginError(HebrewErrorMessage);
    }
  };

  const handleLogout = () => signOut(auth);

  const handleShareRecipe = async (recipe: Recipe, targetUserId: string) => {
    if (!isAdmin) return;
    setIsSharing(true);
    try {
      if (targetUserId) {
        // Transfer existing recipe to the selected user (change owner/userId)
        const targetUser = users.find(u => u.id === targetUserId || u.uid === targetUserId);
        await updateDoc(doc(db, 'recipes', recipe.id!), {
          userId: targetUserId,
          isPublic: false, // Ensure it is private of that user
          creatorName: targetUser?.displayName || recipe.creatorName || 'משתמש',
          creatorEmail: targetUser?.email || recipe.creatorEmail || '',
          originalAuthorId: user?.uid || null,
          updatedAt: serverTimestamp()
        });
        alert('המתכון הועבר בהצלחה למשתמש');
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
      if (targetUserId) {
        // Transfer existing food component to the selected user (change owner/userId)
        await updateDoc(doc(db, 'foods', food.id), {
          userId: targetUserId,
          isPublic: false, // Ensure it is private of that user
          originalAuthorId: user?.uid || null,
          last_synced_at: serverTimestamp()
        });
        alert('הרכיב הועבר בהצלחה למשתמש');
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
      alert(makePublic ? 'הרכיב פורסם לכולם בהצלחה' : 'הרכיב הוחזר למצב פרטי בהצלחה');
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
      alert(makePublic ? 'המתכון פורסם לכולם בהצלחה' : 'המתכון הוחזר למצב פרטי בהצלחה');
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
      const enrichedRecipeData = {
        ...recipeData,
        creatorName: recipeData.creatorName || user?.displayName || currentUserProfile?.displayName || 'משתמש',
        creatorEmail: recipeData.creatorEmail || user?.email || currentUserProfile?.email || '',
        userId: recipeData.userId || user?.uid,
      };
      const cleanedData = cleanFirestoreData(enrichedRecipeData);
      
      if (id) {
        await updateDoc(doc(db, 'recipes', id), { ...cleanedData, updatedAt: serverTimestamp() });
        return id;
      } else {
        if (!isAdmin && currentUserProfile && currentUserProfile.recipeCreationLimit !== null && currentUserProfile.recipeCreationLimit !== undefined) {
          const userRecipesCount = recipes.filter(r => r.userId === user?.uid).length;
          if (userRecipesCount >= currentUserProfile.recipeCreationLimit) {
            const limitMsg = `הגעת למגבלת יצירת המתכונים שלך (${currentUserProfile.recipeCreationLimit} מתכונים). אנא פנה למנהל המערכת לשדרוג החבילה.`;
            alert(limitMsg);
            throw new Error(limitMsg);
          }
        }
        const docRef = await addDoc(collection(db, 'recipes'), { ...cleanedData, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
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

  const handleSyncRecipeToFood = async (recipe: Recipe) => {
    try {
      if (!recipe.id) return;
      
      const foodsRef = collection(db, 'foods');
      const q = query(foodsRef, where('recipeId', '==', recipe.id));
      const querySnapshot = await getDocs(q);
      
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
        isPublic: false
      };

      const cleanedFoodData = cleanFirestoreData(foodData);
      let foodId = '';

      if (!querySnapshot.empty) {
        const docId = querySnapshot.docs[0].id;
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
      
      alert('המתכון סונכרן בהצלחה למאגר הרכיבים!');
    } catch (err: any) {
      console.error("Failed to sync recipe in App:", err);
      alert('סנכרון נכשל: ' + err.message);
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
              isPublic: false
            };

            const cleanedFoodData = cleanFirestoreData(foodData);
            
            const q = query(foodsRef, where('recipeId', '==', recipe.id));
            const querySnapshot = await getDocs(q);
            let foodId = '';

            if (!querySnapshot.empty) {
              const docId = querySnapshot.docs[0].id;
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
          } catch (err) {
            console.error(`Failed to auto-sync recipe ${recipe.name}:`, err);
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
        console.error("Firebase Connection Error: The client is offline or server unreachable.");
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
    if (!isAuthReady || !user || !isAdmin) {
      setUsers([]);
      return;
    }

    const q = query(collection(db, 'users'), orderBy('lastLogin', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setQuotaError(null);
      const usersData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      const uniqueUsers = Array.from(new Map(usersData.map(item => [item.id, item])).values());
      setUsers(uniqueUsers);
    }, (error) => {
      const msg = error.message.toLowerCase();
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
            role: isAdmin ? 'admin' : 'user',
            createdAt: new Date().toISOString(),
            lastLogin: new Date().toISOString()
          }]);
        }
      } else {
        console.error("Error in users snapshot:", error);
        handleFirestoreError(error, OperationType.LIST, 'users');
      }
    });
    return () => unsubscribe();
  }, [isAuthReady, user, isAdmin]);

  useEffect(() => {
    if (!isAuthReady || !user) {
      if (isAuthReady && !user) {
        setFoods([]);
      }
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    let q;
    if (isAdmin) {
      q = query(collection(db, 'foods'));
    } else {
      q = query(
        collection(db, 'foods'),
        or(
          where('userId', '==', user.uid),
          where('isPublic', '==', true),
          where('sharedWith', 'array-contains', user.uid),
          where('source', 'in', ['USDA', 'IL', 'ISR'])
        )
      );
    }
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setQuotaError(null);
      try {
        const foodsData = snapshot.docs.map((foodDoc) => {
          const data = foodDoc.data();
          return {
            id: foodDoc.id,
            source: data.source,
            sourceRecordId: data.sourceRecordId || data.source_record_id,
            dataType: data.dataType || data.data_type,
            nameEn: data.nameEn || data.name_en,
            nameHe: data.nameHe || data.name_he,
            originalName: data.originalName || data.original_name || '',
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
            subIngredients: data.subIngredients || data.sub_ingredients || [],
            calculateNutrientsFromSubIngredients: data.calculateNutrientsFromSubIngredients || data.calculate_nutrients_from_sub_ingredients || false,
            nutrients: data.nutrients ? data.nutrients.map((n: any) => {
              const translation = translateNutrientId(n.code);
              return {
                code: n.code,
                nameEn: n.nameEn || n.name_en || n.name || '',
                nameHe: n.nameHe || n.name_he || translation.label,
                value: n.value,
                unitEn: n.unitEn || n.unit_en || n.unit || '',
                unitHe: n.unitHe || n.unit_he || translation.unit,
                basis: n.basis || '100g'
              };
            }) : (data.nutrients_summary ? Object.entries(data.nutrients_summary).map(([code, info]: [string, any]) => {
              const translation = translateNutrientId(code);
              return {
                code,
                nameEn: info.name_en || info.name || '',
                nameHe: info.name_he || translation.label,
                value: info.value,
                unitEn: info.unit_en || info.unit || '',
                unitHe: info.unit_he || translation.unit,
                basis: '100g'
              };
            }) : []),
            nutrientsSummary: data.nutrients ? data.nutrients.reduce((acc: any, n: any) => ({ ...acc, [n.code]: n.value }), {}) : (data.nutrients_summary ? Object.entries(data.nutrients_summary).reduce((acc: any, [code, info]: [string, any]) => ({ ...acc, [code]: info.value }), {}) : {}),
            servings: (data.servings || data.servings_list) ? (data.servings || data.servings_list).map((s: any) => ({
              amount: s.amount,
              unit: s.unit,
              gramWeight: s.gramWeight || s.gram_weight
            })) : [],
             containsAllergens: data.containsAllergens || data.contains_allergens || [],
            mayContainAllergens: data.mayContainAllergens || data.may_contain_allergens || [],
            isPublic: data.isPublic || false,
            sharedWith: data.sharedWith || [],
            userId: data.userId || null,
            creatorName: data.creatorName || data.creator_name || null,
            creatorEmail: data.creatorEmail || data.creator_email || null
          } as Food;
        });
        
        // Sort client-side
        foodsData.sort((a, b) => {
          const nameA = (a.nameHe || a.nameEn || '').toLowerCase();
          const nameB = (b.nameHe || b.nameEn || '').toLowerCase();
          return nameA.localeCompare(nameB, 'he');
        });

        // Deduplicate by ID to prevent duplicate key errors
        const uniqueFoods = Array.from(new Map(foodsData.map(item => [item.id, item])).values());
        setFoods(uniqueFoods);
        setIsLoading(false);
        // Cache foods
        localStorage.setItem('cached_foods', JSON.stringify(uniqueFoods));
      } catch (err) {
        console.error('Error processing onSnapshot data:', err);
        handleFirestoreError(err, OperationType.LIST, 'foods');
        setIsLoading(false);
      }
    }, (error) => {
      const msg = error.message.toLowerCase();
      const isQuota = msg.includes('quota') || msg.includes('resource-exhausted') || msg.includes('מכסת');
      if (isQuota) {
        console.warn("Firestore Quota exceeded - using offline fallback for foods");
        setQuotaError('מכסת הקריאה היומית של Firestore הסתיימה. הופעלה עבודה אופליין עבור רשימת הרכיבים.');
        const cached = localStorage.getItem('cached_foods');
        if (cached) {
          try {
            setFoods(JSON.parse(cached));
          } catch (e) {
            console.error("Failed to parse cached foods:", e);
            setFoods(DEFAULT_FOODS);
          }
        } else {
          setFoods(DEFAULT_FOODS);
        }
      } else {
        console.error("Error in foods snapshot:", error);
        handleFirestoreError(error, OperationType.LIST, 'foods');
      }
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, [isAuthReady, user]);

  // --- Recipe Fetching ---
  useEffect(() => {
    if (!isAuthReady || !user) {
      if (isAuthReady && !user) {
        setRecipes([]);
      }
      return;
    }

    let q;
    if (isAdmin) {
      // Admins see all recipes
      q = query(collection(db, 'recipes'), orderBy('updatedAt', 'desc'));
    } else if (currentUserPermissions.recipes === 'write') {
      // If regular user has write permission, show ONLY their own recipes (including copied ones since they have userId = user.uid)
      q = query(
        collection(db, 'recipes'),
        where('userId', '==', user.uid)
      );
    } else {
      // Regular users (read-only or none) see their own OR public ones OR specifically shared with them
      q = query(
        collection(db, 'recipes'), 
        or(
          where('userId', '==', user.uid), 
          where('isPublic', '==', true),
          where('sharedWith', 'array-contains', user.uid)
        )
      );
    }

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setQuotaError(null);
      const recipeList = snapshot.docs.map(doc => {
        const data = doc.data();
        const rawContains = data.containsAllergens || data.contains_allergens || [];
        const rawMayContain = data.mayContainAllergens || data.may_contain_allergens || [];
        return {
          id: doc.id,
          ...data,
          containsAllergens: resolveRecipeAllergenIds(rawContains, data.name, data.ingredients),
          mayContainAllergens: resolveRecipeAllergenIds(rawMayContain, data.name, data.ingredients),
        } as Recipe;
      });
      const uniqueRecipes = Array.from(new Map(recipeList.map(item => [item.id, item])).values());
      setRecipes(uniqueRecipes);
      // Cache recipes
      localStorage.setItem('cached_recipes', JSON.stringify(uniqueRecipes));
    }, (error) => {
      const msg = error.message.toLowerCase();
      const isQuota = msg.includes('quota') || msg.includes('resource-exhausted') || msg.includes('מכסת');
      if (isQuota) {
        console.warn("Firestore Quota exceeded - using offline fallback for recipes");
        setQuotaError('מכסת הקריאה היומית של Firestore הסתיימה. הופעלה עבודה אופליין עבור המתכונים שלך.');
        const cached = localStorage.getItem('cached_recipes');
        if (cached) {
          try {
            const parsed = JSON.parse(cached) as Recipe[];
            setRecipes(parsed.map((r: any) => {
              const rawContains = r.containsAllergens || r.contains_allergens || [];
              const rawMayContain = r.mayContainAllergens || r.may_contain_allergens || [];
              return {
                ...r,
                containsAllergens: resolveRecipeAllergenIds(rawContains, r.name, r.ingredients),
                mayContainAllergens: resolveRecipeAllergenIds(rawMayContain, r.name, r.ingredients),
              };
            }));
          } catch (e) {
            console.error("Failed to parse cached recipes:", e);
            setRecipes(DEFAULT_RECIPES);
          }
        } else {
          setRecipes(DEFAULT_RECIPES);
        }
      } else {
        console.error("Error in recipes snapshot:", error);
        handleFirestoreError(error, OperationType.LIST, 'recipes');
      }
    });

    return () => unsubscribe();
  }, [isAuthReady, user, isAdmin, currentUserPermissions.recipes]);

  // --- Seeding Cooking Factors ---
  useEffect(() => {
    const seedCookingFactors = async () => {
      if (!isAdmin || isSeeding) return;
      
      const factorsRef = collection(db, 'cooking_factors');
      const snapshot = await getDocs(factorsRef);
      
      if (snapshot.empty) {
        console.log("Seeding cooking factors...");
        setIsSeeding(true);
        const defaultFactors = [
          { process_name_he: 'אפייה', process_name_en: 'Baking', yield_factor: 0.9, category: 'General' },
          { process_name_he: 'צלייה', process_name_en: 'Roasting', yield_factor: 0.75, category: 'General' },
          { process_name_he: 'צמצום ריבה', process_name_en: 'Jam Reduction', yield_factor: 0.6, category: 'General' },
          { process_name_he: 'קליה/טוסט', process_name_en: 'Roasting/Toast', yield_factor: 0.85, category: 'General' }
        ];

        try {
          for (const factor of defaultFactors) {
            await addDoc(factorsRef, {
              ...factor,
              created_at: serverTimestamp()
            });
          }
          console.log("Seeding completed successfully.");
        } catch (error) {
          console.error("Error seeding cooking factors:", error);
        } finally {
          setIsSeeding(false);
        }
      }
    };

    if (isAdmin && isAuthReady) {
      seedCookingFactors();
    }
  }, [isAdmin, isAuthReady]);

  // --- Seeding Food Additives ---
  useEffect(() => {
    const seedFoodAdditives = async () => {
      if (!isAdmin || isSeeding) return;
      
      const additivesRef = collection(db, 'food_additives');
      const snapshot = await getDocs(additivesRef);
      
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

        try {
          for (const additive of defaultAdditives) {
            await addDoc(additivesRef, {
              ...additive,
              created_at: serverTimestamp()
            });
          }
          console.log("Food additives seeding completed successfully.");
        } catch (error) {
          console.error("Error seeding food additives:", error);
        } finally {
          setIsSeeding(false);
        }
      }
    };

    if (isAdmin && isAuthReady) {
      seedFoodAdditives();
    }
  }, [isAdmin, isAuthReady]);

  // --- Seeding Food Categories ---
  useEffect(() => {
    const seedFoodCategories = async () => {
      if (!isAdmin || isSeeding) return;
      
      const categoriesRef = collection(db, 'food_categories');
      const snapshot = await getDocs(categoriesRef);
      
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

        try {
          for (const cat of defaultCategories) {
            const { id, ...data } = cat;
            await setDoc(doc(db, 'food_categories', id), data);
          }
          console.log("Food categories seeding completed successfully.");
        } catch (error) {
          console.error("Error seeding food categories:", error);
        } finally {
          setIsSeeding(false);
        }
      }
    };

    if (isAdmin && isAuthReady) {
      seedFoodCategories();
    }
  }, [isAdmin, isAuthReady]);

  // --- Cooking Factors Fetching ---
  useEffect(() => {
    if (!isAuthReady || !user) {
      if (isAuthReady && !user) {
        setCookingFactors([]);
      }
      return;
    }

    const q = query(collection(db, 'cooking_factors'), orderBy('process_name_he', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setQuotaError(null);
      const factorsList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as CookingFactor));
      // Deduplicate by both name and value to prevent identical options showing up multiple times
      const uniqueFactorsMap = new Map<string, CookingFactor>();
      factorsList.forEach(item => {
        const key = `${item.process_name_he}_${item.yield_factor}`;
        if (!uniqueFactorsMap.has(key)) {
          uniqueFactorsMap.set(key, item);
        }
      });
      setCookingFactors(Array.from(uniqueFactorsMap.values()));
    }, (error) => {
      const msg = error.message.toLowerCase();
      const isQuota = msg.includes('quota') || msg.includes('resource-exhausted') || msg.includes('מכסת');
      if (isQuota) {
        console.warn("Firestore Quota exceeded - using offline fallback for cooking factors");
        setQuotaError('מכסת הקריאה היומית של Firestore הסתיימה. הופעלו מקדמי בישול כברירת מחדל.');
        setCookingFactors(DEFAULT_COOKING_FACTORS);
      } else {
        console.error("Error in cooking factors snapshot:", error);
        handleFirestoreError(error, OperationType.LIST, 'cooking_factors');
      }
    });

    return () => unsubscribe();
  }, [isAuthReady, user]);

  // --- Food Additives Fetching ---
  useEffect(() => {
    if (!isAuthReady || !user) {
      if (isAuthReady && !user) {
        setFoodAdditives([]);
      }
      return;
    }

    const q = query(collection(db, 'food_additives'), orderBy('e_number', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setQuotaError(null);
      const additivesList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as FoodAdditive));
      const uniqueAdditives = Array.from(new Map(additivesList.map(item => [item.id, item])).values());
      setFoodAdditives(uniqueAdditives);
    }, (error) => {
      const msg = error.message.toLowerCase();
      const isQuota = msg.includes('quota') || msg.includes('resource-exhausted') || msg.includes('מכסת');
      if (isQuota) {
        console.warn("Firestore Quota exceeded - using offline fallback for food additives");
        setQuotaError('מכסת הקריאה היומית של Firestore הסתיימה. הופעלו תוספי מזון כברירת מחדל.');
        setFoodAdditives(DEFAULT_FOOD_ADDITIVES);
      } else {
        console.error("Error in food additives snapshot:", error);
        handleFirestoreError(error, OperationType.LIST, 'food_additives');
      }
    });

    return () => unsubscribe();
  }, [isAuthReady, user]);

  // --- Food Categories Fetching ---
  useEffect(() => {
    if (!isAuthReady || !user) {
      if (isAuthReady && !user) {
        setFoodCategories([]);
      }
      return;
    }

    const q = query(collection(db, 'food_categories'), orderBy('category_name_he', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setQuotaError(null);
      const categoriesList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as FoodCategory));
      // Deduplicate by name to prevent identical options showing up multiple times
      const uniqueCategoriesMap = new Map<string, FoodCategory>();
      categoriesList.forEach(item => {
        if (!uniqueCategoriesMap.has(item.category_name_he)) {
          uniqueCategoriesMap.set(item.category_name_he, item);
        }
      });
      setFoodCategories(Array.from(uniqueCategoriesMap.values()));
    }, (error) => {
      const msg = error.message.toLowerCase();
      const isQuota = msg.includes('quota') || msg.includes('resource-exhausted') || msg.includes('מכסת');
      if (isQuota) {
        console.warn("Firestore Quota exceeded - using offline fallback for food categories");
        setQuotaError('מכסת הקריאה היומית של Firestore הסתיימה. הופעלו קטגוריות מזון כברירת מחדל.');
        setFoodCategories(DEFAULT_FOOD_CATEGORIES);
      } else {
        console.error("Error in food categories snapshot:", error);
        handleFirestoreError(error, OperationType.LIST, 'food_categories');
      }
    });

    return () => unsubscribe();
  }, [isAuthReady, user]);

  // --- Additive Limits Fetching ---
  useEffect(() => {
    if (!isAuthReady || !user) {
      if (isAuthReady && !user) {
        setAdditiveLimits([]);
      }
      return;
    }

    const q = query(collection(db, 'additive_limits'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setQuotaError(null);
      const limitsList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AdditiveLimit));
      const uniqueLimits = Array.from(new Map(limitsList.map(item => [item.id, item])).values());
      setAdditiveLimits(uniqueLimits);
    }, (error) => {
      const msg = error.message.toLowerCase();
      const isQuota = msg.includes('quota') || msg.includes('resource-exhausted') || msg.includes('מכסת');
      if (isQuota) {
        console.warn("Firestore Quota exceeded - using offline fallback for additive limits");
        setQuotaError('מכסת הקריאה היומית של Firestore הסתיימה. הופעלו מגבלות תוספי מזון כברירת מחדל.');
        setAdditiveLimits(DEFAULT_ADDITIVE_LIMITS);
      } else {
        console.error("Error in additive limits snapshot:", error);
        handleFirestoreError(error, OperationType.LIST, 'additive_limits');
      }
    });

    return () => unsubscribe();
  }, [isAuthReady, user]);

  // --- Allergens Fetching ---
  useEffect(() => {
    if (!isAuthReady || !user) {
      if (isAuthReady && !user) {
        setAllergens([]);
        setAllergenKeywords([]);
      }
      return;
    }

    const qAllergens = query(collection(db, 'allergens_master'), orderBy('eu_ref_code', 'asc'));
    const unsubscribeAllergens = onSnapshot(qAllergens, (snapshot) => {
      setQuotaError(null);
      const allergenList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AllergenMaster));
      const uniqueAllergens = Array.from(new Map(allergenList.map(item => [item.id, item])).values());
      setAllergens(uniqueAllergens);
    }, (error) => {
      const msg = error.message.toLowerCase();
      const isQuota = msg.includes('quota') || msg.includes('resource-exhausted') || msg.includes('מכסת');
      if (isQuota) {
        console.warn("Firestore Quota exceeded - using offline fallback for allergens");
        setQuotaError('מכסת הקריאה היומית של Firestore הסתיימה. הופעלו אלרגנים כברירת מחדל.');
        setAllergens(DEFAULT_ALLERGENS);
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
      setAllergenKeywords(uniqueKeywords);
    }, (error) => {
      const msg = error.message.toLowerCase();
      const isQuota = msg.includes('quota') || msg.includes('resource-exhausted') || msg.includes('מכסת');
      if (isQuota) {
        console.warn("Firestore Quota exceeded - using offline fallback for allergen keywords");
        setQuotaError('מכסת הקריאה היומית של Firestore הסתיימה. הופעלו מילות מפתח לאלרגנים כברירת מחדל.');
        setAllergenKeywords(DEFAULT_ALLERGEN_KEYWORDS);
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
      setDeclarations(uniqueDeclarations);
    }, (error) => {
      const msg = error.message.toLowerCase();
      const isQuota = msg.includes('quota') || msg.includes('resource-exhausted') || msg.includes('מכסת');
      if (isQuota) {
        console.warn("Firestore Quota exceeded - using offline fallback for declarations");
        setQuotaError('מכסת הקריאה היומית של Firestore הסתיימה. הופעלו הצהרות ברירת מחדל.');
        setDeclarations(DEFAULT_DECLARATIONS_LIST);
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
  }, [isAuthReady, user]);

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

      // Generate a custom ID
      const customId = `custom-allergen-${Date.now()}`;
      
      const newAllergenObj = {
        id: customId,
        name_he: nameHeTrimmed,
        name_en: nameEnTrimmed,
        eu_ref_code: 'Custom',
        is_active: true,
        source: 'COMPONENT'
      };

      // Save to Firebase (Doc path "/allergens_master/{id}")
      await setDoc(doc(db, 'allergens_master', customId), newAllergenObj);

      // Successfully added!
      setCustomAllergenSuccess('האלרגן נוסף בהצלחה לרשימה ומכיל סומן עבורו!');
      
      // Update local state list of allergens (guaranteed unique by Map)
      setAllergens(prev => {
        const unique = new Map(prev.map(item => [item.id, item]));
        unique.set(newAllergenObj.id, newAllergenObj);
        return Array.from(unique.values());
      });
      
      // Auto-select this allergen inside containsAllergens of formData
      setFormData(prev => ({
        ...prev,
        containsAllergens: [...prev.containsAllergens, customId]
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
      alert('נא להזין שם בעברית');
      return;
    }
    if (!formData.nameEn?.trim()) {
      alert('נא להזין שם באנגלית');
      return;
    }
    if (!formData.category) {
      alert('נא לבחור קטגוריה');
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
      alert('יש להזין לפחות ערך תזונתי אחד הגדול מ-0');
      setIsSavingFood(false);
      return;
    }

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
        const foodData = {
          id: foodId,
          source: formData.source || 'USER',
          source_record_id: formData.sourceRecordId || Date.now(),
          data_type: formData.dataType || 'Manual',
          name_en: formData.nameEn,
          name_he: formData.nameHe || null,
          originalName: formData.originalName || '',
          original_name: formData.originalName || '',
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
          userId: editingFood ? (editingFood.userId || user?.uid) : user?.uid,
          creatorName: editingFood ? (editingFood.creatorName || getFoodUserDisplay(editingFood).displayName) : (user?.displayName || user?.email?.split('@')[0] || 'משתמש'),
          creatorEmail: editingFood ? (editingFood.creatorEmail || user?.email || '') : (user?.email || ''),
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

        // If we are in recipe builder, mark this food to be added to the recipe
        if (activeRecipeEditors.length > 0) {
          // Convert to Food type (camelCase)
          const newFood: Food = {
            id: foodId,
            source: foodData.source as any,
            sourceRecordId: foodData.source_record_id,
            dataType: foodData.data_type,
            nameEn: foodData.name_en,
            nameHe: foodData.name_he || '',
            originalName: foodData.originalName,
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
            countryOfOrigin: foodData.countryOfOrigin,
            physicalChemicalProps: foodData.physicalChemicalProps,
            microbiologicalLimits: foodData.microbiologicalLimits,
            shelfLifeDuration: foodData.shelfLifeDuration !== null ? foodData.shelfLifeDuration : undefined,
            shelfLifeUnit: foodData.shelfLifeUnit,
            foodCertifications: foodData.foodCertifications,
            foodDeclarations: foodData.foodDeclarations
          };
          setNewlyCreatedFoodForRecipe(newFood);
        }

        // We NO LONGER delete from food_servings or food_nutrients here
        // to save on write quota. The new data is self-contained in the 'foods' document.
        // We also NO LONGER save to 'food_raw_data' to save on write quota.
      });
      closeModal();
    } catch (error) {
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
  const [toast, setToast] = useState<{ message: string, type: 'success' | 'error' } | null>(null);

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
    if ((currentData.nameHe || '') !== (initialData.nameHe || '')) return true;
    if ((currentData.nameEn || '') !== (initialData.nameEn || '')) return true;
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
              labelHe: n.name_he || n.name_en || n.code,
              labelEn: n.name_en || n.name_he || n.code,
              unitHe: n.unit_he || n.unit_en || '',
              unitEn: n.unit_en || n.unit_he || '',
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
          ...(food.nutrients ? food.nutrients.reduce((acc, n) => ({ ...acc, [n.code]: n.value }), {} as Record<string, string | number>) : {})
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
      alert('נא לבחור ערך מהרשימה או לבחור באפשרות הוספה ידנית');
      return;
    }

    let code = activeAddNutrientId;
    let labelHe = '';
    let unitHe = '';
    let type = 'ערך תזונתי';

    if (activeAddNutrientId === 'custom') {
      if (!customNutrientNameHe.trim()) {
        alert('נא להזין שם עבור הערך המותאם אישית');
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
    alert('התבנית הועתקה ללוח!');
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
      
      // Helper to clean AI response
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
              const response = await fetch('/api/ai/analyze', {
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
        alert('לא נמצאו רכיבים כפולים במאגר שלך (רכיבים בעלי שם זהה בעברית)!');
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

      alert(`בהצלחה! בוצע מיזוג עבור ${mergedCount} רכיבים כפולים. נמחקו ${deletedCount} רשומות כפולות מיותרות.`);
    } catch (error) {
      console.error('Error deduplicating foods:', error);
      alert('שגיאה במהלך מיזוג הרכיבים הכפולים. נא לנסות שנית.');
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
        const response = await fetch('/api/ai/analyze', {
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
          const response = await fetch('/api/ai/analyze', {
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
              nutrients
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

  const searchResult = React.useMemo<SearchResult>(() => {
    const activeSearchTerm = debouncedSearchTerm.trim();
    
    // Pre-filter by category, source and optimistic deletion for performance
    const categoryAndSourceFilteredFoods = foods.filter(f => {
      const categoryMatch = selectedCategory === 'הכל' || getCategoryHebrew(f.category) === getCategoryHebrew(selectedCategory);
      const isUserSource = f.source === 'USER' || f.source === 'recipe';
      const sourceMatch = sourceFilter === 'all' || 
                          f.source === sourceFilter ||
                          (sourceFilter === 'USER' && isUserSource);
      return categoryMatch && sourceMatch && !deletedFoodIds.has(f.id);
    });

    if (!activeSearchTerm) {
      const initialMatches = categoryAndSourceFilteredFoods
        .map(f => ({ 
          food: f, 
          interpreted_meaning: f.nameEn || f.description || '', 
          relevance_score: 100, 
          reason: 'Initial list' 
        }));
      return { 
        query: activeSearchTerm, 
        is_ambiguous: false, 
        matches: initialMatches 
      };
    }
    
    return smartSearch(activeSearchTerm, categoryAndSourceFilteredFoods, translatedSearchTerm);
  }, [foods, debouncedSearchTerm, translatedSearchTerm, selectedCategory, sourceFilter]);

  const filteredFoods = React.useMemo(() => {
    const matches = searchResult.matches.map(m => m.food);
    const deduplicated = Array.from(new Map(matches.map(f => [f.id, f])).values()) as Food[];
    
    const activeSearchTerm = debouncedSearchTerm.trim();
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

    return deduplicated.sort((a, b) => {
      let valA: any = a[foodSortConfig.key as keyof Food];
      let valB: any = b[foodSortConfig.key as keyof Food];

      // Handle nutrient fields in nutrientsSummary
      if (foodSortConfig.key.startsWith('nutrient_')) {
        const field = foodSortConfig.key.replace('nutrient_', '');
        valA = a.nutrientsSummary?.[field] || 0;
        valB = b.nutrientsSummary?.[field] || 0;
      }

      if (valA < valB) return foodSortConfig.direction === 'asc' ? -1 : 1;
      if (valA > valB) return foodSortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });
  }, [searchResult, foodSortConfig, debouncedSearchTerm]);

  if (!isAuthReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC]">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-10 h-10 animate-spin text-blue-600" />
          <p className="text-stone-400 font-bold animate-pulse">NutriCalc Pro בטעינה...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50 p-4" dir="rtl">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full bg-white rounded-3xl shadow-xl p-8 text-center border border-stone-200"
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
                        alert('הדומיין ' + domain + ' הועתק!\n\nעכשיו כנס ל-Firebase Console והוסף אותו ב-Authorized Domains.');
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

          <button
            onClick={handleLogin}
            className="w-full flex items-center justify-center gap-3 bg-stone-900 text-white py-4 rounded-2xl font-semibold hover:bg-stone-800 transition-all active:scale-95 shadow-lg"
          >
            <LogIn className="w-5 h-5" />
            התחבר עם Google
          </button>
        </motion.div>
      </div>
    );
  }

  const renderDashboard = () => (
    <div className="space-y-4 lg:space-y-3">
      <div className="flex justify-between items-end">
        <div>
          <h2 className="text-2xl md:text-3xl lg:text-[18px] font-black text-stone-900 leading-tight">שלום, {user?.displayName?.split(' ')[0] || 'משתמש'}</h2>
          <p className="text-xs lg:text-[10px] text-stone-500 font-medium mt-0.5">ברוך הבא ל-NutriCalc Pro. הנה סקירה של הפעילות שלך.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-2.5">
        {[
          { label: 'סה"כ מתכונים', value: dashboardStats.totalRecipes, icon: BookOpen, color: 'bg-blue-500' },
          { label: 'מתכונים פעילים', value: dashboardStats.activeRecipes, icon: CheckCircle2, color: 'bg-emerald-500' },
          { label: 'רכיבים במערכת', value: dashboardStats.totalFoods, icon: Database, color: 'bg-purple-500' },
          { label: 'תוויות שהופקו', value: dashboardStats.labelsGenerated, icon: FileText, color: 'bg-amber-500' },
        ].map((stat, i) => (
          <div key={i} className="bg-white p-4 lg:p-2.5 rounded-2xl lg:rounded-xl border border-stone-100 shadow-sm hover:shadow-md transition-shadow group">
            <div className={`w-8 h-8 lg:w-6 lg:h-6 ${stat.color} rounded-xl lg:rounded-lg flex items-center justify-center text-white mb-2 lg:mb-1 shadow-sm group-hover:scale-105 transition-transform`}>
              <stat.icon className="w-4 h-4 lg:w-3 lg:h-3" />
            </div>
            <p className="text-stone-400 text-[10px] lg:text-[9px] font-black uppercase tracking-wide">{stat.label}</p>
            <p className="text-xl lg:text-base font-black text-stone-900 lg:mt-0.5">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 lg:gap-3">
        <div className="lg:col-span-2 bg-white rounded-2xl lg:rounded-xl border border-stone-100 shadow-sm p-5 lg:p-3">
          <h3 className="text-base lg:text-xs font-black text-stone-900 mb-3 lg:mb-2">פעילות אחרונה במערכת</h3>
          <div className="space-y-2 lg:space-y-1">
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
                   return new Date(val);
                 } catch {
                   return new Date(0);
                 }
               };

               const getUserInfo = (userId: string | null | undefined) => {
                 if (!userId) return { name: 'מערכת', role: 'מנהל' };
                 if (userId === user?.uid) {
                   return {
                     name: user.displayName || user.email || 'משתמש',
                     role: isAdmin ? 'מנהל' : 'משתמש'
                   };
                 }
                 const found = users.find(u => u.id === userId || u.uid === userId);
                 if (found) {
                   return {
                     name: found.displayName || found.email || 'משתמש',
                     role: found.role === 'admin' ? 'מנהל' : 'משתמש'
                   };
                 }
                 return { name: 'משתמש', role: 'משתמש' };
               };

               const recipeActs = recipes.map(recipe => ({
                 type: 'recipe',
                 id: recipe.id,
                 name: recipe.name,
                 timestamp: getTimestamp(recipe.updatedAt),
                 userId: recipe.userId,
                 data: recipe
               }));

               const foodActs = foods.filter(f => f.source === 'USER' || f.userId).map(food => ({
                 type: 'food',
                 id: food.id,
                 name: food.nameHe || food.nameEn || 'רכיב ללא שם',
                 timestamp: getTimestamp(food.lastSyncedAt || food.publicationDate),
                 userId: food.userId,
                 data: food
               }));

               const combined = [...recipeActs, ...foodActs]
                 .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
                 .slice(0, 7);

               if (combined.length === 0) {
                 return <p className="text-stone-400 text-xs font-medium italic">אין פריטים להצגה...</p>;
               }

               return combined.map((act) => {
                 const userInfo = getUserInfo(act.userId);
                 const formattedDate = act.timestamp.toLocaleDateString('he-IL', {
                   hour: '2-digit',
                   minute: '2-digit'
                 });

                 return (
                   <div 
                     key={`${act.type}-${act.id}-${act.timestamp.getTime()}`} 
                     className="flex items-center justify-between p-3 lg:p-1.5 lg:px-2.5 bg-stone-50 rounded-xl lg:rounded-lg hover:bg-stone-100 transition-all cursor-pointer group"
                     onClick={() => {
                       if (act.type === 'food') {
                         setActiveTab('foods'); openModal(act.data);
                       } else {
                         setActiveTab('recipes'); openRecipeEditor(act.data);
                       }
                     }}
                   >
                     <div className="flex items-center gap-3 lg:gap-2">
                       <div className={`w-8 h-8 lg:w-6 lg:h-6 rounded-lg flex items-center justify-center border shrink-0 ${
                         act.type === 'food' 
                           ? 'bg-purple-50 text-purple-600 border-purple-100' 
                           : 'bg-blue-50 text-blue-600 border-blue-100'
                       }`}>
                         {act.type === 'food' ? <Database className="w-4 h-4 lg:w-3 lg:h-3" /> : <FileText className="w-4 h-4 lg:w-3 lg:h-3" />}
                       </div>
                       <div>
                         <div className="flex items-center gap-1.5 flex-wrap">
                           <p className="text-xs lg:text-[11px] font-bold text-stone-900 leading-none">{act.name}</p>
                           <span className={`text-[8px] font-black px-1.5 py-0.5 rounded leading-none ${
                             act.type === 'food'
                               ? 'bg-purple-100 text-purple-800'
                               : 'bg-blue-100 text-blue-800'
                           }`}>
                             {act.type === 'food' ? 'רכיב' : 'מתכון'}
                           </span>
                         </div>
                         <p className="text-[10px] lg:text-[9px] text-stone-500 mt-1 lg:mt-0.5 font-medium leading-tight">
                           {act.type === 'food' ? 'רכיב חדש נוסף למאגר המזון' : 'עודכן/נוצר מתכון קולינרי'} • על ידי <strong>{userInfo.name}</strong> ({userInfo.role})
                         </p>
                       </div>
                     </div>
                     <div className="flex items-center gap-1.5">
                       <span className="text-[9px] text-stone-450 font-bold font-mono whitespace-nowrap">{formattedDate}</span>
                       <ChevronLeft className="w-3.5 h-3.5 text-stone-300 group-hover:text-blue-500 transition-colors shrink-0" />
                     </div>
                   </div>
                 );
               });
             })()}
             {false && ([] as any).map((recipe: any, idx: number) => (
               <div key={`recent-recipe-${recipe.id || 'no-id'}-${idx}`} className="flex items-center justify-between p-3 bg-stone-50 rounded-xl hover:bg-stone-100 transition-all cursor-pointer group" onClick={() => {
                 openRecipeEditor(recipe);
               }}>
                 <div className="flex items-center gap-3">
                   <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center text-stone-400 border border-stone-200">
                     <FileText className="w-4 h-4" />
                   </div>
                   <div>
                     <p className="text-xs font-bold text-stone-900">{recipe.name}</p>
                     <p className="text-[9px] text-stone-400 font-bold uppercase">עודכן בתאריך: {recipe.updatedAt?.toDate?.()?.toLocaleDateString('he-IL') || 'לאחרונה'}</p>
                   </div>
                 </div>
                 <ChevronLeft className="w-3.5 h-3.5 text-stone-300 group-hover:text-blue-500 transition-colors" />
               </div>
             ))}
             {recipes.length === 0 && (
               <p className="text-stone-400 text-xs font-medium italic">אין פריטים להצגה...</p>
             )}
          </div>
        </div>
        <div className="bg-blue-600 rounded-2xl lg:rounded-xl p-6 lg:p-4 text-white shadow-xl shadow-blue-100 relative overflow-hidden flex flex-col justify-between">
           <div className="relative z-10">
             <ChefHat className="w-10 h-10 lg:w-7 lg:h-7 text-white/20 mb-4 lg:mb-2.5" />
             <h3 className="text-xl lg:text-sm font-black mb-3 lg:mb-1.5">טיפ מקצועי:</h3>
             <p className="text-blue-100 text-xs leading-relaxed lg:leading-normal">
               זכור לעדכן את מקדמי האידוי עבור קטגוריות מזון חדשות לקבלת דיוק מקסימלי בסימון התזונתי.
             </p>
           </div>
           <button 
             className="mt-6 lg:mt-3 bg-white/20 hover:bg-white/30 text-white px-5 py-2.5 lg:px-3 lg:py-1.5 rounded-xl lg:rounded-lg text-xs lg:text-[10px] font-bold transition-all relative z-10 border border-white/10"
             onClick={() => setActiveTab('maintenance')}
           >
             עבור לתחזוקה
           </button>
           <ChefHat className="absolute -bottom-10 -left-10 w-40 h-40 lg:w-24 lg:h-24 text-white/10 rotate-12" />
        </div>
      </div>
    </div>
  );

  return (
    <>
      <div className="flex h-screen bg-[#F8FAFC] text-[#1E293B] font-sans overflow-hidden" dir="rtl">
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
        fixed inset-y-0 right-0 z-[70] h-full bg-white border-l border-stone-200 shadow-2xl flex flex-col shrink-0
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
              className="hidden sm:flex absolute left-4 top-8 p-1.5 text-stone-400 hover:text-stone-650 hover:bg-stone-50 border border-stone-100 rounded-xl transition-all cursor-pointer"
              title="סגור סרגל"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-blue-100">
                <ChefHat className="w-7 h-7" />
              </div>
              <div>
                <h1 className="text-[20px] font-bold text-slate-900 leading-tight">NutriCalc Pro</h1>
                <p className="text-[11px] font-medium text-stone-400 uppercase tracking-widest leading-none mt-1">V 2.0 PREMIUM</p>
              </div>
            </div>
          </div>

          <nav className="flex-1 px-4 space-y-1 overflow-y-auto">
            {navItems.filter(item => {
              const moduleKey = item.id === 'builder' ? 'recipes' : item.id as keyof UserPermissions;
              return hasPermission(moduleKey);
            }).map(item => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-4 px-6 py-4 rounded-xl transition-all group ${
                  activeTab === item.id 
                    ? 'bg-blue-50 text-blue-600 border border-blue-100 shadow-sm font-semibold' 
                    : 'text-slate-600 hover:bg-stone-50 hover:text-stone-600 font-medium'
                }`}
              >
                <item.icon className={`w-5 h-5 transition-colors ${activeTab === item.id ? 'text-blue-600' : 'text-slate-400 group-hover:text-stone-400'}`} />
                <span className="text-[14px]">{item.label}</span>
              </button>
            ))}


          </nav>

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
        <header className="sticky top-0 z-40 h-16 bg-white shadow-sm border-b border-stone-100/80 flex items-center justify-between px-6 shrink-0">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setIsMobileMenuOpen(true)}
              className="sm:hidden p-2 text-stone-500 hover:text-blue-600 hover:bg-stone-50 rounded-xl transition-all"
            >
              <List className="w-5 h-5" />
            </button>
            <h2 className="text-base font-black text-slate-800 hidden sm:block">
              {navItems.find(item => item.id === activeTab)?.label || 'לוח בקרה'}
            </h2>
          </div>

          <div className="flex items-center gap-4">
            {/* User Profile */}
            {user && (
              <div className="relative">
                <button
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  className="flex items-center gap-2.5 p-1 px-2.5 hover:bg-stone-50 rounded-xl transition-all cursor-pointer border border-stone-100/50"
                >
                  {user.photoURL ? (
                    <img 
                      src={user.photoURL} 
                      alt={user.displayName || ''} 
                      className="w-8 h-8 rounded-lg border border-stone-150 shadow-xs"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-lg bg-stone-100 flex items-center justify-center text-stone-500 border border-stone-200">
                      <UserIcon className="w-4 h-4" />
                    </div>
                  )}
                  <div className="text-right hidden sm:block">
                    <p className="text-xs font-black text-slate-800 leading-none">{user.displayName || 'משתמש'}</p>
                    <p className="text-[9px] text-stone-400 font-bold mt-1 max-w-[120px] truncate">{user.email}</p>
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
                        className="absolute left-0 mt-2 w-52 bg-white rounded-xl border border-stone-200 shadow-xl z-50 overflow-hidden py-1"
                      >
                        <div className="px-4 py-2 border-b border-stone-100">
                          <p className="text-xs font-black text-slate-800">{user.displayName || 'משתמש'}</p>
                          <p className="text-[10px] text-stone-400 font-medium truncate mt-0.5" dir="ltr">{user.email}</p>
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
                onSwitchTab={(tab) => setActiveTab(tab as any)} 
              />
            )}
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[#F8FAFC]">
          {activeTab === 'dashboard' && renderDashboard()}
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
          <>
            {/* Success Alert for Deletion */}
            <AnimatePresence>
              {deleteCount !== null && (
                <motion.div
                  initial={{ opacity: 0, y: -20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="mb-8 p-6 bg-red-50 border-2 border-red-100 rounded-[2rem] flex items-center justify-between shadow-lg shadow-red-100/50"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-red-100 rounded-2xl flex items-center justify-center text-red-600">
                      <Trash2 className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-lg font-black text-red-900 leading-tight">הנתונים נמחקו בהצלחה</h3>
                      <p className="text-sm text-red-600 font-bold">נמחקו {deleteCount} מסמכים מהמאגר (רכיבים ומתכונים).</p>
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

            {/* Foods Header & Stats */}
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-8 border-b border-stone-200 pb-4">
              <div className="space-y-1.5 max-w-2xl">
                <div className="flex items-center gap-2.5">
                  <Database className="w-6 h-6 text-emerald-600 shrink-0" />
                  <h2 className="text-xl font-bold text-stone-900 font-sans">מאגר רכיבים</h2>
                </div>
                <p className="text-xl text-stone-500 mt-1.5 font-medium leading-relaxed">
                  חפש, ערוך ונהל את מאגר הרכיבים שלך. המאגר כולל נתונים מ - USDA ומישראל
                </p>
              </div>
              
              <div className="flex flex-wrap gap-4 w-full lg:w-auto">
                <div className="flex-1 lg:flex-none bg-white border border-stone-200 p-4 rounded-[1.5rem] shadow-sm flex items-center gap-4 min-w-[160px]">
                  <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center shrink-0">
                    <Database className="w-6 h-6 text-emerald-600" />
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-stone-400 uppercase tracking-widest">סה"כ רכיבים</p>
                    <p className="text-2xl font-black text-stone-900 leading-none mt-1">{foods.length}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Controls */}
            <div className="flex flex-col gap-8 mt-12">
              <div className="flex flex-col gap-4">
                <div className="relative" ref={searchRef}>
                  <div className="relative group">
                    <Search className={`absolute right-5 top-1/2 -translate-y-1/2 w-6 h-6 transition-colors ${isTranslating ? 'text-emerald-500' : 'text-stone-400 group-focus-within:text-emerald-500'}`} />
                    <input
                      type="text"
                      placeholder="חפש רכיבים (אנגלית או עברית)..."
                      value={searchTerm}
                      onChange={(e) => {
                        setSearchTerm(e.target.value);
                        setShowSuggestions(true);
                      }}
                      onFocus={() => setShowSuggestions(true)}
                      className="w-full pr-16 pl-56 py-7 bg-white border-2 border-stone-100 rounded-[2rem] focus:border-emerald-500/20 focus:ring-8 focus:ring-emerald-500/5 outline-none transition-all shadow-xl text-2xl font-black"
                      dir="rtl"
                    />
                    <div className="absolute left-5 top-1/2 -translate-y-1/2 flex items-center gap-3">
                      {searchTerm && (
                        <button
                          onClick={() => setSearchTerm('')}
                          className="p-2 text-stone-300 hover:text-stone-600 hover:bg-stone-100 rounded-xl transition-all"
                        >
                          <Plus className="w-5 h-5 rotate-45" />
                        </button>
                      )}
                      {isTranslating && <Loader2 className="w-5 h-5 animate-spin text-emerald-500" />}
                      
                      {hasPermission('foods', 'write') && (
                        <button
                          onClick={() => openModal()}
                          className="flex items-center gap-2 bg-[#2563EB] hover:bg-blue-700 text-white px-5 py-2.5 rounded-2xl font-bold transition-all active:scale-95 shadow-md shadow-blue-100 text-sm whitespace-nowrap"
                        >
                          <Plus className="w-4.5 h-4.5" />
                          <span>הוסף רכיב</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {showSuggestions && searchTerm.trim() !== '' && (
                    <div className="absolute z-50 left-0 right-0 mt-3 bg-white border border-stone-150 rounded-[1.5rem] shadow-[0_20px_50px_rgba(0,0,0,0.15)] overflow-hidden flex flex-col" dir="rtl">
                      {/* Header showing match count */}
                      <div className="px-5 py-3.5 bg-stone-50 border-b border-stone-100 flex items-center justify-between">
                        <span className="text-xs font-black text-stone-500">
                          תוצאות חיפוש עבור "{searchTerm}" ({filteredFoods.length} נמצאו):
                        </span>
                        {hasPermission('foods', 'write') && (
                          <button
                            onClick={() => {
                              openModal(undefined, searchTerm);
                              setShowSuggestions(false);
                            }}
                            className="text-xs font-black text-[#2563EB] hover:text-blue-700 hover:underline flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            צור רכיב חדש
                          </button>
                        )}
                      </div>

                      {/* Scrollable list */}
                      <div className="max-h-[380px] overflow-y-auto divide-y divide-stone-50">
                        {filteredFoods.length > 0 ? (
                          filteredFoods.map((food) => {
                            const hasWritePerm = hasPermission('foods', 'write');
                            return (
                              <div
                                key={food.id}
                                onClick={() => {
                                  openModal(food);
                                  setShowSuggestions(false);
                                }}
                                className="px-5 py-4 hover:bg-emerald-50/40 transition-colors flex items-center justify-between gap-4 cursor-pointer group"
                              >
                                <div className="flex-1 min-w-0 text-right">
                                  <h4 className="text-sm font-black text-stone-900 leading-tight group-hover:text-[#2563EB] transition-colors">
                                    {food.nameHe || food.nameEn}
                                  </h4>
                                  {food.nameEn && food.nameEn !== food.nameHe && (
                                    <p className="text-xs text-stone-400 font-medium italic mt-0.5 leading-none">
                                      {food.nameEn}
                                    </p>
                                  )}
                                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                                    {/* Source Badge */}
                                    <span className={`px-2 py-0.5 text-[9px] font-black rounded-full border leading-none ${
                                      food.source === 'USER'
                                        ? 'bg-purple-50 text-purple-700 border-purple-100'
                                        : food.source === 'ISR'
                                          ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                                          : 'bg-blue-50 text-blue-700 border-blue-100'
                                    }`}>
                                      {food.source === 'USER' ? 'רכיב שלי' : food.source === 'ISR' ? 'מאגר ישראלי' : 'USDA'}
                                    </span>

                                    {/* Category Badge */}
                                    {food.category && (
                                      <span className="px-2 py-0.5 bg-stone-100 text-stone-500 border border-stone-200 text-[9px] font-black rounded-full leading-none">
                                        {getCategoryHebrew(food.category)}
                                      </span>
                                    )}

                                    {/* Calories Badge */}
                                    <span className="px-2 py-0.5 bg-amber-50 text-amber-700 border border-amber-100 text-[9px] font-black rounded-full leading-none">
                                      {Math.round(food.nutrientsSummary?.energy_kcal || 0)} קק״ל (ל-100ג׳)
                                    </span>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  <span className="text-xs font-black text-stone-400 group-hover:text-[#2563EB] transition-colors pl-1">
                                    {hasWritePerm ? 'ערוך' : 'צפה'}
                                  </span>
                                  <ChevronLeft className="w-4 h-4 text-stone-300 group-hover:text-[#2563EB] group-hover:translate-x-[-2px] transition-all" />
                                </div>
                              </div>
                            );
                          })
                        ) : (
                          <div className="p-8 text-center text-stone-400">
                            <p className="text-sm font-bold">לא נמצאו רכיבים תואמים לחיפוש שלך.</p>
                          </div>
                        )}

                        {/* Explicit Create New Fallback option */}
                        {hasPermission('foods', 'write') && (
                          <div
                            onClick={() => {
                              openModal(undefined, searchTerm);
                              setShowSuggestions(false);
                            }}
                            className="px-5 py-4.5 bg-blue-50/50 hover:bg-blue-50 transition-colors flex items-center justify-between gap-4 cursor-pointer border-t border-blue-100/30"
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-blue-100 flex items-center justify-center text-blue-600 shrink-0 shadow-sm">
                                <Plus className="w-5 h-5 font-black" />
                              </div>
                              <div className="text-right">
                                <p className="text-sm font-black text-blue-900 leading-none">לא מצאת את הרכיב?</p>
                                <p className="text-xs text-blue-700 font-bold mt-1 leading-none">
                                  לחץ כאן כדי ליצור רכיב חדש בשם: <span className="underline font-black">"{searchTerm}"</span>
                                </p>
                              </div>
                            </div>
                            <ChevronLeft className="w-4 h-4 text-blue-400" />
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
                
                <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center bg-stone-100/50 p-3 rounded-[2rem] border border-stone-100">
                  <div className="relative flex-1">
                    <Database className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                    <select
                      value={sourceFilter}
                      onChange={(e) => setSourceFilter(e.target.value as any)}
                      className="w-full pr-11 pl-10 py-4 bg-white border border-stone-200 rounded-[1.25rem] appearance-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/5 outline-none transition-all shadow-sm cursor-pointer font-black text-stone-700"
                    >
                      <option value="all">כל המקורות</option>
                      <option value="USDA">מאגר USDA (בינלאומי)</option>
                      <option value="ISR">מאגר ISR (ישראלי)</option>
                      <option value="USER">רכיבים שהוספתי</option>
                    </select>
                    <ChevronDown className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400 pointer-events-none" />
                  </div>

                  <div className="relative flex-1">
                    <Filter className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                    <select
                      value={selectedCategory}
                      onChange={(e) => setSelectedCategory(e.target.value)}
                      className="w-full pr-11 pl-10 py-4 bg-white border border-stone-200 rounded-[1.25rem] appearance-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/5 outline-none transition-all shadow-sm cursor-pointer font-black text-stone-700"
                    >
                      <option value="הכל">כל הקטגוריות</option>
                      {availableCategories.map((cat, i) => (
                        <option key={`${cat.en || 'none'}-${i}`} value={cat.en}>{cat.he}</option>
                      ))}
                    </select>
                    <ChevronDown className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400 pointer-events-none" />
                  </div>
                </div>
              </div>
              
              <div className="flex gap-2 items-center ml-auto">
                  {(isAdmin || hasPermission('maintenance', 'write')) && (
                    <>
                      {showDeleteConfirm ? (
                        <div className="flex flex-col gap-2 bg-red-50 p-4 rounded-3xl border border-red-100 shadow-xl min-w-[300px]">
                          <div className="flex items-center justify-between mb-2">
                            <h4 className="text-sm font-black text-red-900">בחר מה למחוק:</h4>
                            <button 
                              onClick={() => setShowDeleteConfirm(false)}
                              className="p-1 hover:bg-red-100 rounded-lg transition-colors text-red-400"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                          
                          <div className="grid grid-cols-1 gap-2">
                            <button
                              onClick={() => handleClearAllData()}
                              disabled={isClearingData}
                              className="w-full bg-red-600 text-white px-4 py-3 rounded-xl text-xs font-black hover:bg-red-700 transition-all disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg shadow-red-200"
                            >
                              <Trash2 className="w-3 h-3" />
                              מחק הכל (כולל מתכונים)
                            </button>
                            
                            <div className="h-px bg-red-200 my-1" />
                            
                            <button
                              onClick={() => handleClearAllData('USDA')}
                              disabled={isClearingData}
                              className="w-full bg-white text-red-600 border border-red-200 px-4 py-3 rounded-xl text-xs font-black hover:bg-red-50 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                              <Database className="w-3 h-3" />
                              מחק מאגר USDA בלבד
                            </button>
                            
                            <button
                              onClick={() => handleClearAllData('ISR')}
                              disabled={isClearingData}
                              className="w-full bg-white text-red-600 border border-red-200 px-4 py-3 rounded-xl text-xs font-black hover:bg-red-50 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                              <Database className="w-3 h-3" />
                              מחק מאגר ישראלי בלבד
                            </button>
                            
                            <button
                              onClick={() => handleClearAllData('USER')}
                              disabled={isClearingData}
                              className="w-full bg-white text-red-600 border border-red-200 px-4 py-3 rounded-xl text-xs font-black hover:bg-red-50 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                              <UserIcon className="w-3 h-3" />
                              מחק רכיבים שלי בלבד
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          onClick={() => setShowDeleteConfirm(true)}
                          disabled={isClearingData || isProcessingUsda}
                          className="flex items-center gap-2 bg-white text-red-500 px-5 py-4 rounded-[1.25rem] font-bold hover:bg-red-50 transition-all active:scale-95 border-2 border-stone-100 disabled:opacity-50"
                          title="מחיקה גורפת של כל הנתונים"
                        >
                          <Trash2 className="w-5 h-5" />
                          <span className="hidden xl:inline">מחיקה גורפת</span>
                        </button>
                      )}
                      
                      {hasPermission('foods', 'write') && (
                        <button
                          onClick={() => setImportSource('USDA')}
                          className="flex items-center gap-2 bg-blue-600 text-white px-6 py-4 rounded-[1.25rem] font-bold hover:bg-blue-700 transition-all active:scale-95 shadow-xl shadow-blue-100"
                        >
                          <Database className="w-5 h-5" />
                          <span className="hidden sm:inline">ייבוא USDA</span>
                        </button>
                      )}
                      
                      {hasPermission('foods', 'write') && (
                        <button
                          onClick={() => setImportSource('ISR')}
                          className="flex items-center gap-2 bg-emerald-600 text-white px-6 py-4 rounded-[1.25rem] font-bold hover:bg-emerald-700 transition-all active:scale-95 shadow-xl shadow-emerald-100"
                        >
                          <Database className="w-5 h-5" />
                          <span className="hidden sm:inline">ייבוא ישראלי</span>
                        </button>
                      )}

                      {hasPermission('foods', 'write') && (
                        <button
                          onClick={handleDeduplicateFoods}
                          disabled={isDeduplicating}
                          className="flex items-center gap-2 bg-amber-500 text-white px-6 py-4 rounded-[1.25rem] font-bold hover:bg-amber-600 transition-all active:scale-95 shadow-xl shadow-amber-100 disabled:opacity-50"
                          title="מיזוג ומחיקה של רכיבים עם שמות כפולים במאגר"
                        >
                          {isDeduplicating ? (
                            <>
                              <Loader2 className="w-5 h-5 animate-spin" />
                              ממזג...
                            </>
                          ) : (
                            <>
                              <Layers className="w-5 h-5" />
                              <span className="hidden sm:inline">מיזוג כפילויות</span>
                            </>
                          )}
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            {/* Grid */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8 px-2">
              <p className="text-sm text-stone-500 order-2 sm:order-1">
                מציג <span className="font-bold text-stone-900">{filteredFoods.length}</span> מתוך <span className="font-bold text-stone-900">{foods.length}</span> רכיבים
              </p>
              
              <div className="flex items-center gap-4 bg-white p-1.5 rounded-2xl shadow-sm border border-stone-100 order-1 sm:order-2">
                <p className="text-[10px] font-black text-stone-400 uppercase tracking-widest px-3">תצוגה:</p>
                <div className="flex bg-stone-100 p-1 rounded-xl shadow-inner border border-stone-200">
                  <button
                    onClick={() => setFoodViewMode('grid')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all font-black text-[10px] uppercase tracking-wider ${foodViewMode === 'grid' ? 'bg-white text-emerald-600 shadow-sm' : 'text-stone-400 hover:text-stone-600'}`}
                  >
                    <LayoutGrid className="w-4 h-4" />
                    תגיות
                  </button>
                  <button
                    onClick={() => setFoodViewMode('table')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all font-black text-[10px] uppercase tracking-wider ${foodViewMode === 'table' ? 'bg-white text-emerald-600 shadow-sm' : 'text-stone-400 hover:text-stone-600'}`}
                  >
                    <List className="w-4 h-4" />
                    טבלה
                  </button>
                </div>
              </div>
            </div>

            {isLoading ? (
              <div className="flex justify-center py-20">
                <div className="flex flex-col items-center gap-4">
                  <Loader2 className="w-10 h-10 animate-spin text-emerald-600" />
                  <p className="text-stone-500 font-medium">טוען נתונים...</p>
                </div>
              </div>
            ) : filteredFoods.length > 0 ? (
              <div className="relative">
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
                {foodViewMode === 'grid' ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
                    <AnimatePresence mode="popLayout">
                      {filteredFoods.map((food) => (
                      <motion.div
                        layout
                        key={food.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ duration: 0.2 }}
                        whileHover={{ y: -4, transition: { duration: 0.1 } }}
                        className="bg-white rounded-2xl border border-stone-100 p-4 shadow-sm hover:shadow-xl transition-all group cursor-pointer relative overflow-hidden flex flex-col h-full"
                        onClick={() => openModal(food)}
                      >
                      <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-2xl -mr-12 -mt-12 group-hover:bg-emerald-500/10 transition-colors" />
                      
                      <div className="relative z-10">
                        <div className="flex justify-between items-start mb-3">
                          <div className="flex flex-wrap gap-1">
                            <span className="px-2 py-1 bg-stone-100 text-stone-500 text-[9px] font-black rounded-full uppercase leading-tight border border-stone-200/50">
                              {getCategoryHebrew(food.category)}
                            </span>
                            {(food.sourceRecordId || food.id) && (
                              <span className={`px-2 py-1 ${
                                food.dataType === 'recipe' || food.dataType === 'Composite' || food.source === 'recipe'
                                  ? 'bg-amber-50 text-amber-600 border-amber-100' 
                                  : food.source === 'USER'
                                    ? 'bg-purple-50 text-purple-600 border-purple-100'
                                    : food.source === 'ISR' 
                                      ? 'bg-emerald-50 text-emerald-600 border-emerald-100' 
                                      : 'bg-blue-50 text-blue-600 border-blue-100'
                              } text-[9px] font-black rounded-full border uppercase leading-tight`}>
                                {food.dataType === 'recipe' || food.dataType === 'Composite' || food.source === 'recipe'
                                  ? 'RECIPE ID' 
                                  : food.source === 'USER' 
                                    ? 'MY ID' 
                                    : (food.source === 'ISR' ? 'ISR ID' : 'USDA ID')}: {food.sourceRecordId || food.id}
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
                            {isAdmin && food.userId && food.userId !== user?.uid && (
                              <span className="px-2 py-1 bg-amber-50 text-amber-700 border border-amber-100 text-[9px] font-black rounded-full uppercase leading-tight">
                                הועבר למשתמש
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1">
                            {(isAdmin || food.userId === user?.uid) && (
                              <button 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setFoodToShare(food);
                                  setIsShareModalOpen(true);
                                }}
                                className="p-1.5 text-stone-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all opacity-0 group-hover:opacity-100 border border-transparent hover:border-blue-100"
                                title="פרסם או העבר רכיב"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {hasPermission('foods', 'write') && (isAdmin || food.userId === user?.uid) && (
                              <button 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDelete(food);
                                }}
                                className="p-1.5 text-stone-300 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all opacity-0 group-hover:opacity-100 border border-transparent hover:border-red-100"
                                title="מחק רכיב"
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
                                  {food.containsAllergens.map(id => (
                                    <span key={`card-contains-${id}`} className="px-2 py-0.5 bg-red-50 text-red-700 border border-red-100 rounded-md text-[9px] font-black leading-tight max-w-full truncate">
                                      {getAllergenDisplayNameHe(id, allergens)}
                                    </span>
                                  ))}
                                </div>
                              )}
                              {food.mayContainAllergens && food.mayContainAllergens.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1">
                                  <span className="text-[10px] font-black text-amber-700 shrink-0">עלול להכיל:</span>
                                  {food.mayContainAllergens.map(id => (
                                    <span key={`card-may-${id}`} className="px-2 py-0.5 bg-amber-50 text-amber-700 border border-amber-100 rounded-md text-[9px] font-black leading-tight max-w-full truncate">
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
                ) : (
                  <div className="bg-white rounded-[2rem] border border-stone-200 overflow-hidden shadow-sm">
                    <div className="overflow-x-auto">
                      <table className="w-full text-right border-collapse min-w-[800px]">
                        <thead>
                          <tr className="bg-stone-50 border-b border-stone-200">
                            {[
                              { key: 'nameHe', label: 'שם הרכיב', sortable: true },
                              { key: 'brand', label: 'מותג', sortable: true },
                              { key: 'category', label: 'קטגוריה', sortable: true },
                              { key: 'source', label: 'מקור', sortable: true },
                              { key: 'subIngredients', label: 'תת רכיבים', sortable: false },
                              ...ALL_NUTRIENTS.map(n => ({
                                key: `nutrient_${n.id}`,
                                label: n.labelHe,
                                sortable: true
                              }))
                            ].map(col => (
                              <th 
                                key={col.key}
                                className={`px-6 py-4 text-xs font-black text-stone-500 uppercase tracking-widest ${col.sortable ? 'cursor-pointer hover:bg-stone-100' : ''}`}
                                onClick={() => col.sortable && toggleFoodSort(col.key)}
                              >
                                <div className="flex items-center gap-2">
                                  {col.label}
                                  {col.sortable && (
                                    <ArrowUpDown className={`w-3.5 h-3.5 ${foodSortConfig.key === col.key ? 'text-emerald-600' : 'text-stone-300'}`} />
                                  )}
                                </div>
                              </th>
                            ))}
                            <th className="px-6 py-4"></th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredFoods.map((food, idx) => (
                            <tr 
                              key={`food-grid-item-${food.id || idx}`} 
                              className={`border-b border-stone-100 hover:bg-emerald-50/30 transition-colors cursor-pointer group ${idx % 2 === 0 ? 'bg-white' : 'bg-stone-50/30'}`}
                              onClick={() => openModal(food)}
                            >
                              <td className="px-6 py-4">
                                <div className="font-bold text-stone-900 leading-tight">{food.nameHe}</div>
                                <div className="text-[10px] text-stone-400 font-bold uppercase">{food.nameEn}</div>
                                <div className="flex flex-wrap gap-1 items-center mt-1">
                                  <span className={`px-2 py-0.5 text-[9px] font-black rounded-full border uppercase leading-tight ${
                                    food.dataType === 'recipe' || food.dataType === 'Composite' || food.source === 'recipe'
                                      ? 'bg-amber-50 text-amber-600 border-amber-100' 
                                      : food.source === 'USER'
                                        ? 'bg-purple-50 text-purple-600 border-purple-100'
                                        : food.source === 'ISR' 
                                          ? 'bg-emerald-50 text-emerald-600 border-emerald-100' 
                                          : 'bg-blue-50 text-blue-600 border-blue-100'
                                  }`}>
                                    {food.dataType === 'recipe' || food.dataType === 'Composite' || food.source === 'recipe'
                                      ? 'RECIPE ID' 
                                      : food.source === 'USER' 
                                        ? 'MY ID' 
                                        : (food.source === 'ISR' ? 'ISR ID' : 'USDA ID')}: {food.sourceRecordId || food.id}
                                  </span>
                                  {(() => {
                                    const foodUser = getFoodUserDisplay(food);
                                    if (foodUser.displayName !== 'מערכת (גלובלי)') {
                                      return (
                                        <span className="px-2 py-0.5 bg-violet-50 text-violet-700 border border-violet-100 text-[9px] font-black rounded-full uppercase leading-tight flex items-center gap-1">
                                          <UserIcon className="w-2.5 h-2.5 shrink-0" />
                                          ע״י: {food.creatorName || foodUser.displayName}
                                        </span>
                                      );
                                    }
                                    return null;
                                  })()}
                                </div>
                                {isAdmin && food.userId && food.userId !== user?.uid && (
                                  <div className="flex items-center gap-1 text-[8px] font-black text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-100 uppercase tracking-tighter w-fit mt-1">
                                    <UserIcon className="w-2.5 h-2.5" />
                                    הועבר למשתמש: {getFoodUserDisplay(food).displayName}
                                  </div>
                                )}
                                {food.barcode && (
                                  <div className="text-[9px] text-stone-400 mt-0.5 font-mono">Barcode: {food.barcode}</div>
                                )}
                                {((food.containsAllergens && food.containsAllergens.length > 0) || 
                                  (food.mayContainAllergens && food.mayContainAllergens.length > 0)) && (
                                  <div className="flex flex-col gap-1 mt-1.5">
                                    {food.containsAllergens && food.containsAllergens.length > 0 && (
                                      <div className="flex flex-wrap items-center gap-1">
                                        <span className="text-[9px] font-black text-red-700 shrink-0">מכיל:</span>
                                        {food.containsAllergens.map(id => (
                                          <span key={`table-contains-${id}`} className="px-1.5 py-0.5 bg-red-50 text-red-700 border border-red-100 rounded text-[9px] font-bold leading-tight">
                                            {getAllergenDisplayNameHe(id, allergens)}
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                    {food.mayContainAllergens && food.mayContainAllergens.length > 0 && (
                                      <div className="flex flex-wrap items-center gap-1">
                                        <span className="text-[9px] font-black text-amber-700 shrink-0">עלול להכיל:</span>
                                        {food.mayContainAllergens.map(id => (
                                          <span key={`table-may-${id}`} className="px-1.5 py-0.5 bg-amber-50 text-amber-700 border border-amber-100 rounded text-[9px] font-bold leading-tight">
                                            {getAllergenDisplayNameHe(id, allergens)}
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </td>
                              <td className="px-6 py-4">
                                {food.brand ? (
                                  <span className="px-2.5 py-1 bg-stone-100 text-stone-600 text-[10px] font-bold rounded-lg border border-stone-200 uppercase leading-tight inline-block whitespace-nowrap">
                                    {food.brand}
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-stone-300 italic">ללא מותג</span>
                                )}
                              </td>
                              <td className="px-6 py-4 text-sm font-medium text-stone-600">{getCategoryHebrew(food.category)}</td>
                              <td className="px-6 py-4">
                                <span className={`px-2 py-1 text-[10px] font-black rounded-lg uppercase border ${
                                  food.source === 'USDA' ? 'bg-blue-50 text-blue-500 border-blue-100' : 
                                  food.source === 'ISR' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 
                                  'bg-purple-50 text-purple-500 border-purple-100'
                                }`}>
                                  {food.source === 'USDA' ? 'USDA' : food.source === 'ISR' ? 'ISR' : 'User'}
                                </span>
                              </td>
                              <td className="px-6 py-4">
                                {food.subIngredients && food.subIngredients.length > 0 ? (
                                  <div className="flex flex-wrap gap-1 max-w-[200px]">
                                    {food.subIngredients.map((sub, sIdx) => {
                                      const subFood = foods.find(f => f.id === sub.foodId);
                                      return (
                                        <span key={`sub-${food.id || 'none'}-${sIdx}`} className="px-1.5 py-0.5 bg-stone-100 text-stone-500 text-[10px] rounded border border-stone-200 font-sans font-medium">
                                          {subFood?.nameHe || sub.foodId} ({sub.amount}ג׳)
                                        </span>
                                      );
                                    })}
                                  </div>
                                ) : (
                                  <span className="text-[10px] text-stone-300 italic">ללא תת-רכיבים</span>
                                )}
                              </td>
                              {ALL_NUTRIENTS.map(n => {
                                const val = food.nutrientsSummary?.[n.id];
                                return (
                                  <td key={n.id} className="px-6 py-4 text-stone-600 font-bold text-center">
                                    {typeof val === 'number' ? 
                                      (n.id === 'energy_kcal' || n.id === 'sodium_mg' ? Math.round(val) : val.toFixed(1)) 
                                      : '-'}
                                  </td>
                                );
                              })}
                              <td className="px-6 py-4 text-right">
                                <div className="flex gap-2 justify-end opacity-0 group-hover:opacity-100 transition-all">
                                  {(isAdmin || food.userId === user?.uid) && (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setFoodToShare(food);
                                        setIsShareModalOpen(true);
                                      }}
                                      className="p-2 text-stone-400 hover:text-blue-650 hover:bg-blue-50 rounded-xl"
                                      title="פרסם או העבר רכיב"
                                    >
                                      <Share2 className="w-4 h-4" />
                                    </button>
                                  )}
                                  {hasPermission('foods', 'write') && (isAdmin || food.userId === user?.uid) && (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setFoodToDelete(food);
                                      }}
                                      className="p-2 text-stone-300 hover:text-red-500 hover:bg-red-55 rounded-xl"
                                      title="מחק רכיב"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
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
                <p className="text-stone-500 max-w-xs mx-auto mb-6">
                  {selectedCategory !== 'הכל' 
                    ? `לא נמצאו רכיבים תחת הקטגוריה "${getCategoryHebrew(selectedCategory)}". נסה לשנות את הסינון או לחפש מונח אחר.`
                    : 'לא נמצאו רכיבים התואמים לחיפוש שלך. נסה להשתמש במונחים כלליים יותר או להוסיף רכיב חדש.'}
                </p>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                  <button 
                    onClick={() => openModal()}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2 rounded-xl text-sm font-semibold transition-all active:scale-95 shadow-md"
                  >
                    הוסף רכיב חדש
                  </button>
                </div>
              </div>
            )}
          </>
          )}

          {activeTab === 'recipes' && (
            <div className="space-y-6">
              {/* Recipes Tab Title & Explanation */}
              <div className="border-b border-stone-200 pb-4">
                <div className="flex items-center gap-2.5">
                  <BookOpen className="w-6 h-6 text-emerald-600 shrink-0" />
                  <h2 className="text-xl font-bold text-stone-900 font-sans">מנהל מתכונים</h2>
                </div>
                <p className="text-xl text-stone-500 mt-1.5 font-medium leading-relaxed">
                  צור, ערוך ונהל את מתכוני הייצור והמוצרים שלך במערכת. חשב את הערכים התזונתיים המדויקים, הגדר תתי-מתכונים וייצא דוחות ייצור מתקדמים.
                </p>
              </div>

              {/* Recipes Tab Header */}
              <div className="flex flex-col gap-4 bg-white p-4 sm:p-5 rounded-3xl border border-stone-200 shadow-sm">
                
                {/* Same Row for Search + New Recipe on right, Breakdown on left */}
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                  
                  {/* Right side (RTL): Search + New Recipe button */}
                  <div className="flex items-center gap-3 w-full lg:max-w-xl order-1 lg:order-2">
                    <div className="relative flex-1">
                      <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                      <input
                        type="text"
                        value={recipeSearchTerm}
                        onChange={(e) => setRecipeSearchTerm(e.target.value)}
                        placeholder="חפש מתכון לפי שם, פרויקט, מק״ט..."
                        className="w-full pl-4 pr-10 py-2 bg-stone-50 border border-stone-250 rounded-xl text-sm focus:outline-none focus:border-emerald-500 focus:bg-white transition-all font-sans font-bold placeholder:text-stone-400 text-stone-850"
                      />
                      {recipeSearchTerm && (
                        <button
                          onClick={() => setRecipeSearchTerm('')}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
                        >
                          ×
                        </button>
                      )}
                    </div>
                    <button
                      onClick={() => openRecipeEditor()}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-sm font-black transition-all active:scale-95 shadow-sm hover:shadow-md shrink-0 flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      <span>מתכון חדש</span>
                    </button>
                  </div>

                  {/* Left side (RTL): Total Recipe Breakdown Widget */}
                  <div className="flex flex-wrap items-center gap-2 p-2 bg-stone-50 rounded-2xl border border-stone-200/85 max-w-fit order-2 lg:order-1 shadow-3xs">
                    <span className="text-[11px] font-black text-stone-500 px-1 border-l border-stone-200">חלוקת סה״כ מתכונים:</span>
                    <div className="flex items-center gap-2.5 text-[10px] font-bold">
                      <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                        <span>פעילים: {recipes.filter(r => r.status === 'active').length}</span>
                      </span>
                      <span className="text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-100 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                        <span>בפיתוח: {recipes.filter(r => r.status !== 'active' && r.status !== 'archived').length}</span>
                      </span>
                      <span className="text-stone-600 bg-stone-100 px-2 py-0.5 rounded border border-stone-200 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-stone-400"></span>
                        <span>בארכיון: {recipes.filter(r => r.status === 'archived').length}</span>
                      </span>
                      <span className="text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-100 font-extrabold flex items-center gap-1">
                        <span>סה״כ: {recipes.length}</span>
                      </span>
                    </div>
                  </div>

                </div>

                {/* Sub-header row with view switcher */}
                <div className="flex items-center justify-between border-t border-stone-100 pt-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-stone-500">
                    <span>מוצגים {sortedRecipes.length} מתכונים</span>
                  </div>
                  
                  {/* View Mode Toggle */}
                  <div className="flex bg-stone-100 p-0.5 rounded-lg border border-stone-200/50">
                    <button
                      onClick={() => setRecipeViewMode('grid')}
                      className={`p-1.5 rounded-md transition-all ${recipeViewMode === 'grid' ? 'bg-white text-stone-900 shadow-3xs' : 'text-stone-400 hover:text-stone-600'}`}
                      title="תצוגת גריד"
                    >
                      <LayoutGrid className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setRecipeViewMode('table')}
                      className={`p-1.5 rounded-md transition-all ${recipeViewMode === 'table' ? 'bg-white text-stone-900 shadow-3xs' : 'text-stone-400 hover:text-stone-600'}`}
                      title="תצוגת טבלה"
                    >
                      <List className="w-4 h-4" />
                    </button>
                  </div>
                </div>

              </div>

              {/* Main Content Area */}
              {sortedRecipes.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="text-center py-16 bg-white border border-[#E2E8F0] rounded-2xl p-8 shadow-2xs max-w-md mx-auto"
                >
                  <Search className="w-10 h-10 text-stone-300 mx-auto mb-4" />
                  <h3 className="text-lg font-black text-[#0F172A]">לא נמצאו מתכונים</h3>
                  <p className="text-sm text-stone-500 mt-2 leading-relaxed">
                    לא נמצאו מתכונים התואמים לחיפוש של: "{recipeSearchTerm}".<br />
                    נסה לחפש שוב לפי מספר פנימי, מק״ט, שם מסחרי, או שם פרויקט.
                  </p>
                  <button
                    onClick={() => setRecipeSearchTerm('')}
                    className="mt-6 bg-[#F8FAFC] hover:bg-[#E2E8F0]/50 text-[#0F172A] border border-[#E2E8F0] px-6 py-2 rounded-xl text-sm font-semibold transition-all active:scale-95"
                  >
                    אפס חיפוש
                  </button>
                </motion.div>
              ) : recipeViewMode === 'grid' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3 max-w-full">
                  {sortedRecipes.map((recipe, index) => (
                    <motion.div
                      key={`recipe-grid-${recipe.id || 'no-id'}-${index}`}
                      layout
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.04, duration: 0.35, ease: "easeOut" }}
                      whileHover={{ y: -3 }}
                      className="group bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl overflow-hidden shadow-3xs hover:shadow-2xs transition-all duration-300 flex flex-col h-full cursor-pointer relative font-sans w-full max-w-sm mx-auto"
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
                              className="p-1.5 text-[#64748B] hover:text-[#2563EB] hover:bg-[#F8FAFC] rounded-lg transition-all shadow-3xs bg-[#FFFFFF] border border-[#E2E8F0] cursor-pointer"
                              title="ערוך מתכון"
                            >
                              <Edit2 className="w-3 h-3" />
                            </button>
                            {isAdmin && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setRecipeToShare(recipe);
                                  setIsShareModalOpen(true);
                                }}
                                className={`p-1.5 rounded-lg transition-all shadow-3xs bg-[#FFFFFF] border ${recipe.isPublic ? 'text-[#2563EB] bg-[#F8FAFC] border-blue-250' : 'border-[#E2E8F0] text-[#64748B] hover:text-[#2563EB] hover:bg-[#F8FAFC]'}`}
                                title="הפץ מתכון"
                              >
                                <Share2 className="w-3 h-3" />
                              </button>
                            )}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setRecipeToDelete(recipe);
                              }}
                              className="p-1.5 text-[#64748B] hover:text-red-500 hover:bg-red-50 rounded-lg transition-all shadow-3xs bg-[#FFFFFF] border border-[#E2E8F0] cursor-pointer"
                              title="מחק מתכון"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1.5 mt-6 flex-1 flex flex-col justify-between">
                          {/* Detailed rows listed sequentially under each other */}
                          <div className="bg-[#F8FAFC] rounded-lg p-2 border border-[#E2E8F0] space-y-1.5">
                              
                              {/* 1. מק"ט */}
                              <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2">
                                <span className="text-[11px] font-bold text-[#64748B]">מק״ט</span>
                                <span className="text-[11px] font-mono font-extrabold text-[#0F172A] bg-[#FFFFFF] border border-[#E2E8F0] px-2 py-0.5 rounded shadow-2xs">
                                  {recipe.sku || (recipe.id ? `#${getNumericId(recipe.id)}` : '—')}
                                </span>
                              </div>

                              {/* 2. שם פרויקט */}
                              <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2">
                                <span className="text-[11px] font-bold text-[#64748B]">שם פרויקט</span>
                                <span className="text-[11px] font-extrabold text-[#0F172A] flex items-center gap-1">
                                  <Folder className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                                  {recipe.projectName || 'ללא פרויקט'}
                                </span>
                              </div>

                              {/* 3. שם מתכון */}
                              <div className="flex flex-col gap-1 pb-2 border-b border-[#E2E8F0]">
                                <span className="text-[9px] font-bold text-[#64748B]">שם מתכון</span>
                                <span className="text-base font-black text-[#0F172A] leading-tight group-hover:text-[#2563EB] transition-colors font-sans">
                                  {recipe.name}
                                </span>
                              </div>

                              {/* 4. סטטוס מתכון */}
                              <div className="flex items-center justify-between gap-2 pb-0.5">
                                <span className="text-[11px] font-bold text-[#64748B]">סטטוס מתכון</span>
                                <span className={`inline-flex items-center px-2 py-0.5 rounded-full font-black text-[9px] whitespace-nowrap leading-tight ${
                                  recipe.status === 'active' 
                                    ? 'bg-emerald-100/80 text-emerald-700 border border-emerald-250' 
                                    : recipe.status === 'archived'
                                      ? 'bg-stone-100/80 text-stone-600 border border-stone-200'
                                      : 'bg-[#FFF7ED] text-amber-800 border border-amber-200/50'
                                }`}>
                                  {recipe.status === 'active' ? '● מאושר לייצור' : recipe.status === 'archived' ? '◑ בארכיון' : '○ בפיתוח'}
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
                                    <div className="flex items-center justify-between gap-2 border-t border-[#E2E8F0] pt-2 pb-1.5 border-b border-dashed border-[#E2E8F0]">
                                      <span className="text-[11px] font-bold text-[#64748B]">תאריך בניה</span>
                                      <span className="text-[10px] font-extrabold text-[#0F172A] font-mono">
                                        {formatDate(recipe.createdAt)}
                                      </span>
                                    </div>
                                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-dashed border-[#E2E8F0]">
                                      <span className="text-[11px] font-bold text-[#64748B]">תאריך עדכון אחרון</span>
                                      <span className="text-[10px] font-extrabold text-[#0F172A] font-mono">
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
                                    <span className="text-[11px] font-bold text-[#64748B]">שם משתמש (יוצר)</span>
                                    <span className="text-[10px] font-extrabold text-[#0F172A] flex items-center gap-1.5 bg-[#FFFFFF] border border-[#E2E8F0] px-2 py-0.5 rounded-lg">
                                      <UserIcon className="w-3 h-3 text-[#64748B] shrink-0" />
                                      {recipeUser.displayName}
                                    </span>
                                  </div>
                                );
                              })()}

                            </div>

                          </div>

                          <div className="pt-4 mt-4 border-t border-[#E2E8F0] flex justify-end items-center">
                            <div className="flex items-center gap-1.5 text-[#2563EB] font-black text-xs group-hover:translate-x-[-4px] transition-transform">
                              צפה בפרטים
                              <ChevronLeft className="w-4 h-4 text-[#2563EB]" />
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
            ) : (
              <div className="bg-white border border-stone-200 rounded-[2.5rem] overflow-hidden shadow-sm overflow-x-auto">
                <table className="w-full text-right border-collapse min-w-[800px]">
                  <thead>
                    <tr className="bg-stone-50 border-b border-stone-200">
                      <th className="p-6 text-xs font-black text-stone-400 uppercase cursor-pointer hover:bg-stone-100 transition-colors" onClick={() => toggleRecipeSort('name')}>
                        <div className="flex items-center gap-2">
                          שם המתכון
                          <ArrowUpDown className="w-3 h-3" />
                        </div>
                      </th>
                      <th className="p-6 text-xs font-black text-stone-400 uppercase">יוצר / משתמש</th>
                      <th className="p-6 text-xs font-black text-stone-400 uppercase">רכיבים עיקריים</th>
                      <th className="p-6 text-xs font-black text-stone-400 uppercase cursor-pointer hover:bg-stone-100 transition-colors" onClick={() => toggleRecipeSort('status')}>
                        <div className="flex items-center gap-2">
                          סטטוס
                          <ArrowUpDown className="w-3 h-3" />
                        </div>
                      </th>
                      <th className="p-6 text-xs font-black text-stone-400 uppercase cursor-pointer hover:bg-stone-100 transition-colors" onClick={() => toggleRecipeSort('totalWeight')}>
                        <div className="flex items-center gap-2">
                          משקל (גרם)
                          <ArrowUpDown className="w-3 h-3" />
                        </div>
                      </th>
                      <th className="p-6 text-xs font-black text-stone-400 uppercase cursor-pointer hover:bg-stone-100 transition-colors" onClick={() => toggleRecipeSort('nutrient_energy_kcal')}>
                        <div className="flex items-center gap-2">
                          קלוריות
                          <ArrowUpDown className="w-3 h-3" />
                        </div>
                      </th>
                      <th className="p-6 text-xs font-black text-stone-400 uppercase cursor-pointer hover:bg-stone-100 transition-colors" onClick={() => toggleRecipeSort('nutrient_protein_g')}>
                        <div className="flex items-center gap-2">
                          חלבון (ג׳)
                          <ArrowUpDown className="w-3 h-3" />
                        </div>
                      </th>
                      <th className="p-6 text-xs font-black text-stone-400 uppercase text-center">פעולות</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedRecipes.map((recipe, index) => (
                      <tr 
                        key={`recipe-table-row-${recipe.id || 'no-id'}-${index}`} 
                        className="border-b border-stone-100 hover:bg-stone-50 transition-colors cursor-pointer group"
                        onClick={() => openRecipeEditor(recipe)}
                      >
                        <td className="p-6">
                          <div className="flex flex-col gap-1 max-w-sm">
                            <span 
                              className="text-lg font-semibold text-slate-800 group-hover:text-emerald-600 transition-colors leading-tight block break-words whitespace-normal"
                              title={recipe.name}
                            >
                              {recipe.name}
                            </span>
                            {recipe.isPublic && (
                              <span className="inline-flex items-center gap-1 text-[8px] font-black text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100 uppercase tracking-tighter w-fit">
                                <Share2 className="w-2.5 h-2.5" />
                                ציבורי
                              </span>
                            )}
                            {recipe.isCompositeIngredient && (
                              <div className="flex flex-wrap gap-1.5 items-center">
                                <span className="inline-flex items-center gap-1 text-[8px] font-black text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-100 uppercase tracking-tighter w-fit">
                                  <Layers className="w-2.5 h-2.5" />
                                  רכיב מורכב
                                </span>
                                {foods.some(f => f.recipeId === recipe.id) ? (
                                  <span className="inline-flex items-center gap-1 text-[8px] font-black text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-100 uppercase tracking-tighter w-fit">
                                    מסונכרן למאגר
                                  </span>
                                ) : (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleSyncRecipeToFood(recipe);
                                    }}
                                    className="inline-flex items-center gap-1 text-[8px] font-black text-red-600 bg-red-50 hover:bg-red-100 px-1.5 py-0.5 rounded border border-red-100 cursor-pointer transition-all"
                                    title="לחץ כאן כדי לסנכרן את המתכון למאגר הרכיבים"
                                  >
                                    לחץ לסנכרון למאגר הרכיבים ⚠️
                                  </button>
                                )}
                              </div>
                            )}
                            <div className="flex flex-wrap gap-x-2 gap-y-1 text-[11px] text-stone-500 mt-1 font-semibold">
                              {recipe.projectName && (
                                <span>פרויקט: {recipe.projectName}</span>
                              )}
                              {recipe.projectName && (recipe.sku || recipe.id) && (
                                <span className="text-stone-300">•</span>
                              )}
                              {recipe.sku && (
                                <span>מק״ט: {recipe.sku}</span>
                              )}
                              {recipe.sku && recipe.id && (
                                <span className="text-stone-300">•</span>
                              )}
                              {recipe.id && (
                                <span className="inline-flex items-center text-[10px] font-bold text-stone-400/80 bg-stone-50 border border-stone-100 px-1.5 py-0.5 rounded-md font-mono">
                                  #{getNumericId(recipe.id)}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="p-6">
                          {(() => {
                            const recipeUser = getRecipeUserDisplay(recipe);
                            return (
                              <div className="flex items-center gap-2 text-stone-600">
                                <UserIcon className="w-4 h-4 text-stone-400 shrink-0" />
                                <div className="text-right font-sans leading-tight">
                                  <span className="text-sm font-semibold text-stone-850">{recipeUser.displayName}</span>
                                </div>
                              </div>
                            );
                          })()}
                        </td>
                        <td className="p-6">
                          <div className="flex flex-wrap gap-1 max-w-[200px]">
                            {recipe.ingredients.slice(0, 3).map((ing, i) => (
                              <span 
                                key={`table-ing-${recipe.id}-${ing.instanceId || i}-${i}`} 
                                className="px-2 py-0.5 bg-stone-100 text-stone-600 rounded text-[9px] font-bold whitespace-nowrap"
                                title={ing.nameHe}
                              >
                                {ing.nameHe}
                              </span>
                            ))}
                            {recipe.ingredients.length > 3 && (
                              <span className="px-2 py-0.5 bg-stone-50 text-stone-400 rounded text-[9px] font-black">
                                +{recipe.ingredients.length - 3}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="p-6 text-sm">
                          <span className={`inline-flex items-center px-3 py-1 rounded-full text-[10px] font-black ${
                            recipe.status === 'active' 
                              ? 'bg-emerald-100 text-emerald-700' 
                              : recipe.status === 'archived'
                                ? 'bg-stone-100 text-stone-500'
                                : 'bg-amber-100/80 text-amber-800'
                          }`}>
                            {recipe.status === 'active' ? '● מאושר לייצור' : recipe.status === 'archived' ? '◑ בארכיון' : '○ בפיתוח'}
                          </span>
                        </td>
                        <td className="p-6 text-stone-600 font-medium">{recipe.totalWeight.toLocaleString()}</td>
                        <td className="p-6 text-emerald-700 font-bold">{Math.round(recipe.nutrientsSummary['energy_kcal'] || 0)}</td>
                        <td className="p-6 text-stone-700 font-bold">{(recipe.nutrientsSummary['protein_g'] || 0).toFixed(1)}</td>
                        <td className="p-6">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                openRecipeEditor(recipe);
                              }}
                              className="p-2 text-stone-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-xl transition-all"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            {isAdmin && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setRecipeToShare(recipe);
                                  setIsShareModalOpen(true);
                                }}
                                className={`p-2 rounded-xl transition-all ${recipe.isPublic ? 'text-blue-600 bg-blue-50' : 'text-stone-400 hover:text-blue-600 hover:bg-blue-50'}`}
                                title="הפץ מתכון"
                              >
                                <Share2 className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setRecipeToDelete(recipe);
                              }}
                              className="p-2 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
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

            <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
              {[
                { id: 'cooking_factors', label: 'מקדמי בישול', icon: Scale },
                { id: 'food_additives', label: 'תוספי מזון', icon: Info },
                { id: 'allergens', label: 'אלרגנים', icon: AlertTriangle },
                { id: 'food_categories', label: 'קטגוריות מזון', icon: Filter },
                { id: 'declarations', label: 'הצהרות וסימונים', icon: FileText },
                { id: 'font_standards', label: 'תקני גודל גופן', icon: Ruler },
                { id: 'minimal_marking', label: 'סימון מזערי', icon: ListOrdered },
              ].map(sub => (
                <button
                  key={sub.id}
                  onClick={() => setMaintenanceTab(sub.id as any)}
                  className={`flex items-center gap-3 px-6 py-3 rounded-xl font-bold transition-all whitespace-nowrap ${
                    maintenanceTab === sub.id 
                      ? 'bg-blue-600 text-white shadow-lg shadow-blue-100' 
                      : 'bg-white border border-stone-200 text-stone-500 hover:bg-stone-50'
                  }`}
                >
                  <sub.icon className="w-4 h-4" />
                  {sub.label}
                </button>
              ))}
            </div>

            <div className="bg-white rounded-[2.5rem] border border-stone-200 shadow-sm overflow-hidden min-h-[500px]">
              {maintenanceTab === 'cooking_factors' && <CookingFactorsManager isOpen={true} onClose={() => {}} readOnly={!hasPermission('maintenance', 'write')} />}
              {maintenanceTab === 'food_additives' && (
                <FoodAdditivesManager 
                  additives={foodAdditives} 
                  limits={additiveLimits}
                  categories={foodCategories}
                  isAdmin={isAdmin} 
                  readOnly={!hasPermission('maintenance', 'write')}
                />
              )}
              {maintenanceTab === 'allergens' && (
                <AllergenManager 
                  allergens={allergens}
                  keywords={allergenKeywords}
                  isAdmin={isAdmin}
                  readOnly={!hasPermission('maintenance', 'write')}
                />
              )}
              {maintenanceTab === 'food_categories' && <FoodCategoriesManager isOpen={true} onClose={() => {}} readOnly={!hasPermission('maintenance', 'write')} />}
              {maintenanceTab === 'declarations' && <DeclarationManager readOnly={!hasPermission('maintenance', 'write')} />}
              {maintenanceTab === 'font_standards' && <FontMaintenance />}
              {maintenanceTab === 'minimal_marking' && <MinimalMarkingMaintenance />}
            </div>
          </div>
        )}

        {activeTab === 'users' && isAdmin && (
          <div className="space-y-12">
            {/* Users Header */}
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-8 border-b border-stone-200 pb-12">
              <div className="space-y-4 max-w-2xl">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full text-xs font-bold uppercase tracking-wider">
                  <ChefHat className="w-3.5 h-3.5" />
                  ניהול משתמשים
                </div>
                <h2 className="text-5xl font-black text-stone-900 leading-tight">משתמשי המערכת</h2>
                <p className="text-xl text-stone-500 font-medium leading-relaxed">
                  צפה במשתמשים הרשומים במערכת ובפעילות האחרונה שלהם.
                </p>
              </div>
              
              <div className="flex flex-wrap gap-4 w-full lg:w-auto">
                <button 
                  onClick={() => setIsAddUserModalOpen(true)}
                  className="flex-1 lg:flex-none bg-blue-600 hover:bg-blue-700 text-white px-8 py-4 rounded-[1.5rem] font-bold transition-all shadow-lg shadow-blue-100 flex items-center justify-center gap-3"
                >
                  <Plus className="w-5 h-5" />
                  הוסף משתמש
                </button>
                <div className="flex-1 lg:flex-none bg-white border border-stone-200 p-4 rounded-[1.5rem] shadow-sm flex items-center gap-4 min-w-[160px]">
                  <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center shrink-0">
                    <ChefHat className="w-6 h-6 text-emerald-600" />
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-stone-400 uppercase tracking-widest">סה"כ משתמשים</p>
                    <p className="text-2xl font-black text-stone-900 leading-none mt-1">{users.length}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
              {users.map((u) => (
                <div key={u.id} className="bg-white border border-stone-200 rounded-[2rem] p-8 shadow-sm hover:shadow-xl transition-all duration-300">
                  <div className="flex items-center gap-6 mb-6">
                    {u.photoURL ? (
                      <img 
                        src={u.photoURL} 
                        alt={u.displayName || ''} 
                        className="w-16 h-16 rounded-2xl border-2 border-stone-50 shadow-sm"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-2xl bg-stone-100 flex items-center justify-center text-stone-300">
                        <UserIcon className="w-8 h-8" />
                      </div>
                    )}
                    <div>
                      <h3 className="text-xl font-black text-stone-900 leading-tight">{u.displayName}</h3>
                      <p className="text-sm text-stone-400 font-bold">{u.email}</p>
                    </div>
                  </div>
                  <div className="space-y-4">
                    <div className="flex justify-between items-center py-3 border-b border-stone-50">
                      <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest">סטטוס</span>
                      <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                        u.status === 'suspended' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
                      }`}>
                        {u.status === 'suspended' ? 'מושהה' : 'פעיל'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center py-3 border-b border-stone-50">
                      <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest">תפקיד</span>
                      <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                        u.role === 'admin' ? 'bg-emerald-100 text-emerald-700' : 'bg-stone-100 text-stone-600'
                      }`}>
                        {u.role === 'admin' ? 'מנהל' : 'משתמש'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center py-3 border-b border-stone-50">
                      <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest">התחברות אחרונה</span>
                      <span className="text-xs font-bold text-stone-600">
                        {u.lastLogin?.toDate ? u.lastLogin.toDate().toLocaleString('he-IL') : 'לא ידוע'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center py-3 border-b border-stone-50">
                      <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest">תאריך הצטרפות</span>
                      <span className="text-xs font-bold text-stone-600">
                        {u.createdAt?.toDate ? u.createdAt.toDate().toLocaleDateString('he-IL') : 'לא ידוע'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center py-3 border-b border-stone-50">
                      <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest">מגבלת מתכונים</span>
                      <span className="text-xs font-bold text-stone-600">
                        {u.recipeCreationLimit === null || u.recipeCreationLimit === undefined ? 'ללא הגבלה (ברירת מחדל)' : `${u.recipeCreationLimit} מתכונים`}
                      </span>
                    </div>
                    <div className="flex justify-between items-center py-3 border-b border-stone-50">
                      <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest">מתכונים שנבנו</span>
                      <span className={`text-xs font-bold ${
                        u.recipeCreationLimit !== null && u.recipeCreationLimit !== undefined && recipes.filter(r => r.userId === u.uid || r.userId === u.id).length >= u.recipeCreationLimit
                          ? 'text-red-500 font-black'
                          : 'text-stone-600'
                      }`}>
                        {recipes.filter(r => r.userId === u.uid || r.userId === u.id).length} מתכונים
                      </span>
                    </div>
                    
                    <div className="flex justify-between items-center py-3">
                      <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest">רכיבים שהתווספו</span>
                      <span className="text-xs font-bold text-stone-600">
                        {foods.filter(f => f.userId === u.uid || f.userId === u.id).length} רכיבים
                      </span>
                    </div>

                    <div className="pt-6 border-t border-stone-50 flex flex-col gap-2">
                      <button 
                        onClick={() => {
                          setSelectedUserActivity(u);
                          setUserActivityActiveTab('recipes');
                        }}
                        className="w-full py-2.5 bg-emerald-600 text-white rounded-xl font-bold text-sm hover:bg-emerald-700 transition-all flex items-center justify-center gap-2 shadow-sm"
                      >
                        <List className="w-4 h-4" />
                        הצג פעילות משתמש
                      </button>
                      <button 
                        onClick={() => setUserToEditPermissions(u)}
                        className="w-full py-2.5 bg-stone-100 text-stone-700 rounded-xl font-bold text-sm hover:bg-stone-200 transition-all flex items-center justify-center gap-2"
                      >
                        <Settings className="w-4 h-4" />
                        ניהול הרשאות
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'settings' && (
          <SaaSSettings 
            isAdmin={isAdmin} 
            currentUserProfile={currentUserProfile}
            userRecipesCount={recipes.filter(r => r.userId === user?.uid).length}
          />
        )}

        {activeTab === 'tickets' && (
          <TicketsManager 
            isAdmin={isAdmin} 
            recipes={recipes}
            systemUsers={users}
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
              <div className="p-8 space-y-6">
                <div>
                  <label className="text-xs font-black text-stone-400 uppercase tracking-widest block mb-2">כתובת אימייל (Google)</label>
                  <input 
                    type="email"
                    value={newUserEmail}
                    onChange={(e) => setNewUserEmail(e.target.value)}
                    placeholder="example@gmail.com"
                    className="w-full p-4 bg-stone-50 border border-stone-100 rounded-2xl font-bold text-stone-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                  />
                </div>
                <div className="p-4 bg-blue-50 rounded-2xl border border-blue-100 flex items-start gap-3">
                  <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                  <p className="text-xs text-blue-700 font-bold leading-relaxed">
                    המשתמש יתווסף עם הרשאות קריאה בלבד כברירת מחדל. תוכל לערוך את הרשאותיו לאחר שיתווסף.
                  </p>
                </div>
              </div>
              <div className="p-8 bg-stone-50/50 border-t border-stone-50 flex gap-4">
                <button 
                  onClick={() => setIsAddUserModalOpen(false)}
                  className="flex-1 py-4 text-stone-400 font-black uppercase tracking-wider hover:text-stone-600 transition-colors"
                >
                  ביטול
                </button>
                <button 
                  onClick={() => handleAddUser(newUserEmail)}
                  disabled={!newUserEmail || !newUserEmail.includes('@')}
                  className="flex-[2] py-4 bg-blue-600 text-white rounded-2xl font-black uppercase tracking-wider shadow-lg shadow-blue-100 hover:bg-blue-700 transition-all disabled:opacity-50"
                >
                  הוסף משתמש
                </button>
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
                      <p className="text-sm font-bold text-stone-400">{userToEditPermissions.email}</p>
                    </div>
                  </div>
                  <button onClick={() => setUserToEditPermissions(null)} className="p-2 text-stone-400 hover:text-white transition-colors">
                    <X className="w-6 h-6" />
                  </button>
                </div>
              </div>
              
              <div className="p-8 overflow-y-auto space-y-8 bg-stone-50/30">
                <div className="grid grid-cols-1 gap-4">
                  {[
                    { id: 'dashboard', label: 'לוח בקרה', icon: LayoutDashboard },
                    { id: 'recipes', label: 'מנהל מתכונים', icon: BookOpen },
                    { id: 'foods', label: 'מאגר רכיבים', icon: Database },
                    { id: 'maintenance', label: 'תחזוקה', icon: Wrench },
                    { id: 'users', label: 'ניהול משתמשים', icon: Users },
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
                                  newPerms.users = newPerms.users || 'none';
                                  newPerms.settings = newPerms.settings || 'none';
                                  newPerms.help = newPerms.help || 'read';
                                  newPerms.tickets = newPerms.tickets || 'write';
                                }
                                newPerms[module.id as keyof UserPermissions] = p;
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
                            {recipes.filter(r => r.userId === selectedUserActivity.uid || r.userId === selectedUserActivity.id).map(r => (
                              <tr key={r.id} className="hover:bg-stone-50/30 transition-colors">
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
                            {foods.filter(f => f.userId === selectedUserActivity.uid || f.userId === selectedUserActivity.id).map(f => (
                              <tr key={f.id} className="hover:bg-stone-50/30 transition-colors">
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
                <button 
                  onClick={handleExitWithoutCancel} 
                  className="p-3 hover:bg-stone-50 text-stone-400 hover:text-stone-900 rounded-2xl transition-all border border-transparent hover:border-stone-100 cursor-pointer"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {isEditMode ? (
                <form onSubmit={handleSubmit} className="flex flex-col overflow-hidden h-full">
                  <div className="p-8 space-y-10 overflow-y-auto flex-1">
                    {!editingFood && (
                      <div className="space-y-4 mb-6">
                        <div className="flex items-center gap-2">
                          <div className="w-1.5 h-6 bg-blue-500 rounded-full" />
                          <h3 className="text-lg font-black text-stone-900">ייבוא מהיר ממפרט רכיב</h3>
                        </div>
                        <PdfSpecUploader 
                          onParsed={(parsedData) => {
                            if (parsedData.aliases?.he) {
                              setAliasesText(parsedData.aliases.he.join(', '));
                            } else if (parsedData.nameHe) {
                              setAliasesText(parsedData.nameHe);
                            }
                            setFormData(prev => {
                              const updatedNutrients = { ...prev.nutrients };
                              if (parsedData.nutrients) {
                                Object.entries(parsedData.nutrients).forEach(([key, value]) => {
                                  if (value !== undefined && value !== null) {
                                    updatedNutrients[key] = String(value);
                                  }
                                });
                              }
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
                                shelfLifeDuration: parsedData.shelfLifeDuration || prev.shelfLifeDuration,
                                shelfLifeUnit: parsedData.shelfLifeUnit || prev.shelfLifeUnit || 'days',
                                containsAllergens: parsedData.containsAllergens || prev.containsAllergens,
                                mayContainAllergens: parsedData.mayContainAllergens || prev.mayContainAllergens,
                                physicalChemicalProps: parsedData.physicalChemicalProps || prev.physicalChemicalProps,
                                microbiologicalLimits: parsedData.microbiologicalLimits || prev.microbiologicalLimits,
                                foodCertifications: parsedData.foodCertifications || prev.foodCertifications,
                                foodDeclarations: parsedData.foodDeclarations || prev.foodDeclarations,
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
                          <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">שם הרכיב (אנגלית)</label>
                          <input
                            required
                            type="text"
                            value={formData.nameEn}
                            onChange={e => {
                              const cleanedVal = e.target.value.replace(/[^a-zA-Z0-9\s\-\(\)\,\.\/\&\'\"\_]/g, '');
                              setFormData({ ...formData, nameEn: cleanedVal });
                            }}
                            className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-emerald-500/20 focus:ring-4 focus:ring-emerald-500/5 outline-none transition-all text-lg font-bold text-stone-900 placeholder:text-stone-300"
                            placeholder="לדוגמה: Chicken Breast (מאפשר אנגלית בלבד)"
                          />
                        </div>

                        <div className="sm:col-span-2 group text-right" dir="rtl">
                          <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1 text-right">שם מקורי (שם מהמאגר/רכיב מקורי)</label>
                          <input
                            type="text"
                            value={formData.originalName || ''}
                            onChange={e => setFormData({ ...formData, originalName: e.target.value })}
                            className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-emerald-500/20 focus:ring-4 focus:ring-emerald-500/5 outline-none transition-all text-lg font-bold text-stone-900 placeholder:text-stone-300 text-right font-sans"
                            placeholder="לדוגמה: Chicken, breast, meat only, raw (ניתן להשאיר ריק)"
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
                                          ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-500/10'
                                          : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-100 hover:text-stone-800'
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
                          <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">מותג / יצרן (כללי)</label>
                          <input
                            type="text"
                            value={formData.brand}
                            onChange={e => setFormData({ ...formData, brand: e.target.value })}
                            className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-emerald-500/20 focus:ring-4 focus:ring-emerald-500/5 outline-none transition-all font-bold text-stone-800 placeholder:text-stone-300"
                            placeholder="אופציונלי"
                          />
                        </div>

                        <div className="group font-bold">
                          <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">יצרן / ספק</label>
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

                        {/* Physical Chemical Props */}
                        <div className="md:col-span-2">
                          <StringListInput
                            label="מדדים פיזיקליים וכימיים"
                            placeholder="הזן מדד (לדוגמה: pH 4.5, לחות עד 15%) ולחץ +"
                            values={formData.physicalChemicalProps || []}
                            onChange={newVals => setFormData({ ...formData, physicalChemicalProps: newVals })}
                            icon={Activity}
                          />
                        </div>

                        {/* Microbiological Limits */}
                        <div className="md:col-span-2">
                          <StringListInput
                            label="מגבלות מיקרוביולוגיות"
                            placeholder="הזן מגבלה (לדוגמה: סלמונלה - שלילי) ולחץ +"
                            values={formData.microbiologicalLimits || []}
                            onChange={newVals => setFormData({ ...formData, microbiologicalLimits: newVals })}
                            icon={ShieldAlert}
                          />
                        </div>

                        {/* Certifications */}
                        <div className="md:col-span-2">
                          <StringListInput
                            label="הסמכות (Certifications)"
                            placeholder="הזן הסמכה (לדוגמה: ISO 22000, HACCP, GMP) ולחץ +"
                            values={formData.foodCertifications || []}
                            onChange={newVals => setFormData({ ...formData, foodCertifications: newVals })}
                            icon={Award}
                          />
                        </div>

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
                        {/* Contains */}
                        <div className="space-y-4">
                          <div className="flex items-center gap-2 px-1">
                            <AlertTriangle className="w-4 h-4 text-red-600" />
                            <h4 className="text-sm font-black text-stone-700 uppercase tracking-widest">מכיל</h4>
                          </div>
                          <div style={{ direction: 'ltr' }} className="max-h-[300px] overflow-y-auto pl-2 pr-1">
                            <div style={{ direction: 'rtl' }} className="grid grid-cols-1 gap-2">
                              {(() => {
                                const seenIds = new Set();
                                return expandedAllergens.filter(a => {
                                  if (!a.id || seenIds.has(a.id)) return false;
                                  seenIds.add(a.id);
                                  return true;
                                });
                              })().map((allergen, index) => (
                                <label 
                                  key={`contains-${allergen.id || index}`}
                                  className={`flex items-center gap-3 p-3 rounded-xl border-2 transition-all cursor-pointer ${
                                    formData.containsAllergens.includes(allergen.id!)
                                      ? 'bg-red-50 border-red-200'
                                      : 'bg-white border-transparent hover:border-stone-200'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={formData.containsAllergens.includes(allergen.id!)}
                                    onChange={() => {
                                      const nextContains = [...formData.containsAllergens];
                                      let nextMayContain = [...formData.mayContainAllergens];
                                      
                                      if (nextContains.includes(allergen.id!)) {
                                        nextContains.splice(nextContains.indexOf(allergen.id!), 1);
                                      } else {
                                        nextContains.push(allergen.id!);
                                        // Remove from May Contain if it exists there
                                        nextMayContain = nextMayContain.filter(id => id !== allergen.id);
                                      }
                                      
                                      setFormData(prev => ({ 
                                        ...prev, 
                                        containsAllergens: nextContains,
                                        mayContainAllergens: nextMayContain 
                                      }));
                                    }}
                                    className="w-5 h-5 rounded border-stone-300 text-red-600 focus:ring-red-500"
                                  />
                                  <div className="flex flex-col">
                                    <span className="text-sm font-bold text-stone-900 leading-none">{allergen.name_he}</span>
                                    <span className="text-[10px] text-stone-400 font-bold uppercase mt-1">{allergen.name_en}</span>
                                    {allergen.id && allergen.id.startsWith('custom-allergen-') && (
                                      <span className="text-[8px] bg-red-100 text-red-800 font-black px-1.5 py-0.5 rounded-md mt-1 w-max">אלרגן מותאם</span>
                                    )}
                                  </div>
                                </label>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* May Contain */}
                        <div className="space-y-4">
                          <div className="flex items-center gap-2 px-1">
                            <AlertCircle className="w-4 h-4 text-amber-600" />
                            <h4 className="text-sm font-black text-stone-700 uppercase tracking-widest">עלול להכיל</h4>
                          </div>
                          <div style={{ direction: 'ltr' }} className="max-h-[300px] overflow-y-auto pl-2 pr-1">
                            <div style={{ direction: 'rtl' }} className="grid grid-cols-1 gap-2">
                              {(() => {
                                const seenIds = new Set();
                                return expandedAllergens.filter(a => {
                                  if (!a.id || seenIds.has(a.id)) return false;
                                  seenIds.add(a.id);
                                  return true;
                                });
                              })().map((allergen, index) => (
                                <label 
                                  key={`may-${allergen.id || index}`}
                                  className={`flex items-center gap-3 p-3 rounded-xl border-2 transition-all cursor-pointer ${
                                    formData.mayContainAllergens.includes(allergen.id!)
                                      ? 'bg-amber-50 border-amber-200'
                                      : 'bg-white border-transparent hover:border-stone-200'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={formData.mayContainAllergens.includes(allergen.id!)}
                                    onChange={() => {
                                      const nextMayContain = [...formData.mayContainAllergens];
                                      let nextContains = [...formData.containsAllergens];
                                      
                                      if (nextMayContain.includes(allergen.id!)) {
                                        nextMayContain.splice(nextMayContain.indexOf(allergen.id!), 1);
                                      } else {
                                        if (nextContains.includes(allergen.id!)) {
                                          alert(`האלרגן "${allergen.name_he}" כבר קיים ברשימת מכיל, לכן לא ניתן לסמן אותו גם בעלול להכיל.`);
                                          return;
                                        }
                                        nextMayContain.push(allergen.id!);
                                        // Remove from Contains if it exists there
                                        nextContains = nextContains.filter(id => id !== allergen.id);
                                      }
                                      
                                      setFormData(prev => ({ 
                                        ...prev, 
                                        containsAllergens: nextContains,
                                        mayContainAllergens: nextMayContain 
                                      }));
                                    }}
                                    className="w-5 h-5 rounded border-stone-300 text-amber-600 focus:ring-amber-500"
                                  />
                                  <div className="flex flex-col">
                                    <span className="text-sm font-bold text-stone-900 leading-none">{allergen.name_he}</span>
                                    <span className="text-[10px] text-stone-400 font-bold uppercase mt-1">{allergen.name_en}</span>
                                    {allergen.id && allergen.id.startsWith('custom-allergen-') && (
                                      <span className="text-[8px] bg-amber-100 text-amber-800 font-black px-1.5 py-0.5 rounded-md mt-1 w-max">אלרגן מותאם</span>
                                    )}
                                  </div>
                                </label>
                              ))}
                            </div>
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
                          <h3 className="text-lg font-black text-stone-900">ערכים תזונתיים שחובה לסמן (ל-100 גרם)</h3>
                        </div>
                        {formData.calculateNutrientsFromSubIngredients ? (
                          <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest bg-emerald-50 px-3 py-1 rounded-full flex items-center gap-1 font-sans">
                            <Calculator className="w-3 h-3" />
                            מחושב אוטומטית מתתי-רכיבים
                          </span>
                        ) : (
                          <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest bg-stone-100 px-3 py-1 rounded-full font-sans">
                            ערכי חובה לפי התקן הישראלי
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
                            .map(([id, value]) => {
                              const predefined = ISRAELI_OPTIONAL_LIST.find(on => on.id === id);
                              const custom = customNutrientMetadata[id];
                              const label = predefined?.labelHe || custom?.labelHe || id;
                              const unit = predefined?.unitHe || custom?.unitHe || '';
                              return (
                                <div key={id} className="relative group p-4 bg-amber-50/30 rounded-2xl border border-amber-500/10">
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
                              .map(f => ({ food: f, evalResult: evaluateSearchMatch(subIngredientSearch, [f.nameHe, f.nameEn, f.category]) }))
                              .filter(item => item.evalResult.matched)
                              .sort((a, b) => b.evalResult.score - a.evalResult.score)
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
                          <div key={`form-sub-${idx}-${sub.id || sub.foodId || 'new'}`} className="flex items-center gap-4 p-4 bg-stone-50 rounded-2xl border border-stone-100">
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
                    <button
                      type="submit"
                      disabled={isSavingFood}
                      className="px-12 py-4 bg-emerald-600 disabled:opacity-50 text-white font-black rounded-[1.25rem] hover:bg-emerald-700 transition-all shadow-xl shadow-emerald-200 flex items-center gap-3 text-sm uppercase tracking-widest cursor-pointer"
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
                          {editingFood?.brand && (
                            <span className="px-4 py-2 bg-blue-50 text-blue-700 rounded-xl text-xs font-black uppercase tracking-widest border border-blue-100">
                              {editingFood.brand}
                            </span>
                          )}
                          {editingFood?.countryOfOrigin && (
                            <span className="px-4 py-2 bg-orange-50 text-orange-700 rounded-xl text-xs font-black uppercase tracking-widest border border-orange-100 flex items-center gap-1.5">
                              <Globe className="w-3.5 h-3.5 text-orange-500" />
                              ארץ ייצור: {editingFood.countryOfOrigin}
                            </span>
                          )}
                          {(editingFood?.sourceRecordId || editingFood?.id) && (
                            <span className={`px-4 py-2 ${
                              editingFood.dataType === 'recipe' || editingFood.dataType === 'Composite' || editingFood.source === 'recipe'
                                ? 'bg-amber-50 text-amber-600 border-amber-100' 
                                : editingFood.source === 'USER'
                                  ? 'bg-purple-50 text-purple-600 border-purple-100'
                                  : 'bg-stone-100 text-stone-600 border-stone-200'
                            } rounded-xl text-xs font-mono font-bold border`}>
                              {editingFood.dataType === 'recipe' || editingFood.dataType === 'Composite' || editingFood.source === 'recipe'
                                ? 'RECIPE ID' 
                                : editingFood.source === 'USER'
                                  ? 'MY ID'
                                  : (editingFood.source === 'ISR' ? 'ISR ID' : 'USDA ID')}: {editingFood.sourceRecordId || editingFood.id}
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
                                    {editingFood.containsAllergens.map(id => (
                                      <span key={`view-contains-${id}`} className="px-2.5 py-1 bg-red-50 text-red-700 border border-red-150/60 rounded-lg text-xs font-black whitespace-nowrap">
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
                                    {editingFood.mayContainAllergens.map(id => (
                                      <span key={`view-may-${id}`} className="px-2.5 py-1 bg-amber-50 text-amber-700 border border-amber-150/60 rounded-lg text-xs font-black whitespace-nowrap">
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

                        {/* Extended characteristics and quality parameters display block */}
                        {((editingFood?.shelfLifeDuration !== undefined && editingFood?.shelfLifeDuration !== null && String(editingFood.shelfLifeDuration) !== '') ||
                          (editingFood?.physicalChemicalProps && editingFood.physicalChemicalProps.length > 0) ||
                          (editingFood?.microbiologicalLimits && editingFood.microbiologicalLimits.length > 0) ||
                          (editingFood?.foodCertifications && editingFood.foodCertifications.length > 0) ||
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

                              {editingFood?.physicalChemicalProps && editingFood.physicalChemicalProps.length > 0 && (
                                <div className="py-1 border-b border-stone-200/40 space-y-1.5">
                                  <span className="font-bold text-stone-400 flex items-center gap-1">
                                    <Activity className="w-3.5 h-3.5" />
                                    מדדים פיזיקליים וכימיים
                                  </span>
                                  <div className="flex flex-wrap gap-1">
                                    {editingFood.physicalChemicalProps.map((val, idx) => (
                                      <span key={idx} className="px-2 py-1 bg-white border border-stone-150 rounded-lg font-bold text-stone-700">
                                        {val}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {editingFood?.microbiologicalLimits && editingFood.microbiologicalLimits.length > 0 && (
                                <div className="py-1 border-b border-stone-200/40 space-y-1.5">
                                  <span className="font-bold text-stone-400 flex items-center gap-1">
                                    <ShieldAlert className="w-3.5 h-3.5" />
                                    מגבלות מיקרוביולוגיות
                                  </span>
                                  <div className="flex flex-wrap gap-1">
                                    {editingFood.microbiologicalLimits.map((val, idx) => (
                                      <span key={idx} className="px-2 py-1 bg-white border border-stone-150 rounded-lg font-bold text-stone-700">
                                        {val}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {editingFood?.foodCertifications && editingFood.foodCertifications.length > 0 && (
                                <div className="py-1 border-b border-stone-200/40 space-y-1.5">
                                  <span className="font-bold text-stone-400 flex items-center gap-1">
                                    <Award className="w-3.5 h-3.5" />
                                    הסמכות
                                  </span>
                                  <div className="flex flex-wrap gap-1">
                                    {editingFood.foodCertifications.map((val, idx) => (
                                      <span key={idx} className="px-2 py-1 bg-emerald-50 border border-emerald-150/50 rounded-lg font-black text-emerald-800">
                                        {val}
                                      </span>
                                    ))}
                                  </div>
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
                                      <span key={idx} className="px-2 py-1 bg-blue-50 border border-blue-150/50 rounded-lg font-black text-blue-800">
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
                          <div className="grid grid-cols-2 gap-6">
                            {MANDATORY_NUTRIENTS.map(nutrient => (
                              <div key={nutrient.id} className="bg-white/10 p-4 rounded-2xl border border-white/10 backdrop-blur-sm">
                                <p className="text-[10px] text-emerald-200/60 uppercase font-black tracking-widest mb-1">{nutrient.labelHe}</p>
                                <p className="text-2xl font-black text-white">
                                  {editingFood?.nutrientsSummary?.[nutrient.id] || 0}
                                  <span className="text-[10px] font-bold text-emerald-200/40 mr-2">{nutrient.unitHe}</span>
                                </p>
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
                              <div key={nutrient.code} className="p-4 bg-stone-50 rounded-2xl border border-stone-100 hover:bg-white hover:shadow-md transition-all">
                                <p className="text-[10px] text-stone-450 uppercase font-black tracking-widest mb-1 truncate">{nutrient.name_he || nutrient.name_en || nutrient.code}</p>
                                <p className="text-lg font-black text-stone-900">
                                  {nutrient.value || 0}
                                  <span className="text-[10px] font-bold text-stone-400 mr-2">{nutrient.unit_he}</span>
                                </p>
                              </div>
                            ))
                        ) : (
                          ALL_NUTRIENTS.filter(n => (editingFood?.nutrientsSummary?.[n.id] || 0) > 0 || n.id === 'water_g').map(nutrient => (
                            <div key={nutrient.id} className="p-4 bg-stone-50 rounded-2xl border border-stone-100 hover:bg-white hover:shadow-md transition-all">
                              <p className="text-[10px] text-stone-450 uppercase font-black tracking-widest mb-1">{nutrient.labelHe}</p>
                              <p className="text-lg font-black text-stone-900">
                                {editingFood?.nutrientsSummary?.[nutrient.id] || 0}
                                <span className="text-[10px] font-bold text-stone-400 mr-2">{nutrient.unitHe}</span>
                              </p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="p-8 bg-stone-50 border-t border-stone-100 flex justify-end gap-4 shrink-0">
                    <button
                      onClick={closeModal}
                      className="px-8 py-4 text-stone-500 font-black hover:bg-stone-100 rounded-[1.25rem] transition-all text-sm uppercase tracking-widest cursor-pointer font-sans"
                    >
                      סגור
                    </button>
                    {hasPermission('foods', 'write') && (isAdmin || !editingFood || editingFood.userId === user?.uid) && (
                      <button
                        onClick={() => setIsEditMode(true)}
                        className="px-12 py-4 bg-stone-900 text-white font-black rounded-[1.25rem] hover:bg-stone-800 transition-all shadow-xl shadow-stone-200 flex items-center gap-3 text-sm uppercase tracking-widest cursor-pointer font-sans"
                      >
                        <Edit2 className="w-5 h-5" />
                        ערוך רכיב
                      </button>
                    )}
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
                        {users.filter(u => (u.uid || u.id) !== user?.uid).map(u => (
                          <option key={u.uid || u.id} value={u.uid || u.id}>{u.email} ({u.displayName || 'משתמש'})</option>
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
              className="relative w-full max-w-2xl bg-white rounded-[2.5rem] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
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
                <button 
                  onClick={handleExitWithoutCancel} 
                  className="p-3 hover:bg-stone-50 text-stone-400 hover:text-stone-900 rounded-2xl transition-all border border-transparent hover:border-stone-100"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {isEditMode ? (
                <form onSubmit={handleSubmit} className="flex flex-col overflow-hidden h-full">
                  <div className="p-8 space-y-10 overflow-y-auto flex-1 text-right" dir="rtl">
                    {!editingFood && (
                      <div className="space-y-4 mb-6">
                        <div className="flex items-center gap-2">
                          <div className="w-1.5 h-6 bg-blue-500 rounded-full" />
                          <h3 className="text-lg font-black text-stone-900 text-right">ייבוא מהיר ממפרט רכיב</h3>
                        </div>
                        <PdfSpecUploader 
                          onParsed={(parsedData) => {
                            if (parsedData.aliases?.he) {
                              setAliasesText(parsedData.aliases.he.join(', '));
                            } else if (parsedData.nameHe) {
                              setAliasesText(parsedData.nameHe);
                            }
                            setFormData(prev => {
                              const updatedNutrients = { ...prev.nutrients };
                              if (parsedData.nutrients) {
                                Object.entries(parsedData.nutrients).forEach(([key, value]) => {
                                  if (value !== undefined && value !== null) {
                                    updatedNutrients[key] = String(value);
                                  }
                                });
                              }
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
                                shelfLifeDuration: parsedData.shelfLifeDuration || prev.shelfLifeDuration,
                                shelfLifeUnit: parsedData.shelfLifeUnit || prev.shelfLifeUnit || 'days',
                                containsAllergens: parsedData.containsAllergens || prev.containsAllergens,
                                mayContainAllergens: parsedData.mayContainAllergens || prev.mayContainAllergens,
                                physicalChemicalProps: parsedData.physicalChemicalProps || prev.physicalChemicalProps,
                                microbiologicalLimits: parsedData.microbiologicalLimits || prev.microbiologicalLimits,
                                foodCertifications: parsedData.foodCertifications || prev.foodCertifications,
                                foodDeclarations: parsedData.foodDeclarations || prev.foodDeclarations,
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
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-right">
                        <div className="sm:col-span-2 group">
                          <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">שם הרכיב (עברית)</label>
                          <input
                            required
                            type="text"
                            value={formData.nameHe}
                            onChange={e => setFormData({ ...formData, nameHe: e.target.value })}
                            className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-emerald-500/20 focus:ring-4 focus:ring-emerald-500/5 outline-none transition-all text-lg font-bold text-stone-900 placeholder:text-stone-300 text-right"
                            placeholder="לדוגמה: חזה עוף"
                          />
                        </div>

                        <div className="sm:col-span-2 group">
                          <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">שם הרכיב (אנגלית)</label>
                          <input
                            required
                            type="text"
                            value={formData.nameEn}
                            onChange={e => {
                              const cleanedVal = e.target.value.replace(/[^a-zA-Z0-9\s\-\(\)\,\.\/\&\'\"\_]/g, '');
                              setFormData({ ...formData, nameEn: cleanedVal });
                            }}
                            className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-emerald-500/20 focus:ring-4 focus:ring-emerald-500/5 outline-none transition-all text-lg font-bold text-stone-900 placeholder:text-stone-300 text-right"
                            placeholder="לדוגמה: Chicken Breast (מאפשר אנגלית בלבד)"
                          />
                        </div>

                        <div className="sm:col-span-2 group text-right" dir="rtl">
                          <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1 text-right">שם מקורי (שם מהמאגר/רכיב מקורי)</label>
                          <input
                            type="text"
                            value={formData.originalName || ''}
                            onChange={e => setFormData({ ...formData, originalName: e.target.value })}
                            className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-emerald-500/20 focus:ring-4 focus:ring-emerald-500/5 outline-none transition-all text-lg font-bold text-stone-900 placeholder:text-stone-300 text-right font-sans"
                            placeholder="לדוגמה: Chicken, breast, meat only, raw (ניתן להשאיר ריק)"
                          />
                        </div>

                        <div className="sm:col-span-2 group">
                          <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">תיאור מקצועי (עברית)</label>
                          <textarea
                            value={formData.descriptionHe || ''}
                            onChange={e => setFormData({ ...formData, descriptionHe: e.target.value })}
                            className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-emerald-500/20 focus:ring-4 focus:ring-emerald-500/5 outline-none transition-all font-bold text-stone-800 placeholder:text-stone-300 min-h-[100px] text-right"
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
                            className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-emerald-500/20 focus:ring-4 focus:ring-emerald-500/5 outline-none transition-all font-bold text-stone-800 placeholder:text-stone-300 text-right"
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
                                          ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-500/10'
                                          : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-100 hover:text-stone-800'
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
                          <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">מותג / יצרן (כללי)</label>
                          <input
                            type="text"
                            value={formData.brand}
                            onChange={e => setFormData({ ...formData, brand: e.target.value })}
                            className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-emerald-500/20 focus:ring-4 focus:ring-emerald-500/5 outline-none transition-all font-bold text-stone-800 placeholder:text-stone-300 text-right"
                            placeholder="אופציונלי"
                          />
                        </div>

                        <div className="group font-bold">
                          <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">יצרן / ספק</label>
                          <input
                            type="text"
                            value={formData.manufacturerSupplier}
                            onChange={e => setFormData({ ...formData, manufacturerSupplier: e.target.value })}
                            className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-emerald-500/20 focus:ring-4 focus:ring-emerald-500/5 outline-none transition-all font-bold text-stone-800 placeholder:text-stone-300 text-right"
                            placeholder="שם היצרן או הספק (אופציונלי)"
                          />
                        </div>

                        {/* Country of Origin */}
                        <div className="group font-bold">
                          <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1 flex items-center gap-1.5 text-right">
                            <Globe className="w-3.5 h-3.5 text-stone-400" />
                            ארץ ייצור
                          </label>
                          <input
                            type="text"
                            value={formData.countryOfOrigin || ''}
                            onChange={e => setFormData({ ...formData, countryOfOrigin: e.target.value })}
                            className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-emerald-500/20 focus:ring-4 focus:ring-emerald-500/5 outline-none transition-all font-bold text-stone-800 placeholder:text-stone-300 text-right"
                            placeholder="לדוגמה: ישראל, גרמניה (אופציונלי)"
                          />
                        </div>

                        <div className="group font-bold">
                          <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">שם חומר גלם אצל היצרן</label>
                          <input
                            type="text"
                            value={formData.manufacturerRawMaterialName}
                            onChange={e => setFormData({ ...formData, manufacturerRawMaterialName: e.target.value })}
                            className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-emerald-500/20 focus:ring-4 focus:ring-emerald-500/5 outline-none transition-all font-bold text-stone-800 placeholder:text-stone-300 text-right"
                            placeholder="שם חומר הגלם אצל היצרן (אופציונלי)"
                          />
                        </div>

                        <div className="group font-bold">
                          <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">מק"ט אצל היצרן</label>
                          <input
                            type="text"
                            value={formData.manufacturerSku}
                            onChange={e => setFormData({ ...formData, manufacturerSku: e.target.value })}
                            className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-emerald-500/20 focus:ring-4 focus:ring-emerald-500/5 outline-none transition-all font-bold text-stone-800 placeholder:text-stone-300 font-mono text-right"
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

                        {/* Physical Chemical Props */}
                        <div className="md:col-span-2">
                          <StringListInput
                            label="מדדים פיזיקליים וכימיים"
                            placeholder="הזן מדד (לדוגמה: pH 4.5, לחות עד 15%) ולחץ +"
                            values={formData.physicalChemicalProps || []}
                            onChange={newVals => setFormData({ ...formData, physicalChemicalProps: newVals })}
                            icon={Activity}
                          />
                        </div>

                        {/* Microbiological Limits */}
                        <div className="md:col-span-2">
                          <StringListInput
                            label="מגבלות מיקרוביולוגיות"
                            placeholder="הזן מגבלה (לדוגמה: סלמונלה - שלילי) ולחץ +"
                            values={formData.microbiologicalLimits || []}
                            onChange={newVals => setFormData({ ...formData, microbiologicalLimits: newVals })}
                            icon={ShieldAlert}
                          />
                        </div>

                        {/* Certifications */}
                        <div className="md:col-span-2">
                          <StringListInput
                            label="הסמכות (Certifications)"
                            placeholder="הזן הסמכה (לדוגמה: ISO 22000, HACCP, GMP) ולחץ +"
                            values={formData.foodCertifications || []}
                            onChange={newVals => setFormData({ ...formData, foodCertifications: newVals })}
                            icon={Award}
                          />
                        </div>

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
                      <div className="flex items-center gap-2 mb-4 animate-none">
                        <div className="w-1.5 h-6 bg-red-500 rounded-full" />
                        <h3 className="text-lg font-black text-stone-900">מידע על אלרגנים</h3>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 bg-stone-50 p-6 rounded-[2rem] border border-stone-100">
                        {/* Contains */}
                        <div className="space-y-4">
                          <div className="flex items-center gap-2 px-1">
                            <AlertTriangle className="w-4 h-4 text-red-600" />
                            <h4 className="text-sm font-black text-stone-700 uppercase tracking-widest">מכיל</h4>
                          </div>
                          <div style={{ direction: 'ltr' }} className="max-h-[300px] overflow-y-auto pl-2 pr-1">
                            <div style={{ direction: 'rtl' }} className="grid grid-cols-1 gap-2">
                              {(() => {
                                const seenIds = new Set();
                                return expandedAllergens.filter(a => {
                                  if (!a.id || seenIds.has(a.id)) return false;
                                  seenIds.add(a.id);
                                  return true;
                                });
                              })().map((allergen, index) => (
                                <label 
                                  key={`contains-${allergen.id || index}`}
                                  className={`flex items-center gap-3 p-3 rounded-xl border-2 transition-all cursor-pointer ${
                                    formData.containsAllergens.includes(allergen.id!)
                                      ? 'bg-red-50 border-red-200'
                                      : 'bg-white border-transparent hover:border-stone-200'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={formData.containsAllergens.includes(allergen.id!)}
                                    onChange={() => {
                                      const nextContains = [...formData.containsAllergens];
                                      let nextMayContain = [...formData.mayContainAllergens];
                                      
                                      if (nextContains.includes(allergen.id!)) {
                                        nextContains.splice(nextContains.indexOf(allergen.id!), 1);
                                      } else {
                                        nextContains.push(allergen.id!);
                                        // Remove from May Contain if it exists there
                                        nextMayContain = nextMayContain.filter(id => id !== allergen.id);
                                      }
                                      
                                      setFormData(prev => ({ 
                                        ...prev, 
                                        containsAllergens: nextContains,
                                        mayContainAllergens: nextMayContain 
                                      }));
                                    }}
                                    className="w-5 h-5 rounded border-stone-300 text-red-600 focus:ring-red-500"
                                  />
                                  <div className="flex flex-col">
                                    <span className="text-sm font-bold text-stone-900 leading-none">{allergen.name_he}</span>
                                    <span className="text-[10px] text-stone-400 font-bold uppercase mt-1">{allergen.name_en}</span>
                                    {allergen.id && allergen.id.startsWith('custom-allergen-') && (
                                      <span className="text-[8px] bg-red-100 text-red-800 font-black px-1.5 py-0.5 rounded-md mt-1 w-max">אלרגן מותאם</span>
                                    )}
                                  </div>
                                </label>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* May Contain */}
                        <div className="space-y-4">
                          <div className="flex items-center gap-2 px-1">
                            <AlertCircle className="w-4 h-4 text-amber-600" />
                            <h4 className="text-sm font-black text-stone-700 uppercase tracking-widest">עלול להכיל</h4>
                          </div>
                          <div style={{ direction: 'ltr' }} className="max-h-[300px] overflow-y-auto pl-2 pr-1">
                            <div style={{ direction: 'rtl' }} className="grid grid-cols-1 gap-2">
                              {(() => {
                                const seenIds = new Set();
                                return expandedAllergens.filter(a => {
                                  if (!a.id || seenIds.has(a.id)) return false;
                                  seenIds.add(a.id);
                                  return true;
                                });
                              })().map((allergen, index) => (
                                <label 
                                  key={`may-${allergen.id || index}`}
                                  className={`flex items-center gap-3 p-3 rounded-xl border-2 transition-all cursor-pointer ${
                                    formData.mayContainAllergens.includes(allergen.id!)
                                      ? 'bg-amber-50 border-amber-200'
                                      : 'bg-white border-transparent hover:border-stone-200'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={formData.mayContainAllergens.includes(allergen.id!)}
                                    onChange={() => {
                                      const nextMayContain = [...formData.mayContainAllergens];
                                      let nextContains = [...formData.containsAllergens];
                                      
                                      if (nextMayContain.includes(allergen.id!)) {
                                        nextMayContain.splice(nextMayContain.indexOf(allergen.id!), 1);
                                      } else {
                                        if (nextContains.includes(allergen.id!)) {
                                          alert(`האלרגן "${allergen.name_he}" כבר קיים ברשימת מכיל, לכן לא ניתן לסמן אותו גם בעלול להכיל.`);
                                          return;
                                        }
                                        nextMayContain.push(allergen.id!);
                                        // Remove from Contains if it exists there
                                        nextContains = nextContains.filter(id => id !== allergen.id);
                                      }
                                      
                                      setFormData(prev => ({ 
                                        ...prev, 
                                        containsAllergens: nextContains,
                                        mayContainAllergens: nextMayContain 
                                      }));
                                    }}
                                    className="w-5 h-5 rounded border-stone-300 text-amber-600 focus:ring-amber-500"
                                  />
                                  <div className="flex flex-col">
                                    <span className="text-sm font-bold text-stone-900 leading-none">{allergen.name_he}</span>
                                    <span className="text-[10px] text-stone-400 font-bold uppercase mt-1">{allergen.name_en}</span>
                                    {allergen.id && allergen.id.startsWith('custom-allergen-') && (
                                      <span className="text-[8px] bg-amber-100 text-amber-800 font-black px-1.5 py-0.5 rounded-md mt-1 w-max">אלרגן מותאם</span>
                                    )}
                                  </div>
                                </label>
                              ))}
                            </div>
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

                    {/* Nutrient Section */}
                    <div className="space-y-6">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                          <div className="w-1.5 h-6 bg-blue-500 rounded-full" />
                          <h3 className="text-lg font-black text-stone-900">ערכים תזונתיים שחובה לסמן (ל-100 גרם)</h3>
                        </div>
                        {formData.calculateNutrientsFromSubIngredients ? (
                          <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest bg-emerald-50 px-3 py-1 rounded-full flex items-center gap-1">
                            <Calculator className="w-3 h-3" />
                            מחושב אוטומטית מתתי-רכיבים
                          </span>
                        ) : (
                          <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest bg-stone-100 px-3 py-1 rounded-full">
                            ערכי חובה לפי התקן הישראלי
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
                        {ISRAELI_MANDATORY_NUTRIENTS.map(nutrient => (
                          <div key={nutrient.id} className="group">
                            <label className="block text-[10px] font-black text-stone-400 uppercase tracking-widest mb-2 px-1 truncate">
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
                              <span className="absolute left-3 bottom-1 text-[8px] font-black text-stone-300 uppercase">{nutrient.unitHe}</span>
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
                            .map(([id, value]) => {
                              const predefined = ISRAELI_OPTIONAL_LIST.find(on => on.id === id);
                              const custom = customNutrientMetadata[id];
                              const label = predefined?.labelHe || custom?.labelHe || id;
                              const unit = predefined?.unitHe || custom?.unitHe || '';
                              return (
                                <div key={id} className="relative group p-4 bg-amber-50/30 rounded-2xl border border-amber-500/10">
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
                                    <span className="absolute left-3 bottom-1 text-[8px] font-black text-stone-300 uppercase">{unit}</span>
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
                          className="px-6 py-3 bg-stone-150 hover:bg-stone-200 text-stone-700 font-bold text-xs rounded-xl transition-all flex items-center gap-2 cursor-pointer border border-stone-200"
                        >
                          <Plus className="w-4 h-4" />
                          הוסף ערך תזונתי נוסף
                        </button>
                      ) : (
                        <div className="p-6 bg-stone-50 rounded-2xl border-2 border-stone-200/50 space-y-4 animate-in fade-in duration-200/50">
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
                                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl transition-all cursor-pointer uppercase tracking-widest"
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
                                  className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs rounded-xl transition-all cursor-pointer uppercase tracking-widest"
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
                              .map(f => ({ food: f, evalResult: evaluateSearchMatch(subIngredientSearch, [f.nameHe, f.nameEn, f.category]) }))
                              .filter(item => item.evalResult.matched)
                              .sort((a, b) => b.evalResult.score - a.evalResult.score)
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
                          <div key={`form-sub-${idx}-${sub.id || sub.foodId || 'new'}`} className="flex items-center gap-4 p-4 bg-stone-50 rounded-2xl border border-stone-100">
                            <div className="flex-1">
                              <p className="font-bold text-stone-900">{sub.nameHe}</p>
                              <p className="text-[10px] text-stone-400">תת-רכיב</p>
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
                                className="p-2 text-stone-400 hover:text-red-500 transition-colors"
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
                      className="px-8 py-4 text-stone-500 font-black hover:bg-stone-100 rounded-[1.25rem] transition-all text-sm uppercase tracking-widest"
                    >
                      ביטול
                    </button>
                    <button
                      type="submit"
                      disabled={isSavingFood}
                      className="px-12 py-4 bg-emerald-600 disabled:opacity-50 text-white font-black rounded-[1.25rem] hover:bg-emerald-700 transition-all shadow-xl shadow-emerald-200 flex items-center gap-3 text-sm uppercase tracking-widest"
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
                          {editingFood?.descriptionHe && (
                            <p className="text-stone-600 font-medium mt-4 leading-relaxed bg-stone-50 p-4 rounded-2xl border border-stone-100">
                              {editingFood.descriptionHe}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <span className="px-4 py-2 bg-emerald-50 text-emerald-700 rounded-xl text-xs font-black uppercase tracking-widest border border-emerald-100">
                            {getCategoryHebrew(editingFood?.category)}
                          </span>
                          {editingFood?.brand && (
                            <span className="px-4 py-2 bg-blue-50 text-blue-700 rounded-xl text-xs font-black uppercase tracking-widest border border-blue-100">
                              {editingFood.brand}
                            </span>
                          )}
                          {editingFood?.countryOfOrigin && (
                            <span className="px-4 py-2 bg-orange-50 text-orange-700 rounded-xl text-xs font-black uppercase tracking-widest border border-orange-100 flex items-center gap-1.5">
                              <Globe className="w-3.5 h-3.5 text-orange-500" />
                              ארץ ייצור: {editingFood.countryOfOrigin}
                            </span>
                          )}
                          {(editingFood?.sourceRecordId || editingFood?.id) && (
                            <span className={`px-4 py-2 ${
                              editingFood.dataType === 'recipe' || editingFood.dataType === 'Composite' || editingFood.source === 'recipe'
                                ? 'bg-amber-50 text-amber-600 border-amber-100' 
                                : editingFood.source === 'USER'
                                  ? 'bg-purple-50 text-purple-600 border-purple-100'
                                  : 'bg-stone-100 text-stone-600 border-stone-200'
                            } rounded-xl text-xs font-mono font-bold border`}>
                              {editingFood.dataType === 'recipe' || editingFood.dataType === 'Composite' || editingFood.source === 'recipe'
                                ? 'RECIPE ID' 
                                : editingFood.source === 'USER'
                                  ? 'MY ID'
                                  : (editingFood.source === 'ISR' ? 'ISR ID' : 'USDA ID')}: {editingFood.sourceRecordId || editingFood.id}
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
                                    {editingFood.containsAllergens.map(id => (
                                      <span key={`view-contains-${id}`} className="px-2.5 py-1 bg-red-50 text-red-700 border border-red-150/60 rounded-lg text-xs font-black whitespace-nowrap">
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
                                    {editingFood.mayContainAllergens.map(id => (
                                      <span key={`view-may-${id}`} className="px-2.5 py-1 bg-amber-50 text-amber-700 border border-amber-150/60 rounded-lg text-xs font-black whitespace-nowrap">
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

                        {/* Extended characteristics and quality parameters display block */}
                        {((editingFood?.shelfLifeDuration !== undefined && editingFood?.shelfLifeDuration !== null && String(editingFood.shelfLifeDuration) !== '') ||
                          (editingFood?.physicalChemicalProps && editingFood.physicalChemicalProps.length > 0) ||
                          (editingFood?.microbiologicalLimits && editingFood.microbiologicalLimits.length > 0) ||
                          (editingFood?.foodCertifications && editingFood.foodCertifications.length > 0) ||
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

                              {editingFood?.physicalChemicalProps && editingFood.physicalChemicalProps.length > 0 && (
                                <div className="py-1 border-b border-stone-200/40 space-y-1.5">
                                  <span className="font-bold text-stone-400 flex items-center gap-1">
                                    <Activity className="w-3.5 h-3.5" />
                                    מדדים פיזיקליים וכימיים
                                  </span>
                                  <div className="flex flex-wrap gap-1">
                                    {editingFood.physicalChemicalProps.map((val, idx) => (
                                      <span key={idx} className="px-2 py-1 bg-white border border-stone-150 rounded-lg font-bold text-stone-700">
                                        {val}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {editingFood?.microbiologicalLimits && editingFood.microbiologicalLimits.length > 0 && (
                                <div className="py-1 border-b border-stone-200/40 space-y-1.5">
                                  <span className="font-bold text-stone-400 flex items-center gap-1">
                                    <ShieldAlert className="w-3.5 h-3.5" />
                                    מגבלות מיקרוביולוגיות
                                  </span>
                                  <div className="flex flex-wrap gap-1">
                                    {editingFood.microbiologicalLimits.map((val, idx) => (
                                      <span key={idx} className="px-2 py-1 bg-white border border-stone-150 rounded-lg font-bold text-stone-700">
                                        {val}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {editingFood?.foodCertifications && editingFood.foodCertifications.length > 0 && (
                                <div className="py-1 border-b border-stone-200/40 space-y-1.5">
                                  <span className="font-bold text-stone-400 flex items-center gap-1">
                                    <Award className="w-3.5 h-3.5" />
                                    הסמכות
                                  </span>
                                  <div className="flex flex-wrap gap-1">
                                    {editingFood.foodCertifications.map((val, idx) => (
                                      <span key={idx} className="px-2 py-1 bg-emerald-50 border border-emerald-150/50 rounded-lg font-black text-emerald-800">
                                        {val}
                                      </span>
                                    ))}
                                  </div>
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
                                      <span key={idx} className="px-2 py-1 bg-blue-50 border border-blue-150/50 rounded-lg font-black text-blue-800">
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
                          <div className="grid grid-cols-2 gap-6">
                            {MANDATORY_NUTRIENTS.map(nutrient => (
                              <div key={nutrient.id} className="bg-white/10 p-4 rounded-2xl border border-white/10 backdrop-blur-sm">
                                <p className="text-[10px] text-emerald-200/60 uppercase font-black tracking-widest mb-1">{nutrient.labelHe}</p>
                                <p className="text-2xl font-black text-white">
                                  {editingFood?.nutrientsSummary?.[nutrient.id] || 0}
                                  <span className="text-[10px] font-bold text-emerald-200/40 mr-2">{nutrient.unitHe}</span>
                                </p>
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
                            <p className="text-[9px] text-amber-800 leading-relaxed font-medium">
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
                              <div key={nutrient.code} className="p-4 bg-stone-50 rounded-2xl border border-stone-100 hover:bg-white hover:shadow-md transition-all">
                                <p className="text-[10px] text-stone-405 uppercase font-black tracking-widest mb-1 truncate">{nutrient.name_he || nutrient.name_en || nutrient.code}</p>
                                <p className="text-lg font-black text-stone-900">
                                  {nutrient.value || 0}
                                  <span className="text-[10px] font-bold text-stone-400 mr-2">{nutrient.unit_he}</span>
                                </p>
                              </div>
                            ))
                        ) : (
                          ALL_NUTRIENTS.filter(n => (editingFood?.nutrientsSummary?.[n.id] || 0) > 0 || n.id === 'water_g').map(nutrient => (
                            <div key={nutrient.id} className="p-4 bg-stone-50 rounded-2xl border border-stone-100 hover:bg-white hover:shadow-md transition-all">
                              <p className="text-[10px] text-stone-400 uppercase font-black tracking-widest mb-1">{nutrient.labelHe}</p>
                              <p className="text-lg font-black text-stone-900">
                                {editingFood?.nutrientsSummary?.[nutrient.id] || 0}
                                <span className="text-[10px] font-bold text-stone-400 mr-2">{nutrient.unitHe}</span>
                              </p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="p-8 bg-stone-50 border-t border-stone-100 flex justify-end gap-4 shrink-0">
                    <button
                      onClick={closeModal}
                      className="px-8 py-4 text-stone-500 font-black hover:bg-stone-100 rounded-[1.25rem] transition-all text-sm uppercase tracking-widest"
                    >
                      סגור
                    </button>
                    {hasPermission('foods', 'write') && (isAdmin || !editingFood || editingFood.userId === user?.uid) && (
                      <button
                        onClick={() => setIsEditMode(true)}
                        className="px-12 py-4 bg-stone-900 text-white font-black rounded-[1.25rem] hover:bg-stone-800 transition-all shadow-xl shadow-stone-200 flex items-center gap-3 text-sm uppercase tracking-widest"
                      >
                        <Edit2 className="w-5 h-5" />
                        ערוך רכיב
                      </button>
                    )}
                  </div>
                </div>
              )}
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
                
                <button
                  type="button"
                  onClick={() => {
                    setShowFoodExitConfirm(false);
                    closeModal();
                  }}
                  className="w-full py-3.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-extrabold rounded-xl text-sm transition-all border border-rose-100 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>צא ללא שמירה</span>
                </button>
                
                <button
                  type="button"
                  onClick={() => setShowFoodExitConfirm(false)}
                  className="w-full py-3.5 bg-stone-100 hover:bg-stone-200 text-stone-600 font-extrabold rounded-xl text-sm transition-all flex items-center justify-center gap-1 cursor-pointer"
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
          <div className="fixed inset-0 z-[110] bg-stone-900/40 backdrop-blur-sm overflow-hidden flex items-center justify-center p-4" dir="rtl">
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
            onAddNewIngredient={(name) => openModal(undefined, name)}
            onViewFood={(food) => openModal(food)}
            onFocus={() => focusRecipeEditor(editor.id)}
            systemUsers={users}
            newlyCreatedIngredient={newlyCreatedFoodForRecipe}
            onClearNewlyCreatedIngredient={() => setNewlyCreatedFoodForRecipe(null)}
            cookingFactors={cookingFactors}
            allergens={allergens}
            allergenKeywords={allergenKeywords}
            declarations={declarations}
            readOnly={!hasPermission('recipes', 'write')}
            isAdmin={isAdmin}
            zIndex={150 + index * 10}
            minimizedOffset={index * 40}
            onAiAnalysisRun={handleAiAnalysisRun}
          />
        ))}

        {/* Toast Notification */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className={`fixed top-20 left-6 z-[100] px-5 py-3 rounded-2xl shadow-lg flex items-center gap-3 border ${
                toast.type === 'success' ? 'bg-emerald-600 text-white border-emerald-500' : 'bg-red-600 text-white border-red-500'
              }`}
            >
              {toast.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
              <span className="font-bold">{toast.message}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </AnimatePresence>
    </>
  );
}


