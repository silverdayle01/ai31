import { ALL_NUTRIENTS, translateNutrientId } from '../constants/nutrients';
import { normalizeCategory } from '../constants/categories';
import { USDA_NUTRIENT_MAP, ISR_CSV_NUTRIENT_MAP } from '../services/usda/nutrient-mapping';
import { generateHebrewAliases } from './alias-generator';

export interface ParsedXmlFoodItem {
  id: string;
  source: string;
  sourceRecordId: string | number;
  catalogItemCode?: string | number;
  catalog_item_code?: string | number;
  nameHe: string;
  nameEn: string;
  description: string;
  descriptionHe: string;
  category: string;
  baseUnit: string;
  ingredientsText: string;
  brand: string;
  barcode: string;
  aliases: { he: string[] };
  nutrients: Array<{
    food_id: string;
    code: string;
    name_en: string;
    name_he: string;
    nameEn?: string;
    nameHe?: string;
    value: number;
    unit_en: string;
    unit_he: string;
    unitEn?: string;
    unitHe?: string;
    basis: string;
  }>;
  nutrients_summary: Record<string, {
    value: number;
    unit_en: string;
    unit_he: string;
    name_en: string;
    name_he: string;
    unitEn?: string;
    unitHe?: string;
    nameEn?: string;
    nameHe?: string;
  }>;
  nutrientsSummary: Record<string, number>;
}

