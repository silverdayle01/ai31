import React, { useState, useRef, useEffect } from "react";
import { db } from "../firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  Info,
  ChevronDown,
  ChevronUp,
  FileText,
  Maximize2,
  Minimize2,
  LayoutGrid,
  ShieldAlert,
  Download,
  Layers,
  Sparkles,
  Loader2,
  Calendar,
  Clock,
  Printer,
  CheckCircle2,
  Building2,
  Plus,
  Minus,
  Eye,
  FileCode,
  Database,
} from "lucide-react";
import { ALL_NUTRIENTS } from "../constants/nutrients";
import {
  NUTRITION_LABELING_REQUIREMENTS,
  LabelRequirement,
} from "../constants/labelingRequirements";
import {
  RecipeIngredient,
  EntityDetail,
  CustomServing,
  SubIngredient,
} from "../types";
import { renderSvgLabelFromProps } from "../utils/svgLabelGenerator";
import {
  PackagingAiService,
  ShelfLifeRecommendation,
} from "../services/ai/packaging-service";
import { formatAdditiveName } from "../utils/recipe-utils";

interface PrinterPreset {
  id: string;
  name: string;
  width: string;
  height: string;
  dpi: number;
}

const PRINTER_PRESETS: PrinterPreset[] = [
  {
    id: "zebra-large",
    name: "Zebra / תקני (100x150mm)",
    width: "100mm",
    height: "150mm",
    dpi: 203,
  },
  {
    id: "zebra-medium",
    name: "Zebra / בינוני (50x100mm)",
    width: "50mm",
    height: "100mm",
    dpi: 203,
  },
  {
    id: "brother-dk",
    name: "Brother DK (29x90mm)",
    width: "29mm",
    height: "90mm",
    dpi: 300,
  },
  {
    id: "dymo-large",
    name: "Dymo Large (54x101mm)",
    width: "54.5mm",
    height: "101mm",
    dpi: 300,
  },
  {
    id: "custom",
    name: "הגדרה ידנית",
    width: "100mm",
    height: "150mm",
    dpi: 300,
  },
];

interface NutritionLabelProps {
  servingSizes: CustomServing[];
  onRemoveServing: (id: string) => void;
  selectedNutrients: Set<string>;
  getLabelValue: (req: LabelRequirement, weight: number) => string | null;
  onSaveVersion?: (title: string) => Promise<void>;
  labelVersions?: any[];
  onLoadVersion?: (version: any) => void;
  isArabicEnabledProp?: boolean;
  ingredients?: RecipeIngredient[];
  totalWeight?: number;
  isPrintIngredientsEnabled?: boolean;
  setIsPrintIngredientsEnabled?: (enabled: boolean) => void;
  isPrintLabelEnabled?: boolean;
  setIsPrintLabelEnabled?: (enabled: boolean) => void;
  isPrintFopEnabled?: boolean;
  setIsPrintFopEnabled?: (enabled: boolean) => void;
  isPrintAllergensEnabled?: boolean;
  setIsPrintAllergensEnabled?: (enabled: boolean) => void;
  isPrintDeclarationsEnabled?: boolean;
  setIsPrintDeclarationsEnabled?: (enabled: boolean) => void;
  isPrintExpirationEnabled?: boolean;
  setIsPrintExpirationEnabled?: (enabled: boolean) => void;
  isDateOmitedWithImprintText?: boolean;
  setIsDateOmitedWithImprintText?: (enabled: boolean) => void;
  isPrintKosherEnabled?: boolean;
  setIsPrintKosherEnabled?: (enabled: boolean) => void;
  isPrintEntitiesEnabled?: boolean;
  setIsPrintEntitiesEnabled?: (enabled: boolean) => void;
  isPrintPreparationInstructionsEnabled?: boolean;
  setIsPrintPreparationInstructionsEnabled?: (enabled: boolean) => void;
  allergenUsage?: Record<
    string,
    { contains: Set<string>; mayContain: Set<string> }
  >;
  containsAllergens?: string[];
  mayContainAllergens?: string[];
  allergens?: any[];
  kosherCertifications?: string[];
  kosherType?: "parve" | "dairy" | "meat" | null;
  selectedDeclarations?: string[];
  declarations?: any[];
  isIngredientInProductName?: (name: string, currentName?: string) => boolean;
  showServingOnLabel?: boolean;
  isLiquid?: boolean;
  onShowCalculationDetails?: (label: string, weight: number) => void;
  recipeName?: string;
  arabicName?: string;
  netWeight?: number;
  recipeDescription?: string;
  entities?: EntityDetail[];
  useByDays?: number;
  bestBeforeDays?: number;
  shelfLifeAfterOpeningDays?: number;
  productionDate?: string;
  onShelfLifeChange?: (data: {
    useByDays?: number;
    bestBeforeDays?: number;
    shelfLifeAfterOpeningDays?: number;
  }) => void;
  onDeclarationsChange?: (declarations: string[]) => void;
  onArabicEnabledChange?: (enabled: boolean) => void;
  shelfLifeAiRecommendation?: ShelfLifeRecommendation | null;
  calorieCalculationMethod?: "standard" | "formulated";
  setCalorieCalculationMethod?: (method: "standard" | "formulated") => void;
  energyValues?: { standard: number; formulated: number };
  aiError?: string | null;
  setAiError?: (error: string | null) => void;
}

const SUB_ALLERGENS_MAP_HE: Record<string, string> = {
  "1_wheat": "חיטה (גלוטן)",
  "1_spelt": "כוסמין (גלוטן)",
  "1_kamut": "קמוט (גלוטן)",
  "1_rye": "שיפון (גלוטן)",
  "1_barley": "שעורה (גלוטן)",
  "1_oats": "שיבולת שועל (גלוטן)",
  "8_almond": "שקד",
  "8_hazelnut": "אגוז לוז",
  "8_walnut": "אגוז מלך",
  "8_cashew": "אגוז קשיו",
  "8_pecan": "אגוז פקאן",
  "8_brazil": "אגוז ברזיל",
  "8_pistachio": "פיסטוק",
  "8_macadamia": "אגוז מקדמיה",
};

const SUB_ALLERGENS_MAP_AR: Record<string, string> = {
  "1_wheat": "القمح (الغلوتين)",
  "1_spelt": "الحنطة (الغلوتين)",
  "1_kamut": "القمح الكاموت (الغلوتين)",
  "1_rye": "الجاودار (الغلوتين)",
  "1_barley": "الشعير (الغلوتين)",
  "1_oats": "الشوفان (الغلوتين)",
  "8_almond": "اللوز",
  "8_hazelnut": "البندق",
  "8_walnut": "عين الجمل (الجوز)",
  "8_cashew": "الكاجو",
  "8_pecan": "البقان",
  "8_brazil": "الجوز البرازيلي",
  "8_pistachio": "الفستق",
  "8_macadamia": "الماكاديميا",
};

const resolveLabelAllergenIds = (
  ids: string[],
  recipeName?: string,
): string[] => {
  if (!ids || ids.length === 0) return [];
  const resolved = new Set<string>();
  const nameToSearch = (recipeName || "").toLowerCase();

  ids.forEach((id) => {
    if (id === "1") {
      let added = false;
      if (nameToSearch.includes("חיטה")) {
        resolved.add("1_wheat");
        added = true;
      }
      if (nameToSearch.includes("כוסמין")) {
        resolved.add("1_spelt");
        added = true;
      }
      if (nameToSearch.includes("קמוט")) {
        resolved.add("1_kamut");
        added = true;
      }
      if (nameToSearch.includes("שיפון")) {
        resolved.add("1_rye");
        added = true;
      }
      if (nameToSearch.includes("שעורה")) {
        resolved.add("1_barley");
        added = true;
      }
      if (
        nameToSearch.includes("שיבולת שועל") ||
        nameToSearch.includes("שבולת שועל")
      ) {
        resolved.add("1_oats");
        added = true;
      }
      if (!added) resolved.add("1_wheat");
    } else if (id === "8") {
      let added = false;
      if (nameToSearch.includes("שקד")) {
        resolved.add("8_almond");
        added = true;
      }
      if (nameToSearch.includes("לוז")) {
        resolved.add("8_hazelnut");
        added = true;
      }
      if (nameToSearch.includes("מלך")) {
        resolved.add("8_walnut");
        added = true;
      }
      if (nameToSearch.includes("קשיו")) {
        resolved.add("8_cashew");
        added = true;
      }
      if (nameToSearch.includes("פקאן")) {
        resolved.add("8_pecan");
        added = true;
      }
      if (nameToSearch.includes("ברזיל")) {
        resolved.add("8_brazil");
        added = true;
      }
      if (nameToSearch.includes("פיסטוק")) {
        resolved.add("8_pistachio");
        added = true;
      }
      if (nameToSearch.includes("מקדמיה")) {
        resolved.add("8_macadamia");
        added = true;
      }
      if (!added) resolved.add("8_almond");
    } else {
      resolved.add(id);
    }
  });
  return Array.from(resolved);
};

const getAllergenDisplayNameHe = (id: string, allergensList: any[]): string => {
  if (SUB_ALLERGENS_MAP_HE[id]) return SUB_ALLERGENS_MAP_HE[id];
  const allergen = allergensList.find((a) => String(a.id) === String(id));
  return allergen?.name_he || id;
};

const getAllergenDisplayNameAr = (id: string, allergensList: any[]): string => {
  if (SUB_ALLERGENS_MAP_AR[id]) return SUB_ALLERGENS_MAP_AR[id];
  const allergen = allergensList.find((a) => String(a.id) === String(id));
  return allergen?.name_ar || allergen?.name_he || id;
};

