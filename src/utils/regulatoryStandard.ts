import { safeLocalStorageGet, safeLocalStorageSet } from './safeStorage';

export type RegulatoryStandard = '1145' | '1169';

export const getRegulatoryStandard = (): RegulatoryStandard => {
  if (typeof window !== 'undefined') {
    const saved = safeLocalStorageGet('saas_regulatory_standard');
    if (saved === '1169') return '1169';
  }
  return '1145';
};

export const setRegulatoryStandard = (standard: RegulatoryStandard): void => {
  if (typeof window !== 'undefined') {
    safeLocalStorageSet('saas_regulatory_standard', standard);
    window.dispatchEvent(new Event('storage'));
    window.dispatchEvent(new Event('regulatoryStandardChange'));
  }
};

/**
 * Returns whether manual rule checks (e.g. check buttons and rule eye icons)
 * are allowed in recipe builder steps. Default is false (do NOT allow).
 */
export const getAllowManualRuleChecks = (): boolean => {
  return false; // Removed manual rule checks in recipe builder steps
};

/**
 * Persists user preference for allowing manual rule checks in recipe builder steps.
 */
export const setAllowManualRuleChecks = (allowed: boolean): void => {
  if (typeof window !== 'undefined') {
    safeLocalStorageSet('saas_allow_manual_rule_checks', allowed ? 'true' : 'false');
    window.dispatchEvent(new Event('storage'));
    window.dispatchEvent(new Event('allowManualRuleChecksChange'));
  }
};

/**
 * Returns full name for the active standard in Hebrew.
 * e.g., "תקן ישראלי 1145" or "תקן אירופאי EU 1169"
 */
export const getStandardNameHe = (standard?: RegulatoryStandard): string => {
  const std = standard || getRegulatoryStandard();
  return std === '1169' ? 'תקן אירופאי EU 1169' : 'תקן ישראלי 1145';
};

/**
 * Returns short code for the active standard in Hebrew.
 * e.g., "ת"י 1145" or "EU 1169"
 */
export const getStandardCodeHe = (standard?: RegulatoryStandard): string => {
  const std = standard || getRegulatoryStandard();
  return std === '1169' ? 'EU 1169' : 'ת"י 1145';
};

/**
 * Rounding helper for nutrients according to the selected standard (1145 vs 1169).
 */
export const roundNutrientByStandard = (val: number, nutrientId: string, standard?: RegulatoryStandard): string => {
  const std = standard || getRegulatoryStandard();
  if (val === undefined || val === null || isNaN(val)) return '0';
  if (val <= 0) return '0';

  const id = nutrientId.toLowerCase();

  if (std === '1169') {
    // EU Regulation 1169/2011 rounding rules
    // Energy (kcal) -> rounded to nearest 1 kcal
    if (id.includes('energy') || id.includes('kcal') || id.includes('calories')) {
      if (val < 0.5) return '0';
      return Math.round(val).toString();
    }

    // Sodium (mg) -> < 5 mg => 0, 5 to 100 mg => nearest 1, > 100 mg => nearest 5
    if (id.includes('sodium') || id === 'sodium_mg') {
      if (val < 5) return '0';
      if (val <= 100) return Math.round(val).toString();
      return (Math.round(val / 5) * 5).toString();
    }

    // Cholesterol (mg) -> <= 2.5 => 0, > 2.5 => nearest 1
    if (id.includes('cholesterol') || id === 'cholesterol_mg') {
      if (val <= 2.5) return '0';
      return Math.round(val).toString();
    }

    // Fat, Saturated fat, Carbs, Sugars, Protein, Fiber, Polyols (g)
    if (
      id.includes('fat') ||
      id.includes('carb') ||
      id.includes('protein') ||
      id.includes('sugar') ||
      id.includes('fiber') ||
      id.includes('polyol') ||
      id.includes('alcohol') ||
      id.endsWith('_g') ||
      id.includes('gram')
    ) {
      if (val < 0.5) return '0';
      if (val < 10) {
        return (Math.round(val * 10) / 10).toString();
      }
      return Math.round(val).toString();
    }

    if (val < 0.5) return '0';
    if (val < 10) return (Math.round(val * 10) / 10).toString();
    return Math.round(val).toString();
  }

  // Israeli Standard 1145
  if (id.includes('energy') || id.includes('kcal') || id.includes('calories')) {
    if (val < 0.5) return '0';
    return Math.round(val).toString();
  }

  if (id.includes('sodium') || id === 'sodium_mg') {
    if (val < 5) return '0';
    if (val <= 120) return Math.round(val).toString();
    return (Math.round(val / 5) * 5).toString();
  }

  if (id.includes('cholesterol') || id === 'cholesterol_mg') {
    if (val <= 2.5) return '0';
    return Math.round(val).toString();
  }

  if (
    id.includes('fat') ||
    id.includes('carb') ||
    id.includes('protein') ||
    id.includes('sugar') ||
    id.includes('fiber') ||
    id.includes('polyol') ||
    id.includes('alcohol') ||
    id.endsWith('_g') ||
    id.includes('gram')
  ) {
    if (val < 0.5) return '0';
    if (val <= 10) {
      const rounded = Math.round(val * 10) / 10;
      return rounded.toString();
    }
    return Math.round(val).toString();
  }

  if (val < 0.5) return '0';
  if (val <= 10) {
    return (Math.round(val * 10) / 10).toString();
  }
  return Math.round(val).toString();
};

