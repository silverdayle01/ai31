import React, { useState, useMemo, useEffect } from 'react';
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
  readOnly?: boolean;
}

export const FoodAdditivesManager: React.FC<FoodAdditivesManagerProps> = ({ 
  additives, 
  limits, 
  categories,
  isAdmin,
  readOnly = false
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

  const [isCleaning, setIsCleaning] = useState(false);
  const [isFixingRoles, setIsFixingRoles] = useState(false);

  useEffect(() => {
    // Automatic fix for roles: 'משמר' -> 'חומר משמר'
    if (isAdmin && additives.length > 0) {
      const needsFix = additives.filter(a => a.category_he === 'משמר');
      if (needsFix.length > 0) {
        const performAutoFix = async () => {
          console.log(`Auto-fixing ${needsFix.length} roles...`);
          for (const item of needsFix) {
            if (item.id) {
              await updateDoc(doc(db, 'food_additives', item.id), {
                category_he: 'חומר משמר',
                updated_at: serverTimestamp()
              });
            }
          }
        };
        performAutoFix();
      }
    }
  }, [additives, isAdmin]);

  const handleFixRoles = async () => {
    if (!isAdmin || isFixingRoles) return;
    
    const confirmFix = window.confirm('האם אתה בטוח שברצונך לשנות את כל התפקידים הטכנולוגיים מ-"משמר" ל-"חומר משמר"?');
    if (!confirmFix) return;

    setIsFixingRoles(true);
    try {
      const toUpdate = additives.filter(a => a.category_he === 'משמר');
      let count = 0;
      for (const item of toUpdate) {
        if (item.id) {
          await updateDoc(doc(db, 'food_additives', item.id), {
            category_he: 'חומר משמר',
            updated_at: serverTimestamp()
          });
          count++;
        }
      }
      alert(`העדכון הסתיים. שונו ${count} רשומות.`);
    } catch (err) {
      console.error('Error fixing roles:', err);
      alert('שגיאה בתהליך עדכון התפקידים.');
    } finally {
      setIsFixingRoles(false);
    }
  };

  const handleCleanDuplicates = async () => {
    if (!isAdmin || isCleaning) return;
    
    const confirmClean = window.confirm('האם אתה בטוח שברצונך למחוק תוספים כפולים? הפעולה תמחק רשומות בעלות מספר E זהה או שם זהה ותשאיר רק אחת לכל סוג.');
    if (!confirmClean) return;

    setIsCleaning(true);
    try {
      // Group by E-number and name
      const groups: Record<string, FoodAdditive[]> = {};
      
      additives.forEach(a => {
        const eKey = a.e_number?.trim().toUpperCase() || '';
        const nameKey = a.name_he?.trim().toLowerCase() || '';
        const key = `${eKey}|${nameKey}`;
        if (!groups[key]) groups[key] = [];
        groups[key].push(a);
      });

      let deletedCount = 0;
      
      for (const key in groups) {
        const items = groups[key];
        if (items.length > 1) {
          // Sort items: best first (most limits, then most fields)
          const sorted = [...items].sort((a, b) => {
            const aLimits = limits.filter(l => l.additive_id === a.id).length;
            const bLimits = limits.filter(l => l.additive_id === b.id).length;
            if (aLimits !== bLimits) return bLimits - aLimits;
            
            const aScore = [a.name_en, a.notes_he, a.ins_number].filter(Boolean).length;
            const bScore = [b.name_en, b.notes_he, b.ins_number].filter(Boolean).length;
            return bScore - aScore;
          });

          // Survivor is index 0
          const toDelete = sorted.slice(1);
          for (const item of toDelete) {
             if (item.id) {
               await deleteDoc(doc(db, 'food_additives', item.id));
               deletedCount++;
             }
          }
        }
      }

      alert(`הניקוי הסתיים. נמחקו ${deletedCount} רשומות כפולות. המגבלות נשמרו.`);
    } catch (err) {
      console.error('Error cleaning duplicates:', err);
      alert('שגיאה בתהליך הניקוי.');
    } finally {
      setIsCleaning(false);
    }
  };

  const additiveCategories = Array.from(new Set(additives.map(a => a.category_he).filter(Boolean))) as string[];

  const uniqueFilteredAdditives = useMemo(() => {
    // 1. First, search and filter by category
    const matches = additives.filter(a => {
      const matchesSearch = 
        a.e_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
        a.name_he.toLowerCase().includes(searchTerm.toLowerCase()) ||
        a.name_en?.toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesCategory = filterCategory === 'all' || a.category_he === filterCategory;
      return matchesSearch && matchesCategory;
    });

    // 2. Group by E-number and Name to find duplicates
    const groups: Record<string, FoodAdditive[]> = {};
    matches.forEach(a => {
      const eKey = a.e_number.trim().toUpperCase();
      const nKey = a.name_he.trim().toLowerCase();
      const iden = `${eKey}|${nKey}`;
      if (!groups[iden]) groups[iden] = [];
      groups[iden].push(a);
    });

    // 3. For each group, pick the "best" representative
    // Best = has most limits, then has most fields filled
    return Object.values(groups).map(group => {
      if (group.length === 1) return group[0];
      
      return group.sort((a, b) => {
        const aLimits = limits.filter(l => l.additive_id === a.id).length;
        const bLimits = limits.filter(l => l.additive_id === b.id).length;
        if (aLimits !== bLimits) return bLimits - aLimits;
        
        // Tie breaker: most fields
        const aScore = [a.name_en, a.notes_he, a.ins_number].filter(Boolean).length;
        const bScore = [b.name_en, b.notes_he, b.ins_number].filter(Boolean).length;
        return bScore - aScore;
      })[0];
    }).sort((a, b) => a.e_number.localeCompare(b.e_number, undefined, { numeric: true }));
  }, [additives, limits, searchTerm, filterCategory]);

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
    <div className="flex flex-col h-full bg-white" dir="rtl">
      {/* Header Controls */}
      <div className="p-6 border-b border-stone-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 bg-stone-50/30">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600">
            <Info className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-black text-stone-900 tracking-tight">מילון תוספי מזון (E-Numbers)</h2>
            <p className="text-xs text-stone-400 font-bold uppercase tracking-widest mt-0.5">ניהול הגבלות מינון וסימון</p>
          </div>
        </div>

        <div className="p-6 flex flex-col gap-4 border-b border-stone-100 bg-stone-50/50">
          <div className="relative h-12 w-full">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
            <input 
              type="text" 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full h-full pr-10 pl-4 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all font-bold text-sm shadow-sm"
              placeholder="חפש תוסף..."
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative h-11 min-w-[240px]">
              <Filter className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
              <select 
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="w-full h-full pr-10 pl-4 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all font-bold text-sm appearance-none cursor-pointer"
              >
                <option value="all">כל התפקידים הטכנולוגיים</option>
                {additiveCategories.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
            <ChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400 pointer-events-none" />
            
            {!readOnly && (
              <div className="flex items-center gap-2 ml-auto">
                {isAdmin && (
                <>
                  <button 
                    onClick={handleCleanDuplicates}
                    disabled={isCleaning}
                    title="נקה כפילויות"
                    className="h-11 px-4 bg-white border border-stone-200 text-stone-600 rounded-xl font-bold hover:bg-stone-50 transition-all text-sm flex items-center justify-center shadow-sm disabled:opacity-50"
                  >
                    {isCleaning ? <RefreshCw className="w-4 h-4 animate-spin text-blue-600" /> : <RefreshCw className="w-4 h-4" />}
                  </button>
                </>
              )}
              <button 
                onClick={() => handleOpenModal()}
                className="h-11 px-6 bg-stone-900 text-white rounded-xl font-bold hover:bg-stone-800 transition-all text-sm flex items-center gap-2 shadow-lg shadow-stone-200"
              >
                <Plus className="w-4 h-4" />
                הוסף תוסף
              </button>
            </div>
          )}
        </div>
      </div>
      </div>

      {/* Main Table Content */}
      <div className="flex-1 overflow-x-auto">
        <table className="w-full text-right border-collapse min-w-[1000px]">
          <thead className="sticky top-0 bg-white z-10">
            <tr className="border-b border-stone-100">
              <th className="px-6 py-4 text-[11px] font-black text-stone-400 uppercase tracking-widest">מספר E</th>
              <th className="px-6 py-4 text-[11px] font-black text-stone-400 uppercase tracking-widest">שם התוסף</th>
              <th className="px-6 py-4 text-[11px] font-black text-stone-400 uppercase tracking-widest">תפקיד טכנולוגי</th>
              <th className="px-6 py-4 text-[11px] font-black text-stone-400 uppercase tracking-widest text-center">אלרגן</th>
              <th className="px-6 py-4 text-[11px] font-black text-stone-400 uppercase tracking-widest text-center">מגבלות</th>
              <th className="px-6 py-4 text-[11px] font-black text-stone-400 uppercase tracking-widest text-left">פעולות</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-50">
            {uniqueFilteredAdditives.map((additive) => (
              <React.Fragment key={additive.id}>
                <tr 
                  className={`hover:bg-stone-50/50 transition-colors group cursor-pointer ${expandedId === additive.id ? 'bg-blue-50/30' : ''}`}
                  onClick={() => setExpandedId(expandedId === additive.id ? null : additive.id)}
                >
                  <td className="px-6 py-4">
                    <div className="px-2 py-1 bg-stone-900 text-white rounded font-black text-xs inline-block">
                      {additive.e_number}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <p className="font-bold text-stone-900">{additive.name_he}</p>
                    <p className="text-[10px] text-stone-400 font-bold uppercase tracking-wide">{additive.name_en}</p>
                  </td>
                  <td className="px-6 py-4">
                    <span className="px-2.5 py-1 bg-blue-50 text-blue-700 rounded-md text-[10px] font-black uppercase tracking-tight">
                      {additive.category_he}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-center">
                    {additive.is_allergen ? (
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-red-50 text-red-700 rounded-full text-[10px] font-black border border-red-100">
                        <AlertTriangle className="w-3 h-3" />
                        כן
                      </div>
                    ) : (
                      <span className="text-stone-300">-</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-center">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-stone-100 text-stone-600 rounded-full text-xs font-bold ring-1 ring-inset ring-stone-200/50">
                      {limits.filter(l => {
                        const additiveRecord = additives.find(a => a.id === l.additive_id);
                        return additiveRecord?.e_number === additive.e_number;
                      }).length}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-left">
                    <div className="flex justify-end items-center gap-3">
                      {!readOnly && (
                        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button 
                            onClick={(e) => { e.stopPropagation(); handleOpenModal(additive); }}
                            className="p-2 text-stone-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={(e) => { e.stopPropagation(); setAdditiveToDelete(additive); }}
                            className="p-2 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                      <ChevronDown className={`w-4 h-4 text-stone-300 transition-transform duration-300 ${expandedId === additive.id ? 'rotate-180' : ''}`} />
                    </div>
                  </td>
                </tr>
                {expandedId === additive.id && (
                  <tr>
                    <td colSpan={6} className="px-12 py-8 bg-stone-50/50 border-b border-stone-100 shadow-inner">
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                        {/* Regulation Notes */}
                        <div className="space-y-4">
                          <h4 className="text-[10px] font-black text-stone-400 uppercase tracking-[0.2em] flex items-center gap-2">
                            <Info className="w-3 h-3" />
                            מידע רגולטורי
                          </h4>
                          <div className="bg-white p-4 rounded-2xl border border-stone-200 space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                              <div className="p-3 bg-stone-50 rounded-xl">
                                <p className="text-[9px] font-black text-stone-400 uppercase mb-1">מספר INS</p>
                                <p className="font-bold text-stone-900">{additive.ins_number || additive.e_number.replace('E', '')}</p>
                              </div>
                              <div className="p-3 bg-stone-50 rounded-xl">
                                <p className="text-[9px] font-black text-stone-400 uppercase mb-1">חובת סימון</p>
                                <p className="font-bold text-stone-900">{additive.is_allergen ? 'כן' : 'לא'}</p>
                              </div>
                            </div>
                            {additive.notes_he && (
                              <div className="pt-2">
                                <p className="text-[9px] font-black text-stone-400 uppercase mb-2">הערות שימוש</p>
                                <p className="text-sm text-stone-700 font-medium leading-relaxed">{additive.notes_he}</p>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Limits Table */}
                        <div className="space-y-4">
                          <h4 className="text-[10px] font-black text-stone-400 uppercase tracking-[0.2em] flex items-center gap-2">
                            <AlertCircle className="w-3 h-3" />
                            מגבלות מינון (ML)
                          </h4>
                          <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
                            {(() => {
                              const additiveLimits = limits.filter(l => {
                                const additiveRecord = additives.find(a => a.id === l.additive_id);
                                return additiveRecord?.e_number === additive.e_number;
                              });

                              if (additiveLimits.length > 0) {
                                return (
                                  <table className="w-full text-right text-xs">
                                    <thead className="bg-stone-50 border-b border-stone-100">
                                      <tr>
                                        <th className="px-4 py-3 font-black text-stone-400 uppercase tracking-widest text-[9px]">קטגוריית מזון</th>
                                        <th className="px-4 py-3 font-black text-stone-400 uppercase tracking-widest text-[9px] text-center">מינון מקסימלי</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-stone-50">
                                      {additiveLimits.map((limit, lIdx) => (
                                        <tr key={limit.id || `limit-${lIdx}`}>
                                          <td className="px-4 py-3 font-bold text-stone-700">
                                            {categories.find(c => c.id === limit.category_id)?.category_name_he || 'כללי'}
                                          </td>
                                          <td className="px-4 py-3 font-black text-stone-900 text-center">
                                            {limit.is_gmp ? (
                                              <span className="px-2 py-0.5 bg-emerald-50 text-emerald-600 rounded">Good Manufacturing Practice</span>
                                            ) : (
                                              `${limit.max_level_mg_kg} mg/kg`
                                            )}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                );
                              }
                              return (
                                <div className="p-8 text-center text-xs text-stone-400 font-bold italic">
                                  לא נמצאו מגבלות ספציפיות במאגר
                                </div>
                              );
                            })()}
                          </div>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>

        {uniqueFilteredAdditives.length === 0 && (
          <div className="p-20 text-center">
            <div className="w-16 h-16 bg-stone-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Info className="w-8 h-8 text-stone-200" />
            </div>
            <p className="text-stone-500 font-bold">לא נמצאו תוספים העונים לחיפוש</p>
          </div>
        )}
      </div>

      {uniqueFilteredAdditives.length === 0 && (
        <div className="text-center py-20 bg-stone-50 rounded-[3rem] border-2 border-dashed border-stone-200">
          <Info className="w-12 h-12 text-stone-300 mx-auto mb-4" />
          <p className="text-xl text-stone-500 font-bold">לא נמצאו תוספי מזון התואמים לחיפוש</p>
        </div>
      )}

      {/* Add/Edit Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] bg-stone-900/40 backdrop-blur-sm overflow-hidden flex items-center justify-center p-4 outline-none" dir="rtl">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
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
                    <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">תפקיד טכנולוגי</label>
                    <input
                      type="text"
                      value={formData.category_he}
                      onChange={e => setFormData({ ...formData, category_he: e.target.value })}
                      className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 outline-none transition-all font-bold text-stone-900"
                      placeholder="לדוגמה: חומר משמר, ממתיק..."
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
                  <label className="block text-[11px] font-black text-stone-400 uppercase mb-2 px-1 leading-tight">הערות רגולטוריות</label>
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
          <div className="fixed inset-0 z-[110] bg-stone-900/40 backdrop-blur-sm overflow-hidden flex items-center justify-center p-4" dir="rtl">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl p-8 text-center"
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

