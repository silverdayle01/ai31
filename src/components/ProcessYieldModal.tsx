import React, { useState, useEffect } from 'react';
import { 
  Scale, 
  ChefHat, 
  FileText, 
  Info, 
  ChevronDown, 
  X, 
  Check, 
  Sparkles,
  ArrowRight,
  TrendingDown,
  TrendingUp,
  Droplets
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { CookingFactor } from '../types';

export interface ProcessYieldModalProps {
  isOpen: boolean;
  onClose: () => void;
  // Base recipe
  selectedCookingFactorId: string;
  setSelectedCookingFactorId: (id: string) => void;
  cookingFactors: CookingFactor[];
  recipeOverrideMode: 'net' | 'loss';
  setRecipeOverrideMode: (mode: 'net' | 'loss') => void;
  activeLossPercentage: number;
  productDescription: string;
  setProductDescription: (desc: string) => void;
  totalWeight: number;
  totalSolids: number;
  netWeight: number | undefined;
  setNetWeight: (weight: number | undefined) => void;
  manualLossPercent: number | undefined;
  setManualLossPercent: (percent: number | undefined) => void;
  processChangeDirection: 'loss' | 'gain';
  setProcessChangeDirection: (dir: 'loss' | 'gain') => void;
  isLiquid: boolean;
  recipeDensity?: number;
  handleLossPercentageChange: (val: number) => void;
  updateTotalWeight?: (weight: number) => void;

  // Serving scenario
  hasServingScenarioIngredients?: boolean;
  servingCookingFactorId?: string;
  setServingCookingFactorId?: (id: string) => void;
  servingOverrideMode?: 'net' | 'loss';
  setServingOverrideMode?: (mode: 'net' | 'loss') => void;
  activeServingLossPercentage?: number;
  servingGross?: number;
  servingNetWeight?: number;
  setServingNetWeight?: (weight: number | undefined) => void;
  manualServingLossPercent?: number;
  setManualServingLossPercent?: (percent: number | undefined) => void;
  servingScenarioIngredientsGross?: number;
  baseRecipeNet?: number;
  isServingLiquid?: boolean;
  servingDensity?: number;
  servingDensityType?: 'estimate' | 'actual';
  setServingDensityType?: (type: 'estimate' | 'actual') => void;
  servingTotalSolids?: number;
  servingLossGrams?: number;
  handleServingLossPercentageChange?: (val: number) => void;
  servingProductDescription?: string;
  setServingProductDescription?: (desc: string) => void;
}

export const ProcessYieldModal: React.FC<ProcessYieldModalProps> = ({
  isOpen,
  onClose,
  selectedCookingFactorId,
  setSelectedCookingFactorId,
  cookingFactors,
  recipeOverrideMode,
  setRecipeOverrideMode,
  activeLossPercentage,
  productDescription,
  setProductDescription,
  totalWeight,
  totalSolids,
  netWeight,
  setNetWeight,
  manualLossPercent,
  setManualLossPercent,
  processChangeDirection,
  setProcessChangeDirection,
  isLiquid,
  recipeDensity,
  handleLossPercentageChange,
  updateTotalWeight,

  hasServingScenarioIngredients = false,
  servingCookingFactorId = '',
  setServingCookingFactorId,
  servingOverrideMode = 'net',
  setServingOverrideMode,
  activeServingLossPercentage = 0,
  servingGross = 0,
  servingNetWeight,
  setServingNetWeight,
  manualServingLossPercent,
  setManualServingLossPercent,
  servingScenarioIngredientsGross = 0,
  baseRecipeNet = 0,
  isServingLiquid = false,
  servingDensity,
  servingDensityType = 'estimate',
  setServingDensityType,
  servingTotalSolids = 0,
  servingLossGrams = 0,
  handleServingLossPercentageChange,
  servingProductDescription = '',
  setServingProductDescription
}) => {
  const [isCookingFactorOpen, setIsCookingFactorOpen] = useState(false);
  const [isServingCookingFactorOpen, setIsServingCookingFactorOpen] = useState(false);

  // Tooltip states
  const [showGrossTooltip, setShowGrossTooltip] = useState(false);
  const [showNetTooltip, setShowNetTooltip] = useState(false);
  const [showLossTooltip, setShowLossTooltip] = useState(false);
  const [showPahatInfo, setShowPahatInfo] = useState(false);
  const [showTosefetInfo, setShowTosefetInfo] = useState(false);

  // Temporary string states for typing
  const [tempNetWeightStr, setTempNetWeightStr] = useState<string | undefined>(undefined);
  const [tempLossPercentStr, setTempLossPercentStr] = useState<string | undefined>(undefined);
  const [tempServingLossPercentStr, setTempServingLossPercentStr] = useState<string | undefined>(undefined);

  // Sync inputs on open
  useEffect(() => {
    if (isOpen) {
      setTempNetWeightStr(undefined);
      setTempLossPercentStr(undefined);
      setTempServingLossPercentStr(undefined);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const currentFinalNet = netWeight !== undefined ? netWeight : totalWeight;
  const weightDifference = currentFinalNet - totalWeight;
  const isLoss = weightDifference < 0;
  const isGain = weightDifference > 0;

  return (
    <div 
      className="fixed inset-0 z-[250] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 md:p-6 animate-in fade-in duration-200"
      dir="rtl"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div 
        className="bg-white rounded-3xl shadow-2xl border border-stone-200 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-stone-900 via-stone-850 to-emerald-950 text-white flex items-center justify-between border-b border-stone-800 shrink-0">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-500 via-teal-500 to-cyan-500 text-white flex items-center justify-center shadow-lg ring-2 ring-white/10">
              <Scale className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-black tracking-tight text-white font-rubik">
                  תפוקת תהליך (Yield) ומערכת משקלים
                </h3>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full font-bold border border-emerald-500/30">
                  לאחר הכנה ובישול
                </span>
              </div>
              <p className="text-xs text-stone-300 font-medium mt-0.5">
                הגדרת פקטור בישול, פחת או תוספת, משקל מתכון אחרי הכנה (משקל סופי) Net ותרחיש מנה
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all cursor-pointer"
              title="סגור חלון"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Quick Summary Pill Bar */}
        <div className="bg-stone-50 border-b border-stone-200/80 px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex flex-wrap items-center gap-3 sm:gap-6">
            <div className="flex items-center gap-1.5">
              <span className="text-stone-500 font-bold">משקל מתכון:</span>
              <span className="font-black text-stone-900 font-rubik tabular-nums">
                {Number(totalWeight.toFixed(2))} {isLiquid ? 'מ"ל' : "ג'"}
              </span>
            </div>
            <div className="w-px h-4 bg-stone-300 hidden sm:block" />
            <div className="flex items-center gap-1.5">
              <span className="text-stone-500 font-bold">משקל מתכון אחרי הכנה:</span>
              <span className="font-black text-emerald-700 font-rubik tabular-nums">
                {Number(currentFinalNet.toFixed(2))} {isLiquid ? 'מ"ל' : "ג'"}
              </span>
            </div>
            <div className="w-px h-4 bg-stone-300 hidden sm:block" />
            <div className="flex items-center gap-1.5">
              <span className="text-stone-500 font-bold">ניצולת תהליך:</span>
              <span className={`font-black font-rubik tabular-nums ${isLoss ? 'text-amber-700' : isGain ? 'text-emerald-700' : 'text-stone-700'}`}>
                {totalWeight > 0 ? ((currentFinalNet / totalWeight) * 100).toFixed(2) : '100.00'}%
              </span>
              {isLoss && <TrendingDown className="w-3.5 h-3.5 text-amber-600" />}
              {isGain && <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />}
            </div>
          </div>

          <div className="text-[11px] text-stone-400 font-medium">
            * הנתונים מתעדכנים מיידית ומשפיעים על הערכים התזונתיים והתווית
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="overflow-y-auto p-4 md:p-6 space-y-6 text-right">

          {/* Selectors for Cooking/Prep Process and User Process Description */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 bg-white p-4 rounded-2xl border border-stone-200/80 shadow-xs">
            {/* תהליך הכנה ובישול */}
            <div className="md:col-span-5 flex flex-col gap-1.5 font-sans relative">
              <div className="flex items-center gap-2 px-1">
                <ChefHat className="w-3.5 h-3.5 text-emerald-600" />
                <label className="text-xs font-bold text-slate-700">תהליך הכנה ובישול (פקטור)</label>
              </div>
              <div className="relative font-sans">
                <button
                  type="button"
                  onClick={() => setIsCookingFactorOpen(!isCookingFactorOpen)}
                  className="w-full bg-stone-50/80 border border-stone-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-stone-800 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 outline-none transition-all cursor-pointer shadow-2xs flex items-center justify-between text-right h-[42px] box-border"
                >
                  <span>
                    {selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId) ? (
                      <>
                        {cookingFactors.find(f => f.id === selectedCookingFactorId)?.process_name_he} (
                        <span className="text-emerald-600 font-extrabold">
                          {Math.round((1 - (cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor || 1)) * 100)}% פחת
                        </span>)
                      </>
                    ) : recipeOverrideMode === 'loss' ? (
                      <>
                        התאמה ידנית (
                        <span className="text-amber-600 font-extrabold">{activeLossPercentage}% פחת</span>)
                      </>
                    ) : (
                      "ללא פקטור בישול"
                    )}
                  </span>
                  <ChevronDown className="w-4 h-4 text-stone-400 shrink-0" />
                </button>

                {isCookingFactorOpen && (
                  <>
                    <div 
                      className="fixed inset-0 z-40" 
                      onClick={() => setIsCookingFactorOpen(false)} 
                    />
                    <div className="absolute z-50 mt-1.5 w-full bg-white border border-stone-200 rounded-xl shadow-xl max-h-60 overflow-y-auto p-1 font-sans text-right animate-in fade-in slide-in-from-top-2 duration-100">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCookingFactorId('');
                          setRecipeOverrideMode('net');
                          setNetWeight(undefined);
                          setIsCookingFactorOpen(false);
                        }}
                        className={`w-full text-right px-3 py-2 text-xs rounded-lg font-bold transition-all cursor-pointer ${
                          !selectedCookingFactorId && recipeOverrideMode === 'net'
                            ? 'bg-emerald-50 text-emerald-800'
                            : 'text-stone-700 hover:bg-stone-50'
                        }`}
                      >
                        ללא פקטור בישול
                      </button>
                      {cookingFactors.map((f) => {
                        const lossPercent = Math.round((1 - f.yield_factor) * 100);
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => {
                              setSelectedCookingFactorId(f.id || '');
                              setIsCookingFactorOpen(false);
                            }}
                            className={`w-full text-right px-3 py-2 text-xs rounded-lg font-medium transition-all flex flex-col gap-0.5 border-b border-stone-50 last:border-0 cursor-pointer ${
                              selectedCookingFactorId === f.id
                                ? 'bg-emerald-50 text-emerald-800 font-bold'
                                : 'text-stone-700 hover:bg-stone-50'
                            }`}
                          >
                            <div className="flex items-center justify-between w-full gap-2">
                              <span className="font-bold">{f.process_name_he}</span>
                              <span className="text-stone-400 text-[10px] tabular-nums shrink-0">מקדם יבול: {f.yield_factor}</span>
                            </div>
                            <div className="text-[10px] text-stone-500 font-semibold">
                              שווה ל- <span className="text-emerald-600 font-bold">{lossPercent}% פחת</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* תיאור תהליך הכנה (עדכון על ידי המשתמש) */}
            <div className="md:col-span-7 flex flex-col gap-1.5 font-sans">
              <div className="flex items-center gap-2 px-1">
                <FileText className="w-3.5 h-3.5 text-emerald-600" />
                <label className="text-xs font-bold text-slate-700">תיאור תהליך הכנה (עדכון על ידי המשתמש)</label>
              </div>
              <input
                type="text"
                value={productDescription}
                onChange={(e) => setProductDescription(e.target.value)}
                placeholder="לדוגמה: אפייה בתנור ב-180 מעלות ל-25 דק', צמצום נוזלים, קירור..."
                className="w-full bg-stone-50/80 border border-stone-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-stone-900 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 outline-none transition-all placeholder:text-stone-350 placeholder:font-normal text-right h-[42px]"
              />
              <div className="px-1 mt-0.5 text-[10px] text-stone-400 font-normal select-none pointer-events-none flex items-center gap-1">
                <span className="font-bold text-stone-400">דוגמה לתהליך:</span>
                <span className="text-stone-350 italic">"בישול בסיר ב-100 מעלות ל-30 דק', צמצום נוזלים של 15%, סחיטה וקירור"</span>
              </div>
            </div>
          </div>

          {/* Select Manual Weight Update Method */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#f8fafc] p-3 rounded-2xl border border-stone-200 shadow-2xs font-sans" dir="rtl">
            <div className="flex items-center gap-2">
              <Scale className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="text-xs font-black text-stone-700">בחר שדה לעדכון ידני (אי אפשר גם וגם):</span>
            </div>
            <div className="bg-stone-100 p-0.5 rounded-xl flex gap-1 border border-stone-200 shadow-inner shrink-0 self-end sm:self-auto">
              <button
                type="button"
                onClick={() => {
                  if (manualLossPercent !== undefined && totalWeight > 0) {
                    if (manualLossPercent === 0) {
                      setNetWeight(undefined);
                    } else {
                      const factor = processChangeDirection === 'gain'
                        ? 1 + (manualLossPercent / 100)
                        : 1 - (manualLossPercent / 100);
                      const computedNet = Math.round(totalWeight * factor);
                      setNetWeight(computedNet);
                    }
                  } else {
                    setNetWeight(undefined);
                  }
                  setRecipeOverrideMode('net');
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  recipeOverrideMode === 'net'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/50'
                }`}
              >
                משקל מתכון אחרי הכנה (משקל סופי)
              </button>
              <button
                type="button"
                onClick={() => {
                  if (netWeight !== undefined && totalWeight > 0) {
                    const calcLoss = parseFloat((Math.abs(totalWeight - netWeight) / totalWeight * 100).toFixed(2));
                    setManualLossPercent(calcLoss);
                    if (netWeight > totalWeight) {
                      setProcessChangeDirection('gain');
                    } else {
                      setProcessChangeDirection('loss');
                    }
                    setNetWeight(netWeight);
                  } else {
                    setManualLossPercent(0);
                    setProcessChangeDirection('loss');
                    setNetWeight(undefined);
                  }
                  setRecipeOverrideMode('loss');
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  recipeOverrideMode === 'loss'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/50'
                }`}
              >
                מקדם ניצולת (% Yield)
              </button>
            </div>
          </div>

          {/* 3 Main Cards: Gross, Net, Process Change */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Gross Weight */}
            <div className="bg-[#f8fafc] rounded-2xl p-4 border border-stone-200 hover:border-slate-300 transition-all duration-200 flex flex-col justify-between shadow-xs">
              <div className="flex items-start justify-between mb-2">
                <div className="relative flex flex-col gap-0.5">
                  <div className="flex items-center gap-1">
                    <span className="text-xs font-bold text-stone-700 font-rubik leading-tight">משקל מתכון Gross</span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowGrossTooltip(!showGrossTooltip);
                        setShowNetTooltip(false);
                        setShowLossTooltip(false);
                      }}
                      onBlur={() => setTimeout(() => setShowGrossTooltip(false), 300)}
                      className="text-blue-600 hover:text-blue-800 p-0.5 outline-none cursor-pointer"
                      title="לחץ להסבר"
                    >
                      <Info className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  </div>
                  <span className="text-[10px] text-stone-500 font-medium leading-tight max-w-[170px]">
                    המשקל הכולל של כל חומרי הגלם שהוכנסו למתכון לפני שלבי ההכנה
                  </span>

                  <AnimatePresence>
                    {showGrossTooltip && (
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.9, y: 5 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 5 }}
                        className="absolute bottom-full right-0 mb-3 w-64 p-3 bg-slate-950 text-white text-[10px] rounded-xl z-50 shadow-2xl leading-relaxed text-right font-sans border border-slate-800 pointer-events-auto"
                      >
                        <p className="font-extrabold mb-1 font-rubik text-blue-300 text-xs">משקל מתכון Gross:</p>
                        <p>משקל זה מחושב אוטומטית כסך כל משקלי חומרי הגלם במתכון (מוצקים ונוזלים) לפני שלבי העיבוד והבישול.</p>
                        <div className="absolute bottom-[-4px] right-3 w-2 h-2 bg-slate-950 rotate-45 border-r border-b border-slate-800"></div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
                <span className="w-6 h-6 bg-[#1e3a8a] text-white rounded-lg flex items-center justify-center text-xs font-black border border-[#172554] shadow-xs shrink-0 self-start mt-0.5">G</span>
              </div>
              <div className="flex flex-col gap-1 my-2 min-h-[44px]">
                <div className="flex items-center gap-1.5 bg-stone-100/60 px-3 py-2 rounded-xl border border-stone-200 transition-all shadow-inner cursor-not-allowed opacity-70">
                  <input 
                    type="number" dir="rtl" 
                    disabled={true}
                    value={
                      totalWeight !== undefined && totalWeight !== null ? Number(totalWeight.toFixed(2)).toString() : ""
                    }
                    placeholder={
                      isLiquid
                        ? (totalWeight ? (Math.round((totalWeight / (recipeDensity || 1)) * 100) / 100).toString() : '')
                        : (totalWeight ? (Math.round(totalWeight * 100) / 100).toString() : '')
                    }
                    className="bg-transparent text-lg font-bold text-stone-500 w-full outline-none border-none p-0 focus:ring-0 placeholder:text-stone-300/60 tabular-nums tracking-tight cursor-not-allowed"
                  />
                  <span className="text-xs font-black text-stone-400 uppercase shrink-0">{isLiquid ? 'מ"ל' : "ג'"}</span>
                </div>
                {isLiquid && (
                  <div className="text-[11px] text-stone-500 font-extrabold font-sans leading-none mt-0.5">
                    משקל: <span className="tabular-nums font-extrabold">{Number(totalWeight.toFixed(2))} ג'</span>
                  </div>
                )}
              </div>
              <div className="text-[10px] font-medium mt-1 border-t border-stone-150 pt-1.5 leading-tight text-stone-400 font-sans">
                מחושב אוטומטית מסך משקל הרכיבים במתכון
              </div>
              
              {/* Solids / Water display */}
              <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-dashed border-stone-200/80 font-sans">
                <div className="flex flex-col bg-white/80 p-2 rounded-xl border border-stone-150 text-right">
                  <span className="text-[10px] font-black text-stone-500 leading-none">מוצקים</span>
                  <span className="text-xs font-black text-stone-800 mt-1 tabular-nums">
                    {Number(totalSolids.toFixed(2))} ג'
                  </span>
                  <span className="text-[9px] font-bold text-stone-400 leading-none mt-0.5">
                    ({totalWeight > 0 ? ((totalSolids / totalWeight) * 100).toFixed(2) : '0.00'}%)
                  </span>
                </div>
                <div className="flex flex-col bg-white/80 p-2 rounded-xl border border-stone-150 text-right">
                  <span className="text-[10px] font-black text-stone-500 leading-none">מים</span>
                  <span className="text-xs font-black text-stone-800 mt-1 tabular-nums">
                    {Number(Math.max(0, totalWeight - totalSolids).toFixed(2))} ג'
                  </span>
                  <span className="text-[9px] font-bold text-stone-400 leading-none mt-0.5">
                    ({totalWeight > 0 ? ((Math.max(0, totalWeight - totalSolids) / totalWeight) * 100).toFixed(2) : '0.00'}%)
                  </span>
                </div>
              </div>
            </div>

            {/* Net Weight */}
            <div className={`rounded-2xl p-4 border transition-all duration-200 flex flex-col justify-between relative shadow-xs ${
              (recipeOverrideMode === 'loss') || (!!selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1)
                ? 'bg-stone-50 border-stone-200 text-stone-600'
                : 'bg-[#f0fbf4] border-emerald-200 hover:border-emerald-350'
            }`}>
              <div className="flex items-start justify-between mb-2">
                <div className="relative flex flex-col gap-0.5">
                  <div className="flex items-center gap-1">
                    <span className={`text-xs font-bold font-rubik leading-tight ${
                      (recipeOverrideMode === 'loss') || (!!selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1)
                        ? 'text-stone-700'
                        : 'text-[#0f5132]'
                    }`}>משקל מתכון אחרי הכנה (משקל סופי) Net</span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowNetTooltip(!showNetTooltip);
                        setShowLossTooltip(false);
                        setShowGrossTooltip(false);
                      }}
                      onBlur={() => setTimeout(() => setShowNetTooltip(false), 300)}
                      className="text-emerald-600 hover:text-emerald-850 p-0.5 outline-none cursor-pointer"
                      title="לחץ להסבר"
                    >
                      <Info className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  </div>
                  <span className="text-[10px] text-stone-500 font-medium leading-tight max-w-[170px]">
                    המשקל שמתקבל בסוף התהליך (שממנו נגזרים הערכים ל-100 גרם)
                  </span>

                  <AnimatePresence>
                    {showNetTooltip && (
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.9, y: 5 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 5 }}
                        className="absolute bottom-full right-0 mb-3 w-64 p-3 bg-slate-950 text-white text-[10px] rounded-xl z-50 shadow-2xl leading-relaxed text-right font-sans border border-slate-800 pointer-events-auto"
                      >
                        <p className="font-extrabold mb-1 font-rubik text-emerald-300 text-xs">עדכון משקל מתכון אחרי הכנה (משקל סופי):</p>
                        <p>אם שוקלים את המוצר אחרי בישול או אפייה, יש לעדכן את משקל המתכון אחרי הכנה ידנית <strong>רק בתנאי</strong> שלא נבחר פקטור מוגדר מתוך תהליך הכנה ובישול.</p>
                        <p className="mt-1.5 text-emerald-300 font-bold">שימוש בפקטור בישול מעדכן את משקל המתכון אחרי הכנה אוטומטית.</p>
                        <div className="absolute bottom-[-4px] right-3 w-2 h-2 bg-slate-950 rotate-45 border-r border-b border-slate-800"></div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
                <span className="w-6 h-6 bg-emerald-800 text-white rounded-lg flex items-center justify-center text-xs font-black border border-emerald-950 shadow-xs shrink-0 self-start mt-0.5">N</span>
              </div>

              <div className="flex flex-col gap-1 my-2 min-h-[44px]">
                <div className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border transition-all shadow-inner ${
                  (recipeOverrideMode === 'loss') || (!!selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1)
                    ? 'bg-stone-100/60 border-stone-200'
                    : 'bg-white hover:bg-white focus-within:ring-2 focus-within:ring-emerald-500/20 border-emerald-300 focus-within:border-emerald-500'
                }`}>
                  <input 
                    type="number" dir="rtl" 
                    value={
                      tempNetWeightStr !== undefined
                        ? tempNetWeightStr
                        : isLiquid
                          ? Math.round((netWeight !== undefined ? netWeight : totalWeight) / (recipeDensity || 1)).toString()
                          : (netWeight !== undefined ? netWeight : totalWeight).toString()
                    }
                    onChange={(e) => {
                      const val = e.target.value;
                      setTempNetWeightStr(val);
                      if (val === "") {
                        setNetWeight(undefined);
                      } else {
                        const parsed = parseFloat(val);
                        if (!isNaN(parsed) && parsed >= 0) {
                          if (isLiquid) {
                            setNetWeight(parsed * (recipeDensity || 1));
                          } else {
                            setNetWeight(parsed);
                          }
                        }
                      }
                    }}
                    onBlur={() => {
                      if (tempNetWeightStr !== undefined) {
                        if (tempNetWeightStr === "") {
                          setNetWeight(undefined);
                        } else {
                          const parsed = parseFloat(tempNetWeightStr);
                          if (!isNaN(parsed) && parsed >= 0) {
                            if (isLiquid) {
                              setNetWeight(parsed * (recipeDensity || 1));
                            } else {
                              setNetWeight(parsed);
                            }
                          } else {
                            setNetWeight(undefined);
                          }
                        }
                      }
                      setTempNetWeightStr(undefined);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.currentTarget.blur();
                      }
                    }}
                    disabled={(recipeOverrideMode === 'loss') || (!!selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1)}
                    className={`bg-transparent text-lg font-bold w-full outline-none border-none p-0 focus:ring-0 placeholder:text-stone-300/60 tabular-nums tracking-tight ${
                      (recipeOverrideMode === 'loss') || (!!selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1)
                        ? 'text-stone-400 cursor-not-allowed opacity-60'
                        : 'text-emerald-950 font-bold'
                    }`}
                    placeholder={isLiquid ? Math.round(totalWeight / (recipeDensity || 1)).toString() : totalWeight.toString()}
                  />
                  <span className="text-xs font-black text-emerald-700 uppercase shrink-0">{isLiquid ? 'מ"ל' : "ג'"}</span>
                </div>
                {isLiquid && (
                  <div className="text-[11px] font-black text-emerald-700 bg-emerald-50/60 px-2 py-0.5 rounded-lg border border-emerald-100/50 inline-block font-sans text-right self-start mt-0.5">
                    משקל: <span className="tabular-nums font-extrabold">{netWeight !== undefined ? Number(netWeight.toFixed(2)) : Number(totalWeight.toFixed(2))} ג'</span>
                  </div>
                )}
              </div>

              <div className="text-[10px] font-medium mt-1 border-t border-stone-200/40 pt-1.5 leading-tight text-stone-400 font-sans">
                {selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1
                  ? 'מחושב ע"פ פקטור'
                  : recipeOverrideMode === 'loss'
                    ? 'מחושב מאחוז פחת'
                    : 'ניתן לעדכן ידנית'}
              </div>

              {/* Solids / Water display */}
              <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-dashed border-emerald-100/80 font-sans">
                <div className="flex flex-col bg-white/80 p-2 rounded-xl border border-emerald-100 text-right">
                  <span className="text-[10px] font-black text-emerald-800/80 leading-none">מוצקים</span>
                  <span className="text-xs font-black text-emerald-950 mt-1 tabular-nums">
                    {Number(totalSolids.toFixed(2))} ג'
                  </span>
                  <span className="text-[9px] font-bold text-emerald-600/70 leading-none mt-0.5">
                    ({(netWeight !== undefined ? netWeight : totalWeight) > 0 ? ((totalSolids / (netWeight !== undefined ? netWeight : totalWeight)) * 100).toFixed(2) : '0.00'}%)
                  </span>
                </div>
                <div className="flex flex-col bg-white/80 p-2 rounded-xl border border-emerald-100 text-right">
                  <span className="text-[10px] font-black text-emerald-800/80 leading-none">מים</span>
                  <span className="text-xs font-black text-emerald-950 mt-1 tabular-nums">
                    {Number(Math.max(0, (netWeight !== undefined ? netWeight : totalWeight) - totalSolids).toFixed(2))} ג'
                  </span>
                  <span className="text-[9px] font-bold text-emerald-600/70 leading-none mt-0.5">
                    ({(netWeight !== undefined ? netWeight : totalWeight) > 0 ? ((Math.max(0, (netWeight !== undefined ? netWeight : totalWeight) - totalSolids) / (netWeight !== undefined ? netWeight : totalWeight)) * 100).toFixed(2) : '0.00'}%)
                  </span>
                </div>
              </div>
            </div>

            {/* Shrinkage / Process Change Display */}
            <div className={`rounded-2xl p-4 border transition-all duration-200 flex flex-col justify-between relative shadow-xs ${
              (recipeOverrideMode === 'net') || (!!selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1)
                ? 'bg-stone-50 border-stone-200 text-stone-600'
                : 'bg-[#fffbeb] border-amber-200 hover:border-amber-350'
            }`}>
              <div className="flex items-center justify-between mb-2">
                <div className="relative flex items-center gap-1">
                  <span className={`text-xs font-bold font-rubik leading-tight ${
                    (recipeOverrideMode === 'net') || (!!selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1)
                      ? 'text-stone-700'
                      : 'text-amber-900'
                  }`}>שינוי בתהליך</span>
                  <button
                    type="button"
                    onClick={() => {
                      setShowLossTooltip(!showLossTooltip);
                      setShowNetTooltip(false);
                      setShowGrossTooltip(false);
                    }}
                    onBlur={() => setTimeout(() => setShowLossTooltip(false), 300)}
                    className="text-amber-600 hover:text-amber-800 p-0.5 outline-none cursor-pointer"
                    title="לחץ להסבר"
                  >
                    <Info className="w-3.5 h-3.5 shrink-0" />
                  </button>

                  <AnimatePresence>
                    {showLossTooltip && (
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.9, y: 5 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 5 }}
                        className="absolute bottom-full right-0 mb-3 w-64 p-3 bg-slate-950 text-white text-[10px] rounded-xl z-50 shadow-2xl leading-relaxed text-right font-sans border border-slate-800 pointer-events-auto"
                      >
                        <p className="font-extrabold mb-1 font-rubik text-amber-400 text-xs">כיצד מחושב שינוי התהליך?</p>
                        <p>מייצג את איבוד או ספיגת המשקל במהלך תהליך הייצור (בישול, אפייה, ייבוש או בישול במים).</p>
                        <p className="mt-1.5 bg-slate-800 p-2 rounded text-[9.5px] font-mono border border-slate-750 leading-normal text-left" dir="ltr">
                          % change = [ |Gross - Net| / Gross ] × 100
                        </p>
                        <div className="absolute bottom-[-4px] right-3 w-2 h-2 bg-slate-950 rotate-45 border-r border-b border-slate-800"></div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
                <span className="w-6 h-6 bg-amber-100 text-amber-800 rounded-lg flex items-center justify-center text-xs font-black border border-amber-300 shadow-xs shrink-0">Y</span>
              </div>

              {/* Toggle Button for Direction */}
              <div className="flex bg-stone-100/90 p-0.5 rounded-xl border border-stone-200/80 w-full mb-2 items-center gap-1 shrink-0">
                {/* Pahat Button */}
                <div className="relative flex-1">
                  <button
                    type="button"
                    disabled={(recipeOverrideMode === 'net') || (!!selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1)}
                    onClick={() => {
                      setProcessChangeDirection('loss');
                    }}
                    className={`text-[10px] font-black font-sans py-1.5 rounded-lg transition-all flex items-center justify-center gap-1 w-full cursor-pointer ${
                      ((recipeOverrideMode === 'net') || (!!selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1))
                        ? (processChangeDirection === 'loss'
                            ? 'bg-amber-100/95 text-amber-800 border border-amber-200/60 cursor-not-allowed font-extrabold'
                            : 'text-stone-400 cursor-not-allowed opacity-40')
                        : processChangeDirection === 'loss'
                          ? 'bg-amber-600 text-white shadow-xs font-extrabold'
                          : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/50'
                    }`}
                  >
                    <span>פחת (אידוי)</span>
                    <span
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowPahatInfo(!showPahatInfo);
                        setShowTosefetInfo(false);
                      }}
                      onBlur={() => setTimeout(() => setShowPahatInfo(false), 300)}
                      className={`p-0.5 rounded-full transition-colors ${
                        processChangeDirection === 'loss' ? 'text-amber-200 hover:text-white' : 'text-stone-400 hover:text-stone-600'
                      }`}
                      title="הסבר על פחת"
                    >
                      <Info className="w-2.5 h-2.5" />
                    </span>
                  </button>

                  <AnimatePresence>
                    {showPahatInfo && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.9, y: 5 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 5 }}
                        className="absolute bottom-full right-0 mb-2 w-48 p-2.5 bg-slate-950 text-white text-[9px] rounded-lg z-50 shadow-xl leading-relaxed text-right font-sans border border-slate-800 pointer-events-auto"
                      >
                        <p className="font-extrabold text-amber-400 mb-0.5 text-[10px]">פחת / אידוי</p>
                        <p>איבוד משקל בתהליך (כגון אידוי מים במהלך בישול, אפייה או ייבוש).</p>
                        <div className="absolute bottom-[-3px] right-4 w-1.5 h-1.5 bg-slate-950 rotate-45 border-r border-b border-slate-800"></div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Tosefet Button */}
                <div className="relative flex-1">
                  <button
                    type="button"
                    disabled={(recipeOverrideMode === 'net') || (!!selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1)}
                    onClick={() => {
                      setProcessChangeDirection('gain');
                    }}
                    className={`text-[10px] font-black font-sans py-1.5 rounded-lg transition-all flex items-center justify-center gap-1 w-full cursor-pointer ${
                      ((recipeOverrideMode === 'net') || (!!selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1))
                        ? (processChangeDirection === 'gain'
                            ? 'bg-emerald-100/95 text-emerald-800 border border-emerald-200/60 cursor-not-allowed font-extrabold'
                            : 'text-stone-400 cursor-not-allowed opacity-40')
                        : processChangeDirection === 'gain'
                          ? 'bg-[#059669] text-white shadow-xs font-extrabold'
                          : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/50'
                    }`}
                  >
                    <span>תוספת (ספיגה)</span>
                    <span
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowTosefetInfo(!showTosefetInfo);
                        setShowPahatInfo(false);
                      }}
                      onBlur={() => setTimeout(() => setShowTosefetInfo(false), 300)}
                      className={`p-0.5 rounded-full transition-colors ${
                        processChangeDirection === 'gain' ? 'text-emerald-200 hover:text-white' : 'text-stone-400 hover:text-stone-600'
                      }`}
                      title="הסבר על תוספת"
                    >
                      <Info className="w-2.5 h-2.5" />
                    </span>
                  </button>

                  <AnimatePresence>
                    {showTosefetInfo && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.9, y: 5 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 5 }}
                        className="absolute bottom-full right-0 mb-2 w-48 p-2.5 bg-slate-950 text-white text-[9px] rounded-lg z-50 shadow-xl leading-relaxed text-right font-sans border border-slate-800 pointer-events-auto"
                      >
                        <p className="font-extrabold text-emerald-400 mb-0.5 text-[10px]">תוספת / ספיגה</p>
                        <p>עליית משקל בתהליך (כגון ספיגת מים בבישול פסטה, אורז או קטניות).</p>
                        <div className="absolute bottom-[-3px] right-4 w-1.5 h-1.5 bg-slate-950 rotate-45 border-r border-b border-slate-800"></div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              <div className="flex flex-col gap-1 my-1 min-h-[44px]">
                <div className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border transition-all shadow-inner ${
                  (recipeOverrideMode === 'net') || (!!selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1)
                    ? 'bg-stone-100/60 border-stone-200'
                    : 'bg-white hover:bg-white focus-within:ring-2 focus-within:ring-amber-500/20 border-amber-300 focus-within:border-amber-500'
                }`}>
                  <input 
                    type="number" dir="rtl" 
                    value={
                      tempLossPercentStr !== undefined
                        ? tempLossPercentStr
                        : activeLossPercentage > 0
                          ? activeLossPercentage.toString()
                          : ''
                    }
                    onChange={(e) => {
                      const val = e.target.value;
                      setTempLossPercentStr(val);
                      if (val === "") {
                        setManualLossPercent(undefined);
                        setNetWeight(undefined);
                      } else {
                        const parsed = parseFloat(val);
                        const maxVal = processChangeDirection === 'loss' ? 100 : 10000;
                        if (!isNaN(parsed) && parsed >= 0 && parsed <= maxVal) {
                          handleLossPercentageChange(parsed);
                        }
                      }
                    }}
                    onBlur={() => {
                      if (tempLossPercentStr !== undefined) {
                        if (tempLossPercentStr === "") {
                          setNetWeight(undefined);
                          setSelectedCookingFactorId('');
                        } else {
                          const parsed = parseFloat(tempLossPercentStr);
                          const maxVal = processChangeDirection === 'loss' ? 100 : 10000;
                          if (!isNaN(parsed) && parsed >= 0 && parsed <= maxVal) {
                            handleLossPercentageChange(parsed);
                          }
                        }
                      }
                      setTempLossPercentStr(undefined);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.currentTarget.blur();
                      }
                    }}
                    placeholder="14.77"
                    disabled={(recipeOverrideMode === 'net') || (!!selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1)}
                    className={`bg-transparent text-lg font-bold w-full outline-none border-none p-0 focus:ring-0 placeholder:text-stone-300/60 tabular-nums tracking-tight ${
                      (recipeOverrideMode === 'net') || (!!selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1)
                        ? 'text-amber-800/80 cursor-not-allowed font-bold'
                        : 'text-amber-950 font-bold'
                    }`}
                  />
                  <span className="text-xs font-black text-amber-600 uppercase shrink-0">אחוז שינוי (%)</span>
                </div>
              </div>

              {/* Visual indicator (Microcopy) */}
              <div className="text-[10px] font-medium mt-1 border-t border-stone-200/40 pt-1.5 leading-tight text-stone-400 font-sans flex items-center justify-between">
                <div>
                  {selectedCookingFactorId && cookingFactors.find(f => f.id === selectedCookingFactorId)?.yield_factor !== 1
                    ? 'מחושב ע"פ פקטור'
                    : recipeOverrideMode === 'net'
                      ? 'מחושב ממשקל נטו'
                      : 'ניתן לעדכן ידנית'}
                </div>
                <div className={`font-black ${processChangeDirection === 'loss' ? 'text-amber-600' : 'text-emerald-600'}`}>
                  {activeLossPercentage === 0 ? (
                    <span className="text-stone-400">ללא שינוי במשקל (ניצולת: 100.00%)</span>
                  ) : processChangeDirection === 'loss' ? (
                    <span>ירידה של {activeLossPercentage}% במשקל (ניצולת: {(100 - activeLossPercentage).toFixed(2)}%)</span>
                  ) : (
                    <span>עלייה של {activeLossPercentage}% במשקל (ניצולת: {(100 + activeLossPercentage).toFixed(2)}%)</span>
                  )}
                </div>
              </div>

              {/* Solids / Water display */}
              <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-dashed border-amber-150 font-sans">
                <div className="flex flex-col bg-white/80 p-2 rounded-xl border border-amber-100 text-right">
                  <span className="text-[10px] font-black text-amber-700/80 leading-none">מוצקים</span>
                  <span className="text-xs font-black text-stone-800 mt-1 tabular-nums">
                    0 ג'
                  </span>
                  <span className="text-[9px] font-bold text-stone-400 leading-none mt-0.5">
                    (0.0%)
                  </span>
                </div>
                <div className="flex flex-col bg-white/80 p-2 rounded-xl border border-amber-100 text-right">
                  <span className="text-[10px] font-black text-amber-700/80 leading-none">מים</span>
                  <span className={`text-xs font-black mt-1 tabular-nums ${
                    (netWeight !== undefined ? netWeight : totalWeight) - totalWeight < 0 
                      ? 'text-amber-700' 
                      : (netWeight !== undefined ? netWeight : totalWeight) - totalWeight > 0 
                        ? 'text-emerald-700' 
                        : 'text-stone-800'
                  }`}>
                    {(() => {
                      const diff = (netWeight !== undefined ? netWeight : totalWeight) - totalWeight;
                      if (diff < 0) return `${diff.toFixed(1)} ג'`;
                      if (diff > 0) return `+${diff.toFixed(1)} ג'`;
                      return '0 ג\'';
                    })()}
                  </span>
                  <span className="text-[9px] font-bold text-stone-400 leading-none mt-0.5">
                    ({totalWeight > 0 ? ((((netWeight !== undefined ? netWeight : totalWeight) - totalWeight) / totalWeight) * 100).toFixed(1) : '0.0'}%)
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Serving Scenario Section (if ingredients are marked for serving scenario) */}
          {hasServingScenarioIngredients && (
            <div className="mt-8 pt-6 border-t-2 border-dashed border-amber-200">
              {/* Header for Serving Scenario */}
              <div className="flex items-center justify-between pb-3 mb-4 select-none">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-gradient-to-tr from-amber-500 via-orange-600 to-amber-700 text-white rounded-xl flex items-center justify-center shadow-md">
                    <Scale className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-base font-black text-stone-900 font-rubik leading-none">
                      תפוקת תהליך — תרחיש מנה
                    </h4>
                    <p className="text-[10px] text-amber-900 font-bold mt-1 px-2 py-0.5 bg-amber-50 border border-amber-200 rounded inline-block">
                      * משקלים, פקטור ופחת עבור הרכיבים שסומנו כתרחיש מנה בלבד
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold text-amber-800 bg-amber-100 px-3 py-1 rounded-full border border-amber-300">
                  חישובי יבול ופחת (תרחיש מנה)
                </span>
              </div>

              {/* Selector card for Serving Scenario */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 mb-5 bg-white p-4 rounded-2xl border border-stone-200/80 shadow-xs">
                {/* Cooking Factor for Serving */}
                <div className="md:col-span-5 flex flex-col gap-1.5 font-sans relative">
                  <div className="flex items-center gap-2 px-1">
                    <ChefHat className="w-3.5 h-3.5 text-amber-600" />
                    <label className="text-xs font-bold text-slate-700">תהליך הכנה ובישול (תרחיש מנה)</label>
                  </div>
                  <div className="relative font-sans">
                    <button
                      type="button"
                      onClick={() => setIsServingCookingFactorOpen(!isServingCookingFactorOpen)}
                      className="w-full bg-stone-50/80 border border-stone-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-stone-800 focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-500/10 outline-none transition-all cursor-pointer shadow-2xs flex items-center justify-between text-right h-[42px] box-border"
                    >
                      <span>
                        {servingCookingFactorId && cookingFactors.find(f => f.id === servingCookingFactorId) ? (
                          <>
                            {cookingFactors.find(f => f.id === servingCookingFactorId)?.process_name_he} (
                            <span className="text-amber-600 font-extrabold">
                              {Math.round((1 - (cookingFactors.find(f => f.id === servingCookingFactorId)?.yield_factor || 1)) * 100)}% פחת
                            </span>)
                          </>
                        ) : servingOverrideMode === 'loss' ? (
                          <>
                            התאמה ידנית (
                            <span className="text-amber-600 font-extrabold">{activeServingLossPercentage}% פחת</span>)
                          </>
                        ) : (
                          "ללא פקטור בישול"
                        )}
                      </span>
                      <ChevronDown className="w-4 h-4 text-stone-400 shrink-0" />
                    </button>

                    {isServingCookingFactorOpen && (
                      <>
                        <div 
                          className="fixed inset-0 z-40" 
                          onClick={() => setIsServingCookingFactorOpen(false)} 
                        />
                        <div className="absolute z-50 mt-1.5 w-full bg-white border border-stone-200 rounded-xl shadow-xl max-h-60 overflow-y-auto p-1 font-sans text-right animate-in fade-in slide-in-from-top-2 duration-100">
                          <button
                            type="button"
                            onClick={() => {
                              setServingCookingFactorId?.('');
                              setServingOverrideMode?.('net');
                              setServingNetWeight?.(undefined);
                              setIsServingCookingFactorOpen(false);
                            }}
                            className={`w-full text-right px-3 py-2 text-xs rounded-lg font-bold transition-all cursor-pointer ${
                              !servingCookingFactorId && servingOverrideMode === 'net'
                                ? 'bg-amber-50 text-amber-800'
                                : 'text-stone-700 hover:bg-stone-50'
                            }`}
                          >
                            ללא פקטור בישול
                          </button>
                          {cookingFactors.map((f) => {
                            const lossPercent = Math.round((1 - f.yield_factor) * 100);
                            return (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() => {
                                  setServingCookingFactorId?.(f.id || '');
                                  setIsServingCookingFactorOpen(false);
                                }}
                                className={`w-full text-right px-3 py-2 text-xs rounded-lg font-medium transition-all flex flex-col gap-0.5 border-b border-stone-50 last:border-0 cursor-pointer ${
                                  servingCookingFactorId === f.id
                                    ? 'bg-amber-50 text-amber-800 font-bold'
                                    : 'text-stone-700 hover:bg-stone-50'
                                }`}
                              >
                                <div className="flex items-center justify-between w-full gap-2">
                                  <span className="font-bold">{f.process_name_he}</span>
                                  <span className="text-stone-400 text-[10px] tabular-nums shrink-0">מקדם יבול: {f.yield_factor}</span>
                                </div>
                                <div className="text-[10px] text-stone-500 font-semibold">
                                  שווה ל- <span className="text-amber-600 font-bold">{lossPercent}% פחת</span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Serving Description */}
                <div className="md:col-span-7 flex flex-col gap-1.5 font-sans">
                  <div className="flex items-center gap-2 px-1">
                    <FileText className="w-3.5 h-3.5 text-amber-600" />
                    <label className="text-xs font-bold text-slate-700">תיאור תהליך הכנה לתרחיש מנה (עדכון משתמש)</label>
                  </div>
                  <input
                    type="text"
                    value={servingProductDescription}
                    onChange={(e) => setServingProductDescription?.(e.target.value)}
                    placeholder="לדוגמה: הוספת מים רותחים, ערבוב והמתנה של 3 דקות..."
                    className="w-full bg-stone-50/80 border border-stone-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-stone-900 focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-500/10 outline-none transition-all placeholder:text-stone-350 placeholder:font-normal text-right h-[42px]"
                  />
                </div>
              </div>

              {/* Manual mode selector for serving */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 bg-[#f8fafc] p-3 rounded-2xl border border-stone-200 shadow-2xs font-sans" dir="rtl">
                <div className="flex items-center gap-2">
                  <Scale className="w-4 h-4 text-amber-600 shrink-0" />
                  <span className="text-xs font-black text-stone-700">בחר שדה לעדכון ידני (תרחיש מנה):</span>
                </div>
                <div className="bg-stone-100 p-0.5 rounded-xl flex gap-1 border border-stone-200 shadow-inner shrink-0 self-end sm:self-auto">
                  <button
                    type="button"
                    onClick={() => {
                      if (manualServingLossPercent !== undefined && servingScenarioIngredientsGross > 0) {
                        const factor = 1 - (manualServingLossPercent / 100);
                        const computedServingNet = Math.round(baseRecipeNet + (servingScenarioIngredientsGross * factor));
                        setServingNetWeight?.(computedServingNet);
                      } else {
                        setServingNetWeight?.(undefined);
                      }
                      setServingOverrideMode?.('net');
                    }}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      servingOverrideMode === 'net'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    משקל מתכון אחרי הכנה (משקל סופי)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (servingNetWeight !== undefined && servingScenarioIngredientsGross > 0) {
                        const calcLoss = parseFloat((Math.abs(servingGross - servingNetWeight) / servingScenarioIngredientsGross * 100).toFixed(2));
                        setManualServingLossPercent?.(calcLoss);
                        setServingNetWeight?.(servingNetWeight);
                      } else {
                        setManualServingLossPercent?.(0);
                        setServingNetWeight?.(undefined);
                      }
                      setServingOverrideMode?.('loss');
                    }}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      servingOverrideMode === 'loss'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    מקדם ניצולת (% Yield)
                  </button>
                </div>
              </div>

              {/* 3 cards for Serving Scenario */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Serving Gross */}
                <div className="bg-[#f8fafc] rounded-2xl p-4 border border-stone-200 flex flex-col justify-between shadow-xs">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <span className="text-xs font-bold text-stone-700 font-rubik leading-tight block">משקל תרחיש מנה Gross</span>
                      <span className="text-[10px] text-stone-500 font-medium leading-tight max-w-[170px] block mt-0.5">
                        המשקל הכולל של רכיבי תרחיש המנה + מתכון הבסיס לפני הכנה
                      </span>
                    </div>
                    <span className="w-6 h-6 bg-[#1e3a8a] text-white rounded-lg flex items-center justify-center text-xs font-black shrink-0">G</span>
                  </div>
                  <div className="flex flex-col gap-1 my-2 min-h-[44px]">
                    <div className="flex items-center gap-1.5 bg-stone-100/60 px-3 py-2 rounded-xl border border-stone-200 shadow-inner cursor-not-allowed opacity-70">
                      <input 
                        type="number" dir="rtl" 
                        disabled={true}
                        value={
                          isServingLiquid
                            ? Math.round(servingGross / (servingDensity || 1)).toString()
                            : servingGross.toString()
                        }
                        className="bg-transparent text-lg font-bold text-stone-500 w-full outline-none border-none p-0 focus:ring-0 tabular-nums cursor-not-allowed"
                      />
                      <span className="text-xs font-black text-stone-400 uppercase shrink-0">{isServingLiquid ? 'מ"ל' : "ג'"}</span>
                    </div>
                    {isServingLiquid && (
                      <div className="text-[11px] text-stone-500 font-extrabold font-sans leading-none mt-0.5">
                        משקל: <span className="tabular-nums font-extrabold">{servingGross} ג'</span>
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-dashed border-stone-200/80 font-sans">
                    <div className="flex flex-col bg-white/80 p-2 rounded-xl border border-stone-150 text-right">
                      <span className="text-[10px] font-black text-stone-500 leading-none">מוצקים</span>
                      <span className="text-xs font-black text-stone-800 mt-1 tabular-nums">{Number(servingTotalSolids.toFixed(1))} ג'</span>
                    </div>
                    <div className="flex flex-col bg-white/80 p-2 rounded-xl border border-stone-150 text-right">
                      <span className="text-[10px] font-black text-stone-500 leading-none">מים</span>
                      <span className="text-xs font-black text-stone-800 mt-1 tabular-nums">{Number(Math.max(0, servingGross - servingTotalSolids).toFixed(1))} ג'</span>
                    </div>
                  </div>
                </div>

                {/* Serving Net */}
                <div className={`rounded-2xl p-4 border flex flex-col justify-between shadow-xs ${
                  (servingOverrideMode === 'loss') || (!!servingCookingFactorId && cookingFactors.find(f => f.id === servingCookingFactorId)?.yield_factor !== 1)
                    ? 'bg-stone-50 border-stone-200 text-stone-600'
                    : 'bg-[#f0fbf4] border-emerald-200'
                }`}>
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <span className="text-xs font-bold text-stone-700 font-rubik leading-tight block">משקל מנה מוגמר (Net)</span>
                      <span className="text-[10px] text-stone-500 font-medium leading-tight max-w-[170px] block mt-0.5">
                        משקל המנה המוכן בפועל לאכילה/שתייה
                      </span>
                    </div>
                    <span className="w-6 h-6 bg-emerald-800 text-white rounded-lg flex items-center justify-center text-xs font-black shrink-0">N</span>
                  </div>
                  <div className="flex flex-col gap-1 my-2 min-h-[44px]">
                    <div className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border shadow-inner ${
                      (servingOverrideMode === 'loss') || (!!servingCookingFactorId && cookingFactors.find(f => f.id === servingCookingFactorId)?.yield_factor !== 1)
                        ? 'bg-stone-100/60 border-stone-200'
                        : 'bg-white border-emerald-300'
                    }`}>
                      <input 
                        type="number" dir="rtl" 
                        value={
                          isServingLiquid
                            ? Math.round((servingNetWeight !== undefined ? servingNetWeight : servingGross) / (servingDensity || 1)).toString()
                            : (servingNetWeight !== undefined ? servingNetWeight : servingGross).toString()
                        }
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === "") {
                            setServingNetWeight?.(undefined);
                          } else {
                            const parsed = parseFloat(val);
                            if (!isNaN(parsed) && parsed >= 0) {
                              setServingNetWeight?.(isServingLiquid ? parsed * (servingDensity || 1) : parsed);
                            }
                          }
                        }}
                        disabled={(servingOverrideMode === 'loss') || (!!servingCookingFactorId && cookingFactors.find(f => f.id === servingCookingFactorId)?.yield_factor !== 1)}
                        className="bg-transparent text-lg font-bold w-full outline-none border-none p-0 focus:ring-0 tabular-nums text-emerald-950"
                      />
                      <span className="text-xs font-black text-emerald-700 uppercase shrink-0">{isServingLiquid ? 'מ"ל' : "ג'"}</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-dashed border-emerald-100 font-sans">
                    <div className="flex flex-col bg-white/80 p-2 rounded-xl border border-emerald-100 text-right">
                      <span className="text-[10px] font-black text-emerald-800/80 leading-none">מוצקים</span>
                      <span className="text-xs font-black text-emerald-950 mt-1 tabular-nums">{Number(servingTotalSolids.toFixed(1))} ג'</span>
                    </div>
                    <div className="flex flex-col bg-white/80 p-2 rounded-xl border border-emerald-100 text-right">
                      <span className="text-[10px] font-black text-emerald-800/80 leading-none">מים</span>
                      <span className="text-xs font-black text-emerald-950 mt-1 tabular-nums">{Number(Math.max(0, (servingNetWeight !== undefined ? servingNetWeight : servingGross) - servingTotalSolids).toFixed(1))} ג'</span>
                    </div>
                  </div>
                </div>

                {/* Serving Loss */}
                <div className={`rounded-2xl p-4 border flex flex-col justify-between shadow-xs ${
                  (servingOverrideMode === 'net') || (!!servingCookingFactorId && cookingFactors.find(f => f.id === servingCookingFactorId)?.yield_factor !== 1)
                    ? 'bg-stone-50 border-stone-200 text-stone-600'
                    : 'bg-[#fffbeb] border-amber-200'
                }`}>
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <span className="text-xs font-bold text-amber-900 font-rubik leading-tight block">פחת תרחיש מנה</span>
                      <span className="text-[10px] text-stone-500 font-medium leading-tight max-w-[170px] block mt-0.5">
                        איבוד משקל (כגון אידוי מים בהכנת המנה)
                      </span>
                    </div>
                    <span className="w-6 h-6 bg-amber-100 text-amber-800 rounded-lg flex items-center justify-center text-xs font-black shrink-0">Y</span>
                  </div>
                  <div className="flex flex-col gap-1 my-2 min-h-[44px]">
                    <div className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border shadow-inner ${
                      (servingOverrideMode === 'net') || (!!servingCookingFactorId && cookingFactors.find(f => f.id === servingCookingFactorId)?.yield_factor !== 1)
                        ? 'bg-stone-100/60 border-stone-200'
                        : 'bg-white border-amber-300'
                    }`}>
                      <input 
                        type="number" dir="rtl" 
                        value={
                          tempServingLossPercentStr !== undefined
                            ? tempServingLossPercentStr
                            : activeServingLossPercentage > 0
                              ? activeServingLossPercentage.toString()
                              : ''
                        }
                        onChange={(e) => {
                          setTempServingLossPercentStr(e.target.value);
                        }}
                        onBlur={() => {
                          if (tempServingLossPercentStr !== undefined) {
                            if (tempServingLossPercentStr === "") {
                              setServingNetWeight?.(undefined);
                              setServingCookingFactorId?.('');
                            } else {
                              const parsed = parseFloat(tempServingLossPercentStr);
                              if (!isNaN(parsed) && parsed >= 0 && parsed <= 100) {
                                handleServingLossPercentageChange?.(parsed);
                              }
                            }
                          }
                          setTempServingLossPercentStr(undefined);
                        }}
                        disabled={(servingOverrideMode === 'net') || (!!servingCookingFactorId && cookingFactors.find(f => f.id === servingCookingFactorId)?.yield_factor !== 1)}
                        className="bg-transparent text-lg font-bold w-full outline-none border-none p-0 focus:ring-0 tabular-nums text-amber-950"
                        placeholder="0"
                      />
                      <span className="text-xs font-black text-amber-600 uppercase shrink-0">% פחת</span>
                    </div>
                    <div className="text-[11px] font-black text-amber-700 bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-100 inline-block font-sans text-right self-start mt-0.5">
                      איבוד: <span className="tabular-nums font-extrabold">{servingLossGrams} ג'</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-dashed border-amber-150 font-sans">
                    <div className="flex flex-col bg-white/80 p-2 rounded-xl border border-amber-100 text-right">
                      <span className="text-[10px] font-black text-amber-700/80 leading-none">מוצקים</span>
                      <span className="text-xs font-black text-stone-800 mt-1 tabular-nums">0 ג'</span>
                    </div>
                    <div className="flex flex-col bg-white/80 p-2 rounded-xl border border-amber-100 text-right">
                      <span className="text-[10px] font-black text-amber-700/80 leading-none">מים שאבדו</span>
                      <span className="text-xs font-black text-amber-700 mt-1 tabular-nums">{servingLossGrams} ג'</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3.5 bg-stone-100 border-t border-stone-200 flex items-center justify-between gap-4 shrink-0">
          <div className="text-xs text-stone-600 font-medium">
            הנתונים מתעדכנים אוטומטית ובסגירת החלון תחזור לרשימת הרכיבים
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-black shadow-md hover:shadow-lg transition-all flex items-center gap-1.5 cursor-pointer active:scale-98"
            >
              <Check className="w-4 h-4" />
              <span>אישור ושמירה</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
