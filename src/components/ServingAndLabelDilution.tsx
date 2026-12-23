import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Calculator, Plus, X, LayoutGrid, Lock, Eye, Info, CheckCircle2, Scale, Table, Search, HelpCircle 
} from 'lucide-react';
import { CustomServing } from '../types';

const LABEL_TO_CODE: Record<string, string> = {
  'fat_g': 'סך השומנים',
  'saturated_fat_g': 'חומצות שומן רוויות',
  'trans_fat_g': 'חומצות שומן טראנס',
  'cholesterol_mg': 'כולסטרול',
  'sodium_mg': 'נתרן',
  'carbs_g': 'סך הפחמימות',
  'sugars_g': 'סוכרים',
  'sugar_alcohols_g': 'רב-כהליים',
  'starch_g': 'עמילנים',
  'fiber_g': 'סיבים תזונתיים',
  'protein_g': 'חלבונים',
  'energy_kcal': 'אנרגיה',
  'vitamin_a_mcg': 'ויטמין A',
  'vitamin_c_mg': 'ויטמין C',
  'vitamin_d_mcg': 'ויטמין D',
  'vitamin_e_mg': 'ויטמין E',
  'vitamin_k_mcg': 'ויטמין K',
  'vitamin_b1_mg': 'ויטמין B1 (תיאמין)',
  'vitamin_b2_mg': 'ויטמין B2 (ריבופלאבין)',
  'vitamin_b3_mg': 'ויטמין B3 (ניאצין)',
  'vitamin_b6_mg': 'ויטמין B6',
  'vitamin_b12_mcg': 'ויטמין B12',
  'vitamin_b9_mcg': 'ויטמין B9 (פולאט)',
  'calcium_mg': 'סידן',
  'iron_mg': 'ברזל',
  'magnesium_mg': 'מגנזיום',
  'potassium_mg': 'אשלגן',
  'zinc_mg': 'אבץ'
};

interface NutrientItem {
  id: string;
  label: string;
  unit: string;
  labelHe: string;
  labelEn: string;
  labelAr: string;
  unitHe: string;
  unitEn: string;
  unitAr: string;
}

import { NUTRITION_LABELING_REQUIREMENTS } from '../constants/labelingRequirements';
import { 
  roundNutrientByStandard, 
  getStandardCodeHe, 
  getStandardNameHe, 
  getRegulatoryStandard 
} from '../utils/regulatoryStandard';

export const roundNutrientSI1145 = (val: number, nutrientId: string): string => {
  return roundNutrientByStandard(val, nutrientId);
};

interface ServingAndLabelDilutionProps {
  showServingOnLabel: boolean;
  setShowServingOnLabel: (val: boolean) => void;
  servingSizes: CustomServing[];
  setServingSizes: (val: CustomServing[]) => void;
  currentServingInput: number;
  setCurrentServingInput: (val: number) => void;
  hasServingScenarioIngredients: boolean;
  isLiquid: boolean;
  recipeDensity: number | undefined;
  dashboardNutrients: NutrientItem[];
  energyValues: { standard: number; formulated: number };
  postDilutionSummary: Record<string, number>;
  postDilutionNetWeight: number;
  manuallySelectedNutrients: Set<string>;
  calorieCalculationMethod: 'formulated' | 'lab';
  setCalorieCalculationMethod: (val: 'formulated' | 'lab') => void;
  effectiveNutrients100g: Record<string, number>;
  setShowCalculationDetails: (details: any) => void;
  toggleLabelNutrient: (labelName: string) => void;
  getServingScenarioValuePer100g: (nutrientId: string) => number;
  getServingScenarioStandardEnergy100g: () => number;
  getServingScenarioFormulatedEnergy100g: () => number;
  getMarkingReasonText: (nutrientId: string, labelName: string) => string | null;
  isNutrientMandatory: (req: any) => boolean;
  formatNutrientValue: (val: number) => string | number;
  calculateSummaryCustomCaloriesPost: () => number;
  useLabValues?: Record<string, boolean>;
  labValues?: Record<string, number>;
  useServingLabValues?: Record<string, boolean>;
  servingLabValues?: Record<string, number>;
  nutrientsSummary?: Record<string, number>;
  netWeight?: number;
  totalWeight?: number;
}

