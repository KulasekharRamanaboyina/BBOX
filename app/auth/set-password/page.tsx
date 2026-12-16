'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2, Lock } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

/**
 * Where password-recovery and invitation links end up: the person is signed in
 * by the link, then chooses a password.
 */
export default function SetPasswordPage() {
  const [stage, setStage] = useState<'checking' | 'form' | 'no-session'>('checking');
  const [email, setEmail] = useState('');
  const [invited, setInvited] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const supabase = createClient();
      // Older-style links carry the session after the # in the address.
      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      if (hash.get('type') === 'invite') setInvited(true);
      const access_token = hash.get('access_token');
      const refresh_token = hash.get('refresh_token');
      if (access_token && refresh_token) {
        await supabase.auth.setSession({ access_token, refresh_token });
        window.history.replaceState(null, '', window.location.pathname);
      }
      const { data } = await supabase.auth.getUser();
      if (!data.user) return setStage('no-session');
      setEmail(data.user.email || '');
      setStage('form');
    })();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError('Use at least 8 characters.');
    if (password !== confirm) return setError('The two passwords don’t match.');
    setSaving(true);
    const { error: err } = await createClient().auth.updateUser({ password, data: { must_change_password: null } });
    setSaving(false);
    if (err) return setError(err.message);
    window.location.href = '/';
  };

  const inputCls =
    'w-full h-11 pl-10 pr-11 bg-white border border-line-strong/80 rounded-xl text-base text-ink placeholder:text-ink-3 focus:outline-none focus:border-navy focus:ring-4 focus:ring-navy/5 transition';

  return (
    <div className="min-h-[100dvh] bg-canvas flex items-center justify-center p-5">
      <div className="w-full max-w-[400px]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/5m-collective-logo.png" alt="5M Collective" className="w-12 h-12 rounded-xl bg-white ring-1 ring-line object-contain p-1.5 mb-6" />

        {stage === 'checking' && (
          <p className="flex items-center gap-2 text-sm text-ink-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Checking your link…
          </p>
        )}

        {stage === 'no-session' && (
          <>
            <h1 className="text-[26px] font-extrabold text-ink tracking-tight">This link has expired</h1>
            <p className="text-sm text-ink-2 mt-1.5">
              Links work once and for an hour. Go back to sign in and choose “Forgot password?” to get a new one.
            </p>
            <a href="/login" className="btn-primary mt-6 w-full h-12 text-[15px] inline-flex items-center justify-center">
              Back to sign in
            </a>
          </>
        )}

        {stage === 'form' && (
          <>
            <h1 className="text-[26px] font-extrabold text-ink tracking-tight">{invited ? 'Welcome to 5M BBOX' : 'Set a new password'}</h1>
            <p className="text-sm text-ink-2 mt-1.5 mb-6">
              {invited ? 'Choose a password for ' : 'For '}
              <span className="font-semibold text-ink">{email}</span>
            </p>
            {error && (
              <div role="alert" className="flex items-start gap-2.5 p-3 mb-5 rounded-xl bg-danger-50 border border-danger/20 text-danger text-sm">
                <AlertCircle className="w-[18px] h-[18px] mt-px shrink-0" />
                <span>{error}</span>
              </div>
            )}
            <form onSubmit={submit} className="space-y-4">
              {[
                ['new-password', 'New password', password, setPassword],
                ['confirm-password', 'Type it again', confirm, setConfirm],
              ].map(([id, label, value, set]) => (
                <div key={id as string}>
                  <label htmlFor={id as string} className="block text-sm font-medium text-ink mb-1.5">
                    {label as string}
                  </label>
                  <div className="relative">
                    <Lock className="w-[18px] h-[18px] text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id={id as string}
                      type={show ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      value={value as string}
                      onChange={(e) => (set as (v: string) => void)(e.target.value)}
                      className={inputCls}
                    />
                    {id === 'new-password' && (
                      <button
                        type="button"
                        onClick={() => setShow((s) => !s)}
                        aria-label={show ? 'Hide password' : 'Show password'}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg flex items-center justify-center text-ink-3 hover:text-ink hover:bg-canvas"
                      >
                        {show ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
                      </button>
                    )}
                  </div>
                </div>
              ))}
              <button type="submit" disabled={saving} className="btn-primary w-full h-12 px-4 text-[15px]">
                {saving ? 'Saving…' : invited ? 'Save and open 5M BBOX' : 'Save password'}
              </button>
              {invited && (
                <a href="/" className="block text-center text-sm font-semibold text-ink-2 hover:text-ink">
                  Skip for now. I’ll use email sign-in links.
                </a>
              )}
            </form>
          </>
        )}
      </div>
    </div>
  );
}
