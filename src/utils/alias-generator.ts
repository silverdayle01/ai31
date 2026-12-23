
import { COMMON_TRANSLATIONS } from './food-search';

// Professional food terminology mappings
const INGREDIENT_MAP: Record<string, { he: string, gender: 'm' | 'f', isProduce?: boolean, isPlural?: boolean }> = {
  'egg': { he: 'ביצה', gender: 'f' },
  'eggs': { he: 'ביצים', gender: 'f', isPlural: true },
  'chicken': { he: 'עוף', gender: 'm' },
  'beef': { he: 'בקר', gender: 'm' },
  'pork': { he: 'חזיר', gender: 'm' },
  'fish': { he: 'דג', gender: 'm' },
  'milk': { he: 'חלב', gender: 'm' },
  'cheese': { he: 'גבינה', gender: 'f' },
  'yogurt': { he: 'יוגורט', gender: 'm' },
  'butter': { he: 'חמאה', gender: 'f' },
  'oil': { he: 'שמן', gender: 'm' },
  'flour': { he: 'קמח', gender: 'm' },
  'bread': { he: 'לחם', gender: 'm' },
  'rice': { he: 'אורז', gender: 'm' },
  'pasta': { he: 'פסטה', gender: 'f' },
  'chickpeas': { he: 'חומוס', gender: 'm', isProduce: true },
  'garbanzo': { he: 'חומוס', gender: 'm', isProduce: true },
  'lentils': { he: 'עדשים', gender: 'f', isProduce: true, isPlural: true },
  'beans': { he: 'שעועית', gender: 'f', isProduce: true },
  'peas': { he: 'אפונה', gender: 'f', isProduce: true },
  'corn': { he: 'תירס', gender: 'm', isProduce: true },
  'potato': { he: 'תפוח אדמה', gender: 'm', isProduce: true },
  'tomato': { he: 'עגבנייה', gender: 'f', isProduce: true },
  'tomatoes': { he: 'עגבניות', gender: 'f', isProduce: true, isPlural: true },
  'onion': { he: 'בצל', gender: 'm', isProduce: true },
  'garlic': { he: 'שום', gender: 'm', isProduce: true },
  'pepper': { he: 'פלפל', gender: 'm', isProduce: true },
  'capsicum': { he: 'פלפל', gender: 'm', isProduce: true },
  'cucumber': { he: 'מלפפון', gender: 'm', isProduce: true },
  'carrot': { he: 'גזר', gender: 'm', isProduce: true },
  'zucchini': { he: 'קישוא', gender: 'm', isProduce: true },
  'squash': { he: 'דלעת', gender: 'f', isProduce: true },
  'eggplant': { he: 'חציל', gender: 'm', isProduce: true },
  'cabbage': { he: 'כרוב', gender: 'm', isProduce: true },
  'cauliflower': { he: 'כרובית', gender: 'f', isProduce: true },
  'broccoli': { he: 'ברוקולי', gender: 'm', isProduce: true },
  'spinach': { he: 'תרד', gender: 'm', isProduce: true },
  'lettuce': { he: 'חסה', gender: 'f', isProduce: true },
  'kale': { he: 'קייל', gender: 'm', isProduce: true },
  'arugula': { he: 'ארוגולה', gender: 'f', isProduce: true },
  'parsley': { he: 'פטרוזיליה', gender: 'f', isProduce: true },
  'cilantro': { he: 'כוסברה', gender: 'f', isProduce: true },
  'coriander': { he: 'כוסברה', gender: 'f', isProduce: true },
  'dill': { he: 'שמיר', gender: 'm', isProduce: true },
  'basil': { he: 'בזיליקום', gender: 'm', isProduce: true },
  'mint': { he: 'נענע', gender: 'f', isProduce: true },
  'rosemary': { he: 'רוזמרין', gender: 'm', isProduce: true },
  'thyme': { he: 'טימין', gender: 'm', isProduce: true },
  'oregano': { he: 'אורגנו', gender: 'm', isProduce: true },
  'sage': { he: 'מרווה', gender: 'f', isProduce: true },
  'chives': { he: 'עירית', gender: 'f', isProduce: true },
  'scallion': { he: 'בצל ירוק', gender: 'm', isProduce: true },
  'leek': { he: 'כרישה', gender: 'f', isProduce: true },
  'celery': { he: 'סלרי', gender: 'm', isProduce: true },
  'fennel': { he: 'שומר', gender: 'm', isProduce: true },
  'radish': { he: 'צנון', gender: 'm', isProduce: true },
  'beet': { he: 'סלק', gender: 'm', isProduce: true },
  'turnip': { he: 'לפת', gender: 'f', isProduce: true },
  'parsnip': { he: 'פסטרנק', gender: 'm', isProduce: true },
  'kohlrabi': { he: 'קולרבי', gender: 'm', isProduce: true },
  'ginger': { he: 'ג\'ינג\'ר', gender: 'm', isProduce: true },
  'turmeric': { he: 'כורכום', gender: 'm', isProduce: true },
  'shallot': { he: 'שאלוט', gender: 'm', isProduce: true },
  'apple': { he: 'תפוח', gender: 'm', isProduce: true },
  'banana': { he: 'בננה', gender: 'f', isProduce: true },
  'orange': { he: 'תפוז', gender: 'm', isProduce: true },
  'lemon': { he: 'לימון', gender: 'm', isProduce: true },
  'sweet potato': { he: 'בטטה', gender: 'f', isProduce: true },
  'tahini': { he: 'טחינה', gender: 'f' },
  'sesame': { he: 'שומשום', gender: 'm' },
  'olive oil': { he: 'שמן זית', gender: 'm' },
  'canola oil': { he: 'שמן קנולה', gender: 'm' },
  'sunflower oil': { he: 'שמן חמניות', gender: 'm' },
  'soybean oil': { he: 'שמן סויה', gender: 'm' },
  'palm oil': { he: 'שמן דקלים', gender: 'm' },
  'coconut oil': { he: 'שמן קוקוס', gender: 'm' },
  'corn oil': { he: 'שמן תירס', gender: 'm' },
  'peanut oil': { he: 'שמן בוטנים', gender: 'm' },
  'avocado oil': { he: 'שמן אבוקדו', gender: 'm' },
  'grapeseed oil': { he: 'שמן זרעי ענבים', gender: 'm' },
  'flaxseed oil': { he: 'שמן פשתן', gender: 'm' },
  'sesame oil': { he: 'שמן שומשום', gender: 'm' },
  'pistachio': { he: 'פיסטוק', gender: 'm' },
  'cashew': { he: 'קשיו', gender: 'm' },
  'walnut': { he: 'אגוז מלך', gender: 'm' },
  'pecan': { he: 'פקאן', gender: 'm' },
  'almond': { he: 'שקד', gender: 'm' },
  'hazelnut': { he: 'אגוז לוז', gender: 'm' },
  'macadamia': { he: 'מקדמיה', gender: 'f' },
  'brazil nut': { he: 'אגוז ברזיל', gender: 'm' },
  'pine nut': { he: 'צנובר', gender: 'm' },
  'peanut': { he: 'בוטן', gender: 'm' },
  'sunflower seed': { he: 'גרעין חמניה', gender: 'm' },
  'pumpkin seed': { he: 'גרעין דלעת', gender: 'm' },
  'flaxseed': { he: 'זרעי פשתן', gender: 'm', isPlural: true },
  'chia seed': { he: 'זרעי צ\'יה', gender: 'm', isPlural: true },
  'poppy seed': { he: 'פרג', gender: 'm' },
  'buckwheat': { he: 'כוסמת', gender: 'f' },
  'quinoa': { he: 'קינואה', gender: 'f' },
  'millet': { he: 'דוחן', gender: 'm' },
  'spelt': { he: 'כוסמין', gender: 'm' },
  'rye': { he: 'שיפון', gender: 'm' },
  'barley': { he: 'שעורה', gender: 'f' },
  'oat': { he: 'שיבולת שועל', gender: 'f' },
  'wheat': { he: 'חיטה', gender: 'f' },
  'soy': { he: 'סויה', gender: 'f' },
  'lentil': { he: 'עדשים', gender: 'f', isPlural: true },
  'bean': { he: 'שעועית', gender: 'f' },
  'pea': { he: 'אפונה', gender: 'f' },
  'chickpea': { he: 'חומוס', gender: 'm' },
  'fava bean': { he: 'פול', gender: 'm' },
  'green bean': { he: 'שעועית ירוקה', gender: 'f' },
  'yellow bean': { he: 'שעועית צהובה', gender: 'f' },
  'wax bean': { he: 'שעועית צהובה', gender: 'f' },
  'snap bean': { he: 'שעועית ירוקה', gender: 'f' },
  'string bean': { he: 'שעועית ירוקה', gender: 'f' },
  'edamame': { he: 'אדממה', gender: 'm' },
  'tofu': { he: 'טופו', gender: 'm' },
  'tempeh': { he: 'טמפה', gender: 'm' },
  'seitan': { he: 'סייטן', gender: 'm' },
  'miso': { he: 'מיסו', gender: 'm' },
  'honey': { he: 'דבש', gender: 'm' },
  'maple syrup': { he: 'סירופ מייפל', gender: 'm' },
  'agave nectar': { he: 'סירופ אגבה', gender: 'm' },
  'date syrup': { he: 'סילאן', gender: 'm' },
  'coconut water': { he: 'מי קוקוס', gender: 'm', isPlural: true },
  'coconut milk': { he: 'חלב קוקוס', gender: 'm' },
  'coconut cream': { he: 'קרם קוקוס', gender: 'm' },
  'coconut': { he: 'קוקוס', gender: 'm' },
  'rose water': { he: 'מי ורדים', gender: 'm', isPlural: true },
  'waterchestnuts': { he: 'ערמוני מים', gender: 'm', isPlural: true },
  'waterchestnut': { he: 'ערמוני מים', gender: 'm', isPlural: true },
  'watercress': { he: 'גרגיר נחלים', gender: 'm' },
  'watermelon': { he: 'אבטיח', gender: 'm', isProduce: true },
  'sugar': { he: 'סוכר', gender: 'm' },
  'salt': { he: 'מלח', gender: 'm' },
  'water': { he: 'מים', gender: 'm' },
  'hummus': { he: 'חומוס', gender: 'm' },
};

