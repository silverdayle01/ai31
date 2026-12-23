import { LabelRequirement, NUTRITION_LABELING_REQUIREMENTS } from '../constants/labelingRequirements';
import { ALL_NUTRIENTS } from '../constants/nutrients';

export type NutritionStandard = '1145' | '1169';

/**
 * Standard 1169 Nutrition Declaration Requirements
 * Conforms to Regulation (EU) No 1169/2011 & Israeli Food Reform standard:
 * Order:
 * 1. אנרגיה (קילוג'אול / קילו-קלוריות)
 * 2. שומנים (מתוכם רוויים, חד בלתי רווי, רב בלתי רווי)
 * 3. פחמימות (מתוכן סוכרים, כפיות סוכר, רב כוהליים, עמילן)
 * 4. סיבים
 * 5. חלבון
 * 6. נתרן
 * 7. ויטמינים ומינרלים
 */
export const STANDARD_1169_LABELING_REQUIREMENTS: LabelRequirement[] = [
  {
    priority: 1,
    code: 'energy_kcal',
    item_he: 'אנרגיה',
    item_en: 'Energy (Calories)',
    unit: 'קק"ל',
    unit_basis: 'per_100g_or_100ml',
    status_he: 'חובה',
    status_en: 'MUST',
    condition_he: 'חובה לסמן בקק"ל',
    parent_item_he: null,
    parent_item_en: null,
    is_child: false,
    display_group: null,
    is_calculated: true,
    display_if: 'always',
    threshold_rule: null,
    calculation_formula: null,
    calculation_description_he: 'ערך אנרגטי מחושב בקק"ל.',
    rounding_rule: 'round_to_nearest_whole_calorie',
    rounding_description_he: 'מעגלים לקלוריה השלמה הקרובה.'
  },
  {
    priority: 2,
    code: 'fat_g',
    item_he: 'שומנים',
    item_en: 'Fat',
    unit: "גר'",
    unit_basis: 'per_100g_or_100ml',
    status_he: 'חובה',
    status_en: 'MUST',
    condition_he: 'חובה לסמן',
    parent_item_he: null,
    parent_item_en: null,
    is_child: false,
    display_group: 'fat',
    is_calculated: false,
    display_if: 'always',
    threshold_rule: 'if_value_lt_0_5g_then_display_0',
    calculation_formula: null,
    calculation_description_he: 'כמות השומנים ל-100 גרם או 100 מ"ל.',
    rounding_rule: 'display_0_if_below_0_5g',
    rounding_description_he: 'אם פחות מ-0.5 גרם, מסמנים 0.'
  },
  {
    priority: 3,
    code: 'saturated_fat_g',
    item_he: 'רוויים',
    item_en: 'Saturates',
    unit: "גר'",
    unit_basis: 'per_100g_or_100ml',
    status_he: 'חובה בתנאי',
    status_en: 'CONDITIONAL',
    condition_he: 'חובה לסמן מתוכם',
    parent_item_he: 'שומנים',
    parent_item_en: 'Fat',
    is_child: true,
    display_group: 'fat',
    is_calculated: false,
    display_if: 'always',
    threshold_rule: 'if_value_lte_0_1g_then_display_less_than_0_1g_or_0_1g',
    calculation_formula: null,
    calculation_description_he: 'חומצות שומן רוויות מתוכם.',
    rounding_rule: 'lte_0_1g_special_display',
    rounding_description_he: 'אם הערך אינו עולה על 0.1 גרם, מסמנים פחות מ-0.1.'
  },
  {
    priority: 4,
    code: 'monounsaturated_fat_g',
    item_he: 'חד בלתי רווי',
    item_en: 'Mono-unsaturates',
    unit: "גר'",
    unit_basis: 'per_100g_or_100ml',
    status_he: 'רשות',
    status_en: 'OPTIONAL',
    condition_he: 'רשות לפי תקן 1169',
    parent_item_he: 'שומנים',
    parent_item_en: 'Fat',
    is_child: true,
    display_group: 'fat',
    is_calculated: false,
    display_if: 'optional',
    threshold_rule: null,
    calculation_formula: null,
    calculation_description_he: 'חומצות שומן חד בלתי רוויות מתוכם.',
    rounding_rule: null,
    rounding_description_he: null
  },
  {
    priority: 5,
    code: 'polyunsaturated_fat_g',
    item_he: 'רב בלתי רווי',
    item_en: 'Polyunsaturates',
    unit: "גר'",
    unit_basis: 'per_100g_or_100ml',
    status_he: 'רשות',
    status_en: 'OPTIONAL',
    condition_he: 'רשות לפי תקן 1169',
    parent_item_he: 'שומנים',
    parent_item_en: 'Fat',
    is_child: true,
    display_group: 'fat',
    is_calculated: false,
    display_if: 'optional',
    threshold_rule: null,
    calculation_formula: null,
    calculation_description_he: 'חומצות שומן רב בלתי רוויות מתוכם.',
    rounding_rule: null,
    rounding_description_he: null
  },
  {
    priority: 6,
    code: 'carbs_g',
    item_he: 'פחמימות',
    item_en: 'Carbohydrate',
    unit: "גר'",
    unit_basis: 'per_100g_or_100ml',
    status_he: 'חובה',
    status_en: 'MUST',
    condition_he: 'חובה לסמן',
    parent_item_he: null,
    parent_item_en: null,
    is_child: false,
    display_group: 'carbohydrates',
    is_calculated: false,
    display_if: 'always',
    threshold_rule: 'if_value_lt_0_5g_then_display_0',
    calculation_formula: null,
    calculation_description_he: 'סך הפחמימות ל-100 גרם או 100 מ"ל.',
    rounding_rule: 'display_0_if_below_0_5g',
    rounding_description_he: 'אם פחות מ-0.5 גרם, מסמנים 0.'
  },
  {
    priority: 7,
    code: 'sugars_g',
    item_he: 'סוכרים',
    item_en: 'Sugars',
    unit: "גר'",
    unit_basis: 'per_100g_or_100ml',
    status_he: 'חובה',
    status_en: 'MUST',
    condition_he: 'חובה לסמן מתוכן',
    parent_item_he: 'פחמימות',
    parent_item_en: 'Carbohydrate',
    is_child: true,
    display_group: 'carbohydrates',
    is_calculated: false,
    display_if: 'always',
    threshold_rule: 'if_value_lt_0_5g_then_display_0',
    calculation_formula: null,
    calculation_description_he: 'מתוכן סוכרים.',
    rounding_rule: 'display_0_if_below_0_5g',
    rounding_description_he: 'אם פחות מ-0.5 גרם, מסמנים 0.'
  },
  {
    priority: 8,
    code: 'sugar_teaspoons',
    item_he: 'כפיות סוכר',
    item_en: 'Teaspoons of Sugar',
    unit: 'כפיות',
    unit_basis: 'per_100g_or_100ml',
    status_he: 'חובה בתנאי',
    status_en: 'CONDITIONAL',
    condition_he: 'חובה כאשר יש 2 גרם סוכרים ומעלה',
    parent_item_he: 'פחמימות',
    parent_item_en: 'Carbohydrate',
    is_child: true,
    display_group: 'carbohydrates',
    is_calculated: true,
    display_if: 'sugars_gte_2g',
    threshold_rule: 'quarter_teaspoon_rounding_rules_apply',
    calculation_formula: 'sugars_g / 4',
    calculation_description_he: 'כל 4 גרם סוכר = כפית סוכר.',
    rounding_rule: 'fractional_teaspoon_threshold_rounding',
    rounding_description_he: 'עיגול לרבעי כפית.'
  },
  {
    priority: 9,
    code: 'sugar_alcohols_g',
    item_he: 'רב כוהליים',
    item_en: 'Polyols',
    unit: "גר'",
    unit_basis: 'per_100g_or_100ml',
    status_he: 'חובה בתנאי',
    status_en: 'CONDITIONAL',
    condition_he: 'לא מסמנים אם פחות מ-0.5 גרם',
    parent_item_he: 'פחמימות',
    parent_item_en: 'Carbohydrate',
    is_child: true,
    display_group: 'carbohydrates',
    is_calculated: false,
    display_if: 'polyols_gte_0_5g',
    threshold_rule: 'if_value_lt_0_5g_then_do_not_display',
    calculation_formula: null,
    calculation_description_he: 'רב כוהליים מתוכן.',
    rounding_rule: 'do_not_display_if_below_0_5g',
    rounding_description_he: 'אם פחות מ-0.5 גרם, לא מסמנים.'
  },
  {
    priority: 10,
    code: 'starch_g',
    item_he: 'עמילן',
    item_en: 'Starch',
    unit: "גר'",
    unit_basis: 'per_100g_or_100ml',
    status_he: 'רשות',
    status_en: 'OPTIONAL',
    condition_he: 'רשות לסמן',
    parent_item_he: 'פחמימות',
    parent_item_en: 'Carbohydrate',
    is_child: true,
    display_group: 'carbohydrates',
    is_calculated: false,
    display_if: 'optional',
    threshold_rule: null,
    calculation_formula: null,
    calculation_description_he: 'עמילן מתוכן.',
    rounding_rule: null,
    rounding_description_he: null
  },
  {
    priority: 11,
    code: 'fiber_g',
    item_he: 'סיבים',
    item_en: 'Fibre',
    unit: "גר'",
    unit_basis: 'per_100g_or_100ml',
    status_he: 'רשות',
    status_en: 'OPTIONAL',
    condition_he: 'סיבים מוצגים כשורה נפרדת בתקן 1169',
    parent_item_he: null,
    parent_item_en: null,
    is_child: false,
    display_group: null,
    is_calculated: false,
    display_if: 'optional',
    threshold_rule: null,
    calculation_formula: null,
    calculation_description_he: 'סיבים מוצגים בנפרד בין פחמימות לחלבון.',
    rounding_rule: null,
    rounding_description_he: null
  },
  {
    priority: 12,
    code: 'protein_g',
    item_he: 'חלבונים',
    item_en: 'Protein',
    unit: "גר'",
    unit_basis: 'per_100g_or_100ml',
    status_he: 'חובה',
    status_en: 'MUST',
    condition_he: 'חובה לסמן',
    parent_item_he: null,
    parent_item_en: null,
    is_child: false,
    display_group: null,
    is_calculated: false,
    display_if: 'always',
    threshold_rule: 'if_value_lt_0_5g_then_display_0',
    calculation_formula: null,
    calculation_description_he: 'כמות חלבונים ל-100 גרם או 100 מ"ל.',
    rounding_rule: 'display_0_if_below_0_5g',
    rounding_description_he: 'אם פחות מ-0.5 גרם, מסמנים 0.'
  },
  {
    priority: 13,
    code: 'sodium_mg',
    item_he: 'נתרן',
    item_en: 'Sodium',
    unit: 'מ"ג',
    unit_basis: 'per_100g_or_100ml',
    status_he: 'חובה',
    status_en: 'MUST',
    condition_he: 'חובה לסמן (מופיע בסוף הטבלה בתקן 1169)',
    parent_item_he: null,
    parent_item_en: null,
    is_child: false,
    display_group: null,
    is_calculated: false,
    display_if: 'always',
    threshold_rule: 'if_value_lt_5mg_then_display_0',
    calculation_formula: null,
    calculation_description_he: 'נתרן מופיע בסוף הטבלה לאחר חלבון.',
    rounding_rule: 'display_0_if_below_5mg',
    rounding_description_he: 'אם פחות מ-5 מ"ג, מסמנים 0.'
  },
  {
    priority: 14,
    code: 'vitamins_minerals',
    item_he: 'ויטמינים ומינרלים',
    item_en: 'Vitamins and Minerals',
    unit: 'various',
    unit_basis: 'per_100g_or_100ml',
    status_he: 'רשות בתנאי',
    status_en: 'OPTIONAL_CONDITIONAL',
    condition_he: 'מותר לסמן אם עומדים בערכי הסף',
    parent_item_he: null,
    parent_item_en: null,
    is_child: false,
    display_group: null,
    is_calculated: false,
    display_if: 'optional',
    threshold_rule: null,
    calculation_formula: null,
    calculation_description_he: 'סימון ויטמינים ומינרלים.',
    rounding_rule: null,
    rounding_description_he: null
  }
];

