export const MANDATORY_NUTRIENTS = [
  { id: 'water_g', label: 'מים', unit: 'גרם', labelHe: 'מים', labelEn: 'Water', labelAr: 'ماء', unitHe: 'גרם', unitEn: 'g', unitAr: 'غرام' },
  { id: 'energy_kcal', label: 'אנרגיה', unit: 'קלוריות', labelHe: 'אנרגיה', labelEn: 'Energy', labelAr: 'طاقة', unitHe: 'קלוריות', unitEn: 'kcal', unitAr: 'سعرة حرارية' },
  { id: 'protein_g', label: 'חלבונים', unit: 'גרם', labelHe: 'חלבונים', labelEn: 'Protein', labelAr: 'بروتينات', unitHe: 'גרם', unitEn: 'g', unitAr: 'غرام' },
  { id: 'carbs_g', label: 'סך הפחמימות', unit: 'גרם', labelHe: 'סך הפחמימות', labelEn: 'Total Carbohydrate', labelAr: 'إجمالي الكربوهيدرات', unitHe: 'גרם', unitEn: 'g', unitAr: 'غرام' },
  { id: 'sugars_g', label: 'סוכרים', unit: 'גרם', labelHe: 'סוכרים', labelEn: 'Sugars', labelAr: 'سكريات', unitHe: 'גרם', unitEn: 'g', unitAr: 'غرام' },
  { id: 'fat_g', label: 'סך השומנים', unit: 'גרם', labelHe: 'סך השומנים', labelEn: 'Total Fat', labelAr: 'إجمالي الدهون', unitHe: 'גרם', unitEn: 'g', unitAr: 'غرام' },
  { id: 'saturated_fat_g', label: 'חומצות שומן רוויות', unit: 'גרם', labelHe: 'חומצות שומן רוויות', labelEn: 'Saturated Fat', labelAr: 'أحماض دهنية مشبعة', unitHe: 'גרם', unitEn: 'g', unitAr: 'غرام' },
  { id: 'sodium_mg', label: 'נתרן', unit: 'מיליגרם', labelHe: 'נתרן', labelEn: 'Sodium', labelAr: 'صوديوم', unitHe: 'מיליגרם', unitEn: 'mg', unitAr: 'ملغم' },
];

