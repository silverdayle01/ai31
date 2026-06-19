import { db } from '../../firebase';
import { 
  collection, 
  getDocs, 
  writeBatch,
  doc,
  query,
  where
} from 'firebase/firestore';
import { InternalFood } from './internal-types';
import { AliasAiService } from '../ai/alias-service';
import { generateHebrewAliases } from '../../utils/alias-generator';

export class FoodFixerService {
  private aliasAiService = new AliasAiService();

  async fixAllUsdaAliases(onProgress?: (current: number, total: number) => void) {
    const foodsRef = collection(db, 'foods');
    const q = query(foodsRef, where('source', '==', 'USDA'));
    const snapshot = await getDocs(q);
    const foods = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as InternalFood));
    
    const total = foods.length;
    let processed = 0;

    // Process in batches for AI
    const BATCH_SIZE = 10;
    for (let i = 0; i < foods.length; i += BATCH_SIZE) {
      const chunk = foods.slice(i, i + BATCH_SIZE);
      const descriptions = chunk.map(f => f.description);
      
      try {
        const aiResults = await this.aliasAiService.generateHebrewAliasesBatch(descriptions);
        
        const batch = writeBatch(db);
        chunk.forEach((food, index) => {
          const aiResult = aiResults[index];
          if (aiResult) {
            // Combine AI aliases with rule-based aliases
            const ruleBasedAliases = generateHebrewAliases(food.description);
            const allAliases = Array.from(new Set([
              aiResult.professional_name,
              ...aiResult.aliases,
              ...ruleBasedAliases
            ])).filter(a => a && a.length > 1);

            const updatedFood: Partial<InternalFood> = {
              name_he: aiResult.professional_name,
              description_he: aiResult.professional_description,
              aliases: { he: allAliases },
              last_synced_at: new Date()
            };

            const foodRef = doc(db, 'foods', food.id);
            batch.update(foodRef, updatedFood);
          }
        });
        
        await batch.commit();
        processed += chunk.length;
        if (onProgress) onProgress(processed, total);
      } catch (error) {
        console.error(`Error fixing batch at index ${i}:`, error);
        // Continue with next batch
      }
    }
  }
}
