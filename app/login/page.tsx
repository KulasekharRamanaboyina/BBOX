'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  ShieldCheck,
  Lock,
  Mail,
  AlertCircle,
  Eye,
  EyeOff,
  User,
  Building2,
  CheckCircle2,
} from 'lucide-react';

const DEPARTMENTS = [
  { slug: 'executive-ops', label: 'Executive & Operations' },
  { slug: 'finance-accounts', label: 'Finance & Accounts' },
  { slug: 'production-vfx', label: 'Production & VFX' },
  { slug: 'tech-core', label: 'Technology & Engineering' },
  { slug: 'hr-internal', label: 'Human Resources' },
];

export default function LoginPage() {
  const [mode, setMode] = useState<'signin' | 'join'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState('tech-core');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Explain why a sign-in link sent the person back here, instead of silently showing the form again.
  useEffect(() => {
    // Recovery, invitation and dashboard-sent links put the session (or an error)
    // after the # in the address, which only the browser can read.
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const type = hash.get('type');
    if (hash.get('access_token') && hash.get('refresh_token')) {
      if (type === 'recovery' || type === 'invite') {
        window.location.replace(`/auth/set-password${window.location.hash}`);
        return;
      }
      createClient()
        .auth.setSession({ access_token: hash.get('access_token')!, refresh_token: hash.get('refresh_token')! })
        .then(({ error: err }) => {
          if (err) {
            window.history.replaceState(null, '', window.location.pathname);
            setError('That sign-in link has expired or was already used. Request a new one below.');
          } else window.location.replace('/');
        });
      return;
    }
    const q = new URLSearchParams(window.location.search);
    const why = q.get('error') || hash.get('error');
    if (!why) return;
    const detail = q.get('error_description') || hash.get('error_description') || '';
    setError(
      /expired|invalid/i.test(detail)
        ? 'That sign-in link has expired or was already used. Request a new one below.'
        : detail
        ? `Sign-in didn't complete: ${detail}`
        : 'Sign-in didn’t complete. Open the newest link in the same browser you requested it from, or request a new one.'
    );
    window.history.replaceState(null, '', window.location.pathname);
  }, []);

  const handleForgotPassword = async () => {
    setError(null);
    setSuccessMessage(null);
    if (!email.trim()) return setError('Enter your work email first, then choose “Forgot password?”.');
    setLoading(true);
    const { error: err } = await createClient().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/callback?next=/auth/set-password`,
    });
    setLoading(false);
    if (err) setError(err.message);
    else setSuccessMessage('Check your inbox. We sent you a link to set a new password.');
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) {
        setError(signInError.message);
        return;
      }

      window.location.href = '/';
    } catch {
      setError('Unable to sign in. Please verify your credentials and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleJoinTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: {
            full_name: fullName.trim(),
            requested_department: department,
          },
        },
      });

      if (otpError) {
        setError(otpError.message);
        return;
      }

      setSuccessMessage(
        'Verification link sent to your email. Once verified, your request will be routed to your Department HOD for one-time approval.'
      );
    } catch {
      setError('Unable to submit join request. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const inputCls =
    'w-full h-11 pl-10 pr-3 bg-white border border-line-strong/80 rounded-xl text-base text-ink placeholder:text-ink-3 focus:outline-none focus:border-navy focus:ring-4 focus:ring-navy/5 transition';
  const labelCls = 'block text-sm font-medium text-ink mb-1.5';
  const iconCls = 'w-[18px] h-[18px] text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none';
  const switchMode = (m: 'signin' | 'join') => {
    setMode(m);
    setError(null);
    setSuccessMessage(null);
  };

  return (
    <div className="min-h-[100dvh] bg-canvas flex">
      {/* Brand panel (desktop) */}
      <div className="hidden lg:flex lg:w-[44%] xl:w-1/2 bg-gradient-to-br from-[#0A2140] via-midnight to-midnight-950 relative overflow-hidden flex-col justify-between p-12 text-white">
        <div aria-hidden className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(rgba(255,255,255,.6)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.6)_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(ellipse_at_30%_40%,black,transparent_75%)]" />
        <div
          aria-hidden
          className="absolute -right-24 -top-40 w-[34rem] h-[34rem] rounded-full bg-[#2A5C9A]/35 blur-3xl"
        />
        <div
          aria-hidden
          className="absolute -left-20 bottom-10 w-72 h-72 rounded-full bg-gold/[0.07] blur-3xl"
        />
        <div className="relative flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-white ring-1 ring-white/15 flex items-center justify-center overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/5m-collective-logo.png" alt="" className="w-full h-full object-contain p-1" />
          </div>
          <div>
            <p className="font-bold text-lg leading-tight">BBOX</p>
            <p className="text-sm text-white/60">5M Collective</p>
          </div>
        </div>

        <div className="relative max-w-md">
          <h2 className="text-[42px] font-extrabold leading-[1.1] tracking-tight">
            Every conversation, decision and file, <span className="text-gold">in one place.</span>
          </h2>
          <ul className="mt-8 space-y-4 text-white/80">
            {[
              'Discuss work by topic, not by endless chat',
              'Get approvals signed off without chasing',
              'Keep an official record your team can trust',
            ].map((t) => (
              <li key={t} className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-gold shrink-0 mt-0.5" />
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-white/40">© {new Date().getFullYear()} 5M Collective · Internal use only</p>
      </div>

      {/* Form */}
      <div className="flex-1 flex items-center justify-center p-5 sm:p-8">
        <div className="w-full max-w-[400px]">
          <div className="flex lg:hidden items-center gap-3 mb-8">
            <div className="w-10 h-10 rounded-xl bg-white ring-1 ring-line-strong/70 flex items-center justify-center overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/5m-collective-logo.png" alt="" className="w-full h-full object-contain p-1" />
            </div>
            <div>
              <p className="font-bold text-ink leading-tight">BBOX</p>
              <p className="text-xs text-ink-3">5M Collective</p>
            </div>
          </div>

          <h1 className="text-[28px] font-extrabold text-ink tracking-tight">
            {mode === 'signin' ? 'Welcome back' : 'Join your team'}
          </h1>
          <p className="text-sm text-ink-2 mt-1.5 mb-6">
            {mode === 'signin'
              ? 'Sign in with your work email to continue.'
              : 'Request access and your department head will approve it.'}
          </p>

          {/* Mode Switcher */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-white rounded-xl mb-6 border border-line" role="tablist">
            {(
              [
                ['signin', 'Sign in'],
                ['join', 'Request access'],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => switchMode(m)}
                className={`h-9 text-sm font-medium rounded-lg transition-colors ${
                  mode === m ? 'bg-midnight text-white shadow-[0_2px_8px_-2px_rgba(7,26,51,0.5)]' : 'text-ink-2 hover:text-ink hover:bg-canvas'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {error && (
            <div role="alert" className="flex items-start gap-2.5 p-3 mb-5 rounded-xl bg-danger-50 border border-danger/20 text-danger text-sm">
              <AlertCircle className="w-[18px] h-[18px] mt-px shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMessage && (
            <div role="status" className="flex items-start gap-2.5 p-3 mb-5 rounded-xl bg-ok-50 border border-ok/20 text-ok text-sm">
              <CheckCircle2 className="w-[18px] h-[18px] mt-px shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {mode === 'signin' ? (
            <form onSubmit={handleSignIn} className="space-y-4">
              <div>
                <label htmlFor="email" className={labelCls}>
                  Work email
                </label>
                <div className="relative">
                  <Mail className={iconCls} />
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@5mcollective.com"
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="password" className="block text-sm font-medium text-ink">
                    Password
                  </label>
                  <button type="button" onClick={handleForgotPassword} disabled={loading} className="text-[13px] font-semibold text-navy hover:underline">
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className={iconCls} />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className={`${inputCls} pr-11`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg flex items-center justify-center text-ink-3 hover:text-ink hover:bg-canvas"
                  >
                    {showPassword ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full h-12 px-4 text-[15px]"
              >
                {loading ? 'Signing in…' : 'Sign in'}
              </button>

              <div className="flex items-center gap-3 py-1">
                <div className="flex-1 h-px bg-line" />
                <span className="text-xs text-ink-3">or</span>
                <div className="flex-1 h-px bg-line" />
              </div>

              <button
                type="button"
                disabled={loading || !email.trim()}
                title={!email.trim() ? 'Enter your email first' : undefined}
                onClick={async () => {
                  setError(null);
                  setSuccessMessage(null);
                  setLoading(true);
                  const supabase = createClient();
                  const { error: otpErr } = await supabase.auth.signInWithOtp({
                    email: email.trim(),
                    options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
                  });
                  setLoading(false);
                  if (otpErr) {
                    setError(otpErr.message);
                  } else {
                    setSuccessMessage('Check your inbox. We sent you a link to sign in.');
                  }
                }}
                className="btn-secondary w-full h-12 px-4 text-sm disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100"
              >
                <Mail className="w-4 h-4" />
                Email me a sign-in link
              </button>
              <p className="text-xs text-ink-3 text-center">No password needed. Just enter your email above.</p>
            </form>
          ) : (
            <form onSubmit={handleJoinTeam} className="space-y-4">
              <div>
                <label htmlFor="fullName" className={labelCls}>
                  Full name
                </label>
                <div className="relative">
                  <User className={iconCls} />
                  <input
                    id="fullName"
                    type="text"
                    autoComplete="name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="joinEmail" className={labelCls}>
                  Work email
                </label>
                <div className="relative">
                  <Mail className={iconCls} />
                  <input
                    id="joinEmail"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@5mcollective.com"
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="department" className={labelCls}>
                  Department
                </label>
                <div className="relative">
                  <Building2 className={iconCls} />
                  <select
                    id="department"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className={`${inputCls} appearance-none`}
                  >
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept.slug} value={dept.slug}>
                        {dept.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full h-12 px-4 text-[15px]"
              >
                {loading ? 'Sending…' : 'Request access'}
              </button>
              <p className="text-xs text-ink-3 text-center">
                We&apos;ll email you a link to confirm your address. Your department head then approves your access.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
