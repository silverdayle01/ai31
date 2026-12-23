export interface InternalFood {
  id: string;
  source: "USDA" | "ISR" | "USER" | string;
  sourceRecordId: number | string;
  data_type: string;
  name_en: string;
  name_he: string | null;
  description: string;
  description_he?: string | null;
  category: string | null;
  base_unit: "100g";
  ingredients_text: string | null;
  ingredients_text_he?: string | null;
  brand: string | null;
  barcode: string | null;
  aliases: { he: string[] };
  publication_date: string | null;
  last_synced_at: Date;
  nutrients_summary?: Record<string, { 
    value: number; 
    unit_en: string; 
    unit_he?: string; 
    name_en: string; 
    name_he?: string;
  }>;
  servings?: InternalFoodServing[];
  nutrients?: InternalFoodNutrient[];
}

export interface InternalFoodServing {
  food_id: string;
  amount: number;
  unit: string | null;
  gram_weight: number;
}

export interface InternalFoodNutrient {
  food_id: string;
  code: string;
  source_nutrient_id: number;
  name_en: string;
  name_he?: string;
  value: number;
  unit_en: string;
  unit_he?: string;
  basis: "100g";
}

export interface InternalFoodRawData {
  food_id: string;
  raw: any;
}
