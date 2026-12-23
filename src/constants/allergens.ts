import { AllergenMaster, AllergenKeyword } from '../types';

export interface SubAllergen {
  id: string;
  parentId: string;
  name_he: string;
  name_en: string;
  eu_ref_code: string;
}

export const ALLERGEN_SUB_ITEMS: Record<string, SubAllergen[]> = {
  '1': [
    { id: '1_wheat', parentId: '1', name_he: 'חיטה (גלוטן)', name_en: 'Wheat (gluten)', eu_ref_code: 'Annex II 1a' },
    { id: '1_spelt', parentId: '1', name_he: 'כוסמין (גלוטן)', name_en: 'Spelt (gluten)', eu_ref_code: 'Annex II 1b' },
    { id: '1_kamut', parentId: '1', name_he: 'קמוט (גלוטן)', name_en: 'Kamut (gluten)', eu_ref_code: 'Annex II 1c' },
    { id: '1_rye', parentId: '1', name_he: 'שיפון (גלוטן)', name_en: 'Rye (gluten)', eu_ref_code: 'Annex II 1d' },
    { id: '1_barley', parentId: '1', name_he: 'שעורה (גלוטן)', name_en: 'Barley (gluten)', eu_ref_code: 'Annex II 1e' },
    { id: '1_oats', parentId: '1', name_he: 'שיבולת שועל (גלוטן)', name_en: 'Oats (gluten)', eu_ref_code: 'Annex II 1f' }
  ],
  '8': [
    { id: '8_almond', parentId: '8', name_he: 'שקד', name_en: 'Almond', eu_ref_code: 'Annex II 8a' },
    { id: '8_hazelnut', parentId: '8', name_he: 'אגוז לוז', name_en: 'Hazelnut', eu_ref_code: 'Annex II 8b' },
    { id: '8_walnut', parentId: '8', name_he: 'אגוז מלך', name_en: 'Walnut', eu_ref_code: 'Annex II 8c' },
    { id: '8_cashew', parentId: '8', name_he: 'אגוז קשיו', name_en: 'Cashew', eu_ref_code: 'Annex II 8d' },
    { id: '8_pecan', parentId: '8', name_he: 'אגוז פקאן', name_en: 'Pecan', eu_ref_code: 'Annex II 8e' },
    { id: '8_brazil', parentId: '8', name_he: 'אגוז ברזיל', name_en: 'Brazil nut', eu_ref_code: 'Annex II 8f' },
    { id: '8_pistachio', parentId: '8', name_he: 'פיסטוק', name_en: 'Pistachio', eu_ref_code: 'Annex II 8g' },
    { id: '8_macadamia', parentId: '8', name_he: 'אגוז מקדמיה', name_en: 'Macadamia', eu_ref_code: 'Annex II 8h' }
  ]
};

export const ANNEX_II_ALLERGENS: (Omit<AllergenMaster, 'id'> & { id: string })[] = [
  { id: '1', name_he: 'דגנים המכילים גלוטן', name_en: 'Cereals containing gluten', eu_ref_code: 'Annex II 1', is_active: true },
  { id: '2', name_he: 'סרטנים', name_en: 'Crustaceans', eu_ref_code: 'Annex II 2', is_active: true },
  { id: '3', name_he: 'ביצים', name_en: 'Eggs', eu_ref_code: 'Annex II 3', is_active: true },
  { id: '4', name_he: 'דגים', name_en: 'Fish', eu_ref_code: 'Annex II 4', is_active: true },
  { id: '5', name_he: 'בוטנים', name_en: 'Peanuts', eu_ref_code: 'Annex II 5', is_active: true },
  { id: '6', name_he: 'סויה', name_en: 'Soybeans', eu_ref_code: 'Annex II 6', is_active: true },
  { id: '7', name_he: 'חלב', name_en: 'Milk', eu_ref_code: 'Annex II 7', is_active: true },
  { id: '8', name_he: 'אגוזים', name_en: 'Nuts', eu_ref_code: 'Annex II 8', is_active: true },
  { id: '9', name_he: 'סלרי', name_en: 'Celery', eu_ref_code: 'Annex II 9', is_active: true },
  { id: '10', name_he: 'חרדל', name_en: 'Mustard', eu_ref_code: 'Annex II 10', is_active: true },
  { id: '11', name_he: 'שומשום', name_en: 'Sesame seeds', eu_ref_code: 'Annex II 11', is_active: true },
  { id: '12', name_he: 'גופרית דו-חמצנית וסולפיטים', name_en: 'Sulphur dioxide and sulphites', eu_ref_code: 'Annex II 12', is_active: true },
  { id: '13', name_he: 'תורמוס (לופין)', name_en: 'Lupin', eu_ref_code: 'Annex II 13', is_active: true },
  { id: '14', name_he: 'רכיכות', name_en: 'Molluscs', eu_ref_code: 'Annex II 14', is_active: true }
];

