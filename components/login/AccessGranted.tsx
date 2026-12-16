'use client';

import React, { useEffect } from 'react';
import s from './login-motion.module.css';

/** How long the full sequence runs before the dashboard loads. */
export const ACCESS_GRANTED_MS = 2400;
const REDUCED_MOTION_MS = 700;

const HALF = 66; // half the cube's width, in px

/** Each face: where it rests on the cube, and where it flies in from. */
const FACES = [
  { key: 'front', final: `translateZ(${HALF}px)`, from: 'translate3d(-260px, 180px, 420px) rotateZ(-40deg)', delay: 0.3 },
  { key: 'back', final: `rotateY(180deg) translateZ(${HALF}px)`, from: 'translate3d(240px, -220px, -400px) rotateY(180deg) rotateZ(30deg)', delay: 0.15 },
  { key: 'right', final: `rotateY(90deg) translateZ(${HALF}px)`, from: 'translate3d(380px, 60px, 0) rotateY(160deg)', delay: 0.2 },
  { key: 'left', final: `rotateY(-90deg) translateZ(${HALF}px)`, from: 'translate3d(-380px, -60px, 0) rotateY(-170deg)', delay: 0.24 },
  { key: 'top', final: `rotateX(90deg) translateZ(${HALF}px)`, from: 'translate3d(60px, -320px, 0) rotateX(200deg)', delay: 0.18 },
  { key: 'bottom', final: `rotateX(-90deg) translateZ(${HALF}px)`, from: 'translate3d(-40px, 320px, 0) rotateX(-200deg)', delay: 0.27 },
];

const STEPS = [
  { label: 'Credentials verified', at: 0.35 },
  { label: 'Session secured', at: 0.7 },
  { label: 'Opening 5M BBOX', at: 1.05 },
];

const STREAKS = [8, 19, 31, 44, 57, 68, 79, 91];

type Props = {
  /** First name to greet, if known. */
  name?: string | null;
  /** Where the panel spreads from, usually the centre of the Sign in button. */
  origin?: { x: number; y: number } | null;
  /** Called when the sequence is over and the next page should load. */
  onDone: () => void;
};

export function AccessGranted({ name, origin, onDone }: Props) {
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = window.setTimeout(onDone, reduced ? REDUCED_MOTION_MS : ACCESS_GRANTED_MS);
    return () => window.clearTimeout(t);
  }, [onDone]);

  const style = {
    '--ox': origin ? `${origin.x}px` : '50%',
    '--oy': origin ? `${origin.y}px` : '50%',
  } as React.CSSProperties;

  return (
    <div className={s.overlay} style={style} role="status" aria-live="polite">
      <div aria-hidden className={s.floor} />
      {STREAKS.map((left, i) => (
        <span
          key={left}
          aria-hidden
          className={s.streak}
          style={{ left: `${left}%`, '--d': `${0.25 + ((i * 0.37) % 1.2)}s` } as React.CSSProperties}
        />
      ))}

      <div aria-hidden className={s.stage}>
        <div className={s.halo} />
        <div className={s.cube}>
          {FACES.map((f) => (
            <div
              key={f.key}
              className={s.face}
              style={
                {
                  '--final': f.final,
                  '--from': `${f.final.replace(/translateZ\([^)]*\)/, '')} ${f.from}`,
                  '--burst': `${f.final.replace(/translateZ\([^)]*\)/, '')} translateZ(${HALF * 4}px)`,
                  '--delay': `${f.delay}s`,
                } as React.CSSProperties
              }
            >
              {f.key === 'front' ? (
                <div className={s.logoTile}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/5m-collective-logo.png" alt="" />
                </div>
              ) : (
                <div className={s.etch} />
              )}
            </div>
          ))}
        </div>
        <div className={s.core} />
      </div>

      <div className={s.copy}>
        <p className={s.eyebrow}>Access granted</p>
        <h2 className={s.title}>
          <span>{name ? `Welcome back, ${name}` : 'Welcome to 5M BBOX'}</span>
        </h2>
        <div className={s.steps}>
          {STEPS.map((st) => (
            <span key={st.label} className={s.step} style={{ '--at': `${st.at}s` } as React.CSSProperties}>
              <span className={s.tick}>
                <svg viewBox="0 0 12 12" aria-hidden>
                  <path d="M2.5 6.2 5 8.5l4.5-5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              {st.label}
            </span>
          ))}
        </div>
      </div>

    </div>
  );
}

/** Slowly turning wireframe box for the brand panel. */
export function IdleCube() {
  const half = 48;
  const faces = [
    `translateZ(${half}px)`,
    `rotateY(180deg) translateZ(${half}px)`,
    `rotateY(90deg) translateZ(${half}px)`,
    `rotateY(-90deg) translateZ(${half}px)`,
    `rotateX(90deg) translateZ(${half}px)`,
    `rotateX(-90deg) translateZ(${half}px)`,
  ];
  return (
    <div aria-hidden className={s.idleStage}>
      <div className={s.idleCube}>
        {faces.map((t) => (
          <div key={t} className={s.idleFace} style={{ transform: t }} />
        ))}
      </div>
    </div>
  );
}

export { s as loginMotion };