export const OPTIONAL_NUTRIENTS = [
  { id: 'fiber_g', label: 'סיבים תזונתיים', unit: 'גרם', labelHe: 'סיבים תזונתיים', labelEn: 'Fiber', labelAr: 'ألياف غذائية', unitHe: 'גרם', unitEn: 'g', unitAr: 'غرام' },
  { id: 'cholesterol_mg', label: 'כולסטרול', unit: 'מיליגרם', labelHe: 'כולסטרול', labelEn: 'Cholesterol', labelAr: 'كوليسترول', unitHe: 'מיליגרם', unitEn: 'mg', unitAr: 'ملغم' },
  { id: 'trans_fat_g', label: 'חומצות שומן טראנס', unit: 'גרם', labelHe: 'חומצות שומן טראנס', labelEn: 'Trans Fat', labelAr: 'أحماض دهنية متحولة', unitHe: 'גרם', unitEn: 'g', unitAr: 'غرام' },
  { id: 'vitamin_a_mcg', label: 'ויטמין A', unit: 'מיקרוגרם', labelHe: 'ויטמין A', labelEn: 'Vitamin A', labelAr: 'فيتامين A', unitHe: 'מיקרוגרם', unitEn: 'mcg', unitAr: 'ميكروغرام' },
  { id: 'vitamin_c_mg', label: 'ויטמין C', unit: 'מיליגרם', labelHe: 'ויטמין C', labelEn: 'Vitamin C', labelAr: 'فيتامين C', unitHe: 'מיליגרם', unitEn: 'mg', unitAr: 'ملغم' },
  { id: 'vitamin_d_mcg', label: 'ויטמין D', unit: 'מיקרוגרם', labelHe: 'ויטמין D', labelEn: 'Vitamin D', labelAr: 'فيتامين D', unitHe: 'מיקרוגרם', unitEn: 'mcg', unitAr: 'ميكروغرام' },
  { id: 'vitamin_e_mg', label: 'ויטמין E', unit: 'מיליגרם', labelHe: 'ויטמין E', labelEn: 'Vitamin E', labelAr: 'فيتامين E', unitHe: 'מיליגרם', unitEn: 'mg', unitAr: 'ملغم' },
  { id: 'vitamin_k_mcg', label: 'ויטמין K', unit: 'מיקרוגרם', labelHe: 'ויטמין K', labelEn: 'Vitamin K', labelAr: 'فيتامين K', unitHe: 'מיקרוגרם', unitEn: 'mcg', unitAr: 'ميكروغرام' },
  { id: 'vitamin_b1_mg', label: 'ויטמין B1 (תיאמין)', unit: 'מיליגרם', labelHe: 'ויטמין B1 (תיאמין)', labelEn: 'Thiamin (B1)', labelAr: 'فيتامين B1 (ثيامين)', unitHe: 'מיליגרם', unitEn: 'mg', unitAr: 'ملغم' },
  { id: 'vitamin_b2_mg', label: 'ויטמין B2 (ריבופלאבין)', unit: 'מיליגרם', labelHe: 'ויטמין B2 (ריבופלאבין)', labelEn: 'Riboflavin (B2)', labelAr: 'فيتامين B2 (ريبوفلافين)', unitHe: 'מיליגרם', unitEn: 'mg', unitAr: 'ملغم' },
  { id: 'vitamin_b3_mg', label: 'ויטמין B3 (ניאצין)', unit: 'מיליגרם', labelHe: 'ויטמין B3 (ניאצין)', labelEn: 'Niacin (B3)', labelAr: 'فيتامين B3 (نياسين)', unitHe: 'מיליגרם', unitEn: 'mg', unitAr: 'ملغم' },
  { id: 'vitamin_b6_mg', label: 'ויטמין B6', unit: 'מיליגרם', labelHe: 'ויטמין B6', labelEn: 'Vitamin B6', labelAr: 'فيتامين B6', unitHe: 'מיליגרם', unitEn: 'mg', unitAr: 'ملغم' },
  { id: 'vitamin_b12_mcg', label: 'ויטמין B12', unit: 'מיקרוגרם', labelHe: 'ויטמין B12', labelEn: 'Vitamin B12', labelAr: 'فيتامين B12', unitHe: 'מיקרוגרם', unitEn: 'mcg', unitAr: 'ميكروغرام' },
  { id: 'vitamin_b9_mcg', label: 'ויטמין B9 (פולאט)', unit: 'מיקרוגרם', labelHe: 'ויטמין B9 (פולאט)', labelEn: 'Vitamin B9 (Folate)', labelAr: 'فيتامين B9 (فولات)', unitHe: 'מיקרוגרם', unitEn: 'mcg', unitAr: 'ميكروغرام' },
  { id: 'folic_acid_mcg', label: 'חומצה פולית', unit: 'מיקרוגרם', labelHe: 'חומצה פולית', labelEn: 'Folic Acid', labelAr: 'حمض الفوليك', unitHe: 'מיקרוגרם', unitEn: 'mcg', unitAr: 'ميكروغرام' },
  { id: 'calcium_mg', label: 'סידן', unit: 'מיליגרם', labelHe: 'סידן', labelEn: 'Calcium', labelAr: 'كالسيوم', unitHe: 'מיליגרם', unitEn: 'mg', unitAr: 'ملغم' },
  { id: 'iron_mg', label: 'ברזל', unit: 'מיליגרם', labelHe: 'ברזל', labelEn: 'Iron', labelAr: 'حديد', unitHe: 'מיליגרם', unitEn: 'mg', unitAr: 'ملغم' },
  { id: 'magnesium_mg', label: 'מגנזיום', unit: 'מיליגרם', labelHe: 'מגנזיום', labelEn: 'Magnesium', labelAr: 'مغنيسيوم', unitHe: 'מיליגרם', unitEn: 'mg', unitAr: 'ملغم' },
  { id: 'potassium_mg', label: 'אשלגן', unit: 'מיליגרם', labelHe: 'אשלגן', labelEn: 'Potassium', labelAr: 'بوتاسيوم', unitHe: 'מיליגרם', unitEn: 'mg', unitAr: 'ملغم' },
  { id: 'zinc_mg', label: 'אבץ', unit: 'מיליגרם', labelHe: 'אבץ', labelEn: 'Zinc', labelAr: 'زنك', unitHe: 'מיליגרם', unitEn: 'mg', unitAr: 'ملغم' },
  { id: 'phosphorus_mg', label: 'זרחן', unit: 'מיליגרם', labelHe: 'זרחן', labelEn: 'Phosphorus', labelAr: 'فسفور', unitHe: 'מיליגרם', unitEn: 'mg', unitAr: 'ملغم' },
  { id: 'sugar_alcohols_g', label: 'רב-כהליים', unit: 'גרם', labelHe: 'רב-כהליים', labelEn: 'Sugar Alcohols (Polyols)', labelAr: 'بوليولات', unitHe: 'גרם', unitEn: 'g', unitAr: 'غرام' },
  { id: 'starches_g', label: 'עמילנים', unit: 'גרם', labelHe: 'עמילנים', labelEn: 'Starches', labelAr: 'نشويات', unitHe: 'גרם', unitEn: 'g', unitAr: 'غرام' },
  { id: 'sugar_teaspoons', label: 'כפיות סוכר', unit: 'כפיות', labelHe: 'כפיות סוכר', labelEn: 'Teaspoons of Sugar', labelAr: 'ملاعق صغيرة סוכר', unitHe: 'כפיות', unitEn: 'teaspoons', unitAr: 'ملעقة' },
];

