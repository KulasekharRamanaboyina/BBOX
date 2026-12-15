'use client';

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { AccessGranted, IdleCube, loginMotion as m } from '@/components/login/AccessGranted';
import { Constellation } from '@/components/login/Constellation';
import { ActivityFeed } from '@/components/login/ActivityFeed';
import { SentPanel, type SentKind } from '@/components/login/SentPanel';
import {
  ShieldCheck,
  Lock,
  LockOpen,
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

const HEADLINE = 'Every conversation, decision and file,'.split(' ');
const HIGHLIGHT = 'in one place.'.split(' ');

/** One headline word that rises out of a mask. */
function Word({ text, at, className = '' }: { text: string; at: number; className?: string }) {
  return (
    <span className={m.word}>
      <span className={className} style={{ '--at': `${at}s` } as React.CSSProperties}>
        {text}
      </span>
    </span>
  );
}

/** Ripple from the point the button was pressed. */
function addRipple(e: React.PointerEvent<HTMLButtonElement>) {
  const btn = e.currentTarget;
  if (btn.disabled) return;
  const r = btn.getBoundingClientRect();
  const dot = document.createElement('span');
  dot.className = m.ripple;
  dot.style.left = `${e.clientX - r.left}px`;
  dot.style.top = `${e.clientY - r.top}px`;
  btn.appendChild(dot);
  dot.addEventListener('animationend', () => dot.remove());
}

/** Let the button lean a few pixels toward the pointer. */
function magnetMove(e: React.PointerEvent<HTMLButtonElement>) {
  if (e.pointerType !== 'mouse') return;
  const btn = e.currentTarget;
  const r = btn.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width - 0.5) * 8;
  const y = ((e.clientY - r.top) / r.height - 0.5) * 6;
  btn.style.translate = `${x}px ${y}px`;
}
function magnetLeave(e: React.PointerEvent<HTMLButtonElement>) {
  e.currentTarget.style.translate = '';
}