// Israeli Market Variety Mappings
const MARKET_VARIETY_MAP: Record<string, Record<string, string>> = {
  'tomato': {
    'grape': 'שרי תמר',
    'cherry': 'שרי',
    'plum': 'תמר',
    'roma': 'רומה',
  },
  'tomatoes': {
    'grape': 'שרי תמר',
    'cherry': 'שרי',
    'plum': 'תמר',
    'roma': 'רומה',
  },
  'pepper': {
    'bell': 'גמבה',
    'sweet': 'מתוק',
    'hot': 'חריף',
    'chili': 'חריף',
    'red': 'אדום',
    'yellow': 'צהוב',
    'orange': 'כתום',
    'green': 'ירוק',
  },
  'squash': {
    'butternut': 'דלורית',
    'winter': 'חורף',
    'summer': 'קיץ',
  },
  'potato': {
    'sweet': 'בטטה',
    'red': 'אדום',
    'white': 'לבן',
  },
  'onion': {
    'red': 'סגול',
    'purple': 'סגול',
    'green': 'ירוק',
    'spring': 'ירוק',
    'white': 'לבן',
  },
  'beans': {
    'green': 'ירוקה',
    'snap': 'ירוקה',
    'yellow': 'צהובה',
    'wax': 'צהובה',
    'fava': 'פול',
    'broad': 'פול',
    'garbanzo': 'חומוס',
    'kidney': 'אדומה',
  },
  'lentils': {
    'red': 'אדומות',
    'green': 'ירוקות',
    'brown': 'חומות',
    'black': 'שחורות',
  },
  'cheese': {
    'parmesan': 'פרמזן',
    'cheddar': 'צ\'דר',
    'mozzarella': 'מוצרלה',
    'feta': 'פטה',
    'ricotta': 'ריקוטה',
    'cottage': 'קוטג\'',
    'cream': 'שמנת',
    'blue': 'כחולה',
    'swiss': 'שוויצרית',
    'gouda': 'גאודה',
    'goat': 'עיזים',
    'sheep': 'כבשים',
    'hard': 'קשה',
    'soft': 'רכה',
    'yellow': 'צהובה',
    'white': 'לבנה',
    'american': 'אמריקאית',
    'pasteurized process': 'מותכת',
  },
  'milk': {
    'soy': 'סויה',
    'almond': 'שקדים',
    'oat': 'שיבולת שועל',
    'coconut': 'קוקוס',
    'rice': 'אורז',
    'cashew': 'קשיו',
  },
  'yogurt': {
    'greek': 'יווני',
    'soy': 'סויה',
    'goat': 'עיזים',
    'sheep': 'כבשים',
  },
  'bread': {
    'white': 'לבן',
    'whole wheat': 'חיטה מלאה',
    'rye': 'שיפון',
    'sourdough': 'מחמצת',
  },
  'pasta': {
    'spaghetti': 'ספגטי',
    'penne': 'פנה',
    'fusilli': 'פוזילי',
    'lasagna': 'לזניה',
  },
  'fish': {
    'salmon': 'סלמון',
    'tuna': 'טונה',
    'cod': 'קוד',
    'tilapia': 'אמנון',
    'trout': 'פורל',
    'sardine': 'סרדין',
    'mackerel': 'מקרל',
    'sea bass': 'לברק',
  },
  'beef': {
    'roast': 'צלי',
    'steak': 'סטייק',
    'fillet': 'פילה',
    'sirloin': 'סינטה',
    'rib': 'צלעות',
    'brisket': 'חזה',
  }
};

