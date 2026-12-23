import { RecipeIngredient, SubIngredient, Food } from "../types";

/**
 * Strips internal parenthetical, dashed, or bracketed database/matching notes
 * from an ingredient name so it never appears on labels.
 * Examples stripped:
 * - "(דומה במאגר [משרד הבריאות]: קמח חיטה)" -> ""
 * - "(דומה ממאגר...)" -> ""
 * - "-דומה ממאגר..." / "- דומה ממאגר..." -> ""
 * - "(לא קיים במאגר)" -> ""
 * - "(רכיב משתמש)" -> ""
 */
export function cleanParentheticalNotes(text: string): string {
  if (!text) return '';
  return text
    // Remove (דומה במאגר...) or (דומה ממאגר...) or (דומה...)
    .replace(/\s*\([^(]*דומה\s*(?:ב|מ)?מאגר[^)]*\)/gi, '')
    // Remove -דומה ממאגר... or - דומה במאגר...
    .replace(/\s*[-–—]\s*דומה\s*(?:ב|מ)?מאגר[^-–—)]*/gi, '')
    // Remove (לא קיים במאגר)
    .replace(/\s*\(לא קיים במאגר\)/gi, '')
    // Remove (רכיב משתמש)
    .replace(/\s*\(רכיב משתמש\)/gi, '')
    // Remove bracket tags like [משרד הבריאות] or [USDA]
    .replace(/\s*\[[^\]]*(?:מאגר|משרד הבריאות|USDA|משרד החקלאות|Open Food Facts|משתמש)[^\]]*\]/gi, '')
    // Clean up multiple spaces and trailing hyphens/colons
    .replace(/\s+/g, ' ')
    .replace(/[:\-–—\s]+$/, '')
    .trim();
}

/**
 * Normalizes MoH / Tzameret inverted catalog names into standard consumer-facing Hebrew names
 * per Israeli packaging regulations (ת"י 1145).
 * Examples:
 * - "סוכר, לבן, רגיל או קוביות" -> "סוכר לבן"
 * - "סוכר ,לבן,רגיל או קוביות" -> "סוכר לבן"
 * - "סוכר, חום" -> "סוכר חום"
 * - "מלח, שולחן" -> "מלח"
 */