export const ServingAndLabelDilution: React.FC<ServingAndLabelDilutionProps> = ({
  showServingOnLabel,
  setShowServingOnLabel,
  servingSizes,
  setServingSizes,
  currentServingInput,
  setCurrentServingInput,
  hasServingScenarioIngredients,
  isLiquid,
  recipeDensity,
  dashboardNutrients,
  energyValues,
  postDilutionSummary,
  postDilutionNetWeight,
  manuallySelectedNutrients,
  calorieCalculationMethod,
  setCalorieCalculationMethod,
  effectiveNutrients100g,
  setShowCalculationDetails,
  toggleLabelNutrient,
  getServingScenarioValuePer100g,
  getServingScenarioStandardEnergy100g,
  getServingScenarioFormulatedEnergy100g,
  getMarkingReasonText,
  isNutrientMandatory,
  formatNutrientValue,
  calculateSummaryCustomCaloriesPost,
  useLabValues = {},
  labValues = {},
  useServingLabValues = {},
  servingLabValues = {},
  nutrientsSummary = {},
  netWeight,
  totalWeight
}) => {
  const [newServingDesc, setNewServingDesc] = useState('');
  const [newServingWeight, setNewServingWeight] = useState<number | undefined>(undefined);
  const [newServingNum, setNewServingNum] = useState<number | string>(1);
  const [showServingTooltip, setShowServingTooltip] = useState<boolean>(false);
  const [isTooltipPinned, setIsTooltipPinned] = useState<boolean>(false);
  const servingButtonRef = useRef<HTMLButtonElement>(null);
  const tooltipCardRef = useRef<HTMLDivElement>(null);
  const [tooltipPos, setTooltipPos] = useState<{
    top: number;
    left: number;
    placement: 'top' | 'bottom';
    arrowLeft: number;
    width: number;
  } | null>(null);

  const calculateTooltipPosition = () => {
    if (!servingButtonRef.current) return;
    const rect = servingButtonRef.current.getBoundingClientRect();
    const tooltipWidth = Math.min(340, window.innerWidth - 24);
    const estimatedHeight = 210;
    
    // Check available space above vs below in viewport
    const spaceAbove = rect.top;
    const spaceBelow = window.innerHeight - rect.bottom;
    
    let top: number;
    let placement: 'top' | 'bottom';
    
    // Prefer below the button whenever there is sufficient room or more space below
    if (spaceBelow >= estimatedHeight + 10 || spaceBelow >= spaceAbove) {
      placement = 'bottom';
      top = rect.bottom + 8;
    } else {
      placement = 'top';
      top = rect.top - estimatedHeight - 10;
    }
    
    // Guarantee top stays strictly inside visible viewport and below any sticky top header (header ~75px)
    top = Math.max(80, Math.min(top, window.innerHeight - estimatedHeight - 16));

    // Center horizontally over the button, but keep inside screen margins
    let left = (rect.left + rect.width / 2) - (tooltipWidth / 2);
    if (left < 12) left = 12;
    if (left + tooltipWidth > window.innerWidth - 12) {
      left = window.innerWidth - 12 - tooltipWidth;
    }
    
    // Arrow indicator horizontal position relative to the tooltip box
    const arrowLeft = Math.max(20, Math.min(tooltipWidth - 20, (rect.left + rect.width / 2) - left));

    setTooltipPos({
      top,
      left,
      placement,
      arrowLeft,
      width: tooltipWidth
    });
  };

  const handleToggleTooltip = (e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
    }
    if (isTooltipPinned) {
      setIsTooltipPinned(false);
      setShowServingTooltip(false);
    } else {
      calculateTooltipPosition();
      setIsTooltipPinned(true);
      setShowServingTooltip(true);
    }
  };

  const handleOpenTooltip = () => {
    calculateTooltipPosition();
    setShowServingTooltip(true);
  };

  const handleCloseTooltip = () => {
    if (!isTooltipPinned) {
      setShowServingTooltip(false);
    }
  };

  useEffect(() => {
    if (!showServingTooltip && !isTooltipPinned) return;

    const handleScrollOrResize = () => {
      calculateTooltipPosition();
    };

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (servingButtonRef.current && servingButtonRef.current.contains(target)) {
        return;
      }
      if (tooltipCardRef.current && tooltipCardRef.current.contains(target)) {
        return;
      }
      setShowServingTooltip(false);
      setIsTooltipPinned(false);
    };

    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showServingTooltip, isTooltipPinned]);

  const [newServingUnit, setNewServingUnit] = useState<'g' | 'ml'>(isLiquid ? 'ml' : 'g');
  const [newServingIsScenario, setNewServingIsScenario] = useState<boolean>(false);
  const [activeStd, setActiveStd] = useState(() => getRegulatoryStandard());
  const [viewMode, setViewMode] = useState<"cards" | "table">(() => {
    try {
      const saved = localStorage.getItem("serving_dilution_view_mode");
      return saved === "cards" ? "cards" : "table";
    } catch {
      return "table";
    }
  });
  const [tableSearchQuery, setTableSearchQuery] = useState("");
  const [tableFilter, setTableFilter] = useState<"all" | "on_label" | "mandatory">("all");

  const handleSetViewMode = (mode: "cards" | "table") => {
    setViewMode(mode);
    try {
      localStorage.setItem("serving_dilution_view_mode", mode);
    } catch (e) {
      console.error(e);
    }
  };

  const selectedCustomServing = servingSizes.find(s => s.weight === currentServingInput);
  const isScenarioActive = selectedCustomServing ? selectedCustomServing.isServingScenario : false;
  const activeServingUnit: "g" | "ml" = selectedCustomServing 
    ? (selectedCustomServing.unit || (isLiquid ? "ml" : "g")) 
    : (isLiquid ? "ml" : "g");
  const densityFactor = activeServingUnit === "ml" 
    ? (recipeDensity && recipeDensity > 0 ? recipeDensity : 1) 
    : 1;
  const effectiveServingGrams = currentServingInput * densityFactor;

  const counts = React.useMemo(() => {
    let onLabelCount = 0;
    let mandatoryCount = 0;
    dashboardNutrients.forEach(nutrient => {
      const labelName = LABEL_TO_CODE[nutrient.id];
      const labelReq = labelName ? NUTRITION_LABELING_REQUIREMENTS.find(r => r.item_he === labelName) : null;
      const isMandatory = nutrient.id === "energy_kcal" ? true : (labelReq ? isNutrientMandatory(labelReq) : false);
      const isSelected = nutrient.id === "energy_kcal" ? true : (labelName ? manuallySelectedNutrients.has(labelName) : false);
      if (isMandatory) mandatoryCount++;
      if (isSelected || isMandatory) onLabelCount++;
    });
    return {
      total: dashboardNutrients.length,
      onLabel: onLabelCount,
      mandatory: mandatoryCount
    };
  }, [dashboardNutrients, manuallySelectedNutrients, isNutrientMandatory]);

  const filteredDashboardNutrients = React.useMemo(() => {
    return dashboardNutrients.filter(nutrient => {
      const labelName = LABEL_TO_CODE[nutrient.id];
      const labelReq = labelName ? NUTRITION_LABELING_REQUIREMENTS.find(r => r.item_he === labelName) : null;
      const isMandatory = nutrient.id === "energy_kcal" ? true : (labelReq ? isNutrientMandatory(labelReq) : false);
      const isSelected = nutrient.id === "energy_kcal" ? true : (labelName ? manuallySelectedNutrients.has(labelName) : false);

      if (tableFilter === "mandatory" && !isMandatory) return false;
      if (tableFilter === "on_label" && !isSelected && !isMandatory) return false;

      if (tableSearchQuery.trim()) {
        const query = tableSearchQuery.trim().toLowerCase();
        const matches = (nutrient.labelHe || "").toLowerCase().includes(query) ||
                        (nutrient.labelEn || "").toLowerCase().includes(query) ||
                        (nutrient.id || "").toLowerCase().includes(query);
        if (!matches) return false;
      }

      return true;
    });
  }, [dashboardNutrients, tableFilter, tableSearchQuery, manuallySelectedNutrients, isNutrientMandatory]);

  const servingColumns = React.useMemo(() => {
    const list: {
      id: string;
      weight: number;
      unit: "g" | "ml";
      description: string;
      isServingScenario: boolean;
      isBase: boolean;
    }[] = [
      {
        id: "base-100",
        weight: 100,
        unit: isLiquid ? "ml" : "g",
        description: `100 ${isLiquid ? 'מ"ל' : "גרם"}`,
        isServingScenario: false,
        isBase: true,
      },
    ];

    servingSizes
      .filter((s) => hasServingScenarioIngredients || !s.isServingScenario)
      .forEach((s) => {
        const sUnit = (s.unit || (isLiquid ? "ml" : "g")) as "g" | "ml";
        list.push({
          id: s.id,
          weight: s.weight,
          unit: sUnit,
          description: s.description || `${s.weight} ${sUnit === "ml" ? 'מ"ל' : "גרם"}`,
          isServingScenario: !!s.isServingScenario,
          isBase: false,
        });
      });

    return list;
  }, [servingSizes, hasServingScenarioIngredients, isLiquid]);

  React.useEffect(() => {
    setNewServingUnit(isLiquid ? 'ml' : 'g');
  }, [isLiquid]);

  React.useEffect(() => {
    const handleStdChange = () => setActiveStd(getRegulatoryStandard());
    window.addEventListener('storage', handleStdChange);
    window.addEventListener('regulatoryStandardChange', handleStdChange);
    return () => {
      window.removeEventListener('storage', handleStdChange);
      window.removeEventListener('regulatoryStandardChange', handleStdChange);
    };
  }, []);

  React.useEffect(() => {
    const selectedCustomServing = servingSizes.find(s => s.weight === currentServingInput);
    const isScenarioActive = selectedCustomServing ? selectedCustomServing.isServingScenario : false;

    const hasLabEnergy = isScenarioActive
      ? !!(useServingLabValues['energy_kcal'] && servingLabValues['energy_kcal'] !== undefined)
      : !!(useLabValues['energy_kcal'] && labValues['energy_kcal'] !== undefined);

    if (hasLabEnergy && calorieCalculationMethod !== 'lab') {
      setCalorieCalculationMethod('lab');
    }
  }, [useLabValues, labValues, useServingLabValues, servingLabValues, currentServingInput, servingSizes]);

  return (
    <div className="mt-1 bg-white p-3 md:p-4 rounded-2xl border border-stone-200 space-y-3">
      <div className="flex items-center justify-end gap-3">
        <div className="flex items-center gap-2 bg-stone-100 px-3 py-1 rounded-lg border border-stone-200">
          <span className="text-[9px] font-black text-stone-500 uppercase">הפעל חישוב מנה ודילול?</span>
          <button 
            onClick={() => setShowServingOnLabel(!showServingOnLabel)}
            className={`w-8 h-5 rounded-full transition-all relative ${showServingOnLabel ? 'bg-emerald-600' : 'bg-stone-200'}`}
          >
            <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-all ${showServingOnLabel ? 'right-3.5' : 'right-0.5'}`} />
          </button>
        </div>
      </div>

      <AnimatePresence>
        {showServingOnLabel && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden space-y-3"
          >
            <div className="p-2.5 bg-emerald-50/50 rounded-xl border border-emerald-100 space-y-2 text-right">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end">
                <div className={`${hasServingScenarioIngredients ? 'md:col-span-4 lg:col-span-5' : 'md:col-span-6 lg:col-span-6'} space-y-1`}>
                  <label className="text-[9px] font-black text-stone-500 block px-0.5 text-right">תיאור מנה (יחידה, כוס וכו')</label>
                  <input 
                    type="text" 
                    value={newServingDesc}
                    onChange={(e) => setNewServingDesc(e.target.value)}
                    placeholder="תיאור המנה..."
                    className="w-full bg-white border border-emerald-100 rounded-lg px-2.5 py-1 text-xs font-bold text-stone-900 outline-none focus:ring-1 focus:ring-emerald-500 transition-all placeholder:text-stone-300 text-right h-[32px]"
                  />
                </div>

                <div className="md:col-span-3 lg:col-span-3 space-y-1">
                  <label className="text-[10px] font-black text-stone-600 block px-0.5 text-right">
                    משקל מנה
                  </label>
                  <div className="relative flex items-center">
                    <input 
                      type="number" 
                      value={newServingWeight || ''}
                      onChange={(e) => setNewServingWeight(e.target.value ? Number(e.target.value) : undefined)}
                      placeholder="0"
                      className="w-full bg-white border border-emerald-200 rounded-lg pr-3 pl-[100px] py-1.5 text-xs sm:text-sm font-black text-stone-900 outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 transition-all text-right h-[34px] shadow-2xs [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [appearance:textfield]"
                    />
                    {/* Units indicator inside the field on the left with slightly larger font */}
                    <div className="absolute left-1 top-1/2 -translate-y-1/2 flex items-center bg-stone-100 p-0.5 rounded-md border border-stone-200 shadow-inner select-none">
                      <button
                        type="button"
                        onClick={() => setNewServingUnit('g')}
                        className={`px-2 py-0.5 text-xs sm:text-[13px] font-black rounded transition-all cursor-pointer ${
                          newServingUnit === 'g'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'text-stone-500 hover:text-stone-900 hover:bg-stone-200/60'
                        }`}
                        title="סימון מנה בגרמים (גרם)"
                      >
                        גרם
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewServingUnit('ml')}
                        className={`px-2 py-0.5 text-xs sm:text-[13px] font-black rounded transition-all cursor-pointer ${
                          newServingUnit === 'ml'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'text-stone-500 hover:text-stone-900 hover:bg-stone-200/60'
                        }`}
                        title="סימון מנה במיליליטר (מ״ל)"
                      >
                        מ"ל
                      </button>
                    </div>
                  </div>
                </div>

                {/* Compact servings field with tooltip bubble */}
                <div className="md:col-span-1 lg:col-span-1 space-y-1">
                  <div className="flex items-center justify-between md:justify-center gap-1">
                    <label className="text-[10px] font-black text-stone-600 block px-0.5 text-right whitespace-nowrap">
                      מנות
                    </label>
                    <button
                      ref={servingButtonRef}
                      type="button"
                      onClick={handleToggleTooltip}
                      onMouseEnter={handleOpenTooltip}
                      onMouseLeave={handleCloseTooltip}
                      className={`transition-all p-1 rounded-full focus:outline-none flex items-center justify-center cursor-pointer shadow-xs ${
                        showServingTooltip || isTooltipPinned
                          ? 'bg-emerald-600 text-white ring-2 ring-emerald-300'
                          : 'text-emerald-700 bg-emerald-100 hover:bg-emerald-200 active:bg-emerald-300'
                      }`}
                      aria-label="הסבר על שדה מנות"
                      title="לחץ לפתיחה או נעילה של הסבר שדה מנות"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <input 
                    type="number" 
                    min="1"
                    step="1"
                    value={newServingNum}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '') {
                        setNewServingNum('' as any);
                      } else {
                        const num = parseInt(val, 10);
                        setNewServingNum(isNaN(num) || num < 1 ? 1 : num);
                      }
                    }}
                    onBlur={() => {
                      if (!newServingNum || Number(newServingNum) < 1) {
                        setNewServingNum(1);
                      }
                    }}
                    placeholder="1"
                    className="w-full max-w-[55px] md:max-w-[48px] lg:max-w-[44px] mx-auto bg-white border border-emerald-200 rounded-lg px-1.5 py-1 text-xs font-bold text-stone-900 outline-none focus:ring-1 focus:ring-emerald-500 transition-all text-center h-[34px] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [appearance:textfield]"
                    title="מספר מנות באריזה (ברירת מחדל: 1)"
                  />
                </div>

                {showServingTooltip && tooltipPos && typeof document !== 'undefined' && createPortal(
                  <div 
                    ref={tooltipCardRef}
                    onMouseEnter={() => setShowServingTooltip(true)}
                    onMouseLeave={handleCloseTooltip}
                    style={{
                      position: 'fixed',
                      top: `${tooltipPos.top}px`,
                      left: `${tooltipPos.left}px`,
                      width: `${tooltipPos.width}px`,
                      zIndex: 99999999
                    }}
                    className="bg-stone-900 text-white rounded-2xl shadow-2xl border-2 border-emerald-500/70 p-4 text-right text-xs backdrop-blur-xl pointer-events-auto select-none"
                    dir="rtl"
                  >
                    <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-stone-800">
                      <div className="flex items-center gap-2 text-emerald-400 font-black text-xs">
                        <Info className="w-4 h-4 shrink-0 text-emerald-400" />
                        <span>שדה "מנות" – הסבר והצגה בתווית</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setShowServingTooltip(false);
                          setIsTooltipPinned(false);
                        }}
                        className="text-stone-400 hover:text-white p-1 rounded-lg hover:bg-stone-800 transition-colors"
                        aria-label="סגור"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="space-y-2.5 text-[11px] leading-relaxed">
                      <div>
                        <span className="text-emerald-300 font-bold block mb-0.5">🎯 למה נועד שדה זה?</span>
                        <p className="text-stone-300">
                          מגדיר כמה מנות מהסוג הזה מכילה האריזה כולה או יחידת המוצר. ברירת המחדל תמיד מוגדרת כ-<strong>1</strong> (אריזה שהיא מנה אחת).
                        </p>
                      </div>
                      <div className="border-t border-stone-800 pt-2">
                        <span className="text-emerald-300 font-bold block mb-0.5">📍 היכן יוצג?</span>
                        <p className="text-stone-300">
                          יוצג בתווית הסימון התזונתי בסוגריים לצד תיאור המנה (לדוגמה: <em>"יחידה 30 ג' (4 מנות)"</em>) ובכותרת הטבלה תחת <strong>מספר מנות באריזה</strong> לפי דרישות התקן.
                        </p>
                      </div>
                    </div>

                    {/* Arrow indicator */}
                    <div 
                      style={{ left: `${tooltipPos.arrowLeft}px` }}
                      className={`absolute w-3.5 h-3.5 bg-stone-900 border-emerald-500/70 rotate-45 transform -translate-x-1/2 pointer-events-none ${
                        tooltipPos.placement === 'top' 
                          ? 'bottom-[-7px] border-r-2 border-b-2' 
                          : 'top-[-7px] border-l-2 border-t-2'
                      }`}
                    />
                  </div>,
                  document.body
                )}

                {hasServingScenarioIngredients && (
                  <div className="md:col-span-2 lg:col-span-1 flex flex-col items-center justify-center bg-emerald-50 p-1 rounded-lg border border-emerald-100 h-[32px]">
                    <label className="text-[8.5px] font-black text-emerald-800 uppercase block text-center leading-tight cursor-pointer" htmlFor="new-serving-scenario-chk">תרחיש מנה?</label>
                    <input 
                      id="new-serving-scenario-chk"
                      type="checkbox" 
                      checked={newServingIsScenario}
                      onChange={(e) => setNewServingIsScenario(e.target.checked)}
                      className="w-3.5 h-3.5 text-emerald-600 focus:ring-emerald-500 border-emerald-300 rounded cursor-pointer"
                    />
                  </div>
                )}

                <div className="md:col-span-2">
                  <button
                    onClick={() => {
                      if (newServingWeight && newServingWeight > 0) {
                        const newServing: CustomServing = {
                          id: Math.random().toString(36).substring(2, 9),
                          description: newServingDesc || 'מנה',
                          weight: newServingWeight,
                          numServings: Number(newServingNum) > 0 ? Number(newServingNum) : 1,
                          isServingScenario: hasServingScenarioIngredients ? newServingIsScenario : false,
                          unit: newServingUnit
                        };
                        setServingSizes([...servingSizes, newServing]);
                        setNewServingDesc('');
                        setNewServingWeight(undefined);
                        setNewServingNum(1);
                      }
                    }}
                    disabled={!newServingWeight || newServingWeight <= 0}
                    className="w-full h-[32px] flex items-center justify-center gap-1.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-30 transition-all shadow-sm active:scale-95 text-[11px] font-black uppercase tracking-wider text-center"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    הוסף מנה
                  </button>
                </div>
              </div>

              {/* Serving sizes management list */}
              <div className="flex flex-wrap gap-2 pt-1">
                <button 
                  key="column-100g" 
                  onClick={() => setCurrentServingInput(100)}
                  className={`flex items-center gap-2 px-3 py-1 rounded-xl text-xs font-bold border transition-all shadow-sm ${currentServingInput === 100 ? 'bg-emerald-600 text-white border-emerald-700 ring-2 ring-emerald-500/10' : 'bg-white text-emerald-800 border-emerald-200 hover:border-emerald-400'}`}
                >
                  <LayoutGrid className={`w-3.5 h-3.5 ${currentServingInput === 100 ? 'text-emerald-200' : 'text-emerald-400'}`} />
                  <div className="flex flex-col text-right">
                    <span>100 {isLiquid ? 'מ"ל' : 'גרם'}</span>
                  </div>
                  {!hasServingScenarioIngredients ? (
                    <div className={`w-4 h-4 flex items-center justify-center ${currentServingInput === 100 ? 'opacity-40' : 'opacity-20'}`} title={`עמודת 100 ${isLiquid ? 'מ"ל' : 'גרם'} היא חובה`}>
                      <Lock className="w-3 h-3" />
                    </div>
                  ) : (
                    <div className="w-4 h-4 flex items-center justify-center text-emerald-500 font-bold text-[9px]" title="בתרחיש מנה, המנה אינה נעולה">
                      🔓
                    </div>
                  )}
                </button>

                {servingSizes
                  .filter(serving => hasServingScenarioIngredients || !serving.isServingScenario)
                  .map((serving) => {
                    const sUnit = serving.unit || (isLiquid ? 'ml' : 'g');
                    const unitLabel = sUnit === 'ml' ? 'מ"ל' : 'גרם';
                    return (
                      <div 
                        key={serving.id} 
                        className={`flex items-center gap-2 px-3 py-1 rounded-xl text-xs font-bold border shadow-sm animate-in fade-in transition-all ${currentServingInput === serving.weight ? 'bg-emerald-200 text-emerald-950 border-emerald-400 ring-2 ring-emerald-500/10' : 'bg-emerald-50/50 text-emerald-900 border-emerald-200 hover:border-emerald-300'}`}
                      >
                        <button 
                          onClick={() => setCurrentServingInput(serving.weight)}
                          className="flex items-center gap-2 text-right"
                        >
                          <Calculator className="w-3.5 h-3.5 text-emerald-600" />
                          <div className="flex flex-col text-right">
                            <div className="flex items-center gap-1 flex-row-reverse">
                              <span>
                                {serving.description} ({serving.weight} {unitLabel}{serving.numServings && serving.numServings > 1 ? ` • ${serving.numServings} מנות` : ''})
                              </span>
                              {serving.isServingScenario && (
                                <span className="text-[7.5px] bg-amber-100 text-amber-800 font-black px-1 py-0.2 rounded scale-90 whitespace-nowrap">תרחיש</span>
                              )}
                            </div>
                          </div>
                        </button>

                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            setServingSizes(servingSizes.filter(s => s.id !== serving.id));
                            if (currentServingInput === serving.weight) setCurrentServingInput(100);
                          }}
                          className="w-5 h-5 flex items-center justify-center rounded-full transition-all hover:bg-white/50 text-stone-400 hover:text-red-500"
                          title="הסר מהתווית"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
              </div>
            </div>


            {/* View Mode Switcher and Serving Info */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 pt-2 pb-1 px-1 border-t border-emerald-100/60 mt-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-black text-stone-800">
                  ערכים תזונתיים
                </span>
                {isScenarioActive && hasServingScenarioIngredients && (
                  <span className="text-[9.5px] bg-amber-100 text-amber-900 border border-amber-300 font-black px-2 py-0.5 rounded-lg">
                    תרחיש מנה פעיל (כולל בישול/דילול)
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 self-stretch sm:self-auto justify-between sm:justify-end">
                {/* Search input in toolbar */}
                <div className="relative w-36 sm:w-44">
                  <input
                    type="text"
                    value={tableSearchQuery}
                    onChange={(e) => setTableSearchQuery(e.target.value)}
                    placeholder="חיפוש רכיב..."
                    className="w-full bg-stone-50 hover:bg-white focus:bg-white border border-stone-200 rounded-lg pr-7 pl-6 py-1 text-xs text-stone-800 outline-none focus:ring-1 focus:ring-emerald-500 transition-all text-right placeholder:text-stone-400"
                  />
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  {tableSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setTableSearchQuery("")}
                      className="absolute left-1.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 p-0.5 rounded-full"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* View Mode Toggle: Cards vs Table */}
                <div className="flex items-center bg-stone-100 p-0.5 rounded-xl border border-stone-200 shrink-0 shadow-xs">
                  <button
                    type="button"
                    onClick={() => handleSetViewMode("cards")}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs transition-all cursor-pointer ${
                      viewMode === "cards"
                        ? "bg-white text-emerald-800 shadow-xs border border-stone-200 font-black"
                        : "text-stone-500 hover:text-stone-800 font-bold"
                    }`}
                    title="תצוגת כרטיסיות"
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>כרטיסיות</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetViewMode("table")}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs transition-all cursor-pointer ${
                      viewMode === "table"
                        ? "bg-emerald-600 text-white shadow-xs font-black"
                        : "text-stone-500 hover:text-stone-800 font-bold"
                    }`}
                    title="תצוגת טבלה"
                  >
                    <Table className="w-3.5 h-3.5" />
                    <span>טבלה</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Quick Filter Chips */}
            <div className="flex items-center gap-1.5 pt-1 px-1 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setTableFilter("all")}
                className={`px-2.5 py-0.5 text-[10px] font-bold rounded-full transition-all cursor-pointer whitespace-nowrap ${
                  tableFilter === "all"
                    ? "bg-emerald-700 text-white font-black shadow-xs"
                    : "bg-stone-100 text-stone-600 hover:bg-stone-200 border border-stone-200/60"
                }`}
              >
                הכל ({counts.total})
              </button>
              <button
                type="button"
                onClick={() => setTableFilter("on_label")}
                className={`px-2.5 py-0.5 text-[10px] font-bold rounded-full transition-all cursor-pointer whitespace-nowrap ${
                  tableFilter === "on_label"
                    ? "bg-emerald-700 text-white font-black shadow-xs"
                    : "bg-stone-100 text-stone-600 hover:bg-stone-200 border border-stone-200/60"
                }`}
              >
                בתווית בלבד ({counts.onLabel})
              </button>
              <button
                type="button"
                onClick={() => setTableFilter("mandatory")}
                className={`px-2.5 py-0.5 text-[10px] font-bold rounded-full transition-all cursor-pointer whitespace-nowrap ${
                  tableFilter === "mandatory"
                    ? "bg-emerald-700 text-white font-black shadow-xs"
                    : "bg-stone-100 text-stone-600 hover:bg-stone-200 border border-stone-200/60"
                }`}
              >
                חובה בתווית ({counts.mandatory})
              </button>
            </div>

            {filteredDashboardNutrients.length === 0 ? (
              <div className="p-8 text-center bg-stone-50 rounded-2xl border border-stone-200 text-stone-500 font-bold text-xs space-y-2 mt-2">
                <p>לא נמצאו רכיבים תזונתיים התואמים את החיפוש או הסינון.</p>
                {(tableSearchQuery || tableFilter !== "all") && (
                  <button
                    type="button"
                    onClick={() => { setTableSearchQuery(""); setTableFilter("all"); }}
                    className="px-3 py-1 bg-white border border-stone-200 rounded-lg text-emerald-700 hover:bg-emerald-50 text-xs font-bold transition-all shadow-xs"
                  >
                    איפוס סינון וחיפוש
                  </button>
                )}
              </div>
            ) : viewMode === "cards" ? (
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2 mt-2 animate-in fade-in duration-300">
                {filteredDashboardNutrients.map(nutrient => {
                const selectedCustomServing = servingSizes.find(s => s.weight === currentServingInput);
                const isScenarioActive = selectedCustomServing ? selectedCustomServing.isServingScenario : false;
                const activeServingUnit: 'g' | 'ml' = selectedCustomServing 
                  ? (selectedCustomServing.unit || (isLiquid ? 'ml' : 'g')) 
                  : (isLiquid ? 'ml' : 'g');
                const densityFactor = activeServingUnit === 'ml' 
                  ? (recipeDensity && recipeDensity > 0 ? recipeDensity : 1) 
                  : 1;
                const effectiveServingGrams = currentServingInput * densityFactor;

                if (nutrient.id === 'energy_kcal') {
                  const formulatedInServing = (energyValues.formulated * effectiveServingGrams) / 100;
                  const formulatedAmount = formulatedInServing * 100 / currentServingInput;
                  
                  const formulatedAmountPost = calculateSummaryCustomCaloriesPost();
                  const formulatedInServingPost = (formulatedAmountPost * effectiveServingGrams) / postDilutionNetWeight;

                  const labelName = LABEL_TO_CODE[nutrient.id];
                  const labelReq = labelName ? NUTRITION_LABELING_REQUIREMENTS.find(r => r.item_he === labelName) : null;
                  const isMandatory = labelReq ? isNutrientMandatory(labelReq) : false;
                  const isSelected = labelName ? manuallySelectedNutrients.has(labelName) : false;

                  const labEnergy100g = isScenarioActive
                    ? ((useServingLabValues['energy_kcal'] && servingLabValues['energy_kcal'] !== undefined) 
                        ? servingLabValues['energy_kcal'] 
                        : ((useLabValues['energy_kcal'] && labValues['energy_kcal'] !== undefined) ? labValues['energy_kcal'] : null))
                    : ((useLabValues['energy_kcal'] && labValues['energy_kcal'] !== undefined) ? labValues['energy_kcal'] : null);

                  const labEnergyInServing = labEnergy100g !== null ? ((labEnergy100g * effectiveServingGrams) / 100) : null;

                  return (
                    <div key={`summary-energy`} className={`bg-white/80 p-2.5 rounded-2xl border transition-all text-right col-span-2 md:col-span-4 ${isSelected ? 'border-emerald-300 shadow-sm' : 'border-emerald-100'}`}>
                      <div className="flex justify-between items-center mb-1.5 gap-2 border-b border-stone-100 pb-1">
                        <div className="flex items-center gap-2 overflow-hidden">
                          <p className="text-xs font-black text-stone-800 uppercase tracking-tight">{nutrient.labelHe}</p>
                          <span className="text-[9px] text-stone-400 font-bold uppercase">בחר מקור לחישוב בתווית:</span>
                        </div>
                        {labelName && (
                          <div className="flex items-center gap-1.5 inline-flex">
                            <div className="relative group/tooltip inline-block z-10 font-bold">
                              <div className="p-0.5 rounded text-stone-400 hover:text-emerald-600 transition-colors cursor-help">
                                <Info className="w-3 h-3" />
                              </div>
                              <div className="absolute right-0 bottom-full mb-1.5 hidden group-hover/tooltip:block bg-stone-900 text-white text-[10px] p-2 rounded-lg w-56 leading-normal z-[200] shadow-xl text-right pointer-events-none border border-stone-800 font-medium">
                                אנרגיה (קלוריות) היא רכיב חובה בסימון תזונתי על פי {getStandardNameHe(activeStd)}.
                                <div className="absolute top-full right-2 border-4 border-transparent border-t-stone-900" />
                              </div>
                            </div>
                            <div
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleLabelNutrient(labelName);
                              }}
                              className={`text-[8.5px] px-2 py-0.5 rounded-full font-black uppercase shrink-0 cursor-pointer transition-all ${
                                isMandatory 
                                  ? 'bg-emerald-100 text-emerald-700 pointer-events-none' 
                                  : isSelected 
                                    ? 'bg-emerald-500 text-white shadow-sm' 
                                    : 'bg-stone-100 text-stone-400 hover:bg-stone-200'
                              }`}
                            >
                              {isMandatory ? 'חובה' : isSelected ? 'בתווית' : '+ תווית'}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-2">
                        {(() => {
                          const hasLabEnergy = labEnergy100g !== null;
                          const formEnergyRaw = isScenarioActive && hasServingScenarioIngredients
                            ? ((getServingScenarioFormulatedEnergy100g() * effectiveServingGrams) / 100)
                            : formulatedInServing;

                          return (
                            <div className={`${isScenarioActive && hasServingScenarioIngredients ? 'bg-amber-50/20 border-amber-200' : 'bg-stone-50/50 border-stone-100'} p-2 rounded-xl border space-y-1.5`}>
                              <div className="flex items-center justify-between">
                                <span className={`text-[9px] font-black uppercase ${isScenarioActive && hasServingScenarioIngredients ? 'text-amber-800' : 'text-stone-500'}`}>
                                  {isScenarioActive && hasServingScenarioIngredients ? 'תרחיש מנה + בישול (אנרגיה במנה לפי נוסחת Atwater)' : 'חישוב אנרגיה במנה לפי נוסחת Atwater'}
                                </span>
                                <span className={`text-[9px] font-black ${isScenarioActive && hasServingScenarioIngredients ? 'text-amber-600' : 'text-emerald-600'}`}>
                                  {currentServingInput} {activeServingUnit === 'ml' ? 'מ"ל' : 'גרם'}
                                </span>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                <button 
                                  onClick={() => setCalorieCalculationMethod('formulated')}
                                  className={`p-1.5 rounded-lg border transition-all text-right group relative overflow-hidden ${calorieCalculationMethod !== 'lab' ? 'bg-emerald-50 border-emerald-300 ring-1 ring-emerald-500/10' : 'bg-white border-stone-100 hover:border-emerald-100'}`}
                                >
                                  <p className={`text-[8.5px] font-black uppercase leading-none mb-1 ${calorieCalculationMethod !== 'lab' ? 'text-emerald-700' : 'text-stone-400'}`}>לפי חישוב Atwater</p>
                                  <div className="flex flex-col items-start w-full">
                                    <span className={`text-xs font-black leading-none ${calorieCalculationMethod !== 'lab' ? 'text-emerald-950' : 'text-stone-700'}`}>
                                      {formatNutrientValue(formEnergyRaw)} קק"ל
                                    </span>
                                    <div className="mt-1 pt-0.5 border-t border-stone-100 w-full flex items-center justify-between">
                                      <span className="text-[7.5px] text-stone-400 font-bold">{getStandardCodeHe(activeStd)}:</span>
                                      <span className="text-[9px] font-black text-emerald-800 bg-emerald-100/80 px-1 py-0.2 rounded">
                                        {roundNutrientSI1145(formEnergyRaw, 'energy_kcal')} קק"ל
                                      </span>
                                    </div>
                                  </div>
                                  {calorieCalculationMethod !== 'lab' && (
                                    <div className="absolute top-0 left-0">
                                      <div className="bg-emerald-600 text-white p-0.5 rounded-br shadow-sm">
                                        <CheckCircle2 className="w-2 h-2" />
                                      </div>
                                    </div>
                                  )}
                                </button>

                                <button 
                                  onClick={() => {
                                    if (hasLabEnergy) {
                                      setCalorieCalculationMethod('lab');
                                    }
                                  }}
                                  disabled={!hasLabEnergy}
                                  className={`p-1.5 rounded-lg border transition-all text-right group relative overflow-hidden ${
                                    !hasLabEnergy 
                                      ? 'bg-stone-50/50 border-stone-100 opacity-50 cursor-not-allowed' 
                                      : calorieCalculationMethod === 'lab' 
                                        ? 'bg-indigo-50 border-indigo-300 ring-1 ring-indigo-500/10' 
                                        : 'bg-white border-stone-100 hover:border-indigo-100 cursor-pointer'
                                  }`}
                                  title={!hasLabEnergy ? 'ערך מעבדה לא הוזן בצעד 3' : 'בחר ערך מעבדה לתווית'}
                                >
                                  <div className="flex items-center justify-between mb-0.5">
                                    <p className={`text-[8.5px] font-black uppercase leading-none ${calorieCalculationMethod === 'lab' ? 'text-indigo-700' : 'text-stone-400'}`}>
                                      ערך מעבדה 🧪
                                    </p>
                                    {hasLabEnergy && (
                                      <span className="text-[6.5px] bg-indigo-100 text-indigo-700 font-bold px-0.5 rounded">מעבדה</span>
                                    )}
                                  </div>
                                  <div className="flex flex-col items-start w-full">
                                    <span className={`text-xs font-black leading-none ${
                                      !hasLabEnergy 
                                        ? 'text-stone-400' 
                                        : calorieCalculationMethod === 'lab' 
                                          ? 'text-indigo-950' 
                                          : 'text-stone-700'
                                    }`}>
                                      {hasLabEnergy && labEnergyInServing !== null ? `${formatNutrientValue(labEnergyInServing)} קק"ל` : 'לא הוזן'}
                                    </span>
                                    {hasLabEnergy && labEnergyInServing !== null ? (
                                      <div className="mt-1 pt-0.5 border-t border-indigo-100 w-full flex items-center justify-between">
                                        <span className="text-[7.5px] text-indigo-500 font-bold">{getStandardCodeHe(activeStd)}:</span>
                                        <span className="text-[9px] font-black text-indigo-900 bg-indigo-100/80 px-1 py-0.2 rounded">
                                          {roundNutrientSI1145(labEnergyInServing, 'energy_kcal')} קק"ל
                                        </span>
                                      </div>
                                    ) : (
                                      <span className="text-[7.5px] text-stone-400 font-bold mt-0.5">
                                        ניתן להזין בצעד 3
                                      </span>
                                    )}
                                  </div>
                                  {calorieCalculationMethod === 'lab' && (
                                    <div className="absolute top-0 left-0">
                                      <div className="bg-indigo-600 text-white p-0.5 rounded-br shadow-sm">
                                        <CheckCircle2 className="w-2 h-2" />
                                      </div>
                                    </div>
                                  )}
                                </button>
                              </div>

                              {(() => {
                                const selectedEnergyRaw = calorieCalculationMethod === 'lab' && hasLabEnergy && labEnergyInServing !== null
                                  ? labEnergyInServing
                                  : formEnergyRaw;
                                
                                const selectedSourceLabel = calorieCalculationMethod === 'lab' && hasLabEnergy && labEnergyInServing !== null
                                  ? 'ערך מעבדה 🧪'
                                  : 'נוסחת Atwater';

                                return (
                                  <div className="mt-1.5 p-1.5 bg-emerald-50/90 border border-emerald-200 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-1.5 text-right shadow-sm">
                                    <div className="flex items-center gap-2">
                                      <span className="text-[8.5px] font-black text-stone-500 uppercase">מקור: {selectedSourceLabel}:</span>
                                      <span className="text-xs font-black text-emerald-950">{formatNutrientValue(selectedEnergyRaw)} קק"ל</span>
                                    </div>
                                    <div className="bg-white px-2 py-0.5 rounded-lg border border-emerald-300 shadow-sm flex items-center gap-1.5">
                                      <span className="text-[9px] font-black text-emerald-800 uppercase">תווית:</span>
                                      <span className="text-xs font-black text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                                        {roundNutrientSI1145(selectedEnergyRaw, 'energy_kcal')} קק"ל
                                      </span>
                                    </div>
                                  </div>
                                );
                              })()}
                            </div>
                          );
                        })()}

                        <button
                          type="button"
                          onClick={() => setShowCalculationDetails({ 
                            nutrientId: 'energy_kcal', 
                            label: nutrient.labelHe, 
                            unit: nutrient.unitHe,
                            targetWeight: currentServingInput,
                            type: isScenarioActive ? 'serving' : 'base'
                          })}
                          className="w-full py-1 flex items-center justify-center gap-1 bg-emerald-500/10 hover:bg-emerald-600 hover:text-white text-emerald-800 transition-all text-[10px] font-black rounded-lg cursor-pointer select-none border border-emerald-500/20 shadow-sm"
                        >
                          <Eye className="w-3 h-3" />
                          <span>פירוט חישוב אנרגיה</span>
                        </button>
                      </div>
                    </div>
                  );
                }

                const valInServing = ((effectiveNutrients100g[nutrient.id] || 0) * effectiveServingGrams) / 100;
                          
                const labelName = LABEL_TO_CODE[nutrient.id];
                const labelReq = labelName ? NUTRITION_LABELING_REQUIREMENTS.find(r => r.item_he === labelName) : null;
                const isMandatory = labelReq ? isNutrientMandatory(labelReq) : false;
                const isSelected = labelName ? manuallySelectedNutrients.has(labelName) : false;

                const isLabUsed = isScenarioActive 
                  ? !!(useServingLabValues[nutrient.id] && servingLabValues[nutrient.id] !== undefined)
                  : !!(useLabValues[nutrient.id] && labValues[nutrient.id] !== undefined);

                const labVal100g = isScenarioActive
                  ? (useServingLabValues[nutrient.id] ? servingLabValues[nutrient.id] : labValues[nutrient.id])
                  : labValues[nutrient.id];

                const labValInServing = (isLabUsed && labVal100g !== undefined)
                  ? ((labVal100g * effectiveServingGrams) / 100)
                  : null;

                if (hasServingScenarioIngredients) {
                  const valInServingScenario = (getServingScenarioValuePer100g(nutrient.id) * effectiveServingGrams) / 100;

                  if (isScenarioActive) {
                    return (
                      <button 
                        key={`summary-${nutrient.id}`} 
                        onClick={() => setShowCalculationDetails({ 
                          nutrientId: nutrient.id, 
                          label: nutrient.labelHe, 
                          unit: nutrient.unitHe,
                          targetWeight: currentServingInput,
                          type: 'serving'
                        })}
                        className={`bg-amber-50/20 p-3 rounded-2xl border transition-all text-right flex flex-col justify-between ${isSelected ? 'border-amber-300 shadow-sm' : 'border-amber-100/50'} hover:border-amber-500 hover:shadow-md col-span-2 cursor-pointer group`}
                      >
                        <div className="flex justify-between items-start mb-2 gap-2 border-b border-stone-100 pb-1.5 w-full">
                          <div className="flex flex-col items-start overflow-hidden text-right">
                            <p className="text-xs font-bold text-stone-700 truncate w-full text-right">{nutrient.labelHe}</p>
                            <div className="flex items-center gap-1 flex-wrap mt-0.5">
                              <span className="text-[8px] bg-amber-100 text-amber-800 font-black px-1.5 py-0.5 rounded-full">תרחיש מנה + בישול</span>
                              {isLabUsed && (
                                <span className="text-[8px] bg-indigo-100 text-indigo-700 font-black px-1.5 py-0.5 rounded-full">🧪 מעבדה</span>
                              )}
                            </div>
                          </div>
                          {labelName && (
                            <div className="flex items-center gap-1">
                              {(() => {
                                const tooltipText = getMarkingReasonText(nutrient.id, labelName);
                                return tooltipText ? (
                                  <div className="relative group/tooltip inline-block z-10 font-sans">
                                    <div className="p-0.5 rounded text-stone-400 hover:text-emerald-600 transition-colors cursor-help">
                                      <Info className="w-3" />
                                    </div>
                                    <div className="absolute right-0 bottom-full mb-1.5 hidden group-hover/tooltip:block bg-stone-900 text-white text-[10px] p-2.5 rounded-lg w-56 leading-normal z-[200] shadow-xl text-right pointer-events-none border border-stone-800 font-medium">
                                      {tooltipText}
                                      <div className="absolute top-full right-2 border-4 border-transparent border-t-stone-900" />
                                    </div>
                                  </div>
                                ) : null;
                              })()}
                              <div
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleLabelNutrient(labelName);
                                }}
                                className={`text-[8px] px-1.5 py-0.5 rounded font-bold uppercase shrink-0 transition-colors cursor-pointer ${
                                  isMandatory 
                                    ? 'bg-emerald-100 text-emerald-700 pointer-events-none' 
                                    : isSelected 
                                      ? 'bg-emerald-500 text-white' 
                                      : 'bg-stone-100 text-stone-400 hover:bg-stone-200'
                                }`}
                                title={isMandatory ? 'חובה בתווית' : 'סמן להצגה בתווית'}
                              >
                                {isMandatory ? 'חובה' : isSelected ? 'בתווית' : '+ תווית'}
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-col items-start mt-1 w-full">
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-xl font-black text-amber-950 leading-none">
                              {formatNutrientValue(valInServingScenario)}
                            </span>
                            <span className="text-[10px] font-bold text-stone-400">{nutrient.unitHe} למנה</span>
                          </div>
                          {isLabUsed && labValInServing !== null && (
                            <span className="text-[8px] font-bold text-indigo-600 mt-1">
                              (ערך מעבדה הוזן: {formatNutrientValue(labValInServing)})
                            </span>
                          )}
                          <div className="mt-2 pt-1.5 border-t border-amber-200/60 flex items-center justify-between w-full">
                            <span className="text-[9px] font-extrabold text-amber-900">בתווית ({getStandardCodeHe(activeStd)}):</span>
                            <span className="text-xs font-black text-amber-950 bg-amber-100/90 px-2 py-0.5 rounded-md border border-amber-300">
                              {roundNutrientSI1145(valInServingScenario, nutrient.id)} {nutrient.unitHe}
                            </span>
                          </div>
                        </div>
                        
                        <div className="mt-2 text-center text-[8px] text-stone-300 font-bold uppercase w-full group-hover:text-stone-400 transition-colors">לחץ לפירוט חישוב</div>
                      </button>
                    );
                  } else {
                    return (
                      <button 
                        key={`summary-${nutrient.id}`} 
                        onClick={() => setShowCalculationDetails({ 
                          nutrientId: nutrient.id, 
                          label: nutrient.labelHe, 
                          unit: nutrient.unitHe,
                          targetWeight: currentServingInput,
                          type: 'base'
                        })}
                        className={`bg-white/80 p-3 rounded-2xl border transition-all text-right flex flex-col justify-between ${isSelected ? 'border-emerald-300 shadow-sm' : 'border-emerald-100'} hover:border-emerald-500 hover:shadow-md col-span-2 cursor-pointer group`}
                      >
                        <div className="flex justify-between items-start mb-2 gap-2 border-b border-stone-100 pb-1.5 w-full">
                          <div className="flex flex-col items-start overflow-hidden text-right">
                            <p className="text-xs font-bold text-stone-700 truncate w-full text-right">{nutrient.labelHe}</p>
                            <div className="flex items-center gap-1 flex-wrap mt-0.5">
                              <span className="text-[8px] bg-stone-100 text-stone-600 font-semibold px-1.5 py-0.5 rounded">מתכון בסיס</span>
                              {isLabUsed && (
                                <span className="text-[8px] bg-indigo-100 text-indigo-700 font-black px-1.5 py-0.5 rounded-full">🧪 מעבדה</span>
                              )}
                            </div>
                          </div>
                          {labelName && (
                            <div className="flex items-center gap-1">
                              {(() => {
                                const tooltipText = getMarkingReasonText(nutrient.id, labelName);
                                return tooltipText ? (
                                  <div className="relative group/tooltip inline-block z-10 font-sans">
                                    <div className="p-0.5 rounded text-stone-400 hover:text-emerald-600 transition-colors cursor-help">
                                      <Info className="w-3" />
                                    </div>
                                    <div className="absolute right-0 bottom-full mb-1.5 hidden group-hover/tooltip:block bg-stone-900 text-white text-[10px] p-2.5 rounded-lg w-56 leading-normal z-[200] shadow-xl text-right pointer-events-none border border-stone-800 font-medium">
                                      {tooltipText}
                                      <div className="absolute top-full right-2 border-4 border-transparent border-t-stone-900" />
                                    </div>
                                  </div>
                                ) : null;
                              })()}
                              <div
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleLabelNutrient(labelName);
                                }}
                                className={`text-[8px] px-1.5 py-0.5 rounded font-bold uppercase shrink-0 transition-colors cursor-pointer ${
                                  isMandatory 
                                    ? 'bg-emerald-100 text-emerald-700 pointer-events-none' 
                                    : isSelected 
                                      ? 'bg-emerald-500 text-white' 
                                      : 'bg-stone-100 text-stone-400 hover:bg-stone-200'
                                }`}
                                title={isMandatory ? 'חובה בתווית' : 'סמן להצגה בתווית'}
                              >
                                {isMandatory ? 'חובה' : isSelected ? 'בתווית' : '+ תווית'}
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-col items-start mt-1 w-full">
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-xl font-black text-emerald-950 leading-none">
                              {formatNutrientValue(valInServing)}
                            </span>
                            <span className="text-[10px] font-bold text-stone-400">{nutrient.unitHe} למנה</span>
                          </div>
                          {isLabUsed && labValInServing !== null && (
                            <span className="text-[8px] font-bold text-indigo-600 mt-1">
                              (ערך מעבדה הוזן: {formatNutrientValue(labValInServing)})
                            </span>
                          )}
                          <div className="mt-2 pt-1.5 border-t border-stone-200/60 flex items-center justify-between w-full">
                            <span className="text-[9px] font-extrabold text-stone-600">בתווית ({getStandardCodeHe(activeStd)}):</span>
                            <span className="text-xs font-black text-emerald-950 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                              {roundNutrientSI1145(valInServing, nutrient.id)} {nutrient.unitHe}
                            </span>
                          </div>
                        </div>
                        
                        <div className="mt-2 text-center text-[8px] text-stone-300 font-bold uppercase w-full group-hover:text-stone-400 transition-colors">לחץ לפירוט חישוב</div>
                      </button>
                    );
                  }
                }

                return (
                  <button 
                    key={`summary-${nutrient.id}`} 
                    onClick={() => setShowCalculationDetails({ 
                      nutrientId: nutrient.id, 
                      label: nutrient.labelHe, 
                      unit: nutrient.unitHe,
                      targetWeight: currentServingInput
                    })}
                    className={`bg-white/80 p-2 rounded-lg border transition-all text-right group ${isSelected ? 'border-emerald-300 shadow-sm' : 'border-emerald-100'} hover:border-emerald-500 hover:shadow-md cursor-pointer`}
                  >
                    <div className="flex justify-between items-start mb-1 gap-2">
                      <div className="flex flex-col items-start overflow-hidden">
                        <p className="text-[10px] text-stone-500 truncate w-full text-right">{nutrient.labelHe}</p>
                        <div className="flex items-center gap-1 mt-0.5">
                          <span className="text-[8px] text-stone-300 font-black uppercase opacity-0 group-hover:opacity-100 transition-opacity">לחץ לפירוט</span>
                          {isLabUsed && (
                            <span className="text-[7px] bg-indigo-100 text-indigo-700 font-black px-1 rounded">🧪 מעבדה</span>
                          )}
                        </div>
                      </div>
                      {labelName && (
                        <div className="flex items-center gap-1">
                          {(() => {
                            const tooltipText = getMarkingReasonText(nutrient.id, labelName);
                            return tooltipText ? (
                              <div className="relative group/tooltip inline-block z-10">
                                <div className="p-0.5 rounded text-stone-400 hover:text-emerald-600 transition-colors cursor-help">
                                  <Info className="w-3 h-3" />
                                </div>
                                <div className="absolute right-0 bottom-full mb-1.5 hidden group-hover/tooltip:block bg-stone-900 text-white text-[10px] p-2.5 rounded-lg w-56 leading-normal z-[200] shadow-xl text-right pointer-events-none border border-stone-800 font-medium">
                                  {tooltipText}
                                  <div className="absolute top-full right-2 border-4 border-transparent border-t-stone-900" />
                                </div>
                              </div>
                            ) : null;
                          })()}
                          <div
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleLabelNutrient(labelName);
                            }}
                            className={`text-[8px] px-1.5 py-0.5 rounded font-bold uppercase shrink-0 transition-colors ${
                              isMandatory 
                                ? 'bg-emerald-100 text-emerald-700 cursor-not-allowed pointer-events-none' 
                                : isSelected 
                                  ? 'bg-emerald-500 text-white' 
                                  : 'bg-stone-100 text-stone-400 hover:bg-stone-200'
                            }`}
                            title={isMandatory ? 'חובה בתווית' : 'סמן להצגה בתווית'}
                          >
                            {isMandatory ? 'חובה' : isSelected ? 'בתווית' : '+ תווית'}
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="mt-1 flex flex-col items-start w-full">
                      <div className="flex items-baseline gap-1">
                        <span className="text-sm font-black text-emerald-900 leading-none">
                          {formatNutrientValue(valInServing)}
                        </span>
                        <span className="text-[9px] text-emerald-600/80 font-bold leading-none">
                          {nutrient.unitHe}
                        </span>
                      </div>
                      {isLabUsed && labValInServing !== null && (
                        <span className="text-[7px] font-bold text-indigo-600 mt-0.5">
                          מעבדה: {formatNutrientValue(labValInServing)}
                        </span>
                      )}
                      <div className="mt-1.5 pt-1 border-t border-stone-100 flex items-center justify-between w-full">
                        <span className="text-[8px] font-bold text-stone-400">{getStandardCodeHe(activeStd)}:</span>
                        <span className="text-[10px] font-black text-emerald-800 bg-emerald-50 px-1 py-0.5 rounded border border-emerald-100">
                          {roundNutrientSI1145(valInServing, nutrient.id)} {nutrient.unitHe}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="overflow-x-auto border border-stone-200 rounded-2xl bg-white shadow-xs mt-2 animate-in fade-in duration-300">
              <table className="w-full text-right text-xs border-collapse min-w-[840px]">
                <thead>
                  <tr className="bg-stone-50/90 text-stone-700 font-black border-b border-stone-200 text-[11px] uppercase tracking-wider select-none">
                    <th className="py-3 px-3.5 text-right min-w-[190px] sticky right-0 bg-stone-50 z-20 shadow-xs">
                      רכיב תזונתי
                    </th>
                    {servingColumns.map((col) => {
                      const isColActive = currentServingInput === col.weight;
                      return (
                        <th
                          key={`serving-header-${col.id}`}
                          onClick={() => setCurrentServingInput(col.weight)}
                          className={`py-2.5 px-3 text-center min-w-[125px] transition-all cursor-pointer select-none border-x ${
                            isColActive
                              ? "bg-emerald-700 text-white border-x-2 border-emerald-800 shadow-sm font-black"
                              : "bg-stone-50 hover:bg-emerald-50 text-stone-700 border-stone-200 font-bold"
                          }`}
                          title={`לחץ להבלטת משקל מנה זו (${col.weight} ${col.unit === "ml" ? "מ\"ל" : "גרם"})`}
                        >
                          <div className="flex flex-col items-center gap-0.5">
                            <div className="flex items-center gap-1 flex-wrap justify-center">
                              <span className={`text-xs ${isColActive ? "font-black text-white" : "font-bold text-stone-800"}`}>
                                {col.description}
                              </span>
                              {isColActive && (
                                <span className="text-[8px] bg-emerald-500 text-white font-black px-1.5 py-0.2 rounded-full shadow-xs">
                                  פעיל ✓
                                </span>
                              )}
                              {col.isServingScenario && !isColActive && (
                                <span className="text-[7.5px] bg-amber-100 text-amber-800 font-bold px-1 py-0.2 rounded">
                                  תרחיש
                                </span>
                              )}
                            </div>
                            <span className={`text-[9.5px] ${isColActive ? "text-emerald-100 font-bold" : "text-stone-400 font-normal"}`}>
                              {col.isBase ? `ערך בסיס (100 ${col.unit === "ml" ? "מ\"ל" : "גרם"})` : `${col.weight} ${col.unit === "ml" ? "מ\"ל" : "גרם"}`}
                            </span>
                          </div>
                        </th>
                      );
                    })}
                    <th className="py-3 px-3 text-center min-w-[110px] text-stone-700 font-black border-x border-stone-200">
                      ערך מעבדה
                    </th>
                    <th className="py-3 px-3 text-center min-w-[140px] text-stone-700 font-black border-x border-stone-200">
                      <div className="flex flex-col items-center gap-0.5">
                        <span>לסימון בתווית ({getStandardCodeHe(activeStd)})</span>
                        <span className="text-[9px] text-emerald-800 bg-emerald-100 font-bold px-1.5 py-0.2 rounded">
                          מנה: {currentServingInput} {activeServingUnit === "ml" ? "מ\"ל" : "גרם"}
                        </span>
                      </div>
                    </th>
                    <th className="py-3 px-3 text-center min-w-[95px] text-stone-700 font-black border-x border-stone-200">
                      סטטוס בתווית
                    </th>
                    <th className="py-3 px-3 text-center min-w-[50px] text-stone-700 font-black">
                      פירוט
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 font-medium">
                  {filteredDashboardNutrients.map(nutrient => {
                    if (nutrient.id === "energy_kcal") {
                      const formulatedInServing = (energyValues.formulated * effectiveServingGrams) / 100;
                      const formEnergyRaw = isScenarioActive && hasServingScenarioIngredients
                        ? ((getServingScenarioFormulatedEnergy100g() * effectiveServingGrams) / 100)
                        : formulatedInServing;

                      const labEnergy100g = isScenarioActive
                        ? ((useServingLabValues["energy_kcal"] && servingLabValues["energy_kcal"] !== undefined) 
                            ? servingLabValues["energy_kcal"] 
                            : ((useLabValues["energy_kcal"] && labValues["energy_kcal"] !== undefined) ? labValues["energy_kcal"] : null))
                        : ((useLabValues["energy_kcal"] && labValues["energy_kcal"] !== undefined) ? labValues["energy_kcal"] : null);

                      const hasLabEnergy = labEnergy100g !== null;
                      const labEnergyInServing = hasLabEnergy ? ((labEnergy100g * effectiveServingGrams) / 100) : null;
                      const selectedEnergyRaw = calorieCalculationMethod === "lab" && hasLabEnergy && labEnergyInServing !== null
                        ? labEnergyInServing
                        : formEnergyRaw;

                      return (
                        <tr 
                          key={`table-row-${nutrient.id}`}
                          onClick={() => setShowCalculationDetails({ 
                            nutrientId: "energy_kcal", 
                            label: nutrient.labelHe, 
                            unit: nutrient.unitHe,
                            targetWeight: currentServingInput,
                            type: isScenarioActive ? "serving" : "base"
                          })}
                          className="hover:bg-emerald-50/40 transition-colors cursor-pointer group bg-emerald-50/15 font-semibold"
                        >
                          <td className="py-3 px-3.5 sticky right-0 bg-white/95 group-hover:bg-emerald-50/90 transition-colors z-10 shadow-xs">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-black text-stone-900 text-xs sm:text-sm">{nutrient.labelHe}</span>
                              <span className="text-[9px] bg-emerald-100 text-emerald-800 font-black px-2 py-0.5 rounded-full border border-emerald-200">
                                חובה בתווית
                              </span>
                              {isScenarioActive && hasServingScenarioIngredients && (
                                <span className="text-[8px] bg-amber-100 text-amber-800 font-black px-1.5 py-0.5 rounded-full border border-amber-200">
                                  תרחיש מנה + בישול
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-stone-400 font-medium block mt-0.5">
                              אנרגיה קלורית (קק"ל) • לחץ לפירוט חישוב
                            </span>
                          </td>

                          {servingColumns.map((col) => {
                            const isColActive = currentServingInput === col.weight;
                            const colDensity = col.unit === "ml" ? (recipeDensity && recipeDensity > 0 ? recipeDensity : 1) : 1;
                            const colEffectiveGrams = col.weight * colDensity;

                            const colFormEnergy100g = col.isServingScenario && hasServingScenarioIngredients
                              ? getServingScenarioFormulatedEnergy100g()
                              : energyValues.formulated;
                            const colFormEnergyRaw = (colFormEnergy100g * colEffectiveGrams) / 100;

                            const colLabEnergy100g = col.isServingScenario
                              ? ((useServingLabValues["energy_kcal"] && servingLabValues["energy_kcal"] !== undefined) 
                                  ? servingLabValues["energy_kcal"] 
                                  : ((useLabValues["energy_kcal"] && labValues["energy_kcal"] !== undefined) ? labValues["energy_kcal"] : null))
                              : ((useLabValues["energy_kcal"] && labValues["energy_kcal"] !== undefined) ? labValues["energy_kcal"] : null);

                            const colHasLabEnergy = colLabEnergy100g !== null;
                            const colLabEnergyInServing = colHasLabEnergy ? ((colLabEnergy100g * colEffectiveGrams) / 100) : null;
                            const colSelectedEnergyRaw = calorieCalculationMethod === "lab" && colHasLabEnergy && colLabEnergyInServing !== null
                              ? colLabEnergyInServing
                              : colFormEnergyRaw;

                            return (
                              <td
                                key={`energy-col-${col.id}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCurrentServingInput(col.weight);
                                }}
                                className={`py-3 px-3 text-center transition-all cursor-pointer border-x ${
                                  isColActive
                                    ? "bg-emerald-50/90 border-x-2 border-emerald-400 font-black text-emerald-950 shadow-inner"
                                    : "hover:bg-emerald-50/30 border-stone-100 font-semibold text-stone-700"
                                }`}
                                title={isColActive ? "מנה מובלטת" : `לחץ להבלטת מנה זו (${col.weight} ${col.unit === "ml" ? "מ\"ל" : "גרם"})`}
                              >
                                <div className="flex flex-col items-center gap-1">
                                  {isColActive && colHasLabEnergy ? (
                                    <div className="flex items-center gap-1 bg-white p-0.5 rounded-lg border border-emerald-300 shadow-xs" onClick={(e) => e.stopPropagation()}>
                                      <button
                                        type="button"
                                        onClick={() => setCalorieCalculationMethod("formulated")}
                                        className={`px-1.5 py-0.5 text-[9.5px] font-black rounded transition-all cursor-pointer ${
                                          calorieCalculationMethod !== "lab"
                                            ? "bg-emerald-600 text-white shadow-xs"
                                            : "text-stone-600 hover:text-stone-900"
                                        }`}
                                        title="Atwater"
                                      >
                                        Atwater: {formatNutrientValue(colFormEnergyRaw)}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setCalorieCalculationMethod("lab")}
                                        className={`px-1.5 py-0.5 text-[9.5px] font-black rounded transition-all cursor-pointer ${
                                          calorieCalculationMethod === "lab"
                                            ? "bg-indigo-600 text-white shadow-xs"
                                            : "text-stone-600 hover:text-stone-900"
                                        }`}
                                        title="מעבדה"
                                      >
                                        🧪 {colLabEnergyInServing !== null ? formatNutrientValue(colLabEnergyInServing) : "—"}
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="flex items-baseline justify-center gap-1">
                                      <span className={`text-xs sm:text-sm ${isColActive ? "font-black text-emerald-950 text-sm" : "font-bold text-stone-800"}`}>
                                        {formatNutrientValue(colSelectedEnergyRaw)}
                                      </span>
                                      <span className={`text-[10px] ${isColActive ? "text-emerald-700 font-bold" : "text-stone-500 font-medium"}`}>
                                        קק"ל
                                      </span>
                                    </div>
                                  )}
                                </div>
                              </td>
                            );
                          })}

                          <td className="py-3 px-3 text-center border-x border-stone-100">
                            {hasLabEnergy && labEnergy100g !== null ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-md">
                                🧪 {formatNutrientValue(labEnergy100g)} קק"ל
                              </span>
                            ) : (
                              <span className="text-stone-300 text-xs">—</span>
                            )}
                          </td>

                          <td className="py-3 px-3 text-center border-x border-stone-100">
                            <span className="inline-flex items-center text-xs font-black text-emerald-950 bg-emerald-100/90 border border-emerald-300 px-2.5 py-1 rounded-md shadow-xs">
                              {roundNutrientSI1145(selectedEnergyRaw, "energy_kcal")} קק"ל
                            </span>
                          </td>

                          <td className="py-3 px-3 text-center border-x border-stone-100" onClick={(e) => e.stopPropagation()}>
                            <span className="inline-flex items-center gap-1 text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200 px-2.5 py-1 rounded-full cursor-default select-none">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              חובה בתווית
                            </span>
                          </td>

                          <td className="py-3 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => setShowCalculationDetails({ 
                                nutrientId: "energy_kcal", 
                                label: nutrient.labelHe, 
                                unit: nutrient.unitHe,
                                targetWeight: currentServingInput,
                                type: isScenarioActive ? "serving" : "base"
                              })}
                              className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-100 hover:text-emerald-900 transition-colors inline-flex items-center justify-center cursor-pointer"
                              title="פירוט חישוב"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    }

                    const valIn100g = isScenarioActive && hasServingScenarioIngredients
                      ? getServingScenarioValuePer100g(nutrient.id)
                      : (effectiveNutrients100g[nutrient.id] || 0);

                    const valInServing = isScenarioActive && hasServingScenarioIngredients
                      ? ((valIn100g * effectiveServingGrams) / 100)
                      : (((effectiveNutrients100g[nutrient.id] || 0) * effectiveServingGrams) / 100);

                    const isLabUsed = isScenarioActive 
                      ? !!(useServingLabValues[nutrient.id] && servingLabValues[nutrient.id] !== undefined)
                      : !!(useLabValues[nutrient.id] && labValues[nutrient.id] !== undefined);

                    const labVal100g = isScenarioActive
                      ? (useServingLabValues[nutrient.id] ? servingLabValues[nutrient.id] : labValues[nutrient.id])
                      : labValues[nutrient.id];

                    const labelName = LABEL_TO_CODE[nutrient.id];
                    const labelReq = labelName ? NUTRITION_LABELING_REQUIREMENTS.find(r => r.item_he === labelName) : null;
                    const isMandatory = labelReq ? isNutrientMandatory(labelReq) : false;
                    const isSelected = labelName ? manuallySelectedNutrients.has(labelName) : false;
                    const tooltipText = labelName ? getMarkingReasonText(nutrient.id, labelName) : null;

                    return (
                      <tr 
                        key={`table-row-${nutrient.id}`}
                        onClick={() => setShowCalculationDetails({ 
                          nutrientId: nutrient.id, 
                          label: nutrient.labelHe, 
                          unit: nutrient.unitHe,
                          targetWeight: currentServingInput,
                          type: isScenarioActive ? "serving" : "base"
                        })}
                        className={`hover:bg-emerald-50/40 transition-colors cursor-pointer group ${isSelected || isMandatory ? "bg-white" : "bg-stone-50/30"}`}
                      >
                        <td className="py-2.5 px-3.5 sticky right-0 bg-white/95 group-hover:bg-emerald-50/90 transition-colors z-10 shadow-xs">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`text-xs sm:text-sm ${isMandatory ? "font-black text-stone-900" : isSelected ? "font-bold text-stone-800" : "font-medium text-stone-700"}`}>
                              {nutrient.labelHe}
                            </span>
                            {isScenarioActive && hasServingScenarioIngredients && (
                              <span className="text-[7.5px] bg-amber-100 text-amber-800 font-bold px-1.5 py-0.2 rounded">
                                תרחיש
                              </span>
                            )}
                            {isLabUsed && (
                              <span className="text-[7.5px] bg-indigo-100 text-indigo-700 font-bold px-1.5 py-0.2 rounded">
                                🧪 מעבדה
                              </span>
                            )}
                          </div>
                          <span className="text-[9.5px] text-stone-400 font-normal block mt-0.5">
                            {nutrient.id} • {nutrient.unitHe}
                          </span>
                        </td>

                        {servingColumns.map((col) => {
                          const isColActive = currentServingInput === col.weight;
                          const colDensity = col.unit === "ml" ? (recipeDensity && recipeDensity > 0 ? recipeDensity : 1) : 1;
                          const colEffectiveGrams = col.weight * colDensity;

                          const colValIn100g = col.isServingScenario && hasServingScenarioIngredients
                            ? getServingScenarioValuePer100g(nutrient.id)
                            : (effectiveNutrients100g[nutrient.id] || 0);

                          const colValInServing = (colValIn100g * colEffectiveGrams) / 100;

                          const colIsLabUsed = col.isServingScenario 
                            ? !!(useServingLabValues[nutrient.id] && servingLabValues[nutrient.id] !== undefined)
                            : !!(useLabValues[nutrient.id] && labValues[nutrient.id] !== undefined);

                          const colLabVal100g = col.isServingScenario
                            ? (useServingLabValues[nutrient.id] ? servingLabValues[nutrient.id] : labValues[nutrient.id])
                            : labValues[nutrient.id];

                          const colLabValInServing = (colIsLabUsed && colLabVal100g !== undefined)
                            ? ((colLabVal100g * colEffectiveGrams) / 100)
                            : null;

                          const colDisplayVal = colIsLabUsed && colLabValInServing !== null ? colLabValInServing : colValInServing;

                          return (
                            <td
                              key={`cell-${nutrient.id}-${col.id}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setCurrentServingInput(col.weight);
                              }}
                              className={`py-2.5 px-3 text-center transition-all cursor-pointer border-x ${
                                isColActive
                                  ? "bg-emerald-50/90 border-x-2 border-emerald-400 font-black text-emerald-950 shadow-inner"
                                  : "hover:bg-emerald-50/30 border-stone-100 font-semibold text-stone-700"
                              }`}
                              title={isColActive ? "מנה מובלטת" : `לחץ להבלטת מנה זו (${col.weight} ${col.unit === "ml" ? "מ\"ל" : "גרם"})`}
                            >
                              <div className="flex items-baseline justify-center gap-1">
                                <span className={`text-xs sm:text-sm ${isColActive ? "font-black text-emerald-950 text-sm" : "font-bold text-stone-800"}`}>
                                  {formatNutrientValue(colDisplayVal)}
                                </span>
                                <span className={`text-[10px] ${isColActive ? "text-emerald-700 font-bold" : "text-stone-400 font-normal"}`}>
                                  {nutrient.unitHe}
                                </span>
                                {colIsLabUsed && (
                                  <span className="text-[8px] bg-indigo-100 text-indigo-700 font-bold px-1 rounded">
                                    🧪
                                  </span>
                                )}
                              </div>
                            </td>
                          );
                        })}

                        <td className="py-2.5 px-3 text-center border-x border-stone-100">
                          {isLabUsed && labVal100g !== undefined ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-md">
                              🧪 {formatNutrientValue(labVal100g)} {nutrient.unitHe}
                            </span>
                          ) : labVal100g !== undefined ? (
                            <span className="text-[10px] text-stone-500">
                              {formatNutrientValue(labVal100g)} {nutrient.unitHe}
                            </span>
                          ) : (
                            <span className="text-stone-300 text-xs">—</span>
                          )}
                        </td>

                        <td className="py-2.5 px-3 text-center border-x border-stone-100">
                          <span className="inline-flex items-center text-xs font-black text-emerald-950 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-md">
                            {roundNutrientSI1145(valInServing, nutrient.id)} {nutrient.unitHe}
                          </span>
                        </td>

                        <td className="py-2.5 px-3 text-center border-x border-stone-100" onClick={(e) => e.stopPropagation()}>
                          {labelName ? (
                            <div className="inline-flex items-center justify-center gap-1">
                              {tooltipText && (
                                <div className="relative group/tooltip inline-block z-10">
                                  <div className="p-0.5 rounded text-stone-400 hover:text-emerald-600 transition-colors cursor-help">
                                    <Info className="w-3 h-3" />
                                  </div>
                                  <div className="absolute right-0 bottom-full mb-1.5 hidden group-hover/tooltip:block bg-stone-900 text-white text-[10px] p-2.5 rounded-lg w-56 leading-normal z-[200] shadow-xl text-right pointer-events-none border border-stone-800 font-medium">
                                    {tooltipText}
                                    <div className="absolute top-full right-2 border-4 border-transparent border-t-stone-900" />
                                  </div>
                                </div>
                              )}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleLabelNutrient(labelName);
                                }}
                                className={`text-[9px] px-2 py-0.5 rounded-full font-black uppercase transition-all cursor-pointer ${
                                  isMandatory 
                                    ? "bg-emerald-100 text-emerald-800 border border-emerald-200 pointer-events-none cursor-default" 
                                    : isSelected 
                                      ? "bg-emerald-600 text-white shadow-xs hover:bg-emerald-700" 
                                      : "bg-stone-100 text-stone-500 hover:bg-stone-200 border border-stone-200/80"
                                }`}
                                title={isMandatory ? "חובה בתווית" : isSelected ? "מוצג בתווית - לחץ להסרה" : "לחץ להוספה לתווית"}
                              >
                                {isMandatory ? "חובה" : isSelected ? "בתווית ✓" : "+ תווית"}
                              </button>
                            </div>
                          ) : (
                            <span className="text-[9px] text-stone-400">לחות בלבד</span>
                          )}
                        </td>

                        <td className="py-2.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => setShowCalculationDetails({ 
                              nutrientId: nutrient.id, 
                              label: nutrient.labelHe, 
                              unit: nutrient.unitHe,
                              targetWeight: currentServingInput,
                              type: isScenarioActive ? "serving" : "base"
                            })}
                            className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-100 hover:text-emerald-900 transition-colors inline-flex items-center justify-center cursor-pointer"
                            title="פירוט חישוב"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
