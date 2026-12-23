
import { InternalFood } from '../services/usda/internal-types';
import { evaluateSearchMatch, sanitizeFoodAliases } from './search-engine';

export interface SearchQuery {
  main_ingredient: string;
  subtype?: string;
  processing?: string;
  preparation?: string;
  physical_state?: string;
  sweetening?: string;
  storage?: string;
  original_query: string;
}

export interface SearchMatch {
  food: any;
  interpreted_meaning: string;
  relevance_score: number;
  reason: string;
  matchedByName?: boolean;
}

export interface SearchResult {
  query: string;
  is_ambiguous: boolean;
  missing_information_note?: string;
  matches: SearchMatch[];
}

export const COMMON_TRANSLATIONS: Record<string, string> = {
  'קמח': 'flour',
  'קמח קוקוס': 'coconut flour',
  'קמח שקדים': 'almond flour',
  'קמח חיטה': 'wheat flour',
  'חלב': 'milk',
  'חלב סויה': 'soy milk',
  'חלב שקדים': 'almond milk',
  'משקה שקדים': 'almond milk',
  'חלב שיבולת שועל': 'oat milk',
  'ללא סוכר': 'unsweetened',
  'טבעי': 'plain',
  'בקירור': 'refrigerated',
  'עמיד מדף': 'shelf stable',
  'חומוס': 'chickpeas, garbanzo beans, hummus, bengal gram',
  'חמוס': 'chickpeas, garbanzo, hummus',
  'ביצה': 'egg',
  'ביצים': 'eggs',
  'סוכר': 'sugar',
  'סוכר לבן': 'sugars granulated, white sugar',
  'סוכר חום': 'sugars brown',
  'מלח': 'salt',
  'מים': 'water',
  'שמן': 'oil',
  'שמן זית': 'olive oil',
  'חמאה': 'butter',
  'לחם': 'bread',
  'אורז': 'rice',
  'עוף': 'chicken',
  'חזה עוף': 'chicken breast',
  'בשר': 'meat',
  'דג': 'fish',
  'תפוח': 'apple',
  'בננה': 'banana',
  'עדשים': 'lentils',
  'שעועית': 'beans',
  'אפונה': 'peas',
  'שיבולת שועל': 'oats, oatmeal',
  'סובין': 'bran',
  'נבט חיטה': 'wheat germ',
  'עמילן': 'starch',
  'אבקת אפייה': 'baking powder',
  'סודה לשתייה': 'baking soda',
  'תמצית וניל': 'vanilla extract',
  'קינמון': 'cinnamon',
  'כמון': 'cumin',
  'פפריקה': 'paprika',
  'כורכום': 'turmeric',
  'פלפל שחור': 'black pepper',
  'אגוז מוסקט': 'nutmeg',
  'ציפורן': 'cloves',
  'ג\'ינג\'ר': 'ginger',
  'דבש': 'honey',
  'סילאן': 'date syrup',
  'מייפל': 'maple syrup',
  'אגבה': 'agave',
  'סטיביה': 'stevia',
  'אריתריטול': 'erythritol',
  'קסילטול': 'xylitol',
  'גלוטן': 'gluten',
  'לקטוז': 'lactose',
  'קזאין': 'casein',
  'מי גבינה': 'whey',
  'חלבון ביצה': 'egg white, albumen',
  'חלמון ביצה': 'egg yolk',
  'ג\'לטין': 'gelatin',
  'פקטין': 'pectin',
  'לציטין': 'lecithin',
  'חומצת לימון': 'citric acid',
  'חומץ': 'vinegar',
  'יין': 'wine',
  'בירה': 'beer',
  'אלכוהול': 'alcohol',
  'קפאין': 'caffeine',
  'תה': 'tea',
  'קפה': 'coffee',
  'קקאו': 'cocoa',
  'שוקולד': 'chocolate',
  'אגוזים': 'nuts',
  'שקדים': 'almonds',
  'אגוזי מלך': 'walnuts',
  'אגוזי לוז': 'hazelnuts',
  'בוטנים': 'peanuts',
  'קשיו': 'cashew',
  'פיסטוק': 'pistachio',
  'צנוברים': 'pine nuts',
  'גרעיני דלעת': 'pumpkin seeds',
  'גרעיני חמנייה': 'sunflower seeds',
  'שומשום': 'sesame',
  'פשתן': 'flax, linseed',
  'צ\'יה': 'chia',
  'קנולה': 'canola',
  'קוקוס': 'coconut',
  'זיתים': 'olives',
  'אבוקדו': 'avocado',
  'תירס': 'corn, maize',
  'תפוח אדמה': 'potato',
  'בטטה': 'sweet potato',
  'גזר': 'carrot',
  'בצל': 'onion',
  'שום': 'garlic',
  'עגבנייה': 'tomato',
  'מלפפון': 'cucumber',
  'פלפל': 'pepper, capsicum',
  'חסה': 'lettuce',
  'כרוב': 'cabbage',
  'כרובית': 'cauliflower',
  'ברוקולי': 'broccoli',
  'קישוא': 'zucchini, squash',
  'חציל': 'eggplant, aubergine',
  'פטריות': 'mushrooms',
  'תרד': 'spinach',
  'פטרוזיליה': 'parsley',
  'כוסברה': 'cilantro, coriander',
  'שמיר': 'dill',
  'בזיליקום': 'basil',
  'אורגנו': 'oregano',
  'טימין': 'thyme',
  'רוזמרין': 'rosemary',
  'נענע': 'mint',
  'לימון': 'lemon',
  'תפוז': 'orange',
  'אשכולית': 'grapefruit',
  'קלמנטינה': 'tangerine, clementine',
  'ענבים': 'grapes',
  'תותים': 'strawberries',
  'אוכמניות': 'blueberries',
  'פטל': 'raspberries',
  'דובדבנים': 'cherries',
  'אפרסק': 'peach',
  'משמש': 'apricot',
  'שזיף': 'plum',
  'אגס': 'pear',
  'מלון': 'melon',
  'אבטיח': 'watermelon',
  'אננס': 'pineapple',
  'מנגו': 'mango',
  'פפאיה': 'papaya',
  'קיווי': 'kiwi',
  'רימון': 'pomegranate',
  'תאנה': 'fig',
  'תמר': 'date',
  'גבינה': 'cheese',
  'יוגורט': 'yogurt',
  'שוקולד מריר': 'dark chocolate',
  'ריבה': 'jam',
  'פסטה': 'pasta',
  'ממרח': 'spread, paste, dip',
  'סלט': 'salad',
  'טחינה': 'tahini, sesame paste',
  'גרגירי': 'beans, seeds, grains, kernels, chickpeas',
  'גרגירים': 'beans, seeds, grains, kernels, chickpeas',
  'גרגיר': 'bean, seed, grain, kernel, chickpea',
  'מבושל': 'cooked, boiled, prepared',
  'יבש': 'dry, dried',
  'משומר': 'canned, tinned',
  'קפוא': 'frozen',
  'טרי': 'fresh',
  'טחון': 'ground, minced, milled',
  'שלם': 'whole',
  'חצוי': 'split',
  'קלוי': 'roasted, toasted',
  'מלוח': 'salted',
  'ללא מלח': 'unsalted, no salt',
};

