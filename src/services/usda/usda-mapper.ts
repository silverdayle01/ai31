import { UsdaFood, UsdaFoodPortion, UsdaFoodNutrient } from './usda-types';
import { InternalFood, InternalFoodServing, InternalFoodNutrient } from './internal-types';
import { USDA_NUTRIENT_MAP } from './nutrient-mapping';
import { parseUsdaPublicationDate } from './date-utils';
import { ALL_NUTRIENTS, translateNutrientId } from '../../constants/nutrients';
import { generateHebrewAliases } from '../../utils/alias-generator';
import { normalizeCategory } from '../../constants/categories';

export function mapUsdaFoodToInternalFood(usda: any, aliases?: string[], nameHe?: string | null, descriptionHe?: string | null): InternalFood {
  const nutrientsSummary: Record<string, { value: number; unit_en: string; name_en: string; name_he?: string; unit_he?: string }> = {};
  
  const nutrients = usda.foodNutrients || usda.nutrients || [];
  
  if (Array.isArray(nutrients)) {
    for (const n of nutrients) {
      const nutrientId = Number(n.nutrient?.id || n.nutrientId || n.id || 0);
      const amount = Number(n.amount !== undefined ? n.amount : n.value);
      const unit = n.nutrient?.unitName || n.unitName || n.unit;
      const name = n.nutrient?.name || n.nutrientName || n.name;

      const internalCode = USDA_NUTRIENT_MAP[nutrientId] || `unknown_${nutrientId}`;
      if (!nutrientsSummary[internalCode] && !isNaN(amount)) {
        const nutrientInfo = ALL_NUTRIENTS.find(nut => nut.id === internalCode);
        const translation = translateNutrientId(internalCode);
        
        // Filter: only save if it's translated
        if (translation.isTranslated) {
          nutrientsSummary[internalCode] = {
            value: amount,
            unit_en: unit || nutrientInfo?.unitEn || '',
            name_en: name || nutrientInfo?.labelEn || '',
            name_he: translation.label,
            unit_he: translation.unit
          };
        }
      }
    }
  }

  const fdcId = usda.fdcId || usda.fdc_id || usda.id;
  const description = usda.description || usda.name || usda.food_name || '';

  return {
    id: `usda-${fdcId}`,
    source: "USDA",
    sourceRecordId: fdcId,
    data_type: usda.dataType || usda.data_type || 'Unknown',
    name_en: description,
    name_he: nameHe || null,
    description: description,
    description_he: descriptionHe || null,
    aliases: { he: aliases || generateHebrewAliases(description) },
    category: normalizeCategory(usda.foodCategory?.description || usda.category),
    base_unit: "100g",
    ingredients_text: usda.ingredients || usda.ingredients_text || null,
    brand: usda.brandOwner || usda.brand || null,
    barcode: usda.gtinUpc || usda.barcode || null,
    publication_date: parseUsdaPublicationDate(usda.publicationDate || usda.publication_date),
    last_synced_at: new Date(),
    nutrients_summary: nutrientsSummary
  };
}

export function mapUsdaFoodPortions(usda: any, foodId: string): InternalFoodServing[] {
  const portions = usda.foodPortions || usda.portions || [];
  if (!Array.isArray(portions)) return [];
  
  return portions
    .map(p => {
      const gramWeight = p.gramWeight !== undefined ? p.gramWeight : p.gram_weight;
      const amount = p.amount !== undefined ? p.amount : (p.serving_size || 1);
      const unit = p.measureUnit?.name || p.modifier || p.unit || p.label || null;
      
      return {
        food_id: foodId,
        amount: amount,
        unit: unit,
        gram_weight: gramWeight
      };
    })
    .filter(p => p.gram_weight > 0);
}

export function mapUsdaFoodNutrients(usda: any, foodId: string): InternalFoodNutrient[] {
  const nutrients = usda.foodNutrients || usda.nutrients || [];
  if (!Array.isArray(nutrients)) return [];
  
  const mapped: InternalFoodNutrient[] = [];
  const seenCodes = new Set<string>();
  
  for (const n of nutrients) {
    const nutrientId = Number(n.nutrient?.id || n.nutrientId || n.id || 0);
    const amount = Number(n.amount !== undefined ? n.amount : n.value);
    const unit = n.nutrient?.unitName || n.unitName || n.unit;
    const name = n.nutrient?.name || n.nutrientName || n.name;

    const internalCode = USDA_NUTRIENT_MAP[nutrientId] || `unknown_${nutrientId}`;
    if (!seenCodes.has(internalCode) && !isNaN(amount)) {
      const nutrientInfo = ALL_NUTRIENTS.find(nut => nut.id === internalCode);
      const translation = translateNutrientId(internalCode);
      
      // Filter: only save if it's translated
      if (translation.isTranslated) {
        mapped.push({
          food_id: foodId,
          code: internalCode,
          source_nutrient_id: nutrientId,
          name_en: name || nutrientInfo?.labelEn || '',
          name_he: translation.label,
          value: amount,
          unit_en: unit || nutrientInfo?.unitEn || '',
          unit_he: translation.unit || unit || '',
          basis: "100g"
        });
        seenCodes.add(internalCode);
      }
    }
  }
  
  return mapped;
}