export const INITIAL_ALLERGEN_KEYWORDS: Record<string, Omit<AllergenKeyword, 'allergen_id' | 'id'>[]> = {
  '1': [
    { keyword: 'חיטה', is_exemption: false, notes: 'כולל כוסמין וחיטת קמוט' },
    { keyword: 'כוסמין', is_exemption: false, notes: 'סוג של חיטה' },
    { keyword: 'קמוט', is_exemption: false, notes: 'סוג של חיטה' },
    { keyword: 'שיפון', is_exemption: false, notes: 'דגן מכיל גלוטן' },
    { keyword: 'שעורה', is_exemption: false, notes: 'דגן מכיל גלוטן' },
    { keyword: 'שיבולת שועל', is_exemption: false, notes: 'דגן מכיל גלוטן' },
    { keyword: 'סירופ גלוקוז מבוסס חיטה', is_exemption: true, notes: 'החרגה: כולל דקסטרוז' },
    { keyword: 'מלטודקסטרין מבוסס חיטה', is_exemption: true, notes: 'החרגה רגולטורית' },
    { keyword: 'סירופ גלוקוז מבוסס שעורה', is_exemption: true, notes: 'החרגה רגולטורית' },
    { keyword: 'תזקיקים חקלאיים לייצור אלכוהול', is_exemption: true, notes: 'החרגה: כולל אתיל אלכוהול ממקור חקלאי' }
  ],
  '2': [
    { keyword: 'סרטן', is_exemption: false, notes: 'כולל סרטן ים, סרטן נחלים' },
    { keyword: 'לובסטר', is_exemption: false, notes: 'סרטן' },
    { keyword: 'חסילון', is_exemption: false, notes: 'שרימפס' },
    { keyword: 'קריל', is_exemption: false, notes: 'סרטן קטן' }
  ],
  '3': [
    { keyword: 'ביצה', is_exemption: false, notes: 'ביצי תרנגולת ובעלי כנף' },
    { keyword: 'אלבומין', is_exemption: false, notes: 'חלבון ביצה' },
    { keyword: 'חלמון', is_exemption: false, notes: 'חלק מהביצה' },
    { keyword: 'ליזוזים', is_exemption: false, notes: 'מופק מביצה (למעט ביין)' }
  ],
  '4': [
    { keyword: 'דג', is_exemption: false, notes: 'כל סוגי הדגים' },
    { keyword: 'ג\'לטין דגים', is_exemption: true, notes: 'החרגה: כנושא לויטמינים או מייצב בבירה/יין' },
    { keyword: 'איסינגלאס', is_exemption: true, notes: 'Isinglass - החרגה לשימוש בבירה ויין בלבד' }
  ],
  '5': [
    { keyword: 'בוטן', is_exemption: false, notes: 'אלרגן בסיס' },
    { keyword: 'שמן בוטנים', is_exemption: false, notes: 'שמן בוטנים מחייב סימון' }
  ],
  '6': [
    { keyword: 'סויה', is_exemption: false, notes: 'אלרגן בסיס' },
    { keyword: 'חלב סויה', is_exemption: false, notes: 'משקה/חלב סויה' },
    { keyword: 'משקה סויה', is_exemption: false, notes: 'משקה סויה' },
    { keyword: 'טופו', is_exemption: false, notes: 'מופק מסויה' },
    { keyword: 'מעדן סויה', is_exemption: false, notes: 'מעדן סויה' },
    { keyword: 'רוטב סויה', is_exemption: false, notes: 'רוטב סויה' },
    { keyword: 'שמן סויה מזוקק במלואו', is_exemption: true, notes: 'החרגה: שמן מזוקק מלא פטור מסימון' },
    { keyword: 'טוקופרול ממקור סויה', is_exemption: true, notes: 'החרגה: ויטמין E ממקור סויה פטור' },
    { keyword: 'פיטוסטרולים ממקור סויה', is_exemption: true, notes: 'החרגה רגולטורית' },
    { keyword: 'סטנול אסטר ממקור סויה', is_exemption: true, notes: 'החרגה רגולטורית' }
  ],
  '7': [
    { keyword: 'חלב', is_exemption: false, notes: 'כולל לקטוז' },
    { keyword: 'מוצר חלב', is_exemption: false, notes: 'מוצרי חלב' },
    { keyword: 'מוצרי חלב', is_exemption: false, notes: 'מוצרי חלב' },
    { keyword: 'מצור חלב', is_exemption: false, notes: 'שגיאת כתיב נפוצה - מוצר חלב' },
    { keyword: 'גבינה', is_exemption: false, notes: 'מוצרי גבינה' },
    { keyword: 'שמנת', is_exemption: false, notes: 'מוצרי שמנת' },
    { keyword: 'חמאה', is_exemption: false, notes: 'חמאת חלב' },
    { keyword: 'יוגורט', is_exemption: false, notes: 'מוצרי יוגורט' },
    { keyword: 'אבקת חלב', is_exemption: false, notes: 'אבקת חלב' },
    { keyword: 'שוקולד חלב', is_exemption: false, notes: 'שוקולד חלב' },
    { keyword: 'לקטוז', is_exemption: false, notes: 'סוכר חלב' },
    { keyword: 'קזאין', is_exemption: false, notes: 'חלבון חלב' },
    { keyword: 'מי גבינה', is_exemption: false, notes: 'חלבון חלב' },
    { keyword: 'תזקיקים לייצור אלכוהול מחלב', is_exemption: true, notes: 'החרגה רגולטורית' },
    { keyword: 'לקטיטול', is_exemption: true, notes: 'Lactitol - החרגה רגולטורית' }
  ],
  '8': [
    { keyword: 'שקד', is_exemption: false, notes: 'Amygdalus communis L.' },
    { keyword: 'אגוז לוז', is_exemption: false, notes: 'Corylus avellana' },
    { keyword: 'אגוז מלך', is_exemption: false, notes: 'Juglans regia' },
    { keyword: 'אגוז קשיו', is_exemption: false, notes: 'Anacardium occidentale' },
    { keyword: 'אגוז פקאן', is_exemption: false, notes: 'Carya illinoinensis' },
    { keyword: 'אגוז ברזיל', is_exemption: false, notes: 'Bertholletia excelsa' },
    { keyword: 'פיסטוק', is_exemption: false, notes: 'Pistacia vera' },
    { keyword: 'אגוז מקדמיה', is_exemption: false, notes: 'Macadamia ternifolia' },
    { keyword: 'תזקיקים לייצור אלכוהול מאגוזים', is_exemption: true, notes: 'החרגה רגולטורית' }
  ],
  '9': [
    { keyword: 'סלרי', is_exemption: false, notes: 'כולל שורש וגבעול' },
    { keyword: 'כרפס', is_exemption: false, notes: 'שם נרדף לסלרי' }
  ],
  '10': [
    { keyword: 'חרדל', is_exemption: false, notes: 'זרעים, אבקה או שמן' }
  ],
  '11': [
    { keyword: 'שומשום', is_exemption: false, notes: 'זרעים או שמן' },
    { keyword: 'טחינה', is_exemption: false, notes: 'מופק משומשום' }
  ],
  '12': [
    { keyword: 'סולפיט', is_exemption: false, notes: 'בריכוז מעל 10 מ"ג לק"ג או ליטר' },
    { keyword: 'גופרית דו-חמצנית', is_exemption: false, notes: 'E220-E228' }
  ],
  '13': [
    { keyword: 'תורמוס', is_exemption: false, notes: 'אלרגן בסיס' }
  ],
  '14': [
    { keyword: 'רכיכה', is_exemption: false, notes: 'כולל חלזונות, צדפות, תמנונים' },
    { keyword: 'דיונון', is_exemption: false, notes: 'רכיכה' },
    { keyword: 'תמנון', is_exemption: false, notes: 'רכיכה' },
    { keyword: 'צדפה', is_exemption: false, notes: 'רכיכה' }
  ]
};

