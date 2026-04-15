import { UsdaFood } from './usda-types';
import { 
  mapUsdaFoodToInternalFood, 
  mapUsdaFoodPortions, 
  mapUsdaFoodNutrients 
} from './usda-mapper';
import { mapIsrFoodToInternalFood } from './isr-mapper';
import { validateInternalFood } from './usda-validator';
import { FoodRepository } from './food-repository';
import { AliasAiService } from '../ai/alias-service';
import { generateHebrewAliases } from '../../utils/alias-generator';

export interface ImportProgress {
  current: number;
  total: number;
  successCount: number;
  errorCount: number;
  lastError?: string;
}

export type ProgressCallback = (progress: ImportProgress) => void;

export class UsdaImportService {
  private repository = new FoodRepository();
  private aliasAiService = new AliasAiService();

  async importUsdaFood(usda: UsdaFood, source: "USDA" | "ISR" = "USDA") {
    const results = await this.importUsdaFoodsBatch([usda], undefined, 25, source);
    return results[0];
  }

  /**
   * Imports a batch of foods with internal chunking and progress reporting.
   * This is optimized for large datasets.
   */
  async importUsdaFoodsBatch(
    usdaFoods: UsdaFood[], 
    onProgress?: ProgressCallback,
    chunkSize: number = 25, // Smaller chunks for AI stability and progress feedback
    source: "USDA" | "ISR" = "USDA"
  ) {
    if (usdaFoods.length === 0) return [];

    const total = usdaFoods.length;
    let successCount = 0;
    let errorCount = 0;
    const allFoodIds: string[] = [];

    for (let i = 0; i < total; i += chunkSize) {
      const chunk = usdaFoods.slice(i, i + chunkSize);
      const descriptions = chunk.map(u => u.description || '');
      
      try {
        // 1. Generate professional aliases and names using AI in batch for this chunk
        const aiResults = await this.aliasAiService.generateHebrewAliasesBatch(descriptions);
        
        const foodsToImport: any[] = [];
        const chunkFoodIds: string[] = [];

        for (let j = 0; j < chunk.length; j++) {
          const usda = chunk[j];
          const aiResult = aiResults[j] || { professional_name: "", professional_description: "", aliases: [] };
          
          const isrId = (usda as any).Code || (usda as any).code || usda.fdcId || (usda as any).fdc_id || usda.id;
          const foodId = source === "ISR" ? `isr-${isrId}` : `usda-${usda.fdcId}`;
          const description = usda.description || (usda as any).english_name || (usda as any).shmmitzrach || '';
          
          const aliasesSet = new Set<string>();
          let nameHe: string | null = null;
          let descriptionHe: string | null = null;

          // 1. Add AI results if available
          if (aiResult.professional_name) {
            aliasesSet.add(aiResult.professional_name);
            nameHe = aiResult.professional_name;
          }
          if (aiResult.professional_description) {
            descriptionHe = aiResult.professional_description;
          }
          aiResult.aliases.forEach(a => {
            if (a && a.trim().length > 0) aliasesSet.add(a.trim());
          });

          // 2. Add rule-based aliases as well to ensure coverage
          const ruleBasedAliases = generateHebrewAliases(description);
          ruleBasedAliases.forEach(a => aliasesSet.add(a));

          // 3. Ensure at least one alias exists
          if (aliasesSet.size === 0) {
            aliasesSet.add(description); 
          }

          const mergedAliases = Array.from(aliasesSet);
          
          const internalFood = source === "ISR" 
            ? mapIsrFoodToInternalFood(usda, mergedAliases, nameHe, descriptionHe)
            : mapUsdaFoodToInternalFood(usda, mergedAliases, nameHe, descriptionHe);
            
          const internalServings = mapUsdaFoodPortions(usda, foodId);
          const internalNutrients = (source === "ISR" && internalFood.nutrients) 
            ? internalFood.nutrients 
            : mapUsdaFoodNutrients(usda, foodId);
          
          const internalRawData = {
            food_id: foodId,
            raw: usda
          };
          
          internalFood.servings = internalServings;
          internalFood.nutrients = internalNutrients;
          
          const data = {
            food: internalFood,
            servings: internalServings,
            nutrients: internalNutrients,
            rawData: internalRawData
          };
          
          if (validateInternalFood(data)) {
            foodsToImport.push(data);
            chunkFoodIds.push(foodId);
            successCount++;
          } else {
            console.warn(`Validation failed for USDA food ${usda.fdcId}, skipping.`);
            chunkFoodIds.push(""); 
            errorCount++;
          }
        }
        
        if (foodsToImport.length > 0) {
          await this.repository.importFoodsBatch(foodsToImport);
        }
        
        allFoodIds.push(...chunkFoodIds);

        // Report progress after each chunk
        if (onProgress) {
          onProgress({
            current: Math.min(i + chunkSize, total),
            total,
            successCount,
            errorCount
          });
        }
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        console.error(`Failed to import USDA foods chunk starting at ${i}:`, error);
        errorCount += chunk.length;
        
        // Fill IDs with empty strings for this failed chunk
        chunk.forEach(() => allFoodIds.push(""));

        if (onProgress) {
          onProgress({
            current: Math.min(i + chunkSize, total),
            total,
            successCount,
            errorCount,
            lastError: errorMsg
          });
        }

        // If it's a quota error, we should probably stop entirely
        if (errorMsg.includes('Quota exceeded') || errorMsg.includes('resource-exhausted')) {
          throw error;
        }
      }
    }
    
    return allFoodIds;
  }
}
