import React, { useState, useEffect } from 'react';
import { 
  collection, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  query, 
  orderBy,
  writeBatch
} from 'firebase/firestore';
import { db } from '../firebase';
import { Declaration } from '../types';
import {
  MaintenanceGroupContext,
  MergedMaintenanceMeta,
  saveMaintenanceRecord,
  deleteMaintenanceRecord
} from '../utils/groupMaintenance';
import { notify } from '../utils/notification';
import { 
  Plus, 
  Search, 
  Edit2, 
  Trash2, 
  X, 
  Save, 
  Loader2, 
  Database,
  CheckCircle2,
  AlertCircle,
  RefreshCw
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const DEFAULT_DECLARATIONS = [
  'ללא שומן',
  'ללא שומן רווי',
  'דל כולסטרול',
  'ללא סוכרים',
  'דל נתרן',
  'מופחת נתרן',
  'מופחת קלוריות',
  'עשיר בסידן',
  'עשיר בברזל',
  'ללא חומר משמר',
  'מרכיבים טבעיים',
  'לשמור במקום קריר יבש ומוצל',
  'כדי לשמור על פריכות יש לסגור היטב',
  'עלול להכיל עצמות',
  'בתוספת ממתיק(ים)',
  'דל שומן',
  'דל שומן רווי',
  'ללא שומן טראנס',
  'דל סוכרים',
  'ללא תוספת מלח',
  'דל מאוד בנתרן',
  'עשיר בחלבונים',
  'עשיר בסיבים',
  'ללא גלוטן',
  'ללא צבעי מאכל',
  'לאחר הפתיחה לשמור בכלי אטום',
  'מוצר בהקפאה יש לשמור ב 18- מעלות',
  'צריכת ילדים מומלצת בהשגחת מבוגר',
  'צריכה מופרזת עלולה לגרום לפעילות מעיים מוגברת',
  'בתוספת סוכר(ים) וממתיק(ים)',
  'מופחת שומן',
  'ללא כולסטרול',
  'מופחת כולסטרול',
  'ללא תוספת סוכר',
  'ללא נתרן',
  'דל קלוריות',
  'מקור לחלבונים',
  'מקור לסיבים',
  'ללא חלב',
  'טבעי',
  'מומלץ לשמור בקירור',
  'מוצר בצינון יש לשמור בקירור של 1-4 מעלות',
  'אזהרה: סכנת חנק לילדים מתחת לגיל 5',
  'כמות קפאין גבוהה. לא מומלץ לנשים בהריון וילדים',
  'מכיל מקור של פנילאלנין'
];

interface DeclarationManagerProps {
  readOnly?: boolean;
  declarationsProp?: (Declaration & MergedMaintenanceMeta)[];
  groupContext?: MaintenanceGroupContext;
}

export const DeclarationManager: React.FC<DeclarationManagerProps> = ({
  readOnly = false,
  declarationsProp,
  groupContext
}) => {
  const [localDeclarations, setLocalDeclarations] = useState<(Declaration & MergedMaintenanceMeta)[]>([]);
  const declarations = declarationsProp !== undefined ? declarationsProp : localDeclarations;
  const [isLoading, setIsLoading] = useState(declarationsProp === undefined);
  const [isSaving, setIsSaving] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<{ text: string; category: string; explanation: string }>({ text: '', category: '', explanation: '' });
  const [showAddForm, setShowAddForm] = useState(false);
  const [newForm, setNewForm] = useState<{ text: string; category: string; explanation: string }>({ text: '', category: '', explanation: '' });

  useEffect(() => {
    if (declarationsProp !== undefined) {
      setIsLoading(false);
      return;
    }
    const q = query(collection(db, 'declarations'), orderBy('text', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Declaration[];
      setLocalDeclarations(data);
      setIsLoading(false);

      // Auto-seed if empty (SuperAdmin only)
      if (snapshot.empty && !isSeeding && (!groupContext || groupContext.isSuperAdmin)) {
        autoSeed(data);
      }
    });
    return () => unsubscribe();
  }, [declarationsProp !== undefined]);

  const autoSeed = async (currentData: Declaration[]) => {
    setIsSeeding(true);
    try {
      const batch = writeBatch(db);
      const existingTexts = new Set(currentData.map(d => d.text));
      
      let count = 0;
      for (const text of DEFAULT_DECLARATIONS) {
        if (!existingTexts.has(text)) {
          const docRef = doc(collection(db, 'declarations'));
          batch.set(docRef, { text, category: 'כללי' });
          count++;
        }
      }
      
      if (count > 0) {
        await batch.commit();
      }
    } catch (error) {
      console.error('Error auto-seeding declarations:', error);
    } finally {
      setIsSeeding(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newForm.text) return;
    setIsSaving(true);
    try {
      await saveMaintenanceRecord('declarations', newForm, null, groupContext);
      setNewForm({ text: '', category: '', explanation: '' });
      setShowAddForm(false);
    } catch (error: any) {
      console.error('Error adding declaration:', error);
      notify.error(error?.message || 'שגיאה בהוספת הצהרה');
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdate = async (id: string) => {
    if (!editForm.text) return;
    setIsSaving(true);
    try {
      const target = declarations.find(d => d.id === id) || { id };
      await saveMaintenanceRecord('declarations', editForm, target, groupContext);
      setEditingId(null);
    } catch (error: any) {
      console.error('Error updating declaration:', error);
      notify.error(error?.message || 'שגיאה בעדכון הצהרה');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('האם אתה בטוח שברצונך למחוק הצהרה זו?')) return;
    try {
      const target = declarations.find(d => d.id === id) || { id };
      await deleteMaintenanceRecord('declarations', target, groupContext);
    } catch (error: any) {
      console.error('Error deleting declaration:', error);
      notify.error(error?.message || 'לא ניתן למחוק הצהרת מערכת בסיסית.');
    }
  };

  const startEdit = (declaration: Declaration) => {
    setEditingId(declaration.id!);
    setEditForm({ 
      text: declaration.text, 
      category: declaration.category || '',
      explanation: declaration.explanation || ''
    });
  };

  const filteredDeclarations = declarations.filter(d => 
    d.text.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (d.category && d.category.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (d.explanation && d.explanation.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-black text-stone-900">ניהול הצהרות וסימונים</h3>
          <p className="text-sm text-stone-500">קביעת רשימת הצהרות יצרן, טענות תזונתיות ואזהרות עבור המדבקה</p>
        </div>
        <div className="flex items-center gap-2">
          {isSeeding && (
            <div className="flex items-center gap-2 px-4 py-2 bg-amber-50 text-amber-600 rounded-xl font-bold text-xs animate-pulse">
              <Loader2 className="w-3 h-3 animate-spin" />
              מאתחל נתונים...
            </div>
          )}
          <button
            onClick={() => setShowAddForm(true)}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-100"
          >
            <Plus className="w-4 h-4" />
            הוסף הצהרה
          </button>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-stone-400" />
        <input
          type="text"
          placeholder="חפש הצהרה או קטגוריה..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pr-10 pl-4 py-3 bg-white border border-stone-200 rounded-2xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all outline-none"
        />
      </div>

      <AnimatePresence>
        {showAddForm && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="bg-white p-6 rounded-3xl border-2 border-emerald-500/20 shadow-xl"
          >
            <form onSubmit={handleAdd} className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="md:col-span-2 space-y-1">
                <label className="text-xs font-black text-stone-400 mr-1 uppercase tracking-widest">טקסט ההצהרה</label>
                <input
                  type="text"
                  required
                  value={newForm.text}
                  onChange={(e) => setNewForm({ ...newForm, text: e.target.value })}
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-black text-stone-400 mr-1 uppercase tracking-widest">קטגוריה</label>
                <input
                  type="text"
                  value={newForm.category}
                  onChange={(e) => setNewForm({ ...newForm, category: e.target.value })}
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-black text-stone-400 mr-1 uppercase tracking-widest">הסבר / הערות</label>
                <input
                  type="text"
                  value={newForm.explanation}
                  onChange={(e) => setNewForm({ ...newForm, explanation: e.target.value })}
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>
              <div className="md:col-span-4 flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-4 py-2 text-stone-500 font-bold hover:text-stone-700"
                >
                  ביטול
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex items-center gap-2 px-6 py-2 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 disabled:opacity-50"
                >
                  {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  שמור הצהרה
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="bg-white rounded-3xl border border-stone-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-stone-50 border-b border-stone-200">
                <th className="p-4 text-xs font-black text-stone-400 uppercase tracking-widest">טקסט</th>
                <th className="p-4 text-xs font-black text-stone-400 uppercase tracking-widest w-40">קטגוריה</th>
                <th className="p-4 text-xs font-black text-stone-400 uppercase tracking-widest">הסבר</th>
                <th className="p-4 text-xs font-black text-stone-400 uppercase tracking-widest w-32">פעולות</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="p-12 text-center text-stone-400">
                    <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2" />
                    טוען הצהרות...
                  </td>
                </tr>
              ) : filteredDeclarations.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-12 text-center text-stone-400 italic">
                    לא נמצאו הצהרות תואמות.
                  </td>
                </tr>
              ) : (
                filteredDeclarations.map((declaration, index) => (
                  <tr key={declaration.id || `declaration-${index}`} className="border-b border-stone-100 hover:bg-stone-50/50 transition-colors">
                    <td className="p-4">
                      {editingId === declaration.id ? (
                        <input
                          type="text"
                          value={editForm.text}
                          onChange={(e) => setEditForm({ ...editForm, text: e.target.value })}
                          className="w-full px-3 py-1.5 border border-emerald-300 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      ) : (
                        <span className="font-bold text-stone-800">{declaration.text}</span>
                      )}
                    </td>
                    <td className="p-4">
                      {editingId === declaration.id ? (
                        <input
                          type="text"
                          value={editForm.category}
                          onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                          className="w-full px-3 py-1.5 border border-emerald-300 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      ) : (
                        <span className="inline-block px-2 py-1 bg-stone-100 text-stone-600 rounded text-xs font-bold leading-none">
                          {declaration.category || 'כללי'}
                        </span>
                      )}
                    </td>
                    <td className="p-4">
                      {editingId === declaration.id ? (
                        <input
                          type="text"
                          value={editForm.explanation}
                          onChange={(e) => setEditForm({ ...editForm, explanation: e.target.value })}
                          className="w-full px-3 py-1.5 border border-emerald-300 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      ) : (
                        <span className="text-xs text-stone-500 italic">
                          {declaration.explanation || '-'}
                        </span>
                      )}
                    </td>
                    <td className="p-4">
                      <div className="flex items-center justify-end gap-2">
                        {editingId === declaration.id ? (
                          <>
                            <button
                              onClick={() => handleUpdate(declaration.id!)}
                              disabled={isSaving}
                              className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                            >
                              <Save className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setEditingId(null)}
                              className="p-2 text-stone-400 hover:bg-stone-50 rounded-lg transition-colors"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => startEdit(declaration)}
                              className="p-2 text-stone-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDelete(declaration.id!)}
                              className="p-2 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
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
  );
};
