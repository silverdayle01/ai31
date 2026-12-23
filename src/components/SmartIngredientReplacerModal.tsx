import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Sparkles,
  RefreshCw,
  Check,
  X,
  ShieldCheck,
  AlertCircle,
  SlidersHorizontal,
  ArrowLeftRight,
  ChevronLeft,
  Info,
  Scale,
  Zap,
  CheckCircle2,
  ListFilter
} from 'lucide-react';
import { Food, RecipeIngredient } from '../types';
import {
  ReplacementFilters,
  RecommendedReplacement,
  requestIngredientRecommendations,
  extractNutrientBreakdown
} from '../services/ai/replacement-service';
import { getDerivedAllergensForIngredient } from '../utils/allergenUtils';

interface SmartIngredientReplacerModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentIngredient: RecipeIngredient | null;
  allFoods: Food[];
  onSelectReplacement: (targetIngredientIdx: number, newFood: Food, suggestedWeightRatio?: number) => void;
  ingredientIndex: number;
}

export const SmartIngredientReplacerModal: React.FC<SmartIngredientReplacerModalProps> = ({
  isOpen,
  onClose,
  currentIngredient,
  allFoods,
  onSelectReplacement,
  ingredientIndex
}) => {
  // Filter States
  const [freeOfAllergens, setFreeOfAllergens] = useState(true);
  
  const [reduceSugar, setReduceSugar] = useState(true);
  const [targetSugarReductionPercent, setTargetSugarReductionPercent] = useState<number>(30);
  const [avoidRedSugarSticker, setAvoidRedSugarSticker] = useState(true);

  const [reduceSodium, setReduceSodium] = useState(false);
  const [targetSodiumReductionPercent, setTargetSodiumReductionPercent] = useState<number>(30);
  const [avoidRedSodiumSticker, setAvoidRedSodiumSticker] = useState(true);

  const [reduceFat, setReduceFat] = useState(false);
  const [targetFatReductionPercent, setTargetFatReductionPercent] = useState<number>(30);
  const [avoidRedFatSticker, setAvoidRedFatSticker] = useState(true);

  const [customPrompt, setCustomPrompt] = useState('');

  // Search Results States
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [recommendations, setRecommendations] = useState<RecommendedReplacement[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Extract current nutrient stats and derived allergens for display
  const currentNut = currentIngredient ? extractNutrientBreakdown(currentIngredient) : null;
  
  const matchedFood = currentIngredient && allFoods
    ? allFoods.find(f => (f.id && f.id === currentIngredient.foodId) || (f.nameHe && f.nameHe === currentIngredient.nameHe))
    : null;

  const mergedCurrentIng = currentIngredient ? {
    ...currentIngredient,
    containsAllergens: Array.from(new Set([
      ...(currentIngredient.containsAllergens || []),
      ...(matchedFood?.containsAllergens || [])
    ])),
    mayContainAllergens: Array.from(new Set([
      ...(currentIngredient.mayContainAllergens || []),
      ...(matchedFood?.mayContainAllergens || [])
    ]))
  } : null;

  const currentDerived = mergedCurrentIng ? getDerivedAllergensForIngredient(mergedCurrentIng) : { contains: [], mayContain: [] };
  const currentAllergens = currentDerived.contains;

  // Reset or run initial search when modal opens
  useEffect(() => {
    if (isOpen && currentIngredient) {
      // Intelligently auto-toggle filters based on current ingredient's stats
      if (currentNut) {
        setAvoidRedSugarSticker(currentNut.sugar >= 13.5);
        setAvoidRedSodiumSticker(currentNut.sodium >= 500);
        setAvoidRedFatSticker(currentNut.saturatedFat >= 5.0);
        setFreeOfAllergens(currentAllergens.length > 0);
      }
      setHasSearched(false);
      setRecommendations([]);
      setStatusMessage(null);
    }
  }, [isOpen, currentIngredient, currentAllergens.length]);

  if (!isOpen || !currentIngredient) return null;

  const handleSearch = async () => {
    setIsLoading(true);
    setHasSearched(true);
    setStatusMessage(null);

    const filters: ReplacementFilters = {
      freeOfAllergens,
      reduceSugar,
      targetSugarReductionPercent,
      avoidRedSugarSticker,
      reduceSodium,
      targetSodiumReductionPercent,
      avoidRedSodiumSticker,
      reduceFat,
      targetFatReductionPercent,
      avoidRedFatSticker,
      customPrompt
    };

    const res = await requestIngredientRecommendations(currentIngredient, filters, allFoods);
    setIsLoading(false);
    setRecommendations(res.replacements || []);
    if (res.message) {
      setStatusMessage(res.message);
    }
  };

  const handleApplyPreset = (type: 'allergens' | 'sugar' | 'red_labels' | 'sodium') => {
    if (type === 'allergens') {
      setFreeOfAllergens(true);
      setReduceSugar(false);
      setReduceSodium(false);
      setReduceFat(false);
    } else if (type === 'sugar') {
      setReduceSugar(true);
      setTargetSugarReductionPercent(40);
      setAvoidRedSugarSticker(true);
    } else if (type === 'red_labels') {
      setAvoidRedSugarSticker(true);
      setAvoidRedSodiumSticker(true);
      setAvoidRedFatSticker(true);
    } else if (type === 'sodium') {
      setReduceSodium(true);
      setTargetSodiumReductionPercent(40);
      setAvoidRedSodiumSticker(true);
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto dir-rtl">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="bg-white rounded-2xl shadow-2xl border border-stone-200 w-full max-w-3xl overflow-hidden flex flex-col my-8 max-h-[90vh]"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-700 via-teal-700 to-emerald-900 text-white p-5 flex items-center justify-between relative overflow-hidden shrink-0">
          <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full blur-2xl pointer-events-none" />
          <div className="flex items-center gap-3.5 z-10">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center text-emerald-100 shadow-inner">
              <Sparkles className="w-5 h-5 text-emerald-200 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-black tracking-tight text-white">המלצת תחליף רכיב חכמה AI</h3>
                <span className="text-[10px] font-extrabold bg-emerald-500/40 text-emerald-100 px-2 py-0.5 rounded-full border border-emerald-400/30">
                  מתוך מאגר המזונות
                </span>
              </div>
              <p className="text-xs text-emerald-100/90 font-medium">
                החלפת <span className="font-bold underline text-white">{currentIngredient.nameHe}</span> ברכיב בריא יותר, דל אלרגנים או ללא מדבקות אדומות
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-emerald-100/80 hover:text-white hover:bg-white/10 transition-colors z-10"
            title="סגור חלון"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Container */}
        <div className="p-5 overflow-y-auto space-y-5 text-stone-800 text-sm flex-1">
          {/* Current Ingredient Overview Card */}
          <div className="bg-stone-50 border border-stone-200/80 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-stone-200/70 text-stone-700 rounded-lg font-bold">
                <Scale className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[11px] font-bold text-stone-500">רכיב נוכחי במתכון:</div>
                <div className="text-sm font-black text-stone-900">{currentIngredient.nameHe} ({Number((currentIngredient.weight || 0).toFixed(3))} גרם)</div>
              </div>
            </div>

            {currentNut && (
              <div className="flex flex-wrap items-center gap-3 border-r border-stone-200 pr-3">
                <div className="text-center">
                  <div className="text-[10px] text-stone-500 font-bold">סוכרים (100ג)</div>
                  <div className={`font-black text-xs ${currentNut.sugar >= 13.5 ? 'text-red-600' : 'text-stone-800'}`}>
                    {currentNut.sugar.toFixed(1)}ג {currentNut.sugar >= 13.5 && '🔴'}
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-[10px] text-stone-500 font-bold">נתרן (100ג)</div>
                  <div className={`font-black text-xs ${currentNut.sodium >= 500 ? 'text-red-600' : 'text-stone-800'}`}>
                    {Math.round(currentNut.sodium)}מ"ג {currentNut.sodium >= 500 && '🔴'}
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-[10px] text-stone-500 font-bold">שומן רווי (100ג)</div>
                  <div className={`font-black text-xs ${currentNut.saturatedFat >= 5.0 ? 'text-red-600' : 'text-stone-800'}`}>
                    {currentNut.saturatedFat.toFixed(1)}ג {currentNut.saturatedFat >= 5.0 && '🔴'}
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-[10px] text-stone-500 font-bold">אלרגנים</div>
                  <div className="font-bold text-xs text-stone-700">
                    {currentAllergens.length > 0 ? (
                      <span className="text-amber-700">{currentAllergens.length} מכיל</span>
                    ) : (
                      <span className="text-emerald-700">ללא אלרגנים</span>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Quick Presets */}
          <div>
            <div className="text-xs font-bold text-stone-600 mb-2 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              בחירה מהירה לפי יעד:
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleApplyPreset('allergens')}
                className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-bold transition-all flex items-center gap-1"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                הסרת אלרגנים
              </button>
              <button
                type="button"
                onClick={() => handleApplyPreset('red_labels')}
                className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-800 border border-red-200 rounded-lg text-xs font-bold transition-all flex items-center gap-1"
              >
                <AlertCircle className="w-3.5 h-3.5 text-red-600" />
                מניעת מדבקות אדומות
              </button>
              <button
                type="button"
                onClick={() => handleApplyPreset('sugar')}
                className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg text-xs font-bold transition-all flex items-center gap-1"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                הפחתת סוכר (30%+)
              </button>
              <button
                type="button"
                onClick={() => handleApplyPreset('sodium')}
                className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 rounded-lg text-xs font-bold transition-all flex items-center gap-1"
              >
                <ListFilter className="w-3.5 h-3.5 text-blue-600" />
                הפחתת נתרן
              </button>
            </div>
          </div>

          {/* Filter Customization Panel */}
          <div className="border border-stone-200 rounded-xl p-4 bg-stone-50/50 space-y-4">
            <div className="flex items-center gap-2 font-black text-stone-800 text-xs border-b border-stone-200/80 pb-2">
              <SlidersHorizontal className="w-4 h-4 text-emerald-600" />
              הגדר קריטריונים לחיפוש תחליף במאגר הרכיבים:
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {/* Allergens Option */}
              <div className="p-3 bg-white border border-stone-200 rounded-xl space-y-2">
                <label className="flex items-center gap-2 cursor-pointer font-bold text-stone-900">
                  <input
                    type="checkbox"
                    checked={freeOfAllergens}
                    onChange={(e) => setFreeOfAllergens(e.target.checked)}
                    className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500 border-stone-300"
                  />
                  <span>ללא אלרגנים / הפחתת אלרגנים</span>
                </label>
                <p className="text-[11px] text-stone-500 pr-6">
                  מסנן רכיבים מהמאגר שאינם מכילים את האלרגנים של הרכיב הנוכחי ({currentAllergens.length > 0 ? currentAllergens.join(', ') : 'ללא אלרגנים'}).
                </p>
              </div>

              {/* Sugar Option */}
              <div className="p-3 bg-white border border-stone-200 rounded-xl space-y-2">
                <label className="flex items-center gap-2 cursor-pointer font-bold text-stone-900">
                  <input
                    type="checkbox"
                    checked={reduceSugar}
                    onChange={(e) => setReduceSugar(e.target.checked)}
                    className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500 border-stone-300"
                  />
                  <span>הפחתת סוכר במתכון</span>
                </label>
                {reduceSugar && (
                  <div className="pr-6 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="text-stone-600 font-medium text-[11px]">אחוז הפחתת סוכר מבוקש:</span>
                      <select
                        value={targetSugarReductionPercent}
                        onChange={(e) => setTargetSugarReductionPercent(Number(e.target.value))}
                        className="p-1 border border-stone-300 rounded-md bg-stone-50 font-bold text-xs"
                      >
                        <option value={20}>20% פחות סוכר</option>
                        <option value={30}>30% פחות סוכר</option>
                        <option value={50}>50% פחות סוכר</option>
                        <option value={70}>70% פחות סוכר</option>
                        <option value={100}>100% ללא סוכר</option>
                      </select>
                    </div>
                  </div>
                )}
                <label className="flex items-center gap-2 cursor-pointer pt-1 border-t border-stone-100 text-stone-700 font-medium">
                  <input
                    type="checkbox"
                    checked={avoidRedSugarSticker}
                    onChange={(e) => setAvoidRedSugarSticker(e.target.checked)}
                    className="w-3.5 h-3.5 text-red-600 rounded focus:ring-red-500 border-stone-300"
                  />
                  <span className="text-[11px]">מניעת מדבקה אדומה לסוכר (מתחת ל-13.5ג ל-100ג)</span>
                </label>
              </div>

              {/* Sodium Option */}
              <div className="p-3 bg-white border border-stone-200 rounded-xl space-y-2">
                <label className="flex items-center gap-2 cursor-pointer font-bold text-stone-900">
                  <input
                    type="checkbox"
                    checked={reduceSodium}
                    onChange={(e) => setReduceSodium(e.target.checked)}
                    className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500 border-stone-300"
                  />
                  <span>הפחתת נתרן (מלח)</span>
                </label>
                {reduceSodium && (
                  <div className="pr-6 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="text-stone-600 font-medium text-[11px]">אחוז הפחתת נתרן מבוקש:</span>
                      <select
                        value={targetSodiumReductionPercent}
                        onChange={(e) => setTargetSodiumReductionPercent(Number(e.target.value))}
                        className="p-1 border border-stone-300 rounded-md bg-stone-50 font-bold text-xs"
                      >
                        <option value={20}>20% פחות נתרן</option>
                        <option value={30}>30% פחות נתרן</option>
                        <option value={50}>50% פחות נתרן</option>
                        <option value={70}>70% פחות נתרן</option>
                      </select>
                    </div>
                  </div>
                )}
                <label className="flex items-center gap-2 cursor-pointer pt-1 border-t border-stone-100 text-stone-700 font-medium">
                  <input
                    type="checkbox"
                    checked={avoidRedSodiumSticker}
                    onChange={(e) => setAvoidRedSodiumSticker(e.target.checked)}
                    className="w-3.5 h-3.5 text-red-600 rounded focus:ring-red-500 border-stone-300"
                  />
                  <span className="text-[11px]">מניעת מדבקה אדומה לנתרן (מתחת ל-500מ"ג ל-100ג)</span>
                </label>
              </div>

              {/* Fat Option */}
              <div className="p-3 bg-white border border-stone-200 rounded-xl space-y-2">
                <label className="flex items-center gap-2 cursor-pointer font-bold text-stone-900">
                  <input
                    type="checkbox"
                    checked={reduceFat}
                    onChange={(e) => setReduceFat(e.target.checked)}
                    className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500 border-stone-300"
                  />
                  <span>הפחתת שומן وشומן רווי</span>
                </label>
                {reduceFat && (
                  <div className="pr-6 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="text-stone-600 font-medium text-[11px]">אחוז הפחתת שומן מבוקש:</span>
                      <select
                        value={targetFatReductionPercent}
                        onChange={(e) => setTargetFatReductionPercent(Number(e.target.value))}
                        className="p-1 border border-stone-300 rounded-md bg-stone-50 font-bold text-xs"
                      >
                        <option value={20}>20% פחות שומן</option>
                        <option value={30}>30% פחות שומן</option>
                        <option value={50}>50% פחות שומן</option>
                      </select>
                    </div>
                  </div>
                )}
                <label className="flex items-center gap-2 cursor-pointer pt-1 border-t border-stone-100 text-stone-700 font-medium">
                  <input
                    type="checkbox"
                    checked={avoidRedFatSticker}
                    onChange={(e) => setAvoidRedFatSticker(e.target.checked)}
                    className="w-3.5 h-3.5 text-red-600 rounded focus:ring-red-500 border-stone-300"
                  />
                  <span className="text-[11px]">מניעת מדבקה אדומה לשומן רווי (מתחת ל-5ג ל-100ג)</span>
                </label>
              </div>
            </div>

            {/* Optional Free Text Prompt */}
            <div className="pt-2">
              <label className="block text-[11px] font-bold text-stone-600 mb-1">
                דגשים נוספים לבינה המלאכותית (אופציונלי):
              </label>
              <input
                type="text"
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                placeholder="למשל: תחליף טבעוני, מרקם נוזלי דומה, מתאים לאפייה..."
                className="w-full px-3 py-2 border border-stone-300 rounded-xl bg-white text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Search Trigger Button */}
          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={handleSearch}
              disabled={isLoading}
              className="w-full sm:w-auto px-8 py-3 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white font-black text-sm rounded-xl shadow-lg shadow-emerald-600/25 transition-all flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-white" />
                  סורק את מאגר המזונות ומחשב תחליפים מיטביים...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  בצע חיפוש תחליף AI במאגר המזונות
                </>
              )}
            </button>
          </div>

          {/* Results Display Area */}
          {hasSearched && !isLoading && (
            <div className="space-y-4 pt-4 border-t border-stone-200">
              <div className="flex items-center justify-between">
                <h4 className="font-black text-stone-900 text-sm flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  תוצאות המלצות תחליפים מתוך המאגר:
                </h4>
                <span className="text-xs text-stone-500 font-bold">
                  נמצאו {recommendations.length} תחליפים מתאימים
                </span>
              </div>

              {recommendations.length === 0 ? (
                <div className="bg-amber-50 border border-amber-200/80 rounded-xl p-5 text-center space-y-2">
                  <AlertCircle className="w-8 h-8 text-amber-600 mx-auto" />
                  <div className="font-bold text-amber-900 text-sm">
                    {statusMessage || "לא נמצאו תחליפים מתאימים במאגר המזונות הקיים."}
                  </div>
                  <p className="text-xs text-amber-800/80">
                    מומלץ לנסות לרכך את קריטריוני הסינון (למשל להפחית את אחוז ההפחתה) או לבצע חיפוש חופשי.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {recommendations.map((item, idx) => {
                    const foodNut = extractNutrientBreakdown(item.food);
                    return (
                      <motion.div
                        key={`${item.food.id}-${idx}`}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.05 }}
                        className="bg-white border-2 border-emerald-100 hover:border-emerald-500/50 rounded-2xl p-4 shadow-sm hover:shadow-md transition-all space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-black text-base text-stone-900">{item.food.nameHe}</span>
                              {item.food.brand && (
                                <span className="text-[10px] bg-stone-100 text-stone-600 px-2 py-0.5 rounded-md font-bold">
                                  {item.food.brand}
                                </span>
                              )}
                              <span className="text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-md font-extrabold">
                                מקור: {item.food.source || 'מאגר פלטפורמה'}
                              </span>
                            </div>
                            <div className="text-xs text-stone-500 font-medium mt-0.5">
                              {item.reason}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              onSelectReplacement(ingredientIndex, item.food, item.suggestedWeightRatio);
                              onClose();
                            }}
                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl shadow-md shadow-emerald-600/20 transition-all flex items-center gap-1.5 hover:scale-105 active:scale-95"
                          >
                            <ArrowLeftRight className="w-3.5 h-3.5" />
                            בחר תחליף זה והחלף במתכון
                          </button>
                        </div>

                        {/* Badges */}
                        <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                          {item.sugarReductionPercent > 0 && (
                            <span className="bg-amber-100 text-amber-800 px-2 py-0.5 rounded-lg border border-amber-200/60 flex items-center gap-1">
                              <Sparkles className="w-3 h-3 text-amber-600" />
                              {item.sugarReductionPercent}% פחות סוכר
                            </span>
                          )}
                          {item.sodiumReductionPercent > 0 && (
                            <span className="bg-blue-100 text-blue-800 px-2 py-0.5 rounded-lg border border-blue-200/60 flex items-center gap-1">
                              {item.sodiumReductionPercent}% פחות נתרן
                            </span>
                          )}
                          {item.fatReductionPercent > 0 && (
                            <span className="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-lg border border-emerald-200/60 flex items-center gap-1">
                              {item.fatReductionPercent}% פחות שומן
                            </span>
                          )}
                          {item.avoidsRedStickers.sugar && currentNut && currentNut.sugar >= 13.5 && (
                            <span className="bg-emerald-500 text-white px-2 py-0.5 rounded-lg font-black flex items-center gap-1">
                              <ShieldCheck className="w-3 h-3" />
                              נמנעה מדבקת סוכר אדומה!
                            </span>
                          )}
                          {item.avoidsRedStickers.sodium && currentNut && currentNut.sodium >= 500 && (
                            <span className="bg-emerald-500 text-white px-2 py-0.5 rounded-lg font-black flex items-center gap-1">
                              <ShieldCheck className="w-3 h-3" />
                              נמנעה מדבקת נתרן אדומה!
                            </span>
                          )}
                          {item.avoidsRedStickers.saturatedFat && currentNut && currentNut.saturatedFat >= 5.0 && (
                            <span className="bg-emerald-500 text-white px-2 py-0.5 rounded-lg font-black flex items-center gap-1">
                              <ShieldCheck className="w-3 h-3" />
                              נמנעה מדבקת שומן רווי אדומה!
                            </span>
                          )}
                          <span className="bg-stone-100 text-stone-700 px-2 py-0.5 rounded-lg border border-stone-200">
                            {item.allergenSummary}
                          </span>
                        </div>

                        {/* Side-by-Side Comparison Grid */}
                        <div className="grid grid-cols-4 gap-2 bg-stone-50 border border-stone-200/70 rounded-xl p-2 text-center text-xs">
                          <div>
                            <div className="text-[10px] text-stone-500 font-bold">סוכרים (100ג)</div>
                            <div className="font-black text-stone-900">{foodNut.sugar.toFixed(1)}ג</div>
                            <div className="text-[10px] text-stone-400">
                              (במקור: {currentNut?.sugar.toFixed(1)}ג)
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-stone-500 font-bold">נתרן (100ג)</div>
                            <div className="font-black text-stone-900">{Math.round(foodNut.sodium)}מ"ג</div>
                            <div className="text-[10px] text-stone-400">
                              (במקור: {currentNut ? Math.round(currentNut.sodium) : 0}מ"ג)
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-stone-500 font-bold">שומן רווי (100ג)</div>
                            <div className="font-black text-stone-900">{foodNut.saturatedFat.toFixed(1)}ג</div>
                            <div className="text-[10px] text-stone-400">
                              (במקור: {currentNut?.saturatedFat.toFixed(1)}ג)
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-stone-500 font-bold">קלוריות (100ג)</div>
                            <div className="font-black text-stone-900">{Math.round(foodNut.energy)}</div>
                            <div className="text-[10px] text-stone-400">
                              (במקור: {currentNut ? Math.round(currentNut.energy) : 0})
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-stone-100 px-5 py-3 border-t border-stone-200 flex items-center justify-between text-xs shrink-0">
          <div className="flex items-center gap-1.5 text-stone-500 font-medium">
            <Info className="w-3.5 h-3.5 text-emerald-600" />
            החלפת הרכיב תעדכן אוטומטית את חישובי המתכון, האלרגנים והמדבקות האדומות.
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-stone-200 hover:bg-stone-300 text-stone-800 font-bold rounded-xl transition-colors"
          >
            סגור
          </button>
        </div>
      </motion.div>
    </div>
  );
};