// Mapping from 1145 nutrient labels to 1169 nutrient labels
export const MAP_1145_TO_1169: Record<string, string> = {
  'אנרגיה': 'אנרגיה',
  'אנרגיה (קלוריות)': 'אנרגיה',
  'סך השומנים': 'שומנים',
  'חומצות שומן רוויות': 'רוויים',
  'חומצות שומן חד בלתי רוויות': 'חד בלתי רווי',
  'חד בלתי רווי': 'חד בלתי רווי',
  'חומצות שומן רב בלתי רוויות': 'רב בלתי רווי',
  'רב בלתי רווי': 'רב בלתי רווי',
  'סך הפחמימות': 'פחמימות',
  'סוכרים': 'סוכרים',
  'כפיות סוכר': 'כפיות סוכר',
  'רב-כהליים': 'רב כוהליים',
  'רב כוהליים': 'רב כוהליים',
  'עמילנים': 'עמילן',
  'עמילן': 'עמילן',
  'סיבים תזונתיים': 'סיבים',
  'סיבים': 'סיבים',
  'חלבונים': 'חלבונים',
  'חלבון': 'חלבונים',
  'נתרן': 'נתרן',
  'מלח נתרן': 'נתרן',
  'מלח': 'נתרן'
};

// Mapping from 1169 nutrient labels to 1145 nutrient labels
export const MAP_1169_TO_1145: Record<string, string> = {
  'אנרגיה': 'אנרגיה',
  'שומנים': 'סך השומנים',
  'רוויים': 'חומצות שומן רוויות',
  'חד בלתי רווי': 'חומצות שומן חד בלתי רוויות',
  'רב בלתי רווי': 'חומצות שומן רב בלתי רוויות',
  'פחמימות': 'סך הפחמימות',
  'סוכרים': 'סוכרים',
  'כפיות סוכר': 'כפיות סוכר',
  'רב כוהליים': 'רב-כהליים',
  'עמילן': 'עמילנים',
  'סיבים': 'סיבים תזונתיים',
  'חלבונים': 'חלבונים',
  'חלבון': 'חלבונים',
  'נתרן': 'נתרן',
  'מלח נתרן': 'נתרן'
};

