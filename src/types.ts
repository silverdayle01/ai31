export interface FoodNutrient {
  code: string;
  name_en: string;
  name_he: string;
  value: number;
  unit_en: string;
  unit_he: string;
  basis: string;
}

export interface FoodServing {
  amount: number;
  unit: string;
  gramWeight: number;
}

export interface Food {
  id: string;
  source: string;
  sourceRecordId: number | string;
  dataType: string;
  nameEn: string;
  nameHe: string;
  description?: string;
  descriptionHe?: string | null;
  category: string;
  baseUnit: string;
  ingredientsText?: string;
  brand?: string;
  barcode?: string;
  aliases?: { he: string[] };
  publicationDate?: string;
  lastSyncedAt: any;
  nutrients?: FoodNutrient[];
  nutrientsSummary?: Record<string, number>;
  servings?: FoodServing[];
}

export interface RecipeIngredient {
  foodId: string;
  nameHe: string;
  weight: number;
  nutrients: FoodNutrient[];
}

export interface Recipe {
  id?: string;
  name: string;
  totalWeight: number;
  ingredients: RecipeIngredient[];
  nutrientsSummary: Record<string, number>;
  userId: string;
  createdAt?: any;
  updatedAt?: any;
}
