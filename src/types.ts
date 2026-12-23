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
  qidManualOverride?: boolean;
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
  labelDisplayDescription?: string;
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
  catalogItemCode?: string | number;
  catalog_item_code?: string | number;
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
  distributedTo?: string[]; // UIDs of users who have been granted update/edit permission by creator
  group?: string; // Group name (e.g. 'יזמים')
  groupId?: string; // Group document ID
  creatorName?: string;
  creatorEmail?: string;
  countryOfOrigin?: string;
  physicalChemicalProps?: string[];
  microbiologicalLimits?: string[];
  shelfLifeDuration?: number;
  shelfLifeUnit?: 'days' | 'months';
  foodCertifications?: string[];
  foodDeclarations?: string[];
  isLocked?: boolean;
  lockedByUid?: string;
  lockedByName?: string;
  lockedByEmail?: string;
  lockedAt?: any;
}

export interface RecipeIngredient {
  instanceId: string;
  foodId: string;
  nameHe: string;
  originalName?: string;
  labelDisplayDescription?: string;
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
  qidManualOverride?: boolean;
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
  containsAllergens?: string[];
  mayContainAllergens?: string[];
  foodDeclarations?: string[];
  declarations?: string[];
  grossPercentage?: number;
  isGrossPercentageManual?: boolean;
  isFromSpec?: boolean;
  normalizedWeight?: number;
  originalIndex?: number;
  originalNutrients?: FoodNutrient[];
  nutrientOverrides?: Record<string, number>;
  isReplaced?: boolean;
  replacedByInstanceId?: string;
  isReplacementForInstanceId?: string;
}

