/**
 * SI 1169 Allergen Verification & Auto-Bolding Engine
 * Enforces Israeli Standard SI 1169 (Section 21) rules from the Maintenance regulatory_rules table:
 * 1. Every allergen declared in "מכיל" (allergens.contains) MUST appear in the ingredients list (ingredientsTextHe).
 * 2. If an allergen appears in "מכיל" but NOT in the ingredients list, it is impossible to bold it in the
 *    ingredients list, and this must be flagged as a regulatory non-compliance in the inspection report.
 * 3. Every allergen in "מכיל" that appears in the ingredients list must be bolded (**...**). If it was not
 *    bolded before inspection, the report flags that it was not bolded on the source label and auto-bolds it.
 */

export interface AllergenRuleGroup {
  canonicalName: string;
  triggers: string[];
  explicitTerms: string[];
  derivativeTerms: string[];
  excludePhrases?: string[];
}

export const SI_1169_ALLERGEN_GROUPS: AllergenRuleGroup[] = [
  {
    canonicalName: 'חלב',
    triggers: ['חלב', 'חלבי', 'לקטוז', 'רכיבי חלב', 'מוצרי חלב', 'milk', 'dairy', 'lactose'],
    explicitTerms: ['רכיבי חלב', 'אבקת חלב', 'מוצרי חלב', 'חלבון חלב', 'שומן חלב', 'חלב'],
    derivativeTerms: [
      "גבינת צ'דר",
      'גבינת צדר',
      "אבקת גבינת צ'דר",
      "צ'דר",
      'צדר',
      'גבינה',
      'גבינת',
      'גבינות',
      'מי גבינה',
      'אבקת מי גבינה',
      'חמאה',
      'שמנת',
      'לקטוז',
      'קזאין',
      'קזאינט',
      'יוגורט',
      'מוצרלה',
      'פרמזן',
      "פרמז'ן",
      'ריקוטה',
      "קוטג'"
    ],
    excludePhrases: [
      'חומצת חלב',
      'מתחלב',
      'מתחלבים',
      'תחליב',
      'חלב קוקוס',
      'חלב סויה',
      'חלב שקדים',
      'חלב שיבולת שועל',
      'חלב אורז',
      'חלבון חיטה',
      'חלבון סויה',
      'חלבון צמחי',
      'חלבון אפונה',
      'חלבון ביצה',
      'חמאת קקאו',
      'חמאת בוטנים',
      'חמאת שיאה',
      'חמאת שקדים',
      'חמאת לוז'
    ]
  },
  {
    canonicalName: 'גלוטן (דגנים)',
    triggers: ['גלוטן', 'חיטה', 'שעורה', 'שיפון', 'שיבולת שועל', 'כוסמין', 'דורום', 'סמולינה', 'לתת', 'gluten', 'wheat', 'barley', 'rye', 'oats'],
    explicitTerms: ['גלוטן', 'חיטה', 'קמח חיטה', 'עמילן חיטה', 'חלבון חיטה', 'שעורה', 'שיפון', 'שיבולת שועל', 'כוסמין'],
    derivativeTerms: ['דורום', 'סמולינה', 'סולת', 'לתת', 'בורגול', 'קוסקוס'],
    excludePhrases: ['ללא גלוטן', 'נטול גלוטן', 'עמילן תירס', 'קמח תירס', 'קמח אורז', 'קמח תפוחי אדמה', 'קמח טפיוקה', 'קמח שקדים', 'קמח חומוס', 'קמח עדשים', 'קמח תורמוס', 'קמח סויה']
  },
  {
    canonicalName: 'סויה',
    triggers: ['סויה', 'פולי סויה', 'לציטין סויה', 'soy', 'soya'],
    explicitTerms: ['לציטין סויה', 'חלבון סויה', 'שמן סויה', 'פולי סויה', 'רוטב סויה', 'קמח סויה', 'סויה'],
    derivativeTerms: ['טופו', 'אדממה', 'מיסו']
  },
  {
    canonicalName: 'ביצים',
    triggers: ['ביצים', 'ביצה', 'חלמון', 'אלבומין', 'egg', 'eggs'],
    explicitTerms: ['חלמון ביצה', 'חלבון ביצה', 'אבקת ביצים', 'ביצים', 'ביצה'],
    derivativeTerms: ['חלמון', 'חלמונים', 'אלבומין', 'ליזוזים']
  },
  {
    canonicalName: 'חרדל',
    triggers: ['חרדל', 'mustard'],
    explicitTerms: ['זרעי חרדל', 'אבקת חרדל', 'שמן חרדל', 'ממרח חרדל', 'חרדל'],
    derivativeTerms: []
  },
  {
    canonicalName: 'סלרי',
    triggers: ['סלרי', 'celery'],
    explicitTerms: ['שורש סלרי', 'זרעי סלרי', 'אבקת סלרי', 'סלרי'],
    derivativeTerms: []
  },
  {
    canonicalName: 'שומשום',
    triggers: ['שומשום', 'טחינה', 'sesame'],
    explicitTerms: ['זרעי שומשום', 'שמן שומשום', 'שומשום'],
    derivativeTerms: ['טחינה']
  },
  {
    canonicalName: 'בוטנים',
    triggers: ['בוטנים', 'בוטן', 'אגוזי אדמה', 'peanut', 'peanuts'],
    explicitTerms: ['חמאת בוטנים', 'שמן בוטנים', 'אגוזי אדמה', 'בוטנים', 'בוטן'],
    derivativeTerms: []
  },
  {
    canonicalName: 'אגוזים',
    triggers: ['אגוז', 'אגוזים', 'אגוזי', 'שקד', 'שקדים', 'לוז', 'מלך', 'פקאן', 'קשיו', 'פיסטוק', 'מקדמיה', 'ברזיל', 'צנובר', 'ערמונים', 'nuts', 'tree nuts', 'almond', 'hazelnut', 'walnut', 'pecan', 'cashew', 'pistachio'],
    explicitTerms: ['אגוזי לוז', 'אגוזי מלך', 'אגוזי פקאן', 'אגוזי קשיו', 'אגוזי מקדמיה', 'אגוזי ברזיל', 'אגוזים', 'אגוזי', 'אגוז', 'שקדים', 'שקד', 'פיסטוק', 'פקאן', 'קשיו', 'לוז'],
    derivativeTerms: ['מרציפן', 'פרלינה', 'ערמונים', 'צנובר'],
    excludePhrases: ['אגוז מוסקט', 'אגוזי אדמה']
  },
  {
    canonicalName: 'דגים',
    triggers: ['דגים', 'דג', 'fish', 'אנשובי', 'טונה', 'סלמון'],
    explicitTerms: ["ג'לטין דגים", 'רוטב דגים', 'שמן דגים', 'דגים', 'דג'],
    derivativeTerms: ['אנשובי', 'טונה', 'סלמון', 'בקלה', 'הרינג', 'סרדינים', 'מקרל', 'אמנון', 'בורי']
  },
  {
    canonicalName: 'סולפיט (דו-תחמוצת הגופרית)',
    triggers: ['סולפיט', 'סולפיטים', 'גופרית', 'so2', 'sulfite', 'sulphite'],
    explicitTerms: ['דו תחמוצת הגופרית', 'דו-תחמוצת הגופרית', 'גופרית דו חמצנית', 'גופרית דו-חמצנית', 'סולפיטים', 'סולפיט'],
    derivativeTerms: ['ביסולפיט', 'מטאביסולפיט', 'E220', 'E221', 'E222', 'E223', 'E224', 'E225', 'E226', 'E227', 'E228']
  },
  {
    canonicalName: 'סרטנים ורכיכות',
    triggers: ['סרטנים', 'סרטן', 'רכיכות', 'שרימפס', 'לובסטר', 'צדפות', 'crustaceans', 'molluscs'],
    explicitTerms: ['סרטנים', 'סרטן', 'רכיכות'],
    derivativeTerms: ['שרימפס', 'לובסטר', 'צדפות', 'דיונון', 'תמנון', 'קלמארי']
  },
  {
    canonicalName: 'תורמוס',
    triggers: ['תורמוס', 'lupin'],
    explicitTerms: ['קמח תורמוס', 'פולי תורמוס', 'תורמוס'],
    derivativeTerms: []
  }
];

