import { AllergenMaster, AllergenKeyword } from '../types';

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
    { keyword: 'שמן סויה מזוקק במלואו', is_exemption: true, notes: 'החרגה: שמן מזוקק מלא פטור מסימון' },
    { keyword: 'טוקופרול ממקור סויה', is_exemption: true, notes: 'החרגה: ויטמין E ממקור סויה פטור' },
    { keyword: 'פיטוסטרולים ממקור סויה', is_exemption: true, notes: 'החרגה רגולטורית' },
    { keyword: 'סטנול אסטר ממקור סויה', is_exemption: true, notes: 'החרגה רגולטורית' }
  ],
  '7': [
    { keyword: 'חלב', is_exemption: false, notes: 'כולל לקטוז' },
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
