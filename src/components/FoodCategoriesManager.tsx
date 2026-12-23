import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Search, 
  Edit2, 
  Trash2, 
  X, 
  Save, 
  RefreshCw,
  Filter,
  Database,
  AlertCircle,
  Info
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
  setDoc
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import { FoodCategory } from '../types';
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
  console.error('Firestore Error in FoodCategories:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

interface FoodCategoriesManagerProps {
  isOpen: boolean;
  onClose: () => void;
  readOnly?: boolean;
  categoriesProp?: (FoodCategory & MergedMaintenanceMeta)[];
  groupContext?: MaintenanceGroupContext;
}

export const FoodCategoriesManager: React.FC<FoodCategoriesManagerProps> = ({ 
  isOpen, 
  onClose,
  readOnly = false,
  categoriesProp,
  groupContext
}) => {
  const [localCategories, setLocalCategories] = useState<(FoodCategory & MergedMaintenanceMeta)[]>([]);
  const categories = categoriesProp !== undefined ? categoriesProp : localCategories;
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<(FoodCategory & MergedMaintenanceMeta) | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [categoryToDelete, setCategoryToDelete] = useState<(FoodCategory & MergedMaintenanceMeta) | null>(null);

  const [formData, setFormData] = useState<Partial<FoodCategory>>({
    category_name_he: '',
    description: ''
  });

  useEffect(() => {
    if (categoriesProp !== undefined) return;
    const q = query(collection(db, 'food_categories'), orderBy('category_name_he'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as FoodCategory));
      setLocalCategories(data);
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'food_categories');
    });
    return () => unsubscribe();
  }, [categoriesProp !== undefined]);

  const handleOpenModal = (category?: FoodCategory) => {
    setError(null);
    if (category) {
      setEditingCategory(category);
      setFormData({
        category_name_he: category.category_name_he || '',
        description: category.description || '',
        evaporation_factor: category.evaporation_factor
      });
    } else {
      setEditingCategory(null);
      setFormData({
        category_name_he: '',
        description: '',
        evaporation_factor: undefined
      });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    
    if (!formData.category_name_he) {
      setError('נא להזין שם קטגוריה בעברית');
      return;
    }

    setIsSaving(true);
    try {
      const dataToSave = {
        category_name_he: formData.category_name_he,
        description: formData.description || '',
        evaporation_factor: formData.evaporation_factor !== undefined ? Number(formData.evaporation_factor) : null
      };

      await saveMaintenanceRecord('food_categories', dataToSave, editingCategory, groupContext);
      setIsModalOpen(false);
    } catch (err: any) {
      console.error('Error saving food category:', err);
      setError(err?.message || 'שגיאה בשמירת הנתונים. נא לנסות שוב.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!categoryToDelete?.id) return;
    setIsDeleting(true);
    setError(null);
    try {
      await deleteMaintenanceRecord('food_categories', categoryToDelete, groupContext);
      setCategoryToDelete(null);
    } catch (err: any) {
      console.error('Error deleting food category:', err);
      setError(err?.message || 'לא ניתן למחוק פריט זה.');
      setCategoryToDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const seedDefaultCategories = async () => {
    if (isSeeding) return;
    setIsSeeding(true);
    try {
      const batch = writeBatch(db);
      const DEFAULT_CATEGORIES = [
        { id: '1', category_name_he: 'משקאות קלים', description: 'משקאות לא אלכוהוליים בטעמים' },
        { id: '2', category_name_he: 'מוצרי מאפה', description: 'לחמים, עוגות ומאפים' },
        { id: '3', category_name_he: 'ממתקים', description: 'סוכריות, שוקולד ומוצרי קקאו' },
        { id: '4', category_name_he: 'שימורי פירות וירקות', description: 'פירות וירקות מעובדים וארוזים' },
        { id: '5', category_name_he: 'מוצרי בשר', description: 'בשר טחון, מעובד או מוכן לאכילה' },
        { id: '6', category_name_he: 'שמנים ושומנים', description: 'מרגרינה, שמנים ותחליפי שמן' },
        { id: '7', category_name_he: 'מוצרי חלב', description: 'גבינות, שמנת וקינוחי חלב' },
        { id: '8', category_name_he: 'רטבים ותבלינים', description: 'מיונז, קטשופ ותערובות תיבול' },
        { id: '9', category_name_he: 'גלידות וקינוחים', description: 'גלידות, קרחונים וקינוחים קפואים' },
        { id: '10', category_name_he: 'חטיפים', description: 'חטיפים על בסיס דגנים או תפוחי אדמה' }
      ];

      for (const cat of DEFAULT_CATEGORIES) {
        const { id, ...data } = cat;
        const docRef = doc(db, 'food_categories', id);
        batch.set(docRef, {
          ...data,
          created_at: serverTimestamp()
        });
      }

      await batch.commit();
      setError(null);
    } catch (err) {
      console.error('Error seeding food categories:', err);
      handleFirestoreError(err, OperationType.WRITE, 'food_categories');
    } finally {
      setIsSeeding(false);
    }
  };

  const filteredCategories = categories.filter(c => 
    c.category_name_he.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.description?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex flex-col h-full bg-white" dir="rtl">
      {/* Header Controls */}
      <div className="p-6 border-b border-stone-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 bg-stone-50/30">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
            <Filter className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-black text-stone-900 tracking-tight">קטגוריות מזון (רגולציה)</h2>
            <p className="text-xs text-stone-400 font-bold uppercase tracking-widest mt-0.5">סיווג לפי משרד הבריאות</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="flex-1 md:flex-none relative h-11 min-w-[240px]">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
            <input 
              type="text" 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full h-full pr-10 pl-4 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all font-bold text-sm shadow-sm"
              placeholder="חפש קטגוריה..."
            />
          </div>
          
          <button 
            onClick={() => handleOpenModal()}
            className="h-11 px-6 bg-stone-900 text-white rounded-xl font-bold hover:bg-stone-800 transition-all text-sm flex items-center gap-2 shadow-lg shadow-stone-200"
          >
            <Plus className="w-4 h-4" />
            הוסף קטגוריה
          </button>

          <div className="flex items-center gap-2 border-r border-stone-200 pr-3 mr-1">
            <button
              onClick={seedDefaultCategories}
              disabled={isSeeding}
              className="p-2.5 text-blue-600 hover:bg-blue-50 rounded-xl transition-all border border-transparent hover:border-blue-100"
              title="טען קטגוריות ברירת מחדל"
            >
              <Database className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Table Content */}
      <div className="flex-1 overflow-x-auto">
        <table className="w-full text-right border-collapse min-w-[800px]">
          <thead className="sticky top-0 bg-white z-10">
            <tr className="border-b border-stone-100">
              <th className="px-6 py-4 text-[11px] font-black text-stone-400 uppercase tracking-widest">מזהה</th>
              <th className="px-6 py-4 text-[11px] font-black text-stone-400 uppercase tracking-widest">שם הקטגוריה</th>
              <th className="px-6 py-4 text-[11px] font-black text-stone-400 uppercase tracking-widest text-center">מקדם אידוי</th>
              <th className="px-6 py-4 text-[11px] font-black text-stone-400 uppercase tracking-widest">תיאור</th>
              <th className="px-6 py-4 text-[11px] font-black text-stone-400 uppercase tracking-widest text-left">פעולות</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-50">
            {filteredCategories.map((category, index) => (
              <tr key={category.id || `category-${index}`} className="hover:bg-stone-50/50 transition-colors group">
                <td className="px-6 py-4">
                  <div className="w-8 h-8 bg-stone-100 rounded-lg flex items-center justify-center font-black text-stone-400 text-xs">
                    {category.id}
                  </div>
                </td>
                <td className="px-6 py-4">
                  <p className="font-bold text-stone-900">{category.category_name_he}</p>
                </td>
                <td className="px-6 py-4 text-center">
                  {category.evaporation_factor !== undefined && category.evaporation_factor !== null ? (
                    <div className="inline-block px-2.5 py-1 bg-emerald-50 text-emerald-700 rounded-lg font-black text-xs border border-emerald-100">
                      {(category.evaporation_factor * 100).toFixed(0)}%
                    </div>
                  ) : (
                    <span className="text-stone-300">-</span>
                  )}
                </td>
                <td className="px-6 py-4">
                  <p className="text-xs text-stone-500 font-medium max-w-xs line-clamp-2 italic">
                    {category.description || '-'}
                  </p>
                </td>
                <td className="px-6 py-4">
                  <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button 
                      onClick={() => handleOpenModal(category)}
                      className="p-2 text-stone-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={() => setCategoryToDelete(category)}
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

        {filteredCategories.length === 0 && (
          <div className="p-20 text-center">
            <div className="w-16 h-16 bg-stone-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Filter className="w-8 h-8 text-stone-200" />
            </div>
            <p className="text-stone-500 font-bold">לא נמצאו קטגוריות העונות לחיפוש</p>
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
                  {editingCategory ? 'עריכת קטגוריה' : 'הוספת קטגוריה חדשה'}
                </h3>
                <button 
                  onClick={() => setIsModalOpen(false)} 
                  className="p-3 hover:bg-stone-50 rounded-2xl transition-all group"
                >
                  <X className="w-6 h-6 text-stone-400 group-hover:text-stone-900" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-8 space-y-6 bg-white">
                {error && (
                  <div className="p-4 bg-red-50 border border-red-100 rounded-2xl text-red-600 text-sm font-bold flex items-center gap-2">
                    <AlertCircle className="w-5 h-5 shrink-0" />
                    {error}
                  </div>
                )}
                <div className="space-y-6">
                  <div className="group">
                    <label className="block text-[11px] font-black text-stone-400 uppercase mb-2 px-1 leading-tight">שם הקטגוריה (עברית)</label>
                    <input
                      required
                      type="text"
                      value={formData.category_name_he}
                      onChange={e => setFormData({ ...formData, category_name_he: e.target.value })}
                      className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 outline-none transition-all font-bold text-stone-900"
                      placeholder="לדוגמה: משקאות קלים, מוצרי מאפה..."
                    />
                  </div>

                  <div className="group">
                    <label className="block text-[11px] font-black text-stone-400 uppercase mb-2 px-1 leading-tight">מקדם אידוי (0-1)</label>
                    <div className="flex items-center gap-4">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="1"
                        value={formData.evaporation_factor ?? ''}
                        onChange={e => setFormData({ ...formData, evaporation_factor: e.target.value ? Number(e.target.value) : undefined })}
                        className="flex-1 px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 outline-none transition-all font-bold text-stone-900"
                        placeholder="למשל: 0.15 עבור 15% אידוי מים"
                      />
                      <div className="w-24 px-4 py-4 bg-blue-50 text-blue-600 rounded-[1.25rem] font-bold text-center border border-blue-100">
                        {formData.evaporation_factor !== undefined ? `${(Number(formData.evaporation_factor) * 100).toFixed(0)}%` : '--'}
                      </div>
                    </div>
                    <p className="text-[10px] text-stone-400 mt-2 px-1 italic">מציין את אחוז המים שמתאדים מהרכיבים במהלך התהליך (עבור קטגוריה זו בלבד).</p>
                  </div>

                  <div className="group">
                    <textarea
                      value={formData.description}
                      onChange={e => setFormData({ ...formData, description: e.target.value })}
                      className="w-full px-5 py-4 bg-stone-50 border-2 border-transparent rounded-[1.25rem] focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 outline-none transition-all font-bold text-stone-900 min-h-[100px]"
                      placeholder="הסבר קצר על הקטגוריה..."
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-4 pt-4">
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
                    {isSaving ? 'שומר...' : 'שמור קטגוריה'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation */}
      <AnimatePresence>
        {categoryToDelete && (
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
              <h2 className="text-2xl font-bold text-stone-900 mb-2">מחיקת קטגוריה</h2>
              <p className="text-stone-500 mb-8">
                האם אתה בטוח שברצונך למחוק את הקטגוריה <span className="font-bold text-stone-900">"{categoryToDelete.category_name_he}"</span>? 
                פעולה זו אינה ניתנת לביטול.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setCategoryToDelete(null)}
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