// Arabic translations for 1169 specific labels
export const STANDARD_1169_ARABIC_LABELS: Record<string, string> = {
  'אנרגיה': 'الطاقة',
  'שומנים': 'دهون',
  'רוויים': 'منها مشبعة',
  'חד בלתי רווי': 'أحادية غير مشبعة',
  'רב בלתי רווי': 'متعددة غير مشبعة',
  'פחמימות': 'كربوهيدرات',
  'סוכרים': 'منها سكريات',
  'כפיות סוכר': 'ملاعق صغيرة سكر',
  'רב כוהליים': 'بوليولات',
  'עמילן': 'نشا',
  'סיבים': 'ألياف',
  'חלבונים': 'بروتينات',
  'חלבון': 'بروتينات',
  'נתרן': 'صوديوم',
  'מלח נתרן': 'صوديوم',
  'ויטמינים ומינרלים': 'فيتامينات ومعادن'
};

// Nutrients that are strictly FORBIDDEN in Standard 1169 (EU 1169/2011 Article 30 closed positive list)
export const FORBIDDEN_1169_NUTRIENTS = new Set<string>([
  'כולסטרול',
  'cholesterol',
  'cholesterol_mg',
  'חומצות שומן טראנס',
  'טראנס',
  'שומן טראנס',
  'trans_fat',
  'trans_fat_g',
  'מים',
  'water_g'
]);

