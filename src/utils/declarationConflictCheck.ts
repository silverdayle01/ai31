import { RecipeIngredient } from '../types';

export interface DeclarationConflict {
  hasConflict: boolean;
  conflictingIngredientNames: string[];
  declarationText: string;
  reason: string;
}

// Helper to extract all names/texts from an ingredient recursively
export function getAllIngredientTexts(ing: RecipeIngredient): string[] {
  const texts: string[] = [];
  if (ing.nameHe) texts.push(ing.nameHe);
  if (ing.originalName) texts.push(ing.originalName);
  if ((ing as any).subIngredientsText) texts.push((ing as any).subIngredientsText);
  if ((ing as any).componentsText) texts.push((ing as any).componentsText);
  if (ing.eNumber) texts.push(ing.eNumber);
  if (ing.technologicalRole) texts.push(ing.technologicalRole);

  const extractSubs = (subs: any[]) => {
    if (!subs || !Array.isArray(subs)) return;
    for (const sub of subs) {
      if (sub.nameHe) texts.push(sub.nameHe);
      if (sub.subIngredients && Array.isArray(sub.subIngredients)) {
        extractSubs(sub.subIngredients);
      }
    }
  };

  if (ing.subIngredients && Array.isArray(ing.subIngredients)) {
    extractSubs(ing.subIngredients);
  }

  return texts;
}

// Check if a single ingredient text matches dairy patterns
function isDairyText(text: string): boolean {
  const lower = text.toLowerCase();
  
  // Specific plant-based exclusions
  const isPlantBasedMilk = /חלב\s*(סויה|שקדים|קוקוס|שיבולת\s*שועל|אורז|קשיו|אגוזים|לוז|שומשום|אפונה|טבעוני|צמחי)/.test(lower);
  const isPlantBasedButter = /חמאת\s*(בוטנים|שקדים|קקאו|שומשום|קוקוס|אגוזים|פקאן|קשיו|בוטן)/.test(lower);
  const isPlantBasedCream = /(שמנת\s*(צמחית|סויה|קוקוס)|קרם\s*קוקוס|שמנת\s*טבעונית)/.test(lower);
  const isPlantBasedCheese = /(גבינה\s*(טבעונית|סויה|צמחית|קשיו|שקדים)|גבינת\s*(סויה|טבעונית|צמחית|קשיו|שקדים))/.test(lower);
  const isPlantBasedYogurt = /(יוגורט\s*(סויה|קוקוס|שקדים|שיבולת\s*שועל|טבעוני|צמחי))/.test(lower);

  // If text contains 'חלב' but is purely plant milk and has no other dairy terms
  if (lower.includes('חלב')) {
    if (isPlantBasedMilk && !/אבקת\s*חלב|חלב\s*פרה|חלב\s*בקר|חלב\s*עיזים|חלב\s*צאן|חלב\s*מרוכז|שוקולד\s*חלב/.test(lower)) {
      return false;
    }
    return true;
  }

  if (lower.includes('חמאה')) {
    if (isPlantBasedButter) return false;
    return true;
  }

  if (lower.includes('שמנת')) {
    if (isPlantBasedCream) return false;
    return true;
  }

  if (/גבינ(ה|ת)/.test(lower)) {
    if (isPlantBasedCheese) return false;
    return true;
  }

  if (lower.includes('יוגורט')) {
    if (isPlantBasedYogurt) return false;
    return true;
  }

  // Other explicit dairy components
  const otherDairyKeywords = [
    'קזאין', 'קזאינט', 'מי גבינה', 'חלבון מי גבינה', 'whey', 'casein',
    'רוויון', 'ריוויון', 'לבן', 'לֶבֶּן', 'אשל', 'שמנת חמוצה', 'ריקוטה',
    'מסקרפונה', 'מוצרלה', 'פרמזן', "פרמז'ן", 'קוטג\'', "צ'דר", 'גאודה',
    'קשקבל', 'חלומי', 'לבנה', 'חובצה', 'שוקולד חלב'
  ];

  return otherDairyKeywords.some(kw => lower.includes(kw));
}

