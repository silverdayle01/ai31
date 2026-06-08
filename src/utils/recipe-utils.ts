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