export default function LoginPage() {
  const [mode, setMode] = useState<'signin' | 'join'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState('tech-core');
  const [showPassword, setShowPassword] = useState(false);
  const [capsOn, setCapsOn] = useState(false);
  // Which action is in flight, so each button can show its own progress.
  const [action, setAction] = useState<'signin' | 'magic' | 'reset' | 'join' | null>(null);
  // After an email goes out, the card shows the "check your inbox" view.
  const [sent, setSent] = useState<{ kind: SentKind; email: string } | null>(null);
  // Direction the content slides in from after a tab switch or going back.
  const [dir, setDir] = useState<'left' | 'right' | null>(null);
  const [viewKey, setViewKey] = useState(0);
  const emailWrap = useRef<HTMLDivElement>(null);
  const cardBody = useRef<HTMLDivElement>(null);
  const [bodyHeight, setBodyHeight] = useState<number | null>(null);

  // Ease the card's height between views instead of letting it jump.
  useLayoutEffect(() => {
    const el = cardBody.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBodyHeight(el.offsetHeight));
    ro.observe(el);
    setBodyHeight(el.offsetHeight);
    return () => ro.disconnect();
  }, []);

  // Point at the email field: shake it, outline it in red and put the cursor in it.
  const flagEmail = () => {
    const el = emailWrap.current;
    if (!el) return;
    el.classList.remove(m.fieldShake);
    void el.offsetWidth;
    el.classList.add(m.fieldShake);
    el.querySelector('input')?.focus();
    window.setTimeout(() => el.classList.remove(m.fieldShake), 1600);
  };

  const showSent = (kind: SentKind) => {
    setSent({ kind, email: email.trim() });
    setViewKey((k) => k + 1);
  };
  const sentKindIsJoin = () => sent?.kind === 'join';
  const backFromSent = () => {
    setSent(null);
    setDir('left');
    setSwitched(true);
    setViewKey((k) => k + 1);
    if (sentKindIsJoin()) setMode('signin');
  };
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  // Set after a successful password sign-in: plays the "access granted" sequence, then opens the dashboard.
  const [granted, setGranted] = useState<{ name: string | null; origin: { x: number; y: number } | null } | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const signInBtn = useRef<HTMLButtonElement>(null);
  const formCard = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  // True while the card folds away, just before the "access granted" sequence.
  const [leaving, setLeaving] = useState(false);
  // After the first tab switch, content animates in right away instead of waiting for the card's entrance.
  const [switched, setSwitched] = useState(false);

  // Tilt the card a little toward the pointer, and move the spotlight with it.
  const onCardMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = tiltRef.current;
    if (!el || e.pointerType !== 'mouse' || leaving) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    el.style.setProperty('--ry', `${(px - 0.5) * 7}deg`);
    el.style.setProperty('--rx', `${(0.5 - py) * 6}deg`);
    el.style.setProperty('--gx', `${px * 100}%`);
    el.style.setProperty('--gy', `${py * 100}%`);
  };
  const onCardLeave = () => {
    tiltRef.current?.style.setProperty('--rx', '0deg');
    tiltRef.current?.style.setProperty('--ry', '0deg');
  };

  // Replay the shake on every failed attempt without remounting the form (keeps focus and typing).
  useEffect(() => {
    const el = formCard.current;
    if (!shakeKey || !el) return;
    el.classList.remove(m.shake, m.cardIn);
    void el.offsetWidth;
    el.classList.add(m.shake);
  }, [shakeKey]);
  const openDashboard = useCallback(() => window.location.assign('/'), []);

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
    if (!email.trim()) {
      setError('Enter your work email first, then choose “Forgot password?”.');
      flagEmail();
      return;
    }
    setLoading(true);
    setAction('reset');
    const { error: err } = await createClient().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/callback?next=/auth/set-password`,
    });
    setLoading(false);
    setAction(null);
    if (err) setError(err.message);
    else showSent('reset');
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setLoading(true);
    setAction('signin');

    try {
      const supabase = createClient();
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) {
        setError(signInError.message);
        setShakeKey((k) => k + 1);
        return;
      }

      const fullName = (data.user?.user_metadata?.full_name as string | undefined)?.trim();
      const r = signInBtn.current?.getBoundingClientRect();
      const next = {
        name: fullName ? fullName.split(/\s+/)[0] : null,
        origin: r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null,
      };
      onCardLeave();
      setLeaving(true);
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.setTimeout(() => setGranted(next), reduced ? 0 : 420);
    } catch {
      setError('Unable to sign in. Please verify your credentials and try again.');
      setShakeKey((k) => k + 1);
    } finally {
      setLoading(false);
      setAction(null);
    }
  };

  const handleJoinTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setLoading(true);
    setAction('join');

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

      showSent('join');
    } catch {
      setError('Unable to submit join request. Please try again.');
    } finally {
      setLoading(false);
      setAction(null);
    }
  };

  const inputCls =
    'w-full h-11 pl-10 pr-3 bg-white border border-line-strong/80 rounded-xl text-base text-ink placeholder:text-ink-3 focus:outline-none focus:border-navy focus:ring-4 focus:ring-navy/5 transition';
  const labelCls = 'block text-sm font-medium text-ink mb-1.5';
  const iconCls =
    'w-[18px] h-[18px] text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition-[color,transform] duration-300 group-focus-within:text-navy group-focus-within:scale-110';
  const switchMode = (next: 'signin' | 'join') => {
    if (next === mode) return;
    setSwitched(true);
    setDir(next === 'join' ? 'right' : 'left');
    setViewKey((k) => k + 1);
    setMode(next);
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
          className={`absolute -right-24 -top-40 w-[34rem] h-[34rem] rounded-full bg-[#2A5C9A]/35 blur-3xl ${m.drift}`}
        />
        <div
          aria-hidden
          className={`absolute -left-20 bottom-10 w-72 h-72 rounded-full bg-gold/[0.07] blur-3xl ${m.driftSlow}`}
        />
        <Constellation />
        <IdleCube />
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
          <h2 className="text-[42px] font-extrabold leading-[1.1] tracking-tight" aria-label="Every conversation, decision and file, in one place.">
            <span aria-hidden>
              {HEADLINE.map((w, i) => (
                <React.Fragment key={w}>
                  <Word text={w} at={0.15 + i * 0.06} />{' '}
                </React.Fragment>
              ))}
              <span className={`${m.underline} text-gold`}>
                {HIGHLIGHT.map((w, i) => (
                  <React.Fragment key={w}>
                    <Word text={w} at={0.15 + (HEADLINE.length + i) * 0.06} />
                    {i < HIGHLIGHT.length - 1 ? ' ' : ''}
                  </React.Fragment>
                ))}
                <svg viewBox="0 0 100 8" preserveAspectRatio="none">
                  <path d="M1 5.5 C 30 1.5, 70 1.5, 99 4.5" pathLength={1} />
                </svg>
              </span>
            </span>
          </h2>
          <ul className="mt-8 space-y-4 text-white/80">
            {[
              'Discuss work by topic, not by endless chat',
              'Get approvals signed off without chasing',
              'Keep an official record your team can trust',
            ].map((t, i) => (
              <li key={t} className={`flex items-start gap-3 ${m.enter}`} style={{ '--at': `${0.75 + i * 0.12}s` } as React.CSSProperties}>
                <CheckCircle2 className="w-5 h-5 text-gold shrink-0 mt-0.5" />
                <span>{t}</span>
              </li>
            ))}
          </ul>
          <div className="mt-12">
            <ActivityFeed />
          </div>
        </div>

        <p className="relative text-xs text-white/40">© {new Date().getFullYear()} 5M Collective · Internal use only</p>
      </div>

      {/* Form */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-8 relative overflow-hidden">
        <div aria-hidden className={`${m.ambient} ${m.drift} w-[28rem] h-[28rem] -top-32 -right-24 bg-[#2A5C9A]/[0.10]`} />
        <div aria-hidden className={`${m.ambient} ${m.driftSlow} w-80 h-80 -bottom-24 -left-16 bg-gold/[0.12]`} />
        <div className="w-full max-w-[440px] relative">
          <div className={`flex lg:hidden items-center gap-3 mb-6 ${m.enter}`}>
            <div className="w-10 h-10 rounded-xl bg-white ring-1 ring-line-strong/70 flex items-center justify-center overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/5m-collective-logo.png" alt="" className="w-full h-full object-contain p-1" />
            </div>
            <div>
              <p className="font-bold text-ink leading-tight">BBOX</p>
              <p className="text-xs text-ink-3">5M Collective</p>
            </div>
          </div>

          <div ref={tiltRef} className={m.tilt} onPointerMove={onCardMove} onPointerLeave={onCardLeave}>
          <div className={m.tiltInner}>
          <div
            ref={formCard}
            className={`${m.card} ${leaving ? m.cardOut : m.cardIn} ${loading || leaving ? m.cardBusy : ''}`}
          >
          <span aria-hidden className={m.cardBorder} />
          <span aria-hidden className={m.glare} />
          <div className={`relative ${m.autoHeight}`} style={{ height: bodyHeight ?? undefined }}>
          <div ref={cardBody} className="p-6 sm:p-8">
          {sent ? (
            <SentPanel key={`sent-${viewKey}`} kind={sent.kind} email={sent.email} onBack={backFromSent} />
          ) : (
          <div key={`view-${viewKey}`} className={dir === 'right' ? m.slideFromRight : dir === 'left' ? m.slideFromLeft : ''}>
          <h1 key={`h-${mode}`} className={`text-[28px] font-extrabold text-ink tracking-tight ${m.enter}`} style={{ '--at': switched ? '0s' : '0.35s' } as React.CSSProperties}>
            {mode === 'signin' ? 'Welcome back' : 'Join your team'}
          </h1>
          <p key={`p-${mode}`} className={`text-sm text-ink-2 mt-1.5 mb-6 ${m.enter}`} style={{ '--at': switched ? '0.05s' : '0.42s' } as React.CSSProperties}>
            {mode === 'signin'
              ? 'Sign in with your work email to continue.'
              : 'Request access and your department head will approve it.'}
          </p>

          {/* Mode Switcher */}
          <div className={`relative grid grid-cols-2 gap-1 p-1 bg-canvas/70 rounded-xl mb-6 border border-line ${m.enter}`} style={{ '--at': '0.5s' } as React.CSSProperties} role="tablist">
            <span aria-hidden className={`${m.tabPill} ${mode === 'join' ? m.tabPillRight : ''}`} />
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
                className={`relative z-10 h-9 text-sm font-medium rounded-lg transition-colors duration-300 ${
                  mode === m ? 'text-white' : 'text-ink-2 hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {error && (
            <div key={error} role="alert" className={`flex items-start gap-2.5 p-3 mb-5 rounded-xl bg-danger-50 border border-danger/20 text-danger text-sm ${m.alertIn}`}>
              <AlertCircle className="w-[18px] h-[18px] mt-px shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMessage && (
            <div key={successMessage} role="status" className={`flex items-start gap-2.5 p-3 mb-5 rounded-xl bg-ok-50 border border-ok/20 text-ok text-sm ${m.alertIn}`}>
              <CheckCircle2 className="w-[18px] h-[18px] mt-px shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {mode === 'signin' ? (
            <form key="signin" onSubmit={handleSignIn} className={`space-y-4 ${m.stagger}`} style={{ '--base': switched ? '0.08s' : '0.55s' } as React.CSSProperties}>
              <div>
                <label htmlFor="email" className={labelCls}>
                  Work email
                </label>
                <div ref={emailWrap} className="relative group">
                  <Mail className={iconCls} />
                  <span aria-hidden className={m.focusLine} />
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      emailWrap.current?.classList.remove(m.fieldShake);
                    }}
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
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    disabled={loading}
                    className="text-[13px] font-semibold text-navy hover:underline underline-offset-2 transition-opacity disabled:opacity-60"
                  >
                    {action === 'reset' ? 'Sending link…' : 'Forgot password?'}
                  </button>
                </div>
                <div className="relative group">
                  {leaving ? <LockOpen className={`${iconCls} ${m.unlock}`} /> : <Lock className={iconCls} />}
                  <span aria-hidden className={m.focusLine} />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={(e) => setCapsOn(e.getModifierState('CapsLock'))}
                    onKeyUp={(e) => setCapsOn(e.getModifierState('CapsLock'))}
                    onBlur={() => setCapsOn(false)}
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
                {capsOn && (
                  <p role="status" className={`mt-1.5 flex items-center gap-1.5 text-xs font-medium text-gold-text ${m.hint}`}>
                    <AlertCircle className="w-3.5 h-3.5" /> Caps Lock is on
                  </p>
                )}
              </div>

              <button
                ref={signInBtn}
                type="submit"
                disabled={loading || leaving}
                onPointerDown={addRipple}
                onPointerMove={magnetMove}
                onPointerLeave={magnetLeave}
                className={`w-full h-12 px-4 text-[15px] ${m.shine} ${m.magnetic} ${
                  leaving
                    ? `btn-gold ${m.pop} disabled:cursor-default`
                    : `btn-primary ${action === 'signin' ? `disabled:from-[#173D6B] disabled:to-[#022448] disabled:text-white/90 ${m.sweep}` : ''}`
                }`}
              >
                {leaving ? (
                  <>
                    <CheckCircle2 className="w-[18px] h-[18px]" /> Signed in
                  </>
                ) : action === 'signin' ? (
                  'Verifying…'
                ) : (
                  'Sign in'
                )}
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
                  setAction('magic');
                  const supabase = createClient();
                  const { error: otpErr } = await supabase.auth.signInWithOtp({
                    email: email.trim(),
                    options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
                  });
                  setLoading(false);
                  setAction(null);
                  if (otpErr) {
                    setError(otpErr.message);
                  } else {
                    showSent('magic');
                  }
                }}
                className={`btn-secondary w-full h-12 px-4 text-sm disabled:cursor-not-allowed disabled:active:scale-100 ${
                  action === 'magic' ? `${m.sweep} border-gold/60` : 'disabled:opacity-50'
                }`}
              >
                <Mail className={`w-4 h-4 ${action === 'magic' ? 'text-gold animate-pulse' : ''}`} />
                {action === 'magic' ? 'Sending link…' : 'Email me a sign-in link'}
              </button>
              <p className="text-xs text-ink-3 text-center">No password needed. Just enter your email above.</p>
            </form>
          ) : (
            <form key="join" onSubmit={handleJoinTeam} className={`space-y-4 ${m.stagger}`} style={{ '--base': switched ? '0.08s' : '0.55s' } as React.CSSProperties}>
              <div>
                <label htmlFor="fullName" className={labelCls}>
                  Full name
                </label>
                <div className="relative group">
                  <User className={iconCls} />
                  <span aria-hidden className={m.focusLine} />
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
                <div className="relative group">
                  <Mail className={iconCls} />
                  <span aria-hidden className={m.focusLine} />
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
                <div className="relative group">
                  <Building2 className={iconCls} />
                  <span aria-hidden className={m.focusLine} />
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
                className={`btn-primary w-full h-12 px-4 text-[15px] ${m.shine} ${loading ? `${m.sweep} disabled:from-[#173D6B] disabled:to-[#022448] disabled:text-white/90` : ''}`}
              >
                {loading ? 'Sending…' : 'Request access'}
              </button>
              <p className="text-xs text-ink-3 text-center">
                We&apos;ll email you a link to confirm your address. Your department head then approves your access.
              </p>
            </form>
          )}
          </div>
          )}
          </div>
          </div>
          </div>
          </div>
          </div>
        </div>
      </div>

      {granted && <AccessGranted name={granted.name} origin={granted.origin} onDone={openDashboard} />}
    </div>
  );
}