const ADJECTIVE_INFLECTIONS: Record<string, { m: string, f: string, pm?: string, pf?: string }> = {
  'מלוח': { m: 'מלוח', f: 'מלוחה', pm: 'מלוחים', pf: 'מלוחות' },
  'לא מלוח': { m: 'לא מלוח', f: 'לא מלוחה', pm: 'לא מלוחים', pf: 'לא מלוחות' },
  'ללא מלח': { m: 'ללא מלח', f: 'ללא מלח', pm: 'ללא מלח', pf: 'ללא מלח' },
  'ממותק': { m: 'ממותק', f: 'ממותקת', pm: 'ממותקים', pf: 'ממותקות' },
  'ללא סוכר': { m: 'ללא סוכר', f: 'ללא סוכר', pm: 'ללא סוכר', pf: 'ללא סוכר' },
  'טבעי': { m: 'טבעי', f: 'טבעית', pm: 'טבעיים', pf: 'טבעיות' },
  'מעושן': { m: 'מעושן', f: 'מעושנת', pm: 'מעושנים', pf: 'מעושנות' },
  'כבוש': { m: 'כבוש', f: 'כבושה', pm: 'כבושים', pf: 'כבושות' },
  'מושרה': { m: 'מושרה', f: 'מושרית', pm: 'מושרים', pf: 'מושריות' },
  'מיובש': { m: 'מיובש', f: 'מיובשת', pm: 'מיובשים', pf: 'מיובשות' },
  'יבש': { m: 'יבש', f: 'יבשה', pm: 'יבשים', pf: 'יבשות' },
  'משומר': { m: 'משומר', f: 'משומרת', pm: 'משומרים', pf: 'משומרות' },
  'קפוא': { m: 'קפוא', f: 'קפואה', pm: 'קפואים', pf: 'קפואות' },
  'טרי': { m: 'טרי', f: 'טריה', pm: 'טריים', pf: 'טריות' },
  'חי': { m: 'חי', f: 'חיה', pm: 'חיים', pf: 'חיות' },
  'נא': { m: 'נא', f: 'נאה', pm: 'נאים', pf: 'נאות' },
  'קלוי': { m: 'קלוי', f: 'קלויה', pm: 'קלויים', pf: 'קלויות' },
  'מבושל': { m: 'מבושל', f: 'מבושלת', pm: 'מבושלים', pf: 'מבושלות' },
  'אפוי': { m: 'אפוי', f: 'אפויה', pm: 'אפויים', pf: 'אפויות' },
  'מטוגן': { m: 'מטוגן', f: 'מטוגנת', pm: 'מטוגנים', pf: 'מטוגנות' },
  'טחון': { m: 'טחון', f: 'טחונה', pm: 'טחונים', pf: 'טחונות' },
  'קצוץ': { m: 'קצוץ', f: 'קצוצה', pm: 'קצוצים', pf: 'קצוצות' },
  'שטוף': { m: 'שטוף', f: 'שטופה', pm: 'שטופים', pf: 'שטופות' },
  'מסונן': { m: 'מסונן', f: 'מסוננת', pm: 'מסוננים', pf: 'מסוננות' },
  'מסחרי': { m: 'מסחרי', f: 'מסחרית', pm: 'מסחריים', pf: 'מסחריות' },
  'שלם': { m: 'שלם', f: 'שלמה', pm: 'שלמים', pf: 'שלמות' },
  'חצוי': { m: 'חצוי', f: 'חצויה', pm: 'חצויים', pf: 'חצויות' },
  'פרוס': { m: 'פרוס', f: 'פרוסה', pm: 'פרוסים', pf: 'פרוסות' },
  'חתוך לקוביות': { m: 'חתוך לקוביות', f: 'חתוכה לקוביות', pm: 'חתוכים לקוביות', pf: 'חתוכות לקוביות' },
  'מגורד': { m: 'מגורד', f: 'מגורדת', pm: 'מגורדים', pf: 'מגורדות' },
  'קלוף': { m: 'קלוף', f: 'קלופה', pm: 'קלופים', pf: 'קלופות' },
  'חתוך': { m: 'חתוך', f: 'חתוכה', pm: 'חתוכים', pf: 'חתוכות' },
  'מוכן לשימוש': { m: 'מוכן לשימוש', f: 'מוכנה לשימוש', pm: 'מוכנים לשימוש', pf: 'מוכנות לשימוש' },
  'מחוטא': { m: 'מחוטא', f: 'מחוטאת', pm: 'מחוטאים', pf: 'מחוטאות' },
  'מוכן לבישול': { m: 'מוכן לבישול', f: 'מוכנה לבישול', pm: 'מוכנים לבישול', pf: 'מוכנות לבישול' },
  'מוכן להגשה': { m: 'מוכן להגשה', f: 'מוכנה להגשה', pm: 'מוכנים להגשה', pf: 'מוכנות להגשה' },
  'דל שומן': { m: 'דל שומן', f: 'דלת שומן', pm: 'דלי שומן', pf: 'דלות שומן' },
  'ללא שומן': { m: 'ללא שומן', f: 'ללא שומן', pm: 'ללא שומן', pf: 'ללא שומן' },
  'מופחת שומן': { m: 'מופחת שומן', f: 'מופחתת שומן', pm: 'מופחתי שומן', pf: 'מופחתות שומן' },
  'דל נתרן': { m: 'דל נתרן', f: 'דלת נתרן', pm: 'דלי נתרן', pf: 'דלות נתרן' },
  'מועשר': { m: 'מועשר', f: 'מועשרת', pm: 'מועשרים', pf: 'מועשרות' },
  'מועשר בוויטמין D': { m: 'מועשר בוויטמין D', f: 'מועשרת בוויטמין D', pm: 'מועשרים בוויטמין D', pf: 'מועשרות בוויטמין D' },
  'מועשר בוויטמין A': { m: 'מועשר בוויטמין A', f: 'מועשרת בוויטמין A', pm: 'מועשרים בוויטמין A', pf: 'מועשרות בוויטמין A' },
  'מפוסטר': { m: 'מפוסטר', f: 'מפוסטרת', pm: 'מפוסטרים', pf: 'מפוסטרות' },
  'מותכת': { m: 'מותכת', f: 'מותכת', pm: 'מותכות', pf: 'מותכות' },
  'מותך': { m: 'מותך', f: 'מותכת', pm: 'מותכים', pf: 'מותכות' },
  'אמריקאית': { m: 'אמריקאי', f: 'אמריקאית', pm: 'אמריקאים', pf: 'אמריקאיות' },
  'מעובד': { m: 'מעובד', f: 'מעובדת', pm: 'מעובדים', pf: 'מעובדות' },
};