const normalizeXmlKey = (key: string): string => {
  return key
    .trim()
    .toLowerCase()
    .replace(/^.*:/, '') // remove XML namespace prefix if any
    .replace(/[\s_\-()"'״׳/\\]+/g, '');
};

const XML_NUTRIENT_KEY_MAP: Record<string, string> = {
  // Energy
  energy: 'energy_kcal',
  energykcal: 'energy_kcal',
  calories: 'energy_kcal',
  calorie: 'energy_kcal',
  kcal: 'energy_kcal',
  foodenergy: 'energy_kcal',
  energi: 'energy_kcal',
  cal: 'energy_kcal',
  אנרגיה: 'energy_kcal',
  קלוריות: 'energy_kcal',
  אנרגיהבקלוריות: 'energy_kcal',
  ערךקלורי: 'energy_kcal',
  אנרגיהקקל: 'energy_kcal',

  // Protein
  protein: 'protein_g',
  proteins: 'protein_g',
  proteing: 'protein_g',
  prot: 'protein_g',
  procnt: 'protein_g',
  חלבון: 'protein_g',
  חלבונים: 'protein_g',
  סךחלבונים: 'protein_g',
  חלבוניםגרם: 'protein_g',

  // Carbs
  carbs: 'carbs_g',
  carbsg: 'carbs_g',
  carb: 'carbs_g',
  carbohydrate: 'carbs_g',
  carbohydrates: 'carbs_g',
  totalcarbohydrate: 'carbs_g',
  totalcarbohydrates: 'carbs_g',
  chocdf: 'carbs_g',
  cho: 'carbs_g',
  פחמימות: 'carbs_g',
  סךהפחמימות: 'carbs_g',
  סךפחמימות: 'carbs_g',
  פחמימותגרם: 'carbs_g',

  // Sugars
  sugars: 'sugars_g',
  sugar: 'sugars_g',
  sugarsg: 'sugars_g',
  totalsugars: 'sugars_g',
  סוכרים: 'sugars_g',
  סוכר: 'sugars_g',
  סךהכלסוכרים: 'sugars_g',
  מתוכםסוכרים: 'sugars_g',
  סוכריםגרם: 'sugars_g',

  // Sugar teaspoons
  sugarteaspoons: 'sugar_teaspoons',
  teaspoonsofsugar: 'sugar_teaspoons',
  כפיותסוכר: 'sugar_teaspoons',

  // Fat
  fat: 'fat_g',
  fats: 'fat_g',
  fatg: 'fat_g',
  totalfat: 'fat_g',
  lipids: 'fat_g',
  lipid: 'fat_g',
  totalfats: 'fat_g',
  שומן: 'fat_g',
  שומנים: 'fat_g',
  סךהשומנים: 'fat_g',
  סךשומנים: 'fat_g',
  שומניםגרם: 'fat_g',

  // Saturated fat
  saturatedfat: 'saturated_fat_g',
  saturatedfatg: 'saturated_fat_g',
  satfat: 'saturated_fat_g',
  fasat: 'saturated_fat_g',
  saturatedfattyacids: 'saturated_fat_g',
  שומןרווי: 'saturated_fat_g',
  חומצותשומןרוויות: 'saturated_fat_g',
  שומןרוויגרם: 'saturated_fat_g',

  // Trans fat
  transfat: 'trans_fat_g',
  transfatg: 'trans_fat_g',
  transfattyacids: 'trans_fat_g',
  fatrans: 'trans_fat_g',
  שומןטראנס: 'trans_fat_g',
  חומצותשומןטראנס: 'trans_fat_g',
  טראנס: 'trans_fat_g',

  // Cholesterol
  cholesterol: 'cholesterol_mg',
  cholesterolmg: 'cholesterol_mg',
  chol: 'cholesterol_mg',
  cholestrl: 'cholesterol_mg',
  כולסטרול: 'cholesterol_mg',
  כולסטרולמג: 'cholesterol_mg',

  // Sodium
  sodium: 'sodium_mg',
  sodiummg: 'sodium_mg',
  na: 'sodium_mg',
  נתרן: 'sodium_mg',
  נתרןמג: 'sodium_mg',
  נתרןמיליגרם: 'sodium_mg',

  // Fiber
  fiber: 'fiber_g',
  fiberg: 'fiber_g',
  dietaryfiber: 'fiber_g',
  totaldietaryfiber: 'fiber_g',
  fibtg: 'fiber_g',
  סיבים: 'fiber_g',
  סיביםתזונתיים: 'fiber_g',
  סיביםתזונתייםגרם: 'fiber_g',

  // Water / Moisture
  water: 'water_g',
  waterg: 'water_g',
  moisture: 'water_g',
  מים: 'water_g',
  לחות: 'water_g',
  רטיבות: 'water_g',

  // Minerals
  calcium: 'calcium_mg',
  calciummg: 'calcium_mg',
  ca: 'calcium_mg',
  סידן: 'calcium_mg',

  iron: 'iron_mg',
  ironmg: 'iron_mg',
  fe: 'iron_mg',
  ברזל: 'iron_mg',

  magnesium: 'magnesium_mg',
  magnesiummg: 'magnesium_mg',
  מגנזיום: 'magnesium_mg',

  phosphorus: 'phosphorus_mg',
  phosphorusmg: 'phosphorus_mg',
  זרחן: 'phosphorus_mg',

  potassium: 'potassium_mg',
  potassiummg: 'potassium_mg',
  אשלגן: 'potassium_mg',

  zinc: 'zinc_mg',
  zincmg: 'zinc_mg',
  zn: 'zinc_mg',
  אבץ: 'zinc_mg',

  // Polyols & Starches
  sugaralcohols: 'sugar_alcohols_g',
  sugaralcoholsg: 'sugar_alcohols_g',
  polyols: 'sugar_alcohols_g',
  רבכהליים: 'sugar_alcohols_g',
  פוליאולים: 'sugar_alcohols_g',

  starches: 'starches_g',
  starchesg: 'starches_g',
  starch: 'starches_g',
  עמילן: 'starches_g',
  עמילנים: 'starches_g',

  // Vitamins
  vitamina: 'vitamin_a_mcg',
  vitaminamcg: 'vitamin_a_mcg',
  vitaminare: 'vitamin_a_mcg',
  ויטמיןa: 'vitamin_a_mcg',

  vitaminc: 'vitamin_c_mg',
  vitamincmg: 'vitamin_c_mg',
  ascorbicacid: 'vitamin_c_mg',
  ויטמיןc: 'vitamin_c_mg',

  vitamind: 'vitamin_d_mcg',
  vitamindmcg: 'vitamin_d_mcg',
  ויטמיןd: 'vitamin_d_mcg',

  vitamine: 'vitamin_e_mg',
  vitaminemg: 'vitamin_e_mg',
  ויטמיןe: 'vitamin_e_mg',

  vitamink: 'vitamin_k_mcg',
  vitaminkmcg: 'vitamin_k_mcg',
  ויטמיןk: 'vitamin_k_mcg',

  vitaminb1: 'vitamin_b1_mg',
  vitaminb1mg: 'vitamin_b1_mg',
  thiamin: 'vitamin_b1_mg',
  thiamine: 'vitamin_b1_mg',
  תיאמין: 'vitamin_b1_mg',
  ויטמיןb1: 'vitamin_b1_mg',

  vitaminb2: 'vitamin_b2_mg',
  vitaminb2mg: 'vitamin_b2_mg',
  riboflavin: 'vitamin_b2_mg',
  ריבופלאבין: 'vitamin_b2_mg',
  ויטמיןb2: 'vitamin_b2_mg',

  vitaminb3: 'vitamin_b3_mg',
  vitaminb3mg: 'vitamin_b3_mg',
  niacin: 'vitamin_b3_mg',
  ניאצין: 'vitamin_b3_mg',
  ויטמיןb3: 'vitamin_b3_mg',

  vitaminb6: 'vitamin_b6_mg',
  vitaminb6mg: 'vitamin_b6_mg',
  ויטמיןb6: 'vitamin_b6_mg',

  vitaminb9: 'vitamin_b9_mcg',
  vitaminb9mcg: 'vitamin_b9_mcg',
  folate: 'vitamin_b9_mcg',
  פולאט: 'vitamin_b9_mcg',
  ויטמיןb9: 'vitamin_b9_mcg',

  folicacid: 'folic_acid_mcg',
  folicacidmcg: 'folic_acid_mcg',
  חומצהפולית: 'folic_acid_mcg',

  vitaminb12: 'vitamin_b12_mcg',
  vitaminb12mcg: 'vitamin_b12_mcg',
  cobalamin: 'vitamin_b12_mcg',
  ויטמיןb12: 'vitamin_b12_mcg',

  // Vitamin B5
  vitaminb5: 'vitamin_b5_mg',
  vitaminb5mg: 'vitamin_b5_mg',
  pantothenicacid: 'vitamin_b5_mg',
  חומצהפנטותנית: 'vitamin_b5_mg',
  חומצהפנטוטנית: 'vitamin_b5_mg',
  ויטמיןb5: 'vitamin_b5_mg',

  // Vitamin B7
  vitaminb7: 'vitamin_b7_mcg',
  vitaminb7mcg: 'vitamin_b7_mcg',
  biotin: 'vitamin_b7_mcg',
  ביוטין: 'vitamin_b7_mcg',
  ויטמיןb7: 'vitamin_b7_mcg',

  // Additional Minerals
  copper: 'copper_mg',
  coppermg: 'copper_mg',
  cu: 'copper_mg',
  נחושת: 'copper_mg',
  נחושתמג: 'copper_mg',

  manganese: 'manganese_mg',
  manganesemg: 'manganese_mg',
  mn: 'manganese_mg',
  מנגן: 'manganese_mg',
  מנגנז: 'manganese_mg',

  selenium: 'selenium_mcg',
  seleniummcg: 'selenium_mcg',
  se: 'selenium_mcg',
  סלניום: 'selenium_mcg',
  סלניוםמקג: 'selenium_mcg',

  iodine: 'iodine_mcg',
  iodinemcg: 'iodine_mcg',
  יוד: 'iodine_mcg',
  יודמקג: 'iodine_mcg',

  // Fats & Fatty Acids
  monounsaturatedfat: 'monounsaturated_fat_g',
  monounsaturatedfatg: 'monounsaturated_fat_g',
  monounsaturated: 'monounsaturated_fat_g',
  שומןחדבלתירווי: 'monounsaturated_fat_g',
  חומצותשומןחדבלתירוויות: 'monounsaturated_fat_g',
  חדבלתירווי: 'monounsaturated_fat_g',

  polyunsaturatedfat: 'polyunsaturated_fat_g',
  polyunsaturatedfatg: 'polyunsaturated_fat_g',
  polyunsaturated: 'polyunsaturated_fat_g',
  שומןרבבלתירווי: 'polyunsaturated_fat_g',
  חומצותשומןרבבלתירוויות: 'polyunsaturated_fat_g',
  רבבלתירווי: 'polyunsaturated_fat_g',

  omega3: 'omega_3_g',
  omega3fattyacids: 'omega_3_g',
  אומגה3: 'omega_3_g',
  חומצותשומןאומגה3: 'omega_3_g',

  omega6: 'omega_6_g',
  omega6fattyacids: 'omega_6_g',
  אומגה6: 'omega_6_g',
  חומצותשומןאומגה6: 'omega_6_g',

  // Choline & Alcohol & Ash
  choline: 'choline_mg',
  cholinemg: 'choline_mg',
  כולין: 'choline_mg',

  alcohol: 'alcohol_g',
  alcoholg: 'alcohol_g',
  אלכוהול: 'alcohol_g',
  כוהל: 'alcohol_g',

  ash: 'ash_g',
  ashg: 'ash_g',
  אפר: 'ash_g',

  // Individual sugars
  sucrose: 'sucrose_g',
  sucroseg: 'sucrose_g',
  סוכרוז: 'sucrose_g',

  glucose: 'glucose_g',
  glucoseg: 'glucose_g',
  dextrose: 'glucose_g',
  גלוקוז: 'glucose_g',
  דקסטרוז: 'glucose_g',

  fructose: 'fructose_g',
  fructoseg: 'fructose_g',
  פרוקטוז: 'fructose_g',

  lactose: 'lactose_g',
  lactoseg: 'lactose_g',
  לקטוז: 'lactose_g',

  maltose: 'maltose_g',
  maltoseg: 'maltose_g',
  מלטוז: 'maltose_g',

  galactose: 'galactose_g',
  galactoseg: 'galactose_g',
  גלקטוז: 'galactose_g',
};

// Also add ISR_CSV_NUTRIENT_MAP and ALL_NUTRIENTS to lookup
Object.entries(ISR_CSV_NUTRIENT_MAP).forEach(([k, v]) => {
  const norm = normalizeXmlKey(k);
  if (!XML_NUTRIENT_KEY_MAP[norm]) {
    XML_NUTRIENT_KEY_MAP[norm] = v;
  }
});

ALL_NUTRIENTS.forEach((n) => {
  XML_NUTRIENT_KEY_MAP[normalizeXmlKey(n.id)] = n.id;
  XML_NUTRIENT_KEY_MAP[normalizeXmlKey(n.label)] = n.id;
  XML_NUTRIENT_KEY_MAP[normalizeXmlKey(n.labelHe)] = n.id;
  XML_NUTRIENT_KEY_MAP[normalizeXmlKey(n.labelEn)] = n.id;
});

export interface ResolvedNutrientDetails {
  code: string;
  nameHe: string;
  nameEn: string;
  unitHe: string;
  unitEn: string;
}

export const NUTRIENT_HEBREW_MAP: Record<string, { labelHe: string; unitHe: string; unitEn: string }> = {
  energy_kcal: { labelHe: 'אנרגיה', unitHe: 'קק"ל', unitEn: 'kcal' },
  energy_kj: { labelHe: 'אנרגיה (קילוג\'אול)', unitHe: 'קילוג\'אול', unitEn: 'kJ' },
  protein_g: { labelHe: 'חלבונים', unitHe: 'גרם', unitEn: 'g' },
  carbs_g: { labelHe: 'סך הפחמימות', unitHe: 'גרם', unitEn: 'g' },
  sugars_g: { labelHe: 'סוכרים', unitHe: 'גרם', unitEn: 'g' },
  fat_g: { labelHe: 'סך השומנים', unitHe: 'גרם', unitEn: 'g' },
  saturated_fat_g: { labelHe: 'חומצות שומן רוויות', unitHe: 'גרם', unitEn: 'g' },
  trans_fat_g: { labelHe: 'חומצות שומן טראנס', unitHe: 'גרם', unitEn: 'g' },
  monounsaturated_fat_g: { labelHe: 'חומצות שומן חד-בלתי רוויות', unitHe: 'גרם', unitEn: 'g' },
  polyunsaturated_fat_g: { labelHe: 'חומצות שומן רב-בלתי רוויות', unitHe: 'גרם', unitEn: 'g' },
  omega_3_g: { labelHe: 'חומצות שומן אומגה 3', unitHe: 'גרם', unitEn: 'g' },
  omega_6_g: { labelHe: 'חומצות שומן אומגה 6', unitHe: 'גרם', unitEn: 'g' },
  cholesterol_mg: { labelHe: 'כולסטרול', unitHe: 'מיליגרם', unitEn: 'mg' },
  sodium_mg: { labelHe: 'נתרן', unitHe: 'מיליגרם', unitEn: 'mg' },
  fiber_g: { labelHe: 'סיבים תזונתיים', unitHe: 'גרם', unitEn: 'g' },
  water_g: { labelHe: 'מים (לחות)', unitHe: 'גרם', unitEn: 'g' },
  ash_g: { labelHe: 'אפר', unitHe: 'גרם', unitEn: 'g' },
  alcohol_g: { labelHe: 'אלכוהול (כוהל)', unitHe: 'גרם', unitEn: 'g' },
  sugar_alcohols_g: { labelHe: 'רב-כהליים (פוליאולים)', unitHe: 'גרם', unitEn: 'g' },
  starches_g: { labelHe: 'עמילנים', unitHe: 'גרם', unitEn: 'g' },
  sugar_teaspoons: { labelHe: 'כפיות סוכר', unitHe: 'כפיות', unitEn: 'teaspoons' },
  calcium_mg: { labelHe: 'סידן', unitHe: 'מיליגרם', unitEn: 'mg' },
  iron_mg: { labelHe: 'ברזל', unitHe: 'מיליגרם', unitEn: 'mg' },
  magnesium_mg: { labelHe: 'מגנזיום', unitHe: 'מיליגרם', unitEn: 'mg' },
  phosphorus_mg: { labelHe: 'זרחן', unitHe: 'מיליגרם', unitEn: 'mg' },
  potassium_mg: { labelHe: 'אשלגן', unitHe: 'מיליגרם', unitEn: 'mg' },
  zinc_mg: { labelHe: 'אבץ', unitHe: 'מיליגרם', unitEn: 'mg' },
  copper_mg: { labelHe: 'נחושת', unitHe: 'מיליגרם', unitEn: 'mg' },
  manganese_mg: { labelHe: 'מנגן', unitHe: 'מיליגרם', unitEn: 'mg' },
  selenium_mcg: { labelHe: 'סלניום', unitHe: 'מיקרוגרם', unitEn: 'mcg' },
  iodine_mcg: { labelHe: 'יוד', unitHe: 'מיקרוגרם', unitEn: 'mcg' },
  vitamin_a_mcg: { labelHe: 'ויטמין A', unitHe: 'מיקרוגרם', unitEn: 'mcg' },
  vitamin_c_mg: { labelHe: 'ויטמין C', unitHe: 'מיליגרם', unitEn: 'mg' },
  vitamin_d_mcg: { labelHe: 'ויטמין D', unitHe: 'מיקרוגרם', unitEn: 'mcg' },
  vitamin_e_mg: { labelHe: 'ויטמין E', unitHe: 'מיליגרם', unitEn: 'mg' },
  vitamin_k_mcg: { labelHe: 'ויטמין K', unitHe: 'מיקרוגרם', unitEn: 'mcg' },
  vitamin_b1_mg: { labelHe: 'ויטמין B1 (תיאמין)', unitHe: 'מיליגרם', unitEn: 'mg' },
  vitamin_b2_mg: { labelHe: 'ויטמין B2 (ריבופלאבין)', unitHe: 'מיליגרם', unitEn: 'mg' },
  vitamin_b3_mg: { labelHe: 'ויטמין B3 (ניאצין)', unitHe: 'מיליגרם', unitEn: 'mg' },
  vitamin_b5_mg: { labelHe: 'ויטמין B5 (חומצה פנטותנית)', unitHe: 'מיליגרם', unitEn: 'mg' },
  vitamin_b6_mg: { labelHe: 'ויטמין B6', unitHe: 'מיליגרם', unitEn: 'mg' },
  vitamin_b7_mcg: { labelHe: 'ויטמין B7 (ביוטין)', unitHe: 'מיקרוגרם', unitEn: 'mcg' },
  vitamin_b9_mcg: { labelHe: 'ויטמין B9 (פולאט)', unitHe: 'מיקרוגרם', unitEn: 'mcg' },
  folic_acid_mcg: { labelHe: 'חומצה פולית', unitHe: 'מיקרוגרם', unitEn: 'mcg' },
  vitamin_b12_mcg: { labelHe: 'ויטמין B12', unitHe: 'מיקרוגרם', unitEn: 'mcg' },
  choline_mg: { labelHe: 'כולין', unitHe: 'מיליגרם', unitEn: 'mg' },
  sucrose_g: { labelHe: 'סוכרוז', unitHe: 'גרם', unitEn: 'g' },
  glucose_g: { labelHe: 'גלוקוז', unitHe: 'גרם', unitEn: 'g' },
  fructose_g: { labelHe: 'פרוקטוז', unitHe: 'גרם', unitEn: 'g' },
  lactose_g: { labelHe: 'לקטוז', unitHe: 'גרם', unitEn: 'g' },
  maltose_g: { labelHe: 'מלטוז', unitHe: 'גרם', unitEn: 'g' },
  galactose_g: { labelHe: 'גלקטוז', unitHe: 'גרם', unitEn: 'g' },
};

const ENGLISH_NUTRIENT_NAME_TO_HEBREW: Record<string, string> = {
  energy: 'אנרגיה',
  calories: 'אנרגיה',
  calorie: 'אנרגיה',
  kcal: 'אנרגיה',
  foodenergy: 'אנרגיה',
  energygross: 'אנרגיה',
  grossenergy: 'אנרגיה',
  protein: 'חלבונים',
  proteins: 'חלבונים',
  fat: 'סך השומנים',
  fats: 'סך השומנים',
  totalfat: 'סך השומנים',
  lipid: 'סך השומנים',
  lipids: 'סך השומנים',
  totallipid: 'סך השומנים',
  saturatedfat: 'חומצות שומן רוויות',
  saturatedfattyacids: 'חומצות שומן רוויות',
  satfat: 'חומצות שומן רוויות',
  transfat: 'חומצות שומן טראנס',
  transfattyacids: 'חומצות שומן טראנס',
  monounsaturatedfat: 'חומצות שומן חד-בלתי רוויות',
  monounsaturatedfattyacids: 'חומצות שומן חד-בלתי רוויות',
  polyunsaturatedfat: 'חומצות שומן רב-בלתי רוויות',
  polyunsaturatedfattyacids: 'חומצות שומן רב-בלתי רוויות',
  omega3: 'חומצות שומן אומגה 3',
  omega6: 'חומצות שומן אומגה 6',
  cholesterol: 'כולסטרול',
  sodium: 'נתרן',
  carbohydrate: 'סך הפחמימות',
  carbohydrates: 'סך הפחמימות',
  totalcarbohydrate: 'סך הפחמימות',
  totalcarbohydrates: 'סך הפחמימות',
  carbs: 'סך הפחמימות',
  fiber: 'סיבים תזונתיים',
  dietaryfiber: 'סיבים תזונתיים',
  totaldietaryfiber: 'סיבים תזונתיים',
  fibre: 'סיבים תזונתיים',
  sugar: 'סוכרים',
  sugars: 'סוכרים',
  totalsugars: 'סוכרים',
  sugaralcohol: 'רב-כהליים (פוליאולים)',
  sugaralcohols: 'רב-כהליים (פוליאולים)',
  polyol: 'רב-כהליים (פוליאולים)',
  polyols: 'רב-כהליים (פוליאולים)',
  starch: 'עמילנים',
  starches: 'עמילנים',
  water: 'מים (לחות)',
  moisture: 'מים (לחות)',
  ash: 'אפר',
  alcohol: 'אלכוהול (כוהל)',
  calcium: 'סידן',
  iron: 'ברזל',
  magnesium: 'מגנזיום',
  phosphorus: 'זרחן',
  potassium: 'אשלגן',
  zinc: 'אבץ',
  copper: 'נחושת',
  manganese: 'מנגן',
  selenium: 'סלניום',
  iodine: 'יוד',
  vitamina: 'ויטמין A',
  vitaminc: 'ויטמין C',
  ascorbicacid: 'ויטמין C',
  vitamind: 'ויטמין D',
  vitamine: 'ויטמין E',
  vitamink: 'ויטמין K',
  vitaminb1: 'ויטמין B1 (תיאמין)',
  thiamin: 'ויטמין B1 (תיאמין)',
  thiamine: 'ויטמין B1 (תיאמין)',
  vitaminb2: 'ויטמין B2 (ריבופלאבין)',
  riboflavin: 'ויטמין B2 (ריבופלאבין)',
  vitaminb3: 'ויטמין B3 (ניאצין)',
  niacin: 'ויטמין B3 (ניאצין)',
  vitaminb5: 'ויטמין B5 (חומצה פנטותנית)',
  pantothenicacid: 'ויטמין B5 (חומצה פנטותנית)',
  vitaminb6: 'ויטמין B6',
  pyridoxine: 'ויטמין B6',
  vitaminb7: 'ויטמין B7 (ביוטין)',
  biotin: 'ויטמין B7 (ביוטין)',
  vitaminb9: 'ויטמין B9 (פולאט)',
  folate: 'ויטמין B9 (פולאט)',
  folicacid: 'חומצה פולית',
  vitaminb12: 'ויטמין B12',
  cobalamin: 'ויטמין B12',
  choline: 'כולין',
  sucrose: 'סוכרוז',
  glucose: 'גלוקוז',
  dextrose: 'גלוקוז',
  fructose: 'פרוקטוז',
  lactose: 'לקטוז',
  maltose: 'מלטוז',
  galactose: 'גלקטוז',
};

export function normalizeNutrientUnit(rawUnit?: string): { unitHe: string; unitEn: string } {
  if (!rawUnit) return { unitHe: '', unitEn: '' };
  const u = rawUnit.trim().toLowerCase().replace(/[\s._\-()]+/g, '');

  // Energy: cal / kcal / calories / קק"ל
  if (u === 'cal' || u === 'kcal' || u === 'calorie' || u === 'calories' || u === 'קקל' || u === 'קקל') {
    return { unitHe: 'קק"ל', unitEn: 'kcal' };
  }
  // Energy: kJ / kilojoule
  if (u === 'kj' || u === 'kilojoule' || u === 'kilojoules' || u === 'קילוגאול' || u === 'קילוג\'אול') {
    return { unitHe: 'קילוג\'אול', unitEn: 'kJ' };
  }
  // Grams
  if (u === 'g' || u === 'gr' || u === 'gram' || u === 'grams' || u === 'gm' || u === 'גרם') {
    return { unitHe: 'גרם', unitEn: 'g' };
  }
  // Milligrams
  if (u === 'mg' || u === 'mgr' || u === 'milligram' || u === 'milligrams' || u === 'מג' || u === 'מ"ג' || u === 'מ״ג' || u === 'מיליגרם') {
    return { unitHe: 'מיליגרם', unitEn: 'mg' };
  }
  // Micrograms
  if (u === 'mcg' || u === 'ug' || u === 'µg' || u === 'microgram' || u === 'micrograms' || u === 'מקג' || u === 'מק"ג' || u === 'מק״ג' || u === 'מיקרוגרם') {
    return { unitHe: 'מיקרוגרם', unitEn: 'mcg' };
  }
  // IU / International Units
  if (u === 'iu' || u === 'ui' || u === 'internationalunit' || u === 'יבל' || u === 'יב"ל' || u === 'יב״ל') {
    return { unitHe: 'יב"ל', unitEn: 'IU' };
  }
  // Teaspoons
  if (u.includes('teaspoon') || u === 'כפית' || u === 'כפיות') {
    return { unitHe: 'כפיות', unitEn: 'teaspoons' };
  }
  // Percent
  if (u === '%' || u === 'percent' || u === 'אחוז' || u === 'אחוזים') {
    return { unitHe: '%', unitEn: '%' };
  }

  // If already Hebrew, keep it as unitHe
  if (/[\u0590-\u05FF]/.test(rawUnit)) {
    return { unitHe: rawUnit.trim(), unitEn: rawUnit.trim() };
  }

  return { unitHe: rawUnit.trim(), unitEn: rawUnit.trim() };
}

function resolveNutrientCode(rawKey: string | number): string | null {
  if (typeof rawKey === 'number' || /^\d+$/.test(String(rawKey).trim())) {
    const numId = Number(rawKey);
    if (USDA_NUTRIENT_MAP[numId]) return USDA_NUTRIENT_MAP[numId];
  }
  const norm = normalizeXmlKey(String(rawKey));
  if (!norm) return null;
  if (XML_NUTRIENT_KEY_MAP[norm]) {
    return XML_NUTRIENT_KEY_MAP[norm];
  }

  // Substring / pattern fallback for common XML tag variations
  if (norm === 'energy' || norm.startsWith('energy') || norm.includes('energykcal') || norm === 'foodenergy' || norm.includes('calories') || norm.includes('calorie') || norm.includes('אנרגיה') || norm.includes('קלוריות') || norm.includes('ערךקלורי')) return 'energy_kcal';
  if (norm.includes('energykj') || norm === 'kj' || norm.includes('קילוגאול')) return 'energy_kj';
  if (norm.includes('protein') || norm === 'prot' || norm === 'proteins' || norm.includes('חלבון') || norm.includes('חלבונים')) return 'protein_g';
  if (norm.includes('sugaralcohol') || norm.includes('polyol') || norm.includes('רבכהל') || norm.includes('פוליאול')) return 'sugar_alcohols_g';
  if (norm.includes('sugarteaspoon') || norm.includes('כפיותסוכר')) return 'sugar_teaspoons';
  if (norm.includes('sugar') || norm.includes('סוכר')) return 'sugars_g';
  if (norm.includes('carbohydrate') || norm.includes('carbs') || norm === 'carb' || norm.includes('chocdf') || norm.includes('פחמימ')) return 'carbs_g';
  if (norm.includes('saturated') || norm.includes('satfat') || norm.includes('fasat') || norm.includes('שומןרווי') || norm.includes('רוויות')) return 'saturated_fat_g';
  if (norm.includes('transfat') || norm.includes('fatrans') || norm.includes('טראנס')) return 'trans_fat_g';
  if (norm.includes('monounsaturated') || norm.includes('חדבלתירווי')) return 'monounsaturated_fat_g';
  if (norm.includes('polyunsaturated') || norm.includes('רבבלתירווי')) return 'polyunsaturated_fat_g';
  if (norm.includes('omega3') || norm.includes('אומגה3')) return 'omega_3_g';
  if (norm.includes('omega6') || norm.includes('אומגה6')) return 'omega_6_g';
  if (norm === 'totalfat' || norm === 'fat' || norm === 'fats' || norm.includes('lipids') || norm.includes('lipid') || norm.includes('סךהשומנים') || norm.includes('סךשומנים') || norm === 'שומן' || norm === 'שומנים') return 'fat_g';
  if (norm.includes('cholesterol') || norm === 'chol' || norm === 'cholestrl' || norm.includes('כולסטרול')) return 'cholesterol_mg';
  if (norm.includes('sodium') || norm === 'na' || norm.includes('נתרן') || norm.includes('סודיום')) return 'sodium_mg';
  if (norm.includes('fiber') || norm.includes('fibre') || norm.includes('fibtg') || norm.includes('סיבים')) return 'fiber_g';
  if (norm.includes('moisture') || norm.includes('water') || norm.includes('מים') || norm.includes('לחות') || norm.includes('רטיבות')) return 'water_g';
  if (norm.includes('calcium') || norm === 'ca' || norm.includes('סידן')) return 'calcium_mg';
  if (norm.includes('iron') || norm === 'fe' || norm.includes('ברזל')) return 'iron_mg';
  if (norm.includes('magnesium') || norm.includes('מגנזיום')) return 'magnesium_mg';
  if (norm.includes('phosphorus') || norm === 'phosphor' || norm.includes('זרחן')) return 'phosphorus_mg';
  if (norm.includes('potassium') || norm === 'k' || norm.includes('אשלגן') || norm.includes('פוטסיום')) return 'potassium_mg';
  if (norm.includes('zinc') || norm === 'zn' || norm.includes('אבץ')) return 'zinc_mg';
  if (norm.includes('copper') || norm === 'cu' || norm.includes('נחושת')) return 'copper_mg';
  if (norm.includes('manganese') || norm === 'mn' || norm.includes('מנגן')) return 'manganese_mg';
  if (norm.includes('selenium') || norm === 'se' || norm.includes('סלניום')) return 'selenium_mcg';
  if (norm.includes('iodine') || norm.includes('יוד')) return 'iodine_mcg';
  if (norm.includes('starch') || norm.includes('עמילן') || norm.includes('עמילנים')) return 'starches_g';
  if (norm.includes('folic') || norm.includes('פולית') || norm.includes('פולאט') || norm.includes('folate')) return 'folic_acid_mcg';
  if (norm.includes('b12')) return 'vitamin_b12_mcg';
  if (norm.includes('b6')) return 'vitamin_b6_mg';
  if (norm.includes('b1') || norm.includes('thiamin') || norm.includes('תיאמין')) return 'vitamin_b1_mg';
  if (norm.includes('b2') || norm.includes('riboflavin') || norm.includes('ריבופלאבין')) return 'vitamin_b2_mg';
  if (norm.includes('b3') || norm.includes('niacin') || norm.includes('ניאצין')) return 'vitamin_b3_mg';
  if (norm.includes('b5') || norm.includes('pantothen') || norm.includes('פנטותנ') || norm.includes('פנטוטנ')) return 'vitamin_b5_mg';
  if (norm.includes('b7') || norm.includes('biotin') || norm.includes('ביוטין')) return 'vitamin_b7_mcg';
  if (norm.includes('vitaminc') || norm.includes('ויטמיןc') || norm.includes('ויטמיןסי') || norm.includes('ascorbic')) return 'vitamin_c_mg';
  if (norm.includes('vitamina') || norm.includes('ויטמיןa') || norm.includes('ויטמיןא') || norm.includes('retinol')) return 'vitamin_a_mcg';
  if (norm.includes('vitamind') || norm.includes('ויטמיןd') || norm.includes('ויטמיןד')) return 'vitamin_d_mcg';
  if (norm.includes('vitamine') || norm.includes('ויטמיןe') || norm.includes('ויטמיןה') || norm.includes('tocopherol')) return 'vitamin_e_mg';
  if (norm.includes('vitamink') || norm.includes('ויטמיןk') || norm.includes('ויטמיןק')) return 'vitamin_k_mcg';
  if (norm.includes('choline') || norm.includes('כולין')) return 'choline_mg';
  if (norm.includes('alcohol') || norm.includes('אלכוהול') || norm.includes('כוהל') || norm.includes('ethanol')) return 'alcohol_g';
  if (norm.includes('ash') || norm.includes('אפר')) return 'ash_g';
  if (norm.includes('sucrose') || norm.includes('סוכרוז')) return 'sucrose_g';
  if (norm.includes('glucose') || norm.includes('גלוקוז') || norm.includes('dextrose')) return 'glucose_g';
  if (norm.includes('fructose') || norm.includes('פרוקטוז')) return 'fructose_g';
  if (norm.includes('lactose') || norm.includes('לקטוז')) return 'lactose_g';

  return null;
}

export function resolveNutrientDetails(
  rawKey: string | number,
  explicitNameHe?: string,
  explicitNameEn?: string,
  explicitUnit?: string
): ResolvedNutrientDetails {
  const resolvedCode = resolveNutrientCode(rawKey);
  const rawKeyStr = String(rawKey).trim();
  const normRawKey = normalizeXmlKey(rawKeyStr);
  const code = resolvedCode || `custom_${normRawKey}`;

  const nutrientInfo = ALL_NUTRIENTS.find(n => n.id === code);
  const translation = translateNutrientId(code);
  const mapEntry = NUTRIENT_HEBREW_MAP[code] || NUTRIENT_HEBREW_MAP[normRawKey];

  const rawKeyHasHebrew = /[\u0590-\u05FF]/.test(rawKeyStr);
  const explicitHeHasHebrew = explicitNameHe ? /[\u0590-\u05FF]/.test(explicitNameHe) : false;

  // 1. Hebrew name determination:
  // - If explicitNameHe has Hebrew characters, use it
  // - If rawKey was Hebrew, use rawKeyStr or the official labelHe
  // - If translation exists in mapEntry / ENGLISH_NUTRIENT_NAME_TO_HEBREW / nutrientInfo / translateNutrientId, translate to Hebrew!
  let nameHe = explicitHeHasHebrew && explicitNameHe ? explicitNameHe.trim() : '';
  if (!nameHe) {
    if (mapEntry?.labelHe) {
      nameHe = mapEntry.labelHe;
    } else if (ENGLISH_NUTRIENT_NAME_TO_HEBREW[normRawKey]) {
      nameHe = ENGLISH_NUTRIENT_NAME_TO_HEBREW[normRawKey];
    } else if (nutrientInfo?.labelHe) {
      nameHe = nutrientInfo.labelHe;
    } else if (translation.label && translation.label !== code && /[\u0590-\u05FF]/.test(translation.label)) {
      nameHe = translation.label;
    } else if (rawKeyHasHebrew) {
      nameHe = rawKeyStr;
    } else {
      // Check substring matches in ENGLISH_NUTRIENT_NAME_TO_HEBREW
      for (const [enKey, hebName] of Object.entries(ENGLISH_NUTRIENT_NAME_TO_HEBREW)) {
        if (normRawKey.includes(enKey) || enKey.includes(normRawKey)) {
          nameHe = hebName;
          break;
        }
      }
      if (!nameHe) {
        nameHe = explicitNameHe?.trim() || rawKeyStr;
      }
    }
  }

  // 2. English name determination
  let nameEn = explicitNameEn?.trim() || '';
  if (!nameEn) {
    if (nutrientInfo?.labelEn) {
      nameEn = nutrientInfo.labelEn;
    } else if (nutrientInfo?.label) {
      nameEn = nutrientInfo.label;
    } else if (!rawKeyHasHebrew) {
      nameEn = rawKeyStr;
    } else {
      nameEn = nameHe;
    }
  }

  // 3. Unit determination (with mandatory normalization to Hebrew)
  const normalizedExplicit = explicitUnit ? normalizeNutrientUnit(explicitUnit) : null;
  let unitHe = normalizedExplicit?.unitHe || '';
  let unitEn = normalizedExplicit?.unitEn || '';

  if (!unitHe) {
    if (mapEntry?.unitHe) {
      unitHe = mapEntry.unitHe;
      unitEn = mapEntry.unitEn || unitEn;
    } else if (nutrientInfo?.unitHe) {
      unitHe = nutrientInfo.unitHe;
      unitEn = nutrientInfo.unitEn || unitEn;
    } else if (translation.unit) {
      const normTrans = normalizeNutrientUnit(translation.unit);
      unitHe = normTrans.unitHe || translation.unit;
      unitEn = normTrans.unitEn || unitEn;
    }
  }

  if (!unitHe) {
    // Infer unit from code or suffix
    if (code.endsWith('_kcal') || code.includes('energy') || code.includes('cal')) {
      unitHe = 'קק"ל';
      unitEn = 'kcal';
    } else if (code.endsWith('_mcg') || code.includes('mcg') || code.includes('ug') || code.includes('µg')) {
      unitHe = 'מיקרוגרם';
      unitEn = 'mcg';
    } else if (code.endsWith('_mg') || code.includes('mg')) {
      unitHe = 'מיליגרם';
      unitEn = 'mg';
    } else if (code.endsWith('_teaspoons') || code.includes('teaspoon')) {
      unitHe = 'כפיות';
      unitEn = 'teaspoons';
    } else {
      unitHe = 'גרם';
      unitEn = 'g';
    }
  }

  // Ensure unitHe is never left as English "cal", "kcal", "g", "mg", "mcg"
  const finalNorm = normalizeNutrientUnit(unitHe);
  if (finalNorm.unitHe) {
    unitHe = finalNorm.unitHe;
    if (!unitEn) unitEn = finalNorm.unitEn;
  }

  if (!unitEn) {
    if (unitHe === 'קק"ל' || unitHe === 'קלוריות') unitEn = 'kcal';
    else if (unitHe === 'מיליגרם' || unitHe === 'מ"ג' || unitHe === 'מ״ג') unitEn = 'mg';
    else if (unitHe === 'מיקרוגרם' || unitHe === 'מק"ג' || unitHe === 'מק״ג') unitEn = 'mcg';
    else if (unitHe === 'כפיות') unitEn = 'teaspoons';
    else unitEn = 'g';
  }

  return {
    code,
    nameHe,
    nameEn,
    unitHe,
    unitEn
  };
}

function parseNumericValue(rawVal: any): number | null {
  if (rawVal === undefined || rawVal === null) return null;
  const str = String(rawVal).trim();
  if (!str || str === '-' || str.toLowerCase() === 'null' || str.toLowerCase() === 'n/a' || str.toLowerCase() === 'nd' || str.toLowerCase() === 'tr') return null;
  // Check that the string is primarily numeric (with optional unit suffix like "12.5 g" or "12,5")
  if (!/^[+-]?\d+(?:[.,]\d+)?(?:\s*(?:g|mg|mcg|ug|µg|kcal|kj|%|גרם|מ"ג|מ״ג|מק"ג|מק״ג|קק"ל|קק״ל))?$/i.test(str)) {
    return null;
  }
  const cleaned = str.replace(/,/g, '.').replace(/[^\d.\-+]/g, '');
  if (!cleaned) return null;
  const num = parseFloat(cleaned);
  return isNaN(num) ? null : num;
}

export interface RawXmlNutrient {
  key: string;
  value: number;
  nameHe?: string;
  nameEn?: string;
  unitHe?: string;
  unitEn?: string;
}

export const ID_KEYS = new Set([
  'id', 'code', 'sysid', 'sys_id', 'systemid', 'system_id',
  'catalogitemcode', 'catalog_item_code', 'catalogitem_code', 'catalogitem',
  'itemcatalogcode', 'item_catalog_code', 'itemcatalog', 'catalogcode', 'catalog_code',
  'catalognumber', 'catalog_number', 'catalognum', 'catalog_num',
  'itemcode', 'item_code', 'itemid', 'item_id', 'itemnumber', 'item_number',
  'foodid', 'food_id', 'foodcode', 'food_code', 'foodnumber', 'food_number',
  'productid', 'product_id', 'productcode', 'product_code',
  'mmitzrach', 'mitzrachcode', 'smlmitzrach', 'semel', 'fdcid', 'ndbnumber', 'sku',
  'recordid', 'record_id',
  'מקט', 'קוד', 'סמל', 'מזהה', 'קודמזון', 'קודמצרך', 'קודפריט', 'מספרקטלוגי', 'קודקטלוגי', 'קודקטלוג', 'מספרפריט'
]);

export const NON_NUTRIENT_KEYS = new Set([
  'sysid', 'sys_id', 'systemid', 'system_id',
  'catalogitemcode', 'catalog_item_code', 'catalogitem_code', 'catalogitem',
  'itemcatalogcode', 'item_catalog_code', 'itemcatalog', 'catalogcode', 'catalog_code',
  'catalognumber', 'catalog_number', 'catalognum', 'catalog_num',
  'itemcode', 'item_code', 'itemid', 'item_id', 'itemnumber', 'item_number',
  'foodid', 'food_id', 'foodcode', 'food_code', 'foodnumber', 'food_number',
  'productid', 'product_id', 'productcode', 'product_code',
  'sku', 'recordid', 'record_id', 'fdcid', 'ndbnumber',
  'barcode', 'gtin', 'gtinupc', 'upc', 'ean',
  'batch', 'batchnumber', 'lot', 'lotnumber',
  'servingsize', 'serving_size', 'servingspercontainer', 'servings_per_container',
  'servingunit', 'serving_unit', 'portion', 'portionunit',
  'source', 'sourceid', 'datasource',
  'createdat', 'updatedat', 'timestamp', 'date', 'publicationdate',
  'status', 'flag', 'flags', 'order', 'index', 'seq', 'sequence',
  'מקט', 'קוד', 'סמל', 'מזהה', 'קודמזון', 'קודמצרך', 'קודפריט', 'מספרקטלוגי', 'קודקטלוגי', 'קודקטלוג', 'מספרפריט',
  'ברקוד', 'אצווה', 'גודלמנה', 'מנה', 'תאריך', 'מקור'
]);

export function isNonNutrientField(normKey: string): boolean {
  if (ID_KEYS.has(normKey) || NON_NUTRIENT_KEYS.has(normKey)) {
    return true;
  }
  if (
    normKey === 'catalogitemcode' ||
    normKey.includes('catalog') ||
    normKey.includes('קטלוג') ||
    normKey.includes('itemcode') ||
    normKey.includes('itemid') ||
    normKey.includes('foodid') ||
    normKey.includes('foodcode') ||
    normKey.includes('productcode') ||
    normKey.includes('productid') ||
    normKey.includes('sku') ||
    normKey.includes('barcode') ||
    normKey.includes('מקט') ||
    normKey.includes('קודפריט') ||
    normKey.includes('מספרקטלוגי')
  ) {
    return true;
  }
  return false;
}

function extractRawRecordsFromXmlDoc(doc: Document): Array<{
  fields: Record<string, string>;
  nestedNutrients: RawXmlNutrient[];
}> {
  const records: Array<{
    fields: Record<string, string>;
    nestedNutrients: RawXmlNutrient[];
  }> = [];

  // 1. Check for Excel XML Spreadsheet format (<Worksheet><Table><Row><Cell><Data>)
  const worksheetRows = Array.from(doc.getElementsByTagName('Row'));
  if (worksheetRows.length >= 2 && worksheetRows[0].getElementsByTagName('Cell').length > 0) {
    const extractRowValues = (rowEl: Element): string[] => {
      const cells = Array.from(rowEl.getElementsByTagName('Cell'));
      const vals: string[] = [];
      let colIndex = 0;
      for (const cell of cells) {
        const ssIndex = cell.getAttribute('ss:Index') || cell.getAttribute('Index');
        if (ssIndex) {
          const targetIdx = parseInt(ssIndex, 10) - 1;
          while (colIndex < targetIdx) {
            vals.push('');
            colIndex++;
          }
        }
        const dataEl = cell.getElementsByTagName('Data')[0];
        vals.push((dataEl ? dataEl.textContent : cell.textContent)?.trim() || '');
        colIndex++;
      }
      return vals;
    };

    const headers = extractRowValues(worksheetRows[0]);
    if (headers.some(Boolean)) {
      for (let i = 1; i < worksheetRows.length; i++) {
        const values = extractRowValues(worksheetRows[i]);
        if (!values.some(Boolean)) continue;
        const fields: Record<string, string> = {};
        headers.forEach((h, idx) => {
          if (h && values[idx] !== undefined && values[idx] !== '') {
            fields[h] = values[idx];
          }
        });
        if (Object.keys(fields).length > 0) {
          records.push({ fields, nestedNutrients: [] });
        }
      }
      if (records.length > 0) return records;
    }
  }

  // 2. Find repeating item elements at ANY depth in generic XML
  const COMMON_ITEM_TAGS = new Set([
    'food', 'item', 'row', 'record', 'ingredient', 'product',
    'mitzrach', 'mohmitzrach', 'entry', 'data', 'table', 'table1',
    'fooditem', 'datarecord', 'רכיב', 'מוצר', 'מזון', 'מצרך', 'שורה'
  ]);

  const NUTRIENT_SUB_TAGS = new Set([
    'nutrient', 'foodnutrient', 'nutrientitem', 'nutrients', 'foodnutrients', 'values',
    'ערך', 'ערךתזונתי', 'רכיבתזונתי', 'נוטריאנט', 'ערכים', 'mitzrachnutrient', 'mohnutrient', 'nutrientsitem'
  ]);

  const root = doc.documentElement;
  if (!root) return [];

  function getChildren(el: Element): Element[] {
    if (!el) return [];
    if (el.children && typeof (el.children as any)[Symbol.iterator] === 'function') {
      return Array.from(el.children);
    }
    if (el.children && typeof el.children.length === 'number') {
      const arr: Element[] = [];
      for (let i = 0; i < el.children.length; i++) {
        if (el.children[i]) arr.push(el.children[i]);
      }
      return arr;
    }
    if (el.childNodes) {
      const list: Element[] = [];
      for (let i = 0; i < el.childNodes.length; i++) {
        const node = el.childNodes[i];
        if (node && node.nodeType === 1) {
          list.push(node as Element);
        }
      }
      return list;
    }
    return [];
  }

  // Score candidate lists of sibling elements throughout the XML tree
  let bestCandidateGroup: Element[] = [];
  let bestScore = -1;

  const evaluateCandidateParent = (parent: Element, depth: number) => {
    const children = getChildren(parent);
    if (children.length === 0) return;

    // Group children by tagName
    const byTag = new Map<string, Element[]>();
    for (const c of children) {
      const t = c.tagName;
      if (!byTag.has(t)) byTag.set(t, []);
      byTag.get(t)!.push(c);
    }

    for (const [tag, els] of byTag.entries()) {
      const normTag = normalizeXmlKey(tag);
      if (NUTRIENT_SUB_TAGS.has(normTag)) continue;

      const sample = els[0];
      const attrCount = sample.attributes ? sample.attributes.length : 0;
      const leafChildCount = getChildren(sample).filter(c => getChildren(c).length === 0).length;
      const totalDataPoints = attrCount + leafChildCount;

      if (totalDataPoints >= 2 || (totalDataPoints >= 1 && COMMON_ITEM_TAGS.has(normTag))) {
        const tagBonus = COMMON_ITEM_TAGS.has(normTag) ? 50 : 0;
        const countScore = els.length > 1 ? els.length * 20 : 5;
        const fieldsScore = Math.min(totalDataPoints, 40) * 3;
        const score = tagBonus + countScore + fieldsScore - depth * 2;

        if (score > bestScore) {
          bestScore = score;
          bestCandidateGroup = els;
        }
      }
    }

    // Recurse into children up to depth 5
    if (depth < 5) {
      for (const c of children) {
        if (!NUTRIENT_SUB_TAGS.has(normalizeXmlKey(c.tagName))) {
          evaluateCandidateParent(c, depth + 1);
        }
      }
    }
  };

  evaluateCandidateParent(root, 0);

  let itemElements: Element[] = bestCandidateGroup;

  // Fallback: if root itself is a single food item with leaf children/attributes
  if (itemElements.length === 0) {
    const rootLeafChildren = getChildren(root).filter(c => getChildren(c).length === 0);
    if (rootLeafChildren.length >= 2 || (root.attributes && root.attributes.length >= 2)) {
      itemElements = [root];
    }
  }

  for (const el of itemElements) {
    const fields: Record<string, string> = {};
    const nestedNutrients: RawXmlNutrient[] = [];

    // Extract attributes on the item element itself
    for (let i = 0; i < el.attributes.length; i++) {
      const attr = el.attributes[i];
      if (attr.value.trim()) {
        fields[attr.name] = attr.value.trim();
      }
    }

    const NUTRIENT_CODE_ATTR_NAMES = [
      'parametercode', 'parameter_code', 'paramcode', 'param_code', 'parameter', 'param',
      'nutrientcode', 'nutrient_code', 'nutricode', 'nutri_code', 'nutrientid', 'nutrient_id', 'nutraid', 'nutra_id',
      'componentcode', 'component_code', 'componentname', 'component_name', 'component',
      'elementcode', 'element_code', 'elementname', 'element_name', 'element',
      'name', 'label', 'shm', 'shem', 'nutrientname', 'nutrient_name', 'nutriname',
      'code', 'id', 'sml', 'semel', 'key', 'itemcode', 'item_code', 'itemname', 'item_name',
      'shmmitzrach', 'mitzrachcode',
      'שם', 'שםרכיב', 'שםמצרך', 'קוד', 'סמל', 'פרמטר', 'רכיב', 'מזהה'
    ];

    const NUTRIENT_VAL_ATTR_NAMES = [
      'val', 'value', 'amount', 'qty', 'quantity', 'content', 'level', 'num', 'numeric_value',
      'numericvalue', 'data', 'res', 'result', 'concentration', 'level_val', 'levelval',
      'ערך', 'כמות', 'תוצאה', 'תכולה', 'ריכוז'
    ];

    const NUTRIENT_UNIT_ATTR_NAMES = [
      'nutraid_code', 'nutraidcode', 'nutra_id_code', 'nutra_code', 'nutracode',
      'unit', 'unitcode', 'unit_code', 'unitid', 'unit_id', 'unitname', 'unit_name',
      'measure', 'measurement', 'uom', 'dimension', 'dim', 'scale',
      'יחידה', 'יחידתמידה', 'סוגיחידה'
    ];

    // Traverse children of the item element
    const processChildElement = (child: Element) => {
      const normTag = normalizeXmlKey(child.tagName);

      const isNutrientTag =
        normTag === 'nutrient' ||
        normTag === 'nutrients' ||
        normTag === 'foodnutrient' ||
        normTag === 'foodnutrients' ||
        normTag === 'nutrientitem' ||
        normTag === 'nutrientsitem' ||
        normTag === 'nutrientdetail' ||
        normTag === 'mitzrachnutrient' ||
        normTag === 'mohnutrient' ||
        normTag === 'parameter' ||
        normTag === 'param' ||
        normTag === 'ערך' ||
        normTag === 'ערךתזונתי' ||
        normTag === 'רכיבתזונתי' ||
        normTag === 'נוטריאנט' ||
        normTag === 'פרמטר';

      // 1. Scan child attributes for nutrient codes, values, and units
      let attrCode = '';
      let attrVal: number | null = null;
      let attrUnit = '';

      for (let i = 0; i < child.attributes.length; i++) {
        const a = child.attributes[i];
        const an = normalizeXmlKey(a.name);
        const av = a.value.trim();
        if (!av) continue;

        if (NUTRIENT_CODE_ATTR_NAMES.includes(an)) {
          if (!attrCode) attrCode = av;
        } else if (NUTRIENT_VAL_ATTR_NAMES.includes(an)) {
          if (attrVal === null) attrVal = parseNumericValue(av);
        } else if (NUTRIENT_UNIT_ATTR_NAMES.includes(an)) {
          if (!attrUnit) attrUnit = av;
        } else if (attrVal === null) {
          // If attribute name wasn't explicitly in VAL list, but its value is purely numeric
          const candVal = parseNumericValue(av);
          if (candVal !== null && !attrCode.includes(av)) {
            attrVal = candVal;
          }
        }
      }

      // Check if child itself represents a nutrient (e.g. <nutrient parametercode="Energy" val="589" nutraid_code="cal"/>)
      // or is inside a nutrient container (<nutrients>...)
      const isInsideNutrientParent = !!child.parentElement && NUTRIENT_SUB_TAGS.has(normalizeXmlKey(child.parentElement.tagName));

      const isNonNutrient = (attrCode && isNonNutrientField(normalizeXmlKey(attrCode))) || isNonNutrientField(normTag);

      if ((isNutrientTag || isInsideNutrientParent || (attrCode && attrVal !== null)) && !isNonNutrient) {
        let nutKey = attrCode;
        let nutNameHe = /[\u0590-\u05FF]/.test(attrCode) ? attrCode : '';
        let nutNameEn = !/[\u0590-\u05FF]/.test(attrCode) ? attrCode : '';
        let nutUnit = attrUnit;
        let nutVal = attrVal;

        // If no value from attributes, check textContent of leaf element
        if (nutVal === null && getChildren(child).length === 0) {
          nutVal = parseNumericValue(child.textContent);
        }

        // Also check child elements for code/name/val/unit
        for (const sub of getChildren(child)) {
          const subTag = normalizeXmlKey(sub.tagName);
          const subText = (sub.textContent || '').trim();

          if (NUTRIENT_CODE_ATTR_NAMES.includes(subTag) || ['id', 'code', 'number', 'nutrientid', 'parametercode', 'קוד', 'סמל'].includes(subTag)) {
            if (!nutKey && subText) {
              nutKey = subText;
              if (/[\u0590-\u05FF]/.test(subText)) nutNameHe = subText;
              else nutNameEn = subText;
            }
          } else if (['name', 'label', 'shm', 'shem', 'nutrientname', 'שם', 'שםרכיב', 'שםמצרך', 'תיאור'].includes(subTag)) {
            if (subText) {
              if (/[\u0590-\u05FF]/.test(subText)) nutNameHe = subText;
              else nutNameEn = subText;
              if (!nutKey) nutKey = subText;
            }
          } else if (NUTRIENT_VAL_ATTR_NAMES.includes(subTag) || ['val', 'value', 'amount', 'ערך', 'כמות'].includes(subTag)) {
            if (nutVal === null && subText) {
              nutVal = parseNumericValue(subText);
            }
          } else if (NUTRIENT_UNIT_ATTR_NAMES.includes(subTag) || ['unit', 'measure', 'יחידה', 'יחידתמידה'].includes(subTag)) {
            if (!nutUnit && subText) {
              nutUnit = subText;
            }
          }

          // If sub is <nutrient ...> recursively process
          if (subTag === 'nutrient' || subTag === 'foodnutrient' || subTag === 'item' || subTag === 'parameter') {
            processChildElement(sub);
          }
        }

        if (nutVal !== null && (nutKey || nutNameHe || nutNameEn)) {
          nestedNutrients.push({
            key: nutKey || nutNameHe || nutNameEn,
            value: nutVal,
            nameHe: nutNameHe || undefined,
            nameEn: nutNameEn || undefined,
            unitHe: nutUnit || undefined,
            unitEn: nutUnit || undefined
          });
          return;
        }
      }

      // Handle generic field: <field name="protein">10</field> or <column name="shmmitzrach">...</column>
      if (attrCode && (attrVal !== null || getChildren(child).length === 0)) {
        const valStr = (attrVal !== null ? String(attrVal) : child.textContent || '').trim();
        if (valStr) {
          const normAttrCode = normalizeXmlKey(attrCode);
          const numVal = isNonNutrientField(normAttrCode) ? null : parseNumericValue(valStr);
          if (numVal !== null) {
            const hasHebrewChars = /[\u0590-\u05FF]/.test(attrCode);
            nestedNutrients.push({
              key: attrCode,
              value: numVal,
              nameHe: hasHebrewChars ? attrCode : undefined,
              unitHe: attrUnit || undefined,
              unitEn: attrUnit || undefined
            });
          } else {
            fields[attrCode] = valStr;
          }
        }
        return;
      }

      // If container like <nutrients> or <foodNutrients> or <details>, recurse into its children
      const grandChildren = getChildren(child);
      if (grandChildren.length > 0) {
        for (const grandChild of grandChildren) {
          processChildElement(grandChild);
        }
        return;
      }

      // Standard leaf element: <shmmitzrach>מים</shmmitzrach> or <protein>12.5</protein>
      const textVal = (child.textContent || '').trim();
      if (textVal) {
        fields[child.tagName] = textVal;
      }
    };

    for (const child of getChildren(el)) {
      processChildElement(child);
    }

    if (Object.keys(fields).length > 0 || nestedNutrients.length > 0) {
      records.push({ fields, nestedNutrients });
    }
  }

  return records;
}

const NAME_HE_KEYS = new Set([
  'namehe', 'shmmitzrach', 'shemmitzrach', 'mitzrachname', 'hebrewname', 'hebname',
  'shem', 'name', 'foodname', 'itemname', 'ingredientname',
  'productname', 'title', 'descriptionhe', 'teur',
  'שם', 'שםהרכיב', 'שםמזון', 'שםהמזון', 'שםמצרך', 'שםהמצרך', 'שםבעברית', 'תיאור', 'תאור', 'רכיב', 'מצרך', 'מזון'
]);

const NAME_EN_KEYS = new Set([
  'nameen', 'englishname', 'engname', 'englishdescription', 'description', 'desc', 'fooddescription', 'שםבאנגלית', 'תיאורבאנגלית'
]);

const CATEGORY_KEYS = new Set([
  'category', 'foodcategory', 'group', 'foodgroup', 'kategoria', 'kvutza', 'קטגוריה', 'קבוצתמזון', 'קבוצה'
]);

const BRAND_KEYS = new Set([
  'brand', 'brandowner', 'manufacturer', 'supplier', 'producer', 'מותג', 'יצרן', 'ספק'
]);

const BARCODE_KEYS = new Set([
  'barcode', 'gtin', 'gtinupc', 'upc', 'ean', 'ברקוד'
]);

const INGREDIENTS_KEYS = new Set([
  'ingredients', 'ingredientstext', 'subingredients', 'רכיבים', 'רשימתרכיבים'
]);

const LABEL_DISPLAY_DESC_KEYS = new Set([
  'labeldisplaydescription', 'labeldescription', 'תיאורלתצוגהבתווית', 'תיאורבתווית', 'תיאורלתווית'
]);

interface ExtractedNutrientData {
  code: string;
  nameHe: string;
  nameEn: string;
  value: number;
  unitHe: string;
  unitEn: string;
}

export function parseXmlIngredients(xmlText: string, customSource: string): ParsedXmlFoodItem[] {
  const cleanSource = customSource.trim();
  if (!cleanSource) {
    throw new Error('יש להזין את שם המקור לפני ביצוע הייבוא.');
  }

  let cleanedXml = xmlText.replace(/^\uFEFF/, '').trim();
  if (!cleanedXml) {
    throw new Error('תוכן ה-XML ריק. אנא הדבק תוכן XML תקין.');
  }

  // Strip markdown code fences if the user copied XML from a code block
  cleanedXml = cleanedXml.replace(/^```(?:xml)?\s*/i, '').replace(/\s*```$/i, '').trim();

  const parser = new DOMParser();
  let xmlDoc = parser.parseFromString(cleanedXml, 'text/xml');

  // If XML has unescaped ampersands or multiple root nodes, attempt auto-repair
  if (xmlDoc.getElementsByTagName('parsererror').length > 0) {
    const sanitizedAmp = cleanedXml.replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[a-fA-F0-9]+);)/g, '&amp;');
    xmlDoc = parser.parseFromString(sanitizedAmp, 'text/xml');

    if (xmlDoc.getElementsByTagName('parsererror').length > 0) {
      // Try wrapping in <root> in case user pasted a list of <food>...</food><food>...</food> without a root wrapper
      const withoutXmlDecl = sanitizedAmp.replace(/<\?xml[^?]*\?>/i, '').trim();
      const wrappedXml = `<root>${withoutXmlDecl}</root>`;
      xmlDoc = parser.parseFromString(wrappedXml, 'text/xml');
    }
  }

  if (xmlDoc.getElementsByTagName('parsererror').length > 0) {
    throw new Error('שגיאה בפענוח מבנה ה-XML. אנא וודא שהתוכן שהודבק הוא בפורמט XML תקין.');
  }

  const rawRecords = extractRawRecordsFromXmlDoc(xmlDoc);
  if (rawRecords.length === 0) {
    return [];
  }

  const sourceSlug = cleanSource
    .toLowerCase()
    .replace(/[^a-z0-9\u0590-\u05FF]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'xml';

  const parsedItems: ParsedXmlFoodItem[] = [];

  rawRecords.forEach((rec, index) => {
    let nameHe = '';
    let nameEn = '';
    let recordId: string | number = '';
    let catalogItemCode: string | number = '';
    let category = '';
    let brand = '';
    let barcode = '';
    let ingredientsText = '';
    let labelDisplayDescription = '';

    const nutrientMap = new Map<string, ExtractedNutrientData>();
    const unmatchedStringFields: Array<{ key: string; normKey: string; val: string }> = [];

    // Process flat fields
    for (const [rawKey, rawVal] of Object.entries(rec.fields)) {
      const normKey = normalizeXmlKey(rawKey);
      const val = rawVal.trim();
      if (!val) continue;

      // 1. Explicitly check if it is catalogitemcode or item SKU/catalog code
      if (
        normKey === 'catalogitemcode' ||
        normKey === 'catalog_item_code' ||
        normKey === 'catalogitem' ||
        normKey.includes('catalog') ||
        normKey.includes('קטלוג') ||
        normKey === 'itemcode' ||
        normKey === 'sku' ||
        normKey === 'מקט'
      ) {
        if (!catalogItemCode) catalogItemCode = val;
        if (!recordId) recordId = val;
        continue;
      }

      // 2. Check identity & metadata keys
      if (ID_KEYS.has(normKey)) {
        if (!recordId || normKey === 'sysid' || normKey === 'sys_id' || normKey === 'systemid' || normKey === 'id') {
          recordId = val;
        }
        continue;
      }
      if (NAME_HE_KEYS.has(normKey)) {
        if (!nameHe || normKey === 'namehe' || normKey === 'shmmitzrach' || normKey === 'שם' || normKey === 'שםהרכיב') {
          nameHe = val;
        }
        continue;
      }
      if (NAME_EN_KEYS.has(normKey)) {
        if (!nameEn || normKey === 'nameen' || normKey === 'englishname') {
          nameEn = val;
        }
        continue;
      }
      if (CATEGORY_KEYS.has(normKey)) {
        if (!category) category = val;
        continue;
      }
      if (BRAND_KEYS.has(normKey)) {
        if (!brand) brand = val;
        continue;
      }
      if (BARCODE_KEYS.has(normKey)) {
        if (!barcode) barcode = val;
        continue;
      }
      if (INGREDIENTS_KEYS.has(normKey)) {
        if (!ingredientsText) ingredientsText = val;
        continue;
      }
      if (LABEL_DISPLAY_DESC_KEYS.has(normKey)) {
        if (!labelDisplayDescription) labelDisplayDescription = val;
        continue;
      }
      if (isNonNutrientField(normKey)) {
        continue;
      }

      // If it's a numeric value and NOT a non-nutrient field, resolve as nutrient!
      const numVal = parseNumericValue(val);
      if (numVal !== null) {
        const details = resolveNutrientDetails(rawKey, /[\u0590-\u05FF]/.test(rawKey) ? rawKey : undefined);
        if (details.code.startsWith('custom_') && isNonNutrientField(normKey)) {
          if (!recordId) recordId = val;
          continue;
        }

        nutrientMap.set(details.code, {
          ...details,
          value: numVal
        });
        continue;
      }

      unmatchedStringFields.push({ key: rawKey, normKey, val });
    }

    // Heuristic name detection if exact key was not in NAME_HE_KEYS / NAME_EN_KEYS
    if (!nameHe && !nameEn && unmatchedStringFields.length > 0) {
      for (const field of unmatchedStringFields) {
        const nk = field.normKey;
        const hasHebrewChars = /[\u0590-\u05FF]/.test(field.val);
        const looksLikeNameKey =
          nk.includes('name') ||
          nk.includes('shm') ||
          nk.includes('shem') ||
          nk.includes('mitzrach') ||
          nk.includes('title') ||
          nk.includes('desc') ||
          nk.includes('teur') ||
          nk.includes('שם') ||
          nk.includes('תיאור') ||
          nk.includes('תאור') ||
          nk.includes('רכיב') ||
          nk.includes('מצרך') ||
          nk.includes('מזון');

        if (looksLikeNameKey) {
          if (hasHebrewChars && !nameHe) {
            nameHe = field.val;
          } else if (!nameEn) {
            nameEn = field.val;
          }
        }
      }

      // Final fallback: pick the first non-numeric text field with Hebrew or English letters
      if (!nameHe && !nameEn) {
        const textField = unmatchedStringFields.find(
          f => parseNumericValue(f.val) === null && /[\u0590-\u05FFa-zA-Z]{2,}/.test(f.val)
        );
        if (textField) {
          if (/[\u0590-\u05FF]/.test(textField.val)) {
            nameHe = textField.val;
          } else {
            nameEn = textField.val;
          }
        }
      }
    }

    // Process nested nutrients
    for (const nested of rec.nestedNutrients) {
      const normNestedKey = normalizeXmlKey(nested.key);
      if (isNonNutrientField(normNestedKey)) {
        if (!catalogItemCode && (normNestedKey.includes('catalog') || normNestedKey.includes('קטלוג'))) {
          catalogItemCode = String(nested.value);
        }
        if (!recordId) {
          recordId = String(nested.value);
        }
        continue;
      }

      const details = resolveNutrientDetails(nested.key, nested.nameHe, nested.nameEn, nested.unitHe);
      if (details.code.startsWith('custom_') && isNonNutrientField(normNestedKey)) {
        continue;
      }

      nutrientMap.set(details.code, {
        ...details,
        value: nested.value
      });
    }

    // If energy_kj is present and energy_kcal is not, convert and add energy_kcal
    if (nutrientMap.has('energy_kj') && !nutrientMap.has('energy_kcal')) {
      const kjVal = nutrientMap.get('energy_kj')!.value;
      const kcalVal = Math.round((kjVal / 4.184) * 100) / 100;
      nutrientMap.set('energy_kcal', {
        code: 'energy_kcal',
        nameHe: 'אנרגיה (קלוריות)',
        nameEn: 'Energy (Calories)',
        unitHe: 'קק"ל',
        unitEn: 'kcal',
        value: kcalVal
      });
    }

    // Fallback: if nameHe is still empty, use nameEn; if nameEn is empty, use nameHe
    if (!nameHe && nameEn) nameHe = nameEn;
    if (!nameEn && nameHe) nameEn = nameHe;

    // Skip empty rows that have no name at all
    if (!nameHe && !nameEn) return;

    const finalRecordId = recordId || catalogItemCode || `${Date.now()}-${index + 1}`;
    const foodId = `xml-${sourceSlug}-${String(finalRecordId).replace(/[^a-zA-Z0-9\u0590-\u05FF_-]/g, '_')}-${index}`;

    const nutrients: ParsedXmlFoodItem['nutrients'] = [];
    const nutrients_summary: ParsedXmlFoodItem['nutrients_summary'] = {};
    const nutrientsSummary: Record<string, number> = {};

    nutrientMap.forEach((item) => {
      nutrients.push({
        food_id: foodId,
        code: item.code,
        name_en: item.nameEn,
        name_he: item.nameHe,
        nameEn: item.nameEn,
        nameHe: item.nameHe,
        value: item.value,
        unit_en: item.unitEn,
        unit_he: item.unitHe,
        unitEn: item.unitEn,
        unitHe: item.unitHe,
        basis: '100g'
      });

      nutrients_summary[item.code] = {
        value: item.value,
        unit_en: item.unitEn,
        unit_he: item.unitHe,
        name_en: item.nameEn,
        name_he: item.nameHe,
        unitEn: item.unitEn,
        unitHe: item.unitHe,
        nameEn: item.nameEn,
        nameHe: item.nameHe
      };

      nutrientsSummary[item.code] = item.value;

      // Add alias without suffix (e.g. protein -> protein_g)
      const cleanCode = item.code.replace(/_(g|mg|mcg|kcal|kj|teaspoons)$/, '');
      if (cleanCode && cleanCode !== item.code && nutrientsSummary[cleanCode] === undefined) {
        nutrientsSummary[cleanCode] = item.value;
      }
    });

    const aliasesList = generateHebrewAliases(nameHe || nameEn);

    parsedItems.push({
      id: foodId,
      source: cleanSource,
      sourceRecordId: finalRecordId,
      catalogItemCode: catalogItemCode || finalRecordId,
      catalog_item_code: catalogItemCode || finalRecordId,
      nameHe,
      nameEn,
      description: nameEn || nameHe,
      descriptionHe: nameHe,
      category: normalizeCategory(category),
      baseUnit: '100g',
      ingredientsText,
      brand,
      barcode,
      aliases: { he: aliasesList },
      nutrients,
      nutrients_summary,
      nutrientsSummary
    });
  });

  return parsedItems;
}


