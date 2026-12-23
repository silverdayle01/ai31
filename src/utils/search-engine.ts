export interface SearchMatchResult {
  matched: boolean;
  score: number;
}

export function canonicalizeHebrewSpelling(text: string): string {
  if (!text || typeof text !== 'string') return '';
  return text
    .replace(/פראלינה|פראלין|פרלין/g, 'פרלינה')
    .replace(/נוגאט/g, 'נוגט')
    .replace(/גאנאש|גנש/g, 'גנאש')
    .replace(/קראנץ/g, 'קרנץ')
    .replace(/ווניל/g, 'וניל')
    .replace(/אינסטאנט/g, 'אינסטנט')
    .replace(/גלוקוזה/g, 'גלוקוז')
    .replace(/דקסטרוזה/g, 'דקסטרוז')
    .replace(/מאלטודקסטרין/g, 'מלטודקסטרין')
    .replace(/שוקולאד/g, 'שוקולד');
}

export function normalizeText(text: string): string {
  if (!text || typeof text !== 'string') return '';
  return text
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '') // Strip hidden BiDi / zero-width marks
    .toLowerCase()
    .replace(/(\d+),(\d+)\s*%/g, '$1.$2%')
    .replace(/%\s*(\d+(?:\.\d+)?)/g, '$1%') // Normalize RTL %50 -> 50%
    .replace(/(\d+(?:\.\d+)?)\s*%/g, '$1%') // Normalize 50 % -> 50%
    .replace(/(?<!\d)\.(?!\d)/g, ' ') // Replace dots that are not decimal points
    .replace(/[-'"”,/:;?!()\u05F4\u05F3\\\[\]{}]/g, ' ') // Replace punctuation and Hebrew gershayim/geresh with spaces
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Checks if a single query word matches a target word.
 * In Hebrew/English, we allow exact match or prefix match (target word starts with query word).
 * However, we do not allow the query word to be a suffix/inside the target word (e.g. "מים" does not match "שלמים").
 */
function wordMatchesTargetWord(queryWord: string, targetWord: string): boolean {
  if (!queryWord || !targetWord) return false;

  if (queryWord === 'מים') {
    // Exact or direct prefix (e.g., מים מינרליים, מים)
    return targetWord === 'מים' || targetWord.startsWith('מים');
  }

  const qCanon = canonicalizeHebrewSpelling(queryWord);
  const tCanon = canonicalizeHebrewSpelling(targetWord);

  if (qCanon === tCanon) return true;

  // For other short words, we require exact match or starts-with
  if (queryWord.length <= 3) {
    return (
      targetWord === queryWord ||
      targetWord.startsWith(queryWord) ||
      tCanon === qCanon ||
      tCanon.startsWith(qCanon)
    );
  }

  // For longer words, we allow starts-with or contains
  return (
    targetWord.startsWith(queryWord) ||
    targetWord.includes(queryWord) ||
    tCanon.startsWith(qCanon) ||
    tCanon.includes(qCanon)
  );
}

/**
 * Checks if a search keyword query matches a list of target strings according to the following rules:
 * 1. Exact Match: Exact match to the ingredient name.
 * 2. Prefix Match: Result starts with the search word/phrase.
 * 3. Phrase Search: If 2+ words, search the full phrase consecutively at word boundaries.
 * 4. AND Search: If no phrase match, search results that contain ALL search words together (not OR).
 * 5. Substring Match: Low priority partial contains match (prevented for short Hebrew words like 'מים').
 */
export function evaluateSearchMatch(queryText: string, targetStrings: (string | undefined | null)[]): SearchMatchResult {
  const queryNormalized = normalizeText(queryText);
  if (!queryNormalized) {
    return { matched: true, score: 0 };
  }

  const queryCanon = canonicalizeHebrewSpelling(queryNormalized);
  const queryWords = queryNormalized.split(' ').filter(Boolean);
  if (queryWords.length === 0) {
    return { matched: false, score: 0 };
  }

  let bestScore = -1;
  let matchesAny = false;

  for (const rawTarget of targetStrings) {
    if (!rawTarget) continue;

    const targetNorm = normalizeText(rawTarget);
    if (!targetNorm) continue;

    const targetCanon = canonicalizeHebrewSpelling(targetNorm);
    const targetWords = targetNorm.split(' ').filter(Boolean);
    if (targetWords.length === 0) continue;

    let matched = false;
    let score = 0;

    // 1. Exact Match (including canonical Hebrew spelling equivalence)
    if (targetNorm === queryNormalized || targetCanon === queryCanon) {
      matched = true;
      score = 10000;
    } 
    // 2a. Whole-word Prefix Match (starts with query phrase followed by word boundary, e.g. "מים, מי ברז" for "מים")
    else if (targetNorm.startsWith(queryNormalized + ' ') || targetCanon.startsWith(queryCanon + ' ')) {
      matched = true;
      score = 8500;
    }
    // 2b. Partial-word Prefix Match (starts with query characters)
    else if (targetNorm.startsWith(queryNormalized) || targetCanon.startsWith(queryCanon)) {
      matched = true;
      score = 7500;
    } 
    // Case of 2 words or more
    else if (queryWords.length >= 2) {
      // 3. Phrase Search (contiguous appearance of query words in target words)
      let phraseMatchFound = false;
      for (let i = 0; i <= targetWords.length - queryWords.length; i++) {
        let isMatch = true;
        for (let j = 0; j < queryWords.length; j++) {
          const qw = queryWords[j];
          const tw = targetWords[i + j];
          if (!wordMatchesTargetWord(qw, tw)) {
            isMatch = false;
            break;
          }
        }
        if (isMatch) {
          phraseMatchFound = true;
          break;
        }
      }

      if (phraseMatchFound) {
        matched = true;
        score = 6000;
      } 
      // 4. AND Search (all query words exist in targetWords)
      else {
        const allWordsMatched = queryWords.every(qw => 
          targetWords.some(tw => wordMatchesTargetWord(qw, tw))
        );

        if (allWordsMatched) {
          matched = true;
          score = 4000;
        } else {
          // 4b. Fallback when query includes a concentration/percentage token (e.g. "פראלינה שקדים 50%")
          // and the database item is the base name without the percentage (e.g. "פראלינה שקדים")
          const nonPercentQueryWords = queryWords.filter(qw => !/^\d+(?:\.\d+)?%?$/.test(qw));
          if (nonPercentQueryWords.length >= 1 && nonPercentQueryWords.length < queryWords.length) {
            const allCoreWordsMatched = nonPercentQueryWords.every(qw =>
              targetWords.some(tw => wordMatchesTargetWord(qw, tw))
            );
            if (allCoreWordsMatched) {
              matched = true;
              score = 3200;
            }
          }
        }
      }
    } 
    // Case of 1 word
    else {
      const queryWord = queryWords[0];
      const startsWithAnyWord = targetWords.some(tw => wordMatchesTargetWord(queryWord, tw));
      
      if (startsWithAnyWord) {
        matched = true;
        // Prefix match at a word boundary within target
        const isFirstWordStart = wordMatchesTargetWord(queryWord, targetWords[0]);
        score = isFirstWordStart ? 5000 : 3000;
      } 
      // 5. Substring Match (low priority)
      else {
        const isShortOrMaim = queryWord === 'מים' || queryWord.length <= 3;
        if (!isShortOrMaim && (targetNorm.includes(queryNormalized) || targetCanon.includes(queryCanon))) {
          matched = true;
          score = 1000;
        }
      }
    }

    if (matched) {
      matchesAny = true;
      // Add an extra specificity bonus based on string brevity (more exact matches rise to the top)
      const specificityBonus = Math.max(0, 100 - rawTarget.length);
      const totalScore = score + specificityBonus;
      if (totalScore > bestScore) {
        bestScore = totalScore;
      }
    }
  }

  return { matched: matchesAny, score: bestScore };
}

/**
 * Strips corrupted/bogus aliases (such as 'מים' generated on 'מי קוקוס' / 'Coconut water')
 * so that non-water foods are never matched when searching for 'מים'.
 */
export function sanitizeFoodAliases(foodNameHe: string | undefined | null, aliases: any): string[] {
  const rawList: string[] = Array.isArray(aliases)
    ? aliases
    : Array.isArray(aliases?.he)
    ? aliases.he
    : [];
  if (rawList.length === 0) return [];

  const nameNorm = normalizeText(foodNameHe || '');
  const nonWaterConstructs = [
    'קוקוס', 'ורדים', 'לימון', 'מלח', 'גבינה', 'חומוס', 'שקדים', 'סויה',
    'אורז', 'שיבולת', 'שועל', 'סוכר', 'זהר', 'הדרים', 'עגבניות', 'מלפפון',
    'תירס', 'טונה', 'שימורים', 'ערמוני', 'אגוז', 'פירות', 'ירקות'
  ];
  const isNonWaterItem =
    nonWaterConstructs.some(term => nameNorm.includes(term)) ||
    (nameNorm.startsWith('מי ') && !nameNorm.startsWith('מי ברז') && !nameNorm.startsWith('מי שתייה') && !nameNorm.startsWith('מי שתיה'));

  return rawList.filter(alias => {
    if (!alias || typeof alias !== 'string') return false;
    const aNorm = normalizeText(alias);
    if (!aNorm) return false;
    if (isNonWaterItem && (aNorm === 'מים' || aNorm === 'water' || aNorm.startsWith('מים '))) {
      return false;
    }
    return true;
  });
}

