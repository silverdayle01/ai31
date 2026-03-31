export interface UsdaFood {
  fdcId: number;
  description: string;
  dataType: string;
  publicationDate?: string;
  foodCategory?: {
    description: string;
  };
  ingredients?: string;
  brandOwner?: string;
  gtinUpc?: string;
  foodPortions?: UsdaFoodPortion[];
  foodNutrients?: UsdaFoodNutrient[];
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