export function getStandardCatalogName(rawName?: string): string | null {
  if (!rawName) return null;
  const cleaned = cleanParentheticalNotes(rawName).trim();
  if (!cleaned) return null;

  // Exact catalog mappings for common MoH / USDA database items
  const exactMap: Record<string, string> = {
    'סוכר, לבן, רגיל או קוביות': 'סוכר לבן',
    'סוכר ,לבן,רגיל או קוביות': 'סוכר לבן',
    'סוכר, לבן': 'סוכר לבן',
    'סוכר ,לבן': 'סוכר לבן',
    'סוכר לבן': 'סוכר לבן',
    'סוכר, חום': 'סוכר חום',
    'סוכר ,חום': 'סוכר חום',
    'סוכר חום': 'סוכר חום',
    'סוכר, דמררה': 'סוכר דמררה',
    'סוכר ,דמררה': 'סוכר דמררה',
    'סוכר דמררה': 'סוכר דמררה',
    'סוכר, אבקה': 'אבקת סוכר',
    'סוכר ,אבקה': 'אבקת סוכר',
    'מלח, שולחן': 'מלח',
    'מלח ,שולחן': 'מלח',
    'מלח, שולחן, מועשר ביוד': 'מלח מועשר ביוד',
    'מלח ,שולחן, מועשר ביוד': 'מלח מועשר ביוד',
    'קמח, חיטה, לבן, בהיר': 'קמח חיטה',
    'קמח ,חיטה, לבן, בהיר': 'קמח חיטה',
    'קמח, חיטה, מלא': 'קמח חיטה מלא',
    'קמח ,חיטה, מלא': 'קמח חיטה מלא',
    'קמח, חיטה': 'קמח חיטה',
    'קמח ,חיטה': 'קמח חיטה',
    'קמח, כוסמין, מלא': 'קמח כוסמין מלא',
    'קמח ,כוסמין, מלא': 'קמח כוסמין מלא',
    'קמח, שיפון, מלא': 'קמח שיפון מלא',
    'קמח ,שיפון, מלא': 'קמח שיפון מלא',
    'שמן, זית': 'שמן זית',
    'שמן ,זית': 'שמן זית',
    'שמן, זית, כתית מעולה': 'שמן זית כתית מעולה',
    'שמן ,זית, כתית מעולה': 'שמן זית כתית מעולה',
    'שמן, קנולה': 'שמן קנולה',
    'שמן ,קנולה': 'שמן קנולה',
    'שמן, סויה': 'שמן סויה',
    'שמן ,סויה': 'שמן סויה',
    'שמן, חמניות': 'שמן חמניות',
    'שמן ,חמניות': 'שמן חמניות',
    'שמן, תירס': 'שמן תירס',
    'שמן ,תירס': 'שמן תירס',
    'חמאה, ללא מלח': 'חמאה',
    'חמאה ,ללא מלח': 'חמאה',
    'חמאה, מומלחת': 'חמאה',
    'חמאה ,מומלחת': 'חמאה',
    'מים, ברז': 'מים',
    'מים ,ברז': 'מים',
    'מים, מי ברז': 'מים',
    'מים ,מי ברז': 'מים',
    'מים, מינרליים': 'מים מינרליים',
    'מים ,מינרליים': 'מים מינרליים',
    'ביצה, שלמה, טרייה': 'ביצים',
    'ביצה ,שלמה, טרייה': 'ביצים',
    'ביצה, חלמון, טרי': 'חלמון ביצה',
    'ביצה ,חלמון, טרי': 'חלמון ביצה',
    'ביצה, חלבון, טרי': 'חלבון ביצה',
    'ביצה ,חלבון, טרי': 'חלבון ביצה',
    'ביצים, שלמות, טריות': 'ביצים',
    'ביצים ,שלמות, טריות': 'ביצים',
    'חלב, פרה, 3% שומן': 'חלב',
    'חלב ,פרה, 3% שומן': 'חלב',
    'חלב, 3% שומן': 'חלב',
    'חלב ,3% שומן': 'חלב',
    'חלב, 1% שומן': 'חלב דל שומן',
    'חלב ,1% שומן': 'חלב דל שומן',
    'שמרים, לאפייה, דחוסים': 'שמרים',
    'שמרים ,לאפייה, דחוסים': 'שמרים',
    'שמרים, יבשים': 'שמרים יבשים',
    'שמרים ,יבשים': 'שמרים יבשים',
    'שמרים, טריים': 'שמרים טריים',
    'שמרים ,טריים': 'שמרים טריים',
    'עמילן, תירס': 'עמילן תירס',
    'עמילן ,תירס': 'עמילן תירס',
    'קקאו, אבקה': 'אבקת קקאו',
    'קקאו ,אבקה': 'אבקת קקאו',
    'אבקת, אפייה': 'אבקת אפייה',
    'אבקת ,אפייה': 'אבקת אפייה',
    'סודה, לשתייה': 'סודה לשתייה',
    'סודה ,לשתייה': 'סודה לשתייה',
    'חומץ, סינתטי': 'חומץ',
    'חומץ ,סינתטי': 'חומץ',
    'חומץ, תפוחים': 'חומץ תפוחים',
    'חומץ ,תפוחים': 'חומץ תפוחים',
    'דבש, דבורים': 'דבש',
    'דבש ,דבורים': 'דבש',
    'טחינה, גולמית': 'טחינה גולמית',
    'טחינה ,גולמית': 'טחינה גולמית',
    'שיבולת שועל, פתיתים': 'שיבולת שועל',
    'שיבולת שועל ,פתיתים': 'שיבולת שועל'
  };

  if (exactMap[cleaned]) {
    return exactMap[cleaned];
  }

  // Regex patterns for catalog inverted formats
  if (/^סוכר\s*,\s*לבן(?:\s*,\s*רגיל\s*או\s*קוביות)?/i.test(cleaned)) {
    return 'סוכר לבן';
  }
  if (/^סוכר\s*,\s*חום/i.test(cleaned)) {
    return 'סוכר חום';
  }
  if (/^סוכר\s*,\s*דמררה/i.test(cleaned)) {
    return 'סוכר דמררה';
  }
  if (/^סוכר\s*,\s*אבקה/i.test(cleaned)) {
    return 'אבקת סוכר';
  }
  if (/^מלח\s*,\s*שולחן/i.test(cleaned)) {
    return 'מלח';
  }
  if (/^מים\s*,\s*(?:ברז|מי ברז)/i.test(cleaned)) {
    return 'מים';
  }
  if (/^קמח\s*,\s*חיטה\s*,\s*לבן/i.test(cleaned)) {
    return 'קמח חיטה';
  }
  if (/^קמח\s*,\s*חיטה\s*,\s*מלא/i.test(cleaned)) {
    return 'קמח חיטה מלא';
  }
  if (/^שמן\s*,\s*זית/i.test(cleaned)) {
    return 'שמן זית';
  }
  if (/^שמן\s*,\s*קנולה/i.test(cleaned)) {
    return 'שמן קנולה';
  }
  if (/^חמאה\s*,\s*ללא מלח/i.test(cleaned)) {
    return 'חמאה';
  }

  return null;
}

