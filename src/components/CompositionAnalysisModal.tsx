import React, { useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { PieChart as PieChartIcon, X, Scale, Layers, Info } from 'lucide-react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { RecipeIngredient, Food } from '../types';
import { getCategoryHebrew } from '../constants/categories';

interface CompositionAnalysisModalProps {
  isOpen: boolean;
  onClose: () => void;
  ingredients: RecipeIngredient[];
  foods: Food[];
  totalWeight: number;
}

const CATEGORY_COLORS = [
  '#10b981', // emerald
  '#3b82f6', // blue
  '#f59e0b', // amber
  '#8b5cf6', // purple
  '#ec4899', // pink
  '#06b6d4', // cyan
  '#f97316', // orange
  '#14b8a6', // teal
  '#6366f1', // indigo
  '#a855f7', // violet
  '#84cc16', // lime
  '#64748b', // slate
];

interface CategoryData {
  name: string;
  weight: number;
  percentage: number;
  color: string;
  ingredients: {
    name: string;
    weight: number;
    percentage: number;
  }[];
}

export const CompositionAnalysisModal: React.FC<CompositionAnalysisModalProps> = ({
  isOpen,
  onClose,
  ingredients,
  foods,
  totalWeight,
}) => {
  const activeIngredients = useMemo(() => {
    return ingredients.filter((ing) => !ing.isReplaced && !ing.isServingScenario && ing.showOnLabel !== false);
  }, [ingredients]);

  const totalCalculatedWeight = useMemo(() => {
    const sum = activeIngredients.reduce((acc, ing) => acc + (ing.weight || 0), 0);
    return sum > 0 ? sum : totalWeight || 0;
  }, [activeIngredients, totalWeight]);

  const categoryDataList = useMemo<CategoryData[]>(() => {
    if (!activeIngredients.length || totalCalculatedWeight === 0) return [];

    const grouped: Record<
      string,
      {
        weight: number;
        ingredients: { name: string; weight: number; percentage: number }[];
      }
    > = {};

    activeIngredients.forEach((ing) => {
      let categoryName = 'אחר';
      if (ing.isAdditive) {
        categoryName = 'תוספי מזון';
      } else {
        const food = foods.find((f) => f.id === ing.foodId);
        if (food?.category) {
          categoryName = getCategoryHebrew(food.category);
        } else if (ing.isCompositeIngredient) {
          categoryName = 'רכיבים מורכבים';
        } else {
          categoryName = 'אחר';
        }
      }

      const ingWeight = ing.weight || 0;
      const ingPercentage =
        totalCalculatedWeight > 0 ? (ingWeight / totalCalculatedWeight) * 100 : 0;

      if (!grouped[categoryName]) {
        grouped[categoryName] = {
          weight: 0,
          ingredients: [],
        };
      }

      grouped[categoryName].weight += ingWeight;
      grouped[categoryName].ingredients.push({
        name: ing.nameHe || 'רכיב ללא שם',
        weight: ingWeight,
        percentage: ingPercentage,
      });
    });

    const entries = Object.entries(grouped).map(([name, data], idx) => {
      const percentage = (data.weight / totalCalculatedWeight) * 100;
      return {
        name,
        weight: Number(data.weight.toFixed(2)),
        percentage: Number(percentage.toFixed(1)),
        color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
        ingredients: data.ingredients.sort((a, b) => b.weight - a.weight),
      };
    });

    // Sort categories by highest weight first
    return entries.sort((a, b) => b.weight - a.weight);
  }, [activeIngredients, foods, totalCalculatedWeight]);

  const chartData = useMemo(() => {
    return categoryDataList.map((item) => ({
      name: item.name,
      value: item.weight,
      percentage: item.percentage,
      color: item.color,
    }));
  }, [categoryDataList]);

  const renderCustomizedLabel = (props: any) => {
    const { x, y, textAnchor, name, percentage } = props;
    if (!name || percentage === undefined) return null;
    return (
      <text
        x={x}
        y={y}
        fill="#1e293b"
        textAnchor={textAnchor}
        dominantBaseline="central"
        style={{ fontSize: '11px', fontWeight: '700', fill: '#1e293b' }}
      >
        {`${name} (${percentage}%)`}
      </text>
    );
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[200] flex items-center justify-center p-3 md:p-6 overflow-y-auto bg-stone-900/60 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl border border-stone-200 overflow-hidden text-right font-sans my-auto max-h-[90vh] flex flex-col"
          dir="rtl"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-4 md:p-6 border-b border-stone-100 bg-gradient-to-r from-emerald-50/60 via-stone-50 to-white shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-500/20">
                <PieChartIcon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg md:text-xl font-black text-stone-900 leading-snug">
                  ניתוח הרכב המתכון לפי קטגוריות
                </h3>
                <p className="text-xs text-stone-500 font-semibold mt-0.5">
                  פילוח אחוזי רכיבי המתכון והתפלגות משקלים לפי קטגוריות מזון
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-2 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors cursor-pointer"
              title="סגור"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="p-4 md:p-6 overflow-y-auto space-y-6 flex-1">
            {activeIngredients.length === 0 || totalCalculatedWeight === 0 ? (
              <div className="p-12 text-center bg-stone-50 rounded-2xl border-2 border-dashed border-stone-200">
                <Info className="w-10 h-10 text-stone-400 mx-auto mb-3" />
                <h4 className="text-base font-bold text-stone-700">אין מספיק רכיבים לביצוע ניתוח</h4>
                <p className="text-xs text-stone-500 mt-1">הוסף רכיבים למתכון והזן משקלים כדי לראות את התפלגות הקטגוריות.</p>
              </div>
            ) : (
              <>
                {/* Stats Summary Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3.5 bg-emerald-50/50 border border-emerald-100 rounded-2xl flex items-center gap-3">
                    <div className="p-2 bg-emerald-600 text-white rounded-xl">
                      <Scale className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold text-emerald-800">סה"כ משקל רכיבים</span>
                      <span className="font-rubik text-base font-black text-emerald-950">
                        {totalCalculatedWeight.toLocaleString()} ג'
                      </span>
                    </div>
                  </div>

                  <div className="p-3.5 bg-blue-50/50 border border-blue-100 rounded-2xl flex items-center gap-3">
                    <div className="p-2 bg-blue-600 text-white rounded-xl">
                      <Layers className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold text-blue-800">מספר רכיבים פופולריים</span>
                      <span className="font-rubik text-base font-black text-blue-950">
                        {activeIngredients.length} רכיבים ({categoryDataList.length} קטגוריות)
                      </span>
                    </div>
                  </div>

                  <div className="p-3.5 bg-amber-50/50 border border-amber-100 rounded-2xl flex items-center gap-3">
                    <div className="p-2 bg-amber-600 text-white rounded-xl">
                      <PieChartIcon className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold text-amber-800">הקטגוריה הדומיננטית</span>
                      <span className="font-rubik text-base font-black text-amber-950 truncate max-w-[150px] block">
                        {categoryDataList[0]?.name} ({categoryDataList[0]?.percentage}%)
                      </span>
                    </div>
                  </div>
                </div>

                {/* Grid: Chart + Category Breakdown */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Pie Chart */}
                  <div className="lg:col-span-6 bg-stone-50/70 border border-stone-200/80 rounded-2xl p-4 flex flex-col items-center justify-center min-h-[340px]">
                    <h4 className="text-sm font-bold text-stone-800 mb-2 self-start flex items-center gap-2">
                      <PieChartIcon className="w-4 h-4 text-emerald-600" />
                      <span>התפלגות באחוזים לפי קטגוריה</span>
                    </h4>

                    <div className="w-full h-[320px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart margin={{ top: 20, right: 30, bottom: 20, left: 30 }}>
                          <Pie
                            data={chartData}
                            cx="50%"
                            cy="50%"
                            innerRadius={45}
                            outerRadius={75}
                            paddingAngle={3}
                            dataKey="value"
                            nameKey="name"
                            label={renderCustomizedLabel}
                            labelLine={{ stroke: '#64748b', strokeWidth: 1.5 }}
                          >
                            {chartData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} stroke="#fff" strokeWidth={2} />
                            ))}
                          </Pie>
                          <Tooltip
                            formatter={(value: number, name: string, props: any) => [
                              `${value.toLocaleString()} ג' (${props?.payload?.percentage || 0}%)`,
                              name,
                            ]}
                            contentStyle={{
                              backgroundColor: '#ffffff',
                              borderRadius: '12px',
                              border: '1px solid #e2e8f0',
                              boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                              direction: 'rtl',
                              textAlign: 'right',
                              fontSize: '12px',
                              fontWeight: 'bold',
                            }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Detailed Category Breakdown list */}
                  <div className="lg:col-span-6 space-y-3">
                    <h4 className="text-sm font-bold text-stone-800 flex items-center justify-between">
                      <span>פירוט קטגוריות ורכיבים</span>
                      <span className="text-xs text-stone-400 font-semibold">מיון לפי משקל</span>
                    </h4>

                    <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
                      {categoryDataList.map((cat, idx) => (
                        <div
                          key={idx}
                          className="bg-white border border-stone-200 rounded-2xl p-3.5 shadow-xs space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span
                                className="w-3.5 h-3.5 rounded-full shrink-0 shadow-xs"
                                style={{ backgroundColor: cat.color }}
                              />
                              <span className="font-bold text-sm text-stone-900">{cat.name}</span>
                              <span className="text-xs font-semibold text-stone-400">
                                ({cat.ingredients.length} רכיבים)
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              <span className="font-rubik text-xs font-extrabold text-stone-600 bg-stone-100 px-2 py-0.5 rounded-md">
                                {cat.weight.toLocaleString()} ג'
                              </span>
                              <span
                                className="font-rubik text-xs font-black px-2 py-0.5 rounded-md text-white shadow-xs"
                                style={{ backgroundColor: cat.color }}
                              >
                                {cat.percentage}%
                              </span>
                            </div>
                          </div>

                          {/* Progress bar */}
                          <div className="w-full bg-stone-100 h-2 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{ width: `${cat.percentage}%`, backgroundColor: cat.color }}
                            />
                          </div>

                          {/* Ingredients list under category */}
                          <div className="pt-1.5 space-y-1 border-t border-stone-100">
                            {cat.ingredients.map((ing, ingIdx) => (
                              <div
                                key={ingIdx}
                                className="flex items-center justify-between text-xs text-stone-600 py-0.5 px-1 hover:bg-stone-50 rounded-lg transition-colors"
                              >
                                <span className="font-medium text-stone-800 truncate max-w-[200px]">
                                  • {ing.name}
                                </span>
                                <div className="flex items-center gap-2 text-[11px] font-semibold text-stone-500">
                                  <span>{ing.weight.toLocaleString()} ג'</span>
                                  <span className="text-stone-400 font-mono">({ing.percentage.toFixed(1)}%)</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-stone-100 bg-stone-50 flex items-center justify-between shrink-0">
            <span className="text-xs font-semibold text-stone-500">
              הנתונים מחושבים מתוך סך המשקלים המוזנים בטבלת הרכיבים.
            </span>
            <button
              onClick={onClose}
              className="px-5 py-2 bg-stone-800 hover:bg-stone-900 text-white text-xs font-bold rounded-xl transition-all shadow-sm cursor-pointer"
            >
              סגור
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