export const ALL_NUTRIENTS = [...MANDATORY_NUTRIENTS, ...OPTIONAL_NUTRIENTS];

/**
 * Translates a nutrient ID (e.g., "copper_mg") to Hebrew label and unit.
 * Returns null if no professional translation is found.
 */
export const translateNutrientId = (id: string): { label: string; unit: string; isTranslated: boolean } => {
  const nutrient = ALL_NUTRIENTS.find(n => n.id === id);
  if (nutrient) {
    return { label: nutrient.labelHe, unit: nutrient.unitHe, isTranslated: true };
  }

  // Fallback: Try to parse "name_unit" format
  const parts = id.split('_');
  if (parts.length >= 2) {
    const unitPart = parts[parts.length - 1];
    const namePart = parts.slice(0, -1).join('_');

    const unitMap: Record<string, string> = {
      'mg': 'מיליגרם',
      'g': 'גרם',
      'mcg': 'מיקרוגרם',
      'kcal': 'קק"ל',
      'kj': 'קילוג\'אול',
      'iu': 'יב"ל',
    };

    const nameMap: Record<string, string> = {
      'copper': 'נחושת',
      'manganese': 'מנגן',
      'selenium': 'סלניום',
      'energy': 'אנרגיה',
      'protein': 'חלבונים',
      'fat': 'שומנים',
      'carbs': 'פחמימות',
      'carbohydrate': 'פחמימות',
      'fiber': 'סיבים תזונתיים',
      'sodium': 'נתרן',
      'calcium': 'סידן',
      'iron': 'ברזל',
      'magnesium': 'מגנזיום',
      'potassium': 'אשלגן',
      'zinc': 'אבץ',
      'phosphorus': 'זרחן',
      'cholesterol': 'כולסטרול',
      'sugars': 'סוכרים',
      'sugar': 'סוכר',
      'sugar_alcohols': 'רב-כהליים (פוליאולים)',
      'galactose': 'גלקטוז',
      'sucrose': 'סוכרוז',
      'glucose': 'גלוקוז',
      'fructose': 'פרוקטוז',
      'lactose': 'לקטוז',
      'maltose': 'מלטוז',
      'saturated_fat': 'שומן רווי',
      'trans_fat': 'שומן טראנס',
      'monounsaturated_fat': 'שומן חד-בלתי רווי',
      'polyunsaturated_fat': 'שומן רב-בלתי רווי',
      'vitamin_a': 'ויטמין A',
      'vitamin_c': 'ויטמין C',
      'vitamin_d': 'ויטמין D',
      'vitamin_e': 'ויטמין E',
      'vitamin_k': 'ויטמין K',
      'vitamin_k1': 'ויטמין K1',
      'vitamin_k2': 'ויטמין K2',
      'vitamin_b1': 'ויטמין B1',
      'thiamin': 'ויטמין B1 (תיאמין)',
      'vitamin_b2': 'ויטמין B2',
      'riboflavin': 'ויטמין B2 (ריבופלאבין)',
      'vitamin_b3': 'ויטמין B3',
      'niacin': 'ויטמין B3 (ניאצין)',
      'vitamin_b5': 'ויטמין B5',
      'pantothenic_acid': 'ויטמין B5 (חומצה פנטותנית)',
      'vitamin_b6': 'ויטמין B6',
      'pyridoxine': 'ויטמין B6 (פירידוקסין)',
      'vitamin_b7': 'ויטמין B7',
      'biotin': 'ויטמין B7 (ביוטין)',
      'vitamin_b9': 'ויטמין B9',
      'folate': 'ויטמין B9 (פולאט)',
      'folate_food': 'פולאט (מהמזון)',
      'folic_acid': 'חומצה פולית',
      'vitamin_b12': 'ויטמין B12',
      'vitamin_b12_added': 'ויטמין B12 (מוסף)',
      'vitamin_e_added': 'ויטמין E (מוסף)',
      'cobalamin': 'ויטמין B12 (קובלמין)',
      'choline': 'כולין',
      'retinol': 'רטינול',
      'beta_carotene': 'בטא-קרוטן',
      'alpha_carotene': 'אלפא-קרוטן',
      'lycopene': 'ליקופן',
      'lutein_zeaxanthin': 'לוטאין וזאקסנטין',
      'beta_cryptoxanthin': 'בטא-קריפטוקסנטין',
      'water': 'מים',
    };

    const translatedName = nameMap[namePart];
    const translatedUnit = unitMap[unitPart];

    if (translatedName && translatedUnit) {
      return { label: translatedName, unit: translatedUnit, isTranslated: true };
    }
  }

  return { label: id.replace(/_/g, ' '), unit: '', isTranslated: false };
};
