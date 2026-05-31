import React, { useState, useRef, useEffect } from 'react';
import { db } from '../firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { X, Info, ChevronDown, ChevronUp, FileText, Maximize2, Minimize2, LayoutGrid, ShieldAlert, Download, Layers, Sparkles, Loader2, Calendar, Clock, Printer, CheckCircle2, Building2, Plus, Minus, Eye, FileCode } from 'lucide-react';
import { ALL_NUTRIENTS } from '../constants/nutrients';
import { NUTRITION_LABELING_REQUIREMENTS, LabelRequirement } from '../constants/labelingRequirements';
import { RecipeIngredient, EntityDetail, CustomServing } from '../types';
import { PackagingAiService, ShelfLifeRecommendation } from '../services/ai/packaging-service';

interface PrinterPreset {
  id: string;
  name: string;
  width: string;
  height: string;
  dpi: number;
}

const PRINTER_PRESETS: PrinterPreset[] = [
  { id: 'zebra-large', name: 'Zebra / תקני (100x150mm)', width: '100mm', height: '150mm', dpi: 203 },
  { id: 'zebra-medium', name: 'Zebra / בינוני (50x100mm)', width: '50mm', height: '100mm', dpi: 203 },
  { id: 'brother-dk', name: 'Brother DK (29x90mm)', width: '29mm', height: '90mm', dpi: 300 },
  { id: 'dymo-large', name: 'Dymo Large (54x101mm)', width: '54.5mm', height: '101mm', dpi: 300 },
  { id: 'custom', name: 'הגדרה ידנית', width: '100mm', height: '150mm', dpi: 300 },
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
  allergenUsage?: Record<string, { contains: Set<string>, mayContain: Set<string> }>;
  containsAllergens?: string[];
  mayContainAllergens?: string[];
  allergens?: any[];
  kosherCertifications?: string[];
  kosherType?: 'parve' | 'dairy' | 'meat' | null;
  selectedDeclarations?: string[];
  declarations?: any[];
  isIngredientInProductName?: (name: string) => boolean;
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
  onShelfLifeChange?: (data: { useByDays?: number; bestBeforeDays?: number; shelfLifeAfterOpeningDays?: number }) => void;
  onDeclarationsChange?: (declarations: string[]) => void;
  onArabicEnabledChange?: (enabled: boolean) => void;
  shelfLifeAiRecommendation?: ShelfLifeRecommendation | null;
  calorieCalculationMethod?: 'standard' | 'formulated';
  setCalorieCalculationMethod?: (method: 'standard' | 'formulated') => void;
  energyValues?: { standard: number; formulated: number };
  aiError?: string | null;
  setAiError?: (error: string | null) => void;
}

const SUB_ALLERGENS_MAP_HE: Record<string, string> = {
  '1_wheat': 'חיטה (גלוטן)',
  '1_spelt': 'כוסמין (גלוטן)',
  '1_kamut': 'קמוט (גלוטן)',
  '1_rye': 'שיפון (גלוטן)',
  '1_barley': 'שעורה (גלוטן)',
  '1_oats': 'שיבולת שועל (גלוטן)',
  '8_almond': 'שקד',
  '8_hazelnut': 'אגוז לוז',
  '8_walnut': 'אגוז מלך',
  '8_cashew': 'אגוז קשיו',
  '8_pecan': 'אגוז פקאן',
  '8_brazil': 'אגוז ברזיל',
  '8_pistachio': 'פיסטוק',
  '8_macadamia': 'אגוז מקדמיה',
};

const SUB_ALLERGENS_MAP_AR: Record<string, string> = {
  '1_wheat': 'القمح (الغلوتين)',
  '1_spelt': 'الحنطة (الغلوتين)',
  '1_kamut': 'القمح الكاموت (الغلوتين)',
  '1_rye': 'الجاودار (الغلوتين)',
  '1_barley': 'الشعير (الغلوتين)',
  '1_oats': 'الشوفان (الغلوتين)',
  '8_almond': 'اللوز',
  '8_hazelnut': 'البندق',
  '8_walnut': 'عين الجمل (الجوز)',
  '8_cashew': 'الكاجو',
  '8_pecan': 'البقان',
  '8_brazil': 'الجوز البرازيلي',
  '8_pistachio': 'الفستق',
  '8_macadamia': 'الماكاديميا',
};

const resolveLabelAllergenIds = (ids: string[], recipeName?: string): string[] => {
  if (!ids || ids.length === 0) return [];
  const resolved = new Set<string>();
  const nameToSearch = (recipeName || '').toLowerCase();
  
  ids.forEach(id => {
    if (id === '1') {
      let added = false;
      if (nameToSearch.includes('חיטה')) { resolved.add('1_wheat'); added = true; }
      if (nameToSearch.includes('כוסמין')) { resolved.add('1_spelt'); added = true; }
      if (nameToSearch.includes('קמוט')) { resolved.add('1_kamut'); added = true; }
      if (nameToSearch.includes('שיפון')) { resolved.add('1_rye'); added = true; }
      if (nameToSearch.includes('שעורה')) { resolved.add('1_barley'); added = true; }
      if (nameToSearch.includes('שיבולת שועל') || nameToSearch.includes('שבולת שועל')) { resolved.add('1_oats'); added = true; }
      if (!added) resolved.add('1_wheat');
    } else if (id === '8') {
      let added = false;
      if (nameToSearch.includes('שקד')) { resolved.add('8_almond'); added = true; }
      if (nameToSearch.includes('לוז')) { resolved.add('8_hazelnut'); added = true; }
      if (nameToSearch.includes('מלך')) { resolved.add('8_walnut'); added = true; }
      if (nameToSearch.includes('קשיו')) { resolved.add('8_cashew'); added = true; }
      if (nameToSearch.includes('פקאן')) { resolved.add('8_pecan'); added = true; }
      if (nameToSearch.includes('ברזיל')) { resolved.add('8_brazil'); added = true; }
      if (nameToSearch.includes('פיסטוק')) { resolved.add('8_pistachio'); added = true; }
      if (nameToSearch.includes('מקדמיה')) { resolved.add('8_macadamia'); added = true; }
      if (!added) resolved.add('8_almond');
    } else {
      resolved.add(id);
    }
  });
  return Array.from(resolved);
};

const getAllergenDisplayNameHe = (id: string, allergensList: any[]): string => {
  if (SUB_ALLERGENS_MAP_HE[id]) return SUB_ALLERGENS_MAP_HE[id];
  const allergen = allergensList.find(a => String(a.id) === String(id));
  return allergen?.name_he || id;
};