const PART_MAP: Record<string, string> = {
  'yolk': 'חלמון',
  'white': 'חלבון',
  'albumen': 'חלבון',
  'breast': 'חזה',
  'thigh': 'ירך',
  'wing': 'כנף',
  'drumstick': 'שוק',
  'leg': 'כרעיים',
  'leaves': 'עלי',
  'leaf': 'עלה',
  'seeds': 'גרגירים',
  'seed': 'גרגיר',
  'kernel': 'גרעין',
  'kernels': 'גרעינים',
  'whole': 'שלם',
  'half': 'חצוי',
  'halves': 'חצויים',
  'skin': 'עור',
  'peel': 'קליפה',
  'pulp': 'ציפה',
};

const PROCESSING_MAP: Record<string, { formal: string, common: string[], isPowder?: boolean }> = {
  'dried': { formal: 'מיובש', common: ['אבקה', 'מיובשת'], isPowder: true },
  'dry': { formal: 'יבש', common: ['אבקה'], isPowder: true },
  'canned': { formal: 'משומר', common: ['בשימורים'] },
  'tinned': { formal: 'משומר', common: ['בשימורים'] },
  'frozen': { formal: 'קפוא', common: ['מהקפאה'] },
  'fresh': { formal: 'טרי', common: [] },
  'raw': { formal: 'טרי', common: ['חי', 'נא'] },
  'roasted': { formal: 'קלוי', common: ['קלויה'] },
  'toasted': { formal: 'קלוי', common: ['קלויה'] },
  'boiled': { formal: 'מבושל', common: ['במים'] },
  'cooked': { formal: 'מבושל', common: ['מבושלת'] },
  'baked': { formal: 'אפוי', common: ['אפויה'] },
  'fried': { formal: 'מטוגן', common: ['מטוגנת'] },
  'ground': { formal: 'טחון', common: ['טחונים', 'אבקה'] },
  'minced': { formal: 'טחון', common: ['קצוץ'] },
  'milled': { formal: 'טחון', common: ['קמח'] },
  'dehydrated': { formal: 'מיובש', common: ['אבקה'], isPowder: true },
  'rinsed': { formal: 'שטוף', common: ['שטופה'] },
  'drained': { formal: 'מסונן', common: ['מסוננת'] },
  'chopped': { formal: 'קצוץ', common: ['קצוצה'] },
  'sliced': { formal: 'פרוס', common: ['פרוסה'] },
  'diced': { formal: 'חתוך לקוביות', common: ['קוביות'] },
  'cubed': { formal: 'חתוך לקוביות', common: ['קוביות'] },
  'shredded': { formal: 'מגורד', common: ['מגורדת'] },
  'grated': { formal: 'מגורד', common: ['מגורדת'] },
  'peeled': { formal: 'קלוף', common: ['קלופה'] },
  'washed': { formal: 'שטוף', common: ['שטופה'] },
  'pre-cut': { formal: 'חתוך', common: ['מוכן לשימוש'] },
  'prepared': { formal: 'מוכן לשימוש', common: ['מוכן'] },
  'ready-to-use': { formal: 'מוכן לשימוש', common: ['מוכן'] },
  'sanitized': { formal: 'מחוטא', common: ['שטוף ומחוטא'] },
  'ready-to-cook': { formal: 'מוכן לבישול', common: ['מוכן'] },
  'ready-to-serve': { formal: 'מוכן להגשה', common: ['מוכן'] },
  'pasteurized process': { formal: 'מותכת', common: ['מותך'] },
  'pasteurized': { formal: 'מפוסטר', common: ['מפוסטרת'] },
};