export function isIsraeliOrUsSource(source?: string): boolean {
  if (!source) return false;
  const s = source.toLowerCase().trim();
  return (
    s === 'isr' ||
    s === 'il' ||
    s.includes('ישראלי') ||
    s.includes('ישראל') ||
    s.includes('משרד הבריאות') ||
    s === 'usda' ||
    s === 'us' ||
    s.includes('ארה"ב') ||
    s.includes('ארהב') ||
    s.includes('usda')
  );
}

export function resolveIngredientNameFromFood(food: Food | any, customName?: string): {
  targetName: string;
  standardName?: string;
  labelDisplayDescription: string;
} {
  if (!food) {
    return { targetName: customName || '', standardName: undefined, labelDisplayDescription: '' };
  }
  const source = food.source;
  const isIsraeliOrUs = isIsraeliOrUsSource(source);
  const rawLabelDesc = (food.labelDisplayDescription || food.label_display_description || '').trim();
  const rawStandardName = (food.originalName || food.original_name || '').trim();
  const rawFoodName = (food.nameHe || food.nameEn || '').trim();

  let targetName = '';

  if (customName && customName.trim()) {
    targetName = customName.trim();
  } else if (!isIsraeliOrUs) {
    // בבחירת רכיב מתכון מתוך מאגר שאינו ישראלי ואינו מארה"ב:
    // 1. תיאור לתצוגה בתווית (אופציונלי)
    // 2. שם תקני (originalName)
    // 3. שם הרכיב (nameHe)
    targetName = rawLabelDesc || rawStandardName || rawFoodName;
  } else {
    // מאגר ישראלי או מארה"ב
    targetName = rawFoodName;
  }

  const standardName = rawStandardName || getStandardCatalogName(targetName) || undefined;

  return {
    targetName,
    standardName,
    labelDisplayDescription: rawLabelDesc,
  };
}

