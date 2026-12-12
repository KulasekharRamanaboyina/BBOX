'use client';

import { useEffect, useRef, useState } from 'react';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';

export type RealtimeStatus =
  | 'connecting'
  | 'listening'
  | 'reconnecting'
  | 'disconnected'
  | 'error';

interface UseTopicRealtimeOptions {
  topicId: string | null;
  onNewMessage?: (payload: Record<string, unknown>) => void;
  onNewDecision?: (payload: Record<string, unknown>) => void;
  onTopicUpdated?: (payload: Record<string, unknown>) => void;
  onReconnect?: () => void;
}

/**
 * Subscribes to Supabase Realtime Postgres Changes for a specific topic.
 * Authenticates the Realtime WebSocket with the user's current session JWT.
 */
export function useTopicRealtime({
  topicId,
  onNewMessage,
  onNewDecision,
  onTopicUpdated,
  onReconnect,
}: UseTopicRealtimeOptions): { status: RealtimeStatus } {
  const [status, setStatus] = useState<RealtimeStatus>('disconnected');

  const onNewMessageRef = useRef(onNewMessage);
  const onNewDecisionRef = useRef(onNewDecision);
  const onTopicUpdatedRef = useRef(onTopicUpdated);
  const onReconnectRef = useRef(onReconnect);

  onNewMessageRef.current = onNewMessage;
  onNewDecisionRef.current = onNewDecision;
  onTopicUpdatedRef.current = onTopicUpdated;
  onReconnectRef.current = onReconnect;

  useEffect(() => {
    const isUuid =
      !!topicId &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(topicId);
    if (!isUuid) {
      setStatus('disconnected');
      return;
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !supabaseKey || supabaseUrl.includes('mock-bbox')) {
      setStatus('disconnected');
      return;
    }

    let cancelled = false;
    let wasDisconnected = false;
    const supabase = createClient();
    let latestToken: string | null = null;
    let rtClient: ReturnType<typeof createSupabaseClient> | null = null;
    let activeChannel: ReturnType<ReturnType<typeof createSupabaseClient>['channel']> | null = null;

    setStatus('connecting');

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.access_token) {
        latestToken = session.access_token;
        if (rtClient) {
          rtClient.realtime.setAuth(session.access_token);
        }
      }
    });

    (async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (cancelled) return;

      console.log('[RT_DIAG] session', {
        topicId,
        hasSession: !!session,
        hasToken: !!session?.access_token,
        userId: session?.user?.id,
      });

      if (!session?.access_token) {
        setStatus('disconnected');
        return;
      }

      latestToken = session.access_token;
      rtClient = createSupabaseClient(supabaseUrl, supabaseKey, {
        accessToken: async () => latestToken,
      });
      rtClient.realtime.setAuth(latestToken);

      activeChannel = rtClient
        .channel(`bbox-topic-${topicId}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'messages',
            filter: `topic_id=eq.${topicId}`,
          },
          (payload) => {
            console.log('[RT_DIAG] C: hook INSERT', { topicId, id: (payload.new as any)?.id });
            onNewMessageRef.current?.(payload.new as Record<string, unknown>);
          }
        )
        .subscribe((subStatus, err) => {
          if (cancelled) return;
          console.log('[RT_DIAG] subStatus', { topicId, subStatus, err: err?.message });
          if (subStatus === 'SUBSCRIBED') {
            setStatus('listening');
            if (wasDisconnected) {
              wasDisconnected = false;
              onReconnectRef.current?.();
            }
          } else if (subStatus === 'CHANNEL_ERROR' || subStatus === 'TIMED_OUT') {
            wasDisconnected = true;
            setStatus('error');
          } else if (subStatus === 'CLOSED') {
            wasDisconnected = true;
            setStatus('disconnected');
          }
        });
    })();

    return () => {
      cancelled = true;
      authListener?.subscription?.unsubscribe();
      if (activeChannel && rtClient) {
        rtClient.removeChannel(activeChannel);
      }
    };
  }, [topicId]);

  return { status };
}
