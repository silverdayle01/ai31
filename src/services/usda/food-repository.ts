import { db } from '../../firebase';
import { 
  doc, 
  collection, 
  query, 
  where, 
  getDocs, 
  runTransaction,
  writeBatch,
  deleteDoc
} from 'firebase/firestore';
import { InternalFood, InternalFoodServing, InternalFoodNutrient, InternalFoodRawData } from './internal-types';

export class FoodRepository {
  async clearAllData() {
    const collections = ['foods', 'recipes', 'ingredients', 'food_servings', 'food_nutrients', 'food_raw_data'];
    let totalDeleted = 0;
    
    for (const collName of collections) {
      try {
        console.log(`Clearing collection: ${collName}...`);
        const snapshot = await getDocs(collection(db, collName));
        const docs = snapshot.docs;
        
        if (docs.length === 0) {
          console.log(`Collection ${collName} is already empty.`);
          continue;
        }

        // Firestore batch limit is 500 operations
        const BATCH_SIZE = 450; 
        for (let i = 0; i < docs.length; i += BATCH_SIZE) {
          const batch = writeBatch(db);
          const chunk = docs.slice(i, i + BATCH_SIZE);
          chunk.forEach((doc) => {
            batch.delete(doc.ref);
          });
          await batch.commit();
          totalDeleted += chunk.length;
          console.log(`Deleted ${totalDeleted} documents so far...`);
        }
      } catch (error) {
        console.error(`Error clearing collection ${collName}:`, error);
        // Continue with other collections even if one fails
      }
    }
    return totalDeleted;
  }

  async importFoodWithTransaction(data: {
    food: InternalFood;
    servings: InternalFoodServing[];
    nutrients: InternalFoodNutrient[];
    rawData: InternalFoodRawData;
  }) {
    await runTransaction(db, async (transaction) => {
      const foodRef = doc(db, 'foods', data.food.id);
      transaction.set(foodRef, data.food);
    });
  }

  async importFoodsBatch(foods: {
    food: InternalFood;
    servings: InternalFoodServing[];
    nutrients: InternalFoodNutrient[];
    rawData: InternalFoodRawData;
  }[]) {
    // Firestore batch limit is 500 operations
    const BATCH_SIZE = 450;
    for (let i = 0; i < foods.length; i += BATCH_SIZE) {
      console.log(`Committing Firestore batch ${i / BATCH_SIZE + 1} of ${Math.ceil(foods.length / BATCH_SIZE)}...`);
      const batch = writeBatch(db);
      const chunk = foods.slice(i, i + BATCH_SIZE);
      chunk.forEach((data) => {
        const foodRef = doc(db, 'foods', data.food.id);
        batch.set(foodRef, data.food);
      });
      await batch.commit();
      console.log(`Batch commit successful.`);
    }
  }
}
