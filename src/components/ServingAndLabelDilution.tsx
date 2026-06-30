import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Calculator, Plus, X, LayoutGrid, Lock, Eye, Info, CheckCircle2, Scale 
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
  calorieCalculationMethod: 'standard' | 'formulated';
  setCalorieCalculationMethod: (val: 'standard' | 'formulated') => void;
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
  calculateSummaryCustomCaloriesPost
}) => {
  const [newServingDesc, setNewServingDesc] = useState('');
  const [newServingWeight, setNewServingWeight] = useState<number | undefined>(undefined);
  const [newServingNum, setNewServingNum] = useState<number | undefined>(undefined);
  const [newServingUnit, setNewServingUnit] = useState<'g' | 'ml'>('g');
  const [newServingIsScenario, setNewServingIsScenario] = useState<boolean>(false);

  return (
    <div className="mt-8 bg-white p-6 rounded-3xl border border-stone-200 space-y-6">
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 bg-emerald-600 rounded-2xl flex items-center justify-center text-white shadow-lg">
          <Scale className="w-6 h-6" />
        </div>
        <div>
          <h4 className="text-lg font-black text-stone-900 tracking-tight text-right">חישוב לפי מנה ודילול תווית</h4>
          <p className="text-[10px] text-stone-400 font-bold uppercase tracking-widest text-right">בחירת גודל מנה וסימון ערכים לתווית</p>
        </div>
        <div className="mr-auto flex items-center gap-3 bg-stone-100 px-4 py-2 rounded-xl border border-stone-200">
          <span className="text-[10px] font-black text-stone-500 uppercase tracking-widest">הפעל חישוב מנה ודילול?</span>
          <button 
            onClick={() => setShowServingOnLabel(!showServingOnLabel)}
            className={`w-10 h-6 rounded-full transition-all relative ${showServingOnLabel ? 'bg-emerald-600' : 'bg-stone-200'}`}
          >
            <div className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow-sm transition-all ${showServingOnLabel ? 'right-5' : 'right-1'}`} />
          </button>
        </div>
      </div>

      <AnimatePresence>
        {showServingOnLabel && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden space-y-6"
          >
            <div className="p-6 bg-emerald-50/50 rounded-2xl border border-emerald-100 space-y-6 text-right">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                <div className="md:col-span-3 space-y-2">
                  <label className="text-[10px] font-black text-stone-500 block px-1 text-right">תיאור מנה (יחידה, כוס וכו')</label>
                  <input 
                    type="text" 
                    value={newServingDesc}
                    onChange={(e) => setNewServingDesc(e.target.value)}
                    placeholder="תיאור המנה..."
                    className="w-full bg-white border border-emerald-100 rounded-xl px-4 py-2.5 text-sm font-bold text-stone-900 outline-none focus:ring-2 focus:ring-emerald-500 transition-all placeholder:text-stone-300 text-right"
                  />
                </div>

                <div className="md:col-span-3 space-y-2">
                  <label className="text-[10px] font-black text-stone-500 block px-1 text-right">משקל מנה (גרם/מ"ל)</label>
                  <div className="relative">
                    <input 
                      type="number" 
                      value={newServingWeight || ''}
                      onChange={(e) => setNewServingWeight(e.target.value ? Number(e.target.value) : undefined)}
                      placeholder="0"
                      className="w-full bg-white border border-emerald-100 rounded-xl px-4 py-2.5 text-sm font-bold text-stone-900 outline-none focus:ring-2 focus:ring-emerald-500 transition-all text-right pl-20 [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [appearance:textfield]"
                    />
                    <div className="absolute left-1.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5 bg-stone-100 p-0.5 rounded-lg border border-stone-200">
                      <button
                        type="button"
                        onClick={() => setNewServingUnit('g')}
                        className={`px-1.5 py-0.5 rounded text-[8.5px] font-black transition-all ${newServingUnit === 'g' ? 'bg-emerald-600 text-white shadow-sm' : 'text-stone-500 hover:text-stone-800'}`}
                      >
                        גרם
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewServingUnit('ml')}
                        className={`px-1.5 py-0.5 rounded text-[8.5px] font-black transition-all ${newServingUnit === 'ml' ? 'bg-emerald-600 text-white shadow-sm' : 'text-stone-500 hover:text-stone-800'}`}
                      >
                        מ"ל
                      </button>
                    </div>
                  </div>
                </div>

                <div className={`${hasServingScenarioIngredients ? 'md:col-span-2' : 'md:col-span-3'} space-y-2`}>
                  <label className="text-[10px] font-black text-stone-500 block px-1 text-right">מספר מנות (אופציונלי)</label>
                  <input 
                    type="number" 
                    value={newServingNum || ''}
                    onChange={(e) => setNewServingNum(e.target.value ? Number(e.target.value) : undefined)}
                    placeholder="1"
                    className="w-full bg-white border border-emerald-100 rounded-xl px-4 py-2.5 text-sm font-bold text-stone-900 outline-none focus:ring-2 focus:ring-emerald-500 transition-all text-right [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [appearance:textfield]"
                  />
                </div>

                {hasServingScenarioIngredients && (
                  <div className="md:col-span-2 space-y-1 flex flex-col items-center justify-end pb-1 bg-emerald-50 p-1.5 rounded-xl border border-emerald-100">
                    <label className="text-[9px] font-black text-emerald-800 uppercase tracking-widest block text-center leading-tight cursor-pointer" htmlFor="new-serving-scenario-chk">שיוך לתרחיש מנה?</label>
                    <input 
                      id="new-serving-scenario-chk"
                      type="checkbox" 
                      checked={newServingIsScenario}
                      onChange={(e) => setNewServingIsScenario(e.target.checked)}
                      className="w-4 h-4 text-emerald-600 focus:ring-emerald-500 border-emerald-300 rounded cursor-pointer"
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
                          numServings: newServingNum,
                          isServingScenario: hasServingScenarioIngredients ? newServingIsScenario : false,
                          unit: newServingUnit
                        };
                        setServingSizes([...servingSizes, newServing]);
                        setNewServingDesc('');
                        setNewServingWeight(undefined);
                        setNewServingNum(undefined);
                      }
                    }}
                    disabled={!newServingWeight || newServingWeight <= 0}
                    className="w-full h-[42px] flex items-center justify-center gap-2 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 disabled:opacity-30 transition-all shadow-md active:scale-95 text-xs font-black uppercase tracking-widest text-center"
                  >
                    <Plus className="w-4 h-4" />
                    הוסף מנה
                  </button>
                </div>
              </div>

              {/* Serving sizes management list */}
              <div className="flex flex-wrap gap-3">
                <button 
                  key="column-100g" 
                  onClick={() => setCurrentServingInput(100)}
                  className={`flex items-center gap-3 px-4 py-2 rounded-2xl text-xs font-bold border transition-all shadow-sm ${currentServingInput === 100 ? 'bg-emerald-600 text-white border-emerald-700 ring-4 ring-emerald-500/10' : 'bg-white text-emerald-800 border-emerald-200 hover:border-emerald-400'}`}
                >
                  <LayoutGrid className={`w-4 h-4 ${currentServingInput === 100 ? 'text-emerald-200' : 'text-emerald-400'}`} />
                  <div className="flex flex-col text-right">
                    <span>100 {isLiquid ? 'מ"ל' : 'גרם'}</span>
                    <span className={`text-[9px] uppercase font-black tracking-tighter ${currentServingInput === 100 ? 'text-emerald-100' : 'text-stone-400'}`}>ערכים ל-100 {isLiquid ? 'מ"ל' : "ג'"}</span>
                  </div>
                  {!hasServingScenarioIngredients ? (
                    <div className={`w-6 h-6 flex items-center justify-center ${currentServingInput === 100 ? 'opacity-40' : 'opacity-20'}`} title="עמודת 100 גרם היא חובה">
                      <Lock className="w-3 h-3" />
                    </div>
                  ) : (
                    <div className="w-6 h-6 flex items-center justify-center text-emerald-500 font-bold text-[10px]" title="בתרחיש מנה, המנה אינה נעולה">
                      🔓
                    </div>
                  )}
                </button>

                {servingSizes
                  .filter(serving => hasServingScenarioIngredients || !serving.isServingScenario)
                  .map((serving) => {
                    const sUnit = serving.unit || (isLiquid ? 'ml' : 'g');
                    return (
                      <div 
                        key={serving.id} 
                        className={`flex items-center gap-3 px-4 py-2 rounded-2xl text-xs font-bold border shadow-sm animate-in fade-in slide-in-from-bottom-1 transition-all ${currentServingInput === serving.weight ? 'bg-emerald-200 text-emerald-950 border-emerald-400 ring-4 ring-emerald-500/10' : 'bg-emerald-50/50 text-emerald-900 border-emerald-200 hover:border-emerald-300'}`}
                      >
                        <button 
                          onClick={() => setCurrentServingInput(serving.weight)}
                          className="flex items-center gap-3 text-right"
                        >
                          <Calculator className="w-4 h-4 text-emerald-600" />
                          <div className="flex flex-col text-right">
                            <div className="flex items-center gap-1.5 flex-row-reverse">
                              <span>{serving.description} ({serving.weight} {sUnit === 'ml' ? 'מ"ל' : "ג'"})</span>
                              {serving.isServingScenario && (
                                <span className="text-[8px] bg-amber-100 text-amber-800 font-black px-1.5 py-0.5 rounded-full scale-90 whitespace-nowrap">תרחיש מנה</span>
                              )}
                            </div>
                            {serving.numServings && <span className="text-[9px] text-emerald-600 uppercase font-black tracking-tighter">{serving.numServings} מנות</span>}
                          </div>
                        </button>
                        
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const nextUnit = sUnit === 'ml' ? 'g' : 'ml';
                            setServingSizes(servingSizes.map(s => s.id === serving.id ? { ...s, unit: nextUnit } : s));
                          }}
                          className="text-[8.5px] bg-stone-200 hover:bg-emerald-200 hover:text-emerald-900 text-stone-700 px-1.5 py-0.5 rounded-md border border-stone-300 pointer-events-auto transition-all shrink-0 font-bold"
                          title="שנה יחידת חישוב (גרם / מ״ל)"
                        >
                          {sUnit === 'ml' ? 'מ"ל' : 'גרם'}
                        </button>

                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            setServingSizes(servingSizes.filter(s => s.id !== serving.id));
                            if (currentServingInput === serving.weight) setCurrentServingInput(100);
                          }}
                          className="w-6 h-6 flex items-center justify-center rounded-full transition-all hover:bg-white/50 text-stone-400 hover:text-red-500"
                          title="הסר מהתווית"
                        >
                          <X className="w-4 h-4 animate-out duration-100" />
                        </button>
                      </div>
                    );
                  })}
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 mt-4 animate-in fade-in duration-300">
              {dashboardNutrients.map(nutrient => {
                if (nutrient.id === 'energy_kcal') {
                  const activeServingUnit = (() => {
                    if (currentServingInput === 100) return isLiquid ? 'ml' : 'g';
                    const match = servingSizes.find(s => s.weight === currentServingInput && (hasServingScenarioIngredients || !s.isServingScenario));
                    if (match) return match.unit || (isLiquid ? 'ml' : 'g');
                    return isLiquid ? 'ml' : 'g';
                  })();
                  const densityFactor = activeServingUnit === 'ml' ? (recipeDensity || 1) : 1;
                  const standardInServing = energyValues.standard * densityFactor * currentServingInput / 100;
                  const formulatedInServing = energyValues.formulated * densityFactor * currentServingInput / 100;
                  const standardAmount = standardInServing * 100 / currentServingInput;
                  const formulatedAmount = formulatedInServing * 100 / currentServingInput;
                  
                  const standardAmountPost = (postDilutionSummary['energy_kcal'] || 0) * densityFactor;
                  const formulatedAmountPost = calculateSummaryCustomCaloriesPost() * densityFactor;
                  const standardInServingPost = standardAmountPost * currentServingInput / postDilutionNetWeight;
                  const formulatedInServingPost = formulatedAmountPost * currentServingInput / postDilutionNetWeight;

                  const labelName = LABEL_TO_CODE[nutrient.id];
                  const labelReq = labelName ? NUTRITION_LABELING_REQUIREMENTS.find(r => r.item_he === labelName) : null;
                  const isMandatory = labelReq ? isNutrientMandatory(labelReq) : false;
                  const isSelected = labelName ? manuallySelectedNutrients.has(labelName) : false;

                  const selectedCustomServing = servingSizes.find(s => s.weight === currentServingInput);
                  const isScenarioActive = selectedCustomServing ? selectedCustomServing.isServingScenario : false;

                  return (
                    <div key={`summary-energy`} className={`bg-white/80 p-4 rounded-3xl border transition-all text-right col-span-2 md:col-span-4 ${isSelected ? 'border-emerald-300 shadow-sm' : 'border-emerald-100'}`}>
                      <div className="flex justify-between items-start mb-3 gap-2 border-b border-stone-100 pb-2">
                        <div className="flex flex-col items-start overflow-hidden pt-0.5">
                          <p className="text-xs font-black text-stone-800 uppercase tracking-tight">{nutrient.labelHe}</p>
                          <span className="text-[10px] text-stone-400 font-bold uppercase">בחר מקור לחישוב בתווית:</span>
                        </div>
                        {labelName && (
                          <div className="flex items-center gap-1.5 inline-flex">
                            <div className="relative group/tooltip inline-block z-10 font-bold">
                              <div className="p-0.5 rounded text-stone-400 hover:text-emerald-600 transition-colors cursor-help">
                                <Info className="w-3.5 h-3.5" />
                              </div>
                              <div className="absolute right-0 bottom-full mb-1.5 hidden group-hover/tooltip:block bg-stone-900 text-white text-[10px] p-2.5 rounded-lg w-56 leading-normal z-[200] shadow-xl text-right pointer-events-none border border-stone-800 font-medium">
                                אנרגיה (קלוריות) היא רכיב חובה בסימון תזונתי על פי תקן ישראלי 1145.
                                <div className="absolute top-full right-2 border-4 border-transparent border-t-stone-900" />
                              </div>
                            </div>
                            <div
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleLabelNutrient(labelName);
                              }}
                              className={`text-[9px] px-2.5 py-1 rounded-full font-black uppercase shrink-0 cursor-pointer transition-all ${
                                isMandatory 
                                  ? 'bg-emerald-100 text-emerald-700 pointer-events-none' 
                                  : isSelected 
                                    ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-200' 
                                    : 'bg-stone-100 text-stone-400 hover:bg-stone-200'
                              }`}
                            >
                              {isMandatory ? 'חובה' : isSelected ? 'בתווית' : '+ תווית'}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-4">
                        {isScenarioActive && hasServingScenarioIngredients ? (
                          <div className="bg-amber-50/20 p-3 rounded-2xl border border-amber-200 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-black text-amber-800 uppercase">תרחיש מנה + בישול (אנרגיה במנה)</span>
                              <span className="text-[10px] font-black text-amber-600">{currentServingInput} {isLiquid ? 'מ"ל' : "ג'"}</span>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <button 
                                onClick={() => setCalorieCalculationMethod('standard')}
                                className={`p-2 rounded-xl border transition-all text-right group relative overflow-hidden ${calorieCalculationMethod === 'standard' ? 'bg-amber-550/10 border-amber-300 ring-2 ring-amber-500/5' : 'bg-white border-stone-100 hover:border-amber-100'}`}
                              >
                                <p className={`text-[8px] font-black uppercase leading-none mb-1 ${calorieCalculationMethod === 'standard' ? 'text-amber-550' : 'text-stone-400'}`}>לפי רכיבים</p>
                                <div className="flex flex-col items-start">
                                  <span className={`text-base font-black leading-none ${calorieCalculationMethod === 'standard' ? 'text-stone-900' : 'text-stone-700'}`}>
                                    {formatNutrientValue(getServingScenarioStandardEnergy100g() * densityFactor * currentServingInput / 100)}
                                  </span>
                                  <span className="text-[8px] text-stone-400 font-bold mt-1">קלוריות</span>
                                </div>
                                {calorieCalculationMethod === 'standard' && (
                                  <div className="absolute top-0 left-0">
                                    <div className="bg-amber-600 text-white p-0.5 rounded-br-lg shadow-sm">
                                      <CheckCircle2 className="w-2.5 h-2.5" />
                                    </div>
                                  </div>
                                )}
                              </button>

                              <button 
                                onClick={() => setCalorieCalculationMethod('formulated')}
                                className={`p-2 rounded-xl border transition-all text-right group relative overflow-hidden ${calorieCalculationMethod === 'formulated' ? 'bg-amber-555/10 border-amber-300 ring-2 ring-amber-500/5' : 'bg-white border-stone-100 hover:border-amber-100'}`}
                              >
                                <p className={`text-[8px] font-black uppercase leading-none mb-1 ${calorieCalculationMethod === 'formulated' ? 'text-amber-550' : 'text-stone-400'}`}>לפי חישוב Atwater</p>
                                <div className="flex flex-col items-start">
                                  <span className={`text-base font-black leading-none ${calorieCalculationMethod === 'formulated' ? 'text-stone-900' : 'text-stone-700'}`}>
                                    {formatNutrientValue(getServingScenarioFormulatedEnergy100g() * densityFactor * currentServingInput / 100)}
                                  </span>
                                  <span className="text-[8px] text-stone-400 font-bold mt-1">קלוריות</span>
                                </div>
                                {calorieCalculationMethod === 'formulated' && (
                                  <div className="absolute top-0 left-0">
                                    <div className="bg-amber-600 text-white p-0.5 rounded-br-lg shadow-sm">
                                      <CheckCircle2 className="w-2.5 h-2.5" />
                                    </div>
                                  </div>
                                )}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="bg-stone-50/50 p-3 rounded-2xl border border-stone-100 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-black text-stone-500 uppercase">מתכון בסיס (אנרגיה במנה)</span>
                              <span className="text-[10px] font-black text-emerald-600">{currentServingInput} {isLiquid ? 'מ"ל' : "ג'"}</span>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <button 
                                onClick={() => setCalorieCalculationMethod('standard')}
                                className={`p-2 rounded-xl border transition-all text-right group relative overflow-hidden ${calorieCalculationMethod === 'standard' ? 'bg-emerald-50 border-emerald-200 ring-2 ring-emerald-500/5' : 'bg-white border-stone-100 hover:border-emerald-100'}`}
                              >
                                <p className={`text-[8px] font-black uppercase leading-none mb-1 ${calorieCalculationMethod === 'standard' ? 'text-emerald-500' : 'text-stone-400'}`}>לפי רכיבים</p>
                                <div className="flex flex-col items-start">
                                  <span className={`text-base font-black leading-none ${calorieCalculationMethod === 'standard' ? 'text-emerald-950' : 'text-stone-700'}`}>
                                    {formatNutrientValue(standardInServing)}
                                  </span>
                                  <span className="text-[8px] text-stone-400 font-bold mt-1">קלוריות</span>
                                </div>
                                {calorieCalculationMethod === 'standard' && (
                                  <div className="absolute top-0 left-0">
                                    <div className="bg-emerald-500 text-white p-0.5 rounded-br-lg shadow-sm">
                                      <CheckCircle2 className="w-2.5 h-2.5" />
                                    </div>
                                  </div>
                                )}
                              </button>

                              <button 
                                onClick={() => setCalorieCalculationMethod('formulated')}
                                className={`p-2 rounded-xl border transition-all text-right group relative overflow-hidden ${calorieCalculationMethod === 'formulated' ? 'bg-emerald-50 border-emerald-200 ring-2 ring-emerald-500/5' : 'bg-white border-stone-100 hover:border-emerald-100'}`}
                              >
                                <p className={`text-[8px] font-black uppercase leading-none mb-1 ${calorieCalculationMethod === 'formulated' ? 'text-emerald-500' : 'text-stone-400'}`}>לפי חישוב Atwater</p>
                                <div className="flex flex-col items-start">
                                  <span className={`text-base font-black leading-none ${calorieCalculationMethod === 'formulated' ? 'text-emerald-950' : 'text-stone-700'}`}>
                                    {formatNutrientValue(formulatedInServing)}
                                  </span>
                                  <span className="text-[8px] text-stone-400 font-bold mt-1">קלוריות</span>
                                </div>
                                {calorieCalculationMethod === 'formulated' && (
                                  <div className="absolute top-0 left-0">
                                    <div className="bg-emerald-500 text-white p-0.5 rounded-br-lg shadow-sm">
                                      <CheckCircle2 className="w-2.5 h-2.5" />
                                    </div>
                                  </div>
                                )}
                              </button>
                            </div>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => setShowCalculationDetails({ 
                            nutrientId: 'energy_kcal', 
                            label: nutrient.labelHe, 
                            unit: nutrient.unitHe,
                            targetWeight: currentServingInput,
                            type: isScenarioActive ? 'serving' : 'base'
                          })}
                          className="w-full py-2 flex items-center justify-center gap-1.5 bg-emerald-500/10 hover:bg-emerald-600 hover:text-white text-emerald-800 transition-all text-[11px] font-black rounded-xl cursor-pointer select-none border border-emerald-500/20 shadow-sm mt-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>פירוט חישוב אנרגיה</span>
                        </button>
                      </div>
                    </div>
                  );
                }

                const activeServingUnit = (() => {
                  if (currentServingInput === 100) return isLiquid ? 'ml' : 'g';
                  const match = servingSizes.find(s => s.weight === currentServingInput && (hasServingScenarioIngredients || !s.isServingScenario));
                  if (match) return match.unit || (isLiquid ? 'ml' : 'g');
                  return isLiquid ? 'ml' : 'g';
                })();
                const densityFactor = activeServingUnit === 'ml' ? (recipeDensity || 1) : 1;
                const valInServing = (effectiveNutrients100g[nutrient.id] || 0) * densityFactor * currentServingInput / 100;
                          
                const labelName = LABEL_TO_CODE[nutrient.id];
                const labelReq = labelName ? NUTRITION_LABELING_REQUIREMENTS.find(r => r.item_he === labelName) : null;
                const isMandatory = labelReq ? isNutrientMandatory(labelReq) : false;
                const isSelected = labelName ? manuallySelectedNutrients.has(labelName) : false;

                const selectedCustomServing = servingSizes.find(s => s.weight === currentServingInput);
                const isScenarioActive = selectedCustomServing ? selectedCustomServing.isServingScenario : false;

                if (hasServingScenarioIngredients) {
                  const valInServingScenario = getServingScenarioValuePer100g(nutrient.id) * densityFactor * currentServingInput / 100;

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
                            <span className="text-[8px] bg-amber-100 text-amber-805 font-black px-1.5 py-0.5 rounded-full mt-0.5">תרחיש מנה + בישול</span>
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

                        <div className="flex flex-col items-start mt-1">
                          <span className="text-xl font-black text-amber-950 leading-none">
                            {formatNutrientValue(valInServingScenario)}
                          </span>
                          <span className="text-[10px] font-bold text-stone-400 mt-1.5">{nutrient.unitHe} למנה</span>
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
                            <span className="text-[8px] bg-stone-100 text-stone-600 font-semibold px-1.5 py-0.5 rounded mt-0.5">מתכון בסיס</span>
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

                        <div className="flex flex-col items-start mt-1">
                          <span className="text-xl font-black text-emerald-950 leading-none">
                            {formatNutrientValue(valInServing)}
                          </span>
                          <span className="text-[10px] font-bold text-stone-400 mt-1.5">{nutrient.unitHe} למנה</span>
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
                        <span className="text-[8px] text-stone-300 font-black uppercase opacity-0 group-hover:opacity-100 transition-opacity">לחץ לפירוט</span>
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
                    <div className="mt-1 flex flex-col items-start">
                      <span className="text-sm font-black text-emerald-900 leading-none">
                        {formatNutrientValue(valInServing)}
                      </span>
                      <span className="text-[9px] text-emerald-600/60 font-bold mt-1 leading-none">
                        {nutrient.unitHe}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