const ATTRIBUTE_MAP: Record<string, { category: keyof SearchQuery, value: string }> = {
  'גרגירים': { category: 'subtype', value: 'whole beans' },
  'גרגירי': { category: 'subtype', value: 'whole beans' },
  'אבקה': { category: 'subtype', value: 'powder' },
  'ממרח': { category: 'subtype', value: 'spread' },
  'חומוס למריחה': { category: 'subtype', value: 'spread' },
  'ממרח חומוס': { category: 'subtype', value: 'spread' },
  'למריחה': { category: 'subtype', value: 'spread' },
  'משומר': { category: 'processing', value: 'canned' },
  'שימורים': { category: 'processing', value: 'canned' },
  'בשימורים': { category: 'processing', value: 'canned' },
  'יבש': { category: 'processing', value: 'dry' },
  'מבושל': { category: 'processing', value: 'cooked' },
  'קפוא': { category: 'processing', value: 'frozen' },
  'טרי': { category: 'processing', value: 'fresh' },
  'טחון': { category: 'physical_state', value: 'ground' },
  'שלם': { category: 'physical_state', value: 'whole' },
  'קלוי': { category: 'preparation', value: 'roasted' },
  'מלוח': { category: 'preparation', value: 'salted' },
  'ללא מלח': { category: 'preparation', value: 'unsalted' },
  'ללא סוכר': { category: 'sweetening', value: 'unsweetened' },
  'טבעי': { category: 'sweetening', value: 'plain' },
  'בקירור': { category: 'storage', value: 'refrigerated' },
  'עמיד מדף': { category: 'storage', value: 'shelf stable' },
};

