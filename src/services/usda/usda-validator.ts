import { InternalFood, InternalFoodServing, InternalFoodNutrient, InternalFoodRawData } from './internal-types';

export function validateInternalFood(data: {
  food: InternalFood;
  servings: InternalFoodServing[];
  nutrients: InternalFoodNutrient[];
  rawData: InternalFoodRawData;
}): boolean {
  if (data.food.id === undefined || data.food.id === null || data.food.id === '') { 
    console.error('Validation failed: food.id is missing', data.food); return false; 
  }
  if (!data.food.source) { 
    console.error('Validation failed: food.source is missing', data.food); return false; 
  }
  if (data.food.source_record_id === undefined || data.food.source_record_id === null) { 
    console.error('Validation failed: food.source_record_id is missing', data.food); return false; 
  }
  if (!data.food.name_en) { 
    console.error('Validation failed: food.name_en is missing', data.food); return false; 
  }
  if (!data.food.base_unit) { 
    console.error('Validation failed: food.base_unit is missing', data.food); return false; 
  }
  
  for (let i = 0; i < data.servings.length; i++) {
    const s = data.servings[i];
    if (s.gram_weight === undefined || s.gram_weight === null || s.gram_weight <= 0) {
      console.error(`Validation failed: serving ${i} has invalid gram_weight`, s);
      return false;
    }
  }
  
  for (let i = 0; i < data.nutrients.length; i++) {
    const n = data.nutrients[i];
    if (!n.food_id || !n.code || typeof n.value !== 'number' || isNaN(n.value) || n.basis !== '100g') {
      console.error(`Validation failed: nutrient ${i} is invalid`, n);
      return false;
    }
  }
  
  if (!data.rawData.food_id || !data.rawData.raw) {
    console.error('Validation failed: rawData is missing food_id or raw content', data.rawData);
    return false;
  }
  
  return true;
}
