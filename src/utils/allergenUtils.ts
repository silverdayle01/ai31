import React from 'react';
import { RecipeIngredient, Food } from '../types';
import { escapeHtml } from './htmlSanitizer';

export const SUB_ALLERGENS_MAP_HE: Record<string, string> = {
  '1': 'דגנים המכילים גלוטן',
  '1_wheat': 'חיטה (גלוטן)',
  '1_spelt': 'כוסמין (גלוטן)',
  '1_kamut': 'קמוט (גלוטן)',
  '1_rye': 'שיפון (גלוטן)',
  '1_barley': 'שעורה (גלוטן)',
  '1_oats': 'שיבולת שועל (גלוטן)',
  '2': 'סרטנים',
  '3': 'ביצים',
  '4': 'דגים',
  '5': 'בוטנים',
  '6': 'סויה',
  '7': 'חלב',
  '8': 'אגוזים',
  '8_almond': 'שקד (אגוזים)',
  '8_hazelnut': 'אגוז לוז',
  '8_walnut': 'אגוז מלך',
  '8_cashew': 'אגוז קשיו',
  '8_pecan': 'אגוז פקאן',
  '8_brazil': 'אגוז ברזיל',
  '8_pistachio': 'פיסטוק',
  '8_macadamia': 'אגוז מקדמיה',
  '9': 'סלרי',
  '10': 'חרדל',
  '11': 'שומשום',
  '12': 'סולפיטים',
  '13': 'תורמוס (לופין)',
  '14': 'רכיכות',
  'coconut': 'קוקוס',
  'custom_coconut': 'קוקוס'
};

export const ALLERGEN_KEYWORD_RULES = [
  {
    label: 'קוקוס',
    keywords: ['קוקוס', 'פתיתי קוקוס', 'שבבי קוקוס', 'קמח קוקוס', 'חמאת קוקוס', 'שמן קוקוס', 'קרם קוקוס'],
  },
  {
    label: 'חיטה (גלוטן)',
    keywords: ['חיטה', 'קמח', 'גלוטן', 'עמילן חיטה', 'כוסמין', 'שיפון', 'שעורה', 'שיבולת שועל', 'שבולת שועל', 'סולת', 'בורגול', 'קוסקוס', 'פתיתים', 'סובין חיטה', 'לתת'],
  },
  {
    label: 'חלב',
    keywords: ['חלב', 'חמאה', 'שמנת', 'גבינה', 'לקטוז', 'קזאין', 'מי גבינה', 'יוגורט', 'אבקת חלב', 'שוקולד חלב', 'חלבון חלב'],
  },
  {
    label: 'ביצים',
    keywords: ['ביצה', 'ביצים', 'חלמון', 'חלבון ביצה', 'אלבומין', 'מיונז', 'אבקת ביצים'],
  },
  {
    label: 'סויה',
    keywords: ['סויה', 'טופו', 'אדממה', 'חלבון סויה', 'רוטב סויה', 'לציטין סויה'],
  },
  {
    label: 'אגוזים',
    keywords: ['אגוז', 'אגוזים', 'שקד', 'שקדים', 'אגוז לוז', 'קשיו', 'פקאן', 'פיסטוק', 'מקדמיה', 'ערמונים'],
  },
  {
    label: 'בוטנים',
    keywords: ['בוטן', 'בוטנים', 'חמאת בוטנים'],
  },
  {
    label: 'שומשום',
    keywords: ['שומשום', 'שמשום', 'טחינה', 'שמן שומשום'],
  },
  {
    label: 'דגים',
    keywords: ['דג', 'דגים', 'טונה', 'סלמון', 'סרדין', 'סול', 'אמנון', 'קרפיון', 'בקלה'],
  },
  {
    label: 'סלרי',
    keywords: ['סלרי', 'כרפס'],
  },
  {
    label: 'חרדל',
    keywords: ['חרדל'],
  },
  {
    label: 'סולפיטים',
    keywords: ['סולפיט', 'גופרית דו-חמצנית'],
  },
  {
    label: 'סרטנים / רכיכות',
    keywords: ['סרטן', 'שרימפס', 'חסילון', 'לובסטר', 'צדפות', 'תמנון', 'דיונון'],
  }
];