export interface Allergen1169Analysis {
  /** All allergens declared under "מכיל" (contains) */
  declaredContains: string[];
  /** Allergens from "מכיל" that DO appear in the ingredients list (directly or via derivative) */
  presentInIngredients: string[];
  /** Allergens from "מכיל" that DO NOT appear in the ingredients list at all (so they CANNOT be bolded in ingredients) */
  missingFromIngredients: string[];
  /** Allergens from "מכיל" that only appear via a derivative (e.g. צ'דר without the word חלב) */
  derivativeOnlyInIngredients: Array<{ allergen: string; derivativesFound: string[] }>;
  /** Allergens from "מכיל" that appear in ingredientsTextHe but were NOT wrapped in **...** in the raw text */
  unboldedInIngredientsText: string[];
  /** Whether the source label before inspection lacked bold allergens in the ingredients list */
  sourceNotBoldedBeforeInspection: boolean;
  /** Whether the 1169 allergen rule passes 100% without missing or unbolded allergens */
  passed: boolean;
  /** Ingredients text with all present allergens/derivatives guaranteed to be wrapped in **...** */
  boldedIngredientsTextHe: string;
  /** Detailed regulatory note for the 1169 compliance report */
  reportNote: string;
  /** Detailed summary for the 1169 modifications card */
  modificationOriginalValue: string;
  modificationNewValue: string;
  modificationExplanation: string;
}

