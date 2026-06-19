export const USDA_NUTRIENT_MAP: Record<number, string> = {
  // Energy
  1008: "energy_kcal",
  2047: "energy_kcal",
  2048: "energy_kj",
  1062: "energy_kj",
  
  // Macros
  1003: "protein_g",
  1004: "fat_g",
  1258: "saturated_fat_g",
  1257: "trans_fat_g",
  1259: "monounsaturated_fat_g",
  1260: "polyunsaturated_fat_g",
  1253: "cholesterol_mg",
  1005: "carbs_g",
  1079: "fiber_g",
  1063: "sugars_g",
  2000: "sugars_g", // Total Sugars
  1010: "sucrose_g",
  1011: "glucose_g",
  1012: "fructose_g",
  1013: "lactose_g",
  1014: "maltose_g",
  1015: "galactose_g",
  1075: "galactose_g",
  1009: "sugar_alcohols_g",
  
  // Minerals
  1093: "sodium_mg",
  1087: "calcium_mg",
  1089: "iron_mg",
  1092: "potassium_mg",
  1090: "magnesium_mg",
  1091: "phosphorus_mg",
  1095: "zinc_mg",
  1098: "copper_mg",
  1101: "manganese_mg",
  1103: "selenium_mcg",
  
  // Carotenoids & Retinol
  1105: "retinol_mcg",
  1107: "alpha_carotene_mcg",
  1108: "beta_carotene_mcg",
  1110: "beta_cryptoxanthin_mcg",
  1111: "lycopene_mcg",
  1112: "lutein_zeaxanthin_mcg",
  2028: "beta_carotene_mcg", // trans-beta-Carotene
  2029: "alpha_carotene_mcg", // trans-alpha-Carotene
  2030: "beta_carotene_mcg", // cis-beta-Carotene
  2031: "alpha_carotene_mcg", // cis-alpha-Carotene
  2032: "lycopene_mcg", // cis-lycopene
  2033: "lycopene_mcg", // trans-lycopene
  2034: "lutein_zeaxanthin_mcg", // cis-lutein/zeaxanthin
  2035: "lutein_zeaxanthin_mcg", // trans-lutein/zeaxanthin
  
  // Vitamins
  1162: "vitamin_c_mg",
  1165: "vitamin_b1_mg",
  1166: "vitamin_b2_mg",
  1167: "vitamin_b3_mg",
  1175: "vitamin_b6_mg",
  1177: "vitamin_b9_mcg",
  1178: "vitamin_b12_mcg",
  1185: "vitamin_k_mcg",
  1109: "vitamin_e_mg",
  1106: "vitamin_a_mcg",
  1114: "vitamin_d_mcg",
  1180: "choline_mg",
  1170: "vitamin_b5_mg",
  1168: "vitamin_b5_mg",
  1176: "vitamin_b7_mcg",
  1183: "vitamin_k2_mcg",
  1184: "vitamin_k1_mcg",

  // Other
  1018: "alcohol_g",
  1051: "water_g",
  1057: "caffeine_mg",
  1058: "theobromine_mg",
  1104: "vitamin_a_iu",
  1124: "vitamin_e_added_mg",
  1130: "vitamin_b12_added_mcg",
  1190: "folate_food_mcg",
  1198: "betaine_mg",
};

export const ISR_CSV_NUTRIENT_MAP: Record<string, string> = {
  protein: "protein_g",
  total_fat: "fat_g",
  carbohydrates: "carbs_g",
  food_energy: "energy_kcal",
  alcohol: "alcohol_g",
  moisture: "water_g",
  total_dietary_fiber: "fiber_g",
  calcium: "calcium_mg",
  iron: "iron_mg",
  magnesium: "magnesium_mg",
  phosphorus: "phosphorus_mg",
  potassium: "potassium_mg",
  sodium: "sodium_mg",
  zinc: "zinc_mg",
  copper: "copper_mg",
  vitamin_a_iu: "vitamin_a_iu",
  carotene: "beta_carotene_mcg",
  vitamin_e: "vitamin_e_mg",
  vitamin_c: "vitamin_c_mg",
  thiamin: "vitamin_b1_mg",
  riboflavin: "vitamin_b2_mg",
  niacin: "vitamin_b3_mg",
  vitamin_b6: "vitamin_b6_mg",
  folate: "vitamin_b9_mcg",
  vitamin_b12: "vitamin_b12_mcg",
  cholesterol: "cholesterol_mg",
  saturated_fat: "saturated_fat_g",
  mono_unsaturated_fat: "monounsaturated_fat_g",
  poly_unsaturated_fat: "polyunsaturated_fat_g",
  vitamin_d: "vitamin_d_mcg",
  total_sugars: "sugars_g",
  trans_fatty_acids: "trans_fat_g",
  vitamin_a_re: "vitamin_a_mcg",
  vitamin_k: "vitamin_k_mcg",
  pantothenic_acid: "vitamin_b5_mg",
  iodine: "iodine_mcg",
  selenium: "selenium_mcg",
  sugar_alcohols: "sugar_alcohols_g",
  choline: "choline_mg",
  biotin: "vitamin_b7_mcg",
  manganese: "manganese_mg",
  fructose: "fructose_g"
};