/**
 * Returns the official standard name of an ingredient for label presentation.
 * Per regulatory rules (ת"י 1145) and user requirements:
 * 1. If an ingredient has a standard name specified in "שם תקני" (originalName, e.g. "סוכר לבן"),
 *    that exact standard name MUST appear on the nutrition label.
 * 2. If a labelDisplayDescription is provided, it is used.
 * 3. If matched to a database food, the standard name from the DB ("שם תקני" / originalName) takes precedence over the raw catalog name.
 * 4. Any internal matching notes like "(דומה ממאגר...)" or "(לא קיים במאגר)" must never appear on the label.
 */
export function getCleanLabelIngredientName(
  ing: {
    foodId?: string;
    nameHe?: string;
    labelDisplayDescription?: string;
    originalName?: string;
    [key: string]: any;
  },
  foods?: Food[]
): string {
  // 1. Resolve matched database food if available
  let matchedDbFood: Food | undefined = undefined;
  if (foods && foods.length > 0) {
    if (ing.foodId && !String(ing.foodId).startsWith('temp_missing_')) {
      matchedDbFood = foods.find(f => f.id === ing.foodId || (f.recipeId && f.recipeId === ing.foodId));
    }
    if (!matchedDbFood && (ing as any).matchedFoodId) {
      matchedDbFood = foods.find(f => f.id === (ing as any).matchedFoodId);
    }
    if (!matchedDbFood && ing.originalName) {
      matchedDbFood = foods.find(f => f.nameHe === ing.originalName || (f as any).originalName === ing.originalName || f.id === ing.originalName);
    }
    if (!matchedDbFood && ing.nameHe) {
      const cleanName = cleanParentheticalNotes(ing.nameHe);
      matchedDbFood = foods.find(f => f.nameHe === cleanName || (f as any).originalName === cleanName);
    }
  }

  // Priority 1: Explicit labelDisplayDescription on the ingredient ("תיאור לתצוגה בתווית")
  // If a value exists in "תיאור לתצוגה בתווית", it replaces the ingredient name or standard name on the label
  if (ing.labelDisplayDescription && ing.labelDisplayDescription.trim()) {
    const rawDesc = ing.labelDisplayDescription.trim();
    const catalogMapped = getStandardCatalogName(rawDesc);
    if (catalogMapped) return catalogMapped;

    const cleaned = cleanParentheticalNotes(rawDesc);
    if (cleaned) return cleaned;
  }

  // Priority 2: Explicit standard name entered or set on this ingredient ("שם תקני")
  // For example, when "סוכר לבן" is in the "שם תקני" field (ing.originalName).
  if (ing.originalName && ing.originalName.trim()) {
    const rawOrig = ing.originalName.trim();
    const catalogMapped = getStandardCatalogName(rawOrig);
    if (catalogMapped) return catalogMapped;

    const cleanedOrig = cleanParentheticalNotes(rawOrig);
    if (cleanedOrig) {
      const secondCheck = getStandardCatalogName(cleanedOrig);
      return secondCheck || cleanedOrig;
    }
  }

  // Priority 3: Standard name from matched database food ("שם תקני מהמאגר")
  if (matchedDbFood && !String(matchedDbFood.id || '').startsWith('temp_missing_')) {
    const isIsraeliOrUs = isIsraeliOrUsSource(matchedDbFood.source);
    const dbOrig = (matchedDbFood.originalName || (matchedDbFood as any).original_name || '').trim();
    const dbLabelDesc = (matchedDbFood.labelDisplayDescription || (matchedDbFood as any).label_display_description || '').trim();

    if (!isIsraeliOrUs) {
      // במאגר שאינו ישראלי ואינו מארה"ב: תיאור לתצוגה בתווית -> שם תקני -> שם הרכיב
      if (dbLabelDesc) {
        const catalogMapped = getStandardCatalogName(dbLabelDesc);
        if (catalogMapped) return catalogMapped;
        const cleaned = cleanParentheticalNotes(dbLabelDesc);
        if (cleaned) return cleaned;
      }
      if (dbOrig) {
        const catalogMapped = getStandardCatalogName(dbOrig);
        if (catalogMapped) return catalogMapped;
        const cleanedDbOrig = cleanParentheticalNotes(dbOrig);
        if (cleanedDbOrig) return cleanedDbOrig;
      }
    } else {
      // 3a. originalName / original_name from DB food ("שם תקני")
      if (dbOrig) {
        const catalogMapped = getStandardCatalogName(dbOrig);
        if (catalogMapped) return catalogMapped;
        const cleanedDbOrig = cleanParentheticalNotes(dbOrig);
        if (cleanedDbOrig) return cleanedDbOrig;
      }

      // 3b. labelDisplayDescription from DB food
      if (dbLabelDesc) {
        const catalogMapped = getStandardCatalogName(dbLabelDesc);
        if (catalogMapped) return catalogMapped;
        const cleaned = cleanParentheticalNotes(dbLabelDesc);
        if (cleaned) return cleaned;
      }
    }

    // 3c. Matched food nameHe check for standard catalog name
    if (matchedDbFood.nameHe && matchedDbFood.nameHe.trim()) {
      const catalogMapped = getStandardCatalogName(matchedDbFood.nameHe.trim());
      if (catalogMapped) return catalogMapped;
      const cleanedDbName = cleanParentheticalNotes(matchedDbFood.nameHe.trim());
      if (cleanedDbName) return cleanedDbName;
    }
  }

  // Priority 4: If ing has matchedFoodName
  if ((ing as any).matchedFoodName) {
    const rawMatched = String((ing as any).matchedFoodName).trim();
    const catalogMapped = getStandardCatalogName(rawMatched);
    if (catalogMapped) return catalogMapped;
    const cleaned = cleanParentheticalNotes(rawMatched);
    if (cleaned) return cleaned;
  }

  // Priority 5: Fallback to ing.nameHe
  const rawName = ing.nameHe || '';
  const catalogMapped = getStandardCatalogName(rawName);
  if (catalogMapped) return catalogMapped;

  const cleaned = cleanParentheticalNotes(rawName);
  return cleaned || rawName;
}

