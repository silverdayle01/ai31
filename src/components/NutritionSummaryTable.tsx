import React from 'react';
import { Eye } from 'lucide-react';
import { getLabelValue } from '../utils/labelRounding';

export const NutritionSummaryTable: React.FC<any> = ({
  dashboardNutrients,
  nutrientsSummary,
  totalWeight,
  netWeight,
  effectiveNutrients100g,
  useLabValues,
  labValues,
  setUseLabValues,
  setLabValues,
  formatNutrientValue,
  getServingScenarioValuePer100g,
}) => {
  return (
    <div className="overflow-x-auto font-rubik">
      <table className="w-full text-right border-collapse" dir="rtl">
        <thead className="bg-stone-100">
          <tr>
            <th className="p-1.5 text-[10px] font-black text-stone-600 uppercase tracking-wider">נוטריאנט</th>
            <th className="p-1.5 text-[10px] font-black text-stone-600 uppercase tracking-wider text-center">לפני הכנה</th>
            <th className="p-1.5 text-[10px] font-black text-stone-600 uppercase tracking-wider text-center">לאחר הכנה</th>
            <th className="p-1.5 text-[10px] font-black text-stone-600 uppercase tracking-wider text-center">מעבדה</th>
            <th className="p-1.5 text-[10px] font-black text-stone-600 uppercase tracking-wider text-center">ערך סופי</th>
            <th className="p-1.5 text-[10px] font-black text-stone-600 uppercase tracking-wider text-center">ערך לתווית</th>
          </tr>
        </thead>
        <tbody>
          {dashboardNutrients.map((nutrient: any) => {
            const totalInRecipe = nutrientsSummary[nutrient.id] || 0;
            const beforeVal = totalInRecipe * 100 / (totalWeight || 1);
            let afterAmount = totalInRecipe;
            if (nutrient.id === 'water_g') {
                const weightLost = (totalWeight || 0) - (netWeight || totalWeight || 0);
                afterAmount = Math.max(0, totalInRecipe - weightLost);
            }
            const afterVal = (netWeight || totalWeight || 0) > 0 ? (afterAmount * 100 / (netWeight || totalWeight || 0)) : beforeVal;
            const afterValForDisplay = effectiveNutrients100g[nutrient.id] !== undefined ? effectiveNutrients100g[nutrient.id] : afterVal;
            const isLab = useLabValues[nutrient.id];
            const labVal = labValues[nutrient.id] || 0;
            const finalVal = isLab ? labVal : afterValForDisplay;
            
            return (
              <tr key={nutrient.id} className="border-b border-stone-100 hover:bg-stone-50 transition-colors">
                <td className="p-1.5 text-xs font-black text-emerald-800">{nutrient.labelHe}</td>
                <td className="p-1.5 text-xs text-stone-500 text-center font-rubik">{formatNutrientValue(beforeVal)}</td>
                <td className="p-1.5 text-xs text-stone-800 text-center font-rubik font-bold">{formatNutrientValue(afterVal)}</td>
                <td className="p-1.5 text-xs text-stone-800 text-center font-rubik flex justify-center items-center gap-1">
                   <input
                        type="checkbox"
                        checked={isLab}
                        onChange={(e) => setUseLabValues({...useLabValues, [nutrient.id]: e.target.checked})}
                        className="w-3.5 h-3.5"
                    />
                    {isLab && (
                        <input
                            type="number"
                            value={labVal}
                            onChange={(e) => setLabValues({...labValues, [nutrient.id]: Number(e.target.value)})}
                            className="w-16 px-1 text-xs border rounded"
                        />
                    )}
                </td>
                <td className="p-1.5 text-xs text-emerald-700 text-center font-rubik font-black">
                    {formatNutrientValue(finalVal)}
                </td>
                <td className="p-1.5 text-xs text-blue-700 text-center font-rubik font-black">
                    {getLabelValue(finalVal, nutrient.id)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
