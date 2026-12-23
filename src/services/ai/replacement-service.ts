import { Food, RecipeIngredient } from "../../types";
import { getDerivedAllergensForIngredient } from "../../utils/allergenUtils";
import { authFetch } from "../../utils/authFetch";

export interface ReplacementFilters {
  freeOfAllergens: boolean;
  reduceSugar: boolean;
  targetSugarReductionPercent: number; // e.g. 30
  avoidRedSugarSticker: boolean; // < 13.5g / 100g
  reduceSodium: boolean;
  targetSodiumReductionPercent: number; // e.g. 30
  avoidRedSodiumSticker: boolean; // < 500mg / 100g
  reduceFat: boolean;
  targetFatReductionPercent: number; // e.g. 30
  avoidRedFatSticker: boolean; // < 5.0g / 100g
  customPrompt?: string;
}

export interface RecommendedReplacement {
  food: Food;
  reason: string;
  sugarReductionPercent: number;
  sodiumReductionPercent: number;
  fatReductionPercent: number;
  allergenSummary: string;
  avoidsRedStickers: {
    sugar: boolean;
    sodium: boolean;
    saturatedFat: boolean;
  };
  suggestedWeightRatio: number; // default 1.0 (1:1 swap)
}

export interface ReplacementResponse {
  success: boolean;
  replacements: RecommendedReplacement[];
  message?: string;
}

// Extract standard nutrient values per 100g
export function getIngredientNutrientPer100g(item: Food | RecipeIngredient, codeOrKeys: string[]): number {
  if (!item) return 0;
  
  // 1. Check nutrientsSummary if available
  const summary = (item as Food).nutrientsSummary;
  if (summary) {
    for (const key of codeOrKeys) {
      if (typeof summary[key] === 'number') return summary[key];
    }
  }

  // 2. Check nutrients array
  const nutrients = (item as any).nutrients || [];
  for (const n of nutrients) {
    const codeStr = String(n.code || n.id || n.item_he || '').toLowerCase();
    for (const key of codeOrKeys) {
      if (codeStr === key.toLowerCase() || codeStr.includes(key.toLowerCase())) {
        const val = parseFloat(n.value);
        if (!isNaN(val)) return val;
      }
    }
  }

  return 0;
}

export function extractNutrientBreakdown(item: Food | RecipeIngredient) {
  const sugar = getIngredientNutrientPer100g(item, ['sugars_g', 'sugar_g', 'sugars', 'sugar', '269', 'סוכרים']);
  const sodium = getIngredientNutrientPer100g(item, ['sodium_mg', 'sodium', '307', 'נתרן']);
  const saturatedFat = getIngredientNutrientPer100g(item, ['saturated_fat_g', 'fasat_g', 'saturated_fat', '606', 'שומן רווי']);
  const totalFat = getIngredientNutrientPer100g(item, ['fat_g', 'total_fat', '204', 'שומן']);
  const energy = getIngredientNutrientPer100g(item, ['energy_kcal', 'energy', '208', 'אנרגיה', 'קלוריות']);

  return {
    sugar,
    sodium,
    saturatedFat,
    totalFat,
    energy
  };
}

export async function requestIngredientRecommendations(
  currentIngredient: RecipeIngredient,
  filters: ReplacementFilters,
  allFoods: Food[]
): Promise<ReplacementResponse> {
  try {
    // Extract current nutrients & allergens
    const currentNutrients = extractNutrientBreakdown(currentIngredient);

    // Match food item in catalog if available to merge explicit allergens
    const matchedFood = allFoods.find(
      f => (f.id && f.id === currentIngredient.foodId) || (f.nameHe && f.nameHe === currentIngredient.nameHe)
    );

    const mergedCurrentIng = {
      ...currentIngredient,
      containsAllergens: Array.from(new Set([
        ...(currentIngredient.containsAllergens || []),
        ...(matchedFood?.containsAllergens || [])
      ])),
      mayContainAllergens: Array.from(new Set([
        ...(currentIngredient.mayContainAllergens || []),
        ...(matchedFood?.mayContainAllergens || [])
      ]))
    };

    const currentDerivedAllergens = getDerivedAllergensForIngredient(mergedCurrentIng);
    const currentAllergens = currentDerivedAllergens.contains;

    // Filter out candidate foods from platform database with derived allergens
    const candidateFoods = allFoods.map(f => {
      const nut = extractNutrientBreakdown(f);
      const derived = getDerivedAllergensForIngredient(f);
      return {
        id: f.id,
        nameHe: f.nameHe,
        originalName: f.originalName || f.nameEn || '',
        category: f.category || '',
        nutrients: nut,
        containsAllergens: derived.contains,
        mayContainAllergens: derived.mayContain,
        source: f.source || 'ISR',
        brand: f.brand || ''
      };
    });

    const payload = {
      currentIngredient: {
        id: currentIngredient.foodId,
        nameHe: currentIngredient.nameHe,
        originalName: currentIngredient.originalName || '',
        nutrients: currentNutrients,
        containsAllergens: currentAllergens,
        mayContainAllergens: currentIngredient.mayContainAllergens || []
      },
      filters,
      candidateFoods
    };

    const response = await authFetch('/api/ai/recommend-replacement', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`Server returned ${response.status}`);
    }

    const data = await response.json();
    
    // Map response food ids back to full Food objects from allFoods
    if (data.replacements && Array.isArray(data.replacements)) {
      const enrichedReplacements = data.replacements
        .map((rep: any) => {
          const fullFood = allFoods.find(f => String(f.id) === String(rep.foodId)) || rep.food;
          if (!fullFood) return null;
          return {
            ...rep,
            food: fullFood
          };
        })
        .filter(Boolean);

      return {
        success: true,
        replacements: enrichedReplacements,
        message: data.message
      };
    }

    return {
      success: true,
      replacements: [],
      message: "לא נמצאו תחליפים מתאימים במאגר."
    };
  } catch (error: any) {
    console.warn("Client fallback for ingredient recommendation activated:", error);
    return getClientFallbackRecommendations(currentIngredient, filters, allFoods);
  }
}