/**
 * Helper utility to consistently map any alphanumeric Firestore string ID
 * to a clean, stable numbers-only internal ID for the recipe.
 */
export function applyStandardRounding(val: number, itemHe: string) {
  if (itemHe === 'אנרגיה (קלוריות)' || itemHe === 'אנרגיה') return Math.round(val).toString();

  // Zero thresholds from JSON
  if (['חלבונים', 'סך הפחמימות', 'סך השומנים', 'סוכרים'].includes(itemHe) && val < 0.5) return "0";
  if (itemHe === 'נתרן' && val < 5) return "0";
  if (itemHe === 'כולסטרול' && val <= 2.5) return "0";

  if (val > 10) return Math.round(val).toString();
  if (val >= 0.5) return val.toFixed(1);
  return "0";
}

export function getNumericId(id?: string): string {
  if (!id) return '';
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    const char = id.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0; // Convert to 32bit integer
  }
  // Convert to absolute positive number and return as string
  return Math.abs(hash).toString();
}

/**
 * Safely formats an additive's name and E-number for regulatory compliance text.
 * The E-number should be inside parentheses next to the clean name.
 * Example outcome: "סורבט האשלגן (E202)" rather than "סורבט האשלגן E202".
 */
export function formatAdditiveName(nameHe: string, eNumber?: string): string {
  if (!nameHe) return '';
  
  // Extract name and clean it up (including parenthetical DB notes)
  let cleanName = cleanParentheticalNotes(nameHe.trim());
  
  // If cleanName contains " - ", get the part after " - " (often used for categories like "מעכב חמצון - לציטין")
  if (cleanName.includes(' - ')) {
    cleanName = cleanName.split(' - ')[1].trim();
  }

  // Get raw E-number from eNumber prop or try to match it from the name itself
  let rawENumber = eNumber ? eNumber.trim() : '';
  if (!rawENumber) {
    // Regex to find E-numbers like E330, E-330, E 330, E-960a, etc. inside the name
    const match = cleanName.match(/\b(E[- ]?\d+[a-z]?)\b/i);
    if (match) {
      rawENumber = match[1].trim();
    }
  }

  // Clean the raw E-number of parentheses and spacing
  if (rawENumber) {
    rawENumber = rawENumber.replace(/[()]/g, '').trim();
    // Normalize format to bold uppercase E and digits, e.g., E330 or E-330
    if (!rawENumber.toUpperCase().startsWith('E')) {
      rawENumber = 'E' + rawENumber;
    }
  }

  // Remove the E-number part and any enveloping parentheses/brackets from the clean name to avoid duplicates
  if (rawENumber) {
    // Escaping characters for use in regex
    const escapedE = rawENumber.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
    // Patterns to remove e.g., "(E330)", "(E-330)", "E330", "E-330", " E330", etc.
    const removeRegexes = [
      new RegExp(`\\s*\\(\\s*${escapedE}\\s*\\)`, 'i'),
      new RegExp(`\\s*\\[\\s*${escapedE}\\s*\\]`, 'i'),
      new RegExp(`\\s*${escapedE}`, 'i')
    ];
    for (const regex of removeRegexes) {
      cleanName = cleanName.replace(regex, '');
    }
  }

  // Ensure cleanName doesn't end with double-parentheses or empty parentheses from other remnants
  cleanName = cleanName.replace(/\s*\(\s*\)/g, '').trim();

  // If there's an E-number, wrap it in parentheses and append to the cleanName
  if (rawENumber) {
    return `${cleanName} (${rawENumber})`.trim();
  }
  
  return cleanName;
}