/**
 * Helper to mask excluded phrases so they aren't falsely matched as allergens
 * (e.g. "מתחלב" or "חומצת חלב" or "חמאת קקאו" should not match "חלב" or "חמאה").
 */
function maskExcludedPhrases(text: string, excludePhrases: string[] = []): string {
  let masked = text;
  for (const phrase of excludePhrases) {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    masked = masked.replace(new RegExp(escaped, 'gi'), (m) => '_'.repeat(m.length));
  }
  return masked;
}

/**
 * Checks if a Hebrew term appears in the text as a standalone word or with standard Hebrew prefixes (ו, ב, ל, מ, ה, כ, ש).
 */
function findTermInHebrewText(maskedText: string, term: string): boolean {
  const cleanTerm = term.trim();
  if (!cleanTerm) return false;
  const escaped = cleanTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Match term preceded by start-of-string, non-Hebrew letter, or valid prefix, and followed by non-Hebrew letter or end
  const regex = new RegExp(`(?:^|[^א-תa-zA-Z0-9]|\\b|[ובלמהכש])${escaped}(?=$|[^א-תa-zA-Z0-9])`, 'i');
  return regex.test(maskedText);
}

/**
 * Checks if a matched term is already bolded (**...**) in the raw text.
 */
function isTermBoldedInText(rawText: string, terms: string[], excludePhrases: string[] = []): boolean {
  if (!rawText || !rawText.includes('**')) return false;
  const boldSegments = [...rawText.matchAll(/\*\*(.*?)\*\*/g)].map((m) => m[1]);
  if (boldSegments.length === 0) return false;
  const joinedBold = boldSegments.join(' | ');
  const maskedBold = maskExcludedPhrases(joinedBold, excludePhrases);
  return terms.some((t) => findTermInHebrewText(maskedBold, t));
}

/**
 * Wraps occurrences of target terms in **...** if not already inside **...**.
 */
