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

export interface SubIngredient {
  foodId: string;
  nameHe: string;
  weightPer100g: number;
  percentage: number;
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
  subIngredients?: SubIngredient[];
  calculateNutrientsFromSubIngredients?: boolean;
}

export interface RecipeIngredient {
  foodId: string;
  nameHe: string;
  weight: number;
  nutrients: FoodNutrient[];
  water_100g?: number;
  solids?: number;
  subIngredients?: SubIngredient[];
}

export interface Recipe {
  id?: string;
  name: string;
  totalWeight: number;
  netWeight?: number;
  ingredients: RecipeIngredient[];
  nutrientsSummary: Record<string, number>;
  userId: string;
  cooking_factor_id?: string;
  food_category_id?: string;
  labelConfig?: {
    selectedNutrients: string[];
    servingSize: number;
    servingSizes?: number[];
    showLabel: boolean;
  };
  createdAt?: any;
  updatedAt?: any;
}

export interface CookingFactor {
  id?: string;
  process_name_he: string;
  process_name_en?: string;
  yield_factor: number;
  category?: string;
  description?: string;
  created_at?: any;
}

export interface FoodAdditive {
  id?: string;
  e_number: string;
  name_he: string;
  name_en?: string;
  category_he?: string;
  ins_number?: string;
  notes_he?: string;
  is_allergen: boolean;
  created_at?: any;
}

export interface FoodCategory {
  id?: string;
  category_name_he: string;
  description?: string;
}

export interface AdditiveLimit {
  id?: string;
  additive_id: string;
  category_id: string;
  max_level_mg_kg?: number;
  is_gmp: boolean;
  created_at?: any;
}
