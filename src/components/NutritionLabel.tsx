import React, { useState, useRef, useEffect, useMemo } from "react";
import { db } from "../firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  Info,
  ChevronLeft,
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
  ShieldCheck,
  FileCode,
  Database,
  Pencil,
  Check,
  Scale,
  Tag,
  Package,
  Globe,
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
  Food,
} from "../types";
import { renderSvgLabelFromProps } from "../utils/svgLabelGenerator";
import {
  NutritionStandard,
  getDisplayItemsForStandard,
  formatStandardNutrientValue,
  getStandardMetadata,
  STANDARD_1169_LABELING_REQUIREMENTS,
  STANDARD_1169_ARABIC_LABELS,
  formatNutrientNameWithUnit,
  formatNutrientArabicUnit,
} from "../utils/nutritionStandardUtils";
import {
  PackagingAiService,
  ShelfLifeRecommendation,
} from "../services/ai/packaging-service";
import {
  formatAdditiveName,
  mergeIngredientsByOriginalName,
  getCleanLabelIngredientName,
  cleanParentheticalNotes,
} from "../utils/recipe-utils";
import {
  getAllergenKeywordsForContains,
  renderFormattedIngredientJSX,
  highlightAllergensInHtmlString,
} from "../utils/allergenUtils";
import { AuditReport } from "./AuditReport";
import { authFetch } from "../utils/authFetch";
import { escapeHtml, sanitizeSvgMarkup } from "../utils/htmlSanitizer";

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

export type PackageNetWeightUnit = 'g' | 'kg' | 'ml' | 'l';

export interface NutritionLabelProps {
  servingSizes: CustomServing[];
  onRemoveServing: (id: string) => void;
  selectedNutrients: Set<string>;
  getLabelValue: (req: LabelRequirement, weight: number, colItemId?: string) => string | null;
  onSaveVersion?: (title: string) => Promise<void>;
  labelVersions?: any[];
  onLoadVersion?: (version: any) => void;
  isArabicEnabledProp?: boolean;
  ingredients?: RecipeIngredient[];
  foods?: Food[];
  onViewFood?: (food: Food) => void;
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
  isPrintFontStandardsEnabled?: boolean;
  setIsPrintFontStandardsEnabled?: (enabled: boolean) => void;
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
  isIngredientInProductName?: (name: string, currentName?: string, standardName?: string) => boolean;
  showServingOnLabel?: boolean;
  isLiquid?: boolean;
  recipeDensity?: number;
  onShowCalculationDetails?: (
    nutrientId: string,
    label: string,
    unit: string,
    targetWeight?: number,
    type?: 'base' | 'serving'
  ) => void;
  recipeName?: string;
  foodName?: string;
  showCommercialNameOnLabel?: boolean;
  setShowCommercialNameOnLabel?: (enabled: boolean) => void;
  showFoodNameOnLabel?: boolean;
  setShowFoodNameOnLabel?: (enabled: boolean) => void;
  arabicName?: string;
  netWeight?: number;
  packageNetWeight?: number;
  packageNetWeightUnit?: 'g' | 'kg' | 'ml' | 'l';
  onPackageNetWeightChange?: (weight: number | undefined, unit?: 'g' | 'kg' | 'ml' | 'l') => void;
  onPackageNetWeightUnitChange?: (unit: 'g' | 'kg' | 'ml' | 'l') => void;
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
  calorieCalculationMethod?: "formulated" | "lab";
  setCalorieCalculationMethod?: (method: "formulated" | "lab") => void;
  energyValues?: { standard: number; formulated: number };
  aiError?: string | null;
  setAiError?: (error: string | null) => void;
  onFocusSection?: (sectionKey: string) => void;
  activeStep?: string;
  nutritionStandard?: '1145' | '1169' | 'both';
  onNutritionStandardChange?: (standard: '1145' | '1169' | 'both') => void;
  hideAuditReport?: boolean;
  onlyAuditReport?: boolean;
  labelNotes?: string;
  onLabelNotesChange?: (notes: string) => void;
}

// Helper to convert parsed OKLCH values to standard rgb/rgba
const oklchToRgb = (l: number, c: number, h: number, a: number = 1): string => {
  if (c < 0.01) {
    const val = Math.round(l * 255);
    return a === 1 ? `rgb(${val},${val},${val})` : `rgba(${val},${val},${val},${a})`;
  }
  const hRad = (h * Math.PI) / 180;
  const oklab_a = c * Math.cos(hRad);
  const oklab_b = c * Math.sin(hRad);
  
  const l_lms = l + 0.3963377774 * oklab_a + 0.2158037573 * oklab_b;
  const m_lms = l - 0.1055613458 * oklab_a - 0.0638541728 * oklab_b;
  const s_lms = l - 0.0894841775 * oklab_a - 1.2914855414 * oklab_b;
  
  const l3 = l_lms * l_lms * l_lms;
  const m3 = m_lms * m_lms * m_lms;
  const s3 = s_lms * s_lms * s_lms;
  
  let r_rgb =  4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
  let g_rgb = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
  let b_rgb = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.7076147010 * s3;
  
  r_rgb = Math.max(0, Math.min(1, r_rgb));
  g_rgb = Math.max(0, Math.min(1, g_rgb));
  b_rgb = Math.max(0, Math.min(1, b_rgb));
  
  const gamma = (v: number) => v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
  const r = Math.round(gamma(r_rgb) * 255);
  const g = Math.round(gamma(g_rgb) * 255);
  const b = Math.round(gamma(b_rgb) * 255);
  
  return a === 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`;
};

const parseAndConvertOklch = (oklchStr: string): string => {
  try {
    const match = oklchStr.match(/oklch\s*\(([^)]+)\)/i);
    if (!match) return "rgb(255,255,255)";
    const partsStr = match[1].trim();
    const slashParts = partsStr.split("/");
    const colorPartsStr = slashParts[0].trim();
    const alphaStr = slashParts[1] ? slashParts[1].trim() : "1";
    const colorParts = colorPartsStr.split(/[\s,]+/);
    if (colorParts.length < 3) return "rgb(255,255,255)";
    
    let lVal = colorParts[0];
    let l = lVal.endsWith("%") ? parseFloat(lVal) / 100 : parseFloat(lVal);
    let c = parseFloat(colorParts[1]);
    let hVal = colorParts[2];
    let h = parseFloat(hVal);
    
    let a = 1;
    if (alphaStr) {
      a = alphaStr.endsWith("%") ? parseFloat(alphaStr) / 100 : parseFloat(alphaStr);
    }
    
    if (isNaN(l) || isNaN(c) || isNaN(h)) {
      return "rgb(255,255,255)";
    }
    return oklchToRgb(l, c, h, isNaN(a) ? 1 : a);
  } catch (e) {
    return "rgb(255,255,255)";
  }
};

const parseAndConvertOklab = (oklabStr: string): string => {
  try {
    const match = oklabStr.match(/oklab\s*\(([^)]+)\)/i);
    if (!match) return "rgb(255,255,255)";
    const partsStr = match[1].trim();
    const slashParts = partsStr.split("/");
    const colorPartsStr = slashParts[0].trim();
    const alphaStr = slashParts[1] ? slashParts[1].trim() : "1";
    const colorParts = colorPartsStr.split(/[\s,]+/);
    if (colorParts.length < 3) return "rgb(255,255,255)";
    
    let lVal = colorParts[0];
    let l = lVal.endsWith("%") ? parseFloat(lVal) / 100 : parseFloat(lVal);
    let a_lab = parseFloat(colorParts[1]);
    let b_lab = parseFloat(colorParts[2]);
    let a = 1;
    if (alphaStr) {
      a = alphaStr.endsWith("%") ? parseFloat(alphaStr) / 100 : parseFloat(alphaStr);
    }
    
    const l_lms = l + 0.3963377774 * a_lab + 0.2158037573 * b_lab;
    const m_lms = l - 0.1055613458 * a_lab - 0.0638541728 * b_lab;
    const s_lms = l - 0.0894841775 * a_lab - 1.2914855414 * b_lab;
    
    const l3 = l_lms * l_lms * l_lms;
    const m3 = m_lms * m_lms * m_lms;
    const s3 = s_lms * s_lms * s_lms;
    
    let r_rgb =  4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
    let g_rgb = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
    let b_rgb = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.7076147010 * s3;
    
    r_rgb = Math.max(0, Math.min(1, r_rgb));
    g_rgb = Math.max(0, Math.min(1, g_rgb));
    b_rgb = Math.max(0, Math.min(1, b_rgb));
    
    const gamma = (v: number) => v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
    const r = Math.round(gamma(r_rgb) * 255);
    const g = Math.round(gamma(g_rgb) * 255);
    const b = Math.round(gamma(b_rgb) * 255);
    
    return isNaN(a) || a === 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`;
  } catch {
    return "rgb(255,255,255)";
  }
};

// Helper to remove any oklch/oklab from CSS safely using high-performance regex replacement
const removeUnsupportedColors = (css: string): string => {
  if (!css) return "";
  const lowerCss = css.toLowerCase();
  if (!lowerCss.includes("oklch") && !lowerCss.includes("oklab")) {
    return css;
  }
  return css.replace(/(oklch|oklab)\s*\(([^)]+)\)/gi, (match) => {
    try {
      if (match.toLowerCase().startsWith("oklch")) {
        return parseAndConvertOklch(match);
      } else {
        return parseAndConvertOklab(match);
      }
    } catch {
      return "rgb(255,255,255)";
    }
  });
};

// Globally monkey-patch getComputedStyle to safely handle oklch and oklab for any libraries like html2canvas
if (typeof window !== "undefined" && !(window as any).__getComputedStylePatched) {
  (window as any).__getComputedStylePatched = true;
  const originalGetComputedStyle = window.getComputedStyle;
  window.getComputedStyle = function (element: Element, pseudoElement?: string | null) {
    let style;
    try {
      style = originalGetComputedStyle.call(this || window, element, pseudoElement);
    } catch {
      style = originalGetComputedStyle.call(window, element, pseudoElement);
    }
    return new Proxy(style, {
      get(target, prop) {
        // To avoid "Illegal invocation" error caused by native CSSStyleDeclaration getters
        // being called with the Proxy wrapper as 'this', we must use Reflect.get(target, prop)
        // without the third 'receiver' argument.
        const val = Reflect.get(target, prop);
        if (typeof val === "function") {
          if (prop === "getPropertyValue") {
            return function (propertyName: string) {
              const rawVal = target.getPropertyValue(propertyName);
              if (typeof rawVal === "string") {
                if (rawVal.toLowerCase().includes("oklch") || rawVal.toLowerCase().includes("oklab")) {
                  return removeUnsupportedColors(rawVal);
                }
              }
              return rawVal;
            };
          }
          return val.bind(target);
        }
        if (typeof val === "string") {
          if (val.toLowerCase().includes("oklch") || val.toLowerCase().includes("oklab")) {
            return removeUnsupportedColors(val);
          }
        }
        return val;
      },
    });
  };
}

const cleanClonedDocumentStyles = (clonedDoc: Document) => {

  try {
    // 1. Grab all same-origin stylesheets currently parsed by the browser
    let combinedCss = "";
    for (let i = 0; i < document.styleSheets.length; i++) {
      try {
        const sheet = document.styleSheets[i];
        const rules = sheet.cssRules || sheet.rules;
        if (rules) {
          for (let j = 0; j < rules.length; j++) {
            combinedCss += rules[j].cssText + "\n";
          }
        }
      } catch (sheetErr) {
        // Ignore cross-origin security errors or empty sheets
      }
    }

    // 2. Remove all link[rel='stylesheet'] in the cloned doc so html2canvas doesn't load them
    clonedDoc.querySelectorAll("link[rel='stylesheet']").forEach((el) => {
      el.remove();
    });

    if (combinedCss) {
      const cleanedCss = removeUnsupportedColors(combinedCss);
      // Inject clean consolidated style
      const cleanStyleNode = clonedDoc.createElement("style");
      cleanStyleNode.textContent = cleanedCss;
      clonedDoc.head.appendChild(cleanStyleNode);
    }

    // 3. Clean any existing <style> block text contents in-place so no oklch/oklab leaks
    clonedDoc.querySelectorAll("style").forEach((s) => {
      const content = s.textContent || "";
      if (content.toLowerCase().includes("oklch") || content.toLowerCase().includes("oklab")) {
        s.textContent = removeUnsupportedColors(content);
      }
    });

  } catch (err) {
    console.warn("Failed deep stylesheet clean, falling back to minimal cleaning", err);
    clonedDoc.querySelectorAll("style").forEach((s) => {
      const content = s.textContent || "";
      if (content.toLowerCase().includes("oklch") || content.toLowerCase().includes("oklab")) {
        s.textContent = removeUnsupportedColors(content);
      }
    });
  }

  // Also clean the inline styles of all elements with inline [style] attributes
  try {
    const elementsWithInlineStyle = clonedDoc.querySelectorAll("[style]");
    elementsWithInlineStyle.forEach((el) => {
      const styleAttr = el.getAttribute("style") || "";
      if (styleAttr.toLowerCase().includes("oklch") || styleAttr.toLowerCase().includes("oklab")) {
        el.setAttribute("style", removeUnsupportedColors(styleAttr));
      }
    });
  } catch (inlineErr) {
    console.warn("Failed inline style clean", inlineErr);
  }
};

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
  "coconut": "קוקוס",
  "custom_coconut": "קוקוס"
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
  "coconut": "جوز الهند",
  "custom_coconut": "جوز الهند"
};

export const resolveLabelAllergenIds = (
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
  if (allergen?.name_he) return allergen.name_he;
  if (id === 'coconut' || id.toLowerCase().includes('coconut') || id.includes('קוקוס')) return 'קוקוס';
  if (id.startsWith('custom-allergen-') || id.startsWith('custom_allergen_')) return 'אלרגן מותאם';
  return id;
};

const getAllergenDisplayNameAr = (id: string, allergensList: any[]): string => {
  if (SUB_ALLERGENS_MAP_AR[id]) return SUB_ALLERGENS_MAP_AR[id];
  const allergen = allergensList.find((a) => String(a.id) === String(id));
  if (allergen?.name_ar) return allergen.name_ar;
  if (allergen?.name_he) return allergen.name_he;
  if (id === 'coconut' || id.toLowerCase().includes('coconut') || id.includes('קוקוס')) return 'جوز الهند';
  if (id.startsWith('custom-allergen-') || id.startsWith('custom_allergen_')) return 'مسببات حساسية مخصصة';
  return id;
};

const ALLERGEN_DESCRIPTIONS_HE: Record<string, string> = {
  "1": "כולל חיטה, שעורה, שיפון, שיבולת שועל, כוסמין וכו'. גלוטן הוא חלבון העמיד לחופים המצוי בדגנים אלו, ועלול לגרום לתסמינים קשים במיוחד אצל חולי צליאק או בעלי רגישות לגלוטן.",
  "2": "כולל סרטנים, לובסטרים, שרימפס וכו'. חלבון הטרופומיוזין הוא האלרגן הגורם לתגובה אלרגית חמורה היכולה להתבטא בנפיחות, פריחה ואף קשיי נשימה.",
  "3": "ביצים ומוצרים המכילים ביצים. אלרגיה זו היא מהשכיחות ביותר בקרב תינוקות וילדים. עיקר החלבונים האלרגניים מצויים בחלמון ובאלבומין שבחלבון הביצה.",
  "4": "דגים ומוצרים מבוססי דגים. חלבון הפארבאלבומין בדגים הוא עמיד מאוד לבישול ולא נהרס בחום, ועלול לגרום לנפיחות, קוצר נשימה ותופעות אנפילקטיות.",
  "5": "בוטנים ומוצרים המכילים בוטנים. אחת האלרגיות השכיחות והמסוכנות ביותר, המסוגלת לעורר תגובה אנפילקטית קטלנית גם מחשיפה לכמות מזערית ביותר (שאריות).",
  "6": "פולי סויה ומוצרים המכילים סויה. אלרגיה לסויה היא רגישות לחלבון הסויה, ונפוצה במוצרים מעובדים מגוונים כגון ממרחים, תחליפי בשר, רטבים ושוקולד.",
  "7": "חלב פרה ומוצרים המכילים חלב (כולל לקטוז, חלבון מי גבינה, קזאין). אלרגיה לחלבוני חלב היא תגובה חיסונית, בשונה מאי-סבילות ללקטוז שהוא קושי בעיכול הסוכר.",
  "8": "אגוזי אילן (כגון שקדים, לוז, מלך, קשיו, פקאן, ברזיל, פיסטוק, מקדמיה). אגוזים גדלים על עצים והחלבונים שבהם מסוגלים לגרום לתגובות מיידיות וסיסטמיות קשות.",
  "9": "סלרי ומוצרים המכילים סלרי (כולל גבעולים, שורש, עלים, זרעים). אלרגן זה נפוץ במרקים, רטבים פופולריים, תערובות תיבול, ועלול לעורר תגובות קשות.",
  "10": "חרדל ומוצריו (כולל זרעים, שומן, רטבים ואבקה). משמש כמגביר טעם ומייצב ברטבים מעובדים ומיונז, ונמנה עם רשימת האלרגנים המחייבים הודעה.",
  "11": "שומשום ומוצרים המכילים שומשום. אלרגיה קשה ונפוצה במיוחד בישראל ובמזרח התיכון בגלל השימוש הנפוץ בטחינה, חלווה, וגרגרי שומשום על גבי מאפים.",
  "12": "דו-חמצנית הגופרית וסולפיטים בריכוזים של מעל 10 מ\"ג לק\"ג או ליטר. משמש כמשמר פופולרי בפירות יבשים, יינות, ומשקאות קלים. עלול לעורר התקפי אסתמה.",
  "13": "תורמוס (לופין) ומוצריו. קטנית שמרבים להשתמש בה בשנים האחרונות כתוסף קמח במאפים ובמוצרים נטולי גלוטן.",
  "14": "רכיכות ומוצריהן (כגון צדפות, תמנונים, דיונונים, שבלולים). חלבון הרכיכות עלול לגרום לאלרגיה קשה הדומה לאלרגיה לסרטנים."
};

const NUTRIENT_NAMES_HE: Record<string, { name: string; unit: string }> = {
  ENERC_KCAL: { name: "קלוריות / אנרגיה", unit: "קק\"ל" },
  PROCNT: { name: "חלבונים", unit: "ג'" },
  CHOCDF: { name: "פחמימות", unit: "ג'" },
  SUGAR: { name: "סוכרים", unit: "ג'" },
  FAT: { name: "שומנים", unit: "ג'" },
  FASAT: { name: "חומצות שומן רוויות", unit: "ג'" },
  SODIUM: { name: "נתרן", unit: "מ\"ג" },
  FIBTG: { name: "סיבים תזונתיים", unit: "ג'" },
  CHOLE: { name: "כולסטרול", unit: "מ\"ג" },
  FATRN: { name: "חומצות שומן טראנס", unit: "ג'" }
};

const getNutrientInfoHe = (code: string) => {
  const common = NUTRIENT_NAMES_HE[code];
  if (common) return common;
  const found = ALL_NUTRIENTS.find((n) => n.id === code);
  if (found) {
    return { name: found.labelHe, unit: found.unitHe || "ג'" };
  }
  return { name: code, unit: "" };
};

