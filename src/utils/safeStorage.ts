/**
 * Utility for safe localStorage access that prevents QuotaExceededError crashes.
 */

const LARGE_CACHE_KEYS = ['cached_foods', 'cached_recipes'];

/**
 * Checks if an error is a browser storage quota exceeded error.
 */
export function isQuotaExceededError(err: unknown): boolean {
  return (
    err instanceof DOMException &&
    // everything except Firefox
    (err.code === 22 ||
      // Firefox
      err.code === 1014 ||
      // test name field too, because code might not exist
      // everything except Firefox
      err.name === 'QuotaExceededError' ||
      // Firefox
      err.name === 'NS_ERROR_DOM_QUOTA_REACHED')
  );
}

/**
 * Safely get an item from localStorage.
 */
export function safeLocalStorageGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch (err) {
    console.warn(`[SafeStorage] Failed to read key "${key}":`, err);
    return null;
  }
}

/**
 * Safely get and parse JSON from localStorage.
 */
export function safeLocalStorageGetJSON<T>(key: string, fallback: T): T {
  try {
    const item = safeLocalStorageGet(key);
    if (!item) return fallback;
    return JSON.parse(item) as T;
  } catch (err) {
    console.warn(`[SafeStorage] Failed to parse JSON for key "${key}":`, err);
    return fallback;
  }
}

/**
 * Safely set an item in localStorage with quota overflow handling.
 */
export function safeLocalStorageSet(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (err) {
    if (isQuotaExceededError(err) || (err instanceof Error && err.name.includes('Quota'))) {
      console.warn(`[SafeStorage] Quota exceeded while saving key "${key}". Attempting cache cleanup...`);
      
      // Try clearing other large cached keys to free space
      for (const cacheKey of LARGE_CACHE_KEYS) {
        if (cacheKey !== key) {
          try {
            localStorage.removeItem(cacheKey);
          } catch {
            // ignore
          }
        }
      }

      // Try setting again after clearing secondary caches
      try {
        localStorage.setItem(key, value);
        return true;
      } catch (retryErr) {
        console.warn(`[SafeStorage] Quota still exceeded after cleanup for key "${key}". Skipping localStorage cache:`, retryErr);
        return false;
      }
    } else {
      console.warn(`[SafeStorage] Failed to set key "${key}":`, err);
      return false;
    }
  }
}

/**
 * Safely set JSON in localStorage. If data is an array and quota is exceeded,
 * it attempts to trim the array to recent items.
 */
export function safeLocalStorageSetJSON(key: string, data: any, maxItemsFallback: number = 50): boolean {
  try {
    const jsonString = JSON.stringify(data);
    const success = safeLocalStorageSet(key, jsonString);
    if (success) return true;

    // If setting full array failed and data is an array, try trimming
    if (Array.isArray(data) && data.length > maxItemsFallback) {
      console.warn(`[SafeStorage] Attempting to store trimmed array (${maxItemsFallback} items) for key "${key}"`);
      const trimmed = data.slice(0, maxItemsFallback);
      return safeLocalStorageSet(key, JSON.stringify(trimmed));
    }
    return false;
  } catch (err) {
    console.warn(`[SafeStorage] Failed to stringify JSON for key "${key}":`, err);
    return false;
  }
}

/**
 * Safely remove an item from localStorage.
 */
export function safeLocalStorageRemove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch (err) {
    console.warn(`[SafeStorage] Failed to remove key "${key}":`, err);
  }
}