export function parseQuery(queryText: string): SearchQuery {
  const normalized = queryText.toLowerCase().trim();
  
  const result: SearchQuery = {
    main_ingredient: '',
    original_query: queryText
  };

  let currentText = normalized;

  // First, try to extract multi-word attributes
  for (const attrKey of Object.keys(ATTRIBUTE_MAP)) {
    if (attrKey.includes(' ') && currentText.includes(attrKey)) {
      const { category, value } = ATTRIBUTE_MAP[attrKey];
      (result as any)[category] = value;
      currentText = currentText.replace(attrKey, '').replace(/\s+/g, ' ').trim();
    }
  }

  const words = currentText.split(/\s+/).filter(w => w.length > 0);
  const remainingWords: string[] = [];

  for (const word of words) {
    if (ATTRIBUTE_MAP[word]) {
      const { category, value } = ATTRIBUTE_MAP[word];
      (result as any)[category] = value;
    } else {
      remainingWords.push(word);
    }
  }

  // Try to find main ingredient from remaining words
  // First try full combinations
  for (let i = 0; i < remainingWords.length; i++) {
    for (let j = remainingWords.length; j > i; j--) {
      const phrase = remainingWords.slice(i, j).join(' ');
      if (COMMON_TRANSLATIONS[phrase]) {
        result.main_ingredient = COMMON_TRANSLATIONS[phrase].split(',')[0].trim();
        break;
      }
    }
    if (result.main_ingredient) break;
  }

  // Fallback to first remaining word if no translation found
  if (!result.main_ingredient && remainingWords.length > 0) {
    result.main_ingredient = remainingWords[0];
  }

  return result;
}

export function parseFoodDescription(description: string): Partial<SearchQuery> {
  const parts = description.toLowerCase().split(',').map(p => p.trim());
  const main = parts[0];
  
  const result: Partial<SearchQuery> = {
    main_ingredient: main
  };

  for (let i = 1; i < parts.length; i++) {
    const part = parts[i];
    
    // Processing
    if (part.includes('canned') || part.includes('tinned') || part.includes('in tomato sauce') || part.includes('in brine')) {
      result.processing = 'canned';
    } else if (part.includes('dry') || part.includes('dried') || part.includes('dehydrated')) {
      result.processing = 'dry';
    } else if (part.includes('cooked') || part.includes('boiled') || part.includes('steamed') || part.includes('baked')) {
      result.processing = 'cooked';
    } else if (part.includes('frozen')) {
      result.processing = 'frozen';
    } else if (part.includes('fresh') || part.includes('raw')) {
      result.processing = 'fresh';
    }
    
    // Physical State
    if (part.includes('ground') || part.includes('minced') || part.includes('milled') || part.includes('crushed')) {
      result.physical_state = 'ground';
    } else if (part.includes('whole')) {
      result.physical_state = 'whole';
    }
    
    // Preparation
    if (part.includes('roasted') || part.includes('toasted') || part.includes('grilled')) {
      result.preparation = 'roasted';
    } else if (part.includes('salted')) {
      result.preparation = 'salted';
    } else if (part.includes('unsalted') || part.includes('no salt')) {
      result.preparation = 'unsalted';
    }
    
    // Sweetening
    if (part.includes('unsweetened') || part.includes('no sugar') || part.includes('sugar free')) {
      result.sweetening = 'unsweetened';
    } else if (part.includes('sweetened') || part.includes('with sugar')) {
      result.sweetening = 'sweetened';
    } else if (part.includes('plain')) {
      result.sweetening = 'plain';
    }

    // Storage
    if (part.includes('refrigerated')) {
      result.storage = 'refrigerated';
    } else if (part.includes('shelf stable')) {
      result.storage = 'shelf stable';
    }

    // Subtype
    if (part.includes('flour') || part.includes('powder')) {
      result.subtype = 'powder';
    } else if (part.includes('spread') || part.includes('paste') || part.includes('dip')) {
      result.subtype = 'spread';
    } else if (part.includes('beans') || part.includes('seeds') || part.includes('kernels') || part.includes('grains')) {
      result.subtype = 'whole beans';
    }
  }

  return result;
}