function boldTermsInText(rawText: string, termsToBold: string[], allExcludePhrases: string[] = []): string {
  if (!rawText || termsToBold.length === 0) return rawText;

  // Step 1: Temporarily protect excluded phrases (e.g., מתחלב, חומצת חלב, חמאת קקאו) and existing **bold** blocks
  const placeholders: string[] = [];
  const protect = (match: string) => {
    const idx = placeholders.length;
    placeholders.push(match);
    return `@@PH_${idx}@@`;
  };

  let working = rawText;

  // Protect existing **...** blocks first
  working = working.replace(/\*\*[^*]+\*\*/g, (m) => protect(m));

  // Protect excluded phrases so we never bold "חלב" inside "מתחלב" or "חומצת חלב"
  const sortedExcludes = [...new Set(allExcludePhrases)].sort((a, b) => b.length - a.length);
  for (const excl of sortedExcludes) {
    if (!excl) continue;
    const escapedExcl = excl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    working = working.replace(new RegExp(`(?:[ובלמהכש])?${escapedExcl}`, 'gi'), (m) => protect(m));
  }

  // Sort terms longest-first so "גבינת צ'דר" or "לציטין סויה" is bolded as a full phrase before "צ'דר" or "סויה"
  const uniqueTerms = [...new Set(termsToBold.map((t) => t.trim()).filter((t) => t.length >= 2))].sort(
    (a, b) => b.length - a.length
  );

  for (const term of uniqueTerms) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[^א-תa-zA-Z0-9@_])((?:[ובלמהכש])?${escaped})(?=$|[^א-תa-zA-Z0-9@_])`, 'gi');
    working = working.replace(regex, (_full, prefix, matchedWord) => {
      return `${prefix}${protect(`**${matchedWord}**`)}`;
    });
  }

  // Restore placeholders (may be nested if a placeholder was created)
  let restored = working;
  for (let pass = 0; pass < 3; pass++) {
    if (!restored.includes('@@PH_')) break;
    restored = restored.replace(/@@PH_(\d+)@@/g, (_m, idxStr) => placeholders[Number(idxStr)] ?? _m);
  }

  return restored;
}

/**
 * Extracts declared "מכיל" allergens from `result.allergens`.
 */
function extractDeclaredContainsAllergens(result: any): string[] {
  const rawList: string[] = [];

  if (Array.isArray(result?.allergens?.contains)) {
    for (const item of result.allergens.contains) {
      if (typeof item === 'string' && item.trim()) {
        rawList.push(item.trim());
      }
    }
  }

  // Also check if formattedContainsHe contains explicit allergen names (e.g., when user edited "מכיל:" field)
  const formattedContains = String(result?.allergens?.formattedContainsHe || '').trim();
  if (
    formattedContains &&
    !formattedContains.includes('סומנו בבולט') &&
    !formattedContains.includes('סומנו בהדגשה') &&
    !formattedContains.includes('ללא רכיבים אלרגניים')
  ) {
    const cleaned = formattedContains
      .replace(/^מידע על אלרגנים\s*:?\s*/i, '')
      .replace(/^מכיל\s*:?\s*/i, '')
      .trim();
    const parts = cleaned
      .split(/[,،;/•\n]+/)
      .map((s) => s.replace(/\.$/, '').trim())
      .filter((s) => s.length > 1);
    for (const p of parts) {
      if (!rawList.includes(p)) {
        rawList.push(p);
      }
    }
  }

  return rawList;
}

/**
 * Performs complete SI 1169 allergen analysis and auto-bolding on an inspection result.
 */
export function analyzeAllergens1169(result: any): Allergen1169Analysis {
  const rawIngredientsText = String(result?.ingredientsTextHe || '').trim();
  const strippedIngredientsText = rawIngredientsText.replace(/\*\*/g, '');
  const declaredContains = extractDeclaredContainsAllergens(result);

  const presentInIngredients: string[] = [];
  const missingFromIngredients: string[] = [];
  const derivativeOnlyInIngredients: Array<{ allergen: string; derivativesFound: string[] }> = [];
  const unboldedInIngredientsText: string[] = [];

  const termsToBold: string[] = [];
  const allExcludePhrases: string[] = SI_1169_ALLERGEN_GROUPS.flatMap((g) => g.excludePhrases || []);

  // Also include any explicitly marked allergens from result.ingredientsList
  if (Array.isArray(result?.ingredientsList)) {
    for (const ing of result.ingredientsList) {
      if (ing?.isAllergen && ing?.nameHe) {
        termsToBold.push(String(ing.nameHe).trim());
      }
    }
  }

  // Evaluate each allergen declared in "מכיל" (declaredContains)
  for (const declaredItem of declaredContains) {
    const itemLower = declaredItem.toLowerCase();

    // Find matching SI 1169 allergen group(s)
    const matchedGroups = SI_1169_ALLERGEN_GROUPS.filter((g) =>
      g.triggers.some((trig) => itemLower.includes(trig.toLowerCase()))
    );

    if (matchedGroups.length > 0) {
      let foundExplicit = false;
      let foundDerivative = false;
      let wasAlreadyBolded = false;
      const matchedDerivativeWords: string[] = [];

      // Also extract any specific sub-items in parentheses, e.g. "אגוזים (לוז, מלך)" or "גלוטן (חיטה)"
      const subTokens = declaredItem
        .split(/[\s,()/[\]]+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 2);

      for (const group of matchedGroups) {
        const maskedForGroup = maskExcludedPhrases(strippedIngredientsText, group.excludePhrases || []);

        const explicitMatches = [
          ...group.explicitTerms,
          ...subTokens.filter((st) => group.explicitTerms.includes(st))
        ].filter((term) => findTermInHebrewText(maskedForGroup, term));

        const derivativeMatches = group.derivativeTerms.filter((term) =>
          findTermInHebrewText(maskedForGroup, term)
        );

        const groupMatchedTerms = [...explicitMatches, ...derivativeMatches];
        if (groupMatchedTerms.length > 0) {
          const afterBoldingGroup = boldTermsInText(rawIngredientsText, groupMatchedTerms, group.excludePhrases || []);
          const anyBoldedBefore = isTermBoldedInText(rawIngredientsText, groupMatchedTerms, group.excludePhrases || []);
          // Only consider it already properly bolded if it had ** around the terms AND no unbolded occurrences remained
          if (anyBoldedBefore && afterBoldingGroup === rawIngredientsText) {
            wasAlreadyBolded = true;
          }
        }

        if (explicitMatches.length > 0) {
          foundExplicit = true;
          termsToBold.push(...explicitMatches);
        }

        if (derivativeMatches.length > 0) {
          foundDerivative = true;
          matchedDerivativeWords.push(...derivativeMatches);
          termsToBold.push(...derivativeMatches);
        }
      }

      if (!foundExplicit && !foundDerivative) {
        // Check if the literal declaredItem string itself appears in strippedIngredientsText
        const cleanLiteral = declaredItem.replace(/\([^)]*\)/g, '').trim();
        const maskedGeneral = maskExcludedPhrases(strippedIngredientsText, allExcludePhrases);
        if (cleanLiteral.length >= 2 && findTermInHebrewText(maskedGeneral, cleanLiteral)) {
          foundExplicit = true;
          termsToBold.push(cleanLiteral);
          if (isTermBoldedInText(rawIngredientsText, [cleanLiteral], allExcludePhrases)) {
            wasAlreadyBolded = true;
          }
        }
      }

      if (foundExplicit || foundDerivative) {
        if (!presentInIngredients.includes(declaredItem)) {
          presentInIngredients.push(declaredItem);
        }
        if (!foundExplicit && foundDerivative) {
          derivativeOnlyInIngredients.push({
            allergen: declaredItem,
            derivativesFound: [...new Set(matchedDerivativeWords)]
          });
        }
        if (!wasAlreadyBolded) {
          unboldedInIngredientsText.push(declaredItem);
        }
      } else {
        if (!missingFromIngredients.includes(declaredItem)) {
          missingFromIngredients.push(declaredItem);
        }
      }
    } else {
      // Custom / non-standard allergen in "מכיל"
      const cleanToken = declaredItem.replace(/\([^)]*\)/g, '').trim();
      if (cleanToken.length >= 2 && findTermInHebrewText(strippedIngredientsText, cleanToken)) {
        presentInIngredients.push(declaredItem);
        termsToBold.push(cleanToken);
        if (!isTermBoldedInText(rawIngredientsText, [cleanToken], [])) {
          unboldedInIngredientsText.push(declaredItem);
        }
      } else {
        missingFromIngredients.push(declaredItem);
      }
    }
  }

  // Also merge any missingFromIngredientsList explicitly reported by AI
  if (Array.isArray(result?.allergens?.missingFromIngredientsList)) {
    for (const m of result.allergens.missingFromIngredientsList) {
      const mTrim = String(m || '').trim();
      if (mTrim && !missingFromIngredients.includes(mTrim) && !presentInIngredients.includes(mTrim)) {
        missingFromIngredients.push(mTrim);
      }
    }
  }

  // Also scan strippedIngredientsText for any obvious allergens from SI_1169_ALLERGEN_GROUPS that should be bolded
  for (const group of SI_1169_ALLERGEN_GROUPS) {
    const masked = maskExcludedPhrases(strippedIngredientsText, group.excludePhrases || []);
    for (const term of [...group.explicitTerms, ...group.derivativeTerms]) {
      if (findTermInHebrewText(masked, term)) {
        termsToBold.push(term);
      }
    }
  }

  const boldedIngredientsTextHe = boldTermsInText(rawIngredientsText, termsToBold, allExcludePhrases);

  // Determine if the source label before inspection did not have bolded allergens in the ingredients list
  const aiReportedSourceUnbolded = result?.allergens?.sourceAllergensBoldedInIngredients === false;
  const sourceNotBoldedBeforeInspection =
    aiReportedSourceUnbolded ||
    unboldedInIngredientsText.length > 0 ||
    missingFromIngredients.length > 0 ||
    declaredContains.length > 0;

  // Build regulatory compliance status and notes
  const hasMissing = missingFromIngredients.length > 0;
  const hasUnboldedInCurrentText = unboldedInIngredientsText.length > 0;

  // Passed is false if:
  // 1. An allergen in "מכיל" is missing from the ingredients list (cannot be bolded in ingredients list!), OR
  // 2. An allergen in "מכיל" was not bolded in the ingredients list before inspection (unboldedInCurrentText or aiReportedSourceUnbolded)
  const passed = !hasMissing && !hasUnboldedInCurrentText && !aiReportedSourceUnbolded;

  let reportNote = '';
  let modificationOriginalValue = '';
  let modificationNewValue = '';
  let modificationExplanation = '';

  if (declaredContains.length === 0 && !rawIngredientsText.includes('**') && termsToBold.length === 0) {
    reportNote = 'ללא רכיבים אלרגניים מוצהרים במוצר (סעיף 21 בת"י 1169).';
    modificationOriginalValue = 'ללא אלרגנים';
    modificationNewValue = 'ללא אלרגנים ברשימת הרכיבים';
    modificationExplanation = 'לא זוהו רכיבים אלרגניים במוצר.';
  } else if (hasMissing) {
    const missingStr = missingFromIngredients.join(', ');
    const presentStr = presentInIngredients.length > 0 ? presentInIngredients.join(', ') : '';
    const derivStr =
      derivativeOnlyInIngredients.length > 0
        ? ` כמו כן, עבור [${derivativeOnlyInIngredients.map((d) => `${d.allergen} -> מופיע כ"${d.derivativesFound.join('/')}"`).join('; ')}] מופיעה ברכיבים הנגזרת בלבד ללא שם האלרגן המפורש.`
        : '';

    reportNote =
      `ליקוי רגולטורי (ת"י 1169 סעיף 21): בתווית המקור לפני הבדיקה האלרגנים שצוינו ב"מכיל" (${declaredContains.join(', ')}) לא הודגשו בבולט ברשימת הרכיבים. ` +
      `חמור מכך – האלרגנים הבאים מופיעים ב"מכיל" אך אינם מופיעים כלל ברשימת הרכיבים: [${missingStr}], ולכן גם אי אפשר לסמן ולהדגיש אותם בבולט ברשימת הרכיבים! ` +
      (presentStr ? `(האלרגנים מ"מכיל" שכן נמצאו ברשימת הרכיבים הודגשו בבולט: ${presentStr}).` : '') +
      derivStr +
      ` יש לתקן את רשימת הרכיבים כך שכל רכיב אלרגני מ"מכיל" יופיע בה ויודגש בבולט, או אם מדובר בחשש לזיהום צולב בלבד – להעבירו להצהרת "עלול להכיל".`;

    modificationOriginalValue = `הצהרת "מכיל: ${declaredContains.join(', ')}" ללא הדגשה בבולט ברכיבים (וחסר ברכיבים: ${missingStr})`;
    modificationNewValue = `הדגשה בבולט של [${presentStr || 'האלרגנים הקיימים'}] + התראה על אלרגן ב"מכיל" החסר מרשימת הרכיבים (${missingStr})`;
    modificationExplanation = reportNote;
  } else if (hasUnboldedInCurrentText || aiReportedSourceUnbolded) {
    const presentStr = presentInIngredients.join(', ') || declaredContains.join(', ');
    const derivStr =
      derivativeOnlyInIngredients.length > 0
        ? ` שים לב: עבור [${derivativeOnlyInIngredients.map((d) => `${d.allergen} (מופיע ברכיבים כ-${d.derivativesFound.join(', ')})`).join('; ')}] הנגזרת הודגשה בבולט, אך מומלץ לציין לצידה גם את שם האלרגן המפורש בסוגריים.`
        : '';

    reportNote =
      `ממצא בדיקה (ת"י 1169 סעיף 21): בתווית המקור לפני הבדיקה האלרגנים שצוינו ב"מכיל" (${declaredContains.join(', ')}) לא הודגשו בבולט ברשימת הרכיבים. ` +
      `בהתאם לכללי ת"י 1169 בטבלת הכללים, כל האלרגנים מ"מכיל" הקיימים ברשימת הרכיבים (${presentStr}) סומנו והודגשו כעת בבולט בגוף רשימת הרכיבים.` +
      derivStr;

    modificationOriginalValue = `הצהרת "מכיל: ${declaredContains.join(', ')}" ללא הדגשה בבולט ברשימת הרכיבים לפני הבדיקה`;
    modificationNewValue = `הדגשה טיפוגרפית בולטת ישירות ברשימת הרכיבים (${presentStr})`;
    modificationExplanation = reportNote;
  } else {
    const presentStr = presentInIngredients.join(', ') || declaredContains.join(', ');
    const derivStr =
      derivativeOnlyInIngredients.length > 0
        ? ` (עבור ${derivativeOnlyInIngredients.map((d) => `${d.allergen} הודגשה הנגזרת "${d.derivativesFound.join('/')}"`).join(', ')})`
        : '';

    reportNote =
      declaredContains.length > 0
        ? `בתווית המקור לפני הבדיקה האלרגנים הוצגו תחת "מכיל" (${declaredContains.join(', ')}) ולא הודגשו בבולט ברכיבים. בתווית 1169 כל האלרגנים מ"מכיל" אומתו כקיימים ברשימת הרכיבים והודגשו בה בבולט: ${presentStr}${derivStr}.`
        : 'כל האלרגנים ברשימת הרכיבים מודגשים ישירות בגופן מובחן ובולט כנדרש בסעיף 21 לת"י 1169.';

    modificationOriginalValue =
      declaredContains.length > 0
        ? `הצהרת "מכיל: ${declaredContains.join(', ')}" ללא הדגשה בבולט ברשימת הרכיבים לפני הבדיקה`
        : 'סימון רגיל בתווית המקור';
    modificationNewValue = `הדגשה טיפוגרפית בולטת ישירות ברשימת הרכיבים (${presentStr || 'כל האלרגנים'})`;
    modificationExplanation = reportNote;
  }

  return {
    declaredContains,
    presentInIngredients,
    missingFromIngredients,
    derivativeOnlyInIngredients,
    unboldedInIngredientsText,
    sourceNotBoldedBeforeInspection,
    passed,
    boldedIngredientsTextHe,
    reportNote,
    modificationOriginalValue,
    modificationNewValue,
    modificationExplanation
  };
}
