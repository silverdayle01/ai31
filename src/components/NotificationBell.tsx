import React, { useState, useEffect, useRef } from 'react';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  orderBy, 
  addDoc, 
  doc,
  updateDoc,
  serverTimestamp 
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import { 
  Bell, 
  Megaphone, 
  MessageSquare, 
  Plus, 
  X, 
  Check, 
  Clock, 
  Send,
  AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Announcement } from '../types';

interface NotificationItem {
  id: string;
  type: 'ticket_reply' | 'admin_ticket_pending' | 'announcement';
  title: string;
  content: string;
  date: any;
  rawItem: any;
}

interface NotificationBellProps {
  user: any;
  isAdmin: boolean;
  onSwitchTab: (tab: string) => void;
}

export default function NotificationBell({ user, isAdmin, onSwitchTab }: NotificationBellProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [tickets, setTickets] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [readAnnouncements, setReadAnnouncements] = useState<string[]>([]);
  const [readBroadcastTickets, setReadBroadcastTickets] = useState<string[]>([]);
  const [isPublishing, setIsPublishing] = useState(false);
  
  // Announcement form states
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);

  // Load read status from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('read_announcements');
    if (saved) {
      try {
        setReadAnnouncements(JSON.parse(saved));
      } catch (e) {
        console.error('Failed to parse read announcements', e);
      }
    }

    const savedTickets = localStorage.getItem('read_broadcast_tickets');
    if (savedTickets) {
      try {
        setReadBroadcastTickets(JSON.parse(savedTickets));
      } catch (e) {
        console.error('Failed to parse read broadcast tickets', e);
      }
    }
  }, []);

  // Sync state when local broadcast tickets update event is fired
  useEffect(() => {
    const handleLocalUpdate = () => {
      const savedTickets = localStorage.getItem('read_broadcast_tickets');
      if (savedTickets) {
        try {
          setReadBroadcastTickets(JSON.parse(savedTickets));
        } catch (e) {
          console.error(e);
        }
      }
    };

    window.addEventListener('read_broadcast_tickets_updated', handleLocalUpdate);
    return () => {
      window.removeEventListener('read_broadcast_tickets_updated', handleLocalUpdate);
    };
  }, []);

  // Subscribe to tickets for notifications
  useEffect(() => {
    if (!user) return;

    if (isAdmin) {
      // Admins get notified of open tickets with no reply yet
      const q = query(
        collection(db, 'tickets'),
        where('status', '==', 'open'),
        orderBy('createdAt', 'desc')
      );
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const list: any[] = [];
        snapshot.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() });
        });
        setTickets(list);
      }, (err) => {
        console.error('Error fetching tickets for notifications:', err);
      });
      return () => unsubscribe();
    } else {
      // Regular users get notified of their own tickets AND general broadcast tickets ('all')
      const qUser = query(
        collection(db, 'tickets'),
        where('userId', '==', user.uid),
        orderBy('createdAt', 'desc')
      );
      const qAll = query(
        collection(db, 'tickets'),
        where('userId', '==', 'all'),
        orderBy('createdAt', 'desc')
      );

      let userTickets: any[] = [];
      let allTickets: any[] = [];

      const combineAndSet = () => {
        const combined = [...userTickets, ...allTickets];
        setTickets(combined);
      };

      const unsubUser = onSnapshot(qUser, (snapshot) => {
        userTickets = [];
        snapshot.forEach((docSnap) => {
          userTickets.push({ id: docSnap.id, ...docSnap.data() });
        });
        combineAndSet();
      }, (err) => {
        console.error('Error fetching user tickets for notifications:', err);
      });

      const unsubAll = onSnapshot(qAll, (snapshot) => {
        allTickets = [];
        snapshot.forEach((docSnap) => {
          allTickets.push({ id: docSnap.id, ...docSnap.data() });
        });
        combineAndSet();
      }, (err) => {
        console.error('Error fetching broadcast tickets for notifications:', err);
      });

      return () => {
        unsubUser();
        unsubAll();
      };
    }
  }, [user, isAdmin]);

  // Subscribe to system announcements
  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'announcements'),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list: Announcement[] = [];
      snapshot.forEach((docSnap) => {
        list.push({ id: docSnap.id, ...docSnap.data() } as Announcement);
      });
      setAnnouncements(list);
    }, (err) => {
      console.error('Error fetching announcements:', err);
    });

    return () => unsubscribe();
  }, [user]);

  // Click outside to close dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setIsPublishing(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Build list of active notifications
  const notifications: NotificationItem[] = [];

  // 1. Add support tickets notifications
  tickets.forEach(ticket => {
    if (isAdmin) {
      // Admins see pending open tickets with no answer yet
      if (!ticket.adminReply) {
        notifications.push({
          id: `ticket-pending-${ticket.id}`,
          type: 'admin_ticket_pending',
          title: 'פנייה חדשה ממתינה לטיפול',
          content: `מאת ${ticket.userName}: "${ticket.question}"`,
          date: ticket.createdAt,
          rawItem: ticket
        });
      }
    } else {
      // Users see unread ticket replies or admin-initiated tickets
      if (ticket.userId === 'all') {
        const isRead = readBroadcastTickets.includes(ticket.id!);
        if (!isRead) {
          notifications.push({
            id: `ticket-broadcast-${ticket.id}`,
            type: 'ticket_reply',
            title: `הודעה כללית מהמנהל: ${ticket.recipeName}`,
            content: ticket.question,
            date: ticket.createdAt,
            rawItem: ticket
          });
        }
      } else {
        if (ticket.userRead === false && (ticket.adminReply || ticket.createdBy === 'admin')) {
          if (ticket.createdBy === 'admin') {
            notifications.push({
              id: `ticket-direct-${ticket.id}`,
              type: 'ticket_reply',
              title: `פנייה יזומה מהמנהל: ${ticket.recipeName}`,
              content: ticket.question,
              date: ticket.createdAt,
              rawItem: ticket
            });
          } else if (ticket.adminReply) {
            notifications.push({
              id: `ticket-reply-${ticket.id}`,
              type: 'ticket_reply',
              title: `תשובה חדשה לפנייה: ${ticket.recipeName}`,
              content: ticket.adminReply,
              date: ticket.adminRepliedAt || ticket.updatedAt,
              rawItem: ticket
            });
          }
        }
      }
    }
  });

  // 2. Add unread general announcements
  announcements.forEach(ann => {
    if (ann.id && !readAnnouncements.includes(ann.id)) {
      notifications.push({
        id: `announcement-${ann.id}`,
        type: 'announcement',
        title: ann.title,
        content: ann.content,
        date: ann.createdAt,
        rawItem: ann
      });
    }
  });

  // Sort notifications by newest first
  notifications.sort((a, b) => {
    const timeA = a.date?.seconds ? a.date.seconds * 1000 : new Date(a.date).getTime() || 0;
    const timeB = b.date?.seconds ? b.date.seconds * 1000 : new Date(b.date).getTime() || 0;
    return timeB - timeA;
  });

  const unreadCount = notifications.length;

  const handleMarkAnnouncementRead = (annId: string) => {
    const updated = [...readAnnouncements, annId];
    setReadAnnouncements(updated);
    localStorage.setItem('read_announcements', JSON.stringify(updated));
  };

  const handleViewTicket = async (ticket: any) => {
    setIsOpen(false);
    onSwitchTab('tickets');
    if (!isAdmin) {
      if (ticket.userId === 'all') {
        const updated = [...readBroadcastTickets];
        if (!updated.includes(ticket.id)) {
          updated.push(ticket.id);
          setReadBroadcastTickets(updated);
          localStorage.setItem('read_broadcast_tickets', JSON.stringify(updated));
          window.dispatchEvent(new Event('read_broadcast_tickets_updated'));
        }
      } else {
        try {
          await updateDoc(doc(db, 'tickets', ticket.id), {
            userRead: true
          });
        } catch (e) {
          console.error('Error marking ticket as read on view:', e);
        }
      }
    }
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annContent.trim()) {
      setError('אנא מלא את כל השדות');
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccess(false);

    try {
      await addDoc(collection(db, 'announcements'), {
        title: annTitle.trim(),
        content: annContent.trim(),
        createdAt: serverTimestamp(),
        createdBy: user?.email || 'מנהל מערכת'
      });

      setAnnTitle('');
      setAnnContent('');
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        setIsPublishing(false);
      }, 2000);
    } catch (err: any) {
      console.error('Failed to publish announcement:', err);
      setError('שגיאה בפרסום ההודעה. אנא נסה שוב.');
    } finally {
      setSubmitting(false);
    }
  };

  const formatDate = (timestamp: any) => {
    if (!timestamp) return 'עכשיו';
    const date = timestamp.seconds ? new Date(timestamp.seconds * 1000) : new Date(timestamp);
    return date.toLocaleDateString('he-IL', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="relative" ref={dropdownRef} id="notification-bell-container">
      {/* Trigger Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 text-stone-500 hover:text-blue-600 hover:bg-stone-50/50 rounded-xl transition-all cursor-pointer bg-transparent border-none shadow-none focus:outline-none"
        title="התראות והודעות"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-black text-white ring-2 ring-white animate-bounce">
            {unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Card */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="absolute left-0 mt-3 w-80 sm:w-96 bg-white rounded-2xl border border-stone-200 shadow-xl z-50 overflow-hidden text-right"
            dir="rtl"
          >
            {/* Header */}
            <div className="px-5 py-4 bg-stone-50/80 border-b border-stone-200 flex justify-between items-center">
              <div>
                <h3 className="font-black text-slate-800 text-sm">מרכז הודעות ועדכונים</h3>
                <p className="text-[10px] text-stone-400 font-bold">
                  {unreadCount > 0 ? `יש לך ${unreadCount} הודעות שלא נקראו` : 'אין הודעות חדשות'}
                </p>
              </div>
              
              {isAdmin && !isPublishing && (
                <button
                  onClick={() => setIsPublishing(true)}
                  className="flex items-center gap-1 px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-black rounded-lg transition-all shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  הודעה חדשה
                </button>
              )}

              {isPublishing && (
                <button
                  onClick={() => {
                    setIsPublishing(false);
                    setError(null);
                  }}
                  className="p-1.5 hover:bg-stone-200 text-stone-500 rounded-lg transition-all"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Content Area */}
            <div className="max-h-[350px] overflow-y-auto">
              {isPublishing ? (
                /* Admin Publish Announcement Form */
                <form onSubmit={handlePublishAnnouncement} className="p-4 space-y-3.5">
                  <h4 className="text-xs font-black text-slate-700">שליחת הודעה כללית לכל המשתמשים</h4>
                  
                  {error && (
                    <div className="p-2.5 bg-red-50 border border-red-100 text-red-700 rounded-lg text-xs font-bold flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  {success && (
                    <div className="p-2.5 bg-emerald-50 border border-emerald-100 text-emerald-800 rounded-lg text-xs font-bold flex items-center gap-2">
                      <Check className="w-4 h-4 shrink-0" />
                      <span>ההודעה פורסמה בהצלחה!</span>
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-stone-500">נושא ההודעה *</label>
                    <input
                      type="text"
                      required
                      value={annTitle}
                      onChange={(e) => setAnnTitle(e.target.value)}
                      placeholder="לדוגמה: עדכון גרסה של המערכת או הנחיות חדשות"
                      className="w-full px-3 py-1.5 border border-stone-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-100 outline-none bg-stone-50 font-bold"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-stone-500">תוכן ההודעה *</label>
                    <textarea
                      required
                      rows={3}
                      value={annContent}
                      onChange={(e) => setAnnContent(e.target.value)}
                      placeholder="הזן כאן את פרטי ההודעה המלאים עבור המשתמשים..."
                      className="w-full px-3 py-1.5 border border-stone-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-100 outline-none bg-stone-50 font-medium leading-relaxed"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full flex items-center justify-center gap-2 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-all shadow-md shadow-blue-100 disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {submitting ? 'שולח...' : 'פרסם הודעה כללית'}
                  </button>
                </form>
              ) : notifications.length === 0 ? (
                /* Empty State */
                <div className="py-12 text-center px-4">
                  <div className="w-10 h-10 bg-stone-50 rounded-full flex items-center justify-center text-stone-300 mx-auto mb-2 border border-stone-100">
                    <Check className="w-5 h-5" />
                  </div>
                  <p className="text-xs font-black text-slate-700">הכל מעודכן!</p>
                  <p className="text-[10px] text-stone-400 mt-0.5">אין לך הודעות או התראות חדשות כרגע.</p>
                </div>
              ) : (
                /* Notifications List */
                <div className="divide-y divide-stone-100">
                  {notifications.map((item) => (
                    <div 
                      key={item.id} 
                      className={`p-4 transition-all hover:bg-stone-50/50 flex gap-3 ${
                        item.type === 'announcement' ? 'bg-amber-50/10' : ''
                      }`}
                    >
                      {/* Icon */}
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border mt-0.5 ${
                        item.type === 'announcement' 
                          ? 'bg-amber-50 text-amber-600 border-amber-100' 
                          : item.type === 'admin_ticket_pending'
                          ? 'bg-purple-50 text-purple-600 border-purple-100'
                          : 'bg-blue-50 text-blue-600 border-blue-100'
                      }`}>
                        {item.type === 'announcement' ? (
                          <Megaphone className="w-4 h-4" />
                        ) : (
                          <MessageSquare className="w-4 h-4" />
                        )}
                      </div>

                      {/* Details */}
                      <div className="flex-1 space-y-1">
                        <div className="flex justify-between items-start gap-2">
                          <h4 className="text-xs font-black text-slate-800 leading-tight">
                            {item.title}
                          </h4>
                          <span className="text-[9px] text-stone-400 font-bold whitespace-nowrap flex items-center gap-0.5">
                            <Clock className="w-2.5 h-2.5" />
                            {formatDate(item.date)}
                          </span>
                        </div>
                        <p className="text-[11px] text-stone-500 leading-relaxed font-medium whitespace-pre-wrap">
                          {item.content}
                        </p>

                        {/* Action buttons */}
                        <div className="flex justify-end gap-1.5 pt-1.5">
                          {item.type === 'announcement' ? (
                            <button
                              onClick={() => handleMarkAnnouncementRead(item.rawItem.id)}
                              className="flex items-center gap-1 px-2.5 py-1 bg-stone-100 hover:bg-stone-200 text-stone-600 rounded-md text-[10px] font-black transition-all"
                            >
                              <Check className="w-3 h-3" />
                              סמן כנקרא
                            </button>
                          ) : (
                            <button
                              onClick={() => handleViewTicket(item.rawItem)}
                              className="flex items-center gap-1 px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-600 border border-blue-100 rounded-md text-[10px] font-black transition-all"
                            >
                              צפה בפנייה ➜
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
