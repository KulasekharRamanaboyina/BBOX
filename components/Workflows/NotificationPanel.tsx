import React from 'react';
import { Bell, CheckCheck, Clock, ExternalLink, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { NotificationItem } from '@/types';
import { bboxStore } from '@/lib/store';

interface NotificationPanelProps {
  notifications: NotificationItem[];
  onClose: () => void;
  onRefresh: () => void;
  onNavigateToTopic?: (topicId: string) => void;
}

export function NotificationPanel({
  notifications,
  onClose,
  onRefresh,
  onNavigateToTopic,
}: NotificationPanelProps) {
  const handleMarkAllRead = () => {
    notifications.forEach((n) => bboxStore.markNotificationAsRead(n.id));
    onRefresh();
  };

  return (
    <div className="absolute top-14 right-4 w-96 max-h-[80vh] bg-[#0F172A] border border-[#1E293B] rounded-xl shadow-2xl overflow-hidden z-50 flex flex-col animate-in fade-in zoom-in-95 duration-150 select-none">
      {/* Header */}
      <div className="p-3.5 border-b border-[#1E293B] bg-[#0A0F1D] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-amber-400" />
          <span className="text-xs font-semibold text-slate-100">Notifications</span>
          <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-amber-950 text-amber-300 border border-amber-800">
            {notifications.filter((n) => !n.read).length} new
          </span>
        </div>

        <button
          onClick={handleMarkAllRead}
          className="text-[11px] text-slate-400 hover:text-slate-200 flex items-center gap-1 transition"
        >
          <CheckCheck className="w-3.5 h-3.5" />
          <span>Mark all read</span>
        </button>
      </div>

      {/* Notifications List */}
      <div className="flex-1 overflow-y-auto divide-y divide-[#151D2D] p-1 space-y-1">
        {notifications.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">No new notifications</div>
        ) : (
          notifications.map((notif) => (
            <div
              key={notif.id}
              onClick={() => {
                bboxStore.markNotificationAsRead(notif.id);
                onRefresh();
                if (notif.topic_id && onNavigateToTopic) {
                  onNavigateToTopic(notif.topic_id);
                  onClose();
                }
              }}
              className={`p-3 rounded-lg cursor-pointer transition space-y-1 ${
                notif.read ? 'bg-[#080D1A]/50 opacity-60' : 'bg-[#0D1424] hover:bg-[#121B2E]'
              }`}
            >
              <div className="flex items-center justify-between text-[10px]">
                <span
                  className={`font-mono uppercase font-bold px-1.5 py-0.2 rounded border ${
                    notif.type === 'approval_required'
                      ? 'bg-amber-950 text-amber-300 border-amber-800'
                      : notif.type === 'task_assigned'
                      ? 'bg-amber-950 text-amber-300 border border-amber-800'
                      : 'bg-emerald-950 text-emerald-300 border-emerald-800'
                  }`}
                >
                  {notif.type.replace('_', ' ')}
                </span>
                <span className="text-slate-500 font-mono">
                  {new Date(notif.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>

              <h4 className="text-xs font-semibold text-slate-200">{notif.title}</h4>
              <p className="text-[11px] text-slate-400 leading-relaxed">{notif.body}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
