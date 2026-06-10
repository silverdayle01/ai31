export interface SearchMatchResult {
  matched: boolean;
  score: number;
}

export function normalizeText(text: string): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .replace(/[-'"”,/.:;?!()\u05F4\u05F3\\\[\]{}]/g, ' ') // Replace punctuation and Hebrew gershayim/geresh with spaces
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
  
  // For other short words, we require exact match or starts-with
  if (queryWord.length <= 3) {
    return targetWord === queryWord || targetWord.startsWith(queryWord);
  }

  // For longer words, we allow starts-with or contains
  return targetWord.startsWith(queryWord) || targetWord.includes(queryWord);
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

    const targetWords = targetNorm.split(' ').filter(Boolean);
    if (targetWords.length === 0) continue;

    let matched = false;
    let score = 0;

    // 1. Exact Match
    if (targetNorm === queryNormalized) {
      matched = true;
      score = 10000;
    } 
    // 2. Prefix Match (starts with query phrase)
    else if (targetNorm.startsWith(queryNormalized)) {
      matched = true;
      score = 8000;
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
        const isFirstWordStart = targetWords[0].startsWith(queryWord);
        score = isFirstWordStart ? 5000 : 3000;
      } 
      // 5. Substring Match (low priority)
      else {
        const isShortOrMaim = queryWord === 'מים' || queryWord.length <= 3;
        if (!isShortOrMaim && targetNorm.includes(queryNormalized)) {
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
