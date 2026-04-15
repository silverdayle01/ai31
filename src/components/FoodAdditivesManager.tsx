import React, { useState } from 'react';
import { 
  Info, 
  Search, 
  AlertTriangle, 
  CheckCircle2, 
  ChevronDown, 
  ChevronUp,
  Filter,
  AlertCircle,
  Plus,
  Edit2,
  Trash2,
  X,
  Save,
  RefreshCw
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  collection, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  serverTimestamp 
} from 'firebase/firestore';
import { db } from '../firebase';
import { FoodAdditive, AdditiveLimit, FoodCategory } from '../types';

interface FoodAdditivesManagerProps {
  additives: FoodAdditive[];
  limits: AdditiveLimit[];
  categories: FoodCategory[];
  isAdmin: boolean;
}

export const FoodAdditivesManager: React.FC<FoodAdditivesManagerProps> = ({ 
  additives, 
  limits, 
  categories,
  isAdmin 
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAdditive, setEditingAdditive] = useState<FoodAdditive | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [additiveToDelete, setAdditiveToDelete] = useState<FoodAdditive | null>(null);

  const [formData, setFormData] = useState<Partial<FoodAdditive>>({
    e_number: '',
    name_he: '',
    name_en: '',
    category_he: '',
    ins_number: '',
    notes_he: '',
    is_allergen: false
  });

  const [limitFormData, setLimitFormData] = useState<Partial<AdditiveLimit>[]>([]);

  const additiveCategories = Array.from(new Set(additives.map(a => a.category_he).filter(Boolean))) as string[];

  const filteredAdditives = additives.filter(a => {
    const matchesSearch = 
      a.e_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.name_he.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.name_en?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesCategory = filterCategory === 'all' || a.category_he === filterCategory;
    
    return matchesSearch && matchesCategory;
  });

  const handleOpenModal = (additive?: FoodAdditive) => {
    setError(null);
    if (additive) {
      setEditingAdditive(additive);
      setFormData({
        e_number: additive.e_number || '',
        name_he: additive.name_he || '',
        name_en: additive.name_en || '',
        category_he: additive.category_he || '',
        ins_number: additive.ins_number || '',
        notes_he: additive.notes_he || '',
        is_allergen: additive.is_allergen || false
      });
      // Load existing limits for this additive
      const existingLimits = limits.filter(l => l.additive_id === additive.id);
      setLimitFormData(existingLimits.map(l => ({ ...l })));
    } else {
      setEditingAdditive(null);
      setFormData({
        e_number: '',
        name_he: '',
        name_en: '',
        category_he: '',
        ins_number: '',
        notes_he: '',
        is_allergen: false
      });
      setLimitFormData([]);
    }
    setIsModalOpen(true);
  };

  const handleAddLimitRow = () => {
    setLimitFormData([...limitFormData, { category_id: '', max_level_mg_kg: 0, is_gmp: false }]);
  };

  const handleRemoveLimitRow = (index: number) => {
    setLimitFormData(limitFormData.filter((_, i) => i !== index));
  };

  const handleLimitChange = (index: number, field: keyof AdditiveLimit, value: any) => {
    const newLimits = [...limitFormData];
    newLimits[index] = { ...newLimits[index], [field]: value };
    setLimitFormData(newLimits);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    
    if (!formData.e_number || !formData.name_he) {
      setError('נא למלא מספר E ושם בעברית');
      return;
    }

    // Validate limits
    for (const limit of limitFormData) {
      if (!limit.category_id) {
        setError('נא לבחור קטגוריה לכל מגבלה');
        return;
      }
    }

    setIsSaving(true);
    try {
      const dataToSave = {
        e_number: formData.e_number,
        name_he: formData.name_he,
        name_en: formData.name_en || '',
        category_he: formData.category_he || '',
        ins_number: formData.ins_number || '',
        notes_he: formData.notes_he || '',
        is_allergen: !!formData.is_allergen
      };

      let additiveId = editingAdditive?.id;

      if (additiveId) {
        await updateDoc(doc(db, 'food_additives', additiveId), {
          ...dataToSave,
          updated_at: serverTimestamp()
        });
      } else {
        const docRef = await addDoc(collection(db, 'food_additives'), {
          ...dataToSave,
          created_at: serverTimestamp()
        });
        additiveId = docRef.id;
      }

      // Sync limits
      if (additiveId) {
        // 1. Get current limits in DB for this additive
        const currentDbLimits = limits.filter(l => l.additive_id === additiveId);
        
        // 2. Identify limits to delete (those in DB but not in form)
        const limitsToDelete = currentDbLimits.filter(dl => !limitFormData.find(fl => fl.id === dl.id));
        for (const dl of limitsToDelete) {
          if (dl.id) await deleteDoc(doc(db, 'additive_limits', dl.id));
        }

        // 3. Update or Add limits from form
        for (const fl of limitFormData) {
          const limitData = {
            additive_id: additiveId,
            category_id: fl.category_id,
            max_level_mg_kg: fl.is_gmp ? 0 : Number(fl.max_level_mg_kg),
            is_gmp: !!fl.is_gmp,
            updated_at: serverTimestamp()
          };

          if (fl.id) {
            await updateDoc(doc(db, 'additive_limits', fl.id), limitData);
          } else {
            await addDoc(collection(db, 'additive_limits'), {
              ...limitData,
              created_at: serverTimestamp()
            });
          }
        }
      }

      setIsModalOpen(false);
    } catch (err) {
      console.error('Error saving food additive:', err);
      setError('שגיאה בשמירת הנתונים. נא לנסות שוב.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!additiveToDelete?.id) return;
    setIsDeleting(true);
    try {
      await deleteDoc(doc(db, 'food_additives', additiveToDelete.id));
      setAdditiveToDelete(null);
    } catch (error) {
      console.error('Error deleting food additive:', error);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-12" dir="rtl">
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-8 border-b border-stone-200 pb-12">
        <div className="space-y-4 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-xs font-bold uppercase tracking-wider">
            <Info className="w-3.5 h-3.5" />
            מילון תוספי מזון
          </div>
          <h2 className="text-5xl font-black text-stone-900 tracking-tight leading-none">תוספי מזון (E-Numbers)</h2>
          <p className="text-xl text-stone-500 font-medium leading-relaxed">
            מאגר מידע על תוספי מזון נפוצים, תפקידם הטכנולוגי והערות רגולטוריות.
          </p>
        </div>

        <div className="flex flex-wrap gap-4 w-full lg:w-auto items-center">
          <div className="flex-1 lg:flex-none bg-white border border-stone-200 p-4 rounded-[1.5rem] shadow-sm flex items-center gap-4 min-w-[160px]">
            <div className="w-12 h-12 bg-blue-50 rounded-2xl flex items-center justify-center shrink-0">
              <Info className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <p className="text-[10px] font-black text-stone-400 uppercase tracking-widest">סה"כ תוספים</p>
              <p className="text-2xl font-black text-stone-900 leading-none mt-1">{additives.length}</p>
            </div>
          </div>
          {isAdmin && (
            <button 
              onClick={() => handleOpenModal()}
              className="flex items-center gap-2 bg-stone-900 text-white px-8 py-4 rounded-2xl font-bold hover:bg-stone-800 transition-all shadow-lg shadow-stone-100"
            >
              <Plus className="w-5 h-5" />
              הוסף תוסף חדש
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative">
          <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-stone-400" />
          <input 
            type="text" 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="חפש לפי מספר E או שם..."
            className="w-full pr-12 pl-4 py-4 bg-white border border-stone-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition-all shadow-sm font-bold"
          />
        </div>
        <div className="relative min-w-[200px]">
          <Filter className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-stone-400" />
          <select 
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="w-full pr-12 pl-4 py-4 bg-white border border-stone-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition-all shadow-sm font-bold appearance-none"
          >
            <option value="all">כל הקטגוריות</option>
            {additiveCategories.map(cat => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
        </div>
      </div>

      {/* List */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        <AnimatePresence mode="popLayout">
          {filteredAdditives.map((additive) => (
            <motion.div
              layout
              key={additive.id}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className={`bg-white border rounded-[2rem] overflow-hidden transition-all duration-300 group ${
                expandedId === additive.id ? 'ring-2 ring-blue-500 shadow-xl' : 'border-stone-200 shadow-sm hover:shadow-md'
              }`}
            >
              <div 
                className="p-6 cursor-pointer"
                onClick={() => setExpandedId(expandedId === additive.id ? null : additive.id)}
              >
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-3">
                    <div className="px-3 py-1 bg-stone-900 text-white rounded-lg font-black text-sm">
                      {additive.e_number}
                    </div>
                    {additive.is_allergen && (
                      <div className="flex items-center gap-1 px-2 py-0.5 bg-red-50 text-red-600 rounded-md text-[10px] font-black uppercase border border-red-100">
                        <AlertTriangle className="w-3 h-3" />
                        אלרגן
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {isAdmin && (
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={(e) => { e.stopPropagation(); handleOpenModal(additive); }}
                          className="p-2 text-stone-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={(e) => { e.stopPropagation(); setAdditiveToDelete(additive); }}
                          className="p-2 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                    {expandedId === additive.id ? <ChevronUp className="text-stone-400" /> : <ChevronDown className="text-stone-400" />}
                  </div>
                </div>

                <h3 className="text-xl font-black text-stone-900 mb-1">{additive.name_he}</h3>
                <p className="text-sm text-stone-400 font-bold mb-4">{additive.name_en}</p>

                <div className="flex flex-wrap gap-2">
                  <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-black uppercase tracking-wider">
                    {additive.category_he}
                  </span>
                </div>
              </div>

              <AnimatePresence>
                {expandedId === additive.id && (
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: 'auto' }}
                    exit={{ height: 0 }}
                    className="overflow-hidden bg-stone-50 border-t border-stone-100"
                  >
                    <div className="p-6 space-y-4">
                      {additive.notes_he && (
                        <div className="space-y-2">
                          <p className="text-[10px] font-black text-stone-400 uppercase tracking-widest">הערות רגולטוריות</p>
                          <p className="text-sm text-stone-700 font-medium leading-relaxed bg-white p-3 rounded-xl border border-stone-200">
                            {additive.notes_he}
                          </p>
                        </div>
                      )}
                      
                      <div className="grid grid-cols-2 gap-4">
                        <div className="p-3 bg-white rounded-xl border border-stone-200">
                          <p className="text-[10px] font-black text-stone-400 uppercase tracking-widest mb-1">מספר INS</p>
                          <p className="font-bold text-stone-900">{additive.ins_number || additive.e_number.replace('E', '')}</p>
                        </div>
                        <div className="p-3 bg-white rounded-xl border border-stone-200">
                          <p className="text-[10px] font-black text-stone-400 uppercase tracking-widest mb-1">סטטוס אלרגן</p>
                          <div className="flex items-center gap-2">
                            {additive.is_allergen ? (
                              <>
                                <AlertCircle className="w-4 h-4 text-red-500" />
                                <span className="text-xs font-bold text-red-600">חובת סימון</span>
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                                <span className="text-xs font-bold text-emerald-600">ללא חובת סימון</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Additive Limits Display */}
                      <div className="space-y-2">
                        <p className="text-[10px] font-black text-stone-400 uppercase tracking-widest">מגבלות מינון (ML)</p>
                        <div className="bg-white rounded-xl border border-stone-200 overflow-hidden">
                          {limits.filter(l => l.additive_id === additive.id).length > 0 ? (
                            <table className="w-full text-right text-sm">
                              <thead className="bg-stone-50 border-b border-stone-100">
                                <tr>
                                  <th className="px-4 py-2 font-black text-stone-400 text-[10px]">קטגוריה</th>
                                  <th className="px-4 py-2 font-black text-stone-400 text-[10px]">מינון מקסימלי</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-stone-50">
                                {limits.filter(l => l.additive_id === additive.id).map(limit => (
                                  <tr key={limit.id}>
                                    <td className="px-4 py-2 font-bold text-stone-700">
                                      {categories.find(c => c.id === limit.category_id)?.category_name_he || 'קטגוריה לא ידועה'}
                                    </td>
                                    <td className="px-4 py-2 font-black text-stone-900">
                                      {limit.is_gmp ? 'GMP' : `${limit.max_level_mg_kg} mg/kg`}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          ) : (
                            <div className="p-4 text-center text-xs text-stone-400 font-bold">
                              לא הוגדרו מגבלות מינון לתוסף זה
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {filteredAdditives.length === 0 && (
        <div className="text-center py-20 bg-stone-50 rounded-[3rem] border-2 border-dashed border-stone-200">
          <Info className="w-12 h-12 text-stone-300 mx-auto mb-4" />
          <p className="text-xl text-stone-500 font-bold">לא נמצאו תוספי מזון התואמים לחיפוש</p>
        </div>
      )}

      {/* Add/Edit Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" dir="rtl">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="fixed inset-0 bg-stone-900/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-2xl bg-white rounded-[2.5rem] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            >
              <div className="p-8 border-b border-stone-100 flex items-center justify-between shrink-0 bg-white">
                <h3 className="text-xl font-black text-stone-900">
                  {editingAdditive ? 'עריכת תוסף מזון' : 'הוספת תוסף מזון חדש'}
                </h3>
                <button 
                  onClick={() => setIsModalOpen(false)} 
                  className="p-3 hover:bg-stone-50 rounded-2xl transition-all group"
                >
                  <X className="w-6 h-6 text-stone-400 group-hover:text-stone-900" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-8 space-y-6 bg-white">
                {error && (
                  <div className="p-4 bg-red-50 border border-red-100 rounded-2xl text-red-600 text-sm font-bold flex items-center gap-2">
                    <AlertCircle className="w-5 h-5 shrink-0" />
                    {error}
                  </div>
                )}
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="group">
                    <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">מספר E</label>
                    <input
                      required
                      type="text"
                      value={formData.e_number}
                      onChange={e => setFormData({ ...formData, e_number: e.target.value })}
                      className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 outline-none transition-all font-bold text-stone-900"
                      placeholder="לדוגמה: E202"
                    />
                  </div>
                  <div className="group">
                    <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">מספר INS (אופציונלי)</label>
                    <input
                      type="text"
                      value={formData.ins_number}
                      onChange={e => setFormData({ ...formData, ins_number: e.target.value })}
                      className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 outline-none transition-all font-bold text-stone-900"
                      placeholder="לדוגמה: 202"
                    />
                  </div>
                  <div className="group">
                    <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">שם בעברית</label>
                    <input
                      required
                      type="text"
                      value={formData.name_he}
                      onChange={e => setFormData({ ...formData, name_he: e.target.value })}
                      className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 outline-none transition-all font-bold text-stone-900"
                      placeholder="לדוגמה: פוטסיום סורבט"
                    />
                  </div>
                  <div className="group">
                    <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">שם באנגלית</label>
                    <input
                      type="text"
                      value={formData.name_en}
                      onChange={e => setFormData({ ...formData, name_en: e.target.value })}
                      className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 outline-none transition-all font-bold text-stone-900"
                      placeholder="לדוגמה: Potassium Sorbate"
                    />
                  </div>
                  <div className="group">
                    <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">קטגוריה</label>
                    <input
                      type="text"
                      value={formData.category_he}
                      onChange={e => setFormData({ ...formData, category_he: e.target.value })}
                      className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 outline-none transition-all font-bold text-stone-900"
                      placeholder="לדוגמה: משמר, מייצב..."
                    />
                  </div>
                  <div className="flex items-center gap-3 pt-6 px-2">
                    <input
                      type="checkbox"
                      id="is_allergen"
                      checked={formData.is_allergen}
                      onChange={e => setFormData({ ...formData, is_allergen: e.target.checked })}
                      className="w-6 h-6 rounded-lg text-blue-600 focus:ring-blue-500 border-stone-300"
                    />
                    <label htmlFor="is_allergen" className="text-sm font-bold text-stone-700 cursor-pointer">
                      האם נחשב אלרגן המחייב סימון?
                    </label>
                  </div>
                </div>

                <div className="group">
                  <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">הערות רגולטוריות</label>
                  <textarea
                    value={formData.notes_he}
                    onChange={e => setFormData({ ...formData, notes_he: e.target.value })}
                    className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 outline-none transition-all font-bold text-stone-900 min-h-[100px]"
                    placeholder="הערות לגבי שימוש, הגבלות וכו'..."
                  />
                </div>

                {/* Limits Editor in Modal */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between px-1">
                    <label className="block text-xs font-black text-stone-400 uppercase tracking-widest">מגבלות מינון לפי קטגוריה</label>
                    <button
                      type="button"
                      onClick={handleAddLimitRow}
                      className="flex items-center gap-1 text-xs font-black text-blue-600 hover:text-blue-700 transition-all"
                    >
                      <Plus className="w-3 h-3" />
                      הוסף מגבלה
                    </button>
                  </div>
                  
                  <div className="space-y-3">
                    {limitFormData.map((limit, index) => (
                      <div key={index} className="bg-stone-50 p-4 rounded-2xl border border-stone-100 flex flex-col gap-4">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest">מגבלה #{index + 1}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveLimitRow(index)}
                            className="p-1 text-stone-400 hover:text-red-600 transition-all"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="relative">
                            <select
                              value={limit.category_id}
                              onChange={e => handleLimitChange(index, 'category_id', e.target.value)}
                              className="w-full px-4 py-3 bg-white border border-stone-200 rounded-xl font-bold text-stone-900 appearance-none outline-none focus:ring-2 focus:ring-blue-500/20"
                            >
                              <option value="">בחר קטגוריה...</option>
                              {categories.map(c => (
                                <option key={c.id} value={c.id}>{c.category_name_he}</option>
                              ))}
                            </select>
                            <ChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400 pointer-events-none" />
                          </div>
                          
                          <div className="flex items-center gap-3">
                            <div className="flex-1 relative">
                              <input
                                type="number"
                                disabled={limit.is_gmp}
                                value={limit.max_level_mg_kg}
                                onChange={e => handleLimitChange(index, 'max_level_mg_kg', Number(e.target.value))}
                                className="w-full px-4 py-3 bg-white border border-stone-200 rounded-xl font-bold text-stone-900 outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-50"
                                placeholder="mg/kg"
                              />
                              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-black text-stone-400 uppercase tracking-widest">mg/kg</span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <input
                                type="checkbox"
                                id={`gmp-${index}`}
                                checked={limit.is_gmp}
                                onChange={e => handleLimitChange(index, 'is_gmp', e.target.checked)}
                                className="w-5 h-5 rounded text-blue-600 border-stone-300"
                              />
                              <label htmlFor={`gmp-${index}`} className="text-xs font-bold text-stone-600 cursor-pointer">GMP</label>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                    {limitFormData.length === 0 && (
                      <div className="text-center py-6 bg-stone-50 rounded-2xl border-2 border-dashed border-stone-100 text-stone-400 text-xs font-bold">
                        לא הוגדרו מגבלות לתוסף זה. לחץ על "הוסף מגבלה" כדי להגדיר.
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex justify-end gap-4 pt-4 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-8 py-4 text-stone-500 font-black hover:bg-stone-100 rounded-[1.25rem] transition-all text-sm uppercase tracking-widest"
                  >
                    ביטול
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-12 py-4 bg-blue-600 text-white font-black rounded-[1.25rem] hover:bg-blue-700 transition-all shadow-xl shadow-blue-200 flex items-center justify-center gap-3 text-sm uppercase tracking-widest disabled:opacity-50 min-w-[160px]"
                  >
                    {isSaving ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                    {isSaving ? 'שומר...' : 'שמור תוסף'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation */}
      <AnimatePresence>
        {additiveToDelete && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-sm" dir="rtl">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-8 text-center"
            >
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <Trash2 className="w-8 h-8 text-red-600" />
              </div>
              <h2 className="text-2xl font-bold text-stone-900 mb-2">מחיקת תוסף מזון</h2>
              <p className="text-stone-500 mb-8">
                האם אתה בטוח שברצונך למחוק את התוסף <span className="font-bold text-stone-900">"{additiveToDelete.e_number} - {additiveToDelete.name_he}"</span>? 
                פעולה זו אינה ניתנת לביטול.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setAdditiveToDelete(null)}
                  className="flex-1 px-6 py-3 bg-stone-100 text-stone-600 font-semibold rounded-2xl hover:bg-stone-200 transition-all"
                >
                  ביטול
                </button>
                <button
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="flex-1 px-6 py-3 bg-red-600 text-white font-semibold rounded-2xl hover:bg-red-700 transition-all active:scale-95 shadow-lg disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isDeleting ? <RefreshCw className="w-4 h-4 animate-spin" /> : 'מחק לצמיתות'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