const getAllergenDisplayNameAr = (id: string, allergensList: any[]): string => {
  if (SUB_ALLERGENS_MAP_AR[id]) return SUB_ALLERGENS_MAP_AR[id];
  const allergen = allergensList.find(a => String(a.id) === String(id));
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
  isIngredientInProductName = (_name: string) => false,
  showServingOnLabel = false,
  isLiquid = false,
  onShowCalculationDetails,
  recipeName = '',
  arabicName = '',
  recipeDescription = '',
  entities = [],
  useByDays,
  bestBeforeDays,
  shelfLifeAfterOpeningDays,
  productionDate = new Date().toISOString().split('T')[0],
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
  kosherCertifications = [],
  kosherType = null,
  calorieCalculationMethod = 'standard',
  setCalorieCalculationMethod,
  energyValues = { standard: 0, formulated: 0 },
  aiError,
  setAiError
}) => {
  const [isInternalExpanded, setIsInternalExpanded] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [isGuideZoomed, setIsGuideZoomed] = useState(false);
  const [isArabicEnabled, setIsArabicEnabled] = useState(isArabicEnabledProp);
  const [showPackagingRules, setShowPackagingRules] = useState(false);
  const [viewMode, setViewMode] = useState<'html' | 'svg'>('html');
  const baseWidth = 600;

  const [fopSugarOverride, setFopSugarOverride] = useState<boolean | null>(null);
  const [fopSodiumOverride, setFopSodiumOverride] = useState<boolean | null>(null);
  const [fopSatFatOverride, setFopSatFatOverride] = useState<boolean | null>(null);
  const [fopGreenSelected, setFopGreenSelected] = useState<boolean>(false);

  const [fopSugarScale, setFopSugarScale] = useState<number>(1.0);
  const [fopSatFatScale, setFopSatFatScale] = useState<number>(1.0);
  const [fopSodiumScale, setFopSodiumScale] = useState<number>(1.0);
  const [fopGreenScale, setFopGreenScale] = useState<number>(1.0);

  // Dynamic scaling SVG helpers for download
  const getSugarSvgWithScale = (scale: number) => {
    const size = Math.round(150 * scale);
    return sugarSvgContent
      .replace(/width="[0-9%pxtem]+"|width='[0-9%pxtem]+/g, `width="${size}"`)
      .replace(/height="[0-9%pxtem]+"|height='[0-9%pxtem]+/g, `height="${size}"`);
  };

  const getSatFatSvgWithScale = (scale: number) => {
    const size = Math.round(150 * scale);
    return `<?xml version="1.0" encoding="utf-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100" style="direction: rtl;">
  <circle cx="50" cy="50" r="46" fill="#e1251b" />
  <circle cx="50" cy="50" r="28" fill="#ffffff" />
  <path id="fat-path-top" d="M 12 50 A 38 38 0 0 1 88 50" fill="none" />
  <path id="fat-path-bottom" d="M 88 50 A 38 38 0 0 1 12 50" fill="none" />
  <text fill="#ffffff" fontSize="11" fontWeight="900" fontFamily="system-ui, -apple-system, Arial, sans-serif" letterSpacing="0.2">
    <textPath href="#fat-path-top" startOffset="50%" textAnchor="middle">שומן רווי</textPath>
  </text>
  <text fill="#ffffff" fontSize="10.5" fontWeight="900" fontFamily="system-ui, -apple-system, Arial, sans-serif" letterSpacing="0.2">
    <textPath href="#fat-path-bottom" startOffset="50%" textAnchor="middle">בכמות גבוהה</textPath>
  </text>
  <path d="M 32,65 Q 50,65 68,65" stroke="#e1251b" strokeWidth="3" strokeLinecap="round" />
  <rect x="36" y="50" width="28" height="11" rx="2" fill="none" stroke="#e1251b" strokeWidth="2.5" />
  <path d="M 40,54 L 72,40 C 74,39 76,41 76,43 C 76,45 74,47 72,48 L 46,57 Z" fill="#e1251b" stroke="#ffffff" strokeWidth="0.5" />
</svg>`;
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
        .replace(/height="[0-9%pxtem]+"|height='[0-9%pxtem]+/g, `height="${size}"`);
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
    const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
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
M 111.00 99.00 L 115.00 99.00 L 117.00 100.00 L 121.00 104.00 L 121.00 106.00 L 122.00 107.00 L 121.00 108.00 L 121.00 111.00 L 117.00 115.00 L 115.00 115.00 L 114.00 114.00 L 114.00 113.00 L 117.00 110.00 L 117.00 107.00 L 114.00 104.00 L 111.00 104.00 L 108.00 108.00 L 107.00 108.00 L 105.00 106.00 L 106.00 103.00 L 109.00 100.00 Z
M 35.00 98.00 L 41.00 104.00 L 41.00 109.00 L 33.00 117.00 L 31.00 117.00 L 29.00 115.00 L 29.00 114.00 L 34.00 109.00 L 35.00 109.00 L 37.00 106.00 L 36.00 104.00 L 32.00 101.00 L 32.00 100.00 Z
M 115.00 90.00 L 117.00 89.00 L 122.00 89.00 L 125.00 91.00 L 130.00 91.00 L 131.00 92.00 L 128.00 98.00 L 128.00 100.00 L 125.00 104.00 L 123.00 104.00 L 122.00 103.00 L 125.00 97.00 L 124.00 95.00 L 122.00 95.00 L 121.00 94.00 L 117.00 94.00 L 116.00 95.00 L 116.00 98.00 L 115.00 99.00 L 113.00 99.00 L 112.00 98.00 L 112.00 95.00 Z
M 25.00 89.00 L 26.00 90.00 L 26.00 93.00 L 25.00 94.00 L 21.00 96.00 L 19.00 96.00 L 18.00 97.00 L 16.00 95.00 L 16.00 93.00 L 17.00 92.00 L 23.00 89.00 Z
M 29.00 87.00 L 33.00 91.00 L 33.00 97.00 L 29.00 101.00 L 23.00 104.00 L 21.00 104.00 L 19.00 101.00 L 21.00 99.00 L 29.00 95.00 L 29.00 92.00 L 26.00 89.00 L 27.00 87.00 Z
M 51.00 74.00 L 54.00 68.00 L 58.00 64.00 L 64.00 61.00 L 68.00 61.00 L 72.00 63.00 L 79.00 70.00 L 80.00 72.00 L 80.00 77.00 L 77.00 80.00 L 75.00 81.00 L 72.00 81.00 L 71.00 82.00 L 60.00 82.00 L 59.00 81.00 L 57.00 81.00 L 55.00 80.00 L 51.00 76.00 Z
M 132.00 50.00 L 132.00 52.00 L 131.00 54.00 L 126.00 58.00 L 124.00 59.00 L 122.00 59.00 L 97.00 72.00 L 95.00 72.00 L 89.00 75.00 L 85.00 79.00 L 84.00 82.00 L 78.00 87.00 L 76.00 87.00 L 75.00 88.00 L 72.00 88.00 L 71.00 89.00 L 61.00 89.00 L 60.00 88.00 L 57.00 88.00 L 56.00 87.00 L 54.00 87.00 L 50.00 85.00 L 46.00 81.00 L 46.00 78.00 L 48.00 76.00 L 52.00 81.00 L 56.00 83.00 L 58.00 83.00 L 59.00 84.00 L 72.00 84.00 L 73.00 83.00 L 76.00 83.00 L 80.00 81.00 L 82.00 79.00 L 82.00 77.00 L 83.00 76.00 L 83.00 74.00 L 82.00 73.00 L 83.00 72.00 L 85.00 73.00 L 88.00 73.00 L 90.00 71.00 L 93.00 70.00 L 95.00 68.00 L 96.00 68.00 L 98.00 66.00 L 99.00 66.00 L 101.00 64.00 L 102.00 64.00 L 104.00 62.00 L 105.00 62.00 L 107.00 60.00 L 108.00 60.00 L 110.00 58.00 L 111.00 58.00 L 113.00 56.00 L 114.00 56.00 L 125.00 48.00 L 130.00 48.00 Z
M 66.00 35.00 L 80.00 35.00 L 81.00 36.00 L 84.00 36.00 L 85.00 37.00 L 90.00 38.00 L 92.00 40.00 L 95.00 41.00 L 98.00 44.00 L 99.00 44.00 L 103.00 48.00 L 103.00 49.00 L 108.00 55.00 L 108.00 57.00 L 104.00 60.00 L 103.00 60.00 L 101.00 62.00 L 100.00 62.00 L 98.00 64.00 L 97.00 64.00 L 95.00 66.00 L 92.00 67.00 L 87.00 71.00 L 80.00 68.00 L 79.00 66.00 L 75.00 62.00 L 69.00 59.00 L 63.00 59.00 L 62.00 60.00 L 60.00 60.00 L 56.00 63.00 L 55.00 63.00 L 51.00 68.00 L 50.00 71.00 L 46.00 75.00 L 45.00 75.00 L 44.00 77.00 L 44.00 82.00 L 46.00 85.00 L 47.00 85.00 L 49.00 87.00 L 53.00 89.00 L 55.00 89.00 L 56.00 90.00 L 60.00 90.00 L 61.00 91.00 L 72.00 91.00 L 73.00 90.00 L 76.00 90.00 L 82.00 87.00 L 82.00 86.00 L 86.00 83.00 L 87.00 80.00 L 90.00 77.00 L 102.00 71.00 L 104.00 71.00 L 111.00 67.00 L 112.00 68.00 L 112.00 81.00 L 111.00 82.00 L 111.00 85.00 L 110.00 86.00 L 110.00 88.00 L 108.00 92.00 L 106.00 94.00 L 106.00 95.00 L 103.00 98.00 L 103.00 99.00 L 95.00 106.00 L 92.00 107.00 L 90.00 109.00 L 88.00 109.00 L 84.00 111.00 L 81.00 111.00 L 80.00 112.00 L 66.00 112.00 L 65.00 111.00 L 62.00 111.00 L 59.00 109.00 L 57.00 109.00 L 55.00 108.00 L 53.00 106.00 L 49.00 104.00 L 43.00 98.00 L 43.00 97.00 L 40.00 94.00 L 37.00 88.00 L 36.00 83.00 L 35.00 82.00 L 35.00 75.00 L 34.00 74.00 L 35.00 72.00 L 35.00 65.00 L 36.00 64.00 L 37.00 59.00 L 40.00 53.00 L 49.00 43.00 L 50.00 43.00 L 52.00 41.00 L 53.00 41.00 L 57.00 38.00 L 59.00 38.00 L 62.00 36.00 L 65.00 36.00 Z
M 91.00 17.00 L 96.00 18.00 L 99.00 21.00 L 100.00 23.00 L 100.00 25.00 L 101.00 26.00 L 100.00 28.00 L 100.00 31.00 L 98.00 33.00 L 98.00 34.00 L 95.00 36.00 L 89.00 36.00 L 84.00 31.00 L 84.00 24.00 L 85.00 22.00 L 89.00 18.00 Z
M 94.00 22.00 L 92.00 22.00 L 89.00 26.00 L 89.00 31.00 L 90.00 32.00 L 92.00 32.00 L 95.00 29.00 L 95.00 27.00 L 96.00 25.00 Z
M 44.00 21.00 L 46.00 19.00 L 48.00 18.00 L 50.00 18.00 L 51.00 17.00 L 53.00 17.00 L 57.00 19.00 L 63.00 31.00 L 59.00 34.00 L 57.00 32.00 L 55.00 28.00 L 55.00 26.00 L 53.00 23.00 L 50.00 22.00 L 46.00 25.00 L 45.00 25.00 L 44.00 24.00 Z
M 84.00 14.00 L 85.00 15.00 L 85.00 19.00 L 84.00 20.00 L 84.00 25.00 L 83.00 26.00 L 83.00 31.00 L 82.00 32.00 L 78.00 32.00 L 77.00 31.00 L 77.00 28.00 L 78.00 27.00 L 78.00 22.00 L 79.00 21.00 L 79.00 16.00 L 81.00 14.00 Z
M 66.00 13.00 L 69.00 13.00 L 70.00 14.00 L 72.00 14.00 L 74.00 15.00 L 77.00 19.00 L 77.00 26.00 L 76.00 28.00 L 74.00 30.00 L 70.00 32.00 L 65.00 32.00 L 62.00 29.00 L 63.00 27.00 L 65.00 27.00 L 66.00 28.00 L 68.00 28.00 L 70.00 27.00 L 72.00 23.00 L 71.00 20.00 L 69.00 18.00 L 64.00 18.00 L 63.00 19.00 L 62.00 18.00 L 62.00 15.00 Z" fill="#EF3124" fill-rule="evenodd"/>
</svg>`;

  const [sugarSvgContent, setSugarSvgContent] = useState<string>(DEFAULT_SUGAR_SVG);
  const [sugarDownloadUrl, setSugarDownloadUrl] = useState<string>('/sugar_high.svg');
  const [greenSvgContent, setGreenSvgContent] = useState<string>('');

  // Fetch the green stamp SVG as raw string on mount
  useEffect(() => {
    fetch('/green_stamp.svg')
      .then(res => res.text())
      .then(text => {
        if (text && text.trim().startsWith('<svg')) {
          setGreenSvgContent(text);
          console.log("Loaded green stamp SVG from /green_stamp.svg");
        }
      })
      .catch(err => console.warn("Failed to load /green_stamp.svg dynamically:", err));
  }, []);

  // Load high sugar sticker asset from Firestore, auto-seeding it if it doesn't exist
  useEffect(() => {
    let isMounted = true;
    const loadSugarHighAsset = async () => {
      try {
        const assetRef = doc(db, 'system_assets', 'sugar_high');
        const assetSnap = await getDoc(assetRef);
        if (!isMounted) return;
        if (assetSnap.exists()) {
          const fetchedContent = assetSnap.data().content;
          if (fetchedContent && fetchedContent.trim().startsWith('<svg') && fetchedContent.includes('SVG cropped')) {
            setSugarSvgContent(fetchedContent);
            console.log("Loaded high sugar sticker SVG successfully from Firestore!");
          } else {
            console.log("Old high sugar sticker format detected. Upgrading/overwriting with the new cropped template...");
            await setDoc(assetRef, {
              id: 'sugar_high',
              name: 'sugar_high.svg',
              content: DEFAULT_SUGAR_SVG,
              updatedAt: new Date().toISOString()
            });
            setSugarSvgContent(DEFAULT_SUGAR_SVG);
            console.log("High sugar sticker format upgraded successfully on Firestore.");
          }
        } else {
          console.log("High sugar sticker doc not found in Firestore. Seeding standard Hebrew template...");
          await setDoc(assetRef, {
            id: 'sugar_high',
            name: 'sugar_high.svg',
            content: DEFAULT_SUGAR_SVG,
            updatedAt: new Date().toISOString()
          });
          console.log("High sugar sticker seeded successfully on Firestore.");
        }
      } catch (err: any) {
        console.warn("Could not retrieve high sugar sticker from Firestore (falling back to offline asset):", err);
      }
    };
    loadSugarHighAsset();
    return () => {
      isMounted = false;
    };
  }, []);

  // Update object download URL when content changes
  useEffect(() => {
    if (sugarSvgContent) {
      const blob = new Blob([sugarSvgContent], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      setSugarDownloadUrl(url);
      return () => URL.revokeObjectURL(url);
    }
  }, [sugarSvgContent]);

  // SVG representation for the stamps
  const renderSugarStamp = (scale: number = 1) => {
    const size = 150 * scale;
    // Replace width and height attributes in the SVG tag to scale correctly
    const scaledSvg = sugarSvgContent
      .replace(/width="[0-9%pxtem]+"|width='[0-9%pxtem]+'/, `width="${size}"`)
      .replace(/height="[0-9%pxtem]+"|height='[0-9%pxtem]+'/, `height="${size}"`);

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
      <svg width={size} height={size} viewBox="0 0 100 100" className="inline-block" style={{ direction: 'rtl' }}>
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
      </svg>
    );
  };

  const renderSatFatStamp = (scale: number = 1) => {
    const size = 150 * scale;
    return (
      <svg width={size} height={size} viewBox="0 0 100 100" className="inline-block" style={{ direction: 'rtl' }}>
        <circle cx="50" cy="50" r="46" fill="#e1251b" />
        <circle cx="50" cy="50" r="28" fill="#ffffff" />
        <path id="fat-path-top" d="M 12 50 A 38 38 0 0 1 88 50" fill="none" />
        <path id="fat-path-bottom" d="M 88 50 A 38 38 0 0 1 12 50" fill="none" />
        <text fill="#ffffff" fontSize="11" fontWeight="900" fontFamily="system-ui, -apple-system, Arial, sans-serif" letterSpacing="0.2">
          <textPath href="#fat-path-top" startOffset="50%" textAnchor="middle">שומן רווי</textPath>
        </text>
        <text fill="#ffffff" fontSize="10.5" fontWeight="900" fontFamily="system-ui, -apple-system, Arial, sans-serif" letterSpacing="0.2">
          <textPath href="#fat-path-bottom" startOffset="50%" textAnchor="middle">בכמות גבוהה</textPath>
        </text>
        <path d="M 32,65 Q 50,65 68,65" stroke="#e1251b" strokeWidth="3" strokeLinecap="round" />
        <rect x="36" y="50" width="28" height="11" rx="2" fill="none" stroke="#e1251b" strokeWidth="2.5" />
        <path d="M 40,54 L 72,40 C 74,39 76,41 76,43 C 76,45 74,47 72,48 L 46,57 Z" fill="#e1251b" stroke="#ffffff" strokeWidth="0.5" />
      </svg>
    );
  };

  const renderGreenStamp = (scale: number = 1) => {
    const size = 150 * scale;
    if (greenSvgContent) {
      const scaledSvg = greenSvgContent
        .replace(/width="[0-9%pxtem]+"|width='[0-9%pxtem]+'/g, `width="${size}"`)
        .replace(/height="[0-9%pxtem]+"|height='[0-9%pxtem]+'/g, `height="${size}"`);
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
    const req = NUTRITION_LABELING_REQUIREMENTS.find(r => r.item_he === itemHe);
    const val = req ? getLabelValue(req, 100) : '0';
    return parseFloat(val?.replace(/[^\d.]/g, '') || '0') || 0;
  };

  const sugarVal = getNumValForFop('סוכרים');
  const sodiumVal = getNumValForFop('נתרן');
  const satFatVal = getNumValForFop('חומצות שומן רוויות');

  const sysHighSugar = isLiquid ? sugarVal > 5 : sugarVal > 13.5;
  const sysHighSodium = isLiquid ? sodiumVal > 100 : sodiumVal > 400;
  const sysHighSatFat = isLiquid ? satFatVal > 3 : satFatVal > 5;

  const showSugar = fopSugarOverride !== null ? fopSugarOverride : sysHighSugar;
  const showSodium = fopSodiumOverride !== null ? fopSodiumOverride : sysHighSodium;
  const showSatFat = fopSatFatOverride !== null ? fopSatFatOverride : sysHighSatFat;

  const getFopRegulationsBaseMm = () => {
    const area = ((flatDims.width || 80) * (flatDims.height || 60)) / 100;
    if (area > 320) return 25;
    if (area > 120) return 20;
    if (area > 20) return 15;
    return 11;
  };

  const renderFopStamps = (isForSim: boolean = false, scale: number = 1) => {
    const showSugar = fopSugarOverride !== null ? fopSugarOverride : sysHighSugar;
    const showSodium = fopSodiumOverride !== null ? fopSodiumOverride : sysHighSodium;
    const showSatFat = fopSatFatOverride !== null ? fopSatFatOverride : sysHighSatFat;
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
          backgroundColor: '#ffffff',
          borderRadius: `${12 * (isForSim ? 1 : scale)}px`,
          border: 'none'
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

  const [packagingType, setPackagingType] = useState<'box' | 'cylinder' | 'flat'>('flat');
  const [boxDims, setBoxDims] = useState({ length: 0, height: 0, depth: 0 });
  const [cylinderDims, setCylinderDims] = useState({ diameter: 0, height: 0 });
  const [flatDims, setFlatDims] = useState({ width: 0, height: 0 });
  
  const [pxPerMm, setPxPerMm] = useState<number>(2.0);
  const [isResizing, setIsResizing] = useState(false);
  const resizeRef = useRef<{ startX: number; startY: number; startW: number; startH: number } | null>(null);
  
  const [isAiRecommending, setIsAiRecommending] = useState(false);
  const [fontStandards, setFontStandards] = useState<any[]>([]);
  const [aiExplanation, setAiExplanation] = useState<string | null>(null);
  const packagingAi = useRef(new PackagingAiService());

  useEffect(() => {
    const fetchStandards = async () => {
      try {
        const response = await fetch('/api/font-standards');
        if (response.ok) {
          const data = await response.json();
          setFontStandards(data);
        }
      } catch (err) {
        console.error('Failed to fetch font standards', err);
      }
    };
    fetchStandards();
  }, []);

  const handleAiRecommend = async () => {
    setIsAiRecommending(true);
    setAiExplanation(null);
    try {
      const weight = totalWeight || 0;
      const recommendation = await packagingAi.current.recommendPackaging(recipeName || '', recipeDescription || '', weight);
      
      if (recommendation) {
        setPackagingType('flat');
        setAiExplanation(recommendation.explanation);
        
        let w = 0;
        let h = 0;
        if (recommendation.packaging_type === 'box') {
          w = recommendation.dimensions.length || 0;
          h = recommendation.dimensions.height || 0;
        } else if (recommendation.packaging_type === 'cylinder') {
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
      const errMsg = error?.message || '';
      const lowercaseMsg = errMsg.toLowerCase();
      
      let friendlyMsg = "אירעה שגיאה בקבלת המלצות ה-AI.";
      if (lowercaseMsg.includes('quota') || lowercaseMsg.includes('exhausted') || lowercaseMsg.includes('limit') || lowercaseMsg.includes('429') || lowercaseMsg.includes('מכסה')) {
        friendlyMsg = "חריגה ממכסת השימוש ב-AI (אריזה). אנא נסה שוב מחר.";
      } else if (lowercaseMsg.includes('api key') || lowercaseMsg.includes('key') || lowercaseMsg.includes('missing_api_key') || lowercaseMsg.includes('מפתח')) {
        friendlyMsg = "מפתח ה-Gemini API אינו מוגדר כראוי או חסר במערכת. אנא ודאו שטענתם מפתח תקני ב-AI Studio Settings.";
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
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    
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
      const clientX = 'touches' in e ? e.touches[0].clientX : (e as MouseEvent).clientX;
      const clientY = 'touches' in e ? e.touches[0].clientY : (e as MouseEvent).clientY;
      
      const deltaX = clientX - resizeRef.current.startX;
      const deltaY = clientY - resizeRef.current.startY;
      
      const deltaW = deltaX / pxPerMm;
      const deltaH = deltaY / pxPerMm;
      
      const newWidth = Math.max(10, Math.min(400, Math.round(resizeRef.current.startW + deltaW)));
      const newHeight = Math.max(10, Math.min(400, Math.round(resizeRef.current.startH + deltaH)));
      
      setFlatDims({ width: newWidth, height: newHeight });
    };

    const handleMouseUp = () => {
      setIsResizing(false);
      resizeRef.current = null;
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('touchmove', handleMouseMove);
    window.addEventListener('touchend', handleMouseUp);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('touchmove', handleMouseMove);
      window.removeEventListener('touchend', handleMouseUp);
    };
  }, [isResizing, pxPerMm]);

  // Sync prop with local state if prop changes
  React.useEffect(() => {
    setIsArabicEnabled(isArabicEnabledProp);
  }, [isArabicEnabledProp]);
  
  const printRef = useRef<HTMLDivElement>(null);

  const renderIngredientsList = (isForPrint: boolean = false, scaleFactor: number = 1) => {
    if (!isPrintIngredientsEnabled) return null;
    
    const labelIngredients = ingredients.filter(ing => ing.showOnLabel !== false);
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
    
    labelIngredients.forEach(ing => {
      if (ing.isAdditive) {
        const role = ing.technologicalRole || 'תוסף מזון';
        if (!additiveGroups[role]) {
          additiveGroups[role] = [];
        }
        additiveGroups[role].push(ing);
      } else {
        const isAllergen = Object.values(allergenUsage).some((usage: any) => usage.contains?.has(ing.nameHe));
        const needsQid = isIngredientInProductName(ing.nameHe);
        const qidBase = netWeight && netWeight > 0 ? netWeight : totalWeight;
        const qidPct = Math.round((ing.weight / (qidBase || 1)) * 100);
        const qidValue = needsQid ? ` (${qidPct}%)` : '';
        
        let subText = '';
        if (ing.subIngredients && ing.subIngredients.length > 0) {
          subText = ` (${ing.subIngredients.map(s => s.nameHe).join(', ')})`;
        }
        
        processedGroups.push({
          id: ing.instanceId,
          text: `${ing.nameHe}${qidValue}${subText}`,
          isAllergen,
          weight: ing.weight,
          isAdditiveGroup: false
        });
      }
    });

    // Add grouped additives as single entries
    Object.entries(additiveGroups).forEach(([role, group], idx) => {
      const names = group.map(ing => {
        const cleanName = ing.nameHe.includes(' - ') ? ing.nameHe.split(' - ')[1] : ing.nameHe;
        const eNum = ing.eNumber ? ` ${ing.eNumber}` : '';
        return `${cleanName}${eNum}`;
      }).join(', ');
      
      const isAnyAllergen = group.some(ing => Object.values(allergenUsage).some((usage: any) => usage.contains?.has(ing.nameHe)));
      const combinedWeight = group.reduce((sum, ing) => sum + ing.weight, 0);
      
      processedGroups.push({
        id: `additive-group-${idx}`,
        text: `${role} (${names})`,
        isAllergen: isAnyAllergen,
        weight: combinedWeight,
        isAdditiveGroup: true,
        role
      });
    });

    // Sort everything together by weight (descending)
    const displayItems = processedGroups.sort((a, b) => b.weight - a.weight);

    return (
      <div 
        className="text-right pt-3" 
        style={{ 
          direction: 'rtl',
          fontSize: `${12 * scaleFactor}px`,
          borderTop: `${1 * scaleFactor}px solid #e5e7eb`,
          marginTop: `${16 * scaleFactor}px`,
          paddingTop: `${12 * scaleFactor}px`,
          lineHeight: '1.5'
        }}
      >
        <span key="ingredients-label" className="font-bold">רכיבים: </span>
        {displayItems.map((item, idx) => (
          <React.Fragment key={`${item.id}-${idx}`}>
            <span className={item.isAllergen ? 'font-bold' : ''}>
              {item.text}
            </span>
            {idx < displayItems.length - 1 ? ', ' : ''}
          </React.Fragment>
        ))}
      </div>
    );
  };
  
  const renderAllergensList = (isForPrint: boolean = false, scaleFactor: number = 1) => {
    if (!isPrintAllergensEnabled) return null;
    
    const cleanContains = resolveLabelAllergenIds(containsAllergens, recipeName);
    const cleanMayContain = resolveLabelAllergenIds(mayContainAllergens, recipeName);

    if (cleanContains.length === 0 && cleanMayContain.length === 0) return null;

    const getNames = (ids: string[]) => ids.map(id => {
      return getAllergenDisplayNameHe(id, allergens);
    }).join(', ');

    return (
      <div 
        className="text-right" 
        style={{ 
          direction: 'rtl',
          fontSize: `${12 * scaleFactor}px`,
          borderTop: `${1 * scaleFactor}px solid #e5e7eb`,
          marginTop: `${16 * scaleFactor}px`,
          paddingTop: `${12 * scaleFactor}px`,
          display: 'flex',
          flexDirection: 'column',
          gap: `${4 * scaleFactor}px`
        }}
      >
        <p className="font-bold" style={{ fontSize: `${12 * scaleFactor}px` }}>מידע על אלרגנים</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: `${2 * scaleFactor}px` }}>
          {cleanContains.length > 0 && (
            <p><span className="font-bold whitespace-nowrap">מכיל:</span> {getNames(cleanContains)}</p>
          )}
          {cleanMayContain.length > 0 && (
            <p><span className="font-bold whitespace-nowrap">עלול להכיל:</span> {getNames(cleanMayContain)}</p>
          )}
        </div>
      </div>
    );
  };


  const renderShelfLifeLabelBlock = (isForPrint: boolean = false, scaleFactor: number = 1) => {
    if (!isPrintExpirationEnabled) return null;

    const prodDate = productionDate ? new Date(productionDate) : new Date();
    const addDays = (date: Date, days: number) => {
      const result = new Date(date);
      result.setDate(result.getDate() + days);
      return result.toLocaleDateString('he-IL');
    };

    const hasUseBy = useByDays && useByDays > 0;
    const hasBestBefore = bestBeforeDays && bestBeforeDays > 0;

    const shelfLifeKeywords = ['קירור', 'הקפאה', 'יבש', 'מוצל', 'פתיחה', 'תאריך', 'תוקף', 'אחסון', 'טמפרטורה', 'סגור'];
    let shelfLifeDeclarations = selectedDeclarations
      .map(id => declarations.find(d => d.id === id)?.text || id)
      .filter(text => shelfLifeKeywords.some(kw => text.includes(kw)));

    if (shelfLifeAfterOpeningDays && shelfLifeAfterOpeningDays > 0) {
      const openingText = `מומלץ לצרוך בתוך ${shelfLifeAfterOpeningDays} ימים מהפתיחה`;
      if (!shelfLifeDeclarations.includes(openingText)) shelfLifeDeclarations.push(openingText);
    }

    if (shelfLifeAiRecommendation?.recommended_declarations) {
      shelfLifeAiRecommendation.recommended_declarations.forEach(dec => {
        if (!shelfLifeDeclarations.includes(dec)) shelfLifeDeclarations.push(dec);
      });
    }

    const uniqueDecs = Array.from(new Set(shelfLifeDeclarations));

    return (
      <div 
        className="text-right" 
        style={{ 
          direction: 'rtl',
          fontSize: `${12 * scaleFactor}px`,
          borderTop: `${1 * scaleFactor}px solid black`,
          paddingTop: `${8 * scaleFactor}px`,
          marginTop: `${16 * scaleFactor}px`
        }}
      >
        <div style={{ marginBottom: `${4 * scaleFactor}px` }}>
          <span style={{ fontWeight: 'bold' }}>תאריך ייצור: </span>
          <span>{isDateOmitedWithImprintText ? 'התאריך מוטבע על גבי האריזה' : prodDate.toLocaleDateString('he-IL')}</span>
        </div>
        <div style={{ marginBottom: (hasUseBy || hasBestBefore || isDateOmitedWithImprintText) ? `${4 * scaleFactor}px` : '0' }}>
          {isDateOmitedWithImprintText ? (
            hasBestBefore ? (
              <>
                <span style={{ fontWeight: 'bold' }}>עדיף להשתמש לפני: </span>
                <span style={{ fontWeight: 'bold' }}>התאריך מוטבע על גבי האריזה</span>
              </>
            ) : (
              <>
                <span style={{ fontWeight: 'bold' }}>לשימוש עד: </span>
                <span style={{ fontWeight: 'bold' }}>התאריך מוטבע על גבי האריזה</span>
              </>
            )
          ) : hasUseBy ? (
            <>
              <span style={{ fontWeight: 'bold' }}>לשימוש עד: </span>
              <span style={{ fontWeight: '900', textDecorationLine: 'underline', textDecorationThickness: `${1.5 * scaleFactor}px`, textDecorationColor: 'black' }}>{addDays(prodDate, useByDays)}</span>
            </>
          ) : hasBestBefore ? (
            <>
              <span style={{ fontWeight: 'bold' }}>עדיף להשתמש לפני: </span>
              <span style={{ fontWeight: 'bold', textDecorationLine: 'underline', textDecorationThickness: `${1 * scaleFactor}px` }}>{addDays(prodDate, bestBeforeDays)}</span>
            </>
          ) : (
            <>
              <span style={{ fontWeight: 'bold' }}>לשימוש עד: </span>
              <span>____</span>
            </>
          )}
        </div>

        {uniqueDecs.length > 0 && (
          <div style={{ marginTop: `${6 * scaleFactor}px` }}>
            <div style={{ fontWeight: 'bold', marginBottom: `${2 * scaleFactor}px` }}>תנאי אחסון והצהרות חיי מדף:</div>
            <div style={{ lineHeight: '1.3' }}>{uniqueDecs.join(', ')}</div>
          </div>
        )}
      </div>
    );
  };

  const renderCategorizedDeclarations = (isForPrint: boolean = false, scaleFactor: number = 1) => {
    if (!isPrintDeclarationsEnabled || selectedDeclarations.length === 0) return null;

    const warningKeywords = ['אזהרה', 'חנק', 'סכנה', 'تحذير'];
    const kosherKeywords = ['כשר', 'חלבי', 'פרווה', 'בשרי', 'רבנות', 'בד"צ', 'חוג', 'השגחת', 'מהדרין'];
    const shelfLifeKeywords = ['קירור', 'הקפאה', 'יבש', 'מוצל', 'פתיחה', 'תאריך', 'תוקף', 'אחסון', 'טמפרטורה', 'סגור'];

    const warnings: string[] = [];
    const kosher: string[] = [];
    const others: string[] = [];

    const CHOKING_HAZARD_HE = 'אזהרה: סכנת חנק לילדים מתחת לגיל 5';
    const CHOKING_HAZARD_AR = 'تحذير: خطر الاختناق للأطفال دون سن 5 سنوات';

    selectedDeclarations.forEach(id => {
      const decl = declarations.find(d => d.id === id);
      let text = decl?.text || id;
      
      if (text === CHOKING_HAZARD_HE) {
        text = `${text} / ${CHOKING_HAZARD_AR}`;
      }

      if (warningKeywords.some(kw => text.includes(kw))) {
        warnings.push(text);
      } else if (kosherKeywords.some(kw => text.includes(kw))) {
        kosher.push(text);
      } else if (!shelfLifeKeywords.some(kw => text.includes(kw))) {
        others.push(text);
      }
    });

    return (
      <div 
        className="text-right" 
        style={{ 
          direction: 'rtl',
          fontSize: `${13 * scaleFactor}px`,
          display: 'flex',
          flexDirection: 'column',
          gap: `${12 * scaleFactor}px`
        }}
      >
        {warnings.length > 0 && (
          <div style={{ 
            border: `${2 * scaleFactor}px solid black`, 
            padding: `${8 * scaleFactor}px ${12 * scaleFactor}px`, 
            backgroundColor: '#faf9f6', 
            borderRadius: `${8 * scaleFactor}px`, 
            marginTop: `${4 * scaleFactor}px`, 
            marginBottom: `${4 * scaleFactor}px` 
          }}>
            <p style={{ fontWeight: 900, margin: 0, fontSize: `${14 * scaleFactor}px` }}>⚠️ אזהרות:</p>
            <p style={{ 
              fontWeight: 900, 
              fontSize: `${13 * scaleFactor}px`, 
              textDecorationLine: 'underline', 
              textDecorationThickness: `${1.5 * scaleFactor}px`, 
              margin: `${4 * scaleFactor}px 0 0 0`, 
              lineHeight: '1.4' 
            }}>{warnings.join(', ')}</p>
          </div>
        )}
        {others.length > 0 && (
          <div>
            <p className="font-bold" style={{ fontSize: `${13 * scaleFactor}px` }}>הצהרות נוספות:</p>
            <p style={{ fontSize: `${12 * scaleFactor}px` }}>{others.join(', ')}</p>
          </div>
        )}
        {kosher.length > 0 && (
          <div style={{ borderTop: `${1 * scaleFactor}px solid #e5e7eb`, paddingTop: `${8 * scaleFactor}px` }}>
            <p className="font-bold" style={{ fontSize: `${13 * scaleFactor}px` }}>כשרות:</p>
            <p className="italic text-stone-600" style={{ fontSize: `${12 * scaleFactor}px` }}>{kosher.join(', ')}</p>
          </div>
        )}
      </div>
    );
  };

  const renderKosherInfo = (isForPrint: boolean = false, scaleFactor: number = 1) => {
    const hasCerts = kosherCertifications && kosherCertifications.length > 0;
    const hasType = !!kosherType;
    if (!hasCerts && !hasType) return null;
    if (!isPrintKosherEnabled) return null;

    let typeText = '';
    if (kosherType === 'parve') typeText = 'פרווה';
    if (kosherType === 'dairy') typeText = 'חלבי';
    if (kosherType === 'meat') typeText = 'בשרי';

    return (
      <div 
        className="space-y-1 text-right" 
        style={{ 
          fontSize: `${12 * scaleFactor}px`,
          marginTop: `${16 * scaleFactor}px`
        }}
      >
        <p className="font-bold pb-1 flex items-center justify-between" style={{ borderBottom: `${1 * scaleFactor}px solid #e5e7eb`, marginBottom: `${4 * scaleFactor}px`, fontSize: `${12 * scaleFactor}px` }}>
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
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: `${16 * scaleFactor}px ${4 * scaleFactor}px` }}>
            {kosherCertifications.map((cert, idx) => (
              <span key={idx} className="italic text-stone-700">{cert}</span>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderManufacturerInfo = (isForPrint: boolean = false, scaleFactor: number = 1) => {
    if (!entities || entities.length === 0) return null;
    if (!isPrintEntitiesEnabled) return null;
    return (
      <div 
        className="space-y-2 text-right" 
        style={{ 
          fontSize: `${12 * scaleFactor}px`,
          marginTop: `${16 * scaleFactor}px`,
          lineHeight: '1.4'
        }}
      >
        <p className="font-bold pb-1" style={{ borderBottom: `${1 * scaleFactor}px solid #e5e7eb`, marginBottom: `${8 * scaleFactor}px`, fontSize: `${12 * scaleFactor}px` }}>פרטי יצרן / יבואן / משווק:</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: `${4 * scaleFactor}px` }}>
          {entities.map((e, idx) => {
            let typeLabel = '';
            switch (e.type) {
              case 'manufacturer': typeLabel = 'יצרן:'; break;
              case 'marketer': typeLabel = 'משווק:'; break;
              case 'importer': typeLabel = 'יבואן:'; break;
              case 'packer': typeLabel = 'אורז:'; break;
              case 'origin': typeLabel = 'ארץ ייצור:'; break;
              default: typeLabel = 'פרטי עסק:';
            }
            return (
              <div key={idx}>
                <span className="font-bold">{typeLabel} </span>
                <span>{e.name}{e.address ? `, ${e.address}` : ''}</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const requirements = NUTRITION_LABELING_REQUIREMENTS
    .filter(req => selectedNutrients.has(req.item_he))
    .sort((a, b) => a.priority - b.priority);

  const extraNutrients = Array.from(selectedNutrients)
    .filter(name => !NUTRITION_LABELING_REQUIREMENTS.some(r => r.item_he === name))
    .map(name => {
      const nutrient = ALL_NUTRIENTS.find(n => n.labelHe === name);
      return {
        item_he: name,
        unit: nutrient?.unitHe || '',
        is_child: false,
        priority: 99
      };
    });

  const allDisplayItems = [...requirements, ...extraNutrients];

  const displayServingSizes = [
    { 
      id: 'default-100', 
      size: 100, 
      label: `ל-100 ${isLiquid ? 'מ"ל' : "ג'"}${isArabicEnabled ? ` / لكل 100 ${isLiquid ? 'مل' : 'غرام'}` : ''}`, 
      isAutomatic: true 
    },
    ...servingSizes.map(s => {
      const descAr = s.description === 'מנה' ? 'حصة' : '';
      const unitAr = isLiquid ? 'مل' : 'غرام';
      const labelAr = isArabicEnabled ? ` / ${descAr ? descAr + ' ' : ''}${s.weight}${unitAr}` : '';
      return {
        id: s.id,
        size: s.weight,
        isServing: true,
        label: `${s.description} ${s.weight}${isLiquid ? 'מ"ל' : "ג'"} ${s.numServings ? `(${s.numServings} מנות)` : ''}${labelAr}`.trim(),
        isAutomatic: false
      };
    })
  ];

  const handleDownloadPackaging1To1 = async () => {
    setIsSaving(true);
    try {
      const html2canvas = (await import('html2canvas')).default;
      const { jsPDF } = await import('jspdf');
      
      let totalWidthMm = 0;
      let totalHeightMm = 0;
      let panels: { name: string; width: number; height: number; x: number; type: 'front' | 'secondary' | 'back' }[] = [];

      // Calculate panels based on type
      if (packagingType === 'box') {
        const { length, height, depth } = boxDims;
        totalWidthMm = 2 * (length + depth);
        totalHeightMm = height;
        panels = [
          { name: 'צד א\'', width: depth, height: totalHeightMm, x: 0, type: 'secondary' },
          { name: 'חזית', width: length, height: totalHeightMm, x: depth, type: 'front' },
          { name: 'צד ב\'', width: depth, height: totalHeightMm, x: (depth + length), type: 'secondary' },
          { name: 'גב', width: length, height: totalHeightMm, x: (2 * depth + length), type: 'back' },
        ];
      } else if (packagingType === 'cylinder') {
        const { diameter, height } = cylinderDims;
        totalWidthMm = Math.PI * diameter;
        totalHeightMm = height;
        panels = [
          { name: 'חזית/מעטפת', width: totalWidthMm * 0.4, height: totalHeightMm, x: totalWidthMm * 0.3, type: 'front' },
          { name: 'מידע', width: totalWidthMm * 0.6, height: totalHeightMm, x: 0, type: 'back' }
        ];
      } else { // flat
        const { width, height } = flatDims;
        totalWidthMm = 2 * width;
        totalHeightMm = height;
        panels = [
          { name: 'חזית', width: width, height: totalHeightMm, x: 0, type: 'front' },
          { name: 'גב', width: width, height: totalHeightMm, x: width, type: 'back' }
        ];
      }

      // Calculate Front Area for font rules (converting from mm² to cm²)
      let frontAreaCm2 = 0;
      if (packagingType === 'box') frontAreaCm2 = (boxDims.length * boxDims.height) / 100;
      else if (packagingType === 'cylinder') frontAreaCm2 = (cylinderDims.diameter * cylinderDims.height) / 100;
      else frontAreaCm2 = (flatDims.width * flatDims.height) / 100;

      // Find relevant standard
      const netWeight = totalWeight || 0;
      let standard = fontStandards.find(s => 
        netWeight >= s.min_weight_grams && (s.max_weight_grams === null || netWeight <= s.max_weight_grams)
      );

      // Overrides based on area if standard allows or if specific rule applies
      if (frontAreaCm2 <= 10) {
        standard = fontStandards.find(s => s.id === 1) || standard;
      } else if (frontAreaCm2 < 80) {
        standard = fontStandards.find(s => s.id === 2) || standard;
      }

      // Default fallback sizes if standard not found
      const fonts = {
        name: standard?.food_name_size_mm || 3.0,
        info: standard?.manufacturer_info_size_mm || 1.1,
        date: standard?.date_size_mm || 1.1,
        ingredients: standard?.ingredients_allergens_size_mm || 1.1
      };

      // Rule of 80: if area < 80, force at least 0.9mm for ingredients
      if (frontAreaCm2 < 80 && fonts.ingredients < 0.9) {
        fonts.ingredients = 0.9;
      }

      const container = document.createElement('div');
      container.id = 'pdf-packaging-1-1';
      container.style.position = 'fixed';
      container.style.top = '-20000px';
      container.style.left = '0';
      container.style.width = `${totalWidthMm}mm`;
      container.style.height = `${totalHeightMm}mm`;
      container.style.backgroundColor = 'white';
      container.style.direction = 'rtl';
      container.style.color = 'black';
      container.style.fontFamily = 'Arial, sans-serif';

      const mandatoryNutrientsList = [
        { labelHe: 'אנרגיה', unitHe: 'קלוריות', item_he: 'אנרגיה' },
        { labelHe: 'סך השומנים', unitHe: 'גרם', item_he: 'סך השומנים' },
        { labelHe: 'חומצות שומן רוויות', unitHe: 'גרם', item_he: 'חומצות שומן רוויות' },
        { labelHe: 'חומצות שומן טראנס', unitHe: 'גרם', item_he: 'חומצות שומן טראנס' },
        { labelHe: 'כולסטרול', unitHe: 'מ"ג', item_he: 'כולסטרול' },
        { labelHe: 'נתרן', unitHe: 'מ"ג', item_he: 'נתרן' },
        { labelHe: 'סך הפחמימות', unitHe: 'גרם', item_he: 'סך הפחמימות' },
        { labelHe: 'סוכרים', unitHe: 'גרם', item_he: 'סוכרים' },
        { labelHe: 'חלבונים', unitHe: 'גרם', item_he: 'חלבונים' },
      ];

      // Red Symbols for High Sensitivity (Ministry of Health Thresholds)
      const getNumVal = (itemHe: string) => {
        const req = NUTRITION_LABELING_REQUIREMENTS.find(r => r.item_he === itemHe);
        const val = req ? getLabelValue(req, 100) : '0';
        return parseFloat(val?.replace(/[^\d.]/g, '') || '0') || 0;
      };

      const sugarVal = getNumVal('סוכרים');
      const sodiumVal = getNumVal('נתרן');
      const satFatVal = getNumVal('חומצות שומן רוויות');

      const isHighSugar = isLiquid ? sugarVal >= 5 : sugarVal >= 10;
      const isHighSodium = isLiquid ? sodiumVal >= 300 : sodiumVal >= 400;
      const isHighSatFat = isLiquid ? satFatVal >= 3 : satFatVal >= 4;

      panels.forEach(panel => {
        const panelDiv = document.createElement('div');
        panelDiv.style.position = 'absolute';
        panelDiv.style.left = `${panel.x}mm`;
        panelDiv.style.top = '0';
        panelDiv.style.width = `${panel.width}mm`;
        panelDiv.style.height = `${panel.height}mm`;
        panelDiv.style.border = '0.15mm dashed #ccc';
        panelDiv.style.boxSizing = 'border-box';
        panelDiv.style.padding = '4mm';
        panelDiv.style.display = 'flex';
        panelDiv.style.flexDirection = 'column';
        panelDiv.style.overflow = 'hidden';

        if (panel.type === 'front') {
          // Food Name
          const nameEl = document.createElement('div');
          nameEl.style.fontSize = `${fonts.name}mm`;
          nameEl.style.fontWeight = '900';
          nameEl.style.lineHeight = '1.2';
          nameEl.style.marginBottom = '2mm';
          nameEl.innerText = recipeName;
          panelDiv.appendChild(nameEl);

          // Weight (Total Content)
          const weightEl = document.createElement('div');
          weightEl.style.fontSize = `${fonts.info}mm`;
          weightEl.style.fontWeight = 'bold';
          weightEl.innerText = `תכולה: ${netWeight} ${isLiquid ? 'מ"ל' : "גרם"}`;
          panelDiv.appendChild(weightEl);

          // Red Symbols Section
          let symbolSize = 15;
          if (frontAreaCm2 >= 300) symbolSize = 35;
          else if (frontAreaCm2 >= 100) symbolSize = 25;

          const symbolsNeeded = [];
          if (isHighSugar) symbolsNeeded.push('סוכר\nבכמות\nגבוהה');
          if (isHighSatFat) symbolsNeeded.push('שומן רווי\nבכמות\nגבוהה');
          if (isHighSodium) symbolsNeeded.push('נתרן\nבכמות\nגבוהה');

          if (symbolsNeeded.length > 0) {
            const symbolsBox = document.createElement('div');
            symbolsBox.style.marginTop = 'auto';
            symbolsBox.style.display = 'flex';
            symbolsBox.style.gap = '2mm';
            
            symbolsNeeded.forEach((text) => {
               const sym = document.createElement('div');
               sym.style.width = `${symbolSize}mm`;
               sym.style.height = `${symbolSize}mm`;
               sym.style.borderRadius = '50%';
               sym.style.border = '1mm solid red';
               sym.style.display = 'flex';
               sym.style.alignItems = 'center';
               sym.style.justifyContent = 'center';
               sym.style.textAlign = 'center';
               sym.style.fontSize = `${symbolSize/5}mm`;
               sym.style.color = 'red';
               sym.style.fontWeight = '900';
               sym.style.lineHeight = '1';
               sym.innerText = text;
               symbolsBox.appendChild(sym);
            });
            panelDiv.appendChild(symbolsBox);
          }

        } else if (panel.type === 'back' || (packagingType === 'flat' && panel.type === 'secondary')) {
          const isSmallArea = frontAreaCm2 < 100;

          // 1. Food Name & Net Weight (if back needs it or for small labels)
          if (isSmallArea) {
            const smallName = document.createElement('div');
            smallName.style.fontSize = `${fonts.name * 0.7}mm`;
            smallName.style.fontWeight = '900';
            smallName.innerText = recipeName;
            if (isArabicEnabled && arabicName) {
              smallName.innerText += ` / ${arabicName}`;
            }
            panelDiv.appendChild(smallName);
          }

          // 2. Ingredients & Allergens (Bold)
          if (isPrintIngredientsEnabled) {
            const ingSection = document.createElement('div');
            ingSection.style.fontSize = `${fonts.ingredients}mm`;
            ingSection.style.marginBottom = '2.5mm';
            ingSection.style.lineHeight = '1.3';
            
            const resolvedContainsLocal = resolveLabelAllergenIds(containsAllergens, recipeName);
            const ingContent = ingredients.map(ing => {
              let n = ing.nameHe;
              const isAllergen = containsAllergens.includes(ing.foodId || '') || 
                                 containsAllergens.includes(ing.nameHe) ||
                                 resolvedContainsLocal.includes(ing.foodId || '') ||
                                 allergens.some(a => {
                                   if (!resolvedContainsLocal.includes(a.id!)) return false;
                                   const usage = allergenUsage[a.id!];
                                   return usage?.contains.has(ing.nameHe) || usage?.contains.has(ing.nameHe.replace(/\s*\(\d+(\.\d+)?%\)/, ''));
                                 });
              if (isAllergen) n = `<b style="font-weight:900">${n}</b>`;
              
              const needsQid = isIngredientInProductName ? isIngredientInProductName(ing.nameHe) : false;
              const qidBase = netWeight && netWeight > 0 ? netWeight : totalWeight;
              const qidPct = Math.round((ing.weight / (qidBase || 1)) * 100);
              const qidValue = needsQid ? ` (${qidPct}%)` : '';
              
              return n + qidValue;
            }).join(', ');
            
            let html = `<strong>רכיבים:</strong> ${ingContent}`;
            if (isArabicEnabled) {
              html += `<div style="direction:ltr; text-align:right; margin-top:0.5mm"><strong>المكونات:</strong> ${ingredients.map(ing => ing.nameEn || ing.nameHe).join(', ')}</div>`;
            }
            ingSection.innerHTML = html;
            panelDiv.appendChild(ingSection);
          }

          // Allergens Box
          const cleanContains = resolveLabelAllergenIds(containsAllergens, recipeName);
          const cleanMayContain = resolveLabelAllergenIds(mayContainAllergens, recipeName);

          if (isPrintAllergensEnabled && (cleanContains.length > 0 || cleanMayContain.length > 0)) {
            const alBox = document.createElement('div');
            alBox.style.fontSize = `${fonts.ingredients}mm`;
            alBox.style.border = '0.3mm solid black';
            alBox.style.padding = '1mm';
            alBox.style.marginBottom = '2.5mm';
            if (cleanContains.length > 0) {
              const names = cleanContains.map(id => getAllergenDisplayNameHe(id, allergens)).join(', ');
              alBox.innerHTML += `<div><b style="font-weight:900">מכיל:</b> ${names}</div>`;
              if (isArabicEnabled) {
                const namesAr = cleanContains.map(id => getAllergenDisplayNameAr(id, allergens)).join(', ');
                alBox.innerHTML += `<div style="direction:ltr; text-align:right"><b>يحتوي:</b> ${namesAr}</div>`;
              }
            }
            if (cleanMayContain.length > 0) {
              const names = cleanMayContain.map(id => getAllergenDisplayNameHe(id, allergens)).join(', ');
              alBox.innerHTML += `<div><b style="font-weight:900">עלול להכיל:</b> ${names}</div>`;
              if (isArabicEnabled) {
                const namesAr = cleanMayContain.map(id => getAllergenDisplayNameAr(id, allergens)).join(', ');
                alBox.innerHTML += `<div style="direction:ltr; text-align:right"><b>قد يحتوي:</b> ${namesAr}</div>`;
              }
            }
            panelDiv.appendChild(alBox);
          }

          // 3. Nutrition Information (Table or Linear)
          if (isPrintLabelEnabled) {
            if (isSmallArea) {
              // Linear Format
              const linearNut = document.createElement('div');
              linearNut.style.fontSize = `${fonts.ingredients * 0.8}mm`;
              linearNut.style.border = '0.2mm solid black';
              linearNut.style.padding = '1mm';
              linearNut.style.marginBottom = '2.5mm';
              linearNut.style.lineHeight = '1.2';
              const nutStrings = mandatoryNutrientsList.map(n => {
                const req = NUTRITION_LABELING_REQUIREMENTS.find(r => r.item_he === n.item_he);
                const val = req ? getLabelValue(req, 100) : '0';
                return `${n.labelHe} (${n.unitHe}) ${val}`;
              });
              linearNut.innerHTML = `<strong>סימון תזונתי ל-100 גרם:</strong> ${nutStrings.join('; ')}`;
              panelDiv.appendChild(linearNut);
            } else {
              // Table Format
              const table = document.createElement('table');
              table.style.width = '100%';
              table.style.fontSize = `${fonts.ingredients * 0.9}mm`;
              table.style.borderCollapse = 'collapse';
              table.style.marginBottom = '2.5mm';
              table.style.border = '0.2mm solid black';
              table.innerHTML = `<tr style="border-bottom:0.3mm solid black; background:#f5f5f5;"><th style="text-align:right; padding:0.5mm">סימון תזונתי ${isArabicEnabled ? '/ القيمة الغذائية' : ''}</th><th style="padding:0.5mm">ל-100 גרם</th></tr>`;
              
              mandatoryNutrientsList.forEach(n => {
                const req = NUTRITION_LABELING_REQUIREMENTS.find(r => r.item_he === n.item_he);
                const val = req ? getLabelValue(req, 100) : '0';
                const tr = document.createElement('tr');
                tr.style.borderBottom = '0.1mm solid #eee';
                tr.innerHTML = `<td style="padding:0.3mm">${n.labelHe} (${n.unitHe})</td><td style="text-align:center">${val || '0'}</td>`;
                table.appendChild(tr);
              });
              panelDiv.appendChild(table);
            }
          }

          // 4. Declarations
          if (isPrintDeclarationsEnabled && selectedDeclarations.length > 0) {
             const decsEl = document.createElement('div');
             decsEl.style.fontSize = `${fonts.ingredients * 0.9}mm`;
             decsEl.style.marginBottom = '2.5mm';
             const text = selectedDeclarations.map(id => declarations.find(d => d.id === id)?.text || id).join(', ');
             decsEl.innerHTML = `<strong>הצהרות:</strong> ${text}`;
             panelDiv.appendChild(decsEl);
          }

          // 5. Manufacturer/Importer & Dates (if they fit here or on other panels)
          const infoFooter = document.createElement('div');
          infoFooter.style.marginTop = 'auto';
          
          if (isPrintExpirationEnabled) {
            const prodDate = productionDate ? new Date(productionDate) : new Date();
            let expiryStr = '____';
            let labelType = 'תוקף';
            let prodDateStr = prodDate.toLocaleDateString('he-IL');
            if (isDateOmitedWithImprintText) {
              expiryStr = 'התאריך מוטבע על גבי האריזה';
              prodDateStr = 'התאריך מוטבע על גבי האריזה';
              labelType = bestBeforeDays ? 'עדיף להשתמש לפני' : 'לשימוש עד';
            } else if (useByDays) {
              const d = new Date(prodDate); d.setDate(d.getDate() + useByDays);
              expiryStr = d.toLocaleDateString('he-IL');
              labelType = 'לשימוש עד';
            } else if (bestBeforeDays) {
              const d = new Date(prodDate); d.setDate(d.getDate() + bestBeforeDays);
              expiryStr = d.toLocaleDateString('he-IL');
              labelType = 'עדיף להשתמש לפני';
            }
            const dateEl = document.createElement('div');
            dateEl.style.fontSize = `${fonts.date}mm`;
            dateEl.style.marginBottom = '1mm';
            dateEl.innerHTML = `<b>ייצור:</b> ${prodDateStr} | <b>${labelType}:</b> ${expiryStr}`;
            infoFooter.appendChild(dateEl);
          }

          entities.forEach(e => {
            const div = document.createElement('div');
            div.style.fontSize = `${fonts.info}mm`;
            div.innerText = `${e.type === 'manufacturer' ? 'יצרן: ' : 'משווק: '}${e.name}, ${e.address || ''}`;
            infoFooter.appendChild(div);
          });
          panelDiv.appendChild(infoFooter);

        } else {
          // Secondary Panels (Manufacturer, Expiration)
          
          // Expiration Section
          if (isPrintExpirationEnabled) {
            const expSection = document.createElement('div');
            expSection.style.fontSize = `${fonts.date}mm`;
            expSection.style.marginBottom = '3mm';
            expSection.style.padding = '1mm';
            expSection.style.borderLeft = '1mm solid #eee';
            
            const prodDate = productionDate ? new Date(productionDate) : new Date();
            const dateStr = isDateOmitedWithImprintText ? 'התאריך מוטבע על גבי האריזה' : prodDate.toLocaleDateString('he-IL');
            
            let expiryStr = '____';
            let labelType = 'תוקף';
            if (isDateOmitedWithImprintText) {
              expiryStr = 'התאריך מוטבע על גבי האריזה';
              labelType = bestBeforeDays ? 'עדיף להשתמש לפני' : 'לשימוש עד';
            } else if (useByDays) {
              const d = new Date(prodDate);
              d.setDate(d.getDate() + useByDays);
              expiryStr = d.toLocaleDateString('he-IL');
              labelType = 'לשימוש עד';
            } else if (bestBeforeDays) {
              const d = new Date(prodDate);
              d.setDate(d.getDate() + bestBeforeDays);
              expiryStr = d.toLocaleDateString('he-IL');
              labelType = 'עדיף להשתמש לפני';
            }

            expSection.innerHTML = `
              <div><strong>תאריך ייצור:</strong> ${dateStr}</div>
              <div style="margin-top:1mm"><strong>${labelType}:</strong> ${expiryStr}</div>
            `;
            panelDiv.appendChild(expSection);
          }

          // Manufacturer Info
          const manufacturerSection = document.createElement('div');
          manufacturerSection.style.fontSize = `${fonts.info}mm`;
          manufacturerSection.style.marginTop = 'auto';
          entities.forEach(e => {
            const div = document.createElement('div');
            div.style.marginBottom = '0.5mm';
            div.innerText = `${e.type === 'manufacturer' ? 'יצרן: ' : 'משווק: '}${e.name}, ${e.address || ''}`;
            manufacturerSection.appendChild(div);
          });
          panelDiv.appendChild(manufacturerSection);
        }
        
        // Add panel name indicator (for design context, could be small and semi-transparent)
        const label = document.createElement('div');
        label.style.position = 'absolute';
        label.style.top = '0.5mm';
        label.style.left = '0.5mm';
        label.style.fontSize = '2mm';
        label.style.color = '#ccc';
        label.innerText = panel.name;
        panelDiv.appendChild(label);

        container.appendChild(panelDiv);
      });

      // Unified scale check at the bottom
      const scaleCheck = document.createElement('div');
      scaleCheck.style.position = 'absolute';
      scaleCheck.style.bottom = '1mm';
      scaleCheck.style.left = '5mm';
      scaleCheck.style.width = '50mm';
      scaleCheck.style.borderBottom = '0.5mm solid black';
      scaleCheck.style.fontSize = '2mm';
      scaleCheck.style.textAlign = 'right';
      scaleCheck.innerText = 'קו כיול: 5 ס"מ בדיוק (50 מ"מ)';
      container.appendChild(scaleCheck);

      document.body.appendChild(container);

      const canvas = await html2canvas(container, {
        scale: 4,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        onclone: (clonedDoc) => {
          // Comprehensive override of oklch-based Tailwind base vars so computed styles fallback safely
          const styleOverride = clonedDoc.createElement('style');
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
          const styles = clonedDoc.querySelectorAll('style');
          styles.forEach(s => {
            if (s.textContent?.includes('oklch') || s.textContent?.includes('oklab')) {
              s.textContent = s.textContent
                .replace(/oklch\s*\([^)]+\)/g, '#1e293b')
                .replace(/oklab\s*\([^)]+\)/g, '#1e293b');
            }
          });

          // Inline styles scan & sanitize
          const elementsWithInlineStyle = clonedDoc.querySelectorAll('[style]');
          elementsWithInlineStyle.forEach(el => {
            const styleAttr = el.getAttribute('style') || '';
            if (styleAttr.includes('oklch') || styleAttr.includes('oklab')) {
              el.setAttribute('style', styleAttr
                .replace(/oklch\s*\([^)]+\)/g, '#1e293b')
                .replace(/oklab\s*\([^)]+\)/g, '#1e293b'));
            }
          });

          const links = clonedDoc.getElementsByTagName('link');
          for (let i = links.length - 1; i >= 0; i--) {
            const l = links[i];
            if (l.rel === 'stylesheet') {
              l.remove();
            }
          }

          const cloneContainer = clonedDoc.getElementById('pdf-packaging-1-1');
          if (cloneContainer) {
            cloneContainer.style.position = 'relative';
            cloneContainer.style.top = '0';
            cloneContainer.style.left = '0';
          }
        }
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: totalWidthMm > totalHeightMm ? 'l' : 'p',
        unit: 'mm',
        format: [totalWidthMm, totalHeightMm]
      });

      pdf.addImage(imgData, 'PNG', 0, 0, totalWidthMm, totalHeightMm);
      pdf.save(`אריזה_מלאה_1-1_${recipeName}_${Date.now()}.pdf`);
      document.body.removeChild(container);
    } catch (error) {
      console.error('Error in packaging 1:1 PDF:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportThermalStickerPDF = async () => {
    setIsSaving(true);
    try {
      const html2canvas = (await import('html2canvas')).default;
      const { jsPDF } = await import('jspdf');

      // Create a temporary container styled exactly as an elegant 100x150 mm direct thermal sticker
      const container = document.createElement('div');
      container.setAttribute('id', 'thermal-sticker-export-container');
      container.style.position = 'absolute';
      container.style.left = '-9999px';
      container.style.top = '0';
      container.style.width = '100mm';
      container.style.height = '150mm';
      container.style.padding = '4mm';
      container.style.boxSizing = 'border-box';
      container.style.background = 'white';
      container.style.color = 'black';
      container.style.fontFamily = 'Arial, sans-serif';
      container.style.direction = 'rtl';
      container.style.border = '0.4mm solid black';
      container.style.display = 'flex';
      container.style.flexDirection = 'column';
      container.style.justifyContent = 'space-between';
      container.style.alignItems = 'stretch';
      container.style.overflow = 'hidden';

      // Assemble content inside container
      // 1. Header (Name, Arabic, Weight)
      const headerHtml = `
        <div style="border-bottom: 2px solid black; padding-bottom: 2mm; margin-bottom: 2mm; text-align: right;">
          <h1 style="font-size: 13pt; font-weight: 900; margin: 0; color: black; line-height: 1.2;">
            ${recipeName || 'שם מוצר'}
          </h1>
          ${isArabicEnabledProp && arabicName ? `
            <h2 style="font-size: 10pt; font-weight: bold; margin: 1mm 0 0 0; color: #444; line-height: 1.2;">
              ${arabicName}
            </h2>
          ` : ''}
          <div style="font-size: 9.5pt; font-weight: bold; margin-top: 2mm; color: black;">
            תכולה נטו: ${netWeight || totalWeight || 0} ${isLiquid ? 'מ"ל' : 'גרם'}
          </div>
        </div>
      `;

      // 2. Ingredients & allergen lists
      let ingredientsContent = '';
      if (ingredients && ingredients.length > 0 && isPrintIngredientsEnabled) {
        const ingredientsText = ingredients.map((ing, idx) => {
          // Check if this ingredient contains any of the selected "contains" allergens
          const isAllergen = allergens && allergens.some(a => {
            if (!containsAllergens || !containsAllergens.includes(a.id!)) return false;
            const usage = allergenUsage?.[a.id!];
            return usage?.contains.has(ing.nameHe);
          });

          const qidBase = netWeight || totalWeight || 1;
          const qidPct = Math.round((ing.weight / qidBase) * 100);
          const isQidNeeded = isIngredientInProductName ? isIngredientInProductName(ing.nameHe) : false;
          const qidValue = isQidNeeded ? ` (${qidPct}%)` : '';

          return `<span style="font-weight: ${isAllergen ? 'bold' : 'normal'}">${ing.nameHe}${qidValue}${idx < ingredients.length - 1 ? ', ' : '.'}</span>`;
        }).join('');

        ingredientsContent += `
          <div style="font-size: 7.5pt; line-height: 1.3; margin-bottom: 2mm; word-break: break-all;">
            <strong style="font-size: 8pt;">רכיבים:</strong> ${ingredientsText}
          </div>
        `;
      }

      // Allergens
      let allergensContent = '';
      if (isPrintAllergensEnabled && ((containsAllergens && containsAllergens.length > 0) || (mayContainAllergens && mayContainAllergens.length > 0))) {
        allergensContent += `<div style="font-size: 7.5pt; line-height: 1.3; margin-bottom: 2mm; border-top: 0.1mm solid #000; padding-top: 1mm;">`;
        if (containsAllergens && containsAllergens.length > 0) {
          const names = containsAllergens.map(id => {
            const allergen = allergens?.find(a => a.id === id);
            return allergen?.name_he || id;
          }).join(', ');
          allergensContent += `<div><strong>מכיל:</strong> ${names}.</div>`;
        }
        if (mayContainAllergens && mayContainAllergens.length > 0) {
          const names = mayContainAllergens.map(id => {
            const allergen = allergens?.find(a => a.id === id);
            return allergen?.name_he || id;
          }).join(', ');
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
      let nutritionTableHtml = '';
      if (isPrintLabelEnabled) {
        const rowsHtml = allDisplayItems.map((req, idx) => {
          const val100 = getLabelValue(req as LabelRequirement, 100);
          if (val100 === null) return '';

          const unitHe = translateUnit ? translateUnit(req.unit) : req.unit;
          let indent = '0';
          let prefix = '';

          if (req.is_child) {
            indent = '2mm';
            const idx_in_all = allDisplayItems.findIndex(item => item.item_he === req.item_he);
            const prevItems = allDisplayItems.slice(0, idx_in_all).reverse();
            const parent = prevItems.find(item => !item.is_child);
            const isFirstChild = !prevItems[0]?.is_child;
            
            if (isFirstChild && parent) {
              const parentName = String(parent.item_he);
              prefix = parentName.includes('פחמימות') ? 'מתוכן:' : 'מתוכם:';
            }
          }

          return `
            <tr style="border-bottom: 0.1mm solid black; font-weight: ${req.is_child ? 'normal' : 'bold'}; font-size: 7.5pt;">
              <td style="padding: 0.5mm 1mm; text-align: right; display: flex; flex-direction: column; padding-right: ${indent !== '0' ? '3mm' : '1mm'}">
                ${prefix ? `<span style="font-weight: bold; font-size: 7pt; margin-bottom: 0.5mm;">${prefix}</span>` : ''}
                <span>${req.item_he}${unitHe ? ` (${unitHe})` : ''}</span>
              </td>
              <td style="padding: 0.5mm 1mm; text-align: center; border-left: 0.1mm solid black;">
                ${val100}
              </td>
            </tr>
          `;
        }).join('');

        nutritionTableHtml = `
          <div style="border: 0.3mm solid black; margin-bottom: 2mm;">
            <div style="background-color: #f0f0f0; font-size: 7.5pt; font-weight: bold; text-align: center; padding: 0.8mm; border-bottom: 0.3mm solid black;">
              סימון תזונתי ב-100 גרם מזון
              ${isArabicEnabledProp ? '<br/><span style="font-size: 6.5pt; font-weight: normal;">بطاقة المعلومات الغذائية في 100 غرام</span>' : ''}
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
      let warningsAndDeclarationsHtml = '';
      
      // Categorize warnings and other info
      const warningKeywords = ['אזהרה', 'חנק', 'סכנה', 'تحذير'];
      const kosherKeywords = ['כשר', 'חלבי', 'פרווה', 'בשרי', 'רבנות', 'בד"צ', 'חוג', 'השגחת', 'מהדרין'];
      const shelfLifeKeywords = ['קירור', 'הקפאה', 'יבש', 'מוצל', 'פתיחה', 'תאריך', 'תוקף', 'אחסון', 'טמפרטורה', 'סגור'];

      const warningsList: string[] = [];
      const kosherList: string[] = [];
      const configDeclarationsList: string[] = [];

      selectedDeclarations.forEach(id => {
        const decl = declarations?.find(d => d.id === id);
        let text = decl?.text || id;
        
        const CHOKING_HAZARD_HE = 'אזהרה: סכנת חנק לילדים מתחת לגיל 5';
        const CHOKING_HAZARD_AR = 'تحذير: خطر الاختناق للأطفال دون سن 5 سنوات';
        
        if (text === CHOKING_HAZARD_HE) {
          text = `${text} / ${CHOKING_HAZARD_AR}`;
        }

        if (warningKeywords.some(kw => text.includes(kw))) {
          warningsList.push(text);
        } else if (kosherKeywords.some(kw => text.includes(kw))) {
          kosherList.push(text);
        } else if (!shelfLifeKeywords.some(kw => text.includes(kw))) {
          configDeclarationsList.push(text);
        }
      });

      // Assemble framed warnings (thick black border)
      let chokingOrStrictWarningBox = '';
      if (warningsList.length > 0) {
        chokingOrStrictWarningBox = `
          <div style="border: 0.6mm solid black; padding: 1mm; margin-bottom: 2mm; text-align: center; font-weight: 900; font-size: 8pt; background-color: white;">
            ⚠️ אזהרה: ${warningsList.join(', ')}
          </div>
        `;
      }

      // Storage & Shelf life warnings
      let shelfLifeText = '';
      if (isPrintExpirationEnabled) {
        const prodDate = productionDate ? new Date(productionDate) : new Date();
        const addDays = (date: Date, days: number) => {
          const result = new Date(date);
          result.setDate(result.getDate() + days);
          return result.toLocaleDateString('he-IL');
        };

        const hasUseBy = useByDays && useByDays > 0;
        const hasBestBefore = bestBeforeDays && bestBeforeDays > 0;

        let shelfLifeDeclarations = selectedDeclarations
          .map(id => declarations?.find(d => d.id === id)?.text || id)
          .filter(text => shelfLifeKeywords.some(kw => text.includes(kw)));

        if (shelfLifeAfterOpeningDays && shelfLifeAfterOpeningDays > 0) {
          const openingText = `מומלץ לצרוך בתוך ${shelfLifeAfterOpeningDays} ימים מהפתיחה`;
          if (!shelfLifeDeclarations.includes(openingText)) shelfLifeDeclarations.push(openingText);
        }

        const uniqueDecs = Array.from(new Set(shelfLifeDeclarations));
        const conditionText = uniqueDecs.length > 0 ? `<div style="margin-top: 0.5mm;"><strong>אחסון:</strong> ${uniqueDecs.join(', ')}.</div>` : '';

        shelfLifeText = `
          <div style="font-size: 7.5pt; line-height: 1.3; border-top: 0.1mm dashed black; padding-top: 1mm; margin-bottom: 2mm;">
            <div><strong>תאריך ייצור:</strong> ${isDateOmitedWithImprintText ? 'התאריך מוטבע על גבי האריזה' : prodDate.toLocaleDateString('he-IL')}</div>
            <div>
              ${isDateOmitedWithImprintText ? `
                ${hasBestBefore ? `
                  <strong>עדיף להשתמש לפני:</strong> <span style="font-weight: bold;">התאריך מוטבע על גבי האריזה</span>
                ` : `
                  <strong>לשימוש עד:</strong> <span style="font-weight: bold;">התאריך מוטבע על גבי האריזה</span>
                `}
              ` : hasUseBy ? `
                <strong>לשימוש עד:</strong> <span style="font-weight: 900; text-decoration: underline;">${addDays(prodDate, useByDays)}</span>
              ` : hasBestBefore ? `
                <strong>עדיף להשתמש לפני:</strong> <span style="font-weight: bold; text-decoration: underline;">${addDays(prodDate, bestBeforeDays)}</span>
              ` : `
                <strong>לשימוש עד:</strong> ____
              `}
            </div>
            ${conditionText}
          </div>
        `;
      }

      // Kosher info rendering
      let kosherSectionHtml = '';
      let typeText = '';
      if (kosherType === 'parve') typeText = 'פרווה';
      if (kosherType === 'dairy') typeText = 'חלבי';
      if (kosherType === 'meat') typeText = 'בשרי';

      const hasCerts = kosherCertifications && kosherCertifications.length > 0;
      const hasType = !!kosherType;

      if (isPrintKosherEnabled && (hasCerts || hasType)) {
        kosherSectionHtml = `
          <div style="font-size: 7.5pt; border-top: 0.1mm solid black; padding-top: 1mm; margin-bottom: 1.5mm;">
            <strong>כשרות:</strong> ${typeText ? `<span style="font-weight: 900; border: 0.1mm solid black; padding: 0.1mm 1.5mm; margin-left: 1.5mm; font-size: 7pt; display: inline-block;">כשר ${typeText}</span>` : ''}
            ${hasCerts ? `<span style="font-style: italic;">${kosherCertifications.join(', ')}</span>` : ''}
          </div>
        `;
      }

      // Manufacturer Info
      let manufacturerHtml = '';
      if (entities && entities.length > 0 && isPrintEntitiesEnabled) {
        manufacturerHtml = `
          <div style="font-size: 7pt; line-height: 1.3; color: black; border-top: 0.1mm solid black; padding-top: 1mm; margin-bottom: 1mm;">
            ${entities.map(e => {
              let typeLabel = 'יצרן';
              if (e.type === 'distributor') typeLabel = 'משווק';
              if (e.type === 'distributor_for') typeLabel = 'משווק עבור';
              if (e.type === 'importer') typeLabel = 'יבואן';
              if (e.type === 'producer') typeLabel = 'מיוצר ע"י';
              return `<div><strong>${typeLabel}:</strong> ${e.nameHe || 'שם פירמה'}, ${e.addressHe || 'כתובת'}</div>`;
            }).join('')}
          </div>
        `;
      }

      // Other miscellaneous labels
      let otherDeclarationsHtml = '';
      if (configDeclarationsList.length > 0) {
        otherDeclarationsHtml = `
          <div style="font-size: 7pt; line-height: 1.2; margin-bottom: 1.5mm;">
            <strong>הצהרות נוספות:</strong> ${configDeclarationsList.join(', ')}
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
        backgroundColor: '#ffffff',
        onclone: (clonedDoc) => {
          const elem = clonedDoc.getElementById('thermal-sticker-export-container');
          if (elem) {
            elem.style.left = '0';
          }

          // Comprehensive override of oklch-based Tailwind base vars so computed styles fallback safely
          const styleOverride = clonedDoc.createElement('style');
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
          const styles = clonedDoc.querySelectorAll('style');
          styles.forEach(s => {
            if (s.textContent?.includes('oklch') || s.textContent?.includes('oklab')) {
              s.textContent = s.textContent
                .replace(/oklch\s*\([^)]+\)/g, '#1e293b')
                .replace(/oklab\s*\([^)]+\)/g, '#1e293b');
            }
          });

          // Inline styles scan & sanitize
          const elementsWithInlineStyle = clonedDoc.querySelectorAll('[style]');
          elementsWithInlineStyle.forEach(el => {
            const styleAttr = el.getAttribute('style') || '';
            if (styleAttr.includes('oklch') || styleAttr.includes('oklab')) {
              el.setAttribute('style', styleAttr
                .replace(/oklch\s*\([^)]+\)/g, '#1e293b')
                .replace(/oklab\s*\([^)]+\)/g, '#1e293b'));
            }
          });

          const links = clonedDoc.getElementsByTagName('link');
          for (let i = links.length - 1; i >= 0; i--) {
            const l = links[i];
            if (l.rel === 'stylesheet') {
              l.remove();
            }
          }
        }
      });

      const imgData = canvas.toDataURL('image/jpeg', 1.0); // Maximum quality JPEG for crisp thermal output
      
      const pdf = new jsPDF({
        orientation: 'p',
        unit: 'mm',
        format: [100, 150]
      });

      pdf.addImage(imgData, 'JPEG', 0, 0, 100, 150);
      pdf.save(`מדבקה_טרמית_${recipeName || 'תווית'}_100x150.pdf`);

      document.body.removeChild(container);
    } catch (error) {
      console.error('Error generating thermal sticker:', error);
    } finally {
      setIsSaving(false);
    }
  };

  // React SVG ref for serialization
  const svgRef = useRef<SVGSVGElement>(null);

  const handleDownloadSVG = () => {
    if (!svgRef.current) return;
    try {
      const serializer = new XMLSerializer();
      let source = serializer.serializeToString(svgRef.current);
      
      // Auto-inject missing xmlns and xmlns:xlink declarations to make it standalone compliant
      if (!source.match(/^<svg[^>]+xmlns="http:\/\/www\.w3\.org\/2000\/svg"/)) {
        source = source.replace(/^<svg/, '<svg xmlns="http://www.w3.org/2000/svg"');
      }
      if (!source.match(/^<svg[^>]+"http:\/\/www\.w3\.org\/1999\/xlink"/)) {
        source = source.replace(/^<svg/, '<svg xmlns:xlink="http://www.w3.org/1999/xlink"');
      }
      
      // Standalone SVG header definition
      source = '<?xml version="1.0" encoding="utf-8" standalone="no"?>\r\n' + source;
      
      const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `תווית_סימון_תזונתי_${recipeName || 'מדבקה'}.svg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Error generating SVG download:', err);
    }
  };

  const renderInteractiveSvgLabel = () => {
    // Holder variables for nested HTML foreignObject use
    let sortedItemsText = '';
    let allergenTextBody = '';
    let kosherLinesCombinedText = '';
    let combinedEntitiesText = '';
    let expLinesCombined = '';
    const warningList: string[] = [];
    const othersList: string[] = [];

    // 1. Text wrapping helper for Hebrew/Arabic texts in SVG
    const wrapText = (text: string, maxChars: number = 65): string[] => {
      const words = text.split(' ');
      const lines: string[] = [];
      let currentLine = '';
      for (const word of words) {
        if ((currentLine + ' ' + word).trim().length > maxChars) {
          if (currentLine) lines.push(currentLine.trim());
          currentLine = word;
        } else {
          currentLine = (currentLine + ' ' + word).trim();
        }
      }
      if (currentLine) lines.push(currentLine.trim());
      return lines;
    };

    // 2. Compute dynamic layout heights
    let currentY = 40;
    
    // Header Y coordinates
    const headerTitleY = currentY;
    currentY += 35;
    
    let headerArY = 0;
    if (isArabicEnabled && arabicName) {
      headerArY = currentY;
      currentY += 25;
    }
    
    const headerWeightY = currentY;
    currentY += 45; // space under weight card (adjusted to 45 for perfect clearance)
    
    // Ingredients List
    let ingredientsLines: string[] = [];
    let ingredientsY = 0;
    const showIngredients = isPrintIngredientsEnabled && ingredients && ingredients.length > 0;
    if (showIngredients) {
      const labelIngredients = ingredients.filter(ing => ing.showOnLabel !== false);
      if (labelIngredients.length > 0) {
        const processedGroups: any[] = [];
        const additiveGroups: Record<string, RecipeIngredient[]> = {};
        
        labelIngredients.forEach(ing => {
          if (ing.isAdditive) {
            const role = ing.technologicalRole || 'תוסף מזון';
            if (!additiveGroups[role]) additiveGroups[role] = [];
            additiveGroups[role].push(ing);
          } else {
            const isAllergen = Object.values(allergenUsage || {}).some((usage: any) => usage.contains?.has(ing.nameHe));
            const needsQid = isIngredientInProductName ? isIngredientInProductName(ing.nameHe) : false;
            const qidBase = netWeight && netWeight > 0 ? netWeight : totalWeight;
            const qidPct = Math.round((ing.weight / (qidBase || 1)) * 100);
            const qidValue = needsQid ? ` (${qidPct}%)` : '';
            
            let subText = '';
            if (ing.subIngredients && ing.subIngredients.length > 0) {
              subText = ` (${ing.subIngredients.map(s => s.nameHe).join(', ')})`;
            }
            
            processedGroups.push({
              text: `${ing.nameHe}${qidValue}${subText}`,
              isAllergen,
              weight: ing.weight
            });
          }
        });
        
        Object.entries(additiveGroups).forEach(([role, group], idx) => {
          const names = group.map(ing => {
            const cleanName = ing.nameHe.includes(' - ') ? ing.nameHe.split(' - ')[1] : ing.nameHe;
            const eNum = ing.eNumber ? ` ${ing.eNumber}` : '';
            return `${cleanName}${eNum}`;
          }).join(', ');
          
          const isAnyAllergen = group.some(ing => Object.values(allergenUsage || {}).some((usage: any) => usage.contains?.has(ing.nameHe)));
          const combinedWeight = group.reduce((sum, ing) => sum + ing.weight, 0);
          
          processedGroups.push({
            text: `${role} (${names})`,
            isAllergen: isAnyAllergen,
            weight: combinedWeight
          });
        });
        
        const sortedItems = processedGroups.sort((a, b) => b.weight - a.weight);
        sortedItemsText = sortedItems.map(item => item.text).join(', ');
        const ingredientsTextCombined = 'רכיבים: ' + sortedItemsText;
        ingredientsLines = wrapText(ingredientsTextCombined, 60);
        ingredientsY = currentY;
        currentY += (ingredientsLines.length * 20) + 20;
      }
    }
    
    // Allergens List
    let allergenLines: string[] = [];
    let allergensY = 0;
    const showAllergens = isPrintAllergensEnabled && (containsAllergens || mayContainAllergens);
    if (showAllergens) {
      const cleanContains = resolveLabelAllergenIds(containsAllergens, recipeName);
      const cleanMayContain = resolveLabelAllergenIds(mayContainAllergens, recipeName);
      if (cleanContains.length > 0 || cleanMayContain.length > 0) {
        const getNames = (ids: string[]) => ids.map(id => getAllergenDisplayNameHe(id, allergens)).join(', ');
        
        let arrText: string[] = [];
        if (cleanContains.length > 0) {
          arrText.push(`מכיל: ${getNames(cleanContains)}`);
        }
        if (cleanMayContain.length > 0) {
          arrText.push(`עלול להכיל: ${getNames(cleanMayContain)}`);
        }
        allergenTextBody = arrText.join(' | ');
        const combinedAllergensText = 'מידע על אלרגנים: ' + allergenTextBody;
        allergenLines = wrapText(combinedAllergensText, 60);
        allergensY = currentY;
        currentY += (allergenLines.length * 20) + 20;
      }
    }
    
    // Outer separator line before facts table
    let separatorBeforeTableY = 0;
    if (showIngredients || showAllergens) {
      separatorBeforeTableY = currentY;
      currentY += 20;
    }
    
    // Nutrition facts table
    let tableY = 0;
    let tableHeight = 0;
    let rowsY: number[] = [];
    const showTable = isPrintLabelEnabled;
    const activeDisplayRows = allDisplayItems.filter(req => getLabelValue(req as LabelRequirement, 100) !== null);

    if (showTable) {
      tableY = currentY;
      const tHeaderHeight = 0; // Removed top redundant header block as per user request
      const colHeaderHeight = 35; // columns
      const rowHeight = isArabicEnabled ? 36 : 28;
      
      tableHeight = tHeaderHeight + colHeaderHeight + (activeDisplayRows.length * rowHeight) + 15;
      
      let tempY = tableY + tHeaderHeight + colHeaderHeight;
      allDisplayItems.map((req) => {
        const val100 = getLabelValue(req as LabelRequirement, 100);
        if (val100 !== null) {
          rowsY.push(tempY);
          tempY += rowHeight;
        } else {
          rowsY.push(-1);
        }
      });
      
      currentY += tableHeight + 25;
    }
    
    // Red Warning and Green stamps
    let stampsY = 0;
    const showSugar = fopSugarOverride !== null ? fopSugarOverride : sysHighSugar;
    const showSodium = fopSodiumOverride !== null ? fopSodiumOverride : sysHighSodium;
    const showSatFat = fopSatFatOverride !== null ? fopSatFatOverride : sysHighSatFat;
    const showGreen = fopGreenSelected;
    const hasStamps = showSugar || showSodium || showSatFat || showGreen;
    if (hasStamps) {
      stampsY = currentY;
      currentY += 160;
    }
    
    // Kosher
    let kosherY = 0;
    let kosherLines: string[] = [];
    const showKosher = isPrintKosherEnabled && (kosherCertifications?.length > 0 || !!kosherType);
    if (showKosher) {
      kosherY = currentY;
      let typeText = '';
      if (kosherType === 'parve') typeText = 'כשר פרווה';
      if (kosherType === 'dairy') typeText = 'כשר חלבי';
      if (kosherType === 'meat') typeText = 'כשר בשרי';
      
      let kosherTextCombined = typeText ? `כשרות: ${typeText}` : 'כשרות:';
      if (kosherCertifications && kosherCertifications.length > 0) {
        kosherTextCombined += ` (${kosherCertifications.join(', ')})`;
      }
      kosherLinesCombinedText = kosherTextCombined;
      kosherLines = wrapText(kosherTextCombined, 60);
      currentY += (kosherLines.length * 20) + 20;
    }
    
    // Manufacturer
    let manufacturerY = 0;
    let manufacturerLines: string[] = [];
    const showEntities = isPrintEntitiesEnabled && entities && entities.length > 0;
    if (showEntities) {
      manufacturerY = currentY;
      const entityTexts: string[] = [];
      entities.forEach(e => {
        let typeLabel = '';
        switch (e.type) {
          case 'manufacturer': typeLabel = 'יצרן'; break;
          case 'marketer': typeLabel = 'משווק'; break;
          case 'importer': typeLabel = 'יבואן'; break;
          case 'packer': typeLabel = 'אורז'; break;
          case 'origin': typeLabel = 'ארץ ייצור'; break;
          default: typeLabel = 'מידע נוסף';
        }
        entityTexts.push(`${typeLabel}: ${e.name}${e.address ? `, ${e.address}` : ''}`);
      });
      combinedEntitiesText = 'פרטי עסק: ' + entityTexts.join(' | ');
      manufacturerLines = wrapText(combinedEntitiesText, 60);
      currentY += (manufacturerLines.length * 20) + 20;
    }

    // Expiration Details & Shelf Life
    let expirationY = 0;
    let expirationLines: string[] = [];
    const showExpiration = isPrintExpirationEnabled;
    if (showExpiration) {
      expirationY = currentY;
      const prodDateStr = isDateOmitedWithImprintText ? 'התאריך מוטבע על גבי האריזה' : (productionDate ? new Date(productionDate).toLocaleDateString('he-IL') : new Date().toLocaleDateString('he-IL'));
      const prodDateObj = productionDate ? new Date(productionDate) : new Date();
      
      const addDays = (date: Date, days: number) => {
        const result = new Date(date);
        result.setDate(result.getDate() + days);
        return result.toLocaleDateString('he-IL');
      };
      
      let expText = '';
      if (isDateOmitedWithImprintText) {
        if (bestBeforeDays && bestBeforeDays > 0) {
          expText = 'עדיף להשתמש לפני: התאריך מוטבע על גבי האריזה';
        } else {
          expText = 'לשימוש עד: התאריך מוטבע על גבי האריזה';
        }
      } else if (useByDays && useByDays > 0) {
        expText = `לשימוש עד: ${addDays(prodDateObj, useByDays)}`;
      } else if (bestBeforeDays && bestBeforeDays > 0) {
        expText = `עדיף להשתמש לפני: ${addDays(prodDateObj, bestBeforeDays)}`;
      } else {
        expText = 'לשימוש עד: ____';
      }
      
      expLinesCombined = `תאריך ייצור: ${prodDateStr} | ${expText}`;
      
      // shelf life details
      const shelfLifeKeywordsDef = ['קירור', 'הקפאה', 'יבש', 'מוצל', 'פתיחה', 'תאריך', 'תוקף', 'אחסון', 'טמפרטורה', 'סגור'];
      let shelfLifeDeclarations = selectedDeclarations
        .map(id => declarations.find(d => d.id === id)?.text || id)
        .filter(text => shelfLifeKeywordsDef.some(kw => text.includes(kw)));
        
      if (shelfLifeAfterOpeningDays && shelfLifeAfterOpeningDays > 0) {
        shelfLifeDeclarations.push(`מומלץ לצרוך בתוך ${shelfLifeAfterOpeningDays} ימים מהפתיחה`);
      }
      if (shelfLifeAiRecommendation?.recommended_declarations) {
        shelfLifeAiRecommendation.recommended_declarations.forEach(dec => {
          if (!shelfLifeDeclarations.includes(dec)) shelfLifeDeclarations.push(dec);
        });
      }
      
      const uniqueDecs = Array.from(new Set(shelfLifeDeclarations));
      if (uniqueDecs.length > 0) {
        expLinesCombined += ` | תנאי אחסון: ${uniqueDecs.join(', ')}`;
      }
      
      expirationLines = wrapText(expLinesCombined, 60);
      currentY += (expirationLines.length * 20) + 20;
    }

    // Warnings and declarations
    const showDeclarations = isPrintDeclarationsEnabled && selectedDeclarations && selectedDeclarations.length > 0;
    if (showDeclarations) {
      const warningKeywords = ['אזהרה', 'חנק', 'סכנה', 'تحذير'];
      const kosherKeywords = ['כשר', 'חלבי', 'פרווה', 'בשרי', 'רבנות', 'בד"צ', 'חוג', 'השגחת', 'מהדרין'];
      const shelfLifeKeywords = ['קירור', 'הקפאה', 'יבש', 'מוצל', 'פתיחה', 'תאריך', 'תוקף', 'אחסון', 'טמפרטורה', 'סגור'];
      
      warningList.length = 0;
      othersList.length = 0;
      
      selectedDeclarations.forEach(id => {
        const decl = declarations.find(d => d.id === id);
        let text = decl?.text || id;
        if (text === 'אזהרה: סכנת חנק לילדים מתחת לגיל 5') {
          text = `${text} / تحذير: خطر الاختناق للأطفال دون سن 5 سنوات`;
        }
        
        if (warningKeywords.some(kw => text.includes(kw))) {
          warningList.push(text);
        } else if (!kosherKeywords.some(kw => text.includes(kw)) && !shelfLifeKeywords.some(kw => text.includes(kw))) {
          othersList.push(text);
        }
      });

      // Account for warnings container height in svgHeight (approx 20px per item + 35px padding/margin)
      if (warningList.length > 0) {
        currentY += (warningList.length * 20) + 35;
      }

      // Account for additional declarations wrapping height in svgHeight (approx 20px per wrapped line + 15px margin)
      if (othersList.length > 0) {
        const othersTextCombined = 'הצהרות נוספות: ' + othersList.join(', ');
        const wrappedOthers = wrapText(othersTextCombined, 55);
        currentY += (wrappedOthers.length * 20) + 20;
      }
    }

    const svgHeight = currentY + 110;

    const markup = (
      <div 
        className="relative border border-stone-200 bg-white rounded-3xl p-6 sm:p-8 flex flex-col items-center shadow-lg select-none"
        style={{
          width: `${baseWidth}px`,
          maxWidth: '100%',
          boxSizing: 'border-box'
        }}
      >
        {/* SVG Wrapper */}
        <div 
          className="w-full flex justify-center"
          style={{
            width: '100%',
            height: 'auto',
          }}
        >
          <svg
            ref={svgRef}
            width="100%"
            viewBox={`0 0 ${baseWidth} ${svgHeight}`}
            fill="none"
            dir="ltr"
            className="w-full h-auto drop-shadow-sm font-sans"
            style={{
              fontFamily: "'Rubik', 'Inter', system-ui, -apple-system, sans-serif",
              backgroundColor: '#ffffff'
            }}
          >
            {/* Embedded styles for standalone export and vector rendering engines */}
            <style>
              {`
                @import url('https://fonts.googleapis.com/css2?family=Rubik:wght@400;500;700;900&family=Inter:wght@400;700;900&display=swap');
                .svg-sticker-wrapper {
                  direction: rtl;
                  font-family: 'Rubik', 'Inter', system-ui, -apple-system, sans-serif;
                  background-color: #ffffff;
                  border: 3.5px solid #000000;
                  border-radius: 12px;
                  padding: 24px 24px 15px 24px;
                  box-sizing: border-box;
                  width: 100%;
                  height: auto;
                  min-height: 100%;
                  display: flex;
                  flex-direction: column;
                  color: #000000;
                }
                .svg-sticker-wrapper > * {
                  flex-shrink: 0;
                }
                .svg-sticker-title {
                  font-size: 24px;
                  font-weight: 900;
                  color: #000000;
                  text-align: center;
                  margin: 0;
                  margin-bottom: 6px;
                }
                .svg-sticker-title-ar {
                  font-size: 16px;
                  font-weight: 700;
                  color: #666666;
                  text-align: center;
                  margin: 0;
                  margin-bottom: 8px;
                }
                .svg-sticker-weight {
                  font-size: 14px;
                  font-weight: 700;
                  color: #333333;
                  text-align: center;
                  margin: 0;
                  margin-bottom: 12px;
                }
                .svg-sticker-hr {
                  border: none;
                  border-top: 1.5px solid #000000;
                  margin: 12px 0;
                }
                .svg-sticker-hr-thin {
                  border: none;
                  border-top: 1px solid #000000;
                  margin: 10px 0;
                }
                .svg-sticker-text-block {
                  font-size: 11px;
                  color: #111111;
                  line-height: 1.6;
                  text-align: right;
                  margin-bottom: 10px;
                }
                .svg-sticker-table-container {
                  border: 2px solid #000000;
                  border-radius: 6px;
                  overflow: hidden;
                  margin-bottom: 15px;
                  width: 100%;
                }
                .svg-sticker-table {
                  width: 100%;
                  border-collapse: collapse;
                }
                .svg-sticker-table-header {
                  background-color: #fbfbfb;
                  border-bottom: 1.5px solid #000000;
                  padding: 10px 15px;
                  text-align: right;
                  box-sizing: border-box;
                }
                .svg-sticker-table-header-flex {
                  display: flex;
                  justify-content: space-between;
                  align-items: center;
                  font-size: 14px;
                  font-weight: 900;
                  color: #000000;
                }
                .svg-sticker-table-header-ar {
                  font-size: 11px;
                  font-weight: 700;
                  color: #475569;
                }
                .svg-sticker-col-header-tr {
                  border-bottom: 2.5px solid #000000;
                  background-color: #ffffff;
                }
                .svg-sticker-col-header-th-label {
                  padding: 8px 12px;
                  text-align: right;
                  font-size: 11px;
                  font-weight: 900;
                  color: #000000;
                  border-left: 1.5px solid #000000;
                }
                .svg-sticker-col-header-th-val {
                  padding: 8px 12px;
                  text-align: center;
                  font-size: 11px;
                  font-weight: 900;
                  color: #000000;
                  border-left: 0.75px solid #cccccc;
                }
                .svg-sticker-row-td-label {
                  padding: 6px 12px;
                  text-align: right;
                  border-left: 1.5px solid #000000;
                  vertical-align: middle;
                }
                .svg-sticker-row-td-val {
                  padding: 6px 12px;
                  text-align: center;
                  font-size: 11px;
                  color: #000000;
                  border-left: 0.75px solid #cccccc;
                  vertical-align: middle;
                }
                .svg-sticker-stamps-container {
                  display: flex;
                  justify-content: center;
                  align-items: center;
                  gap: 15px;
                  margin: 15px 0;
                  flex-wrap: wrap;
                }
                .svg-sticker-stamps-container svg {
                  width: 100% !important;
                  height: 100% !important;
                  display: block;
                }
                .svg-sticker-green-text {
                  font-size: 11px;
                  font-weight: bold;
                  font-style: italic;
                  color: #047857;
                  text-align: right;
                  line-height: 1.5;
                  margin-bottom: 8px;
                }
                .svg-sticker-gray-text {
                  font-size: 11px;
                  color: #475569;
                  text-align: right;
                  line-height: 1.5;
                  margin-bottom: 8px;
                }
                .svg-sticker-dark-text {
                  font-size: 11px;
                  font-weight: bold;
                  color: #222222;
                  text-align: right;
                  line-height: 1.5;
                  margin-bottom: 8px;
                }
                .svg-sticker-warning-box {
                  background-color: #FFF7F7;
                  border: 1.5px solid #ef4444;
                  border-radius: 6px;
                  padding: 10px 15px;
                  margin-bottom: 12px;
                  text-align: right;
                }
                .svg-sticker-warning-line {
                  font-size: 11px;
                  font-weight: bold;
                  color: #b91c1c;
                  line-height: 1.5;
                }
                .svg-sticker-footer {
                  font-size: 9px;
                  font-style: italic;
                  color: #999999;
                  text-align: center;
                  margin-top: auto;
                  padding-top: 15px;
                }
              `}
            </style>

            <foreignObject x="0" y="0" width={baseWidth} height={svgHeight}>
              <div xmlns="http://www.w3.org/1999/xhtml" className="svg-sticker-wrapper">
                
                {/* Header Title */}
                <h1 className="svg-sticker-title">{recipeName}</h1>
                
                {/* Arabic Name if enabled */}
                {isArabicEnabled && arabicName && (
                  <h2 className="svg-sticker-title-ar">{arabicName}</h2>
                )}
                
                {/* Net Weight Display */}
                <div className="svg-sticker-weight">
                  תכולה נטו: {netWeight || totalWeight} {isLiquid ? 'מ"ל' : 'גרם'}
                </div>
                
                <hr className="svg-sticker-hr" />
                
                {/* Ingredients Rendering */}
                {showIngredients && sortedItemsText && (
                  <div className="svg-sticker-text-block">
                    <strong>רכיבים: </strong>
                    <span>{sortedItemsText}</span>
                  </div>
                )}
                
                {/* Allergens Rendering */}
                {showAllergens && allergenTextBody && (
                  <div className="svg-sticker-text-block">
                    <strong>מידע על אלרגנים: </strong>
                    <span>{allergenTextBody}</span>
                  </div>
                )}
                
                {/* Separator line if ingredients or allergens are printed */}
                {(showIngredients || showAllergens) && <hr className="svg-sticker-hr-thin" />}
                
                {/* Dual Column/Multi column Nutrition Fact Table */}
                {showTable && (
                  <div className="svg-sticker-table-container">
                    <table className="svg-sticker-table">
                      <thead>
                        <tr className="svg-sticker-col-header-tr">
                          <th className="svg-sticker-col-header-th-label">סימון תזונתי</th>
                          {displayServingSizes.map((item, colIdx) => (
                            <th key={`col-th-${colIdx}`} className="svg-sticker-col-header-th-val">
                              {item.label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      
                      <tbody>
                        {activeDisplayRows.map((req, itemIdx) => {
                          const nutrient = ALL_NUTRIENTS.find(n => n.labelHe === req.item_he);
                          const labelAr = nutrient?.labelAr;
                          const unitHe = translateUnit(req.unit);
                          const labelHeStr = String(req.item_he).includes(`(${unitHe})`) ? String(req.item_he) : `${req.item_he}${unitHe ? ` (${unitHe})` : ''}`;
                          const isChild = req.is_child;
                          const isZebra = itemIdx % 2 === 0;
                          
                          return (
                            <tr 
                              key={`row-tr-${itemIdx}`}
                              style={{
                                borderBottom: isChild ? '0.5px solid #e2e8f0' : '1px solid #a1a1aa',
                                backgroundColor: isZebra ? '#fafafa' : '#ffffff'
                              }}
                            >
                              <td className="svg-sticker-row-td-label">
                                <span style={{ 
                                  fontSize: '10.5px', 
                                  fontWeight: isChild ? 'normal' : '900',
                                  color: isChild ? '#444444' : '#000000',
                                  paddingRight: isChild ? '15px' : '0',
                                  display: 'block'
                                }}>
                                  {isChild ? ` - ${labelHeStr}` : labelHeStr}
                                </span>
                                {isArabicEnabled && labelAr && (
                                  <div style={{ 
                                    fontSize: '8.5px', 
                                    fontWeight: 'bold', 
                                    color: '#666666', 
                                    marginTop: '2px',
                                    paddingRight: isChild ? '15px' : '0'
                                  }}>
                                    {isChild ? ` - ${labelAr} ${nutrient?.unitAr ? `(${nutrient.unitAr})` : ''}` : `${labelAr} ${nutrient?.unitAr ? `(${nutrient.unitAr})` : ''}`}
                                  </div>
                                )}
                              </td>
                              
                              {displayServingSizes.map((colItem, colIdx) => {
                                const val = getLabelValue(req as LabelRequirement, colItem.size) || '-';
                                const isHighestWeightCol = colItem.size === 100 && colItem.isAutomatic;
                                return (
                                  <td 
                                    key={`row-val-${itemIdx}-${colIdx}`} 
                                    className="svg-sticker-row-td-val"
                                    style={{
                                      fontWeight: isHighestWeightCol ? '900' : '500'
                                    }}
                                  >
                                    {val}
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
                
                {/* Horizontal line after table if printed */}
                {showTable && <hr className="svg-sticker-hr-thin" />}
                
                {/* Health Stamps */}
                {hasStamps && (
                  <div className="svg-sticker-stamps-container">
                    {(() => {
                      const stampList: string[] = [];
                      if (showSugar) stampList.push('sugar');
                      if (showSatFat) stampList.push('satFat');
                      if (showSodium) stampList.push('sodium');
                      if (showGreen) stampList.push('green');
                      
                      return stampList.map((stampType, idx) => {
                        if (stampType === 'sugar') {
                          return (
                            <div 
                              key="stamp-sugar" 
                              style={{ width: '80px', height: '80px' }}
                              dangerouslySetInnerHTML={{ __html: sugarSvgContent }} 
                            />
                          );
                        }
                        if (stampType === 'sodium') {
                          return (
                            <div key="stamp-sodium" style={{ width: '80px', height: '80px' }}>
                              <svg width="100%" height="100%" viewBox="0 0 100 100" style={{ direction: 'rtl' }}>
                                <circle cx="50" cy="50" r="46" fill="#e1251b" />
                                <circle cx="50" cy="50" r="28" fill="#ffffff" />
                                <path id="sodium-path-top-svg" d="M 12 50 A 38 38 0 0 1 88 50" fill="none" />
                                <path id="sodium-path-bottom-svg" d="M 88 50 A 38 38 0 0 1 12 50" fill="none" />
                                <text fill="#ffffff" fontSize="13" fontWeight="900" letterSpacing="0.5">
                                  <textPath href="#sodium-path-top-svg" startOffset="50%" textAnchor="middle">נתרן</textPath>
                                </text>
                                <text fill="#ffffff" fontSize="10.5" fontWeight="900" letterSpacing="0.2">
                                  <textPath href="#sodium-path-bottom-svg" startOffset="50%" textAnchor="middle">בכמות גבוהה</textPath>
                                </text>
                                <path d="M 42,42 L 46,42 Q 50,38 54,42 L 58,42 L 61,64 Q 61,67 58,67 L 42,67 Q 39,67 39,64 Z" fill="none" stroke="#e1251b" strokeWidth="2.5" />
                                <path d="M 44,42 C 44,38 56,38 56,42 Z" fill="#e1251b" />
                                <circle cx="47" cy="40" r="1.2" fill="#ffffff" />
                                <circle cx="50" cy="39" r="1.2" fill="#ffffff" />
                                <circle cx="53" cy="40" r="1.2" fill="#ffffff" />
                                <line x1="45" y1="46" x2="45" y2="63" stroke="#e1251b" strokeWidth="2" strokeLinecap="round" />
                                <line x1="50" y1="46" x2="50" y2="63" stroke="#e1251b" strokeWidth="2" strokeLinecap="round" />
                                <line x1="55" y1="46" x2="55" y2="63" stroke="#e1251b" strokeWidth="2" strokeLinecap="round" />
                              </svg>
                            </div>
                          );
                        }
                        if (stampType === 'satFat') {
                          return (
                            <div key="stamp-satfat" style={{ width: '80px', height: '80px' }}>
                              <svg width="100%" height="100%" viewBox="0 0 100 100" style={{ direction: 'rtl' }}>
                                <circle cx="50" cy="50" r="46" fill="#e1251b" />
                                <circle cx="50" cy="50" r="28" fill="#ffffff" />
                                <path id="fat-path-top-svg" d="M 12 50 A 38 38 0 0 1 88 50" fill="none" />
                                <path id="fat-path-bottom-svg" d="M 88 50 A 38 38 0 0 1 12 50" fill="none" />
                                <text fill="#ffffff" fontSize="11" fontWeight="900" letterSpacing="0.2">
                                  <textPath href="#fat-path-top-svg" startOffset="50%" textAnchor="middle">שומן רווי</textPath>
                                </text>
                                <text fill="#ffffff" fontSize="10.5" fontWeight="900" letterSpacing="0.2">
                                  <textPath href="#fat-path-bottom-svg" startOffset="50%" textAnchor="middle">בכמות גבוהה</textPath>
                                </text>
                                <path d="M 32,65 Q 50,65 68,65" stroke="#e1251b" strokeWidth="3" strokeLinecap="round" />
                                <rect x="36" y="50" width="28" height="11" rx="2" fill="none" stroke="#e1251b" strokeWidth="2.5" />
                                <path d="M 40,54 L 72,40 C 74,39 76,41 76,43 C 76,45 74,47 72,48 L 46,57 Z" fill="#e1251b" stroke="#ffffff" strokeWidth="0.5" />
                              </svg>
                            </div>
                          );
                        }
                        if (stampType === 'green') {
                          if (greenSvgContent) {
                            const scaledSvg = greenSvgContent
                              .replace(/width="[0-9%pxtem]+"|width='[0-9%pxtem]+'/g, 'width="80"')
                              .replace(/height="[0-9%pxtem]+"|height='[0-9%pxtem]+'/g, 'height="80"');
                            return (
                              <div 
                                key="stamp-green" 
                                style={{ width: '80px', height: '80px' }}
                                dangerouslySetInnerHTML={{ __html: scaledSvg }}
                              />
                            );
                          }
                          return (
                            <div key="stamp-green" style={{ width: '80px', height: '80px' }}>
                              <img
                                src="/green_stamp.svg"
                                alt="הסימון הירוק"
                                style={{ width: '80px', height: '80px' }}
                              />
                            </div>
                          );
                        }
                        return null;
                      });
                    })()}
                  </div>
                )}
                
                {/* Kosher info if exists */}
                {showKosher && kosherLinesCombinedText && (
                  <div className="svg-sticker-green-text">
                    {kosherLinesCombinedText}
                  </div>
                )}
                
                {/* Manufacturer info if exists */}
                {showEntities && combinedEntitiesText && (
                  <div className="svg-sticker-gray-text">
                    {combinedEntitiesText}
                  </div>
                )}
                
                {/* Expiration info if exists */}
                {showExpiration && expLinesCombined && (
                  <div className="svg-sticker-dark-text">
                    {expLinesCombined}
                  </div>
                )}
                
                {/* Separator before warning declarations */}
                {(showKosher || showEntities || showExpiration) && <hr className="svg-sticker-hr-thin" />}
                
                {/* Warnings Declarations inside beautiful red box */}
                {showDeclarations && warningList && warningList.length > 0 && (
                  <div className="svg-sticker-warning-box">
                    {warningList.map((text, idx) => (
                      <div key={`warn-line-${idx}`} className="svg-sticker-warning-line">
                        ⚠️ אזהרה: {text.startsWith('אזהרה:') || text.startsWith('אזהרה: ') ? text.replace(/^אזהרה:\s*/, '') : text}
                      </div>
                    ))}
                  </div>
                )}
                
                {/* Other declarations box or block */}
                {showDeclarations && othersList && othersList.length > 0 && (
                  <div className="svg-sticker-dark-text" style={{ fontStyle: 'italic' }}>
                    <strong>הצהרות נוספות: </strong>
                    {othersList.join(', ')}
                  </div>
                )}
                
                {/* Closing credit text */}
                <div className="svg-sticker-footer">
                  * הערכים התזונתיים המוצהרים מחושבים אוטומטית בהתאמה לתקנות בריאות הציבור.
                </div>
                
              </div>
            </foreignObject>
          </svg>
        </div>
        
        {/* Interactive Scale indicator & Specific download SVG card action */}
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

    return { markup, svgHeight };
  };

  const handleExportSimulationPDF = async () => {
    const el = document.getElementById('sticker-simulation-box');
    if (!el) return;

    setIsSaving(true);
    try {
      const html2canvas = (await import('html2canvas')).default;
      const { jsPDF } = await import('jspdf');

      // Use html2canvas to capture the exact simulation box with extremely crisp high resolution
      const canvas = await html2canvas(el, {
        scale: 4, // 400% scale for premium vector-like print density
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        onclone: (clonedDoc) => {
          // Sanitizer style injection inside html2canvas to ensure oklch fallback safely
          const styleOverride = clonedDoc.createElement('style');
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
          const styles = clonedDoc.querySelectorAll('style');
          styles.forEach(s => {
            if (s.textContent?.includes('oklch') || s.textContent?.includes('oklab')) {
              s.textContent = s.textContent
                .replace(/oklch\s*\([^)]+\)/g, '#1e293b')
                .replace(/oklab\s*\([^)]+\)/g, '#1e293b');
            }
          });

          const elementsWithInlineStyle = clonedDoc.querySelectorAll('[style]');
          elementsWithInlineStyle.forEach(innerEl => {
            const styleAttr = innerEl.getAttribute('style') || '';
            if (styleAttr.includes('oklch') || styleAttr.includes('oklab')) {
              innerEl.setAttribute('style', styleAttr
                .replace(/oklch\s*\([^)]+\)/g, '#1e293b')
                .replace(/oklab\s*\([^)]+\)/g, '#1e293b'));
            }
          });
        }
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.98);
      const widthMm = flatDims.width || 80;
      const heightMm = flatDims.height || 60;

      // Initialize PDF document with the EXACT custom packaging dimensions specified in the simulation
      const pdf = new jsPDF({
        orientation: widthMm > heightMm ? 'l' : 'p',
        unit: 'mm',
        format: [widthMm, heightMm]
      });

      // Add image to cover the exact page
      pdf.addImage(imgData, 'JPEG', 0, 0, widthMm, heightMm);
      pdf.save(`סימולציית_מדבקה_1-1_${widthMm}x${heightMm}mm_${Date.now()}.pdf`);
    } catch (error) {
      console.error('Error generating simulation PDF:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadPDF = async () => {
    const printContent = printRef.current;
    if (!printContent) return;

    // Use default preset for 1:1 export (100x150mm)
    const activePreset = PRINTER_PRESETS[0];
    const finalWidth = activePreset.width;

    setIsSaving(true);
    try {
      // Dynamic imports to keep initial bundle size smaller
      const html2canvas = (await import('html2canvas')).default;
      const { jsPDF } = await import('jspdf');

      // Create a temporary hidden container to render the label exactly as it would be printed
      const container = document.createElement('div');
      container.setAttribute('id', 'pdf-export-container');
      container.style.position = 'absolute';
      container.style.left = '-9999px';
      container.style.top = '0';
      container.style.width = finalWidth;
      container.style.padding = '15mm';
      container.style.background = 'white';
      container.style.fontFamily = 'Arial, sans-serif';
      container.style.boxSizing = 'border-box';
      container.style.direction = 'rtl';
      container.style.border = '2mm solid black';
      
      // Inject styles manually for html2canvas
      const style = document.createElement('style');
      style.innerHTML = `
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;700;900&display=swap');
        
        * { 
          box-sizing: border-box !important;
          font-family: 'Arial', sans-serif !important;
        }
        
        .pdf-header { 
          text-align: center !important; 
          margin-bottom: 8mm !important; 
          border-bottom: 5px solid black !important; 
          padding-bottom: 5mm !important; 
        }
        
        .pdf-title { 
          font-weight: 900 !important; 
          font-size: 24pt !important; 
          margin-bottom: 2mm !important;
          color: black !important;
          letter-spacing: -1px !important;
        }
        
        .pdf-subtitle { 
          font-size: 11pt !important; 
          color: #444 !important; 
          font-weight: bold !important; 
          text-transform: uppercase !important;
          letter-spacing: 2px !important;
        }
        
        .pdf-table { 
          width: 100% !important; 
          border-collapse: collapse !important; 
          background-color: white !important; 
          margin-bottom: 10mm !important;
          table-layout: fixed !important;
        }
        
        .pdf-th, .pdf-td { 
          border-bottom: 1px solid #ddd !important; 
          padding: 12px 8px !important; 
          text-align: right !important; 
          font-size: 11pt !important; 
          background-color: white !important; 
          color: black !important; 
          line-height: 1.4 !important;
        }
        
        .pdf-th { 
          font-weight: 900 !important; 
          background-color: #f8fafc !important;
          border-bottom: 3px solid black !important;
        }
        
        .pdf-row-bold { font-weight: 900 !important; color: #000 !important; }
        .pdf-row-child { background-color: #fafaf9 !important; }
        .pdf-row-child .pdf-td { padding-right: 25px !important; color: #444 !important; }
        
        .pdf-serving-col { text-align: center !important; border-left: 1px solid #f1f5f9 !important; }
        .pdf-serving-val { font-weight: 900 !important; font-size: 12pt !important; }
        .pdf-unit { font-size: 8pt !important; color: #666 !important; font-weight: bold !important; margin-top: 2px !important; }
        
        .pdf-section { margin-top: 8mm !important; border-top: 1px solid #eee !important; padding-top: 5mm !important; }
        .pdf-section-title { font-weight: 900 !important; font-size: 10pt !important; color: #999 !important; text-transform: uppercase !important; letter-spacing: 2px !important; margin-bottom: 3mm !important; }
        .pdf-section-content { font-size: 10pt !important; line-height: 1.6 !important; color: black !important; background: #fafafa !important; padding: 15px !important; border-radius: 10px !important; border: 1px solid #f0f0f0 !important; }
        
        .pdf-footer { 
          font-size: 9pt !important; 
          font-style: italic !important; 
          margin-top: 10mm !important; 
          padding-top: 5mm !important; 
          border-top: 1px dashed #ccc !important;
          color: #666 !important;
          text-align: center !important;
        }

        .ar-text { color: #888 !important; font-size: 9pt !important; font-weight: normal !important; }
      `;
      container.appendChild(style);
      
      const content = document.createElement('div');
      content.innerHTML = printContent.innerHTML;
      container.appendChild(content);

      // Deep sanitize to prevent oklch errors and force colors
      const sanitize = (el: HTMLElement) => {
        // Remove ALL tailwind classes that might use oklch
        // Only keep our strictly defined pdf classes
        if (el.className) {
          const classes = el.className.split(' ');
          const safeClasses = classes.filter(c => 
            c.startsWith('pdf-') || 
            c === 'ar-text' || 
            c.includes('nutrient-row')
          );
          el.className = safeClasses.join(' ');
        }

        // Clear inline styles that might have oklch or oklab
        const inlineStyle = el.getAttribute('style');
        if (inlineStyle && (inlineStyle.includes('oklch') || inlineStyle.includes('oklab'))) {
          el.style.color = 'black';
          el.style.backgroundColor = 'white';
        }

        Array.from(el.children).forEach(child => sanitize(child as HTMLElement));
      };

      document.body.appendChild(container);
      sanitize(container);

      const canvas = await html2canvas(container, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        onclone: (clonedDoc) => {
          const el = clonedDoc.getElementById('pdf-export-container');
          if (el) el.style.left = '0';

          // Comprehensive override of oklch-based Tailwind base vars so computed styles fallback safely
          const styleOverride = clonedDoc.createElement('style');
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
          const styles = clonedDoc.querySelectorAll('style');
          styles.forEach(s => {
            if (s.textContent?.includes('oklch') || s.textContent?.includes('oklab')) {
              s.textContent = s.textContent
                .replace(/oklch\s*\([^)]+\)/g, '#1e293b')
                .replace(/oklab\s*\([^)]+\)/g, '#1e293b');
            }
          });

          // Inline styles scan & sanitize
          const elementsWithInlineStyle = clonedDoc.querySelectorAll('[style]');
          elementsWithInlineStyle.forEach(innerEl => {
            const styleAttr = innerEl.getAttribute('style') || '';
            if (styleAttr.includes('oklch') || styleAttr.includes('oklab')) {
              innerEl.setAttribute('style', styleAttr
                .replace(/oklch\s*\([^)]+\)/g, '#1e293b')
                .replace(/oklab\s*\([^)]+\)/g, '#1e293b'));
            }
          });

          const links = clonedDoc.getElementsByTagName('link');
          for (let i = links.length - 1; i >= 0; i--) {
            const l = links[i];
            if (l.rel === 'stylesheet') {
              l.remove();
            }
          }
        }
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.95);
      
      const wPts = parseFloat(finalWidth) * 2.83465;
      const hPts = (canvas.height * wPts) / canvas.width; // Maintain aspect ratio based on content
      
      const pdf = new jsPDF({
        orientation: wPts > hPts ? 'l' : 'p',
        unit: 'pt',
        format: [wPts, hPts]
      });

      pdf.addImage(imgData, 'JPEG', 0, 0, wPts, hPts);
      pdf.save(`תווית__1-1_${Date.now()}.pdf`);

      document.body.removeChild(container);
    } catch (error) {
      console.error('Error generating PDF:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const translateUnit = (unit: string) => {
    const unitMap: Record<string, string> = {
      'kcal': 'קלוריות',
      'g': 'גרם',
      'mg': 'מ"ג',
      'mcg': 'מק"ג',
      'teaspoons': 'כפיות',
      'various': '',
      'קק"ל': 'קלוריות',
      'מיליגרם': 'מ"ג',
      'מיקרוגרם': 'מק"ג',
      'גרם': 'גרם'
    };
    return unitMap[unit] || unit;
  };

  return (
    <div className="flex flex-col gap-6 sm:gap-8 w-full max-w-full transition-all duration-500 mx-auto px-2 sm:px-6" dir="rtl">
      {/* Label Management Center */}
      <div className="bg-white rounded-3xl sm:rounded-[3rem] border border-stone-200 shadow-xl shadow-stone-100/50 overflow-hidden">
        <div className="px-4 py-8 sm:px-12 sm:py-12 border-b border-stone-100 flex flex-col lg:flex-row items-center justify-between gap-6 sm:gap-8 bg-gradient-to-br from-stone-50/50 to-white">
          <div className="flex flex-col items-center text-center lg:flex-row lg:text-right gap-4 sm:gap-8">
            <div className="w-16 h-16 sm:w-24 sm:h-24 bg-stone-900 rounded-2xl sm:rounded-3xl flex items-center justify-center text-white shadow-2xl shadow-stone-200 shrink-0 transform -rotate-3">
              <FileText className="w-8 h-8 sm:w-12 sm:h-12" />
            </div>
            <div className="space-y-1 sm:space-y-2">
              <h4 className="text-xl sm:text-3xl font-black text-stone-900 tracking-tighter leading-tight">ניהול בנית תווית</h4>
              <div className="flex flex-col sm:flex-row items-center lg:items-start gap-2 sm:gap-4">
                <p className="text-[9px] sm:text-sm text-stone-400 font-bold uppercase tracking-wider sm:tracking-[0.2em]">התאמת תצוגה וייצוא תווית 1:1 (PDF)</p>
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-2 bg-stone-100 px-3 py-1.5 rounded-full cursor-pointer hover:bg-stone-200 transition-colors">
                    <input 
                      type="checkbox" 
                      checked={isArabicEnabled} 
                      onChange={(e) => {
                        setIsArabicEnabled(e.target.checked);
                        onArabicEnabledChange?.(e.target.checked);
                      }}
                      className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                    />
                    <span className="text-[10px] font-black text-stone-600 uppercase">תרגום לערבית</span>
                  </label>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-6 w-full lg:w-auto font-sans">
            {/* Packaging Specification Section */}
            <div className="bg-stone-50/50 p-6 rounded-3xl border border-stone-200/50 shadow-inner">
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Maximize2 className="w-4 h-4 text-emerald-600" />
                    <h5 className="text-xs font-black text-stone-900 uppercase tracking-widest">הגדר את גודל המדבקה באריזה</h5>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleAiRecommend}
                      disabled={isAiRecommending || !recipeName}
                      className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:scale-105 active:scale-95 transition-all shadow-lg shadow-emerald-100 disabled:opacity-50 disabled:scale-100"
                      title={!recipeName ? "נדרש שם מוצר להמלצת AI" : "המלצת AI לגודל מדבקה באריזה"}
                    >
                      {isAiRecommending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                      המלצת AI
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPackagingRules(!showPackagingRules)}
                      className={`p-2 rounded-xl border transition-all ${
                        showPackagingRules 
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                          : 'text-stone-400 hover:text-stone-600 border-stone-200 bg-white hover:bg-stone-50'
                      }`}
                      title="הסבר על כללי המלצת ה-AI לגודל המדבקה באריזה"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <AnimatePresence>
                  {showPackagingRules && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="bg-emerald-50/40 border border-emerald-100/60 p-4 rounded-2xl text-right">
                        <h6 className="text-[11px] font-black text-emerald-800 mb-1.5 flex items-center gap-1.5">
                          <Eye className="w-3.5 h-3.5" />
                          כללי המלצת AI להגדרת גודל המדבקה באריזה:
                        </h6>
                        <ul className="text-[10px] text-emerald-700/90 leading-relaxed font-semibold list-disc list-inside space-y-1">
                          <li><strong className="text-emerald-900">גזירת גודל מדבקה ותקן סימון:</strong> ה-AI מנתח את מוצר המזון ואומד את שמידות המדבקה ושטח הפנים הנדרש עבור הצגת המידע לפי תקן 1145 לגבי גובה האותיות בעברית של שם המוצר.</li>
                          <li><strong className="text-emerald-950">גובה אות מינימלי חוקי (font-size):</strong> מעבר לרמת שטח תווית מסוים, נדרש גובה אותיות של לפחות 1.5-4 מ"מ על מנת לשמור על קריאות מלאה ותאימות מלאה לדרישות התקן.</li>
                        </ul>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-black text-stone-400 uppercase tracking-widest block font-sans">רוחב המדבקה (מ"מ)</label>
                    <input 
                      type="number" 
                      value={flatDims.width || ''} 
                      onChange={(e) => setFlatDims({ ...flatDims, width: parseFloat(e.target.value) || 0 })}
                      className="w-full px-4 py-3 bg-white border border-stone-200 rounded-xl text-sm font-bold text-stone-700 focus:ring-2 focus:ring-emerald-500 outline-none transition-all font-sans"
                      placeholder="0"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-black text-stone-400 uppercase tracking-widest block font-sans">גובה המדבקה (מ"מ)</label>
                    <input 
                      type="number" 
                      value={flatDims.height || ''} 
                      onChange={(e) => setFlatDims({ ...flatDims, height: parseFloat(e.target.value) || 0 })}
                      className="w-full px-4 py-3 bg-white border border-stone-200 rounded-xl text-sm font-bold text-stone-700 focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                      placeholder="0"
                    />
                  </div>
                </div>

                {/* Surface Area Display */}
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-stone-200/50 mt-2">
                  <div className="flex items-center gap-2 italic">
                    <span className="text-[10px] font-bold text-stone-400 uppercase">שטח המדבקה המחושב:</span>
                    <span className="text-sm font-black text-emerald-600 tabular-nums">
                      {(() => {
                        const areaMm2 = flatDims.width * flatDims.height;
                        const areaCm2 = areaMm2 / 100;
                        return `${areaCm2.toFixed(1)} סמ"ר`;
                      })()}
                    </span>
                  </div>
                </div>

                {/* export actions */}
                <div className="grid grid-cols-2 gap-3 mt-4 pt-4 border-t border-stone-200/50">
                  <button
                    type="button"
                    onClick={handleExportSimulationPDF}
                    disabled={isSaving}
                    className="flex items-center justify-center gap-2 px-3 py-2.5 bg-stone-900 hover:bg-stone-850 text-white rounded-xl font-black text-[10px] md:text-xs shadow-md shadow-stone-200/50 transition-all hover:scale-[1.02] active:scale-95 disabled:opacity-50 transform"
                    title="שמור את המדבקה בגודל וקנה המידה המדוייק כפי שמוגדר בסימולציה הנוכחית בפורמט PDF"
                  >
                    {isSaving ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>מייצא...</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-3.5 h-3.5 animate-bounce text-emerald-400" />
                        <span>הורד מדבקה (PDF) 📥</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadSVG}
                    className="flex flex-row items-center justify-center gap-2 px-3 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-black text-[10px] md:text-xs shadow-md shadow-emerald-100 transition-all hover:scale-[1.02] active:scale-95 transform"
                    title="שמור והורד את המדבקה כקובץ וקטורי SVG איכותי קריספ"
                  >
                    <Download className="w-3.5 h-3.5 animate-bounce text-emerald-200" />
                    <span>הורד מדבקה (SVG) 📥</span>
                  </button>
                </div>

                {/* 1:1 Sticker Preview Desk with Rulers & Drag-to-Resize */}
                <div className="mt-4 space-y-3" dir="rtl">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black text-stone-500 uppercase">תצוגת סימולציית מדבקה (Rulers & Scale)</span>
                    <div className="flex items-center gap-1 bg-white border border-stone-200 rounded-xl p-1 shadow-sm">
                      <button
                        type="button"
                        onClick={() => setPxPerMm(1.0)}
                        className={`px-2 py-1 text-[9px] font-black rounded-lg transition-all ${
                          pxPerMm === 1.0 ? 'bg-stone-900 text-white' : 'text-stone-500 hover:bg-stone-50'
                        }`}
                        title="DPI נמוך / חצי גודל"
                      >
                        1.0x
                      </button>
                      <button
                        type="button"
                        onClick={() => setPxPerMm(2.0)}
                        className={`px-2 py-1 text-[9px] font-black rounded-lg transition-all ${
                          pxPerMm === 2.0 ? 'bg-stone-900 text-white' : 'text-stone-500 hover:bg-stone-50'
                        }`}
                        title="ברירת מחדל"
                      >
                        2.0x
                      </button>
                      <button
                        type="button"
                        onClick={() => setPxPerMm(3.0)}
                        className={`px-2 py-1 text-[9px] font-black rounded-lg transition-all ${
                          pxPerMm === 3.0 ? 'bg-stone-900 text-white' : 'text-stone-500 hover:bg-stone-50'
                        }`}
                        title="תצוגה מוגדלת"
                      >
                        3.0x
                      </button>
                      <button
                        type="button"
                        onClick={() => setPxPerMm(3.78)}
                        className={`px-2 py-1 text-[9px] font-black rounded-lg transition-all ${
                          pxPerMm === 3.78 ? 'bg-[#008a45] text-white shadow-sm' : 'text-stone-500 hover:bg-stone-50'
                        }`}
                        title="קנה מידה 1:1 פיזי מקורב"
                      >
                        גודל אמיתי 1:1
                      </button>
                    </div>
                  </div>

                  {/* The Cutting Mat / Blueprint Area */}
                  <div 
                    className="relative w-full overflow-auto bg-[#1b251d] border-2 border-[#161c18] rounded-2xl shadow-inner select-none p-2 shrink-0 flex items-start justify-start animate-fade-in"
                    style={{ 
                      minHeight: '340px',
                      backgroundImage: 'radial-gradient(#293a2c 1.5px, transparent 1.5px)',
                      backgroundSize: '15px 15px',
                    }}
                  >
                    {/* Horizontal Ruler on Mat top */}
                    <div className="sticky top-0 left-0 right-0 h-9 border-b-2 border-stone-800 bg-stone-950 flex items-center z-30 select-none overflow-hidden text-white">
                      <div className="w-10 shrink-0 text-[10px] font-mono font-black text-amber-400 border-r-2 border-stone-800 h-full flex items-center justify-center bg-stone-900 font-sans">mm</div>
                      <div className="relative flex-1 h-full">
                        {Array.from({ length: 61 }).map((_, idx) => {
                          const mmVal = idx * 5;
                          const leftPos = mmVal * pxPerMm;
                          const isMajor = mmVal % 50 === 0;
                          const isMedium = mmVal % 10 === 0 && !isMajor;
                          return (
                            <div 
                              key={`ruler-h-${idx}`} 
                              className="absolute bottom-0 flex flex-col items-center"
                              style={{ left: `${leftPos}px` }}
                            >
                              <div 
                                className={`${isMajor ? 'bg-amber-400 w-[2px]' : isMedium ? 'bg-stone-300 w-[1px]' : 'bg-stone-600 w-[1px]'}`} 
                                style={{ height: isMajor ? '12px' : isMedium ? '8px' : '5px' }} 
                              />
                              {(isMedium || isMajor) && (
                                <span className={`text-[9px] font-mono font-bold leading-none absolute bottom-4.5 ${isMajor ? 'text-amber-400 font-black' : 'text-stone-300'}`}>
                                  {mmVal}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Vertical Ruler on Mat left */}
                    <div className="sticky left-0 top-0 bottom-0 w-10 border-r-2 border-stone-800 bg-stone-950 flex flex-col items-center z-30 select-none overflow-hidden text-white">
                      <div className="h-9 shrink-0 w-full border-b-2 border-stone-800 flex items-center justify-center text-[10px] font-mono font-black text-amber-400 bg-stone-900 font-sans">mm</div>
                      <div className="relative flex-1 w-full text-right" style={{ minHeight: '300px' }}>
                        {Array.from({ length: 61 }).map((_, idx) => {
                          const mmVal = idx * 5;
                          const topPos = mmVal * pxPerMm;
                          const isMajor = mmVal % 50 === 0;
                          const isMedium = mmVal % 10 === 0 && !isMajor;
                          return (
                            <div 
                              key={`ruler-v-${idx}`} 
                              className="absolute left-0 right-0 flex items-center justify-end"
                              style={{ top: `${topPos}px` }}
                            >
                              {(isMedium || isMajor) && (
                                <span className={`text-[9px] font-mono font-bold leading-none absolute right-4.5 ${isMajor ? 'text-amber-400 font-black' : 'text-stone-300'}`}>
                                  {mmVal}
                                </span>
                              )}
                              <div 
                                className={`${isMajor ? 'bg-amber-400 h-[2px]' : isMedium ? 'bg-stone-300 h-[1px]' : 'bg-stone-600 h-[1px]'}`} 
                                style={{ width: isMajor ? '12px' : isMedium ? '8px' : '5px' }} 
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Content Desk Area */}
                    <div className="relative flex-1 p-6" style={{ minWidth: `${(flatDims.width || 120) * pxPerMm + 40}px`, minHeight: `${(flatDims.height || 120) * pxPerMm + 40}px` }}>
                      {/* The Sticker Label Representation */}
                      <div 
                        id="sticker-simulation-box"
                        className={`relative bg-white text-stone-900 border border-stone-300 rounded-sm shadow-2xl transition-shadow flex flex-col justify-between overflow-hidden cursor-default ${isResizing ? 'ring-2 ring-emerald-500/50 shadow-emerald-950/10' : ''}`}
                        style={{ 
                          width: `${(flatDims.width || 80) * pxPerMm}px`, 
                          height: `${(flatDims.height || 60) * pxPerMm}px`,
                        }}
                      >
                        {/* Interactive rulers inside the sticker to clearly outline current size */}
                        <div className="absolute top-1 left-2 right-2 flex items-center justify-between text-[8px] font-bold text-stone-400 select-none pointer-events-none border-b border-stone-100 pb-0.5 animate-pulse z-30" dir="ltr">
                          <span>W: {flatDims.width} mm</span>
                          <span>H: {flatDims.height} mm</span>
                        </div>

                        {/* Actual preview label content scaled to physical millimeters bounds */}
                        {(() => {
                          const stickerScaleFactor = Math.max(0.15, pxPerMm / 3.8);
                          return (
                            <div 
                              className="text-right font-sans select-text pointer-events-auto overflow-y-auto overflow-x-hidden p-3 pt-6 w-full h-full flex flex-col justify-start pb-8 custom-sticker-scrollbar"
                              style={{ 
                                fontSize: `${12 * stickerScaleFactor}px`,
                                lineHeight: '1.4',
                                direction: 'rtl',
                              }}
                            >
                              {/* Product name & metadata header */}
                              <div 
                                className="text-center pb-2 border-b-2 border-black" 
                                style={{ 
                                  borderBottomWidth: `${2 * stickerScaleFactor}px`, 
                                  marginBottom: `${10 * stickerScaleFactor}px` 
                                }}
                              >
                                <h3 className="font-black text-stone-950 leading-normal" style={{ fontSize: `${20 * stickerScaleFactor}px` }}>
                                  {recipeName || "שם מוצר"}
                                </h3>
                                {isArabicEnabled && arabicName && (
                                  <h4 className="text-stone-500 font-bold" style={{ fontSize: `${12 * stickerScaleFactor}px`, marginTop: `${1 * stickerScaleFactor}px` }} dir="rtl">
                                    {arabicName}
                                  </h4>
                                )}
                                <div className="font-bold text-stone-600 tracking-tight" style={{ fontSize: `${11 * stickerScaleFactor}px`, marginTop: `${3 * stickerScaleFactor}px` }}>
                                  תכולה נטו: {netWeight || totalWeight} {isLiquid ? 'מ"ל' : 'גרם'}
                                </div>
                              </div>

                              {/* Ingredients list & Allergens list */}
                              <div style={{ display: 'flex', flexDirection: 'column', gap: `${8 * stickerScaleFactor}px`, marginBottom: `${8 * stickerScaleFactor}px` }}>
                                {renderIngredientsList(false, stickerScaleFactor)}
                                {renderAllergensList(false, stickerScaleFactor)}
                              </div>

                              {/* Nutrition facts table */}
                              {isPrintLabelEnabled && (
                                <div 
                                  className="bg-white overflow-hidden border border-black"
                                  style={{ 
                                    borderRadius: `${6 * stickerScaleFactor}px`,
                                    borderWidth: `${1 * stickerScaleFactor}px`,
                                    marginBottom: `${12 * stickerScaleFactor}px`,
                                    marginTop: `${8 * stickerScaleFactor}px`
                                  }}
                                >
                                  <table 
                                    className="w-full border-collapse" 
                                    dir="rtl"
                                    style={{ fontSize: `${10 * stickerScaleFactor}px` }}
                                  >
                                    <thead>
                                      <tr style={{ borderBottom: `${2 * stickerScaleFactor}px solid black` }}>
                                        <th 
                                          key="sticker-table-hdr-main" 
                                          className="text-right font-black bg-stone-50/50"
                                          style={{ padding: `${5 * stickerScaleFactor}px ${6 * stickerScaleFactor}px` }}
                                        >
                                          <div className="flex flex-col">
                                            <span>סימון תזונתי</span>
                                            {isArabicEnabled && <span style={{ fontSize: `${7 * stickerScaleFactor}px`, color: '#666', fontWeight: 'normal' }}>بطاقة المعلومات الغذائية</span>}
                                          </div>
                                        </th>
                                        {displayServingSizes.map((item, sIdx) => {
                                          return (
                                            <th 
                                              key={`sticker-serving-head-${item.id || sIdx}-${sIdx}`} 
                                              className="text-center font-black"
                                              style={{ 
                                                padding: `${5 * stickerScaleFactor}px ${6 * stickerScaleFactor}px`,
                                                borderLeft: `${1 * stickerScaleFactor}px solid rgba(0,0,0,0.1)`,
                                                fontSize: `${8.5 * stickerScaleFactor}px`
                                              }}
                                            >
                                              <span className="whitespace-pre-line">{item.label}</span>
                                            </th>
                                          );
                                        })}
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {allDisplayItems.map((req, rIdx) => {
                                        const unitHe = translateUnit(req.unit);
                                        const val100 = getLabelValue(req as LabelRequirement, 100);
                                        
                                        if (val100 === null) return null;

                                        const nutrient = ALL_NUTRIENTS.find(n => n.labelHe === req.item_he);
                                        const labelAr = nutrient?.labelAr;

                                        return (
                                          <tr 
                                            key={`sticker-row-${req.item_he}-${req.unit}-${rIdx}`} 
                                            style={{ 
                                              borderBottom: `${1 * stickerScaleFactor}px solid rgba(0,0,0,0.1)`,
                                              fontWeight: req.is_child ? 'normal' : 'bold',
                                            }}
                                          >
                                            <td 
                                              style={{ 
                                                padding: `${4 * stickerScaleFactor}px ${6 * stickerScaleFactor}px`,
                                                paddingRight: req.is_child ? `${16 * stickerScaleFactor}px` : `${6 * stickerScaleFactor}px`,
                                              }}
                                            >
                                              <div className="flex items-center justify-between gap-1">
                                                <div className="flex flex-col">
                                                  {(() => {
                                                    if (req.is_child) {
                                                      const idx_in_all = allDisplayItems.findIndex(item => item.item_he === req.item_he);
                                                      const prevItems = allDisplayItems.slice(0, idx_in_all).reverse();
                                                      const parent = prevItems.find(item => !item.is_child);
                                                      const isFirstChild = !prevItems[0]?.is_child;
                                                      
                                                      if (isFirstChild && parent) {
                                                        const parentName = String(parent.item_he);
                                                        const prefix = parentName.includes('פחמימות') ? 'מתוכן:' : 'מתוכם:';
                                                        const prefixAr = 'منها:';
                                                        return (
                                                          <div className="flex items-center gap-1 mb-0.5">
                                                            <span className="font-black text-stone-950" style={{ fontSize: `${9 * stickerScaleFactor}px` }}>{prefix}</span>
                                                            {isArabicEnabled && <span className="font-bold text-stone-500" style={{ fontSize: `${9 * stickerScaleFactor}px` }}>{prefixAr}</span>}
                                                          </div>
                                                        );
                                                      }
                                                    }
                                                    return null;
                                                  })()}
                                                  <span>
                                                    {String(req.item_he).includes(`(${unitHe})`) ? String(req.item_he) : `${req.item_he}${unitHe ? ` (${unitHe})` : ''}`}
                                                  </span>
                                                </div>
                                                {isArabicEnabled && labelAr && (
                                                  <span className="text-stone-400 font-bold whitespace-nowrap" dir="rtl" style={{ fontSize: `${7.5 * stickerScaleFactor}px` }}>
                                                    {labelAr} {nutrient?.unitAr ? `(${nutrient.unitAr})` : ''}
                                                  </span>
                                                )}
                                              </div>
                                            </td>
                                            {displayServingSizes.map((item, sIdx) => {
                                              return (
                                                <td 
                                                  key={`sticker-val-${item.id || sIdx}-${sIdx}`} 
                                                  className="text-center whitespace-nowrap"
                                                  style={{ 
                                                    padding: `${4 * stickerScaleFactor}px ${6 * stickerScaleFactor}px`,
                                                    borderLeft: `${1 * stickerScaleFactor}px solid rgba(0,0,0,0.05)`,
                                                  }} 
                                                  dir="ltr"
                                                >
                                                  <span>{getLabelValue(req as LabelRequirement, item.size) || '-'}</span>
                                                </td>
                                              );
                                            })}
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                  {renderFopStamps(true, stickerScaleFactor)}
                                </div>
                              )}

                              {/* Regulation stamps & certifications */}
                              <div style={{ display: 'flex', flexDirection: 'column', gap: `${8 * stickerScaleFactor}px`, marginTop: `${8 * stickerScaleFactor}px` }}>
                                {renderKosherInfo(false, stickerScaleFactor)}
                                {renderManufacturerInfo(false, stickerScaleFactor)}
                                {renderShelfLifeLabelBlock(false, stickerScaleFactor)}
                                {renderCategorizedDeclarations(false, stickerScaleFactor)}
                              </div>

                              {/* Disclaimer/Footer */}
                              <div 
                                className="border-t border-black text-center mt-3 pt-2 text-stone-500 italic"
                                style={{ 
                                  borderTopWidth: `${1 * stickerScaleFactor}px`,
                                  marginTop: `${12 * stickerScaleFactor}px`,
                                  paddingTop: `${6 * stickerScaleFactor}px`,
                                  fontSize: `${7.5 * stickerScaleFactor}px`
                                }}
                              >
                                * הערכים המחושבים עשויים להשתנות בהתאם לתהליך הייצור ויחסי הנוזלים במוצר המוגמר.
                              </div>
                            </div>
                          );
                        })()}

                        {/* Drag and drop Resize handles */}
                        <div 
                          className="absolute bottom-0 right-0 w-6 h-6 cursor-se-resize flex items-end justify-end p-1 select-none group/handle z-30"
                          onMouseDown={startResize}
                          onTouchStart={startResize}
                          title="גרור כדי להגדיל או להקטין את המדבקה"
                        >
                          <div className="w-3.5 h-3.5 text-stone-400 group-hover/handle:text-emerald-600 transition-colors flex items-center justify-center">
                            <Maximize2 className="w-3 h-3 rotate-45 transform" />
                          </div>
                        </div>

                        {/* Dimensions tag */}
                        <div className="absolute bottom-1 left-2 pointer-events-none font-bold text-stone-600 text-[9px] bg-stone-50 px-1.5 py-0.5 rounded border border-stone-100 shadow-inner select-none flex items-center gap-1 z-30">
                          <span className="tabular-nums">{flatDims.width || 80}x{flatDims.height || 60} מ"מ</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <p className="text-[10px] text-stone-400 italic leading-relaxed text-right">
                    💡 <strong>הוראות שימוש:</strong> ניתן לשנות את גודל המדבקה על ידי הזנת ערכים בשדות הרוחב והגובה למעלה, או על ידי <strong>גרירת הפינה הימנית-תחתונה</strong> של המדבקה ישירות בסימולטור. כפתורי הזום מאפשרים להציג את המדבקה בגודלה האמיתי (1:1 מקורב) או להקטינה לצורך התאמה למסך.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence>
      </AnimatePresence>

      {/* Hidden Print Content */}
      <div className="hidden">
        <div ref={printRef} style={{ direction: 'rtl', width: '100%' }}>
          <div className="pdf-header" style={{ textAlign: 'center', marginBottom: '20px' }}>
            <h1 style={{ fontSize: '24pt', fontWeight: 'black', margin: '0 0 10px 0' }}>{recipeName}</h1>
            {isArabicEnabled && arabicName && <h2 style={{ fontSize: '18pt', color: '#666', margin: '0 0 10px 0' }}>{arabicName}</h2>}
            <div style={{ fontSize: '16pt', fontWeight: 'bold', color: '#333' }}>
              תכולה נטו: {netWeight || totalWeight} {isLiquid ? 'מ"ל' : 'גרם'}
            </div>
          </div>

          <div style={{ marginBottom: '20px' }}>
            {renderIngredientsList(true, zoomLevel)}
            {renderAllergensList(true, zoomLevel)}
          </div>

          {isPrintLabelEnabled && (
            <div className="pdf-label-main">
              <div className="pdf-header">
                <div className="pdf-title">סימון תזונתי {isArabicEnabled && <span style={{ fontSize: '0.7em', color: '#666' }}>/ بطاقة المعلومات الغذائية</span>}</div>
              </div>
              <table className="pdf-table">
                <thead>
                  <tr>
                    <th key="pdf-head-main" className="pdf-th">
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span>סימון תזונתי</span>
                        {isArabicEnabled && <span style={{ fontSize: '8pt', color: '#666', fontWeight: 'normal' }}>بطاقة المعلومات الغذائية</span>}
                      </div>
                    </th>
                    {displayServingSizes.map((item, idx) => {
                      const size = typeof item === 'number' ? item : item.size;
                      const label = typeof item === 'number' ? `ל-${size} ג'` : item.label;
                      return (
                        <th key={`pdf-head-${size}-${idx}`} className="pdf-th pdf-serving-col">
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
                    const nutrient = ALL_NUTRIENTS.find(n => n.labelHe === req.item_he);
                    const labelAr = nutrient?.labelAr;

                    return (
                      <tr key={`pdf-nutr-${req.item_he}-${req.unit}-${idx}`} className={`${req.is_child ? 'pdf-row-child' : 'pdf-row-bold'}`}>
                        <td key="pdf-cell-name" className="pdf-td">
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                            <div style={{ display: 'flex', flexDirection: 'column' }}>
                              {(() => {
                                // Add "מתוכם:" or "מתוכן:" for child nutrients
                                if (req.is_child) {
                                  // Find the parent to decide whether it's "מתוכם" (masculine - fats) or "מתוכן" (feminine - carbs)
                                  const idx_in_all = allDisplayItems.findIndex(item => item.item_he === req.item_he);
                                  const prevItems = allDisplayItems.slice(0, idx_in_all).reverse();
                                  const parent = prevItems.find(item => !item.is_child);
                                  const isFirstChild = !prevItems[0]?.is_child;
                                  
                                  if (isFirstChild && parent) {
                                    const parentName = String(parent.item_he);
                                    const prefix = parentName.includes('פחמימות') ? 'מתוכן:' : 'מתוכם:';
                                    const prefixAr = 'منها:';
                                    return (
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                                        <span style={{ fontWeight: 'bold', fontSize: '12pt', color: '#000' }}>{prefix}</span>
                                        {isArabicEnabled && <span style={{ fontSize: '11pt', color: '#666', fontWeight: 'bold' }}>{prefixAr}</span>}
                                      </div>
                                    );
                                  }
                                }
                                return null;
                              })()}
                              <span style={{ fontWeight: req.is_child ? 'normal' : 'bold' }}>
                                {String(req.item_he).includes(`(${unitHe})`) ? String(req.item_he) : `${req.item_he}${unitHe ? ` (${unitHe})` : ''}`}
                              </span>
                            </div>
                            {isArabicEnabled && labelAr && (
                                <span className="ar-text">{labelAr} {nutrient?.unitAr ? `(${nutrient.unitAr})` : ''}</span>
                            )}
                          </div>
                        </td>
                        {displayServingSizes.map((item, sIdx) => {
                          const size = typeof item === 'number' ? item : item.size;
                          return (
                            <td key={`pdf-val-${size}-${sIdx}`} className="pdf-td pdf-serving-col">
                              <div className="pdf-serving-val">
                                {getLabelValue(req as LabelRequirement, size) || '-'}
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
            <div className="pdf-footer" style={{ marginTop: '40px', paddingTop: '20px', borderTop: '2px solid #000', textAlign: 'center', fontSize: '10pt', fontStyle: 'italic' }}>
              * הערכים המחושבים עשויים להשתנות בהתאם לתהליך הייצור, הבישול והתנאים הסביבתיים.
              <br/>
              הופק באמצעות מערכת ניהול תוויות מזון מקצועית.
            </div>
          )}
        </div>
      </div>

      {/* Label Building Data Section */}
      <div id="label-building-data" className="bg-white rounded-[2rem] border border-stone-200 shadow-xl shadow-stone-100/50 p-6 sm:p-10 mt-8">
        <div className="flex items-center gap-3 pb-6 border-b-2 border-stone-100 mb-8">
          <FileText className="w-7 h-7 text-emerald-600" />
          <h3 className="text-xl font-bold font-rubik text-stone-900">תצוגה מקדימה לתווית</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Ingredients List Preview */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-stone-400" />
                <h5 className="text-[11px] font-black text-stone-600 uppercase tracking-widest">הדפסת רשימת רכיבים</h5>
              </div>
              <label className="flex items-center gap-2 cursor-pointer group">
                <div className="relative">
                  <input 
                    type="checkbox" 
                    checked={isPrintIngredientsEnabled} 
                    onChange={(e) => setIsPrintIngredientsEnabled?.(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-8 h-4.5 bg-stone-100 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-emerald-600 shadow-inner"></div>
                </div>
                <span className="text-[10px] font-black text-stone-400 uppercase tracking-tighter">פעיל להדפסה</span>
              </label>
            </div>
            <div className={`bg-stone-50/50 p-5 rounded-2xl border border-stone-100 shadow-sm transition-all ${!isPrintIngredientsEnabled ? 'opacity-40 grayscale' : ''}`}>
              {renderIngredientsList()}
            </div>
          </div>

          {/* Allergens List Preview */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-stone-400" />
                <h5 className="text-[11px] font-black text-stone-600 uppercase tracking-widest">הדפסת מידע אלרגנים</h5>
              </div>
              <label className="flex items-center gap-2 cursor-pointer group">
                <div className="relative">
                  <input 
                    type="checkbox" 
                    checked={isPrintAllergensEnabled} 
                    onChange={(e) => setIsPrintAllergensEnabled?.(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-8 h-4.5 bg-stone-100 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-emerald-600 shadow-inner"></div>
                </div>
                <span className="text-[10px] font-black text-stone-400 uppercase tracking-tighter">פעיל להדפסה</span>
              </label>
            </div>
            <div className={`bg-stone-50/50 p-5 rounded-2xl border border-stone-100 shadow-sm transition-all ${!isPrintAllergensEnabled ? 'opacity-40 grayscale' : ''}`}>
              {renderAllergensList()}
            </div>
          </div>

          {/* Declarations List Preview */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-stone-400" />
                <h5 className="text-[11px] font-black text-stone-600 uppercase tracking-widest">הדפסת הצהרות</h5>
              </div>
              <label className="flex items-center gap-2 cursor-pointer group">
                <div className="relative">
                  <input 
                    type="checkbox" 
                    checked={isPrintDeclarationsEnabled} 
                    onChange={(e) => setIsPrintDeclarationsEnabled?.(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-8 h-4.5 bg-stone-100 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-emerald-600 shadow-inner"></div>
                </div>
                <span className="text-[10px] font-black text-stone-400 uppercase tracking-tighter">פעיל להדפסה</span>
              </label>
            </div>
            <div className={`bg-stone-50/50 p-5 rounded-2xl border border-stone-100 shadow-sm transition-all ${!isPrintDeclarationsEnabled ? 'opacity-40 grayscale' : ''}`}>
              {renderCategorizedDeclarations()}
            </div>
          </div>

          {/* Nutrition Table Print Toggle */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <LayoutGrid className="w-4 h-4 text-stone-400" />
                <h5 className="text-[11px] font-black text-stone-600 uppercase tracking-widest">הדפסת טבלת ערכים</h5>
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
                <span className="text-[10px] font-black text-stone-400 uppercase tracking-tighter">פעיל להדפסה</span>
              </label>
            </div>
            <div className={`bg-stone-50/50 p-5 rounded-2xl border border-stone-100 shadow-sm transition-all min-h-[80px] flex items-center ${!isPrintLabelEnabled ? 'opacity-40 grayscale' : ''}`}>
               <p className="text-[11px] font-bold text-stone-500 italic leading-relaxed">
                 {isPrintLabelEnabled ? 'טבלת הערכים התזונתיים תצורף להדפסה' : 'טבלת הערכים התזונתיים לא תודפס (יוצגו רכיבים בלבד אם נבחרו)'}
               </p>
            </div>
          </div>

          {/* Kosher Print Toggle */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-stone-400" />
                <h5 className="text-[11px] font-black text-stone-600 uppercase tracking-widest">הדפסת כשרות</h5>
              </div>
              <label className="flex items-center gap-2 cursor-pointer group">
                <div className="relative">
                  <input 
                    type="checkbox" 
                    checked={isPrintKosherEnabled} 
                    onChange={(e) => setIsPrintKosherEnabled?.(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-8 h-4.5 bg-stone-100 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-emerald-600 shadow-inner"></div>
                </div>
                <span className="text-[10px] font-black text-stone-400 uppercase tracking-tighter">פעיל להדפסה</span>
              </label>
            </div>
            <div className={`bg-stone-50/50 p-5 rounded-2xl border border-stone-100 shadow-sm transition-all min-h-[80px] flex items-center ${!isPrintKosherEnabled ? 'opacity-40 grayscale' : ''}`}>
               <p className="text-[11px] font-bold text-stone-500 italic leading-relaxed">
                 {isPrintKosherEnabled ? 'מידע על כשרות יצורף להדפסה' : 'מידע על כשרות לא יודפס'}
               </p>
            </div>
          </div>

          {/* Business Info Print Toggle */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-stone-400" />
                <h5 className="text-[11px] font-black text-stone-600 uppercase tracking-widest">הדפסת פרטי עסק</h5>
              </div>
              <label className="flex items-center gap-2 cursor-pointer group">
                <div className="relative">
                  <input 
                    type="checkbox" 
                    checked={isPrintEntitiesEnabled} 
                    onChange={(e) => setIsPrintEntitiesEnabled?.(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-8 h-4.5 bg-stone-100 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-emerald-600 shadow-inner"></div>
                </div>
                <span className="text-[10px] font-black text-stone-400 uppercase tracking-tighter">פעיל להדפסה</span>
              </label>
            </div>
            <div className={`bg-stone-50/50 p-5 rounded-2xl border border-stone-100 shadow-sm transition-all min-h-[80px] flex items-center ${!isPrintEntitiesEnabled ? 'opacity-40 grayscale' : ''}`}>
               <p className="text-[11px] font-bold text-stone-500 italic leading-relaxed">
                 {isPrintEntitiesEnabled ? 'פרטי יצרן/משווק/ארץ ייצור יצורפו להדפסה' : 'פרטי עסק לא יודפסו'}
               </p>
            </div>
          </div>

          {/* FOP Stickers Regulation Panel */}
          <div className="space-y-4 md:col-span-2 mt-4 pt-8 border-t border-stone-100/80">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-red-500 animate-pulse" />
                <h4 className="text-[13px] font-black text-stone-800 uppercase tracking-wide">סימוני בריאות בחזית האריזה (תקן משרד הבריאות)</h4>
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
              המערכת מזהה אוטומטית חריגות בערכים התזונתיים של המתכון ל-100 גרם/מל בהתאם לתקנות משרד הבריאות (שלב ג' - מוצק: סוכר &gt; 13.5 ג', רווי &gt; 5 ג', נתרן &gt; 400 מ"ג | נוזלי: סוכר &gt; 5 ג', רווי &gt; 3 ג', נתרן &gt; 100 מ"ג). 
              באפשרותך לכפות הצגה או הסתרה של כל סימון לצרכי הדפסה ותצוגה בנפרד. הסימון הירוק נקבע ידנית בלבד.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Sugar Sticker Card */}
               <div className="bg-stone-50/50 p-4 rounded-3xl border border-stone-200 shadow-sm flex flex-col items-center justify-between gap-4">
                 <div className="flex flex-col items-center gap-2 w-full">
                   <div className={`transition-all ${showSugar ? 'opacity-100 filter-none' : 'opacity-30 grayscale'}`}>
                     {renderSugarStamp(fopSugarScale)}
                   </div>
                   <span className="text-[11px] font-black text-stone-800 mt-1">סוכר בכמות גבוהה</span>
                   <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold ${sysHighSugar ? 'bg-red-50 text-red-600' : 'bg-slate-100 text-slate-500'}`}>
                     {sysHighSugar ? 'זיהוי מערכת: חריגה' : 'זיהוי מערכת: תקין'} ({(sugarVal).toFixed(1)}g)
                   </span>
                   {showSugar && (
                     <>
                       <div className="flex flex-col items-center gap-1 mt-2 w-full border-t border-stone-200/50 pt-2">
                         <span className="text-[10px] font-bold text-stone-500">גודל סימון:</span>
                         <div className="flex items-center gap-2">
                           <button
                             type="button"
                             onClick={() => setFopSugarScale(prev => Math.max(0.4, Number((prev - 0.1).toFixed(1))))}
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
                             onClick={() => setFopSugarScale(prev => Math.min(2.5, Number((prev + 0.1).toFixed(1))))}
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
                           onChange={(e) => setFopSugarScale(parseFloat(e.target.value))}
                           className="w-full accent-rose-600 h-1 bg-stone-200 rounded-lg cursor-pointer"
                         />
                       </div>
                       <button 
                         type="button"
                         onClick={() => downloadSvgFile(getSugarSvgWithScale(fopSugarScale), `sugar_high_${Math.round(150 * fopSugarScale)}px.svg`)}
                         className="mt-1 text-[10px] font-black text-rose-600 hover:text-rose-700 hover:underline flex items-center justify-center gap-1 bg-rose-50 px-3 py-1.5 rounded-xl border border-rose-100 transition-all shadow-sm w-full"
                       >
                         📥 הורד מדבקה (SVG)
                       </button>
                     </>
                   )}
                 </div>
                 <div className="flex flex-col w-full gap-1.5 pt-3 border-t border-stone-200/60 text-center">
                   <span className="text-[9px] font-black text-stone-400">הגדרה להדפסה:</span>
                   <div className="grid grid-cols-2 gap-1 bg-stone-100 p-0.5 rounded-xl text-[10px] font-black text-stone-600 font-sans" dir="rtl">
                     <button
                       type="button"
                       onClick={() => setFopSugarOverride(sysHighSugar ? null : true)}
                       className={`py-1.5 rounded-lg transition-all ${showSugar ? 'bg-[#e1251b] text-white shadow-sm font-black' : 'hover:bg-white/50 text-stone-500'}`}
                     >
                       כן {fopSugarOverride === null && sysHighSugar && <span className="text-[8px] font-normal opacity-90">(אוטומטי)</span>}
                     </button>
                     <button
                       type="button"
                       onClick={() => setFopSugarOverride(sysHighSugar ? false : null)}
                       className={`py-1.5 rounded-lg transition-all ${!showSugar ? 'bg-stone-500 text-white shadow-sm font-black' : 'hover:bg-white/50 text-stone-500'}`}
                     >
                       לא {fopSugarOverride === null && !sysHighSugar && <span className="text-[8px] font-normal opacity-90">(אוטומטי)</span>}
                     </button>
                   </div>
                 </div>
               </div>

              {/* Saturated Fat Sticker Card */}
              <div className="bg-stone-50/50 p-4 rounded-3xl border border-stone-200 shadow-sm flex flex-col items-center justify-between gap-4">
                <div className="flex flex-col items-center gap-2 w-full">
                  <div className={`transition-all ${showSatFat ? 'opacity-100 filter-none' : 'opacity-30 grayscale'}`}>
                    {renderSatFatStamp(fopSatFatScale)}
                  </div>
                  <span className="text-[11px] font-black text-stone-800 mt-1">שומן רווי בכמות גבוהה</span>
                  <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold ${sysHighSatFat ? 'bg-red-50 text-red-600' : 'bg-slate-100 text-slate-500'}`}>
                    {sysHighSatFat ? 'זיהוי מערכת: חריגה' : 'זיהוי מערכת: תקין'} ({(satFatVal).toFixed(1)}g)
                  </span>
                  {showSatFat && (
                    <>
                      <div className="flex flex-col items-center gap-1 mt-2 w-full border-t border-stone-200/50 pt-2">
                        <span className="text-[10px] font-bold text-stone-500">גודל סימון:</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setFopSatFatScale(prev => Math.max(0.4, Number((prev - 0.1).toFixed(1))))}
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
                            onClick={() => setFopSatFatScale(prev => Math.min(2.5, Number((prev + 0.1).toFixed(1))))}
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
                          onChange={(e) => setFopSatFatScale(parseFloat(e.target.value))}
                          className="w-full accent-rose-600 h-1 bg-stone-200 rounded-lg cursor-pointer"
                        />
                      </div>
                      <button 
                        type="button"
                        onClick={() => downloadSvgFile(getSatFatSvgWithScale(fopSatFatScale), `sat_fat_high_${Math.round(150 * fopSatFatScale)}px.svg`)}
                        className="mt-1 text-[10px] font-black text-rose-600 hover:text-rose-700 hover:underline flex items-center justify-center gap-1 bg-rose-50 px-3 py-1.5 rounded-xl border border-rose-100 transition-all shadow-sm w-full"
                      >
                        📥 הורד מדבקה (SVG)
                      </button>
                    </>
                  )}
                </div>
                <div className="flex flex-col w-full gap-1.5 pt-3 border-t border-stone-200/60 text-center">
                  <span className="text-[9px] font-black text-stone-400">הגדרה להדפסה:</span>
                  <div className="grid grid-cols-2 gap-1 bg-stone-100 p-0.5 rounded-xl text-[10px] font-black text-stone-600 font-sans" dir="rtl">
                    <button
                      type="button"
                      onClick={() => setFopSatFatOverride(sysHighSatFat ? null : true)}
                      className={`py-1.5 rounded-lg transition-all ${showSatFat ? 'bg-[#e1251b] text-white shadow-sm font-black' : 'hover:bg-white/50 text-stone-500'}`}
                    >
                      כן {fopSatFatOverride === null && sysHighSatFat && <span className="text-[8px] font-normal opacity-90">(אוטומטי)</span>}
                    </button>
                    <button
                      type="button"
                      onClick={() => setFopSatFatOverride(sysHighSatFat ? false : null)}
                      className={`py-1.5 rounded-lg transition-all ${!showSatFat ? 'bg-stone-500 text-white shadow-sm font-black' : 'hover:bg-white/50 text-stone-500'}`}
                    >
                      לא {fopSatFatOverride === null && !sysHighSatFat && <span className="text-[8px] font-normal opacity-90">(אוטומטי)</span>}
                    </button>
                  </div>
                </div>
              </div>

              {/* Sodium Sticker Card */}
              <div className="bg-stone-50/50 p-4 rounded-3xl border border-stone-200 shadow-sm flex flex-col items-center justify-between gap-4">
                <div className="flex flex-col items-center gap-2 w-full">
                  <div className={`transition-all ${showSodium ? 'opacity-100 filter-none' : 'opacity-30 grayscale'}`}>
                    {renderSodiumStamp(fopSodiumScale)}
                  </div>
                  <span className="text-[11px] font-black text-stone-800 mt-1">נתרן בכמות גבוהה</span>
                  <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold ${sysHighSodium ? 'bg-red-50 text-red-600' : 'bg-slate-100 text-slate-500'}`}>
                    {sysHighSodium ? 'זיהוי מערכת: חריגה' : 'זיהוי מערכת: תקין'} ({(sodiumVal).toFixed(1)}mg)
                  </span>
                  {showSodium && (
                    <>
                      <div className="flex flex-col items-center gap-1 mt-2 w-full border-t border-stone-200/50 pt-2">
                        <span className="text-[10px] font-bold text-stone-500">גודל סימון:</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setFopSodiumScale(prev => Math.max(0.4, Number((prev - 0.1).toFixed(1))))}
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
                            onClick={() => setFopSodiumScale(prev => Math.min(2.5, Number((prev + 0.1).toFixed(1))))}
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
                          onChange={(e) => setFopSodiumScale(parseFloat(e.target.value))}
                          className="w-full accent-rose-600 h-1 bg-stone-200 rounded-lg cursor-pointer"
                        />
                      </div>
                      <button 
                        type="button"
                        onClick={() => downloadSvgFile(getSodiumSvgWithScale(fopSodiumScale), `sodium_high_${Math.round(150 * fopSodiumScale)}px.svg`)}
                        className="mt-1 text-[10px] font-black text-rose-600 hover:text-rose-700 hover:underline flex items-center justify-center gap-1 bg-rose-50 px-3 py-1.5 rounded-xl border border-rose-100 transition-all shadow-sm w-full"
                      >
                        📥 הורד מדבקה (SVG)
                      </button>
                    </>
                  )}
                </div>
                <div className="flex flex-col w-full gap-1.5 pt-3 border-t border-stone-200/60 text-center">
                  <span className="text-[9px] font-black text-stone-400">הגדרה להדפסה:</span>
                  <div className="grid grid-cols-2 gap-1 bg-stone-100 p-0.5 rounded-xl text-[10px] font-black text-stone-600 font-sans" dir="rtl">
                    <button
                      type="button"
                      onClick={() => setFopSodiumOverride(sysHighSodium ? null : true)}
                      className={`py-1.5 rounded-lg transition-all ${showSodium ? 'bg-[#e1251b] text-white shadow-sm font-black' : 'hover:bg-white/50 text-stone-500'}`}
                    >
                      כן {fopSodiumOverride === null && sysHighSodium && <span className="text-[8px] font-normal opacity-90">(אוטומטי)</span>}
                    </button>
                    <button
                      type="button"
                      onClick={() => setFopSodiumOverride(sysHighSodium ? false : null)}
                      className={`py-1.5 rounded-lg transition-all ${!showSodium ? 'bg-stone-500 text-white shadow-sm font-black' : 'hover:bg-white/50 text-stone-500'}`}
                    >
                      לא {fopSodiumOverride === null && !sysHighSodium && <span className="text-[8px] font-normal opacity-90">(אוטומטי)</span>}
                    </button>
                  </div>
                </div>
              </div>

              {/* Green Choice Sticker Card (User-Only Input Mode) */}
              <div className="bg-stone-50/50 p-4 rounded-3xl border border-stone-200 shadow-sm flex flex-col items-center justify-between gap-4">
                <div className="flex flex-col items-center gap-2 w-full">
                  <div className={`transition-all ${fopGreenSelected ? 'opacity-100 filter-none' : 'opacity-30 grayscale'}`}>
                    {renderGreenStamp(fopGreenScale)}
                  </div>
                  <span className="text-[11px] font-black text-stone-800 mt-1">הסימון הירוק</span>
                  <span className="text-[9px] px-2 py-0.5 rounded-full font-bold bg-emerald-50 text-emerald-600">
                    נקבע ידנית בלבד
                  </span>
                  {fopGreenSelected && (
                    <>
                      <div className="flex flex-col items-center gap-1 mt-2 w-full border-t border-stone-200/50 pt-2">
                        <span className="text-[10px] font-bold text-stone-500">גודל סימון:</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setFopGreenScale(prev => Math.max(0.4, Number((prev - 0.1).toFixed(1))))}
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
                            onClick={() => setFopGreenScale(prev => Math.min(2.5, Number((prev + 0.1).toFixed(1))))}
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
                          onChange={(e) => setFopGreenScale(parseFloat(e.target.value))}
                          className="w-full accent-emerald-600 h-1 bg-stone-200 rounded-lg cursor-pointer"
                        />
                      </div>
                      <button 
                        type="button"
                        onClick={() => downloadSvgFile(getGreenSvgWithScale(fopGreenScale), `green_stamp_${Math.round(150 * fopGreenScale)}px.svg`)}
                        className="mt-1 text-[10px] font-black text-emerald-600 hover:text-emerald-700 hover:underline flex items-center justify-center gap-1 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-100 transition-all shadow-sm w-full"
                      >
                        📥 הורד מדבקה (SVG)
                      </button>
                    </>
                  )}
                </div>
                <div className="flex flex-col w-full gap-1.5 pt-3 border-t border-stone-200/60 text-center">
                  <span className="text-[9px] font-black text-stone-400">הגדרה להדפסה:</span>
                  <div className="grid grid-cols-2 gap-1 bg-stone-100 p-0.5 rounded-xl text-[10px] font-black text-stone-600 font-sans" dir="rtl">
                    <button
                      type="button"
                      onClick={() => setFopGreenSelected(true)}
                      className={`py-1.5 rounded-lg transition-all ${fopGreenSelected ? 'bg-emerald-600 text-white shadow-sm font-black' : 'hover:bg-white/50 text-stone-500'}`}
                    >
                      כן
                    </button>
                    <button
                      type="button"
                      onClick={() => setFopGreenSelected(false)}
                      className={`py-1.5 rounded-lg transition-all ${!fopGreenSelected ? 'bg-stone-500 text-white shadow-sm font-black' : 'hover:bg-white/50 text-stone-500'}`}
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
                <h5 className="text-[11px] font-black text-stone-600 uppercase tracking-widest">תוצאת תאריכי תפוגה</h5>
              </div>
              <div className="flex items-center gap-4">
                {setIsDateOmitedWithImprintText && (
                  <label className="flex items-center gap-2 cursor-pointer group">
                    <div className="relative">
                      <input 
                        type="checkbox" 
                        checked={isDateOmitedWithImprintText} 
                        onChange={(e) => setIsDateOmitedWithImprintText(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-8 h-4.5 bg-stone-100 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-emerald-600 shadow-inner"></div>
                    </div>
                    <span className="text-[10px] font-black text-stone-400 uppercase tracking-tighter">התאריך מוטבע על גבי האריזה</span>
                  </label>
                )}
                <label className="flex items-center gap-2 cursor-pointer group">
                  <div className="relative">
                    <input 
                      type="checkbox" 
                      checked={isPrintExpirationEnabled} 
                      onChange={(e) => setIsPrintExpirationEnabled?.(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-8 h-4.5 bg-stone-100 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-emerald-600 shadow-inner"></div>
                  </div>
                  <span className="text-[10px] font-black text-stone-400 uppercase tracking-tighter">הדפס על התווית</span>
                </label>
              </div>
            </div>
            
            <div className={`bg-stone-50/50 p-6 rounded-[2rem] border border-stone-100 shadow-sm transition-all ${!isPrintExpirationEnabled ? 'opacity-40 grayscale' : ''}`}>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {(() => {
                  const prodDate = productionDate ? new Date(productionDate) : new Date();
                  
                  const addDays = (date: Date, days: number) => {
                    const result = new Date(date);
                    result.setDate(result.getDate() + days);
                    return result.toLocaleDateString('he-IL');
                  };

                  const hasUseBy = useByDays && useByDays > 0;
                  const hasBestBefore = bestBeforeDays && bestBeforeDays > 0;

                  // Filter declarations related to shelf life
                  const shelfLifeKeywords = ['קירור', 'הקפאה', 'יבש', 'מוצל', 'פתיחה', 'תאריך', 'תוקף', 'אחסון', 'טמפרטורה', 'סגור'];
                  let shelfLifeDeclarations = selectedDeclarations
                    .map(id => {
                      const found = declarations.find(d => d.id === id);
                      return found ? found.text : id;
                    })
                    .filter(text => {
                      // Filter by keywords
                      const hasKeyword = shelfLifeKeywords.some(kw => text.includes(kw));
                      if (!hasKeyword) return false;
                      
                      // SPECIAL CASE: Remove "מומלץ לצרוך בתוך... מהפתיחה" from static declarations
                      // because we add it dynamically below if the numeric field is filled.
                      if (text.includes('מומלץ לצרוך') && text.includes('מהפתיחה')) return false;
                      
                      return true;
                    });
                  
                  // Always add "consumption after opening" declaration if values exist
                  if (shelfLifeAfterOpeningDays && shelfLifeAfterOpeningDays > 0) {
                    const openingText = `מומלץ לצרוך בתוך ${shelfLifeAfterOpeningDays} ימים מהפתיחה`;
                    if (!shelfLifeDeclarations.includes(openingText)) {
                      shelfLifeDeclarations.push(openingText);
                    }
                  }

                  // Final uniqueness filter
                  shelfLifeDeclarations = Array.from(new Set(shelfLifeDeclarations));
                  
                  return (
                    <div className="flex flex-col gap-6">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        <div className="space-y-1">
                          <label className="text-[9px] font-black text-stone-400 uppercase tracking-widest block px-1">תאריך ייצור</label>
                          <div className="text-xs font-bold text-stone-800">
                            {isDateOmitedWithImprintText ? 'התאריך מוטבע על גבי האריזה' : prodDate.toLocaleDateString('he-IL')}
                          </div>
                        </div>

                        {isDateOmitedWithImprintText ? (
                          hasBestBefore && !isShelfLifeFromAi ? (
                            <div className="space-y-1">
                              <label className="text-[9px] font-black text-stone-400 uppercase tracking-widest block px-1">עדיף להשתמש לפני</label>
                              <div className="text-xs font-bold text-emerald-600">
                                התאריך מוטבע על גבי האריזה
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-1">
                              <label className="text-[9px] font-black text-stone-400 uppercase tracking-widest block px-1">לשימוש עד</label>
                              <div className="text-xs font-bold text-amber-600">
                                התאריך מוטבע על גבי האריזה
                              </div>
                            </div>
                          )
                        ) : hasUseBy && !isShelfLifeFromAi ? (
                          <div className="space-y-1">
                            <label className="text-[9px] font-black text-stone-400 uppercase tracking-widest block px-1">לשימוש עד</label>
                            <div className="text-xs font-bold text-amber-600">
                              {addDays(prodDate, useByDays)}
                            </div>
                          </div>
                        ) : hasBestBefore && !isShelfLifeFromAi ? (
                          <div className="space-y-1">
                            <label className="text-[9px] font-black text-stone-400 uppercase tracking-widest block px-1">עדיף להשתמש לפני</label>
                            <div className="text-xs font-bold text-emerald-600">
                              {addDays(prodDate, bestBeforeDays)}
                            </div>
                          </div>
                        ) : null}
                      </div>

                      {shelfLifeDeclarations.length > 0 && (
                        <div className="pt-4 border-t border-stone-100/50">
                          <label className="text-[9px] font-black text-stone-400 uppercase tracking-widest block px-1 mb-2">תנאי אחסון והצהרות חיי מדף</label>
                          <div className="flex flex-wrap gap-2">
                            {shelfLifeDeclarations.map((text, i) => (
                              <span key={`shelf-life-dec-${i}-${text.substring(0, 10)}`} className="text-xs font-bold text-stone-700 bg-white px-3 py-1 rounded-full border border-stone-100 shadow-sm">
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
              {isZoomed && createPortal(
                <div className="fixed inset-0 z-[9999] bg-white overflow-y-auto w-screen h-screen" dir="rtl">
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
                    style={{ fontFamily: 'Arial, sans-serif' }}
                  >
                    <motion.div 
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                    >
                      {/* View Mode Tabs */}
                      <div className="flex justify-center mb-8 gap-3 sm:gap-4 no-print flex-wrap">
                        <button
                          type="button"
                          onClick={() => setViewMode('html')}
                          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-sm transition-all active:scale-95 shadow-lg border ${
                            viewMode === 'html'
                              ? 'bg-stone-900 border-stone-900 text-white'
                              : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50'
                          }`}
                        >
                          <Eye className="w-4.5 h-4.5" />
                          <span>תצוגת תווית HTML תקנית</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setViewMode('svg')}
                          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-sm transition-all active:scale-95 shadow-lg border ${
                            viewMode === 'svg'
                              ? 'bg-purple-600 border-purple-600 text-white'
                              : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50'
                          }`}
                        >
                          <FileCode className="w-4.5 h-4.5" />
                          <span>תצוגת SVG וקטורית להורדה</span>
                        </button>
                      </div>

                      {/* Sizing controls bar for dynamic zoom */}
                      <div className="flex justify-center mb-6 no-print">
                        <div className="bg-stone-50 border border-stone-250 rounded-2xl px-5 py-3 shadow-md flex items-center justify-center gap-4 w-auto max-w-full">
                          <span className="text-stone-700 text-xs font-black">גודל תצוגת תווית:</span>
                          
                          <button 
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setZoomLevel(prev => Math.min(prev + 0.1, 1.8));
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
                              setZoomLevel(prev => Math.max(prev - 0.1, 0.4));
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
                              maxWidth: viewMode === 'svg' ? `${baseWidth * zoomLevel + 100}px` : `${750 * zoomLevel}px`,
                              width: '100%'
                            }}
                          >
                            <div className="w-full">
                              <div className="w-full">
                                {viewMode === 'svg' ? (
                                  <div className="flex flex-col items-center justify-center w-full no-print">
                                    <div className="bg-stone-50 shadow-inner rounded-3xl p-6 border border-stone-200/60 flex items-center justify-center w-full overflow-auto max-w-full min-h-[500px]">
                                      <div 
                                        style={{ 
                                          transform: `scale(${zoomLevel})`, 
                                          transformOrigin: 'top center', 
                                          transition: 'transform 0.15s ease',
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
                                      <span className="flex items-center gap-1.5 justify-center"><Sparkles className="w-4 h-4 text-purple-600" /> תצוגת ה-SVG ניתנת להגדלה והקטנה (וקטורית לחלוטין)</span>
                                      <span className="text-stone-500 font-normal">לחצו על כפתור הייצוא הסגול בפינה כדי להוריד כקובץ SVG קריספ ישירות למחשב.</span>
                                    </div>
                                  </div>
                                ) : (
                              <>
                                <div className="text-center mb-10" style={{ marginBottom: `${30 * zoomLevel}px` }}>
                                  <h2 className="font-black text-stone-900 leading-normal" style={{ fontSize: `${36 * zoomLevel}px` }}>
                                    {recipeName}
                                    {isArabicEnabled && arabicName && (
                                      <span className="block text-stone-400 mt-2" dir="rtl" style={{ fontSize: `${20 * zoomLevel}px` }}>{arabicName}</span>
                                    )}
                                  </h2>
                                  <div className="font-black text-stone-600 tracking-tight mt-2" style={{ fontSize: `${18 * zoomLevel}px` }}>
                                    תכולה נטו: {netWeight || totalWeight} {isLiquid ? 'מ"ל' : 'גרם'}
                                  </div>
                                  {!isPrintLabelEnabled && <p className="text-amber-500 font-bold" style={{ fontSize: `${12 * zoomLevel}px` }}>הדפסת הטבלה כבויה - יוצג בתוצאה בלבד</p>}
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: `${16 * zoomLevel}px`, marginBottom: `${16 * zoomLevel}px` }}>
                                   {renderIngredientsList(false, zoomLevel)}
                                   {renderAllergensList(false, zoomLevel)}
                                </div>
                                   
                                <div 
                                  className="bg-white overflow-hidden border border-stone-200 shadow-sm"
                                  style={{ 
                                    borderRadius: `${24 * zoomLevel}px`,
                                    borderWidth: `${1 * zoomLevel}px`,
                                    marginBottom: `${24 * zoomLevel}px`
                                  }}
                                >
                                  <table 
                                    className={`w-full border-collapse ${!isPrintLabelEnabled ? 'opacity-30 grayscale' : ''}`} 
                                    dir="rtl"
                                    style={{ fontSize: `${14 * zoomLevel}px` }}
                                  >
                                    <thead>
                                      <tr style={{ borderBottom: `${4 * zoomLevel}px solid black` }}>
                                        <th 
                                          key="head-label" 
                                          className="text-right font-black bg-stone-50/50"
                                          style={{ padding: `${12 * zoomLevel}px ${16 * zoomLevel}px` }}
                                        >
                                          <div className="flex flex-col">
                                            <span>סימון תזונתי</span>
                                            {isArabicEnabled && <span style={{ fontSize: `${10 * zoomLevel}px`, color: '#666' }}>بطاقة المعلومات الغذائية</span>}
                                          </div>
                                        </th>
                                        {displayServingSizes.map((item, idx) => {
                                          const is100 = item.size === 100 && item.isAutomatic;

                                          return (
                                            <th 
                                              key={`serving-head-${item.id || idx}-${idx}`} 
                                              className={`text-center font-black group relative ${is100 ? 'bg-emerald-50/50' : ''}`}
                                              style={{ 
                                                padding: `${12 * zoomLevel}px ${16 * zoomLevel}px`,
                                                borderLeft: `${1 * zoomLevel}px solid rgba(0,0,0,0.1)`,
                                                minWidth: `${100 * zoomLevel}px`
                                              }}
                                            >
                                              <div className="flex flex-col items-center gap-1">
                                                <span className="whitespace-pre-line">{item.label}</span>
                                                {!item.isAutomatic && (
                                                  <button 
                                                    onClick={() => onRemoveServing(item.id)}
                                                    className="opacity-0 group-hover:opacity-100 absolute -top-1 -left-1 bg-red-100 text-red-600 rounded-full p-1 hover:bg-red-200 transition-all no-print"
                                                    title="הסר עמודה"
                                                  >
                                                    <X className="w-3 h-3" />
                                                  </button>
                                                )}
                                              </div>
                                            </th>
                                          );
                                        })}
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {allDisplayItems.map((req, idx) => {
                                        const unitHe = translateUnit(req.unit);
                                        const val100 = getLabelValue(req as LabelRequirement, 100);
                                        
                                        if (val100 === null) return null;

                                        const nutrient = ALL_NUTRIENTS.find(n => n.labelHe === req.item_he);
                                        const labelAr = nutrient?.labelAr;

                                        return (
                                          <tr 
                                            key={`full-nutr-${req.item_he}-${req.unit}-${idx}`} 
                                            className={`transition-colors`}
                                            style={{ 
                                              borderBottom: `${1 * zoomLevel}px solid rgba(0,0,0,0.1)`,
                                              fontWeight: req.is_child ? 'normal' : 'bold',
                                              backgroundColor: req.is_child ? 'rgba(0,0,0,0.01)' : 'transparent'
                                            }}
                                          >
                                            <td 
                                              key="cell-label" 
                                              style={{ 
                                                padding: `${10 * zoomLevel}px ${16 * zoomLevel}px`,
                                                paddingRight: req.is_child ? `${32 * zoomLevel}px` : `${16 * zoomLevel}px`,
                                                color: !req.is_child ? '#1c1917' : '#57534e'
                                              }}
                                            >
                                              <div className="nutrient-row flex items-center justify-between gap-4">
                                                <div className="flex flex-col">
                                                  {(() => {
                                                    if (req.is_child) {
                                                      const idx_in_all = allDisplayItems.findIndex(item => item.item_he === req.item_he);
                                                      const prevItems = allDisplayItems.slice(0, idx_in_all).reverse();
                                                      const parent = prevItems.find(item => !item.is_child);
                                                      const isFirstChild = !prevItems[0]?.is_child;
                                                      
                                                      if (isFirstChild && parent) {
                                                        const parentName = String(parent.item_he);
                                                        const prefix = parentName.includes('פחמימות') ? 'מתוכן:' : 'מתוכם:';
                                                        const prefixAr = 'منها:';
                                                        return (
                                                          <div className="flex items-center gap-3 mb-1">
                                                            <span className="font-black text-stone-900" style={{ fontSize: `${13 * zoomLevel}px` }}>{prefix}</span>
                                                            {isArabicEnabled && <span className="font-bold text-stone-500" style={{ fontSize: `${13 * zoomLevel}px` }}>{prefixAr}</span>}
                                                          </div>
                                                        );
                                                      }
                                                    }
                                                    return null;
                                                  })()}
                                                  <span className="label-he flex-1">
                                                    {String(req.item_he).includes(`(${unitHe})`) ? String(req.item_he) : `${req.item_he}${unitHe ? ` (${unitHe})` : ''}`}
                                                  </span>
                                                </div>
                                                {isArabicEnabled && labelAr && (
                                                  <span className="label-ar text-stone-400 font-bold whitespace-nowrap" dir="rtl" style={{ fontSize: `${12 * zoomLevel}px` }}>
                                                    {labelAr} {nutrient?.unitAr ? `(${nutrient.unitAr})` : ''}
                                                  </span>
                                                )}
                                              </div>
                                            </td>
                                            {displayServingSizes.map((item, sIdx) => {
                                              return (
                                                <td 
                                                  key={`serving-val-${item.id || sIdx}-${sIdx}`} 
                                                  className="text-center whitespace-nowrap"
                                                  style={{ 
                                                    padding: `${10 * zoomLevel}px ${16 * zoomLevel}px`,
                                                    borderLeft: `${1 * zoomLevel}px solid rgba(0,0,0,0.05)`,
                                                    fontWeight: item.size === 100 && item.isAutomatic ? '900' : 'normal'
                                                  }} 
                                                  dir="ltr"
                                                >
                                                  <div className="flex flex-col items-center">
                                                    <span>{getLabelValue(req as LabelRequirement, item.size) || '-'}</span>
                                                  </div>
                                                </td>
                                              );
                                            })}
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                  {renderFopStamps(false, zoomLevel)}
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: `${16 * zoomLevel}px` }}>
                                  {renderManufacturerInfo(false, zoomLevel)}
                                  {renderShelfLifeLabelBlock(false, zoomLevel)}
                                  {renderCategorizedDeclarations(false, zoomLevel)}
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                      
                    <div className="mt-8 p-6 bg-stone-50 rounded-3xl border border-stone-200 text-stone-500 font-bold text-xs sm:text-sm text-center italic">
                      * הערכים המחושבים עשויים להשתנות בהתאם לתהליך הבישול והייבוש הסופי.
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
              document.body
            )}

              {isGuideZoomed && createPortal(
                <div className="fixed inset-0 z-[9999] bg-white overflow-y-auto w-screen h-screen" dir="rtl">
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
                        <h3 className="font-black text-4xl sm:text-6xl tracking-tight text-stone-900">מדריך חוקי רגולציה</h3>
                        <div className="h-2 w-32 bg-emerald-500 mx-auto rounded-full" />
                        <p className="text-stone-400 font-bold text-sm sm:text-xl uppercase tracking-[0.2em] pt-4">הנחיות סימון תזונתי - רגולציה ישראלית 2024</p>
                      </div>

                      <div className="space-y-10">
                        <div className="bg-stone-50 p-10 rounded-[3rem] border border-stone-200">
                          <h4 className="text-2xl font-black text-stone-900 mb-6 flex items-center gap-4">
                            <span className="w-2 h-8 bg-emerald-500 rounded-full" />
                            תעדוף וסדר הצגת רכיבים
                          </h4>
                          <div className="text-lg text-stone-600 leading-relaxed space-y-4">
                            <p>על פי תקנות משרד הבריאות, סימון תזונתי חייב להופיע בטבלה ברורה ובסדר ספציפי המאפשר לצרכן להשוות בין מוצרים בקלות.</p>
                            <p className="font-bold text-stone-800">הסדר המחייב:</p>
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
                                <p className="font-black text-stone-400 text-xs uppercase tracking-widest mb-2">ערכים מעל 10</p>
                                <p className="text-stone-800 font-bold">מעגלים למספר השלם הקרוב ביותר.</p>
                              </div>
                              <div className="bg-white p-6 rounded-2xl border border-stone-100 shadow-sm">
                                <p className="font-black text-stone-400 text-xs uppercase tracking-widest mb-2">ערכים בין 0.5 ל-10</p>
                                <p className="text-stone-800 font-bold">מעגלים לספרה עשרונית אחת (דיוק של 0.1).</p>
                              </div>
                            </div>
                            <div className="space-y-4">
                              <div className="bg-white p-6 rounded-2xl border border-stone-100 shadow-sm">
                                <p className="font-black text-stone-400 text-xs uppercase tracking-widest mb-2">מקרים בהם יירשם "0"</p>
                                <p className="text-stone-800">סימון "0" יתבצע כאשר התכולה נמוכה מהסף המינימלי:</p>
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
                          <p className="text-lg text-stone-600 mb-6 font-medium">ערך האנרגיה מחושב לפי סכום המכפלות של אבות המזון במקדמי ההמרה הרשמיים:</p>
                          <div className="bg-emerald-950 p-8 sm:p-12 rounded-[2.5rem] shadow-2xl overflow-x-auto" dir="ltr">
                            <p className="text-emerald-400 font-mono text-xl sm:text-3xl text-center whitespace-nowrap">
                              (P*4) + (C*4) + (F*9) + (Pol*2.4) + (Fib*2) + (Alc*7)
                            </p>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4 mt-8">
                            {[
                              { label: 'חלבון', coef: '*4' },
                              { label: 'פחמימות', coef: '*4' },
                              { label: 'שומן', coef: '*9' },
                              { label: 'פוליאולים', coef: '*2.4' },
                              { label: 'סיבים', coef: '*2' },
                              { label: 'אלכוהול', coef: '*7' },
                            ].map(item => (
                              <div key={item.label} className="bg-white p-4 rounded-2xl border border-stone-100 text-center">
                                <p className="text-[10px] font-black text-stone-400 uppercase mb-1">{item.label}</p>
                                <p className="text-lg font-black text-stone-900">{item.coef}</p>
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
                document.body
              )}

              <motion.div 
                layoutId="nutrition-label-container"
                className={`
                  mx-auto bg-white border-2 border-black font-sans text-right relative z-[210] overflow-hidden
                  w-full transition-all group p-6 rounded-3xl
                  ${isInternalExpanded ? 'max-w-4xl' : 'max-w-sm cursor-pointer hover:border-emerald-500 hover:shadow-2xl'}
                `}
                dir="rtl"
                style={{ fontFamily: 'Arial, sans-serif' }}
                onClick={() => !isInternalExpanded && setIsInternalExpanded(true)}
              >
                {/* Header for Expand/Collapse Control */}
                <div className="flex items-center justify-between border-b-2 border-black pb-3 mb-5">
                   <div className="flex items-center gap-2">
                     <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center text-white">
                       <LayoutGrid className="w-4 h-4" />
                     </div>
                     <span className="text-xs font-black text-stone-400 uppercase tracking-widest">
                       {isInternalExpanded ? 'תצוגה מורחבת' : 'תצוגה מקוצרת'}
                     </span>
                   </div>
                   <button 
                     onClick={(e) => {
                       e.stopPropagation();
                       setIsInternalExpanded(!isInternalExpanded);
                     }}
                     className="p-2 hover:bg-stone-100 rounded-xl transition-all"
                   >
                     {isInternalExpanded ? <ChevronDown className="w-5 h-5" /> : <ChevronUp className="w-5 h-5 text-stone-300" />}
                   </button>
                </div>

                {isInternalExpanded ? (
                  /* Expanded Inline View */
                  <div className="space-y-6">
                    <div className="text-right space-y-2 border-b border-stone-100 pb-4">
                      <h2 className="text-xl sm:text-2xl font-black text-stone-900">{recipeName}</h2>
                      {isArabicEnabled && arabicName && <h3 className="text-sm font-bold text-stone-400" dir="rtl">{arabicName}</h3>}
                      <p className="text-lg font-bold text-stone-600">
                        תכולה נטו: {netWeight || totalWeight} {isLiquid ? 'מ"ל' : 'גרם'}
                      </p>
                    </div>

                    {renderIngredientsList(false, 1)}
                    {renderAllergensList(false, 1)}

                    <div className="overflow-x-auto no-scrollbar border border-stone-100 rounded-2xl">
                      <table className={`w-full border-collapse text-sm ${!isPrintLabelEnabled ? 'opacity-30 grayscale' : ''}`} dir="rtl">
                        <thead>
                          <tr className="border-b-4 border-black">
                            <th className="py-3 text-right font-black px-2 bg-stone-50/50">
                              <div className="flex flex-col">
                                <span>סימון תזונתי</span>
                                {isArabicEnabled && <span className="text-[10px] text-stone-400 font-normal">بطاقة المعلومات الغذائية</span>}
                              </div>
                            </th>
                              {displayServingSizes.map((item, sIdx) => {
                                const size = typeof item === 'number' ? item : item.size;
                                const label = typeof item === 'number' ? `ל-${size} ג'` : item.label;
                                return (
                                  <th 
                                    key={`inline-head-${size}-${sIdx}`} 
                                    className="py-3 text-center font-black border-l border-black/10 px-4 group/col cursor-default hover:bg-stone-100 transition-colors"
                                  >
                                    <div className="flex flex-col">
                                      <span>{label}</span>
                                      <span className="text-[8px] text-stone-300 font-bold opacity-0 group-hover/col:opacity-100 transition-opacity">הדגשת עמודה</span>
                                    </div>
                                  </th>
                                );
                              })}
                          </tr>
                        </thead>
                        <tbody>
                          {allDisplayItems.slice(0, isInternalExpanded ? allDisplayItems.length : 6).map((req, idx) => {
                            const val100 = getLabelValue(req as LabelRequirement, 100);
                            if (val100 === null) return null;
                            const unitHe = translateUnit(req.unit);
                            return (
                              <tr key={`inline-nutr-${req.item_he}-${idx}`} className={`border-b border-black/10 ${req.is_child ? 'bg-stone-50/30' : 'font-bold'}`}>
                                <td className={`py-3 px-2 ${req.is_child ? 'pr-6' : ''}`}>
                                  <div className="flex flex-col">
                                    {(() => {
                                      if (req.is_child) {
                                        const idx_in_all = allDisplayItems.findIndex(item => item.item_he === req.item_he);
                                        const prevItems = allDisplayItems.slice(0, idx_in_all).reverse();
                                        const parent = prevItems.find(item => !item.is_child);
                                        const isFirstChild = !prevItems[0]?.is_child;
                                        
                                        if (isFirstChild && parent) {
                                          const parentName = String(parent.item_he);
                                          const prefix = parentName.includes('פחמימות') ? 'מתוכן:' : 'מתוכם:';
                                          const prefixAr = 'منها:';
                                          return (
                                            <div className="flex items-center gap-2 mb-1">
                                              <span className="text-xs sm:text-sm font-black text-stone-900">{prefix}</span>
                                              {isArabicEnabled && <span className="text-[10px] font-bold text-stone-400">{prefixAr}</span>}
                                            </div>
                                          );
                                        }
                                      }
                                      return null;
                                    })()}
                                    <div className="flex items-center justify-between gap-2">
                                      <span className={`text-xs sm:text-sm font-bold ${req.is_child ? 'text-stone-600' : 'text-stone-900 font-black'}`}>
                                        {String(req.item_he).includes(`(${unitHe})`) ? String(req.item_he) : `${req.item_he}${unitHe ? ` (${unitHe})` : ''}`}
                                      </span>
                                      {isArabicEnabled && (
                                        <span className="text-xs text-stone-400 font-bold" dir="rtl">
                                          {ALL_NUTRIENTS.find(n => n.labelHe === req.item_he)?.labelAr || ALL_NUTRIENTS.find(n => n.label === req.item_he)?.labelAr} {ALL_NUTRIENTS.find(n => n.labelHe === req.item_he)?.unitAr ? `(${ALL_NUTRIENTS.find(n => n.labelHe === req.item_he)?.unitAr})` : ''}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </td>
                                {displayServingSizes.map((item, sIdx) => {
                                  const size = typeof item === 'number' ? item : item.size;
                                  return (
                                    <td 
                                      key={`inline-val-${size}-${sIdx}`} 
                                      onClick={() => onShowCalculationDetails?.(req.item_he, size)}
                                      className="py-3 px-2 text-center border-l border-black/5 hover:bg-emerald-50 hover:font-black cursor-pointer transition-all group/cell" 
                                      dir="ltr"
                                    >
                                      <div className="relative">
                                        {getLabelValue(req as LabelRequirement, size) || '-'}
                                        <span className="absolute -top-4 left-1/2 -translate-x-1/2 text-[8px] text-emerald-600 font-black opacity-0 group-hover/cell:opacity-100 transition-opacity whitespace-nowrap">פירוט חישוב</span>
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
                    
                    <div className="w-full">
                      <button 
                        onClick={() => setIsZoomed(true)}
                        className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-black text-sm flex items-center justify-center gap-3 hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-100"
                      >
                        פתיחה במסך מלא לעריכה והדפסה
                        <Maximize2 className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Compact Preview State */
                  <div className="space-y-5">
                    <div className="flex items-center justify-between border-b-2 border-black pb-3">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center text-white">
                          <Maximize2 className="w-4 h-4" />
                        </div>
                      </div>
                      <ChevronUp className="w-5 h-5 text-stone-300 group-hover:text-emerald-500 group-hover:-translate-y-1 transition-all" />
                    </div>
                    
                    <div className="grid grid-cols-2 gap-3">
                              {allDisplayItems.slice(0, 4).map((req, idx) => {
                                const val = getLabelValue(req as LabelRequirement, 100);
                                if (val === null) return null;
                                return (
                                  <div key={`preview-nutrient-${req.item_he}-${req.unit}-${idx}`} className="bg-stone-50 p-3 rounded-2xl border border-stone-100 hover:bg-white hover:border-emerald-200 transition-colors flex flex-col justify-between">
                                    <div className="flex items-start justify-between gap-1 mb-1">
                                      <p className="text-[10px] font-black text-stone-400 uppercase tracking-widest">{req.item_he}</p>
                              {isArabicEnabled && (
                                <p className="text-[9px] font-bold text-stone-400 text-left" dir="rtl">
                                  {ALL_NUTRIENTS.find(n => n.labelHe === req.item_he)?.labelAr}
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

                    <div className="pt-4 border-t border-stone-100">
                      <button className="w-full py-3 bg-stone-900 text-white rounded-xl text-xs font-black flex items-center justify-center gap-2 group-hover:bg-emerald-600 transition-colors">
                        צפה בתווית המלאה
                        <Maximize2 className="w-3 h-3" />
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
                    <p className="text-[10px] text-stone-400 font-bold uppercase tracking-widest mt-0.5">לחץ להגדלה למסך מלא</p>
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
                    {showExplanation ? <ChevronUp className="w-5 h-5 text-stone-300" /> : <ChevronDown className="w-5 h-5 text-stone-300" />}
                  </button>
                </div>
              </div>
              
              <AnimatePresence>
                {showExplanation && (
                  <motion.div 
                    key="explanation-content"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="px-8 pb-8 space-y-6 text-xs text-stone-600 leading-relaxed border-t border-stone-100 pt-6">
                      <div className="bg-stone-50 p-4 rounded-xl border border-stone-100">
                        <p className="font-black text-stone-800 mb-2 flex items-center gap-2">
                           <span className="w-1.5 h-4 bg-emerald-500 rounded-full" />
                           תעדוף וסדר (Priority):
                        </p>
                        <p>הרכיבים מסודרים לפי סדר החשיבות שנקבע בתקנות (אנרגיה, שומנים, נתרן, פחמימות, חלבונים).</p>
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
                        <p className="font-mono text-[10px] bg-white p-3 rounded-lg border border-stone-200 text-left shadow-inner text-blue-700" dir="ltr">
                          (P*4) + (C_net*4) + (F*9) + (Pol*2.4) + (Alc*7) + (Fib*2)
                        </p>
                        <p className="text-[9px] mt-2 text-stone-400 font-medium">* החישוב מתבצע לפי מקדמי המרה רשמיים לאבות המזון.</p>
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