export function matchesKeyword(text: string, kw: string, ruleLabel: string): boolean {
  if (!text || !kw) return false;
  const lowerText = text.toLowerCase();
  const lowerKw = kw.toLowerCase();

  if (!lowerText.includes(lowerKw)) return false;

  // Safeguard against negative statements: "ללא גלוטן", "ללא חלב", "נטול סויה", "אינו מכיל בוטנים", etc.
  const escapedKw = lowerKw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const negationRegex = new RegExp(`(?:ללא|נטול|אינו מכיל|ללא תוספת|ללא שיירי|ללא רכיבי|ללא מוצרי)\\s+(?:[\\u0590-\\u05FF]+\\s+)?${escapedKw}`, 'i');
  if (negationRegex.test(lowerText)) {
    // If the only occurrence of the keyword is in a negation context, return false
    const stripped = lowerText.replace(new RegExp(`(?:ללא|נטול|אינו מכיל|ללא תוספת|ללא שיירי|ללא רכיבי|ללא מוצרי)\\s+(?:[\\u0590-\\u05FF]+\\s+)?${escapedKw}`, 'gi'), '');
    if (!stripped.includes(lowerKw)) {
      return false;
    }
  }

  // Special safeguard for Milk ("חלב"):
  // 1. Do NOT match "מתחלב" / "מתחלבים" / "תחליב" / "תחליבים" / "תחליבי" (emulsifier/emulsion in Hebrew is derived from the root ח-ל-ב, e.g. "מתחלב: לציטין סויה", but is NOT dairy milk!)
  // 2. Do NOT match plant-based milks like "חלב סויה", "חלב שקדים", "חלב קוקוס", "חלב שיבולת שועל", "חלב אורז", "חלב צמחי"
  // 3. Do NOT match "חלבון" (protein) like "חלבון ביצה", "חלבון סויה", "חלבון חיטה" unless explicitly milk protein
  if (lowerKw === 'חלב' || ruleLabel === 'חלב') {
    if (lowerKw === 'חלב') {
      const textSanitized = lowerText
        .replace(/מתחלבי?[םת]?/g, 'EMULSIFIER')
        .replace(/תחליבי?[םת]?/g, 'EMULSION')
        .replace(/חלב\s*(סויה|שקדים|קוקוס|שיבולת\s*שועל|שבולת\s*שועל|אורז|קשיו|אגוזים|לוז|שומשום|אפונה|טבעוני|צמחי)/g, 'PLANT_MILK')
        .replace(/חלבון\s+חלב/g, 'MILK_PROTEIN')
        .replace(/חלבון\s+מי\s+גבינה/g, 'MILK_PROTEIN')
        .replace(/חלבוני\s+חלב/g, 'MILK_PROTEIN')
        .replace(/חלבוני\s+מי\s+גבינה/g, 'MILK_PROTEIN')
        .replace(/חלבוני[םת]?/g, 'PROTEIN')
        .replace(/חלבון/g, 'PROTEIN');

      // Check if actual dairy milk remains
      const milkWordRegex = /(?:^|[^\u0590-\u05FF])(?:ו|ש|כ|ל|ב|מ|ה)*(?:חלב|שמנת|גבינה|גבינת|לקטוז|קזאין|מי\s+גבינה|יוגורט|אבקת\s+חלב|שוקולד\s+חלב)(?:[^\u0590-\u05FF]|$)|MILK_PROTEIN/;
      if (!milkWordRegex.test(textSanitized)) {
        return false;
      }
    }
  }

  // Special safeguard for Gluten / Wheat ("לתת"):
  // "לתת" is a common Hebrew verb ("to give/allow", e.g. "לתת לערבב", "לתת לתפוח", "לתת מענה")
  // Only match if it represents cereal malt (e.g. "לתת שעורה", "לתת חיטה", "תמצית לתת", "קמח לתת", "גרגירי לתת", "סירופ לתת")
  if (lowerKw === 'לתת') {
    const isMalt = /(?:תמצית\s+לתת|קמח\s+לתת|לתת\s+שעורה|לתת\s+חיטה|גרגרי\s+לתת|סירופ\s+לתת|(?:^|[^\u0590-\u05FF])לתת(?:[^\u0590-\u05FF]|$))/.test(lowerText);
    const isVerb = /לתת\s+(?:ל|לנוח|להתקרר|לתפוח|לערבב|מענה|טעם)/.test(lowerText);
    if (isVerb && !isMalt) return false;
  }

  return true;
}