const PREPARATION_MAP: Record<string, string> = {
  'unsalted': 'לא מלוח',
  'salted': 'מלוח',
  'unsweetened': 'ללא סוכר',
  'sweetened': 'ממותק',
  'plain': 'טבעי',
  'smoked': 'מעושן',
  'pickled': 'כבוש',
  'marinated': 'מושרה',
  'commercial': 'מסחרי',
  'branded': 'מסחרי',
  'low fat': 'דל שומן',
  'fat free': 'ללא שומן',
  'skim': 'דל שומן',
  'skimmed': 'דל שומן',
  'reduced fat': 'מופחת שומן',
  'low sodium': 'דל נתרן',
  'no salt': 'ללא מלח',
  'salt free': 'ללא מלח',
  'fortified': 'מועשר',
  'vitamin d fortified': 'מועשר בוויטמין D',
  'vitamin a fortified': 'מועשר בוויטמין A',
};

const FORM_MAP: Record<string, string> = {
  'powder': 'אבקה',
  'spread': 'ממרח',
  'paste': 'משחה',
  'dip': 'ממרח',
  'flour': 'קמח',
  'extract': 'תמצית',
  'syrup': 'סירופ',
  'juice': 'מיץ',
  'concentrate': 'רכז',
  'strips': 'רצועות',
  'julienne': 'רצועות',
  'cubes': 'קוביות',
  'dices': 'קוביות',
};

