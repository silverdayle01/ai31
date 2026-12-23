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
  serverTimestamp,
  arrayUnion
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import { Recipe } from '../types';
import { safeLocalStorageGetJSON, safeLocalStorageSetJSON } from '../utils/safeStorage';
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
  Calendar,
  Megaphone,
  Users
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

export interface TicketMessage {
  id?: string;
  senderId: string;
  senderName: string;
  senderRole: 'admin' | 'user';
  text: string;
  createdAt: any;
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
  userRead?: boolean;
  createdAt: any;
  updatedAt: any;
  
  // New fields for admin-created general tickets and threads
  isGeneral?: boolean;
  targetType?: 'all' | 'group' | 'specific';
  createdBy?: 'admin' | 'user';
  messages?: TicketMessage[];
  group?: string;
  groupId?: string;
  targetGroup?: string;
}

interface TicketsManagerProps {
  isAdmin: boolean;
  isSuperAdmin?: boolean;
  recipes: Recipe[];
  systemUsers?: any[];
  currentUserProfile?: any;
  groups?: { id: string; name: string; description?: string; isDefault?: boolean }[];
}

export default function TicketsManager({ 
  isAdmin, 
  isSuperAdmin = false,
  recipes, 
  systemUsers = [],
  currentUserProfile,
  groups = []
}: TicketsManagerProps) {
  const userGroup = currentUserProfile?.group || 'יזמים';
  const userGroupId = currentUserProfile?.groupId || 'group-entrepreneurs';

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [readBroadcastTickets, setReadBroadcastTickets] = useState<string[]>([]);

  // Form states
  const [selectedRecipeId, setSelectedRecipeId] = useState('');
  const [questionText, setQuestionText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formSuccess, setFormSuccess] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);

  // Group-isolated user list (Group Admins can ONLY message members of their own group)
  const groupMembers = React.useMemo(() => {
    if (isSuperAdmin) return systemUsers;
    return systemUsers.filter((u) => {
      const uGroup = u.group || 'יזמים';
      const uGroupId = u.groupId || '';
      return uGroup === userGroup || (userGroupId && uGroupId === userGroupId);
    });
  }, [systemUsers, isSuperAdmin, userGroup, userGroupId]);

  // Admin ticket form states (always scoped to a group or a specific member in the group — never cross-group 'all')
  const [adminTicketType, setAdminTicketType] = useState<'group' | 'specific'>('group');
  const [adminSelectedGroup, setAdminSelectedGroup] = useState<string>(
    isSuperAdmin ? (groups[0]?.name || userGroup) : userGroup
  );
  const [adminSelectedUserId, setAdminSelectedUserId] = useState('');
  const [adminSubject, setAdminSubject] = useState('');

  // Keep Group Admin locked to their own group
  useEffect(() => {
    if (!isSuperAdmin) {
      setAdminSelectedGroup(userGroup);
      setSelectedGroupFilter(userGroup);
    } else if (!adminSelectedGroup && groups.length > 0) {
      setAdminSelectedGroup(groups[0].name);
    }
  }, [isSuperAdmin, userGroup, groups]);

  // Reply state
  const [replyText, setReplyText] = useState<{ [ticketId: string]: string }>({});
  const [replyLoading, setReplyLoading] = useState<{ [ticketId: string]: boolean }>({});

  // Filters
  const [filterStatus, setFilterStatus] = useState<'all' | 'open' | 'closed'>('all');
  const [selectedGroupFilter, setSelectedGroupFilter] = useState<string>(isSuperAdmin ? 'all' : userGroup);

  // Load read broadcast tickets from localStorage
  useEffect(() => {
    setReadBroadcastTickets(safeLocalStorageGetJSON<string[]>('read_broadcast_tickets', []));
  }, []);

  useEffect(() => {
    const user = auth.currentUser;
    if (!user) {
      setLoading(false);
      return;
    }

    setLoading(true);

    const getTimeMs = (t: any) => {
      if (!t?.createdAt) return 0;
      if (typeof t.createdAt?.toMillis === 'function') return t.createdAt.toMillis();
      if (typeof t.createdAt?.seconds === 'number') return t.createdAt.seconds * 1000;
      const ms = new Date(t.createdAt).getTime();
      return isNaN(ms) ? 0 : ms;
    };

    const isTicketInUserGroup = (t: Ticket) => {
      if (t.targetType === 'all') return false;
      const tGroup = t.group || '';
      const tGroupId = t.groupId || '';
      const tTargetGroup = t.targetGroup || '';
      if (tGroupId && userGroupId && tGroupId === userGroupId) return true;
      if (tGroup && tGroup === userGroup) return true;
      if (tTargetGroup && tTargetGroup === userGroup) return true;
      return false;
    };

    const markBroadcastsRead = (list: Ticket[]) => {
      if (isAdmin) return;
      const currentRead = safeLocalStorageGetJSON<string[]>('read_broadcast_tickets', []);
      const localReadToSave = [...currentRead];
      let updatedLocal = false;
      list.forEach((t) => {
        if (t.id && (t.userId === 'group' || t.userId === 'all' || t.targetType === 'group')) {
          if (!localReadToSave.includes(t.id)) {
            localReadToSave.push(t.id);
            updatedLocal = true;
          }
        }
      });
      if (updatedLocal) {
        setReadBroadcastTickets(localReadToSave);
        safeLocalStorageSetJSON('read_broadcast_tickets', localReadToSave);
        window.dispatchEvent(new Event('read_broadcast_tickets_updated'));
      }
    };

    try {
      // Only SuperAdmin queries tickets across all groups (and can view per-group).
      // Group Admins and regular users query STRICTLY within their own group only.
      if (isSuperAdmin) {
        const q = query(collection(db, 'tickets'), orderBy('createdAt', 'desc'));
        const unsubscribe = onSnapshot(q, (snapshot) => {
          const ticketList: Ticket[] = snapshot.docs.map(docSnap => ({
            id: docSnap.id,
            ...docSnap.data()
          } as Ticket));
          setTickets(ticketList);
          setLoading(false);
          setError(null);
        }, (err) => {
          handleFirestoreError(err, OperationType.LIST, 'tickets');
          setError('שגיאה בטעינת פניות מהשרת');
          setLoading(false);
        });
        return () => unsubscribe();
      }

      const buckets = new Map<string, Map<string, Ticket>>();
      const mergeAndPublish = () => {
        const merged = new Map<string, Ticket>();
        buckets.forEach((bucket) => {
          bucket.forEach((item, key) => {
            if (isTicketInUserGroup(item)) {
              merged.set(key, item);
            }
          });
        });
        const sorted = Array.from(merged.values()).sort((a, b) => getTimeMs(b) - getTimeMs(a));
        setTickets(sorted);
        markBroadcastsRead(sorted);
        setLoading(false);
        setError(null);
      };

      const subscribeBucket = (bucketKey: string, q: any) => {
        buckets.set(bucketKey, new Map());
        return onSnapshot(q, (snapshot: any) => {
          const nextMap = new Map<string, Ticket>();
          snapshot.docs.forEach((docSnap: any) => {
            nextMap.set(docSnap.id, { id: docSnap.id, ...docSnap.data() } as Ticket);
          });
          buckets.set(bucketKey, nextMap);
          mergeAndPublish();
        }, (err) => {
          handleFirestoreError(err, OperationType.LIST, 'tickets');
          setError('שגיאה בטעינת פניות מהשרת');
          setLoading(false);
        });
      };

      const unsubs = [
        subscribeBucket('group', query(collection(db, 'tickets'), where('group', '==', userGroup))),
        subscribeBucket('targetGroup', query(collection(db, 'tickets'), where('targetGroup', '==', userGroup)))
      ];
      if (userGroupId) {
        unsubs.push(
          subscribeBucket('groupId', query(collection(db, 'tickets'), where('groupId', '==', userGroupId)))
        );
      }

      return () => unsubs.forEach(u => u());
    } catch (err) {
      console.error(err);
      setError('שגיאה בהתחברות למסד הנתונים');
      setLoading(false);
    }
  }, [isAdmin, isSuperAdmin, userGroup, userGroupId]);

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    const user = auth.currentUser;
    if (!user) return;

    if (isAdmin) {
      if (!adminSubject.trim() || !questionText.trim()) {
        setError('אנא הזן נושא ותוכן לפנייה');
        return;
      }
      if (adminTicketType === 'specific' && !adminSelectedUserId) {
        setError('אנא בחר משתמש יעד מתוך הקבוצה');
        return;
      }
    } else {
      if (!selectedRecipeId || !questionText.trim()) {
        setError('אנא בחר מתכון והזן שאלה');
        return;
      }
    }

    setSubmitting(true);
    setError(null);

    try {
      let ticketData;

      if (isAdmin) {
        if (adminTicketType === 'group') {
          const effectiveGroupName = isSuperAdmin ? (adminSelectedGroup || userGroup) : userGroup;
          const matchedGroup = groups.find(g => g.name === effectiveGroupName);
          const effectiveGroupId = isSuperAdmin
            ? (matchedGroup?.id || userGroupId)
            : userGroupId;

          ticketData = {
            recipeId: 'general',
            recipeName: adminSubject.trim(),
            question: questionText.trim(),
            status: 'open' as const,
            userId: 'group',
            userEmail: '',
            userName: `קבוצת ${effectiveGroupName}`,
            group: effectiveGroupName,
            groupId: effectiveGroupId,
            targetGroup: effectiveGroupName,
            adminReply: '',
            userRead: false,
            isGeneral: true,
            targetType: 'group' as const,
            createdBy: 'admin' as const,
            createdByUid: user.uid,
            createdByName: currentUserProfile?.displayName || user.displayName || user.email || 'מנהל קבוצה',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          };
        } else {
          const targetUser = groupMembers.find(u => u.id === adminSelectedUserId || u.uid === adminSelectedUserId);
          if (!targetUser) {
            setError('לא ניתן לשלוח הודעה למשתמש שאינו שייך לקבוצה שלך.');
            setSubmitting(false);
            return;
          }
          const targetGroupName = isSuperAdmin ? (targetUser.group || userGroup) : userGroup;
          const targetGroupId = isSuperAdmin
            ? (targetUser.groupId || groups.find(g => g.name === targetGroupName)?.id || userGroupId)
            : userGroupId;

          ticketData = {
            recipeId: 'general',
            recipeName: adminSubject.trim(),
            question: questionText.trim(),
            status: 'open' as const,
            userId: targetUser.uid || targetUser.id || adminSelectedUserId,
            userEmail: targetUser.email || '',
            userName: targetUser.displayName || targetUser.email || 'משתמש',
            group: targetGroupName,
            groupId: targetGroupId,
            targetGroup: targetGroupName,
            adminReply: '',
            userRead: false,
            isGeneral: true,
            targetType: 'specific' as const,
            createdBy: 'admin' as const,
            createdByUid: user.uid,
            createdByName: currentUserProfile?.displayName || user.displayName || user.email || 'מנהל קבוצה',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          };
        }
      } else {
        const attachedRecipe = recipes.find(r => r.id === selectedRecipeId);
        if (!attachedRecipe) {
          setError('המתכון שנבחר לא נמצא');
          setSubmitting(false);
          return;
        }

        ticketData = {
          recipeId: selectedRecipeId,
          recipeName: attachedRecipe.name,
          question: questionText.trim(),
          status: 'open' as const,
          userId: user.uid,
          userEmail: user.email || '',
          userName: currentUserProfile?.displayName || user.displayName || user.email || 'משתמש',
          group: userGroup,
          groupId: userGroupId,
          targetGroup: userGroup,
          adminReply: '',
          userRead: true,
          isGeneral: false,
          targetType: 'specific' as const,
          createdBy: 'user' as const,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        };
      }

      await addDoc(collection(db, 'tickets'), ticketData);
      
      setQuestionText('');
      setSelectedRecipeId('');
      setAdminSubject('');
      setAdminSelectedUserId('');
      setAdminTicketType('group');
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

  const handleSendReply = async (ticketId: string, ticket: Ticket) => {
    const text = replyText[ticketId]?.trim();
    if (!text) {
      alert('אנא הזן תוכן לתשובה');
      return;
    }

    const user = auth.currentUser;
    if (!user) return;

    setReplyLoading(prev => ({ ...prev, [ticketId]: true }));

    try {
      const isSenderAdmin = isAdmin;
      
      const newMsg: TicketMessage = {
        senderId: user.uid,
        senderName: user.displayName || user.email || (isSenderAdmin ? 'מנהל' : 'משתמש'),
        senderRole: isSenderAdmin ? 'admin' : 'user',
        text,
        createdAt: new Date().toISOString()
      };

      const existingMessages = ticket.messages || [];
      let updatedMessages: TicketMessage[] = [];

      if (existingMessages.length > 0) {
        updatedMessages = [...existingMessages, newMsg];
      } else {
        const legacyMessages: TicketMessage[] = [
          {
            senderId: ticket.userId,
            senderName: ticket.userName,
            senderRole: ticket.createdBy === 'admin' ? 'admin' : 'user',
            text: ticket.question,
            createdAt: ticket.createdAt?.seconds ? new Date(ticket.createdAt.seconds * 1000).toISOString() : new Date().toISOString()
          }
        ];

        if (ticket.adminReply) {
          legacyMessages.push({
            senderId: 'admin',
            senderName: 'מנהל מערכת',
            senderRole: 'admin',
            text: ticket.adminReply,
            createdAt: ticket.adminRepliedAt?.seconds 
              ? new Date(ticket.adminRepliedAt.seconds * 1000).toISOString() 
              : ticket.updatedAt?.seconds 
              ? new Date(ticket.updatedAt.seconds * 1000).toISOString()
              : new Date().toISOString()
          });
        }

        updatedMessages = [...legacyMessages, newMsg];
      }

      const updateData: any = {
        messages: updatedMessages,
        updatedAt: serverTimestamp(),
        userRead: isSenderAdmin ? false : true
      };

      if (isSenderAdmin) {
        updateData.adminReply = text;
        updateData.adminRepliedAt = serverTimestamp();
      }

      await updateDoc(doc(db, 'tickets', ticketId), updateData);
      
      setReplyText(prev => ({ ...prev, [ticketId]: '' }));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `tickets/${ticketId}`);
      alert('נכשל בשליחת התשובה');
    } finally {
      setReplyLoading(prev => ({ ...prev, [ticketId]: false }));
    }
  };

  const getTicketMessages = (ticket: Ticket) => {
    if (ticket.messages && ticket.messages.length > 0) {
      return ticket.messages;
    }
    
    const list = [
      {
        senderId: ticket.userId,
        senderName: ticket.userName,
        senderRole: (ticket.createdBy === 'admin' ? 'admin' : 'user') as 'admin' | 'user',
        text: ticket.question,
        createdAt: ticket.createdAt
      }
    ];
    
    if (ticket.adminReply) {
      list.push({
        senderId: 'admin',
        senderName: 'מנהל מערכת',
        senderRole: 'admin' as const,
        text: ticket.adminReply,
        createdAt: ticket.adminRepliedAt || ticket.updatedAt
      });
    }
    
    return list;
  };

  const filteredTickets = tickets.filter(t => {
    if (filterStatus !== 'all' && t.status !== filterStatus) return false;
    if (isSuperAdmin && selectedGroupFilter !== 'all') {
      const tGroup = t.group || 'יזמים';
      if (tGroup !== selectedGroupFilter) return false;
    }
    return true;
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
        <div className="space-y-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-black text-slate-800 flex items-center gap-2">
              <MessageSquare className="w-7 h-7 text-blue-600" />
              מערכת פניות והודעות
            </h1>
            {!isSuperAdmin && (
              <span className="px-3 py-1 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-full text-xs font-black flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-indigo-600" />
                קבוצת {userGroup} בלבד
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500">
            {isSuperAdmin 
              ? 'ניהול פניות והודעות לפי קבוצות (הפרדה מלאה בין קבוצות)'
              : isAdmin
              ? `ניהול הודעות, פניות ותמיכה בתוך קבוצת ${userGroup} בלבד`
              : `הודעות ופניות משותפות בתוך קבוצת ${userGroup} בלבד`
            }
          </p>
        </div>

        <button
          onClick={() => setIsFormOpen(!isFormOpen)}
          className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition-all shadow-md shadow-blue-100 text-sm"
        >
          {isFormOpen ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {isAdmin ? 'הודעה / פנייה חדשה בקבוצה' : 'פנייה חדשה'}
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
              {isAdmin ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1">נמען ההודעה (בתוך הקבוצה בלבד) *</label>
                      <div className="flex flex-wrap gap-4 p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                        <label className="flex items-center gap-2 text-xs font-black text-slate-700 cursor-pointer">
                          <input 
                            type="radio" 
                            name="targetType" 
                            checked={adminTicketType === 'group'} 
                            onChange={() => setAdminTicketType('group')} 
                            className="text-blue-600 focus:ring-blue-100"
                          />
                          {isSuperAdmin ? 'קבוצה ספציפית' : `כל חברי קבוצת ${userGroup}`}
                        </label>
                        <label className="flex items-center gap-2 text-xs font-black text-slate-700 cursor-pointer">
                          <input 
                            type="radio" 
                            name="targetType" 
                            checked={adminTicketType === 'specific'} 
                            onChange={() => setAdminTicketType('specific')} 
                            className="text-blue-600 focus:ring-blue-100"
                          />
                          {isSuperAdmin ? 'משתמש ספציפי' : `משתמש ספציפי בקבוצת ${userGroup}`}
                        </label>
                      </div>
                    </div>

                    {adminTicketType === 'group' && (
                      <div>
                        <label className="block text-xs font-bold text-slate-500 mb-1">קבוצת יעד *</label>
                        {isSuperAdmin ? (
                          <select
                            required
                            value={adminSelectedGroup}
                            onChange={(e) => setAdminSelectedGroup(e.target.value)}
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all text-sm bg-slate-50 font-bold"
                          >
                            {groups.map(g => (
                              <option key={g.id} value={g.name}>קבוצת {g.name}</option>
                            ))}
                          </select>
                        ) : (
                          <div className="flex items-center gap-2 px-3 py-2.5 bg-indigo-50/70 border border-indigo-200 rounded-xl text-xs font-bold text-indigo-900">
                            <Lock className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                            <span>קבוצת <strong>{userGroup}</strong> (בתוך הקבוצה שלך בלבד)</span>
                          </div>
                        )}
                      </div>
                    )}

                    {adminTicketType === 'specific' && (
                      <div>
                        <label className="block text-xs font-bold text-slate-500 mb-1">
                          {isSuperAdmin ? 'בחר משתמש יעד *' : `בחר משתמש מתוך קבוצת ${userGroup} *`}
                        </label>
                        <select
                          required
                          value={adminSelectedUserId}
                          onChange={(e) => setAdminSelectedUserId(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all text-sm bg-slate-50 font-bold"
                        >
                          <option value="">-- בחר משתמש מהרשימה --</option>
                          {groupMembers.map(u => (
                            <option key={u.id || u.uid} value={u.id || u.uid}>
                              {u.displayName || u.email || 'משתמש ללא שם'} ({u.email || 'ללא אימייל'}) {isSuperAdmin && u.group ? `[${u.group}]` : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">נושא ההודעה / הפנייה *</label>
                    <input
                      type="text"
                      required
                      value={adminSubject}
                      onChange={(e) => setAdminSubject(e.target.value)}
                      placeholder="הזן את נושא ההודעה (לדוגמה: הנחיות עבודה לקבוצה, עדכון נהלים או פנייה אישית)"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all text-sm bg-slate-50 font-bold"
                    />
                  </div>
                </div>
              ) : (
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

                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">שיוך לקבוצה</label>
                    <div className="flex items-center gap-2 px-3 py-2.5 bg-indigo-50/70 border border-indigo-200 rounded-xl text-xs font-bold text-indigo-900">
                      <Users className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span>קבוצת <strong>{userGroup}</strong> (משותף לחברי הקבוצה)</span>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">
                  {isAdmin ? 'תוכן הפנייה / הודעה כללית *' : 'השאלה או הבקשה שלך לגבי המתכון *'}
                </label>
                <textarea
                  required
                  rows={4}
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                  placeholder={isAdmin 
                    ? "כתוב כאן בפירוט את תוכן ההודעה או הפנייה עבור הנמען/נים..." 
                    : "כתוב כאן בפירוט את שאלתך (לדוגמה: בעיה בחישוב ערכי סימון תזונתי, אלרגנים, או סיווג המוצר בהתאם לתקן 1145)"
                  }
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
                  {submitting ? 'שולח...' : (isAdmin ? 'פרסם ושלח פנייה' : 'שלח פנייה למנהל')}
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
        <div className="flex flex-wrap items-center gap-3">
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

          {/* Group Filter for SuperAdmin ONLY */}
          {isSuperAdmin && (
            <div className="flex items-center gap-2 bg-indigo-50/80 border border-indigo-200 px-3 py-1 rounded-xl">
              <Users className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span className="text-xs font-black text-indigo-950">סינון לפי קבוצה:</span>
              <select
                value={selectedGroupFilter}
                onChange={(e) => setSelectedGroupFilter(e.target.value)}
                className="bg-white border border-indigo-300 rounded-lg px-2.5 py-1 text-xs font-black text-indigo-900 outline-none cursor-pointer"
              >
                <option value="all">כל הקבוצות ({tickets.length})</option>
                {groups.map(g => {
                  const count = tickets.filter(t => (t.group || 'יזמים') === g.name).length;
                  return (
                    <option key={g.id} value={g.name}>
                      קבוצת {g.name} ({count})
                    </option>
                  );
                })}
              </select>
            </div>
          )}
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
          {filteredTickets.map((ticket) => {
            const messages = getTicketMessages(ticket);
            return (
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

                    {ticket.isGeneral && (
                      <span className="px-2.5 py-1 text-xs font-black rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center gap-1">
                        <Megaphone className="w-3.5 h-3.5 text-indigo-500" />
                        {ticket.targetType === 'group' || ticket.userId === 'group' || ticket.userId === 'all'
                          ? `הודעה לחברי קבוצת ${ticket.group || userGroup}`
                          : 'פנייה יזומה מהמנהל'}
                      </span>
                    )}

                    {(() => {
                      const isGroupBroadcast = ticket.targetType === 'group' || ticket.userId === 'group' || ticket.userId === 'all';
                      const isUnread = isAdmin
                        ? (ticket.status === 'open' && ticket.createdBy !== 'admin' && !ticket.adminReply)
                        : (isGroupBroadcast
                            ? !readBroadcastTickets.includes(ticket.id!)
                            : ticket.userRead === false);
                      return isUnread ? (
                        <span className="px-2.5 py-1 text-xs font-black rounded-full bg-rose-500 text-white border border-rose-400 animate-pulse flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping shrink-0" />
                          חדש!
                        </span>
                      ) : null;
                    })()}

                    <span className="text-xs font-black text-slate-400 font-sans">
                      #{ticket.id?.substring(0, 8).toUpperCase()}
                    </span>

                    <span className="flex items-center gap-1 text-xs text-slate-500 font-bold bg-white px-2 py-0.5 rounded-md border border-slate-100">
                      <BookOpen className="w-3.5 h-3.5 text-blue-500" />
                      מתכון: <strong className="text-slate-800">{ticket.recipeName}</strong>
                    </span>

                    {/* Group Badge */}
                    <span className="px-2.5 py-1 text-xs font-black rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center gap-1">
                      <Users className="w-3 h-3 text-indigo-600" />
                      קבוצת {ticket.group || 'יזמים'}
                    </span>
                  </div>

                  <div className="flex items-center gap-4 text-xs font-bold text-slate-400">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {formatDate(ticket.createdAt)}
                    </span>

                    {(isAdmin || ticket.isGeneral) && (
                      <span className="flex items-center gap-1 bg-amber-50 text-amber-900 px-2.5 py-0.5 rounded-md text-[11px] font-black border border-amber-100">
                        <User className="w-3 h-3 text-amber-600" />
                        מאת: {ticket.userName} {ticket.userEmail ? `(${ticket.userEmail})` : ''}
                      </span>
                    )}
                  </div>
                </div>

                {/* Ticket body */}
                <div className="p-6 space-y-4">
                  {/* Messages Timeline Thread */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-black text-slate-400 uppercase tracking-wide">היסטוריית הודעות ושיח:</h4>
                    <div className="space-y-3">
                      {messages.map((msg, idx) => {
                        const isMsgAdmin = msg.senderRole === 'admin';
                        return (
                          <div 
                            key={idx}
                            className={`p-4 rounded-xl border text-sm transition-all ${
                              isMsgAdmin 
                                ? 'bg-blue-50/40 border-blue-100/50 mr-6' 
                                : 'bg-slate-50 border-slate-100 ml-6'
                            }`}
                          >
                            <div className="flex justify-between items-center mb-1.5 flex-wrap gap-2">
                              <span className={`text-xs font-black flex items-center gap-1.5 ${
                                isMsgAdmin ? 'text-blue-800' : 'text-slate-700'
                              }`}>
                                {isMsgAdmin ? (
                                  <>
                                    <CornerDownLeft className="w-3.5 h-3.5 text-blue-600" />
                                    מענה מהמנהל: {msg.senderName}
                                  </>
                                ) : (
                                  <>
                                    <User className="w-3.5 h-3.5 text-slate-500" />
                                    הודעה: {msg.senderName}
                                  </>
                                )}
                              </span>
                              <span className="text-[10px] font-bold text-slate-400">
                                {formatDate(msg.createdAt)}
                              </span>
                            </div>
                            <p className="text-sm text-slate-700 leading-relaxed font-medium whitespace-pre-wrap">
                              {msg.text}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Reply Form */}
                  {ticket.status === 'open' && (
                    <div className="border-t border-dashed border-slate-200 pt-4 space-y-2">
                      {isAdmin || !ticket.isGeneral ? (
                        <div className="space-y-2">
                          <label className="block text-xs font-black text-slate-500">
                            הוסף תגובה לשיחה:
                          </label>
                          <div className="flex gap-2">
                            <textarea
                              rows={2}
                              value={replyText[ticket.id!] || ''}
                              onChange={(e) => setReplyText(prev => ({ ...prev, [ticket.id!]: e.target.value }))}
                              placeholder="הקלד את תגובתך כאן..."
                              className="flex-1 px-3 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-100 focus:outline-none bg-slate-50 font-medium"
                            />
                            <button
                              onClick={() => handleSendReply(ticket.id!, ticket)}
                              disabled={replyLoading[ticket.id!]}
                              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-black rounded-xl transition-all flex flex-col justify-center items-center gap-1 shrink-0"
                            >
                              <Send className="w-3.5 h-3.5" />
                              שליחה
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="text-xs font-bold text-slate-400 bg-slate-50 p-3 rounded-xl flex items-center gap-1.5 border border-slate-150">
                          <AlertCircle className="w-4 h-4 text-slate-400" />
                          זוהי פנייה כללית ממנהל המערכת. פנייה זו היא לקריאה בלבד ולא ניתן להגיב עליה.
                        </div>
                      )}
                    </div>
                  )}

                  {/* Actions bottom bar */}
                  <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                    {/* Both User and Admin can close the ticket, if it's open */}
                    {ticket.status === 'open' && (isAdmin || !ticket.isGeneral) && (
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
            );
          })}
        </div>
      )}
    </div>
  );
}