export function getDerivedAllergensForIngredient(
  ing: {
    foodId?: string;
    nameHe?: string;
    originalName?: string;
    subIngredients?: { nameHe?: string }[];
    containsAllergens?: string[];
    mayContainAllergens?: string[];
  },
  dbFood?: Food | null,
  allergensList?: any[]
): {
  contains: string[];
  mayContain: string[];
} {
  const containsSet = new Set<string>();
  const mayContainSet = new Set<string>();

  const resolveItemDisplayName = (item: string): string => {
    if (!item || item === '?' || item === 'undefined' || item === 'null') return '';
    if (SUB_ALLERGENS_MAP_HE[item]) return SUB_ALLERGENS_MAP_HE[item];
    if (allergensList && Array.isArray(allergensList)) {
      const found = allergensList.find((a: any) => String(a.id) === String(item));
      if (found?.name_he) return found.name_he;
    }
    if (item === 'coconut' || item.toLowerCase().includes('coconut') || item.includes('קוקוס')) {
      return 'קוקוס';
    }
    if (item.startsWith('custom-allergen-') || item.startsWith('custom_allergen_')) {
      const ingName = `${ing.nameHe || ''} ${ing.originalName || ''} ${dbFood?.nameHe || ''}`.toLowerCase();
      if (ingName.includes('קוקוס') || ingName.includes('coconut')) {
        return 'קוקוס';
      }
      return 'אלרגן מותאם';
    }
    return item;
  };

  // Check if explicit allergen data is defined on the ingredient or on its catalog food
  const effectiveContains = ing.containsAllergens !== undefined && ing.containsAllergens !== null
    ? ing.containsAllergens
    : dbFood?.containsAllergens;

  const effectiveMayContain = ing.mayContainAllergens !== undefined && ing.mayContainAllergens !== null
    ? ing.mayContainAllergens
    : dbFood?.mayContainAllergens;

  const hasExplicitConfig = effectiveContains !== undefined || effectiveMayContain !== undefined;

  if (hasExplicitConfig) {
    // 1. Process explicit containsAllergens IDs or labels
    if (effectiveContains && effectiveContains.length > 0) {
      effectiveContains.forEach((item) => {
        const name = resolveItemDisplayName(item);
        if (name) containsSet.add(name);
      });
    }

    // 2. Process explicit mayContainAllergens IDs or labels
    if (effectiveMayContain && effectiveMayContain.length > 0) {
      effectiveMayContain.forEach((item) => {
        const name = resolveItemDisplayName(item);
        if (name) mayContainSet.add(name);
      });
    }

    // CRITICAL: When the user or database has explicitly configured allergens for this ingredient,
    // we MUST NOT perform heuristic keyword scanning to invent extra allergens!
    // Also guarantee strict mutual exclusion: no allergen can appear in both contains and mayContain
    return {
      contains: Array.from(containsSet),
      mayContain: Array.from(mayContainSet).filter(item => !containsSet.has(item)),
    };
  }

  // 3. Fallback: Dynamic Keyword Detection ONLY when no explicit allergen data exists at all
  const nameText = `${ing.nameHe || ''} ${ing.originalName || ''} ${(ing as any).labelDisplayDescription || ''} ${dbFood?.labelDisplayDescription || ''}`.toLowerCase();
  const subIngsText = (ing.subIngredients || [])
    .map((s) => s.nameHe || '')
    .join(' ')
    .toLowerCase();
  const fullText = `${nameText} ${subIngsText}`;

  // Distinguish "עלול להכיל" / precautionary clauses from main content
  const precautionarySplit = fullText.split(/עלול\s+להכיל|עשוי\s+להכיל|עקבות\s+של|סביבת\s+עבודה/);
  const mainPart = precautionarySplit[0] || '';
  const mayPart = precautionarySplit.slice(1).join(' ') || '';

  ALLERGEN_KEYWORD_RULES.forEach((rule) => {
    const matchedMain = rule.keywords.some((kw) => matchesKeyword(mainPart, kw, rule.label));
    if (matchedMain) {
      containsSet.add(rule.label);
    } else if (mayPart) {
      const matchedMay = rule.keywords.some((kw) => matchesKeyword(mayPart, kw, rule.label));
      if (matchedMay) {
        mayContainSet.add(rule.label);
      }
    }
  });

  // Also match any custom/master allergens from allergensList against mainPart (CONTAINS ONLY)
  if (allergensList && Array.isArray(allergensList) && mainPart.trim()) {
    const hePrefix = '(?:(?:ו|ש|כ|ל|ב|מ)?ה|ו(?:ב|ל|מ|כ|ש)?|ש(?:ב|ל|מ|כ)?|כש|מ|ב|ל|כ)?';
    allergensList.forEach((allergen: any) => {
      if (!allergen || allergen.is_active === false) return;
      const id = String(allergen.id || '');
      // Built-in Annex II IDs are already handled by ALLERGEN_KEYWORD_RULES above
      if (/^(?:[1-9]|1[0-4])(?:_|$)/.test(id)) return;
      const label = (allergen.name_he || '').trim();
      if (!label || label.length < 2) return;

      const candidateTerms = [label, (allergen.name_en || '').trim()]
        .flatMap((raw) => raw.split(/[/,()|;]+/))
        .map((t) => t.trim().toLowerCase())
        .filter((t) => t.length >= 2 && t !== 'אלרגן מותאם' && t !== 'custom' && t !== 'custom allergen');

      const matched = candidateTerms.some((term) => {
        const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
        const isHe = /[\u0590-\u05FF]/.test(term);
        if (isHe) {
          const stripped = mainPart.replace(
            new RegExp(
              `(?:ללא|נטול|נטולת|נטולי|אינו\\s+מכיל|אינה\\s+מכילה|ללא\\s+תוספת)\\s+(?:[\\u0590-\\u05FF]+\\s+)?${hePrefix}${escaped}(?=$|[^\\u0590-\\u05FF])`,
              'gi'
            ),
            ' '
          );
          return new RegExp(`(?:^|[^\\u0590-\\u05FF])${hePrefix}${escaped}(?:$|[^\\u0590-\\u05FF])`, 'i').test(stripped);
        }
        const stripped = mainPart.replace(
          new RegExp(`(?:\\b(?:without|free\\s+of|no)\\s+(?:[a-z]+\\s+)?${escaped}\\b|\\b${escaped}[\\s-]+free\\b)`, 'gi'),
          ' '
        );
        return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i').test(stripped);
      });

      if (matched) {
        containsSet.add(label);
      }
    });
  }

  // Guarantee strict mutual exclusion: no allergen can appear in both contains and mayContain
  return {
    contains: Array.from(containsSet),
    mayContain: Array.from(mayContainSet).filter(item => !containsSet.has(item)),
  };
}