export function getIS1145FontSizes(netWeightGramsOrMl: number) {
  const w = Math.max(0, netWeightGramsOrMl);
  if (w <= 10) {
    return {
      name_content: '1.5 מ"מ',
      manufacturer: '1.5 מ"מ',
      date: '1.0 מ"מ',
      ingredients_address: '1.0 מ"מ',
      category: 'עד 10 גרם/מ"ל',
      labelAreaRecommendation: 'אריזה זעירה (עד 10 סמ"ר)'
    };
  } else if (w <= 25) {
    return {
      name_content: '1.5 מ"מ',
      manufacturer: '1.5 מ"מ',
      date: '1.0 מ"מ',
      ingredients_address: '1.0 מ"מ',
      category: '11 גרם/מ"ל עד 25 גרם/מ"ל',
      labelAreaRecommendation: 'אריזה קטנה (10 עד 25 סמ"ר)'
    };
  } else if (w <= 50) {
    return {
      name_content: '1.5 מ"מ',
      manufacturer: '1.5 מ"מ',
      date: '1.5 מ"מ',
      ingredients_address: '1.5 מ"מ',
      category: '26 גרם/מ"ל עד 50 גרם/מ"ל',
      labelAreaRecommendation: 'אריזה קטנה (25 עד 50 סמ"ר)'
    };
  } else if (w <= 250) {
    return {
      name_content: '2.0 מ"מ',
      manufacturer: '1.5 מ"מ',
      date: '1.5 מ"מ',
      ingredients_address: '1.5 מ"מ',
      category: '51 גרם/מ"ל עד 250 גרם/מ"ל',
      labelAreaRecommendation: 'אריזה בינונית (50 עד 150 סמ"ר)'
    };
  } else if (w <= 450) {
    return {
      name_content: '3.0 מ"מ',
      manufacturer: '2.0 מ"מ',
      date: '2.0 מ"מ',
      ingredients_address: '1.5 מ"מ',
      category: '251 גרם/מ"ל עד 450 גרם/מ"ל',
      labelAreaRecommendation: 'אריזה סטנדרטית (150 עד 300 סמ"ר)'
    };
  } else if (w <= 900) {
    return {
      name_content: '3.0 מ"מ',
      manufacturer: '2.0 מ"מ',
      date: '2.0 מ"מ',
      ingredients_address: '1.5 מ"מ',
      category: '451 גרם/מ"ל עד 900 גרם/מ"ל',
      labelAreaRecommendation: 'אריזה גדולה (300 עד 600 סמ"ר)'
    };
  } else {
    return {
      name_content: '4.0 מ"מ',
      manufacturer: '2.0 מ"מ',
      date: '2.0 מ"מ',
      ingredients_address: '1.5 מ"מ',
      category: 'מעל 900 גרם/מ"ל',
      labelAreaRecommendation: 'אריזה מוגדלת (מעל 600 סמ"ר)'
    };
  }
}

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
  foods = [],
  onViewFood,
  totalWeight = 0,
  netWeight,
  packageNetWeight,
  packageNetWeightUnit,
  onPackageNetWeightChange,
  onPackageNetWeightUnitChange,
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
  isIngredientInProductName = (_name: string, _currentName?: string, _standardName?: string) => false,
  showServingOnLabel = false,
  isLiquid = false,
  recipeDensity = 1,
  onShowCalculationDetails,
  recipeName = "",
  foodName = "",
  showCommercialNameOnLabel = true,
  setShowCommercialNameOnLabel,
  showFoodNameOnLabel = true,
  setShowFoodNameOnLabel,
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
  isPrintFontStandardsEnabled,
  setIsPrintFontStandardsEnabled,
  kosherCertifications = [],
  kosherType = null,
  calorieCalculationMethod = "formulated",
  setCalorieCalculationMethod,
  energyValues = { standard: 0, formulated: 0 },
  aiError,
  setAiError,
  onFocusSection,
  activeStep,
  nutritionStandard: externalNutritionStandard,
  onNutritionStandardChange,
  hideAuditReport = false,
  onlyAuditReport = false,
  labelNotes,
  onLabelNotesChange,
}) => {
  const [internalPrintFontStandards, setInternalPrintFontStandards] = useState<boolean>(
    isPrintFontStandardsEnabled !== undefined ? isPrintFontStandardsEnabled : true
  );
  useEffect(() => {
    if (isPrintFontStandardsEnabled !== undefined) {
      setInternalPrintFontStandards(isPrintFontStandardsEnabled);
    }
  }, [isPrintFontStandardsEnabled]);
  const effectivePrintFontStandards =
    isPrintFontStandardsEnabled !== undefined ? isPrintFontStandardsEnabled : internalPrintFontStandards;
  const handleTogglePrintFontStandards = (enabled: boolean) => {
    setInternalPrintFontStandards(enabled);
    setIsPrintFontStandardsEnabled?.(enabled);
  };

  const [internalStandard, setInternalStandard] = useState<'1145' | '1169' | 'both'>('1145');
  const activeStandard = externalNutritionStandard || internalStandard;
  const setActiveStandard = (std: '1145' | '1169' | 'both') => {
    setInternalStandard(std);
    onNutritionStandardChange?.(std);
  };

  const renderStandardSelector = (compact = false) => {
    const is1169 = activeStandard === '1169';
    return (
      <div
        className="inline-flex items-center bg-stone-100 p-1 rounded-full border border-stone-200 shadow-xs"
        onClick={(e) => e.stopPropagation()}
        role="group"
        aria-label="בחירת תקן תווית"
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setActiveStandard('1145');
          }}
          className={`${
            compact ? 'px-3 py-1 text-[11px]' : 'px-3.5 py-1.5 text-xs'
          } font-black rounded-full transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
            !is1169
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/60'
          }`}
          title='תקן ישראלי ת"י 1145 (סדר ישראלי: אנרגיה, שומנים, נתרן, פחמימות, חלבונים)'
        >
          <span>ת&quot;י 1145</span>
          {!compact && <span className="text-[10px] opacity-85 font-bold">(ישראלי)</span>}
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setActiveStandard('1169');
          }}
          className={`${
            compact ? 'px-3 py-1 text-[11px]' : 'px-3.5 py-1.5 text-xs'
          } font-black rounded-full transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
            is1169
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/60'
          }`}
          title="תקנה אירופית 1169 / רפורמת היבוא (סדר אירופי: אנרגיה, שומנים, פחמימות, סיבים, חלבונים, נתרן)"
        >
          <span>תקן 1169</span>
          {!compact && <span className="text-[10px] opacity-85 font-bold">(אירופי)</span>}
        </button>
      </div>
    );
  };

  const [internalLabelNotes, setInternalLabelNotes] = useState<string>(labelNotes || '');
  const effectiveLabelNotes = labelNotes !== undefined ? labelNotes : internalLabelNotes;
  const handleUpdateLabelNotes = (val: string) => {
    setInternalLabelNotes(val);
    onLabelNotesChange?.(val);
  };

  const [isInternalExpanded, setIsInternalExpanded] = useState(true);
  const [toolbarNetInput, setToolbarNetInput] = useState<string>('0');

  const effectivePackageNetWeight = packageNetWeight !== undefined ? packageNetWeight : (netWeight || 0);

  const statutoryFontSizes = useMemo(() => {
    let w = effectivePackageNetWeight;
    if (packageNetWeightUnit === 'kg' || packageNetWeightUnit === 'l') {
      w = effectivePackageNetWeight * 1000;
    }
    return getIS1145FontSizes(w);
  }, [effectivePackageNetWeight, packageNetWeightUnit]);

  const nutrientsSummary = useMemo(() => {
    const summary: Record<string, number> = {};
    (ingredients || [])
      .filter((ing) => !ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false)
      .forEach((ing) => {
        (ing.nutrients || []).forEach((n) => {
          summary[n.code] = (summary[n.code] || 0) + ((n.value * (ing.weight || 0)) / 100);
        });
      });
    return summary;
  }, [ingredients]);

  const [currentNetUnit, setCurrentNetUnit] = useState<'g' | 'kg' | 'ml' | 'l'>(() => {
    if (isLiquid) {
      return packageNetWeightUnit === 'l' ? 'l' : 'ml';
    }
    return packageNetWeightUnit === 'kg' ? 'kg' : 'g';
  });

  useEffect(() => {
    if (isLiquid) {
      if (packageNetWeightUnit === 'l' || packageNetWeightUnit === 'ml') {
        setCurrentNetUnit(packageNetWeightUnit);
      } else {
        setCurrentNetUnit('ml');
      }
    } else {
      if (packageNetWeightUnit === 'kg' || packageNetWeightUnit === 'g') {
        setCurrentNetUnit(packageNetWeightUnit);
      } else {
        setCurrentNetUnit('g');
      }
    }
  }, [packageNetWeightUnit, isLiquid]);

  const formatUnitNumber = (num: number): string => {
    if (isNaN(num) || num <= 0) return '0';
    if (Math.abs(num - Math.round(num)) < 0.0001) {
      return Math.round(num).toString();
    }
    return parseFloat(num.toFixed(3)).toString();
  };

  const getNetWeightDisplayDetails = () => {
    const rawVal = effectivePackageNetWeight;
    const activeUnit: 'g' | 'kg' | 'ml' | 'l' = isLiquid
      ? (currentNetUnit === 'l' ? 'l' : 'ml')
      : (currentNetUnit === 'kg' ? 'kg' : 'g');

    let formattedNumber = '0';
    let unitHe = 'גרם';
    let unitAr = 'غرام';

    if (isLiquid) {
      const d = recipeDensity && recipeDensity > 0 ? recipeDensity : 1;
      const mlVal = rawVal / d;
      if (activeUnit === 'l') {
        const lVal = mlVal / 1000;
        formattedNumber = formatUnitNumber(lVal);
        unitHe = 'ליטר';
        unitAr = 'لتر';
      } else {
        formattedNumber = formatUnitNumber(mlVal);
        unitHe = 'מ"ל';
        unitAr = 'مل';
      }
    } else {
      if (activeUnit === 'kg') {
        const kgVal = rawVal / 1000;
        formattedNumber = formatUnitNumber(kgVal);
        unitHe = 'ק"ג';
        unitAr = 'كغم';
      } else {
        formattedNumber = formatUnitNumber(rawVal);
        unitHe = 'גרם';
        unitAr = 'غرام';
      }
    }

    return {
      value: formattedNumber,
      unit: activeUnit,
      unitHe,
      unitAr,
      textHe: `תכולה נטו: ${formattedNumber} ${unitHe}`,
      textBi: `תכולה נטו / الوزن الصافي: ${formattedNumber} ${unitHe} / ${unitAr}`,
      textBiMohtawa: `תכולה נטו / المحتوى الصافي: ${formattedNumber} ${unitHe} / ${unitAr}`,
    };
  };

  const getDisplayNetWeight = () => {
    return getNetWeightDisplayDetails().value;
  };

  useEffect(() => {
    setToolbarNetInput(getNetWeightDisplayDetails().value);
  }, [packageNetWeight, currentNetUnit, isLiquid, recipeDensity]);

  const handleUnitToggle = (newUnit: 'g' | 'kg' | 'ml' | 'l') => {
    setCurrentNetUnit(newUnit);
    onPackageNetWeightUnitChange?.(newUnit);

    const rawVal = effectivePackageNetWeight;
    let newDisplay = '0';
    if (isLiquid) {
      const d = recipeDensity && recipeDensity > 0 ? recipeDensity : 1;
      const mlVal = rawVal / d;
      newDisplay = newUnit === 'l' ? formatUnitNumber(mlVal / 1000) : formatUnitNumber(mlVal);
    } else {
      newDisplay = newUnit === 'kg' ? formatUnitNumber(rawVal / 1000) : formatUnitNumber(rawVal);
    }

    setToolbarNetInput(newDisplay);
    onPackageNetWeightChange?.(effectivePackageNetWeight, newUnit);
  };

  const renderEditableNetWeightOnLabel = () => {
    const netDetails = getNetWeightDisplayDetails();
    return (
      <div
        className="font-black text-stone-600 tracking-tight mt-2 inline-flex items-center justify-center select-none"
        style={{
          fontSize: `${18 * zoomLevel}px`,
        }}
      >
        <span>
          {isArabicEnabled ? netDetails.textBi : netDetails.textHe}
        </span>
      </div>
    );
  };

  const getNutrientIdFromLabel = (itemHe: string): string => {
    const labelToCode: Record<string, string> = {
      'אנרגיה': 'energy_kcal',
      'אנרגיה (קלוריות)': 'energy_kcal',
      'אנרגיה (קק"ל)': 'energy_kcal',
      'סך השומנים': 'fat_g',
      'שומנים': 'fat_g',
      'חומצות שומן רוויות': 'saturated_fat_g',
      'חומצות שומן טראנס': 'trans_fat_g',
      'כולסטרול': 'cholesterol_mg',
      'נתרן': 'sodium_mg',
      'סך הפחמימות': 'carbs_g',
      'פחמימות': 'carbs_g',
      'סוכרים': 'sugars_g',
      'רב-כהליים': 'sugar_alcohols_g',
      'עמילנים': 'starch_g',
      'סיבים תזונתיים': 'fiber_g',
      'חלבונים': 'protein_g',
      'חלבון': 'protein_g'
    };
    
    let code = labelToCode[itemHe];
    if (!code) {
      const nutrient = ALL_NUTRIENTS.find(n => n.labelHe === itemHe || n.id === itemHe);
      if (nutrient) code = nutrient.id;
    }
    return code || itemHe;
  };
  const [selectedIngredient, setSelectedIngredient] = useState<any | null>(null);
  const [selectedAllergenId, setSelectedAllergenId] = useState<string | null>(null);
  const [selectedAllergenType, setSelectedAllergenType] = useState<"contains" | "mayContain" | null>(null);
  const [showExplanation, setShowExplanation] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [excludedDeclarations, setExcludedDeclarations] = useState<Set<string>>(new Set());

  const renderFontStandardsFrame = (zoom: number = 1) => {
    const netDetails = getNetWeightDisplayDetails();
    return (
      <div
        data-export-hide={!effectivePrintFontStandards ? "true" : undefined}
        className={`bg-white p-6 sm:p-8 rounded-[2.5rem] border-2 border-black/80 shadow-md text-right flex flex-col items-stretch w-full mb-6 transition-all ${
          !effectivePrintFontStandards ? "no-print export-hide-pdf border-stone-300" : ""
        }`}
        style={{
          backgroundColor: "#ffffff",
          width: "100%",
        }}
      >
        <div className="flex items-center justify-between border-b-2 border-stone-900/15 pb-2.5 mb-4 flex-wrap gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <Scale className="w-5 h-5 text-emerald-700 shrink-0" />
            <span
              className="font-black text-stone-900"
              style={{ fontSize: `${16 * zoom}px` }}
            >
              תקני גודל גופן מזערי וגודל תווית
            </span>
            <span
              className="text-xs font-black px-3 py-1 bg-emerald-100 text-emerald-850 rounded-full border border-emerald-200"
              style={{ fontSize: `${11 * zoom}px` }}
            >
              מתעדכן דינמית לפי משקל האריזה
            </span>
          </div>

          <label
            className={`no-print export-hide-pdf inline-flex items-center gap-2 px-3 py-1.5 rounded-full border cursor-pointer transition-all select-none ${
              effectivePrintFontStandards
                ? "bg-emerald-50 border-emerald-300 text-emerald-900 hover:bg-emerald-100/80"
                : "bg-stone-100 border-stone-300 text-stone-600 hover:bg-stone-200/70"
            }`}
            onClick={(e) => e.stopPropagation()}
            title="בחר האם לכלול את תקני גודל גופן מזערי וגודל תווית כחלק מהדוח בייצוא PDF"
          >
            <input
              type="checkbox"
              checked={effectivePrintFontStandards}
              onChange={(e) => handleTogglePrintFontStandards(e.target.checked)}
              className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
            />
            <span
              className="font-black"
              style={{ fontSize: `${Math.max(11, Math.round(12 * zoom))}px` }}
            >
              {effectivePrintFontStandards ? "כלול בדוח בייצוא PDF" : "אל תכלול בדוח בייצוא PDF"}
            </span>
          </label>
        </div>

        <div
          className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-stone-900 font-bold transition-opacity ${
            !effectivePrintFontStandards ? "opacity-50" : ""
          }`}
          style={{ fontSize: `${12.5 * zoom}px` }}
        >
          <div className="bg-stone-50/80 p-3.5 rounded-2xl border border-stone-200/80 space-y-1">
            <span className="text-[11px] font-black text-stone-500 block">משקל אריזה / תכולה נטו:</span>
            <span className="text-sm font-black text-emerald-800 block">
              {netDetails.value} {netDetails.unitHe} ({statutoryFontSizes.category})
            </span>
          </div>

          <div className="bg-stone-50/80 p-3.5 rounded-2xl border border-stone-200/80 space-y-1">
            <span className="text-[11px] font-black text-stone-500 block">שם המוצר / המזון והתכולה:</span>
            <span className="text-sm font-black text-stone-900 block">
              גובה אות מזערי: {statutoryFontSizes.name_content}
            </span>
          </div>

          <div className="bg-stone-50/80 p-3.5 rounded-2xl border border-stone-200/80 space-y-1">
            <span className="text-[11px] font-black text-stone-500 block">שם יצרן / משווק / יבואן:</span>
            <span className="text-sm font-black text-stone-900 block">
              גובה אות מזערי: {statutoryFontSizes.manufacturer}
            </span>
          </div>

          <div className="bg-stone-50/80 p-3.5 rounded-2xl border border-stone-200/80 space-y-1">
            <span className="text-[11px] font-black text-stone-500 block">סימון תאריך ייצור ותפוגה:</span>
            <span className="text-sm font-black text-stone-900 block">
              גובה אות מזערי: {statutoryFontSizes.date}
            </span>
          </div>

          <div className="bg-stone-50/80 p-3.5 rounded-2xl border border-stone-200/80 space-y-1">
            <span className="text-[11px] font-black text-stone-500 block">רכיבים, אלרגניים וכתובת:</span>
            <span className="text-sm font-black text-stone-900 block">
              גובה אות מזערי: {statutoryFontSizes.ingredients_address}
            </span>
          </div>

          <div className="bg-stone-50/80 p-3.5 rounded-2xl border border-stone-200/80 space-y-1">
            <span className="text-[11px] font-black text-stone-500 block">גודל תווית / שטח פנים מומלץ:</span>
            <span className="text-sm font-black text-stone-900 block">
              {statutoryFontSizes.labelAreaRecommendation}
            </span>
          </div>
        </div>

        <div
          className="mt-4 pt-3 border-t border-stone-200/80 flex items-center justify-between text-[11px] text-stone-500 font-bold flex-wrap gap-2"
          style={{ fontSize: `${11 * zoom}px` }}
        >
          <span>• קנה מידה להדפסה: קו כיול 50 מ"מ (5 ס"מ בדיוק)</span>
          <span className={effectivePrintFontStandards ? "text-emerald-700 font-black" : "text-stone-400 font-bold"}>
            {effectivePrintFontStandards
              ? "• נתוני תקני גודל גופן וגודל תווית אלו נכללים בדוח בייצוא PDF"
              : "• נתוני תקני גודל גופן וגודל תווית אלו לא ייכללו בדוח בייצוא PDF"}
          </span>
        </div>
      </div>
    );
  };

  const activeDeclarations = useMemo(() => {
    return selectedDeclarations;
  }, [selectedDeclarations]);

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

        const trimmedName = cleanParentheticalNotes(s.nameHe).trim();
        const allergenWrappedText = isAllergen
          ? `<b style="font-weight:905">${trimmedName}</b>`
          : trimmedName;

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
          const fullFormatted = formatAdditiveName(s.nameHe, s.eNumber).trim();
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
    return sortedSubItems.map((item) => item.text.trim()).join(", ");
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

        const trimmedName = cleanParentheticalNotes(s.nameHe).trim();
        normalSubItems.push({
          text: `${trimmedName}${qidValue}${nestedSubText}`,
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
        .map((s) => formatAdditiveName(s.nameHe, s.eNumber).trim())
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
    return sortedSubItems.map((item) => item.text.trim()).join(", ");
  };

  const [fopSugarScale, setFopSugarScale] = useState<number>(1.0);
  const [fopSatFatScale, setFopSatFatScale] = useState<number>(1.0);
  const [fopSodiumScale, setFopSodiumScale] = useState<number>(1.0);
  const [fopGreenScale, setFopGreenScale] = useState<number>(1.0);

  // Dynamic scaling SVG helpers for download
  const getSugarSvgWithScale = (scale: number) => {
    const size = Math.round(150 * scale);
    return sugarSvgContent
      .replace(/width="[^"]*"|width='[^']*'/g, `width="${size}"`)
      .replace(
        /height="[^"]*"|height='[^']*'/g,
        `height="${size}"`,
      );
  };

  const getSatFatSvgWithScale = (scale: number) => {
    const size = Math.round(150 * scale);
    return (
      `<?xml version="1.0" encoding="utf-8"?>
` +
      satFatSvgContent
        .replace(/width="[^"]*"|width='[^']*'/g, `width="${size}"`)
        .replace(
          /height="[^"]*"|height='[^']*'/g,
          `height="${size}"`,
        )
    );
  };

  const getSodiumSvgWithScale = (scale: number) => {
    const size = Math.round(150 * scale);
    if (sodiumSvgContent) {
      return (
        `<?xml version="1.0" encoding="utf-8"?>
` +
        sodiumSvgContent
          .replace(/width="[0-9%pxtem.]+"(pt)?|width='[0-9%pxtem.]+'(pt)?/g, `width="${size}"`)
          .replace(
            /height="[0-9%pxtem.]+"(pt)?|height='[0-9%pxtem.]+'(pt)?/g,
            `height="${size}"`,
          )
      );
    }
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
        .replace(/width="[^"]*"|width='[^']*'/g, `width="${size}"`)
        .replace(
          /height="[^"]*"|height='[^']*'/g,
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
  const DEFAULT_SUGAR_SVG = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="94.0059" height="94.0029" viewBox="0 0 94.0059 94.0029">
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" stroke="transparent" stroke-width="0.8" d="M 90.207031 47.003906 C 90.207031 70.066406 71.511719 88.757812 48.453125 88.757812 C 25.386719 88.757812 6.695312 70.066406 6.695312 47.003906 C 6.695312 23.9375 25.386719 5.246094 48.453125 5.246094 C 71.511719 5.246094 90.207031 23.9375 90.207031 47.003906 "/>
<path fill-rule="nonzero" fill="rgb(93.292236%, 15.174866%, 13.412476%)" fill-opacity="1" d="M 48.453125 7.4375 C 26.597656 7.4375 8.886719 25.152344 8.886719 47.003906 C 8.886719 68.855469 26.597656 86.566406 48.453125 86.566406 C 70.300781 86.566406 88.015625 68.855469 88.015625 47.003906 C 88.015625 25.152344 70.300781 7.4375 48.453125 7.4375 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 48.453125 24.136719 C 61.066406 24.136719 71.316406 34.386719 71.316406 47.003906 C 71.316406 59.617188 61.066406 69.867188 48.453125 69.867188 C 35.839844 69.867188 25.585938 59.617188 25.585938 47.003906 C 25.585938 34.386719 35.839844 24.136719 48.453125 24.136719 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 41.578125 21.414062 C 41.492188 21.773438 41.175781 22.066406 40.632812 22.285156 C 40.082031 22.515625 39.652344 22.53125 39.347656 22.332031 L 37.371094 17.5 C 37.070312 16.773438 36.585938 16.234375 35.917969 15.894531 C 35.207031 15.535156 34.464844 15.511719 33.695312 15.828125 C 32.890625 16.152344 32.265625 16.664062 31.828125 17.34375 C 31.511719 17.28125 31.28125 17.070312 31.132812 16.703125 C 30.988281 16.351562 30.992188 16.019531 31.15625 15.703125 C 31.640625 15.082031 32.488281 14.515625 33.703125 14.019531 C 34.972656 13.5 36.140625 13.460938 37.1875 13.898438 C 38.242188 14.335938 39.042969 15.230469 39.59375 16.578125 Z M 41.578125 21.414062 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 50.382812 16.035156 C 50.472656 17.65625 49.996094 18.980469 48.945312 20.003906 C 47.996094 20.917969 46.839844 21.414062 45.453125 21.496094 C 44.339844 21.558594 43.417969 21.417969 42.6875 21.070312 C 42.414062 20.894531 42.269531 20.605469 42.242188 20.207031 C 42.214844 19.792969 42.328125 19.5 42.585938 19.335938 C 43.207031 19.773438 43.859375 19.972656 44.554688 19.933594 C 45.523438 19.875 46.328125 19.523438 46.957031 18.878906 C 47.621094 18.1875 47.929688 17.289062 47.863281 16.191406 C 47.796875 15.085938 47.390625 14.226562 46.644531 13.613281 C 45.953125 13.046875 45.117188 12.792969 44.140625 12.851562 C 43.40625 12.894531 42.777344 13.152344 42.253906 13.625 C 41.988281 13.453125 41.847656 13.183594 41.832031 12.808594 C 41.808594 12.410156 41.914062 12.101562 42.15625 11.890625 C 42.808594 11.484375 43.707031 11.242188 44.851562 11.175781 C 46.242188 11.09375 47.464844 11.457031 48.5 12.257812 C 49.664062 13.15625 50.289062 14.414062 50.382812 16.035156 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 53.46875 21.402344 C 53.171875 21.644531 52.746094 21.726562 52.203125 21.640625 C 51.65625 21.550781 51.285156 21.335938 51.097656 21.007812 L 52.628906 11.6875 C 52.886719 11.464844 53.308594 11.402344 53.894531 11.5 C 54.453125 11.589844 54.828125 11.785156 55.011719 12.082031 Z M 53.46875 21.402344 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 61.71875 19.996094 C 62.132812 18.964844 62.289062 18.058594 62.179688 17.273438 C 62.054688 16.464844 61.667969 15.890625 61.003906 15.554688 C 60.355469 15.226562 59.722656 15.265625 59.113281 15.683594 C 58.5 16.09375 57.988281 16.808594 57.574219 17.820312 C 57.160156 18.839844 57.023438 19.75 57.152344 20.566406 C 57.285156 21.375 57.65625 21.9375 58.28125 22.25 C 58.917969 22.582031 59.550781 22.535156 60.167969 22.132812 C 60.78125 21.730469 61.300781 21.015625 61.71875 19.996094 M 63.753906 20.988281 C 63.113281 22.558594 62.207031 23.566406 61.039062 24.011719 C 59.976562 24.414062 58.859375 24.316406 57.679688 23.71875 C 56.542969 23.140625 55.753906 22.269531 55.328125 21.09375 C 54.84375 19.792969 54.917969 18.363281 55.542969 16.816406 C 56.167969 15.28125 57.085938 14.285156 58.277344 13.832031 C 59.351562 13.425781 60.460938 13.507812 61.601562 14.089844 C 62.777344 14.683594 63.578125 15.5625 64.011719 16.714844 C 64.476562 17.992188 64.394531 19.417969 63.753906 20.988281 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 83.910156 32.320312 C 83.539062 31.453125 82.4375 30.890625 81.109375 30.890625 C 80.429688 30.890625 79.710938 31.03125 78.96875 31.3125 L 78.871094 31.351562 L 78.777344 31.414062 C 78.597656 31.535156 60.753906 43.734375 56.664062 45.96875 C 56.464844 46.074219 56.289062 46.125 56.128906 46.125 C 56.058594 46.125 56 46.121094 55.925781 46.097656 C 55.882812 46.074219 55.8125 46.039062 55.726562 45.992188 C 54.449219 45.292969 53.214844 44.726562 52.035156 44.277344 C 50.148438 41.144531 46.835938 38.859375 43.890625 38.859375 C 40.117188 38.859375 35.910156 42.460938 34.710938 46.429688 C 33.992188 46.871094 33.332031 47.363281 32.78125 47.894531 C 31.691406 48.941406 30.453125 50.601562 32.183594 52.863281 L 32.230469 52.925781 L 32.285156 52.972656 C 36.113281 56.566406 42.042969 56.953125 44.40625 56.953125 C 45.453125 56.953125 46.457031 56.882812 47.167969 56.757812 C 51.890625 55.910156 54.738281 54.035156 55.847656 51.039062 C 56.4375 49.433594 58.136719 48.648438 60.105469 47.734375 C 60.808594 47.402344 61.539062 47.066406 62.269531 46.667969 C 64.222656 45.589844 71.480469 42.144531 76.285156 39.859375 C 78.097656 38.996094 79.625 38.269531 80.523438 37.839844 C 84.820312 35.765625 84.324219 33.292969 83.910156 32.320312 "/>
<path fill-rule="nonzero" fill="rgb(93.292236%, 15.174866%, 13.412476%)" fill-opacity="1" d="M 80.125 37.015625 C 76.773438 38.640625 64.523438 44.382812 61.824219 45.867188 C 59.011719 47.410156 55.953125 48.117188 54.996094 50.722656 C 53.839844 53.835938 50.652344 55.207031 47 55.851562 C 46.441406 55.960938 45.53125 56.042969 44.40625 56.042969 C 41.148438 56.042969 36.132812 55.332031 32.90625 52.308594 C 31.855469 50.929688 32.0625 49.863281 33.417969 48.550781 C 33.449219 48.511719 33.496094 48.480469 33.53125 48.449219 C 33.632812 49.25 33.9375 50 34.464844 50.660156 C 36.039062 52.652344 39.566406 53.835938 43.890625 53.835938 C 47.316406 53.835938 51.632812 52.972656 53.472656 50.554688 C 54.308594 49.433594 54.539062 48.089844 54.132812 46.671875 C 54.078125 46.476562 54.015625 46.292969 53.949219 46.097656 C 54.890625 46.558594 55.511719 46.929688 55.601562 46.960938 C 55.773438 47.015625 55.949219 47.042969 56.128906 47.042969 C 56.445312 47.042969 56.769531 46.957031 57.101562 46.765625 C 61.277344 44.488281 79.292969 32.167969 79.292969 32.167969 C 79.980469 31.910156 80.589844 31.800781 81.109375 31.800781 C 82.199219 31.800781 82.894531 32.261719 83.070312 32.683594 C 83.734375 34.238281 82.644531 35.796875 80.125 37.015625 M 35.503906 47.15625 C 36.382812 43.386719 40.464844 39.820312 43.890625 39.820312 C 47.242188 39.820312 51.167969 43.269531 52.292969 47.195312 C 52.53125 48.039062 52.414062 48.757812 51.9375 49.394531 C 50.773438 50.929688 47.621094 51.921875 43.890625 51.921875 C 40.261719 51.921875 37.152344 50.957031 35.96875 49.464844 C 35.441406 48.800781 35.289062 48.050781 35.503906 47.15625 M 84.753906 31.96875 C 84.234375 30.757812 82.804688 30.042969 81.109375 29.980469 C 80.097656 29.9375 78.984375 30.214844 78.261719 30.660156 C 78.144531 30.734375 60.277344 42.957031 56.230469 45.164062 C 56.203125 45.175781 56.183594 45.183594 56.171875 45.195312 C 56.167969 45.195312 56.164062 45.191406 56.164062 45.191406 C 54.976562 44.542969 53.832031 44.011719 52.722656 43.566406 C 50.652344 40.292969 47.125 37.898438 43.890625 37.898438 C 39.78125 37.898438 35.300781 41.550781 33.871094 45.890625 C 33.242188 46.296875 32.722656 46.820312 32.148438 47.238281 C 28.1875 50.089844 31.660156 53.640625 31.660156 53.640625 C 35.691406 57.574219 41.933594 57.863281 44.40625 57.863281 C 45.527344 57.863281 46.5625 57.792969 47.324219 57.65625 C 52.402344 56.746094 55.46875 54.691406 56.703125 51.355469 C 57.148438 50.164062 58.429688 49.519531 60.488281 48.5625 C 61.210938 48.226562 61.953125 47.878906 62.707031 47.46875 C 64.636719 46.410156 71.882812 42.960938 76.675781 40.6875 C 78.492188 39.824219 80.023438 39.097656 80.917969 38.664062 C 86.0625 36.171875 85.152344 32.910156 84.753906 31.96875 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 17.488281 65 C 17.160156 64.894531 16.910156 64.652344 16.734375 64.261719 C 16.554688 63.878906 16.527344 63.53125 16.660156 63.214844 L 20.800781 61.300781 C 21.542969 60.957031 22.03125 60.480469 22.269531 59.878906 C 22.507812 59.273438 22.46875 58.625 22.148438 57.9375 C 21.78125 57.144531 21.207031 56.53125 20.429688 56.085938 C 20.492188 55.835938 20.679688 55.644531 20.984375 55.5 C 21.253906 55.375 21.527344 55.359375 21.808594 55.449219 C 22.5 55.890625 23.101562 56.671875 23.621094 57.792969 C 24.125 58.871094 24.234375 59.855469 23.960938 60.753906 C 23.664062 61.722656 22.941406 62.472656 21.796875 63.003906 Z M 15.410156 60.515625 C 15.078125 60.394531 14.824219 60.144531 14.648438 59.757812 C 14.472656 59.378906 14.449219 59.039062 14.585938 58.734375 L 18.941406 56.71875 C 19.292969 56.785156 19.554688 57.003906 19.730469 57.378906 C 19.90625 57.757812 19.917969 58.132812 19.765625 58.5 Z M 15.410156 60.515625 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 23.707031 72.835938 C 23.371094 72.824219 23.0625 72.660156 22.78125 72.335938 C 22.5 72.015625 22.386719 71.6875 22.421875 71.351562 L 25.871094 68.363281 C 26.488281 67.824219 26.828125 67.234375 26.886719 66.585938 C 26.945312 65.941406 26.726562 65.332031 26.230469 64.757812 C 25.660156 64.097656 24.941406 63.664062 24.066406 63.457031 C 24.058594 63.199219 24.183594 62.960938 24.4375 62.742188 C 24.664062 62.542969 24.921875 62.453125 25.21875 62.460938 C 26.003906 62.695312 26.800781 63.277344 27.609375 64.210938 C 28.386719 65.109375 28.769531 66.023438 28.753906 66.960938 C 28.738281 67.972656 28.25 68.898438 27.296875 69.722656 Z M 20.472656 69.105469 C 20.121094 69.078125 19.808594 68.90625 19.527344 68.585938 C 19.253906 68.273438 19.140625 67.949219 19.1875 67.621094 L 22.8125 64.476562 C 23.167969 64.441406 23.480469 64.582031 23.753906 64.894531 C 24.027344 65.210938 24.144531 65.566406 24.097656 65.960938 Z M 20.472656 69.105469 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 27.230469 75.582031 C 26.90625 75.65625 26.570312 75.554688 26.21875 75.28125 C 25.859375 75 25.679688 74.699219 25.679688 74.378906 L 30.714844 67.90625 C 30.996094 67.835938 31.324219 67.949219 31.703125 68.246094 C 32.074219 68.53125 32.261719 68.824219 32.265625 69.113281 Z M 27.230469 75.582031 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 36.148438 79.289062 C 36.234375 79.496094 36.203125 79.742188 36.058594 80.027344 C 35.914062 80.320312 35.726562 80.496094 35.492188 80.5625 L 29.03125 77.308594 C 28.953125 77.089844 28.992188 76.832031 29.136719 76.542969 C 29.285156 76.246094 29.464844 76.074219 29.675781 76.03125 L 34.113281 78.265625 C 33.984375 77.871094 34.089844 77.324219 34.445312 76.628906 L 35.21875 75.085938 C 35.542969 74.441406 35.625 73.808594 35.460938 73.179688 C 35.285156 72.527344 34.875 72.039062 34.230469 71.710938 C 33.605469 71.398438 32.910156 71.285156 32.140625 71.371094 C 32.078125 71.125 32.117188 70.863281 32.257812 70.582031 C 32.386719 70.324219 32.574219 70.140625 32.816406 70.027344 C 33.535156 69.96875 34.382812 70.1875 35.371094 70.683594 C 36.386719 71.195312 37.046875 71.917969 37.347656 72.847656 C 37.660156 73.808594 37.535156 74.851562 36.976562 75.964844 L 35.910156 78.085938 C 35.621094 78.660156 35.59375 79.011719 35.835938 79.132812 Z M 36.148438 79.289062 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 42.667969 82.136719 C 42.433594 82.34375 42.097656 82.394531 41.660156 82.292969 C 41.214844 82.1875 40.914062 81.988281 40.769531 81.695312 L 41.519531 78.460938 L 41.449219 78.445312 C 41.03125 78.347656 40.640625 78.46875 40.277344 78.800781 C 39.914062 79.136719 39.65625 79.628906 39.507812 80.273438 L 39.257812 81.34375 C 39.011719 81.542969 38.699219 81.597656 38.316406 81.507812 C 37.917969 81.417969 37.667969 81.226562 37.554688 80.949219 L 37.800781 79.875 C 38.03125 78.890625 38.480469 78.175781 39.148438 77.730469 C 39.816406 77.289062 40.613281 77.171875 41.535156 77.386719 L 41.757812 77.441406 L 41.980469 76.488281 C 42.101562 75.960938 42.082031 75.511719 41.917969 75.136719 C 41.738281 74.742188 41.414062 74.488281 40.949219 74.378906 C 40.457031 74.265625 40.007812 74.363281 39.605469 74.675781 C 39.457031 74.425781 39.417969 74.144531 39.488281 73.839844 C 39.554688 73.554688 39.691406 73.34375 39.902344 73.207031 C 40.40625 72.996094 41.019531 72.976562 41.742188 73.144531 C 43.652344 73.589844 44.347656 74.917969 43.832031 77.128906 Z M 42.667969 82.136719 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 58.175781 81.347656 C 58.042969 81.625 57.738281 81.804688 57.273438 81.882812 C 56.792969 81.960938 56.445312 81.890625 56.238281 81.667969 L 55.339844 76.242188 C 55.265625 75.804688 55.105469 75.46875 54.855469 75.238281 C 54.605469 75.007812 54.304688 74.921875 53.953125 74.980469 L 52.496094 75.222656 C 52.289062 75.257812 52.25 75.65625 52.378906 76.429688 L 52.921875 79.703125 C 53.238281 81.601562 52.605469 82.679688 51.023438 82.941406 C 50.628906 83.007812 50.292969 82.972656 50.023438 82.835938 C 49.789062 82.710938 49.648438 82.496094 49.597656 82.1875 C 49.546875 81.882812 49.613281 81.625 49.785156 81.40625 C 49.960938 81.582031 50.160156 81.652344 50.386719 81.613281 C 50.949219 81.519531 51.152344 81.007812 51 80.078125 L 50.542969 77.300781 C 50.394531 76.417969 50.492188 75.816406 50.832031 75.496094 L 49.15625 75.773438 C 48.9375 75.65625 48.800781 75.425781 48.746094 75.085938 C 48.691406 74.757812 48.75 74.507812 48.914062 74.332031 L 53.902344 73.503906 C 55.832031 73.183594 56.964844 74.015625 57.292969 76 Z M 58.175781 81.347656 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 62.46875 79.570312 C 62.371094 79.886719 62.113281 80.128906 61.699219 80.296875 C 61.277344 80.464844 60.925781 80.46875 60.648438 80.304688 L 57.582031 72.703125 C 57.660156 72.425781 57.921875 72.195312 58.367188 72.015625 C 58.800781 71.839844 59.148438 71.824219 59.402344 71.96875 Z M 62.46875 79.570312 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 70.246094 71.488281 C 70.90625 72.429688 71.144531 73.308594 70.960938 74.125 C 70.808594 74.808594 70.386719 75.390625 69.695312 75.875 C 69.195312 76.226562 68.769531 76.394531 68.425781 76.382812 C 68.210938 76.304688 68.027344 76.164062 67.886719 75.957031 C 67.699219 75.691406 67.640625 75.453125 67.703125 75.246094 C 68.054688 75.242188 68.335938 75.167969 68.539062 75.023438 C 68.875 74.792969 69.0625 74.46875 69.101562 74.054688 C 69.152344 73.609375 69.015625 73.160156 68.695312 72.703125 L 66.914062 70.15625 C 66.703125 69.855469 66.453125 69.667969 66.164062 69.589844 C 65.90625 69.523438 65.679688 69.5625 65.480469 69.703125 C 65.085938 69.976562 65 70.507812 65.226562 71.289062 L 66.945312 77.292969 C 66.925781 77.621094 66.703125 77.929688 66.277344 78.230469 C 65.828125 78.542969 65.472656 78.632812 65.214844 78.503906 L 63.871094 73.289062 C 63.753906 73.40625 63.59375 73.472656 63.390625 73.496094 C 63.1875 73.519531 63.015625 73.484375 62.871094 73.394531 L 60.371094 71.886719 C 60.335938 71.628906 60.527344 71.351562 60.949219 71.058594 C 61.359375 70.765625 61.710938 70.664062 62 70.746094 L 64.054688 71.9375 L 63.917969 71.4375 C 63.550781 70.0625 63.886719 69.011719 64.929688 68.28125 C 65.507812 67.875 66.089844 67.707031 66.675781 67.773438 C 67.378906 67.851562 67.992188 68.269531 68.519531 69.023438 Z M 70.246094 71.488281 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 75.054688 63.941406 C 76.160156 64.820312 76.753906 65.875 76.839844 67.105469 C 76.914062 68.199219 76.597656 69.191406 75.894531 70.074219 C 75.324219 70.789062 74.726562 71.265625 74.105469 71.507812 C 73.839844 71.570312 73.574219 71.492188 73.300781 71.273438 C 73.019531 71.046875 72.894531 70.8125 72.925781 70.5625 C 73.550781 70.441406 74.035156 70.160156 74.390625 69.71875 C 74.886719 69.097656 75.097656 68.410156 75.023438 67.660156 C 74.941406 66.851562 74.527344 66.148438 73.78125 65.554688 C 73.03125 64.953125 72.25 64.703125 71.445312 64.804688 C 70.695312 64.898438 70.074219 65.253906 69.578125 65.878906 C 69.203125 66.347656 69.027344 66.875 69.046875 67.46875 C 68.792969 67.523438 68.539062 67.453125 68.285156 67.25 C 68.011719 67.03125 67.871094 66.792969 67.863281 66.523438 C 67.960938 65.890625 68.300781 65.210938 68.878906 64.480469 C 69.59375 63.585938 70.496094 63.058594 71.582031 62.898438 C 72.796875 62.710938 73.957031 63.058594 75.054688 63.941406 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 81.105469 57.839844 C 81.308594 57.746094 81.554688 57.765625 81.847656 57.898438 C 82.144531 58.035156 82.328125 58.21875 82.402344 58.449219 L 79.40625 65.027344 C 79.183594 65.113281 78.925781 65.089844 78.632812 64.953125 C 78.332031 64.820312 78.15625 64.644531 78.101562 64.433594 L 80.160156 59.914062 C 79.773438 60.058594 79.222656 59.972656 78.511719 59.648438 L 76.945312 58.933594 C 76.289062 58.632812 75.648438 58.578125 75.027344 58.765625 C 74.382812 58.964844 73.910156 59.390625 73.609375 60.050781 C 73.320312 60.6875 73.234375 61.386719 73.347656 62.152344 C 73.105469 62.226562 72.84375 62.199219 72.554688 62.066406 C 72.292969 61.949219 72.101562 61.769531 71.980469 61.527344 C 71.894531 60.816406 72.078125 59.957031 72.539062 58.949219 C 73.011719 57.914062 73.707031 57.230469 74.621094 56.890625 C 75.574219 56.539062 76.617188 56.625 77.753906 57.140625 L 79.914062 58.125 C 80.5 58.394531 80.847656 58.40625 80.960938 58.160156 Z M 81.105469 57.839844 "/>
</svg>`;

  const [sugarSvgContent, setSugarSvgContent] =
    useState<string>(DEFAULT_SUGAR_SVG);
  const [sugarDownloadUrl, setSugarDownloadUrl] =
    useState<string>("/sugar_high.svg");

  // Default SVG representation for Israel's "high saturated fat" stamp (Ministry of Health standard)
  const DEPRECATED_DEFAULT_SAT_FAT_SVG = `<svg xmlns="http://www.w3.org/2000/xlink" xmlns="http://www.w3.org/2000/svg" width="94.0127pt" height="94.0049pt" viewBox="0 0 94.0127 94.0049">
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 88.507812 47.007812 C 88.507812 70.066406 69.816406 88.757812 46.753906 88.757812 C 23.691406 88.757812 4.996094 70.066406 4.996094 47.007812 C 4.996094 23.9375 23.691406 5.246094 46.753906 5.246094 C 69.816406 5.246094 88.507812 23.9375 88.507812 47.007812 "/>
<path fill-rule="nonzero" fill="rgb(93.292236%, 15.174866%, 13.412476%)" fill-opacity="1" d="M 46.753906 7.4375 C 24.902344 7.4375 7.1875 25.148438 7.1875 47.007812 C 7.1875 68.855469 24.902344 86.566406 46.753906 86.566406 C 68.605469 86.566406 86.320312 68.855469 86.320312 47.007812 C 86.320312 25.148438 68.605469 7.4375 46.753906 7.4375 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 46.753906 24.136719 C 59.367188 24.136719 69.617188 34.390625 69.617188 47.007812 C 69.617188 59.617188 59.367188 69.871094 46.753906 69.871094 C 34.136719 69.871094 23.886719 59.617188 23.886719 47.007812 C 23.886719 34.390625 34.136719 24.136719 46.753906 24.136719 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 24.035156 26.292969 C 24.097656 26.675781 23.953125 27.078125 23.605469 27.503906 C 23.25 27.933594 22.882812 28.144531 22.503906 28.148438 L 18.488281 24.839844 C 18.425781 24.503906 18.582031 24.109375 18.953125 23.65625 C 19.320312 23.214844 19.675781 22.988281 20.019531 22.984375 Z M 24.035156 26.292969 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 30.101562 26.320312 C 30.109375 26.707031 29.90625 27.085938 29.5 27.453125 C 29.085938 27.828125 28.695312 27.984375 28.316406 27.933594 L 21.988281 20.917969 C 21.96875 20.578125 22.183594 20.207031 22.621094 19.816406 C 23.042969 19.429688 23.429688 19.261719 23.773438 19.308594 Z M 30.101562 26.320312 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 33.273438 24.070312 C 33.21875 24.457031 32.96875 24.804688 32.511719 25.105469 C 32.046875 25.414062 31.632812 25.515625 31.265625 25.402344 L 26.042969 17.53125 C 26.082031 17.195312 26.339844 16.863281 26.832031 16.539062 C 27.3125 16.222656 27.714844 16.105469 28.046875 16.203125 Z M 33.273438 24.070312 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 40.121094 20.949219 C 40.042969 21.308594 39.730469 21.597656 39.1875 21.820312 C 38.625 22.050781 38.195312 22.070312 37.902344 21.867188 L 35.90625 17.042969 C 35.605469 16.316406 35.117188 15.78125 34.453125 15.441406 C 33.734375 15.082031 32.992188 15.058594 32.230469 15.378906 C 31.429688 15.710938 30.800781 16.21875 30.363281 16.898438 C 30.046875 16.839844 29.816406 16.628906 29.667969 16.261719 C 29.519531 15.914062 29.527344 15.578125 29.683594 15.261719 C 30.167969 14.636719 31.019531 14.074219 32.234375 13.574219 C 33.503906 13.046875 34.660156 13.003906 35.71875 13.441406 C 36.769531 13.875 37.570312 14.769531 38.132812 16.113281 Z M 40.121094 20.949219 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 47.375 23.042969 C 47.128906 23.339844 46.730469 23.496094 46.179688 23.507812 C 45.617188 23.511719 45.214844 23.371094 44.972656 23.082031 L 44.738281 10.933594 C 44.953125 10.671875 45.355469 10.53125 45.9375 10.523438 C 46.515625 10.511719 46.914062 10.636719 47.144531 10.894531 Z M 47.375 23.042969 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 58.621094 19.378906 C 58.234375 20.648438 57.585938 21.480469 56.671875 21.882812 C 55.914062 22.21875 55.035156 22.234375 54.046875 21.933594 C 53.328125 21.71875 52.839844 21.445312 52.585938 21.121094 C 52.492188 20.863281 52.492188 20.597656 52.578125 20.320312 C 52.683594 19.964844 52.863281 19.742188 53.109375 19.652344 C 53.386719 19.976562 53.671875 20.1875 53.960938 20.277344 C 54.4375 20.421875 54.886719 20.371094 55.3125 20.117188 C 55.773438 19.851562 56.09375 19.414062 56.28125 18.796875 L 57.324219 15.371094 C 57.441406 14.964844 57.433594 14.601562 57.277344 14.28125 C 57.144531 13.996094 56.929688 13.8125 56.644531 13.726562 C 56.089844 13.554688 55.515625 13.847656 54.949219 14.601562 L 50.589844 20.386719 C 50.261719 20.59375 49.792969 20.605469 49.183594 20.421875 C 48.550781 20.226562 48.1875 19.964844 48.113281 19.632812 L 52.015625 14.746094 C 51.816406 14.71875 51.628906 14.617188 51.457031 14.449219 C 51.277344 14.277344 51.171875 14.09375 51.144531 13.898438 L 50.652344 10.53125 C 50.867188 10.316406 51.28125 10.300781 51.882812 10.484375 C 52.472656 10.664062 52.839844 10.914062 52.980469 11.242188 L 53.441406 13.976562 L 53.808594 13.5 C 54.824219 12.195312 56.078125 11.769531 57.570312 12.226562 C 58.394531 12.476562 59.003906 12.894531 59.398438 13.484375 C 59.859375 14.1875 59.9375 15.046875 59.628906 16.0625 Z M 58.621094 19.378906 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 60.550781 24.261719 C 60.183594 24.394531 59.765625 24.324219 59.285156 24.054688 C 58.796875 23.78125 58.523438 23.457031 58.453125 23.082031 L 63.085938 14.847656 C 63.402344 14.730469 63.824219 14.8125 64.332031 15.101562 C 64.832031 15.382812 65.117188 15.691406 65.183594 16.03125 Z M 60.550781 24.261719 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 68.070312 27.371094 C 67.671875 27.394531 67.292969 27.234375 66.933594 26.898438 C 66.554688 26.535156 66.363281 26.160156 66.363281 25.769531 L 71.1875 20.652344 C 71.570312 20.648438 71.953125 20.828125 72.339844 21.183594 C 72.710938 21.535156 72.894531 21.894531 72.890625 22.265625 Z M 73.128906 28.546875 C 71.941406 29.8125 70.632812 30.457031 69.203125 30.492188 C 67.769531 30.527344 66.417969 29.9375 65.140625 28.730469 C 63.867188 27.535156 63.207031 26.214844 63.164062 24.777344 C 63.113281 23.34375 63.683594 22.003906 64.863281 20.75 L 67.886719 17.546875 C 68.257812 17.523438 68.652344 17.710938 69.070312 18.105469 C 69.527344 18.53125 69.71875 18.902344 69.652344 19.207031 L 66.476562 22.578125 C 65.6875 23.414062 65.273438 24.277344 65.230469 25.167969 C 65.1875 26.0625 65.535156 26.851562 66.265625 27.539062 C 66.996094 28.230469 67.800781 28.539062 68.6875 28.457031 C 69.566406 28.375 70.417969 27.902344 71.242188 27.027344 L 74.394531 23.683594 C 74.808594 23.703125 75.21875 23.902344 75.621094 24.285156 C 76.011719 24.65625 76.191406 25.003906 76.15625 25.34375 Z M 73.128906 28.546875 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 15.789062 65 C 15.464844 64.898438 15.214844 64.652344 15.035156 64.261719 C 14.859375 63.878906 14.832031 63.53125 14.964844 63.21875 L 19.105469 61.300781 C 19.84375 60.957031 20.335938 60.480469 20.574219 59.878906 C 20.8125 59.273438 20.769531 58.628906 20.449219 57.9375 C 20.085938 57.148438 19.511719 56.53125 18.734375 56.085938 C 18.796875 55.839844 18.980469 55.644531 19.285156 55.503906 C 19.558594 55.375 19.832031 55.359375 20.113281 55.449219 C 20.804688 55.890625 21.40625 56.675781 21.925781 57.792969 C 22.425781 58.871094 22.539062 59.855469 22.265625 60.753906 C 21.96875 61.722656 21.246094 62.472656 20.097656 63.003906 Z M 13.714844 60.519531 C 13.382812 60.398438 13.128906 60.144531 12.949219 59.761719 C 12.773438 59.378906 12.757812 59.039062 12.886719 58.738281 L 17.242188 56.71875 C 17.597656 56.785156 17.859375 57.007812 18.03125 57.378906 C 18.210938 57.761719 18.222656 58.132812 18.070312 58.5 Z M 13.714844 60.519531 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 22.011719 72.835938 C 21.675781 72.828125 21.363281 72.660156 21.082031 72.335938 C 20.804688 72.015625 20.6875 71.6875 20.726562 71.351562 L 24.171875 68.363281 C 24.789062 67.828125 25.128906 67.234375 25.191406 66.589844 C 25.25 65.945312 25.03125 65.332031 24.535156 64.757812 C 23.960938 64.101562 23.242188 63.667969 22.371094 63.457031 C 22.363281 63.199219 22.488281 62.964844 22.742188 62.742188 C 22.964844 62.546875 23.226562 62.453125 23.523438 62.460938 C 24.308594 62.695312 25.105469 63.28125 25.914062 64.210938 C 26.691406 65.109375 27.074219 66.027344 27.058594 66.960938 C 27.039062 67.976562 26.554688 68.898438 25.601562 69.722656 Z M 18.773438 69.105469 C 18.421875 69.082031 18.109375 68.910156 17.832031 68.589844 C 17.558594 68.273438 17.445312 67.949219 17.488281 67.621094 L 21.113281 64.476562 C 21.472656 64.441406 21.785156 64.582031 22.058594 64.894531 C 22.332031 65.210938 22.449219 65.566406 22.402344 65.960938 Z M 18.773438 69.105469 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 25.53125 75.585938 C 25.210938 75.65625 24.875 75.554688 24.519531 75.28125 C 24.160156 75 23.980469 74.703125 23.980469 74.378906 L 29.019531 67.910156 C 29.300781 67.835938 29.628906 67.953125 30.007812 68.246094 C 30.375 68.535156 30.566406 68.824219 30.566406 69.117188 Z M 25.53125 75.585938 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 34.453125 79.289062 C 34.539062 79.496094 34.507812 79.742188 34.363281 80.027344 C 34.21875 80.320312 34.027344 80.496094 33.796875 80.5625 L 27.335938 77.308594 C 27.257812 77.089844 27.292969 76.832031 27.4375 76.542969 C 27.589844 76.246094 27.769531 76.078125 27.980469 76.03125 L 32.417969 78.265625 C 32.285156 77.871094 32.394531 77.324219 32.746094 76.628906 L 33.523438 75.089844 C 33.847656 74.445312 33.929688 73.808594 33.765625 73.179688 C 33.589844 72.527344 33.179688 72.039062 32.53125 71.714844 C 31.910156 71.398438 31.214844 71.285156 30.445312 71.371094 C 30.382812 71.125 30.421875 70.863281 30.558594 70.582031 C 30.6875 70.324219 30.878906 70.140625 31.121094 70.027344 C 31.835938 69.96875 32.6875 70.1875 33.675781 70.6875 C 34.691406 71.195312 35.347656 71.917969 35.652344 72.847656 C 35.964844 73.8125 35.839844 74.851562 35.28125 75.964844 L 34.214844 78.085938 C 33.921875 78.664062 33.898438 79.011719 34.140625 79.132812 Z M 34.453125 79.289062 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 40.972656 82.136719 C 40.734375 82.34375 40.398438 82.394531 39.960938 82.292969 C 39.515625 82.191406 39.21875 81.988281 39.074219 81.695312 L 39.824219 78.460938 L 39.75 78.445312 C 39.332031 78.347656 38.941406 78.46875 38.578125 78.804688 C 38.214844 79.140625 37.960938 79.628906 37.808594 80.273438 L 37.5625 81.34375 C 37.316406 81.542969 37.003906 81.597656 36.621094 81.507812 C 36.222656 81.417969 35.96875 81.230469 35.855469 80.949219 L 36.105469 79.878906 C 36.335938 78.890625 36.785156 78.175781 37.453125 77.730469 C 38.121094 77.289062 38.914062 77.171875 39.835938 77.390625 L 40.0625 77.441406 L 40.28125 76.488281 C 40.40625 75.960938 40.386719 75.511719 40.21875 75.136719 C 40.039062 74.742188 39.71875 74.488281 39.25 74.378906 C 38.757812 74.265625 38.3125 74.363281 37.910156 74.679688 C 37.757812 74.425781 37.71875 74.144531 37.792969 73.839844 C 37.855469 73.554688 37.996094 73.34375 38.203125 73.210938 C 38.707031 73 39.324219 72.976562 40.046875 73.144531 C 41.953125 73.589844 42.652344 74.917969 42.136719 77.128906 Z M 40.972656 82.136719 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 56.480469 81.347656 C 56.34375 81.628906 56.042969 81.804688 55.578125 81.882812 C 55.09375 81.964844 54.75 81.890625 54.542969 81.667969 L 53.644531 76.246094 C 53.570312 75.804688 53.410156 75.46875 53.160156 75.238281 C 52.910156 75.007812 52.609375 74.921875 52.253906 74.980469 L 50.800781 75.222656 C 50.59375 75.257812 50.554688 75.65625 50.683594 76.429688 L 51.222656 79.703125 C 51.539062 81.601562 50.90625 82.683594 49.328125 82.945312 C 48.929688 83.011719 48.597656 82.972656 48.328125 82.839844 C 48.09375 82.710938 47.953125 82.496094 47.902344 82.191406 C 47.851562 81.886719 47.914062 81.625 48.089844 81.410156 C 48.265625 81.585938 48.464844 81.652344 48.691406 81.613281 C 49.253906 81.519531 49.457031 81.007812 49.300781 80.078125 L 48.84375 77.304688 C 48.699219 76.421875 48.792969 75.816406 49.132812 75.5 L 47.460938 75.773438 C 47.242188 75.65625 47.109375 75.425781 47.050781 75.085938 C 46.996094 74.757812 47.054688 74.507812 47.21875 74.332031 L 52.207031 73.503906 C 54.136719 73.183594 55.265625 74.019531 55.59375 76.003906 Z M 56.480469 81.347656 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 60.773438 79.574219 C 60.675781 79.886719 60.417969 80.128906 60 80.296875 C 59.582031 80.464844 59.230469 80.46875 58.953125 80.308594 L 55.886719 72.703125 C 55.964844 72.425781 56.226562 72.195312 56.671875 72.019531 C 57.105469 71.84375 57.449219 71.824219 57.707031 71.96875 Z M 60.773438 79.574219 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 68.550781 71.492188 C 69.207031 72.433594 69.445312 73.308594 69.265625 74.125 C 69.113281 74.808594 68.691406 75.390625 68 75.875 C 67.496094 76.226562 67.074219 76.398438 66.730469 76.386719 C 66.515625 76.304688 66.332031 76.164062 66.191406 75.960938 C 66.003906 75.695312 65.945312 75.457031 66.007812 75.246094 C 66.359375 75.242188 66.640625 75.171875 66.84375 75.027344 C 67.179688 74.792969 67.367188 74.46875 67.40625 74.058594 C 67.453125 73.613281 67.320312 73.160156 67 72.703125 L 65.21875 70.160156 C 65.007812 69.855469 64.757812 69.667969 64.46875 69.589844 C 64.210938 69.527344 63.984375 69.5625 63.78125 69.703125 C 63.390625 69.976562 63.304688 70.507812 63.527344 71.289062 L 65.246094 77.292969 C 65.226562 77.621094 65.003906 77.933594 64.578125 78.230469 C 64.132812 78.542969 63.777344 78.632812 63.519531 78.503906 L 62.175781 73.289062 C 62.058594 73.40625 61.898438 73.476562 61.695312 73.496094 C 61.492188 73.519531 61.320312 73.484375 61.175781 73.394531 L 58.675781 71.886719 C 58.640625 71.628906 58.828125 71.351562 59.25 71.058594 C 59.664062 70.769531 60.015625 70.664062 60.304688 70.75 L 62.359375 71.941406 L 62.226562 71.4375 C 61.855469 70.0625 62.191406 69.011719 63.230469 68.28125 C 63.808594 67.878906 64.394531 67.710938 64.980469 67.773438 C 65.683594 67.851562 66.296875 68.269531 66.820312 69.023438 Z M 68.550781 71.492188 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 73.359375 63.941406 C 74.464844 64.820312 75.054688 65.875 75.144531 67.105469 C 75.21875 68.199219 74.902344 69.191406 74.199219 70.074219 C 73.625 70.789062 73.035156 71.265625 72.410156 71.507812 C 72.144531 71.570312 71.878906 71.492188 71.605469 71.277344 C 71.324219 71.050781 71.195312 70.8125 71.226562 70.5625 C 71.851562 70.441406 72.339844 70.160156 72.695312 69.71875 C 73.1875 69.097656 73.402344 68.410156 73.328125 67.660156 C 73.246094 66.851562 72.832031 66.148438 72.085938 65.554688 C 71.335938 64.953125 70.554688 64.703125 69.75 64.804688 C 69 64.898438 68.375 65.253906 67.878906 65.878906 C 67.507812 66.347656 67.328125 66.875 67.351562 67.46875 C 67.097656 67.527344 66.839844 67.453125 66.589844 67.25 C 66.316406 67.035156 66.175781 66.792969 66.167969 66.523438 C 66.261719 65.890625 66.601562 65.210938 67.183594 64.480469 C 67.898438 63.589844 68.796875 63.0625 69.882812 62.898438 C 71.097656 62.714844 72.257812 63.0625 73.359375 63.941406 "/>
</svg>`;

  // Default SVG representation for Israel's "high saturated fat" stamp (Ministry of Health standard)
  const DEFAULT_SAT_FAT_SVG = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="94.0127pt" height="94.0049pt" viewBox="0 0 94.0127 94.0049">
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 88.507812 47.007812 C 88.507812 70.066406 69.816406 88.757812 46.753906 88.757812 C 23.691406 88.757812 4.996094 70.066406 4.996094 47.007812 C 4.996094 23.9375 23.691406 5.246094 46.753906 5.246094 C 69.816406 5.246094 88.507812 23.9375 88.507812 47.007812 "/>
<path fill-rule="nonzero" fill="rgb(93.292236%, 15.174866%, 13.412476%)" fill-opacity="1" d="M 46.753906 7.4375 C 24.902344 7.4375 7.1875 25.148438 7.1875 47.007812 C 7.1875 68.855469 24.902344 86.566406 46.753906 86.566406 C 68.605469 86.566406 86.320312 68.855469 86.320312 47.007812 C 86.320312 25.148438 68.605469 7.4375 46.753906 7.4375 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 46.753906 24.136719 C 59.367188 24.136719 69.617188 34.390625 69.617188 47.007812 C 69.617188 59.617188 59.367188 69.871094 46.753906 69.871094 C 34.136719 69.871094 23.886719 59.617188 23.886719 47.007812 C 23.886719 34.390625 34.136719 24.136719 46.753906 24.136719 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 24.035156 26.292969 C 24.097656 26.675781 23.953125 27.078125 23.605469 27.503906 C 23.25 27.933594 22.882812 28.144531 22.503906 28.148438 L 18.488281 24.839844 C 18.425781 24.503906 18.582031 24.109375 18.953125 23.65625 C 19.320312 23.214844 19.675781 22.988281 20.019531 22.984375 Z M 24.035156 26.292969 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 30.101562 26.320312 C 30.109375 26.707031 29.90625 27.085938 29.5 27.453125 C 29.085938 27.828125 28.695312 27.984375 28.316406 27.933594 L 21.988281 20.917969 C 21.96875 20.578125 22.183594 20.207031 22.621094 19.816406 C 23.042969 19.429688 23.429688 19.261719 23.773438 19.308594 Z M 30.101562 26.320312 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 33.273438 24.070312 C 33.21875 24.457031 32.96875 24.804688 32.511719 25.105469 C 32.046875 25.414062 31.632812 25.515625 31.265625 25.402344 L 26.042969 17.53125 C 26.082031 17.195312 26.339844 16.863281 26.832031 16.539062 C 27.3125 16.222656 27.714844 16.105469 28.046875 16.203125 Z M 33.273438 24.070312 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 40.121094 20.949219 C 40.042969 21.308594 39.730469 21.597656 39.1875 21.820312 C 38.625 22.050781 38.195312 22.070312 37.902344 21.867188 L 35.90625 17.042969 C 35.605469 16.316406 35.117188 15.78125 34.453125 15.441406 C 33.734375 15.082031 32.992188 15.058594 32.230469 15.378906 C 31.429688 15.710938 30.800781 16.21875 30.363281 16.898438 C 30.046875 16.839844 29.816406 16.628906 29.667969 16.261719 C 29.519531 15.914062 29.527344 15.578125 29.683594 15.261719 C 30.167969 14.636719 31.019531 14.074219 32.234375 13.574219 C 33.503906 13.046875 34.660156 13.003906 35.71875 13.441406 C 36.769531 13.875 37.570312 14.769531 38.132812 16.113281 Z M 40.121094 20.949219 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 47.375 23.042969 C 47.128906 23.339844 46.730469 23.496094 46.179688 23.507812 C 45.617188 23.511719 45.214844 23.371094 44.972656 23.082031 L 44.738281 10.933594 C 44.953125 10.671875 45.355469 10.53125 45.9375 10.523438 C 46.515625 10.511719 46.914062 10.636719 47.144531 10.894531 Z M 47.375 23.042969 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 58.621094 19.378906 C 58.234375 20.648438 57.585938 21.480469 56.671875 21.882812 C 55.914062 22.21875 55.035156 22.234375 54.046875 21.933594 C 53.328125 21.71875 52.839844 21.445312 52.585938 21.121094 C 52.492188 20.863281 52.492188 20.597656 52.578125 20.320312 C 52.683594 19.964844 52.863281 19.742188 53.109375 19.652344 C 53.386719 19.976562 53.671875 20.1875 53.960938 20.277344 C 54.4375 20.421875 54.886719 20.371094 55.3125 20.117188 C 55.773438 19.851562 56.09375 19.414062 56.28125 18.796875 L 57.324219 15.371094 C 57.441406 14.964844 57.433594 14.601562 57.277344 14.28125 C 57.144531 13.996094 56.929688 13.8125 56.644531 13.726562 C 56.089844 13.554688 55.515625 13.847656 54.949219 14.601562 L 50.589844 20.386719 C 50.261719 20.59375 49.792969 20.605469 49.183594 20.421875 C 48.550781 20.226562 48.1875 19.964844 48.113281 19.632812 L 52.015625 14.746094 C 51.816406 14.71875 51.628906 14.617188 51.457031 14.449219 C 51.277344 14.277344 51.171875 14.09375 51.144531 13.898438 L 50.652344 10.53125 C 50.867188 10.316406 51.28125 10.300781 51.882812 10.484375 C 52.472656 10.664062 52.839844 10.914062 52.980469 11.242188 L 53.441406 13.976562 L 53.808594 13.5 C 54.824219 12.195312 56.078125 11.769531 57.570312 12.226562 C 58.394531 12.476562 59.003906 12.894531 59.398438 13.484375 C 59.859375 14.1875 59.9375 15.046875 59.628906 16.0625 Z M 58.621094 19.378906 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 60.550781 24.261719 C 60.183594 24.394531 59.765625 24.324219 59.285156 24.054688 C 58.796875 23.78125 58.523438 23.457031 58.453125 23.082031 L 63.085938 14.847656 C 63.402344 14.730469 63.824219 14.8125 64.332031 15.101562 C 64.832031 15.382812 65.117188 15.691406 65.183594 16.03125 Z M 60.550781 24.261719 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 68.070312 27.371094 C 67.671875 27.394531 67.292969 27.234375 66.933594 26.898438 C 66.554688 26.535156 66.363281 26.160156 66.363281 25.769531 L 71.1875 20.652344 C 71.570312 20.648438 71.953125 20.828125 72.339844 21.183594 C 72.710938 21.535156 72.894531 21.894531 72.890625 22.265625 Z M 73.128906 28.546875 C 71.941406 29.8125 70.632812 30.457031 69.203125 30.492188 C 67.769531 30.527344 66.417969 29.9375 65.140625 28.730469 C 63.867188 27.535156 63.207031 26.214844 63.164062 24.777344 C 63.113281 23.34375 63.683594 22.003906 64.863281 20.75 L 67.886719 17.546875 C 68.257812 17.523438 68.652344 17.710938 69.070312 18.105469 C 69.527344 18.53125 69.71875 18.902344 69.652344 19.207031 L 66.476562 22.578125 C 55.6875 23.414062 65.273438 24.277344 65.230469 25.167969 C 65.1875 26.0625 65.535156 26.851562 66.265625 27.539062 C 66.996094 28.230469 67.800781 28.539062 68.6875 28.457031 C 69.566406 28.375 70.417969 27.902344 71.242188 27.027344 L 74.394531 23.683594 C 74.808594 23.703125 75.21875 23.902344 75.621094 24.285156 C 76.011719 24.65625 76.191406 25.003906 76.15625 25.34375 Z M 73.128906 28.546875 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 15.789062 65 C 15.464844 64.898438 15.214844 64.652344 15.035156 64.261719 C 14.859375 63.878906 14.832031 63.53125 14.964844 63.21875 L 19.105469 61.300781 C 19.84375 60.957031 20.335938 60.480469 20.574219 59.878906 C 20.8125 59.273438 20.769531 58.628906 20.449219 57.9375 C 20.085938 57.148438 19.511719 56.53125 18.734375 56.085938 C 18.796875 55.839844 18.980469 55.644531 19.285156 55.503906 C 19.558594 55.375 19.832031 55.359375 20.113281 55.449219 C 20.804688 55.890625 21.40625 56.675781 21.925781 57.792969 C 22.425781 58.871094 22.539062 59.855469 22.265625 60.753906 C 21.96875 61.722656 21.246094 62.472656 20.097656 63.003906 Z M 13.714844 60.519531 C 13.382812 60.398438 13.128906 60.144531 12.949219 59.761719 C 12.773438 59.378906 12.757812 59.039062 12.886719 58.738281 L 17.242188 56.71875 C 17.597656 56.785156 17.859375 57.007812 18.03125 57.378906 C 18.210938 57.761719 18.222656 58.132812 18.070312 58.5 Z M 13.714844 60.519531 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 22.011719 72.835938 C 21.675781 72.828125 21.363281 72.660156 21.082031 72.335938 C 20.804688 72.015625 20.6875 71.6875 20.726562 71.351562 L 24.171875 68.363281 C 24.789062 67.828125 25.128906 67.234375 25.191406 66.589844 C 25.25 65.945312 25.03125 65.332031 24.535156 64.757812 C 23.960938 64.101562 23.242188 63.667969 22.371094 63.457031 C 22.363281 63.199219 22.488281 62.964844 22.742188 62.742188 C 22.964844 62.546875 23.226562 62.453125 23.523438 62.460938 C 24.308594 62.695312 25.105469 63.28125 25.914062 64.210938 C 26.691406 65.109375 27.074219 66.027344 27.058594 66.960938 C 27.039062 67.976562 26.554688 68.898438 25.601562 69.722656 Z M 18.773438 69.105469 C 18.421875 69.082031 18.109375 68.910156 17.832031 68.589844 C 17.558594 68.273438 17.445312 67.949219 17.488281 67.621094 L 21.113281 64.476562 C 21.472656 64.441406 21.785156 64.582031 22.058594 64.894531 C 22.332031 65.210938 22.449219 65.566406 22.402344 65.960938 Z M 18.773438 69.105469 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 25.53125 75.585938 C 25.210938 75.65625 24.875 75.554688 24.519531 75.28125 C 24.160156 75 23.980469 74.703125 23.980469 74.378906 L 29.019531 67.910156 C 29.300781 67.835938 29.628906 67.953125 30.007812 68.246094 C 30.375 68.535156 30.566406 68.824219 30.566406 69.117188 Z M 25.53125 75.585938 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 34.453125 79.289062 C 34.539062 79.496094 34.507812 79.742188 34.363281 80.027344 C 34.21875 80.320312 34.027344 80.496094 33.796875 80.5625 L 27.335938 77.308594 C 27.257812 77.089844 27.292969 76.832031 27.4375 76.542969 C 27.589844 76.246094 27.769531 76.078125 27.980469 76.03125 L 32.417969 78.265625 C 32.285156 77.871094 32.394531 77.324219 32.746094 76.628906 L 33.523438 75.089844 C 33.847656 74.445312 33.929688 73.808594 33.765625 73.179688 C 33.589844 72.527344 33.179688 72.039062 32.53125 71.714844 C 31.910156 71.398438 31.214844 71.285156 30.445312 71.371094 C 30.382812 71.125 30.421875 70.863281 30.558594 70.582031 C 30.6875 70.324219 30.878906 70.140625 31.121094 70.027344 C 31.835938 69.96875 32.6875 70.1875 33.675781 70.6875 C 34.691406 71.195312 35.347656 71.917969 35.652344 72.847656 C 35.964844 73.8125 35.839844 74.851562 35.28125 75.964844 L 34.214844 78.085938 C 33.921875 78.664062 33.898438 79.011719 34.140625 79.132812 Z M 34.453125 79.289062 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 40.972656 82.136719 C 40.734375 82.34375 40.398438 82.394531 39.960938 82.292969 C 39.515625 82.191406 39.21875 81.988281 39.074219 81.695312 L 39.824219 78.460938 L 39.75 78.445312 C 39.332031 78.347656 38.941406 78.46875 38.578125 78.804688 C 38.214844 79.140625 37.960938 79.628906 37.808594 80.273438 L 37.5625 81.34375 C 37.316406 81.542969 37.003906 81.597656 36.621094 81.507812 C 36.222656 81.417969 35.96875 81.230469 35.855469 80.949219 L 36.105469 79.878906 C 36.335938 78.890625 36.785156 78.175781 37.453125 77.730469 C 38.121094 77.289062 38.914062 77.171875 39.835938 77.390625 L 40.0625 77.441406 L 40.28125 76.488281 C 40.40625 75.960938 40.386719 75.511719 40.21875 75.136719 C 40.039062 74.742188 39.71875 74.488281 39.25 74.378906 C 38.757812 74.265625 38.3125 74.363281 37.910156 74.679688 C 37.757812 74.425781 37.71875 74.144531 37.792969 73.839844 C 37.855469 73.554688 37.996094 73.34375 38.203125 73.210938 C 38.707031 73 39.324219 72.976562 40.046875 73.144531 C 41.953125 73.589844 42.652344 74.917969 42.136719 77.128906 Z M 40.972656 82.136719 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 56.480469 81.347656 C 56.34375 81.628906 56.042969 81.804688 55.578125 81.882812 C 55.09375 81.964844 54.75 81.890625 54.542969 81.667969 L 53.644531 76.246094 C 53.570312 75.804688 53.410156 75.46875 53.160156 75.238281 C 52.910156 75.007812 52.609375 74.921875 52.253906 74.980469 L 50.800781 75.222656 C 50.59375 75.257812 50.554688 75.65625 50.683594 76.429688 L 51.222656 79.703125 C 51.539062 81.601562 50.90625 82.683594 49.328125 82.945312 C 48.929688 83.011719 48.597656 82.972656 48.328125 82.839844 C 48.09375 82.710938 47.953125 82.496094 47.902344 82.191406 C 47.851562 81.886719 47.914062 81.625 48.089844 81.410156 C 48.265625 81.585938 48.464844 81.652344 48.691406 81.613281 C 49.253906 81.519531 49.457031 81.007812 49.300781 80.078125 L 48.84375 77.304688 C 48.699219 76.421875 48.792969 75.816406 49.132812 75.5 L 47.460938 75.773438 C 47.242188 75.65625 47.109375 75.425781 47.050781 75.085938 C 46.996094 74.757812 47.054688 74.507812 47.21875 74.332031 L 52.207031 73.503906 C 54.136719 73.183594 55.265625 74.019531 55.59375 76.003906 Z M 56.480469 81.347656 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 60.773438 79.574219 C 60.675781 79.886719 60.417969 80.128906 60 80.296875 C 59.582031 80.464844 59.230469 80.46875 58.953125 80.308594 L 55.886719 72.703125 C 55.964844 72.425781 56.226562 72.195312 56.671875 72.019531 C 57.105469 71.84375 57.449219 71.824219 57.707031 71.96875 Z M 60.773438 79.574219 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 68.550781 71.492188 C 69.207031 72.433594 69.445312 73.308594 69.265625 74.125 C 69.113281 74.808594 68.691406 75.390625 68 75.875 C 67.496094 76.226562 67.074219 76.398438 66.730469 76.386719 C 66.515625 76.304688 66.332031 76.164062 66.191406 75.960938 C 66.003906 75.695312 65.945312 75.457031 66.007812 75.246094 C 66.359375 75.242188 66.640625 75.171875 66.84375 75.027344 C 67.179688 74.792969 67.367188 74.46875 67.40625 74.058594 C 67.453125 73.613281 67.320312 73.160156 67 72.703125 L 65.21875 70.160156 C 65.007812 69.855469 64.757812 69.667969 64.46875 69.589844 C 64.210938 69.527344 63.984375 69.5625 63.78125 69.703125 C 63.390625 69.976562 63.304688 70.507812 63.527344 71.289062 L 65.246094 77.292969 C 65.226562 77.621094 65.003906 77.933594 64.578125 78.230469 C 64.132812 78.542969 63.777344 78.632812 63.519531 78.503906 L 62.175781 73.289062 C 62.058594 73.40625 61.898438 73.476562 61.695312 73.496094 C 61.492188 73.519531 61.320312 73.484375 61.175781 73.394531 L 58.675781 71.886719 C 58.640625 71.628906 58.828125 71.351562 59.25 71.058594 C 59.664062 70.769531 60.015625 70.664062 60.304688 70.75 L 62.359375 71.941406 L 62.226562 71.4375 C 61.855469 70.0625 62.191406 69.011719 63.230469 68.28125 C 63.808594 67.878906 64.980469 67.773438 64.980469 67.773438 C 65.683594 67.851562 66.296875 68.269531 66.820312 69.023438 Z M 68.550781 71.492188 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 73.359375 63.941406 C 74.464844 64.820312 75.054688 65.875 75.144531 67.105469 C 75.21875 68.199219 74.902344 69.191406 74.199219 70.074219 C 73.625 70.789062 73.035156 71.265625 72.410156 71.507812 C 72.144531 71.570312 71.878906 71.492188 71.605469 71.277344 C 71.324219 71.050781 71.195312 70.8125 71.226562 70.5625 C 71.851562 70.441406 72.339844 70.160156 72.695312 69.71875 C 73.1875 69.097656 73.402344 68.410156 73.328125 67.660156 C 73.246094 66.851562 72.832031 66.148438 72.085938 65.554688 C 71.335938 64.953125 70.554688 64.703125 69.75 64.804688 C 69 64.898438 68.375 65.253906 67.878906 65.878906 C 67.507812 66.347656 67.328125 66.875 67.351562 67.46875 C 67.097656 67.527344 66.839844 67.453125 66.589844 67.25 C 66.316406 67.035156 66.175781 66.792969 66.167969 66.523438 C 66.261719 65.890625 66.601562 65.210938 67.183594 64.480469 C 67.898438 63.589844 68.796875 63.0625 69.882812 62.898438 C 71.097656 62.714844 72.257812 63.0625 73.359375 63.941406 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 79.410156 57.839844 C 79.613281 57.746094 79.859375 57.769531 80.152344 57.898438 C 80.449219 58.039062 80.632812 58.21875 80.707031 58.449219 L 77.707031 65.03125 C 77.488281 65.117188 77.230469 65.089844 76.9375 64.957031 C 76.636719 64.820312 76.457031 64.644531 76.40625 64.433594 L 78.464844 59.914062 C 78.078125 60.0625 77.523438 59.972656 76.816406 59.648438 L 75.246094 58.933594 C 74.589844 58.636719 73.953125 58.578125 73.332031 58.765625 C 72.683594 58.964844 72.214844 59.394531 71.914062 60.050781 C 71.621094 60.6875 71.539062 61.386719 71.652344 62.152344 C 71.410156 62.226562 71.144531 62.199219 70.859375 62.066406 C 70.597656 61.949219 70.40625 61.769531 70.285156 61.527344 C 70.195312 60.816406 70.382812 59.957031 70.84375 58.949219 C 71.3125 57.917969 72.007812 57.230469 72.925781 56.890625 C 73.878906 56.542969 74.921875 56.625 76.054688 57.140625 L 78.214844 58.128906 C 78.804688 58.394531 79.152344 58.40625 79.265625 58.160156 Z M 79.410156 57.839844 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 82.40625 34.738281 C 81.972656 33.203125 80.128906 33.21875 79.113281 33.558594 L 59.679688 38.824219 L 58.714844 36.941406 C 57.992188 35.582031 57.59375 34.449219 56.21875 34.449219 L 37.753906 34.449219 C 36.378906 34.449219 35.859375 35.648438 35.265625 36.941406 L 31.5 44.367188 C 31.355469 44.671875 31.320312 44.9375 31.332031 45.183594 C 31.152344 45.527344 31.042969 45.910156 31.042969 46.320312 L 31.042969 48.273438 C 30.570312 48.664062 30.226562 49.316406 29.726562 50.308594 L 28.261719 53.3125 C 27.753906 54.535156 29.53125 55.800781 31.089844 55.800781 L 62.628906 55.800781 C 64.1875 55.800781 65.925781 54.71875 65.457031 53.3125 L 63.992188 50.308594 C 63.683594 49.925781 63.453125 49.574219 63.246094 49.257812 L 63.246094 46.320312 C 63.246094 45.679688 62.996094 45.101562 62.59375 44.664062 C 62.574219 44.566406 62.5625 44.472656 62.519531 44.367188 L 62.445312 44.222656 C 63.113281 43.445312 63.191406 42.726562 63.304688 42.203125 L 80.195312 37.488281 C 81.886719 36.878906 82.75 35.964844 82.40625 34.738281 "/>
<path fill-rule="nonzero" fill="rgb(93.292236%, 15.174866%, 13.412476%)" fill-opacity="1" d="M 79.96875 36.695312 L 62.605469 41.542969 L 62.453125 42.238281 C 62.265625 43.183594 61.953125 44.761719 56.617188 46.117188 C 54.5625 46.636719 51.867188 46.9375 49.226562 46.9375 C 45.359375 46.9375 42.914062 46.332031 42.160156 45.71875 C 41.953125 45.414062 42 45.265625 42.023438 45.210938 C 42.15625 44.808594 43.011719 44.203125 44.605469 43.765625 L 79.375 34.339844 C 79.652344 34.25 79.984375 34.195312 80.289062 34.195312 C 81.023438 34.195312 81.46875 34.453125 81.609375 34.960938 C 81.683594 35.21875 81.902344 36 79.96875 36.695312 M 64.53125 54.125 C 64.203125 54.582031 63.382812 54.925781 62.625 54.925781 L 31.089844 54.925781 C 30.265625 54.925781 29.441406 54.453125 29.152344 54.015625 C 29.011719 53.804688 29.050781 53.699219 29.050781 53.699219 L 30.5 50.71875 C 31.039062 51.835938 32.171875 52.617188 33.492188 52.617188 L 60.792969 52.617188 C 61.898438 52.617188 62.867188 52.070312 63.472656 51.246094 L 64.625 53.59375 C 64.667969 53.730469 64.695312 53.898438 64.53125 54.125 M 31.917969 46.320312 C 31.917969 45.957031 32.039062 45.621094 32.246094 45.351562 C 32.535156 44.984375 32.988281 44.742188 33.492188 44.742188 L 37.519531 44.742188 C 37.46875 45.105469 37.445312 45.484375 37.457031 45.894531 C 37.476562 46.367188 37.863281 46.738281 38.332031 46.738281 C 38.34375 46.738281 38.355469 46.738281 38.367188 46.738281 C 38.851562 46.71875 39.226562 46.3125 39.210938 45.828125 C 39.085938 42.410156 42.195312 41.609375 42.335938 41.574219 C 42.804688 41.464844 43.097656 40.992188 42.988281 40.523438 C 42.878906 40.054688 42.40625 39.753906 41.9375 39.867188 C 40.796875 40.132812 38.96875 41.082031 38.039062 42.988281 L 33.492188 42.988281 C 33.378906 42.988281 33.273438 43.011719 33.164062 43.023438 L 36.097656 37.238281 C 36.714844 35.878906 37.039062 35.328125 37.753906 35.328125 L 56.21875 35.328125 C 56.828125 35.328125 57.054688 35.636719 57.6875 36.867188 L 58.425781 38.308594 L 44.167969 42.171875 C 42.730469 42.570312 40.917969 43.328125 40.457031 44.679688 C 40.296875 45.15625 40.238281 45.910156 40.890625 46.773438 L 40.988281 46.882812 C 42.660156 48.421875 47.304688 48.589844 49.226562 48.589844 C 51.996094 48.589844 54.84375 48.269531 57.023438 47.714844 C 59.554688 47.074219 61.144531 46.34375 62.167969 45.582031 C 62.292969 45.800781 62.371094 46.046875 62.371094 46.320312 L 62.371094 49.285156 C 62.371094 50.15625 61.664062 50.863281 60.792969 50.863281 L 33.492188 50.863281 C 32.625 50.863281 31.917969 50.15625 31.917969 49.285156 Z M 83.199219 34.515625 C 82.851562 33.28125 81.765625 32.546875 80.289062 32.546875 C 79.804688 32.546875 79.292969 32.628906 78.898438 32.761719 L 60.15625 37.839844 L 59.246094 36.0625 C 58.644531 34.898438 57.964844 33.574219 56.21875 33.574219 L 37.753906 33.574219 C 35.839844 33.574219 35.097656 35.199219 34.484375 36.546875 L 30.707031 43.992188 C 30.550781 44.320312 30.167969 45.839844 30.167969 46.320312 L 30.167969 47.929688 C 29.710938 48.441406 29.351562 49.109375 28.9375 49.921875 L 27.453125 52.976562 C 27.179688 53.628906 27.265625 54.347656 27.691406 54.988281 C 28.355469 55.984375 29.753906 56.679688 31.089844 56.679688 L 62.628906 56.679688 C 63.957031 56.679688 65.292969 56.066406 65.953125 55.148438 C 66.410156 54.511719 66.53125 53.761719 66.242188 52.929688 L 64.777344 49.921875 C 64.777344 49.921875 64.28125 49.230469 64.121094 48.992188 L 64.121094 46.320312 C 64.121094 45.355469 63.910156 44.734375 63.402344 44.3125 C 63.71875 43.820312 63.894531 43.332031 64.007812 42.859375 L 80.472656 38.265625 C 83.457031 37.195312 83.460938 35.457031 83.199219 34.515625 "/>
</svg>`;


  // Default SVG representation for Israel's "high sodium" stamp
  const DEFAULT_SODIUM_SVG = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="94.0068" height="94.0049" viewBox="0 0 94.0068 94.0049">
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 88.761719 47.003906 C 88.761719 70.066406 70.066406 88.757812 47.003906 88.757812 C 23.941406 88.757812 5.246094 70.066406 5.246094 47.003906 C 5.246094 23.9375 23.941406 5.246094 47.003906 5.246094 C 70.066406 5.246094 88.761719 23.9375 88.761719 47.003906 "/>
<path fill-rule="nonzero" fill="rgb(93.292236%, 15.174866%, 13.412476%)" fill-opacity="1" d="M 47.003906 7.4375 C 25.152344 7.4375 7.4375 25.148438 7.4375 47.003906 C 7.4375 68.855469 25.152344 86.566406 47.003906 86.566406 C 68.855469 86.566406 86.566406 68.855469 86.566406 47.003906 C 86.566406 25.148438 68.855469 7.4375 47.003906 7.4375 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 47.003906 24.132812 C 59.617188 24.132812 69.875 34.390625 69.875 47.003906 C 69.875 59.613281 59.617188 69.871094 47.003906 69.871094 C 34.394531 69.871094 24.136719 59.613281 24.136719 47.003906 C 24.136719 34.390625 34.394531 24.132812 47.003906 24.132812 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 37.613281 24.570312 C 37.523438 24.945312 37.234375 25.261719 36.746094 25.519531 C 36.253906 25.773438 35.828125 25.824219 35.480469 25.675781 L 29.867188 14.933594 C 29.9375 14.597656 30.238281 14.300781 30.757812 14.027344 C 31.269531 13.761719 31.683594 13.695312 32.003906 13.824219 Z M 37.613281 24.570312 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 43.851562 20.074219 C 43.707031 20.410156 43.355469 20.644531 42.785156 20.777344 C 42.1875 20.914062 41.761719 20.855469 41.5 20.605469 L 40.359375 15.289062 C 40.1875 14.527344 39.796875 13.917969 39.195312 13.46875 C 38.554688 12.996094 37.820312 12.851562 37.011719 13.035156 C 36.167969 13.230469 35.199219 13.847656 34.648438 14.449219 C 34.351562 14.332031 34.15625 14.089844 34.070312 13.703125 C 33.984375 13.332031 34.046875 13.003906 34.261719 12.71875 C 34.84375 12.183594 36.039062 11.542969 37.320312 11.253906 C 38.660156 10.949219 39.8125 11.101562 40.773438 11.707031 C 41.742188 12.316406 42.386719 13.328125 42.703125 14.75 Z M 43.851562 20.074219 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 54.886719 21.234375 C 54.632812 21.492188 54.214844 21.585938 53.636719 21.511719 C 53.046875 21.433594 52.660156 21.234375 52.5 20.917969 L 53.863281 14.660156 C 53.925781 14.152344 53.855469 13.726562 53.632812 13.386719 C 53.425781 13.046875 53.097656 12.847656 52.664062 12.792969 L 50.5 12.519531 C 50.246094 12.484375 50.066406 12.914062 49.949219 13.808594 L 49.578125 17.597656 C 49.289062 19.796875 48.171875 20.773438 46.230469 20.519531 C 45.742188 20.457031 45.359375 20.300781 45.089844 20.058594 C 44.859375 19.835938 44.769531 19.550781 44.808594 19.199219 C 44.859375 18.84375 45.023438 18.582031 45.300781 18.40625 C 45.445312 18.652344 45.660156 18.796875 45.9375 18.835938 C 46.632812 18.925781 47.046875 18.429688 47.191406 17.351562 L 47.480469 14.136719 C 47.621094 13.117188 47.9375 12.488281 48.453125 12.253906 L 46.382812 11.980469 C 46.171875 11.78125 46.097656 11.476562 46.144531 11.082031 C 46.191406 10.707031 46.347656 10.449219 46.601562 10.3125 L 53.117188 11.148438 C 55.5 11.460938 56.539062 12.761719 56.234375 15.0625 Z M 54.886719 21.234375 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 61.527344 23.363281 C 61.261719 23.972656 60.882812 24.167969 60.367188 23.945312 L 56.222656 22.175781 C 56.0625 21.964844 56.066406 21.664062 56.234375 21.269531 C 56.398438 20.875 56.617188 20.667969 56.878906 20.65625 L 59.382812 21.730469 C 59.507812 21.785156 59.617188 21.722656 59.703125 21.53125 L 61.558594 17.1875 C 61.769531 16.699219 61.800781 16.25 61.65625 15.835938 C 61.507812 15.425781 61.21875 15.128906 60.789062 14.945312 C 60.386719 14.769531 60.03125 14.753906 59.730469 14.886719 C 59.5625 14.609375 59.558594 14.28125 59.71875 13.914062 C 59.878906 13.527344 60.109375 13.332031 60.398438 13.320312 C 60.796875 13.261719 61.308594 13.363281 61.9375 13.632812 C 64.050781 14.535156 64.632812 16.097656 63.679688 18.320312 Z M 61.527344 23.363281 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 55.417969 39.25 C 55.417969 38.269531 54.769531 37.4375 53.855469 37.089844 C 54.3125 36.71875 54.582031 36.296875 54.582031 35.800781 C 54.582031 32.066406 51.191406 29.039062 47.003906 29.039062 C 42.816406 29.039062 39.425781 32.066406 39.425781 35.800781 C 39.425781 36.296875 39.699219 36.71875 40.15625 37.089844 C 39.238281 37.4375 38.589844 38.269531 38.589844 39.25 L 35.621094 59.777344 C 35.621094 61.074219 38.15625 62.121094 38.15625 62.121094 C 38.15625 62.121094 41.6875 63.328125 47.039062 63.328125 C 52.394531 63.328125 55.855469 62.121094 55.855469 62.121094 C 55.855469 62.121094 58.382812 61.074219 58.382812 59.777344 Z M 55.417969 39.25 "/>
<path fill-rule="nonzero" fill="rgb(93.292236%, 15.174866%, 13.412476%)" fill-opacity="1" d="M 40.5625 59.359375 C 40.539062 59.359375 40.511719 59.359375 40.484375 59.359375 C 40 59.3125 39.652344 58.894531 39.691406 58.410156 L 41.175781 41.75 C 41.214844 41.277344 41.609375 40.917969 42.125 40.964844 C 42.597656 41.003906 42.957031 41.433594 42.90625 41.910156 L 41.433594 58.566406 C 41.386719 59.015625 41.007812 59.359375 40.5625 59.359375 M 53.445312 59.359375 C 53.003906 59.359375 52.617188 59.015625 52.574219 58.566406 L 51.101562 41.910156 C 51.101562 41.433594 51.410156 41.003906 51.886719 40.964844 C 52.398438 40.917969 52.792969 41.277344 52.832031 41.75 L 54.316406 58.410156 C 54.355469 58.894531 54.007812 59.3125 53.523438 59.359375 C 53.492188 59.359375 53.46875 59.359375 53.445312 59.359375 M 47.015625 60.050781 C 46.527344 60.050781 46.140625 59.660156 46.140625 59.183594 L 46.140625 42.097656 C 46.140625 41.609375 46.527344 41.226562 47.015625 41.226562 C 47.492188 41.226562 47.878906 41.609375 47.878906 42.097656 L 47.878906 59.183594 C 47.878906 59.660156 47.492188 60.050781 47.015625 60.050781 M 44.710938 32.546875 C 44.710938 32.941406 44.242188 33.265625 43.667969 33.265625 C 43.09375 33.265625 42.625 32.941406 42.625 32.546875 C 42.625 32.144531 43.09375 31.824219 43.667969 31.824219 C 44.242188 31.824219 44.710938 32.144531 44.710938 32.546875 M 51.382812 32.546875 C 51.382812 32.941406 50.917969 33.265625 50.339844 33.265625 C 49.769531 33.265625 49.300781 32.941406 49.300781 32.546875 C 49.300781 32.144531 49.769531 31.824219 50.339844 31.824219 C 50.917969 31.824219 51.382812 32.546875 51.382812 32.546875 M 48.050781 33.894531 C 48.050781 34.300781 47.582031 34.617188 47.003906 34.617188 C 46.425781 34.617188 45.960938 34.300781 45.960938 33.894531 C 45.960938 33.5 46.425781 33.179688 47.003906 33.179688 C 47.582031 33.179688 48.050781 33.5 48.050781 33.894531 M 48.109375 31.417969 C 48.109375 31.824219 47.644531 32.140625 47.070312 32.140625 C 46.492188 32.140625 46.023438 31.824219 46.023438 31.417969 C 46.023438 31.023438 46.492188 30.699219 47.070312 30.699219 C 47.644531 30.699219 48.109375 31.023438 48.109375 31.417969 M 55.574219 61.296875 C 55.539062 61.3125 52.1875 62.449219 47.039062 62.449219 C 41.929688 62.449219 38.496094 61.316406 38.484375 61.316406 C 37.519531 59.816406 36.5625 59.816406 36.496094 59.816406 L 39.453125 39.378906 L 39.464844 39.25 C 39.464844 38.785156 39.71875 38.363281 40.109375 38.097656 C 41.773438 39.082031 44.515625 39.476562 47.003906 39.476562 C 49.492188 39.476562 52.230469 39.082031 53.898438 38.097656 C 54.292969 38.363281 54.546875 38.785156 54.546875 39.25 L 57.511719 59.816406 C 57.445312 60.191406 56.492188 60.914062 55.574219 61.296875 M 40.300781 35.800781 C 40.300781 32.554688 43.304688 29.917969 47.003906 29.917969 C 50.699219 29.917969 53.707031 32.554688 53.707031 35.800781 C 53.707031 36.425781 52.886719 36.6875 52.886719 36.6875 C 51.792969 37.265625 49.671875 37.730469 47.003906 37.730469 C 44.335938 37.730469 42.214844 37.265625 41.117188 36.6875 C 41.117188 36.6875 40.300781 36.375 40.300781 35.800781 M 56.285156 39.1875 C 56.269531 38.269531 55.835938 37.457031 55.164062 36.882812 C 55.347656 36.554688 55.449219 36.199219 55.449219 35.800781 C 55.449219 31.59375 51.664062 28.167969 47.003906 28.167969 C 42.347656 28.167969 38.558594 31.59375 38.558594 35.800781 C 38.558594 36.199219 38.664062 36.554688 38.84375 36.882812 C 38.171875 37.457031 37.742188 38.269531 37.722656 39.1875 L 34.761719 59.648438 L 34.75 59.777344 C 34.75 61.566406 37.304688 62.71875 37.871094 62.953125 C 38.019531 63 41.609375 64.195312 47.039062 64.195312 C 52.476562 64.195312 55.996094 62.996094 56.195312 62.925781 C 56.710938 62.71875 59.257812 61.566406 59.257812 59.777344 Z M 56.285156 39.1875 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 16.039062 65 C 15.714844 64.894531 15.464844 64.648438 15.285156 64.261719 C 15.109375 63.878906 15.082031 63.527344 15.214844 63.214844 L 19.355469 61.300781 C 20.09375 60.957031 20.585938 60.480469 20.824219 59.878906 C 21.058594 59.273438 21.019531 58.625 20.699219 57.9375 C 20.335938 57.144531 19.761719 56.527344 18.984375 56.085938 C 19.046875 55.835938 19.234375 55.644531 19.535156 55.5 C 19.808594 55.375 20.082031 55.355469 20.363281 55.445312 C 21.050781 55.890625 21.65625 56.671875 22.175781 57.792969 C 22.675781 58.871094 22.789062 59.855469 22.515625 60.753906 C 22.214844 61.722656 21.496094 62.472656 20.347656 63.003906 Z M 13.960938 60.515625 C 13.632812 60.394531 13.375 60.144531 13.199219 59.757812 C 13.023438 59.378906 13.003906 59.039062 13.136719 58.734375 L 17.492188 56.71875 C 17.84375 56.785156 18.109375 57.003906 18.28125 57.378906 C 18.457031 57.757812 18.46875 58.132812 18.320312 58.5 Z M 13.960938 60.515625 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 22.261719 72.835938 C 21.921875 72.824219 21.613281 72.65625 21.332031 72.335938 C 21.054688 72.015625 20.9375 71.6875 20.976562 71.351562 L 24.421875 68.363281 C 25.039062 67.824219 25.378906 67.234375 25.4375 66.585938 C 25.5 65.941406 25.28125 65.332031 24.78125 64.757812 C 24.210938 64.097656 23.492188 63.664062 22.621094 63.457031 C 22.613281 63.199219 22.738281 62.960938 22.992188 62.738281 C 23.214844 62.542969 23.476562 62.449219 23.769531 62.460938 C 24.554688 62.695312 25.351562 63.277344 26.160156 64.210938 C 26.941406 65.105469 27.324219 66.023438 27.308594 66.960938 C 27.289062 67.972656 26.804688 68.894531 25.851562 69.722656 Z M 19.023438 69.105469 C 18.671875 69.078125 18.359375 68.90625 18.082031 68.585938 C 17.808594 68.273438 17.695312 67.949219 17.738281 67.621094 L 21.363281 64.476562 C 21.722656 64.441406 22.035156 64.582031 22.308594 64.894531 C 22.582031 65.210938 22.695312 65.5625 22.652344 65.960938 Z M 19.023438 69.105469 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 25.78125 75.582031 C 25.460938 75.65625 25.121094 75.554688 24.769531 75.277344 C 24.410156 75 24.230469 74.699219 24.230469 74.378906 L 29.269531 67.90625 C 29.546875 67.835938 29.878906 67.949219 30.257812 68.242188 C 30.625 68.53125 30.8125 68.820312 30.816406 69.113281 Z M 25.78125 75.582031 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 34.703125 79.289062 C 34.789062 79.496094 34.757812 79.742188 34.613281 80.027344 C 34.46875 80.320312 34.277344 80.496094 34.046875 80.5625 L 27.585938 77.308594 C 27.507812 77.085938 27.542969 76.832031 27.6875 76.539062 C 27.839844 76.246094 28.015625 76.074219 28.230469 76.03125 L 32.667969 78.265625 C 32.535156 77.871094 32.644531 77.324219 32.996094 76.625 L 33.773438 75.085938 C 34.097656 74.441406 34.175781 73.804688 34.015625 73.175781 C 33.839844 72.527344 33.429688 72.039062 32.78125 71.710938 C 32.15625 71.398438 31.464844 71.285156 30.695312 71.371094 C 30.628906 71.125 30.667969 70.863281 30.808594 70.582031 C 30.9375 70.324219 31.128906 70.140625 31.371094 70.027344 C 32.085938 69.96875 32.9375 70.1875 33.925781 70.683594 C 34.941406 71.195312 35.597656 71.914062 35.898438 72.84375 C 36.214844 73.808594 36.089844 74.851562 35.527344 75.964844 L 34.460938 78.085938 C 34.171875 78.660156 34.148438 79.011719 34.390625 79.128906 Z M 34.703125 79.289062 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 41.222656 82.136719 C 40.984375 82.34375 40.648438 82.394531 40.210938 82.292969 C 39.765625 82.1875 39.46875 81.988281 39.324219 81.695312 L 40.074219 78.460938 L 40 78.445312 C 39.582031 78.347656 39.191406 78.46875 38.828125 78.800781 C 38.464844 79.136719 38.210938 79.628906 38.058594 80.273438 L 37.808594 81.34375 C 37.5625 81.539062 37.253906 81.597656 36.871094 81.507812 C 36.472656 81.417969 36.21875 81.226562 36.105469 80.945312 L 36.355469 79.875 C 36.585938 78.890625 37.03125 78.171875 37.699219 77.730469 C 38.367188 77.285156 39.164062 77.171875 40.085938 77.386719 L 40.308594 77.441406 L 40.53125 76.488281 C 40.65625 75.960938 40.636719 75.511719 40.46875 75.136719 C 40.289062 74.738281 39.96875 74.488281 39.5 74.378906 C 39.007812 74.265625 38.5625 74.363281 38.15625 74.675781 C 38.007812 74.425781 37.96875 74.144531 38.042969 73.835938 C 38.105469 73.554688 38.246094 73.34375 38.453125 73.207031 C 38.957031 72.996094 39.570312 72.976562 40.296875 73.144531 C 42.203125 73.585938 42.898438 74.914062 42.386719 77.128906 Z M 41.222656 82.136719 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 56.730469 81.347656 C 56.59375 81.625 56.292969 81.804688 55.828125 81.882812 C 55.34375 81.960938 55 81.890625 54.789062 81.664062 L 53.894531 76.242188 C 53.820312 75.804688 53.65625 75.46875 53.410156 75.238281 C 53.160156 75.007812 52.859375 74.921875 52.503906 74.980469 L 51.050781 75.222656 C 50.84375 75.253906 50.804688 75.65625 50.933594 76.429688 L 51.472656 79.699219 C 51.789062 81.601562 51.15625 82.679688 49.578125 82.941406 C 49.179688 83.007812 48.847656 82.972656 48.578125 82.835938 C 48.34375 82.710938 48.199219 82.492188 48.152344 82.1875 C 48.097656 81.882812 48.164062 81.625 48.339844 81.40625 C 48.511719 81.582031 48.714844 81.652344 48.941406 81.613281 C 49.503906 81.519531 49.707031 81.007812 49.550781 80.078125 L 49.09375 77.300781 C 48.945312 76.417969 49.042969 75.816406 49.382812 75.496094 L 47.707031 75.773438 C 47.492188 75.65625 47.355469 75.425781 47.296875 75.082031 C 47.246094 74.757812 47.300781 74.503906 47.46875 74.328125 L 52.453125 73.503906 C 54.386719 73.183594 55.515625 74.015625 55.84375 76 Z M 56.730469 81.347656 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 61.019531 79.570312 C 60.925781 79.886719 60.667969 80.125 60.25 80.292969 C 59.828125 80.464844 59.476562 80.46875 59.199219 80.304688 L 56.132812 72.699219 C 56.210938 72.425781 56.476562 72.195312 56.921875 72.015625 C 57.355469 71.839844 57.699219 71.824219 57.957031 71.96875 Z M 61.019531 79.570312 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 68.796875 71.488281 C 69.457031 72.429688 69.695312 73.308594 69.515625 74.125 C 69.363281 74.808594 68.941406 75.390625 68.25 75.875 C 67.746094 76.226562 67.324219 76.394531 66.980469 76.382812 C 66.761719 76.304688 66.582031 76.164062 66.441406 75.957031 C 66.253906 75.691406 66.191406 75.453125 66.257812 75.242188 C 66.609375 75.242188 66.886719 75.167969 67.09375 75.023438 C 67.425781 74.792969 67.617188 74.46875 67.65625 74.054688 C 67.707031 73.609375 67.570312 73.160156 67.25 72.699219 L 65.46875 70.15625 C 65.253906 69.855469 65.003906 69.664062 64.71875 69.589844 C 64.460938 69.523438 64.230469 69.5625 64.03125 69.703125 C 63.636719 69.976562 63.554688 70.507812 63.777344 71.289062 L 65.496094 77.292969 C 65.476562 77.617188 65.253906 77.929688 64.828125 78.230469 C 64.378906 78.542969 64.027344 78.632812 63.769531 78.503906 L 62.425781 73.289062 C 62.308594 73.40625 62.148438 73.472656 61.945312 73.496094 C 61.742188 73.519531 61.570312 73.484375 61.421875 73.394531 L 58.925781 71.886719 C 58.886719 71.628906 59.078125 71.351562 59.5 71.058594 C 59.914062 70.765625 60.265625 70.664062 60.554688 70.746094 L 62.609375 71.9375 L 62.472656 71.4375 C 62.101562 70.0625 62.4375 69.011719 63.484375 68.277344 C 64.058594 67.875 64.640625 67.707031 65.230469 67.773438 C 65.929688 67.851562 66.542969 68.269531 67.070312 69.023438 Z M 68.796875 71.488281 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 73.609375 63.941406 C 74.710938 64.820312 75.304688 65.875 75.390625 67.105469 C 75.46875 68.199219 75.152344 69.191406 74.449219 70.074219 C 73.875 70.789062 73.28125 71.265625 72.660156 71.503906 C 72.394531 71.570312 72.125 71.492188 71.855469 71.273438 C 71.574219 71.046875 71.445312 70.808594 71.476562 70.5625 C 72.101562 70.441406 72.589844 70.160156 72.945312 69.714844 C 73.4375 69.09375 73.652344 68.410156 73.578125 67.660156 C 73.492188 66.847656 73.078125 66.148438 72.332031 65.550781 C 71.582031 64.953125 70.800781 64.703125 69.996094 64.800781 C 69.25 64.898438 68.625 65.253906 68.132812 65.875 C 67.753906 66.34375 67.578125 66.875 67.597656 67.46875 C 67.347656 67.523438 67.089844 67.453125 66.835938 67.25 C 66.566406 67.03125 66.425781 66.792969 66.417969 66.523438 C 66.511719 65.890625 66.855469 65.207031 67.433594 64.476562 C 68.148438 63.585938 69.046875 63.058594 70.132812 62.898438 C 71.347656 62.710938 72.507812 63.058594 73.609375 63.941406 "/>
<path fill-rule="nonzero" fill="rgb(100%, 100%, 100%)" fill-opacity="1" d="M 79.660156 57.839844 C 79.863281 57.746094 80.109375 57.765625 80.398438 57.898438 C 80.695312 58.035156 80.882812 58.21875 80.957031 58.445312 L 77.957031 65.027344 C 77.183594 64.953125 76.882812 64.816406 76.652344 64.433594 L 78.714844 59.910156 C 78.324219 60.058594 77.777344 59.972656 77.066406 59.648438 L 75.496094 58.933594 C 74.839844 58.632812 74.199219 58.578125 73.578125 58.765625 C 72.933594 58.964844 72.460938 59.390625 72.160156 60.050781 C 71.871094 60.6875 71.785156 61.386719 71.902344 62.152344 C 71.660156 62.226562 71.394531 62.195312 71.109375 62.066406 C 70.847656 61.945312 70.65625 61.769531 70.535156 61.527344 C 70.445312 60.816406 70.632812 59.953125 71.089844 58.949219 C 71.5625 57.914062 72.257812 57.230469 73.171875 56.890625 C 74.128906 56.539062 75.167969 56.625 76.304688 57.140625 L 78.464844 58.125 C 79.050781 58.394531 79.402344 58.40625 79.515625 58.160156 Z M 79.660156 57.839844 "/>
</svg>`;

  const [satFatSvgContent, setSatFatSvgContent] =
    useState<string>(DEFAULT_SAT_FAT_SVG);
  const [satFatDownloadUrl, setSatFatDownloadUrl] =
    useState<string>("/sat_fat_high.svg");
  const [greenSvgContent, setGreenSvgContent] = useState<string>("");
  const [sodiumSvgContent, setSodiumSvgContent] =
    useState<string>(DEFAULT_SODIUM_SVG);
  const [sodiumDownloadUrl, setSodiumDownloadUrl] =
    useState<string>("/sodium_high.svg");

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

  // Fetch the custom/updated sodium SVG as raw string on mount
  useEffect(() => {
    fetch("/sodium_high.svg")
      .then((res) => res.text())
      .then((text) => {
        const cleaned = text?.replace(/<\?xml[\s\S]*?\?>\s*/i, "").trim();
        if (cleaned && cleaned.startsWith("<svg")) {
          setSodiumSvgContent(cleaned);
          console.log("Loaded custom sodium_high SVG successfully from /sodium_high.svg");
        }
      })
      .catch((err) =>
        console.warn("Failed to load /sodium_high.svg dynamically:", err),
      );
  }, []);

  // Fetch the custom/updated sat fat SVG as raw string on mount
  useEffect(() => {
    fetch("/sat_fat_high.svg")
      .then((res) => res.text())
      .then((text) => {
        if (text && text.trim().startsWith("<svg")) {
          setSatFatSvgContent(text);
          console.log("Loaded custom sat_fat_high SVG successfully from /sat_fat_high.svg");
        }
      })
      .catch((err) =>
        console.warn("Failed to load /sat_fat_high.svg dynamically:", err),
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
            fetchedContent.includes("39.488281 73.839844") &&
            fetchedContent.includes('stroke="transparent"')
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
            fetchedContent.includes("94.0127") &&
            fetchedContent.includes("82.40625")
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

  // Load high sodium sticker asset from Firestore, auto-seeding it if it doesn't exist
  useEffect(() => {
    let isMounted = true;
    const loadSodiumHighAsset = async () => {
      try {
        const assetRef = doc(db, "system_assets", "sodium_high");
        const assetSnap = await getDoc(assetRef);
        if (!isMounted) return;
        if (assetSnap.exists()) {
          const fetchedContent = assetSnap.data().content;
          if (
            fetchedContent &&
            fetchedContent.trim().startsWith("<svg") &&
            fetchedContent.includes("88.761719 47.003906") &&
            !fetchedContent.includes("82.40625 34.738281")
          ) {
            setSodiumSvgContent(fetchedContent);
            console.log(
              "Loaded high sodium sticker SVG successfully from Firestore!",
            );
          } else {
            console.log(
              "Old high sodium sticker format detected or mismatched. Upgrading/overwriting with the default high-fidelity template...",
            );
            await setDoc(assetRef, {
              id: "sodium_high",
              name: "sodium_high.svg",
              content: DEFAULT_SODIUM_SVG,
              updatedAt: new Date().toISOString(),
            });
            setSodiumSvgContent(DEFAULT_SODIUM_SVG);
            console.log(
              "High sodium sticker format upgraded successfully on Firestore.",
            );
          }
        } else {
          console.log(
            "High sodium sticker doc not found in Firestore. Seeding standard Hebrew template...",
          );
          await setDoc(assetRef, {
            id: "sodium_high",
            name: "sodium_high.svg",
            content: DEFAULT_SODIUM_SVG,
            updatedAt: new Date().toISOString(),
          });
          setSodiumSvgContent(DEFAULT_SODIUM_SVG);
          console.log("High sodium sticker seeded successfully on Firestore.");
        }
      } catch (err: any) {
        console.warn(
          "Could not retrieve high sodium sticker from Firestore (falling back to offline asset):",
          err,
        );
      }
    };
    loadSodiumHighAsset();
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

  useEffect(() => {
    if (sodiumSvgContent) {
      const blob = new Blob([sodiumSvgContent], {
        type: "image/svg+xml;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      setSodiumDownloadUrl(url);
      return () => URL.revokeObjectURL(url);
    }
  }, [sodiumSvgContent]);

  const renderSugarStamp = (scale: number = 1) => {
    const sanitizeSvg = (raw: string) =>
      raw
        .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
        .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, "")
        .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");

    const size = 148 * scale;
    // Replace width and height attributes in the SVG tag to scale correctly
    const scaledSvg = sanitizeSvg(sugarSvgContent)
      .replace(/width="[^"]*"|width='[^']*'/, `width="${size}"`)
      .replace(/height="[^"]*"|height='[^']*'/, `height="${size}"`);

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
      .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
      .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, "")
      .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
      .replace(/width="[^"]*"|width='[^']*'/g, `width="${size}"`)
      .replace(
        /height="[^"]*"|height='[^']*'/g,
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
    if (sodiumSvgContent) {
      const scaledSvg = sodiumSvgContent
        .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
        .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, "")
        .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
        .replace(/width="[0-9%pxtem.]+"(pt)?|width='[0-9%pxtem.]+'(pt)?/g, `width="${size}"`)
        .replace(/height="[0-9%pxtem.]+"(pt)?|height='[0-9%pxtem.]+'(pt)?/g, `height="${size}"`);
      return (
        <div
          className="inline-block"
          style={{ width: `${size}px`, height: `${size}px` }}
          dangerouslySetInnerHTML={{ __html: scaledSvg }}
        />
      );
    }

    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        className="inline-block"
        style={{ direction: "rtl" }}
      >
        <circle cx="50" cy="50" r="48" fill="#ffffff" stroke="transparent" strokeWidth="0.8" />
        <circle cx="50" cy="50" r="44" fill="#e1251b" />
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
        .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
        .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, "")
        .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
        .replace(
          /width="[^"]*"|width='[^']*'/g,
          `width="${size}"`,
        )
        .replace(
          /height="[^"]*"|height='[^']*'/g,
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
  const sysHighSodium = isLiquid ? sodiumVal >= 300 : sodiumVal >= 400;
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
        // Normal rendering scales stage proportionally matching the official 7.5 px/mm vector standard
        return (baseMm * userScale * scale * 7.5) / 150;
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
        {showSugar && (
          <div className="stamp-item-hover-wrap cursor-pointer" title="סוכר בכמות גבוהה">
            {renderSugarStamp(getStampScale(fopSugarScale))}
          </div>
        )}
        {showSatFat && (
          <div className="stamp-item-hover-wrap cursor-pointer" title="שומן רווי בכמות גבוהה">
            {renderSatFatStamp(getStampScale(fopSatFatScale))}
          </div>
        )}
        {showSodium && (
          <div className="stamp-item-hover-wrap cursor-pointer" title="נתרן בכמות גבוהה">
            {renderSodiumStamp(getStampScale(fopSodiumScale))}
          </div>
        )}
        {showGreen && (
          <div className="stamp-item-hover-wrap cursor-pointer" title="סימון ירוק">
            {renderGreenStamp(getStampScale(fopGreenScale))}
          </div>
        )}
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
        const response = await authFetch("/api/font-standards");
        if (response.ok) {
          const contentType = response.headers.get("content-type");
          if (contentType && contentType.includes("application/json")) {
            const data = await response.json();
            setFontStandards(data);
          } else {
            console.warn("Expected JSON response for font standards, but received non-JSON:", contentType);
          }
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

  // Reset FOP stamp scales back to 1.0 (100%) when FOP printing is disabled/unchecked
  React.useEffect(() => {
    if (!isPrintFopEnabled) {
      setFopSugarScale(1.0);
      setFopSatFatScale(1.0);
      setFopSodiumScale(1.0);
      setFopGreenScale(1.0);
    }
  }, [isPrintFopEnabled]);

  // Enforce that when internal expanded view is toggled on,
  // we default the preview scale to 100% (1.0) and all individual symbol size scales to 100% (1.0) as well.
  React.useEffect(() => {
    if (isInternalExpanded) {
      setZoomLevel(1);
      setFopSugarScale(1.0);
      setFopSatFatScale(1.0);
      setFopSodiumScale(1.0);
      setFopGreenScale(1.0);
    }
  }, [isInternalExpanded]);



  const printRef = useRef<HTMLDivElement>(null);
  const htmlLabelRef = useRef<HTMLDivElement>(null);

  const renderIngredientsList = (
    isForPrint: boolean = false,
    scaleFactor: number = 1,
  ) => {
    if (!isPrintIngredientsEnabled) return null;

    const rawLabelIngredients = ingredients.filter(
      (ing) => ing.showOnLabel !== false && !ing.isReplaced,
    );
    if (rawLabelIngredients.length === 0) return null;

    const labelIngredients = mergeIngredientsByOriginalName(rawLabelIngredients);

    // Process ingredients to group additives while preserving order by weight
    const processedGroups: {
      id: string;
      text: string;
      isAllergen: boolean;
      weight: number;
      isAdditiveGroup: boolean;
      role?: string;
      originalIngredient?: RecipeIngredient;
      originalIngredients?: RecipeIngredient[];
      isServingScenario?: boolean;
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
        const namesToCheck = ing.originalNamesList && ing.originalNamesList.length > 0
          ? ing.originalNamesList
          : [ing.nameHe];
        const isAllergen = Object.values(allergenUsage).some((usage: any) => {
          if (!usage || !usage.contains) return false;
          return namesToCheck.some(name => usage.contains.has(name));
        });
        const needsQid =
          ing.showQidOnLabel !== undefined
            ? ing.showQidOnLabel
            : namesToCheck.some(name => isIngredientInProductName(name, undefined, ing.originalName));
        const qidPct = Math.round((ing.weight / (totalWeight || 1)) * 100);
        const qidValue = needsQid ? ` (${qidPct}%)` : "";

        const cleanName = getCleanLabelIngredientName(ing, foods);

        let subText = "";
        if (!ing.labelDisplayDescription && ing.subIngredients && ing.subIngredients.length > 0) {
          subText = ` (${formatSubIngredientsPlain(ing.subIngredients, allergenUsage, isIngredientInProductName, containsAllergens, ing.nameHe)})`;
        }

        const displayLabelText = ing.labelDisplayDescription && ing.labelDisplayDescription.trim()
          ? `${cleanName}${ing.showQidOnLabel === true && !cleanName.includes(`${qidPct}%`) ? qidValue : ""}`
          : `${cleanName}${qidValue}${subText}`;

        processedGroups.push({
          id: ing.instanceId,
          text: displayLabelText,
          isAllergen,
          weight: ing.weight,
          isAdditiveGroup: false,
          originalIngredient: ing,
          isServingScenario: !!ing.isServingScenario,
        });
      }
    });

    // Add grouped additives as single entries
    Object.entries(additiveGroups).forEach(([role, group], idx) => {
      const names = group
        .map((ing) => formatAdditiveName(ing.nameHe, ing.eNumber).trim())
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
        originalIngredients: group,
        isServingScenario: group.some((ing) => ing.isServingScenario),
      });
    });

    // Separate standard items and sort by weight. Serving scenario items are completely excluded per user request.
    const standardItems = processedGroups
      .filter((item) => !item.isServingScenario)
      .sort((a, b) => b.weight - a.weight);

    const isStandard1169 = activeStandard === '1169';
    const cleanContains = resolveLabelAllergenIds(containsAllergens, recipeName);
    const cleanMayContain = resolveLabelAllergenIds(mayContainAllergens, recipeName).filter(id => !cleanContains.includes(id));
    const hasAllergens = cleanContains.length > 0 || cleanMayContain.length > 0;
    const allergenKeywordsForContains = isStandard1169
      ? getAllergenKeywordsForContains(cleanContains, allergens)
      : [];

    return (
      <div
        style={{
          direction: "rtl",
          fontSize: `${12 * scaleFactor}px`,
          borderTop: `${1 * scaleFactor}px solid #e5e7eb`,
          marginTop: `${16 * scaleFactor}px`,
          paddingTop: `${12 * scaleFactor}px`,
          lineHeight: "1.5",
          textAlign: "right",
        }}
      >
        <span key="ingredients-label" className="font-bold">
          רכיבים:{" "}
        </span>
        {standardItems.map((item, idx) => {
          // Look for matching Food in the food database (מאגר רכיבים)
          const dbFood = (() => {
            if (item.isAdditiveGroup || !item.originalIngredient || !foods || foods.length === 0) return undefined;
            const ing = item.originalIngredient;
            if (ing.foodId) {
              const fById = foods.find((f) => f.id === ing.foodId);
              if (fById) return fById;
            }
            if (ing.originalName) {
              const orig = ing.originalName.trim().toLowerCase();
              const fByOrig = foods.find(
                (f) =>
                  (f.nameHe && f.nameHe.trim().toLowerCase() === orig) ||
                  (f.originalName && f.originalName.trim().toLowerCase() === orig) ||
                  (f.nameEn && f.nameEn.trim().toLowerCase() === orig)
              );
              if (fByOrig) return fByOrig;
            }
            if (ing.nameHe) {
              const nameTrimmed = ing.nameHe.trim().toLowerCase();
              const fByName = foods.find(
                (f) =>
                  (f.nameHe && f.nameHe.trim().toLowerCase() === nameTrimmed) ||
                  (f.aliases?.he &&
                    f.aliases.he.some((a: string) => a.trim().toLowerCase() === nameTrimmed))
              );
              if (fByName) return fByName;
            }
            return undefined;
          })();

          // Clickable ONLY if it exists in the food database and onViewFood is provided
          const isClickable = !isForPrint && !!dbFood && !!onViewFood;
          const isLast = idx === standardItems.length - 1;
          const cleanText = (item.text || "").trim();

          return (
            <React.Fragment key={`${item.id}-${idx}`}>
              <span
                className={
                  isClickable
                    ? "transition-colors duration-150 inline cursor-pointer hover:text-emerald-700 hover:underline"
                    : "inline"
                }
                onClick={isClickable ? () => onViewFood(dbFood) : undefined}
                title={isClickable ? "לחץ לפתיחת פרטי הרכיב מתוך מאגר הרכיבים" : undefined}
              >{isStandard1169
                ? renderFormattedIngredientJSX(cleanText, allergenKeywordsForContains)
                : cleanText}</span>{!isLast ? ", " : "."}
            </React.Fragment>
          );
        })}
        {isStandard1169 && isPrintAllergensEnabled && hasAllergens && (
          <div
            style={{
              marginTop: `${8 * scaleFactor}px`,
              lineHeight: "1.4",
              fontSize: `${12 * scaleFactor}px`,
            }}
          >
            {cleanMayContain.length > 0 && (
              <div style={{ marginBottom: `${4 * scaleFactor}px` }}>
                <span>עלול להכיל: </span>
                {cleanMayContain.map((id, idx) => {
                  const displayName = getAllergenDisplayNameHe(id, allergens);
                  return (
                    <span
                      key={`may-contain-${id}-${idx}`}
                      className={
                        !isForPrint && onViewFood
                          ? "transition-all duration-150 inline font-bold cursor-pointer hover:underline"
                          : "font-bold inline"
                      }
                      onClick={!isForPrint ? () => {
                        setSelectedAllergenId(id);
                        setSelectedAllergenType("mayContain");
                      } : undefined}
                      title={!isForPrint ? "לחץ לקבלת הסבר מפורט על אלרגן זה" : undefined}
                    >
                      {displayName}{idx < cleanMayContain.length - 1 ? ", " : "."}
                    </span>
                  );
                })}
              </div>
            )}
            <div>! ראה אלרגנים בכתב מודגש</div>
          </div>
        )}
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

    const isStandard1169 = activeStandard === '1169';

    const cleanContains = resolveLabelAllergenIds(
      containsAllergens,
      recipeName,
    );
    const cleanMayContain = resolveLabelAllergenIds(
      mayContainAllergens,
      recipeName,
    ).filter(id => !cleanContains.includes(id));

    const renderIndividualAllergens = (ids: string[], type: "contains" | "mayContain") => {
      return ids.map((id, idx) => {
        const displayName = getAllergenDisplayNameHe(id, allergens);
        const isInteractive = !isForPrint;
        return (
          <React.Fragment key={`${id}-${idx}`}>
            <span
              className={
                isInteractive
                  ? "transition-all duration-150 inline-block px-1 rounded cursor-pointer hover:bg-red-50 hover:text-red-700 hover:underline font-extrabold"
                  : "font-bold"
              }
              onClick={isInteractive ? () => {
                setSelectedAllergenId(id);
                setSelectedAllergenType(type);
              } : undefined}
              title={isInteractive ? "לחץ לקבלת הסבר מפורט על אלרגן זה" : undefined}
            >
              {displayName}
            </span>
            {idx < ids.length - 1 ? ", " : ""}
          </React.Fragment>
        );
      });
    };

    if (isStandard1169) {
      return null;
    }

    if (cleanContains.length === 0 && cleanMayContain.length === 0) return null;

    return (
      <div
        style={{
          direction: "rtl",
          fontSize: `${12 * scaleFactor}px`,
          borderTop: `${1 * scaleFactor}px solid #e5e7eb`,
          marginTop: `${16 * scaleFactor}px`,
          paddingTop: `${12 * scaleFactor}px`,
          display: "flex",
          flexDirection: "column",
          gap: `${4 * scaleFactor}px`,
          textAlign: "right",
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
              <span className="font-bold whitespace-nowrap text-red-600">מכיל:</span>{" "}
              {renderIndividualAllergens(cleanContains, "contains")}
            </p>
          )}
          {cleanMayContain.length > 0 && (
            <p>
              <span className="font-bold whitespace-nowrap text-amber-600">עלול להכיל:</span>{" "}
              {renderIndividualAllergens(cleanMayContain, "mayContain")}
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
    let shelfLifeDeclarations = activeDeclarations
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
          <span>{prodDate.toLocaleDateString("he-IL")}</span>
        </div>
        {hasUseBy && (
          <div style={{ marginBottom: `${4 * scaleFactor}px` }}>
            <span style={{ fontWeight: "bold" }}>לשימוש עד: </span>
            <span>{addDays(prodDate, useByDays)}</span>
          </div>
        )}
        {hasBestBefore && (
          <div style={{ marginBottom: `${4 * scaleFactor}px` }}>
            <span style={{ fontWeight: "bold" }}>עדיף להשתמש לפני: </span>
            <span>{addDays(prodDate, bestBeforeDays)}</span>
          </div>
        )}
        {uniqueDecs.length > 0 && (
          <div style={{ marginTop: `${4 * scaleFactor}px`, fontSize: `${11 * scaleFactor}px` }}>
            <span style={{ fontWeight: "bold" }}>הנחיות אחסון: </span>
            <span>{uniqueDecs.join(", ")}</span>
          </div>
        )}
      </div>
    );
  };

  const renderCategorizedDeclarations = (
    isForPrint: boolean = false,
    scaleFactor: number = 1,
  ) => {
    if (!isPrintDeclarationsEnabled || activeDeclarations.length === 0)
      return null;

    const formattedDecs = activeDeclarations.map((id) => {
      const decl = declarations.find((d) => d.id === id);
      let text = decl?.text || id;
      const CHOKING_HAZARD_HE = "אזהרה: סכנת חנק לילדים מתחת לגיל 5";
      const CHOKING_HAZARD_AR = "تحذير: خطر الاختناق للأطفال دون سن 5 سنوات";
      if (text === CHOKING_HAZARD_HE || (text.includes("סכנת חנק") && !text.includes("خطر الاختناق"))) {
        text = `${CHOKING_HAZARD_HE} / ${CHOKING_HAZARD_AR}`;
      }
      return text;
    });

    return (
      <div
        style={{
          direction: "rtl",
          fontSize: `${12 * scaleFactor}px`,
          textAlign: "right",
          lineHeight: "1.3",
          borderTop: `${1 * scaleFactor}px solid black`,
          paddingTop: `${8 * scaleFactor}px`,
          marginTop: `${12 * scaleFactor}px`,
        }}
      >
        <p style={{ margin: 0 }}>
          <strong>הצהרות:</strong> {formattedDecs.join(", ")}
        </p>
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
              <span key={`${cert}-${idx}`} className="italic text-stone-700">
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
              <div key={`${e.type}-${e.name}-${idx}`}>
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

  const allDisplayItems1145 = useMemo(() => {
    return getDisplayItemsForStandard('1145', selectedNutrients);
  }, [selectedNutrients]);

  const allDisplayItems1169 = useMemo(() => {
    return getDisplayItemsForStandard('1169', selectedNutrients);
  }, [selectedNutrients]);

  const allDisplayItems = activeStandard === '1169' ? allDisplayItems1169 : allDisplayItems1145;

  const hasScenarioIngredients = ingredients?.some(ing => ing.isServingScenario && !ing.isReplaced && ing.showOnLabel !== false) || false;

  const displayServingSizes = [
    {
      id: "default-100",
      size: 100,
      label: `ל-100 ${isLiquid ? 'מ"ל' : "ג'"}${isArabicEnabled ? ` / لكل 100 ${isLiquid ? "مل" : "غرام"}` : ""}`,
      isAutomatic: true,
    },
    ...servingSizes
      .filter((s) => {
        return hasScenarioIngredients || !s.isServingScenario;
      })
      .map((s) => {
        const descAr = s.description === "מנה" ? "حصة" : "";
        const sUnit = s.unit || (isLiquid ? "ml" : "g");
        const unitHe = sUnit === "ml" ? 'מ"ל' : "ג'";
        const unitAr = sUnit === "ml" ? "مل" : "غرام";
        const labelAr = isArabicEnabled
          ? ` / ${descAr ? descAr + " " : ""}${s.weight} ${unitAr}`
          : "";
        return {
          id: s.id,
          size: s.weight,
          isServing: true,
          label:
            `${s.description} ${s.weight} ${unitHe} ${s.numServings ? `(${s.numServings} מנות)` : ""}${labelAr}`.trim(),
          isAutomatic: false,
          isServingScenario: !!s.isServingScenario,
        };
      }),
  ];

  const handleDownloadPackaging1To1 = async () => {
    setIsSaving(true);
    try {
      const html2canvas = (await import("html2canvas")).default;
      const jspdfModule = await import("jspdf");
      const jsPDF = jspdfModule.jsPDF || jspdfModule.default;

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
          weightEl.innerText = `תכולה: ${getNetWeightDisplayDetails().value} ${getNetWeightDisplayDetails().unitHe}`;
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
            const rawLabelIngredients = ingredients.filter(
              (ing) => ing.showOnLabel !== false && !ing.isReplaced,
            );
            const labelIngredients = mergeIngredientsByOriginalName(rawLabelIngredients);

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
                const namesToCheck = ing.originalNamesList && ing.originalNamesList.length > 0
                  ? ing.originalNamesList
                  : [ing.nameHe];
                const isAllergen =
                  containsAllergens.includes(ing.foodId || "") ||
                  namesToCheck.some(name => containsAllergens.includes(name)) ||
                  resolvedContainsLocal.includes(ing.foodId || "") ||
                  allergens.some((a) => {
                    if (!resolvedContainsLocal.includes(a.id!)) return false;
                    const usage = allergenUsage[a.id!];
                    return namesToCheck.some(name =>
                      usage?.contains.has(name) ||
                      usage?.contains.has(
                        name.replace(/\s*\(\d+(\.\d+)?%\)/, ""),
                      )
                    );
                  });

                const needsQid =
                  ing.showQidOnLabel !== undefined
                    ? ing.showQidOnLabel
                    : isIngredientInProductName
                      ? namesToCheck.some(name => isIngredientInProductName(name, undefined, ing.originalName))
                      : false;
                const qidPct = Math.round((ing.weight / (totalWeight || 1)) * 100);
                const qidValue = needsQid ? ` (${qidPct}%)` : "";

                const cleanName = getCleanLabelIngredientName(ing, foods);

                let subText = "";
                if (!ing.labelDisplayDescription && ing.subIngredients && ing.subIngredients.length > 0) {
                  subText = ` (${formatSubIngredientsPlain(ing.subIngredients, allergenUsage, isIngredientInProductName, containsAllergens, ing.nameHe)})`;
                }

                const effectiveQidValue = ing.labelDisplayDescription && ing.labelDisplayDescription.trim()
                  ? (ing.showQidOnLabel === true && !cleanName.includes(`${qidPct}%`) ? qidValue : "")
                  : qidValue;

                processedGroups.push({
                  text: `${cleanName.trim()}${effectiveQidValue}${subText}`,
                  isAllergen,
                  weight: ing.weight,
                });
              }
            });

            Object.entries(additiveGroups).forEach(([role, group]) => {
              const names = group
                .map((ing) => formatAdditiveName(ing.nameHe, ing.eNumber).trim())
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

            const isStandard1169 = activeStandard === '1169';
            const cleanContains = resolveLabelAllergenIds(
              containsAllergens,
              recipeName,
            );
            const cleanMayContain = resolveLabelAllergenIds(
              mayContainAllergens,
              recipeName,
            ).filter(id => !cleanContains.includes(id));

            const allergenKeywordsForContains = isStandard1169
              ? getAllergenKeywordsForContains(cleanContains, allergens)
              : [];

            const ingContent = isStandard1169
              ? displayItems.map((item) => highlightAllergensInHtmlString(item.text.trim(), allergenKeywordsForContains)).join(", ") + "."
              : displayItems.map((item) => escapeHtml(item.text.trim())).join(", ") + ".";

            let html = `<strong>רכיבים:</strong> ${ingContent}`;
            if (isArabicEnabled) {
              html += `<div style="direction:ltr; text-align:right; margin-top:0.5mm"><strong>المكونات:</strong> ${labelIngredients.map((ing) => escapeHtml((ing as any).nameEn || ing.nameHe)).join(", ")}</div>`;
            }

            if (isStandard1169 && isPrintAllergensEnabled && (cleanContains.length > 0 || cleanMayContain.length > 0)) {
              if (cleanMayContain.length > 0) {
                const names = cleanMayContain
                  .map((id) => `<strong style="font-weight: bold;">${escapeHtml(getAllergenDisplayNameHe(id, allergens))}</strong>`)
                  .join(", ");
                html += `<div style="margin-top: 1mm;"><span>עלול להכיל: </span>${names}.</div>`;
                if (isArabicEnabled) {
                  const namesAr = cleanMayContain
                    .map((id) => `<strong style="font-weight: bold;">${escapeHtml(getAllergenDisplayNameAr(id, allergens))}</strong>`)
                    .join(", ");
                  html += `<div style="direction:ltr; text-align:right; margin-top:0.3mm"><span>قد يحتوي: </span>${namesAr}.</div>`;
                }
              }
              html += `<div style="margin-top: 0.5mm;">! ראה אלרגנים בכתב מודגש${isArabicEnabled ? ' / انظر المواد المسببة للحساسية بخط عريض' : ''}</div>`;
            }

            ingSection.innerHTML = html;
            panelDiv.appendChild(ingSection);
          }

          // Allergens Box (Standard 1145 only)
          const cleanContains = resolveLabelAllergenIds(
            containsAllergens,
            recipeName,
          );
          const cleanMayContain = resolveLabelAllergenIds(
            mayContainAllergens,
            recipeName,
          ).filter(id => !cleanContains.includes(id));

          if (isPrintAllergensEnabled && activeStandard !== '1169') {
            if (cleanContains.length > 0 || cleanMayContain.length > 0) {
              const alBox = document.createElement("div");
              alBox.style.fontSize = `${fonts.ingredients}mm`;
              alBox.style.border = "0.3mm solid black";
              alBox.style.padding = "1mm";
              alBox.style.marginBottom = "2.5mm";
              if (cleanContains.length > 0) {
                const names = cleanContains
                  .map((id) => escapeHtml(getAllergenDisplayNameHe(id, allergens)))
                  .join(", ");
                alBox.innerHTML += `<div><b style="font-weight:900">מכיל:</b> ${names}</div>`;
                if (isArabicEnabled) {
                  const namesAr = cleanContains
                    .map((id) => escapeHtml(getAllergenDisplayNameAr(id, allergens)))
                    .join(", ");
                  alBox.innerHTML += `<div style="direction:ltr; text-align:right"><b>يحتوي:</b> ${namesAr}</div>`;
                }
              }
              if (cleanMayContain.length > 0) {
                const names = cleanMayContain
                  .map((id) => escapeHtml(getAllergenDisplayNameHe(id, allergens)))
                  .join(", ");
                alBox.innerHTML += `<div><b style="font-weight:900">עלול להכיל:</b> ${names}</div>`;
                if (isArabicEnabled) {
                  const namesAr = cleanMayContain
                    .map((id) => escapeHtml(getAllergenDisplayNameAr(id, allergens)))
                    .join(", ");
                  alBox.innerHTML += `<div style="direction:ltr; text-align:right"><b>قد يحتوي:</b> ${namesAr}</div>`;
                }
              }
              panelDiv.appendChild(alBox);
            }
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
              const titlePrefix = activeStandard === '1169' ? 'מידע תזונתי' : 'סימון תזונתי';
              const nutStrings = allDisplayItems.map((n) => {
                let val = getLabelValue(n, 100);
                if (activeStandard === '1169' && val !== "-") {
                  val = formatStandardNutrientValue('1169', n.item_he, val, isArabicEnabled) || val;
                }
                const unitHe = translateUnit(n.unit);
                return `${escapeHtml(formatNutrientNameWithUnit(n.item_he, unitHe))} ${escapeHtml(val)}`;
              });
              linearNut.innerHTML = `<strong>${titlePrefix} ל-100 ${isLiquid ? 'מ"ל' : 'גרם'}:</strong> ${nutStrings.join("; ")}`;
              panelDiv.appendChild(linearNut);
            } else {
              // Table Format
              const table = document.createElement("table");
              table.style.width = "100%";
              table.style.fontSize = `${fonts.ingredients * 0.9}mm`;
              table.style.borderCollapse = "collapse";
              table.style.marginBottom = "2.5mm";
              table.style.border = "0.2mm solid black";
              const titlePrefix = activeStandard === '1169' ? 'מידע תזונתי' : 'סימון תזונתי';
              table.innerHTML = `<tr style="border-bottom:0.3mm solid black; background:#f5f5f5;"><th style="text-align:right; padding:0.5mm">${titlePrefix} ${isArabicEnabled ? (activeStandard === '1169' ? "/ المعلومات الغذائية" : "/ القيمة الغذائية") : ""}</th><th style="padding:0.5mm">ל-100 ${isLiquid ? 'מ"ל' : 'גרם'}</th></tr>`;

              allDisplayItems.forEach((n) => {
                let val = getLabelValue(n, 100);
                if (activeStandard === '1169' && val !== "-") {
                  val = formatStandardNutrientValue('1169', n.item_he, val, isArabicEnabled) || val;
                }
                const unitHe = translateUnit(n.unit);
                const tr = document.createElement("tr");
                tr.style.borderBottom = "0.1mm solid #eee";
                tr.innerHTML = `<td style="padding:0.3mm">${n.is_child ? '&nbsp;&nbsp;מתוכם: ' : ''}${escapeHtml(formatNutrientNameWithUnit(n.item_he, unitHe))}</td><td style="text-align:center">${escapeHtml(val || "0")}</td>`;
                table.appendChild(tr);
              });
              panelDiv.appendChild(table);
            }
          }

          // 4. Declarations
          if (isPrintDeclarationsEnabled && activeDeclarations.length > 0) {
            const decsEl = document.createElement("div");
            decsEl.style.fontSize = `${fonts.ingredients * 0.9}mm`;
            decsEl.style.marginBottom = "2.5mm";
            const text = activeDeclarations
              .map((id) => escapeHtml(declarations.find((d) => d.id === id)?.text || id))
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
              prodDateStr = `התאריך מוטבע על גבי האריזה (${prodDate.toLocaleDateString("he-IL")})`;
              labelType = bestBeforeDays ? "עדיף להשתמש לפני" : "לשימוש עד";
              if (useByDays) {
                const d = new Date(prodDate);
                d.setDate(d.getDate() + useByDays);
                expiryStr = `התאריך מוטבע על גבי האריזה (${d.toLocaleDateString("he-IL")})`;
              } else if (bestBeforeDays) {
                const d = new Date(prodDate);
                d.setDate(d.getDate() + bestBeforeDays);
                expiryStr = `התאריך מוטבע על גבי האריזה (${d.toLocaleDateString("he-IL")})`;
              } else {
                expiryStr = "התאריך מוטבע על גבי האריזה";
              }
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
              ? `התאריך מוטבע על גבי האריזה (${prodDate.toLocaleDateString("he-IL")})`
              : prodDate.toLocaleDateString("he-IL");

            let expiryStr = "____";
            let labelType = "תוקף";
            if (isDateOmitedWithImprintText) {
              labelType = bestBeforeDays ? "עדיף להשתמש לפני" : "לשימוש עד";
              if (useByDays) {
                const d = new Date(prodDate);
                d.setDate(d.getDate() + useByDays);
                expiryStr = `התאריך מוטבע על גבי האריזה (${d.toLocaleDateString("he-IL")})`;
              } else if (bestBeforeDays) {
                const d = new Date(prodDate);
                d.setDate(d.getDate() + bestBeforeDays);
                expiryStr = `התאריך מוטבע על גבי האריזה (${d.toLocaleDateString("he-IL")})`;
              } else {
                expiryStr = "התאריך מוטבע על גבי האריזה";
              }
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
          cleanClonedDocumentStyles(clonedDoc);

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
      const jspdfModule = await import("jspdf");
      const jsPDF = jspdfModule.jsPDF || jspdfModule.default;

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
            ${(isArabicEnabled || isArabicEnabledProp)
              ? getNetWeightDisplayDetails().textBi
              : getNetWeightDisplayDetails().textHe}
          </div>
        </div>
      `;

      // 2. Ingredients & allergen lists
      const isStandard1169 = activeStandard === '1169';
      const cleanContains = resolveLabelAllergenIds(
        containsAllergens || [],
        recipeName,
      );
      const cleanMayContain = resolveLabelAllergenIds(
        mayContainAllergens || [],
        recipeName,
      ).filter(id => !cleanContains.includes(id));

      const allergenKeywordsForContains = isStandard1169
        ? getAllergenKeywordsForContains(cleanContains, allergens)
        : [];

      let ingredientsContent = "";
      const activeThermalIngredients = (ingredients || []).filter(
        (ing) => ing.showOnLabel !== false && !ing.isReplaced && !ing.isServingScenario
      );
      if (activeThermalIngredients.length > 0 && isPrintIngredientsEnabled) {
        const ingredientsText = activeThermalIngredients
          .map((ing, idx) => {
            // Check if this ingredient contains any of the selected "contains" allergens
            const isAllergen =
              allergens &&
              allergens.some((a) => {
                if (!cleanContains.includes(a.id!))
                  return false;
                const usage = allergenUsage?.[a.id!];
                return usage?.contains.has(ing.nameHe);
              });

            const qidPct = Math.round((ing.weight / (totalWeight || 1)) * 100);
            const isQidNeeded =
              ing.showQidOnLabel !== undefined
                ? ing.showQidOnLabel
                : isIngredientInProductName
                  ? isIngredientInProductName(ing.nameHe, undefined, ing.originalName)
                  : false;
            const qidValue = isQidNeeded ? ` (${qidPct}%)` : "";
            const cleanName = getCleanLabelIngredientName(ing, foods);
            const rawText = ing.labelDisplayDescription && ing.labelDisplayDescription.trim()
              ? `${cleanName}${ing.showQidOnLabel === true && !cleanName.includes(`${qidPct}%`) ? qidValue : ""}`
              : `${cleanName}${qidValue}`;
            const separator = idx < activeThermalIngredients.length - 1 ? ", " : ".";

            if (isStandard1169) {
              const formatted = highlightAllergensInHtmlString(rawText, allergenKeywordsForContains);
              return `<span>${formatted}${separator}</span>`;
            }

            return `<span>${rawText}${separator}</span>`;
          })
          .join("");

        ingredientsContent += `
          <div style="font-size: 7.5pt; line-height: 1.3; margin-bottom: 2mm; word-break: break-word;">
            <strong style="font-size: 8pt;">רכיבים:</strong> ${ingredientsText}
          </div>
        `;

        if (isStandard1169 && isPrintAllergensEnabled && (cleanContains.length > 0 || cleanMayContain.length > 0)) {
          let extra1169 = "";
          if (cleanMayContain.length > 0) {
            const names = cleanMayContain
              .map((id) => {
                const allergen = allergens?.find((a) => a.id === id);
                return `<strong style="font-weight: bold;">${allergen?.name_he || id}</strong>`;
              })
              .join(", ");
            extra1169 += `<div style="margin-top: 1mm;"><span>עלול להכיל: </span>${names}.</div>`;
          }
          extra1169 += `<div style="margin-top: 0.5mm;">! ראה אלרגנים בכתב מודגש</div>`;
          ingredientsContent += `
            <div style="font-size: 7.5pt; line-height: 1.3; margin-bottom: 2mm; word-break: break-word;">
              ${extra1169}
            </div>
          `;
        }
      }

      // Allergens (Standard 1145 only)
      let allergensContent = "";
      if (isPrintAllergensEnabled && !isStandard1169) {
        if (cleanContains.length > 0 || cleanMayContain.length > 0) {
          allergensContent += `<div style="font-size: 7.5pt; line-height: 1.3; margin-bottom: 2mm; border-top: 0.1mm solid #000; padding-top: 1mm;">`;
          if (cleanContains.length > 0) {
            const names = cleanContains
              .map((id) => {
                const allergen = allergens?.find((a) => a.id === id);
                return allergen?.name_he || id;
              })
              .join(", ");
            allergensContent += `<div><strong>מכיל:</strong> ${names}.</div>`;
          }
          if (cleanMayContain.length > 0) {
            const names = cleanMayContain
              .map((id) => {
                const allergen = allergens?.find((a) => a.id === id);
                return allergen?.name_he || id;
              })
              .join(", ");
            allergensContent += `<div style="margin-top: 0.5mm;"><strong>עלול להכיל:</strong> ${names}.</div>`;
          }
          allergensContent += `</div>`;
        }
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
            <tr style="border-bottom: 0.1mm solid black; font-weight: normal; font-size: 7.5pt;">
              <td style="padding: 0.5mm 1mm; text-align: right; display: flex; flex-direction: column; font-weight: normal; padding-right: ${indent !== "0" ? "3mm" : "1mm"}">
                ${prefix ? `<span style="font-weight: bold; font-size: 7.5pt; margin-bottom: 0.5mm;">${prefix}</span>` : ""}
                <span style="font-weight: normal;">${formatNutrientNameWithUnit(req.item_he, unitHe)}</span>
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
              סימון תזונתי ב-100 ${isLiquid ? 'מ"ל' : 'גרם'} מזון
              ${isArabicEnabledProp ? `<br/><span style="font-size: 6.5pt; font-weight: normal;">بطاقة المعلومات الغذائية في 100 ${isLiquid ? 'مل' : 'غرام'}</span>` : ""}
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

      activeDeclarations.forEach((id) => {
        const decl = declarations?.find((d) => d.id === id);
        let text = decl?.text || id;

        const CHOKING_HAZARD_HE = "אזהרה: סכנת חנק לילדים מתחת לגיל 5";
        const CHOKING_HAZARD_AR = "تحذير: خطر الاختناق للأطفال دون سن 5 سنوات";

        if (text === CHOKING_HAZARD_HE || (text.includes("סכנת חנק") && !text.includes("خطر الاختناق"))) {
          text = `${CHOKING_HAZARD_HE} / ${CHOKING_HAZARD_AR}`;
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

        let shelfLifeDeclarations = activeDeclarations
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
            <div><strong>תאריך ייצור:</strong> ${isDateOmitedWithImprintText ? `התאריך מוטבע על גבי האריזה (${prodDate.toLocaleDateString("he-IL")})` : prodDate.toLocaleDateString("he-IL")}</div>
            <div>
              ${
                isDateOmitedWithImprintText
                  ? `
                ${
                  hasBestBefore
                    ? `
                  <strong>עדיף להשתמש לפני:</strong> <span style="font-weight: bold;">התאריך מוטבע על גבי האריזה (${addDays(prodDate, bestBeforeDays)})</span>
                `
                    : `
                  <strong>לשימוש עד:</strong> <span style="font-weight: bold;">התאריך מוטבע על גבי האריזה (${hasUseBy ? addDays(prodDate, useByDays) : "____"})</span>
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
            <strong>הצהרות נוספות:</strong> ${configDeclarationsList.map(escapeHtml).join(", ")}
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
          cleanClonedDocumentStyles(clonedDoc);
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
    if (!svgRef.current) {
      setViewMode("svg");
      alert("אנא עברו לתצוגת ה-SVG (שתופיע כעת) על מנת להוריד את קובץ ה-SVG בהצלחה.");
      return;
    }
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

  const handleDownloadVectorPDF = async () => {
    if (!svgRef.current) {
      console.warn("[Vector PDF] svgRef.current is not available. Falling back to the robust offline PDF generator.");
      await handleDownloadPDF();
      return;
    }
    setIsSaving(true);
    try {
      const jspdfModule = await import("jspdf");
      const jsPDF = jspdfModule.jsPDF || jspdfModule.default;
      const svg2pdfModule = await import("svg2pdf.js");
      const svg2pdf = (svg2pdfModule.svg2pdf || svg2pdfModule.default) as any;

      const widthMm = flatDims.width || 80;
      const heightMm = flatDims.height || 60;

      const pdf = new jsPDF({
        orientation: widthMm >= heightMm ? "l" : "p",
        unit: "mm",
        format: [widthMm, heightMm],
        compress: true,
      });

      // Run svg2pdf vector engine on our live rendered DOM SVG
      await svg2pdf(svgRef.current, pdf, {
        x: 0,
        y: 0,
        width: widthMm,
        height: heightMm,
      });

      pdf.save(`תווית_וקטורית_בקנה_מידה_100_${recipeName || "מדבקה"}_${Date.now()}.pdf`);
    } catch (err) {
      console.error("Error generating vector PDF download:", err);
      alert("שגיאה ביצוא PDF וקטורי. אנא נסה שנית.");
    } finally {
      setIsSaving(false);
    }
  };

  const renderInteractiveSvgLabel = () => {
    return renderSvgLabelFromProps({
      standard: (activeStandard === '1169' ? '1169' : '1145') as NutritionStandard,
      flatDims,
      recipeName,
      foodName: foodName || '',
      showCommercialNameOnLabel,
      showFoodNameOnLabel,
      arabicName,
      isArabicEnabled,
      netWeight: effectivePackageNetWeight !== undefined ? effectivePackageNetWeight : (netWeight || totalWeight),
      totalWeight,
      isLiquid,
      packageNetWeightUnit: currentNetUnit,
      isPrintIngredientsEnabled,
      ingredients,
      foods,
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
      fopSugarScale,
      fopSodiumScale,
      fopSatFatScale,
      fopGreenScale,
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
      handleDownloadVectorPDF,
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
      const finalProdDateStr = productionDate
        ? new Date(productionDate).toLocaleDateString("he-IL")
        : new Date().toLocaleDateString("he-IL");
      const prodDateStr = isDateOmitedWithImprintText
        ? `התאריך מוטבע על גבי האריזה (${finalProdDateStr})`
        : finalProdDateStr;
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
            `עדיף להשתמש לפני: <strong>התאריך מוטבע על גבי האריזה (${addDays(prodDateObj, bestBeforeDays)})</strong>`;
        } else if (useByDays && useByDays > 0) {
          expText = `לשימוש עד: <strong>התאריך מוטבע על גבי האריזה (${addDays(prodDateObj, useByDays)})</strong>`;
        } else {
          expText = "לשימוש עד: <strong>התאריך מוטבע על גבי האריזה (____)</strong>";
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
      let shelfLifeDeclarations = activeDeclarations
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
      activeDeclarations &&
      activeDeclarations.length > 0;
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

      activeDeclarations.forEach((id) => {
        const decl = declarations.find((d) => d.id === id);
        let text = decl?.text || id;
        if (text === "אזהרה: סכנת חנק לילדים מתחת לגיל 5" || (text.includes("סכנת חנק") && !text.includes("خطر الاختناق"))) {
          text = `אזהרה: סכנת חנק לילדים מתחת לגיל 5 / تحذير: خطر الاختناق للأطفال دون سن 5 سنوات`;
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
      return sanitizeSvgMarkup(svgStr)
        .replace(
          /width="[^"]*"|width='[^']*'/g,
          `width="${width}"`,
        )
        .replace(
          /height="[^"]*"|height='[^']*'/g,
          `height="${height}"`,
        );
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
        {showCommercialNameOnLabel && recipeName && (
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
        )}
        {showFoodNameOnLabel && foodName && (
          <text
            x={baseWidth / 2}
            y={showCommercialNameOnLabel && recipeName ? headerTitleY + 16 : headerTitleY}
            textAnchor="middle"
            fontSize={showCommercialNameOnLabel && recipeName ? "14" : "20.8"}
            fontWeight={showCommercialNameOnLabel && recipeName ? "600" : "700"}
            fill={showCommercialNameOnLabel && recipeName ? "#333333" : "#000000"}
          >
            {foodName}
          </text>
        )}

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
          {isArabicEnabled
            ? getNetWeightDisplayDetails().textBi
            : getNetWeightDisplayDetails().textHe}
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
              const labelHeStr = formatNutrientNameWithUnit(req.item_he, unitHe);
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
                    fontWeight="400"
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
                      fontWeight="400"
                      fill="#666666"
                    >
                      {(() => {
                        const arUnit = formatNutrientArabicUnit(req.item_he, nutrient?.unitAr, unitHe);
                        const arUnitStr = arUnit ? ` ${arUnit}` : "";
                        return isChild ? ` - ${labelAr}${arUnitStr}` : `${labelAr}${arUnitStr}`;
                      })()}
                    </text>
                  )}

                  {/* Column Nutrients Values */}
                  {displayServingSizes.map((colItem, cIdx) => {
                    const val =
                      getLabelValue(req as LabelRequirement, colItem.size, colItem.id) ||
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
          clonedDoc.querySelectorAll('.no-print, .export-hide-pdf, [data-export-hide="true"]').forEach((el) => {
            el.remove();
          });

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
            .no-print, .export-hide-pdf, [data-export-hide="true"] {
              display: none !important;
            }
          `;
          clonedDoc.head.appendChild(styleOverride);

          // Deep clean styles with oklch/oklab to prevent crashing
          cleanClonedDocumentStyles(clonedDoc);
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

  const handleDownloadExpandedHTMLPDF = async () => {
    if (!htmlLabelRef.current) {
      console.log("htmlLabelRef.current is not available (such as in SVG tab or full-screen mode). Falling back to standard high-fidelity A4 PDF generation...");
      await handleDownloadPDF();
      return;
    }
    setIsSaving(true);
    try {
      const html2canvas = (await import("html2canvas")).default;
      const jspdfModule = await import("jspdf");
      const jsPDF = jspdfModule.jsPDF || jspdfModule.default;

      // Capture the exact HTML label container
      const canvas = await html2canvas(htmlLabelRef.current, {
        scale: 3, // Premium print factor for highly legible text
        useCORS: true,
        backgroundColor: "#ffffff",
        logging: false,
        onclone: (clonedDoc) => {
          // Remove elements marked as no-print, export-hide-pdf, or data-export-hide
          clonedDoc.querySelectorAll('.no-print, .export-hide-pdf, [data-export-hide="true"]').forEach((el) => {
            el.remove();
          });
          // Reveal elements marked for PDF export only
          clonedDoc.querySelectorAll('.export-show-pdf, [data-export-show="true"]').forEach((el) => {
            el.classList.remove('hidden');
            (el as HTMLElement).style.display = 'block';
          });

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
            .no-print, .export-hide-pdf, [data-export-hide="true"] {
              display: none !important;
            }
          `;
          clonedDoc.head.appendChild(styleOverride);

          // Deep clean all stylesheets found in document to prevent crashes with modern OkLCH/OkLCH-alpha colors in html2canvas
          cleanClonedDocumentStyles(clonedDoc);
        },
      });

      const imgData = canvas.toDataURL("image/jpeg", 1.0);

      // Width and Height of the captured component in pixels (at its current zoom scale)
      const pxWidth = canvas.width / 3;
      const pxHeight = canvas.height / 3;

      // Convert pixels to millimeters (1 px ≈ 0.264583 mm)
      const mmWidth = pxWidth * 0.264583;
      const mmHeight = pxHeight * 0.264583;

      // Initialize PDF document with the EXACT captured dimensions to fit precisely
      const pdf = new jsPDF({
        orientation: mmWidth >= mmHeight ? "l" : "p",
        unit: "mm",
        format: [mmWidth + 10, mmHeight + 10], // add a bit of safety margin
        compress: true,
      });

      // Add image centered with 5mm margin
      pdf.addImage(imgData, "JPEG", 5, 5, mmWidth, mmHeight);
      pdf.save(`תווית_מורחבת_${recipeName || "תווית"}_${Math.round(zoomLevel * 100)}%_${Date.now()}.pdf`);
    } catch (err) {
      console.error("Error generating expanded HTML PDF:", err);
      alert("שגיאה ביצוא ה-PDF. אנא נסה שנית.");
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

      const rawLabelIngredients = ingredients.filter(
        (ing) => ing.showOnLabel !== false,
      );
      const labelIngredients = mergeIngredientsByOriginalName(rawLabelIngredients);
      const processedGroups: {
        id: string;
        text: string;
        isAllergen: boolean;
        weight: number;
        isAdditiveGroup: boolean;
        role?: string;
        isServingScenario?: boolean;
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
          const namesToCheck = ing.originalNamesList && ing.originalNamesList.length > 0
            ? ing.originalNamesList
            : [ing.nameHe];
          const isAllergen = Object.values(allergenUsage).some((usage: any) => {
            if (!usage || !usage.contains) return false;
            return namesToCheck.some(name => {
              if (typeof usage.contains.has === "function") {
                return usage.contains.has(name) || usage.contains.has(ing.foodId || "");
              }
              if (typeof usage.contains.includes === "function") {
                return usage.contains.includes(name) || usage.contains.includes(ing.foodId || "");
              }
              return false;
            });
          });
          const needsQid =
            ing.showQidOnLabel !== undefined
              ? ing.showQidOnLabel
              : isIngredientInProductName
                ? namesToCheck.some(name => isIngredientInProductName(name, undefined, ing.originalName))
                : false;
          const qidPct = Math.round((ing.weight / (totalWeight || 1)) * 100);
          const qidValue = needsQid ? ` (${qidPct}%)` : "";

          const cleanName = getCleanLabelIngredientName(ing, foods);

          let subText = "";
          if (!ing.labelDisplayDescription && ing.subIngredients && ing.subIngredients.length > 0) {
            subText = ` (${formatSubIngredientsPlain(ing.subIngredients, allergenUsage, isIngredientInProductName, containsAllergens, ing.nameHe)})`;
          }

          const displayLabelText = ing.labelDisplayDescription && ing.labelDisplayDescription.trim()
            ? `${cleanName}${ing.showQidOnLabel === true && !cleanName.includes(`${qidPct}%`) ? qidValue : ""}`
            : `${cleanName}${qidValue}${subText}`;

          processedGroups.push({
            id: ing.instanceId,
            text: displayLabelText,
            isAllergen,
            weight: ing.weight,
            isAdditiveGroup: false,
            isServingScenario: !!ing.isServingScenario,
          });
        }
      });

      Object.entries(additiveGroups).forEach(([role, group], idx) => {
        const names = group
          .map((ing) => formatAdditiveName(ing.nameHe, ing.eNumber).trim())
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
          isServingScenario: group.some((ing) => ing.isServingScenario),
        });
      });

      const standardItems = processedGroups
        .filter((item) => !item.isServingScenario)
        .sort((a, b) => b.weight - a.weight);

      const isStandard1169 = activeStandard === '1169';
      const cleanContains = resolveLabelAllergenIds(
        containsAllergens,
        recipeName,
      );
      const cleanMayContain = resolveLabelAllergenIds(
        mayContainAllergens,
        recipeName,
      ).filter(id => !cleanContains.includes(id));

      const allergenKeywordsForContains = isStandard1169
        ? getAllergenKeywordsForContains(cleanContains, allergens)
        : [];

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

      let ingredientsHtmlString = standardItems
        .map((item, idx) => {
          const cleanText = item.text.trim();
          const separator = idx < standardItems.length - 1 ? ", " : ".";
          if (isStandard1169) {
            return `<span>${highlightAllergensInHtmlString(cleanText, allergenKeywordsForContains)}${separator}</span>`;
          }
          return `<span>${cleanText}${separator}</span>`;
        })
        .join("");

      if (isStandard1169 && isPrintAllergensEnabled && (cleanContains.length > 0 || cleanMayContain.length > 0)) {
        if (cleanMayContain.length > 0) {
          const boldMayContainHe = cleanMayContain
            .map((id) => `<strong style="font-weight: bold;">${getAllergenDisplayNameHe(id, allergens)}</strong>`)
            .join(", ");
          ingredientsHtmlString += `<div style="margin-top: 1mm;"><span>עלול להכיל: </span>${boldMayContainHe}.</div>`;
          if (isArabicEnabled && mayContainAllergensNamesAr) {
            const boldMayContainAr = cleanMayContain
              .map((id) => `<strong style="font-weight: bold;">${getAllergenDisplayNameAr(id, allergens)}</strong>`)
              .join(", ");
            ingredientsHtmlString += `<div style="direction:ltr; text-align:right; margin-top: 0.5mm;"><span>قد يحتوي: </span>${boldMayContainAr}.</div>`;
          }
        }
        ingredientsHtmlString += `<div style="margin-top: 0.8mm;">! ראה אלרגנים בכתב מודגש${isArabicEnabled ? " / انظر المواد المسببة للحساسية بخط عريض" : ""}</div>`;
      }

      // ALWAYS generate allergen warnings inside standard regulatory PDF if enabled (Standard 1145 only)
      let allergensHtml = "";
      if (isPrintAllergensEnabled && !isStandard1169) {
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
        activeDeclarations &&
        activeDeclarations.length > 0
      )
        bottomLines += activeDeclarations.length;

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
          <div class="ingredients-container" style="border: 2.5px solid #000; padding: ${2.5 * compScale}mm ${3.5 * compScale}mm; border-radius: 4px; margin-bottom: ${3.5 * compScale}mm; font-size: ${Math.max(7.5, Math.round(9 * compScale))}pt; line-height: 1.35; background-color: #ffffff; word-break: break-word;">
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
          const labelAr = (activeStandard === '1169' && STANDARD_1169_ARABIC_LABELS[req.item_he])
            ? STANDARD_1169_ARABIC_LABELS[req.item_he]
            : (nutrient?.labelAr || "");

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
                <tr class="sub-header-row" style="background-color: #ffffff;">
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
            : `font-weight: normal; font-size: ${Math.max(8, Math.round(9.5 * compScale))}pt;`;

          const cellValues = displayServingSizes
            .map((colItem) => {
              let val =
                getLabelValue(req as LabelRequirement, colItem.size, colItem.id) || "-";
              if (activeStandard === '1169' && val !== "-") {
                val = formatStandardNutrientValue('1169', req.item_he, val, isArabicEnabled) || val;
              }
              const isBold = colItem.size === 100 && colItem.isAutomatic;
              return `<td class="col-val" style="border-bottom: 1px solid #ddd; ${req.is_child ? "" : "border-bottom: 1.5px solid #000;"} border-right: 1px solid #ddd; padding: ${Math.max(2, Math.round(4 * compScale))}px ${Math.max(3, Math.round(6 * compScale))}px; font-size: ${Math.max(7.5, Math.round(9 * compScale))}pt; text-align: center; ${isBold ? "font-weight: bold; background-color: #ffffff;" : ""}">${val}</td>`;
            })
            .join("");

          const rowHtml = `
          <tr class="${req.is_child ? "row-child" : "row-bold"}" style="background-color: #ffffff; font-weight: normal;">
            <td class="col-name" style="border-bottom: 1px solid #ddd; ${req.is_child ? "" : "border-bottom: 1.5px solid #000;"} padding: ${Math.max(2, Math.round(4 * compScale))}px ${Math.max(3, Math.round(6 * compScale))}px; font-size: ${Math.max(7.5, Math.round(9 * compScale))}pt; text-align: right; line-height: 1.3; font-weight: normal; ${colNameStyle}">
              <div style="display: block;">
                <span style="font-weight: normal;">${formatNutrientNameWithUnit(req.item_he, unitHe)}</span>
              </div>
              ${
                isArabicEnabled && labelAr
                  ? `
              <div style="font-size: ${Math.max(7, Math.round(8 * compScale))}pt; color: #555; font-family: 'Assistant', sans-serif; margin-top: 1px; line-height: 1.15; font-weight: normal;">
                ${labelAr}${formatNutrientArabicUnit(req.item_he, nutrient?.unitAr, unitHe) ? ` ${formatNutrientArabicUnit(req.item_he, nutrient?.unitAr, unitHe)}` : ""}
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
            typeof colItem === "number" ? (isLiquid ? `ל-100 מ"ל` : `ל-100 גרם`) : colItem.label;
          const labelAr = typeof colItem === "number" ? (isLiquid ? "لكل ١٠٠ مل" : "لكل ١٠٠ غرام") : "";
          return `
          <th class="col-val" style="width: ${colWidthPct}%; border-bottom: 3px solid #000000; border-right: 1px solid #ddd; padding: ${Math.max(2.5, Math.round(5 * compScale))}px ${Math.max(3.5, Math.round(6 * compScale))}px; font-size: ${Math.max(8, Math.round(9.5 * compScale))}pt; font-weight: 900; text-align: center; background-color: #ffffff; line-height: 1.3;">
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
        let shelfLifeDeclarations = activeDeclarations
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
          `תאריך ייצור: <strong>${isDateOmitedWithImprintText ? `מוטבע על גבי האריזה / مطبوع على العבוة (${prodDate.toLocaleDateString("he-IL")})` : prodDate.toLocaleDateString("he-IL")}</strong>`,
        );

        if (isDateOmitedWithImprintText) {
          if (hasBestBefore) {
            dateLines.push(
              `עדיף להשתמש לפני: <strong>התאריך מוטבע על גבי האריזה / مطبوع על העבוة (${addDays(prodDate, bestBeforeDays)})</strong>`,
            );
          } else if (hasUseBy) {
            dateLines.push(
              `לשימוש עד: <strong>התאריך מוטבע על גבי האריזה / مطبوع על העבוة (${addDays(prodDate, useByDays)})</strong>`,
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
            const entityRole = entity.type || (entity as any).role;
            if (entityRole === "manufacturer") roleText = 'מיוצר ע"י:';
            if (entityRole === "importer") roleText = "יבואן:";
            if (entityRole === "distributor") roleText = 'משווק ע"י:';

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

      const kosherKeywordsDef = ["כשר", "חלבי", "פרווה", "בשרי", "רבנות", 'בד"צ', "חוג", "השגחת", "מהדרין"];
      const kosherDeclarations = (activeDeclarations || [])
        .map((id) => declarations?.find((d) => d.id === id)?.text || id)
        .filter((text) => kosherKeywordsDef.some((kw) => text.includes(kw)));

      const mergedCerts = [...(kosherCertifications || [])];
      kosherDeclarations.forEach((dec) => {
        if (!mergedCerts.includes(dec)) mergedCerts.push(dec);
      });

      const hasCerts = mergedCerts.length > 0;
      const hasType = !!kosherType;

      if (isPrintKosherEnabled && (hasCerts || hasType)) {
        let kosherDesc = typeTextHe
          ? `<span style="font-weight: 950; font-size: ${Math.max(8, Math.round(9.5 * compScale))}pt; background-color: #ffffff; padding: 1px 6px; border: 1px solid #cbd5e1; border-radius: 4px; display: inline-block; margin-bottom: ${1 * compScale}mm;">${typeTextHe}</span>`
          : "";
        if (hasCerts) {
          kosherDesc += `<div style="font-size: ${Math.max(7.5, Math.round(9 * compScale))}pt; color: #334155; font-style: italic;">בהשגחת: ${mergedCerts.join(", ")}</div>`;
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
        activeDeclarations &&
        activeDeclarations.length > 0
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

        activeDeclarations.forEach((id) => {
          const decl = declarations?.find((d) => d.id === id);
          let text = decl?.text || id;

          const CHOKING_HAZARD_HE = "אזהרה: סכנת חנק לילדים מתחת לגיל 5";
          const CHOKING_HAZARD_AR =
            "تحذير: خطر الاختناق للأطفال دون سن 5 سنوات";

          if (text === CHOKING_HAZARD_HE || (text.includes("סכנת חנק") && !text.includes("خطر الاختناق"))) {
            text = `${CHOKING_HAZARD_HE} / ${CHOKING_HAZARD_AR}`;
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
            <div style="border: 2px solid #e1251b; padding: ${1.5 * compScale}mm; margin-bottom: ${2 * compScale}mm; text-align: center; font-weight: 900; font-size: ${Math.max(7.5, Math.round(9 * compScale))}pt; background-color: #ffffff; color: #e1251b; border-radius: 4px; line-height: 1.3;">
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
            <strong>הוראות שימוש:</strong> ${escapeHtml(recipeDescription)}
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
                ${showCommercialNameOnLabel && recipeName ? `<h1 class="pdf-product-title">${escapeHtml(recipeName)}</h1>` : ""}
                ${showFoodNameOnLabel && foodName ? `
                  <div class="pdf-food-title" style="font-size: ${showCommercialNameOnLabel && recipeName ? '12pt' : '18pt'}; font-weight: bold; color: ${showCommercialNameOnLabel && recipeName ? '#374151' : '#000000'}; margin-top: ${showCommercialNameOnLabel && recipeName ? '2px' : '0'}; margin-bottom: 5px;">
                    ${escapeHtml(foodName)}
                  </div>
                ` : ""}
                ${isArabicEnabled && arabicName ? `<h2 class="pdf-product-title-ar">${escapeHtml(arabicName)}</h2>` : ""}
                <div class="pdf-net-weight">
                  ${escapeHtml(isArabicEnabled
                    ? getNetWeightDisplayDetails().textBiMohtawa
                    : getNetWeightDisplayDetails().textHe)}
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
                    <th class="pdf-col-component" style="border-bottom: 3px solid #000000; padding: ${Math.max(3.5, Math.round(6 * compScale))}px ${Math.max(4.5, Math.round(8 * compScale))}px; font-size: ${Math.max(8, Math.round(9.5 * compScale))}pt; font-weight: 900; text-align: right; background-color: #ffffff; line-height: 1.3;">
                      <div>${activeStandard === '1169' ? 'מידע תזונתי' : 'סימון תזונתי'}</div>
                      ${isArabicEnabled ? `<div style="font-size: ${Math.max(7, Math.round(8 * compScale))}pt; color: #475569; font-weight: normal; font-family: 'Assistant', sans-serif; margin-top: 1px;">${activeStandard === '1169' ? 'المعلومات الغذائية' : 'بطاقة المعلومات الغذائية'}</div>` : ""}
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
                ${activeStandard === '1169' ? 'תווית מזון תקנית בהתאמה לתקן אירופי 1169 / רפורמת היבוא' : 'תווית מזון תקנית בהתאמה לת"י 1145 וחוקי משרד הבריאות'}
                ${isArabicEnabled ? `<span class="ar-subtext" style="font-size: ${Math.max(6.5, Math.round(8 * compScale))}pt; color: #64748b; display: block; margin-top: 1mm; font-weight: normal;">${activeStandard === '1169' ? 'ملصق غذائي متوافق مع اللائحة الأوروبية 1169' : 'ملصق غذائي متوافق مع لوائح وزارة الصحة'}</span>` : ""}
              </div>
              ${effectivePrintFontStandards ? `
              <div style="margin-top: ${4 * compScale}mm; border: 2px solid #000000; border-radius: 16px; padding: ${3.5 * compScale}mm ${4.5 * compScale}mm; background-color: #ffffff; text-align: right; direction: rtl; width: 100%; box-sizing: border-box;">
                <div style="font-weight: 900; font-size: ${Math.max(8.5, Math.round(10 * compScale))}pt; color: #0f172a; border-bottom: 1.5px solid #e2e8f0; padding-bottom: 1.5mm; margin-bottom: 2mm;">תקני גודל גופן מזערי וגודל תווית:</div>
                <table style="width: 100%; border-collapse: collapse; font-size: ${Math.max(7.5, Math.round(8.5 * compScale))}pt; font-weight: 700; color: #0f172a;">
                  <tr>
                    <td style="padding: 1mm 1.5mm; border: 1px solid #e2e8f0; background-color: #f8fafc;">משקל אריזה: ${getNetWeightDisplayDetails().value} ${getNetWeightDisplayDetails().unitHe} (${statutoryFontSizes.category})</td>
                    <td style="padding: 1mm 1.5mm; border: 1px solid #e2e8f0; background-color: #f8fafc;">שם המוצר והתכולה: ${statutoryFontSizes.name_content}</td>
                    <td style="padding: 1mm 1.5mm; border: 1px solid #e2e8f0; background-color: #f8fafc;">יצרן / משווק / יבואן: ${statutoryFontSizes.manufacturer}</td>
                  </tr>
                  <tr>
                    <td style="padding: 1mm 1.5mm; border: 1px solid #e2e8f0; background-color: #f8fafc;">תאריך ייצור ותפוגה: ${statutoryFontSizes.date}</td>
                    <td style="padding: 1mm 1.5mm; border: 1px solid #e2e8f0; background-color: #f8fafc;">רכיבים, אלרגניים וכתובת: ${statutoryFontSizes.ingredients_address}</td>
                    <td style="padding: 1mm 1.5mm; border: 1px solid #e2e8f0; background-color: #f8fafc;">גודל תווית מומלץ: ${statutoryFontSizes.labelAreaRecommendation}</td>
                  </tr>
                </table>
              </div>
              ` : ""}
              ${effectiveLabelNotes.trim() ? `
              <div style="margin-top: ${4.5 * compScale}mm; border: 2px solid #000000; border-radius: 24px; padding: ${4 * compScale}mm ${5 * compScale}mm; background-color: #ffffff; text-align: right; direction: rtl; width: 100%; box-sizing: border-box;">
                <div style="font-weight: 900; font-size: ${Math.max(9, Math.round(11 * compScale))}pt; color: #0f172a; border-bottom: 1.5px solid #e2e8f0; padding-bottom: 1.5mm; margin-bottom: 2mm;">הערות:</div>
                <div style="font-weight: 700; font-size: ${Math.max(8.5, Math.round(10 * compScale))}pt; color: #0f172a; white-space: pre-wrap; word-break: break-word; line-height: 1.5;">${effectiveLabelNotes.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</div>
              </div>
              ` : ""}
            </div>
          </div>
        </div>
      `;

      const renderWrapper = document.createElement("div");
      renderWrapper.innerHTML = printableHtml;
      container.appendChild(renderWrapper);

      document.body.appendChild(container);

      const html2canvas = (await import("html2canvas")).default;
      const jspdfModule = await import("jspdf");
      const jsPDF = jspdfModule.jsPDF || jspdfModule.default;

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
          cleanClonedDocumentStyles(clonedDoc);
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
      alert("שגיאה ביצוא ה-PDF הרגולטורי. אנא נסה שנית.");
    } finally {
      setIsSaving(false);
    }
  };

   const getPrintDataJson = () => {
    const rawLabelIngredients = ingredients.filter(
      (ing) => ing.showOnLabel !== false,
    );
    const labelIngredients = mergeIngredientsByOriginalName(rawLabelIngredients);
    const processedGroups: {
      id: string;
      text: string;
      isAllergen: boolean;
      weight: number;
      isAdditiveGroup: boolean;
      role?: string;
      isServingScenario?: boolean;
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
        const namesToCheck = ing.originalNamesList && ing.originalNamesList.length > 0
          ? ing.originalNamesList
          : [ing.nameHe];
        const isAllergen = Object.values(allergenUsage).some((usage: any) => {
          if (!usage || !usage.contains) return false;
          return namesToCheck.some(name => {
            if (typeof usage.contains.has === "function") {
              return usage.contains.has(name) || usage.contains.has(ing.foodId || "");
            }
            if (typeof usage.contains.includes === "function") {
              return usage.contains.includes(name) || usage.contains.includes(ing.foodId || "");
            }
            return false;
          });
        });
        const needsQid =
          ing.showQidOnLabel !== undefined
            ? ing.showQidOnLabel
            : isIngredientInProductName
              ? namesToCheck.some(name => isIngredientInProductName(name, undefined, ing.originalName))
              : false;
        const qidPct = Math.round((ing.weight / (totalWeight || 1)) * 100);
        const qidValue = needsQid ? ` (${qidPct}%)` : "";

        const cleanName = getCleanLabelIngredientName(ing, foods);

        let subText = "";
        if (!ing.labelDisplayDescription && ing.subIngredients && ing.subIngredients.length > 0) {
          subText = ` (${formatSubIngredientsPlain(ing.subIngredients, allergenUsage, isIngredientInProductName, containsAllergens, ing.nameHe)})`;
        }

        const displayLabelText = ing.labelDisplayDescription && ing.labelDisplayDescription.trim()
          ? `${cleanName}${ing.showQidOnLabel === true && !cleanName.includes(`${qidPct}%`) ? qidValue : ""}`
          : `${cleanName}${qidValue}${subText}`;

        processedGroups.push({
          id: ing.instanceId,
          text: displayLabelText,
          isAllergen,
          weight: ing.weight,
          isAdditiveGroup: false,
          isServingScenario: !!ing.isServingScenario,
        });
      }
    });

    Object.entries(additiveGroups).forEach(([role, group], idx) => {
      const names = group
        .map((ing) => formatAdditiveName(ing.nameHe, ing.eNumber).trim())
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
        isServingScenario: group.some((ing) => ing.isServingScenario),
      });
    });

    // Separate standard items and sort by weight. Serving scenario items are completely excluded per user request.
    const standardItems = processedGroups
      .filter((item) => !item.isServingScenario)
      .sort((a, b) => b.weight - a.weight);

    const displayItemsForJson = [...standardItems];

    const cleanContains = resolveLabelAllergenIds(
      containsAllergens,
      recipeName || "",
    );
    const cleanMayContain = resolveLabelAllergenIds(
      mayContainAllergens,
      recipeName || "",
    ).filter((id) => !cleanContains.includes(id));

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

    const filteredDeclarations = activeDeclarations.map((id) => {
      const decl = declarations?.find((d) => d.id === id);
      let text = decl?.text || id;
      if (text === "אזהרה: סכנת חנק לילדים מתחת לגיל 5" || (text.includes("סכנת חנק") && !text.includes("خطر الاختناق"))) {
        text = `אזהרה: סכנת חנק לילדים מתחת לגיל 5 / تحذير: خطر الاختناق للأطفال دون سن 5 سنوات`;
      }
      return text;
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
        isPrintFontStandardsEnabled: effectivePrintFontStandards,
      },
      nutritionLabelValues: allDisplayItems.map((req) => {
        const itemHe = req.item_he;
        const unitHe = translateUnit(req.unit);
        const values = displayServingSizes.map((colItem) => {
          const sz = typeof colItem === "number" ? 100 : colItem.size;
          const lbl = typeof colItem === "number" ? (isLiquid ? 'ל-100 מ"ל' : "ל-100 גרם") : colItem.label;
          return {
            servingLabel: lbl,
            servingSize: sz,
            value: getLabelValue(req as LabelRequirement, sz, colItem.id) || "0",
          };
        });
        const nutrient = ALL_NUTRIENTS.find((n) => n.labelHe === itemHe);
        let itemAr = nutrient?.labelAr || "";
        const arUnit = formatNutrientArabicUnit(itemHe, nutrient?.unitAr, unitHe);
        if (itemAr && arUnit) {
          itemAr = `${itemAr} ${arUnit}`;
        }
        return {
          itemHe,
          itemAr,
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
          isServingScenario: !!item.isServingScenario,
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
        entities: entities.map((e) => {
          const r = e.type || (e as any).role;
          return {
            roleHe:
              r === "manufacturer"
                ? 'מיוצר ע"י'
                : r === "importer"
                  ? "יבואן"
                  : r === "distributor"
                    ? 'משווק ע"י'
                    : "עסק",
            name: e.nameHe || e.name,
            address: e.addressHe || e.address,
          };
        }),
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
      // Normal browser viewing size matching the official 7.5 px/mm vector standard
      return baseMm * userScale * 1 * 7.5;
    };

    let stampsListHtml = [];
    if (printData.printConfiguration.isPrintFopEnabled) {
      if (showSugar) {
        const size = getHtmlStampScale(fopSugarScale);
        const scaledSvg = sugarSvgContent
          .replace(
            /width="[^"]*"|width='[^']*'/g,
            `width="${size}"`,
          )
          .replace(
            /height="[^"]*"|height='[^']*'/g,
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
            /width="[^"]*"|width='[^']*'/g,
            `width="${size}"`,
          )
          .replace(
            /height="[^"]*"|height='[^']*'/g,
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
              /width="[^"]*"|width='[^']*'/g,
              `width="${size}"`,
            )
            .replace(
              /height="[^"]*"|height='[^']*'/g,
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

    const standardItems = printData.ingredientsAndAllergens.labelIngredients.filter((item: any) => !item.isServingScenario);

    const isStandard1169 = activeStandard === '1169';
    const cleanContainsForHtml = resolveLabelAllergenIds(containsAllergens, recipeName);
    const allergenKeywordsForHtml = isStandard1169
      ? getAllergenKeywordsForContains(cleanContainsForHtml, allergens)
      : [];

    let ingredientsHtmlString = standardItems
      .map((item, idx) => {
        const cleanName = (item.displayName || "").trim();
        const separator = idx < standardItems.length - 1 ? ", " : ".";
        if (isStandard1169) {
          return `<span>${highlightAllergensInHtmlString(cleanName, allergenKeywordsForHtml)}${separator}</span>`;
        }
        return `<span>${cleanName}${separator}</span>`;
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
        <div class="ingredients-container" style="border: 1.5px solid #000; padding: 12px 16px; border-radius: 12px; margin-bottom: 16px; font-size: 10pt; line-height: 1.45; background-color: #ffffff; word-break: break-word;">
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
        <div class="preparation-instructions" style="border: 1.5px dashed #cbd5e1; padding: 12px 16px; border-radius: 12px; margin-bottom: 16px; font-size: 10pt; line-height: 1.5; text-align: right; color: #1e293b; background-color: #ffffff; word-break: break-all;">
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
          const labelAr = label.includes("100") ? "لكل ١００ غرام" : "";
          return `
          <th class="col-val" style="width: ${colWidthPct}%; border-bottom: 3px solid #000000; border-right: 1px solid #ddd; padding: 10px 12px; font-size: 10pt; font-weight: 950; text-align: center; background-color: #ffffff; line-height: 1.3;">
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
              const isBold = colItem.servingLabel.includes("100");
              return `<td class="col-val" style="border-bottom: 1px solid #ddd; border-right: 1px solid #ddd; padding: 8px 12px; font-size: 10pt; text-align: center; ${isBold ? "font-weight: bold; background-color: #ffffff;" : ""}">${colItem.value}</td>`;
            })
            .join("");

          return `
          <tr style="${row.isChild ? "background-color: #ffffff;" : "background-color: #ffffff;"}">
            <td style="border-bottom: 1px solid #ddd; padding: 8px 12px; font-size: 10pt; text-align: right; line-height: 1.35; ${colNameStyle}">
              <div style="display: block;">
                ${namePrefix}
                <span>${formatNutrientNameWithUnit(row.itemHe, row.unitHe)}</span>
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
              <th class="col-component" style="width: 44%; border-bottom: 3px solid #000000; padding: 10px 12px; font-size: 10pt; font-weight: 900; text-align: right; background-color: #ffffff; line-height: 1.3;">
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
        `תאריך ייצור: <strong>${printData.datesAndInstructions.isDateOmitedWithImprintText ? `מוטבע על גבי האריזה / مطبوع على العبوة (${new Date(printData.datesAndInstructions.productionDate).toLocaleDateString("he-IL")})` : new Date(printData.datesAndInstructions.productionDate).toLocaleDateString("he-IL")}</strong>`,
      );

      if (printData.datesAndInstructions.isDateOmitedWithImprintText) {
        if (printData.datesAndInstructions.bestBeforeDays) {
          dateLines.push(
            `עדיף להשתמש לפני: <strong>התאריך מוטבע על גבי האריזה / مطبوع על העבוة (${printData.datesAndInstructions.bestBeforeDateStr})</strong>`,
          );
        } else if (printData.datesAndInstructions.useByDays) {
          dateLines.push(
            `לשימוש עד: <strong>התאריך מוטבע על גבי האריזה / مطبوع על העבוة (${printData.datesAndInstructions.useByDateStr})</strong>`,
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

    const kosherKeywordsDef = ["כשר", "חלבי", "פרווה", "בשרי", "רבנות", 'בד"צ', "חוג", "השגחת", "מהדרין"];
    const kosherDeclarations = (printData.declarationsHe || [])
      .filter((text) => kosherKeywordsDef.some((kw) => text.includes(kw)));

    let kosherHtml = "";
    const hasCerts = printData.kosherAndBusiness.kosherCertifications.length > 0;
    const hasType = !!printData.kosherAndBusiness.kosherTypeLabelHe;
    const hasKosherDecls = kosherDeclarations.length > 0;

    if (
      printData.printConfiguration.isPrintKosherEnabled &&
      (hasCerts || hasType || hasKosherDecls)
    ) {
      let kosherDesc = printData.kosherAndBusiness.kosherTypeLabelHe
        ? `<span style="font-weight: 950; font-size: 10pt; background-color: #ffffff; padding: 2px 8px; border: 1px solid #cbd5e1; border-radius: 4px; display: inline-block; margin-bottom: 4px;">${printData.kosherAndBusiness.kosherTypeLabelHe}</span>`
        : "";
      
      const allCerts = [...printData.kosherAndBusiness.kosherCertifications];
      kosherDeclarations.forEach((dec) => {
        if (!allCerts.includes(dec)) {
          allCerts.push(dec);
        }
      });

      if (allCerts.length > 0) {
        kosherDesc += `<div style="font-size: 9.5pt; color: #334155; font-style: italic;">בהשגחת: ${allCerts.join(", ")}</div>`;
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
          <div style="border: 2px solid #e1251b; padding: 1.5mm; margin-bottom: 2mm; text-align: center; font-weight: 900; font-size: 9pt; background-color: #ffffff; color: #e1251b; border-radius: 4px; line-height: 1.3;">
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
      padding: 3px;
      box-shadow: 0 0 0 1.5px white, 0 1px 3px rgba(0,0,0,0.1);
      transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.3s ease;
    }
    .stamp-container-item:hover {
      transform: scale(1.1);
      box-shadow: 0 0 0 2px white, 0 10px 25px -5px rgba(0, 0, 0, 0.15), 0 8px 10px -6px rgba(0, 0, 0, 0.15);
    }
    
    .stamp-item-hover-wrap {
      display: inline-block;
      vertical-align: middle;
      border-radius: 50%;
      background: white;
      padding: 3px;
      box-shadow: 0 0 0 1.5px white, 0 1px 3px rgba(0,0,0,0.1);
      transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.3s ease;
    }
    .stamp-item-hover-wrap:hover {
      transform: scale(1.1);
      box-shadow: 0 0 0 2px white, 0 10px 25px -5px rgba(0, 0, 0, 0.15), 0 8px 10px -6px rgba(0, 0, 0, 0.15);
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
      ${showCommercialNameOnLabel && recipeName ? `<h1 class="product-title">${recipeName}</h1>` : ""}
      ${showFoodNameOnLabel && foodName ? `
        <div class="food-title" style="font-size: ${showCommercialNameOnLabel && recipeName ? '14pt' : '20pt'}; font-weight: bold; color: ${showCommercialNameOnLabel && recipeName ? '#374151' : '#000000'}; margin-top: ${showCommercialNameOnLabel && recipeName ? '2px' : '0'}; margin-bottom: 6px;">
          ${foodName}
        </div>
      ` : ""}
      ${isArabicEnabled && arabicName ? `<h2 class="product-title-ar">${arabicName}</h2>` : ""}
      <div class="net-weight">
        ${isArabicEnabled
          ? getNetWeightDisplayDetails().textBiMohtawa
          : getNetWeightDisplayDetails().textHe}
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
      kcal: 'קק"ל',
      g: "גרם",
      mg: 'מ"ג',
      mcg: 'מק"ג',
      teaspoons: "כפיות",
      various: "",
      'קק"ל': 'קק"ל',
      קלוריות: 'קק"ל',
      מיליגרם: 'מ"ג',
      מיקרוגרם: 'מק"ג',
      גרם: "גרם",
    };
    if (unit && (unit.includes('קילוג\'אול') || unit.includes('קק"ל') || unit.toLowerCase() === 'kcal' || unit === 'קלוריות' || unit.toLowerCase().includes('kj'))) {
      return 'קק"ל';
    }
    return unitMap[unit] || unit;
  };

  if (onlyAuditReport) {
    return (
      <div
        className="flex flex-col gap-4 w-full max-w-full transition-all duration-500 mx-auto"
        dir="rtl"
      >
        {/* Audit Report */}
        {ingredients && ingredients.length > 0 && (
          <div className="w-full text-right" dir="rtl">
            <AuditReport 
              recipeName={recipeName}
              netWeight={effectivePackageNetWeight !== undefined ? effectivePackageNetWeight : netWeight}
              totalWeight={totalWeight}
              selectedIngredients={ingredients}
              containsAllergens={containsAllergens}
              mayContainAllergens={mayContainAllergens}
              allergens={allergens}
              allergenUsage={allergenUsage}
              isLiquid={isLiquid}
              nutrientsSummary={nutrientsSummary}
              getLabelValue={getLabelValue}
            />
          </div>
        )}

        {/* Label Explanation Panel */}
        <div className="w-full max-w-2xl mx-auto">
          <motion.div
            layoutId="regulation-guide-container"
            className="w-full bg-white rounded-[2rem] border border-stone-200 text-right shadow-sm overflow-hidden h-fit cursor-pointer group hover:border-emerald-200 transition-all"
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

        {/* Zoomed Guide Modal */}
        {isGuideZoomed && (
          <div 
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm" 
            dir="rtl"
            onClick={() => setIsGuideZoomed(false)}
          >
            <motion.div 
              layoutId="regulation-guide-container"
              className="bg-white rounded-3xl p-6 max-w-2xl w-full shadow-2xl border border-stone-200 overflow-y-auto max-h-[85vh]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b pb-4 mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
                    <Maximize2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-base font-black text-stone-900">מדריך חוקי סימון תזונתי</h4>
                    <p className="text-xs text-stone-400 font-bold">תקנות שירות המזון והבריאות</p>
                  </div>
                </div>
                <button 
                  onClick={() => setIsGuideZoomed(false)}
                  className="p-2 hover:bg-stone-100 rounded-xl transition-colors text-stone-400 hover:text-stone-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-6 text-xs text-stone-600 leading-relaxed">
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
          </div>
        )}

        {/* Step Completion Badge */}
        <div className="p-4 bg-emerald-50/20 border border-emerald-100 rounded-2xl flex items-center justify-between">
          <div className="flex items-center gap-2 text-emerald-800 text-xs font-black">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>דוח אנליזה ובקרת תאימות רגולטורית הופק בהצלחה</span>
          </div>
          <span className="text-[11px] font-bold text-emerald-600 bg-emerald-100 px-3 py-1 rounded-full">
            שלב 11 הושלם
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex flex-col gap-3 sm:gap-4 w-full max-w-full transition-all duration-500 mx-auto px-1 sm:px-2"
      dir="rtl"
    >
      <AnimatePresence></AnimatePresence>

      {/* Hidden Print Content */}
      <div className="hidden">
        <div ref={printRef} style={{ direction: "rtl", width: "100%" }}>
          <div
            className="pdf-header"
            style={{ textAlign: "center", marginBottom: "20px" }}
          >
            {showCommercialNameOnLabel && recipeName && (
              <h1
                style={{
                  fontSize: "24pt",
                  fontWeight: "black",
                  margin: "0 0 6px 0",
                }}
              >
                {recipeName}
              </h1>
            )}
            {showFoodNameOnLabel && foodName && (
              <div
                style={{
                  fontSize: showCommercialNameOnLabel && recipeName ? "15pt" : "24pt",
                  fontWeight: "bold",
                  color: showCommercialNameOnLabel && recipeName ? "#374151" : "#000000",
                  margin: "0 0 10px 0",
                }}
              >
                {foodName}
              </div>
            )}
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
              {isArabicEnabled
                ? getNetWeightDisplayDetails().textBi
                : getNetWeightDisplayDetails().textHe}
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
                        className={`${req.is_child ? "pdf-row-child" : "pdf-row-item"}`}
                        style={{ fontWeight: "normal" }}
                      >
                        <td key="pdf-cell-name" className="pdf-td" style={{ fontWeight: "normal" }}>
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
                                            color: "#000",
                                          }}
                                        >
                                          {prefix}
                                        </span>
                                        {isArabicEnabled && (
                                          <span
                                            style={{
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
                                  fontWeight: "normal",
                                }}
                              >
                                {formatNutrientNameWithUnit(req.item_he, unitHe)}
                              </span>
                            </div>
                            {isArabicEnabled && labelAr && (
                              <span className="ar-text">
                                {labelAr}
                                {formatNutrientArabicUnit(req.item_he, nutrient?.unitAr, unitHe)
                                  ? ` ${formatNutrientArabicUnit(req.item_he, nutrient?.unitAr, unitHe)}`
                                  : ""}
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
                                {getLabelValue(req as LabelRequirement, size, item.id) ||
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
        className="bg-white rounded-[1.5rem] border border-stone-200 shadow-md p-2.5 sm:p-3.5 mt-1"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-stone-200/80 mb-3">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-emerald-600" />
            <h3 className="text-base md:text-lg font-bold font-rubik text-stone-900">
              בניית תווית
            </h3>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            {renderStandardSelector()}
            <label className="flex items-center gap-2.5 bg-stone-50 hover:bg-stone-100 border border-stone-200 px-4 py-2 rounded-full cursor-pointer transition-colors shadow-sm">
              <input
                type="checkbox"
                checked={isArabicEnabled}
                onChange={(e) => {
                  setIsArabicEnabled(e.target.checked);
                  onArabicEnabledChange?.(e.target.checked);
                }}
                className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
              />
              <span className="text-xs font-black text-stone-700">
                תרגום לערבית
              </span>
            </label>
          </div>
        </div>

        {/* Net Weight in Final Package Control Box */}
        <div className="mb-4 bg-gradient-to-r from-emerald-50/70 via-stone-50 to-emerald-50/40 border border-emerald-200/80 rounded-2xl p-3 sm:p-4 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm shrink-0">
                <Scale className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-sm font-black text-stone-900">
                    תכולה נטו באריזה הסופית
                  </h4>
                  {effectivePackageNetWeight > 0 && (
                    <span className="text-[10px] bg-emerald-100 text-emerald-800 font-black px-2 py-0.5 rounded-full">
                      מותאם אישית לתווית
                    </span>
                  )}
                </div>
                <p className="text-xs text-stone-500 font-medium mt-0.5">
                  ערך זה מוצג תחת &quot;תכולה נטו&quot; בתווית המוצר הסופית ונשמר עם נתוני התווית.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-end sm:self-center shrink-0">
              <div className="flex items-center gap-1.5 bg-white border border-stone-300 rounded-xl px-2.5 py-1.5 shadow-inner">
                <span className="text-xs font-bold text-stone-500">ערך:</span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  dir="ltr"
                  value={toolbarNetInput}
                  onChange={(e) => {
                    setToolbarNetInput(e.target.value);
                    const val = e.target.value.trim();
                    if (val === '') {
                      onPackageNetWeightChange?.(0, currentNetUnit);
                    } else {
                      const parsed = parseFloat(val);
                      if (!isNaN(parsed) && parsed >= 0) {
                        let storedVal = 0;
                        if (isLiquid) {
                          const d = recipeDensity && recipeDensity > 0 ? recipeDensity : 1;
                          const ml = currentNetUnit === 'l' ? parsed * 1000 : parsed;
                          storedVal = ml * d;
                        } else {
                          storedVal = currentNetUnit === 'kg' ? parsed * 1000 : parsed;
                        }
                        onPackageNetWeightChange?.(Math.round(storedVal * 10) / 10, currentNetUnit);
                      }
                    }
                  }}
                  className="w-24 text-left font-black text-stone-900 text-sm focus:outline-none px-1"
                  placeholder="0"
                />
              </div>

              {/* Unit Toggle: kg/g for solid, ml/l for liquid */}
              <div className="flex items-center gap-1 bg-white border border-stone-300 p-1 rounded-xl shadow-xs">
                {!isLiquid ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleUnitToggle('g')}
                      className={`px-2.5 py-1 text-xs font-black rounded-lg transition-all ${
                        currentNetUnit === 'g'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-stone-600 hover:bg-stone-100'
                      }`}
                      title="יחידות בגרם (ג')"
                    >
                      גרם
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUnitToggle('kg')}
                      className={`px-2.5 py-1 text-xs font-black rounded-lg transition-all ${
                        currentNetUnit === 'kg'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-stone-600 hover:bg-stone-100'
                      }`}
                      title="יחידות בקילוגרם (ק&quot;ג)"
                    >
                      ק&quot;ג
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => handleUnitToggle('ml')}
                      className={`px-2.5 py-1 text-xs font-black rounded-lg transition-all ${
                        currentNetUnit === 'ml'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-stone-600 hover:bg-stone-100'
                      }`}
                      title="יחידות במיליליטר (מ&quot;ל)"
                    >
                      מ&quot;ל
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUnitToggle('l')}
                      className={`px-2.5 py-1 text-xs font-black rounded-lg transition-all ${
                        currentNetUnit === 'l'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-stone-600 hover:bg-stone-100'
                      }`}
                      title="יחידות בליטר"
                    >
                      ליטר
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* הגדרות תצוגת שמות בתווית */}
          <div className="col-span-1 md:col-span-2 space-y-3 bg-stone-50/70 p-4 sm:p-5 rounded-2xl border border-stone-200/80 shadow-xs">
            <div className="flex items-center justify-between border-b border-stone-200/80 pb-3">
              <div className="flex items-center gap-2">
                <Tag className="w-4 h-4 text-emerald-600" />
                <h5 className="text-xs font-black text-stone-800 tracking-wide">
                  הגדרות תצוגת שמות בתווית הסימון
                </h5>
              </div>
              <span className="text-[10px] font-bold text-stone-500 bg-white border border-stone-200 px-2 py-0.5 rounded-md">
                הגדרת שם מסחרי ושם מזון
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* מתג שם מתכון מסחרי */}
              <label className="flex items-start gap-3 p-3.5 rounded-xl border border-stone-200/70 bg-white hover:border-emerald-300 cursor-pointer transition-all shadow-xs group">
                <div className="relative mt-0.5">
                  <input
                    type="checkbox"
                    checked={showCommercialNameOnLabel}
                    onChange={(e) =>
                      setShowCommercialNameOnLabel?.(e.target.checked)
                    }
                    className="sr-only peer"
                  />
                  <div className="w-8 h-4.5 bg-stone-200 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-emerald-600 shadow-inner"></div>
                </div>
                <div className="flex-1 text-right">
                  <div className="text-xs font-black text-stone-800 flex items-center justify-between">
                    <span>הצג שם מתכון מסחרי בתווית</span>
                    <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                      תמיד ראשון בתווית
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-600 mt-1 font-bold truncate">
                    "{recipeName || 'ללא שם'}"
                  </p>
                  <p className="text-[10px] text-stone-400 mt-0.5">
                    אם סומן, יוצג תמיד ראשון בראש התווית בגופן מודגש.
                  </p>
                </div>
              </label>

              {/* מתג שם מזון על פי התקן */}
              <label className="flex items-start gap-3 p-3.5 rounded-xl border border-stone-200/70 bg-white hover:border-emerald-300 cursor-pointer transition-all shadow-xs group">
                <div className="relative mt-0.5">
                  <input
                    type="checkbox"
                    checked={showFoodNameOnLabel}
                    onChange={(e) =>
                      setShowFoodNameOnLabel?.(e.target.checked)
                    }
                    className="sr-only peer"
                  />
                  <div className="w-8 h-4.5 bg-stone-200 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-emerald-600 shadow-inner"></div>
                </div>
                <div className="flex-1 text-right">
                  <div className="text-xs font-black text-stone-800 flex items-center justify-between">
                    <span>הצג שם מזון (על פי התקן) בתווית</span>
                    <span className="text-[9px] font-bold text-stone-600 bg-stone-100 px-1.5 py-0.5 rounded">
                      שם חוקי
                    </span>
                  </div>
                  <p className="text-[11px] text-emerald-800 mt-1 font-bold truncate">
                    "{foodName || 'טרם הוזן שם מזון'}"
                  </p>
                  <p className="text-[10px] text-stone-400 mt-0.5">
                    יוצג ישירות מתחת לשם המתכון המסחרי (או ככותרת ראשית במידה והשם המסחרי כבוי).
                  </p>
                </div>
              </label>
            </div>
          </div>

          {/* Ingredients List Preview */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-stone-400" />
                <h5 className="text-[11px] font-black text-stone-600 uppercase tracking-widest">
                  הדפסת רשימת רכיבים
                </h5>
              </div>
              <div className="w-px h-3.5 bg-stone-200" />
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
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-stone-400" />
                  <h5 className="text-[11px] font-black text-stone-600 uppercase tracking-widest">
                    הדפסת הוראות שימוש
                  </h5>
                </div>
                <div className="w-px h-3.5 bg-stone-200" />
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
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-stone-400" />
                <h5 className="text-[11px] font-black text-stone-600 uppercase tracking-widest">
                  הדפסת מידע אלרגנים
                </h5>
              </div>
              <div className="w-px h-3.5 bg-stone-200" />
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
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-stone-400" />
                <h5 className="text-[11px] font-black text-stone-600 uppercase tracking-widest">
                  הדפסת הצהרות
                </h5>
              </div>
              <div className="w-px h-3.5 bg-stone-200" />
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
              className={`bg-stone-50/50 p-5 rounded-2xl border border-stone-100 shadow-sm transition-all ${!isPrintDeclarationsEnabled ? "opacity-40 grayscale pointer-events-none" : ""}`}
            >
              {selectedDeclarations.length > 0 ? (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 gap-1.5 max-h-60 overflow-y-auto pr-1">
                    {selectedDeclarations.map((id, idx) => {
                      const decl = declarations.find((d) => d.id === id);
                      const text = decl?.text || id;
                      return (
                        <div
                          key={`decl-sel-${id}-${idx}`}
                          className="flex items-start gap-2 text-xs text-stone-700 bg-white p-2.5 rounded-lg border border-stone-200 shadow-sm"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                          <span className="leading-tight text-right w-full font-medium">{text}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-stone-400 italic">לא נבחרו הצהרות במתכון זה</p>
              )}
            </div>
          </div>

          {/* Nutrition Table Print Toggle */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <LayoutGrid className="w-4 h-4 text-stone-400" />
                <h5 className="text-[11px] font-black text-stone-600 uppercase tracking-widest">
                  הדפסת טבלת ערכים
                </h5>
              </div>
              <div className="w-px h-3.5 bg-stone-200" />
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
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-stone-400" />
                <h5 className="text-[11px] font-black text-stone-600 uppercase tracking-widest">
                  הדפסת כשרות
                </h5>
              </div>
              <div className="w-px h-3.5 bg-stone-200" />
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
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-stone-400" />
                <h5 className="text-[11px] font-black text-stone-600 uppercase tracking-widest">
                  הדפסת פרטי עסק
                </h5>
              </div>
              <div className="w-px h-3.5 bg-stone-200" />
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
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-stone-400" />
                <h5 className="text-[11px] font-black text-stone-600 uppercase tracking-widest">
                  הדפסת סמלים אדומים וירוקים
                </h5>
              </div>
              <div className="w-px h-3.5 bg-stone-200" />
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

          {/* Font & Label Size Standards Print Toggle */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-stone-400" />
                <h5 className="text-[11px] font-black text-stone-600 uppercase tracking-widest">
                  תקני גודל גופן וגודל תווית ב-PDF
                </h5>
              </div>
              <div className="w-px h-3.5 bg-stone-200" />
              <label className="flex items-center gap-2 cursor-pointer group">
                <div className="relative">
                  <input
                    type="checkbox"
                    checked={effectivePrintFontStandards}
                    onChange={(e) => handleTogglePrintFontStandards(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-8 h-4.5 bg-stone-100 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-emerald-600 shadow-inner"></div>
                </div>
                <span className="text-[10px] font-black text-stone-400 uppercase tracking-tighter">
                  פעיל בייצוא PDF
                </span>
              </label>
            </div>
            <div
              className={`bg-stone-50/50 p-5 rounded-2xl border border-stone-100 shadow-sm transition-all min-h-[80px] flex items-center ${!effectivePrintFontStandards ? "opacity-40 grayscale" : ""}`}
            >
              <p className="text-[11px] font-bold text-stone-500 italic leading-relaxed">
                {effectivePrintFontStandards
                  ? "טבלת תקני גודל גופן מזערי וגודל תווית תצורף כחלק מהדוח בייצוא ה-PDF"
                  : "טבלת תקני גודל גופן מזערי וגודל תווית לא תצורף לדוח בייצוא ה-PDF"}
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
                    {renderSugarStamp(1.0)}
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
                      onClick={() => {
                        setFopSugarOverride(sysHighSugar ? false : null);
                        setFopSugarScale(1.0);
                      }}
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
                    {renderSatFatStamp(1.0)}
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
                      onClick={() => {
                        setFopSatFatOverride(sysHighSatFat ? false : null);
                        setFopSatFatScale(1.0);
                      }}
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
                    {renderSodiumStamp(1.0)}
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
                      onClick={() => {
                        setFopSodiumOverride(sysHighSodium ? false : null);
                        setFopSodiumScale(1.0);
                      }}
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
                    {renderGreenStamp(1.0)}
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
                      onClick={() => {
                        setFopGreenSelected(false);
                        setFopGreenScale(1.0);
                      }}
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
                  let shelfLifeDeclarations = activeDeclarations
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
                                handleDownloadExpandedHTMLPDF();
                              }}
                              className="text-emerald-600 hover:text-emerald-700 font-extrabold text-sm underline flex items-center gap-1.5 transition-all"
                            >
                              <Download className="w-4 h-4 text-emerald-600 animate-bounce" />
                              <span>
                                קישור ישיר להורדת קובץ ה-PDF המובנה (100%) 📥
                              </span>
                            </a>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Sizing controls bar for dynamic zoom */}
                    <div className="flex justify-center mb-6 no-print">
                      <div className="bg-stone-50 border border-stone-250 rounded-2xl px-5 py-3 shadow-md flex items-center justify-center gap-4 w-auto max-w-full flex-wrap">
                        {renderStandardSelector(true)}
                        <div className="h-5 w-px bg-stone-200 hidden sm:block" />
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

                        <div className="h-5 w-px bg-stone-200 hidden sm:block" />

                        <label
                          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-black cursor-pointer transition-all select-none ${
                            effectivePrintFontStandards
                              ? "bg-emerald-50 border-emerald-200 text-emerald-900 hover:bg-emerald-100"
                              : "bg-white border-stone-200 text-stone-600 hover:bg-stone-100"
                          }`}
                          onClick={(e) => e.stopPropagation()}
                          title="בחר האם לכלול את תקני גודל גופן מזערי וגודל תווית כחלק מהדוח בייצוא PDF"
                        >
                          <input
                            type="checkbox"
                            checked={effectivePrintFontStandards}
                            onChange={(e) => handleTogglePrintFontStandards(e.target.checked)}
                            className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                          />
                          <span>כלול תקני גודל גופן וגודל תווית ב-PDF</span>
                        </label>
                      </div>
                    </div>

                    {(() => {
                      const { markup, rawSvg, svgHeight } = renderInteractiveSvgLabel();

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
                                    <div className="space-y-1 mb-2">
                                      {showCommercialNameOnLabel && recipeName && (
                                        <h2
                                          className="font-black text-stone-900 leading-tight"
                                          style={{
                                            fontSize: `${36 * zoomLevel}px`,
                                          }}
                                        >
                                          {recipeName}
                                        </h2>
                                      )}
                                      {showFoodNameOnLabel && foodName && (
                                        <div
                                          className={`${showCommercialNameOnLabel && recipeName ? 'font-bold text-stone-700 mt-1' : 'font-black text-stone-900 leading-tight'}`}
                                          style={{
                                            fontSize: showCommercialNameOnLabel && recipeName ? `${22 * zoomLevel}px` : `${36 * zoomLevel}px`,
                                          }}
                                        >
                                          {foodName}
                                        </div>
                                      )}
                                      {isArabicEnabled && arabicName && (
                                        <span
                                          className="block text-stone-400 mt-1.5"
                                          dir="rtl"
                                          style={{
                                            fontSize: `${20 * zoomLevel}px`,
                                          }}
                                        >
                                          {arabicName}
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex justify-center w-full">
                                      {renderEditableNetWeightOnLabel()}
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
                                              <span>
                                                {activeStandard === '1169'
                                                  ? 'מידע תזונתי'
                                                  : 'סימון תזונתי'}
                                              </span>
                                              {isArabicEnabled && (
                                                <span
                                                  style={{
                                                    fontSize: `${10 * zoomLevel}px`,
                                                    color: "#666",
                                                  }}
                                                >
                                                  {activeStandard === '1169'
                                                    ? 'المعلومات الغذائية'
                                                    : 'بطاقة المعلومات الغذائية'}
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
                                          const labelAr = (activeStandard === '1169' && STANDARD_1169_ARABIC_LABELS[req.item_he])
                                            ? STANDARD_1169_ARABIC_LABELS[req.item_he]
                                            : nutrient?.labelAr;

                                          return (
                                            <tr
                                              key={`full-nutr-${req.item_he}-${req.unit}-${idx}`}
                                              className={`transition-colors`}
                                              style={{
                                                borderBottom: `${1 * zoomLevel}px solid rgba(0,0,0,0.1)`,
                                                fontWeight: "normal",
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
                                                  fontWeight: "normal",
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
                                                                className="font-bold text-stone-900"
                                                                style={{
                                                                  fontSize: `${14 * zoomLevel}px`,
                                                                }}
                                                              >
                                                                {prefix}
                                                              </span>
                                                              {isArabicEnabled && (
                                                                <span
                                                                  className="font-bold text-stone-500"
                                                                  style={{
                                                                    fontSize: `${14 * zoomLevel}px`,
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
                                                    <span className="label-he flex-1 font-normal">
                                                      {formatNutrientNameWithUnit(req.item_he, unitHe)}
                                                    </span>
                                                  </div>
                                                  {isArabicEnabled &&
                                                    labelAr && (
                                                      <span
                                                        className="label-ar text-stone-400 font-normal whitespace-nowrap"
                                                        dir="rtl"
                                                        style={{
                                                          fontSize: `${12 * zoomLevel}px`,
                                                        }}
                                                      >
                                                        {labelAr}
                                                        {formatNutrientArabicUnit(req.item_he, nutrient?.unitAr, unitHe)
                                                          ? ` ${formatNutrientArabicUnit(req.item_he, nutrient?.unitAr, unitHe)}`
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
                                                      onClick={() => {
                                                        const isScenario = !!(item as any).isServingScenario;
                                                        const isServingCol = !!(item as any).isServing;
                                                        const mappedId = getNutrientIdFromLabel(req.item_he as string);
                                                        onShowCalculationDetails?.(
                                                          mappedId,
                                                          req.item_he,
                                                          req.unit as string,
                                                          item.size,
                                                          isScenario || isServingCol ? 'serving' : 'base'
                                                        );
                                                      }}
                                                      className="text-center whitespace-normal break-words text-xs hover:bg-emerald-50/70 hover:text-emerald-700 cursor-pointer group/cell transition-colors"
                                                      style={{
                                                        padding: `${8 * zoomLevel}px ${12 * zoomLevel}px`,
                                                        borderLeft: `${1 * zoomLevel}px solid rgba(0,0,0,0.05)`,
                                                        minWidth: `${80 * zoomLevel}px`,
                                                        fontWeight:
                                                          item.size === 100 &&
                                                          item.isAutomatic
                                                            ? "900"
                                                            : "normal",
                                                      }}
                                                      dir="ltr"
                                                    >
                                                      <div className="flex flex-col items-center relative">
                                                        <span>
                                                          {(() => {
                                                            let val = getLabelValue(
                                                              req as LabelRequirement,
                                                              item.size,
                                                              item.id,
                                                            ) || "-";
                                                            if (activeStandard === '1169' && val !== "-") {
                                                              val = formatStandardNutrientValue('1169', req.item_he, val, isArabicEnabled) || val;
                                                            }
                                                            return val;
                                                          })()}
                                                        </span>
                                                        <span className="absolute -top-4 left-1/2 -translate-x-1/2 text-[8px] text-emerald-600 font-extrabold opacity-0 group-hover/cell:opacity-100 transition-opacity whitespace-nowrap bg-emerald-50 px-1 py-0.5 rounded no-print">
                                                          פירוט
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
                                    {renderKosherInfo(false, zoomLevel)}
                                    {renderManufacturerInfo(false, zoomLevel)}
                                    {renderShelfLifeLabelBlock(
                                      false,
                                      zoomLevel,
                                    )}
                                    {renderCategorizedDeclarations(
                                      false,
                                      zoomLevel,
                                    )}
                                    <div 
                                      className="pt-2 mt-2 border-t border-stone-200/60 text-center text-stone-400 font-medium select-none"
                                      style={{ fontSize: `${9.5 * zoomLevel}px` }}
                                    >
                                      <span>תווית מזון תקנית</span>
                                      {isArabicEnabled && (
                                        <span className="mr-1 text-stone-400" dir="rtl">
                                          / ملصق غذائي
                                        </span>
                                      )}
                                    </div>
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
                                            handleDownloadExpandedHTMLPDF();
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
                                  {/* Hidden SVG wrapper to ensure svgRef.current is always populated for vector PDF download even in HTML mode */}
                                  <div className="hidden border-0 p-0 m-0 w-0 h-0 overflow-hidden absolute pointer-events-none opacity-0 select-none -z-50">
                                    {rawSvg}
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

                    {/* Statutory Font Sizes & Label Sizing Frame - Placed Before Notes */}
                    {renderFontStandardsFrame(1)}

                    {effectiveLabelNotes.trim().length > 0 && (
                      <div
                        className="mt-6 bg-white p-6 sm:p-8 rounded-[2.5rem] border-2 border-black/80 shadow-md text-right flex flex-col items-stretch w-full"
                        dir="rtl"
                      >
                        <div className="font-black text-base sm:text-lg text-stone-900 border-b-2 border-stone-900/15 pb-2.5 mb-3">
                          הערות:
                        </div>
                        <div className="font-bold text-sm sm:text-base text-stone-900 whitespace-pre-wrap break-words leading-relaxed">
                          {effectiveLabelNotes.trim()}
                        </div>
                      </div>
                    )}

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
                            <li>אנרגיה (קלוריות)</li>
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
                  ${isInternalExpanded ? "" : "max-w-sm cursor-pointer hover:border-emerald-500 hover:shadow-2xl"}
                `}
            dir="rtl"
            style={{ 
              fontFamily: "Arial, sans-serif",
              maxWidth: isInternalExpanded 
                ? (viewMode === "svg" ? `${baseWidth * zoomLevel + 120}px` : `${780 * zoomLevel}px`) 
                : "384px",
            }}
            onClick={() => !isInternalExpanded && setIsInternalExpanded(true)}
          >
            {/* Header for Expand/Collapse Control */}
            <div className="flex items-center justify-between border-b-2 border-black pb-3 mb-5 gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center text-white">
                  <LayoutGrid className="w-4 h-4" />
                </div>
                <span className="text-xs font-black text-stone-400 uppercase tracking-widest">
                  {isInternalExpanded ? "תצוגה מורחבת" : "תצוגה מקוצרת"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {renderStandardSelector(true)}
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
            </div>

            {isInternalExpanded ? (
              /* Beautiful Zoomable & Vector-capable Expanded View */
              (() => {
                const { markup, rawSvg, svgHeight } = renderInteractiveSvgLabel();

                return (
                  <div className="space-y-6">
                    {/* Control Bar */}
                    <div className="bg-stone-50 border border-stone-200 rounded-3xl p-5 flex flex-col md:flex-row items-center justify-between gap-5 no-print shadow-sm">
                      {/* Sizing/Scale controls bar for dynamic zoom with plus and minus */}
                      <div className="flex items-center gap-4 flex-wrap">
                        <span className="text-xs font-bold text-stone-600 flex items-center gap-2">
                          <Maximize2 className="w-4 h-4 text-stone-400" />
                          קנה מידה תצוגה:
                        </span>
                        <div className="flex items-center gap-2 bg-white border border-stone-200 rounded-2xl p-1 shadow-sm">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setZoomLevel((prev) => Math.max(prev - 0.1, 0.4));
                            }}
                            className="flex items-center justify-center w-8 h-8 rounded-xl bg-stone-50 hover:bg-stone-100 text-stone-700 hover:text-stone-900 border border-stone-100 transition-all active:scale-90"
                            title="הקטן תווית"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>

                          <span className="text-stone-800 font-mono font-black text-sm min-w-[3rem] text-center select-none">
                            {Math.round(zoomLevel * 100)}%
                          </span>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setZoomLevel((prev) => Math.min(prev + 0.1, 1.8));
                            }}
                            className="flex items-center justify-center w-8 h-8 rounded-xl bg-stone-50 hover:bg-stone-100 text-stone-700 hover:text-stone-900 border border-stone-100 transition-all active:scale-90"
                            title="הגדל תווית"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => setZoomLevel(1)}
                          className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 hover:text-stone-850 rounded-xl text-xs font-bold transition-all active:scale-95 border border-stone-200/50"
                        >
                          איפוס (100%)
                        </button>

                      </div>

                      {/* Action Buttons: Export PDF and Return to Collapsed View */}
                      <div className="flex items-center gap-3 w-full md:w-auto justify-end flex-wrap">
                        <label
                          className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-2xl border text-xs font-black cursor-pointer transition-all select-none ${
                            effectivePrintFontStandards
                              ? "bg-emerald-50 border-emerald-200 text-emerald-900 hover:bg-emerald-100/80"
                              : "bg-white border-stone-200 text-stone-600 hover:bg-stone-100"
                          }`}
                          onClick={(e) => e.stopPropagation()}
                          title="בחר האם לכלול את תקני גודל גופן מזערי וגודל תווית כחלק מהדוח בייצוא PDF"
                        >
                          <input
                            type="checkbox"
                            checked={effectivePrintFontStandards}
                            onChange={(e) => handleTogglePrintFontStandards(e.target.checked)}
                            className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                          />
                          <span>כלול תקני גודל גופן וגודל תווית ב-PDF</span>
                        </label>

                        {isSaving ? (
                          <div className="flex items-center gap-2 text-stone-450 text-xs font-bold px-4 py-3 bg-stone-100 rounded-2xl border border-stone-200">
                            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                            <span>מייצר קובץ PDF...</span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={handleDownloadExpandedHTMLPDF}
                            className="flex items-center gap-2 px-5 py-3 bg-emerald-600 hover:bg-emerald-500 hover:shadow-lg hover:shadow-emerald-600/10 active:scale-95 text-white font-black text-xs sm:text-sm rounded-2xl transition-all font-sans cursor-pointer whitespace-nowrap"
                          >
                            <FileText className="w-4.5 h-4.5 text-emerald-100" />
                            <span>יצוא קובץ PDF 📏</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setIsInternalExpanded(false)}
                          className="flex items-center gap-2 px-5 py-3 bg-stone-900 hover:bg-stone-800 text-white hover:shadow-lg hover:shadow-stone-950/10 active:scale-95 font-sans font-black text-xs sm:text-sm rounded-2xl transition-all whitespace-nowrap"
                        >
                          <ChevronUp className="w-4.5 h-4.5 text-stone-300" />
                          <span>חזרה למקוצרת ↩</span>
                        </button>
                      </div>
                    </div>

                    {/* Content Section */}
                    <div
                      className="w-full mx-auto transition-all duration-300 flex justify-center items-start shrink-0"
                      style={{
                        maxWidth:
                          viewMode === "svg"
                            ? `${baseWidth * zoomLevel + 60}px`
                            : `${750 * zoomLevel}px`,
                        width: "100%",
                      }}
                    >
                      <div className="w-full">
                        {viewMode === "svg" ? (
                          <div className="flex flex-col items-center justify-center w-full no-print">
                            <div className="bg-stone-50 shadow-inner rounded-3xl p-6 border border-stone-200/60 flex items-center justify-center w-full overflow-auto max-w-full min-h-[450px]">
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
                            <div className="mt-4 flex flex-col sm:flex-row items-center gap-3 p-4 bg-purple-50 text-purple-950 border border-purple-150 rounded-2xl text-xs font-semibold w-full text-right max-w-2xl">
                              <div className="flex-1">
                                <span className="flex items-center gap-1.5 font-bold text-purple-900 mb-0.5">
                                  <Sparkles className="w-4 h-4 text-purple-600 animate-pulse" />
                                  מדבקת ה-SVG היא וקטורית לחלוטין וניתנת להגדלה/הקטנה בדיוק מושלם!
                                </span>
                                <span className="text-stone-500 font-normal">
                                  השתמשו בכפתור המגירה להורדת קובץ ה-SVG האיכותי לעריכה ב-Illustrator או Inkscape.
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={handleDownloadSVG}
                                className="px-4 py-2.5 bg-purple-600 hover:bg-purple-700 active:scale-95 text-white font-black rounded-xl transition-all shadow-md flex items-center gap-1.5 text-xs text-center shrink-0 self-center"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>הורד קובץ SVG 🎨</span>
                              </button>
                              <button
                                type="button"
                                onClick={handleDownloadVectorPDF}
                                className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-black rounded-xl transition-all shadow-md flex items-center gap-1.5 text-xs text-center shrink-0 self-center"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>יצוא PDF וקטורי (100%) 📏</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          /* HTML VIEW modeled exactly like portal dynamic zoom scaling */
                          <div
                            ref={htmlLabelRef}
                            className="flex flex-col items-stretch w-full gap-5"
                            style={{
                              backgroundColor: "#ffffff",
                              width: "100%",
                            }}
                          >
                          <div
                            className="bg-white p-6 sm:p-10 rounded-[2.5rem] border-2 border-black/80 shadow-md text-right flex flex-col items-stretch w-full"
                            style={{
                              backgroundColor: "#ffffff",
                              width: "100%",
                            }}
                          >
                            <div
                              className="text-center"
                              style={{
                                marginBottom: `${30 * zoomLevel}px`,
                              }}
                            >
                              <div className="space-y-1 mb-2">
                                {showCommercialNameOnLabel && recipeName && (
                                  <h2
                                    className="font-black text-stone-900 leading-tight"
                                    style={{
                                      fontSize: `${36 * zoomLevel}px`,
                                    }}
                                  >
                                    {recipeName}
                                  </h2>
                                )}
                                {showFoodNameOnLabel && foodName && (
                                  <div
                                    className={`${showCommercialNameOnLabel && recipeName ? 'font-bold text-stone-700 mt-1' : 'font-black text-stone-900 leading-tight'}`}
                                    style={{
                                      fontSize: showCommercialNameOnLabel && recipeName ? `${22 * zoomLevel}px` : `${36 * zoomLevel}px`,
                                    }}
                                  >
                                    {foodName}
                                  </div>
                                )}
                                {isArabicEnabled && arabicName && (
                                  <span
                                    className="block text-stone-400 mt-1.5"
                                    dir="rtl"
                                    style={{
                                      fontSize: `${20 * zoomLevel}px`,
                                    }}
                                  >
                                    {arabicName}
                                  </span>
                                )}
                              </div>
                              <div className="flex justify-center w-full">
                                {renderEditableNetWeightOnLabel()}
                              </div>
                              {!isPrintLabelEnabled && (
                                <p
                                  className="text-amber-500 font-bold mt-2"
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
                                        <span>
                                          {activeStandard === '1169'
                                            ? 'מידע תזונתי'
                                            : 'סימון תזונתי'}
                                        </span>
                                        {isArabicEnabled && (
                                          <span
                                            style={{
                                              fontSize: `${10 * zoomLevel}px`,
                                              color: "#666",
                                            }}
                                          >
                                            {activeStandard === '1169'
                                              ? 'المعلومات الغذائية'
                                              : 'بطاقة المعلومات الغذائية'}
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
                                            key={`serving-head-inline-${item.id || idx}-${idx}`}
                                            className={`text-center font-black group relative ${is100 ? "bg-emerald-50/50" : ""}`}
                                            style={{
                                              padding: `${12 * zoomLevel}px ${16 * zoomLevel}px`,
                                              borderLeft: `${1 * zoomLevel}px solid rgba(0,0,0,0.1)`,
                                              minWidth: `${100 * zoomLevel}px`,
                                            }}
                                          >
                                            <div className="flex flex-col items-center gap-1">
                                              <span className="whitespace-pre-line text-xs sm:text-sm">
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
                                    const labelAr = (activeStandard === '1169' && STANDARD_1169_ARABIC_LABELS[req.item_he])
                                      ? STANDARD_1169_ARABIC_LABELS[req.item_he]
                                      : nutrient?.labelAr;

                                    return (
                                      <tr
                                        key={`full-nutr-inline-${req.item_he}-${req.unit}-${idx}`}
                                        className="transition-colors hover:bg-stone-50/20"
                                        style={{
                                          borderBottom: `${1 * zoomLevel}px solid rgba(0,0,0,0.1)`,
                                          fontWeight: "normal",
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
                                            fontWeight: "normal",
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
                                                          className="font-bold text-stone-900"
                                                          style={{
                                                            fontSize: `${14 * zoomLevel}px`,
                                                          }}
                                                        >
                                                          {prefix}
                                                        </span>
                                                        {isArabicEnabled && (
                                                          <span
                                                            className="font-bold text-stone-500"
                                                            style={{
                                                              fontSize: `${14 * zoomLevel}px`,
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
                                              <span className="label-he flex-1 font-normal">
                                                {formatNutrientNameWithUnit(req.item_he, unitHe)}
                                              </span>
                                            </div>
                                            {isArabicEnabled &&
                                              labelAr && (
                                                <span
                                                  className="label-ar text-stone-400 font-normal whitespace-nowrap"
                                                  dir="rtl"
                                                  style={{
                                                    fontSize: `${12 * zoomLevel}px`,
                                                  }}
                                                >
                                                  {labelAr}
                                                  {formatNutrientArabicUnit(req.item_he, nutrient?.unitAr, unitHe)
                                                    ? ` ${formatNutrientArabicUnit(req.item_he, nutrient?.unitAr, unitHe)}`
                                                    : ""}
                                                </span>
                                              )}
                                          </div>
                                        </td>
                                        {displayServingSizes.map(
                                          (item, sIdx) => {
                                            return (
                                              <td
                                                key={`serving-val-inline-${item.id || sIdx}-${sIdx}`}
                                                onClick={() => {
                                                  const isScenario = !!(item as any).isServingScenario;
                                                  const isServingCol = !!(item as any).isServing;
                                                  const mappedId = getNutrientIdFromLabel(req.item_he as string);
                                                  onShowCalculationDetails?.(
                                                    mappedId,
                                                    req.item_he,
                                                    req.unit as string,
                                                    item.size,
                                                    isScenario || isServingCol ? 'serving' : 'base'
                                                  );
                                                }}
                                                className="text-center whitespace-nowrap hover:bg-emerald-50/70 hover:text-emerald-700 cursor-pointer group/cell transition-colors"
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
                                                <div className="flex flex-col items-center relative">
                                                  <span>
                                                    {(() => {
                                                      let val = getLabelValue(
                                                        req as LabelRequirement,
                                                        item.size,
                                                        item.id,
                                                      ) || "-";
                                                      if (activeStandard === '1169' && val !== "-") {
                                                        val = formatStandardNutrientValue('1169', req.item_he, val, isArabicEnabled) || val;
                                                      }
                                                      return val;
                                                    })()}
                                                  </span>
                                                  <span className="absolute -top-4 left-1/2 -translate-x-1/2 text-[8px] text-emerald-600 font-extrabold opacity-0 group-hover/cell:opacity-100 transition-opacity whitespace-nowrap bg-emerald-50 px-1 py-0.5 rounded no-print">
                                                    פירוט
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
                              {renderKosherInfo(false, zoomLevel)}
                              {renderManufacturerInfo(false, zoomLevel)}
                              {renderShelfLifeLabelBlock(
                                false,
                                zoomLevel,
                              )}
                              {renderCategorizedDeclarations(
                                false,
                                zoomLevel,
                              )}
                              <div 
                                className="pt-2 mt-2 border-t border-stone-200/60 text-center text-stone-400 font-medium select-none"
                                style={{ fontSize: `${9.5 * zoomLevel}px` }}
                              >
                                <span>תווית מזון תקנית</span>
                                {isArabicEnabled && (
                                  <span className="mr-1 text-stone-400" dir="rtl">
                                    / ملصق غذائي
                                  </span>
                                )}
                              </div>
                            </div>
                            {/* Hidden SVG wrapper to ensure svgRef.current is always populated for vector PDF download even in HTML mode */}
                            <div className="hidden border-0 p-0 m-0 w-0 h-0 overflow-hidden absolute pointer-events-none opacity-0 select-none -z-50">
                              {rawSvg}
                            </div>
                          </div>

                          {/* Statutory Font Sizes & Label Sizing Standards Frame (IS 1145 Table 1) - Included in PDF export */}
                          {renderFontStandardsFrame(zoomLevel)}

                          {/* User Notes Section below Label Preview - Included in PDF export when text exists */}
                          <div
                            data-export-hide={!effectiveLabelNotes.trim() ? "true" : undefined}
                            className={`bg-white p-6 sm:p-8 rounded-[2.5rem] border-2 border-black/80 shadow-md text-right flex flex-col items-stretch w-full transition-all ${
                              !effectiveLabelNotes.trim() ? "no-print export-hide-pdf" : ""
                            }`}
                            style={{
                              backgroundColor: "#ffffff",
                              width: "100%",
                            }}
                          >
                            <div className="flex items-center justify-between border-b-2 border-stone-900/15 pb-2.5 mb-3">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span
                                  className="font-black text-stone-900"
                                  style={{ fontSize: `${16 * zoomLevel}px` }}
                                >
                                  הערות:
                                </span>
                                <span className="no-print export-hide-pdf text-[11px] font-bold text-stone-400">
                                  (ישמר בקובץ יצוא PDF במידה וקיים טקסט)
                                </span>
                              </div>
                              {effectiveLabelNotes.trim().length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => handleUpdateLabelNotes("")}
                                  className="no-print export-hide-pdf text-xs font-bold text-stone-400 hover:text-red-600 px-2.5 py-1 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                                >
                                  נקה הערות
                                </button>
                              )}
                            </div>
                            <textarea
                              value={effectiveLabelNotes}
                              onChange={(e) => handleUpdateLabelNotes(e.target.value)}
                              placeholder="הוסף הערות מתחת לתצוגת התווית..."
                              rows={3}
                              className="no-print export-hide-pdf w-full bg-stone-50/70 hover:bg-stone-50 focus:bg-white border border-stone-200 focus:border-stone-900 rounded-2xl p-3.5 font-bold text-stone-900 placeholder:text-stone-400 outline-none transition-all resize-y leading-relaxed"
                              style={{ fontSize: `${14 * zoomLevel}px` }}
                              dir="rtl"
                            />
                            {effectiveLabelNotes.trim().length > 0 && (
                              <div
                                data-export-show="true"
                                className="export-show-pdf hidden font-bold text-stone-900 whitespace-pre-wrap break-words leading-relaxed text-right"
                                style={{ fontSize: `${14 * zoomLevel}px` }}
                                dir="rtl"
                              >
                                {effectiveLabelNotes.trim()}
                              </div>
                            )}
                          </div>
                          </div>
                        )}

                        {viewMode === "svg" && (
                          <div className="flex flex-col w-full gap-5">
                            {renderFontStandardsFrame(1)}
                            <div
                              className="bg-white p-6 sm:p-8 rounded-[2.5rem] border-2 border-black/80 shadow-md text-right flex flex-col items-stretch w-full transition-all"
                              style={{
                                backgroundColor: "#ffffff",
                                width: "100%",
                              }}
                            >
                            <div className="flex items-center justify-between border-b-2 border-stone-900/15 pb-2.5 mb-3">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-black text-base text-stone-900">
                                  הערות:
                                </span>
                                <span className="text-[11px] font-bold text-stone-400">
                                  (ישמר בקובץ יצוא PDF במידה וקיים טקסט)
                                </span>
                              </div>
                              {effectiveLabelNotes.trim().length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => handleUpdateLabelNotes("")}
                                  className="text-xs font-bold text-stone-400 hover:text-red-600 px-2.5 py-1 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                                >
                                  נקה הערות
                                </button>
                              )}
                            </div>
                            <textarea
                              value={effectiveLabelNotes}
                              onChange={(e) => handleUpdateLabelNotes(e.target.value)}
                              placeholder="הוסף הערות מתחת לתצוגת התווית..."
                              rows={3}
                              className="w-full bg-stone-50/70 hover:bg-stone-50 focus:bg-white border border-stone-200 focus:border-stone-900 rounded-2xl p-3.5 text-sm font-bold text-stone-900 placeholder:text-stone-400 outline-none transition-all resize-y leading-relaxed"
                              dir="rtl"
                            />
                          </div>
                        </div>
                        )}

                        {/* Export Action Bar removed per UX/UI feedback */}

                      </div>
                    </div>
                  </div>
                );
              })()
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

        {/* Vertical Stack: Audit Report followed by Label Explanation Panel (מדריך חוקי סימון תזונתי) */}
        {!hideAuditReport && (
        <div 
          id="audit-report-section" 
          className={`rounded-2xl border-2 transition-all duration-300 overflow-hidden bg-white mt-3 mb-3 no-print max-w-7xl mx-auto w-full ${
            activeStep === 'audit_report' 
              ? 'border-emerald-500 shadow-[0_10px_30px_rgba(16,185,129,0.08)] ring-2 ring-emerald-500/20' 
              : 'border-stone-200 shadow-xs'
          }`}
        >
          {/* Step Header */}
          <div 
            onClick={() => onFocusSection && onFocusSection('audit_report')}
            className={`py-1.5 px-4 border-b text-right flex items-center justify-between transition-all duration-300 cursor-pointer ${
              activeStep === 'audit_report' ? 'bg-gradient-to-r from-emerald-50/50 via-emerald-50/30 to-emerald-50/10 border-emerald-200' : 'bg-stone-50/80 hover:bg-stone-100 border-stone-100'
            }`}
          >
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <h3 className="text-sm font-black text-stone-800 text-right">דוח אנליזה ובקרת תאימות רגולטורית</h3>
            </div>

          </div>

          <div className="p-3 md:p-4 space-y-4 text-right flex flex-col gap-4 w-full" dir="rtl">
            {/* Audit Report */}
            {ingredients && ingredients.length > 0 && (
              <div className="w-full text-right" dir="rtl">
                <AuditReport 
                  recipeName={recipeName}
                  netWeight={effectivePackageNetWeight !== undefined ? effectivePackageNetWeight : netWeight}
                  totalWeight={totalWeight}
                  selectedIngredients={ingredients}
                  containsAllergens={containsAllergens}
                  mayContainAllergens={mayContainAllergens}
                  allergens={allergens}
                  allergenUsage={allergenUsage}
                  isLiquid={isLiquid}
                  nutrientsSummary={nutrientsSummary}
                  getLabelValue={getLabelValue}
                />
              </div>
            )}

            {/* Label Explanation Panel */}
            <div className="w-full max-w-2xl mx-auto">
            <motion.div
              layoutId="regulation-guide-container"
              className="w-full bg-white rounded-[2rem] border border-stone-200 text-right shadow-sm overflow-hidden h-fit cursor-pointer group hover:border-emerald-200 transition-all"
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

        {/* Step Footer */}
        <div className={`p-6 border-t flex flex-col sm:flex-row items-center justify-end gap-4 transition-all duration-500 ${
          activeStep === 'audit_report' ? 'bg-emerald-50/10 border-emerald-100' : 'bg-stone-50/40 border-stone-100'
        }`}>
          <div className="flex items-center gap-2">
            <span className="text-xs font-black text-emerald-600 bg-emerald-50 px-4 py-2 rounded-xl border border-emerald-100 shadow-sm animate-pulse">
              כל השלבים הושלמו בהצלחה! המתכון מוכן לשימוש
            </span>
          </div>
        </div>
      </div>
      )}

        {selectedIngredient &&
          createPortal(
            <div 
              className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm" 
              dir="rtl"
              onClick={() => setSelectedIngredient(null)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-white rounded-[2rem] border border-stone-200 shadow-2xl max-w-xl w-full overflow-hidden flex flex-col max-h-[85vh]"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Header */}
                <div className="bg-stone-50 border-b border-stone-100 px-6 py-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 bg-emerald-100 text-emerald-700 rounded-lg flex items-center justify-center">
                      <Database className="w-4 h-4" />
                    </div>
                    <h4 className="font-black text-stone-900 text-base">
                      {selectedIngredient.isAdditiveGroup
                        ? `קבוצת תוספי מזון - ${selectedIngredient.role}`
                        : `פרטי רכיב: ${selectedIngredient.originalIngredient?.nameHe || selectedIngredient.text}`}
                    </h4>
                  </div>
                  <button
                    onClick={() => setSelectedIngredient(null)}
                    className="text-stone-400 hover:text-stone-700 transition"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Content */}
                <div className="p-6 overflow-y-auto space-y-5 text-right text-sm">
                  {/* Weight stats */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-stone-50 p-3 rounded-xl border border-stone-100">
                      <p className="text-[10px] font-black text-stone-400 uppercase mb-0.5">משקל במתכון</p>
                      <p className="font-extrabold text-stone-800 text-base">
                        {selectedIngredient.weight >= 1000
                          ? `${(selectedIngredient.weight / 1000).toFixed(2)} ק"ג`
                          : `${selectedIngredient.weight.toFixed(1)} גרם`}
                      </p>
                    </div>
                    <div className="bg-stone-50 p-3 rounded-xl border border-stone-100">
                      <p className="text-[10px] font-black text-stone-400 uppercase mb-0.5">אחוז יחסי במתכון</p>
                      <p className="font-extrabold text-stone-800 text-base">
                        {((selectedIngredient.weight / (totalWeight || 1)) * 100).toFixed(1)}%
                      </p>
                    </div>
                  </div>

                  {/* Additives details if applicable */}
                  {!selectedIngredient.isAdditiveGroup && selectedIngredient.originalIngredient?.isAdditive && (
                    <div className="bg-amber-50/50 border border-amber-100 p-4 rounded-xl space-y-1">
                      <p className="text-xs font-black text-amber-800 uppercase tracking-wide">זיהוי תוסף מזון</p>
                      <p className="text-stone-700">
                        <strong>תפקיד טכנולוגי:</strong> {selectedIngredient.originalIngredient.technologicalRole || "תוסף מזון"}
                      </p>
                      {selectedIngredient.originalIngredient.eNumber && (
                        <p className="text-stone-700">
                          <strong>מספר E:</strong> {selectedIngredient.originalIngredient.eNumber}
                        </p>
                      )}
                    </div>
                  )}

                  {selectedIngredient.isAdditiveGroup && selectedIngredient.originalIngredients && (
                    <div className="bg-amber-50/30 border border-amber-100/50 p-4 rounded-xl space-y-2">
                      <p className="text-xs font-black text-amber-800 uppercase tracking-wide mb-1">תוספים בקבוצה זו</p>
                      <div className="space-y-1.5">
                        {selectedIngredient.originalIngredients.map((ing: any, idx: number) => (
                          <div key={`${ing.nameHe}-${idx}`} className="flex justify-between border-b border-amber-100/30 pb-1 text-xs">
                            <span className="font-semibold text-stone-800">{ing.nameHe}</span>
                            <span className="font-mono text-amber-800 font-bold bg-amber-50 border border-amber-200/50 px-1.5 py-0.5 rounded text-[10px]">
                              {ing.eNumber ? `E-${ing.eNumber.replace(/^[Ee]-?/, '')}` : ing.technologicalRole}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Sub-ingredients if applicable */}
                  {!selectedIngredient.isAdditiveGroup && selectedIngredient.originalIngredient?.subIngredients && selectedIngredient.originalIngredient.subIngredients.length > 0 && (
                    <div className="space-y-2">
                      <p className="font-extrabold text-stone-805">רכיבי משנה (פירוט):</p>
                      <div className="bg-stone-50 border border-stone-100 rounded-xl p-3.5 space-y-1.5 max-h-[140px] overflow-y-auto">
                        {selectedIngredient.originalIngredient.subIngredients.map((sub: any, idx: number) => {
                          const pctText = sub.percentage !== undefined ? ` (${sub.percentage}%)` : (sub.weightPer100g !== undefined ? ` (${sub.weightPer100g}%)` : "");
                          return (
                            <div key={`${sub.nameHe}-${idx}`} className="text-xs text-stone-600 border-b border-stone-100 last:border-0 pb-1 flex justify-between">
                              <span>{sub.nameHe}</span>
                              {pctText && <span className="font-mono text-[10px] font-bold text-stone-400">{pctText}</span>}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Nutrient breakdown table */}
                  {!selectedIngredient.isAdditiveGroup && selectedIngredient.originalIngredient?.nutrients && selectedIngredient.originalIngredient.nutrients.length > 0 && (
                    <div className="space-y-2">
                      <p className="font-extrabold text-stone-805">ערכים תזונתיים לרכיב זה (ל-100 גרם):</p>
                      <div className="border border-stone-150 rounded-xl overflow-hidden">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="bg-stone-50 text-stone-600 font-black border-b border-stone-150">
                              <th className="py-2 px-3 text-right">רכיב תזונתי</th>
                              <th className="py-2 px-3 text-left">כמות ל-100 גרם</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-stone-100">
                            {selectedIngredient.originalIngredient.nutrients
                              .filter((nut: any) => nut.value > 0)
                              .map((nut: any, idx: number) => {
                                const info = getNutrientInfoHe(nut.code);
                                return (
                                  <tr key={`${nut.code}-${idx}`} className="hover:bg-stone-50/50">
                                    <td className="py-1.5 px-3 font-medium text-stone-700">{info.name}</td>
                                    <td className="py-1.5 px-3 font-mono text-left font-bold text-stone-900" dir="ltr">
                                      {nut.value.toFixed(1)} {info.unit}
                                    </td>
                                  </tr>
                                );
                              })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer */}
                <div className="bg-stone-50 border-t border-stone-100 px-6 py-4 flex justify-end">
                  <button
                    onClick={() => setSelectedIngredient(null)}
                    className="bg-stone-900 text-white font-black px-5 py-2.5 rounded-xl hover:bg-stone-800 transition active:scale-95 text-xs shadow-sm"
                  >
                    סגור חלון
                  </button>
                </div>
              </motion.div>
            </div>,
            document.body,
          )}

        {selectedAllergenId &&
          createPortal(
            <div 
              className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm" 
              dir="rtl"
              onClick={() => {
                setSelectedAllergenId(null);
                setSelectedAllergenType(null);
              }}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-white rounded-[2rem] border border-stone-200 shadow-2xl max-w-lg w-full overflow-hidden flex flex-col"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Header */}
                {(() => {
                  const allergenObj = allergens.find((a) => String(a.id) === String(selectedAllergenId));
                  const nameHe = allergenObj?.name_he || "אלרגן לא מזוהה";
                  const nameEn = allergenObj?.name_en || "";
                  const euCode = allergenObj?.eu_ref_code || "";
                  const description = ALLERGEN_DESCRIPTIONS_HE[selectedAllergenId] || "מידע נוסף על אלרגן זה אינו זמין במערכת.";
                  const usage = allergenUsage?.[selectedAllergenId];
                  const matchedIngredients = Array.from(
                    selectedAllergenType === "contains" ? (usage?.contains || []) : (usage?.mayContain || [])
                  );

                  return (
                    <>
                      <div className="bg-stone-50 border-b border-stone-100 px-6 py-4 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 bg-red-50 text-red-600 rounded-lg flex items-center justify-center">
                            <ShieldAlert className="w-4 h-4" />
                          </div>
                          <div>
                            <h4 className="font-black text-stone-500 text-[10px] tracking-wide uppercase">
                              {selectedAllergenType === "contains" ? "מידע אלרגנים: מכיל" : "מידע אלרגנים: עלול להכיל"}
                            </h4>
                            <p className="font-black text-stone-900 text-base">{nameHe}</p>
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            setSelectedAllergenId(null);
                            setSelectedAllergenType(null);
                          }}
                          className="text-stone-400 hover:text-stone-700 transition"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>

                      {/* Content */}
                      <div className="p-6 space-y-5 text-right text-sm">
                        {/* Scientific & reference */}
                        <div className="flex divide-x divide-stone-150 divide-x-reverse text-xs text-stone-500 font-mono">
                          {nameEn && <span className="pl-3">{nameEn}</span>}
                          {euCode && <span className="pr-3 font-semibold text-emerald-700">{euCode}</span>}
                        </div>

                        {/* Educational description */}
                        <div className="bg-stone-50 border border-stone-100 p-4 rounded-xl leading-relaxed text-stone-600">
                          <p className="font-extrabold text-stone-850 mb-1">הסבר רגולטורי ובריאותי:</p>
                          {description}
                        </div>

                        {/* Identifying Cause */}
                        {matchedIngredients.length > 0 && (
                          <div className="space-y-2">
                            <p className="font-extrabold text-stone-850">הרכיבים במתכון שגרמו לסימון זה:</p>
                            <div className="flex flex-wrap gap-1.5">
                              {matchedIngredients.map((ingName: any, idx) => (
                                <span
                                  key={`${ingName}-${idx}`}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black text-red-700 bg-red-50 border border-red-100/50"
                                >
                                  <Database className="w-3.5 h-3.5 text-red-400" />
                                  {ingName}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Footer */}
                      <div className="bg-stone-50 border-t border-stone-100 px-6 py-4 flex justify-end">
                        <button
                          onClick={() => {
                            setSelectedAllergenId(null);
                            setSelectedAllergenType(null);
                          }}
                          className="bg-stone-900 text-white font-black px-5 py-2.5 rounded-xl hover:bg-stone-800 transition active:scale-95 text-xs shadow-sm"
                        >
                          הבנתי, סגור
                        </button>
                      </div>
                    </>
                  );
                })()}
              </motion.div>
            </div>,
            document.body,
          )}
      </div>
    </div>
  );
};

export default NutritionLabel;
