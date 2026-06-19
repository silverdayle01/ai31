import { InternalFood, InternalFoodServing, InternalFoodNutrient } from './internal-types';
import { USDA_NUTRIENT_MAP, ISR_CSV_NUTRIENT_MAP } from './nutrient-mapping';
import { parseUsdaPublicationDate } from './date-utils';
import { ALL_NUTRIENTS, translateNutrientId } from '../../constants/nutrients';
import { generateHebrewAliases } from '../../utils/alias-generator';
import { normalizeCategory } from '../../constants/categories';

export function mapIsrFoodToInternalFood(isr: any, aliases?: string[], nameHe?: string | null, descriptionHe?: string | null): InternalFood {
  const nutrientsSummary: Record<string, { value: number; unit_en: string; name_en: string; name_he?: string; unit_he?: string }> = {};
  const internalNutrients: InternalFoodNutrient[] = [];
  
  // Use 'Code' or 'code' as ISR ID
  const isrId = isr.Code || isr.code || isr.fdcId || isr.fdc_id || isr.id;
  const foodId = `isr-${isrId}`;
  
  // Handle standard JSON format (foodNutrients)
  const nutrients = isr.foodNutrients || isr.nutrients || [];
  
  if (Array.isArray(nutrients) && nutrients.length > 0) {
    for (const n of nutrients) {
      const nutrientId = Number(n.nutrient?.id || n.nutrientId || n.id || 0);
      const amount = Number(n.amount !== undefined ? n.amount : n.value);
      const unit = n.nutrient?.unitName || n.unitName || n.unit;
      const name = n.nutrient?.name || n.nutrientName || n.name;

      const internalCode = USDA_NUTRIENT_MAP[nutrientId] || `unknown_${nutrientId}`;
      if (!isNaN(amount)) {
        const nutrientInfo = ALL_NUTRIENTS.find(nut => nut.id === internalCode);
        const translation = translateNutrientId(internalCode);
        
        if (translation.isTranslated) {
          if (!nutrientsSummary[internalCode]) {
            nutrientsSummary[internalCode] = {
              value: amount,
              unit_en: unit || nutrientInfo?.unitEn || '',
              name_en: name || nutrientInfo?.labelEn || '',
              name_he: translation.label,
              unit_he: translation.unit
            };
          }

          internalNutrients.push({
            food_id: foodId,
            code: internalCode,
            source_nutrient_id: nutrientId,
            name_en: name || nutrientInfo?.labelEn || '',
            name_he: translation.label,
            value: amount,
            unit_en: unit || nutrientInfo?.unitEn || '',
            unit_he: translation.unit,
            basis: "100g"
          });
        }
      }
    }
  } else {
    // Handle CSV format (direct properties)
    for (const [csvKey, internalCode] of Object.entries(ISR_CSV_NUTRIENT_MAP)) {
      const value = isr[csvKey];
      if (value !== undefined && value !== null && value !== '') {
        const amount = Number(value);
        if (!isNaN(amount)) {
          const nutrientInfo = ALL_NUTRIENTS.find(nut => nut.id === internalCode);
          const translation = translateNutrientId(internalCode);
          
          if (translation.isTranslated) {
            nutrientsSummary[internalCode] = {
              value: amount,
              unit_en: nutrientInfo?.unitEn || '',
              name_en: nutrientInfo?.labelEn || '',
              name_he: translation.label,
              unit_he: translation.unit
            };

            internalNutrients.push({
              food_id: foodId,
              code: internalCode,
              source_nutrient_id: 0, // No source ID for CSV
              name_en: nutrientInfo?.labelEn || '',
              name_he: translation.label,
              value: amount,
              unit_en: nutrientInfo?.unitEn || '',
              unit_he: translation.unit,
              basis: "100g"
            });
          }
        }
      }
    }
  }

  const descriptionEn = isr.english_name || isr.description || isr.name || isr.food_name || '';
  const finalDescriptionHe = isr.shmmitzrach || nameHe || null;

  return {
    id: foodId,
    source: "ISR",
    sourceRecordId: isrId,
    data_type: isr.dataType || isr.data_type || 'Israeli Database',
    name_en: descriptionEn,
    name_he: finalDescriptionHe,
    description: descriptionEn,
    description_he: finalDescriptionHe || descriptionHe,
    aliases: { he: aliases || generateHebrewAliases(finalDescriptionHe || descriptionEn) },
    category: normalizeCategory(isr.foodCategory?.description || isr.category),
    base_unit: "100g",
    ingredients_text: isr.ingredients || isr.ingredients_text || null,
    brand: isr.brandOwner || isr.brand || null,
    barcode: isr.gtinUpc || isr.barcode || null,
    publication_date: parseUsdaPublicationDate(isr.publicationDate || isr.publication_date),
    last_synced_at: new Date(),
    nutrients_summary: nutrientsSummary,
    nutrients: internalNutrients
  };
}
