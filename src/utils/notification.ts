export type NotificationType = 'warning' | 'error' | 'success' | 'info';

export interface NotificationItem {
  id: string;
  message: string;
  type: NotificationType;
  title?: string;
  duration?: number;
  createdAt: number;
}

type NotificationListener = (items: NotificationItem[]) => void;

let activeNotifications: NotificationItem[] = [];
const listeners = new Set<NotificationListener>();
const timers = new Map<string, any>();

function emitChange() {
  const current = [...activeNotifications];
  listeners.forEach((listener) => {
    try {
      listener(current);
    } catch (err) {
      console.error('Error in notification listener:', err);
    }
  });
}

export function showNotification(
  message: string,
  type: NotificationType = 'info',
  options?: { title?: string; duration?: number }
): string {
  if (!message || typeof message !== 'string') {
    if (message !== null && message !== undefined) {
      message = String(message);
    } else {
      return '';
    }
  }

  const id = `notify_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  const duration = options?.duration ?? (type === 'error' ? 5000 : 4000);

  const item: NotificationItem = {
    id,
    message: message.trim(),
    type,
    title: options?.title,
    duration,
    createdAt: Date.now()
  };

  // Prevent duplicate notification flood (same message within 2.5s, or save notifications within 1.5s)
  const isDuplicate = activeNotifications.some(
    (n) =>
      (n.message === item.message && Date.now() - n.createdAt < 2500) ||
      (item.title === 'שמירה אוטומטית' && n.title === 'שמירה אוטומטית' && Date.now() - n.createdAt < 1500)
  );
  if (isDuplicate) {
    return activeNotifications[activeNotifications.length - 1]?.id || '';
  }

  // If a save notification is shown, dismiss any existing save notification so only ONE is on screen
  if (item.title === 'שמירה אוטומטית') {
    const existingSaveIds = activeNotifications
      .filter((n) => n.title === 'שמירה אוטומטית')
      .map((n) => n.id);
    existingSaveIds.forEach((saveId) => {
      if (timers.has(saveId)) {
        clearTimeout(timers.get(saveId));
        timers.delete(saveId);
      }
    });
    activeNotifications = activeNotifications.filter((n) => n.title !== 'שמירה אוטומטית');
  }

  // Limit max active floating notifications to 3
  if (activeNotifications.length >= 3) {
    const oldest = activeNotifications[0];
    if (timers.has(oldest.id)) {
      clearTimeout(timers.get(oldest.id));
      timers.delete(oldest.id);
    }
    activeNotifications = activeNotifications.slice(1);
  }

  activeNotifications = [...activeNotifications, item];
  emitChange();

  if (duration > 0) {
    const timer = setTimeout(() => {
      dismissNotification(id);
    }, duration);
    timers.set(id, timer);
  }

  return id;
}

export function dismissNotification(id: string) {
  if (timers.has(id)) {
    clearTimeout(timers.get(id));
    timers.delete(id);
  }
  activeNotifications = activeNotifications.filter((n) => n.id !== id);
  emitChange();
}

export function clearAllNotifications() {
  timers.forEach((timer) => clearTimeout(timer));
  timers.clear();
  activeNotifications = [];
  emitChange();
}

export function subscribeNotifications(listener: NotificationListener): () => void {
  listeners.add(listener);
  listener([...activeNotifications]);
  return () => {
    listeners.delete(listener);
  };
}

export const notify = {
  warning: (msg: string, title?: string, duration?: number) =>
    showNotification(msg, 'warning', { title, duration }),
  error: (msg: string, title?: string, duration?: number) =>
    showNotification(msg, 'error', { title, duration }),
  success: (msg: string, title?: string, duration?: number) =>
    showNotification(msg, 'success', { title, duration }),
  info: (msg: string, title?: string, duration?: number) =>
    showNotification(msg, 'info', { title, duration }),
  dismiss: dismissNotification,
  clear: clearAllNotifications
};

// Auto-intercept window.alert so that ANY alert() call in the application
// is rendered as a clean, floating in-app notification without the ugly domain/URL prefix
export function initAlertInterceptor() {
  if (typeof window !== 'undefined') {
    // Preserve original alert if not already preserved
    if (!(window as any).__originalWindowAlert) {
      (window as any).__originalWindowAlert = window.alert;
    }

    window.alert = (message?: any) => {
      if (message === undefined || message === null) return;
      const str = String(message).trim();
      if (!str) return;

      // Smart classification based on text content
      let type: NotificationType = 'warning';
      if (
        str.includes('שגיאה') ||
        str.includes('נכשל') ||
        str.includes('פג תוקף') ||
        str.includes('הושעה') ||
        str.includes('שגיאת') ||
        str.includes('לא תקין')
      ) {
        type = 'error';
      } else if (
        str.includes('בהצלחה') ||
        str.includes('נשמר') ||
        str.includes('הועתק') ||
        str.includes('הסתיים') ||
        str.includes('סונכרן בהצלחה')
      ) {
        type = 'success';
      } else if (
        str.startsWith('נא ') ||
        str.startsWith('אנא ') ||
        str.startsWith('יש ') ||
        str.includes('שים לב') ||
        str.includes('הושמטו') ||
        str.includes('הגעת למגבלת')
      ) {
        type = 'warning';
      } else {
        type = 'info';
      }

      showNotification(str, type);
    };
  }
}

// Automatically initialize immediately on import
if (typeof window !== 'undefined') {
  initAlertInterceptor();
}
