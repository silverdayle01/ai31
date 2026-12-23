import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle, AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import {
  NotificationItem,
  subscribeNotifications,
  dismissNotification
} from '../utils/notification';

export const FloatingNotificationContainer: React.FC = () => {
  const [items, setItems] = useState<NotificationItem[]>([]);

  useEffect(() => {
    return subscribeNotifications(setItems);
  }, []);

  if (items.length === 0) return null;

  return (
    <div
      dir="rtl"
      className="fixed top-6 left-1/2 -translate-x-1/2 z-[999999] flex flex-col items-center gap-3 w-[92%] sm:w-auto sm:min-w-[360px] sm:max-w-[500px] pointer-events-none select-none"
      style={{ isolation: 'isolate' }}
    >
      <AnimatePresence mode="popLayout">
        {items.map((item) => {
          const isWarning = item.type === 'warning';
          const isError = item.type === 'error';
          const isSuccess = item.type === 'success';

          const icon = isWarning ? (
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
          ) : isError ? (
            <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
          ) : isSuccess ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : (
            <Info className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
          );

          const defaultTitle = isWarning
            ? 'שים לב'
            : isError
            ? 'שגיאה'
            : isSuccess
            ? 'פעולה הצליחה'
            : 'הודעת מערכת';

          const badgeBg = isWarning
            ? 'bg-amber-100 dark:bg-amber-950/80 border-amber-300 dark:border-amber-800'
            : isError
            ? 'bg-rose-100 dark:bg-rose-950/80 border-rose-300 dark:border-rose-800'
            : isSuccess
            ? 'bg-emerald-100 dark:bg-emerald-950/80 border-emerald-300 dark:border-emerald-800'
            : 'bg-sky-100 dark:bg-sky-950/80 border-sky-300 dark:border-sky-800';

          const titleColor = isWarning
            ? 'text-amber-800 dark:text-amber-300'
            : isError
            ? 'text-rose-800 dark:text-rose-300'
            : isSuccess
            ? 'text-emerald-800 dark:text-emerald-300'
            : 'text-sky-800 dark:text-sky-300';

          const cardBorder = isWarning
            ? 'border-amber-200/80 dark:border-amber-900/60'
            : isError
            ? 'border-rose-200/80 dark:border-rose-900/60'
            : isSuccess
            ? 'border-emerald-200/80 dark:border-emerald-900/60'
            : 'border-sky-200/80 dark:border-sky-900/60';

          return (
            <motion.div
              key={item.id}
              layout
              initial={{ opacity: 0, y: -24, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -16, scale: 0.92, transition: { duration: 0.2 } }}
              transition={{ type: 'spring', stiffness: 450, damping: 30 }}
              role="alert"
              aria-live="assertive"
              className={`pointer-events-auto relative w-full overflow-hidden rounded-2xl bg-white/95 dark:bg-stone-900/95 backdrop-blur-md shadow-2xl border ${cardBorder} p-4 text-stone-800 dark:text-stone-100 transition-all`}
              style={{
                boxShadow:
                  '0 20px 30px -10px rgba(0, 0, 0, 0.16), 0 8px 16px -6px rgba(0, 0, 0, 0.08)'
              }}
            >
              <div className="flex items-start gap-3.5">
                {/* Icon */}
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${badgeBg}`}
                >
                  {icon}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0 pt-0.5">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className={`text-xs font-black tracking-wide ${titleColor}`}>
                      {item.title || defaultTitle}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-stone-900 dark:text-stone-100 leading-snug whitespace-pre-line break-words">
                    {item.message}
                  </div>
                </div>

                {/* Dismiss button */}
                <button
                  type="button"
                  onClick={() => dismissNotification(item.id)}
                  className="p-1 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors shrink-0 -mr-1"
                  aria-label="סגור הודעה"
                  title="סגור"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Subtle animated duration bar */}
              {item.duration && item.duration > 0 && (
                <motion.div
                  initial={{ width: '100%' }}
                  animate={{ width: '0%' }}
                  transition={{ duration: item.duration / 1000, ease: 'linear' }}
                  className={`absolute bottom-0 left-0 right-0 h-[3px] opacity-70 ${
                    isWarning
                      ? 'bg-amber-500'
                      : isError
                      ? 'bg-rose-500'
                      : isSuccess
                      ? 'bg-emerald-500'
                      : 'bg-sky-500'
                  }`}
                />
              )}
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};

export default FloatingNotificationContainer;