const STORAGE_MAP: Record<string, string> = {
  'refrigerated': 'בקירור',
  'shelf stable': 'עמיד מדף',
};

export function generateHebrewAliases(description: string): string[] {
  if (!description) return [];

  const parts = description.toLowerCase().split(',').map(p => p.trim());
  const mainEn = parts[0];
  
  // 1. Identify components (sort keys by length descending so multi-word phrases like 'coconut water' match before 'water')
  let mainEnKey = '';
  let mainInfo = INGREDIENT_MAP[mainEn];
  if (mainInfo) {
    mainEnKey = mainEn;
  } else {
    const sortedEntries = Object.entries(INGREDIENT_MAP).sort((a, b) => b[0].length - a[0].length);
    for (const [en, info] of sortedEntries) {
      if (en === 'water') {
        // Only match pure water, never 'coconut water', 'rose water', 'in water', etc.
        if (mainEn === 'water' || mainEn === 'tap water' || mainEn === 'drinking water' || mainEn === 'mineral water' || mainEn === 'bottled water') {
          mainInfo = info;
          mainEnKey = en;
          break;
        }
        continue;
      }
      if (mainEn === en || mainEn.includes(` ${en}`) || mainEn.includes(`${en} `)) {
        mainInfo = info;
        mainEnKey = en;
        break;
      }
    }
  }

  if (!mainInfo) return [];

  const mainHe = mainInfo.he;
  const gender = mainInfo.gender;
  const isPlural = !!mainInfo.isPlural;

  let foundVarietyHe = '';
  let foundPartHe = '';
  const foundProcessings: { formal: string, common: string[], isPowder?: boolean }[] = [];
  const foundPreps: string[] = [];
  const foundForms: string[] = [];
  const foundStorages: string[] = [];

  const varietyMapForMain = MARKET_VARIETY_MAP[mainEnKey];
  const sortedPrepKeys = Object.keys(PREPARATION_MAP).sort((a, b) => b.length - a.length);

  for (let i = 1; i < parts.length; i++) {
    const p = parts[i];
    
    if (varietyMapForMain && !foundVarietyHe) {
      for (const [en, he] of Object.entries(varietyMapForMain)) {
        if (p === en || p.includes(` ${en}`) || p.includes(`${en} `)) { 
          foundVarietyHe = he; 
          break; 
        }
      }
    }

    if (!foundPartHe) {
      for (const [en, he] of Object.entries(PART_MAP)) {
        if (p === en || p.includes(` ${en}`) || p.includes(`${en} `)) { 
          foundPartHe = he; 
          break; 
        }
      }
    }
    
    for (const [en, val] of Object.entries(PROCESSING_MAP)) {
      if (p === en || p.includes(` ${en}`) || p.includes(`${en} `)) { 
        if (!foundProcessings.find(fp => fp.formal === val.formal)) {
          foundProcessings.push(val);
        }
      }
    }
    
    for (const en of sortedPrepKeys) {
      if (p === en || p.includes(` ${en}`) || p.includes(`${en} `)) { 
        const he = PREPARATION_MAP[en];
        if (!foundPreps.includes(he)) {
          foundPreps.push(he);
        }
      }
    }
    
    for (const [en, he] of Object.entries(FORM_MAP)) {
      if (p === en || p.includes(` ${en}`) || p.includes(`${en} `)) { 
        if (!foundForms.includes(he)) {
          foundForms.push(he);
        }
      }
    }
    
    for (const [en, he] of Object.entries(STORAGE_MAP)) {
      if (p === en || p.includes(` ${en}`) || p.includes(`${en} `)) { 
        if (!foundStorages.includes(he)) {
          foundStorages.push(he);
        }
      }
    }
  }

  // Process unmatched parts using COMMON_TRANSLATIONS - REMOVED to keep it professional
  // Only professional mappings from INGREDIENT_MAP, PROCESSING_MAP etc. will be used.

  const aliases = new Set<string>();

  // Helper to inflect adjectives based on gender and number
  const inflect = (adj: string) => {
    const mapping = ADJECTIVE_INFLECTIONS[adj];
    if (mapping) {
      if (isPlural) return gender === 'm' ? (mapping.pm || mapping.m) : (mapping.pf || mapping.f);
      return mapping[gender];
    }
    return adj;
  };

  // Helper to add alias if components exist
  const add = (phrase: string) => {
    if (!phrase || !phrase.trim()) return;
    aliases.add(phrase.trim());
  };

  // Special case for Hummus - always add "ממרח חומוס" if it's hummus
  if (description.includes('hummus')) {
    add('ממרח חומוס');
  }

  // Special case for Kale - add "(כרוב עלים)"
  if (description.includes('kale')) {
    add('קייל (כרוב עלים)');
    add('עלי קייל');
    add('עלי קייל קצוצים');
    add('קייל טרי');
  }

  // Special case for Spinach
  if (description.includes('spinach')) {
    add('עלי תרד');
    add('תרד טרי');
    add('עלי תרד טריים');
  }

  // Special case for Lettuce
  if (description.includes('lettuce')) {
    add('חסה טריה');
    add('עלי חסה');
    add('לבבות חסה');
  }

  // Special case for Arugula
  if (description.includes('arugula') || description.includes('rocket')) {
    add('ארוגולה (עלי רוקט)');
    add('עלי ארוגולה');
    add('רוקט');
  }

  // Special case for Cilantro/Coriander
  if (description.includes('cilantro') || description.includes('coriander')) {
    add('כוסברה טריה');
    add('עלי כוסברה');
    add('כוסברה (גדי השדה)');
  }

  // Special case for Parsley
  if (description.includes('parsley')) {
    add('פטרוזיליה טריה');
    add('עלי פטרוזיליה');
  }

  // Special case for Dill
  if (description.includes('dill')) {
    add('שמיר טרי');
    add('עלי שמיר');
  }

  // Special case for Mint
  if (description.includes('mint')) {
    add('נענע טריה');
    add('עלי נענע');
    add('נענע (מנטה)');
  }

  // Special case for Basil
  if (description.includes('basil')) {
    add('בזיליקום טרי');
    add('עלי בזיליקום');
    add('בזיליקום (ריחן)');
  }

  // Special case for Thyme
  if (description.includes('thyme')) {
    add('טימין טרי');
    add('עלי טימין');
    add('טימין (קורנית)');
  }

  // Special case for Rosemary
  if (description.includes('rosemary')) {
    add('רוזמרין טרי');
    add('עלי רוזמרין');
  }

  // Special case for Sage
  if (description.includes('sage')) {
    add('מרווה טריה');
    add('עלי מרווה');
    add('מרווה (מרווה רפואית)');
  }

  // Special case for Oregano
  if (description.includes('oregano')) {
    add('אורגנו טרי');
    add('עלי אורגנו');
    add('אורגנו (אזוב פשוט)');
  }

  // Special case for Ginger
  if (description.includes('ginger')) {
    add('ג\'ינג\'ר טרי');
    add('שורש ג\'ינג\'ר');
    add('ג\'ינג\'ר (זנגביל)');
  }

  // Special case for Garlic
  if (description.includes('garlic')) {
    add('שום טרי');
    add('שיני שום');
  }

  // Special case for Onion
  if (description.includes('onion') && !description.includes('green')) {
    add('בצל (בצל יבש)');
    add('בצל טרי');
  }

  // Special case for Green Onion
  if (description.includes('green onion') || description.includes('scallion')) {
    add('בצל ירוק');
    add('בצל ירוק טרי');
  }

  // Special case for Leek
  if (description.includes('leek')) {
    add('כרישה (לוף)');
    add('כרישה טריה');
  }

  // Special case for Celery
  if (description.includes('celery')) {
    add('סלרי (כרפס)');
    add('גבעולי סלרי');
    add('עלי סלרי');
  }

  // Special case for Beet
  if (description.includes('beet')) {
    add('סלק (סלק אדום)');
    add('סלק טרי');
  }

  // Special case for Cabbage
  if (description.includes('cabbage')) {
    if (description.includes('red') || description.includes('purple')) {
      add('כרוב אדום');
      add('כרוב סגול');
    } else {
      add('כרוב (כרוב לבן)');
      add('כרוב טרי');
    }
  }

  // Special case for Cauliflower
  if (description.includes('cauliflower')) {
    add('כרובית טריה');
    add('פרחי כרובית');
  }

  // Special case for Broccoli
  if (description.includes('broccoli')) {
    add('ברוקולי טרי');
    add('פרחי ברוקולי');
  }

  // Special case for Eggplant
  if (description.includes('eggplant')) {
    add('חציל טרי');
    add('חציל (חציל שחור)');
  }

  // Special case for Cucumber
  if (description.includes('cucumber')) {
    add('מלפפון טרי');
    add('מלפפון (מלפפון ירוק)');
  }

  // Special case for Radish
  if (description.includes('radish')) {
    add('צנונית טריה');
    add('צנונית');
  }

  // Special case for Carrot
  if (description.includes('carrot')) {
    add('גזר טרי');
    add('גזר (גזר כתום)');
  }

  // Special case for Pepper
  if (description.includes('pepper')) {
    if (description.includes('bell')) {
      add('פלפל גמבה');
      add('פלפל מתוק');
    } else if (description.includes('hot') || description.includes('chili')) {
      add('פלפל חריף');
    }
  }

  // Special case for Tomato
  if (description.includes('tomato')) {
    if (description.includes('grape')) {
      add('עגבניות שרי תמר');
    } else if (description.includes('cherry')) {
      add('עגבניות שרי');
    } else {
      add('עגבניה טריה');
    }
  }

  // Institutional Kitchen (Pre-cut) Logic
  const isPreCut = description.includes('pre-cut') || description.includes('ready-to-use') || description.includes('prepared') || 
                  description.includes('ready-to-cook') || description.includes('ready-to-serve') || 
                  description.includes('institutional') || description.includes('catering');
  if (isPreCut) {
    add(`${mainHe} מוכן לשימוש`);
    add(`${mainHe} חתוך`);
    add(`${mainHe} חתוך מראש`);
    add(`${mainHe} מעובד`);
    
    if (mainInfo.isProduce) {
      add(`${mainHe} שטוף וחתוך`);
      if (description.includes('leaf') || description.includes('leaves') || description.includes('kale') || description.includes('spinach') || description.includes('lettuce')) {
        add(`${mainHe} שטוף ומחוטא`);
      }
    }
  }

  let root = mainHe;
  if (foundVarietyHe) {
    // Israeli market logic: "Tomatoes, grape" -> "עגבניות שרי תמר"
    // If mainHe is singular but variety implies plural market name
    if (mainEnKey === 'tomato' || mainEnKey === 'tomatoes') {
      root = `עגבניות ${foundVarietyHe}`;
    } else if (mainEnKey === 'cheese') {
      // Handle Smikhut for specific cheese types
      const smikhutTypes = ['parmesan', 'cheddar', 'mozzarella', 'feta', 'ricotta', 'gouda', 'blue', 'goat', 'sheep'];
      if (smikhutTypes.some(t => description.toLowerCase().includes(t))) {
        root = `גבינת ${foundVarietyHe}`;
      } else {
        root = `${mainHe} ${foundVarietyHe}`;
      }
    } else {
      root = `${mainHe} ${foundVarietyHe}`;
    }
  }

  if (foundPartHe) {
    root = `${foundPartHe} ${root}`;
  }
  
  add(root);

  // Combine Root with Processings
  if (foundProcessings.length > 0) {
    // For produce, we often omit "raw" (חי) in market names unless specifically needed
    const filteredProcessings = mainInfo.isProduce 
      ? foundProcessings.filter(p => p.formal !== 'חי')
      : foundProcessings;

    if (filteredProcessings.length > 0) {
      const procStr = filteredProcessings.map(p => inflect(p.formal)).join(' ');
      add(`${root} ${procStr}`);
      
      if (filteredProcessings.some(p => p.isPowder)) {
        add(`אבקת ${root}`);
      }
    }
  }

  // Combine Root with Preps
  if (foundPreps.length > 0) {
    const prepStr = foundPreps.map(p => inflect(p)).join(' ');
    add(`${root} ${prepStr}`);
    
    // Combine Root + Processings + Preps
    if (foundProcessings.length > 0) {
      const procStr = foundProcessings.map(p => inflect(p.formal)).join(' ');
      add(`${root} ${procStr} ${prepStr}`);
    }
  }

  // Combine Root with Forms
  if (foundForms.length > 0) {
    foundForms.forEach(f => {
      add(`${f} ${root}`);
    });
  }

  // Combine Root with Storage
  if (foundStorages.length > 0) {
    foundStorages.forEach(s => {
      add(`${root} ${inflect(s)}`);
    });
  }

  return Array.from(aliases);
}
