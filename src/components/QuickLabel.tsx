import React, { useState, useMemo } from 'react';
import { Plus, Trash2, Search, X } from 'lucide-react';
import { RecipeIngredient, Food, Recipe } from '../types';
import { evaluateSearchMatch } from '../utils/search-engine';
import { resolveIngredientNameFromFood } from '../utils/recipe-utils';

export const QuickLabel: React.FC<{ 
  allFoods: Food[], 
  onAddNewIngredient: (name?: string) => void, 
  onSave: (recipe: Recipe) => Promise<string | undefined>,
  lastAddedFood?: Food | null,
  onClearLastAddedFood?: () => void,
  userId?: string,
  onViewRecipe?: (recipeId: string) => void
}> = ({ allFoods, onAddNewIngredient, onSave, lastAddedFood, onClearLastAddedFood, userId, onViewRecipe }) => {
  const [step, setStep] = useState(1);
  const [showFoodSearch, setShowFoodSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [recipeData, setRecipeData] = useState({
    name: '',
    totalWeight: 0,
    isLiquid: false
  });
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>([]);

  React.useEffect(() => {
    console.log("QuickLabel useEffect, lastAddedFood:", lastAddedFood);
    if (lastAddedFood) {
      addIngredient(lastAddedFood);
      if (onClearLastAddedFood) onClearLastAddedFood();
    }
  }, [lastAddedFood]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    let newValue: any = value;
    if (type === 'checkbox') newValue = (e.target as HTMLInputElement).checked;
    else if (type === 'number') newValue = parseFloat(value) || 0;
    else if (name === 'isLiquid') newValue = value === 'true';

    setRecipeData(prev => ({
      ...prev,
      [name]: newValue
    }));
  };

  const addIngredient = (food: Food) => {
    console.log("addIngredient called with:", food);
    const { targetName, labelDisplayDescription } = resolveIngredientNameFromFood(food);
    const displayName = targetName || (food.aliases?.he && food.aliases.he.length > 0 ? food.aliases.he[0] : food.nameHe);
    
    setIngredients(prev => [...prev, { 
        instanceId: Date.now().toString() + Math.random().toString(),
        foodId: food.id, 
        nameHe: displayName, 
        labelDisplayDescription: labelDisplayDescription || '',
        percentage: 0, 
        weight: 0,
        nutrients: food.nutrients || [],
        containsAllergens: food.containsAllergens,
        mayContainAllergens: food.mayContainAllergens
    }]);
    setShowFoodSearch(false);
    setSearchQuery('');
  };

  const removeIngredient = async (ingToRemove: RecipeIngredient) => {
    setIngredients(prev => prev.filter(ing => ing !== ingToRemove));
  };

  const totalWeight = useMemo(() => ingredients.reduce((sum, ing) => sum + (ing.weight || 0), 0), [ingredients]);

  const updateIngredientWeight = (ingToUpdate: RecipeIngredient, weight: number) => {
    setIngredients(prev => {
      const nextIngredients = prev.map(ing => ing === ingToUpdate ? { ...ing, weight } : ing);
      const newTotalWeight = nextIngredients.reduce((sum, ing) => sum + (ing.weight || 0), 0);
      return nextIngredients.map(ing => ({
        ...ing,
        percentage: newTotalWeight > 0 ? (ing.weight / newTotalWeight) * 100 : 0
      }));
    });
  };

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
    
    return allFoods
      .map(f => {
        const nameTargets = [f.nameHe, f.nameEn, f.originalName].filter(Boolean);
        const aliasesList = f.aliases?.he || (Array.isArray(f.aliases) ? f.aliases : []);
        const aliasTargets = Array.isArray(aliasesList) ? aliasesList.filter(Boolean) : [];

        const nameEval = evaluateSearchMatch(searchQuery, nameTargets);
        const aliasEval = evaluateSearchMatch(searchQuery, aliasTargets);

        if (!nameEval.matched && !aliasEval.matched) return null;

        const isNameMatch = nameEval.matched;
        const score = isNameMatch ? nameEval.score : aliasEval.score;

        return {
          food: f,
          isNameMatch,
          score
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .sort((a, b) => {
        const aIsName = a.isNameMatch ? 1 : 0;
        const bIsName = b.isNameMatch ? 1 : 0;
        if (aIsName !== bIsName) {
          return bIsName - aIsName;
        }
        return b.score - a.score;
      })
      .map(item => item.food);
  }, [allFoods, searchQuery]);

  const [saveStatus, setSaveStatus] = useState<{ type: 'success' | 'error', message: string } | null>(null);
  const [recipeId, setRecipeId] = useState<string | null>(null);

  const handleSaveRecipe = async () => {
    setSaveStatus(null);
    if (!recipeData.name) {
        setSaveStatus({ type: 'error', message: 'אנא הזן שם למתכון' });
        return;
    }
    if (Math.abs(totalPercentage - 100) > 0.01) {
        setSaveStatus({ type: 'error', message: 'סך אחוזי הרכיבים חייב להיות 100%' });
        return;
    }
    const recipe: Recipe = {
      ...(recipeId ? { id: recipeId } : {}),
      name: recipeData.name,
      totalWeight: recipeData.totalWeight,
      status: 'active',
      userId: userId || '',
      isCompositeIngredient: false,
      ingredients: [...ingredients].sort((a, b) => b.weight - a.weight),
    } as Recipe;

    try {
        const result = await onSave(recipe);
        if (result) {
            setRecipeId(result);
            setSaveStatus({ type: 'success', message: 'המתכון נשמר בהצלחה' });
        } else {
            setSaveStatus({ type: 'error', message: 'שמירת המתכון נכשלה, בדוק את הנתונים' });
        }
    } catch (e) {
        setSaveStatus({ type: 'error', message: 'שגיאה בשמירת המתכון' });
    }
  };

  return (
    <div className="p-6 h-full overflow-y-auto" dir="rtl">
        <div className="space-y-6">
          <h2 className="text-xl font-bold">תווית מהירה</h2>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input type="text" name="name" placeholder="שם המתכון" value={recipeData.name} onChange={handleInputChange} className="w-full p-3 border rounded-lg" />
          </div>
          <div>
            <label className="block mb-2 text-sm font-medium text-stone-700">מוצר נוזלי</label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2">
                  <input type="radio" name="isLiquid" value="true" checked={recipeData.isLiquid === true} onChange={handleInputChange} className="w-5 h-5" /> כן
              </label>
              <label className="flex items-center gap-2">
                  <input type="radio" name="isLiquid" value="false" checked={recipeData.isLiquid === false} onChange={handleInputChange} className="w-5 h-5" /> לא
              </label>
            </div>
          </div>

          <div className="flex gap-2">
            <button onClick={() => setShowFoodSearch(true)} className="flex items-center gap-2 bg-stone-100 px-4 py-2 rounded-lg"><Plus size={16}/> מהמאגר</button>
            <button onClick={() => onAddNewIngredient()} className="flex items-center gap-2 bg-stone-100 px-4 py-2 rounded-lg"><Plus size={16}/> הוסף רכיב חדש</button>
          </div>

          <div className="flex justify-between items-center mt-6 mb-2">
            <h3 className="font-bold text-lg">רכיבים</h3>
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
              {ingredients.map((ing, index) => (
                <tr key={`${ing.instanceId || ing.foodId}-${index}`}>
                  <td className="py-2">
                    <div className="font-semibold">{ing.nameHe}</div>
                    {(ing as any).originalName && <div className="text-stone-500 text-sm">שם במפרט: {(ing as any).originalName}</div>}
                    {ing.subIngredients && ing.subIngredients.length > 0 && <div className="text-stone-600 text-sm">({formatSubIngredients(ing.subIngredients)})</div>}
                  </td>
                  <td className="py-2">
                    <input type="number" value={ing.percentage === 0 ? '' : ing.percentage.toFixed(2)} readOnly className="w-20 p-1 border rounded bg-stone-100" />
                  </td>
                  <td className="py-2">
                    <input type="number" step="any" value={ing.weight === 0 ? '' : ing.weight} onChange={(e) => updateIngredientWeight(ing, parseFloat(e.target.value) || 0)} className="w-20 p-1 border rounded" />
                  </td>
                  <td className="py-2">
                    <button onClick={() => removeIngredient(ing)} className="text-red-500 hover:text-red-700">
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          
          <div className="font-bold">סך הכל: {totalPercentage.toFixed(2)}% | משקל סה"כ: {totalWeight.toFixed(2)}גרם</div>
          
          {saveStatus && (
              <div className={`p-4 rounded-lg ${saveStatus.type === 'success' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                {saveStatus.message}
              </div>
          )}
          
          <div className="flex gap-2">
            <button onClick={handleSaveRecipe} className="bg-emerald-600 text-white px-6 py-2 rounded-lg">שמור מתכון</button>
            {recipeId && (
              <button onClick={() => onViewRecipe && onViewRecipe(recipeId)} className="bg-blue-600 text-white px-6 py-2 rounded-lg">צפה במתכון</button>
            )}
          </div>
        </div>
        
        {showFoodSearch && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white p-6 rounded-lg w-full max-w-lg space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-bold">חפש רכיב</h3>
              <button onClick={() => setShowFoodSearch(false)}><X/></button>
            </div>
            <input type="text" placeholder="חיפוש..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="w-full p-2 border rounded" />
            <div className="max-h-60 overflow-y-auto space-y-2">
              {filteredFoods.map((f, index) => (
                <button key={`${f.id}-${index}`} onClick={() => addIngredient(f)} className="w-full text-right p-2 hover:bg-stone-100 rounded">{f.nameHe}</button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
