export interface UsdaFood {
  fdcId?: number;
  id?: number | string;
  code?: string | number;
  description: string;
  dataType?: string;
  publicationDate?: string;
  foodCategory?: {
    description: string;
  };
  category?: string;
  ingredients?: string;
  brandOwner?: string;
  brand?: string;
  gtinUpc?: string;
  barcode?: string;
  foodPortions?: UsdaFoodPortion[];
  foodNutrients?: UsdaFoodNutrient[];
  nutrients?: any[];
}

export interface UsdaFoodPortion {
  amount?: number;
  measureUnit?: {
    name: string;
  };
  modifier?: string;
  gramWeight: number;
}

export interface UsdaFoodNutrient {
  nutrient: {
    id: number;
    name: string;
    unitName: string;
  };
  amount: number;
}
