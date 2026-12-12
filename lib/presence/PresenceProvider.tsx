'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import { Profile } from '@/types';
import { Availability } from '@/lib/ui/availability';

/** No input for this long → Away. */
export const IDLE_AFTER_MS = 10 * 60 * 1000;
const TICK_MS = 15 * 1000;
const STORAGE_PREFIX = 'bbox-ui:status:';

export interface ManualStatus {
  status: Exclude<Availability, 'available'>;
  /** ISO time the status clears itself; undefined = until turned off */
  until?: string;
}

interface PresenceState {
  status: Availability;
  manual: ManualStatus | null;
  until?: string;
}

interface PresenceContextValue {
  /** Effective status of any user. */
  statusOf: (userId: string) => Availability;
  /** Your own presence. */
  self: PresenceState & { idle: boolean; automatic: boolean };
  setManual: (manual: ManualStatus | null) => void;
  /** True when presence is shared live through Supabase Realtime. */
  live: boolean;
}

const PresenceContext = createContext<PresenceContextValue | null>(null);

export function usePresence() {
  return useContext(PresenceContext);
}

function readManual(userId: string): ManualStatus | null {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + userId);
    if (!raw) return null;
    const m = JSON.parse(raw) as ManualStatus;
    if (m.until && new Date(m.until).getTime() <= Date.now()) {
      localStorage.removeItem(STORAGE_PREFIX + userId);
      return null;
    }
    return m;
  } catch {
    return null;
  }
}

export function PresenceProvider({
  currentUser,
  profiles,
  children,
}: {
  currentUser: Profile;
  profiles: Profile[];
  children: React.ReactNode;
}) {
  const userId = currentUser.id;
  const [manual, setManualState] = useState<ManualStatus | null>(null);
  const [idle, setIdle] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const lastActive = useRef(Date.now());

  // Remote presence (Supabase Realtime) keyed by auth user id.
  const [remote, setRemote] = useState<Record<string, Availability>>({});
  const [live, setLive] = useState(false);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const authIdRef = useRef<string | null>(null);

  // Load the saved manual status for this user.
  useEffect(() => {
    setManualState(readManual(userId));
  }, [userId]);

  // Activity tracking → idle after IDLE_AFTER_MS without input.
  useEffect(() => {
    let lastMove = 0;
    const mark = () => {
      lastActive.current = Date.now();
      setIdle((was) => (was ? false : was));
    };
    const onMove = () => {
      const t = Date.now();
      if (t - lastMove > 5000) {
        lastMove = t;
        mark();
      }
    };
    const onVisible = () => document.visibilityState === 'visible' && mark();
    const events: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'focus'];
    events.forEach((e) => window.addEventListener(e, mark, { passive: true }));
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('visibilitychange', onVisible);

    const tick = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      setIdle(t - lastActive.current >= IDLE_AFTER_MS);
    }, TICK_MS);

    return () => {
      events.forEach((e) => window.removeEventListener(e, mark));
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(tick);
    };
  }, []);

  // Expire a timed manual status.
  const activeManual = manual && (!manual.until || new Date(manual.until).getTime() > now) ? manual : null;
  useEffect(() => {
    if (manual && !activeManual) {
      setManualState(null);
      try {
        localStorage.removeItem(STORAGE_PREFIX + userId);
      } catch {}
    }
  }, [manual, activeManual, userId]);

  const selfStatus: Availability = activeManual ? activeManual.status : idle ? 'offline' : 'available';

  const setManual = useCallback(
    (m: ManualStatus | null) => {
      setManualState(m);
      lastActive.current = Date.now();
      setIdle(false);
      setNow(Date.now());
      try {
        if (m) localStorage.setItem(STORAGE_PREFIX + userId, JSON.stringify(m));
        else localStorage.removeItem(STORAGE_PREFIX + userId);
      } catch {}
    },
    [userId]
  );

  // Join the organisation presence channel when signed in to Supabase.
  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();
    supabase.auth
      .getUser()
      .then(({ data }) => {
        const authUser = data.user;
        if (cancelled || !authUser) return;
        authIdRef.current = authUser.id;
        const channel = supabase.channel('bbox-presence', { config: { presence: { key: authUser.id } } });
        channel
          .on('presence', { event: 'sync' }, () => {
            const state = channel.presenceState<{ status: Availability }>();
            const next: Record<string, Availability> = {};
            Object.entries(state).forEach(([key, metas]) => {
              const latest = metas[metas.length - 1];
              if (latest?.status) next[key] = latest.status;
            });
            setRemote(next);
          })
          .subscribe((s) => {
            if (s === 'SUBSCRIBED') {
              channelRef.current = channel;
              setLive(true);
            }
          });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      channelRef.current?.unsubscribe();
      channelRef.current = null;
      setLive(false);
    };
  }, []);

  // Broadcast our status whenever it changes.
  useEffect(() => {
    if (!live || !channelRef.current) return;
    channelRef.current.track({ status: selfStatus, until: activeManual?.until ?? null, at: new Date().toISOString() }).catch(() => {});
  }, [live, selfStatus, activeManual?.until]);

  const statusOf = useCallback(
    (id: string): Availability => {
      if (id === userId || (authIdRef.current && id === authIdRef.current)) return selfStatus;
      if (live) return remote[id] ?? 'offline'; // not connected → Away
      // Demo mode: other people keep the status from their profile.
      return profiles.find((p) => p.id === id)?.availability_status || 'offline';
    },
    [userId, selfStatus, live, remote, profiles]
  );

  const value = useMemo<PresenceContextValue>(
    () => ({
      statusOf,
      self: { status: selfStatus, manual: activeManual, until: activeManual?.until, idle, automatic: !activeManual },
      setManual,
      live,
    }),
    [statusOf, selfStatus, activeManual, idle, setManual, live]
  );

  return <PresenceContext.Provider value={value}>{children}</PresenceContext.Provider>;
}