// Check if a single ingredient text matches gluten patterns
function isGlutenText(text: string): boolean {
  const lower = text.toLowerCase();
  
  if (lower.includes('ללא גלוטן') || lower.includes('gluten free')) {
    return false;
  }

  if (lower.includes('חיטה') || lower.includes('wheat')) {
    return true;
  }

  if (lower.includes('קמח')) {
    // Non-gluten flours
    const safeFlours = /(תירס|אורז|שקדים|טפיוקה|תפוחי\s*אדמה|תפוח\s*אדמה|חומוס|כוסמת|סויה|עדשים|קוקוס|ללא\s*גלוטן)/;
    if (safeFlours.test(lower)) return false;
    return true; // Default flour in Israel is wheat flour
  }

  const glutenKeywords = [
    'שעורה', 'שיפון', 'כוסמין', 'סולת', 'בורגול', 'קוסקוס',
    'לתת', 'תמצית לתת', 'גלוטן', 'סייטן', 'פסטה', 'איטריות', 'אטריות'
  ];

  if (glutenKeywords.some(kw => lower.includes(kw))) {
    return true;
  }

  if (lower.includes('שיבולת שועל') && !lower.includes('ללא גלוטן')) {
    return true;
  }

  return false;
}

// Check sugar keywords
function isSugarText(text: string): boolean {
  const lower = text.toLowerCase();
  if (lower.includes('ללא סוכר') || lower.includes('ללא תוספת סוכר')) return false;

  const sugarKeywords = [
    'סוכר', 'גלוקוז', 'גלוקוזה', 'דקסטרוז', 'דקסטרוזה', 'פרוקטוז',
    'סוכרוז', 'סירופ סוכר', 'סירופ תירס', 'סירופ גלוקוז', 'סירופ פרוקטוז',
    'דבש', 'סילאן', 'מולסה', 'סירופ מייפל', 'סירופ אגבה', 'סוכר ענבים'
  ];

  return sugarKeywords.some(kw => lower.includes(kw));
}

// Check egg keywords
function isEggText(text: string): boolean {
  const lower = text.toLowerCase();
  if (lower.includes('ללא ביצים')) return false;
  const eggKeywords = ['ביצה', 'ביצים', 'חלמון', 'חלבון ביצה', 'אבקת ביצים', 'מיונז', 'אלבומין'];
  return eggKeywords.some(kw => lower.includes(kw));
}

// Check peanut keywords
function isPeanutText(text: string): boolean {
  const lower = text.toLowerCase();
  if (lower.includes('ללא בוטנים')) return false;
  return lower.includes('בוטן') || lower.includes('בוטנים');
}

// Check tree nut keywords
function isNutText(text: string): boolean {
  const lower = text.toLowerCase();
  if (lower.includes('ללא אגוזים') || lower.includes('ללא שקדים')) return false;
  const nutKeywords = ['אגוז', 'שקד', 'שקדים', 'פקאן', 'קשיו', 'פיסטוק', 'לוז', 'ברזיל', 'מקדמיה', 'צנובר', 'מרציפן'];
  return nutKeywords.some(kw => lower.includes(kw));
}

// Check sesame keywords
function isSesameText(text: string): boolean {
  const lower = text.toLowerCase();
  if (lower.includes('ללא שומשום')) return false;
  const sesameKeywords = ['שומשום', 'שמשום', 'טחינה', 'שמן שומשום', 'חלבה'];
  return sesameKeywords.some(kw => lower.includes(kw));
}

// Check soy keywords
function isSoyText(text: string): boolean {
  const lower = text.toLowerCase();
  if (lower.includes('ללא סויה')) return false;
  const soyKeywords = ['סויה', 'טופו', 'אדממה', 'חלב סויה', 'רוטב סויה', 'קמח סויה', 'חלבון סויה', 'לציטין סויה'];
  return soyKeywords.some(kw => lower.includes(kw));
}

// Check preservatives
function isPreservativeText(text: string, ing: RecipeIngredient): boolean {
  const lower = text.toLowerCase();
  if (lower.includes('ללא חומר משמר') || lower.includes('ללא חומרים משמרים')) return false;
  
  if (ing.isAdditive && ing.technologicalRole && (ing.technologicalRole.includes('משמר') || ing.technologicalRole.includes('חומר משמר'))) {
    return true;
  }

  const presKeywords = [
    'חומר משמר', 'חומרים משמרים', 'סורבט', 'סודיום בנזואט', 'פוטסיום סורבט',
    'בנזואט', 'סולפיט', 'ביסולפיט', 'ניטריט', 'ניטראט', 'גופרית דו חמצנית',
    'e200', 'e202', 'e211', 'e220', 'e221', 'e222', 'e223', 'e224', 'e250', 'e251', 'e252'
  ];

  return presKeywords.some(kw => lower.includes(kw));
}

