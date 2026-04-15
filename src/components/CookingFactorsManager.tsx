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
}

export const CookingFactorsManager: React.FC<CookingFactorsManagerProps> = ({ isOpen, onClose }) => {
  const [factors, setFactors] = useState<CookingFactor[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingFactor, setEditingFactor] = useState<CookingFactor | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(false);
  const [factorToDelete, setFactorToDelete] = useState<CookingFactor | null>(null);

  const [formData, setFormData] = useState<Partial<CookingFactor>>({
    process_name_he: '',
    process_name_en: '',
    yield_factor: 1,
    category: '',
    description: ''
  });

  useEffect(() => {
    if (!isOpen) return;
    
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
      setFactors(data);
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'cooking_factors');
    });
    return () => unsubscribe();
  }, [isOpen]);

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

      if (editingFactor?.id) {
        await updateDoc(doc(db, 'cooking_factors', editingFactor.id), {
          ...dataToSave,
          updated_at: serverTimestamp()
        });
      } else {
        await addDoc(collection(db, 'cooking_factors'), {
          ...dataToSave,
          created_at: serverTimestamp()
        });
      }
      setIsModalOpen(false);
    } catch (err) {
      console.error('Error saving cooking factor:', err);
      setError('שגיאה בשמירת הנתונים. נא לנסות שוב.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!factorToDelete?.id) return;
    setIsDeleting(true);
    try {
      await deleteDoc(doc(db, 'cooking_factors', factorToDelete.id));
      setFactorToDelete(null);
    } catch (error) {
      console.error('Error deleting cooking factor:', error);
    } finally {
      setIsDeleting(false);
    }
  };

  const seedDefaultFactors = async () => {
    if (isSeeding) return;
    setIsSeeding(true);
    try {
      const batch = writeBatch(db);
      const DEFAULT_FACTORS = [
        { process_name_he: 'ללא בישול (מוצר קר)', process_name_en: 'Raw / No Cook', yield_factor: 1.00, category: 'General', description: 'אין שינוי במשקל' },
        { process_name_he: 'אפייה (לחם/לחמניות)', process_name_en: 'Baking - Bread', yield_factor: 0.90, category: 'Bakery', description: 'אובדן נוזלים סטנדרטי' },
        { process_name_he: 'אפייה (עוגות/עוגיות)', process_name_en: 'Baking - Cakes', yield_factor: 0.92, category: 'Bakery', description: 'אובדן נוזלים קל' },
        { process_name_he: 'אפייה ממושכת (קרקרים)', process_name_en: 'Baking - Crackers', yield_factor: 0.85, category: 'Bakery', description: 'ייבוש משמעותי' },
        { process_name_he: 'צלייה בתנור (עוף/בשר)', process_name_en: 'Roasting', yield_factor: 0.75, category: 'Meat', description: 'איבוד נוזלים ושומן משמעותי' },
        { process_name_he: 'בישול ארוך ברוטב', process_name_en: 'Braising', yield_factor: 0.80, category: 'Meat', description: 'שמירה יחסית על נוזלים' },
        { process_name_he: 'טיגון במחבת', process_name_en: 'Pan Frying', yield_factor: 0.85, category: 'Meat/Fish', description: 'טיגון מהיר' },
        { process_name_he: 'צלייה על הגריל', process_name_en: 'Grilling', yield_factor: 0.72, category: 'Meat', description: 'חום ישיר גבוה' },
        { process_name_he: 'ריבה מסורתית (צמצום עמוק)', process_name_en: 'Jam - Heavy Reduction', yield_factor: 0.60, category: 'Preserves', description: 'צמצום של 40% מהמשקל' },
        { process_name_he: 'קונפיטורה (צמצום קל)', process_name_en: 'Preserves - Light', yield_factor: 0.80, category: 'Preserves', description: 'שמירה על פרי ונוזלים' },
        { process_name_he: 'צמצום רוטב עגבניות', process_name_en: 'Tomato Sauce Reduction', yield_factor: 0.75, category: 'Sauces', description: 'ריכוז טעמים' },
        { process_name_he: 'צמצום יין / בלסמי', process_name_en: 'Reduction - Intense', yield_factor: 0.30, category: 'Sauces', description: 'איבוד נוזלים מסיבי לקבלת סירופ' },
        { process_name_he: 'בישול אורז', process_name_en: 'Cooking - Rice', yield_factor: 2.50, category: 'Grains', description: 'ספיגת מים (פי 2.5)' },
        { process_name_he: 'בישול פסטה', process_name_en: 'Cooking - Pasta', yield_factor: 2.10, category: 'Grains', description: 'הכפלת משקל' },
        { process_name_he: 'בישול קטניות יבשות', process_name_en: 'Cooking - Legumes', yield_factor: 2.20, category: 'Grains', description: 'ספיגת מים גבוהה' },
        { process_name_he: 'אידוי ירקות/דגים', process_name_en: 'Steaming', yield_factor: 0.95, category: 'Vegetables/Fish', description: 'איבוד משקל מינימלי, שמירה על נוזלים' },
        { process_name_he: 'טחינת חומרי גלם יבשים', process_name_en: 'Grinding/Milling', yield_factor: 0.98, category: 'Processing', description: 'אובדן מזערי של אבק/שאריות במכונה' },
        { process_name_he: 'סחיטת פרי למיץ (פרי הדר)', process_name_en: 'Juicing', yield_factor: 0.45, category: 'Processing', description: 'הפרדת הנוזל מהציפה (אובדן משקל משמעותי)' },
        { process_name_he: 'חימום קל / המסה (שוקולד/חמאה)', process_name_en: 'Melting/Warming', yield_factor: 0.99, category: 'General', description: 'כמעט ללא איבוד משקל' },
        { process_name_he: 'ייבוש פירות (דיכאציה)', process_name_en: 'Dehydration', yield_factor: 0.25, category: 'Dried Fruit', description: 'איבוד מים מאסיבי (ריכוז ערכים גבוה מאוד)' },
        { process_name_he: 'קלייה יבשה (פיצוחים/קפה)', process_name_en: 'Dry Roasting', yield_factor: 0.85, category: 'Nuts/Seeds', description: 'איבוד לחות פנימית וריכוז שומנים וחלבונים' },
        { process_name_he: 'קלייה קלה (גרנולה/זרעים)', process_name_en: 'Light Toasting', yield_factor: 0.92, category: 'Cereals', description: 'ייבוש חלקי לקבלת פריכות' },
        { process_name_he: 'קליית קמח / קטניות יבשות', process_name_en: 'Grain Roasting', yield_factor: 0.94, category: 'Processing', description: 'שינוי מרקם ואיבוד נוזלים מזערי' },
        { process_name_he: 'קלייה עמוקה (פולי קפה)', process_name_en: 'Dark Roast', yield_factor: 0.80, category: 'Coffee', description: 'איבוד משקל משמעותי עקב פירוק כימי ואידוי' },
        { process_name_he: 'בישול בתוך נוזל (פירות/ירקות)', process_name_en: 'Boiling', yield_factor: 0.90, category: 'Vegetables', description: 'איבוד ויטמינים ומעט נוזלים למים' },
        { process_name_he: 'בישול צמצום (רטבים עשירים)', process_name_en: 'Simmering/Reduction', yield_factor: 0.70, category: 'Sauces', description: 'צמצום נוזלים לריכוז טעמים' },
      ];

      // Only add factors that don't already exist by name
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
            <div className="w-12 h-12 bg-amber-50 rounded-2xl flex items-center justify-center text-amber-600">
              <Scale className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-2xl font-black text-stone-900 tracking-tight leading-none">ניהול מקדמי בישול</h2>
              <div className="flex items-center gap-3 mt-1.5">
                <p className="text-sm text-stone-400 font-medium">ניהול מקדמי יבול עבור תהליכי בישול</p>
                <div className="w-px h-3 bg-stone-200" />
                <div className="flex items-center gap-1.5">
                  <div className={`w-2 h-2 rounded-full ${isOffline ? 'bg-red-500 animate-pulse' : 'bg-emerald-500'}`} />
                  <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest">
                    {isOffline ? 'מצב לא מקוון' : 'מחובר ל-Firestore'}
                  </span>
                </div>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="bg-stone-50 px-4 py-2 rounded-xl border border-stone-100 flex items-center gap-3 ml-4">
              <Database className="w-4 h-4 text-stone-400" />
              <div className="text-right">
                <p className="text-[9px] font-black text-stone-400 uppercase tracking-widest leading-none">סה"כ סוגים</p>
                <p className="text-sm font-black text-stone-900 mt-0.5">{factors.length}</p>
              </div>
            </div>
            {(() => {
              const DEFAULT_FACTORS_NAMES = [
                'ללא בישול (מוצר קר)', 'אפייה (לחם/לחמניות)', 'אפייה (עוגות/עוגיות)', 'אפייה ממושכת (קרקרים)',
                'צלייה בתנור (עוף/בשר)', 'בישול ארוך ברוטב', 'טיגון במחבת', 'צלייה על הגריל',
                'ריבה מסורתית (צמצום עמוק)', 'קונפיטורה (צמצום קל)', 'צמצום רוטב עגבניות', 'צמצום יין / בלסמי',
                'בישול אורז', 'בישול פסטה', 'בישול קטניות יבשות', 'אידוי ירקות/דגים',
                'טחינת חומרי גלם יבשים', 'סחיטת פרי למיץ (פרי הדר)', 'חימום קל / המסה (שוקולד/חמאה)', 'ייבוש פירות (דיכאציה)',
                'קלייה יבשה (פיצוחים/קפה)', 'קלייה קלה (גרנולה/זרעים)', 'קליית קמח / קטניות יבשות', 'קלייה עמוקה (פולי קפה)',
                'בישול בתוך נוזל (פירות/ירקות)', 'בישול צמצום (רטבים עשירים)'
              ];
              const existingNames = new Set(factors.map(f => f.process_name_he));
              const hasMissing = DEFAULT_FACTORS_NAMES.some(name => !existingNames.has(name));
              
              if (!hasMissing && factors.length > 0) return null;

              return (
                <button 
                  onClick={seedDefaultFactors}
                  disabled={isSeeding}
                  className="flex items-center gap-2 bg-blue-600 text-white px-6 py-3 rounded-2xl font-bold hover:bg-blue-700 transition-all text-sm disabled:opacity-50 shadow-lg shadow-blue-100"
                >
                  {isSeeding ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
                  {factors.length === 0 ? 'טען מקדמי ברירת מחדל' : 'השלם מקדמים חסרים'}
                </button>
              );
            })()}
            {factors.length > 0 && (
              <button 
                onClick={clearAllFactors}
                disabled={isDeleting}
                className="p-3 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-2xl transition-all border border-transparent hover:border-red-100"
                title="מחק הכל וטען מחדש"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            )}
            <button 
              onClick={() => handleOpenModal()}
              className="flex items-center gap-2 bg-stone-900 text-white px-6 py-3 rounded-2xl font-bold hover:bg-stone-800 transition-all text-sm"
            >
              <Plus className="w-4 h-4" />
              הוסף מקדם חדש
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
              className="w-full pr-12 pl-4 py-4 bg-white border-2 border-transparent rounded-2xl focus:border-amber-500/20 focus:ring-4 focus:ring-amber-500/5 outline-none transition-all font-bold text-stone-900 shadow-sm"
              placeholder="חפש לפי שם תהליך או קטגוריה..."
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredFactors.map((factor) => (
              <motion.div
                key={factor.id}
                layout
                className="bg-white border border-stone-200 rounded-3xl p-6 shadow-sm hover:shadow-md transition-all group"
              >
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-xl font-black text-stone-900">{factor.process_name_he}</h3>
                    {factor.process_name_en && (
                      <p className="text-sm text-stone-400 font-medium italic">{factor.process_name_en}</p>
                    )}
                  </div>
                  <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button 
                      onClick={() => handleOpenModal(factor)}
                      className="p-2 text-stone-400 hover:text-amber-600 hover:bg-amber-50 rounded-xl transition-all"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={() => setFactorToDelete(factor)}
                      className="p-2 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-amber-50 rounded-2xl p-4 border border-amber-100">
                    <p className="text-[10px] font-black text-amber-600 uppercase tracking-widest mb-1">מקדם יבול</p>
                    <p className="text-2xl font-black text-amber-900">{factor.yield_factor.toFixed(2)}</p>
                  </div>
                  <div className="bg-stone-50 rounded-2xl p-4 border border-stone-100">
                    <p className="text-[10px] font-black text-stone-400 uppercase tracking-widest mb-1">קטגוריה</p>
                    <p className="text-sm font-bold text-stone-700">{factor.category || 'כללי'}</p>
                  </div>
                </div>

                {factor.description && (
                  <div className="mt-4 flex items-start gap-2 text-stone-500 bg-stone-50/50 p-3 rounded-xl border border-stone-100">
                    <Info className="w-4 h-4 shrink-0 mt-0.5" />
                    <p className="text-xs font-medium leading-relaxed">{factor.description}</p>
                  </div>
                )}
              </motion.div>
            ))}
          </div>

          {filteredFactors.length === 0 && (
            <div className="text-center py-20">
              <div className="w-20 h-20 bg-stone-50 rounded-3xl flex items-center justify-center mx-auto mb-6">
                <Scale className="w-10 h-10 text-stone-200" />
              </div>
              <h3 className="text-xl font-black text-stone-900 mb-2">לא נמצאו מקדמים</h3>
              <p className="text-stone-500 font-medium">נסה לשנות את מונחי החיפוש או הוסף מקדם חדש</p>
            </div>
          )}
        </div>
      </motion.div>

      {/* Add/Edit Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div 
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 overflow-y-auto" 
            dir="rtl"
          >
            <motion.div
              key="modal-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsModalOpen(false);
              }}
              className="fixed inset-0 bg-stone-900/80 backdrop-blur-md cursor-pointer"
            />
            <motion.div
              key="modal-content"
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-lg bg-white rounded-[2.5rem] shadow-2xl overflow-hidden my-auto"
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
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-sm" dir="rtl">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-8 text-center"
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