export function scoreMatch(query: SearchQuery, food: any, translatedTerm?: string): SearchMatch {
  const foodDesc = food.nameEn || food.description || '';
  const foodNameHe = food.nameHe || (food as any).name_he || '';
  const foodOriginalName = food.originalName || food.original_name || '';
  const foodManufName = food.manufacturerRawMaterialName || (food as any).manufacturer_raw_material_name || '';
  const foodLabelDesc = food.labelDisplayDescription || (food as any).label_display_description || '';
  const foodDescHe = food.descriptionHe || (food as any).description_he || '';
  
  const queryText = query.original_query || '';
  
  const nameTargets = [foodNameHe, foodDesc, foodOriginalName, foodManufName, foodLabelDesc, foodDescHe].filter(Boolean);

  const aliasTargets = sanitizeFoodAliases(foodNameHe, food.aliases);
  const otherTargets = [food.category].filter(Boolean);

  const nameEval = evaluateSearchMatch(queryText, nameTargets);
  const aliasEval = evaluateSearchMatch(queryText, aliasTargets);
  const otherEval = evaluateSearchMatch(queryText, otherTargets);

  const matched = nameEval.matched || aliasEval.matched || otherEval.matched;

  if (!matched) {
    return { food, interpreted_meaning: foodDesc, relevance_score: 0, reason: 'אין התאמה', matchedByName: false };
  }

  const isNameMatch = nameEval.matched;
  const isAliasMatch = !isNameMatch && aliasEval.matched;

  let baseScore = isNameMatch ? nameEval.score : (aliasEval.matched ? aliasEval.score : otherEval.score);
  const reasons: string[] = [isNameMatch ? 'התאמה לפי שם רכיב' : (isAliasMatch ? 'התאמה לפי כינוי נוסף' : 'התאמת חיפוש')];

  const parsedFood = parseFoodDescription(foodDesc);

  if (query.processing && parsedFood.processing) {
    if (query.processing === parsedFood.processing) {
      baseScore += 30;
      reasons.push('מצב עיבוד תואם');
    }
  }

  if (query.subtype && parsedFood.subtype) {
    if (query.subtype === parsedFood.subtype) {
      baseScore += 30;
      reasons.push('תת-סוג תואם');
    }
  }

  // Guaranteed tier separation:
  // Matches by ingredient name (+100,000) strictly appear ahead of matches by additional aliases (+10,000)
  const tierBoost = isNameMatch ? 100000 : (isAliasMatch ? 10000 : 0);
  const finalScore = baseScore + tierBoost;

  return {
    food,
    interpreted_meaning: foodDesc,
    relevance_score: finalScore,
    reason: reasons.join(', '),
    matchedByName: isNameMatch
  };
}

export function smartSearch(queryText: string, foods: any[], translatedTerm?: string): SearchResult {
  const query = parseQuery(queryText);
  const matches = foods
    .map(food => scoreMatch(query, food, translatedTerm))
    .filter(match => match.relevance_score > 0)
    .sort((a, b) => {
      // 1. Prioritize results matching by ingredient name first, then by additional aliases
      const aIsName = a.matchedByName ? 1 : 0;
      const bIsName = b.matchedByName ? 1 : 0;
      if (aIsName !== bIsName) {
        return bIsName - aIsName;
      }
      // 2. Sort by relevance score within the same tier
      if (b.relevance_score !== a.relevance_score) {
        return b.relevance_score - a.relevance_score;
      }
      // 3. Fallback to alphabetical sorting by name
      const nameA = (a.food.nameHe || a.food.nameEn || '').toLowerCase().trim();
      const nameB = (b.food.nameHe || b.food.nameEn || '').toLowerCase().trim();
      return nameA.localeCompare(nameB);
    });

  const topMatches = matches;
  
  let isAmbiguous = false;
  let missingNote = '';

  return {
    query: queryText,
    is_ambiguous: false,
    matches: topMatches
  };
}

export function translateDescription(description: string): string {
  if (!description) return '';
  const parts = description.toLowerCase().split(',').map(p => p.trim());
  
  const translatedParts = parts.map((part, index) => {
    // For the main ingredient (first part)
    if (index === 0) {
      for (const [he, en] of Object.entries(COMMON_TRANSLATIONS)) {
        const enVariations = en.toLowerCase().split(',').map(v => v.trim());
        if (enVariations.some(v => v === part || part.includes(v))) return he;
      }
    }

    // Check attributes
    for (const [he, attr] of Object.entries(ATTRIBUTE_MAP)) {
      if (part.includes(attr.value)) return he;
    }

    // Common USDA terms translation
    const commonTerms: Record<string, string> = {
      'canned': 'משומר',
      'tinned': 'משומר',
      'dry': 'יבש',
      'dried': 'יבש',
      'cooked': 'מבושל',
      'boiled': 'מבושל',
      'frozen': 'קפוא',
      'fresh': 'טרי',
      'ground': 'טחון',
      'minced': 'טחון',
      'whole': 'שלם',
      'roasted': 'קלוי',
      'salted': 'מלוח',
      'unsalted': 'ללא מלח',
      'unsweetened': 'ללא סוכר',
      'sweetened': 'ממותק',
      'plain': 'טבעי',
      'refrigerated': 'בקירור',
      'shelf stable': 'עמיד מדף',
      'drained': 'מסונן',
      'rinsed': 'שטוף',
      'raw': 'חי',
      'mature seeds': 'גרגירים בשלים',
      'with salt': 'עם מלח',
      'without salt': 'ללא מלח',
      'sodium added': 'עם תוספת נתרן',
      'sugar added': 'עם תוספת סוכר',
      'low sodium': 'דל נתרן',
      'fat free': 'ללא שומן',
      'low fat': 'דל שומן'
    };

    for (const [en, he] of Object.entries(commonTerms)) {
      if (part.includes(en)) return he;
    }

    return part;
  });

  return translatedParts.join(', ');
}
