export interface FoodNutrient {
  code: string;
  name_en: string;
  name_he: string;
  value: number;
  unit_en: string;
  unit_he: string;
  basis: string;
}

export interface CustomServing {
  id: string;
  description: string;
  weight: number;
  numServings?: number;
  isServingScenario?: boolean;
  unit?: 'g' | 'ml';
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
  percentage?: number;
  wastePercentage?: number;
  netWeight?: number;
  QUIDString?: string;
  subIngredients?: SubIngredient[];
  isAdditive?: boolean;
  technologicalRole?: string;
  eNumber?: string;
  showQidOnLabel?: boolean;
  showOnLabel?: boolean;
  weight?: number;
  storageConditions?: string;
}

export interface Food {
  id: string;
  source: string;
  sourceRecordId: number | string;
  dataType: string;
  nameEn: string;
  nameHe: string;
  originalName?: string;
  description?: string;
  descriptionHe?: string | null;
  category: string;
  baseUnit: string;
  ingredientsText?: string;
  brand?: string;
  barcode?: string;
  aliases?: { he: string[] };
  manufacturerSupplier?: string;
  manufacturerRawMaterialName?: string;
  manufacturerSku?: string;
  publicationDate?: string;
  lastSyncedAt: any;
  nutrients?: FoodNutrient[];
  nutrientsSummary?: Record<string, number>;
  servings?: FoodServing[];
  subIngredients?: SubIngredient[];
  calculateNutrientsFromSubIngredients?: boolean;
  recipeId?: string;
  isCompositeIngredient?: boolean;
  containsAllergens?: string[];
  mayContainAllergens?: string[];
  userId?: string;
  isPublic?: boolean;
  sharedWith?: string[];
  creatorName?: string;
  creatorEmail?: string;
  countryOfOrigin?: string;
  physicalChemicalProps?: string[];
  microbiologicalLimits?: string[];
  shelfLifeDuration?: number;
  shelfLifeUnit?: 'days' | 'months';
  foodCertifications?: string[];
  foodDeclarations?: string[];
}

export interface RecipeIngredient {
  instanceId: string;
  foodId: string;
  nameHe: string;
  originalName?: string;
  weight: number;
  nutrients: FoodNutrient[];
  water_100g?: number;
  solids?: number;
  subIngredients?: SubIngredient[];
  isCompositeIngredient?: boolean;
  percentage?: number;
  QUIDString?: string;
  showOnLabel?: boolean;
  showQidOnLabel?: boolean;
  originalNamesList?: string[];
  isServingScenario?: boolean;
  isAdditive?: boolean;
  technologicalRole?: string;
  eNumber?: string;
  originalAmount?: number;
  originalUnit?: string;
  density?: number;
  originalConversionDetail?: string;
  useConversion?: boolean;
  previousManualWeight?: number;
  grossPercentage?: number;
  isFromSpec?: boolean;
}