/**
 * Resolves a list of raw allergen IDs from workspace risk sources into expanded IDs for "may contain".
 * If specific sub-allergens were selected (e.g. only walnut and pecan), ONLY those specific sub-allergens
 * will be included, and NOT all sub-allergens!
 * If the whole category was selected (all sub-allergens, or the parent without any specific sub-allergen),
 * all sub-allergens are included.
 */
export function expandWorkspaceAllergenIds(rawIds: string[]): string[] {
  const result = new Set<string>();
  const rawSet = new Set(rawIds);

  // 1. Tree nuts ('8')
  const nutSubs = ALLERGEN_SUB_ITEMS['8']?.map(s => s.id) || [];
  const selectedNuts = nutSubs.filter(subId => rawSet.has(subId));

  if (selectedNuts.length > 0) {
    // Specific sub-allergens were selected! ONLY add those selected
    selectedNuts.forEach(id => result.add(id));
    if (selectedNuts.length === nutSubs.length) {
      result.add('8');
    }
  } else if (rawSet.has('8')) {
    // Parent '8' selected without any specific sub-allergens chosen -> all nuts
    result.add('8');
    nutSubs.forEach(id => result.add(id));
  }

  // 2. Cereals containing gluten ('1')
  const cerealSubs = ALLERGEN_SUB_ITEMS['1']?.map(s => s.id) || [];
  const selectedCereals = cerealSubs.filter(subId => rawSet.has(subId));

  if (selectedCereals.length > 0) {
    // Specific cereals were selected! ONLY add those selected
    selectedCereals.forEach(id => result.add(id));
    if (selectedCereals.length === cerealSubs.length) {
      result.add('1');
    }
  } else if (rawSet.has('1')) {
    // Parent '1' selected without any specific sub-allergens chosen -> all gluten cereals
    result.add('1');
    cerealSubs.forEach(id => result.add(id));
  }

  // 3. All other allergens (not '1', '8', and not prefixed with 1_ or 8_)
  rawIds.forEach(id => {
    if (id !== '1' && id !== '8' && !id.startsWith('1_') && !id.startsWith('8_')) {
      result.add(id);
    }
  });

  return Array.from(result);
}