/**
 * Determines whether an ingredient is a flavoring / flavor / aroma agent.
 * Under Israeli Standard SI 1145 (section 8.2.2) and EU Regulation 1169/2011 (Annex VIII),
 * ingredients used for flavoring purposes (חומרי טעם וריח / תמציות טעם / טעמים)
 * are exempt from quantitative ingredient declaration (QUID).
 */
export const isFlavoringIngredient = (
  ing: any,
  standardName?: string | string[]
): boolean => {
  if (!ing && !standardName) return false;

  const stringsToCheck: string[] = [];

  const extractStrings = (item: any) => {
    if (!item) return;
    if (typeof item === 'string') {
      stringsToCheck.push(item);
    } else if (Array.isArray(item)) {
      item.forEach(extractStrings);
    } else if (typeof item === 'object') {
      if (item.nameHe) stringsToCheck.push(item.nameHe);
      if (item.originalName) stringsToCheck.push(item.originalName);
      if (item.nameEn) stringsToCheck.push(item.nameEn);
      if (item.category) stringsToCheck.push(item.category);
      if (item.subCategory) stringsToCheck.push(item.subCategory);
      if (Array.isArray(item.originalNamesList)) stringsToCheck.push(...item.originalNamesList);
      if (Array.isArray(item.tags)) stringsToCheck.push(...item.tags);
    }
  };

  extractStrings(ing);
  extractStrings(standardName);

  const FLAVOR_REGEX = /(?:חומר(?:י)?\s+טעם(?:\s+ו(?:ה)?ריח)?|חומר(?:י)?\s+ריח|תמצית\s+טעם|תמציות\s+טעם|תמצית\s+(?:וניל|שקדים|רום|חמאה|לימון|תות|פטל|בננה|קוקוס|קפה|מנטה|הדרים|תפוז|אניס|קינמון|קרמל|מייפל|שוקולד|ונילין)|ונילין|אתיל\s*ונילין|^טעמים$|^טעם\s+|חומרי\s+טעם|flavoring|flavouring|flavor|flavour|aroma)/i;

  return stringsToCheck.some(str => {
    if (!str || typeof str !== 'string') return false;
    const clean = str.trim().toLowerCase();
    if (clean.includes('חומרי טעם') || clean.includes('חומר טעם')) return true;
    if (clean.includes('טעם וריח') || clean.includes('טעמים וריח')) return true;
    if (clean.includes('תמצית טעם') || clean.includes('תמציות טעם')) return true;
    if (clean.includes('חומרי ארומה') || clean.includes('תמציות ארומה')) return true;
    if (clean.includes('ונילין')) return true;
    if (clean === 'טעמים' || clean.startsWith('טעמים ') || clean.endsWith(' טעמים') || clean.includes(' טעמים ')) return true;
    if (clean.startsWith('טעם ') || clean.includes(' בטעם ')) return true;
    return FLAVOR_REGEX.test(clean);
  });
};