// Check food colors
function isColorText(text: string, ing: RecipeIngredient): boolean {
  const lower = text.toLowerCase();
  if (lower.includes('ללא צבע מאכל') || lower.includes('ללא צבעי מאכל')) return false;

  if (ing.isAdditive && ing.technologicalRole && ing.technologicalRole.includes('צבע')) {
    return true;
  }

  const colorKeywords = [
    'צבע מאכל', 'צבעי מאכל', 'טרטרזין', 'קרמל', 'אנתוציאנין', 'טיטניום דיאוקסיד',
    'e102', 'e110', 'e122', 'e124', 'e129', 'e133', 'e150'
  ];

  return colorKeywords.some(kw => lower.includes(kw));
}

// Check salt keywords
function isSaltText(text: string): boolean {
  const lower = text.toLowerCase();
  if (lower.includes('ללא מלח') || lower.includes('ללא תוספת מלח')) return false;
  return lower.includes('מלח') || lower.includes('salt');
}

// Check fat keywords
function isFatText(text: string): boolean {
  const lower = text.toLowerCase();
  if (lower.includes('ללא שומן') || lower.includes('ללא תוספת שומן')) return false;
  const fatKeywords = [
    'שמן', 'מרגרינה', 'חמאה', 'שומן צמחי', 'שומן מוקשה',
    'שומן בקר', 'שומן עוף', 'שומן חזיר', 'שומן'
  ];
  return fatKeywords.some(kw => lower.includes(kw));
}

/**
 * Main function: checks if a declaration conflicts with the recipe's ingredients list.
 * Note: checks selectedIngredients, NOT marked allergens!
 */