// Permitted vitamins and minerals in EU 1169 Annex XIII Part A
export const PERMITTED_1169_VITAMINS_MINERALS = new Set<string>([
  'ויטמין A', 'vitamin_a_mcg',
  'ויטמין D', 'vitamin_d_mcg',
  'ויטמין E', 'vitamin_e_mg',
  'ויטמין K', 'vitamin_k_mcg',
  'ויטמין C', 'vitamin_c_mg',
  'ויטמין B1 (תיאמין)', 'תיאמין', 'ויטמין B1', 'vitamin_b1_mg',
  'ויטמין B2 (ריבופלאבין)', 'ריבופלאבין', 'ויטמין B2', 'vitamin_b2_mg',
  'ויטמין B3 (ניאצין)', 'ניאצין', 'ויטמין B3', 'vitamin_b3_mg',
  'ויטמין B6', 'vitamin_b6_mg',
  'חומצה פולית', 'פולאט', 'ויטמין B9 (פולאט)', 'folic_acid_mcg', 'vitamin_b9_mcg',
  'ויטמין B12', 'vitamin_b12_mcg',
  'ביוטין', 'biotin_mcg',
  'חומצה פנטוטנית', 'ויטמין B5', 'pantothenic_acid_mg',
  'אשלגן', 'potassium_mg',
  'כלוריד', 'chloride_mg',
  'סידן', 'calcium_mg',
  'זרחן', 'phosphorus_mg',
  'מגנזיום', 'magnesium_mg',
  'ברזל', 'iron_mg',
  'אבץ', 'zinc_mg',
  'נחושת', 'copper_mg',
  'מנגן', 'manganese_mg',
  'פלואוריד', 'fluoride_mg',
  'סלניום', 'selenium_mcg',
  'כרום', 'chromium_mcg',
  'מוליבדן', 'molybdenum_mcg',
  'יוד', 'iodine_mcg'
]);