export interface Recipe {
  id?: string;
  name: string;
  nameArabic?: string;
  totalWeight: number;
  netWeight?: number;
  ingredients: RecipeIngredient[];
  nutrientsSummary: Record<string, number>;
  userId: string;
  cooking_factor_id?: string;
  food_category_id?: string;
  isCompositeIngredient?: boolean;
  linkedFoodId?: string;
  labelConfig?: {
    selectedNutrients: string[];
    servingSize: number;
    servingSizes?: CustomServing[];
    showLabel: boolean;
    arabicEnabled?: boolean;
    calorieCalculationMethod?: 'standard' | 'formulated';
    showNonMandatoryNutrients?: boolean;
    isDateOmitedWithImprintText?: boolean;
    printExpirationEnabled?: boolean;
    printIngredientsEnabled?: boolean;
    printLabelEnabled?: boolean;
    printAllergensEnabled?: boolean;
    printDeclarationsEnabled?: boolean;
    printKosherEnabled?: boolean;
    printEntitiesEnabled?: boolean;
    printPreparationInstructionsEnabled?: boolean;
    useLabValues?: Record<string, boolean>;
    labValues?: Record<string, number>;
  };
  createdAt?: any;
  updatedAt?: any;
  containsAllergens?: string[];
  mayContainAllergens?: string[];
  declarations?: string[]; // IDs of selected declarations
  status: 'draft' | 'active' | 'archived';
  allergenExplanations?: Record<string, {
    source: 'manual' | 'ai' | 'keyword' | 'ingredient' | 'environment';
    explanation: string;
  }>;
  // New weights and output fields
  servingDescription?: string;
  servingWeightGrams?: number;
  numServings?: number;
  productionDate?: string;
  bestBeforeDays?: number;
  kosherCertification?: string;
  kosherCertifications?: string[];
  kosherType?: 'parve' | 'dairy' | 'meat' | null;
  sku?: string;
  projectName?: string;
  labelInstructions?: string;
  packagingWeightGrams?: number;
  useByDays?: number;
  shelf_life_after_opening_days?: number; // kept for legacy
  shelfLifeAfterOpeningDays?: number;
  entities?: EntityDetail[];
  isPublic?: boolean;
  sharedWith?: string[]; // Array of user UIDs
  originalAuthorId?: string;
  isShelfLifeFromAi?: boolean;
  creatorName?: string;
  creatorEmail?: string;
  shelfLifeAiRecommendation?: any;
  isLiquid?: boolean;
  recipeDensity?: number;
  densityMlG?: number;
  recipeDensityType?: 'estimate' | 'actual';
  servingDensity?: number;
  servingDensityType?: 'estimate' | 'actual';
  isServingLiquid?: boolean;
  isComplianceApplied?: boolean;
  complianceResult?: any;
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
  evaporation_factor?: number; // Added for Water Loss calculation (0-1)
}

export type AppTab = 'dashboard' | 'recipes' | 'builder' | 'foods' | 'maintenance' | 'users' | 'settings' | 'help' | 'tickets' | 'quick-label';

export type PermissionType = 'none' | 'read' | 'write';

export interface UserPermissions {
  dashboard: PermissionType;
  recipes: PermissionType;
  foods: PermissionType;
  maintenance: PermissionType;
  users: PermissionType;
  settings: PermissionType;
  help: PermissionType;
  tickets: PermissionType;
}

export interface SystemUser {
  id: string;
  uid?: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  role: 'admin' | 'user';
  permissions?: UserPermissions;
  status?: 'active' | 'suspended';
  createdAt: any;
  lastLogin: any;
  aiAnalysisLimit?: number | null;
  recipeCreationLimit?: number | null;
  isSupportAllowed?: boolean;
  subscriptionDuration?: number | null; // in days
  aiAnalysisCount?: number;
}

export interface AdditiveLimit {
  id?: string;
  additive_id: string;
  category_id: string;
  max_level_mg_kg?: number;
  is_gmp: boolean;
  created_at?: any;
}

export interface AllergenMaster {
  id?: string;
  name_he: string;
  name_en: string;
  name_ar?: string; // Added for Arabic support
  eu_ref_code: string;
  is_active: boolean;
}

export interface AllergenKeyword {
  id?: string;
  allergen_id: string;
  keyword: string;
  is_exemption: boolean;
  notes?: string;
}

export interface LabelVersion {
  id?: string;
  recipeId: string;
  title: string;
  servingSizes?: CustomServing[];
  selectedNutrients?: string[];
  type?: 'nutrition' | 'allergen';
  content?: any;
  config?: any;
  createdAt?: any;
  userId: string;
}

export interface Declaration {
  id?: string;
  text: string;
  category?: string;
  explanation?: string;
}

export interface EntityDetail {
  id: string;
  type: 'manufacturer' | 'marketer' | 'packer' | 'importer' | 'origin';
  name: string;
  address?: string;
  details?: string;
}

export interface Announcement {
  id?: string;
  title: string;
  content: string;
  createdAt: any;
  createdBy?: string;
}

