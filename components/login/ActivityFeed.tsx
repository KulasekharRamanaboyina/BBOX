'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, FileText, MessageSquare, ShieldCheck, Stamp } from 'lucide-react';
import s from './login-motion.module.css';

/** Sample activity that shows what 5M BBOX is for. Illustrative only: no real people or records. */
const ITEMS = [
  { Icon: Stamp, title: 'Budget revision approved', meta: 'Finance & Accounts', tone: 'gold' },
  { Icon: FileText, title: 'Shot list v3 shared with the team', meta: 'Production & VFX', tone: 'navy' },
  { Icon: MessageSquare, title: 'Decision recorded on release plan', meta: 'Executive & Operations', tone: 'navy' },
  { Icon: ShieldCheck, title: 'New member access approved', meta: 'Human Resources', tone: 'gold' },
  { Icon: CheckCircle2, title: 'Deployment checklist signed off', meta: 'Technology & Engineering', tone: 'navy' },
] as const;

const EVERY_MS = 3200;

export function ActivityFeed() {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => setTick((t) => t + 1), EVERY_MS);
    return () => window.clearInterval(id);
  }, []);

  // Newest first: three cards visible; a fourth fades out below so nothing pops away.
  const visible = [0, 1, 2, 3].map((i) => {
    const n = tick - i;
    return { n, item: ITEMS[((n % ITEMS.length) + ITEMS.length) % ITEMS.length] };
  });

  return (
    <div aria-hidden className={`relative w-[300px] ${s.enter}`} style={{ '--at': '0.8s' } as React.CSSProperties}>
      <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/50 mb-3">
        <span className={s.liveDot} />
        Live in 5M BBOX
      </p>
      <div className="relative h-[196px]">
        {visible.map(({ n, item }, i) => (
          <div
            key={n}
            className={s.feedCard}
            style={{ '--slot': i } as React.CSSProperties}
          >
            <span
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                item.tone === 'gold' ? 'bg-gold/15 text-gold' : 'bg-white/10 text-white/80'
              }`}
            >
              <item.Icon className="w-4 h-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] font-semibold text-white truncate">{item.title}</span>
              <span className="block text-[11px] text-white/50">
                {item.meta} · {i === 0 ? 'just now' : `${i * 3}m ago`}
              </span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