// Mandatory nutrients that must ALWAYS appear in Standard 1169
export const MANDATORY_1169_NUTRIENT_NAMES = new Set<string>([
  'אנרגיה',
  'שומנים',
  'רוויים',
  'פחמימות',
  'סוכרים',
  'חלבונים',
  'חלבון',
  'נתרן'
]);

/**
 * Returns display items correctly ordered and named for the chosen standard.
 */
export const getDisplayItemsForStandard = (
  standard: NutritionStandard,
  selectedNutrients: Set<string>
): LabelRequirement[] => {
  if (standard === '1169') {
    const selected1169 = new Set<string>();

    // Mandatory core nutrients always appear in 1169
    MANDATORY_1169_NUTRIENT_NAMES.forEach((name) => selected1169.add(name));

    selectedNutrients.forEach((name) => {
      // Discard forbidden nutrients under standard 1169 (cholesterol, trans fat, etc.)
      if (FORBIDDEN_1169_NUTRIENTS.has(name)) return;
      const mapped = MAP_1145_TO_1169[name] || name;
      if (FORBIDDEN_1169_NUTRIENTS.has(mapped)) return;
      selected1169.add(mapped);
    });

    if (selectedNutrients.has('כפיות סוכר') || selectedNutrients.has('sugar_teaspoons')) {
      selected1169.add('כפיות סוכר');
    }

    const reqs = STANDARD_1169_LABELING_REQUIREMENTS.filter((r) =>
      selected1169.has(r.item_he)
    ).sort((a, b) => a.priority - b.priority);

    // According to EU Regulation 1169/2011 Article 30(3), NO nutrients other than those
    // listed in the standard and permitted vitamins/minerals can appear in the nutrition declaration.
    const extraNutrients = Array.from(selected1169)
      .filter((name) => 
        !STANDARD_1169_LABELING_REQUIREMENTS.some((r) => r.item_he === name) &&
        !FORBIDDEN_1169_NUTRIENTS.has(name) &&
        PERMITTED_1169_VITAMINS_MINERALS.has(name)
      )
      .map((name) => {
        const original1145 = MAP_1169_TO_1145[name] || name;
        const nutrient = ALL_NUTRIENTS.find((n) => n.labelHe === original1145 || n.labelHe === name);
        return {
          priority: 99,
          code: nutrient?.id || name,
          item_he: name,
          item_en: nutrient?.labelEn || name,
          unit: nutrient?.unitHe || '',
          unit_basis: 'per_100g_or_100ml',
          status_he: 'רשות',
          status_en: 'OPTIONAL' as const,
          condition_he: 'ויטמין / מינרל מותר בתקן 1169',
          parent_item_he: null,
          parent_item_en: null,
          is_child: false,
          display_group: null,
          is_calculated: false,
          display_if: 'optional',
          threshold_rule: null,
          calculation_formula: null,
          calculation_description_he: null,
          rounding_rule: null,
          rounding_description_he: null
        };
      });

    return [...reqs, ...extraNutrients];
  } else {
    // Standard 1145
    const selected1145 = new Set<string>();
    selectedNutrients.forEach((name) => {
      const mapped = MAP_1169_TO_1145[name] || name;
      selected1145.add(mapped);
    });

    if (selectedNutrients.has('כפיות סוכר') || selectedNutrients.has('sugar_teaspoons')) {
      selected1145.add('כפיות סוכר');
    }

    const reqs = NUTRITION_LABELING_REQUIREMENTS.filter((r) =>
      selected1145.has(r.item_he)
    ).sort((a, b) => a.priority - b.priority);

    const extraNutrients = Array.from(selected1145)
      .filter((name) => !NUTRITION_LABELING_REQUIREMENTS.some((r) => r.item_he === name))
      .map((name) => {
        const nutrient = ALL_NUTRIENTS.find((n) => n.labelHe === name);
        return {
          priority: 99,
          code: nutrient?.id || name,
          item_he: name,
          item_en: nutrient?.labelEn || name,
          unit: nutrient?.unitHe || '',
          unit_basis: 'per_100g_or_100ml',
          status_he: 'רשות',
          status_en: 'OPTIONAL' as const,
          condition_he: '',
          parent_item_he: null,
          parent_item_en: null,
          is_child: false,
          display_group: null,
          is_calculated: false,
          display_if: 'optional',
          threshold_rule: null,
          calculation_formula: null,
          calculation_description_he: null,
          rounding_rule: null,
          rounding_description_he: null
        };
      });

    return [...reqs, ...extraNutrients];
  }
};

