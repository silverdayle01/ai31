import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Save, Plus, Trash2, Edit2, X, RefreshCw, AlertCircle, CheckCircle2, ChevronRight, ListOrdered } from 'lucide-react';
import { 
  getRegulatoryStandard, 
  getStandardCodeHe, 
  getStandardNameHe 
} from '../utils/regulatoryStandard';
import { authFetch } from '../utils/authFetch';

interface MinimalMarkingValue {
  id: number;
  nutrient_name: string;
  minimal_marking_value: string;
}

export const MinimalMarkingMaintenance: React.FC = () => {
  const [values, setValues] = useState<MinimalMarkingValue[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [actionId, setActionId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  // Form states for adding/editing
  const [formNutrientName, setFormNutrientName] = useState('');
  const [formMinimalValue, setFormMinimalValue] = useState('');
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
  const [editNutrientName, setEditNutrientName] = useState('');
  const [editMinimalValue, setEditMinimalValue] = useState('');

  useEffect(() => {
    fetchValues();
  }, []);

  const fetchValues = async () => {
    try {
      setIsLoading(true);
      const response = await authFetch('/api/minimal-marking-values');
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        const data = await response.json();
        if (Array.isArray(data)) {
          setValues(data);
        }
      } else {
        throw new Error(`Expected JSON but received ${contentType}`);
      }
    } catch (error) {
      console.error('Failed to fetch minimal marking values:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formNutrientName.trim() || !formMinimalValue.trim()) return;

    try {
      setIsSaving(true);
      const response = await authFetch('/api/minimal-marking-values', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nutrient_name: formNutrientName.trim(),
          minimal_marking_value: formMinimalValue.trim()
        }),
      });

      if (response.ok) {
        const result = await response.json();
        setMessage({ type: 'success', text: 'הרכיב נוסף בהצלחה!' });
        setFormNutrientName('');
        setFormMinimalValue('');
        fetchValues();
        setTimeout(() => setMessage(null), 3000);
      } else {
        throw new Error('Failed to add');
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'שגיאה בהוספת הרכיב' });
    } finally {
      setIsSaving(false);
    }
  };

  const startEdit = (item: MinimalMarkingValue) => {
    setEditingId(item.id);
    setEditNutrientName(item.nutrient_name);
    setEditMinimalValue(item.minimal_marking_value);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditNutrientName('');
    setEditMinimalValue('');
  };

  const handleUpdate = async (id: number) => {
    if (!editNutrientName.trim() || !editMinimalValue.trim()) return;

    try {
      setActionId(id);
      const response = await authFetch(`/api/minimal-marking-values/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nutrient_name: editNutrientName.trim(),
          minimal_marking_value: editMinimalValue.trim()
        }),
      });

      if (response.ok) {
        setMessage({ type: 'success', text: 'הערכים עודכנו בהצלחה!' });
        setEditingId(null);
        fetchValues();
        setTimeout(() => setMessage(null), 3000);
      } else {
        throw new Error('Update failed');
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'שגיאה בעדכון הרכיב' });
    } finally {
      setActionId(null);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('האם אתה בטוח שברצונך למחוק רכיב זה מרשימת ערכי הסימון המזעריים?')) return;

    try {
      setActionId(id);
      const response = await authFetch(`/api/minimal-marking-values/${id}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setMessage({ type: 'success', text: 'הרכיב נמחק בהצלחה!' });
        fetchValues();
        setTimeout(() => setMessage(null), 3000);
      } else {
        throw new Error('Delete failed');
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'שגיאה במחיקת הרכיב' });
    } finally {
      setActionId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-20">
        <RefreshCw className="w-8 h-8 animate-spin text-emerald-600" />
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 space-y-8" dir="rtl" id="minimal-marking-container">
      <div className="flex items-center gap-4 mb-2">
        <div className="w-12 h-12 bg-emerald-600 rounded-2xl flex items-center justify-center text-white shadow-lg">
          <ListOrdered className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-2xl font-black text-stone-900 tracking-tight">ערכים מזעריים לסימון תזונתי</h2>
          <p className="text-stone-400 text-xs font-bold uppercase tracking-widest mt-1">
            ערכי סף לסימון לפי {getStandardNameHe(activeStd)}
          </p>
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
            id="minimal-marking-toast"
          >
            {message.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
            <span className="font-bold">{message.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Creation Form */}
        <div className="lg:col-span-1">
          <div className="sticky top-6 bg-stone-50 border border-stone-200 rounded-3xl p-6 shadow-sm space-y-4">
            <h3 className="text-lg font-black text-stone-900 leading-tight">הוספת רכיב חדש</h3>
            <p className="text-xs font-bold text-stone-400 uppercase tracking-widest">הגדרת ערך חוקי מזערי נוסף</p>
            
            <form onSubmit={handleAdd} className="space-y-4 mt-2">
              <div>
                <label className="block text-xs font-black text-stone-500 mb-1.5 mr-1">רכיב תזונתי</label>
                <input
                  type="text"
                  placeholder="לדוגמה: אשלגן, ויטמין C"
                  value={formNutrientName}
                  onChange={(e) => setFormNutrientName(e.target.value)}
                  className="w-full px-4 py-3 bg-white border border-stone-200 rounded-xl font-bold text-stone-850 placeholder:text-stone-300 focus:ring-2 focus:ring-emerald-500 focus:border-transparent outline-none transition-all text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-black text-stone-500 mb-1.5 mr-1">ערך מזערי לסימון</label>
                <input
                  type="text"
                  placeholder="לדוגמה: 0.5 גרם, 5 מ״ג"
                  value={formMinimalValue}
                  onChange={(e) => setFormMinimalValue(e.target.value)}
                  className="w-full px-4 py-3 bg-white border border-stone-200 rounded-xl font-bold text-stone-850 placeholder:text-stone-300 focus:ring-2 focus:ring-emerald-500 focus:border-transparent outline-none transition-all text-sm"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={isSaving || !formNutrientName.trim() || !formMinimalValue.trim()}
                className="w-full flex items-center justify-center gap-2 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition-all disabled:opacity-40 font-black text-sm active:scale-[0.98] shadow-md shadow-emerald-100"
              >
                {isSaving ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <Plus className="w-4 h-4" />
                    <span>שמור רכיב</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        {/* Existing table manager */}
        <div className="lg:col-span-2">
          <div className="overflow-x-auto bg-white rounded-3xl border border-stone-100 shadow-xl overflow-hidden">
            <table className="w-full text-right border-collapse min-w-[500px]">
              <thead>
                <tr className="bg-stone-50 border-b border-stone-200">
                  <th className="px-6 py-5 text-[11px] font-black text-stone-500 uppercase tracking-widest">רכיב תזונתי</th>
                  <th className="px-6 py-5 text-[11px] font-black text-stone-500 uppercase tracking-widest italic">ערך מזערי לסימון</th>
                  <th className="px-6 py-5 text-[11px] font-black text-stone-500 uppercase tracking-widest text-center">פעולות</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-50">
                {values.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-6 py-12 text-center text-sm font-bold text-stone-400">
                      לא נמצאו נתונים להצגה.
                    </td>
                  </tr>
                ) : (
                  values.map((item) => (
                    <tr key={item.id} className="hover:bg-stone-50/50 transition-colors">
                      <td className="px-6 py-4">
                        {editingId === item.id ? (
                          <input
                            type="text"
                            value={editNutrientName}
                            onChange={(e) => setEditNutrientName(e.target.value)}
                            className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-bold text-stone-850 outline-none focus:ring-2 focus:ring-emerald-500"
                          />
                        ) : (
                          <div className="flex items-center gap-2 font-black text-stone-900">
                            <span className="w-2 h-2 rounded-full bg-emerald-500" />
                            <span>{item.nutrient_name}</span>
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        {editingId === item.id ? (
                          <input
                            type="text"
                            value={editMinimalValue}
                            onChange={(e) => setEditMinimalValue(e.target.value)}
                            className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-bold text-stone-850 outline-none focus:ring-2 focus:ring-emerald-500"
                          />
                        ) : (
                          <span className="font-extrabold text-stone-600 bg-stone-50 border border-stone-100 px-3 py-1 rounded-lg text-xs leading-none">
                            {item.minimal_marking_value}
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex justify-center items-center gap-2">
                          {editingId === item.id ? (
                            <>
                              <button
                                onClick={() => handleUpdate(item.id)}
                                disabled={actionId === item.id}
                                className="p-2 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 rounded-lg transition-all"
                                title="שמור שינויים"
                              >
                                {actionId === item.id ? (
                                  <RefreshCw className="w-4 h-4 animate-spin" />
                                ) : (
                                  <Save className="w-4 h-4" />
                                )}
                              </button>
                              <button
                                onClick={cancelEdit}
                                disabled={actionId === item.id}
                                className="p-2 bg-stone-50 hover:bg-stone-100 border border-stone-200 text-stone-500 rounded-lg transition-all"
                                title="בטל עריכה"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                onClick={() => startEdit(item)}
                                disabled={actionId !== null}
                                className="p-2 bg-stone-50 hover:bg-stone-100 border border-stone-150 text-stone-600 rounded-lg transition-all"
                                title="ערוך רכיב"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDelete(item.id)}
                                disabled={actionId !== null}
                                className="p-2 bg-red-50 hover:bg-red-100 border border-red-200 text-red-600 rounded-lg transition-all"
                                title="מחק רכיב"
                              >
                                {actionId === item.id ? (
                                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="bg-amber-50 border border-amber-100 rounded-[2rem] p-8 mt-12">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center text-amber-600 shrink-0">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div className="space-y-4">
            <h4 className="text-lg font-black text-amber-900">דרישת סימון מזערי לפי {getStandardNameHe(activeStd)} חובה/רשות</h4>
            <div className="text-amber-800 text-sm leading-relaxed space-y-2 font-medium">
              <p>• רכיבים שיש לסמנם בטבלה כ-0 כאשר כמותם נמוכה מערך הסף, מוגדרים בתקנות סימון תזונתי.</p>
              <p>• ויטמינים ומינרלים אינם מסומנים אלא אם כן כמותם עולה על הערך המזערי המוגדר בתוספת השלישית.</p>
              <p>• ניהול טבלה זו נועד לתחזק את דרישות המינימום בפולי פלטפורמת סיכומי הסימון התזונתי למוצרים.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