/**
 * Returns a list of specific allergen names / keywords for allergens that are in "מכיל" (contains).
 * This is used for EU 1169 compliance where allergen names are bolded in the ingredients list,
 * while "עלול להכיל" (may contain) allergens are strictly NOT bolded.
 */
export function getAllergenKeywordsForContains(
  containsIds: string[],
  allergensList?: any[],
  additionalIngredientNames?: string[]
): string[] {
  if (!containsIds || containsIds.length === 0) return [];

  const keywordsSet = new Set<string>();

  const allergenIdToKeywords: Record<string, string[]> = {
    '1': ['חיטה', 'גלוטן', 'כוסמין', 'שיפון', 'שעורה', 'שיבולת שועל', 'שבולת שועל', 'סולת', 'בורגול', 'קוסקוס', 'פתיתים', 'סובין חיטה', 'עמילן חיטה', 'לתת שעורה', 'לתת חיטה', 'לתת', 'דגנים המכילים גלוטן'],
    '1_wheat': ['חיטה', 'גלוטן', 'קמח חיטה', 'סובין חיטה', 'נבט חיטה', 'עמילן חיטה'],
    '1_spelt': ['כוסמין', 'גלוטן'],
    '1_kamut': ['קמוט', 'גלוטן'],
    '1_rye': ['שיפון', 'גלוטן'],
    '1_barley': ['שעורה', 'לתת שעורה', 'לתת', 'גלוטן'],
    '1_oats': ['שיבולת שועל', 'שבולת שועל', 'שיבולת-שועל', 'גלוטן'],
    '2': ['סרטנים', 'סרטן', 'שרימפס', 'חסילון', 'חסילונים', 'לובסטר'],
    '3': ['ביצים', 'ביצה', 'חלמון', 'חלבון ביצה', 'חלבון ביצים', 'אלבומין', 'מיונז', 'אבקת ביצים'],
    '4': ['דגים', 'דג', 'טונה', 'סלמון', 'סרדין', 'סרדינים', 'סול', 'אמנון', 'קרפיון', 'בקלה', 'פורל', 'מושט', 'לברק', 'דניס'],
    '5': ['בוטנים', 'בוטן', 'חמאת בוטנים'],
    '6': ['סויה', 'טופו', 'אדממה', 'חלבון סויה', 'רוטב סויה', 'לציטין סויה', 'שמן סויה'],
    '7': ['חלב', 'חמאה', 'שמנת', 'גבינה', 'גבינת', 'לקטוז', 'קזאין', 'מי גבינה', 'יוגורט', 'אבקת חלב', 'שוקולד חלב', 'חלבון חלב', 'חלבוני חלב'],
    '8': ['אגוזים', 'אגוז', 'אגוזי', 'שקד', 'שקדים', 'אגוז לוז', 'אגוזי לוז', 'לוז', 'אגוז מלך', 'אגוזי מלך', 'אגוז קשיו', 'קשיו', 'פקאן', 'אגוז פקאן', 'פיסטוק', 'פיסטוקים', 'אגוז ברזיל', 'אגוז מקדמיה', 'מקדמיה'],
    '8_almond': ['שקד', 'שקדים', 'אגוזים'],
    '8_hazelnut': ['אגוז לוז', 'אגוזי לוז', 'לוז', 'אגוזים'],
    '8_walnut': ['אגוז מלך', 'אגוזי מלך', 'אגוזים'],
    '8_cashew': ['אגוז קשיו', 'קשיו', 'אגוזי קשיו', 'אגוזים'],
    '8_pecan': ['אגוז פקאן', 'פקאן', 'אגוזי פקאן', 'אגוזים'],
    '8_brazil': ['אגוז ברזיל', 'אגוזי ברזיל', 'אגוזים'],
    '8_pistachio': ['פיסטוק', 'פיסטוקים', 'אגוזים'],
    '8_macadamia': ['אגוז מקדמיה', 'מקדמיה', 'אגוזי מקדמיה', 'אגוזים'],
    '9': ['סלרי', 'כרפס'],
    '10': ['חרדל'],
    '11': ['שומשום', 'שמשום', 'טחינה', 'שמן שומשום'],
    '12': ['סולפיטים', 'גופרית דו-חמצנית', 'סולפיט'],
    '13': ['תורמוס', 'לופין'],
    '14': ['רכיכות', 'צדפות', 'דיונון', 'תמנון'],
    'coconut': ['קוקוס', 'שמן קוקוס', 'קרם קוקוס', 'פתיתי קוקוס', 'שבבי קוקוס', 'חלב קוקוס'],
    'custom_coconut': ['קוקוס', 'שמן קוקוס', 'קרם קוקוס', 'פתיתי קוקוס', 'שבבי קוקוס', 'חלב קוקוס']
  };

  containsIds.forEach(id => {
    if (allergenIdToKeywords[id]) {
      allergenIdToKeywords[id].forEach(kw => keywordsSet.add(kw));
    }

    const subName = SUB_ALLERGENS_MAP_HE[id];
    if (subName) {
      keywordsSet.add(subName);
      const cleanWords = subName.replace(/[()]/g, ' ').split(/\s+/).filter(w => w.length >= 3);
      cleanWords.forEach(w => keywordsSet.add(w));
    }

    if (allergensList && Array.isArray(allergensList)) {
      const found = allergensList.find(a => String(a.id) === String(id));
      if (found) {
        if (found.name_he) {
          keywordsSet.add(found.name_he);
          const parts = found.name_he.replace(/[()]/g, ' ').split(/\s+/).filter((w: string) => w.length >= 3);
          parts.forEach((p: string) => keywordsSet.add(p));
        }
        if (found.name_ar) {
          keywordsSet.add(found.name_ar);
        }
      }
    }

    ALLERGEN_KEYWORD_RULES.forEach(rule => {
      if (rule.label.includes(id) || id.includes(rule.label) || (subName && subName.includes(rule.label))) {
        rule.keywords.forEach(kw => keywordsSet.add(kw));
      }
    });
  });

  if (additionalIngredientNames) {
    additionalIngredientNames.forEach(name => {
      if (name && name.trim().length >= 2) {
        keywordsSet.add(name.trim());
      }
    });
  }

  return Array.from(keywordsSet)
    .filter(kw => kw && kw.trim().length >= 2)
    .sort((a, b) => b.length - a.length);
}

