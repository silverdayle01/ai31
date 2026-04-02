import React, { useState, useEffect, useMemo } from 'react';
import { 
  X, 
  Plus, 
  Search, 
  Trash2, 
  Save, 
  Calculator, 
  ChevronDown, 
  ChevronUp,
  Info,
  ChefHat,
  Loader2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Food, Recipe, RecipeIngredient } from '../types';
import { ALL_NUTRIENTS, MANDATORY_NUTRIENTS } from '../constants/nutrients';

interface RecipeBuilderProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (recipe: Recipe) => Promise<void>;
  foods: Food[];
  initialRecipe?: Recipe | null;
  userId: string;
  onAddNewIngredient: () => void;
}

export const RecipeBuilder: React.FC<RecipeBuilderProps> = ({
  isOpen,
  onClose,
  onSave,
  foods,
  initialRecipe,
  userId,
  onAddNewIngredient
}) => {
  const [name, setName] = useState('');
  const [totalWeight, setTotalWeight] = useState<number>(0);
  const [selectedIngredients, setSelectedIngredients] = useState<RecipeIngredient[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [showNutrientsSummary, setShowNutrientsSummary] = useState(false);
  const [servingSize, setServingSize] = useState<number>(100);
  const [expandedIngredientIndices, setExpandedIngredientIndices] = useState<number[]>([]);

  useEffect(() => {
    if (initialRecipe) {
      setName(initialRecipe.name);
      setTotalWeight(initialRecipe.totalWeight);
      setSelectedIngredients(initialRecipe.ingredients);
      setExpandedIngredientIndices([]);
    } else {
      setName('');
      setTotalWeight(0);
      setSelectedIngredients([]);
      setExpandedIngredientIndices([]);
    }
  }, [initialRecipe, isOpen]);

  const filteredFoods = useMemo(() => {
    if (!searchTerm.trim()) return [];
    const term = searchTerm.toLowerCase();
    return foods.filter(f => 
      f.nameHe?.toLowerCase().includes(term) || 
      f.nameEn?.toLowerCase().includes(term) ||
      f.aliases?.he?.some(a => a.toLowerCase().includes(term))
    ).slice(0, 10);
  }, [foods, searchTerm]);

  const toggleIngredientExpansion = (idx: number) => {
    setExpandedIngredientIndices(prev => 
      prev.includes(idx) ? prev.filter(i => i !== idx) : [...prev, idx]
    );
  };

  const addIngredient = (food: Food) => {
    const newIng: RecipeIngredient = {
      foodId: food.id,
      nameHe: food.nameHe || food.nameEn,
      weight: 100,
      nutrients: food.nutrients || []
    };
    setSelectedIngredients([...selectedIngredients, newIng]);
    setSearchTerm('');
  };

  const removeIngredient = (index: number) => {
    setSelectedIngredients(selectedIngredients.filter((_, i) => i !== index));
  };

  const updateIngredientWeight = (index: number, weight: number) => {
    const newIngs = [...selectedIngredients];
    newIngs[index].weight = weight;
    setSelectedIngredients(newIngs);
  };

  const nutrientsSummary = useMemo(() => {
    const summary: Record<string, number> = {};
    selectedIngredients.forEach(ing => {
      ing.nutrients.forEach(n => {
        summary[n.code] = (summary[n.code] || 0) + (n.value * ing.weight / 100);
      });
    });
    return summary;
  }, [selectedIngredients]);

  const handleSave = async () => {
    if (!name.trim() || totalWeight <= 0 || selectedIngredients.length === 0) {
      alert('אנא מלא את כל השדות הנדרשים והוסף לפחות רכיב אחד.');
      return;
    }

    setIsSaving(true);
    try {
      const recipe: Recipe = {
        name,
        totalWeight,
        ingredients: selectedIngredients,
        nutrientsSummary,
        userId,
        updatedAt: new Date()
      };
      if (initialRecipe?.id) {
        recipe.id = initialRecipe.id;
      } else {
        recipe.createdAt = new Date();
      }
      await onSave(recipe);
      onClose();
    } catch (error) {
      console.error('Failed to save recipe:', error);
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto" dir="rtl">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white w-full max-w-4xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="px-8 py-6 bg-emerald-600 text-white flex justify-between items-center shrink-0">
          <div className="flex items-center gap-3">
            <ChefHat className="w-8 h-8" />
            <h2 className="text-2xl font-bold">{initialRecipe ? 'עריכת מתכון' : 'בניית מתכון חדש'}</h2>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/20 rounded-full transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-stone-700 mb-2">שם המתכון</label>
                <input 
                  type="text" 
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-right"
                  placeholder="למשל: עוגת שוקולד ביתית"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-stone-700 mb-2">משקל כולל סופי (גרם)</label>
                <input 
                  type="number" 
                  value={totalWeight || ''}
                  onChange={(e) => setTotalWeight(Number(e.target.value))}
                  className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-right"
                  placeholder="0"
                />
                <p className="text-xs text-stone-400 mt-1">המשקל הסופי של המתכון לאחר הכנה (עשוי להיות שונה מסכום הרכיבים)</p>
              </div>
            </div>

            <div className="space-y-4">
              <label className="block text-sm font-bold text-stone-700 mb-2">הוספת רכיבים</label>
              <div className="relative">
                <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-stone-400" />
                <input 
                  type="text" 
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pr-12 pl-4 py-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-right"
                  placeholder="חפש רכיב במאגר..."
                />
                
                <AnimatePresence>
                  {searchTerm && (
                    <motion.div 
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="absolute top-full left-0 right-0 mt-2 bg-white border border-stone-200 rounded-xl shadow-xl z-10 max-h-60 overflow-y-auto"
                    >
                      {filteredFoods.length > 0 ? (
                        filteredFoods.map(food => {
                          const isHebrew = /[\u0590-\u05FF]/.test(searchTerm);
                          return (
                            <button
                              key={food.id}
                              onClick={() => addIngredient(food)}
                              className="w-full px-4 py-3 text-right hover:bg-emerald-50 transition-colors border-b border-stone-100 last:border-0"
                            >
                              <div className="flex flex-col gap-0.5">
                                <p className="font-bold text-stone-900">
                                  {isHebrew ? (food.nameHe || food.nameEn) : (food.nameEn || food.nameHe)}
                                </p>
                                {isHebrew && food.aliases?.he && Array.isArray(food.aliases.he) && food.aliases.he.length > 0 && (
                                  <div className="flex flex-wrap gap-1 mt-1">
                                    {food.aliases.he.map((alias, i) => (
                                      <span key={i} className="px-1.5 py-0.5 bg-emerald-50 text-emerald-700 text-[10px] font-bold rounded border border-emerald-100">
                                        {alias}
                                      </span>
                                    ))}
                                  </div>
                                )}
                                <p className="text-[10px] text-stone-400 font-medium">{food.category}</p>
                              </div>
                            </button>
                          );
                        })
                      ) : (
                        <div className="p-4 text-center">
                          <p className="text-stone-500 mb-2">לא נמצאו רכיבים</p>
                          <button 
                            onClick={onAddNewIngredient}
                            className="text-emerald-600 font-bold hover:underline flex items-center gap-2 mx-auto"
                          >
                            <Plus className="w-4 h-4" />
                            הוסף רכיב חדש למאגר
                          </button>
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>

          {/* Ingredients List */}
          <div className="space-y-4 mb-8">
            <h3 className="text-lg font-bold text-stone-900 flex items-center gap-2">
              <Plus className="w-5 h-5 text-emerald-600" />
              רכיבים שנבחרו ({selectedIngredients.length})
            </h3>
            
            {selectedIngredients.length === 0 ? (
              <div className="p-8 border-2 border-dashed border-stone-200 rounded-2xl text-center text-stone-400">
                טרם נבחרו רכיבים למתכון
              </div>
            ) : (
              <div className="space-y-3">
                {selectedIngredients.map((ing, idx) => (
                  <div key={idx} className="flex items-center gap-4 p-4 bg-stone-50 rounded-2xl border border-stone-200 group">
                    <div className="flex-1">
                      <div 
                        className="cursor-pointer hover:text-emerald-600 transition-colors"
                        onClick={() => toggleIngredientExpansion(idx)}
                      >
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-stone-900">{ing.nameHe}</p>
                          <Info className="w-3 h-3 text-stone-400" />
                        </div>
                        <div className="text-[10px] text-stone-400">
                          {ing.nutrients.find(n => n.code === 'energy_kcal')?.value.toFixed(0)} קק"ל ל-100 גרם
                        </div>
                      </div>
                      
                      <AnimatePresence>
                        {expandedIngredientIndices.includes(idx) && (
                          <motion.div 
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="overflow-hidden mt-2"
                          >
                            <div className="grid grid-cols-2 gap-2 p-3 bg-white rounded-xl border border-stone-100">
                              {MANDATORY_NUTRIENTS.map(n => {
                                const val = ing.nutrients.find(nut => nut.code === n.id)?.value;
                                if (val === undefined) return null;
                                return (
                                  <div key={n.id} className="flex justify-between text-[10px]">
                                    <span className="text-stone-500">{n.labelHe}:</span>
                                    <span className="font-bold text-stone-700">{(val * ing.weight / 100).toFixed(1)} {n.unitHe}</span>
                                  </div>
                                );
                              })}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                    <div className="flex items-center gap-2">
                      <input 
                        type="number" 
                        value={ing.weight}
                        onChange={(e) => updateIngredientWeight(idx, Number(e.target.value))}
                        className="w-24 px-3 py-2 bg-white border border-stone-200 rounded-lg text-center font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                      <span className="text-stone-500 text-sm">גרם</span>
                    </div>
                    <button 
                      onClick={() => removeIngredient(idx)}
                      className="p-2 text-stone-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Nutrients Summary */}
          {selectedIngredients.length > 0 && (
            <div className="bg-emerald-50 rounded-3xl p-6 border border-emerald-100">
              <button 
                onClick={() => setShowNutrientsSummary(!showNutrientsSummary)}
                className="w-full flex justify-between items-center text-emerald-900 font-bold"
              >
                <div className="flex items-center gap-2">
                  <Calculator className="w-6 h-6" />
                  <span>סיכום ערכים תזונתיים למתכון</span>
                </div>
                {showNutrientsSummary ? <ChevronUp /> : <ChevronDown />}
              </button>

              <AnimatePresence>
                {showNutrientsSummary && (
                  <motion.div 
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6">
                      {ALL_NUTRIENTS.filter(n => nutrientsSummary[n.id]).map(nutrient => (
                        <div key={nutrient.id} className="bg-white p-3 rounded-xl shadow-sm border border-emerald-100">
                          <p className="text-[10px] text-stone-400 uppercase font-bold">{nutrient.labelHe}</p>
                          <p className="text-lg font-black text-emerald-700">
                            {nutrientsSummary[nutrient.id].toFixed(1)}
                            <span className="text-[10px] mr-1">{nutrient.unitHe}</span>
                          </p>
                        </div>
                      ))}
                    </div>
                    
                    {totalWeight > 0 && (
                      <div className="mt-6 space-y-6">
                        <div className="p-4 bg-white/50 rounded-xl border border-emerald-100">
                          <p className="text-sm font-bold text-emerald-900 mb-2">ערכים ל-100 גרם מתכון מוכן:</p>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                            {ALL_NUTRIENTS.filter(n => nutrientsSummary[n.id]).map(nutrient => (
                              <div key={nutrient.id}>
                                <p className="text-[10px] text-stone-500">{nutrient.labelHe}</p>
                                <p className="font-bold text-stone-900">
                                  {(nutrientsSummary[nutrient.id] * 100 / totalWeight).toFixed(1)}
                                  <span className="text-[10px] mr-1">{nutrient.unitHe}</span>
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="p-4 bg-emerald-600/10 rounded-xl border border-emerald-200">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                            <p className="text-sm font-bold text-emerald-900">חישוב לפי מנה אישית:</p>
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-emerald-800">גודל מנה:</span>
                              <input 
                                type="number" 
                                value={servingSize || ''}
                                onChange={(e) => setServingSize(Number(e.target.value))}
                                className="w-20 px-2 py-1 bg-white border border-emerald-200 rounded-lg text-center font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                                placeholder="0"
                              />
                              <span className="text-xs text-emerald-800">גרם</span>
                            </div>
                          </div>
                          
                          {servingSize > 0 && (
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                              {ALL_NUTRIENTS.filter(n => nutrientsSummary[n.id]).map(nutrient => (
                                <div key={nutrient.id} className="bg-white/80 p-2 rounded-lg border border-emerald-100">
                                  <p className="text-[10px] text-stone-500">{nutrient.labelHe}</p>
                                  <p className="font-bold text-emerald-700">
                                    {(nutrientsSummary[nutrient.id] * servingSize / totalWeight).toFixed(1)}
                                    <span className="text-[10px] mr-1">{nutrient.unitHe}</span>
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-8 py-6 bg-stone-50 border-t border-stone-200 flex justify-end gap-4 shrink-0">
          <button 
            onClick={onClose}
            className="px-6 py-3 text-stone-600 font-bold hover:bg-stone-100 rounded-2xl transition-all"
          >
            ביטול
          </button>
          <button 
            onClick={handleSave}
            disabled={isSaving}
            className="px-10 py-3 bg-emerald-600 text-white font-bold rounded-2xl hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200 flex items-center gap-2 disabled:opacity-50"
          >
            {isSaving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
            {initialRecipe ? 'עדכן מתכון' : 'שמור מתכון'}
          </button>
        </div>
      </motion.div>
    </div>
  );
};