/**
 * Formats a value according to the specific standard rules.
 * For example, 1169 requires both kJ and kcal in the energy row.
 */
export const formatStandardNutrientValue = (
  standard: NutritionStandard,
  itemHe: string,
  rawVal: string | null,
  isArabicEnabled?: boolean
): string | null => {
  if (rawVal === null || rawVal === undefined) return null;

  if (standard === '1169') {
    if (itemHe === 'אנרגיה' || itemHe.startsWith('אנרגיה')) {
      const cleanVal = String(rawVal).replace(/[^\d.]/g, '');
      const kcal = parseFloat(cleanVal) || 0;
      return String(Math.round(kcal));
    }
  }

  return rawVal;
};

/**
 * Returns metadata and titles for the standard.
 */
export const getStandardMetadata = (standard: NutritionStandard, isLiquid: boolean) => {
  const liquidUnitHe = isLiquid ? 'מ"ל' : 'גרם';
  const liquidUnitShortHe = isLiquid ? 'מ"ל' : "גר'";
  const liquidUnitAr = isLiquid ? 'مل' : 'غرام';

  if (standard === '1169') {
    return {
      standardCode: '1169',
      badgeHe: 'תקן 1169 (אירופי / רפורמה)',
      badgeDescription: 'סדר אירופי: שומנים ← פחמימות ← סיבים ← חלבונים ← נתרן',
      tableHeaderHe: `מידע תזונתי ב-100 ${liquidUnitShortHe} מזון`,
      tableHeaderAr: `المعلومات الغذائية في 100 ${liquidUnitAr}`,
      mainTitleHe: 'סימון תזונתי',
      mainTitleAr: 'المعلومات الغذائية',
      energyUnitColumnHeader: 'קק"ל'
    };
  }

  return {
    standardCode: '1145',
    badgeHe: 'ת"י 1145 (ישראלי)',
    badgeDescription: 'סדר ישראלי ת"י 1145: שומנים ← נתרן ← פחמימות ← סיבים ← חלבונים',
    tableHeaderHe: `סימון תזונתי ב-100 ${liquidUnitHe} מזון`,
    tableHeaderAr: `بطاقة المعلومات الغذائية في 100 ${liquidUnitAr}`,
    mainTitleHe: 'סימון תזונתי',
    mainTitleAr: 'بطاقة المعلومات الغذائية',
    energyUnitColumnHeader: 'קק"ל'
  };
};