export const NutritionLabel: React.FC<NutritionLabelProps> = ({
  servingSizes,
  onRemoveServing,
  selectedNutrients,
  getLabelValue,
  onSaveVersion,
  labelVersions = [],
  onLoadVersion,
  isArabicEnabledProp = false,
  ingredients = [],
  totalWeight = 0,
  netWeight,
  isPrintIngredientsEnabled = true,
  setIsPrintIngredientsEnabled,
  isPrintLabelEnabled = true,
  setIsPrintLabelEnabled,
  isPrintFopEnabled = true,
  setIsPrintFopEnabled,
  isPrintAllergensEnabled = true,
  setIsPrintAllergensEnabled,
  isPrintDeclarationsEnabled = true,
  setIsPrintDeclarationsEnabled,
  allergenUsage = {},
  containsAllergens = [],
  mayContainAllergens = [],
  allergens = [],
  selectedDeclarations = [],
  declarations = [],
  isIngredientInProductName = (_name: string, _currentName?: string) => false,
  showServingOnLabel = false,
  isLiquid = false,
  onShowCalculationDetails,
  recipeName = "",
  arabicName = "",
  recipeDescription = "",
  entities = [],
  useByDays,
  bestBeforeDays,
  shelfLifeAfterOpeningDays,
  productionDate = new Date().toISOString().split("T")[0],
  onShelfLifeChange,
  onDeclarationsChange,
  onArabicEnabledChange,
  shelfLifeAiRecommendation = null,
  isShelfLifeFromAi = false,
  isPrintExpirationEnabled = true,
  setIsPrintExpirationEnabled,
  isDateOmitedWithImprintText = false,
  setIsDateOmitedWithImprintText,
  isPrintKosherEnabled = true,
  setIsPrintKosherEnabled,
  isPrintEntitiesEnabled = true,
  setIsPrintEntitiesEnabled,
  isPrintPreparationInstructionsEnabled = true,
  setIsPrintPreparationInstructionsEnabled,
  kosherCertifications = [],
  kosherType = null,
  calorieCalculationMethod = "standard",
  setCalorieCalculationMethod,
  energyValues = { standard: 0, formulated: 0 },
  aiError,
  setAiError,
}) => {
  const [isInternalExpanded, setIsInternalExpanded] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [isGuideZoomed, setIsGuideZoomed] = useState(false);
  const [isArabicEnabled, setIsArabicEnabled] = useState(isArabicEnabledProp);
  const [showPackagingRules, setShowPackagingRules] = useState(false);
  const [viewMode, setViewMode] = useState<"html" | "svg">("html");
  const [showJsonViewer, setShowJsonViewer] = useState(false);
  const [jsonCopySuccess, setJsonCopySuccess] = useState(false);
  const baseWidth = 600;

  const [fopSugarOverride, setFopSugarOverride] = useState<boolean | null>(
    null,
  );
  const [fopSodiumOverride, setFopSodiumOverride] = useState<boolean | null>(
    null,
  );
  const [fopSatFatOverride, setFopSatFatOverride] = useState<boolean | null>(
    null,
  );
  const [fopGreenSelected, setFopGreenSelected] = useState<boolean>(false);

  const formatSubIngredientsHtml = (
    subs: SubIngredient[],
    allergenUsageLocal: any = allergenUsage,
    isIngInProdNameLocal?: (name: string, currentName?: string) => boolean,
    containsAllergensLocal: string[] = containsAllergens,
    parentIngredientName?: string,
  ): string => {
    const isIngInProductNameFn =
      isIngInProdNameLocal || isIngredientInProductName;
    if (!subs || subs.length === 0) return "";

    // Step 1: Filter to only those where showOnLabel !== false
    const validSubs = subs.filter((s) => s.showOnLabel !== false);
    if (validSubs.length === 0) return "";

    // Step 2: Separate additives and normal sub-ingredients
    const subAdditiveGroups: Record<string, SubIngredient[]> = {};
    const normalSubItems: {
      text: string;
      isAllergen: boolean;
      weight: number;
    }[] = [];

    validSubs.forEach((s) => {
      const isAdditive = s.isAdditive || !!s.eNumber;
      if (isAdditive) {
        const role = s.technologicalRole || "תוסף מזון";
        if (!subAdditiveGroups[role]) {
          subAdditiveGroups[role] = [];
        }
        subAdditiveGroups[role].push(s);
      } else {
        const isAllergen =
          containsAllergensLocal.includes(s.foodId || "") ||
          containsAllergensLocal.includes(s.nameHe) ||
          (allergenUsageLocal &&
            Object.values(allergenUsageLocal).some((usage: any) =>
              usage.contains?.has(s.nameHe),
            ));

        // QUID calculation: use s.percentage if available, else s.weightPer100g
        const qidPct =
          s.percentage !== undefined
            ? s.percentage
            : s.weightPer100g !== undefined
              ? Math.round(s.weightPer100g)
              : 0;
        const needsQid =
          s.showQidOnLabel !== undefined
            ? s.showQidOnLabel
            : s.QUIDString
              ? true
              : isIngInProductNameFn
                ? isIngInProductNameFn(s.nameHe, parentIngredientName)
                : false;

        let qidValue = "";
        if (needsQid) {
          if (s.percentage !== undefined && s.percentage !== null) {
            qidValue = ` (${s.percentage}%)`;
          } else if (s.QUIDString) {
            qidValue = ` (${s.QUIDString})`;
          } else if (qidPct > 0) {
            qidValue = ` (${qidPct}%)`;
          }
        }

        // Handle recursive sub-ingredients if any
        let nestedSubText = "";
        if (s.subIngredients && s.subIngredients.length > 0) {
          nestedSubText = ` (${formatSubIngredientsHtml(s.subIngredients, allergenUsageLocal, isIngInProductNameFn, containsAllergensLocal, s.nameHe)})`;
        }

        const allergenWrappedText = isAllergen
          ? `<b style="font-weight:905">${s.nameHe}</b>`
          : s.nameHe;

        normalSubItems.push({
          text: `${allergenWrappedText}${qidValue}${nestedSubText}`,
          isAllergen,
          weight: s.weight || s.weightPer100g || 0,
        });
      }
    });

    // Step 3: Add grouped additives
    const processedSubGroups: {
      text: string;
      weight: number;
      isAllergen: boolean;
    }[] = [...normalSubItems];

    Object.entries(subAdditiveGroups).forEach(([role, group], idx) => {
      const names = group
        .map((s) => {
          const fullFormatted = formatAdditiveName(s.nameHe, s.eNumber);
          const cleanAllergens = containsAllergensLocal;
          const sAllergen =
            cleanAllergens.includes(s.foodId || "") ||
            cleanAllergens.includes(s.nameHe) ||
            (allergenUsageLocal &&
              Object.values(allergenUsageLocal).some((usage: any) =>
                usage.contains?.has(s.nameHe),
              ));
          return sAllergen
            ? `<b style="font-weight:905">${fullFormatted}</b>`
            : fullFormatted;
        })
        .join(", ");

      const isAnyAllergen = group.some(
        (s) =>
          containsAllergensLocal.includes(s.foodId || "") ||
          containsAllergensLocal.includes(s.nameHe) ||
          (allergenUsageLocal &&
            Object.values(allergenUsageLocal).some((usage: any) =>
              usage.contains?.has(s.nameHe),
            )),
      );
      const combinedWeight = group.reduce(
        (sum, s) => sum + (s.weight || s.weightPer100g || 0),
        0,
      );

      processedSubGroups.push({
        text: `${role} (${names})`,
        isAllergen: isAnyAllergen,
        weight: combinedWeight,
      });
    });

    // Step 4: Sort by weight descending
    const sortedSubItems = processedSubGroups.sort(
      (a, b) => b.weight - a.weight,
    );

    // Return as a comma-separated string
    return sortedSubItems.map((item) => item.text).join(", ");
  };

  const formatSubIngredientsPlain = (
    subs: SubIngredient[],
    allergenUsageLocal: any = allergenUsage,
    isIngInProdNameLocal?: (name: string, currentName?: string) => boolean,
    containsAllergensLocal: string[] = containsAllergens,
    parentIngredientName?: string,
  ): string => {
    const isIngInProductNameFn =
      isIngInProdNameLocal || isIngredientInProductName;
    if (!subs || subs.length === 0) return "";

    // Step 1: Filter to only those where showOnLabel !== false
    const validSubs = subs.filter((s) => s.showOnLabel !== false);
    if (validSubs.length === 0) return "";

    // Step 2: Separate additives and normal sub-ingredients
    const subAdditiveGroups: Record<string, SubIngredient[]> = {};
    const normalSubItems: {
      text: string;
      isAllergen: boolean;
      weight: number;
    }[] = [];

    validSubs.forEach((s) => {
      const isAdditive = s.isAdditive || !!s.eNumber;
      if (isAdditive) {
        const role = s.technologicalRole || "תוסף מזון";
        if (!subAdditiveGroups[role]) {
          subAdditiveGroups[role] = [];
        }
        subAdditiveGroups[role].push(s);
      } else {
        const isAllergen =
          containsAllergensLocal.includes(s.foodId || "") ||
          containsAllergensLocal.includes(s.nameHe) ||
          (allergenUsageLocal &&
            Object.values(allergenUsageLocal).some((usage: any) =>
              usage.contains?.has(s.nameHe),
            ));

        // QUID calculation
        const qidPct =
          s.percentage !== undefined
            ? s.percentage
            : s.weightPer100g !== undefined
              ? Math.round(s.weightPer100g)
              : 0;
        const needsQid =
          s.showQidOnLabel !== undefined
            ? s.showQidOnLabel
            : s.QUIDString
              ? true
              : isIngInProductNameFn
                ? isIngInProductNameFn(s.nameHe, parentIngredientName)
                : false;

        let qidValue = "";
        if (needsQid) {
          if (s.percentage !== undefined && s.percentage !== null) {
            qidValue = ` (${s.percentage}%)`;
          } else if (s.QUIDString) {
            qidValue = ` (${s.QUIDString})`;
          } else if (qidPct > 0) {
            qidValue = ` (${qidPct}%)`;
          }
        }

        // Handle recursive sub-ingredients if any
        let nestedSubText = "";
        if (s.subIngredients && s.subIngredients.length > 0) {
          nestedSubText = ` (${formatSubIngredientsPlain(s.subIngredients, allergenUsageLocal, isIngInProductNameFn, containsAllergensLocal, s.nameHe)})`;
        }

        normalSubItems.push({
          text: `${s.nameHe}${qidValue}${nestedSubText}`,
          isAllergen,
          weight: s.weight || s.weightPer100g || 0,
        });
      }
    });

    // Step 3: Add grouped additives
    const processedSubGroups: {
      text: string;
      weight: number;
      isAllergen: boolean;
    }[] = [...normalSubItems];

    Object.entries(subAdditiveGroups).forEach(([role, group], idx) => {
      const names = group
        .map((s) => formatAdditiveName(s.nameHe, s.eNumber))
        .join(", ");

      const isAnyAllergen = group.some(
        (s) =>
          containsAllergensLocal.includes(s.foodId || "") ||
          containsAllergensLocal.includes(s.nameHe) ||
          (allergenUsageLocal &&
            Object.values(allergenUsageLocal).some((usage: any) =>
              usage.contains?.has(s.nameHe),
            )),
      );
      const combinedWeight = group.reduce(
        (sum, s) => sum + (s.weight || s.weightPer100g || 0),
        0,
      );

      processedSubGroups.push({
        text: `${role} (${names})`,
        isAllergen: isAnyAllergen,
        weight: combinedWeight,
      });
    });

    // Step 4: Sort by weight descending
    const sortedSubItems = processedSubGroups.sort(
      (a, b) => b.weight - a.weight,
    );

    // Return as a comma-separated string
    return sortedSubItems.map((item) => item.text).join(", ");
  };

  const [fopSugarScale, setFopSugarScale] = useState<number>(1.0);
  const [fopSatFatScale, setFopSatFatScale] = useState<number>(1.0);
  const [fopSodiumScale, setFopSodiumScale] = useState<number>(1.0);
  const [fopGreenScale, setFopGreenScale] = useState<number>(1.0);

  // Dynamic scaling SVG helpers for download
  const getSugarSvgWithScale = (scale: number) => {
    const size = Math.round(150 * scale);
    return sugarSvgContent
      .replace(/width="[0-9%pxtem]+"|width='[0-9%pxtem]+/g, `width="${size}"`)
      .replace(
        /height="[0-9%pxtem]+"|height='[0-9%pxtem]+/g,
        `height="${size}"`,
      );
  };

  const getSatFatSvgWithScale = (scale: number) => {
    const size = Math.round(150 * scale);
    return (
      `<?xml version="1.0" encoding="utf-8"?>
` +
      satFatSvgContent
        .replace(/width="[0-9%pxtem]+"|width='[0-9%pxtem]+/g, `width="${size}"`)
        .replace(
          /height="[0-9%pxtem]+"|height='[0-9%pxtem]+/g,
          `height="${size}"`,
        )
    );
  };

  const getSodiumSvgWithScale = (scale: number) => {
    const size = Math.round(150 * scale);
    return `<?xml version="1.0" encoding="utf-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100" style="direction: rtl;">
  <circle cx="50" cy="50" r="46" fill="#e1251b" />
  <circle cx="50" cy="50" r="28" fill="#ffffff" />
  <path id="sodium-path-top" d="M 12 50 A 38 38 0 0 1 88 50" fill="none" />
  <path id="sodium-path-bottom" d="M 88 50 A 38 38 0 0 1 12 50" fill="none" />
  <text fill="#ffffff" fontSize="13" fontWeight="900" fontFamily="system-ui, -apple-system, Arial, sans-serif" letterSpacing="0.5">
    <textPath href="#sodium-path-top" startOffset="50%" textAnchor="middle">נתרן</textPath>
  </text>
  <text fill="#ffffff" fontSize="10.5" fontWeight="900" fontFamily="system-ui, -apple-system, Arial, sans-serif" letterSpacing="0.2">
    <textPath href="#sodium-path-bottom" startOffset="50%" textAnchor="middle">בכמות גבוהה</textPath>
  </text>
  <path d="M 42,42 L 46,42 Q 50,38 54,42 L 58,42 L 61,64 Q 61,67 58,67 L 42,67 Q 39,67 39,64 Z" fill="none" stroke="#e1251b" strokeWidth="2.5" />
  <path d="M 44,42 C 44,38 56,38 56,42 Z" fill="#e1251b" />
  <circle cx="47" cy="40" r="1.2" fill="#ffffff" />
  <circle cx="50" cy="39" r="1.2" fill="#ffffff" />
  <circle cx="53" cy="40" r="1.2" fill="#ffffff" />
  <line x1="45" y1="46" x2="45" y2="63" stroke="#e1251b" strokeWidth="2" strokeLinecap="round" />
  <line x1="50" y1="46" x2="50" y2="63" stroke="#e1251b" strokeWidth="2" strokeLinecap="round" />
  <line x1="55" y1="46" x2="55" y2="63" stroke="#e1251b" strokeWidth="2" strokeLinecap="round" />
</svg>`;
  };

  const getGreenSvgWithScale = (scale: number) => {
    const size = Math.round(150 * scale);
    if (greenSvgContent) {
      return greenSvgContent
        .replace(/width="[0-9%pxtem]+"|width='[0-9%pxtem]+/g, `width="${size}"`)
        .replace(
          /height="[0-9%pxtem]+"|height='[0-9%pxtem]+/g,
          `height="${size}"`,
        );
    }
    return `<?xml version="1.0" encoding="utf-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100" style="direction: rtl;">
  <circle cx="50" cy="50" r="46" fill="#008a45" />
  <circle cx="50" cy="50" r="28" fill="#ffffff" />
  <path id="green-path-top" d="M 12 50 A 38 38 0 0 1 88 50" fill="none" />
  <path id="green-path-bottom" d="M 88 50 A 38 38 0 0 1 12 50" fill="none" />
  <text fill="#ffffff" fontSize="13" fontWeight="900" fontFamily="system-ui, -apple-system, Arial, sans-serif" letterSpacing="0.5">
    <textPath href="#green-path-top" startOffset="50%" textAnchor="middle">בחר ירוק</textPath>
  </text>
  <text fill="#ffffff" fontSize="11" fontWeight="900" fontFamily="system-ui, -apple-system, Arial, sans-serif" letterSpacing="0.2">
    <textPath href="#green-path-bottom" startOffset="50%" textAnchor="middle">הבחירה הבריאה</textPath>
  </text>
  <path d="M 35 52 L 45 62 L 65 38" stroke="#008a45" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
</svg>`;
  };

  const downloadSvgFile = (svgContent: string, fileName: string) => {
    const blob = new Blob([svgContent], {
      type: "image/svg+xml;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Default SVG representation for Israel's "high sugar" stamp
  const DEFAULT_SUGAR_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="148" height="148" viewBox="0 0 148 148" version="1.1">
  <title>מדבקת סוכר - SVG cropped</title>
  <rect width="100%" height="100%" fill="#ffffff"/>
  <path d="M 71.00 8.00 L 70.00 9.00 L 62.00 9.00 L 61.00 10.00 L 57.00 10.00 L 56.00 11.00 L 54.00 11.00 L 53.00 12.00 L 48.00 13.00 L 40.00 17.00 L 38.00 19.00 L 34.00 21.00 L 24.00 30.00 L 24.00 31.00 L 20.00 35.00 L 20.00 36.00 L 16.00 41.00 L 13.00 47.00 L 13.00 49.00 L 12.00 50.00 L 12.00 52.00 L 10.00 56.00 L 10.00 59.00 L 9.00 60.00 L 9.00 64.00 L 8.00 65.00 L 8.00 82.00 L 9.00 83.00 L 9.00 87.00 L 10.00 88.00 L 10.00 91.00 L 11.00 92.00 L 11.00 94.00 L 12.00 95.00 L 13.00 100.00 L 16.00 106.00 L 18.00 108.00 L 20.00 112.00 L 24.00 116.00 L 24.00 117.00 L 29.00 122.00 L 30.00 122.00 L 34.00 126.00 L 35.00 126.00 L 40.00 130.00 L 48.00 134.00 L 50.00 134.00 L 51.00 135.00 L 53.00 135.00 L 57.00 137.00 L 61.00 137.00 L 62.00 138.00 L 70.00 138.00 L 71.00 139.00 L 76.00 139.00 L 77.00 138.00 L 85.00 138.00 L 86.00 137.00 L 89.00 137.00 L 90.00 136.00 L 93.00 136.00 L 94.00 135.00 L 99.00 134.00 L 107.00 130.00 L 109.00 128.00 L 113.00 126.00 L 119.00 120.00 L 121.00 119.00 L 121.00 118.00 L 129.00 109.00 L 135.00 97.00 L 135.00 95.00 L 137.00 91.00 L 137.00 88.00 L 138.00 87.00 L 138.00 82.00 L 139.00 81.00 L 139.00 66.00 L 138.00 65.00 L 138.00 60.00 L 137.00 59.00 L 137.00 56.00 L 136.00 55.00 L 135.00 50.00 L 129.00 38.00 L 121.00 29.00 L 121.00 28.00 L 119.00 27.00 L 113.00 21.00 L 112.00 21.00 L 107.00 17.00 L 99.00 13.00 L 97.00 13.00 L 93.00 11.00 L 90.00 11.00 L 89.00 10.00 L 86.00 10.00 L 85.00 9.00 L 77.00 9.00 L 76.00 8.00 Z
M 73.00 119.00 L 74.00 118.00 L 77.00 118.00 L 78.00 117.00 L 86.00 117.00 L 89.00 120.00 L 89.00 124.00 L 90.00 125.00 L 90.00 131.00 L 89.00 132.00 L 87.00 132.00 L 85.00 130.00 L 85.00 125.00 L 84.00 124.00 L 84.00 121.00 L 81.00 121.00 L 81.00 126.00 L 82.00 127.00 L 82.00 130.00 L 79.00 134.00 L 76.00 134.00 L 75.00 133.00 L 75.00 131.00 L 77.00 130.00 L 77.00 127.00 L 76.00 126.00 L 76.00 122.00 L 75.00 122.00 L 73.00 120.00 Z
M 59.00 116.00 L 63.00 116.00 L 67.00 120.00 L 67.00 123.00 L 66.00 124.00 L 65.00 131.00 L 63.00 133.00 L 62.00 133.00 L 60.00 131.00 L 61.00 126.00 L 59.00 130.00 L 57.00 132.00 L 55.00 130.00 L 55.00 127.00 L 56.00 125.00 L 59.00 123.00 L 62.00 123.00 L 62.00 121.00 L 58.00 119.00 L 58.00 117.00 Z
M 90.00 114.00 L 91.00 114.00 L 93.00 116.00 L 95.00 120.00 L 95.00 122.00 L 97.00 125.00 L 97.00 128.00 L 95.00 130.00 L 93.00 129.00 L 91.00 125.00 L 91.00 123.00 L 89.00 120.00 L 89.00 118.00 L 88.00 117.00 L 88.00 116.00 Z
M 47.00 111.00 L 50.00 111.00 L 52.00 112.00 L 56.00 116.00 L 56.00 120.00 L 53.00 125.00 L 53.00 127.00 L 54.00 128.00 L 52.00 130.00 L 40.00 124.00 L 40.00 123.00 L 42.00 121.00 L 49.00 124.00 L 49.00 122.00 L 51.00 119.00 L 51.00 117.00 L 49.00 115.00 L 47.00 115.00 L 46.00 114.00 L 46.00 112.00 Z
M 104.00 107.00 L 106.00 108.00 L 111.00 114.00 L 112.00 116.00 L 112.00 119.00 L 108.00 123.00 L 106.00 123.00 L 105.00 122.00 L 105.00 120.00 L 107.00 119.00 L 107.00 117.00 L 106.00 115.00 L 103.00 112.00 L 102.00 112.00 L 102.00 114.00 L 103.00 115.00 L 103.00 118.00 L 105.00 122.00 L 105.00 125.00 L 102.00 127.00 L 100.00 125.00 L 99.00 118.00 L 97.00 118.00 L 95.00 117.00 L 93.00 115.00 L 93.00 114.00 L 95.00 112.00 L 98.00 113.00 L 98.00 111.00 L 102.00 107.00 Z
M 47.00 109.00 L 47.00 111.00 L 40.00 119.00 L 40.00 120.00 L 38.00 122.00 L 37.00 122.00 L 35.00 120.00 L 35.00 118.00 L 44.00 107.00 Z
M 32.00 102.00 L 33.00 103.00 L 33.00 106.00 L 31.00 107.00 L 27.00 111.00 L 26.00 111.00 L 24.00 109.00 L 24.00 107.00 L 26.00 106.00 L 30.00 102.00 Z
M 111.00 99.00 L 115.00 99.00 L 117.00 100.00 L 121.00 104.00 L 121.00 106.00 L 122.00 107.00 L 121.00 108.00 L 121.00 111.00 L 117.00 115.00 L 115.00 115.00 L 114.00 114.00 L 114.00 113.00 L 117.00 100.00 Z" fill="#EF3124" fill-rule="evenodd"/>
</svg>`;

  const [sugarSvgContent, setSugarSvgContent] =
    useState<string>(DEFAULT_SUGAR_SVG);
  const [sugarDownloadUrl, setSugarDownloadUrl] =
    useState<string>("/sugar_high.svg");

  // Default SVG representation for Israel's "high saturated fat" stamp (Ministry of Health standard)
  const DEFAULT_SAT_FAT_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="150" height="150" viewBox="0 0 100 100" style="direction: rtl;">
  <circle cx="50" cy="50" r="46" fill="#EF3124" />
  <circle cx="50" cy="50" r="28" fill="#ffffff" />
  <path id="fat-path-top" d="M 12 50 A 38 38 0 0 1 88 50" fill="none" />
  <path id="fat-path-bottom" d="M 88 50 A 38 38 0 0 1 12 50" fill="none" />
  <text fill="#ffffff" fontSize="11" fontWeight="950" fontFamily="system-ui, -apple-system, Arial, sans-serif" letterSpacing="0.2">
    <textPath href="#fat-path-top" startOffset="50%" textAnchor="middle">שומן רווי</textPath>
  </text>
  <text fill="#ffffff" fontSize="10.5" fontWeight="950" fontFamily="system-ui, -apple-system, Arial, sans-serif" letterSpacing="0.2">
    <textPath href="#fat-path-bottom" startOffset="50%" textAnchor="middle">בכמות גבוהה</textPath>
  </text>
  
  <!-- Base Saucer -->
  <path d="M 31 62.5 L 69 62.5 C 71 62.5 71 65 69 65 L 31 65 C 29 65 29 62.5 31 62.5 Z" fill="none" stroke="#EF3124" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  
  <!-- Container Body -->
  <path d="M 37.5 56.5 L 62.5 56.5 L 60.5 62.5 L 39.5 62.5 Z" fill="none" stroke="#EF3124" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  
  <!-- Tub Rim -->
  <rect x="35" y="47.5" width="30" height="9" rx="2.5" fill="none" stroke="#EF3124" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  
  <!-- Knife slicing in -->
  <path d="M 40.5 51.5 L 81 39 C 82.5 38.5 83 40.5 81.5 41.5 L 44 53 C 42.5 53.5 40 53 40.5 51.5 Z" fill="#EF3124" stroke="#ffffff" strokeWidth="0.5" strokeLinecap="round" strokeLinejoin="round" />
  
  <!-- Sliced Butter Wave -->
  <path d="M 45 48 C 44 45.5 39.5 46.5 40.5 50" fill="none" stroke="#EF3124" strokeWidth="2.2" strokeLinecap="round" />
</svg>`;

  const [satFatSvgContent, setSatFatSvgContent] =
    useState<string>(DEFAULT_SAT_FAT_SVG);
  const [satFatDownloadUrl, setSatFatDownloadUrl] =
    useState<string>("/sat_fat_high.svg");
  const [greenSvgContent, setGreenSvgContent] = useState<string>("");

  // Fetch the green stamp SVG as raw string on mount
  useEffect(() => {
    fetch("/green_stamp.svg")
      .then((res) => res.text())
      .then((text) => {
        if (text && text.trim().startsWith("<svg")) {
          setGreenSvgContent(text);
          console.log("Loaded green stamp SVG from /green_stamp.svg");
        }
      })
      .catch((err) =>
        console.warn("Failed to load /green_stamp.svg dynamically:", err),
      );
  }, []);

  // Load high sugar sticker asset from Firestore, auto-seeding it if it doesn't exist
  useEffect(() => {
    let isMounted = true;
    const loadSugarHighAsset = async () => {
      try {
        const assetRef = doc(db, "system_assets", "sugar_high");
        const assetSnap = await getDoc(assetRef);
        if (!isMounted) return;
        if (assetSnap.exists()) {
          const fetchedContent = assetSnap.data().content;
          if (
            fetchedContent &&
            fetchedContent.trim().startsWith("<svg") &&
            fetchedContent.includes("M 71.00 8.00")
          ) {
            setSugarSvgContent(fetchedContent);
            console.log(
              "Loaded high sugar sticker SVG successfully from Firestore!",
            );
          } else {
            console.log(
              "Old high sugar sticker format detected. Upgrading/overwriting with the default high-fidelity template...",
            );
            await setDoc(assetRef, {
              id: "sugar_high",
              name: "sugar_high.svg",
              content: DEFAULT_SUGAR_SVG,
              updatedAt: new Date().toISOString(),
            });
            setSugarSvgContent(DEFAULT_SUGAR_SVG);
            console.log(
              "High sugar sticker format upgraded successfully on Firestore.",
            );
          }
        } else {
          console.log(
            "High sugar sticker doc not found in Firestore. Seeding standard Hebrew template...",
          );
          await setDoc(assetRef, {
            id: "sugar_high",
            name: "sugar_high.svg",
            content: DEFAULT_SUGAR_SVG,
            updatedAt: new Date().toISOString(),
          });
          setSugarSvgContent(DEFAULT_SUGAR_SVG);
          console.log("High sugar sticker seeded successfully on Firestore.");
        }
      } catch (err: any) {
        console.warn(
          "Could not retrieve high sugar sticker from Firestore (falling back to offline asset):",
          err,
        );
      }
    };
    loadSugarHighAsset();
    return () => {
      isMounted = false;
    };
  }, []);

  // Load high saturated fat sticker asset from Firestore, auto-seeding it if it doesn't exist
  useEffect(() => {
    let isMounted = true;
    const loadSatFatHighAsset = async () => {
      try {
        const assetRef = doc(db, "system_assets", "sat_fat_high");
        const assetSnap = await getDoc(assetRef);
        if (!isMounted) return;
        if (assetSnap.exists()) {
          const fetchedContent = assetSnap.data().content;
          if (
            fetchedContent &&
            fetchedContent.trim().startsWith("<svg") &&
            fetchedContent.includes("fat-path-top")
          ) {
            setSatFatSvgContent(fetchedContent);
            console.log(
              "Loaded high saturated fat sticker SVG successfully from Firestore!",
            );
          } else {
            console.log(
              "Old high saturated fat sticker format detected. Upgrading/overwriting with the default high-fidelity template...",
            );
            await setDoc(assetRef, {
              id: "sat_fat_high",
              name: "sat_fat_high.svg",
              content: DEFAULT_SAT_FAT_SVG,
              updatedAt: new Date().toISOString(),
            });
            setSatFatSvgContent(DEFAULT_SAT_FAT_SVG);
            console.log(
              "High saturated fat sticker format upgraded successfully on Firestore.",
            );
          }
        } else {
          console.log(
            "High saturated fat sticker doc not found in Firestore. Seeding standard Hebrew template...",
          );
          await setDoc(assetRef, {
            id: "sat_fat_high",
            name: "sat_fat_high.svg",
            content: DEFAULT_SAT_FAT_SVG,
            updatedAt: new Date().toISOString(),
          });
          setSatFatSvgContent(DEFAULT_SAT_FAT_SVG);
          console.log(
            "High saturated fat sticker seeded successfully on Firestore.",
          );
        }
      } catch (err: any) {
        console.warn(
          "Could not retrieve high saturated fat sticker from Firestore (falling back to offline asset):",
          err,
        );
      }
    };
    loadSatFatHighAsset();
    return () => {
      isMounted = false;
    };
  }, []);

  // Update object download URL when content changes
  useEffect(() => {
    if (sugarSvgContent) {
      const blob = new Blob([sugarSvgContent], {
        type: "image/svg+xml;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      setSugarDownloadUrl(url);
      return () => URL.revokeObjectURL(url);
    }
  }, [sugarSvgContent]);

  useEffect(() => {
    if (satFatSvgContent) {
      const blob = new Blob([satFatSvgContent], {
        type: "image/svg+xml;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      setSatFatDownloadUrl(url);
      return () => URL.revokeObjectURL(url);
    }
  }, [satFatSvgContent]);

  const renderSugarStamp = (scale: number = 1) => {
    const size = 148 * scale;
    // Replace width and height attributes in the SVG tag to scale correctly
    const scaledSvg = sugarSvgContent
      .replace(/width="[0-9%pxtem]+"|width='[0-9%pxtem]+'/, `width="${size}"`)
      .replace(
        /height="[0-9%pxtem]+"|height='[0-9%pxtem]+'/,
        `width="${size}"`,
      ); // Wait, keep height equal to width or let it use size

    return (
      <div
        className="inline-block"
        style={{ width: `${size}px`, height: `${size}px` }}
        dangerouslySetInnerHTML={{ __html: scaledSvg }}
      />
    );
  };

  // SVG representation for the stamps
  const renderSatFatStamp = (scale: number = 1) => {
    const size = 150 * scale;
    // Replace width and height attributes in the SVG tag to scale correctly
    const scaledSvg = satFatSvgContent
      .replace(/width="[0-9%pxtem]+"|width='[0-9%pxtem]+'/, `width="${size}"`)
      .replace(
        /height="[0-9%pxtem]+"|height='[0-9%pxtem]+'/,
        `height="${size}"`,
      );

    return (
      <div
        className="inline-block"
        style={{ width: `${size}px`, height: `${size}px` }}
        dangerouslySetInnerHTML={{ __html: scaledSvg }}
      />
    );
  };

  const renderSodiumStamp = (scale: number = 1) => {
    const size = 150 * scale;
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        className="inline-block"
        style={{ direction: "rtl" }}
      >
        <circle cx="50" cy="50" r="46" fill="#e1251b" />
        <circle cx="50" cy="50" r="28" fill="#ffffff" />
        <path
          id="sodium-path-top"
          d="M 12 50 A 38 38 0 0 1 88 50"
          fill="none"
        />
        <path
          id="sodium-path-bottom"
          d="M 88 50 A 38 38 0 0 1 12 50"
          fill="none"
        />
        <text
          fill="#ffffff"
          fontSize="13"
          fontWeight="900"
          fontFamily="system-ui, -apple-system, Arial, sans-serif"
          letterSpacing="0.5"
        >
          <textPath
            href="#sodium-path-top"
            startOffset="50%"
            textAnchor="middle"
          >
            נתרן
          </textPath>
        </text>
        <text
          fill="#ffffff"
          fontSize="10.5"
          fontWeight="900"
          fontFamily="system-ui, -apple-system, Arial, sans-serif"
          letterSpacing="0.2"
        >
          <textPath
            href="#sodium-path-bottom"
            startOffset="50%"
            textAnchor="middle"
          >
            בכמות גבוהה
          </textPath>
        </text>
        <path
          d="M 42,42 L 46,42 Q 50,38 54,42 L 58,42 L 61,64 Q 61,67 58,67 L 42,67 Q 39,67 39,64 Z"
          fill="none"
          stroke="#e1251b"
          strokeWidth="2.5"
        />
        <path d="M 44,42 C 44,38 56,38 56,42 Z" fill="#e1251b" />
        <circle cx="47" cy="40" r="1.2" fill="#ffffff" />
        <circle cx="50" cy="39" r="1.2" fill="#ffffff" />
        <circle cx="53" cy="40" r="1.2" fill="#ffffff" />
        <line
          x1="45"
          y1="46"
          x2="45"
          y2="63"
          stroke="#e1251b"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="50"
          y1="46"
          x2="50"
          y2="63"
          stroke="#e1251b"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="55"
          y1="46"
          x2="55"
          y2="63"
          stroke="#e1251b"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  };

  const renderGreenStamp = (scale: number = 1) => {
    const size = 150 * scale;
    if (greenSvgContent) {
      const scaledSvg = greenSvgContent
        .replace(
          /width="[0-9%pxtem]+"|width='[0-9%pxtem]+'/g,
          `width="${size}"`,
        )
        .replace(
          /height="[0-9%pxtem]+"|height='[0-9%pxtem]+'/g,
          `height="${size}"`,
        );
      return (
        <div
          className="inline-block"
          style={{ width: `${size}px`, height: `${size}px` }}
          dangerouslySetInnerHTML={{ __html: scaledSvg }}
        />
      );
    }
    return (
      <img
        src="/green_stamp.svg"
        alt="הסימון הירוק"
        style={{ width: `${size}px`, height: `${size}px` }}
        className="inline-block"
        referrerPolicy="no-referrer"
      />
    );
  };

  // Systems high status values calculations
  const getNumValForFop = (itemHe: string) => {
    const req = NUTRITION_LABELING_REQUIREMENTS.find(
      (r) => r.item_he === itemHe,
    );
    const val = req ? getLabelValue(req, 100) : "0";
    return parseFloat(val?.replace(/[^\d.]/g, "") || "0") || 0;
  };

  const sugarVal = getNumValForFop("סוכרים");
  const sodiumVal = getNumValForFop("נתרן");
  const satFatVal = getNumValForFop("חומצות שומן רוויות");

  const sysHighSugar = isLiquid ? sugarVal > 5 : sugarVal > 13.5;
  const sysHighSodium = isLiquid ? sodiumVal > 100 : sodiumVal > 400;
  const sysHighSatFat = isLiquid ? satFatVal > 3 : satFatVal > 5;

  const showSugar = fopSugarOverride !== null ? fopSugarOverride : sysHighSugar;
  const showSodium =
    fopSodiumOverride !== null ? fopSodiumOverride : sysHighSodium;
  const showSatFat =
    fopSatFatOverride !== null ? fopSatFatOverride : sysHighSatFat;

  const getFopRegulationsBaseMm = () => {
    const area = ((flatDims.width || 80) * (flatDims.height || 60)) / 100;
    if (area > 320) return 25;
    if (area > 120) return 20;
    if (area > 20) return 15;
    return 11;
  };

  const renderFopStamps = (isForSim: boolean = false, scale: number = 1) => {
    if (!isPrintFopEnabled) return null;

    const showSugar =
      fopSugarOverride !== null ? fopSugarOverride : sysHighSugar;
    const showSodium =
      fopSodiumOverride !== null ? fopSodiumOverride : sysHighSodium;
    const showSatFat =
      fopSatFatOverride !== null ? fopSatFatOverride : sysHighSatFat;
    const showGreen = fopGreenSelected;

    if (!showSugar && !showSodium && !showSatFat && !showGreen) return null;

    const baseMm = getFopRegulationsBaseMm();

    const getStampScale = (userScale: number) => {
      if (isForSim) {
        // Pixel size at actual simulator sizing is (baseMm * userScale * pxPerMm)
        // Since original design diameter size in code is 150px:
        return (baseMm * userScale * pxPerMm) / 150;
      } else {
        // Normal rendering scales stage proportionally
        return (baseMm * userScale * scale * 2.8) / 150;
      }
    };

    return (
      <div
        className="fop-stamps-container flex items-center justify-center gap-4 flex-wrap select-none"
        style={{
          marginTop: `${15 * (isForSim ? 1 : scale)}px`,
          marginBottom: `${15 * (isForSim ? 1 : scale)}px`,
          padding: `${8 * (isForSim ? 1 : scale)}px`,
          backgroundColor: "#ffffff",
          borderRadius: `${12 * (isForSim ? 1 : scale)}px`,
          border: "none",
        }}
        dir="rtl"
      >
        {showSugar && renderSugarStamp(getStampScale(fopSugarScale))}
        {showSatFat && renderSatFatStamp(getStampScale(fopSatFatScale))}
        {showSodium && renderSodiumStamp(getStampScale(fopSodiumScale))}
        {showGreen && renderGreenStamp(getStampScale(fopGreenScale))}
      </div>
    );
  };

  const [packagingType, setPackagingType] = useState<
    "box" | "cylinder" | "flat"
  >("flat");
  const [boxDims, setBoxDims] = useState({ length: 0, height: 0, depth: 0 });
  const [cylinderDims, setCylinderDims] = useState({ diameter: 0, height: 0 });
  const [flatDims, setFlatDims] = useState({ width: 80, height: 60 });

  const [pxPerMm, setPxPerMm] = useState<number>(2.0);
  const [isResizing, setIsResizing] = useState(false);
  const resizeRef = useRef<{
    startX: number;
    startY: number;
    startW: number;
    startH: number;
  } | null>(null);

  const [isAiRecommending, setIsAiRecommending] = useState(false);
  const [fontStandards, setFontStandards] = useState<any[]>([]);
  const [aiExplanation, setAiExplanation] = useState<string | null>(null);
  const packagingAi = useRef(new PackagingAiService());

  useEffect(() => {
    const fetchStandards = async () => {
      try {
        const response = await fetch("/api/font-standards");
        if (response.ok) {
          const data = await response.json();
          setFontStandards(data);
        }
      } catch (err) {
        console.error("Failed to fetch font standards", err);
      }
    };
    fetchStandards();
  }, []);

  const handleAiRecommend = async () => {
    setIsAiRecommending(true);
    setAiExplanation(null);
    try {
      const weight = totalWeight || 0;
      const recommendation = await packagingAi.current.recommendPackaging(
        recipeName || "",
        recipeDescription || "",
        weight,
      );

      if (recommendation) {
        setPackagingType("flat");
        setAiExplanation(recommendation.explanation);

        let w = 0;
        let h = 0;
        if (recommendation.packaging_type === "box") {
          w = recommendation.dimensions.length || 0;
          h = recommendation.dimensions.height || 0;
        } else if (recommendation.packaging_type === "cylinder") {
          w = recommendation.dimensions.diameter || 0;
          h = recommendation.dimensions.height || 0;
        } else {
          w = recommendation.dimensions.width || 0;
          h = recommendation.dimensions.height || 0;
        }
        setFlatDims({ width: w, height: h });
      }
    } catch (error: any) {
      console.error("AI Packaging Recommendation failed:", error);
      const errMsg = error?.message || "";
      const lowercaseMsg = errMsg.toLowerCase();

      let friendlyMsg = "אירעה שגיאה בקבלת המלצות ה-AI.";
      if (
        lowercaseMsg.includes("quota") ||
        lowercaseMsg.includes("exhausted") ||
        lowercaseMsg.includes("limit") ||
        lowercaseMsg.includes("429") ||
        lowercaseMsg.includes("מכסה")
      ) {
        friendlyMsg = "חריגה ממכסת השימוש ב-AI (אריזה). אנא נסה שוב מחר.";
      } else if (
        lowercaseMsg.includes("api key") ||
        lowercaseMsg.includes("key") ||
        lowercaseMsg.includes("missing_api_key") ||
        lowercaseMsg.includes("מפתח")
      ) {
        friendlyMsg =
          "מפתח ה-Gemini API אינו מוגדר כראוי או חסר במערכת. אנא ודאו שטענתם מפתח תקני ב-AI Studio Settings.";
      } else if (errMsg) {
        friendlyMsg = `שגיאת AI: ${errMsg}`;
      }

      setAiError?.(friendlyMsg);
      alert(friendlyMsg);
    } finally {
      setIsAiRecommending(false);
    }
  };

  const startResize = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
    const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;

    setIsResizing(true);
    resizeRef.current = {
      startX: clientX,
      startY: clientY,
      startW: flatDims.width || 80,
      startH: flatDims.height || 60,
    };
  };

  useEffect(() => {
    if (!isResizing) return;

    const handleMouseMove = (e: MouseEvent | TouchEvent) => {
      if (!resizeRef.current) return;
      const clientX =
        "touches" in e ? e.touches[0].clientX : (e as MouseEvent).clientX;
      const clientY =
        "touches" in e ? e.touches[0].clientY : (e as MouseEvent).clientY;

      const deltaX = clientX - resizeRef.current.startX;
      const deltaY = clientY - resizeRef.current.startY;

      const deltaW = deltaX / pxPerMm;
      const deltaH = deltaY / pxPerMm;

      const newWidth = Math.max(
        10,
        Math.min(400, Math.round(resizeRef.current.startW + deltaW)),
      );
      const newHeight = Math.max(
        10,
        Math.min(400, Math.round(resizeRef.current.startH + deltaH)),
      );

      setFlatDims({ width: newWidth, height: newHeight });
    };

    const handleMouseUp = () => {
      setIsResizing(false);
      resizeRef.current = null;
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    window.addEventListener("touchmove", handleMouseMove);
    window.addEventListener("touchend", handleMouseUp);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      window.removeEventListener("touchmove", handleMouseMove);
      window.removeEventListener("touchend", handleMouseUp);
    };
  }, [isResizing, pxPerMm]);

  // Sync prop with local state if prop changes
  React.useEffect(() => {
    setIsArabicEnabled(isArabicEnabledProp);
  }, [isArabicEnabledProp]);

  const printRef = useRef<HTMLDivElement>(null);

  const renderIngredientsList = (
    isForPrint: boolean = false,
    scaleFactor: number = 1,
  ) => {
    if (!isPrintIngredientsEnabled) return null;

    const labelIngredients = ingredients.filter(
      (ing) => ing.showOnLabel !== false,
    );
    if (labelIngredients.length === 0) return null;

    // Process ingredients to group additives while preserving order by weight
    const processedGroups: {
      id: string;
      text: string;
      isAllergen: boolean;
      weight: number;
      isAdditiveGroup: boolean;
      role?: string;
    }[] = [];

    const additiveGroups: Record<string, RecipeIngredient[]> = {};

    labelIngredients.forEach((ing) => {
      if (ing.isAdditive) {
        const role = ing.technologicalRole || "תוסף מזון";
        if (!additiveGroups[role]) {
          additiveGroups[role] = [];
        }
        additiveGroups[role].push(ing);
      } else {
        const isAllergen = Object.values(allergenUsage).some((usage: any) =>
          usage.contains?.has(ing.nameHe),
        );
        const needsQid =
          ing.showQidOnLabel !== undefined
            ? ing.showQidOnLabel
            : isIngredientInProductName(ing.nameHe);
        const qidBase = netWeight && netWeight > 0 ? netWeight : totalWeight;
        const qidPct = Math.round((ing.weight / (qidBase || 1)) * 100);
        const qidValue = needsQid ? ` (${qidPct}%)` : "";

        let subText = "";
        if (ing.subIngredients && ing.subIngredients.length > 0) {
          subText = ` (${formatSubIngredientsPlain(ing.subIngredients, allergenUsage, isIngredientInProductName, containsAllergens, ing.nameHe)})`;
        }

        processedGroups.push({
          id: ing.instanceId,
          text: `${ing.nameHe}${qidValue}${subText}`,
          isAllergen,
          weight: ing.weight,
          isAdditiveGroup: false,
        });
      }
    });

    // Add grouped additives as single entries
    Object.entries(additiveGroups).forEach(([role, group], idx) => {
      const names = group
        .map((ing) => formatAdditiveName(ing.nameHe, ing.eNumber))
        .join(", ");

      const isAnyAllergen = group.some((ing) =>
        Object.values(allergenUsage).some((usage: any) =>
          usage.contains?.has(ing.nameHe),
        ),
      );
      const combinedWeight = group.reduce((sum, ing) => sum + ing.weight, 0);

      processedGroups.push({
        id: `additive-group-${idx}`,
        text: `${role} (${names})`,
        isAllergen: isAnyAllergen,
        weight: combinedWeight,
        isAdditiveGroup: true,
        role,
      });
    });

    // Sort everything together by weight (descending)
    const displayItems = processedGroups.sort((a, b) => b.weight - a.weight);

    return (
      <div
        className="text-right pt-3"
        style={{
          direction: "rtl",
          fontSize: `${12 * scaleFactor}px`,
          borderTop: `${1 * scaleFactor}px solid #e5e7eb`,
          marginTop: `${16 * scaleFactor}px`,
          paddingTop: `${12 * scaleFactor}px`,
          lineHeight: "1.5",
        }}
      >
        <span key="ingredients-label" className="font-bold">
          רכיבים:{" "}
        </span>
        {displayItems.map((item, idx) => (
          <React.Fragment key={`${item.id}-${idx}`}>
            <span className={item.isAllergen ? "font-bold" : ""}>
              {item.text}
            </span>
            {idx < displayItems.length - 1 ? ", " : ""}
          </React.Fragment>
        ))}
      </div>
    );
  };

  const renderPreparationInstructions = (
    isForPrint: boolean = false,
    scaleFactor: number = 1,
  ) => {
    if (
      !isPrintPreparationInstructionsEnabled ||
      !recipeDescription ||
      !recipeDescription.trim()
    )
      return null;

    return (
      <div
        className="text-right pt-3"
        style={{
          direction: "rtl",
          fontSize: `${12 * scaleFactor}px`,
          borderTop: `${1 * scaleFactor}px solid #e5e7eb`,
          marginTop: `${16 * scaleFactor}px`,
          paddingTop: `${12 * scaleFactor}px`,
          lineHeight: "1.5",
        }}
      >
        <span className="font-bold">הוראות שימוש: </span>
        <span>{recipeDescription}</span>
      </div>
    );
  };

  const renderAllergensList = (
    isForPrint: boolean = false,
    scaleFactor: number = 1,
  ) => {
    if (!isPrintAllergensEnabled) return null;

    const cleanContains = resolveLabelAllergenIds(
      containsAllergens,
      recipeName,
    );
    const cleanMayContain = resolveLabelAllergenIds(
      mayContainAllergens,
      recipeName,
    );

    if (cleanContains.length === 0 && cleanMayContain.length === 0) return null;

    const getNames = (ids: string[]) =>
      ids
        .map((id) => {
          return getAllergenDisplayNameHe(id, allergens);
        })
        .join(", ");

    return (
      <div
        className="text-right"
        style={{
          direction: "rtl",
          fontSize: `${12 * scaleFactor}px`,
          borderTop: `${1 * scaleFactor}px solid #e5e7eb`,
          marginTop: `${16 * scaleFactor}px`,
          paddingTop: `${12 * scaleFactor}px`,
          display: "flex",
          flexDirection: "column",
          gap: `${4 * scaleFactor}px`,
        }}
      >
        <p className="font-bold" style={{ fontSize: `${12 * scaleFactor}px` }}>
          מידע על אלרגנים
        </p>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: `${2 * scaleFactor}px`,
          }}
        >
          {cleanContains.length > 0 && (
            <p>
              <span className="font-bold whitespace-nowrap">מכיל:</span>{" "}
              {getNames(cleanContains)}
            </p>
          )}
          {cleanMayContain.length > 0 && (
            <p>
              <span className="font-bold whitespace-nowrap">עלול להכיל:</span>{" "}
              {getNames(cleanMayContain)}
            </p>
          )}
        </div>
      </div>
    );
  };

  const renderShelfLifeLabelBlock = (
    isForPrint: boolean = false,
    scaleFactor: number = 1,
  ) => {
    if (!isPrintExpirationEnabled) return null;

    const prodDate = productionDate ? new Date(productionDate) : new Date();
    const addDays = (date: Date, days: number) => {
      const result = new Date(date);
      result.setDate(result.getDate() + days);
      return result.toLocaleDateString("he-IL");
    };

    const hasUseBy = useByDays && useByDays > 0;
    const hasBestBefore = bestBeforeDays && bestBeforeDays > 0;

    const shelfLifeKeywords = [
      "קירור",
      "הקפאה",
      "יבש",
      "מוצל",
      "פתיחה",
      "תאריך",
      "תוקף",
      "אחסון",
      "טמפרטורה",
      "סגור",
    ];
    let shelfLifeDeclarations = selectedDeclarations
      .map((id) => declarations.find((d) => d.id === id)?.text || id)
      .filter((text) => shelfLifeKeywords.some((kw) => text.includes(kw)));

    if (shelfLifeAfterOpeningDays && shelfLifeAfterOpeningDays > 0) {
      const openingText = `מומלץ לצרוך בתוך ${shelfLifeAfterOpeningDays} ימים מהפתיחה`;
      if (!shelfLifeDeclarations.includes(openingText))
        shelfLifeDeclarations.push(openingText);
    }

    if (shelfLifeAiRecommendation?.recommended_declarations) {
      shelfLifeAiRecommendation.recommended_declarations.forEach((dec) => {
        if (!shelfLifeDeclarations.includes(dec))
          shelfLifeDeclarations.push(dec);
      });
    }

    const uniqueDecs = Array.from(new Set(shelfLifeDeclarations));

    return (
      <div
        className="text-right"
        style={{
          direction: "rtl",
          fontSize: `${12 * scaleFactor}px`,
          borderTop: `${1 * scaleFactor}px solid black`,
          paddingTop: `${8 * scaleFactor}px`,
          marginTop: `${16 * scaleFactor}px`,
        }}
      >
        <div style={{ marginBottom: `${4 * scaleFactor}px` }}>
          <span style={{ fontWeight: "bold" }}>תאריך ייצור: </span>
          <span>
            {isDateOmitedWithImprintText
              ? "התאריך מוטבע על גבי האריזה"
              : prodDate.toLocaleDateString("he-IL")}
          </span>
        </div>
        <div
          style={{
            marginBottom:
              hasUseBy || hasBestBefore || isDateOmitedWithImprintText
                ? `${4 * scaleFactor}px`
                : "0",
          }}
        >
          {isDateOmitedWithImprintText ? (
            hasBestBefore ? (
              <>
                <span style={{ fontWeight: "bold" }}>עדיף להשתמש לפני: </span>
                <span style={{ fontWeight: "bold" }}>
                  התאריך מוטבע על גבי האריזה
                </span>
              </>
            ) : (
              <>
                <span style={{ fontWeight: "bold" }}>לשימוש עד: </span>
                <span style={{ fontWeight: "bold" }}>
                  התאריך מוטבע על גבי האריזה
                </span>
              </>
            )
          ) : hasUseBy ? (
            <>
              <span style={{ fontWeight: "bold" }}>לשימוש עד: </span>
              <span
                style={{
                  fontWeight: "900",
                  textDecorationLine: "underline",
                  textDecorationThickness: `${1.5 * scaleFactor}px`,
                  textDecorationColor: "black",
                }}
              >
                {addDays(prodDate, useByDays)}
              </span>
            </>
          ) : hasBestBefore ? (
            <>
              <span style={{ fontWeight: "bold" }}>עדיף להשתמש לפני: </span>
              <span
                style={{
                  fontWeight: "bold",
                  textDecorationLine: "underline",
                  textDecorationThickness: `${1 * scaleFactor}px`,
                }}
              >
                {addDays(prodDate, bestBeforeDays)}
              </span>
            </>
          ) : (
            <>
              <span style={{ fontWeight: "bold" }}>לשימוש עד: </span>
              <span>____</span>
            </>
          )}
        </div>

        {uniqueDecs.length > 0 && (
          <div style={{ marginTop: `${6 * scaleFactor}px` }}>
            <div
              style={{
                fontWeight: "bold",
                marginBottom: `${2 * scaleFactor}px`,
              }}
            >
              תנאי אחסון והצהרות חיי מדף:
            </div>
            <div style={{ lineHeight: "1.3" }}>{uniqueDecs.join(", ")}</div>
          </div>
        )}
      </div>
    );
  };

  const renderCategorizedDeclarations = (
    isForPrint: boolean = false,
    scaleFactor: number = 1,
  ) => {
    if (!isPrintDeclarationsEnabled || selectedDeclarations.length === 0)
      return null;

    const warningKeywords = ["אזהרה", "חנק", "סכנה", "تحذير"];
    const kosherKeywords = [
      "כשר",
      "חלבי",
      "פרווה",
      "בשרי",
      "רבנות",
      'בד"צ',
      "חוג",
      "השגחת",
      "מהדרין",
    ];
    const shelfLifeKeywords = [
      "קירור",
      "הקפאה",
      "יבש",
      "מוצל",
      "פתיחה",
      "תאריך",
      "תוקף",
      "אחסון",
      "טמפרטורה",
      "סגור",
    ];

    const warnings: string[] = [];
    const kosher: string[] = [];
    const others: string[] = [];

    const CHOKING_HAZARD_HE = "אזהרה: סכנת חנק לילדים מתחת לגיל 5";
    const CHOKING_HAZARD_AR = "تحذير: خطر الاختناق للأطفال دون سن 5 سنوات";

    selectedDeclarations.forEach((id) => {
      const decl = declarations.find((d) => d.id === id);
      let text = decl?.text || id;

      if (text === CHOKING_HAZARD_HE) {
        text = `${text} / ${CHOKING_HAZARD_AR}`;
      }

      if (warningKeywords.some((kw) => text.includes(kw))) {
        warnings.push(text);
      } else if (kosherKeywords.some((kw) => text.includes(kw))) {
        kosher.push(text);
      } else if (!shelfLifeKeywords.some((kw) => text.includes(kw))) {
        others.push(text);
      }
    });

    return (
      <div
        className="text-right"
        style={{
          direction: "rtl",
          fontSize: `${13 * scaleFactor}px`,
          display: "flex",
          flexDirection: "column",
          gap: `${12 * scaleFactor}px`,
        }}
      >
        {warnings.length > 0 && (
          <div
            style={{
              border: `${2 * scaleFactor}px solid black`,
              padding: `${8 * scaleFactor}px ${12 * scaleFactor}px`,
              backgroundColor: "#faf9f6",
              borderRadius: `${8 * scaleFactor}px`,
              marginTop: `${4 * scaleFactor}px`,
              marginBottom: `${4 * scaleFactor}px`,
            }}
          >
            <p
              style={{
                fontWeight: 900,
                margin: 0,
                fontSize: `${14 * scaleFactor}px`,
              }}
            >
              ⚠️ אזהרות:
            </p>
            <p
              style={{
                fontWeight: 900,
                fontSize: `${13 * scaleFactor}px`,
                textDecorationLine: "underline",
                textDecorationThickness: `${1.5 * scaleFactor}px`,
                margin: `${4 * scaleFactor}px 0 0 0`,
                lineHeight: "1.4",
              }}
            >
              {warnings.join(", ")}
            </p>
          </div>
        )}
        {others.length > 0 && (
          <div>
            <p
              className="font-bold"
              style={{ fontSize: `${13 * scaleFactor}px` }}
            >
              הצהרות נוספות:
            </p>
            <p style={{ fontSize: `${12 * scaleFactor}px` }}>
              {others.join(", ")}
            </p>
          </div>
        )}
        {kosher.length > 0 && (
          <div
            style={{
              borderTop: `${1 * scaleFactor}px solid #e5e7eb`,
              paddingTop: `${8 * scaleFactor}px`,
            }}
          >
            <p
              className="font-bold"
              style={{ fontSize: `${13 * scaleFactor}px` }}
            >
              כשרות:
            </p>
            <p
              className="italic text-stone-600"
              style={{ fontSize: `${12 * scaleFactor}px` }}
            >
              {kosher.join(", ")}
            </p>
          </div>
        )}
      </div>
    );
  };

  const renderKosherInfo = (
    isForPrint: boolean = false,
    scaleFactor: number = 1,
  ) => {
    const hasCerts = kosherCertifications && kosherCertifications.length > 0;
    const hasType = !!kosherType;
    if (!hasCerts && !hasType) return null;
    if (!isPrintKosherEnabled) return null;

    let typeText = "";
    if (kosherType === "parve") typeText = "פרווה";
    if (kosherType === "dairy") typeText = "חלבי";
    if (kosherType === "meat") typeText = "בשרי";

    return (
      <div
        className="space-y-1 text-right"
        style={{
          fontSize: `${12 * scaleFactor}px`,
          marginTop: `${16 * scaleFactor}px`,
        }}
      >
        <p
          className="font-bold pb-1 flex items-center justify-between"
          style={{
            borderBottom: `${1 * scaleFactor}px solid #e5e7eb`,
            marginBottom: `${4 * scaleFactor}px`,
            fontSize: `${12 * scaleFactor}px`,
          }}
        >
          <span>כשרות:</span>
          {typeText ? (
            <span
              className="font-black text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded text-[11px]"
              style={{ padding: `2px ${10 * scaleFactor}px` }}
            >
              {typeText}
            </span>
          ) : null}
        </p>
        {hasCerts && (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: `${16 * scaleFactor}px ${4 * scaleFactor}px`,
            }}
          >
            {kosherCertifications.map((cert, idx) => (
              <span key={idx} className="italic text-stone-700">
                {cert}
              </span>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderManufacturerInfo = (
    isForPrint: boolean = false,
    scaleFactor: number = 1,
  ) => {
    if (!entities || entities.length === 0) return null;
    if (!isPrintEntitiesEnabled) return null;
    return (
      <div
        className="space-y-2 text-right"
        style={{
          fontSize: `${12 * scaleFactor}px`,
          marginTop: `${16 * scaleFactor}px`,
          lineHeight: "1.4",
        }}
      >
        <p
          className="font-bold pb-1"
          style={{
            borderBottom: `${1 * scaleFactor}px solid #e5e7eb`,
            marginBottom: `${8 * scaleFactor}px`,
            fontSize: `${12 * scaleFactor}px`,
          }}
        >
          פרטי יצרן / יבואן / משווק:
        </p>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: `${4 * scaleFactor}px`,
          }}
        >
          {entities.map((e, idx) => {
            let typeLabel = "";
            switch (e.type) {
              case "manufacturer":
                typeLabel = "יצרן:";
                break;
              case "marketer":
                typeLabel = "משווק:";
                break;
              case "importer":
                typeLabel = "יבואן:";
                break;
              case "packer":
                typeLabel = "אורז:";
                break;
              case "origin":
                typeLabel = "ארץ ייצור:";
                break;
              default:
                typeLabel = "פרטי עסק:";
            }
            return (
              <div key={idx}>
                <span className="font-bold">{typeLabel} </span>
                <span>
                  {e.name}
                  {e.address ? `, ${e.address}` : ""}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const requirements = NUTRITION_LABELING_REQUIREMENTS.filter((req) =>
    selectedNutrients.has(req.item_he),
  ).sort((a, b) => a.priority - b.priority);

  const extraNutrients = Array.from(selectedNutrients)
    .filter(
      (name) =>
        !NUTRITION_LABELING_REQUIREMENTS.some((r) => r.item_he === name),
    )
    .map((name) => {
      const nutrient = ALL_NUTRIENTS.find((n) => n.labelHe === name);
      return {
        item_he: name,
        unit: nutrient?.unitHe || "",
        is_child: false,
        priority: 99,
      };
    });

  const allDisplayItems = [...requirements, ...extraNutrients];

  const displayServingSizes = [
    {
      id: "default-100",
      size: 100,
      label: `ל-100 ${isLiquid ? 'מ"ל' : "ג'"}${isArabicEnabled ? ` / لكل 100 ${isLiquid ? "مل" : "غرام"}` : ""}`,
      isAutomatic: true,
    },
    ...servingSizes.map((s) => {
      const descAr = s.description === "מנה" ? "حصة" : "";
      const unitAr = isLiquid ? "مل" : "غرام";
      const labelAr = isArabicEnabled
        ? ` / ${descAr ? descAr + " " : ""}${s.weight}${unitAr}`
        : "";
      return {
        id: s.id,
        size: s.weight,
        isServing: true,
        label:
          `${s.description} ${s.weight}${isLiquid ? 'מ"ל' : "ג'"} ${s.numServings ? `(${s.numServings} מנות)` : ""}${labelAr}`.trim(),
        isAutomatic: false,
      };
    }),
  ];

  const handleDownloadPackaging1To1 = async () => {
    setIsSaving(true);
    try {
      const html2canvas = (await import("html2canvas")).default;
      const { jsPDF } = await import("jspdf");

      let totalWidthMm = 0;
      let totalHeightMm = 0;
      let panels: {
        name: string;
        width: number;
        height: number;
        x: number;
        type: "front" | "secondary" | "back";
      }[] = [];

      // Calculate panels based on type
      if (packagingType === "box") {
        const { length, height, depth } = boxDims;
        totalWidthMm = 2 * (length + depth);
        totalHeightMm = height;
        panels = [
          {
            name: "צד א'",
            width: depth,
            height: totalHeightMm,
            x: 0,
            type: "secondary",
          },
          {
            name: "חזית",
            width: length,
            height: totalHeightMm,
            x: depth,
            type: "front",
          },
          {
            name: "צד ב'",
            width: depth,
            height: totalHeightMm,
            x: depth + length,
            type: "secondary",
          },
          {
            name: "גב",
            width: length,
            height: totalHeightMm,
            x: 2 * depth + length,
            type: "back",
          },
        ];
      } else if (packagingType === "cylinder") {
        const { diameter, height } = cylinderDims;
        totalWidthMm = Math.PI * diameter;
        totalHeightMm = height;
        panels = [
          {
            name: "חזית/מעטפת",
            width: totalWidthMm * 0.4,
            height: totalHeightMm,
            x: totalWidthMm * 0.3,
            type: "front",
          },
          {
            name: "מידע",
            width: totalWidthMm * 0.6,
            height: totalHeightMm,
            x: 0,
            type: "back",
          },
        ];
      } else {
        // flat
        const { width, height } = flatDims;
        totalWidthMm = 2 * width;
        totalHeightMm = height;
        panels = [
          {
            name: "חזית",
            width: width,
            height: totalHeightMm,
            x: 0,
            type: "front",
          },
          {
            name: "גב",
            width: width,
            height: totalHeightMm,
            x: width,
            type: "back",
          },
        ];
      }

      // Calculate Front Area for font rules (converting from mm² to cm²)
      let frontAreaCm2 = 0;
      if (packagingType === "box")
        frontAreaCm2 = (boxDims.length * boxDims.height) / 100;
      else if (packagingType === "cylinder")
        frontAreaCm2 = (cylinderDims.diameter * cylinderDims.height) / 100;
      else frontAreaCm2 = (flatDims.width * flatDims.height) / 100;

      // Find relevant standard
      const netWeight = totalWeight || 0;
      let standard = fontStandards.find(
        (s) =>
          netWeight >= s.min_weight_grams &&
          (s.max_weight_grams === null || netWeight <= s.max_weight_grams),
      );

      // Overrides based on area if standard allows or if specific rule applies
      if (frontAreaCm2 <= 10) {
        standard = fontStandards.find((s) => s.id === 1) || standard;
      } else if (frontAreaCm2 < 80) {
        standard = fontStandards.find((s) => s.id === 2) || standard;
      }

      // Default fallback sizes if standard not found
      const fonts = {
        name: standard?.food_name_size_mm || 3.0,
        info: standard?.manufacturer_info_size_mm || 1.1,
        date: standard?.date_size_mm || 1.1,
        ingredients: standard?.ingredients_allergens_size_mm || 1.1,
      };

      // Rule of 80: if area < 80, force at least 0.9mm for ingredients
      if (frontAreaCm2 < 80 && fonts.ingredients < 0.9) {
        fonts.ingredients = 0.9;
      }

      const container = document.createElement("div");
      container.id = "pdf-packaging-1-1";
      container.style.position = "fixed";
      container.style.top = "-20000px";
      container.style.left = "0";
      container.style.width = `${totalWidthMm}mm`;
      container.style.height = `${totalHeightMm}mm`;
      container.style.backgroundColor = "white";
      container.style.direction = "rtl";
      container.style.color = "black";
      container.style.fontFamily = "Arial, sans-serif";

      const mandatoryNutrientsList = [
        { labelHe: "אנרגיה", unitHe: "קלוריות", item_he: "אנרגיה" },
        { labelHe: "סך השומנים", unitHe: "גרם", item_he: "סך השומנים" },
        {
          labelHe: "חומצות שומן רוויות",
          unitHe: "גרם",
          item_he: "חומצות שומן רוויות",
        },
        {
          labelHe: "חומצות שומן טראנס",
          unitHe: "גרם",
          item_he: "חומצות שומן טראנס",
        },
        { labelHe: "כולסטרול", unitHe: 'מ"ג', item_he: "כולסטרול" },
        { labelHe: "נתרן", unitHe: 'מ"ג', item_he: "נתרן" },
        { labelHe: "סך הפחמימות", unitHe: "גרם", item_he: "סך הפחמימות" },
        { labelHe: "סוכרים", unitHe: "גרם", item_he: "סוכרים" },
        { labelHe: "חלבונים", unitHe: "גרם", item_he: "חלבונים" },
      ];

      // Red Symbols for High Sensitivity (Ministry of Health Thresholds)
      const getNumVal = (itemHe: string) => {
        const req = NUTRITION_LABELING_REQUIREMENTS.find(
          (r) => r.item_he === itemHe,
        );
        const val = req ? getLabelValue(req, 100) : "0";
        return parseFloat(val?.replace(/[^\d.]/g, "") || "0") || 0;
      };

      const sugarVal = getNumVal("סוכרים");
      const sodiumVal = getNumVal("נתרן");
      const satFatVal = getNumVal("חומצות שומן רוויות");

      const isHighSugar = isLiquid ? sugarVal >= 5 : sugarVal >= 10;
      const isHighSodium = isLiquid ? sodiumVal >= 300 : sodiumVal >= 400;
      const isHighSatFat = isLiquid ? satFatVal >= 3 : satFatVal >= 4;

      panels.forEach((panel) => {
        const panelDiv = document.createElement("div");
        panelDiv.style.position = "absolute";
        panelDiv.style.left = `${panel.x}mm`;
        panelDiv.style.top = "0";
        panelDiv.style.width = `${panel.width}mm`;
        panelDiv.style.height = `${panel.height}mm`;
        panelDiv.style.border = "0.15mm dashed #ccc";
        panelDiv.style.boxSizing = "border-box";
        panelDiv.style.padding = "4mm";
        panelDiv.style.display = "flex";
        panelDiv.style.flexDirection = "column";
        panelDiv.style.overflow = "hidden";

        if (panel.type === "front") {
          // Food Name
          const nameEl = document.createElement("div");
          nameEl.style.fontSize = `${fonts.name}mm`;
          nameEl.style.fontWeight = "900";
          nameEl.style.lineHeight = "1.2";
          nameEl.style.marginBottom = "2mm";
          nameEl.innerText = recipeName;
          panelDiv.appendChild(nameEl);

          // Weight (Total Content)
          const weightEl = document.createElement("div");
          weightEl.style.fontSize = `${fonts.info}mm`;
          weightEl.style.fontWeight = "bold";
          weightEl.innerText = `תכולה: ${netWeight} ${isLiquid ? 'מ"ל' : "גרם"}`;
          panelDiv.appendChild(weightEl);

          // Red Symbols Section
          let symbolSize = 15;
          if (frontAreaCm2 >= 300) symbolSize = 35;
          else if (frontAreaCm2 >= 100) symbolSize = 25;

          const symbolsNeeded = [];
          if (isHighSugar) symbolsNeeded.push("סוכר\nבכמות\nגבוהה");
          if (isHighSatFat) symbolsNeeded.push("שומן רווי\nבכמות\nגבוהה");
          if (isHighSodium) symbolsNeeded.push("נתרן\nבכמות\nגבוהה");

          if (symbolsNeeded.length > 0) {
            const symbolsBox = document.createElement("div");
            symbolsBox.style.marginTop = "auto";
            symbolsBox.style.display = "flex";
            symbolsBox.style.gap = "2mm";

            symbolsNeeded.forEach((text) => {
              const sym = document.createElement("div");
              sym.style.width = `${symbolSize}mm`;
              sym.style.height = `${symbolSize}mm`;
              sym.style.borderRadius = "50%";
              sym.style.border = "1mm solid red";
              sym.style.display = "flex";
              sym.style.alignItems = "center";
              sym.style.justifyContent = "center";
              sym.style.textAlign = "center";
              sym.style.fontSize = `${symbolSize / 5}mm`;
              sym.style.color = "red";
              sym.style.fontWeight = "900";
              sym.style.lineHeight = "1";
              sym.innerText = text;
              symbolsBox.appendChild(sym);
            });
            panelDiv.appendChild(symbolsBox);
          }
        } else if (
          panel.type === "back" ||
          (packagingType === "flat" && panel.type === "secondary")
        ) {
          const isSmallArea = frontAreaCm2 < 100;

          // 1. Food Name & Net Weight (if back needs it or for small labels)
          if (isSmallArea) {
            const smallName = document.createElement("div");
            smallName.style.fontSize = `${fonts.name * 0.7}mm`;
            smallName.style.fontWeight = "900";
            smallName.innerText = recipeName;
            if (isArabicEnabled && arabicName) {
              smallName.innerText += ` / ${arabicName}`;
            }
            panelDiv.appendChild(smallName);
          }

          // 2. Ingredients & Allergens (Bold)
          if (isPrintIngredientsEnabled) {
            const ingSection = document.createElement("div");
            ingSection.style.fontSize = `${fonts.ingredients}mm`;
            ingSection.style.marginBottom = "2.5mm";
            ingSection.style.lineHeight = "1.3";

            const resolvedContainsLocal = resolveLabelAllergenIds(
              containsAllergens,
              recipeName,
            );
            const labelIngredients = ingredients.filter(
              (ing) => ing.showOnLabel !== false,
            );

            const processedGroups: {
              text: string;
              weight: number;
              isAllergen: boolean;
            }[] = [];
            const additiveGroups: Record<string, RecipeIngredient[]> = {};

            labelIngredients.forEach((ing) => {
              if (ing.isAdditive) {
                const role = ing.technologicalRole || "תוסף מזון";
                if (!additiveGroups[role]) {
                  additiveGroups[role] = [];
                }
                additiveGroups[role].push(ing);
              } else {
                const isAllergen =
                  containsAllergens.includes(ing.foodId || "") ||
                  containsAllergens.includes(ing.nameHe) ||
                  resolvedContainsLocal.includes(ing.foodId || "") ||
                  allergens.some((a) => {
                    if (!resolvedContainsLocal.includes(a.id!)) return false;
                    const usage = allergenUsage[a.id!];
                    return (
                      usage?.contains.has(ing.nameHe) ||
                      usage?.contains.has(
                        ing.nameHe.replace(/\s*\(\d+(\.\d+)?%\)/, ""),
                      )
                    );
                  });

                const needsQid =
                  ing.showQidOnLabel !== undefined
                    ? ing.showQidOnLabel
                    : isIngredientInProductName
                      ? isIngredientInProductName(ing.nameHe)
                      : false;
                const qidBase =
                  netWeight && netWeight > 0 ? netWeight : totalWeight;
                const qidPct = Math.round((ing.weight / (qidBase || 1)) * 100);
                const qidValue = needsQid ? ` (${qidPct}%)` : "";

                let subText = "";
                if (ing.subIngredients && ing.subIngredients.length > 0) {
                  subText = ` (${formatSubIngredientsHtml(ing.subIngredients, allergenUsage, isIngredientInProductName, containsAllergens, ing.nameHe)})`;
                }

                const boldedName = isAllergen
                  ? `<b style="font-weight:900">${ing.nameHe}</b>`
                  : ing.nameHe;

                processedGroups.push({
                  text: `${boldedName}${qidValue}${subText}`,
                  isAllergen,
                  weight: ing.weight,
                });
              }
            });

            Object.entries(additiveGroups).forEach(([role, group]) => {
              const names = group
                .map((ing) => {
                  const fullFormatted = formatAdditiveName(
                    ing.nameHe,
                    ing.eNumber,
                  );
                  const isAllergen =
                    containsAllergens.includes(ing.foodId || "") ||
                    containsAllergens.includes(ing.nameHe) ||
                    resolvedContainsLocal.includes(ing.foodId || "") ||
                    allergens.some((a) => {
                      if (!resolvedContainsLocal.includes(a.id!)) return false;
                      const usage = allergenUsage[a.id!];
                      return (
                        usage?.contains.has(ing.nameHe) ||
                        usage?.contains.has(
                          ing.nameHe.replace(/\s*\(\d+(\.\d+)?%\)/, ""),
                        )
                      );
                    });
                  return isAllergen
                    ? `<b style="font-weight:900">${fullFormatted}</b>`
                    : fullFormatted;
                })
                .join(", ");

              const isAnyAllergen = group.some(
                (ing) =>
                  containsAllergens.includes(ing.foodId || "") ||
                  containsAllergens.includes(ing.nameHe) ||
                  resolvedContainsLocal.includes(ing.foodId || "") ||
                  allergens.some((a) => {
                    if (!resolvedContainsLocal.includes(a.id!)) return false;
                    const usage = allergenUsage[a.id!];
                    return (
                      usage?.contains.has(ing.nameHe) ||
                      usage?.contains.has(
                        ing.nameHe.replace(/\s*\(\d+(\.\d+)?%\)/, ""),
                      )
                    );
                  }),
              );

              const combinedWeight = group.reduce(
                (sum, ing) => sum + ing.weight,
                0,
              );

              processedGroups.push({
                text: `${role} (${names})`,
                isAllergen: isAnyAllergen,
                weight: combinedWeight,
              });
            });

            const displayItems = processedGroups.sort(
              (a, b) => b.weight - a.weight,
            );
            const ingContent = displayItems.map((item) => item.text).join(", ");

            let html = `<strong>רכיבים:</strong> ${ingContent}`;
            if (isArabicEnabled) {
              html += `<div style="direction:ltr; text-align:right; margin-top:0.5mm"><strong>المكونات:</strong> ${ingredients.map((ing) => ing.nameEn || ing.nameHe).join(", ")}</div>`;
            }
            ingSection.innerHTML = html;
            panelDiv.appendChild(ingSection);
          }

          // Allergens Box
          const cleanContains = resolveLabelAllergenIds(
            containsAllergens,
            recipeName,
          );
          const cleanMayContain = resolveLabelAllergenIds(
            mayContainAllergens,
            recipeName,
          );

          if (
            isPrintAllergensEnabled &&
            (cleanContains.length > 0 || cleanMayContain.length > 0)
          ) {
            const alBox = document.createElement("div");
            alBox.style.fontSize = `${fonts.ingredients}mm`;
            alBox.style.border = "0.3mm solid black";
            alBox.style.padding = "1mm";
            alBox.style.marginBottom = "2.5mm";
            if (cleanContains.length > 0) {
              const names = cleanContains
                .map((id) => getAllergenDisplayNameHe(id, allergens))
                .join(", ");
              alBox.innerHTML += `<div><b style="font-weight:900">מכיל:</b> ${names}</div>`;
              if (isArabicEnabled) {
                const namesAr = cleanContains
                  .map((id) => getAllergenDisplayNameAr(id, allergens))
                  .join(", ");
                alBox.innerHTML += `<div style="direction:ltr; text-align:right"><b>يحتوي:</b> ${namesAr}</div>`;
              }
            }
            if (cleanMayContain.length > 0) {
              const names = cleanMayContain
                .map((id) => getAllergenDisplayNameHe(id, allergens))
                .join(", ");
              alBox.innerHTML += `<div><b style="font-weight:900">עלול להכיל:</b> ${names}</div>`;
              if (isArabicEnabled) {
                const namesAr = cleanMayContain
                  .map((id) => getAllergenDisplayNameAr(id, allergens))
                  .join(", ");
                alBox.innerHTML += `<div style="direction:ltr; text-align:right"><b>قد يحتوي:</b> ${namesAr}</div>`;
              }
            }
            panelDiv.appendChild(alBox);
          }

          // 3. Nutrition Information (Table or Linear)
          if (isPrintLabelEnabled) {
            if (isSmallArea) {
              // Linear Format
              const linearNut = document.createElement("div");
              linearNut.style.fontSize = `${fonts.ingredients * 0.8}mm`;
              linearNut.style.border = "0.2mm solid black";
              linearNut.style.padding = "1mm";
              linearNut.style.marginBottom = "2.5mm";
              linearNut.style.lineHeight = "1.2";
              const nutStrings = mandatoryNutrientsList.map((n) => {
                const req = NUTRITION_LABELING_REQUIREMENTS.find(
                  (r) => r.item_he === n.item_he,
                );
                const val = req ? getLabelValue(req, 100) : "0";
                return `${n.labelHe} (${n.unitHe}) ${val}`;
              });
              linearNut.innerHTML = `<strong>סימון תזונתי ל-100 גרם:</strong> ${nutStrings.join("; ")}`;
              panelDiv.appendChild(linearNut);
            } else {
              // Table Format
              const table = document.createElement("table");
              table.style.width = "100%";
              table.style.fontSize = `${fonts.ingredients * 0.9}mm`;
              table.style.borderCollapse = "collapse";
              table.style.marginBottom = "2.5mm";
              table.style.border = "0.2mm solid black";
              table.innerHTML = `<tr style="border-bottom:0.3mm solid black; background:#f5f5f5;"><th style="text-align:right; padding:0.5mm">סימון תזונתי ${isArabicEnabled ? "/ القيمة الغذائية" : ""}</th><th style="padding:0.5mm">ל-100 גרם</th></tr>`;

              mandatoryNutrientsList.forEach((n) => {
                const req = NUTRITION_LABELING_REQUIREMENTS.find(
                  (r) => r.item_he === n.item_he,
                );
                const val = req ? getLabelValue(req, 100) : "0";
                const tr = document.createElement("tr");
                tr.style.borderBottom = "0.1mm solid #eee";
                tr.innerHTML = `<td style="padding:0.3mm">${n.labelHe} (${n.unitHe})</td><td style="text-align:center">${val || "0"}</td>`;
                table.appendChild(tr);
              });
              panelDiv.appendChild(table);
            }
          }

          // 4. Declarations
          if (isPrintDeclarationsEnabled && selectedDeclarations.length > 0) {
            const decsEl = document.createElement("div");
            decsEl.style.fontSize = `${fonts.ingredients * 0.9}mm`;
            decsEl.style.marginBottom = "2.5mm";
            const text = selectedDeclarations
              .map((id) => declarations.find((d) => d.id === id)?.text || id)
              .join(", ");
            decsEl.innerHTML = `<strong>הצהרות:</strong> ${text}`;
            panelDiv.appendChild(decsEl);
          }

          // 5. Manufacturer/Importer & Dates (if they fit here or on other panels)
          const infoFooter = document.createElement("div");
          infoFooter.style.marginTop = "auto";

          if (isPrintExpirationEnabled) {
            const prodDate = productionDate
              ? new Date(productionDate)
              : new Date();
            let expiryStr = "____";
            let labelType = "תוקף";
            let prodDateStr = prodDate.toLocaleDateString("he-IL");
            if (isDateOmitedWithImprintText) {
              expiryStr = "התאריך מוטבע על גבי האריזה";
              prodDateStr = "התאריך מוטבע על גבי האריזה";
              labelType = bestBeforeDays ? "עדיף להשתמש לפני" : "לשימוש עד";
            } else if (useByDays) {
              const d = new Date(prodDate);
              d.setDate(d.getDate() + useByDays);
              expiryStr = d.toLocaleDateString("he-IL");
              labelType = "לשימוש עד";
            } else if (bestBeforeDays) {
              const d = new Date(prodDate);
              d.setDate(d.getDate() + bestBeforeDays);
              expiryStr = d.toLocaleDateString("he-IL");
              labelType = "עדיף להשתמש לפני";
            }
            const dateEl = document.createElement("div");
            dateEl.style.fontSize = `${fonts.date}mm`;
            dateEl.style.marginBottom = "1mm";
            dateEl.innerHTML = `<b>ייצור:</b> ${prodDateStr} | <b>${labelType}:</b> ${expiryStr}`;
            infoFooter.appendChild(dateEl);
          }

          entities.forEach((e) => {
            const div = document.createElement("div");
            div.style.fontSize = `${fonts.info}mm`;
            div.innerText = `${e.type === "manufacturer" ? "יצרן: " : "משווק: "}${e.name}, ${e.address || ""}`;
            infoFooter.appendChild(div);
          });
          panelDiv.appendChild(infoFooter);
        } else {
          // Secondary Panels (Manufacturer, Expiration)

          // Expiration Section
          if (isPrintExpirationEnabled) {
            const expSection = document.createElement("div");
            expSection.style.fontSize = `${fonts.date}mm`;
            expSection.style.marginBottom = "3mm";
            expSection.style.padding = "1mm";
            expSection.style.borderLeft = "1mm solid #eee";

            const prodDate = productionDate
              ? new Date(productionDate)
              : new Date();
            const dateStr = isDateOmitedWithImprintText
              ? "התאריך מוטבע על גבי האריזה"
              : prodDate.toLocaleDateString("he-IL");

            let expiryStr = "____";
            let labelType = "תוקף";
            if (isDateOmitedWithImprintText) {
              expiryStr = "התאריך מוטבע על גבי האריזה";
              labelType = bestBeforeDays ? "עדיף להשתמש לפני" : "לשימוש עד";
            } else if (useByDays) {
              const d = new Date(prodDate);
              d.setDate(d.getDate() + useByDays);
              expiryStr = d.toLocaleDateString("he-IL");
              labelType = "לשימוש עד";
            } else if (bestBeforeDays) {
              const d = new Date(prodDate);
              d.setDate(d.getDate() + bestBeforeDays);
              expiryStr = d.toLocaleDateString("he-IL");
              labelType = "עדיף להשתמש לפני";
            }

            expSection.innerHTML = `
              <div><strong>תאריך ייצור:</strong> ${dateStr}</div>
              <div style="margin-top:1mm"><strong>${labelType}:</strong> ${expiryStr}</div>
            `;
            panelDiv.appendChild(expSection);
          }

          // Manufacturer Info
          const manufacturerSection = document.createElement("div");
          manufacturerSection.style.fontSize = `${fonts.info}mm`;
          manufacturerSection.style.marginTop = "auto";
          entities.forEach((e) => {
            const div = document.createElement("div");
            div.style.marginBottom = "0.5mm";
            div.innerText = `${e.type === "manufacturer" ? "יצרן: " : "משווק: "}${e.name}, ${e.address || ""}`;
            manufacturerSection.appendChild(div);
          });
          panelDiv.appendChild(manufacturerSection);
        }

        // Add panel name indicator (for design context, could be small and semi-transparent)
        const label = document.createElement("div");
        label.style.position = "absolute";
        label.style.top = "0.5mm";
        label.style.left = "0.5mm";
        label.style.fontSize = "2mm";
        label.style.color = "#ccc";
        label.innerText = panel.name;
        panelDiv.appendChild(label);

        container.appendChild(panelDiv);
      });

      // Unified scale check at the bottom
      const scaleCheck = document.createElement("div");
      scaleCheck.style.position = "absolute";
      scaleCheck.style.bottom = "1mm";
      scaleCheck.style.left = "5mm";
      scaleCheck.style.width = "50mm";
      scaleCheck.style.borderBottom = "0.5mm solid black";
      scaleCheck.style.fontSize = "2mm";
      scaleCheck.style.textAlign = "right";
      scaleCheck.innerText = 'קו כיול: 5 ס"מ בדיוק (50 מ"מ)';
      container.appendChild(scaleCheck);

      document.body.appendChild(container);

      const canvas = await html2canvas(container, {
        scale: 4,
        useCORS: true,
        logging: false,
        backgroundColor: "#ffffff",
        onclone: (clonedDoc) => {
          // Comprehensive override of oklch-based Tailwind base vars so computed styles fallback safely
          const styleOverride = clonedDoc.createElement("style");
          styleOverride.textContent = `
            :root, * {
              --background: #ffffff !important;
              --foreground: #0f172a !important;
              --card: #ffffff !important;
              --card-foreground: #0f172a !important;
              --border: #e2e8f0 !important;
              --input: #e2e8f0 !important;
            }
          `;
          clonedDoc.head.appendChild(styleOverride);

          // Deep clean all stylesheets
          const styles = clonedDoc.querySelectorAll("style");
          styles.forEach((s) => {
            if (
              s.textContent?.includes("oklch") ||
              s.textContent?.includes("oklab")
            ) {
              s.textContent = s.textContent
                .replace(/oklch\s*\([^)]+\)/g, "#1e293b")
                .replace(/oklab\s*\([^)]+\)/g, "#1e293b");
            }
          });

          // Inline styles scan & sanitize
          const elementsWithInlineStyle = clonedDoc.querySelectorAll("[style]");
          elementsWithInlineStyle.forEach((el) => {
            const styleAttr = el.getAttribute("style") || "";
            if (styleAttr.includes("oklch") || styleAttr.includes("oklab")) {
              el.setAttribute(
                "style",
                styleAttr
                  .replace(/oklch\s*\([^)]+\)/g, "#1e293b")
                  .replace(/oklab\s*\([^)]+\)/g, "#1e293b"),
              );
            }
          });

          const links = clonedDoc.getElementsByTagName("link");
          for (let i = links.length - 1; i >= 0; i--) {
            const l = links[i];
            if (l.rel === "stylesheet") {
              l.remove();
            }
          }

          const cloneContainer = clonedDoc.getElementById("pdf-packaging-1-1");
          if (cloneContainer) {
            cloneContainer.style.position = "relative";
            cloneContainer.style.top = "0";
            cloneContainer.style.left = "0";
          }
        },
      });

      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF({
        orientation: totalWidthMm > totalHeightMm ? "l" : "p",
        unit: "mm",
        format: [totalWidthMm, totalHeightMm],
      });

      pdf.addImage(imgData, "PNG", 0, 0, totalWidthMm, totalHeightMm);
      pdf.save(`אריזה_מלאה_1-1_${recipeName}_${Date.now()}.pdf`);
      document.body.removeChild(container);
    } catch (error) {
      console.error("Error in packaging 1:1 PDF:", error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportThermalStickerPDF = async () => {
    setIsSaving(true);
    try {
      const html2canvas = (await import("html2canvas")).default;
      const { jsPDF } = await import("jspdf");

      // Create a temporary container styled exactly as an elegant 100x150 mm direct thermal sticker
      const container = document.createElement("div");
      container.setAttribute("id", "thermal-sticker-export-container");
      container.style.position = "absolute";
      container.style.left = "-9999px";
      container.style.top = "0";
      container.style.width = "100mm";
      container.style.height = "150mm";
      container.style.padding = "4mm";
      container.style.boxSizing = "border-box";
      container.style.background = "white";
      container.style.color = "black";
      container.style.fontFamily = "Arial, sans-serif";
      container.style.direction = "rtl";
      container.style.border = "0.4mm solid black";
      container.style.display = "flex";
      container.style.flexDirection = "column";
      container.style.justifyContent = "space-between";
      container.style.alignItems = "stretch";
      container.style.overflow = "hidden";

      // Assemble content inside container
      // 1. Header (Name, Arabic, Weight)
      const headerHtml = `
        <div style="border-bottom: 2px solid black; padding-bottom: 2mm; margin-bottom: 2mm; text-align: right;">
          <h1 style="font-size: 13pt; font-weight: 900; margin: 0; color: black; line-height: 1.2;">
            ${recipeName || "שם מוצר"}
          </h1>
          ${
            isArabicEnabledProp && arabicName
              ? `
            <h2 style="font-size: 10pt; font-weight: bold; margin: 1mm 0 0 0; color: #444; line-height: 1.2;">
              ${arabicName}
            </h2>
          `
              : ""
          }
          <div style="font-size: 9.5pt; font-weight: bold; margin-top: 2mm; color: black;">
            תכולה נטו: ${netWeight || totalWeight || 0} ${isLiquid ? 'מ"ל' : "גרם"}
          </div>
        </div>
      `;

      // 2. Ingredients & allergen lists
      let ingredientsContent = "";
      if (ingredients && ingredients.length > 0 && isPrintIngredientsEnabled) {
        const ingredientsText = ingredients
          .map((ing, idx) => {
            // Check if this ingredient contains any of the selected "contains" allergens
            const isAllergen =
              allergens &&
              allergens.some((a) => {
                if (!containsAllergens || !containsAllergens.includes(a.id!))
                  return false;
                const usage = allergenUsage?.[a.id!];
                return usage?.contains.has(ing.nameHe);
              });

            const qidBase = netWeight || totalWeight || 1;
            const qidPct = Math.round((ing.weight / qidBase) * 100);
            const isQidNeeded =
              ing.showQidOnLabel !== undefined
                ? ing.showQidOnLabel
                : isIngredientInProductName
                  ? isIngredientInProductName(ing.nameHe)
                  : false;
            const qidValue = isQidNeeded ? ` (${qidPct}%)` : "";

            return `<span style="font-weight: ${isAllergen ? "bold" : "normal"}">${ing.nameHe}${qidValue}${idx < ingredients.length - 1 ? ", " : "."}</span>`;
          })
          .join("");

        ingredientsContent += `
          <div style="font-size: 7.5pt; line-height: 1.3; margin-bottom: 2mm; word-break: break-all;">
            <strong style="font-size: 8pt;">רכיבים:</strong> ${ingredientsText}
          </div>
        `;
      }

      // Allergens
      let allergensContent = "";
      if (
        isPrintAllergensEnabled &&
        ((containsAllergens && containsAllergens.length > 0) ||
          (mayContainAllergens && mayContainAllergens.length > 0))
      ) {
        allergensContent += `<div style="font-size: 7.5pt; line-height: 1.3; margin-bottom: 2mm; border-top: 0.1mm solid #000; padding-top: 1mm;">`;
        if (containsAllergens && containsAllergens.length > 0) {
          const names = containsAllergens
            .map((id) => {
              const allergen = allergens?.find((a) => a.id === id);
              return allergen?.name_he || id;
            })
            .join(", ");
          allergensContent += `<div><strong>מכיל:</strong> ${names}.</div>`;
        }
        if (mayContainAllergens && mayContainAllergens.length > 0) {
          const names = mayContainAllergens
            .map((id) => {
              const allergen = allergens?.find((a) => a.id === id);
              return allergen?.name_he || id;
            })
            .join(", ");
          allergensContent += `<div style="margin-top: 0.5mm;"><strong>עלול להכיל:</strong> ${names}.</div>`;
        }
        allergensContent += `</div>`;
      }

      const topSectionHtml = `
        <div style="display: flex; flex-direction: column;">
          ${headerHtml}
          ${ingredientsContent}
          ${allergensContent}
        </div>
      `;

      // 3. Nutrition Table
      let nutritionTableHtml = "";
      if (isPrintLabelEnabled) {
        const rowsHtml = allDisplayItems
          .map((req, idx) => {
            const val100 = getLabelValue(req as LabelRequirement, 100);
            if (val100 === null) return "";

            const unitHe = translateUnit ? translateUnit(req.unit) : req.unit;
            let indent = "0";
            let prefix = "";

            if (req.is_child) {
              indent = "2mm";
              const idx_in_all = allDisplayItems.findIndex(
                (item) => item.item_he === req.item_he,
              );
              const prevItems = allDisplayItems.slice(0, idx_in_all).reverse();
              const parent = prevItems.find((item) => !item.is_child);
              const isFirstChild = !prevItems[0]?.is_child;

              if (isFirstChild && parent) {
                const parentName = String(parent.item_he);
                prefix = parentName.includes("פחמימות") ? "מתוכן:" : "מתוכם:";
              }
            }

            return `
            <tr style="border-bottom: 0.1mm solid black; font-weight: ${req.is_child ? "normal" : "bold"}; font-size: 7.5pt;">
              <td style="padding: 0.5mm 1mm; text-align: right; display: flex; flex-direction: column; padding-right: ${indent !== "0" ? "3mm" : "1mm"}">
                ${prefix ? `<span style="font-weight: bold; font-size: 7pt; margin-bottom: 0.5mm;">${prefix}</span>` : ""}
                <span>${req.item_he}${unitHe ? ` (${unitHe})` : ""}</span>
              </td>
              <td style="padding: 0.5mm 1mm; text-align: center; border-left: 0.1mm solid black;">
                ${val100}
              </td>
            </tr>
          `;
          })
          .join("");

        nutritionTableHtml = `
          <div style="border: 0.3mm solid black; margin-bottom: 2mm;">
            <div style="background-color: #f0f0f0; font-size: 7.5pt; font-weight: bold; text-align: center; padding: 0.8mm; border-bottom: 0.3mm solid black;">
              סימון תזונתי ב-100 גרם מזון
              ${isArabicEnabledProp ? '<br/><span style="font-size: 6.5pt; font-weight: normal;">بطاقة المعلومات الغذائية في 100 غرام</span>' : ""}
            </div>
            <table style="width: 100%; border-collapse: collapse; font-size: 7.5pt;">
              <tbody>
                ${rowsHtml}
              </tbody>
            </table>
          </div>
        `;
      }

      // 4. Warnings and Selected Declarations (framed choke hazard, storage conditions, kosher)
      let warningsAndDeclarationsHtml = "";

      // Categorize warnings and other info
      const warningKeywords = ["אזהרה", "חנק", "סכנה", "تحذير"];
      const kosherKeywords = [
        "כשר",
        "חלבי",
        "פרווה",
        "בשרי",
        "רבנות",
        'בד"צ',
        "חוג",
        "השגחת",
        "מהדרין",
      ];
      const shelfLifeKeywords = [
        "קירור",
        "הקפאה",
        "יבש",
        "מוצל",
        "פתיחה",
        "תאריך",
        "תוקף",
        "אחסון",
        "טמפרטורה",
        "סגור",
      ];

      const warningsList: string[] = [];
      const kosherList: string[] = [];
      const configDeclarationsList: string[] = [];

      selectedDeclarations.forEach((id) => {
        const decl = declarations?.find((d) => d.id === id);
        let text = decl?.text || id;

        const CHOKING_HAZARD_HE = "אזהרה: סכנת חנק לילדים מתחת לגיל 5";
        const CHOKING_HAZARD_AR = "تحذير: خطر الاختناق للأطفال دون سن 5 سنوات";

        if (text === CHOKING_HAZARD_HE) {
          text = `${text} / ${CHOKING_HAZARD_AR}`;
        }

        if (warningKeywords.some((kw) => text.includes(kw))) {
          warningsList.push(text);
        } else if (kosherKeywords.some((kw) => text.includes(kw))) {
          kosherList.push(text);
        } else if (!shelfLifeKeywords.some((kw) => text.includes(kw))) {
          configDeclarationsList.push(text);
        }
      });

      // Assemble framed warnings (thick black border)
      let chokingOrStrictWarningBox = "";
      if (warningsList.length > 0) {
        chokingOrStrictWarningBox = `
          <div style="border: 0.6mm solid black; padding: 1mm; margin-bottom: 2mm; text-align: center; font-weight: 900; font-size: 8pt; background-color: white;">
            ⚠️ אזהרה: ${warningsList.join(", ")}
          </div>
        `;
      }

      // Storage & Shelf life warnings
      let shelfLifeText = "";
      if (isPrintExpirationEnabled) {
        const prodDate = productionDate ? new Date(productionDate) : new Date();
        const addDays = (date: Date, days: number) => {
          const result = new Date(date);
          result.setDate(result.getDate() + days);
          return result.toLocaleDateString("he-IL");
        };

        const hasUseBy = useByDays && useByDays > 0;
        const hasBestBefore = bestBeforeDays && bestBeforeDays > 0;

        let shelfLifeDeclarations = selectedDeclarations
          .map((id) => declarations?.find((d) => d.id === id)?.text || id)
          .filter((text) => shelfLifeKeywords.some((kw) => text.includes(kw)));

        if (shelfLifeAfterOpeningDays && shelfLifeAfterOpeningDays > 0) {
          const openingText = `מומלץ לצרוך בתוך ${shelfLifeAfterOpeningDays} ימים מהפתיחה`;
          if (!shelfLifeDeclarations.includes(openingText))
            shelfLifeDeclarations.push(openingText);
        }

        const uniqueDecs = Array.from(new Set(shelfLifeDeclarations));
        const conditionText =
          uniqueDecs.length > 0
            ? `<div style="margin-top: 0.5mm;"><strong>אחסון:</strong> ${uniqueDecs.join(", ")}.</div>`
            : "";

        shelfLifeText = `
          <div style="font-size: 7.5pt; line-height: 1.3; border-top: 0.1mm dashed black; padding-top: 1mm; margin-bottom: 2mm;">
            <div><strong>תאריך ייצור:</strong> ${isDateOmitedWithImprintText ? "התאריך מוטבע על גבי האריזה" : prodDate.toLocaleDateString("he-IL")}</div>
            <div>
              ${
                isDateOmitedWithImprintText
                  ? `
                ${
                  hasBestBefore
                    ? `
                  <strong>עדיף להשתמש לפני:</strong> <span style="font-weight: bold;">התאריך מוטבע על גבי האריזה</span>
                `
                    : `
                  <strong>לשימוש עד:</strong> <span style="font-weight: bold;">התאריך מוטבע על גבי האריזה</span>
                `
                }
              `
                  : hasUseBy
                    ? `
                <strong>לשימוש עד:</strong> <span style="font-weight: 900; text-decoration: underline;">${addDays(prodDate, useByDays)}</span>
              `
                    : hasBestBefore
                      ? `
                <strong>עדיף להשתמש לפני:</strong> <span style="font-weight: bold; text-decoration: underline;">${addDays(prodDate, bestBeforeDays)}</span>
              `
                      : `
                <strong>לשימוש עד:</strong> ____
              `
              }
            </div>
            ${conditionText}
          </div>
        `;
      }

      // Kosher info rendering
      let kosherSectionHtml = "";
      let typeText = "";
      if (kosherType === "parve") typeText = "פרווה";
      if (kosherType === "dairy") typeText = "חלבי";
      if (kosherType === "meat") typeText = "בשרי";

      const hasCerts = kosherCertifications && kosherCertifications.length > 0;
      const hasType = !!kosherType;

      if (isPrintKosherEnabled && (hasCerts || hasType)) {
        kosherSectionHtml = `
          <div style="font-size: 7.5pt; border-top: 0.1mm solid black; padding-top: 1mm; margin-bottom: 1.5mm;">
            <strong>כשרות:</strong> ${typeText ? `<span style="font-weight: 900; border: 0.1mm solid black; padding: 0.1mm 1.5mm; margin-left: 1.5mm; font-size: 7pt; display: inline-block;">כשר ${typeText}</span>` : ""}
            ${hasCerts ? `<span style="font-style: italic;">${kosherCertifications.join(", ")}</span>` : ""}
          </div>
        `;
      }

      // Manufacturer Info
      let manufacturerHtml = "";
      if (entities && entities.length > 0 && isPrintEntitiesEnabled) {
        manufacturerHtml = `
          <div style="font-size: 7pt; line-height: 1.3; color: black; border-top: 0.1mm solid black; padding-top: 1mm; margin-bottom: 1mm;">
            ${entities
              .map((e) => {
                let typeLabel = "יצרן";
                if (e.type === "distributor") typeLabel = "משווק";
                if (e.type === "distributor_for") typeLabel = "משווק עבור";
                if (e.type === "importer") typeLabel = "יבואן";
                if (e.type === "producer") typeLabel = 'מיוצר ע"י';
                return `<div><strong>${typeLabel}:</strong> ${e.nameHe || "שם פירמה"}, ${e.addressHe || "כתובת"}</div>`;
              })
              .join("")}
          </div>
        `;
      }

      // Other miscellaneous labels
      let otherDeclarationsHtml = "";
      if (configDeclarationsList.length > 0) {
        otherDeclarationsHtml = `
          <div style="font-size: 7pt; line-height: 1.2; margin-bottom: 1.5mm;">
            <strong>הצהרות נוספות:</strong> ${configDeclarationsList.join(", ")}
          </div>
        `;
      }

      const bottomSectionHtml = `
        <div style="display: flex; flex-direction: column;">
          ${chokingOrStrictWarningBox}
          ${otherDeclarationsHtml}
          ${shelfLifeText}
          ${kosherSectionHtml}
          ${manufacturerHtml}
          <div style="text-align: center; font-size: 6pt; font-style: italic; border-top: 0.1mm solid black; padding-top: 0.8mm; color: #555;">
            מדבקה זו הופקה בפורמט מותאם אישית להדפסה ישירה על מדבקות טרמיות בגודל 100x150 מ"מ.
          </div>
        </div>
      `;

      // Build overall layout inside container
      container.innerHTML = `
        <div style="display: flex; flex-direction: column; justify-content: space-between; height: 100%; box-sizing: border-box;">
          ${topSectionHtml}
          ${nutritionTableHtml}
          ${bottomSectionHtml}
        </div>
      `;

      document.body.appendChild(container);

      const canvas = await html2canvas(container, {
        scale: 3, // High scale for pristine direct-thermal resolution
        useCORS: true,
        logging: false,
        backgroundColor: "#ffffff",
        onclone: (clonedDoc) => {
          const elem = clonedDoc.getElementById(
            "thermal-sticker-export-container",
          );
          if (elem) {
            elem.style.left = "0";
          }

          // Comprehensive override of oklch-based Tailwind base vars so computed styles fallback safely
          const styleOverride = clonedDoc.createElement("style");
          styleOverride.textContent = `
            :root, * {
              --background: #ffffff !important;
              --foreground: #0f172a !important;
              --card: #ffffff !important;
              --card-foreground: #0f172a !important;
              --border: #e2e8f0 !important;
              --input: #e2e8f0 !important;
            }
          `;
          clonedDoc.head.appendChild(styleOverride);

          // Deep clean all stylesheets
          const styles = clonedDoc.querySelectorAll("style");
          styles.forEach((s) => {
            if (
              s.textContent?.includes("oklch") ||
              s.textContent?.includes("oklab")
            ) {
              s.textContent = s.textContent
                .replace(/oklch\s*\([^)]+\)/g, "#1e293b")
                .replace(/oklab\s*\([^)]+\)/g, "#1e293b");
            }
          });

          // Inline styles scan & sanitize
          const elementsWithInlineStyle = clonedDoc.querySelectorAll("[style]");
          elementsWithInlineStyle.forEach((el) => {
            const styleAttr = el.getAttribute("style") || "";
            if (styleAttr.includes("oklch") || styleAttr.includes("oklab")) {
              el.setAttribute(
                "style",
                styleAttr
                  .replace(/oklch\s*\([^)]+\)/g, "#1e293b")
                  .replace(/oklab\s*\([^)]+\)/g, "#1e293b"),
              );
            }
          });
        },
      });

      const imgData = canvas.toDataURL("image/jpeg", 1.0); // Maximum quality JPEG for crisp thermal output

      const pdf = new jsPDF({
        orientation: "p",
        unit: "mm",
        format: [100, 150],
      });

      pdf.addImage(imgData, "JPEG", 0, 0, 100, 150);
      pdf.save(`מדבקה_טרמית_${recipeName || "תווית"}_100x150.pdf`);

      document.body.removeChild(container);
    } catch (error) {
      console.error("Error generating thermal sticker:", error);
    } finally {
      setIsSaving(false);
    }
  };

  const svgRef = useRef<SVGSVGElement>(null);

  const handleDownloadSVG = () => {
    if (!svgRef.current) return;
    try {
      const serializer = new XMLSerializer();
      let source = serializer.serializeToString(svgRef.current);

      const widthMm = flatDims.width || 80;
      const heightMm = flatDims.height || 60;

      // Standalone SVG attribute adjustments for large vector editors (Chrome, Inkscape, Illustrator)
      source = source
        .replace(
          /width="[0-9%pxtem]+"|width='[0-9%pxtem]+'/,
          `width="${widthMm}mm"`,
        )
        .replace(
          /height="[0-9%pxtem]+"|height='[0-9%pxtem]+'/,
          `height="${heightMm}mm"`,
        );

      // Auto-inject missing xmlns and xmlns:xlink declarations to make it standalone compliant
      if (!source.match(/^<svg[^>]+xmlns="http:\/\/www\.w3\.org\/2000\/svg"/)) {
        source = source.replace(
          /^<svg/,
          '<svg xmlns="http://www.w3.org/2000/svg"',
        );
      }
      if (!source.match(/^<svg[^>]+"http:\/\/www\.w3\.org\/1999\/xlink"/)) {
        source = source.replace(
          /^<svg/,
          '<svg xmlns:xlink="http://www.w3.org/1999/xlink"',
        );
      }

      // Standalone SVG header definition
      source =
        '<?xml version="1.0" encoding="utf-8" standalone="no"?>\r\n' + source;

      // --- VALIDATION AND OVERLAP AUDIT PRE-SAVE ---
      const parseTest = new DOMParser().parseFromString(
        source,
        "image/svg+xml",
      );
      const xmlError = parseTest.querySelector("parsererror");
      if (xmlError) {
        console.error("SVG XML Syntax Validation Error:", xmlError.textContent);
        alert(`שגיאת מבנה/אוסף תגים בקובץ ה-SVG: ${xmlError.textContent}`);
        return;
      }

      console.log(
        `SVG validation passed successfully! Exporter size: ${widthMm}x${heightMm}mm.`,
      );

      const blob = new Blob([source], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `תווית_סימון_תזונתי_${recipeName || "מדבקה"}.svg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Error generating SVG download:", err);
    }
  };

  const renderInteractiveSvgLabel = () => {
    return renderSvgLabelFromProps({
      flatDims,
      recipeName,
      arabicName,
      isArabicEnabled,
      netWeight,
      totalWeight,
      isLiquid,
      isPrintIngredientsEnabled,
      ingredients,
      isIngredientInProductName,
      allergenUsage,
      containsAllergens,
      mayContainAllergens,
      allergens,
      isPrintPreparationInstructionsEnabled,
      recipeDescription,
      isPrintAllergensEnabled,
      isPrintLabelEnabled,
      allDisplayItems,
      displayServingSizes,
      getLabelValue,
      fopSugarOverride,
      sysHighSugar,
      sugarSvgContent,
      satFatSvgContent,
      fopSodiumOverride,
      sysHighSodium,
      fopSatFatOverride,
      sysHighSatFat,
      fopGreenSelected,
      greenSvgContent,
      isPrintKosherEnabled,
      kosherCertifications,
      kosherType,
      isPrintEntitiesEnabled,
      entities,
      isPrintExpirationEnabled,
      productionDate,
      isDateOmitedWithImprintText,
      bestBeforeDays,
      useByDays,
      shelfLifeAfterOpeningDays,
      selectedDeclarations,
      declarations,
      shelfLifeAiRecommendation,
      isPrintDeclarationsEnabled,
      svgRef,
      handleDownloadSVG,
    });
  };

  const OB_DELETED = () => {
    let currentY = 0;
    let lineSpacing = 0;
    let kosherLinesCombinedText = "";
    let wrapText = (t: string, m?: number) => [] as string[];
    let combinedEntitiesText = "";
    let expLinesCombined = "";
    let warningList = [] as string[];
    let othersList = [] as string[];
    let headerTitleY = 0;
    let headerArY = 0;
    let headerWeightY = 0;
    let headerLineY = 0;
    let showIngredients = false;
    let ingredientsLines = [] as string[];
    let ingredientsYValues = [] as number[];
    let renderFormattedTextLine = (
      line: string,
      x: number,
      y: number,
      keyPrefix: string,
      baseFontSize?: string,
      alignment?: string,
      fillColor?: string,
    ) => null;
    let showPrepInstructions = false;
    let prepInstructionsLines = [] as string[];
    let prepInstructionsYValues = [] as number[];
    let showAllergens = false;
    let allergenLines = [] as string[];
    let allergenYValues = [] as number[];
    let separatorBeforeTableY = 0 as any;
    let showTable = false;
    let activeDisplayRows = [] as any[];
    let tHeaderHeight = 0;
    let rowHeight = 0;
    let getColEndX = (i: number) => 0;
    let getColCenterX = (i: number) => 0;

    const tableTopY = 0;
    const tableTotalHeight = 0;
    const tableLeft = 24;
    const tableRight = 576;
    const tableWidth = tableRight - tableLeft; // 552
    const tableNutrientWidth = 320;
    const tableColsStartX = tableLeft + tableNutrientWidth; // 344
    const tableColsWidth = tableRight - tableColsStartX; // 232px for numeric columns

    // REDUCE BODY

    // Red Warning and Green stamps
    let stampsY = 0;
    const showSugar =
      fopSugarOverride !== null ? fopSugarOverride : sysHighSugar;
    const showSodium =
      fopSodiumOverride !== null ? fopSodiumOverride : sysHighSodium;
    const showSatFat =
      fopSatFatOverride !== null ? fopSatFatOverride : sysHighSatFat;
    const showGreen = fopGreenSelected;
    const hasStamps = showSugar || showSodium || showSatFat || showGreen;
    if (hasStamps) {
      stampsY = currentY;
      currentY += 92;
    }

    // Kosher
    let kosherY = 0;
    let kosherLines: string[] = [];
    const showKosher =
      isPrintKosherEnabled &&
      (kosherCertifications?.length > 0 || !!kosherType);
    if (showKosher) {
      kosherY = currentY;
      let typeText = "";
      if (kosherType === "parve") typeText = "כשר פרווה";
      if (kosherType === "dairy") typeText = "כשר חלבי";
      if (kosherType === "meat") typeText = "כשר בשרי";

      let kosherTextCombined = typeText
        ? `כשרות: <strong>${typeText}</strong>`
        : "כשרות:";
      if (kosherCertifications && kosherCertifications.length > 0) {
        kosherTextCombined += ` (${kosherCertifications.join(", ")})`;
      }
      kosherLinesCombinedText = kosherTextCombined;
      kosherLines = wrapText(kosherTextCombined, 60);
      kosherLines.forEach(() => {
        currentY += lineSpacing;
      });
      currentY += 8;
    }

    // Manufacturer
    let manufacturerY = 0;
    let manufacturerLines: string[] = [];
    const showEntities =
      isPrintEntitiesEnabled && entities && entities.length > 0;
    if (showEntities) {
      manufacturerY = currentY;
      const entityTexts: string[] = [];
      entities.forEach((e) => {
        let typeLabel = "";
        switch (e.type) {
          case "manufacturer":
            typeLabel = "יצרן";
            break;
          case "marketer":
            typeLabel = "משווק";
            break;
          case "importer":
            typeLabel = "יבואן";
            break;
          case "packer":
            typeLabel = "אורז";
            break;
          case "origin":
            typeLabel = "ארץ ייצור";
            break;
          default:
            typeLabel = "מידע נוסף";
        }
        entityTexts.push(
          `${typeLabel}: ${e.name}${e.address ? `, ${e.address}` : ""}`,
        );
      });
      combinedEntitiesText = "פרטי עסק: " + entityTexts.join(" | ");
      manufacturerLines = wrapText(combinedEntitiesText, 60);
      manufacturerLines.forEach(() => {
        currentY += lineSpacing;
      });
      currentY += 8;
    }

    // Expiration Details & Shelf Life
    let expirationY = 0;
    let expirationLines: string[] = [];
    const showExpiration = isPrintExpirationEnabled;
    if (showExpiration) {
      expirationY = currentY;
      const prodDateStr = isDateOmitedWithImprintText
        ? "התאריך מוטבע על גבי האריזה"
        : productionDate
          ? new Date(productionDate).toLocaleDateString("he-IL")
          : new Date().toLocaleDateString("he-IL");
      const prodDateObj = productionDate
        ? new Date(productionDate)
        : new Date();

      const addDays = (date: Date, days: number) => {
        const result = new Date(date);
        result.setDate(result.getDate() + days);
        return result.toLocaleDateString("he-IL");
      };

      let expText = "";
      if (isDateOmitedWithImprintText) {
        if (bestBeforeDays && bestBeforeDays > 0) {
          expText =
            "עדיף להשתמש לפני: <strong>התאריך מוטבע על גבי האריזה</strong>";
        } else {
          expText = "לשימוש עד: <strong>התאריך מוטבע על גבי האריזה</strong>";
        }
      } else if (useByDays && useByDays > 0) {
        expText = `לשימוש עד: <strong>${addDays(prodDateObj, useByDays)}</strong>`;
      } else if (bestBeforeDays && bestBeforeDays > 0) {
        expText = `עדיף להשתמש לפני: <strong>${addDays(prodDateObj, bestBeforeDays)}</strong>`;
      } else {
        expText = "לשימוש עד: <strong>____</strong>";
      }

      expLinesCombined = `תאריך ייצור: <strong>${prodDateStr}</strong> | ${expText}`;

      const shelfLifeKeywordsDef = [
        "קירור",
        "הקפאה",
        "יבש",
        "מוצל",
        "פתיחה",
        "תאריך",
        "תוקף",
        "אחסון",
        "טמפרטורה",
        "סגור",
      ];
      let shelfLifeDeclarations = selectedDeclarations
        .map((id) => declarations.find((d) => d.id === id)?.text || id)
        .filter((text) => shelfLifeKeywordsDef.some((kw) => text.includes(kw)));

      if (shelfLifeAfterOpeningDays && shelfLifeAfterOpeningDays > 0) {
        shelfLifeDeclarations.push(
          `מומלץ לצרוך בתוך ${shelfLifeAfterOpeningDays} ימים מהפתיחה`,
        );
      }
      if (shelfLifeAiRecommendation?.recommended_declarations) {
        shelfLifeAiRecommendation.recommended_declarations.forEach((dec) => {
          if (!shelfLifeDeclarations.includes(dec))
            shelfLifeDeclarations.push(dec);
        });
      }

      const uniqueDecs = Array.from(new Set(shelfLifeDeclarations));
      if (uniqueDecs.length > 0) {
        expLinesCombined += ` | תנאי אחסון: ${uniqueDecs.join(", ")}`;
      }

      expirationLines = wrapText(expLinesCombined, 60);
      expirationLines.forEach(() => {
        currentY += lineSpacing;
      });
      currentY += 8;
    }

    // Separator line after details
    let separatorAfterDetailsY = null;
    if (showKosher || showEntities || showExpiration) {
      separatorAfterDetailsY = currentY;
      currentY += 15;
    }

    // Warnings Box
    let warningBoxY = null;
    let warningBoxHeight = 0;
    let warningYValues: number[] = [];
    const showDeclarations =
      isPrintDeclarationsEnabled &&
      selectedDeclarations &&
      selectedDeclarations.length > 0;
    if (showDeclarations) {
      const warningKeywords = ["אזהרה", "חנק", "סכנה", "تحذير"];
      const kosherKeywords = [
        "כשר",
        "חלבי",
        "פרווה",
        "בשרי",
        "רבנות",
        'בד"צ',
        "חוג",
        "השגחת",
        "מהדרין",
      ];
      const shelfLifeKeywords = [
        "קירור",
        "הקפאה",
        "יבש",
        "מוצל",
        "פתיחה",
        "תאריך",
        "תוקף",
        "אחסון",
        "טמפרטורה",
        "סגור",
      ];

      warningList.length = 0;
      othersList.length = 0;

      selectedDeclarations.forEach((id) => {
        const decl = declarations.find((d) => d.id === id);
        let text = decl?.text || id;
        if (text === "אזהרה: סכנת חנק לילדים מתחת לגיל 5") {
          text = `${text} / تحذير: خطر الاختناق للأطفال دون سن 5 سنوات`;
        }

        if (warningKeywords.some((kw) => text.includes(kw))) {
          warningList.push(text);
        } else if (
          !kosherKeywords.some((kw) => text.includes(kw)) &&
          !shelfLifeKeywords.some((kw) => text.includes(kw))
        ) {
          othersList.push(text);
        }
      });

      if (warningList.length > 0) {
        warningBoxY = currentY;
        const padding = 12;
        const warningLineHeight = 16;
        warningBoxHeight =
          warningList.length * warningLineHeight + padding * 2 - 4;

        let startWarnTextY = warningBoxY + padding + 10;
        warningList.forEach(() => {
          warningYValues.push(startWarnTextY);
          startWarnTextY += warningLineHeight;
        });

        currentY += warningBoxHeight + 15;
      }
    }

    // Other declarations
    let othersLines: string[] = [];
    let othersYValues: number[] = [];
    if (showDeclarations && othersList.length > 0) {
      const othersTextCombined = "הצהרות נוספות: " + othersList.join(", ");
      othersLines = wrapText(othersTextCombined, 60);
      othersLines.forEach((_, idx) => {
        othersYValues.push(currentY);
        currentY += lineSpacing;
      });
      currentY += 10;
    }

    // Footer Text
    const footerY = currentY + 12;
    currentY = footerY + 20;

    const svgHeight = currentY + 10;

    const cleanSvgForEmbedding = (
      svgStr: string,
      width: number,
      height: number,
    ) => {
      if (!svgStr) return "";
      let cleaned = svgStr
        .replace(
          /width="[0-9%pxtem]+"|width='[0-9%pxtem]+'/g,
          `width="${width}"`,
        )
        .replace(
          /height="[0-9%pxtem]+"|height='[0-9%pxtem]+'/g,
          `height="${height}"`,
        );
      return cleaned;
    };

    const rawSvg = (
      <svg
        ref={svgRef}
        width="100%"
        height="100%"
        viewBox={`0 0 ${baseWidth} ${svgHeight}`}
        preserveAspectRatio="xMidYMin meet"
        fill="none"
        dir="ltr"
        className="w-full h-full font-sans"
        style={{
          fontFamily:
            "'Heebo', 'Rubik', 'Inter', 'Arial', 'Noto Sans Hebrew', sans-serif",
          backgroundColor: "#ffffff",
        }}
      >
        {/* Embedded styles for standalone export and vector rendering engines */}
        <style>
          {`
                @import url('https://fonts.googleapis.com/css2?family=Heebo:wght@400;500;700;900&family=Rubik:wght@400;500;700;900&family=Inter:wght@400;700;900&display=swap');
                svg {
                  font-family: 'Heebo', 'Rubik', 'Inter', 'Arial', 'Noto Sans Hebrew', sans-serif;
                }
              `}
        </style>

        {/* Bounding Box (Outer Sticker Border) */}
        <rect
          x="2"
          y="2"
          width={baseWidth - 4}
          height={svgHeight - 4}
          rx="12"
          fill="#ffffff"
          stroke="#000000"
          strokeWidth="3.5"
        />

        {/* Product Title */}
        <text
          x={baseWidth / 2}
          y={headerTitleY}
          textAnchor="middle"
          fontSize="20.8"
          fontWeight="700"
          fill="#000000"
        >
          {recipeName}
        </text>

        {/* Arabic Name if enabled */}
        {isArabicEnabled && arabicName && (
          <text
            x={baseWidth / 2}
            y={headerArY}
            textAnchor="middle"
            fontSize="13.2"
            fontWeight="400"
            fill="#666666"
          >
            {arabicName}
          </text>
        )}

        {/* Net Weight Display */}
        <text
          x={baseWidth / 2}
          y={headerWeightY}
          textAnchor="middle"
          fontSize="15.1"
          fontWeight="700"
          fill="#333333"
        >
          תכולה נטו: {netWeight || totalWeight} {isLiquid ? 'מ"ל' : "גרם"}
        </text>

        {/* Header Separator Line */}
        <line
          x1="24"
          y1={headerLineY}
          x2={baseWidth - 24}
          y2={headerLineY}
          stroke="#000000"
          strokeWidth="1.5"
        />

        {/* Ingredients Rendering */}
        {showIngredients &&
          ingredientsLines.map((line, idx) => {
            const lineY = ingredientsYValues[idx];
            return renderFormattedTextLine(
              line,
              baseWidth - 24,
              lineY,
              `ingredients-line-${idx}`,
              "12.1",
              "end",
            );
          })}

        {/* Preparation Instructions Rendering */}
        {showPrepInstructions &&
          prepInstructionsLines.map((line, idx) => {
            const lineY = prepInstructionsYValues[idx];
            return renderFormattedTextLine(
              line,
              baseWidth - 24,
              lineY,
              `prep-instructions-line-${idx}`,
              "12.1",
              "end",
            );
          })}

        {/* Allergens Rendering */}
        {showAllergens &&
          allergenLines.map((line, idx) => {
            const lineY = allergenYValues[idx];
            return renderFormattedTextLine(
              line,
              baseWidth - 24,
              lineY,
              `allergens-line-${idx}`,
              "12.1",
              "end",
              "#000000",
            );
          })}

        {/* Separator line if ingredients or allergens are printed */}
        {separatorBeforeTableY !== null && (
          <line
            x1="24"
            y1={separatorBeforeTableY}
            x2={baseWidth - 24}
            y2={separatorBeforeTableY}
            stroke="#000000"
            strokeWidth="1"
          />
        )}

        {/* Table Rendering */}
        {showTable && activeDisplayRows.length > 0 && (
          <g key="nutrition-facts-table-group">
            {/* Outer Table Card Rect */}
            <rect
              x={tableLeft}
              y={tableTopY}
              width={tableWidth}
              height={tableTotalHeight}
              fill="#ffffff"
              stroke="#000000"
              strokeWidth="1"
              rx="6"
            />

            {/* Table Header divider */}
            <line
              x1={tableLeft}
              y1={tableTopY + tHeaderHeight}
              x2={tableRight}
              y2={tableTopY + tHeaderHeight}
              stroke="#000000"
              strokeWidth="1"
            />

            {/* Left labels Column border */}
            <line
              x1={tableColsStartX}
              y1={tableTopY}
              x2={tableColsStartX}
              y2={tableTopY + tableTotalHeight}
              stroke="#000000"
              strokeWidth="1"
            />

            {/* Serving Column borders */}
            {displayServingSizes.map((_, idx) => {
              if (idx === 0) return null;
              const colX = getColEndX(idx);
              return (
                <line
                  key={`table-col-divider-${idx}`}
                  x1={colX}
                  y1={tableTopY}
                  x2={colX}
                  y2={tableTopY + tableTotalHeight}
                  stroke="#000000"
                  strokeWidth="1"
                />
              );
            })}

            {/* Column Headers Text */}
            <text
              x={tableColsStartX - 12}
              y={tableTopY + tHeaderHeight / 2 + 4}
              textAnchor="end"
              fontSize="13.2"
              fontWeight="700"
              fill="#000000"
            >
              סימון תזונתי
            </text>

            {displayServingSizes.map((colItem, idx) => {
              const colX = getColCenterX(idx);
              return (
                <text
                  key={`table-col-header-${idx}`}
                  x={colX}
                  y={tableTopY + tHeaderHeight / 2 + 4}
                  textAnchor="middle"
                  fontSize="11.3"
                  fontWeight="700"
                  fill="#000000"
                >
                  {colItem.label}
                </text>
              );
            })}

            {/* Row Data Cells */}
            {activeDisplayRows.map((req, rIdx) => {
              const rowTopY = tableTopY + tHeaderHeight + rIdx * rowHeight;
              const rowMidY = rowTopY + rowHeight / 2;

              const nutrient = ALL_NUTRIENTS.find(
                (n) => n.labelHe === req.item_he,
              );
              const labelAr = nutrient?.labelAr;
              const unitHe = translateUnit(req.unit);
              const labelHeStr = String(req.item_he).includes(`(${unitHe})`)
                ? String(req.item_he)
                : `${req.item_he}${unitHe ? ` (${unitHe})` : ""}`;
              const isChild = req.is_child;
              const isZebra = rIdx % 2 === 0;

              return (
                <g key={`table-row-${rIdx}`}>
                  {/* Zebra Background */}
                  {isZebra && (
                    <rect
                      x={tableLeft + 0.5}
                      y={rowTopY}
                      width={tableWidth - 1}
                      height={rowHeight}
                      fill="#fafafa"
                    />
                  )}

                  {/* Row bottom divider */}
                  {rIdx < activeDisplayRows.length - 1 && (
                    <line
                      x1={tableLeft}
                      y1={rowTopY + rowHeight}
                      x2={tableRight}
                      y2={rowTopY + rowHeight}
                      stroke={isChild ? "#e2e8f0" : "#a1a1aa"}
                      strokeWidth={isChild ? "0.5" : "1"}
                    />
                  )}

                  {/* Hebrew Name Label */}
                  <text
                    x={tableColsStartX - (isChild ? 24 : 12)}
                    y={rowMidY + (isArabicEnabled && labelAr ? -3 : 4)}
                    textAnchor="end"
                    fontSize="11.3"
                    fontWeight={isChild ? "400" : "700"}
                    fill={isChild ? "#444444" : "#000000"}
                  >
                    {isChild ? ` - ${labelHeStr}` : labelHeStr}
                  </text>

                  {/* Arabic Name Label (if enabled) */}
                  {isArabicEnabled && labelAr && (
                    <text
                      x={tableColsStartX - (isChild ? 24 : 12)}
                      y={rowMidY + 8}
                      textAnchor="end"
                      fontSize="8.5"
                      fontWeight="700"
                      fill="#666666"
                    >
                      {isChild
                        ? ` - ${labelAr} ${nutrient?.unitAr ? `(${nutrient.unitAr})` : ""}`
                        : `${labelAr} ${nutrient?.unitAr ? `(${nutrient.unitAr})` : ""}`}
                    </text>
                  )}

                  {/* Column Nutrients Values */}
                  {displayServingSizes.map((colItem, cIdx) => {
                    const val =
                      getLabelValue(req as LabelRequirement, colItem.size) ||
                      "-";
                    const isHighestWeightCol =
                      colItem.size === 100 && colItem.isAutomatic;
                    const colX = getColCenterX(cIdx);
                    return (
                      <text
                        key={`table-cell-val-${rIdx}-${cIdx}`}
                        x={colX}
                        y={rowMidY + 4}
                        textAnchor="middle"
                        fontSize="11.3"
                        fontWeight={isHighestWeightCol ? "700" : "400"}
                        fill="#000000"
                      >
                        {val}
                      </text>
                    );
                  })}
                </g>
              );
            })}
          </g>
        )}

        {/* Health Stamp Stickers */}
        {hasStamps && (
          <g key="stamps-group">
            {(() => {
              const stampList: string[] = [];
              if (showSugar) stampList.push("sugar");
              if (showSodium) stampList.push("sodium");
              if (showSatFat) stampList.push("satFat");
              if (showGreen) stampList.push("green");

              const numStamps = stampList.length;
              const stampWidth = 80;
              const stampGap = 15;
              const totalStampsWidth =
                numStamps * stampWidth + (numStamps - 1) * stampGap;
              const startStampsX = (baseWidth - totalStampsWidth) / 2;

              return stampList.map((stampType, idx) => {
                const stampX = startStampsX + idx * (stampWidth + stampGap);

                if (stampType === "sugar") {
                  return (
                    <g
                      key="stamp-sugar-embedded"
                      transform={`translate(${stampX}, ${stampsY})`}
                      dangerouslySetInnerHTML={{
                        __html: cleanSvgForEmbedding(sugarSvgContent, 80, 80),
                      }}
                    />
                  );
                }
                if (stampType === "sodium") {
                  return (
                    <svg
                      key="stamp-sodium-nested"
                      x={stampX}
                      y={stampsY}
                      width="80"
                      height="80"
                      viewBox="0 0 100 100"
                      style={{ direction: "rtl" }}
                    >
                      <circle cx="50" cy="50" r="46" fill="#e1251b" />
                      <circle cx="50" cy="50" r="28" fill="#ffffff" />
                      <path
                        id={`sodium-path-top-${idx}`}
                        d="M 12 50 A 38 38 0 0 1 88 50"
                        fill="none"
                      />
                      <path
                        id={`sodium-path-bottom-${idx}`}
                        d="M 88 50 A 38 38 0 0 1 12 50"
                        fill="none"
                      />
                      <text
                        fill="#ffffff"
                        fontSize="13"
                        fontWeight="900"
                        letterSpacing="0.5"
                      >
                        <textPath
                          href={`#sodium-path-top-${idx}`}
                          startOffset="50%"
                          textAnchor="middle"
                        >
                          נתרן
                        </textPath>
                      </text>
                      <text
                        fill="#ffffff"
                        fontSize="10.5"
                        fontWeight="900"
                        letterSpacing="0.2"
                      >
                        <textPath
                          href={`#sodium-path-bottom-${idx}`}
                          startOffset="50%"
                          textAnchor="middle"
                        >
                          בכמות גבוהה
                        </textPath>
                      </text>
                      <path
                        d="M 42,42 L 46,42 Q 50,38 54,42 L 58,42 L 61,64 Q 61,67 58,67 L 42,67 Q 39,67 39,64 Z"
                        fill="none"
                        stroke="#e1251b"
                        strokeWidth="2.5"
                      />
                      <path d="M 44,42 C 44,38 56,38 56,42 Z" fill="#e1251b" />
                      <circle cx="47" cy="40" r="1.2" fill="#ffffff" />
                      <circle cx="50" cy="39" r="1.2" fill="#ffffff" />
                      <circle cx="53" cy="40" r="1.2" fill="#ffffff" />
                      <line
                        x1="45"
                        y1="46"
                        x2="45"
                        y2="63"
                        stroke="#e1251b"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                      <line
                        x1="50"
                        y1="46"
                        x2="50"
                        y2="63"
                        stroke="#e1251b"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                      <line
                        x1="55"
                        y1="46"
                        x2="55"
                        y2="63"
                        stroke="#e1251b"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>
                  );
                }
                if (stampType === "satFat") {
                  return (
                    <g
                      key="stamp-satfat-embedded"
                      transform={`translate(${stampX}, ${stampsY})`}
                      dangerouslySetInnerHTML={{
                        __html: cleanSvgForEmbedding(satFatSvgContent, 80, 80),
                      }}
                    />
                  );
                }
                if (stampType === "green") {
                  if (greenSvgContent) {
                    return (
                      <g
                        key="stamp-green-embedded"
                        transform={`translate(${stampX}, ${stampsY})`}
                        dangerouslySetInnerHTML={{
                          __html: cleanSvgForEmbedding(greenSvgContent, 80, 80),
                        }}
                      />
                    );
                  }
                  return (
                    <image
                      key="stamp-green-img-fallback"
                      href="/green_stamp.svg"
                      x={stampX}
                      y={stampsY}
                      width="80"
                      height="80"
                    />
                  );
                }
                return null;
              });
            })()}
          </g>
        )}

        {/* Kosher info rendering */}
        {showKosher &&
          kosherLines &&
          kosherLines.map((line, idx) => {
            const yVal = kosherY + idx * lineSpacing;
            return renderFormattedTextLine(
              line,
              baseWidth - 24,
              yVal + 10,
              `kosher-line-${idx}`,
              "11.3",
              "end",
              "#047857",
            );
          })}

        {/* Manufacturer details rendering */}
        {showEntities &&
          manufacturerLines &&
          manufacturerLines.map((line, idx) => {
            const yVal = manufacturerY + idx * lineSpacing;
            return renderFormattedTextLine(
              line,
              baseWidth - 24,
              yVal + 10,
              `manufacturer-line-${idx}`,
              "10.5",
              "end",
              "#475569",
            );
          })}

        {/* Expiration Details rendering */}
        {showExpiration &&
          expirationLines &&
          expirationLines.map((line, idx) => {
            const yVal = expirationY + idx * lineSpacing;
            return renderFormattedTextLine(
              line,
              baseWidth - 24,
              yVal + 10,
              `expiration-line-${idx}`,
              "11.3",
              "end",
              "#222222",
            );
          })}

        {/* Details bottom separator */}
        {separatorAfterDetailsY !== null && (
          <line
            x1="24"
            y1={separatorAfterDetailsY}
            x2={baseWidth - 24}
            y2={separatorAfterDetailsY}
            stroke="#000000"
            strokeWidth="1"
          />
        )}

        {/* Warning list box rendering */}
        {warningBoxY !== null && (
          <g key="warning-box-group">
            <rect
              x="24"
              y={warningBoxY}
              width={baseWidth - 48}
              height={warningBoxHeight}
              fill="#FFF7F7"
              stroke="#ef4444"
              strokeWidth="1"
              rx="6"
            />
            {warningList.map((text, idx) => {
              const lineY = warningYValues[idx];
              const warningTextFormatted = `⚠️ אזהרה: ${text.startsWith("אזהרה:") || text.startsWith("אזהרה: ") ? text.replace(/^אזהרה:\s*/, "") : text}`;
              return renderFormattedTextLine(
                warningTextFormatted,
                baseWidth - 40,
                lineY,
                `warning-line-${idx}`,
                "11.3",
                "end",
                "#b91c1c",
              );
            })}
          </g>
        )}

        {/* Other declarations text rendering */}
        {othersLines.map((line, idx) => {
          const lineY = othersYValues[idx];
          return renderFormattedTextLine(
            line,
            baseWidth - 24,
            lineY,
            `other-line-${idx}`,
            "11.3",
            "end",
            "#222222",
          );
        })}

        {/* Closing credit text */}
        <text
          x={baseWidth / 2}
          y={footerY}
          textAnchor="middle"
          fontSize="9.5"
          fontWeight="400"
          fill="#999999"
        >
          * הערכים התזונתיים המוצהרים מחושבים אוטומטית בהתאמה לתקנות בריאות
          הציבור.
        </text>
      </svg>
    );

    const markup = (
      <div
        className="relative border border-stone-200 bg-white rounded-3xl p-6 sm:p-8 flex flex-col items-center shadow-lg select-none"
        style={{
          width: `${baseWidth}px`,
          maxWidth: "100%",
          boxSizing: "border-box",
        }}
      >
        {/* SVG Wrapper */}
        <div
          className="w-full flex justify-center"
          style={{
            width: "100%",
            height: "auto",
          }}
        >
          <div style={{ width: "100%", height: "auto" }}>{rawSvg}</div>
        </div>

        {/* Dynamic download SVG action */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
          <button
            onClick={handleDownloadSVG}
            className="flex items-center gap-2 px-6 py-3 bg-amber-600 hover:bg-amber-500 text-white rounded-2xl font-black text-xs sm:text-sm shadow-xl transition-all active:scale-95 duration-150 transform hover:-translate-y-0.5"
            title="הורדת קובץ SVG"
          >
            <Download className="w-4 h-4" />
            <span>שמור ושמור קובץ תמונה SVG 💾</span>
          </button>

          <div className="text-stone-400 text-[10px] font-black uppercase tracking-wider">
            רזולוציה וקטורית חדה ניתנת להגדלה אינסופית
          </div>
        </div>
      </div>
    );

    return { markup, rawSvg, svgHeight };
  };

  const handleExportSimulationPDF = async () => {
    const el = document.getElementById("sticker-simulation-box");
    if (!el) return;

    setIsSaving(true);
    try {
      const html2canvas = (await import("html2canvas")).default;
      const { jsPDF } = await import("jspdf");

      // Use html2canvas to capture the exact simulation box with extremely crisp high resolution
      const canvas = await html2canvas(el, {
        scale: 4, // 400% scale for premium vector-like print density
        useCORS: true,
        backgroundColor: "#ffffff",
        logging: false,
        onclone: (clonedDoc) => {
          // Sanitizer style injection inside html2canvas to ensure oklch fallback safely
          const styleOverride = clonedDoc.createElement("style");
          styleOverride.textContent = `
            :root, * {
              --background: #ffffff !important;
              --foreground: #0f172a !important;
              --card: #ffffff !important;
              --card-foreground: #0f172a !important;
              --border: #e2e8f0 !important;
              --input: #e2e8f0 !important;
            }
          `;
          clonedDoc.head.appendChild(styleOverride);

          // Deep clean styles with oklch to prevent crashing/warnings
          const styles = clonedDoc.querySelectorAll("style");
          styles.forEach((s) => {
            if (
              s.textContent?.includes("oklch") ||
              s.textContent?.includes("oklab")
            ) {
              s.textContent = s.textContent
                .replace(/oklch\s*\([^)]+\)/g, "#1e293b")
                .replace(/oklab\s*\([^)]+\)/g, "#1e293b");
            }
          });

          const elementsWithInlineStyle = clonedDoc.querySelectorAll("[style]");
          elementsWithInlineStyle.forEach((innerEl) => {
            const styleAttr = innerEl.getAttribute("style") || "";
            if (styleAttr.includes("oklch") || styleAttr.includes("oklab")) {
              innerEl.setAttribute(
                "style",
                styleAttr
                  .replace(/oklch\s*\([^)]+\)/g, "#1e293b")
                  .replace(/oklab\s*\([^)]+\)/g, "#1e293b"),
              );
            }
          });
        },
      });

      const imgData = canvas.toDataURL("image/jpeg", 0.98);
      const widthMm = flatDims.width || 80;
      const heightMm = flatDims.height || 60;

      // Initialize PDF document with the EXACT custom packaging dimensions specified in the simulation
      const pdf = new jsPDF({
        orientation: widthMm > heightMm ? "l" : "p",
        unit: "mm",
        format: [widthMm, heightMm],
      });

      // Add image to cover the exact page
      pdf.addImage(imgData, "JPEG", 0, 0, widthMm, heightMm);
      pdf.save(
        `סימולציית_מדבקה_1-1_${widthMm}x${heightMm}mm_${Date.now()}.pdf`,
      );
    } catch (error) {
      console.error("Error generating simulation PDF:", error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadPDF = async () => {
    setIsSaving(true);
    try {
      console.log(
        "Starting high-fidelity client-side PDF generation with all details on full page...",
      );

      // Override local variables to always print complete information in the PDF as requested
      const isPrintAllergensEnabled = true;
      const isPrintIngredientsEnabled = true;
      const isPrintExpirationEnabled = true;
      const isPrintKosherEnabled = true;
      const isPrintDeclarationsEnabled = true;
      const isPrintEntitiesEnabled = true;
      const isPrintLabelEnabled = true;
      const isPrintPreparationInstructionsEnabled = true;

      const labelIngredients = ingredients.filter(
        (ing) => ing.showOnLabel !== false,
      );
      const processedGroups: {
        id: string;
        text: string;
        isAllergen: boolean;
        weight: number;
        isAdditiveGroup: boolean;
        role?: string;
      }[] = [];

      const additiveGroups: Record<string, any[]> = {};

      labelIngredients.forEach((ing) => {
        if (ing.isAdditive) {
          const role = ing.technologicalRole || "תוסף מזון";
          if (!additiveGroups[role]) {
            additiveGroups[role] = [];
          }
          additiveGroups[role].push(ing);
        } else {
          const isAllergen = Object.values(allergenUsage).some((usage: any) => {
            if (!usage || !usage.contains) return false;
            if (typeof usage.contains.has === "function") {
              return usage.contains.has(ing.nameHe);
            }
            if (typeof usage.contains.includes === "function") {
              return usage.contains.includes(ing.nameHe);
            }
            return false;
          });
          const needsQid =
            ing.showQidOnLabel !== undefined
              ? ing.showQidOnLabel
              : isIngredientInProductName
                ? isIngredientInProductName(ing.nameHe)
                : false;
          const qidBase = netWeight && netWeight > 0 ? netWeight : totalWeight;
          const qidPct = Math.round((ing.weight / (qidBase || 1)) * 100);
          const qidValue = needsQid ? ` (${qidPct}%)` : "";

          let subText = "";
          if (ing.subIngredients && ing.subIngredients.length > 0) {
            subText = ` (${formatSubIngredientsPlain(ing.subIngredients, allergenUsage, isIngredientInProductName, containsAllergens, ing.nameHe)})`;
          }

          processedGroups.push({
            id: ing.instanceId,
            text: `${ing.nameHe}${qidValue}${subText}`,
            isAllergen,
            weight: ing.weight,
            isAdditiveGroup: false,
          });
        }
      });

      Object.entries(additiveGroups).forEach(([role, group], idx) => {
        const names = group
          .map((ing) => formatAdditiveName(ing.nameHe, ing.eNumber))
          .join(", ");

        const isAnyAllergen = group.some((ing) =>
          Object.values(allergenUsage).some((usage: any) => {
            if (!usage || !usage.contains) return false;
            if (typeof usage.contains.has === "function") {
              return usage.contains.has(ing.nameHe);
            }
            if (typeof usage.contains.includes === "function") {
              return usage.contains.includes(ing.nameHe);
            }
            return false;
          }),
        );
        const combinedWeight = group.reduce((sum, ing) => sum + ing.weight, 0);

        processedGroups.push({
          id: `additive-group-${idx}`,
          text: `${role} (${names})`,
          isAllergen: isAnyAllergen,
          weight: combinedWeight,
          isAdditiveGroup: true,
          role,
        });
      });

      const displayItemsForHtml = processedGroups.sort(
        (a, b) => b.weight - a.weight,
      );
      const ingredientsHtmlString = displayItemsForHtml
        .map((item, idx) => {
          return `<span style="font-weight: ${item.isAllergen ? "bold" : "normal"}">${item.text}</span>${idx < displayItemsForHtml.length - 1 ? ", " : "."}`;
        })
        .join("");

      const cleanContains = resolveLabelAllergenIds(
        containsAllergens,
        recipeName,
      );
      const cleanMayContain = resolveLabelAllergenIds(
        mayContainAllergens,
        recipeName,
      );

      const containsAllergensNames = cleanContains
        .map((id) => getAllergenDisplayNameHe(id, allergens))
        .join(", ");
      const mayContainAllergensNames = cleanMayContain
        .map((id) => getAllergenDisplayNameHe(id, allergens))
        .join(", ");

      const containsAllergensNamesAr = cleanContains
        .map((id) => getAllergenDisplayNameAr(id, allergens))
        .join(", ");
      const mayContainAllergensNamesAr = cleanMayContain
        .map((id) => getAllergenDisplayNameAr(id, allergens))
        .join(", ");

      // ALWAYS generate allergen warnings inside standard regulatory PDF if enabled
      let allergensHtml = "";
      if (isPrintAllergensEnabled) {
        const parts = [];
        if (cleanContains.length > 0 && containsAllergensNames) {
          if (isArabicEnabled && containsAllergensNamesAr) {
            parts.push(
              `<strong>מכיל / يحتوي على:</strong> <span style="font-weight: bold;">${containsAllergensNames} / ${containsAllergensNamesAr}</span>`,
            );
          } else {
            parts.push(
              `<strong>מכיל:</strong> <span style="font-weight: bold;">${containsAllergensNames}</span>`,
            );
          }
        }
        if (cleanMayContain.length > 0 && mayContainAllergensNames) {
          if (isArabicEnabled && mayContainAllergensNamesAr) {
            parts.push(
              `<strong>עלול להכיל / قد يحتوي على:</strong> ${mayContainAllergensNames} / ${mayContainAllergensNamesAr}`,
            );
          } else {
            parts.push(
              `<strong>עלול להכיל:</strong> ${mayContainAllergensNames}`,
            );
          }
        }
        if (parts.length > 0) {
          allergensHtml = parts.join("<br>");
        }
      }

      let ingredientsAndAllergensBox = "";
      const hasIngredientsToPrint =
        isPrintIngredientsEnabled && ingredients && ingredients.length > 0;
      const hasAllergensToPrint = isPrintAllergensEnabled && !!allergensHtml;

      const printedItems = allDisplayItems.filter((req) => {
        const val100 = getLabelValue(req as LabelRequirement, 100);
        return val100 !== null;
      });

      const showGreen = fopGreenSelected;
      const stampList: string[] = [];
      if (showSugar) stampList.push("sugar");
      if (showSodium) stampList.push("sodium");
      if (showSatFat) stampList.push("satFat");
      if (showGreen) stampList.push("green");

      let compScale = 1.0;
      let totalLinesEstimated = 0;

      // Title section
      totalLinesEstimated += 3;

      // Ingredients & Allergens
      if (hasIngredientsToPrint) {
        totalLinesEstimated += Math.ceil(ingredientsHtmlString.length / 85) + 1;
      }
      if (hasAllergensToPrint) {
        totalLinesEstimated += Math.ceil(allergensHtml.length / 85) + 0.5;
      }

      // Preparation instructions
      if (
        isPrintPreparationInstructionsEnabled &&
        recipeDescription &&
        recipeDescription.trim()
      ) {
        totalLinesEstimated += Math.ceil(recipeDescription.length / 85) + 1;
      }

      // Nutrition table
      if (isPrintLabelEnabled) {
        const visibleRowsCount = printedItems.length;
        totalLinesEstimated += visibleRowsCount * 1.15 + 2;
      }

      // Stamps
      if (isPrintFopEnabled && stampList.length > 0) {
        totalLinesEstimated += 4.5;
      }

      // Bottom Grid (expiry, kosher, declarations, entities)
      let bottomLines = 0;
      if (isPrintExpirationEnabled) bottomLines += 3;
      if (isPrintEntitiesEnabled && entities && entities.length > 0)
        bottomLines += entities.length * 1.5;
      if (
        isPrintKosherEnabled &&
        ((kosherCertifications && kosherCertifications.length > 0) ||
          !!kosherType)
      )
        bottomLines += 3;
      if (
        isPrintDeclarationsEnabled &&
        selectedDeclarations &&
        selectedDeclarations.length > 0
      )
        bottomLines += selectedDeclarations.length;

      totalLinesEstimated += Math.max(bottomLines, 4);

      console.log("Estimated content lines for PDF:", totalLinesEstimated);

      if (totalLinesEstimated > 60) {
        compScale = 0.64;
      } else if (totalLinesEstimated > 50) {
        compScale = 0.7;
      } else if (totalLinesEstimated > 42) {
        compScale = 0.76;
      } else if (totalLinesEstimated > 34) {
        compScale = 0.82;
      } else if (totalLinesEstimated > 26) {
        compScale = 0.9;
      } else if (totalLinesEstimated > 18) {
        compScale = 0.96;
      }

      if (hasIngredientsToPrint || hasAllergensToPrint) {
        ingredientsAndAllergensBox = `
          <div class="ingredients-container" style="border: 2.5px solid #000; padding: ${2.5 * compScale}mm ${3.5 * compScale}mm; border-radius: 4px; margin-bottom: ${3.5 * compScale}mm; font-size: ${Math.max(7.5, Math.round(9 * compScale))}pt; line-height: 1.35; background-color: #fafafa; word-break: break-all;">
            ${
              hasIngredientsToPrint
                ? `
            <div style="margin-bottom: ${hasAllergensToPrint ? `${1.5 * compScale}mm` : "0"};">
              <strong>רכיבים:</strong> ${ingredientsHtmlString}
            </div>
            `
                : ""
            }
            ${
              hasAllergensToPrint
                ? `
            <div style="${hasIngredientsToPrint ? `border-top: 1.5px solid #eaeaea; padding-top: ${1.5 * compScale}mm; margin-top: ${1.5 * compScale}mm;` : ""} color: #e1251b;">
              ${allergensHtml}
            </div>
            `
                : ""
            }
          </div>
        `;
      }

      const rowsHtml = printedItems
        .map((req, printIdx) => {
          const unitHe = translateUnit(req.unit);
          const nutrient = ALL_NUTRIENTS.find((n) => n.labelHe === req.item_he);
          const labelAr = nutrient?.labelAr || "";

          let extraSubHeaderRow = "";
          if (req.is_child) {
            const idx_in_all = allDisplayItems.findIndex(
              (item) => item.item_he === req.item_he,
            );
            const prevItems = allDisplayItems.slice(0, idx_in_all).reverse();
            const parent = prevItems.find((item) => !item.is_child);

            if (parent) {
              const prevPrintedItem =
                printIdx > 0 ? printedItems[printIdx - 1] : null;
              let prevPrintedItemParent = null;
              if (prevPrintedItem && prevPrintedItem.is_child) {
                const prev_idx_in_all = allDisplayItems.findIndex(
                  (item) => item.item_he === prevPrintedItem.item_he,
                );
                const prev_prevItems = allDisplayItems
                  .slice(0, prev_idx_in_all)
                  .reverse();
                prevPrintedItemParent = prev_prevItems.find(
                  (item) => !item.is_child,
                );
              }

              if (
                !prevPrintedItemParent ||
                prevPrintedItemParent.item_he !== parent.item_he
              ) {
                const parentName = String(parent.item_he);
                const headerText = parentName.includes("פחמימות")
                  ? "מתוכן:"
                  : "מתוכם:";
                const headerTextAr = "منها:";
                extraSubHeaderRow = `
                <tr class="sub-header-row" style="background-color: #f1f5f9;">
                  <td colspan="${displayServingSizes.length + 1}" style="border-bottom: 1.5px solid #000000; border-top: 1.5px solid #000000; padding: ${Math.max(2.5, Math.round(4.5 * compScale))}px ${Math.max(3.5, Math.round(6 * compScale))}px; font-weight: 950; font-size: ${Math.max(8, Math.round(10 * compScale))}pt; text-align: right; color: #000000;">
                    <strong style="font-weight: 950;">${headerText}</strong>
                    ${isArabicEnabled ? `<span style="font-size: ${Math.max(7, Math.round(8.5 * compScale))}pt; color: #475569; font-weight: normal; margin-right: 4px;">/ ${headerTextAr}</span>` : ""}
                  </td>
                </tr>
              `;
              }
            }
          }

          const colNameStyle = req.is_child
            ? `padding-right: ${Math.min(20, Math.max(10, Math.round(20 * compScale)))}px; font-weight: normal;`
            : `font-weight: bold; font-size: ${Math.max(8, Math.round(9.5 * compScale))}pt;`;

          const cellValues = displayServingSizes
            .map((colItem) => {
              const val =
                getLabelValue(req as LabelRequirement, colItem.size) || "-";
              const isBold = colItem.size === 100 && colItem.isAutomatic;
              return `<td class="col-val" style="border-bottom: 1px solid #ddd; ${req.is_child ? "" : "border-bottom: 1.5px solid #000;"} border-right: 1px solid #ddd; padding: ${Math.max(2, Math.round(4 * compScale))}px ${Math.max(3, Math.round(6 * compScale))}px; font-size: ${Math.max(7.5, Math.round(9 * compScale))}pt; text-align: center; ${isBold ? "font-weight: bold; background-color: #fafafa;" : ""}">${val}</td>`;
            })
            .join("");

          const rowHtml = `
          <tr class="${req.is_child ? "row-child" : "row-bold"}" style="${req.is_child ? "background-color: #fafaf9;" : "background-color: #ffffff;"}">
            <td class="col-name" style="border-bottom: 1px solid #ddd; ${req.is_child ? "" : "border-bottom: 1.5px solid #000;"} padding: ${Math.max(2, Math.round(4 * compScale))}px ${Math.max(3, Math.round(6 * compScale))}px; font-size: ${Math.max(7.5, Math.round(9 * compScale))}pt; text-align: right; line-height: 1.3; ${colNameStyle}">
              <div style="display: block;">
                <span>${req.item_he}${unitHe ? ` (${unitHe})` : ""}</span>
              </div>
              ${
                isArabicEnabled && labelAr
                  ? `
              <div style="font-size: ${Math.max(7, Math.round(8 * compScale))}pt; color: #555; font-family: 'Assistant', sans-serif; margin-top: 1px; line-height: 1.15; font-weight: normal;">
                ${labelAr} ${nutrient?.unitAr ? `(${nutrient.unitAr})` : ""}
              </div>
              `
                  : ""
              }
            </td>
            ${cellValues}
          </tr>
        `;

          return extraSubHeaderRow + rowHtml;
        })
        .join("");

      const colWidthPct = Math.round(56 / displayServingSizes.length);
      const nutritionHeaders = displayServingSizes
        .map((colItem) => {
          const label =
            typeof colItem === "number" ? `ל-100 גרם` : colItem.label;
          const labelAr = typeof colItem === "number" ? "لكل ١٠٠ غرام" : "";
          return `
          <th class="col-val" style="width: ${colWidthPct}%; border-bottom: 3px solid #000000; border-right: 1px solid #ddd; padding: ${Math.max(2.5, Math.round(5 * compScale))}px ${Math.max(3.5, Math.round(6 * compScale))}px; font-size: ${Math.max(8, Math.round(9.5 * compScale))}pt; font-weight: 900; text-align: center; background-color: #f1f5f9; line-height: 1.3;">
            <div>${label}</div>
            ${isArabicEnabled && labelAr ? `<div style="font-size: ${Math.max(7, Math.round(8 * compScale))}pt; color: #475569; font-weight: normal; font-family: 'Assistant', sans-serif; margin-top: 1px;">${labelAr}</div>` : ""}
          </th>
        `;
        })
        .join("");

      let stampsHtml = "";
      if (isPrintFopEnabled && stampList.length > 0) {
        stampsHtml += `
          <div class="stamps-row" style="text-align: center; margin: ${3 * compScale}mm 0; background-color: #ffffff; border: 1.5px dashed #cccccc; padding: ${2.5 * compScale}mm; border-radius: 8px;">
        `;
        stampList.forEach((stampType, idx) => {
          let scale = 1.0;
          if (stampType === "sugar") scale = fopSugarScale;
          if (stampType === "sodium") scale = fopSodiumScale;
          if (stampType === "satFat") scale = fopSatFatScale;
          if (stampType === "green") scale = fopGreenScale;

          const finalScale = scale * compScale;
          const stampWidth = Math.round(85 * finalScale);
          const stampHeight = Math.round(85 * finalScale);

          if (stampType === "sugar") {
            stampsHtml += `
              <div class="stamp-container" style="display: inline-block; width: ${stampWidth}px; height: ${stampHeight}px; margin: 0 ${Math.round(3 * compScale)}mm; vertical-align: top;">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" style="width: 100% !important; height: 100% !important; display: block; direction: rtl;">
                  <circle cx="50" cy="50" r="46" fill="#e1251b" />
                  <circle cx="50" cy="50" r="28" fill="#ffffff" />
                  <path id="sugar-path-top-pdf-${idx}" d="M 12 50 A 38 38 0 0 1 88 50" fill="none" />
                  <path id="sugar-path-bottom-pdf-${idx}" d="M 88 50 A 38 38 0 0 1 12 50" fill="none" />
                  <text fill="#ffffff" font-size="12" font-weight="900" letter-spacing="0.5">
                    <textPath href="#sugar-path-top-pdf-${idx}" startOffset="50%" text-anchor="middle">סוכר</textPath>
                  </text>
                  <text fill="#ffffff" font-size="9" font-weight="900" letter-spacing="0.2">
                    <textPath href="#sugar-path-bottom-pdf-${idx}" startOffset="50%" text-anchor="middle">בכמות גבוהה</textPath>
                  </text>
                  <path d="M 36,44 L 64,44" stroke="#e1251b" stroke-width="2.5" />
                  <path d="M 40,44 Q 50,62 60,44" fill="#e1251b" opacity="0.15" />
                  <circle cx="45" cy="40" r="1" fill="#e1251b" />
                  <circle cx="50" cy="39" r="1.5" fill="#e1251b" />
                  <circle cx="55" cy="40" r="1" fill="#e1251b" />
                </svg>
              </div>
            `;
          }
          if (stampType === "sodium") {
            stampsHtml += `
              <div class="stamp-container" style="display: inline-block; width: ${stampWidth}px; height: ${stampHeight}px; margin: 0 ${Math.round(3 * compScale)}mm; vertical-align: top;">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" style="width: 100% !important; height: 100% !important; display: block; direction: rtl;">
                  <circle cx="50" cy="50" r="46" fill="#e1251b" />
                  <circle cx="50" cy="50" r="28" fill="#ffffff" />
                  <path id="sodium-path-top-pdf-${idx}" d="M 12 50 A 38 38 0 0 1 88 50" fill="none" />
                  <path id="sodium-path-bottom-pdf-${idx}" d="M 88 50 A 38 38 0 0 1 12 50" fill="none" />
                  <text fill="#ffffff" font-size="12" font-weight="900" letter-spacing="0.5">
                    <textPath href="#sodium-path-top-pdf-${idx}" startOffset="50%" text-anchor="middle">נתרן</textPath>
                  </text>
                  <text fill="#ffffff" font-size="9" font-weight="900" letter-spacing="0.2">
                    <textPath href="#sodium-path-bottom-pdf-${idx}" startOffset="50%" text-anchor="middle">בכמות גבוהה</textPath>
                  </text>
                  <path d="M 42,42 L 46,42 Q 50,38 54,42 L 58,42 L 61,64 Q 61,67 58,67 L 42,67 Q 39,67 39,64 Z" fill="none" stroke="#e1251b" stroke-width="2.5" />
                  <path d="M 44,42 C 44,38 56,38 56,42 Z" fill="#e1251b" />
                  <circle cx="47" cy="40" r="1.2" fill="#ffffff" />
                  <circle cx="50" cy="39" r="1.2" fill="#ffffff" />
                  <circle cx="53" cy="40" r="1.2" fill="#ffffff" />
                  <line x1="45" y1="46" x2="45" y2="63" stroke="#e1251b" stroke-width="2" stroke-linecap="round" />
                  <line x1="50" y1="46" x2="50" y2="63" stroke="#e1251b" stroke-width="2" stroke-linecap="round" />
                  <line x1="55" y1="46" x2="55" y2="63" stroke="#e1251b" stroke-width="2" stroke-linecap="round" />
                </svg>
              </div>
            `;
          }
          if (stampType === "satFat") {
            stampsHtml += `
              <div class="stamp-container" style="display: inline-block; width: ${stampWidth}px; height: ${stampHeight}px; margin: 0 ${Math.round(3 * compScale)}mm; vertical-align: top;">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" style="width: 100% !important; height: 100% !important; display: block; direction: rtl;">
                  <circle cx="50" cy="50" r="46" fill="#e1251b" />
                  <circle cx="50" cy="50" r="28" fill="#ffffff" />
                  <path id="fat-path-top-pdf-${idx}" d="M 12 50 A 38 38 0 0 1 88 50" fill="none" />
                  <path id="fat-path-bottom-pdf-${idx}" d="M 88 50 A 38 38 0 0 1 12 50" fill="none" />
                  <text fill="#ffffff" font-size="11" font-weight="900" letter-spacing="0.2">
                    <textPath href="#fat-path-top-pdf-${idx}" startOffset="50%" text-anchor="middle">שומן רווי</textPath>
                  </text>
                  <text fill="#ffffff" font-size="9" font-weight="900" letter-spacing="0.2">
                    <textPath href="#fat-path-bottom-pdf-${idx}" startOffset="50%" text-anchor="middle">בכמות גבוהה</textPath>
                  </text>
                  <path d="M 32,65 Q 50,65 68,65" stroke="#e1251b" stroke-width="3" stroke-linecap="round" />
                  <rect x="36" y="50" width="28" height="11" rx="2" fill="none" stroke="#e1251b" stroke-width="2.5" />
                  <path d="M 40,54 L 72,40 C 74,39 76,41 76,43 C 76,45 74,47 72,48 L 46,57 Z" fill="#e1251b" stroke="#ffffff" stroke-width="0.5" />
                </svg>
              </div>
            `;
          }
          if (stampType === "green") {
            stampsHtml += `
              <div class="stamp-container" style="display: inline-block; width: ${stampWidth}px; height: ${stampHeight}px; margin: 0 ${Math.round(3 * compScale)}mm; vertical-align: top;">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" style="width: 100% !important; height: 100% !important; display: block; direction: rtl;">
                  <circle cx="50" cy="50" r="46" fill="#008a45" />
                  <circle cx="50" cy="50" r="28" fill="#ffffff" />
                  <path id="green-path-top-pdf-${idx}" d="M 12 50 A 38 38 0 0 1 88 50" fill="none" />
                  <text fill="#ffffff" font-size="11" font-weight="900" letter-spacing="0.2">
                    <textPath href="#green-path-top-pdf-${idx}" startOffset="50%" text-anchor="middle">אפשר לקנות</textPath>
                  </text>
                  <path d="M 40 50 L 47 57 L 62 42" stroke="#008a45" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none" />
                </svg>
              </div>
            `;
          }
        });
        stampsHtml += `</div>`;
      }

      let datesBlock = "";
      if (isPrintExpirationEnabled) {
        const prodDate = productionDate ? new Date(productionDate) : new Date();
        const addDays = (date: Date, days: number) => {
          const result = new Date(date);
          result.setDate(result.getDate() + days);
          return result.toLocaleDateString("he-IL");
        };

        const hasUseBy = useByDays && useByDays > 0;
        const hasBestBefore = bestBeforeDays && bestBeforeDays > 0;

        const shelfLifeKeywords = [
          "קירור",
          "הקפאה",
          "יבש",
          "מוצל",
          "פתיחה",
          "תאריך",
          "תוקף",
          "אחסון",
          "טמפרטורה",
          "סגור",
        ];
        let shelfLifeDeclarations = selectedDeclarations
          .map((id) => declarations?.find((d) => d.id === id)?.text || id)
          .filter((text) => shelfLifeKeywords.some((kw) => text.includes(kw)));

        if (shelfLifeAfterOpeningDays && shelfLifeAfterOpeningDays > 0) {
          const openingText = `מומלץ לצרוך בתוך ${shelfLifeAfterOpeningDays} ימים מהפתיחה`;
          if (!shelfLifeDeclarations.includes(openingText))
            shelfLifeDeclarations.push(openingText);
        }

        const uniqueDecs = Array.from(new Set(shelfLifeDeclarations));
        const conditionText =
          uniqueDecs.length > 0
            ? `<div style="margin-top: ${1.5 * compScale}mm; color: #475569; font-size: ${Math.max(7.5, Math.round(9 * compScale))}pt;"><strong>אחסון / התנאים:</strong> ${uniqueDecs.join(", ")}</div>`
            : "";

        const dateLines = [];
        dateLines.push(
          `תאריך ייצור: <strong>${isDateOmitedWithImprintText ? "מוטבע על גבי האריזה / مطبوع على العبوة" : prodDate.toLocaleDateString("he-IL")}</strong>`,
        );

        if (isDateOmitedWithImprintText) {
          if (hasBestBefore) {
            dateLines.push(
              `עדיף להשתמש לפני: <strong>התאריך מוטבע על גבי האריזה / مطبوع על העבוة</strong>`,
            );
          } else if (hasUseBy) {
            dateLines.push(
              `לשימוש עד: <strong>התאריך מוטבע על גבי האריזה / مطبوع על העבוة</strong>`,
            );
          }
        } else {
          if (hasUseBy) {
            dateLines.push(
              `לשימוש עד / صالح للاستخدام حتى: <strong style="text-decoration: underline;">${addDays(prodDate, useByDays)}</strong>`,
            );
          } else if (hasBestBefore) {
            dateLines.push(
              `עדיף להשתמש לפני / يفضل استخدامه قبل: <strong style="text-decoration: underline;">${addDays(prodDate, bestBeforeDays)}</strong>`,
            );
          }
        }

        datesBlock = `
          <div>
            <strong style="color: #000; font-size: ${Math.max(8, Math.round(9.5 * compScale))}pt; border-bottom: 2px solid #000; display: inline-block; padding-bottom: ${0.5 * compScale}mm; margin-bottom: ${1.5 * compScale}mm;">תאריכים ותנאי אחסון:</strong>
            <div style="color: #111; font-size: ${Math.max(7.5, Math.round(9 * compScale))}pt; line-height: 1.4;">${dateLines.join("<br>")}</div>
            ${conditionText}
          </div>
        `;
      }

      let manufacturersLines = "";
      if (isPrintEntitiesEnabled && entities && entities.length > 0) {
        const eLines = entities
          .map((entity) => {
            let roleText = "יצרן:";
            if (entity.role === "manufacturer") roleText = 'מיוצר ע"י:';
            if (entity.role === "importer") roleText = "יבואן:";
            if (entity.role === "distributor") roleText = 'משווק ע"י:';

            const nameValue = entity.nameHe || entity.name || "שם פירמה";
            const addrValue = entity.addressHe || entity.address || "כתובת";
            return `<strong>${roleText}</strong> ${nameValue}, ${addrValue}`;
          })
          .join("<br>");

        manufacturersLines = `
          <div style="margin-top: ${2.5 * compScale}mm; border-top: 1px dashed #cbd5e1; padding-top: ${2 * compScale}mm;">
            <strong style="color: #000; font-size: ${Math.max(8, Math.round(9.5 * compScale))}pt; border-bottom: 2px solid #000; display: inline-block; padding-bottom: ${0.5 * compScale}mm; margin-bottom: ${1.5 * compScale}mm;">מידע על יצרן/כתובת:</strong>
            <div style="color: #111; font-size: ${Math.max(7.5, Math.round(9 * compScale))}pt; line-height: 1.35;">${eLines}</div>
          </div>
        `;
      }

      let kosherHtml = "";
      let typeTextHe = "";
      if (kosherType === "parve") typeTextHe = "כשר פרווה / حلال";
      if (kosherType === "dairy") typeTextHe = "כשר חלבי / حلال ألبان";
      if (kosherType === "meat") typeTextHe = "כשר בשרי / حلال لحوم";

      const hasCerts = kosherCertifications && kosherCertifications.length > 0;
      const hasType = !!kosherType;

      if (isPrintKosherEnabled && (hasCerts || hasType)) {
        let kosherDesc = typeTextHe
          ? `<span style="font-weight: 950; font-size: ${Math.max(8, Math.round(9.5 * compScale))}pt; background-color: #f1f5f9; padding: 1px 6px; border: 1px solid #cbd5e1; border-radius: 4px; display: inline-block; margin-bottom: ${1 * compScale}mm;">${typeTextHe}</span>`
          : "";
        if (hasCerts) {
          kosherDesc += `<div style="font-size: ${Math.max(7.5, Math.round(9 * compScale))}pt; color: #334155; font-style: italic;">בהשגחת: ${kosherCertifications.join(", ")}</div>`;
        }
        kosherHtml = `
          <div>
            <strong style="color: #0369a1; font-size: ${Math.max(8, Math.round(9.5 * compScale))}pt; border-bottom: 2px solid #0369a1; display: inline-block; padding-bottom: ${0.5 * compScale}mm; margin-bottom: ${1.5 * compScale}mm;">כשרות / الرקابة الشرعية:</strong>
            <div style="margin-top: 0.5mm;">${kosherDesc}</div>
          </div>
        `;
      }

      let declarationsBlock = "";
      if (
        isPrintDeclarationsEnabled &&
        selectedDeclarations &&
        selectedDeclarations.length > 0
      ) {
        const warningKeywords = ["אזהרה", "חנק", "סכנה", "تحذير"];
        const kosherKeywords = [
          "כשר",
          "חלבי",
          "פרווה",
          "בשרי",
          "רבנות",
          'בד"צ',
          "חוג",
          "השגחת",
          "מהדרין",
        ];
        const shelfLifeKeywords = [
          "קירור",
          "הקפאה",
          "יבש",
          "מוצל",
          "פתיחה",
          "תאריך",
          "תוקף",
          "אחסון",
          "טמפרטורה",
          "סגור",
        ];

        const warningsList: string[] = [];
        const configDeclarationsList: string[] = [];

        selectedDeclarations.forEach((id) => {
          const decl = declarations?.find((d) => d.id === id);
          let text = decl?.text || id;

          const CHOKING_HAZARD_HE = "אזהרה: סכנת חנק לילדים מתחת לגיל 5";
          const CHOKING_HAZARD_AR =
            "تحذير: خطر الاختناق للأطفال دون سن 5 سنوات";

          if (text === CHOKING_HAZARD_HE) {
            text = `${text} / ${CHOKING_HAZARD_AR}`;
          }

          if (warningKeywords.some((kw) => text.includes(kw))) {
            warningsList.push(text);
          } else if (
            !kosherKeywords.some((kw) => text.includes(kw)) &&
            !shelfLifeKeywords.some((kw) => text.includes(kw))
          ) {
            configDeclarationsList.push(text);
          }
        });

        let chokingWarningBox = "";
        if (warningsList.length > 0) {
          chokingWarningBox = `
            <div style="border: 2px solid #e1251b; padding: ${1.5 * compScale}mm; margin-bottom: ${2 * compScale}mm; text-align: center; font-weight: 900; font-size: ${Math.max(7.5, Math.round(9 * compScale))}pt; background-color: #fef2f2; color: #e1251b; border-radius: 4px; line-height: 1.3;">
              ⚠️ אזהרה: ${warningsList.join(", ")}
            </div>
          `;
        }

        let declarationLines = "";
        if (configDeclarationsList.length > 0) {
          declarationLines = configDeclarationsList
            .map((text) => `• ${text}`)
            .join("<br>");
        }

        if (chokingWarningBox || declarationLines) {
          declarationsBlock = `
            <div style="${kosherHtml ? `margin-top: ${3.5 * compScale}mm;` : ""}">
              <strong style="color: #000; font-size: ${Math.max(8, Math.round(9.5 * compScale))}pt; border-bottom: 2px solid #000; display: inline-block; padding-bottom: ${0.5 * compScale}mm; margin-bottom: ${1.5 * compScale}mm;">הצהרות סימון חובה:</strong>
              ${chokingWarningBox}
              ${declarationLines ? `<div style="color: #111; font-size: ${Math.max(7.5, Math.round(9 * compScale))}pt; line-height: 1.35;">${declarationLines}</div>` : ""}
            </div>
          `;
        }
      }

      let preparationInstructionsHtml = "";
      if (
        isPrintPreparationInstructionsEnabled &&
        recipeDescription &&
        recipeDescription.trim()
      ) {
        preparationInstructionsHtml = `
          <div style="border-top: 1px dashed #cbd5e1; padding-top: ${2.5 * compScale}mm; margin-top: ${3.5 * compScale}mm; font-size: ${Math.max(7.5, Math.round(9 * compScale))}pt; line-height: 1.45; text-align: right; color: #1e293b; margin-bottom: ${3.5 * compScale}mm;">
            <strong>הוראות שימוש:</strong> ${recipeDescription}
          </div>
        `;
      }

      // Create temporary layout container exactly matching dimensions (210mm x 297mm)
      const container = document.createElement("div");
      container.setAttribute("id", "pdf-export-container-a4");
      container.style.position = "absolute";
      container.style.left = "-9999px";
      container.style.top = "0";
      container.style.width = "210mm";
      container.style.height = "297mm";
      container.style.background = "#ffffff";
      container.style.boxSizing = "border-box";
      container.style.direction = "rtl";
      container.style.margin = "0";
      container.style.padding = "0";
      container.style.border = "none";

      const style = document.createElement("style");
      style.innerHTML = `
        @import url('https://fonts.googleapis.com/css2?family=Assistant:wght@400;600;700;800&family=Rubik:wght@400;500;700;900&display=swap');
        
        @page { 
          size: A4 portrait; 
          margin: 0; 
        }
        
        body {
          margin: 0 !important;
          padding: 0 !important;
          background-color: #ffffff;
        }

        * { 
          box-sizing: border-box !important; 
        }
        
        .pdf-label-container {
          background: white;
          border: 8px double #000000;
          padding: ${9 * compScale}mm ${12 * compScale}mm; /* Highly optimized padding to fit everything on a single elegant page! */
          width: 210mm;
          height: 297mm;
          box-sizing: border-box;
          font-size: ${9.5 * compScale}pt;
          line-height: 1.35;
          font-family: 'Rubik', 'Assistant', sans-serif !important;
          display: table;
          table-layout: fixed;
          overflow: hidden;
        }

        .pdf-title-section {
          width: 100%;
          border-bottom: 4px solid #000000;
          padding-bottom: ${3 * compScale}mm;
          margin-bottom: ${4 * compScale}mm;
          text-align: center;
        }
        
        .pdf-product-title {
          font-weight: 900;
          font-size: ${Math.max(13, Math.round(20 * compScale))}pt;
          margin: 0;
          color: #000000;
          line-height: 1.25;
        }
        
        .pdf-product-title-ar {
          font-family: 'Assistant', sans-serif;
          font-weight: 700;
          font-size: ${Math.max(10, Math.round(15 * compScale))}pt;
          color: #475569;
          margin-top: ${1.5 * compScale}mm;
          margin-bottom: 0;
          line-height: 1.25;
        }
        
        .pdf-net-weight {
          font-weight: 700;
          font-size: ${Math.max(8.5, Math.round(11.5 * compScale))}pt;
          color: #334155;
          margin-top: ${2.5 * compScale}mm;
        }
        
        .pdf-nutrition-table {
          width: 100%;
          border-collapse: collapse;
          border: 3px solid #000000;
          margin-bottom: ${4 * compScale}mm;
        }
        
        .pdf-col-component { width: 44%; }
        .pdf-col-val { text-align: center !important; }
        
        .pdf-stamp-container {
          display: inline-block;
          margin: 0 ${Math.round(3 * compScale)}mm;
          vertical-align: top;
        }
        
        .pdf-stamp-container svg {
          width: 100% !important;
          height: 100% !important;
          display: block;
        }
      `;
      container.appendChild(style);

      const printableHtml = `
        <div class="pdf-label-container">
          <div style="display: table-row; height: auto;">
            <div style="display: table-cell; padding-bottom: ${4 * compScale}mm; vertical-align: top;">
              <div class="pdf-title-section">
                <h1 class="pdf-product-title">${recipeName || "ללא שם"}</h1>
                ${isArabicEnabled && arabicName ? `<h2 class="pdf-product-title-ar">${arabicName}</h2>` : ""}
                <div class="pdf-net-weight">
                  תכולה נטו / المحتوى الصافي: ${netWeight || totalWeight} ${isLiquid ? 'מ"ל' : "גרם"}
                </div>
              </div>
              
              ${ingredientsAndAllergensBox}
              
              ${preparationInstructionsHtml}
              
              ${
                isPrintLabelEnabled
                  ? `
              <table class="pdf-nutrition-table">
                <thead>
                  <tr>
                    <th class="pdf-col-component" style="border-bottom: 3px solid #000000; padding: ${Math.max(3.5, Math.round(6 * compScale))}px ${Math.max(4.5, Math.round(8 * compScale))}px; font-size: ${Math.max(8, Math.round(9.5 * compScale))}pt; font-weight: 900; text-align: right; background-color: #f1f5f9; line-height: 1.3;">
                      <div>סימון תזונתי</div>
                      ${isArabicEnabled ? `<div style="font-size: ${Math.max(7, Math.round(8 * compScale))}pt; color: #475569; font-weight: normal; font-family: 'Assistant', sans-serif; margin-top: 1px;">بطاقة المعلومات الغذائية</div>` : ""}
                    </th>
                    ${nutritionHeaders}
                  </tr>
                </thead>
                <tbody>
                  ${rowsHtml}
                </tbody>
              </table>
              `
                  : ""
              }
            </div>
          </div>
          
          <div style="display: table-row; height: 1%;">
            <div style="display: table-cell; vertical-align: bottom;">
              ${stampsHtml}
              
              <table style="width: 100%; border-collapse: collapse; margin-top: ${4 * compScale}mm; border-top: 3.5px solid #000; padding-top: ${3 * compScale}mm; table-layout: fixed;">
                <tr>
                  <!-- Right Column (Dates, Storage, Manufacturers) -->
                  <td style="width: 50%; vertical-align: top; padding-left: ${5 * compScale}mm; border: none; text-align: right; font-size: ${Math.max(7.5, Math.round(9 * compScale))}pt; line-height: 1.45;">
                    ${datesBlock}
                    ${manufacturersLines}
                  </td>
                  <!-- Left Column (Kosher, Declarations) -->
                  <td style="width: 50%; vertical-align: top; padding-right: ${5 * compScale}mm; border-right: 2px solid #000000; border-left: none; border-top: none; border-bottom: none; text-align: right; font-size: ${Math.max(7.5, Math.round(9 * compScale))}pt; line-height: 1.45;">
                    ${kosherHtml}
                    ${declarationsBlock}
                  </td>
                </tr>
              </table>
              
              <div class="pdf-footer-section" style="text-align: center; font-size: ${Math.max(7, Math.round(8.5 * compScale))}pt; color: #334155; border-top: 1.5px dashed #cbd5e1; padding-top: ${3.5 * compScale}mm; margin-top: ${4.5 * compScale}mm; font-weight: bold;">
                תווית מזון תקנית בהתאמה לחוקי משרד הבריאות
                ${isArabicEnabled ? `<span class="ar-subtext" style="font-size: ${Math.max(6.5, Math.round(8 * compScale))}pt; color: #64748b; display: block; margin-top: 1mm; font-weight: normal;">ملصق غذائي متوافق مع لوائح وزارة الصحة</span>` : ""}
              </div>
            </div>
          </div>
        </div>
      `;

      const renderWrapper = document.createElement("div");
      renderWrapper.innerHTML = printableHtml;
      container.appendChild(renderWrapper);

      document.body.appendChild(container);

      const html2canvas = (await import("html2canvas")).default;
      const { jsPDF } = await import("jspdf");

      const canvas = await html2canvas(container, {
        scale: 3, // Premium high-density print factor
        useCORS: true,
        logging: false,
        backgroundColor: "#ffffff",
        onclone: (clonedDoc) => {
          const elem = clonedDoc.getElementById("pdf-export-container-a4");
          if (elem) {
            elem.style.left = "0";
          }

          // Comprehensive override of oklch-based Tailwind base vars so computed styles fallback safely
          const styleOverride = clonedDoc.createElement("style");
          styleOverride.textContent = `
            :root, * {
              --background: #ffffff !important;
              --foreground: #0f172a !important;
              --card: #ffffff !important;
              --card-foreground: #0f172a !important;
              --border: #e2e8f0 !important;
              --input: #e2e8f0 !important;
            }
          `;
          clonedDoc.head.appendChild(styleOverride);

          // Deep clean all stylesheets found in document
          const styles = clonedDoc.querySelectorAll("style");
          styles.forEach((s) => {
            if (
              s.textContent?.includes("oklch") ||
              s.textContent?.includes("oklab")
            ) {
              s.textContent = s.textContent
                .replace(/oklch\s*\([^)]+\)/g, "#1e293b")
                .replace(/oklab\s*\([^)]+\)/g, "#1e293b");
            }
          });

          // Inline styles scan & sanitize
          const elementsWithInlineStyle = clonedDoc.querySelectorAll("[style]");
          elementsWithInlineStyle.forEach((el) => {
            const styleAttr = el.getAttribute("style") || "";
            if (styleAttr.includes("oklch") || styleAttr.includes("oklab")) {
              el.setAttribute(
                "style",
                styleAttr
                  .replace(/oklch\s*\([^)]+\)/g, "#1e293b")
                  .replace(/oklab\s*\([^)]+\)/g, "#1e293b"),
              );
            }
          });

          // Also remove external stylesheet link references that might contain css modules or inline variables with oklch
          const links = clonedDoc.getElementsByTagName("link");
          for (let i = links.length - 1; i >= 0; i--) {
            const l = links[i];
            if (l.rel === "stylesheet") {
              l.remove();
            }
          }
        },
      });

      const imgData = canvas.toDataURL("image/jpeg", 1.0);

      const pdf = new jsPDF({
        orientation: "p",
        unit: "mm",
        format: "a4",
      });

      pdf.addImage(imgData, "JPEG", 0, 0, 210, 297);
      pdf.save(`תווית_רגולטורית_${recipeName || "מדבקה"}_${Date.now()}.pdf`);

      document.body.removeChild(container);
    } catch (fallbackError) {
      console.error("Fallback PDF generation failed:", fallbackError);
    } finally {
      setIsSaving(false);
    }
  };

  const getPrintDataJson = () => {
    const labelIngredients = ingredients.filter(
      (ing) => ing.showOnLabel !== false,
    );
    const processedGroups: {
      id: string;
      text: string;
      isAllergen: boolean;
      weight: number;
      isAdditiveGroup: boolean;
      role?: string;
    }[] = [];

    const additiveGroups: Record<string, any[]> = {};

    labelIngredients.forEach((ing) => {
      if (ing.isAdditive) {
        const role = ing.technologicalRole || "תוסף מזון";
        if (!additiveGroups[role]) {
          additiveGroups[role] = [];
        }
        additiveGroups[role].push(ing);
      } else {
        const isAllergen = Object.values(allergenUsage).some((usage: any) => {
          if (!usage || !usage.contains) return false;
          if (typeof usage.contains.has === "function") {
            return usage.contains.has(ing.nameHe);
          }
          if (typeof usage.contains.includes === "function") {
            return usage.contains.includes(ing.nameHe);
          }
          return false;
        });
        const needsQid =
          ing.showQidOnLabel !== undefined
            ? ing.showQidOnLabel
            : isIngredientInProductName
              ? isIngredientInProductName(ing.nameHe)
              : false;
        const qidBase = netWeight && netWeight > 0 ? netWeight : totalWeight;
        const qidPct = Math.round((ing.weight / (qidBase || 1)) * 100);
        const qidValue = needsQid ? ` (${qidPct}%)` : "";

        let subText = "";
        if (ing.subIngredients && ing.subIngredients.length > 0) {
          subText = ` (${formatSubIngredientsPlain(ing.subIngredients, allergenUsage, isIngredientInProductName, containsAllergens, ing.nameHe)})`;
        }

        processedGroups.push({
          id: ing.instanceId,
          text: `${ing.nameHe}${qidValue}${subText}`,
          isAllergen,
          weight: ing.weight,
          isAdditiveGroup: false,
        });
      }
    });

    Object.entries(additiveGroups).forEach(([role, group], idx) => {
      const names = group
        .map((ing) => formatAdditiveName(ing.nameHe, ing.eNumber))
        .join(", ");

      const isAnyAllergen = group.some((ing) =>
        Object.values(allergenUsage).some((usage: any) => {
          if (!usage || !usage.contains) return false;
          if (typeof usage.contains.has === "function") {
            return usage.contains.has(ing.nameHe);
          }
          if (typeof usage.contains.includes === "function") {
            return usage.contains.includes(ing.nameHe);
          }
          return false;
        }),
      );
      const combinedWeight = group.reduce((sum, ing) => sum + ing.weight, 0);

      processedGroups.push({
        id: `additive-group-${idx}`,
        text: `${role} (${names})`,
        isAllergen: isAnyAllergen,
        weight: combinedWeight,
        isAdditiveGroup: true,
        role,
      });
    });

    const displayItemsForJson = [...processedGroups].sort(
      (a, b) => b.weight - a.weight,
    );

    const cleanContains = resolveLabelAllergenIds(
      containsAllergens,
      recipeName || "",
    );
    const cleanMayContain = resolveLabelAllergenIds(
      mayContainAllergens,
      recipeName || "",
    );

    const containsAllergensNames = cleanContains.map((id) =>
      getAllergenDisplayNameHe(id, allergens),
    );
    const mayContainAllergensNames = cleanMayContain.map((id) =>
      getAllergenDisplayNameHe(id, allergens),
    );

    const containsAllergensNamesAr = cleanContains.map((id) =>
      getAllergenDisplayNameAr(id, allergens),
    );
    const mayContainAllergensNamesAr = cleanMayContain.map((id) =>
      getAllergenDisplayNameAr(id, allergens),
    );

    const prodDate = productionDate ? new Date(productionDate) : new Date();
    const hasUseBy = useByDays && useByDays > 0;
    const hasBestBefore = bestBeforeDays && bestBeforeDays > 0;
    const addDays = (date: Date, days: number) => {
      const result = new Date(date);
      result.setDate(result.getDate() + days);
      return result.toLocaleDateString("he-IL");
    };

    const formattedUseByStr = hasUseBy ? addDays(prodDate, useByDays) : null;
    const formattedBestBeforeStr = hasBestBefore
      ? addDays(prodDate, bestBeforeDays)
      : null;

    const showGreen = fopGreenSelected;
    const stampList: string[] = [];
    if (isPrintFopEnabled) {
      if (showSugar) stampList.push("sugar");
      if (showSodium) stampList.push("sodium");
      if (showSatFat) stampList.push("satFat");
      if (showGreen) stampList.push("green");
    }

    const svgStamps = stampList
      .map((stampType) => {
        if (stampType === "sugar") {
          return {
            type: "sugar",
            labelHe: "סוכר בכמות גבוהה",
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" style="direction: rtl;">
            <circle cx="50" cy="50" r="46" fill="#e1251b" />
            <circle cx="50" cy="50" r="28" fill="#ffffff" />
            <path id="sugar-path-top-json" d="M 12 50 A 38 38 0 0 1 88 50" fill="none" />
            <path id="sugar-path-bottom-json" d="M 88 50 A 38 38 0 0 1 12 50" fill="none" />
            <text fill="#ffffff" font-size="12" font-weight="900" letter-spacing="0.5">
              <textPath href="#sugar-path-top-json" startOffset="50%" text-anchor="middle">סוכר</textPath>
            </text>
            <text fill="#ffffff" font-size="9" font-weight="900" letter-spacing="0.2">
              <textPath href="#sugar-path-bottom-json" startOffset="50%" text-anchor="middle">בכמות גבוהה</textPath>
            </text>
            <path d="M 36,44 L 64,44" stroke="#e1251b" stroke-width="2.5" />
            <path d="M 40,44 Q 50,62 60,44" fill="#e1251b" opacity="0.15" />
            <circle cx="45" cy="40" r="1" fill="#e1251b" />
            <circle cx="50" cy="39" r="1.5" fill="#e1251b" />
            <circle cx="55" cy="40" r="1" fill="#e1251b" />
          </svg>`,
          };
        }
        if (stampType === "sodium") {
          return {
            type: "sodium",
            labelHe: "נתרן בכמות גבוהה",
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" style="direction: rtl;">
            <circle cx="50" cy="50" r="46" fill="#e1251b" />
            <circle cx="50" cy="50" r="28" fill="#ffffff" />
            <path id="sodium-path-top-json" d="M 12 50 A 38 38 0 0 1 88 50" fill="none" />
            <path id="sodium-path-bottom-json" d="M 88 50 A 38 38 0 0 1 12 50" fill="none" />
            <text fill="#ffffff" font-size="12" font-weight="900" letter-spacing="0.5">
              <textPath href="#sodium-path-top-json" startOffset="50%" text-anchor="middle">נתרן</textPath>
            </text>
            <text fill="#ffffff" font-size="9" font-weight="900" letter-spacing="0.2">
              <textPath href="#sodium-path-bottom-json" startOffset="50%" text-anchor="middle">בכמות גבוהה</textPath>
            </text>
            <path d="M 42,42 L 46,42 Q 50,38 54,42 L 58,42 L 61,64 Q 61,67 58,67 L 42,67 Q 39,67 39,64 Z" fill="none" stroke="#e1251b" stroke-width="2.5" />
            <path d="M 44,42 C 44,38 56,38 56,42 Z" fill="#e1251b" />
            <circle cx="47" cy="40" r="1.2" fill="#ffffff" />
            <circle cx="50" cy="39" r="1.2" fill="#ffffff" />
            <circle cx="53" cy="40" r="1.2" fill="#ffffff" />
            <line x1="45" y1="46" x2="45" y2="63" stroke="#e1251b" stroke-width="2" stroke-linecap="round" />
            <line x1="50" y1="46" x2="50" y2="63" stroke="#e1251b" stroke-width="2" stroke-linecap="round" />
            <line x1="55" y1="46" x2="55" y2="63" stroke="#e1251b" stroke-width="2" stroke-linecap="round" />
          </svg>`,
          };
        }
        if (stampType === "satFat") {
          return {
            type: "satFat",
            labelHe: "שומן רווי בכמות גבוהה",
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" style="direction: rtl;">
            <circle cx="50" cy="50" r="46" fill="#e1251b" />
            <circle cx="50" cy="50" r="28" fill="#ffffff" />
            <path id="fat-path-top-json" d="M 12 50 A 38 38 0 0 1 88 50" fill="none" />
            <path id="fat-path-bottom-json" d="M 88 50 A 38 38 0 0 1 12 50" fill="none" />
            <text fill="#ffffff" font-size="11" font-weight="900" letter-spacing="0.2">
              <textPath href="#fat-path-top-json" startOffset="50%" text-anchor="middle">שומן רווי</textPath>
            </text>
            <text fill="#ffffff" font-size="9" font-weight="900" letter-spacing="0.2">
              <textPath href="#fat-path-bottom-json" startOffset="50%" text-anchor="middle">בכמות גבוהה</textPath>
            </text>
            <path d="M 32,65 Q 50,65 68,65" stroke="#e1251b" stroke-width="3" stroke-linecap="round" />
            <rect x="36" y="50" width="28" height="11" rx="2" fill="none" stroke="#e1251b" stroke-width="2.5" />
            <path d="M 40,54 L 72,40 C 74,39 76,41 76,43 C 76,45 74,47 72,48 L 46,57 Z" fill="#e1251b" stroke="#ffffff" stroke-width="0.5" />
          </svg>`,
          };
        }
        if (stampType === "green") {
          return {
            type: "green",
            labelHe: "תו איכות ירוק",
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" style="direction: rtl;">
            <circle cx="50" cy="50" r="46" fill="#008a45" />
            <circle cx="50" cy="50" r="28" fill="#ffffff" />
            <path id="green-path-top-json" d="M 12 50 A 38 38 0 0 1 88 50" fill="none" />
            <text fill="#ffffff" font-size="11" font-weight="900" letter-spacing="0.2">
              <textPath href="#green-path-top-json" startOffset="50%" text-anchor="middle">אפשר לקנות</textPath>
            </text>
            <path d="M 40 50 L 47 57 L 62 42" stroke="#008a45" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none" />
          </svg>`,
          };
        }
        return null;
      })
      .filter(Boolean);

    const filteredDeclarations = selectedDeclarations.map((id) => {
      const decl = declarations?.find((d) => d.id === id);
      return decl?.text || id;
    });

    const activeKosherTypeLabel =
      kosherType === "parve"
        ? "כשר פרווה / حلال"
        : kosherType === "dairy"
          ? "כשר חלבי / حلال ألبان"
          : kosherType === "meat"
            ? "כשר בשרי / חلال لحומ"
            : "";

    return {
      product: {
        recipeName: recipeName || "",
        arabicName: arabicName || "",
        netWeight: netWeight || totalWeight,
        netWeightUnit: isLiquid ? 'מ"ל' : "ג'",
        isLiquid,
        isArabicEnabled,
      },
      exportMeta: {
        isStandardCompliant: true,
        compliesToIsraelMinistryOfHealth: true,
        timestamp: new Date().toISOString(),
      },
      printConfiguration: {
        isPrintIngredientsEnabled,
        isPrintLabelEnabled,
        isPrintFopEnabled,
        isPrintAllergensEnabled,
        isPrintDeclarationsEnabled,
        isPrintExpirationEnabled,
        isPrintKosherEnabled,
        isPrintEntitiesEnabled,
        isPrintPreparationInstructionsEnabled,
      },
      nutritionLabelValues: allDisplayItems.map((req) => {
        const itemHe = req.item_he;
        const unitHe = translateUnit(req.unit);
        const values = displayServingSizes.map((colItem) => {
          const sz = typeof colItem === "number" ? 100 : colItem.size;
          const lbl = typeof colItem === "number" ? "ל-100 גרם" : colItem.label;
          return {
            servingLabel: lbl,
            servingSize: sz,
            value: getLabelValue(req as LabelRequirement, sz) || "0",
          };
        });
        const nutrient = ALL_NUTRIENTS.find((n) => n.labelHe === itemHe);
        return {
          itemHe,
          itemAr: nutrient?.labelAr || "",
          unitHe,
          isChild: !!req.is_child,
          servingValues: values,
        };
      }),
      ingredientsAndAllergens: {
        rawIngredientsCount: ingredients.length,
        labelIngredients: displayItemsForJson.map((item) => ({
          displayName: item.text,
          weight: item.weight,
          isAllergen: item.isAllergen,
          isAdditive: item.isAdditiveGroup,
        })),
        allergens: {
          containsHe: containsAllergensNames.filter(Boolean),
          containsAr: containsAllergensNamesAr.filter(Boolean),
          mayContainHe: mayContainAllergensNames.filter(Boolean),
          mayContainAr: mayContainAllergensNamesAr.filter(Boolean),
        },
      },
      datesAndInstructions: {
        productionDate,
        isDateOmitedWithImprintText,
        useByDays: useByDays || null,
        bestBeforeDays: bestBeforeDays || null,
        useByDateStr: formattedUseByStr,
        bestBeforeDateStr: formattedBestBeforeStr,
        shelfLifeAfterOpeningDays: shelfLifeAfterOpeningDays || null,
        preparationInstructions: recipeDescription || "",
      },
      kosherAndBusiness: {
        kosherType: kosherType,
        kosherTypeLabelHe: activeKosherTypeLabel,
        kosherCertifications,
        entities: entities.map((e) => ({
          roleHe:
            e.role === "manufacturer"
              ? 'מיוצר ע"י'
              : e.role === "importer"
                ? "יבואן"
                : e.role === "distributor"
                  ? 'משווק ע"י'
                  : "עסק",
          name: e.nameHe || e.name,
          address: e.addressHe || e.address,
        })),
      },
      declarationsHe: filteredDeclarations,
      stamps: svgStamps,
    };
  };

  const handleDownloadJSON = () => {
    const jsonStr = JSON.stringify(getPrintDataJson(), null, 2);
    const blob = new Blob([jsonStr], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `נתוני_הדפסה_תווית_${recipeName || "חדשה"}_${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadHTML = () => {
    const printData = getPrintDataJson();
    const { recipeName, isArabicEnabled, arabicName, netWeight, isLiquid } =
      printData.product;

    // Calculate dynamic, customized stamp scaling on screens or printed pages
    const showSugar =
      fopSugarOverride !== null ? fopSugarOverride : sysHighSugar;
    const showSodium =
      fopSodiumOverride !== null ? fopSodiumOverride : sysHighSodium;
    const showSatFat =
      fopSatFatOverride !== null ? fopSatFatOverride : sysHighSatFat;
    const showGreen = fopGreenSelected;

    const baseMm = getFopRegulationsBaseMm();
    const getHtmlStampScale = (userScale: number) => {
      // Normal browser viewing size at 'scale: 1'
      return baseMm * userScale * 1 * 2.8;
    };

    let stampsListHtml = [];
    if (printData.printConfiguration.isPrintFopEnabled) {
      if (showSugar) {
        const size = getHtmlStampScale(fopSugarScale);
        const scaledSvg = sugarSvgContent
          .replace(
            /width="[0-9%pxtem]+"|width='[0-9%pxtem]+'/,
            `width="${size}"`,
          )
          .replace(
            /height="[0-9%pxtem]+"|height='[0-9%pxtem]+'/,
            `height="${size}"`,
          );
        stampsListHtml.push(
          `<div class="stamp-container-item" style="width: ${size}px; height: ${size}px;">${scaledSvg}</div>`,
        );
      }
      if (showSatFat) {
        const size = getHtmlStampScale(fopSatFatScale);
        const scaledSvg = satFatSvgContent
          .replace(
            /width="[0-9%pxtem]+"|width='[0-9%pxtem]+'/,
            `width="${size}"`,
          )
          .replace(
            /height="[0-9%pxtem]+"|height='[0-9%pxtem]+'/,
            `height="${size}"`,
          );
        stampsListHtml.push(
          `<div class="stamp-container-item" style="width: ${size}px; height: ${size}px;">${scaledSvg}</div>`,
        );
      }
      if (showSodium) {
        const size = getHtmlStampScale(fopSodiumScale);
        const sodiumSvg = `
        <svg width="${size}" height="${size}" viewBox="0 0 100 100" style="direction: rtl;">
          <circle cx="50" cy="50" r="46" fill="#e1251b" />
          <circle cx="50" cy="50" r="28" fill="#ffffff" />
          <path id="sodium-path-top-html" d="M 12 50 A 38 38 0 0 1 88 50" fill="none" />
          <path id="sodium-path-bottom-html" d="M 88 50 A 38 38 0 0 1 12 50" fill="none" />
          <text fill="#ffffff" font-size="13" font-weight="900" font-family="system-ui, -apple-system, Arial, sans-serif" letter-spacing="0.5">
            <textPath href="#sodium-path-top-html" startOffset="50%" text-anchor="middle">נתרן</textPath>
          </text>
          <text fill="#ffffff" font-size="10.5" font-weight="900" font-family="system-ui, -apple-system, Arial, sans-serif" letter-spacing="0.2">
            <textPath href="#sodium-path-bottom-html" startOffset="50%" text-anchor="middle">בכמות גבוהה</textPath>
          </text>
          <path d="M 42,42 L 46,42 Q 50,38 54,42 L 58,42 L 61,64 Q 61,67 58,67 L 42,67 Q 39,67 39,64 Z" fill="none" stroke="#e1251b" stroke-width="2.5" />
          <path d="M 44,42 C 44,38 56,38 56,42 Z" fill="#e1251b" />
          <circle cx="47" cy="40" r="1.2" fill="#ffffff" />
          <circle cx="50" cy="39" r="1.2" fill="#ffffff" />
          <circle cx="53" cy="40" r="1.2" fill="#ffffff" />
          <line x1="45" y1="46" x2="45" y2="63" stroke="#e1251b" stroke-width="2" stroke-linecap="round" />
          <line x1="50" y1="46" x2="50" y2="63" stroke="#e1251b" stroke-width="2" stroke-linecap="round" />
          <line x1="55" y1="46" x2="55" y2="63" stroke="#e1251b" stroke-width="2" stroke-linecap="round" />
        </svg>`;
        stampsListHtml.push(
          `<div class="stamp-container-item" style="width: ${size}px; height: ${size}px;">${sodiumSvg}</div>`,
        );
      }
      if (showGreen) {
        const size = getHtmlStampScale(fopGreenScale);
        let greenSvgText = "";
        if (greenSvgContent) {
          greenSvgText = greenSvgContent
            .replace(
              /width="[0-9%pxtem]+"|width='[0-9%pxtem]+'/g,
              `width="${size}"`,
            )
            .replace(
              /height="[0-9%pxtem]+"|height='[0-9%pxtem]+'/g,
              `height="${size}"`,
            );
        } else {
          greenSvgText = `
          <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100" style="direction: rtl;">
            <circle cx="50" cy="50" r="46" fill="#008a45" />
            <circle cx="50" cy="50" r="28" fill="#ffffff" />
            <path id="green-path-top-html" d="M 12 50 A 38 38 0 0 1 88 50" fill="none" />
            <text fill="#ffffff" font-size="11" font-weight="950" letter-spacing="0.2">
              <textPath href="#green-path-top-html" startOffset="50%" text-anchor="middle">אפשר לקנות</textPath>
            </text>
            <path d="M 40 50 L 47 57 L 62 42" stroke="#008a45" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none" />
          </svg>`;
        }
        stampsListHtml.push(
          `<div class="stamp-container-item" style="width: ${size}px; height: ${size}px;">${greenSvgText}</div>`,
        );
      }
    }

    let stampsHtml = "";
    if (stampsListHtml.length > 0) {
      stampsHtml = `
        <div class="stamps-row">
          ${stampsListHtml.join("")}
        </div>
      `;
    }

    // Ingredients & allergens box construction
    let ingredientsAndAllergensBox = "";
    const hasIngredientsToPrint =
      printData.printConfiguration.isPrintIngredientsEnabled &&
      printData.ingredientsAndAllergens.labelIngredients.length > 0;

    const ingredientsHtmlString =
      printData.ingredientsAndAllergens.labelIngredients
        .map((item, idx) => {
          return `<span style="font-weight: ${item.isAllergen ? "bold" : "normal"}">${item.displayName}</span>${idx < printData.ingredientsAndAllergens.labelIngredients.length - 1 ? ", " : "."}`;
        })
        .join("");

    let allergensHtml = "";
    const hasAllergensToPrint =
      printData.printConfiguration.isPrintAllergensEnabled &&
      (printData.ingredientsAndAllergens.allergens.containsHe.length > 0 ||
        printData.ingredientsAndAllergens.allergens.mayContainHe.length > 0);

    if (hasAllergensToPrint) {
      const parts = [];
      const containsHe =
        printData.ingredientsAndAllergens.allergens.containsHe.join(", ");
      const containsAr =
        printData.ingredientsAndAllergens.allergens.containsAr.join(", ");
      const mayContainHe =
        printData.ingredientsAndAllergens.allergens.mayContainHe.join(", ");
      const mayContainAr =
        printData.ingredientsAndAllergens.allergens.mayContainAr.join(", ");

      if (printData.ingredientsAndAllergens.allergens.containsHe.length > 0) {
        if (printData.product.isArabicEnabled && containsAr) {
          parts.push(
            `<strong>מכיל / يحتوي على:</strong> <span style="font-weight: bold;">${containsHe} / ${containsAr}</span>`,
          );
        } else {
          parts.push(
            `<strong>מכיל:</strong> <span style="font-weight: bold;">${containsHe}</span>`,
          );
        }
      }
      if (printData.ingredientsAndAllergens.allergens.mayContainHe.length > 0) {
        if (printData.product.isArabicEnabled && mayContainAr) {
          parts.push(
            `<strong>עלול להכיל / قد يحتوي على:</strong> ${mayContainHe} / ${mayContainAr}`,
          );
        } else {
          parts.push(`<strong>עלול להכיל:</strong> ${mayContainHe}`);
        }
      }
      if (parts.length > 0) {
        allergensHtml = parts.join("<br>");
      }
    }

    if (hasIngredientsToPrint || hasAllergensToPrint) {
      ingredientsAndAllergensBox = `
        <div class="ingredients-container" style="border: 1.5px solid #000; padding: 12px 16px; border-radius: 12px; margin-bottom: 16px; font-size: 10pt; line-height: 1.45; background-color: #fafafa; word-break: break-all;">
          ${
            hasIngredientsToPrint
              ? `
          <div style="margin-bottom: ${hasAllergensToPrint ? "8px" : "0"}; text-align: right;">
            <strong>רכיבים:</strong> ${ingredientsHtmlString}
          </div>
          `
              : ""
          }
          ${
            hasAllergensToPrint && allergensHtml
              ? `
          <div style="${hasIngredientsToPrint ? "border-top: 1.5px solid #eaeaea; padding-top: 8px; margin-top: 8px;" : ""} color: #e1251b; text-align: right;">
            ${allergensHtml}
          </div>
          `
              : ""
          }
        </div>
      `;
    }

    // Preparation instructions
    let preparationInstructionsHtml = "";
    if (
      printData.printConfiguration.isPrintPreparationInstructionsEnabled &&
      printData.datesAndInstructions.preparationInstructions.trim()
    ) {
      preparationInstructionsHtml = `
        <div class="preparation-instructions" style="border: 1.5px dashed #cbd5e1; padding: 12px 16px; border-radius: 12px; margin-bottom: 16px; font-size: 10pt; line-height: 1.5; text-align: right; color: #1e293b; background-color: #f8fafc; word-break: break-all;">
          <strong>הוראות שימוש:</strong> ${printData.datesAndInstructions.preparationInstructions}
        </div>
      `;
    }

    // Nutrition values table construction
    let nutritionTableHtml = "";
    if (
      printData.printConfiguration.isPrintLabelEnabled &&
      printData.nutritionLabelValues &&
      printData.nutritionLabelValues.length > 0
    ) {
      const colWidthPct = Math.round(
        56 / printData.nutritionLabelValues[0].servingValues.length,
      );
      const nutritionHeaders = printData.nutritionLabelValues[0].servingValues
        .map((colItem) => {
          const label = colItem.servingLabel;
          const labelAr = label === "ל-100 גרם" ? "لكل ١００ غرام" : "";
          return `
          <th class="col-val" style="width: ${colWidthPct}%; border-bottom: 3px solid #000000; border-right: 1px solid #ddd; padding: 10px 12px; font-size: 10pt; font-weight: 950; text-align: center; background-color: #f1f5f9; line-height: 1.3;">
            <div>${label}</div>
            ${printData.product.isArabicEnabled && labelAr ? `<div style="font-size: 8.5pt; color: #475569; font-weight: normal; font-family: 'Assistant', sans-serif; margin-top: 2px;">${labelAr}</div>` : ""}
          </th>
        `;
        })
        .join("");

      const rowsHtml = (printData.nutritionLabelValues as any[])
        .map((row: any) => {
          let namePrefix = "";
          if (row.isChild) {
            const itemHeStr = String(row.itemHe);
            const prefix =
              itemHeStr.includes("סוכרים") || itemHeStr.includes("חומצות שומן")
                ? "מתוכן:"
                : "מתוכם:";
            const prefixAr = "منها:";
            namePrefix = `<span style="font-weight: bold; color: #000; margin-left: 4px;">${prefix}</span>`;
            if (printData.product.isArabicEnabled) {
              namePrefix += `<span style="font-size: 8.5pt; color: #555; font-weight: bold; margin-left: 4px;">(${prefixAr})</span> `;
            }
          }

          const colNameStyle = row.isChild
            ? "padding-right: 24px; font-weight: normal;"
            : "font-weight: bold; font-size: 10pt;";

          const cellValues = row.servingValues
            .map((colItem) => {
              const isBold = colItem.servingLabel === "ל-100 גרם";
              return `<td class="col-val" style="border-bottom: 1px solid #ddd; border-right: 1px solid #ddd; padding: 8px 12px; font-size: 10pt; text-align: center; ${isBold ? "font-weight: bold; background-color: #fafafa;" : ""}">${colItem.value}</td>`;
            })
            .join("");

          return `
          <tr style="${row.isChild ? "background-color: #fafaf9;" : "background-color: #ffffff;"}">
            <td style="border-bottom: 1px solid #ddd; padding: 8px 12px; font-size: 10pt; text-align: right; line-height: 1.35; ${colNameStyle}">
              <div style="display: block;">
                ${namePrefix}
                <span>${row.itemHe}${row.unitHe ? ` (${row.unitHe})` : ""}</span>
              </div>
              ${
                printData.product.isArabicEnabled && row.itemAr
                  ? `
              <div style="font-size: 8.5pt; color: #555; font-family: 'Assistant', sans-serif; margin-top: 2px; line-height: 1.2; font-weight: normal;">
                ${row.itemAr}
              </div>
              `
                  : ""
              }
            </td>
            ${cellValues}
          </tr>
        `;
        })
        .join("");

      nutritionTableHtml = `
        <table class="nutrition-table">
          <thead>
            <tr>
              <th class="col-component" style="width: 44%; border-bottom: 3px solid #000000; padding: 10px 12px; font-size: 10pt; font-weight: 900; text-align: right; background-color: #f1f5f9; line-height: 1.3;">
                <div>סימון תזונתי</div>
                ${printData.product.isArabicEnabled ? `<div style="font-size: 8.5pt; color: #475569; font-weight: normal; font-family: 'Assistant', sans-serif; margin-top: 2px;">بطاقة المعلومات الغذائية</div>` : ""}
              </th>
              ${nutritionHeaders}
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      `;
    }

    // Bottom block contents
    let datesBlock = "";
    if (printData.printConfiguration.isPrintExpirationEnabled) {
      const dateLines = [];
      dateLines.push(
        `תאריך ייצור: <strong>${printData.datesAndInstructions.isDateOmitedWithImprintText ? "מוטבע על גבי האריזה / مطبوع على العبوة" : new Date(printData.datesAndInstructions.productionDate).toLocaleDateString("he-IL")}</strong>`,
      );

      if (printData.datesAndInstructions.isDateOmitedWithImprintText) {
        if (printData.datesAndInstructions.bestBeforeDays) {
          dateLines.push(
            `עדיף להשתמש לפני: <strong>התאריך מוטבע על גבי האריזה / مطبوع على العבוة</strong>`,
          );
        } else if (printData.datesAndInstructions.useByDays) {
          dateLines.push(
            `לשימוש עד: <strong>התאריך מוטבע על גבי האריזה / مطبوع על העבוة</strong>`,
          );
        }
      } else {
        if (printData.datesAndInstructions.useByDateStr) {
          dateLines.push(
            `לשימוש עד / صالح للاستخدام حتى: <strong style="text-decoration: underline;">${printData.datesAndInstructions.useByDateStr}</strong>`,
          );
        } else if (printData.datesAndInstructions.bestBeforeDateStr) {
          dateLines.push(
            `עדיף להשתמש לפני / يفضل استخدامه לפני: <strong style="text-decoration: underline;">${printData.datesAndInstructions.bestBeforeDateStr}</strong>`,
          );
        }
      }

      let storageConditionsText = "";
      const shelfLifeKeywords = [
        "קירור",
        "הקפאה",
        "יבש",
        "מוצל",
        "פתיחה",
        "תאריך",
        "תוקף",
        "אחסון",
        "טמפרטורה",
        "סגור",
      ];
      const matchingDecs = printData.declarationsHe.filter((text) =>
        shelfLifeKeywords.some((kw) => text.includes(kw)),
      );

      if (printData.datesAndInstructions.shelfLifeAfterOpeningDays) {
        const openingText = `מומלץ לצרוך בתוך ${printData.datesAndInstructions.shelfLifeAfterOpeningDays} ימים מהפתיחה`;
        if (!matchingDecs.includes(openingText)) matchingDecs.push(openingText);
      }

      const uniqueDecs = Array.from(new Set(matchingDecs));
      if (uniqueDecs.length > 0) {
        storageConditionsText = `<div style="margin-top: 6px; color: #475569;"><strong>אחסון / התנאים:</strong> ${uniqueDecs.join(", ")}</div>`;
      }

      datesBlock = `
        <div style="margin-bottom: 12px;">
          <strong style="color: #000; font-size: 10pt; border-bottom: 2px solid #000; display: inline-block; padding-bottom: 2px; margin-bottom: 6px;">תאריכים ותנאי אחסון:</strong>
          <div style="color: #111; font-size: 9.5pt; line-height: 1.45; text-align: right;">${dateLines.join("<br>")}</div>
          ${storageConditionsText}
        </div>
      `;
    }

    let manufacturersLines = "";
    if (
      printData.printConfiguration.isPrintEntitiesEnabled &&
      printData.kosherAndBusiness.entities.length > 0
    ) {
      const eLines = printData.kosherAndBusiness.entities
        .map((entity) => {
          return `<strong>${entity.roleHe}:</strong> ${entity.name}, ${entity.address}`;
        })
        .join("<br>");

      manufacturersLines = `
        <div style="margin-top: 10px; border-top: 1px dashed #cbd5e1; padding-top: 8px; text-align: right;">
          <strong style="color: #000; font-size: 10pt; border-bottom: 2px solid #000; display: inline-block; padding-bottom: 2px; margin-bottom: 6px;">מידע על יצרן/כתובת:</strong>
          <div style="color: #111; font-size: 9.5pt; line-height: 1.4;">${eLines}</div>
        </div>
      `;
    }

    let kosherHtml = "";
    if (
      printData.printConfiguration.isPrintKosherEnabled &&
      (printData.kosherAndBusiness.kosherCertifications.length > 0 ||
        printData.kosherAndBusiness.kosherTypeLabelHe)
    ) {
      let kosherDesc = printData.kosherAndBusiness.kosherTypeLabelHe
        ? `<span style="font-weight: 950; font-size: 10pt; background-color: #f1f5f9; padding: 2px 8px; border: 1px solid #cbd5e1; border-radius: 4px; display: inline-block; margin-bottom: 4px;">${printData.kosherAndBusiness.kosherTypeLabelHe}</span>`
        : "";
      if (printData.kosherAndBusiness.kosherCertifications.length > 0) {
        kosherDesc += `<div style="font-size: 9.5pt; color: #334155; font-style: italic;">בהשגחת: ${printData.kosherAndBusiness.kosherCertifications.join(", ")}</div>`;
      }
      kosherHtml = `
        <div style="text-align: right; margin-bottom: 12px;">
          <strong style="color: #0369a1; font-size: 10pt; border-bottom: 2px solid #0369a1; display: inline-block; padding-bottom: 2px; margin-bottom: 6px;">כשרות / הרגולציה:</strong>
          <div style="margin-top: 2px;">${kosherDesc}</div>
        </div>
      `;
    }

    let declarationsBlock = "";
    if (
      printData.printConfiguration.isPrintDeclarationsEnabled &&
      printData.declarationsHe.length > 0
    ) {
      const warningKeywords = ["אזהרה", "חנק", "סכנה", "تحذير"];
      const kosherKeywords = [
        "כשר",
        "חלבי",
        "פרווה",
        "בשרי",
        "רבנות",
        'בד"צ',
        "חוג",
        "השגחת",
        "מהדרין",
      ];
      const shelfLifeKeywords = [
        "קירור",
        "הקפאה",
        "יבש",
        "מוצל",
        "פתיחה",
        "תאריך",
        "תוקף",
        "אחסון",
        "טמפרטורה",
        "סגור",
      ];

      const warningsList: string[] = [];
      const configDeclarationsList: string[] = [];

      printData.declarationsHe.forEach((text) => {
        if (warningKeywords.some((kw) => text.includes(kw))) {
          warningsList.push(text);
        } else if (
          !kosherKeywords.some((kw) => text.includes(kw)) &&
          !shelfLifeKeywords.some((kw) => text.includes(kw))
        ) {
          configDeclarationsList.push(text);
        }
      });

      let chokingWarningBox = "";
      if (warningsList.length > 0) {
        chokingWarningBox = `
          <div style="border: 2px solid #e1251b; padding: 1.5mm; margin-bottom: 2mm; text-align: center; font-weight: 900; font-size: 9pt; background-color: #fef2f2; color: #e1251b; border-radius: 4px; line-height: 1.3;">
            ⚠️ אזהרה: ${warningsList.join(", ")}
          </div>
        `;
      }

      let declarationLines = "";
      if (configDeclarationsList.length > 0) {
        declarationLines = configDeclarationsList
          .map((text) => `• ${text}`)
          .join("<br>");
      }

      if (chokingWarningBox || declarationLines) {
        declarationsBlock = `
          <div style="${kosherHtml ? "margin-top: 10px;" : ""} text-align: right;">
            <strong style="color: #000; font-size: 10pt; border-bottom: 2px solid #000; display: inline-block; padding-bottom: 2px; margin-bottom: 6px;">הצהרות סימון חובה:</strong>
            ${chokingWarningBox}
            ${declarationLines ? `<div style="color: #111; font-size: 9.5pt; line-height: 1.4;">${declarationLines}</div>` : ""}
          </div>
        `;
      }
    }

    const htmlPayload = `<!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>תווית סימון תזונתי בתצוגה רחבה - ${recipeName || "ללא שם"}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Assistant:wght@400;600;700;800&family=Rubik:wght@400;500;700;900&display=swap');
    
    * { 
      box-sizing: border-box !important; 
    }
    
    body {
      font-family: 'Rubik', 'Assistant', sans-serif;
      direction: rtl;
      padding: 30px 20px;
      margin: 0;
      background-color: #f1f5f9;
      color: #1e293b;
      display: flex;
      flex-direction: column;
      align-items: center;
      min-height: 100vh;
    }
    
    /* Interactive Toolbar styling */
    .toolbar {
      width: 100%;
      max-width: 1012px;
      background: #0f172a;
      color: white;
      padding: 18px 24px;
      border-radius: 20px;
      margin-bottom: 24px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -4px rgba(0,0,0,0.1);
      z-index: 100;
    }
    .toolbar-title {
      font-weight: 800;
      font-size: 15px;
      color: #10b981;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .toolbar-desc {
      color: #94a3b8;
      font-size: 11.5px;
      margin-top: 4px;
    }
    .toolbar-actions {
      display: flex;
      gap: 12px;
    }
    .btn {
      color: white;
      border: none;
      padding: 10px 18px;
      border-radius: 10px;
      cursor: pointer;
      font-weight: bold;
      font-size: 12px;
      transition: all 0.2s;
      white-space: nowrap;
      display: flex;
      align-items: center;
      gap: 6px;
      text-decoration: none;
    }
    .btn-green { background: #10b981; }
    .btn-green:hover { background: #059669; }
    .btn-blue { background: #3b82f6; }
    .btn-blue:hover { background: #2563eb; }

    /* Wide Label Card styling representing exact "תצוגה רחבה" */
    .wide-label-card {
      background: white;
      border: 3px solid #000000;
      border-radius: 32px; 
      padding: 40px;
      width: 100%;
      max-width: 1012px;
      box-sizing: border-box;
      box-shadow: 0 20px 25px -5px rgba(0,0,0,0.05), 0 8px 10px -6px rgba(0,0,0,0.05);
      font-size: 10pt;
      line-height: 1.5;
      display: flex;
      flex-direction: column;
      gap: 24px;
    }
    
    .header-section {
      border-bottom: 4px solid #000000;
      padding-bottom: 20px;
      margin-bottom: 10px;
      text-align: right;
    }
    
    .product-title {
      font-weight: 900;
      font-size: 24pt;
      margin: 0;
      color: #000000;
      line-height: 1.25;
    }
    
    .product-title-ar {
      font-family: 'Assistant', sans-serif;
      font-weight: 700;
      font-size: 18pt;
      color: #475569;
      margin-top: 6px;
      margin-bottom: 0;
      line-height: 1.25;
    }
    
    .net-weight {
      font-weight: 700;
      font-size: 13pt;
      color: #334155;
      margin-top: 10px;
    }
    
    .nutrition-table {
      width: 100%;
      border-collapse: collapse;
      border: 3.5px solid #000000;
      margin-bottom: 16px;
    }
    
    .col-component { width: 44%; }
    .col-val { text-align: center !important; }
    
    .stamps-row {
      text-align: center;
      margin-top: 15px;
      margin-bottom: 20px;
      display: flex;
      justify-content: center;
      gap: 18px;
      flex-wrap: wrap;
      align-items: center;
      width: 100%;
    }
    
    .stamp-container-item {
      display: inline-block;
      vertical-align: middle;
      border-radius: 50%;
      background: white;
      transition: transform 0.2s;
    }
    .stamp-container-item:hover {
      transform: scale(1.05);
    }
    
    .stamp-container-item svg {
      width: 100% !important;
      height: 100% !important;
      display: block;
    }

    .footer-metadata-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 16px;
      border-top: 3.5px solid #000;
      padding-top: 20px;
    }
    
    .footer-col {
      vertical-align: top;
      text-align: right;
      font-size: 9.5pt;
      line-height: 1.55;
    }
    .footer-col-right {
      width: 50%;
      padding-left: 24px;
    }
    .footer-col-left {
      width: 50%;
      padding-right: 24px;
      border-right: 2.5px solid #000000;
    }

    .footer-regulatory-section {
      text-align: center;
      font-size: 9pt;
      color: #475569;
      border-top: 1.5px dashed #cbd5e1;
      padding-top: 12px;
      margin-top: 20px;
      font-weight: bold;
    }

    /* Print styles */
    @media print {
      body {
        background-color: transparent !important;
        padding: 0 !important;
        margin: 0 !important;
        display: block !important;
      }
      .toolbar {
        display: none !important;
      }
      .wide-label-card {
        border-radius: 0 !important;
        border: none !important;
        box-shadow: none !important;
        padding: 0 !important;
        max-width: 100% !important;
      }
      .footer-col-left {
        border-right: 2.5px solid #000000 !important;
      }
    }
  </style>
</head>
<body>

  <!-- Premium Interactive Tools - Hidden during print layout -->
  <div class="toolbar">
    <div>
      <div class="toolbar-title">
        <span>חלונית תצוגה מורחבת (תצוגה רחבה) ⚡</span>
      </div>
      <div class="toolbar-desc">קובץ זה מציג את התווית שעיצבת בדיוק רב בפורמט "תצוגה רחבה" כולל מדבקות מאושרות בקנה המידה המדויק שלהן.</div>
    </div>
    <div class="toolbar-actions">
      <button onclick="window.print()" class="btn btn-blue">הדפס / שמור כ-PDF 🖨️</button>
      <button onclick="downloadEmbeddedJson()" class="btn btn-green">הורד קובץ נתוני JSON 📂</button>
    </div>
  </div>

  <!-- Main Wide View Component Card -->
  <div class="wide-label-card">
    <div class="header-section">
      <h1 class="product-title">${recipeName || "ללא שם"}</h1>
      ${isArabicEnabled && arabicName ? `<h2 class="product-title-ar">${arabicName}</h2>` : ""}
      <div class="net-weight">
        תכולה נטו / المحتوى الصافي: ${netWeight || totalWeight} ${isLiquid ? 'מ"ל' : "גרם"}
      </div>
    </div>
    
    ${ingredientsAndAllergensBox}
    
    ${preparationInstructionsHtml}
    
    ${nutritionTableHtml}
    
    ${stampsHtml}
    
    <table class="footer-metadata-table">
      <tr>
        <!-- Right Column (Dates, Storage, Manufacturers) -->
        <td class="footer-col footer-col-right">
          ${datesBlock}
          ${manufacturersLines}
        </td>
        <!-- Left Column (Kosher, Declarations) -->
        <td class="footer-col footer-col-left">
          ${kosherHtml}
          ${declarationsBlock}
        </td>
      </tr>
    </table>
    
    <div class="footer-regulatory-section">
      תווית מזון תקנית מורחבת בהתאמה מלאה לחוקי משרד הבריאות
      ${isArabicEnabled ? `<div style="font-size: 8.5pt; color: #64748b; display: block; margin-top: 4px; font-weight: normal;">ملصق غذائي متوافق تمامًا مع لوائح وزارة الصحة</div>` : ""}
    </div>
  </div>

  <!-- Embedded Premium Regulatory JSON Data -->
  <script id="label-print-data" type="application/json">
    ${JSON.stringify(getPrintDataJson(), null, 2)}
  </script>

  <script>
    function downloadEmbeddedJson() {
      const raw = document.getElementById("label-print-data").textContent;
      const blob = new Blob([raw], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "נתוני_הדפסה_תווית_${recipeName || "מדבקה"}.json";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  </script>
</body>
</html>`;

    const blob = new Blob([htmlPayload], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `תווית_מזון_רחבה_${recipeName || "חדשה"}_${Date.now()}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const translateUnit = (unit: string) => {
    const unitMap: Record<string, string> = {
      kcal: "קלוריות",
      g: "גרם",
      mg: 'מ"ג',
      mcg: 'מק"ג',
      teaspoons: "כפיות",
      various: "",
      'קק"ל': "קלוריות",
      מיליגרם: 'מ"ג',
      מיקרוגרם: 'מק"ג',
      גרם: "גרם",
    };
    return unitMap[unit] || unit;
  };

  return (
    <div
      className="flex flex-col gap-6 sm:gap-8 w-full max-w-full transition-all duration-500 mx-auto px-2 sm:px-6"
      dir="rtl"
    >
      {/* Label Management Center */}
      <div className="bg-[#002f5c] text-white rounded-3xl sm:rounded-[3rem] border border-blue-900 shadow-xl shadow-blue-900/10 overflow-hidden">
        <div className="px-4 py-8 sm:px-12 sm:py-12 border-b border-blue-950 flex flex-col lg:flex-row items-center justify-between gap-6 sm:gap-8 bg-gradient-to-br from-[#002f5c] to-blue-950">
          <div className="flex flex-col items-center text-center lg:flex-row lg:text-right gap-4 sm:gap-8">
            <div className="w-16 h-16 sm:w-24 sm:h-24 bg-white/10 border border-white/20 rounded-2xl sm:rounded-3xl flex items-center justify-center text-white shadow-2xl shrink-0 transform -rotate-3">
              <FileText className="w-8 h-8 sm:w-12 sm:h-12 text-blue-200" />
            </div>
            <div className="space-y-1 sm:space-y-2">
              <h4 className="text-xl sm:text-3xl font-black text-white tracking-tighter leading-tight">
                ניהול בנית תווית
              </h4>
              <div className="flex flex-col sm:flex-row items-center lg:items-start gap-2 sm:gap-4">
                <p className="text-[9px] sm:text-sm text-blue-200 font-bold uppercase tracking-wider sm:tracking-[0.2em]">
                  התאמת תצוגה וייצוא תווית 1:1 (PDF)
                </p>
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-2 bg-white/15 hover:bg-white/25 border border-white/10 px-3 py-1.5 rounded-full cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={isArabicEnabled}
                      onChange={(e) => {
                        setIsArabicEnabled(e.target.checked);
                        onArabicEnabledChange?.(e.target.checked);
                      }}
                      className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                    />
                    <span className="text-[10px] font-black text-white uppercase">
                      תרגום לערבית
                    </span>
                  </label>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence></AnimatePresence>

      {/* Hidden Print Content */}
      <div className="hidden">
        <div ref={printRef} style={{ direction: "rtl", width: "100%" }}>
          <div
            className="pdf-header"
            style={{ textAlign: "center", marginBottom: "20px" }}
          >
            <h1
              style={{
                fontSize: "24pt",
                fontWeight: "black",
                margin: "0 0 10px 0",
              }}
            >
              {recipeName}
            </h1>
            {isArabicEnabled && arabicName && (
              <h2
                style={{
                  fontSize: "18pt",
                  color: "#666",
                  margin: "0 0 10px 0",
                }}
              >
                {arabicName}
              </h2>
            )}
            <div
              style={{ fontSize: "16pt", fontWeight: "bold", color: "#333" }}
            >
              תכולה נטו: {netWeight || totalWeight} {isLiquid ? 'מ"ל' : "גרם"}
            </div>
          </div>

          <div style={{ marginBottom: "20px" }}>
            {renderIngredientsList(true, zoomLevel)}
            {renderAllergensList(true, zoomLevel)}
          </div>

          {isPrintLabelEnabled && (
            <div className="pdf-label-main">
              <div className="pdf-header">
                <div className="pdf-title">
                  סימון תזונתי{" "}
                  {isArabicEnabled && (
                    <span style={{ fontSize: "0.7em", color: "#666" }}>
                      / بطاقة المعلومات الغذائية
                    </span>
                  )}
                </div>
              </div>
              <table className="pdf-table">
                <thead>
                  <tr>
                    <th key="pdf-head-main" className="pdf-th">
                      <div style={{ display: "flex", flexDirection: "column" }}>
                        <span>סימון תזונתי</span>
                        {isArabicEnabled && (
                          <span
                            style={{
                              fontSize: "8pt",
                              color: "#666",
                              fontWeight: "normal",
                            }}
                          >
                            بطاقة المعلومات الغذائية
                          </span>
                        )}
                      </div>
                    </th>
                    {displayServingSizes.map((item, idx) => {
                      const size = typeof item === "number" ? item : item.size;
                      const label =
                        typeof item === "number" ? `ל-${size} ג'` : item.label;
                      return (
                        <th
                          key={`pdf-head-${size}-${idx}`}
                          className="pdf-th pdf-serving-col"
                        >
                          {label}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {allDisplayItems.map((req, idx) => {
                    const val100 = getLabelValue(req as LabelRequirement, 100);
                    if (val100 === null) return null;

                    const unitHe = translateUnit(req.unit);
                    const nutrient = ALL_NUTRIENTS.find(
                      (n) => n.labelHe === req.item_he,
                    );
                    const labelAr = nutrient?.labelAr;

                    return (
                      <tr
                        key={`pdf-nutr-${req.item_he}-${req.unit}-${idx}`}
                        className={`${req.is_child ? "pdf-row-child" : "pdf-row-bold"}`}
                      >
                        <td key="pdf-cell-name" className="pdf-td">
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "baseline",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                flexDirection: "column",
                              }}
                            >
                              {(() => {
                                // Add "מתוכם:" or "מתוכן:" for child nutrients
                                if (req.is_child) {
                                  // Find the parent to decide whether it's "מתוכם" (masculine - fats) or "מתוכן" (feminine - carbs)
                                  const idx_in_all = allDisplayItems.findIndex(
                                    (item) => item.item_he === req.item_he,
                                  );
                                  const prevItems = allDisplayItems
                                    .slice(0, idx_in_all)
                                    .reverse();
                                  const parent = prevItems.find(
                                    (item) => !item.is_child,
                                  );
                                  const isFirstChild = !prevItems[0]?.is_child;

                                  if (isFirstChild && parent) {
                                    const parentName = String(parent.item_he);
                                    const prefix = parentName.includes(
                                      "פחמימות",
                                    )
                                      ? "מתוכן:"
                                      : "מתוכם:";
                                    const prefixAr = "منها:";
                                    return (
                                      <div
                                        style={{
                                          display: "flex",
                                          alignItems: "center",
                                          gap: "6px",
                                          marginBottom: "4px",
                                        }}
                                      >
                                        <span
                                          style={{
                                            fontWeight: "bold",
                                            fontSize: "12pt",
                                            color: "#000",
                                          }}
                                        >
                                          {prefix}
                                        </span>
                                        {isArabicEnabled && (
                                          <span
                                            style={{
                                              fontSize: "11pt",
                                              color: "#666",
                                              fontWeight: "bold",
                                            }}
                                          >
                                            {prefixAr}
                                          </span>
                                        )}
                                      </div>
                                    );
                                  }
                                }
                                return null;
                              })()}
                              <span
                                style={{
                                  fontWeight: req.is_child ? "normal" : "bold",
                                }}
                              >
                                {String(req.item_he).includes(`(${unitHe})`)
                                  ? String(req.item_he)
                                  : `${req.item_he}${unitHe ? ` (${unitHe})` : ""}`}
                              </span>
                            </div>
                            {isArabicEnabled && labelAr && (
                              <span className="ar-text">
                                {labelAr}{" "}
                                {nutrient?.unitAr ? `(${nutrient.unitAr})` : ""}
                              </span>
                            )}
                          </div>
                        </td>
                        {displayServingSizes.map((item, sIdx) => {
                          const size =
                            typeof item === "number" ? item : item.size;
                          return (
                            <td
                              key={`pdf-val-${size}-${sIdx}`}
                              className="pdf-td pdf-serving-col"
                            >
                              <div className="pdf-serving-val">
                                {getLabelValue(req as LabelRequirement, size) ||
                                  "-"}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {renderFopStamps(true, zoomLevel)}
            </div>
          )}

          <div style={{ marginTop: `${30 * zoomLevel}px` }}>
            {renderKosherInfo(true, zoomLevel)}
            {renderManufacturerInfo(true, zoomLevel)}
            {renderShelfLifeLabelBlock(true, zoomLevel)}
            {renderCategorizedDeclarations(true, zoomLevel)}
          </div>

          {isPrintLabelEnabled && (
            <div
              className="pdf-footer"
              style={{
                marginTop: "40px",
                paddingTop: "20px",
                borderTop: "2px solid #000",
                textAlign: "center",
                fontSize: "10pt",
                fontStyle: "italic",
              }}
            >
              * הערכים המחושבים עשויים להשתנות בהתאם לתהליך הייצור, הבישול
              והתנאים הסביבתיים.
              <br />
              הופק באמצעות מערכת ניהול תוויות מזון מקצועית.
            </div>
          )}
        </div>
      </div>

      {/* Label Building Data Section */}
      <div
        id="label-building-data"
        className="bg-white rounded-[2rem] border border-stone-200 shadow-xl shadow-stone-100/50 p-6 sm:p-10 mt-8"
      >
        <div className="flex items-center gap-3 pb-6 border-b-2 border-stone-100 mb-8">
          <FileText className="w-7 h-7 text-emerald-600" />
          <h3 className="text-xl font-bold font-rubik text-stone-900">
            תצוגה מקדימה לתווית
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Ingredients List Preview */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-stone-400" />
                <h5 className="text-[11px] font-black text-stone-600 uppercase tracking-widest">
                  הדפסת רשימת רכיבים
                </h5>
              </div>
              <label className="flex items-center gap-2 cursor-pointer group">
                <div className="relative">
                  <input
                    type="checkbox"
                    checked={isPrintIngredientsEnabled}
                    onChange={(e) =>
                      setIsPrintIngredientsEnabled?.(e.target.checked)
                    }
                    className="sr-only peer"
                  />
                  <div className="w-8 h-4.5 bg-stone-100 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-emerald-600 shadow-inner"></div>
                </div>
                <span className="text-[10px] font-black text-stone-400 uppercase tracking-tighter">
                  פעיל להדפסה
                </span>
              </label>
            </div>
            <div
              className={`bg-stone-50/50 p-5 rounded-2xl border border-stone-100 shadow-sm transition-all ${!isPrintIngredientsEnabled ? "opacity-40 grayscale" : ""}`}
            >
              {renderIngredientsList()}
            </div>
          </div>

          {/* Preparation Instructions Preview */}
          {recipeDescription && recipeDescription.trim() && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-stone-400" />
                  <h5 className="text-[11px] font-black text-stone-600 uppercase tracking-widest">
                    הדפסת הוראות שימוש
                  </h5>
                </div>
                <label className="flex items-center gap-2 cursor-pointer group">
                  <div className="relative">
                    <input
                      type="checkbox"
                      checked={isPrintPreparationInstructionsEnabled}
                      onChange={(e) =>
                        setIsPrintPreparationInstructionsEnabled?.(
                          e.target.checked,
                        )
                      }
                      className="sr-only peer"
                    />
                    <div className="w-8 h-4.5 bg-stone-100 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-emerald-600 shadow-inner"></div>
                  </div>
                  <span className="text-[10px] font-black text-stone-400 uppercase tracking-tighter">
                    פעיל להדפסה
                  </span>
                </label>
              </div>
              <div
                className={`bg-stone-50/50 p-5 rounded-2xl border border-stone-100 shadow-sm transition-all ${!isPrintPreparationInstructionsEnabled ? "opacity-40 grayscale" : ""}`}
              >
                {renderPreparationInstructions()}
              </div>
            </div>
          )}

          {/* Allergens List Preview */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-stone-400" />
                <h5 className="text-[11px] font-black text-stone-600 uppercase tracking-widest">
                  הדפסת מידע אלרגנים
                </h5>
              </div>
              <label className="flex items-center gap-2 cursor-pointer group">
                <div className="relative">
                  <input
                    type="checkbox"
                    checked={isPrintAllergensEnabled}
                    onChange={(e) =>
                      setIsPrintAllergensEnabled?.(e.target.checked)
                    }
                    className="sr-only peer"
                  />
                  <div className="w-8 h-4.5 bg-stone-100 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-emerald-600 shadow-inner"></div>
                </div>
                <span className="text-[10px] font-black text-stone-400 uppercase tracking-tighter">
                  פעיל להדפסה
                </span>
              </label>
            </div>
            <div
              className={`bg-stone-50/50 p-5 rounded-2xl border border-stone-100 shadow-sm transition-all ${!isPrintAllergensEnabled ? "opacity-40 grayscale" : ""}`}
            >
              {renderAllergensList()}
            </div>
          </div>

          {/* Declarations List Preview */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-stone-400" />
                <h5 className="text-[11px] font-black text-stone-600 uppercase tracking-widest">
                  הדפסת הצהרות
                </h5>
              </div>
              <label className="flex items-center gap-2 cursor-pointer group">
                <div className="relative">
                  <input
                    type="checkbox"
                    checked={isPrintDeclarationsEnabled}
                    onChange={(e) =>
                      setIsPrintDeclarationsEnabled?.(e.target.checked)
                    }
                    className="sr-only peer"
                  />
                  <div className="w-8 h-4.5 bg-stone-100 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-emerald-600 shadow-inner"></div>
                </div>
                <span className="text-[10px] font-black text-stone-400 uppercase tracking-tighter">
                  פעיל להדפסה
                </span>
              </label>
            </div>
            <div
              className={`bg-stone-50/50 p-5 rounded-2xl border border-stone-100 shadow-sm transition-all ${!isPrintDeclarationsEnabled ? "opacity-40 grayscale" : ""}`}
            >
              {renderCategorizedDeclarations()}
            </div>
          </div>

          {/* Nutrition Table Print Toggle */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <LayoutGrid className="w-4 h-4 text-stone-400" />
                <h5 className="text-[11px] font-black text-stone-600 uppercase tracking-widest">
                  הדפסת טבלת ערכים
                </h5>
              </div>
              <label className="flex items-center gap-2 cursor-pointer group">
                <div className="relative">
                  <input
                    type="checkbox"
                    checked={isPrintLabelEnabled}
                    onChange={(e) => setIsPrintLabelEnabled?.(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-8 h-4.5 bg-stone-100 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-emerald-600 shadow-inner"></div>
                </div>
                <span className="text-[10px] font-black text-stone-400 uppercase tracking-tighter">
                  פעיל להדפסה
                </span>
              </label>
            </div>
            <div
              className={`bg-stone-50/50 p-5 rounded-2xl border border-stone-100 shadow-sm transition-all min-h-[80px] flex items-center ${!isPrintLabelEnabled ? "opacity-40 grayscale" : ""}`}
            >
              <p className="text-[11px] font-bold text-stone-500 italic leading-relaxed">
                {isPrintLabelEnabled
                  ? "טבלת הערכים התזונתיים תצורף להדפסה"
                  : "טבלת הערכים התזונתיים לא תודפס (יוצגו רכיבים בלבד אם נבחרו)"}
              </p>
            </div>
          </div>

          {/* Kosher Print Toggle */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-stone-400" />
                <h5 className="text-[11px] font-black text-stone-600 uppercase tracking-widest">
                  הדפסת כשרות
                </h5>
              </div>
              <label className="flex items-center gap-2 cursor-pointer group">
                <div className="relative">
                  <input
                    type="checkbox"
                    checked={isPrintKosherEnabled}
                    onChange={(e) =>
                      setIsPrintKosherEnabled?.(e.target.checked)
                    }
                    className="sr-only peer"
                  />
                  <div className="w-8 h-4.5 bg-stone-100 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-emerald-600 shadow-inner"></div>
                </div>
                <span className="text-[10px] font-black text-stone-400 uppercase tracking-tighter">
                  פעיל להדפסה
                </span>
              </label>
            </div>
            <div
              className={`bg-stone-50/50 p-5 rounded-2xl border border-stone-100 shadow-sm transition-all min-h-[80px] flex items-center ${!isPrintKosherEnabled ? "opacity-40 grayscale" : ""}`}
            >
              <p className="text-[11px] font-bold text-stone-500 italic leading-relaxed">
                {isPrintKosherEnabled
                  ? "מידע על כשרות יצורף להדפסה"
                  : "מידע על כשרות לא יודפס"}
              </p>
            </div>
          </div>

          {/* Business Info Print Toggle */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-stone-400" />
                <h5 className="text-[11px] font-black text-stone-600 uppercase tracking-widest">
                  הדפסת פרטי עסק
                </h5>
              </div>
              <label className="flex items-center gap-2 cursor-pointer group">
                <div className="relative">
                  <input
                    type="checkbox"
                    checked={isPrintEntitiesEnabled}
                    onChange={(e) =>
                      setIsPrintEntitiesEnabled?.(e.target.checked)
                    }
                    className="sr-only peer"
                  />
                  <div className="w-8 h-4.5 bg-stone-100 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-emerald-600 shadow-inner"></div>
                </div>
                <span className="text-[10px] font-black text-stone-400 uppercase tracking-tighter">
                  פעיל להדפסה
                </span>
              </label>
            </div>
            <div
              className={`bg-stone-50/50 p-5 rounded-2xl border border-stone-100 shadow-sm transition-all min-h-[80px] flex items-center ${!isPrintEntitiesEnabled ? "opacity-40 grayscale" : ""}`}
            >
              <p className="text-[11px] font-bold text-stone-500 italic leading-relaxed">
                {isPrintEntitiesEnabled
                  ? "פרטי יצרן/משווק/ארץ ייצור יצורפו להדפסה"
                  : "פרטי עסק לא יודפסו"}
              </p>
            </div>
          </div>

          {/* FOP Stickers Print Toggle */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-stone-400" />
                <h5 className="text-[11px] font-black text-stone-600 uppercase tracking-widest">
                  הדפסת סמלים אדומים וירוקים
                </h5>
              </div>
              <label className="flex items-center gap-2 cursor-pointer group">
                <div className="relative">
                  <input
                    type="checkbox"
                    checked={isPrintFopEnabled}
                    onChange={(e) => setIsPrintFopEnabled?.(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-8 h-4.5 bg-stone-100 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-emerald-600 shadow-inner"></div>
                </div>
                <span className="text-[10px] font-black text-stone-400 uppercase tracking-tighter">
                  פעיל להדפסה
                </span>
              </label>
            </div>
            <div
              className={`bg-stone-50/50 p-5 rounded-2xl border border-stone-100 shadow-sm transition-all min-h-[80px] flex items-center ${!isPrintFopEnabled ? "opacity-40 grayscale" : ""}`}
            >
              <p className="text-[11px] font-bold text-stone-500 italic leading-relaxed">
                {isPrintFopEnabled
                  ? "סמלי בריאות אדומים וירוקים יצורפו להדפסה (אם המתכון חורג או אם סומן ידנית)"
                  : "סמלי בריאות אדומים וירוקים לא יודפסו"}
              </p>
            </div>
          </div>

          {/* FOP Stickers Regulation Panel */}
          <div className="space-y-4 md:col-span-2 mt-4 pt-8 border-t border-stone-100/80">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-red-500 animate-pulse" />
                <h4 className="text-[13px] font-black text-stone-800 uppercase tracking-wide">
                  סימוני בריאות בחזית האריזה (תקן משרד הבריאות)
                </h4>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFopSugarOverride(null);
                  setFopSodiumOverride(null);
                  setFopSatFatOverride(null);
                  setFopGreenSelected(false);
                }}
                className="text-[10px] font-black bg-stone-100 hover:bg-stone-200 text-stone-600 px-3 py-1.5 rounded-xl transition-all"
              >
                איפוס להמלצות מערכת 🔄
              </button>
            </div>

            <p className="text-[11px] font-bold text-stone-500 leading-relaxed mb-2">
              המערכת מזהה אוטומטית חריגות בערכים התזונתיים של המתכון ל-100
              גרם/מל בהתאם לתקנות משרד הבריאות (שלב ג' - מוצק: סוכר &gt; 13.5
              ג', רווי &gt; 5 ג', נתרן &gt; 400 מ"ג | נוזלי: סוכר &gt; 5 ג',
              רווי &gt; 3 ג', נתרן &gt; 100 מ"ג). באפשרותך לכפות הצגה או הסתרה
              של כל סימון לצרכי הדפסה ותצוגה בנפרד. הסימון הירוק נקבע ידנית
              בלבד.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Sugar Sticker Card */}
              <div className="bg-stone-50/50 p-4 rounded-3xl border border-stone-200 shadow-sm flex flex-col items-center justify-between gap-4">
                <div className="flex flex-col items-center gap-2 w-full">
                  <div
                    className={`transition-all ${showSugar ? "opacity-100 filter-none" : "opacity-30 grayscale"}`}
                  >
                    {renderSugarStamp(fopSugarScale)}
                  </div>
                  <span className="text-[11px] font-black text-stone-800 mt-1">
                    סוכר בכמות גבוהה
                  </span>
                  <span
                    className={`text-[9px] px-2 py-0.5 rounded-full font-bold ${sysHighSugar ? "bg-red-50 text-red-600" : "bg-slate-100 text-slate-500"}`}
                  >
                    {sysHighSugar ? "זיהוי מערכת: חריגה" : "זיהוי מערכת: תקין"}{" "}
                    ({sugarVal.toFixed(1)}g)
                  </span>
                  {showSugar && (
                    <>
                      <div className="flex flex-col items-center gap-1 mt-2 w-full border-t border-stone-200/50 pt-2">
                        <span className="text-[10px] font-bold text-stone-500">
                          גודל סימון:
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setFopSugarScale((prev) =>
                                Math.max(0.4, Number((prev - 0.1).toFixed(1))),
                              )
                            }
                            className="p-1 hover:bg-stone-200 bg-stone-100 rounded text-stone-700 font-black text-xs w-6 h-6 flex items-center justify-center transition-all shadow-sm"
                            title="הקטן"
                          >
                            -
                          </button>
                          <span className="text-[10px] font-mono font-bold bg-white border border-stone-200 px-2 py-0.5 rounded text-stone-800">
                            {Math.round(fopSugarScale * 100)}%
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setFopSugarScale((prev) =>
                                Math.min(2.5, Number((prev + 0.1).toFixed(1))),
                              )
                            }
                            className="p-1 hover:bg-stone-200 bg-stone-100 rounded text-stone-700 font-black text-xs w-6 h-6 flex items-center justify-center transition-all shadow-sm"
                            title="הגדל"
                          >
                            +
                          </button>
                        </div>
                        <input
                          type="range"
                          min="0.4"
                          max="2.5"
                          step="0.1"
                          value={fopSugarScale}
                          onChange={(e) =>
                            setFopSugarScale(parseFloat(e.target.value))
                          }
                          className="w-full accent-rose-600 h-1 bg-stone-200 rounded-lg cursor-pointer"
                        />
                      </div>
                    </>
                  )}
                </div>
                <div className="flex flex-col w-full gap-1.5 pt-3 border-t border-stone-200/60 text-center">
                  <span className="text-[9px] font-black text-stone-400">
                    הגדרה להדפסה:
                  </span>
                  <div
                    className="grid grid-cols-2 gap-1 bg-stone-100 p-0.5 rounded-xl text-[10px] font-black text-stone-600 font-sans"
                    dir="rtl"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setFopSugarOverride(sysHighSugar ? null : true)
                      }
                      className={`py-1.5 rounded-lg transition-all ${showSugar ? "bg-[#e1251b] text-white shadow-sm font-black" : "hover:bg-white/50 text-stone-500"}`}
                    >
                      כן{" "}
                      {fopSugarOverride === null && sysHighSugar && (
                        <span className="text-[8px] font-normal opacity-90">
                          (אוטומטי)
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setFopSugarOverride(sysHighSugar ? false : null)
                      }
                      className={`py-1.5 rounded-lg transition-all ${!showSugar ? "bg-stone-500 text-white shadow-sm font-black" : "hover:bg-white/50 text-stone-500"}`}
                    >
                      לא{" "}
                      {fopSugarOverride === null && !sysHighSugar && (
                        <span className="text-[8px] font-normal opacity-90">
                          (אוטומטי)
                        </span>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Saturated Fat Sticker Card */}
              <div className="bg-stone-50/50 p-4 rounded-3xl border border-stone-200 shadow-sm flex flex-col items-center justify-between gap-4">
                <div className="flex flex-col items-center gap-2 w-full">
                  <div
                    className={`transition-all ${showSatFat ? "opacity-100 filter-none" : "opacity-30 grayscale"}`}
                  >
                    {renderSatFatStamp(fopSatFatScale)}
                  </div>
                  <span className="text-[11px] font-black text-stone-800 mt-1">
                    שומן רווי בכמות גבוהה
                  </span>
                  <span
                    className={`text-[9px] px-2 py-0.5 rounded-full font-bold ${sysHighSatFat ? "bg-red-50 text-red-600" : "bg-slate-100 text-slate-500"}`}
                  >
                    {sysHighSatFat ? "זיהוי מערכת: חריגה" : "זיהוי מערכת: תקין"}{" "}
                    ({satFatVal.toFixed(1)}g)
                  </span>
                  {showSatFat && (
                    <>
                      <div className="flex flex-col items-center gap-1 mt-2 w-full border-t border-stone-200/50 pt-2">
                        <span className="text-[10px] font-bold text-stone-500">
                          גודל סימון:
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setFopSatFatScale((prev) =>
                                Math.max(0.4, Number((prev - 0.1).toFixed(1))),
                              )
                            }
                            className="p-1 hover:bg-stone-200 bg-stone-100 rounded text-stone-700 font-black text-xs w-6 h-6 flex items-center justify-center transition-all shadow-sm"
                            title="הקטן"
                          >
                            -
                          </button>
                          <span className="text-[10px] font-mono font-bold bg-white border border-stone-200 px-2 py-0.5 rounded text-stone-800">
                            {Math.round(fopSatFatScale * 100)}%
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setFopSatFatScale((prev) =>
                                Math.min(2.5, Number((prev + 0.1).toFixed(1))),
                              )
                            }
                            className="p-1 hover:bg-stone-200 bg-stone-100 rounded text-stone-700 font-black text-xs w-6 h-6 flex items-center justify-center transition-all shadow-sm"
                            title="הגדל"
                          >
                            +
                          </button>
                        </div>
                        <input
                          type="range"
                          min="0.4"
                          max="2.5"
                          step="0.1"
                          value={fopSatFatScale}
                          onChange={(e) =>
                            setFopSatFatScale(parseFloat(e.target.value))
                          }
                          className="w-full accent-rose-600 h-1 bg-stone-200 rounded-lg cursor-pointer"
                        />
                      </div>
                    </>
                  )}
                </div>
                <div className="flex flex-col w-full gap-1.5 pt-3 border-t border-stone-200/60 text-center">
                  <span className="text-[9px] font-black text-stone-400">
                    הגדרה להדפסה:
                  </span>
                  <div
                    className="grid grid-cols-2 gap-1 bg-stone-100 p-0.5 rounded-xl text-[10px] font-black text-stone-600 font-sans"
                    dir="rtl"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setFopSatFatOverride(sysHighSatFat ? null : true)
                      }
                      className={`py-1.5 rounded-lg transition-all ${showSatFat ? "bg-[#e1251b] text-white shadow-sm font-black" : "hover:bg-white/50 text-stone-500"}`}
                    >
                      כן{" "}
                      {fopSatFatOverride === null && sysHighSatFat && (
                        <span className="text-[8px] font-normal opacity-90">
                          (אוטומטי)
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setFopSatFatOverride(sysHighSatFat ? false : null)
                      }
                      className={`py-1.5 rounded-lg transition-all ${!showSatFat ? "bg-stone-500 text-white shadow-sm font-black" : "hover:bg-white/50 text-stone-500"}`}
                    >
                      לא{" "}
                      {fopSatFatOverride === null && !sysHighSatFat && (
                        <span className="text-[8px] font-normal opacity-90">
                          (אוטומטי)
                        </span>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Sodium Sticker Card */}
              <div className="bg-stone-50/50 p-4 rounded-3xl border border-stone-200 shadow-sm flex flex-col items-center justify-between gap-4">
                <div className="flex flex-col items-center gap-2 w-full">
                  <div
                    className={`transition-all ${showSodium ? "opacity-100 filter-none" : "opacity-30 grayscale"}`}
                  >
                    {renderSodiumStamp(fopSodiumScale)}
                  </div>
                  <span className="text-[11px] font-black text-stone-800 mt-1">
                    נתרן בכמות גבוהה
                  </span>
                  <span
                    className={`text-[9px] px-2 py-0.5 rounded-full font-bold ${sysHighSodium ? "bg-red-50 text-red-600" : "bg-slate-100 text-slate-500"}`}
                  >
                    {sysHighSodium ? "זיהוי מערכת: חריגה" : "זיהוי מערכת: תקין"}{" "}
                    ({sodiumVal.toFixed(1)}mg)
                  </span>
                  {showSodium && (
                    <>
                      <div className="flex flex-col items-center gap-1 mt-2 w-full border-t border-stone-200/50 pt-2">
                        <span className="text-[10px] font-bold text-stone-500">
                          גודל סימון:
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setFopSodiumScale((prev) =>
                                Math.max(0.4, Number((prev - 0.1).toFixed(1))),
                              )
                            }
                            className="p-1 hover:bg-stone-200 bg-stone-100 rounded text-stone-700 font-black text-xs w-6 h-6 flex items-center justify-center transition-all shadow-sm"
                            title="הקטן"
                          >
                            -
                          </button>
                          <span className="text-[10px] font-mono font-bold bg-white border border-stone-200 px-2 py-0.5 rounded text-stone-800">
                            {Math.round(fopSodiumScale * 100)}%
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setFopSodiumScale((prev) =>
                                Math.min(2.5, Number((prev + 0.1).toFixed(1))),
                              )
                            }
                            className="p-1 hover:bg-stone-200 bg-stone-100 rounded text-stone-700 font-black text-xs w-6 h-6 flex items-center justify-center transition-all shadow-sm"
                            title="הגדל"
                          >
                            +
                          </button>
                        </div>
                        <input
                          type="range"
                          min="0.4"
                          max="2.5"
                          step="0.1"
                          value={fopSodiumScale}
                          onChange={(e) =>
                            setFopSodiumScale(parseFloat(e.target.value))
                          }
                          className="w-full accent-rose-600 h-1 bg-stone-200 rounded-lg cursor-pointer"
                        />
                      </div>
                    </>
                  )}
                </div>
                <div className="flex flex-col w-full gap-1.5 pt-3 border-t border-stone-200/60 text-center">
                  <span className="text-[9px] font-black text-stone-400">
                    הגדרה להדפסה:
                  </span>
                  <div
                    className="grid grid-cols-2 gap-1 bg-stone-100 p-0.5 rounded-xl text-[10px] font-black text-stone-600 font-sans"
                    dir="rtl"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setFopSodiumOverride(sysHighSodium ? null : true)
                      }
                      className={`py-1.5 rounded-lg transition-all ${showSodium ? "bg-[#e1251b] text-white shadow-sm font-black" : "hover:bg-white/50 text-stone-500"}`}
                    >
                      כן{" "}
                      {fopSodiumOverride === null && sysHighSodium && (
                        <span className="text-[8px] font-normal opacity-90">
                          (אוטומטי)
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setFopSodiumOverride(sysHighSodium ? false : null)
                      }
                      className={`py-1.5 rounded-lg transition-all ${!showSodium ? "bg-stone-500 text-white shadow-sm font-black" : "hover:bg-white/50 text-stone-500"}`}
                    >
                      לא{" "}
                      {fopSodiumOverride === null && !sysHighSodium && (
                        <span className="text-[8px] font-normal opacity-90">
                          (אוטומטי)
                        </span>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Green Choice Sticker Card (User-Only Input Mode) */}
              <div className="bg-stone-50/50 p-4 rounded-3xl border border-stone-200 shadow-sm flex flex-col items-center justify-between gap-4">
                <div className="flex flex-col items-center gap-2 w-full">
                  <div
                    className={`transition-all ${fopGreenSelected ? "opacity-100 filter-none" : "opacity-30 grayscale"}`}
                  >
                    {renderGreenStamp(fopGreenScale)}
                  </div>
                  <span className="text-[11px] font-black text-stone-800 mt-1">
                    הסימון הירוק
                  </span>
                  <span className="text-[9px] px-2 py-0.5 rounded-full font-bold bg-emerald-50 text-emerald-600">
                    נקבע ידנית בלבד
                  </span>
                  {fopGreenSelected && (
                    <>
                      <div className="flex flex-col items-center gap-1 mt-2 w-full border-t border-stone-200/50 pt-2">
                        <span className="text-[10px] font-bold text-stone-500">
                          גודל סימון:
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setFopGreenScale((prev) =>
                                Math.max(0.4, Number((prev - 0.1).toFixed(1))),
                              )
                            }
                            className="p-1 hover:bg-stone-200 bg-stone-100 rounded text-stone-700 font-black text-xs w-6 h-6 flex items-center justify-center transition-all shadow-sm"
                            title="הקטן"
                          >
                            -
                          </button>
                          <span className="text-[10px] font-mono font-bold bg-white border border-stone-200 px-2 py-0.5 rounded text-stone-800">
                            {Math.round(fopGreenScale * 100)}%
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setFopGreenScale((prev) =>
                                Math.min(2.5, Number((prev + 0.1).toFixed(1))),
                              )
                            }
                            className="p-1 hover:bg-stone-200 bg-stone-100 rounded text-stone-700 font-black text-xs w-6 h-6 flex items-center justify-center transition-all shadow-sm"
                            title="הגדל"
                          >
                            +
                          </button>
                        </div>
                        <input
                          type="range"
                          min="0.4"
                          max="2.5"
                          step="0.1"
                          value={fopGreenScale}
                          onChange={(e) =>
                            setFopGreenScale(parseFloat(e.target.value))
                          }
                          className="w-full accent-emerald-600 h-1 bg-stone-200 rounded-lg cursor-pointer"
                        />
                      </div>
                    </>
                  )}
                </div>
                <div className="flex flex-col w-full gap-1.5 pt-3 border-t border-stone-200/60 text-center">
                  <span className="text-[9px] font-black text-stone-400">
                    הגדרה להדפסה:
                  </span>
                  <div
                    className="grid grid-cols-2 gap-1 bg-stone-100 p-0.5 rounded-xl text-[10px] font-black text-stone-600 font-sans"
                    dir="rtl"
                  >
                    <button
                      type="button"
                      onClick={() => setFopGreenSelected(true)}
                      className={`py-1.5 rounded-lg transition-all ${fopGreenSelected ? "bg-emerald-600 text-white shadow-sm font-black" : "hover:bg-white/50 text-stone-500"}`}
                    >
                      כן
                    </button>
                    <button
                      type="button"
                      onClick={() => setFopGreenSelected(false)}
                      className={`py-1.5 rounded-lg transition-all ${!fopGreenSelected ? "bg-stone-500 text-white shadow-sm font-black" : "hover:bg-white/50 text-stone-500"}`}
                    >
                      לא
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Expiration Dates Result Only */}
          <div className="space-y-4 md:col-span-2 mt-4 pt-8 border-t border-stone-100">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-emerald-600" />
                <h5 className="text-[11px] font-black text-stone-600 uppercase tracking-widest">
                  תוצאת תאריכי תפוגה
                </h5>
              </div>
              <div className="flex items-center gap-4">
                {setIsDateOmitedWithImprintText && (
                  <label className="flex items-center gap-2 cursor-pointer group">
                    <div className="relative">
                      <input
                        type="checkbox"
                        checked={isDateOmitedWithImprintText}
                        onChange={(e) =>
                          setIsDateOmitedWithImprintText(e.target.checked)
                        }
                        className="sr-only peer"
                      />
                      <div className="w-8 h-4.5 bg-stone-100 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-emerald-600 shadow-inner"></div>
                    </div>
                    <span className="text-[10px] font-black text-stone-400 uppercase tracking-tighter">
                      התאריך מוטבע על גבי האריזה
                    </span>
                  </label>
                )}
                <label className="flex items-center gap-2 cursor-pointer group">
                  <div className="relative">
                    <input
                      type="checkbox"
                      checked={isPrintExpirationEnabled}
                      onChange={(e) =>
                        setIsPrintExpirationEnabled?.(e.target.checked)
                      }
                      className="sr-only peer"
                    />
                    <div className="w-8 h-4.5 bg-stone-100 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-emerald-600 shadow-inner"></div>
                  </div>
                  <span className="text-[10px] font-black text-stone-400 uppercase tracking-tighter">
                    הדפס על התווית
                  </span>
                </label>
              </div>
            </div>

            <div
              className={`bg-stone-50/50 p-6 rounded-[2rem] border border-stone-100 shadow-sm transition-all ${!isPrintExpirationEnabled ? "opacity-40 grayscale" : ""}`}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {(() => {
                  const prodDate = productionDate
                    ? new Date(productionDate)
                    : new Date();

                  const addDays = (date: Date, days: number) => {
                    const result = new Date(date);
                    result.setDate(result.getDate() + days);
                    return result.toLocaleDateString("he-IL");
                  };

                  const hasUseBy = useByDays && useByDays > 0;
                  const hasBestBefore = bestBeforeDays && bestBeforeDays > 0;

                  // Filter declarations related to shelf life
                  const shelfLifeKeywords = [
                    "קירור",
                    "הקפאה",
                    "יבש",
                    "מוצל",
                    "פתיחה",
                    "תאריך",
                    "תוקף",
                    "אחסון",
                    "טמפרטורה",
                    "סגור",
                  ];
                  let shelfLifeDeclarations = selectedDeclarations
                    .map((id) => {
                      const found = declarations.find((d) => d.id === id);
                      return found ? found.text : id;
                    })
                    .filter((text) => {
                      // Filter by keywords
                      const hasKeyword = shelfLifeKeywords.some((kw) =>
                        text.includes(kw),
                      );
                      if (!hasKeyword) return false;

                      // SPECIAL CASE: Remove "מומלץ לצרוך בתוך... מהפתיחה" from static declarations
                      // because we add it dynamically below if the numeric field is filled.
                      if (
                        text.includes("מומלץ לצרוך") &&
                        text.includes("מהפתיחה")
                      )
                        return false;

                      return true;
                    });

                  // Always add "consumption after opening" declaration if values exist
                  if (
                    shelfLifeAfterOpeningDays &&
                    shelfLifeAfterOpeningDays > 0
                  ) {
                    const openingText = `מומלץ לצרוך בתוך ${shelfLifeAfterOpeningDays} ימים מהפתיחה`;
                    if (!shelfLifeDeclarations.includes(openingText)) {
                      shelfLifeDeclarations.push(openingText);
                    }
                  }

                  // Final uniqueness filter
                  shelfLifeDeclarations = Array.from(
                    new Set(shelfLifeDeclarations),
                  );

                  return (
                    <div className="flex flex-col gap-6">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        <div className="space-y-1">
                          <label className="text-[9px] font-black text-stone-400 uppercase tracking-widest block px-1">
                            תאריך ייצור
                          </label>
                          <div className="text-xs font-bold text-stone-800">
                            {isDateOmitedWithImprintText
                              ? "התאריך מוטבע על גבי האריזה"
                              : prodDate.toLocaleDateString("he-IL")}
                          </div>
                        </div>

                        {isDateOmitedWithImprintText ? (
                          hasBestBefore && !isShelfLifeFromAi ? (
                            <div className="space-y-1">
                              <label className="text-[9px] font-black text-stone-400 uppercase tracking-widest block px-1">
                                עדיף להשתמש לפני
                              </label>
                              <div className="text-xs font-bold text-emerald-600">
                                התאריך מוטבע על גבי האריזה
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-1">
                              <label className="text-[9px] font-black text-stone-400 uppercase tracking-widest block px-1">
                                לשימוש עד
                              </label>
                              <div className="text-xs font-bold text-amber-600">
                                התאריך מוטבע על גבי האריזה
                              </div>
                            </div>
                          )
                        ) : hasUseBy && !isShelfLifeFromAi ? (
                          <div className="space-y-1">
                            <label className="text-[9px] font-black text-stone-400 uppercase tracking-widest block px-1">
                              לשימוש עד
                            </label>
                            <div className="text-xs font-bold text-amber-600">
                              {addDays(prodDate, useByDays)}
                            </div>
                          </div>
                        ) : hasBestBefore && !isShelfLifeFromAi ? (
                          <div className="space-y-1">
                            <label className="text-[9px] font-black text-stone-400 uppercase tracking-widest block px-1">
                              עדיף להשתמש לפני
                            </label>
                            <div className="text-xs font-bold text-emerald-600">
                              {addDays(prodDate, bestBeforeDays)}
                            </div>
                          </div>
                        ) : null}
                      </div>

                      {shelfLifeDeclarations.length > 0 && (
                        <div className="pt-4 border-t border-stone-100/50">
                          <label className="text-[9px] font-black text-stone-400 uppercase tracking-widest block px-1 mb-2">
                            תנאי אחסון והצהרות חיי מדף
                          </label>
                          <div className="flex flex-wrap gap-2">
                            {shelfLifeDeclarations.map((text, i) => (
                              <span
                                key={`shelf-life-dec-${i}-${text.substring(0, 10)}`}
                                className="text-xs font-bold text-stone-700 bg-white px-3 py-1 rounded-full border border-stone-100 shadow-sm"
                              >
                                {text}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Export buttons removed per user request */}

      <div className="flex flex-col gap-8 items-center justify-center w-full">
        <div className="relative w-full">
          {isZoomed &&
            createPortal(
              <div
                className="fixed inset-0 z-[9999] bg-white overflow-y-auto w-screen h-screen"
                dir="rtl"
              >
                <AnimatePresence mode="wait">
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 bg-stone-900/60 backdrop-blur-3xl z-[10000]"
                    onClick={() => setIsZoomed(false)}
                  />
                </AnimatePresence>

                <motion.div
                  layoutId="nutrition-label-container"
                  className="relative z-[10001] min-h-screen bg-white font-sans text-right px-2 py-4 sm:p-10 lg:p-16 shadow-none border-none w-full max-w-full"
                  dir="rtl"
                  style={{ fontFamily: "Arial, sans-serif" }}
                >
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                  >
                    {/* View Mode Tabs */}
                    <div className="flex justify-center mb-8 gap-3 sm:gap-4 no-print flex-wrap">
                      <button
                        type="button"
                        onClick={() => setViewMode("html")}
                        className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-sm transition-all active:scale-95 shadow-lg border ${
                          viewMode === "html"
                            ? "bg-stone-900 border-stone-900 text-white"
                            : "bg-white border-stone-200 text-stone-600 hover:bg-stone-50"
                        }`}
                      >
                        <Eye className="w-4.5 h-4.5" />
                        <span>תצוגת תווית HTML תקנית</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setViewMode("svg")}
                        className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-sm transition-all active:scale-95 shadow-lg border ${
                          viewMode === "svg"
                            ? "bg-purple-600 border-purple-600 text-white"
                            : "bg-white border-stone-200 text-stone-600 hover:bg-stone-50"
                        }`}
                      >
                        <FileCode className="w-4.5 h-4.5" />
                        <span>תצוגת SVG וקטורית להורדה</span>
                      </button>

                      {viewMode === "html" && (
                        <div className="flex items-center">
                          {isSaving ? (
                            <span className="flex items-center gap-2 text-stone-400 font-bold text-sm">
                              <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                              <span>מייצר קובץ PDF...</span>
                            </span>
                          ) : (
                            <a
                              href="#"
                              onClick={(e) => {
                                e.preventDefault();
                                handleDownloadPDF();
                              }}
                              className="text-emerald-600 hover:text-emerald-700 font-extrabold text-sm underline flex items-center gap-1.5 transition-all"
                            >
                              <Download className="w-4 h-4 text-emerald-600 animate-bounce" />
                              <span>
                                קישור ישיר להורדת קובץ ה-PDF המובנה 📥
                              </span>
                            </a>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Sizing controls bar for dynamic zoom */}
                    <div className="flex justify-center mb-6 no-print">
                      <div className="bg-stone-50 border border-stone-250 rounded-2xl px-5 py-3 shadow-md flex items-center justify-center gap-4 w-auto max-w-full">
                        <span className="text-stone-700 text-xs font-black">
                          גודל תצוגת תווית:
                        </span>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setZoomLevel((prev) => Math.min(prev + 0.1, 1.8));
                          }}
                          className="flex items-center justify-center p-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl transition-all active:scale-95 shadow-sm"
                          title="הגדל תווית"
                        >
                          <Plus className="w-4 h-4" />
                        </button>

                        <span className="text-stone-900 font-mono font-black text-sm min-w-[3rem] text-center select-none">
                          {Math.round(zoomLevel * 100)}%
                        </span>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setZoomLevel((prev) => Math.max(prev - 0.1, 0.4));
                          }}
                          className="flex items-center justify-center p-2 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-xl transition-all active:scale-95 shadow-sm"
                          title="הקטן תווית"
                        >
                          <Minus className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setZoomLevel(1)}
                          className="px-3 py-1.5 bg-white border border-stone-200 hover:bg-stone-100 text-stone-700 rounded-xl transition-all text-xs font-bold active:scale-95 shadow-sm"
                        >
                          איפוס (100%)
                        </button>
                      </div>
                    </div>

                    {(() => {
                      const svgData = renderInteractiveSvgLabel();
                      const svgHeight = svgData.svgHeight;
                      const markup = svgData.markup;

                      return (
                        <div
                          className="w-full mx-auto py-6 transition-all duration-300 flex justify-center items-start shrink-0"
                          style={{
                            maxWidth:
                              viewMode === "svg"
                                ? `${baseWidth * zoomLevel + 100}px`
                                : `${750 * zoomLevel}px`,
                            width: "100%",
                          }}
                        >
                          <div className="w-full">
                            <div className="w-full">
                              {viewMode === "svg" ? (
                                <div className="flex flex-col items-center justify-center w-full no-print">
                                  <div className="bg-stone-50 shadow-inner rounded-3xl p-6 border border-stone-200/60 flex items-center justify-center w-full overflow-auto max-w-full min-h-[500px]">
                                    <div
                                      style={{
                                        transform: `scale(${zoomLevel})`,
                                        transformOrigin: "top center",
                                        transition: "transform 0.15s ease",
                                        width: `${baseWidth * zoomLevel}px`,
                                        height: `${svgHeight * zoomLevel}px`,
                                        maxHeight: `${svgHeight * zoomLevel}px`,
                                      }}
                                      className="flex justify-center items-start overflow-hidden shrink-0"
                                    >
                                      {markup}
                                    </div>
                                  </div>
                                  <div className="mt-4 flex flex-col items-center gap-1.5 p-4 bg-purple-50 text-purple-900 border border-purple-100 rounded-2xl text-xs font-semibold w-full text-center max-w-md">
                                    <span className="flex items-center gap-1.5 justify-center">
                                      <Sparkles className="w-4 h-4 text-purple-600" />{" "}
                                      תצוגת ה-SVG ניתנת להגדלה והקטנה (וקטורית
                                      לחלוטין)
                                    </span>
                                    <span className="text-stone-500 font-normal">
                                      לחצו על כפתור הייצוא הסגול בפינה כדי
                                      להוריד כקובץ SVG קריספ ישירות למחשב.
                                    </span>
                                  </div>
                                </div>
                              ) : (
                                <>
                                  <div
                                    className="text-center mb-10"
                                    style={{
                                      marginBottom: `${30 * zoomLevel}px`,
                                    }}
                                  >
                                    <h2
                                      className="font-black text-stone-900 leading-normal"
                                      style={{
                                        fontSize: `${36 * zoomLevel}px`,
                                      }}
                                    >
                                      {recipeName}
                                      {isArabicEnabled && arabicName && (
                                        <span
                                          className="block text-stone-400 mt-2"
                                          dir="rtl"
                                          style={{
                                            fontSize: `${20 * zoomLevel}px`,
                                          }}
                                        >
                                          {arabicName}
                                        </span>
                                      )}
                                    </h2>
                                    <div
                                      className="font-black text-stone-600 tracking-tight mt-2"
                                      style={{
                                        fontSize: `${18 * zoomLevel}px`,
                                      }}
                                    >
                                      תכולה נטו: {netWeight || totalWeight}{" "}
                                      {isLiquid ? 'מ"ל' : "גרם"}
                                    </div>
                                    {!isPrintLabelEnabled && (
                                      <p
                                        className="text-amber-500 font-bold"
                                        style={{
                                          fontSize: `${12 * zoomLevel}px`,
                                        }}
                                      >
                                        הדפסת הטבלה כבויה - יוצג בתוצאה בלבד
                                      </p>
                                    )}
                                  </div>

                                  <div
                                    style={{
                                      display: "flex",
                                      flexDirection: "column",
                                      gap: `${16 * zoomLevel}px`,
                                      marginBottom: `${16 * zoomLevel}px`,
                                    }}
                                  >
                                    {renderIngredientsList(false, zoomLevel)}
                                    {renderPreparationInstructions(
                                      false,
                                      zoomLevel,
                                    )}
                                    {renderAllergensList(false, zoomLevel)}
                                  </div>

                                  <div
                                    className="bg-white overflow-hidden border border-stone-200 shadow-sm"
                                    style={{
                                      borderRadius: `${24 * zoomLevel}px`,
                                      borderWidth: `${1 * zoomLevel}px`,
                                      marginBottom: `${24 * zoomLevel}px`,
                                    }}
                                  >
                                    <table
                                      className={`w-full border-collapse ${!isPrintLabelEnabled ? "opacity-30 grayscale" : ""}`}
                                      dir="rtl"
                                      style={{
                                        fontSize: `${14 * zoomLevel}px`,
                                      }}
                                    >
                                      <thead>
                                        <tr
                                          style={{
                                            borderBottom: `${4 * zoomLevel}px solid black`,
                                          }}
                                        >
                                          <th
                                            key="head-label"
                                            className="text-right font-black bg-stone-50/50"
                                            style={{
                                              padding: `${12 * zoomLevel}px ${16 * zoomLevel}px`,
                                            }}
                                          >
                                            <div className="flex flex-col">
                                              <span>סימון תזונתי</span>
                                              {isArabicEnabled && (
                                                <span
                                                  style={{
                                                    fontSize: `${10 * zoomLevel}px`,
                                                    color: "#666",
                                                  }}
                                                >
                                                  بطاقة المعلومات الغذائية
                                                </span>
                                              )}
                                            </div>
                                          </th>
                                          {displayServingSizes.map(
                                            (item, idx) => {
                                              const is100 =
                                                item.size === 100 &&
                                                item.isAutomatic;

                                              return (
                                                <th
                                                  key={`serving-head-${item.id || idx}-${idx}`}
                                                  className={`text-center font-black group relative ${is100 ? "bg-emerald-50/50" : ""}`}
                                                  style={{
                                                    padding: `${12 * zoomLevel}px ${16 * zoomLevel}px`,
                                                    borderLeft: `${1 * zoomLevel}px solid rgba(0,0,0,0.1)`,
                                                    minWidth: `${100 * zoomLevel}px`,
                                                  }}
                                                >
                                                  <div className="flex flex-col items-center gap-1">
                                                    <span className="whitespace-pre-line">
                                                      {item.label}
                                                    </span>
                                                    {!item.isAutomatic && (
                                                      <button
                                                        onClick={() =>
                                                          onRemoveServing(
                                                            item.id,
                                                          )
                                                        }
                                                        className="opacity-0 group-hover:opacity-100 absolute -top-1 -left-1 bg-red-100 text-red-600 rounded-full p-1 hover:bg-red-200 transition-all no-print"
                                                        title="הסר עמודה"
                                                      >
                                                        <X className="w-3 h-3" />
                                                      </button>
                                                    )}
                                                  </div>
                                                </th>
                                              );
                                            },
                                          )}
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {allDisplayItems.map((req, idx) => {
                                          const unitHe = translateUnit(
                                            req.unit,
                                          );
                                          const val100 = getLabelValue(
                                            req as LabelRequirement,
                                            100,
                                          );

                                          if (val100 === null) return null;

                                          const nutrient = ALL_NUTRIENTS.find(
                                            (n) => n.labelHe === req.item_he,
                                          );
                                          const labelAr = nutrient?.labelAr;

                                          return (
                                            <tr
                                              key={`full-nutr-${req.item_he}-${req.unit}-${idx}`}
                                              className={`transition-colors`}
                                              style={{
                                                borderBottom: `${1 * zoomLevel}px solid rgba(0,0,0,0.1)`,
                                                fontWeight: req.is_child
                                                  ? "normal"
                                                  : "bold",
                                                backgroundColor: req.is_child
                                                  ? "rgba(0,0,0,0.01)"
                                                  : "transparent",
                                              }}
                                            >
                                              <td
                                                key="cell-label"
                                                style={{
                                                  padding: `${10 * zoomLevel}px ${16 * zoomLevel}px`,
                                                  paddingRight: req.is_child
                                                    ? `${32 * zoomLevel}px`
                                                    : `${16 * zoomLevel}px`,
                                                  color: !req.is_child
                                                    ? "#1c1917"
                                                    : "#57534e",
                                                }}
                                              >
                                                <div className="nutrient-row flex items-center justify-between gap-4">
                                                  <div className="flex flex-col">
                                                    {(() => {
                                                      if (req.is_child) {
                                                        const idx_in_all =
                                                          allDisplayItems.findIndex(
                                                            (item) =>
                                                              item.item_he ===
                                                              req.item_he,
                                                          );
                                                        const prevItems =
                                                          allDisplayItems
                                                            .slice(
                                                              0,
                                                              idx_in_all,
                                                            )
                                                            .reverse();
                                                        const parent =
                                                          prevItems.find(
                                                            (item) =>
                                                              !item.is_child,
                                                          );
                                                        const isFirstChild =
                                                          !prevItems[0]
                                                            ?.is_child;

                                                        if (
                                                          isFirstChild &&
                                                          parent
                                                        ) {
                                                          const parentName =
                                                            String(
                                                              parent.item_he,
                                                            );
                                                          const prefix =
                                                            parentName.includes(
                                                              "פחמימות",
                                                            )
                                                              ? "מתוכן:"
                                                              : "מתוכם:";
                                                          const prefixAr =
                                                            "منها:";
                                                          return (
                                                            <div className="flex items-center gap-3 mb-1">
                                                              <span
                                                                className="font-black text-stone-900"
                                                                style={{
                                                                  fontSize: `${13 * zoomLevel}px`,
                                                                }}
                                                              >
                                                                {prefix}
                                                              </span>
                                                              {isArabicEnabled && (
                                                                <span
                                                                  className="font-bold text-stone-500"
                                                                  style={{
                                                                    fontSize: `${13 * zoomLevel}px`,
                                                                  }}
                                                                >
                                                                  {prefixAr}
                                                                </span>
                                                              )}
                                                            </div>
                                                          );
                                                        }
                                                      }
                                                      return null;
                                                    })()}
                                                    <span className="label-he flex-1">
                                                      {String(
                                                        req.item_he,
                                                      ).includes(`(${unitHe})`)
                                                        ? String(req.item_he)
                                                        : `${req.item_he}${unitHe ? ` (${unitHe})` : ""}`}
                                                    </span>
                                                  </div>
                                                  {isArabicEnabled &&
                                                    labelAr && (
                                                      <span
                                                        className="label-ar text-stone-400 font-bold whitespace-nowrap"
                                                        dir="rtl"
                                                        style={{
                                                          fontSize: `${12 * zoomLevel}px`,
                                                        }}
                                                      >
                                                        {labelAr}{" "}
                                                        {nutrient?.unitAr
                                                          ? `(${nutrient.unitAr})`
                                                          : ""}
                                                      </span>
                                                    )}
                                                </div>
                                              </td>
                                              {displayServingSizes.map(
                                                (item, sIdx) => {
                                                  return (
                                                    <td
                                                      key={`serving-val-${item.id || sIdx}-${sIdx}`}
                                                      className="text-center whitespace-nowrap"
                                                      style={{
                                                        padding: `${10 * zoomLevel}px ${16 * zoomLevel}px`,
                                                        borderLeft: `${1 * zoomLevel}px solid rgba(0,0,0,0.05)`,
                                                        fontWeight:
                                                          item.size === 100 &&
                                                          item.isAutomatic
                                                            ? "900"
                                                            : "normal",
                                                      }}
                                                      dir="ltr"
                                                    >
                                                      <div className="flex flex-col items-center">
                                                        <span>
                                                          {getLabelValue(
                                                            req as LabelRequirement,
                                                            item.size,
                                                          ) || "-"}
                                                        </span>
                                                      </div>
                                                    </td>
                                                  );
                                                },
                                              )}
                                            </tr>
                                          );
                                        })}
                                      </tbody>
                                    </table>
                                    {renderFopStamps(false, zoomLevel)}
                                  </div>

                                  <div
                                    style={{
                                      display: "flex",
                                      flexDirection: "column",
                                      gap: `${16 * zoomLevel}px`,
                                    }}
                                  >
                                    {renderManufacturerInfo(false, zoomLevel)}
                                    {renderShelfLifeLabelBlock(
                                      false,
                                      zoomLevel,
                                    )}
                                    {renderCategorizedDeclarations(
                                      false,
                                      zoomLevel,
                                    )}
                                  </div>

                                  {/* Convert HTML view to PDF download action bar */}
                                  <div className="mt-8 pt-6 border-t border-stone-100 flex flex-col items-center justify-center gap-4 no-print text-center">
                                    {isSaving ? (
                                      <div className="flex items-center gap-2 text-stone-500 font-extrabold text-sm sm:text-base">
                                        <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
                                        <span>מייצר קובץ PDF מובנה...</span>
                                      </div>
                                    ) : (
                                      <div className="flex flex-col items-center gap-2">
                                        <a
                                          href="#"
                                          onClick={(e) => {
                                            e.preventDefault();
                                            handleDownloadPDF();
                                          }}
                                          className="text-emerald-600 hover:text-emerald-700 font-black text-sm sm:text-base underline flex items-center gap-2 transition-all"
                                        >
                                          <Download className="w-5 h-5 animate-bounce text-emerald-600" />
                                          <span>
                                            קישור ישיר להורדת קובץ ה-PDF המובנה
                                            📥
                                          </span>
                                        </a>
                                        <div className="flex flex-col text-center mt-1">
                                          <span className="text-stone-850 text-sm font-black">
                                            מעבד וממיר את התבנית המלאה ל-PDF ללא
                                            שוליים מיותרים
                                          </span>
                                          <span className="text-stone-400 text-xs font-bold mt-0.5">
                                            קובץ ה-PDF יישמר בתיקיית ההורדות ללא
                                            כפתורי הדפסה או תצוגה מפריעים בקובץ.
                                          </span>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    <div className="mt-8 p-6 bg-stone-50 rounded-3xl border border-stone-200 text-stone-500 font-bold text-xs sm:text-sm text-center italic">
                      * הערכים המחושבים עשויים להשתנות בהתאם לתהליך הבישול
                      והייבוש הסופי.
                    </div>

                    <div className="mt-12 flex justify-center no-print pb-10">
                      <button
                        onClick={() => setIsZoomed(false)}
                        className="w-full sm:w-auto bg-stone-900 text-white px-10 sm:px-16 py-4 sm:py-5 rounded-2xl font-black text-sm sm:text-xl hover:bg-stone-800 transition-all shadow-2xl active:scale-95 flex items-center justify-center gap-3"
                      >
                        סגור והמשך
                        <Maximize2 className="w-5 h-5 rotate-180" />
                      </button>
                    </div>
                  </motion.div>
                </motion.div>
              </div>,
              document.body,
            )}

          {isGuideZoomed &&
            createPortal(
              <div
                className="fixed inset-0 z-[9999] bg-white overflow-y-auto w-screen h-screen"
                dir="rtl"
              >
                <AnimatePresence mode="wait">
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 bg-stone-900/60 backdrop-blur-3xl z-[10000]"
                    onClick={() => setIsGuideZoomed(false)}
                  />
                </AnimatePresence>

                <motion.div
                  layoutId="regulation-guide-container"
                  className="relative z-[10001] min-h-screen bg-white font-sans text-right p-6 sm:p-10 lg:p-20 shadow-none border-none w-full max-w-full"
                  dir="rtl"
                >
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsGuideZoomed(false);
                    }}
                    className="fixed top-4 left-4 z-[10002] bg-stone-900 text-white p-4 rounded-full shadow-2xl hover:scale-110 active:scale-95 transition-all no-print flex items-center justify-center border-2 border-white/20 sm:top-8 sm:left-8"
                  >
                    <X className="w-8 h-8" />
                  </button>

                  <div className="w-full max-w-4xl mx-auto py-10">
                    <div className="text-center mb-12 space-y-3">
                      <div className="w-20 h-20 bg-emerald-100 rounded-3xl flex items-center justify-center text-emerald-600 mx-auto mb-6">
                        <Info className="w-10 h-10" />
                      </div>
                      <h3 className="font-black text-4xl sm:text-6xl tracking-tight text-stone-900">
                        מדריך חוקי רגולציה
                      </h3>
                      <div className="h-2 w-32 bg-emerald-500 mx-auto rounded-full" />
                      <p className="text-stone-400 font-bold text-sm sm:text-xl uppercase tracking-[0.2em] pt-4">
                        הנחיות סימון תזונתי - רגולציה ישראלית 2024
                      </p>
                    </div>

                    <div className="space-y-10">
                      <div className="bg-stone-50 p-10 rounded-[3rem] border border-stone-200">
                        <h4 className="text-2xl font-black text-stone-900 mb-6 flex items-center gap-4">
                          <span className="w-2 h-8 bg-emerald-500 rounded-full" />
                          תעדוף וסדר הצגת רכיבים
                        </h4>
                        <div className="text-lg text-stone-600 leading-relaxed space-y-4">
                          <p>
                            על פי תקנות משרד הבריאות, סימון תזונתי חייב להופיע
                            בטבלה ברורה ובסדר ספציפי המאפשר לצרכן להשוות בין
                            מוצרים בקלות.
                          </p>
                          <p className="font-bold text-stone-800">
                            הסדר המחייב:
                          </p>
                          <ul className="list-disc list-inside space-y-2 pr-4">
                            <li>אנרגיה (קק"ל)</li>
                            <li>סך השומנים (גרם)</li>
                            <li>חומצות שומן רוויות (גרם)</li>
                            <li>חומצות שומן טראנס (גרם)</li>
                            <li>כולסטרול (מ"ג)</li>
                            <li>נתרן (מ"ג)</li>
                            <li>פחמימות (גרם)</li>
                            <li>סוכרים (גרם)</li>
                            <li>חלבונים (גרם)</li>
                          </ul>
                        </div>
                      </div>

                      <div className="bg-stone-50 p-10 rounded-[3rem] border border-stone-200">
                        <h4 className="text-2xl font-black text-stone-900 mb-6 flex items-center gap-4">
                          <span className="w-2 h-8 bg-amber-500 rounded-full" />
                          כללי עיגול ערכים ותצוגה
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-lg">
                          <div className="space-y-4">
                            <div className="bg-white p-6 rounded-2xl border border-stone-100 shadow-sm">
                              <p className="font-black text-stone-400 text-xs uppercase tracking-widest mb-2">
                                ערכים מעל 10
                              </p>
                              <p className="text-stone-800 font-bold">
                                מעגלים למספר השלם הקרוב ביותר.
                              </p>
                            </div>
                            <div className="bg-white p-6 rounded-2xl border border-stone-100 shadow-sm">
                              <p className="font-black text-stone-400 text-xs uppercase tracking-widest mb-2">
                                ערכים בין 0.5 ל-10
                              </p>
                              <p className="text-stone-800 font-bold">
                                מעגלים לספרה עשרונית אחת (דיוק של 0.1).
                              </p>
                            </div>
                          </div>
                          <div className="space-y-4">
                            <div className="bg-white p-6 rounded-2xl border border-stone-100 shadow-sm">
                              <p className="font-black text-stone-400 text-xs uppercase tracking-widest mb-2">
                                מקרים בהם יירשם "0"
                              </p>
                              <p className="text-stone-800">
                                סימון "0" יתבצע כאשר התכולה נמוכה מהסף המינימלי:
                              </p>
                              <ul className="mt-3 text-sm space-y-1 text-stone-500">
                                <li>• חלבון, שומן, פחמימות: פחות מ-0.5 גרם</li>
                                <li>• נתרן: פחות מ-5 מ"ג</li>
                                <li>• כולסטרול: פחות מ-2 מ"ג</li>
                              </ul>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="bg-stone-50 p-10 rounded-[3rem] border border-stone-200">
                        <h4 className="text-2xl font-black text-stone-900 mb-6 flex items-center gap-4">
                          <span className="w-2 h-8 bg-blue-500 rounded-full" />
                          נוסחאות חישוב אנרגטי
                        </h4>
                        <p className="text-lg text-stone-600 mb-6 font-medium">
                          ערך האנרגיה מחושב לפי סכום המכפלות של אבות המזון
                          במקדמי ההמרה הרשמיים:
                        </p>
                        <div
                          className="bg-emerald-950 p-8 sm:p-12 rounded-[2.5rem] shadow-2xl overflow-x-auto"
                          dir="ltr"
                        >
                          <p className="text-emerald-400 font-mono text-xl sm:text-3xl text-center whitespace-nowrap">
                            (P*4) + (C*4) + (F*9) + (Pol*2.4) + (Fib*2) +
                            (Alc*7)
                          </p>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4 mt-8">
                          {[
                            { label: "חלבון", coef: "*4" },
                            { label: "פחמימות", coef: "*4" },
                            { label: "שומן", coef: "*9" },
                            { label: "פוליאולים", coef: "*2.4" },
                            { label: "סיבים", coef: "*2" },
                            { label: "אלכוהול", coef: "*7" },
                          ].map((item) => (
                            <div
                              key={item.label}
                              className="bg-white p-4 rounded-2xl border border-stone-100 text-center"
                            >
                              <p className="text-[10px] font-black text-stone-400 uppercase mb-1">
                                {item.label}
                              </p>
                              <p className="text-lg font-black text-stone-900">
                                {item.coef}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="mt-16 flex justify-center pb-20">
                      <button
                        onClick={() => setIsGuideZoomed(false)}
                        className="bg-stone-900 text-white px-20 py-6 rounded-3xl font-black text-2xl hover:bg-stone-800 transition-all shadow-2xl active:scale-95 flex items-center gap-4"
                      >
                        חזרה למחשבון
                        <Minimize2 className="w-6 h-6" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              </div>,
              document.body,
            )}

          <motion.div
            layoutId="nutrition-label-container"
            className={`
                  mx-auto bg-white border-2 border-black font-sans text-right relative z-[210] overflow-hidden
                  w-full transition-all group p-6 rounded-3xl
                  ${isInternalExpanded ? "max-w-4xl" : "max-w-sm cursor-pointer hover:border-emerald-500 hover:shadow-2xl"}
                `}
            dir="rtl"
            style={{ fontFamily: "Arial, sans-serif" }}
            onClick={() => !isInternalExpanded && setIsInternalExpanded(true)}
          >
            {/* Header for Expand/Collapse Control */}
            <div className="flex items-center justify-between border-b-2 border-black pb-3 mb-5">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center text-white">
                  <LayoutGrid className="w-4 h-4" />
                </div>
                <span className="text-xs font-black text-stone-400 uppercase tracking-widest">
                  {isInternalExpanded ? "תצוגה מורחבת" : "תצוגה מקוצרת"}
                </span>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsInternalExpanded(!isInternalExpanded);
                }}
                className="p-2 hover:bg-stone-100 rounded-xl transition-all"
              >
                {isInternalExpanded ? (
                  <ChevronDown className="w-5 h-5" />
                ) : (
                  <ChevronUp className="w-5 h-5 text-stone-300" />
                )}
              </button>
            </div>

            {isInternalExpanded ? (
              /* Expanded Inline View */
              <div className="space-y-6">
                <div className="text-right space-y-2 border-b border-stone-100 pb-4">
                  <h2 className="text-xl sm:text-2xl font-black text-stone-900">
                    {recipeName}
                  </h2>
                  {isArabicEnabled && arabicName && (
                    <h3 className="text-sm font-bold text-stone-400" dir="rtl">
                      {arabicName}
                    </h3>
                  )}
                  <p className="text-lg font-bold text-stone-600">
                    תכולה נטו: {netWeight || totalWeight}{" "}
                    {isLiquid ? 'מ"ל' : "גרם"}
                  </p>
                </div>

                {renderFopStamps(false, 1)}

                {renderIngredientsList(false, 1)}
                {renderPreparationInstructions(false, 1)}
                {renderAllergensList(false, 1)}

                <div className="overflow-x-auto no-scrollbar border border-stone-100 rounded-2xl">
                  <table
                    className={`w-full border-collapse text-sm ${!isPrintLabelEnabled ? "opacity-30 grayscale" : ""}`}
                    dir="rtl"
                  >
                    <thead>
                      <tr className="border-b-4 border-black">
                        <th className="py-3 text-right font-black px-2 bg-stone-50/50">
                          <div className="flex flex-col">
                            <span>סימון תזונתי</span>
                            {isArabicEnabled && (
                              <span className="text-[10px] text-stone-400 font-normal">
                                بطاقة المعلومات الغذائية
                              </span>
                            )}
                          </div>
                        </th>
                        {displayServingSizes.map((item, sIdx) => {
                          const size =
                            typeof item === "number" ? item : item.size;
                          const label =
                            typeof item === "number"
                              ? `ל-${size} ג'`
                              : item.label;
                          return (
                            <th
                              key={`inline-head-${size}-${sIdx}`}
                              className="py-3 text-center font-black border-l border-black/10 px-4 group/col cursor-default hover:bg-stone-100 transition-colors"
                            >
                              <div className="flex flex-col">
                                <span>{label}</span>
                                <span className="text-[8px] text-stone-300 font-bold opacity-0 group-hover/col:opacity-100 transition-opacity">
                                  הדגשת עמודה
                                </span>
                              </div>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {allDisplayItems
                        .slice(
                          0,
                          isInternalExpanded ? allDisplayItems.length : 6,
                        )
                        .map((req, idx) => {
                          const val100 = getLabelValue(
                            req as LabelRequirement,
                            100,
                          );
                          if (val100 === null) return null;
                          const unitHe = translateUnit(req.unit);
                          return (
                            <tr
                              key={`inline-nutr-${req.item_he}-${idx}`}
                              className={`border-b border-black/10 ${req.is_child ? "bg-stone-50/30" : "font-bold"}`}
                            >
                              <td
                                className={`py-3 px-2 ${req.is_child ? "pr-6" : ""}`}
                              >
                                <div className="flex flex-col">
                                  {(() => {
                                    if (req.is_child) {
                                      const idx_in_all =
                                        allDisplayItems.findIndex(
                                          (item) =>
                                            item.item_he === req.item_he,
                                        );
                                      const prevItems = allDisplayItems
                                        .slice(0, idx_in_all)
                                        .reverse();
                                      const parent = prevItems.find(
                                        (item) => !item.is_child,
                                      );
                                      const isFirstChild =
                                        !prevItems[0]?.is_child;

                                      if (isFirstChild && parent) {
                                        const parentName = String(
                                          parent.item_he,
                                        );
                                        const prefix = parentName.includes(
                                          "פחמימות",
                                        )
                                          ? "מתוכן:"
                                          : "מתוכם:";
                                        const prefixAr = "منها:";
                                        return (
                                          <div className="flex items-center gap-2 mb-1">
                                            <span className="text-xs sm:text-sm font-black text-stone-900">
                                              {prefix}
                                            </span>
                                            {isArabicEnabled && (
                                              <span className="text-[10px] font-bold text-stone-400">
                                                {prefixAr}
                                              </span>
                                            )}
                                          </div>
                                        );
                                      }
                                    }
                                    return null;
                                  })()}
                                  <div className="flex items-center justify-between gap-2">
                                    <span
                                      className={`text-xs sm:text-sm font-bold ${req.is_child ? "text-stone-600" : "text-stone-900 font-black"}`}
                                    >
                                      {String(req.item_he).includes(
                                        `(${unitHe})`,
                                      )
                                        ? String(req.item_he)
                                        : `${req.item_he}${unitHe ? ` (${unitHe})` : ""}`}
                                    </span>
                                    {isArabicEnabled && (
                                      <span
                                        className="text-xs text-stone-400 font-bold"
                                        dir="rtl"
                                      >
                                        {ALL_NUTRIENTS.find(
                                          (n) => n.labelHe === req.item_he,
                                        )?.labelAr ||
                                          ALL_NUTRIENTS.find(
                                            (n) => n.label === req.item_he,
                                          )?.labelAr}{" "}
                                        {ALL_NUTRIENTS.find(
                                          (n) => n.labelHe === req.item_he,
                                        )?.unitAr
                                          ? `(${ALL_NUTRIENTS.find((n) => n.labelHe === req.item_he)?.unitAr})`
                                          : ""}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </td>
                              {displayServingSizes.map((item, sIdx) => {
                                const size =
                                  typeof item === "number" ? item : item.size;
                                return (
                                  <td
                                    key={`inline-val-${size}-${sIdx}`}
                                    onClick={() =>
                                      onShowCalculationDetails?.(
                                        req.item_he,
                                        size,
                                      )
                                    }
                                    className="py-3 px-2 text-center border-l border-black/5 hover:bg-emerald-50 hover:font-black cursor-pointer transition-all group/cell"
                                    dir="ltr"
                                  >
                                    <div className="relative">
                                      {getLabelValue(
                                        req as LabelRequirement,
                                        size,
                                      ) || "-"}
                                      <span className="absolute -top-4 left-1/2 -translate-x-1/2 text-[8px] text-emerald-600 font-black opacity-0 group-hover/cell:opacity-100 transition-opacity whitespace-nowrap">
                                        פירוט חישוב
                                      </span>
                                    </div>
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>

                <div className="space-y-4">
                  {renderKosherInfo(false, 1)}
                  {renderManufacturerInfo(false, 1)}
                  {renderShelfLifeLabelBlock(false, 1)}
                  {renderCategorizedDeclarations(false, 1)}
                </div>

                <div className="flex flex-col gap-3 w-full animate-fade-in">
                  <button
                    type="button"
                    onClick={handleDownloadHTML}
                    className="py-4 bg-stone-900 text-white rounded-2xl font-black text-sm flex items-center justify-center gap-3 hover:bg-stone-850 transition-all shadow-lg active:scale-95"
                  >
                    <FileCode className="w-5 h-5 text-emerald-400" />
                    <span>שמור כקובץ HTML 🌐</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowJsonViewer(!showJsonViewer)}
                    className={`py-3 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 border transition-all active:scale-95 ${showJsonViewer ? "bg-amber-50 border-amber-300 text-amber-700" : "bg-stone-100 hover:bg-stone-200 border-stone-200 text-stone-700"}`}
                  >
                    <Database className="w-4 h-4 text-emerald-600 animate-pulse" />
                    <span>
                      {showJsonViewer
                        ? "הסתר נתוני הדפסה (JSON) 📂"
                        : "הצג נתוני הדפסה מלאים כ-JSON 📂"}
                    </span>
                  </button>

                  {showJsonViewer && (
                    <div className="bg-stone-950 border border-stone-800 rounded-2xl p-4 text-white text-right space-y-3 transition-all animate-fade-in">
                      <div className="flex items-center justify-between border-b border-stone-850 pb-2">
                        <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider">
                          נתוני הדפסה בפורמט JSON תקני
                        </span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              try {
                                navigator.clipboard.writeText(
                                  JSON.stringify(getPrintDataJson(), null, 2),
                                );
                                setJsonCopySuccess(true);
                                setTimeout(
                                  () => setJsonCopySuccess(false),
                                  2000,
                                );
                              } catch (e) {
                                console.error("Clipboard copy failed:", e);
                              }
                            }}
                            className="bg-stone-800 hover:bg-stone-700 text-white px-2.5 py-1 text-[11px] font-bold rounded-lg flex items-center gap-1 transition-all"
                          >
                            <span>
                              {jsonCopySuccess ? "הועתק! ✓" : "העתק 📋"}
                            </span>
                          </button>
                        </div>
                      </div>
                      <p className="text-[11px] text-stone-400 font-bold leading-relaxed">
                        קובץ JSON זה מכיל את כל נתוני המותג, הרכיבים, סימון
                        האזהרה והאלרגנים, ערכי הטבלה, תנאי אחסון, כתובות
                        היצרנים, והצהרות חובה כולל קוד ה-SVG של המדבקות.
                      </p>
                      <pre
                        dir="ltr"
                        className="font-mono text-[10px] text-teal-400 bg-black/50 p-3 rounded-xl max-h-[180px] overflow-auto select-all text-left border border-white/5"
                      >
                        {JSON.stringify(getPrintDataJson(), null, 2)}
                      </pre>
                    </div>
                  )}

                  <div className="pt-2 border-t border-stone-100 flex flex-col items-center gap-1.5 text-center">
                    {isSaving ? (
                      <div className="flex items-center gap-2 text-stone-500 font-extrabold text-sm">
                        <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
                        <span>מייצר קובץ PDF...</span>
                      </div>
                    ) : (
                      <>
                        <a
                          href="#"
                          onClick={(e) => {
                            e.preventDefault();
                            handleDownloadPDF();
                          }}
                          className="text-emerald-600 hover:text-emerald-700 font-black text-sm underline flex items-center gap-1.5 transition-all"
                        >
                          <Download className="w-4 h-4 text-emerald-600 animate-bounce" />
                          <span>קישור ישיר להורדת קובץ ה-PDF המובנה 📥</span>
                        </a>
                        <span className="text-stone-400 text-[10px] font-bold">
                          הורדה ישירה ללא פתיחת דיאלוג הדפסה של הדפדפן
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              /* Compact Preview State */
              <div className="space-y-5">
                <div className="flex items-center justify-between border-b-2 border-black pb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center text-white">
                      <ChevronDown className="w-4 h-4" />
                    </div>
                  </div>
                  <ChevronUp className="w-5 h-5 text-stone-300 group-hover:text-emerald-500 group-hover:-translate-y-1 transition-all" />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {allDisplayItems.slice(0, 4).map((req, idx) => {
                    const val = getLabelValue(req as LabelRequirement, 100);
                    if (val === null) return null;
                    return (
                      <div
                        key={`preview-nutrient-${req.item_he}-${req.unit}-${idx}`}
                        className="bg-stone-50 p-3 rounded-2xl border border-stone-100 hover:bg-white hover:border-emerald-200 transition-colors flex flex-col justify-between"
                      >
                        <div className="flex items-start justify-between gap-1 mb-1">
                          <p className="text-[10px] font-black text-stone-400 uppercase tracking-widest">
                            {req.item_he}
                          </p>
                          {isArabicEnabled && (
                            <p
                              className="text-[9px] font-bold text-stone-400 text-left"
                              dir="rtl"
                            >
                              {
                                ALL_NUTRIENTS.find(
                                  (n) => n.labelHe === req.item_he,
                                )?.labelAr
                              }
                            </p>
                          )}
                        </div>
                        <div>
                          <p className="text-2xl font-black text-stone-900 tracking-tighter block leading-none">
                            {val}
                          </p>
                          <p className="text-[10px] text-stone-400 font-bold mt-1 leading-none">
                            {translateUnit(req.unit)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Active print details in short view too */}
                <div className="space-y-4 border-t border-stone-100 pt-4">
                  {renderFopStamps(false, 1)}
                  {renderIngredientsList(false, 1)}
                  {renderPreparationInstructions(false, 1)}
                  {renderAllergensList(false, 1)}
                  {renderKosherInfo(false, 1)}
                  {renderManufacturerInfo(false, 1)}
                  {renderShelfLifeLabelBlock(false, 1)}
                  {renderCategorizedDeclarations(false, 1)}
                </div>

                <div className="pt-4 border-t border-stone-100">
                  <button className="w-full py-3 bg-stone-900 text-white rounded-xl text-xs font-black flex items-center justify-center gap-2 group-hover:bg-emerald-600 transition-colors">
                    צפה בתווית המלאה
                    <ChevronDown className="w-3.5 h-3.5 animate-bounce" />
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </div>

        {/* Label Explanation Panel - Always Below Label */}
        <motion.div
          layoutId="regulation-guide-container"
          className="w-full max-w-2xl mx-auto bg-white rounded-[2rem] border border-stone-200 text-right shadow-sm overflow-hidden h-fit cursor-pointer group hover:border-emerald-200 transition-all"
          dir="rtl"
          onClick={() => !isGuideZoomed && setIsGuideZoomed(true)}
        >
          <div className="w-full p-6 flex items-center justify-between text-stone-900">
            <div className="flex items-center gap-3 font-black">
              <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-all">
                <Maximize2 className="w-5 h-5" />
              </div>
              <div>
                <h5 className="text-sm">מדריך חוקי סימון תזונתי</h5>
                <p className="text-[10px] text-stone-400 font-bold uppercase tracking-widest mt-0.5">
                  לחץ להגדלה למסך מלא
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setShowExplanation(!showExplanation);
                }}
                className="p-2 hover:bg-stone-50 rounded-lg transition-colors"
              >
                {showExplanation ? (
                  <ChevronUp className="w-5 h-5 text-stone-300" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-stone-300" />
                )}
              </button>
            </div>
          </div>

          <AnimatePresence>
            {showExplanation && (
              <motion.div
                key="explanation-content"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="px-8 pb-8 space-y-6 text-xs text-stone-600 leading-relaxed border-t border-stone-100 pt-6">
                  <div className="bg-stone-50 p-4 rounded-xl border border-stone-100">
                    <p className="font-black text-stone-800 mb-2 flex items-center gap-2">
                      <span className="w-1.5 h-4 bg-emerald-500 rounded-full" />
                      תעדוף וסדר (Priority):
                    </p>
                    <p>
                      הרכיבים מסודרים לפי סדר החשיבות שנקבע בתקנות (אנרגיה,
                      שומנים, נתרן, פחמימות, חלבונים).
                    </p>
                  </div>

                  <div className="bg-stone-50 p-4 rounded-xl border border-stone-100">
                    <p className="font-black text-stone-800 mb-2 flex items-center gap-2">
                      <span className="w-1.5 h-4 bg-amber-500 rounded-full" />
                      כללי עיגול (Rounding Rules):
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
                      <div className="flex justify-between border-b border-stone-200 pb-1">
                        <span className="font-bold">ערכים &gt; 10:</span>
                        <span>שלם קרוב</span>
                      </div>
                      <div className="flex justify-between border-b border-stone-200 pb-1">
                        <span className="font-bold">0.5 - 10:</span>
                        <span>ספרה עשרונית</span>
                      </div>
                      <div className="flex justify-between border-b border-stone-200 pb-1">
                        <span className="font-bold">חלבון &lt; 0.5ג':</span>
                        <span className="text-red-600">"0"</span>
                      </div>
                      <div className="flex justify-between border-b border-stone-200 pb-1">
                        <span className="font-bold">נתרן &lt; 5מ"ג:</span>
                        <span className="text-red-600">"0"</span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-stone-50 p-4 rounded-xl border border-stone-100">
                    <p className="font-black text-stone-800 mb-2 flex items-center gap-2">
                      <span className="w-1.5 h-4 bg-blue-500 rounded-full" />
                      חישוב אנרגיה (Formula):
                    </p>
                    <p
                      className="font-mono text-[10px] bg-white p-3 rounded-lg border border-stone-200 text-left shadow-inner text-blue-700"
                      dir="ltr"
                    >
                      (P*4) + (C_net*4) + (F*9) + (Pol*2.4) + (Alc*7) + (Fib*2)
                    </p>
                    <p className="text-[9px] mt-2 text-stone-400 font-medium">
                      * החישוב מתבצע לפי מקדמי המרה רשמיים לאבות המזון.
                    </p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
};

export default NutritionLabel;