export function checkDeclarationIngredientConflict(
  declarationText: string,
  ingredients: RecipeIngredient[]
): DeclarationConflict {
  const declLower = declarationText.trim().toLowerCase();

  // Helper to find all ingredients matching a predicate
  const findConflictingIngredients = (predicate: (allTexts: string[], ing: RecipeIngredient) => boolean): string[] => {
    const matched: string[] = [];
    for (const ing of ingredients) {
      if (ing.isServingScenario) continue; // Only check actual base recipe ingredients
      const allTexts = getAllIngredientTexts(ing);
      if (predicate(allTexts, ing)) {
        matched.push(ing.nameHe || 'רכיב ללא שם');
      }
    }
    return matched;
  };

  // 1. חלב / Dairy
  if (
    declLower.includes('ללא חלב') ||
    declLower.includes('ללא מוצרי חלב') ||
    declLower.includes('ללא רכיבי חלב') ||
    declLower.includes('ללא לקטוז') ||
    declLower.includes('ללא חלבי') ||
    declLower.includes('נטול חלב') ||
    declLower.includes('נטול לקטוז') ||
    declLower.includes('אינו מכיל חלב') ||
    declLower.includes('dairy free') ||
    declLower.includes('milk free')
  ) {
    const conflicting = findConflictingIngredients((texts) => texts.some(isDairyText));
    if (conflicting.length > 0) {
      return {
        hasConflict: true,
        conflictingIngredientNames: conflicting,
        declarationText,
        reason: `רשימת הרכיבים במתכון כוללת את ${conflicting.length === 1 ? `הרכיב ״${conflicting[0]}״` : `הרכיבים: ${conflicting.map(n => `״${n}״`).join(', ')}`}, המכיל רכיבי חלב.`
      };
    }
  }

  // 2. גלוטן / Gluten
  if (
    declLower.includes('ללא גלוטן') ||
    declLower.includes('נטול גלוטן') ||
    declLower.includes('נקי מגלוטן') ||
    declLower.includes('אינו מכיל גלוטן') ||
    declLower.includes('gluten free')
  ) {
    const conflicting = findConflictingIngredients((texts) => texts.some(isGlutenText));
    if (conflicting.length > 0) {
      return {
        hasConflict: true,
        conflictingIngredientNames: conflicting,
        declarationText,
        reason: `רשימת הרכיבים במתכון כוללת את ${conflicting.length === 1 ? `הרכיב ״${conflicting[0]}״` : `הרכיבים: ${conflicting.map(n => `״${n}״`).join(', ')}`}, המכיל דגנים עם גלוטן.`
      };
    }
  }

  // 3. סוכר / Sugar
  if (
    declLower.includes('ללא סוכר') ||
    declLower.includes('ללא סוכרים') ||
    declLower.includes('ללא תוספת סוכר') ||
    declLower.includes('נטול סוכר') ||
    declLower.includes('sugar free') ||
    declLower.includes('no added sugar')
  ) {
    const conflicting = findConflictingIngredients((texts) => texts.some(isSugarText));
    if (conflicting.length > 0) {
      return {
        hasConflict: true,
        conflictingIngredientNames: conflicting,
        declarationText,
        reason: `רשימת הרכיבים במתכון כוללת את ${conflicting.length === 1 ? `הרכיב ״${conflicting[0]}״` : `הרכיבים: ${conflicting.map(n => `״${n}״`).join(', ')}`}, המכיל סוכרים מוספים.`
      };
    }
  }

  // 4. ביצים / Eggs
  if (
    declLower.includes('ללא ביצים') ||
    declLower.includes('ללא ביצה') ||
    declLower.includes('נטול ביצים') ||
    declLower.includes('אינו מכיל ביצים') ||
    declLower.includes('egg free')
  ) {
    const conflicting = findConflictingIngredients((texts) => texts.some(isEggText));
    if (conflicting.length > 0) {
      return {
        hasConflict: true,
        conflictingIngredientNames: conflicting,
        declarationText,
        reason: `רשימת הרכיבים במתכון כוללת את ${conflicting.length === 1 ? `הרכיב ״${conflicting[0]}״` : `הרכיבים: ${conflicting.map(n => `״${n}״`).join(', ')}`}, המכיל ביצים.`
      };
    }
  }

  // 5. בוטנים / Peanuts
  if (
    declLower.includes('ללא בוטנים') ||
    declLower.includes('נטול בוטנים') ||
    declLower.includes('peanut free')
  ) {
    const conflicting = findConflictingIngredients((texts) => texts.some(isPeanutText));
    if (conflicting.length > 0) {
      return {
        hasConflict: true,
        conflictingIngredientNames: conflicting,
        declarationText,
        reason: `רשימת הרכיבים במתכון כוללת את ${conflicting.length === 1 ? `הרכיב ״${conflicting[0]}״` : `הרכיבים: ${conflicting.map(n => `״${n}״`).join(', ')}`}, המכיל בוטנים.`
      };
    }
  }

  // 6. אגוזים / Tree nuts
  if (
    declLower.includes('ללא אגוזים') ||
    declLower.includes('ללא שקדים') ||
    declLower.includes('נטול אגוזים') ||
    declLower.includes('nut free')
  ) {
    const conflicting = findConflictingIngredients((texts) => texts.some(isNutText));
    if (conflicting.length > 0) {
      return {
        hasConflict: true,
        conflictingIngredientNames: conflicting,
        declarationText,
        reason: `רשימת הרכיבים במתכון כוללת את ${conflicting.length === 1 ? `הרכיב ״${conflicting[0]}״` : `הרכיבים: ${conflicting.map(n => `״${n}״`).join(', ')}`}, המכיל אגוזים או שקדים.`
      };
    }
  }

  // 7. שומשום / Sesame
  if (
    declLower.includes('ללא שומשום') ||
    declLower.includes('נטול שומשום') ||
    declLower.includes('sesame free')
  ) {
    const conflicting = findConflictingIngredients((texts) => texts.some(isSesameText));
    if (conflicting.length > 0) {
      return {
        hasConflict: true,
        conflictingIngredientNames: conflicting,
        declarationText,
        reason: `רשימת הרכיבים במתכון כוללת את ${conflicting.length === 1 ? `הרכיב ״${conflicting[0]}״` : `הרכיבים: ${conflicting.map(n => `״${n}״`).join(', ')}`}, המכיל שומשום.`
      };
    }
  }

  // 8. סויה / Soy
  if (
    declLower.includes('ללא סויה') ||
    declLower.includes('נטול סויה') ||
    declLower.includes('soy free')
  ) {
    const conflicting = findConflictingIngredients((texts) => texts.some(isSoyText));
    if (conflicting.length > 0) {
      return {
        hasConflict: true,
        conflictingIngredientNames: conflicting,
        declarationText,
        reason: `רשימת הרכיבים במתכון כוללת את ${conflicting.length === 1 ? `הרכיב ״${conflicting[0]}״` : `הרכיבים: ${conflicting.map(n => `״${n}״`).join(', ')}`}, המכיל סויה.`
      };
    }
  }

  // 9. חומר משמר / Preservatives
  if (
    declLower.includes('ללא חומר משמר') ||
    declLower.includes('ללא חומרים משמרים') ||
    declLower.includes('ללא משמרים') ||
    declLower.includes('preservative free')
  ) {
    const conflicting = findConflictingIngredients((texts, ing) => texts.some(t => isPreservativeText(t, ing)));
    if (conflicting.length > 0) {
      return {
        hasConflict: true,
        conflictingIngredientNames: conflicting,
        declarationText,
        reason: `רשימת הרכיבים במתכון כוללת את ${conflicting.length === 1 ? `הרכיב ״${conflicting[0]}״` : `הרכיבים: ${conflicting.map(n => `״${n}״`).join(', ')}`}, המהווה או מכיל חומר משמר.`
      };
    }
  }

  // 10. צבעי מאכל / Colors
  if (
    declLower.includes('ללא צבעי מאכל') ||
    declLower.includes('ללא צבע מאכל') ||
    declLower.includes('color free')
  ) {
    const conflicting = findConflictingIngredients((texts, ing) => texts.some(t => isColorText(t, ing)));
    if (conflicting.length > 0) {
      return {
        hasConflict: true,
        conflictingIngredientNames: conflicting,
        declarationText,
        reason: `רשימת הרכיבים במתכון כוללת את ${conflicting.length === 1 ? `הרכיב ״${conflicting[0]}״` : `הרכיבים: ${conflicting.map(n => `״${n}״`).join(', ')}`}, המהווה או מכיל צבע מאכל.`
      };
    }
  }

  // 11. מלח / Salt
  if (
    declLower.includes('ללא תוספת מלח') ||
    declLower.includes('ללא מלח') ||
    declLower.includes('ללא נתרן') ||
    declLower.includes('salt free')
  ) {
    const conflicting = findConflictingIngredients((texts) => texts.some(isSaltText));
    if (conflicting.length > 0) {
      return {
        hasConflict: true,
        conflictingIngredientNames: conflicting,
        declarationText,
        reason: `רשימת הרכיבים במתכון כוללת את ${conflicting.length === 1 ? `הרכיב ״${conflicting[0]}״` : `הרכיבים: ${conflicting.map(n => `״${n}״`).join(', ')}`}, המכיל מלח.`
      };
    }
  }

  // 12. שומן / Fat
  if (
    declLower.includes('ללא שומן') ||
    declLower.includes('ללא שומן רווי') ||
    declLower.includes('ללא שומן טראנס') ||
    declLower.includes('ללא תוספת שומן') ||
    declLower.includes('fat free')
  ) {
    const conflicting = findConflictingIngredients((texts) => texts.some(isFatText));
    if (conflicting.length > 0) {
      return {
        hasConflict: true,
        conflictingIngredientNames: conflicting,
        declarationText,
        reason: `רשימת הרכיבים במתכון כוללת את ${conflicting.length === 1 ? `הרכיב ״${conflicting[0]}״` : `הרכיבים: ${conflicting.map(n => `״${n}״`).join(', ')}`}, המכיל שמן או שומן.`
      };
    }
  }

  // 13. Dynamic custom check: for any declaration containing "ללא [X]" or "נטול [X]"
  const negativeMatch = declLower.match(/(?:ללא|נטול|נקי מ|אינו מכיל)\s+([א-תa-z]{3,})/i);
  if (negativeMatch && negativeMatch[1]) {
    const forbiddenWord = negativeMatch[1].trim();
    if (!['גלוטן', 'סוכר', 'סוכרים', 'חלב', 'ביצים', 'ביצה', 'בוטנים', 'אגוזים', 'שקדים', 'שומשום', 'סויה', 'מלח', 'שומן', 'צבעי', 'חומר'].includes(forbiddenWord)) {
      const conflicting = findConflictingIngredients((texts) => {
        return texts.some(t => t.toLowerCase().includes(forbiddenWord));
      });
      if (conflicting.length > 0) {
        return {
          hasConflict: true,
          conflictingIngredientNames: conflicting,
          declarationText,
          reason: `רשימת הרכיבים במתכון כוללת את ${conflicting.length === 1 ? `הרכיב ״${conflicting[0]}״` : `הרכיבים: ${conflicting.map(n => `״${n}״`).join(', ')}`}, המכיל ״${forbiddenWord}״.`
        };
      }
    }
  }

  return {
    hasConflict: false,
    conflictingIngredientNames: [],
    declarationText,
    reason: ''
  };
}
