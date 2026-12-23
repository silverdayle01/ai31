import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Save, RefreshCw, AlertCircle, CheckCircle2, ChevronRight, Ruler } from 'lucide-react';
import { 
  getRegulatoryStandard, 
  getStandardCodeHe, 
  getStandardNameHe 
} from '../utils/regulatoryStandard';
import { authFetch } from '../utils/authFetch';

interface FontStandard {
  id: number;
  min_weight_grams: number;
  max_weight_grams: number | null;
  food_name_size_mm: number;
  manufacturer_info_size_mm: number;
  date_size_mm: number;
  ingredients_allergens_size_mm: number;
  min_surface_area_cm2: number;
  exemption_threshold_cm2: number;
}

export const FontMaintenance: React.FC = () => {
  const [standards, setStandards] = useState<FontStandard[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState<number | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [activeStd, setActiveStd] = useState(() => getRegulatoryStandard());

  useEffect(() => {
    const handleStdChange = () => setActiveStd(getRegulatoryStandard());
    window.addEventListener('storage', handleStdChange);
    window.addEventListener('regulatoryStandardChange', handleStdChange);
    return () => {
      window.removeEventListener('storage', handleStdChange);
      window.removeEventListener('regulatoryStandardChange', handleStdChange);
    };
  }, []);

  useEffect(() => {
    fetchStandards();
  }, []);

  const fetchStandards = async () => {
    try {
      setIsLoading(true);
      const response = await authFetch('/api/font-standards');
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        const data = await response.json();
        setStandards(data);
      } else {
        throw new Error(`Expected JSON but received ${contentType}`);
      }
    } catch (error) {
      console.error('Failed to fetch standards:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdate = async (id: number) => {
    const standard = standards.find(s => s.id === id);
    if (!standard) return;

    try {
      setIsSaving(id);
      const response = await authFetch(`/api/font-standards/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(standard),
      });

      if (response.ok) {
        setMessage({ type: 'success', text: 'הנתונים עודכנו בהצלחה!' });
        setTimeout(() => setMessage(null), 3000);
      } else {
        throw new Error('Update failed');
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'שגיאה בעדכון הנתונים' });
    } finally {
      setIsSaving(null);
    }
  };

  const handleChange = (id: number, field: keyof FontStandard, value: string) => {
    const numValue = parseFloat(value);
    setStandards(prev => prev.map(s => s.id === id ? { ...s, [field]: numValue } : s));
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-20">
        <RefreshCw className="w-8 h-8 animate-spin text-emerald-600" />
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 space-y-8" dir="rtl">
      <div className="flex items-center gap-4 mb-2">
        <div className="w-12 h-12 bg-emerald-600 rounded-2xl flex items-center justify-center text-white shadow-lg">
          <Ruler className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-2xl font-black text-stone-900 tracking-tight">תחזוקת תקני גודל גופן</h2>
          <p className="text-stone-400 text-xs font-bold uppercase tracking-widest mt-1">ניהול והגדרת גדלי חובה לפי משקל אריזה (SI {activeStd})</p>
        </div>
      </div>

      <AnimatePresence>
        {message && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`p-4 rounded-2xl flex items-center gap-3 border-2 ${
              message.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {message.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
            <span className="font-bold">{message.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="overflow-x-auto bg-white rounded-3xl border border-stone-100 shadow-xl overflow-hidden">
        <table className="w-full text-right border-collapse min-w-[800px]">
          <thead>
            <tr className="bg-stone-50 border-b border-stone-200">
              <th className="px-6 py-5 text-[11px] font-black text-stone-500 uppercase tracking-widest">טווח משקל (גרם)</th>
              <th className="px-6 py-5 text-[11px] font-black text-emerald-600 uppercase tracking-widest text-center italic">שם מזון (מ"מ)</th>
              <th className="px-6 py-5 text-[11px] font-black text-stone-500 uppercase tracking-widest text-center italic">יצרן/משווק/יבואן (מ"מ)</th>
              <th className="px-6 py-5 text-[11px] font-black text-stone-500 uppercase tracking-widest text-center italic">תאריכים (מ"מ)</th>
              <th className="px-6 py-5 text-[11px] font-black text-stone-500 uppercase tracking-widest text-center italic">רכיבים ואלרגנים (מ"מ)</th>
              <th className="px-6 py-5 text-[11px] font-black text-stone-500 uppercase tracking-widest text-center italic">שטח פנים (סמ"ר)</th>
              <th className="px-6 py-5 text-[11px] font-black text-stone-500 uppercase tracking-widest text-center">פעולות</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-50">
            {standards.map((standard) => (
              <tr key={standard.id} className="hover:bg-stone-50/50 transition-colors">
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2 font-black text-stone-900">
                    <span className="tabular-nums">{standard.min_weight_grams}</span>
                    <ChevronRight className="w-3 h-3 text-stone-300" />
                    <span className="tabular-nums">{standard.max_weight_grams || 'ומעלה'}</span>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="flex justify-center">
                    <input
                      type="number"
                      step="0.1"
                      value={standard.food_name_size_mm}
                      onChange={(e) => handleChange(standard.id, 'food_name_size_mm', e.target.value)}
                      className="w-20 px-3 py-2 bg-emerald-50 border border-emerald-100 rounded-xl text-center font-black text-emerald-700 focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                    />
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="flex justify-center">
                    <input
                      type="number"
                      step="0.1"
                      value={standard.manufacturer_info_size_mm}
                      onChange={(e) => handleChange(standard.id, 'manufacturer_info_size_mm', e.target.value)}
                      className="w-20 px-3 py-2 bg-stone-50 border border-stone-100 rounded-xl text-center font-black text-stone-600 focus:ring-2 focus:ring-stone-400 outline-none transition-all"
                    />
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="flex justify-center">
                    <input
                      type="number"
                      step="0.1"
                      value={standard.date_size_mm}
                      onChange={(e) => handleChange(standard.id, 'date_size_mm', e.target.value)}
                      className="w-20 px-3 py-2 bg-stone-50 border border-stone-100 rounded-xl text-center font-black text-stone-600 focus:ring-2 focus:ring-stone-400 outline-none transition-all"
                    />
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="flex justify-center">
                    <input
                      type="number"
                      step="0.1"
                      value={standard.ingredients_allergens_size_mm}
                      onChange={(e) => handleChange(standard.id, 'ingredients_allergens_size_mm', e.target.value)}
                      className="w-20 px-3 py-2 bg-stone-50 border border-stone-100 rounded-xl text-center font-black text-stone-600 focus:ring-2 focus:ring-stone-400 outline-none transition-all"
                    />
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="flex justify-center gap-2">
                    <div className="flex flex-col items-center">
                      <span className="text-[8px] font-black text-stone-400 uppercase mb-1">מינימום</span>
                      <input
                        type="number"
                        step="0.1"
                        value={standard.min_surface_area_cm2}
                        onChange={(e) => handleChange(standard.id, 'min_surface_area_cm2', e.target.value)}
                        className="w-16 px-2 py-1 bg-stone-50 border border-stone-100 rounded-lg text-center font-bold text-stone-600 text-xs"
                      />
                    </div>
                    <div className="flex flex-col items-center">
                      <span className="text-[8px] font-black text-stone-400 uppercase mb-1">סף פטור</span>
                      <input
                        type="number"
                        step="0.1"
                        value={standard.exemption_threshold_cm2}
                        onChange={(e) => handleChange(standard.id, 'exemption_threshold_cm2', e.target.value)}
                        className="w-16 px-2 py-1 bg-stone-50 border border-stone-100 rounded-lg text-center font-bold text-stone-600 text-xs"
                      />
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="flex justify-center">
                    <button
                      onClick={() => handleUpdate(standard.id)}
                      disabled={isSaving === standard.id}
                      className="p-3 bg-stone-900 text-white rounded-xl hover:bg-black transition-all disabled:opacity-30 group shadow-lg shadow-stone-200"
                    >
                      {isSaving === standard.id ? (
                        <RefreshCw className="w-4 h-4 animate-spin" />
                      ) : (
                        <Save className="w-4 h-4 group-hover:scale-110 transition-transform" />
                      )}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-amber-50 border border-amber-100 rounded-[2rem] p-8 mt-12">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center text-amber-600 shrink-0">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div className="space-y-4">
            <h4 className="text-lg font-black text-amber-900">הנחיות רגולטוריות (SI {activeStd})</h4>
            <div className="text-amber-800 text-sm leading-relaxed space-y-2 font-medium">
              <p>• גדלי הגופן המוגדרים מעלה הנם גדלי המינימום הנדרשים לפי {getStandardNameHe(activeStd)}.</p>
              <p>• הגובה נמדד לפי גובה האות הקטנה ביותר במילה (למעט סופיות).</p>
              <p>• רכיבים ואלרגנים חייבים להופיע באותו גודל גופן מינימלי בהתאם למשקל האריזה.</p>
              <p>• במוצרים קטנים במיוחד, ייתכנו פטורים מסוימים או דרישות מחמירות יותר - יש להיוועץ באיש רגולציה.</p>
              <p>• גודל שם המזון חייב להיות בולט ונוח לקריאה באופן משמעותי משאר הפרטים.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
