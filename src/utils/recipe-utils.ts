import { RecipeIngredient, SubIngredient } from "../types";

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
  
  // Extract name and clean it up
  let cleanName = nameHe.trim();
  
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
  const originalNameToMergedIndex = new Map<string, number>();

  ingredients.forEach((ing) => {
    const origName = ing.originalName?.trim();
    if (!origName) {
      merged.push({ 
        ...ing,
        originalNamesList: [ing.nameHe]
      });
      return;
    }

    const isServing = !!ing.isServingScenario;
    const key = `${origName.toLowerCase()}||${isServing}`;
    if (originalNameToMergedIndex.has(key)) {
      const idx = originalNameToMergedIndex.get(key)!;
      const target = merged[idx];
      
      target.weight += ing.weight;
      
      if (ing.showQidOnLabel === true) {
        target.showQidOnLabel = true;
      }
      
      if (ing.subIngredients && ing.subIngredients.length > 0) {
        if (!target.subIngredients) {
          target.subIngredients = [];
        }
        target.subIngredients = mergeSubIngredients([...target.subIngredients, ...ing.subIngredients]);
      }
      
      if (ing.isAdditive) {
        target.isAdditive = true;
      }

      if (target.originalNamesList && !target.originalNamesList.includes(ing.nameHe)) {
        target.originalNamesList.push(ing.nameHe);
      }
    } else {
      originalNameToMergedIndex.set(key, merged.length);
      merged.push({
        ...ing,
        nameHe: origName,
        originalNamesList: [ing.nameHe],
        subIngredients: ing.subIngredients ? mergeSubIngredients([...ing.subIngredients]) : undefined
      });
    }
  });

  return merged;
}

