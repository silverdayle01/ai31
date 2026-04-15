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
}

export const FoodCategoriesManager: React.FC<FoodCategoriesManagerProps> = ({ isOpen, onClose }) => {
  const [categories, setCategories] = useState<FoodCategory[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<FoodCategory | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [categoryToDelete, setCategoryToDelete] = useState<FoodCategory | null>(null);

  const [formData, setFormData] = useState<Partial<FoodCategory>>({
    category_name_he: '',
    description: ''
  });

  useEffect(() => {
    if (!isOpen) return;
    
    const q = query(collection(db, 'food_categories'), orderBy('category_name_he'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as FoodCategory));
      setCategories(data);
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'food_categories');
    });
    return () => unsubscribe();
  }, [isOpen]);

  const handleOpenModal = (category?: FoodCategory) => {
    setError(null);
    if (category) {
      setEditingCategory(category);
      setFormData({
        category_name_he: category.category_name_he || '',
        description: category.description || ''
      });
    } else {
      setEditingCategory(null);
      setFormData({
        category_name_he: '',
        description: ''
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
        description: formData.description || ''
      };

      if (editingCategory?.id) {
        await updateDoc(doc(db, 'food_categories', editingCategory.id), {
          ...dataToSave,
          updated_at: serverTimestamp()
        });
      } else {
        await addDoc(collection(db, 'food_categories'), {
          ...dataToSave,
          created_at: serverTimestamp()
        });
      }
      setIsModalOpen(false);
    } catch (err) {
      console.error('Error saving food category:', err);
      setError('שגיאה בשמירת הנתונים. נא לנסות שוב.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!categoryToDelete?.id) return;
    setIsDeleting(true);
    try {
      await deleteDoc(doc(db, 'food_categories', categoryToDelete.id));
      setCategoryToDelete(null);
    } catch (error) {
      console.error('Error deleting food category:', error);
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

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" dir="rtl">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-stone-900/40 backdrop-blur-sm"
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="relative w-full max-w-4xl bg-white rounded-[2.5rem] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
      >
        <div className="p-8 border-b border-stone-100 flex items-center justify-between shrink-0 bg-white">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-50 rounded-2xl flex items-center justify-center text-blue-600">
              <Filter className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-2xl font-black text-stone-900 tracking-tight leading-none">ניהול קטגוריות מזון</h2>
              <p className="text-sm text-stone-400 font-medium mt-1.5">סיווג רגולטורי לפי משרד הבריאות</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="bg-stone-50 px-4 py-2 rounded-xl border border-stone-100 flex items-center gap-3 ml-4">
              <Database className="w-4 h-4 text-stone-400" />
              <div className="text-right">
                <p className="text-[9px] font-black text-stone-400 uppercase tracking-widest leading-none">סה"כ קטגוריות</p>
                <p className="text-sm font-black text-stone-900 mt-0.5">{categories.length}</p>
              </div>
            </div>
            {categories.length === 0 && (
              <button 
                onClick={seedDefaultCategories}
                disabled={isSeeding}
                className="flex items-center gap-2 bg-blue-600 text-white px-6 py-3 rounded-2xl font-bold hover:bg-blue-700 transition-all text-sm disabled:opacity-50 shadow-lg shadow-blue-100"
              >
                {isSeeding ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
                טען קטגוריות ברירת מחדל
              </button>
            )}
            <button 
              onClick={() => handleOpenModal()}
              className="flex items-center gap-2 bg-stone-900 text-white px-6 py-3 rounded-2xl font-bold hover:bg-stone-800 transition-all text-sm"
            >
              <Plus className="w-4 h-4" />
              הוסף קטגוריה
            </button>
            <button 
              onClick={onClose} 
              className="p-3 hover:bg-stone-50 text-stone-400 hover:text-stone-900 rounded-2xl transition-all border border-transparent hover:border-stone-100"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        <div className="p-8 bg-stone-50 border-b border-stone-100 shrink-0">
          <div className="relative">
            <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-stone-400" />
            <input 
              type="text" 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pr-12 pl-4 py-4 bg-white border-2 border-transparent rounded-2xl focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 outline-none transition-all font-bold text-stone-900 shadow-sm"
              placeholder="חפש קטגוריה..."
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredCategories.map((category) => (
              <motion.div
                key={category.id}
                layout
                className="bg-white border border-stone-200 rounded-3xl p-6 shadow-sm hover:shadow-md transition-all group"
              >
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600 font-bold">
                      {category.id}
                    </div>
                    <h3 className="text-xl font-black text-stone-900">{category.category_name_he}</h3>
                  </div>
                  <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button 
                      onClick={() => handleOpenModal(category)}
                      className="p-2 text-stone-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={() => setCategoryToDelete(category)}
                      className="p-2 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {category.description && (
                  <div className="mt-4 flex items-start gap-2 text-stone-500 bg-stone-50/50 p-3 rounded-xl border border-stone-100">
                    <Info className="w-4 h-4 shrink-0 mt-0.5" />
                    <p className="text-xs font-medium leading-relaxed">{category.description}</p>
                  </div>
                )}
              </motion.div>
            ))}
          </div>

          {filteredCategories.length === 0 && (
            <div className="text-center py-20">
              <div className="w-20 h-20 bg-stone-50 rounded-3xl flex items-center justify-center mx-auto mb-6">
                <Filter className="w-10 h-10 text-stone-200" />
              </div>
              <h3 className="text-xl font-black text-stone-900 mb-2">לא נמצאו קטגוריות</h3>
              <p className="text-stone-500 font-medium">נסה לשנות את מונחי החיפוש או הוסף קטגוריה חדשה</p>
            </div>
          )}
        </div>
      </motion.div>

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
              className="relative w-full max-w-lg bg-white rounded-[2.5rem] shadow-2xl overflow-hidden"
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
                    <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">שם הקטגוריה (עברית)</label>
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
                    <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 px-1">תיאור / הסבר</label>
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