/**
 * Formats ingredient text into React JSX, bolding every occurrence of allergen names.
 */
export function renderFormattedIngredientJSX(
  text: string,
  allergenKeywords: string[]
): React.ReactNode {
  if (!text || !allergenKeywords || allergenKeywords.length === 0) {
    return text;
  }

  const escaped = allergenKeywords
    .filter(k => k && k.trim().length > 0)
    .map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

  if (escaped.length === 0) return text;

  const pattern = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(pattern);

  if (parts.length <= 1) return text;

  return parts.map((part, index) => {
    if (!part) return null;
    pattern.lastIndex = 0;
    if (pattern.test(part)) {
      pattern.lastIndex = 0;
      return React.createElement(
        'strong',
        { key: `alg-${index}`, className: 'font-bold font-black text-black' },
        part
      );
    }
    pattern.lastIndex = 0;
    return part;
  });
}

/**
 * Formats ingredient text into a safely escaped HTML string, bolding every occurrence of allergen names with <strong> tags.
 */
export function highlightAllergensInHtmlString(
  text: string,
  allergenKeywords: string[]
): string {
  if (!text) return '';
  if (!allergenKeywords || allergenKeywords.length === 0) {
    return escapeHtml(text);
  }

  const escaped = allergenKeywords
    .filter(k => k && k.trim().length > 0)
    .map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

  if (escaped.length === 0) return escapeHtml(text);

  const pattern = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(pattern);
  return parts
    .map((part, idx) => {
      if (!part) return '';
      // Odd indices from capturing group split are regex matches
      if (idx % 2 === 1) {
        return `<strong>${escapeHtml(part)}</strong>`;
      }
      return escapeHtml(part);
    })
    .join('');
}