/**
 * Formats a nutrient label and unit string for display on nutrition labels.
 * Omits unit if it is 'כפיות' or if the nutrient is 'כפיות סוכר' (in both 1169 and 1145).
 * Ensures energy unit is always 'קלוריות' in both 1169 and 1145.
 */
export function formatNutrientNameWithUnit(itemHe: string, unitHe?: string): string {
  const cleanItemHe = String(itemHe).replace(/\s*\(כפיות\)/g, '').trim();
  if (!unitHe || unitHe === 'כפיות' || cleanItemHe === 'כפיות סוכר' || cleanItemHe.includes('כפיות סוכר')) {
    return cleanItemHe;
  }
  // Energy is always measured in calories (קק"ל) in both standards
  if (cleanItemHe === 'אנרגיה' || cleanItemHe.startsWith('אנרגיה')) {
    return 'אנרגיה (קק"ל)';
  }
  if (cleanItemHe.includes(`(${unitHe})`)) {
    return cleanItemHe;
  }
  return `${cleanItemHe} (${unitHe})`;
}

/**
 * Returns Arabic unit in parentheses if appropriate, or empty string if forbidden (like teaspoons).
 */
export function formatNutrientArabicUnit(itemHe: string, unitAr?: string, unitHe?: string): string {
  if (!unitAr || itemHe === 'כפיות סוכר' || itemHe.includes('כפיות סוכר') || unitHe === 'כפיות' || unitAr.includes('ملعقة')) {
    return '';
  }
  if (itemHe === 'אנרגיה' || itemHe.startsWith('אנרגיה')) {
    return '(سعرة حرارية)';
  }
  return `(${unitAr})`;
}

/**
 * Formats and rounds a nutrient value strictly according to Standard 1169
 * matching the Recipe Builder nutrition label implementation.
 */
export function format1169Nutrient(code: string, val: number | string | null | undefined): string {
  if (val === null || val === undefined) return '0';
  const num = typeof val === 'number' ? val : parseFloat(String(val));
  if (isNaN(num) || num === 0) return '0';

  if (code === 'energy_kcal' || code === 'energy' || code === 'אנרגיה' || code === 'אנרגיה (קק"ל)') {
    return Math.round(num).toString();
  }

  if (code === 'saturated_fat_g' || code === 'רוויים' || code === 'חומצות שומן רוויות' || code === 'שומן רווי') {
    if (num <= 0.1) return 'פחות מ-0.1';
    if (num > 10) return Math.round(num).toString();
    return num.toFixed(1);
  }

  if (code === 'sugar_teaspoons' || code === 'כפיות סוכר') {
    const whole = Math.floor(num);
    const frac = num - whole;
    if (frac <= 0.125) return whole.toString();
    if (frac <= 0.375) return (whole + 0.25).toString();
    if (frac <= 0.625) return (whole + 0.5).toString();
    if (frac <= 0.875) return (whole + 0.75).toString();
    return (whole + 1).toString();
  }

  if (code === 'salt_g' || code === 'מלח') {
    if (num < 0.01) return 'פחות מ-0.01';
    if (num < 0.5) return num.toFixed(2);
    if (num > 10) return Math.round(num).toString();
    return num.toFixed(2);
  }

  if (code === 'sodium_mg' || code === 'נתרן') {
    if (num < 5) return '0';
    if (num > 10) return Math.round(num).toString();
    return num.toFixed(1);
  }

  // Core macronutrients: fat, carbs, sugars, fiber, protein, polyols, starch
  if (num < 0.5) return '0';
  if (num > 10) return Math.round(num).toString();
  return num.toFixed(1);
}

