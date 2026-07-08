import React, { useState, useMemo } from 'react';
import { Plus, Trash2, Search, X } from 'lucide-react';
import { RecipeIngredient, Food, Recipe } from '../types';

export const QuickLabel: React.FC<{ allFoods: Food[], onAddNewIngredient: (name?: string) => void, onSave: (recipe: Recipe) => Promise<string | undefined> }> = ({ allFoods, onAddNewIngredient, onSave }) => {
  const [step, setStep] = useState(1);
  const [showFoodSearch, setShowFoodSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [recipeData, setRecipeData] = useState({
    name: '',
    totalWeight: 0,
    isLiquid: false
  });
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>([]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    setRecipeData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : (type === 'number' ? parseFloat(value) || 0 : value)
    }));
  };

  const addIngredient = (food: Food) => {
    setIngredients(prev => [...prev, { foodId: food.id, nameHe: food.nameHe, percentage: 0, weight: 0 } as any]);
    setShowFoodSearch(false);
    setSearchQuery('');
  };

  const removeIngredient = async (ingToRemove: RecipeIngredient) => {
    setIngredients(prev => prev.filter(ing => ing !== ingToRemove));
  };

  const sortedIngredients = useMemo(() => {
    return [...ingredients].sort((a, b) => (b.percentage || 0) - (a.percentage || 0));
  }, [ingredients]);

  const updateIngredientPercentage = (ingToUpdate: RecipeIngredient, percentage: number) => {
    setIngredients(prev => prev.map(ing => {
      if (ing === ingToUpdate) {
        return {
          ...ing,
          percentage,
          weight: (percentage / 100) * recipeData.totalWeight
        };
      }
      return ing;
    }));
  };

  const updateIngredientName = (ingToUpdate: RecipeIngredient, nameHe: string) => {
    setIngredients(prev => prev.map(ing => {
      if (ing === ingToUpdate) {
        return { ...ing, nameHe };
      }
      return ing;
    }));
  };

  const formatSubIngredients = (subs: any[]): string => {
      return subs.map(sub => {
          let name = sub.nameHe || sub.name || '';
          if (sub.subIngredients && sub.subIngredients.length > 0) {
              name += ` (${formatSubIngredients(sub.subIngredients)})`;
          }
          return name;
      }).join(', ');
  }

  React.useEffect(() => {
    setIngredients(prev => prev.map(ing => ({
      ...ing,
      weight: ((ing.percentage || 0) / 100) * recipeData.totalWeight
    })));
  }, [recipeData.totalWeight]);

  const totalPercentage = useMemo(() => ingredients.reduce((sum, ing) => sum + (ing.percentage || 0), 0), [ingredients]);

  const filteredFoods = useMemo(() => {
    if (!searchQuery) return [];
    return allFoods.filter(f => f.nameHe.includes(searchQuery) || f.nameEn.toLowerCase().includes(searchQuery.toLowerCase()));
  }, [allFoods, searchQuery]);

  const handleSaveRecipe = async () => {
    const recipe: Recipe = {
      id: Date.now().toString(),
      name: recipeData.name,
      totalWeight: recipeData.totalWeight,
      status: 'active',
      userId: '', // How to get this?
      isCompositeIngredient: false,
      ingredients: ingredients,
    };
    await onSave(recipe);
  };

  return (
    <div className="p-6 h-full overflow-y-auto" dir="rtl">
      {step === 1 ? (
        <div className="space-y-6 max-w-lg">
          <h2 className="text-xl font-bold">שלב 1 – פרטי מתכון</h2>
          <div className="space-y-4">
            <input type="text" name="name" placeholder="שם המתכון" value={recipeData.name} onChange={handleInputChange} className="w-full p-3 border rounded-lg" />
            <input type="number" name="totalWeight" placeholder="משקל ברוטו כולל (גרם)" value={recipeData.totalWeight || ''} onChange={handleInputChange} className="w-full p-3 border rounded-lg" />
            <label className="flex items-center gap-2"><input type="checkbox" name="isLiquid" checked={recipeData.isLiquid} onChange={handleInputChange} className="w-5 h-5" />האם המוצר נוזלי?</label>
          </div>
          <button onClick={() => setStep(2)} className="bg-blue-600 text-white px-6 py-2 rounded-lg">המשך להוספת רכיבים</button>
        </div>
      ) : (
        <div className="space-y-6">
          <h2 className="text-xl font-bold">שלב 2 – הוספת רכיבים</h2>
          
          <div className="flex gap-2">
            <button onClick={() => setShowFoodSearch(true)} className="flex items-center gap-2 bg-stone-100 px-4 py-2 rounded-lg"><Plus size={16}/> מהמאגר</button>
            <button onClick={() => onAddNewIngredient()} className="flex items-center gap-2 bg-stone-100 px-4 py-2 rounded-lg"><Plus size={16}/> הוסף רכיב</button>
          </div>

          <table className="w-full">
            <thead>
              <tr className="text-right text-stone-500 text-sm">
                <th className="py-2">רכיב</th>
                <th className="py-2">אחוז (%)</th>
                <th className="py-2">משקל (גרם)</th>
                <th className="py-2"></th>
              </tr>
            </thead>
            <tbody>
              {sortedIngredients.map((ing) => (
                <tr key={ing.instanceId || ing.foodId}>
                  <td className="py-2">
                    <input type="text" value={ing.nameHe} onChange={(e) => updateIngredientName(ing, e.target.value)} className="w-full p-1 border rounded mb-1" />
                    {(ing as any).originalName && <div className="text-stone-500 text-sm">שם במפרט: {(ing as any).originalName}</div>}
                    {ing.subIngredients && ing.subIngredients.length > 0 && <div className="text-stone-600 text-sm">({formatSubIngredients(ing.subIngredients)})</div>}
                  </td>
                  <td className="py-2">
                    <input type="number" value={ing.percentage === 0 ? '' : ing.percentage} onChange={(e) => updateIngredientPercentage(ing, parseFloat(e.target.value) || 0)} onBlur={() => { if (totalPercentage > 100) alert('סך הכל האחוז גדול מ 100'); }} className="w-20 p-1 border rounded" />
                  </td>
                  <td className="py-2">{ing.weight.toFixed(2)}</td>
                  <td className="py-2">
                    <button onClick={() => removeIngredient(ing)} className="text-red-500 hover:text-red-700">
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          
          <div className="font-bold">סך הכל: {totalPercentage}%</div>

          <button onClick={handleSaveRecipe} className="bg-emerald-600 text-white px-6 py-2 rounded-lg">שמור מתכון</button>
          <button onClick={() => setStep(1)} className="bg-stone-200 px-6 py-2 rounded-lg mr-2">חזור לשלב 1</button>
        </div>
      )}

      {showFoodSearch && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white p-6 rounded-lg w-full max-w-lg space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-bold">חפש רכיב</h3>
              <button onClick={() => setShowFoodSearch(false)}><X/></button>
            </div>
            <input type="text" placeholder="חיפוש..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="w-full p-2 border rounded" />
            <div className="max-h-60 overflow-y-auto space-y-2">
              {filteredFoods.map(f => (
                <button key={f.id} onClick={() => addIngredient(f)} className="w-full text-right p-2 hover:bg-stone-100 rounded">{f.nameHe}</button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
