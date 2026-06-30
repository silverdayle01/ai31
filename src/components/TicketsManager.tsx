import React, { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  orderBy, 
  doc, 
  addDoc, 
  updateDoc, 
  serverTimestamp 
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import { Recipe } from '../types';
import { 
  MessageSquare, 
  BookOpen, 
  CheckCircle2, 
  Clock, 
  Send, 
  X, 
  Plus, 
  CornerDownLeft, 
  AlertCircle,
  Lock,
  User,
  Calendar
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Define OperationType as required by the firebase skill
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
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export interface Ticket {
  id?: string;
  recipeId: string;
  recipeName: string;
  question: string;
  status: 'open' | 'closed';
  userId: string;
  userEmail: string;
  userName: string;
  adminReply?: string;
  adminRepliedAt?: any;
  createdAt: any;
  updatedAt: any;
}

interface TicketsManagerProps {
  isAdmin: boolean;
  recipes: Recipe[];
}

export default function TicketsManager({ isAdmin, recipes }: TicketsManagerProps) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Form states
  const [selectedRecipeId, setSelectedRecipeId] = useState('');
  const [questionText, setQuestionText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formSuccess, setFormSuccess] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);

  // Reply state
  const [replyText, setReplyText] = useState<{ [ticketId: string]: string }>({});
  const [replyLoading, setReplyLoading] = useState<{ [ticketId: string]: boolean }>({});

  // Filters
  const [filterStatus, setFilterStatus] = useState<'all' | 'open' | 'closed'>('all');

  useEffect(() => {
    const user = auth.currentUser;
    if (!user) {
      setLoading(false);
      return;
    }

    setLoading(true);
    let q;
    
    try {
      if (isAdmin) {
        // Admins can see all tickets, ordered by newest first
        q = query(collection(db, 'tickets'), orderBy('createdAt', 'desc'));
      } else {
        // Users can only see their own tickets, ordered by newest first
        q = query(
          collection(db, 'tickets'), 
          where('userId', '==', user.uid),
          orderBy('createdAt', 'desc')
        );
      }

      const unsubscribe = onSnapshot(q, (snapshot) => {
        const ticketList: Ticket[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          ticketList.push({
            id: docSnap.id,
            ...data
          } as Ticket);
        });
        setTickets(ticketList);
        setLoading(false);
        setError(null);
      }, (err) => {
        handleFirestoreError(err, OperationType.LIST, 'tickets');
        setError('שגיאה בטעינת פניות מהשרת');
        setLoading(false);
      });

      return () => unsubscribe();
    } catch (err) {
      console.error(err);
      setError('שגיאה בהתחברות למסד הנתונים');
      setLoading(false);
    }
  }, [isAdmin]);

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    const user = auth.currentUser;
    if (!user) return;

    if (!selectedRecipeId || !questionText.trim()) {
      alert('אנא בחר מתכון והזן שאלה');
      return;
    }

    const attachedRecipe = recipes.find(r => r.id === selectedRecipeId);
    if (!attachedRecipe) {
      alert('המתכון שנבחר לא נמצא');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const ticketData = {
        recipeId: selectedRecipeId,
        recipeName: attachedRecipe.name,
        question: questionText.trim(),
        status: 'open' as const,
        userId: user.uid,
        userEmail: user.email || '',
        userName: user.displayName || user.email || 'משתמש',
        adminReply: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      await addDoc(collection(db, 'tickets'), ticketData);
      
      setQuestionText('');
      setSelectedRecipeId('');
      setFormSuccess(true);
      setTimeout(() => setFormSuccess(false), 3000);
      setIsFormOpen(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'tickets');
      setError('לא ניתן ליצור את הפנייה. אנא נסה שוב.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStatus = async (ticketId: string, newStatus: 'open' | 'closed') => {
    if (!window.confirm(`האם אתה בטוח שברצונך ${newStatus === 'closed' ? 'לסגור' : 'לפתוח מחדש'} פנייה זו?`)) {
      return;
    }

    try {
      await updateDoc(doc(db, 'tickets', ticketId), {
        status: newStatus,
        updatedAt: serverTimestamp()
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `tickets/${ticketId}`);
      alert('נכשל בעדכון סטטוס הפנייה');
    }
  };

  const handleSendReply = async (ticketId: string) => {
    const text = replyText[ticketId]?.trim();
    if (!text) {
      alert('אנא הזן תוכן לתשובה');
      return;
    }

    setReplyLoading(prev => ({ ...prev, [ticketId]: true }));

    try {
      await updateDoc(doc(db, 'tickets', ticketId), {
        adminReply: text,
        adminRepliedAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      setReplyText(prev => ({ ...prev, [ticketId]: '' }));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `tickets/${ticketId}`);
      alert('נכשל בשליחת התשובה');
    } finally {
      setReplyLoading(prev => ({ ...prev, [ticketId]: false }));
    }
  };

  const filteredTickets = tickets.filter(t => {
    if (filterStatus === 'all') return true;
    return t.status === filterStatus;
  });

  const formatDate = (timestamp: any) => {
    if (!timestamp) return 'עכשיו';
    const date = timestamp.seconds ? new Date(timestamp.seconds * 1000) : new Date(timestamp);
    return date.toLocaleDateString('he-IL', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto" id="tickets-manager-root">
      {/* Header section */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <div>
          <h1 className="text-2xl font-black text-slate-800 flex items-center gap-2">
            <MessageSquare className="w-7 h-7 text-blue-600" />
            מערכת פניות ותמיכה
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {isAdmin 
              ? 'ניהול פניות שירות ומענה לשאלות משתמשים לגבי מתכונים וסימון תזונתי' 
              : 'שאל את מנהל המערכת שאלות מקצועיות לגבי המתכון, חישוב הערכים או עמידה בתקנים'
            }
          </p>
        </div>

        <button
          onClick={() => setIsFormOpen(!isFormOpen)}
          className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition-all shadow-md shadow-blue-100 text-sm"
        >
          {isFormOpen ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          פנייה חדשה
        </button>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-center gap-3">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span className="text-sm font-bold">{error}</span>
        </div>
      )}

      {/* New Ticket Form */}
      <AnimatePresence>
        {isFormOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="bg-white p-6 rounded-2xl border border-blue-100 shadow-lg shadow-blue-50/50"
          >
            <h2 className="text-lg font-black text-slate-800 mb-4 flex items-center gap-2">
              <Plus className="w-5 h-5 text-blue-600" />
              פתיחת פנייה חדשה
            </h2>

            <form onSubmit={handleCreateTicket} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">צרף מתכון קיים *</label>
                  <select
                    required
                    value={selectedRecipeId}
                    onChange={(e) => setSelectedRecipeId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all text-sm bg-slate-50 font-bold"
                  >
                    <option value="">-- בחר מתוך המתכונים שלך --</option>
                    {recipes.map(recipe => (
                      <option key={recipe.id} value={recipe.id}>{recipe.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">השאלה או הבקשה שלך לגבי המתכון *</label>
                <textarea
                  required
                  rows={4}
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                  placeholder="כתוב כאן בפירוט את שאלתך (לדוגמה: בעיה בחישוב ערכי סימון תזונתי, אלרגנים, או סיווג המוצר בהתאם לתקן 1145)"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all text-sm bg-slate-50 leading-relaxed font-medium"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-600 font-bold rounded-xl transition-all text-sm"
                >
                  ביטול
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center gap-2 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition-all text-sm disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  {submitting ? 'שולח...' : 'שלח פנייה למנהל'}
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {formSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
          <span className="text-sm font-bold">הפנייה נשלחה בהצלחה! מנהל המערכת יענה לך בקרוב.</span>
        </div>
      )}

      {/* Navigation / Filters bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-100 pb-3">
        <div className="flex gap-2">
          {(['all', 'open', 'closed'] as const).map((status) => (
            <button
              key={status}
              onClick={() => setFilterStatus(status)}
              className={`px-3 py-1.5 text-xs font-black rounded-lg transition-all ${
                filterStatus === status 
                  ? 'bg-slate-800 text-white' 
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {status === 'all' && 'כל הפניות'}
              {status === 'open' && 'פניות פתוחות'}
              {status === 'closed' && 'פניות סגורות'}
            </button>
          ))}
        </div>

        <div className="text-xs font-bold text-slate-400">
          נמצאו {filteredTickets.length} פניות
        </div>
      </div>

      {/* Tickets List */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-12">
          <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-slate-500 mt-3 font-bold">טוען פניות מהשרת...</p>
        </div>
      ) : filteredTickets.length === 0 ? (
        <div className="bg-slate-50 border border-dashed border-slate-200 rounded-2xl p-12 text-center">
          <MessageSquare className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-base font-black text-slate-700">אין פניות להצגה</p>
          <p className="text-sm text-slate-400 mt-1 max-w-sm mx-auto">
            {filterStatus === 'all' 
              ? 'עדיין לא נפתחו פניות במערכת. לחץ על כפתור "פנייה חדשה" כדי להתחיל.'
              : `אין פניות במצב ${filterStatus === 'open' ? 'פתוח' : 'סגור'} כרגע.`
            }
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredTickets.map((ticket) => (
            <div
              key={ticket.id}
              className={`bg-white border rounded-2xl shadow-sm transition-all overflow-hidden ${
                ticket.status === 'open' ? 'border-blue-100/80 shadow-blue-50/20' : 'border-slate-100'
              }`}
            >
              {/* Ticket Top bar */}
              <div className="px-6 py-4 bg-slate-50/50 border-b border-slate-100 flex flex-wrap justify-between items-center gap-3">
                <div className="flex items-center gap-3 flex-wrap">
                  <span className={`px-2.5 py-1 text-xs font-black rounded-full flex items-center gap-1 ${
                    ticket.status === 'open'
                      ? 'bg-blue-50 text-blue-700 border border-blue-200'
                      : 'bg-slate-100 text-slate-500 border border-slate-200'
                  }`}>
                    {ticket.status === 'open' ? (
                      <>
                        <Clock className="w-3.5 h-3.5" />
                        פתוח
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        סגור
                      </>
                    )}
                  </span>

                  <span className="text-xs font-black text-slate-400 font-sans">
                    #{ticket.id?.substring(0, 8).toUpperCase()}
                  </span>

                  <span className="flex items-center gap-1 text-xs text-slate-500 font-bold bg-white px-2 py-0.5 rounded-md border border-slate-100">
                    <BookOpen className="w-3.5 h-3.5 text-blue-500" />
                    מתכון: <strong className="text-slate-800">{ticket.recipeName}</strong>
                  </span>
                </div>

                <div className="flex items-center gap-4 text-xs font-bold text-slate-400">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {formatDate(ticket.createdAt)}
                  </span>

                  {isAdmin && ticket.status === 'open' && (
                    <span className="flex items-center gap-1 bg-amber-50 text-amber-900 px-2.5 py-0.5 rounded-md text-[11px] font-black border border-amber-100">
                      <User className="w-3 h-3 text-amber-600" />
                      מאת: {ticket.userName} ({ticket.userEmail})
                    </span>
                  )}
                </div>
              </div>

              {/* Ticket body */}
              <div className="p-6 space-y-4">
                <div className="space-y-1">
                  <h4 className="text-xs font-black text-slate-400 uppercase tracking-wide">תוכן השאלה:</h4>
                  <p className="text-sm text-slate-700 leading-relaxed font-medium whitespace-pre-wrap">
                    {ticket.question}
                  </p>
                </div>

                {/* Admin Answer Box */}
                {(ticket.adminReply || ticket.status === 'open') && (
                  <div className="border-t border-dashed border-slate-100 pt-4 space-y-3">
                    {ticket.adminReply ? (
                      <div className="bg-blue-50/50 rounded-xl p-4 border border-blue-100/50">
                        <div className="flex justify-between items-center mb-1">
                          <h4 className="text-xs font-black text-blue-800 flex items-center gap-1.5">
                            <CornerDownLeft className="w-3.5 h-3.5" />
                            תשובת המערכת:
                          </h4>
                          {ticket.adminRepliedAt && (
                            <span className="text-[10px] font-bold text-blue-400">
                              עודכן ב-{formatDate(ticket.adminRepliedAt)}
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-slate-700 leading-relaxed font-bold whitespace-pre-wrap">
                          {ticket.adminReply}
                        </p>
                      </div>
                    ) : (
                      !isAdmin && (
                        <div className="text-xs font-bold text-slate-400 flex items-center gap-1.5 italic bg-slate-50 p-2 rounded-lg">
                          <Clock className="w-3.5 h-3.5 animate-pulse" />
                          ממתין למענה מקצועי ממנהל המערכת...
                        </div>
                      )
                    )}

                    {/* Reply Form for Admin */}
                    {isAdmin && ticket.status === 'open' && (
                      <div className="space-y-2 mt-2">
                        <label className="block text-xs font-black text-slate-500">
                          {ticket.adminReply ? 'עדכן מענה לפנייה:' : 'כתוב מענה לפנייה:'}
                        </label>
                        <div className="flex gap-2">
                          <textarea
                            rows={2}
                            value={replyText[ticket.id!] || ''}
                            onChange={(e) => setReplyText(prev => ({ ...prev, [ticket.id!]: e.target.value }))}
                            placeholder="הזן כאן את התשובה המקצועית..."
                            className="flex-1 px-3 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-100 focus:outline-none bg-slate-50 font-medium"
                          />
                          <button
                            onClick={() => handleSendReply(ticket.id!)}
                            disabled={replyLoading[ticket.id!]}
                            className="px-4 bg-slate-800 hover:bg-slate-900 text-white text-xs font-black rounded-xl transition-all flex flex-col justify-center items-center gap-1 shrink-0"
                          >
                            <Send className="w-3.5 h-3.5" />
                            {ticket.adminReply ? 'עדכן' : 'שלח'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Actions bottom bar */}
                <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                  {/* Both User and Admin can close the ticket */}
                  {ticket.status === 'open' && (
                    <button
                      onClick={() => handleUpdateStatus(ticket.id!, 'closed')}
                      className="px-4 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-black rounded-lg transition-all"
                    >
                      סגירת הפנייה
                    </button>
                  )}

                  {/* Admin can reopen closed tickets */}
                  {isAdmin && ticket.status === 'closed' && (
                    <button
                      onClick={() => handleUpdateStatus(ticket.id!, 'open')}
                      className="px-4 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-black rounded-lg transition-all"
                    >
                      פתיחה מחדש
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
