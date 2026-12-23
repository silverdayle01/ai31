import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Search, 
  Edit2, 
  Trash2, 
  X, 
  Save, 
  RefreshCw,
  ChevronDown,
  Info,
  Scale,
  Database,
  AlertCircle,
  Wifi,
  WifiOff
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  collection, 
  query, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  serverTimestamp,
  orderBy,
  writeBatch,
  getDocFromServer
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import { CookingFactor } from '../types';
import DEFAULT_COOKING_FACTORS from '../constants/cooking_factors.json';
import {
  MaintenanceGroupContext,
  MergedMaintenanceMeta,
  saveMaintenanceRecord,
  deleteMaintenanceRecord
} from '../utils/groupMaintenance';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: any;
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errorMessage = error instanceof Error ? error.message : String(error);
  const errInfo: FirestoreErrorInfo = {
    error: errorMessage,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
    },
    operationType,
    path
  };
  console.error('Firestore Error in CookingFactors:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

interface CookingFactorsManagerProps {
  isOpen: boolean;
  onClose: () => void;
  readOnly?: boolean;
  factorsProp?: (CookingFactor & MergedMaintenanceMeta)[];
  groupContext?: MaintenanceGroupContext;
}

export const CookingFactorsManager: React.FC<CookingFactorsManagerProps> = ({ 
  isOpen, 
  onClose,
  readOnly = false,
  factorsProp,
  groupContext
}) => {
  const [localFactors, setLocalFactors] = useState<(CookingFactor & MergedMaintenanceMeta)[]>([]);
  const factors = factorsProp !== undefined ? factorsProp : localFactors;
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingFactor, setEditingFactor] = useState<(CookingFactor & MergedMaintenanceMeta) | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(false);
  const [factorToDelete, setFactorToDelete] = useState<(CookingFactor & MergedMaintenanceMeta) | null>(null);

  const [formData, setFormData] = useState<Partial<CookingFactor>>({
    process_name_he: '',
    process_name_en: '',
    yield_factor: 1,
    category: '',
    description: ''
  });

  useEffect(() => {
    if (factorsProp !== undefined) return;
    const testConnection = async () => {
      try {
        await getDocFromServer(doc(db, '_connection_test_', 'ping'));
        setIsOffline(false);
      } catch (err: any) {
        if (err?.message?.includes('offline') || err?.code === 'unavailable') {
          setIsOffline(true);
        } else {
          setIsOffline(false);
        }
      }
    };
    testConnection();

    const q = query(collection(db, 'cooking_factors'), orderBy('process_name_he'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as CookingFactor));
      
      const uniqueFactors: CookingFactor[] = [];
      const seenNames = new Set<string>();
      
      data.forEach(factor => {
        if (!seenNames.has(factor.process_name_he)) {
          seenNames.add(factor.process_name_he);
          uniqueFactors.push(factor);
        }
      });
      
      setLocalFactors(uniqueFactors);
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'cooking_factors');
    });
    return () => unsubscribe();
  }, [factorsProp !== undefined]);

  const handleOpenModal = (factor?: CookingFactor) => {
    setError(null);
    if (factor) {
      setEditingFactor(factor);
      setFormData({
        process_name_he: factor.process_name_he || '',
        process_name_en: factor.process_name_en || '',
        yield_factor: factor.yield_factor ?? 1,
        category: factor.category || '',
        description: factor.description || ''
      });
    } else {
      setEditingFactor(null);
      setFormData({
        process_name_he: '',
        process_name_en: '',
        yield_factor: 1,
        category: '',
        description: ''
      });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    
    if (!formData.process_name_he) {
      setError('נא להזין שם תהליך בעברית');
      return;
    }
    
    if (formData.yield_factor === undefined || isNaN(formData.yield_factor)) {
      setError('נא להזין מקדם יבול תקין');
      return;
    }

    setIsSaving(true);
    try {
      const dataToSave = {
        process_name_he: formData.process_name_he,
        process_name_en: formData.process_name_en || '',
        yield_factor: Number(formData.yield_factor),
        category: formData.category || '',
        description: formData.description || ''
      };

      await saveMaintenanceRecord('cooking_factors', dataToSave, editingFactor, groupContext);
      setIsModalOpen(false);
    } catch (err: any) {
      console.error('Error saving cooking factor:', err);
      setError(err?.message || 'שגיאה בשמירת הנתונים. נא לנסות שוב.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!factorToDelete?.id) return;
    setIsDeleting(true);
    setError(null);
    try {
      await deleteMaintenanceRecord('cooking_factors', factorToDelete, groupContext);
      setFactorToDelete(null);
    } catch (err: any) {
      console.error('Error deleting cooking factor:', err);
      setError(err?.message || 'לא ניתן למחוק פריט זה.');
      setFactorToDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const seedDefaultFactors = async () => {
    if (isSeeding) return;
    setIsSeeding(true);
    try {
      const batch = writeBatch(db);
      const DEFAULT_FACTORS = DEFAULT_COOKING_FACTORS;

      const existingNames = new Set(factors.map(f => f.process_name_he));
      const factorsToAdd = DEFAULT_FACTORS.filter(f => !existingNames.has(f.process_name_he));

      if (factorsToAdd.length === 0) {
        setError('כל המקדמים כבר קיימים במערכת');
        setIsSeeding(false);
        return;
      }

      factorsToAdd.forEach(factor => {
        const newDocRef = doc(collection(db, 'cooking_factors'));
        batch.set(newDocRef, {
          ...factor,
          created_at: serverTimestamp()
        });
      });

      await batch.commit();
      setError(null);
    } catch (err) {
      console.error('Error seeding cooking factors:', err);
      handleFirestoreError(err, OperationType.WRITE, 'cooking_factors');
    } finally {
      setIsSeeding(false);
    }
  };

  const clearAllFactors = async () => {
    if (!window.confirm('האם אתה בטוח שברצונך למחוק את כל המקדמים?')) return;
    setIsDeleting(true);
    try {
      const batch = writeBatch(db);
      factors.forEach(f => {
        batch.delete(doc(db, 'cooking_factors', f.id));
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'cooking_factors');
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredFactors = factors.filter(f => 
    f.process_name_he.toLowerCase().includes(searchTerm.toLowerCase()) ||
    f.process_name_en?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    f.category?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex flex-col h-full bg-white" dir="rtl">
      {/* Header Controls */}
      <div className="p-6 border-b border-stone-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 bg-stone-50/30">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-amber-50 rounded-xl flex items-center justify-center text-amber-600">
            <Scale className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-black text-stone-900 tracking-tight">מקדמי בישול ויבול</h2>
            <div className="flex items-center gap-1.5 mt-0.5">
              <div className={`w-1.5 h-1.5 rounded-full ${isOffline ? 'bg-red-500' : 'bg-emerald-500'}`} />
              <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest">
                {isOffline ? 'Offline' : 'Connected to Firestore'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          {!readOnly && (
            <div className="flex gap-2">
              <button
                onClick={seedDefaultFactors}
                disabled={isSeeding}
                className="h-11 px-4 bg-white border border-stone-200 text-stone-600 rounded-xl font-bold hover:bg-stone-50 transition-all text-xs flex items-center gap-2 disabled:opacity-50"
                title="ייבוא הגדרות ברירת מחדל"
              >
                <Database className="w-4 h-4" />
                {isSeeding ? 'מייבא...' : 'ייבוא ברירת מחדל'}
              </button>
              
              <button
                onClick={clearAllFactors}
                disabled={isDeleting || factors.length === 0}
                className="h-11 px-4 bg-white border border-red-100 text-red-600 rounded-xl font-bold hover:bg-red-50 transition-all text-xs flex items-center gap-2 disabled:opacity-50"
                title="מחיקת כל המקדמים"
              >
                <Trash2 className="w-4 h-4" />
                {isDeleting ? 'מוחק...' : 'מחק הכל'}
              </button>
            </div>
          )}

          <div className="flex-1 md:flex-none relative h-11 min-w-[240px]">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
            <input 
              type="text" 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full h-full pr-10 pl-4 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none transition-all font-bold text-sm shadow-sm"
              placeholder="חפש תהליך..."
            />
          </div>
          
          {!readOnly && (
            <button 
              onClick={() => handleOpenModal()}
              className="h-11 px-6 bg-stone-900 text-white rounded-xl font-bold hover:bg-stone-800 transition-all text-sm flex items-center gap-2 shadow-lg shadow-stone-200"
            >
              <Plus className="w-4 h-4" />
              הוסף מקדם
            </button>
          )}

          <div className="flex items-center gap-2 border-r border-stone-200 pr-3 mr-1">
            <button
              onClick={seedDefaultFactors}
              disabled={isSeeding}
              className="p-2.5 text-blue-600 hover:bg-blue-50 rounded-xl transition-all border border-transparent hover:border-blue-100"
              title="טען מקדמי ברירת מחדל"
            >
              <Database className="w-4 h-4" />
            </button>
            <button
              onClick={clearAllFactors}
              disabled={isDeleting}
              className="p-2.5 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all border border-transparent hover:border-red-100"
              title="מחק הכל"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Table Content */}
      <div className="flex-1 overflow-x-auto">
        <table className="w-full text-right border-collapse min-w-[800px]">
          <thead className="sticky top-0 bg-white z-10">
            <tr className="border-b border-stone-100">
              <th className="px-6 py-4 text-[11px] font-black text-stone-400 uppercase tracking-widest">שם תהליך</th>
              <th className="px-6 py-4 text-[11px] font-black text-stone-400 uppercase tracking-widest text-center">מקדם יבול</th>
              <th className="px-6 py-4 text-[11px] font-black text-stone-400 uppercase tracking-widest">קטגוריה</th>
              <th className="px-6 py-4 text-[11px] font-black text-stone-400 uppercase tracking-widest">תיאור</th>
              <th className="px-6 py-4 text-[11px] font-black text-stone-400 uppercase tracking-widest text-left">פעולות</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-50">
            {filteredFactors.map((factor, index) => (
              <tr key={factor.id || `factor-${index}`} className="hover:bg-stone-50/50 transition-colors group">
                <td className="px-6 py-4">
                  <p className="font-bold text-stone-900">{factor.process_name_he}</p>
                  <p className="text-[10px] text-stone-400 font-bold uppercase tracking-wide mt-0.5">{factor.process_name_en}</p>
                </td>
                <td className="px-6 py-4">
                  <div className="w-20 mx-auto px-3 py-1.5 bg-amber-50 text-amber-900 rounded-lg font-black text-center border border-amber-100 shadow-sm">
                    {factor.yield_factor.toFixed(2)}
                  </div>
                </td>
                <td className="px-6 py-4">
                  <span className="px-2.5 py-1 bg-stone-100 text-stone-600 rounded-md text-[10px] font-black uppercase tracking-tight">
                    {factor.category || 'כללי'}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <p className="text-xs text-stone-500 font-medium max-w-xs line-clamp-2">
                    {factor.description || '-'}
                  </p>
                </td>
                <td className="px-6 py-4">
                  <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button 
                      onClick={() => handleOpenModal(factor)}
                      className="p-2 text-stone-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={() => setFactorToDelete(factor)}
                      className="p-2 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {filteredFactors.length === 0 && (
          <div className="p-20 text-center">
            <div className="w-16 h-16 bg-stone-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Database className="w-8 h-8 text-stone-200" />
            </div>
            <p className="text-stone-500 font-bold">לא נמצאו מקדמים העונים לחיפוש</p>
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] bg-stone-900/40 backdrop-blur-sm overflow-hidden flex items-center justify-center p-4" dir="rtl">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-lg bg-white rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-8 border-b border-stone-100 flex items-center justify-between shrink-0 bg-white">
                <h3 className="text-xl font-black text-stone-900">
                  {editingFactor ? 'עריכת מקדם' : 'הוספת מקדם חדש'}
                </h3>
                <button 
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsModalOpen(false);
                  }} 
                  className="p-3 hover:bg-stone-50 rounded-2xl transition-all group"
                >
                  <X className="w-6 h-6 text-stone-400 group-hover:text-stone-900" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-8 space-y-6 bg-white">
                {error && (
                  <div className="p-4 bg-red-50 border border-red-100 rounded-2xl text-red-600 text-sm font-bold flex items-center gap-2 animate-pulse">
                    <AlertCircle className="w-5 h-5 shrink-0" />
                    {error}
                  </div>
                )}
                <div className="grid grid-cols-1 gap-6">
                  <div className="group">
                    <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">שם התהליך (עברית)</label>
                    <input
                      required
                      type="text"
                      autoFocus
                      value={formData.process_name_he}
                      onChange={e => setFormData({ ...formData, process_name_he: e.target.value })}
                      className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-amber-500/20 focus:ring-4 focus:ring-amber-500/5 outline-none transition-all font-bold text-stone-900"
                      placeholder="לדוגמה: אפייה, צלייה, אידוי..."
                    />
                  </div>

                  <div className="group">
                    <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">שם התהליך (אנגלית)</label>
                    <input
                      type="text"
                      value={formData.process_name_en}
                      onChange={e => setFormData({ ...formData, process_name_en: e.target.value })}
                      className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-amber-500/20 focus:ring-4 focus:ring-amber-500/5 outline-none transition-all font-bold text-stone-900"
                      placeholder="לדוגמה: Baking, Roasting, Steaming..."
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-6">
                    <div className="group">
                      <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">מקדם יבול (0-10)</label>
                      <input
                        required
                        type="number"
                        step="0.01"
                        value={formData.yield_factor === 0 ? '0' : formData.yield_factor || ''}
                        onChange={e => {
                          const val = e.target.value;
                          setFormData({ ...formData, yield_factor: val === '' ? undefined : Number(val) });
                        }}
                        className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-amber-500/20 focus:ring-4 focus:ring-amber-500/5 outline-none transition-all font-bold text-stone-900"
                      />
                    </div>
                    <div className="group">
                      <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">קטגוריה</label>
                      <input
                        type="text"
                        value={formData.category}
                        onChange={e => setFormData({ ...formData, category: e.target.value })}
                        className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-amber-500/20 focus:ring-4 focus:ring-amber-500/5 outline-none transition-all font-bold text-stone-900"
                        placeholder="לדוגמה: בשר, מאפים..."
                      />
                    </div>
                  </div>

                  <div className="group">
                    <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">תיאור / הסבר</label>
                    <textarea
                      value={formData.description}
                      onChange={e => setFormData({ ...formData, description: e.target.value })}
                      className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-amber-500/20 focus:ring-4 focus:ring-amber-500/5 outline-none transition-all font-bold text-stone-900 min-h-[100px]"
                      placeholder="הסבר קצר על התהליך..."
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-4 pt-4">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setIsModalOpen(false);
                    }}
                    className="px-8 py-4 text-stone-500 font-black hover:bg-stone-100 rounded-[1.25rem] transition-all text-sm uppercase tracking-widest"
                  >
                    ביטול
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-12 py-4 bg-amber-600 text-white font-black rounded-[1.25rem] hover:bg-amber-700 transition-all shadow-xl shadow-amber-200 flex items-center justify-center gap-3 text-sm uppercase tracking-widest disabled:opacity-50 min-w-[160px]"
                  >
                    {isSaving ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                    {isSaving ? 'שומר...' : 'שמור מקדם'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation */}
      <AnimatePresence>
        {factorToDelete && (
          <div className="fixed inset-0 z-[70] bg-stone-900/40 backdrop-blur-sm overflow-hidden flex items-center justify-center p-4" dir="rtl">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl p-8 text-center"
            >
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <Trash2 className="w-8 h-8 text-red-600" />
              </div>
              <h2 className="text-2xl font-bold text-stone-900 mb-2">מחיקת מקדם</h2>
              <p className="text-stone-500 mb-8">
                האם אתה בטוח שברצונך למחוק את המקדם <span className="font-bold text-stone-900">"{factorToDelete.process_name_he}"</span>? 
                פעולה זו אינה ניתנת לביטול.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setFactorToDelete(null)}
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