// Client-side fallback filter & recommendation logic
export function getClientFallbackRecommendations(
  currentIngredient: RecipeIngredient,
  filters: ReplacementFilters,
  allFoods: Food[]
): ReplacementResponse {
  const currentNut = extractNutrientBreakdown(currentIngredient);
  const currentAllergens = currentIngredient.containsAllergens || [];

  const results: RecommendedReplacement[] = [];

  for (const food of allFoods) {
    // Skip exact same food item
    if (String(food.id) === String(currentIngredient.foodId) || food.nameHe === currentIngredient.nameHe) {
      continue;
    }

    const foodNut = extractNutrientBreakdown(food);
    const foodAllergens = food.containsAllergens || [];

    let satisfiesFilters = true;

    // 1. Allergens filter
    if (filters.freeOfAllergens) {
      // Must not contain any of the current ingredient's allergens, or have 0 allergens
      const hasSharedAllergen = foodAllergens.some(a => currentAllergens.includes(a));
      if (hasSharedAllergen) satisfiesFilters = false;
    }

    // 2. Sugar filter
    if (filters.reduceSugar) {
      const targetMaxSugar = currentNut.sugar * (1 - (filters.targetSugarReductionPercent || 0) / 100);
      if (foodNut.sugar > targetMaxSugar && currentNut.sugar > 0) satisfiesFilters = false;
    }
    if (filters.avoidRedSugarSticker) {
      if (foodNut.sugar >= 13.5) satisfiesFilters = false;
    }

    // 3. Sodium filter
    if (filters.reduceSodium) {
      const targetMaxSodium = currentNut.sodium * (1 - (filters.targetSodiumReductionPercent || 0) / 100);
      if (foodNut.sodium > targetMaxSodium && currentNut.sodium > 0) satisfiesFilters = false;
    }
    if (filters.avoidRedSodiumSticker) {
      if (foodNut.sodium >= 500) satisfiesFilters = false;
    }

    // 4. Fat filter
    if (filters.reduceFat) {
      const targetMaxFat = currentNut.totalFat * (1 - (filters.targetFatReductionPercent || 0) / 100);
      if (foodNut.totalFat > targetMaxFat && currentNut.totalFat > 0) satisfiesFilters = false;
    }
    if (filters.avoidRedFatSticker) {
      if (foodNut.saturatedFat >= 5.0) satisfiesFilters = false;
    }

    if (!satisfiesFilters) continue;

    // Calculate reduction percentages
    const sugarRed = currentNut.sugar > 0 ? Math.max(0, Math.round(((currentNut.sugar - foodNut.sugar) / currentNut.sugar) * 100)) : 0;
    const sodiumRed = currentNut.sodium > 0 ? Math.max(0, Math.round(((currentNut.sodium - foodNut.sodium) / currentNut.sodium) * 100)) : 0;
    const fatRed = currentNut.totalFat > 0 ? Math.max(0, Math.round(((currentNut.totalFat - foodNut.totalFat) / currentNut.totalFat) * 100)) : 0;

    // Generate Hebrew summary
    const highlights: string[] = [];
    if (foodAllergens.length === 0 && currentAllergens.length > 0) {
      highlights.push("ללא אלרגנים כלל");
    } else if (foodAllergens.length < currentAllergens.length) {
      highlights.push("פחות אלרגנים");
    }

    if (sugarRed > 0) highlights.push(`${sugarRed}% פחות סוכר`);
    if (foodNut.sugar < 13.5 && currentNut.sugar >= 13.5) highlights.push("ללא מדבקת סוכר אדומה");

    if (sodiumRed > 0) highlights.push(`${sodiumRed}% פחות נתרן`);
    if (foodNut.sodium < 500 && currentNut.sodium >= 500) highlights.push("ללא מדבקת נתרן אדומה");

    if (fatRed > 0) highlights.push(`${fatRed}% פחות שומן`);
    if (foodNut.saturatedFat < 5.0 && currentNut.saturatedFat >= 5.0) highlights.push("ללא מדבקת שומן רווי אדומה");

    const reason = highlights.length > 0 
      ? `תחליף מומלץ: ${highlights.join(' | ')}.`
      : `תחליף מתאים מתוך מאגר המזונות.`;

    results.push({
      food,
      reason,
      sugarReductionPercent: sugarRed,
      sodiumReductionPercent: sodiumRed,
      fatReductionPercent: fatRed,
      allergenSummary: foodAllergens.length === 0 ? "ללא אלרגנים" : `מכיל: ${foodAllergens.join(', ')}`,
      avoidsRedStickers: {
        sugar: foodNut.sugar < 13.5,
        sodium: foodNut.sodium < 500,
        saturatedFat: foodNut.saturatedFat < 5.0
      },
      suggestedWeightRatio: 1.0
    });

    if (results.length >= 6) break;
  }

  return {
    success: true,
    replacements: results,
    message: results.length === 0 ? "לא נמצאו תחליפים מתאימים במאגר המזונות הקיים על פי הסינון שנבחר." : undefined
  };
}
