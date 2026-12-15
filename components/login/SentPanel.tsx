'use client';

import React from 'react';
import { ArrowLeft, Check } from 'lucide-react';
import s from './login-motion.module.css';

export type SentKind = 'magic' | 'reset' | 'join';

const COPY: Record<SentKind, { title: string; lead: string; after: string }> = {
  magic: {
    title: 'Check your inbox',
    lead: 'We sent a sign-in link to',
    after: 'Open it on this device to sign in. No password needed.',
  },
  reset: {
    title: 'Reset link on its way',
    lead: 'We sent a password reset link to',
    after: 'Follow the link to choose a new password, then sign in.',
  },
  join: {
    title: 'Request sent',
    lead: 'Confirm your email at',
    after: 'Once confirmed, your department head approves your access.',
  },
};

const JOIN_STEPS = ['Confirm email', 'Head approves', 'You’re in'];

/** Shown inside the sign-in card after an email goes out: an envelope opens and a letter rises. */
export function SentPanel({ kind, email, onBack }: { kind: SentKind; email: string; onBack: () => void }) {
  const c = COPY[kind];
  return (
    <div className={`text-center ${s.sentIn}`} role="status" aria-live="polite">
      <div className={s.envStage} aria-hidden>
        <span className={s.envRing} />
        <span className={s.envRing} style={{ animationDelay: '0.45s' }} />
        <div className={s.env}>
          <div className={s.envBack} />
          <div className={s.envLetter}>
            <span />
            <span />
            <span />
          </div>
          <div className={s.envFront} />
          <div className={s.envFlap} />
          <span className={s.envCheck}>
            <Check className="w-4 h-4" strokeWidth={3} />
          </span>
        </div>
      </div>

      <h2 className={`mt-7 text-[26px] font-extrabold text-ink tracking-tight ${s.enter}`} style={{ '--at': '0.55s' } as React.CSSProperties}>
        {c.title}
      </h2>
      <p className={`mt-2 text-sm text-ink-2 ${s.enter}`} style={{ '--at': '0.62s' } as React.CSSProperties}>
        {c.lead}
        <br />
        <span className="inline-block mt-1 px-2.5 py-1 rounded-lg bg-navy-50 text-navy font-semibold break-all">{email}</span>
      </p>

      {kind === 'join' && (
        <ol className={`mt-6 flex items-start justify-between gap-2 ${s.enter}`} style={{ '--at': '0.72s' } as React.CSSProperties}>
          {JOIN_STEPS.map((label, i) => (
            <li key={label} className="relative flex-1 flex flex-col items-center gap-1.5">
              {i > 0 && <span className={s.trackLine} style={{ '--i': i } as React.CSSProperties} />}
              <span
                className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                  i === 0 ? `bg-gold text-[#5C3B07] ${s.trackActive}` : 'bg-canvas text-ink-3 border border-line'
                }`}
              >
                {i + 1}
              </span>
              <span className={`text-[11px] font-medium ${i === 0 ? 'text-ink' : 'text-ink-3'}`}>{label}</span>
            </li>
          ))}
        </ol>
      )}

      <p className={`mt-5 text-xs text-ink-3 ${s.enter}`} style={{ '--at': '0.8s' } as React.CSSProperties}>
        {c.after}
      </p>

      <button
        type="button"
        onClick={onBack}
        className={`btn-secondary w-full h-11 mt-6 text-sm group ${s.enter}`}
        style={{ '--at': '0.88s' } as React.CSSProperties}
      >
        <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
        {kind === 'join' ? 'Back to sign in' : 'Use a different email'}
      </button>
    </div>
  );
}
