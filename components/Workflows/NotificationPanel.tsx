import React, { useEffect } from 'react';
import { Bell, CheckCheck, ShieldCheck, CheckSquare, MessageSquare, X, BellOff } from 'lucide-react';
import { NotificationItem } from '@/types';
import { bboxStore } from '@/lib/store';
import { shortTime } from '../MiddleInbox';

interface NotificationPanelProps {
  notifications: NotificationItem[];
  onClose: () => void;
  onRefresh: () => void;
  onNavigateToTopic?: (topicId: string) => void;
}

const TYPE_META: Record<string, { label: string; Icon: React.ElementType; cls: string }> = {
  approval_required: { label: 'Approval needed', Icon: ShieldCheck, cls: 'bg-gold-50 text-gold-text ring-gold/20' },
  task_assigned: { label: 'New task', Icon: CheckSquare, cls: 'bg-navy-50 text-navy ring-navy/10' },
};
const DEFAULT_META = { label: 'Update', Icon: MessageSquare, cls: 'bg-ok-50 text-ok ring-ok/15' };

export function NotificationPanel({ notifications, onClose, onRefresh, onNavigateToTopic }: NotificationPanelProps) {
  const unread = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleMarkAllRead = () => {
    notifications.forEach((n) => bboxStore.markNotificationAsRead(n.id));
    onRefresh();
  };

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-label="Notifications"
        className="fixed top-[68px] right-3 md:right-5 w-[calc(100%-1.5rem)] sm:w-[400px] max-h-[75vh] bg-white/95 backdrop-blur-xl border border-line rounded-2xl shadow-lift overflow-hidden z-50 flex flex-col animate-slide-up select-none"
      >
        <div className="px-4 py-3.5 border-b border-line flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-b from-[#173D6B] to-navy text-gold flex items-center justify-center">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-bold text-ink leading-tight">Notifications</p>
              <p className="text-xs text-ink-3">{unread > 0 ? `${unread} unread` : 'All caught up'}</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {unread > 0 && (
              <button
                onClick={handleMarkAllRead}
                className="h-8 px-2.5 rounded-lg text-xs font-semibold text-navy hover:bg-navy-50 flex items-center gap-1.5 transition"
              >
                <CheckCheck className="w-4 h-4" />
                Mark all read
              </button>
            )}
            <button
              onClick={onClose}
              aria-label="Close notifications"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-3 hover:bg-canvas hover:text-ink transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {notifications.length === 0 ? (
            <div className="py-12 text-center">
              <BellOff className="w-7 h-7 text-ink-3 mx-auto mb-2" />
              <p className="text-sm font-semibold text-ink">Nothing new</p>
              <p className="text-[13px] text-ink-3 mt-0.5">We&apos;ll let you know when something needs you.</p>
            </div>
          ) : (
            notifications.map((notif) => {
              const meta = TYPE_META[notif.type] || DEFAULT_META;
              return (
                <button
                  key={notif.id}
                  onClick={() => {
                    bboxStore.markNotificationAsRead(notif.id);
                    onRefresh();
                    if (notif.topic_id && onNavigateToTopic) {
                      onNavigateToTopic(notif.topic_id);
                      onClose();
                    }
                  }}
                  className={`w-full text-left flex items-start gap-3 p-3 rounded-xl transition ${
                    notif.read ? 'hover:bg-canvas' : 'bg-gold-50/50 hover:bg-gold-50'
                  }`}
                >
                  <span className={`w-9 h-9 rounded-xl ring-1 flex items-center justify-center shrink-0 ${meta.cls}`}>
                    <meta.Icon className="w-4 h-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="text-[11px] font-semibold text-ink-3">{meta.label}</span>
                      <span className="text-[11px] text-ink-3">· {shortTime(notif.created_at)}</span>
                      {!notif.read && <span className="ml-auto w-2 h-2 rounded-full bg-gold shrink-0" aria-label="Unread" />}
                    </span>
                    <span className={`block text-sm mt-0.5 ${notif.read ? 'font-medium text-ink-2' : 'font-semibold text-ink'}`}>
                      {notif.title}
                    </span>
                    <span className="block text-[13px] text-ink-2 leading-relaxed mt-0.5 line-clamp-2">{notif.body}</span>
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </>
  );
}
