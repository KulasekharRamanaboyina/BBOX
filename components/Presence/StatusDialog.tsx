'use client';

import React, { useEffect, useState } from 'react';
import { X, Check, Sparkles, UserCircle2, Clock } from 'lucide-react';
import { usePresence, ManualStatus, IDLE_AFTER_MS } from '@/lib/presence/PresenceProvider';
import { AVAILABILITY } from '@/lib/ui/availability';

type Choice = 'auto' | ManualStatus['status'];
type Duration = '30m' | '1h' | '2h' | 'today' | 'never';

const CHOICES: { id: Choice; label: string; hint: string; dot: string }[] = [
  {
    id: 'auto',
    label: 'Automatic',
    hint: `Available while you're active, Away after ${Math.round(IDLE_AFTER_MS / 60000)} minutes idle or when you close 5M BBOX`,
    dot: 'bg-gradient-to-br from-[#30A46C] to-[#8B93A1]',
  },
  { id: 'in_meeting', label: AVAILABILITY.in_meeting.label, hint: 'Let people know replies may be slow', dot: AVAILABILITY.in_meeting.dot },
  { id: 'do_not_disturb', label: AVAILABILITY.do_not_disturb.label, hint: 'Focus time, only urgent messages', dot: AVAILABILITY.do_not_disturb.dot },
  { id: 'offline', label: 'Away', hint: 'Out of office or on leave', dot: AVAILABILITY.offline.dot },
];

const DURATIONS: { id: Duration; label: string }[] = [
  { id: '30m', label: '30 min' },
  { id: '1h', label: '1 hour' },
  { id: '2h', label: '2 hours' },
  { id: 'today', label: 'Today' },
  { id: 'never', label: 'Until I change it' },
];

const DEFAULT_DURATION: Record<ManualStatus['status'], Duration> = {
  in_meeting: '1h',
  do_not_disturb: '2h',
  offline: 'never',
};

function untilFor(d: Duration): string | undefined {
  const t = new Date();
  if (d === '30m') return new Date(t.getTime() + 30 * 60000).toISOString();
  if (d === '1h') return new Date(t.getTime() + 60 * 60000).toISOString();
  if (d === '2h') return new Date(t.getTime() + 120 * 60000).toISOString();
  if (d === 'today') {
    t.setHours(23, 59, 0, 0);
    return t.toISOString();
  }
  return undefined;
}

export function formatUntil(iso?: string) {
  if (!iso) return null;
  const d = new Date(iso);
  const time = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  const sameDay = d.toDateString() === new Date().toDateString();
  return sameDay ? `until ${time}` : `until ${d.toLocaleDateString('en-IN', { weekday: 'short' })} ${time}`;
}

/** One-line description of your current status, e.g. "In a meeting · until 3:30 pm". */
export function useSelfStatusLabel() {
  const presence = usePresence();
  if (!presence) return null;
  const { self } = presence;
  const meta = AVAILABILITY[self.status];
  const detail = self.manual ? formatUntil(self.until) || 'until you change it' : self.idle ? 'inactive' : 'automatic';
  return { ...meta, status: self.status, detail };
}