export function mergeSubIngredients(subs: SubIngredient[]): SubIngredient[] {
  const merged: SubIngredient[] = [];
  const nameToMerged = new Map<string, number>();
  
  subs.forEach(s => {
    const key = s.nameHe.trim();
    if (nameToMerged.has(key)) {
      const idx = nameToMerged.get(key)!;
      const target = merged[idx];
      if (target.weightPer100g !== undefined && s.weightPer100g !== undefined) {
        target.weightPer100g = Math.min(100, target.weightPer100g + s.weightPer100g);
      }
      if (target.percentage !== undefined && s.percentage !== undefined) {
        target.percentage = Math.min(100, target.percentage + s.percentage);
      }
      if (s.showQidOnLabel === true) {
        target.showQidOnLabel = true;
      }
    } else {
      nameToMerged.set(key, merged.length);
      merged.push({ ...s });
    }
  });
  return merged;
}

export function mergeIngredientsByOriginalName(ingredients: RecipeIngredient[]): RecipeIngredient[] {
  const merged: RecipeIngredient[] = [];

  const normalizeKey = (str?: string): string => {
    if (!str) return "";
    return str.trim().replace(/\s+/g, " ").toLowerCase();
  };

  ingredients.forEach((ing) => {
    const isServing = !!ing.isServingScenario;
    const normNameHe = normalizeKey(ing.nameHe);
    const normOrig = normalizeKey(ing.originalName);
    const foodId = ing.foodId ? ing.foodId.trim() : "";
    const normENumber = ing.eNumber ? ing.eNumber.trim().toUpperCase().replace(/[-\s]/g, "") : "";

    // Check for existing matching ingredient in merged list
    let matchIdx = -1;
    for (let i = 0; i < merged.length; i++) {
      const target = merged[i];
      if (!!target.isServingScenario !== isServing) continue;

      // Match 1: Same foodId (if foodId is valid and non-empty)
      if (foodId && target.foodId && foodId === target.foodId.trim()) {
        matchIdx = i;
        break;
      }

      // Match 2: Same Hebrew display name
      if (normNameHe && target.nameHe && normNameHe === normalizeKey(target.nameHe)) {
        matchIdx = i;
        break;
      }

      // Match 3: Same originalName if provided
      if (normOrig && target.originalName && normOrig === normalizeKey(target.originalName)) {
        matchIdx = i;
        break;
      }

      // Match 4: Same E-number if both are additives with E-numbers
      if (normENumber && target.eNumber) {
        const targetENumber = target.eNumber.trim().toUpperCase().replace(/[-\s]/g, "");
        if (normENumber === targetENumber) {
          matchIdx = i;
          break;
        }
      }
    }

    if (matchIdx !== -1) {
      const target = merged[matchIdx];

      // Sum weight
      const prevWeight = target.weight || 0;
      const addWeight = ing.weight || 0;
      target.weight = prevWeight + addWeight;

      // Update solids if present
      if (ing.solids !== undefined) {
        target.solids = (target.solids || 0) + ing.solids;
      }

      // Water per 100g: weighted average
      if (target.weight > 0 && target.water_100g !== undefined && ing.water_100g !== undefined) {
        target.water_100g = ((target.water_100g * prevWeight) + (ing.water_100g * addWeight)) / target.weight;
      }

      // If either needs QID, keep it
      if (ing.showQidOnLabel === true) {
        target.showQidOnLabel = true;
      }

      // If either is additive, mark additive
      if (ing.isAdditive) {
        target.isAdditive = true;
      }
      if (!target.technologicalRole && ing.technologicalRole) {
        target.technologicalRole = ing.technologicalRole;
      }
      if (!target.eNumber && ing.eNumber) {
        target.eNumber = ing.eNumber;
      }
      if (!target.labelDisplayDescription && ing.labelDisplayDescription) {
        target.labelDisplayDescription = ing.labelDisplayDescription;
      }
      if (!target.originalName && ing.originalName) {
        target.originalName = ing.originalName;
      }

      // Merge sub-ingredients if composite
      if (ing.subIngredients && ing.subIngredients.length > 0) {
        if (!target.subIngredients) {
          target.subIngredients = [];
        }
        target.subIngredients = mergeSubIngredients([...target.subIngredients, ...ing.subIngredients]);
      }

      // Keep original names list for allergen and QID matching
      if (!target.originalNamesList) {
        target.originalNamesList = [target.nameHe];
      }
      if (ing.nameHe && !target.originalNamesList.includes(ing.nameHe)) {
        target.originalNamesList.push(ing.nameHe);
      }
      if (ing.originalNamesList) {
        ing.originalNamesList.forEach((name) => {
          if (!target.originalNamesList!.includes(name)) {
            target.originalNamesList!.push(name);
          }
        });
      }

      // Merge allergen tags
      if (ing.containsAllergens && ing.containsAllergens.length > 0) {
        const current = new Set(target.containsAllergens || []);
        ing.containsAllergens.forEach((a) => current.add(a));
        target.containsAllergens = Array.from(current);
      }
      if (ing.mayContainAllergens && ing.mayContainAllergens.length > 0) {
        const current = new Set(target.mayContainAllergens || []);
        ing.mayContainAllergens.forEach((a) => current.add(a));
        target.mayContainAllergens = Array.from(current);
      }
    } else {
      // Add as new entry
      merged.push({
        ...ing,
        nameHe: ing.nameHe ? ing.nameHe.trim() : (ing.originalName ? ing.originalName.trim() : ""),
        originalName: ing.originalName ? ing.originalName.trim() : undefined,
        labelDisplayDescription: ing.labelDisplayDescription ? ing.labelDisplayDescription.trim() : undefined,
        originalNamesList: ing.originalNamesList && ing.originalNamesList.length > 0
          ? [...ing.originalNamesList]
          : [ing.nameHe ? ing.nameHe.trim() : ""],
        subIngredients: ing.subIngredients ? mergeSubIngredients([...ing.subIngredients]) : undefined,
      });
    }
  });

  return merged;
}

