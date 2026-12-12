'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Clock, Loader2, Send } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { signOut } from './Header';

export const DEPARTMENTS: { slug: string; name: string }[] = [
  { slug: 'executive-ops', name: 'Executive & Operations' },
  { slug: 'finance-accounts', name: 'Finance & Accounts' },
  { slug: 'production-vfx', name: 'Production & VFX' },
  { slug: 'tech-core', name: 'Technology & Engineering' },
  { slug: 'hr-internal', name: 'Human Resources' },
];

type Stage = 'checking' | 'pending' | 'form' | 'rejected' | 'error';

/**
 * Shown to someone who is signed in but not yet a member of the organisation.
 * Joins them straight away if they were invited or approved; otherwise lets them
 * ask to join and shows that their request is waiting.
 */
export default function JoinGate({ email, onJoined }: { email: string; onJoined: () => void }) {
  const [stage, setStage] = useState<Stage>('checking');
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [dept, setDept] = useState(DEPARTMENTS[0].slug);
  const [sending, setSending] = useState(false);

  const check = useCallback(async () => {
    setStage('checking');
    setError('');
    const supabase = createClient();
    const { data, error: rpcError } = await supabase.rpc('accept_my_invitation');
    if (rpcError) {
      setError(rpcError.message);
      setStage('error');
      return;
    }
    if (data === 'member' || data === 'joined') return onJoined();
    if (data === 'signed-out') {
      window.location.href = '/login';
      return;
    }
    if (data === 'pending') return setStage('pending');
    if (data === 'rejected') return setStage('rejected');
    const { data: auth } = await supabase.auth.getUser();
    setName((auth.user?.user_metadata?.full_name as string) || '');
    setStage('form');
  }, [onJoined]);

  useEffect(() => {
    check();
  }, [check]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('Add your full name.');
    setSending(true);
    setError('');
    const { data, error: rpcError } = await createClient().rpc('submit_join_request', {
      p_full_name: name.trim(),
      p_department_slug: dept,
    });
    setSending(false);
    if (rpcError) return setError(rpcError.message);
    if (data === 'member') return onJoined();
    setStage('pending');
  };

  const signedInAs = (
    <p className="mt-2 text-[13.5px] text-ink-2 leading-relaxed">
      Signed in as <span className="font-semibold text-ink">{email}</span>
    </p>
  );

  const footer = (primary?: React.ReactNode) => (
    <div className="mt-6 flex items-center justify-center gap-2">
      {primary}
      <button onClick={() => signOut()} className="btn-secondary h-10 px-4 rounded-xl text-sm">
        Sign out
      </button>
    </div>
  );

  if (stage === 'checking') {
    return (
      <div className="mt-6 flex items-center justify-center gap-2 text-[13.5px] text-ink-2">
        <Loader2 className="w-4 h-4 animate-spin" /> Checking your invitation…
      </div>
    );
  }

  if (stage === 'pending') {
    return (
      <>
        <div className="mt-5 mx-auto w-11 h-11 rounded-full bg-gold/10 text-gold flex items-center justify-center">
          <Clock className="w-5 h-5" />
        </div>
        <h1 className="mt-3 text-lg font-extrabold tracking-tight text-ink">Request sent</h1>
        {signedInAs}
        <p className="mt-2 text-[13.5px] text-ink-2 leading-relaxed">
          Your request to join 5MCollective is waiting for the CEO or a head of department to approve it. Once they do, sign in
          again or press Check again.
        </p>
        {footer(
          <button onClick={check} className="btn-primary h-10 px-4 rounded-xl text-sm">
            Check again
          </button>,
        )}
      </>
    );
  }

  if (stage === 'error') {
    return (
      <>
        <h1 className="mt-5 text-lg font-extrabold tracking-tight text-ink">Couldn’t check your access</h1>
        <p className="mt-2 text-[13.5px] text-ink-2">{error}</p>
        {footer(
          <button onClick={check} className="btn-primary h-10 px-4 rounded-xl text-sm">
            Try again
          </button>,
        )}
      </>
    );
  }

  return (
    <>
      <h1 className="mt-5 text-lg font-extrabold tracking-tight text-ink">
        {stage === 'rejected' ? 'Your last request wasn’t approved' : 'Ask to join 5MCollective'}
      </h1>
      {signedInAs}
      <p className="mt-2 text-[13.5px] text-ink-2 leading-relaxed">
        {stage === 'rejected'
          ? 'You can send a new request, or speak to the CEO or your head of department.'
          : 'You haven’t been added yet. Send a request and the CEO or a head of department will review it.'}
      </p>
      <form onSubmit={submit} className="mt-5 text-left space-y-3">
        <label className="block">
          <span className="text-[12px] font-semibold text-ink-2">Full name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full h-10 px-3 rounded-xl border border-line bg-white text-[14px] focus:outline-none focus:ring-2 focus:ring-gold/40"
            placeholder="Your name as colleagues know it"
            autoFocus
          />
        </label>
        <label className="block">
          <span className="text-[12px] font-semibold text-ink-2">Department</span>
          <select
            value={dept}
            onChange={(e) => setDept(e.target.value)}
            className="mt-1 w-full h-10 px-3 rounded-xl border border-line bg-white text-[14px] focus:outline-none focus:ring-2 focus:ring-gold/40"
          >
            {DEPARTMENTS.map((d) => (
              <option key={d.slug} value={d.slug}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        {error && <p className="text-[12.5px] text-red-600">{error}</p>}
        <button type="submit" disabled={sending} className="btn-primary w-full h-10 rounded-xl text-sm inline-flex items-center justify-center gap-2">
          {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          Send request
        </button>
      </form>
      <div className="mt-4 flex justify-center">
        <button onClick={() => signOut()} className="text-[12.5px] font-semibold text-ink-2 hover:text-ink">
          Sign out
        </button>
      </div>
    </>
  );
}