export function StatusDialog({ open, onClose, onEditProfile }: { open: boolean; onClose: () => void; onEditProfile?: () => void }) {
  const presence = usePresence();
  const [choice, setChoice] = useState<Choice>('auto');
  const [duration, setDuration] = useState<Duration>('1h');

  useEffect(() => {
    if (!open || !presence) return;
    const m = presence.self.manual;
    setChoice(m ? m.status : 'auto');
    setDuration(m ? (m.until ? 'today' : 'never') : '1h');
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const current = useSelfStatusLabel();
  if (!open || !presence || !current) return null;

  const pick = (c: Choice) => {
    setChoice(c);
    if (c !== 'auto') setDuration(DEFAULT_DURATION[c]);
  };

  const apply = () => {
    presence.setManual(choice === 'auto' ? null : { status: choice, until: untilFor(duration) });
    onClose();
  };

  const previewUntil = choice === 'auto' ? null : formatUntil(untilFor(duration)) || 'until you change it';

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-midnight-950/50 backdrop-blur-sm sm:p-4 animate-fade-in" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="status-title"
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md max-h-[94vh] bg-white rounded-t-3xl sm:rounded-2xl shadow-pop flex flex-col overflow-hidden animate-slide-up"
      >
        <div className="flex items-start justify-between px-5 pt-5 pb-3">
          <div>
            <h3 id="status-title" className="text-lg font-bold text-ink">
              Set your status
            </h3>
            <p className="mt-0.5 text-[13px] text-ink-3 flex items-center gap-1.5">
              Now:
              <span className={`w-2 h-2 rounded-full ${current.dot}`} />
              <span className="font-semibold text-ink-2">{current.label}</span>
              <span>· {current.detail}</span>
            </p>
          </div>
          <button onClick={onClose} aria-label="Close" className="w-9 h-9 -mr-1 rounded-xl flex items-center justify-center text-ink-3 hover:bg-canvas hover:text-ink transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 pb-5 space-y-4">
          <div role="radiogroup" aria-label="Status" className="space-y-1.5">
            {CHOICES.map((c) => {
              const on = choice === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => pick(c.id)}
                  className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left transition ${
                    on ? 'border-navy bg-navy-50/60 ring-4 ring-navy/[0.06]' : 'border-line hover:border-line-strong'
                  }`}
                >
                  <span className={`w-3 h-3 rounded-full shrink-0 ${c.dot}`} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                      {c.label}
                      {c.id === 'auto' && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-bold uppercase tracking-wider px-1.5 py-px rounded bg-gold-50 text-gold-text">
                          <Sparkles className="w-2.5 h-2.5" /> Default
                        </span>
                      )}
                    </span>
                    <span className="block text-xs text-ink-3 mt-0.5">{c.hint}</span>
                  </span>
                  {on && <Check className="w-4 h-4 text-navy shrink-0" strokeWidth={2.5} />}
                </button>
              );
            })}
          </div>

          {choice !== 'auto' && (
            <div className="animate-fade-in">
              <p className="text-[13px] font-semibold text-ink flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-ink-3" /> Clear after
              </p>
              <div role="radiogroup" aria-label="Clear after" className="mt-2 flex flex-wrap gap-1.5">
                {DURATIONS.map((d) => {
                  const on = duration === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setDuration(d.id)}
                      className={`h-8 px-3 rounded-full text-[13px] font-medium border transition ${
                        on ? 'bg-midnight text-white border-midnight' : 'bg-white text-ink-2 border-line hover:border-line-strong hover:text-ink'
                      }`}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-ink-3">
                You&apos;ll show as <span className="font-semibold text-ink-2">{CHOICES.find((c) => c.id === choice)?.label}</span>{' '}
                {duration === 'never' ? 'until you switch back to Automatic.' : `${previewUntil}, then go back to automatic.`}
              </p>
            </div>
          )}
        </div>

        <div className="shrink-0 flex items-center gap-2 px-5 py-4 border-t border-line bg-[#FAFBFD] pb-safe">
          {onEditProfile && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEditProfile();
              }}
              className="mr-auto inline-flex items-center gap-1.5 h-10 px-2 rounded-xl text-sm font-medium text-navy hover:underline underline-offset-4"
            >
              <UserCircle2 className="w-4 h-4" /> Edit profile
            </button>
          )}
          <button type="button" onClick={onClose} className="h-10 px-4 rounded-xl text-sm font-medium text-ink-2 hover:bg-white transition">
            Cancel
          </button>
          <button type="button" onClick={apply} className="btn-primary h-10 px-5 text-sm">
            Set status
          </button>
        </div>
      </div>
    </div>
  );
}
