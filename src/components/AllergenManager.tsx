import React, { useState } from 'react';
import { 
  AlertTriangle, 
  Search, 
  Plus, 
  Edit2, 
  Trash2, 
  X, 
  Save, 
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Info,
  CheckCircle2,
  AlertCircle,
  Tag,
  Layers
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
import { AllergenMaster, AllergenKeyword } from '../types';
import { ALLERGEN_SUB_ITEMS } from '../constants/allergens';
import {
  MaintenanceGroupContext,
  saveMaintenanceRecord,
  deleteMaintenanceRecord
} from '../utils/groupMaintenance';

interface AllergenManagerProps {
  allergens: AllergenMaster[];
  keywords: AllergenKeyword[];
  isAdmin: boolean;
  readOnly?: boolean;
  groupContext?: MaintenanceGroupContext;
}

export const AllergenManager: React.FC<AllergenManagerProps> = ({ 
  allergens, 
  keywords, 
  isAdmin,
  readOnly = false,
  groupContext
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAllergen, setEditingAllergen] = useState<AllergenMaster | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isKeywordModalOpen, setIsKeywordModalOpen] = useState(false);
  const [editingKeyword, setEditingKeyword] = useState<AllergenKeyword | null>(null);
  const [selectedAllergenId, setSelectedAllergenId] = useState<string | null>(null);

  const [allergenFormData, setAllergenFormData] = useState<Partial<AllergenMaster>>({
    name_he: '',
    name_en: '',
    name_ar: '',
    eu_ref_code: 'Annex II',
    is_active: true
  });

  const [keywordFormData, setKeywordFormData] = useState<Partial<AllergenKeyword>>({
    keyword: '',
    is_exemption: false,
    notes: ''
  });

  const filteredAllergens = allergens.filter(a => 
    a.name_he.toLowerCase().includes(searchTerm.toLowerCase()) ||
    a.name_en.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleOpenAllergenModal = (allergen?: AllergenMaster) => {
    setError(null);
    if (allergen) {
      setEditingAllergen(allergen);
      setAllergenFormData({ ...allergen });
    } else {
      setEditingAllergen(null);
      setAllergenFormData({
        name_he: '',
        name_en: '',
        name_ar: '',
        eu_ref_code: 'Annex II',
        is_active: true
      });
    }
    setIsModalOpen(true);
  };

  const handleOpenKeywordModal = (allergenId: string, keyword?: AllergenKeyword) => {
    setSelectedAllergenId(allergenId);
    if (keyword) {
      setEditingKeyword(keyword);
      setKeywordFormData({ ...keyword });
    } else {
      setEditingKeyword(null);
      setKeywordFormData({
        keyword: '',
        is_exemption: false,
        notes: ''
      });
    }
    setIsKeywordModalOpen(true);
  };

  const handleSaveAllergen = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSaving(true);
    try {
      await saveMaintenanceRecord('allergens_master', allergenFormData, editingAllergen as any, groupContext);
      setIsModalOpen(false);
    } catch (err: any) {
      setError(err?.message || 'שגיאה בשמירת האלרגן');
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveKeyword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAllergenId) return;
    setIsSaving(true);
    try {
      await saveMaintenanceRecord(
        'allergen_keywords',
        { ...keywordFormData, allergen_id: selectedAllergenId },
        editingKeyword as any,
        groupContext
      );
      setIsKeywordModalOpen(false);
    } catch (err: any) {
      setError(err?.message || 'שגיאה בשמירת מילת המפתח');
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteKeyword = async (id: string) => {
    if (!confirm('האם למחוק מילת מפתח זו?')) return;
    try {
      const target = keywords.find(k => k.id === id) || { id };
      await deleteMaintenanceRecord('allergen_keywords', target as any, groupContext);
    } catch (err: any) {
      setError(err?.message || 'לא ניתן למחוק מילת מפתח בסיסית של המערכת.');
      console.error(err);
    }
  };

  return (
    <div className="flex flex-col h-full bg-white" dir="rtl">
      {/* Header Controls */}
      <div className="p-6 border-b border-stone-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 bg-stone-50/30">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center text-red-600">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-black text-stone-900 tracking-tight">ניהול אלרגנים</h2>
            <p className="text-xs text-stone-400 font-bold uppercase tracking-widest mt-0.5">קטגוריות ומילות מפתח לזיהוי</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="flex-1 md:flex-none relative h-11 min-w-[240px]">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
            <input 
              type="text" 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full h-full pr-10 pl-4 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none transition-all font-bold text-sm shadow-sm"
              placeholder="חפש אלרגן..."
            />
          </div>
          
          {!readOnly && (
            <button 
              onClick={() => handleOpenAllergenModal()}
              className="h-11 px-6 bg-stone-900 text-white rounded-xl font-bold hover:bg-stone-800 transition-all text-sm flex items-center gap-2 shadow-lg shadow-stone-200"
            >
              <Plus className="w-4 h-4" />
              הוסף אלרגן
            </button>
          )}
        </div>
      </div>

      {/* Main Table Content */}
      <div className="flex-1 overflow-x-auto">
        <table className="w-full text-right border-collapse min-w-[800px]">
          <thead className="sticky top-0 bg-white z-10">
            <tr className="border-b border-stone-100">
              <th className="px-6 py-4 text-[11px] font-black text-stone-400 uppercase tracking-widest">אלרגן</th>
              <th className="px-6 py-4 text-[11px] font-black text-stone-400 uppercase tracking-widest text-center">קוד EU</th>
              <th className="px-6 py-4 text-[11px] font-black text-stone-400 uppercase tracking-widest text-center">מילות מפתח</th>
              <th className="px-6 py-4 text-[11px] font-black text-stone-400 uppercase tracking-widest text-center">סטטוס</th>
              <th className="px-6 py-4 text-[11px] font-black text-stone-400 uppercase tracking-widest text-left">פעולות</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-50">
            {filteredAllergens.map((allergen, index) => (
              <React.Fragment key={allergen.id || `allergen-${index}`}>
                <tr 
                  className={`hover:bg-stone-50/50 transition-colors group cursor-pointer ${expandedId === allergen.id ? 'bg-red-50/30' : ''}`}
                  onClick={() => setExpandedId(expandedId === allergen.id ? null : (allergen.id || null))}
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-red-100/50 text-red-600 rounded-lg flex items-center justify-center font-black text-xs">
                        {allergen.eu_ref_code.split(' ').pop()}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-stone-900">{allergen.name_he}</p>
                          {allergen.id && ALLERGEN_SUB_ITEMS[allergen.id] && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-50 text-amber-800 border border-amber-200/80 rounded-md text-[10px] font-bold">
                              <Layers className="w-2.5 h-2.5 text-amber-600" />
                              {ALLERGEN_SUB_ITEMS[allergen.id].length} תתי-אלרגנים
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-stone-400 font-bold uppercase tracking-wide">{allergen.name_en}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-center">
                    <span className="text-xs font-mono font-bold text-stone-600 bg-stone-100 px-2 py-1 rounded">
                      {allergen.eu_ref_code}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-center">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-stone-100 text-stone-600 rounded-full text-xs font-bold ring-1 ring-inset ring-stone-200/50">
                      <Tag className="w-3 h-3" />
                      {keywords.filter(k => k.allergen_id === allergen.id).length}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-center">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest ${
                      allergen.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                    }`}>
                      {allergen.is_active ? 'פעיל' : 'לא פעיל'}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex justify-end items-center gap-3">
                      {!readOnly && (
                        <div className="flex gap-1">
                          <button 
                            onClick={(e) => { e.stopPropagation(); handleOpenAllergenModal(allergen); }}
                            className="p-2 text-stone-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                      <ChevronDown className={`w-4 h-4 text-stone-300 transition-transform duration-300 ${expandedId === allergen.id ? 'rotate-180' : ''}`} />
                    </div>
                  </td>
                </tr>
                {expandedId === allergen.id && (
                  <tr>
                    <td colSpan={5} className="px-12 py-6 bg-stone-50/50 border-b border-stone-100 shadow-inner">
                      {/* Official Sub-Allergens (Annex II) */}
                      {allergen.id && ALLERGEN_SUB_ITEMS[allergen.id] && ALLERGEN_SUB_ITEMS[allergen.id].length > 0 && (
                        <div className="mb-6 bg-white p-5 rounded-2xl border border-stone-200 shadow-xs">
                          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-3.5">
                            <h4 className="text-xs font-black text-stone-900 flex items-center gap-2">
                              <Layers className="w-4 h-4 text-amber-600" />
                              <span>תתי-אלרגנים רשמיים (Annex II EU 1169 / ת"י 1145)</span>
                              <span className="text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                                {ALLERGEN_SUB_ITEMS[allergen.id].length} פריטים מוגדרים
                              </span>
                            </h4>
                            <span className="text-[10px] text-stone-500 font-bold bg-stone-50 px-2.5 py-1 rounded-lg border border-stone-200">
                              ניתן לסמן את כל הקבוצה או תתי-אלרגנים ספציפיים בהגדרות מפעל/קו ייצור
                            </span>
                          </div>
                          
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
                            {ALLERGEN_SUB_ITEMS[allergen.id].map(sub => (
                              <div key={sub.id} className="p-3 rounded-xl border border-stone-150 bg-stone-50/70 hover:bg-stone-50 transition-colors flex items-center justify-between gap-2">
                                <div className="space-y-0.5 min-w-0">
                                  <span className="font-extrabold text-xs text-stone-900 block truncate">{sub.name_he}</span>
                                  <span className="text-[10px] text-stone-400 font-bold block truncate uppercase">{sub.name_en}</span>
                                </div>
                                <span className="text-[10px] font-mono font-bold bg-white text-stone-600 border border-stone-200 px-2 py-0.5 rounded shrink-0">
                                  {sub.eu_ref_code}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between mb-4">
                        <h4 className="text-[10px] font-black text-stone-400 uppercase tracking-[0.2em] flex items-center gap-2">
                          <Tag className="w-3 h-3" />
                          מילות מפתח לזיהוי אוטומטי
                        </h4>
                        {!readOnly && (
                          <button 
                            onClick={() => handleOpenKeywordModal(allergen.id!)}
                            className="h-8 px-4 bg-white border border-stone-200 text-red-600 rounded-lg font-bold text-xs hover:bg-red-50 hover:border-red-100 transition-all flex items-center gap-1.5"
                          >
                            <Plus className="w-3 h-3" />
                            הוסף מילה
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                        {keywords.filter(k => k.allergen_id === allergen.id).map((keyword, kIndex) => (
                          <div 
                            key={keyword.id || `keyword-${kIndex}`}
                            className={`p-3 rounded-xl border bg-white flex justify-between items-center group transition-all hover:shadow-sm ${
                              keyword.is_exemption ? 'border-emerald-100' : 'border-stone-100'
                            }`}
                          >
                            <div className="flex flex-col gap-1">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-stone-800 text-sm">{keyword.keyword}</span>
                                {keyword.is_exemption && (
                                  <span className="px-1.5 py-0.5 bg-emerald-50 text-emerald-600 text-[8px] font-black rounded-md border border-emerald-100 uppercase leading-none">
                                    החרגה
                                  </span>
                                )}
                              </div>
                              {keyword.notes && (
                                <p className="text-[10px] text-stone-400 font-medium leading-tight line-clamp-1 italic">{keyword.notes}</p>
                              )}
                            </div>
                            {!readOnly && (
                              <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button 
                                  onClick={() => handleOpenKeywordModal(allergen.id!, keyword)}
                                  className="p-1 text-stone-400 hover:text-blue-600 rounded"
                                >
                                  <Edit2 className="w-3 h-3" />
                                </button>
                                <button 
                                  onClick={() => handleDeleteKeyword(keyword.id!)}
                                  className="p-1 text-stone-400 hover:text-red-600 rounded"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                        {keywords.filter(k => k.allergen_id === allergen.id).length === 0 && (
                          <div className="col-span-full py-4 text-center text-stone-400 text-[10px] font-bold border border-dashed border-stone-200 rounded-xl">
                            לא הוגדרו מילות מפתח
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>

        {filteredAllergens.length === 0 && (
          <div className="p-20 text-center">
            <div className="w-16 h-16 bg-stone-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-8 h-8 text-stone-200" />
            </div>
            <p className="text-stone-500 font-bold">לא נמצאו אלרגנים התואמים לחיפוש</p>
          </div>
        )}
      </div>

      {/* Allergen Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] bg-stone-900/40 backdrop-blur-sm overflow-hidden flex items-center justify-center p-4" dir="rtl">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }} 
              animate={{ opacity: 1, scale: 1, y: 0 }} 
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-lg bg-white rounded-[2rem] shadow-2xl p-8 overflow-y-auto max-h-[90vh]"
            >
              <h3 className="text-2xl font-black text-stone-900 mb-8">{editingAllergen ? 'עריכת אלרגן' : 'הוספת אלרגן'}</h3>
              <form onSubmit={handleSaveAllergen} className="space-y-6">
                <div className="space-y-4">
                  <div>
                    <label className="block text-[11px] font-black text-stone-400 uppercase mb-2 leading-tight">שם בעברית</label>
                    <input 
                      required
                      type="text" 
                      value={allergenFormData.name_he}
                      onChange={e => setAllergenFormData({...allergenFormData, name_he: e.target.value})}
                      className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-2xl focus:bg-white focus:border-red-500/20 outline-none font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-stone-400 uppercase tracking-widest mb-2">שם באנגלית</label>
                    <input 
                      required
                      type="text" 
                      value={allergenFormData.name_en}
                      onChange={e => setAllergenFormData({...allergenFormData, name_en: e.target.value})}
                      className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-2xl focus:bg-white focus:border-red-500/20 outline-none font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-stone-400 uppercase tracking-widest mb-2">שם בערבית</label>
                    <input 
                      type="text" 
                      value={allergenFormData.name_ar}
                      onChange={e => setAllergenFormData({...allergenFormData, name_ar: e.target.value})}
                      className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-2xl focus:bg-white focus:border-red-500/20 outline-none font-bold"
                      dir="rtl"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-black text-stone-400 uppercase mb-2 leading-tight">קוד ייחוס (EU Reference)</label>
                    <input 
                      type="text" 
                      value={allergenFormData.eu_ref_code}
                      onChange={e => setAllergenFormData({...allergenFormData, eu_ref_code: e.target.value})}
                      className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-2xl focus:bg-white focus:border-red-500/20 outline-none font-bold"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-3 pt-4">
                  <button type="button" onClick={() => setIsModalOpen(false)} className="px-6 py-3 font-bold text-stone-400 hover:text-stone-900 transition-all">ביטול</button>
                  <button type="submit" disabled={isSaving} className="px-10 py-4 bg-red-600 text-white font-black rounded-2xl hover:bg-red-700 transition-all flex items-center gap-2">
                    {isSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    שמור אלרגן
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Keyword Modal */}
      <AnimatePresence>
        {isKeywordModalOpen && (
          <div className="fixed inset-0 z-[101] bg-stone-900/40 backdrop-blur-sm overflow-hidden flex items-center justify-center p-4" dir="rtl">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }} 
              animate={{ opacity: 1, scale: 1, y: 0 }} 
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md bg-white rounded-[2rem] shadow-2xl p-8"
            >
              <h3 className="text-2xl font-black text-stone-900 mb-8">{editingKeyword ? 'עריכת מילת מפתח' : 'הוספת מילת מפתח'}</h3>
              <form onSubmit={handleSaveKeyword} className="space-y-6">
                <div className="space-y-4">
                  <div>
                    <label className="block text-[11px] font-black text-stone-400 uppercase mb-2 leading-tight">מילה לחיפוש</label>
                    <input 
                      required
                      type="text" 
                      value={keywordFormData.keyword}
                      onChange={e => setKeywordFormData({...keywordFormData, keyword: e.target.value})}
                      className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-2xl focus:bg-white focus:border-red-500/20 outline-none font-bold"
                      placeholder="למשל: קזאין"
                    />
                  </div>
                  <div className="flex items-center gap-3 py-2">
                    <input 
                      type="checkbox" 
                      id="is_exemption"
                      checked={keywordFormData.is_exemption}
                      onChange={e => setKeywordFormData({...keywordFormData, is_exemption: e.target.checked})}
                      className="w-5 h-5 rounded border-stone-300 text-red-600 focus:ring-red-500"
                    />
                    <label htmlFor="is_exemption" className="text-sm font-bold text-stone-700 cursor-pointer">האם זו החרגה (פטור מסימון)?</label>
                  </div>
                  <div>
                    <label className="block text-[11px] font-black text-stone-400 uppercase mb-2 leading-tight">הערות / הסבר</label>
                    <textarea 
                      value={keywordFormData.notes}
                      onChange={e => setKeywordFormData({...keywordFormData, notes: e.target.value})}
                      className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-2xl focus:bg-white focus:border-red-500/20 outline-none font-bold min-h-[100px]"
                      placeholder="למשל: סירופ גלוקוז מבוסס חיטה פטור"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-3 pt-4">
                  <button type="button" onClick={() => setIsKeywordModalOpen(false)} className="px-6 py-3 font-bold text-stone-400 hover:text-stone-900 transition-all">ביטול</button>
                  <button type="submit" disabled={isSaving} className="px-10 py-4 bg-stone-900 text-white font-black rounded-2xl hover:bg-stone-800 transition-all flex items-center gap-2">
                    {isSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    שמור מילה
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
