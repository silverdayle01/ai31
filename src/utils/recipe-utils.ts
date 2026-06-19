/**
 * Helper utility to consistently map any alphanumeric Firestore string ID
 * to a clean, stable numbers-only internal ID for the recipe.
 */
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