export interface Recipe {
  id?: string;
  name: string; // שם מתכון מסחרי
  foodName?: string; // שם מתכון לתווית (שם מזון) על פי התקן
  nameArabic?: string;
  totalWeight: number;
  totalNormalizedWeightOverride?: number;
  netWeight?: number;
  packageNetWeight?: number;
  packageNetWeightUnit?: 'g' | 'kg' | 'ml' | 'l';
  ingredientWeightUnit?: 'g' | 'kg';
  workspaceId?: string;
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
    showCommercialNameOnLabel?: boolean;
    showFoodNameOnLabel?: boolean;
    calorieCalculationMethod?: 'standard' | 'formulated' | 'lab';
    packageNetWeight?: number;
    packageNetWeightUnit?: 'g' | 'kg' | 'ml' | 'l';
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
    printFontStandardsEnabled?: boolean;
    useLabValues?: Record<string, boolean>;
    labValues?: Record<string, number>;
    labelNotes?: string;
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
  servingProductDescription?: string;
  servingWeightGrams?: number;
  numServings?: number;
  productionDate?: string;
  bestBeforeDays?: number;
  kosherCertification?: string;
  kosherCertifications?: string[];
  kosherType?: 'parve' | 'dairy' | 'meat' | null;
  sku?: string;
  projectName?: string;
  companyName?: string;
  company_name?: string;
  labelInstructions?: string;
  labelNotes?: string;
  packagingWeightGrams?: number;
  useByDays?: number;
  shelf_life_after_opening_days?: number; // kept for legacy
  shelfLifeAfterOpeningDays?: number;
  entities?: EntityDetail[];
  isPublic?: boolean;
  sharedWith?: string[]; // Array of user UIDs
  distributedTo?: string[]; // Array of user UIDs granted edit permissions by creator
  group?: string; // Group name (e.g. 'יזמים')
  groupId?: string; // Group document ID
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
  isLocked?: boolean;
  lockedByUid?: string;
  lockedByName?: string;
  lockedByEmail?: string;
  lockedAt?: any;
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

export type AppTab = 'dashboard' | 'recipes' | 'builder' | 'foods' | 'maintenance' | 'label-check' | 'users' | 'settings' | 'help' | 'tickets' | 'quick-label';

export type PermissionType = 'none' | 'read' | 'write';

export interface UserPermissions {
  dashboard: PermissionType;
  recipes: PermissionType;
  foods: PermissionType;
  maintenance: PermissionType;
  labelCheck?: PermissionType;
  users: PermissionType;
  settings: PermissionType;
  help: PermissionType;
  tickets: PermissionType;
}

export interface GlobalUserSettings {
  hideQuickLabel: boolean; // הסתרת תווית מהירה במפרט ובסרגל הצדי לכל המשתמשים
  hideFoodsModuleForUsers: boolean; // הסתרת מאגר רכיבים למשתמשים רגילים
  defaultRecipeLimit: number | null; // ברירת מחדל למגבלת יצירת מתכונים למשתמשים
  disableExportForUsers: boolean; // חסימת ייצוא PDF והורדה למשתמשים רגילים
  requireAdminRecipeApproval: boolean; // דרישת אישור מנהל לפרסום מתכונים
  disableServingScenarioForUsers?: boolean; // ביטול/הסתרת עמודת תרחיש מנה בטבלת המתכון למשתמשים
  allowStandardNameForUsers?: boolean; // אפשרות להוספת שם תקני לרכיבים למשתמשים (ברירת מחדל: false / לא ניתן להוסיף)
  allowIngredientNutrientOverrides?: boolean; // אפשרות לעדכן ערכים תזונתיים וויטמינים ברכיבים באופן גורף (ברירת מחדל: false / לא לעדכן)
  systemNoticeBanner?: string; // הודעה גורפת במערכת
  updatedAt?: any;
  updatedBy?: string;
}

export interface SystemUser {
  id: string;
  uid?: string;
  email: string;
  username?: string;
  linkedGmail?: string;
  linkedPasswordUid?: string;
  isLinkedGmailProfile?: boolean;
  authMethod?: 'google' | 'password' | 'both';
  isPreRegisteredByAdmin?: boolean;
  passwordUpdatedAt?: any;
  displayName?: string;
  photoURL?: string;
  role: 'admin' | 'group_admin' | 'user';
  permissions?: UserPermissions;
  status?: 'active' | 'suspended';
  createdAt: any;
  lastLogin: any;
  aiAnalysisLimit?: number | null;
  recipeCreationLimit?: number | null;
  isSupportAllowed?: boolean;
  subscriptionDuration?: number | null; // in days
  aiAnalysisCount?: number;
  disableServingScenario?: boolean; // ביטול/הסתרת תרחיש מנה למשתמש ספציפי
  allowStandardName?: boolean; // אפשרות להוספת שם תקני לרכיבים למשתמש ספציפי (ברירת מחדל: false)
  allowIngredientNutrientOverrides?: boolean; // אפשרות לעדכן ערכים תזונתיים וויטמינים ברכיבים למשתמש ספציפי
  group?: string; // Group name (e.g. 'יזמים')
  groupId?: string; // Group ID (e.g. 'group-entrepreneurs')
}

export interface UserGroup {
  id: string;
  name: string;
  description?: string;
  isDefault?: boolean;
  createdAt?: any;
  updatedAt?: any;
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

export interface BusinessProfile {
  id: string;
  name: string; // שם העסק / חברה מסחרית
  orgId?: string; // ח.פ / תעודת רישום עסק
  email?: string; // כתובת אימייל
  phone?: string; // טלפון ליצירת קשר
  address?: string; // כתובת
  isDefault?: boolean; // ברירת מחדל שנבחרה על ידי המשתמש
  notes?: string; // הערות
  createdAt?: string;
  updatedAt?: string;
}

export interface EntityDetail {
  id: string;
  type: 'manufacturer' | 'marketer' | 'packer' | 'importer' | 'origin';
  name: string;
  address?: string;
  details?: string;
}

export interface LabTestNutrientResult {
  id: string;
  analysisId: string;
  nutrientCode: string;
  value: number; // per 100g
}

export interface LabTestAnalysis {
  id: string;
  testId: string;
  analysisNumber: string;
  date: string;
  labName: string;
  pdfUrl?: string;
}

export interface LabTest {
  id: string;
  recipeId: string;
  testName: string;
  description: string;
  createdAt: any;
}

export type RegulatoryRuleTarget = 'כללי' | 'רכיבים' | 'רכיבים תזונתיים';

export interface RegulatoryRule {
  id: number;
  standard_number: '1145' | '1169' | '1145, 1169' | string; // מספר תקן 1145, 1169 או שניהם (1145, 1169)
  target_category?: RegulatoryRuleTarget | string; // יעד להנחיה: כללי | רכיבים | רכיבים תזונתיים
  rule_description: string; // תיאור הכלל
  guideline: string; // הנחיה לבדיקה
  is_active?: number | boolean; // סטטוס הכלל: 1/true = פעיל, 0/false = לא פעיל
  updated_by: string; // משתמש שעדכן את הכלל
  updated_at: string; // תאריך עדכון
  created_at: string; // תאריך יצירה
}


