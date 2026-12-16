import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Palette,
  X,
  ImagePlus,
  Layers,
  Pipette,
  RotateCcw,
  LockKeyhole,
  SplitSquareHorizontal,
} from 'lucide-react';

const defaultColor = '#f6f8fc';
const colors = [
  defaultColor,
  '#e5eaf0',
  '#dbe8f5',
  '#dcece4',
  '#efe6d7',
  '#f3dfe4',
  '#e6e1f4',
  '#d0d9e3',
  '#c7e5ef',
  '#cce6da',
  '#f6e8bf',
  '#f6dacc',
  '#dbd8f2',
  '#c3cdd7',
  '#c5d8ed',
  '#dae4c6',
  '#e6d7c9',
  '#eacada',
  '#dfcfea',
];

function pattern(stroke: string, path: string, wash: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><path fill="none" stroke="${stroke}" stroke-opacity=".19" stroke-width="1.3" d="${path}"/></svg>`;
  return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '"), ' + wash;
}

const themes = new Map([
  [
    'Tide',
    pattern(
      '#387b98',
      'M0 20q10 -10 20 0t20 0t20 0t20 0M0 28q10 -10 20 0t20 0t20 0t20 0M0 60q10 10 20 0t20 0t20 0t20 0',
      'linear-gradient(150deg,#deeff7,#bcdedc)',
    ),
  ],
  [
    'Orchard',
    pattern(
      '#46774c',
      'M10 35L28 12Q6 12 10 35Q30 36 28 12M70 70L50 48Q72 46 70 70Q48 70 50 48',
      'linear-gradient(120deg,#f1eed4,#cde4cf)',
    ),
  ],
  [
    'Stardust',
    pattern(
      '#7048a1',
      'M20 8Q20 20 30 20Q20 20 20 32Q20 20 10 20Q20 20 20 8ZM56 50v14m-7 -7h14M60 14v3M15 62v3',
      'linear-gradient(135deg,#d5d9f6,#f5deeb)',
    ),
  ],
  [
    'Honeycomb',
    pattern(
      '#a67232',
      'M0 0H27L40 20L27 40H0M40 20H67L80 0M67 20L80 40L67 60H40L27 40M40 60L27 80M67 60L80 80',
      'linear-gradient(140deg,#fff0c9,#efd5bd)',
    ),
  ],
  [
    'Blueprint',
    'linear-gradient(#47689418 1px,transparent 1px) center / 20px 20px, linear-gradient(90deg,#47689418 1px,transparent 1px) center / 20px 20px, #d5e3f4',
  ],
  [
    'Sunrise',
    'radial-gradient(circle at 75% 72%,#fff3c8 0 12%,transparent 12.3%), linear-gradient(165deg,#e1d8f3,#ffcfc0 65%,#ffe9c5)',
  ],
]);

function photoOpacity(value: string) {
  return Number(value.match(/#opacity=(\d+)$/)?.[1] ?? 25);
}

function background(value: string): string {
  const theme = themes.get(value);
  if (theme) return theme;
  if (value.startsWith('data:image/jpeg;base64,')) {
    const veil = 'rgb(246 248 252 / ' + (100 - photoOpacity(value)) + '%)';
    return (
      'linear-gradient(' +
      veil +
      ', ' +
      veil +
      '), url("' +
      value.split('#')[0] +
      '") center / cover no-repeat'
    );
  }
  if (!/^#[0-9a-f]{6}$/i.test(value)) return defaultColor;
  if (colors.includes(value)) return value;
  return 'color-mix(in srgb, ' + value + ' 32%, #f6f8fc)';
}

async function resizePhoto(file: File) {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error();
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.8);
  } finally {
    bitmap.close();
  }
}

export function useChatBackground(userId: string, groupId?: string, topicId?: string) {
  const groupKey = 'bbox:background:' + userId + ':group:' + groupId;
  const topicKey = 'bbox:background:' + userId + ':topic:' + topicId;
  const [saved, setSaved] = useState<Record<string, string>>({});
  useEffect(() => {
    function read() {
      try {
        setSaved({
          [groupKey]: localStorage.getItem(groupKey) || '',
          [topicKey]: localStorage.getItem(topicKey) || '',
        });
      } catch {
        setSaved({});
      }
    }
    read();
    window.addEventListener('storage', read);
    return () => window.removeEventListener('storage', read);
  }, [groupKey, topicKey]);

  const group = saved[groupKey] || '';
  const topic = saved[topicKey] || '';
  function save(forGroup: boolean, value: string) {
    const key = forGroup ? groupKey : topicKey;
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
    setSaved((previous) => ({ ...previous, [key]: value }));
  }
  return {
    style: { background: background(topic || group) },
    picker: <BackgroundPicker key={topicKey} group={group} topic={topic} save={save} />,
  };
}

function BackgroundPicker({
  group,
  topic,
  save,
}: {
  group: string;
  topic: string;
  save: (forGroup: boolean, value: string) => void;
}) {
  const [panel, setPanel] = useState('Themes');
  const dialog = useRef<HTMLDialogElement>(null);
  const [forGroup, setForGroup] = useState(false);
  const [choice, updateChoice] = useState('');
  const [comparing, setComparing] = useState(false);
  const saved = forGroup ? group : topic;
  const original = saved || (!forGroup && group) || defaultColor;

  function setChoice(value: string) {
    updateChoice(value);
    setComparing(false);
    setError('');
  }
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const preview = choice || (!forGroup && group) || defaultColor;

  function selectScope(groupScope: boolean) {
    const current = groupScope ? group : topic || group;
    setPanel(current.startsWith('data:') ? 'Photo' : current.startsWith('#') ? 'Colors' : 'Themes');
    setForGroup(groupScope);
    setChoice(groupScope ? group : topic);
  }

  return (
    <>
      <button
        title="Chat background"
        aria-label="Chat background"
        disabled={busy}
        className="shrink-0 h-9 w-9 grid place-items-center rounded-full border border-line text-ink-2 bg-white hover:border-gold"
        onClick={() => {
          selectScope(false);
          dialog.current?.showModal();
          dialog.current?.scrollTo(0, 0);
        }}
      >
        <Palette size={17} />
      </button>
      <dialog
        ref={dialog}
        aria-label="Chat background"
        className="m-auto w-[min(448px,94vw)] md:w-[min(800px,94vw)] max-h-[94dvh] rounded-3xl bg-white text-sm text-ink shadow-2xl backdrop:bg-midnight/45 backdrop:backdrop-blur-sm"
      >
        <div className="sticky top-0 z-10 flex items-center gap-3 bg-white px-5 py-4">
          <span className="rounded-xl bg-navy p-2.5 text-gold">
            <Palette size={20} />
          </span>
          <div className="flex-1">
            <h2 className="font-bold text-base tracking-tight">Chat background</h2>
            <p className="flex items-center gap-1 text-xs text-ink-3">
              <LockKeyhole size={11} /> Visible only to you in this browser
            </p>
          </div>
          <button
            aria-label="Close"
            className="rounded-full p-2 bg-canvas hover:bg-line"
            onClick={() => dialog.current?.close()}
          >
            <X size={17} />
          </button>
        </div>
        <div className="grid gap-3 px-4 sm:px-5 md:grid-cols-[1fr_1.1fr] md:gap-6">
          <div className="md:order-2 min-w-0 md:min-h-[334px]">
            <fieldset
              disabled={busy}
              aria-label="Apply background to"
              className="grid grid-cols-2 rounded-xl bg-canvas p-1"
            >
              {['This topic', 'Entire group'].map((label, i) => (
                <button
                  key={label}
                  aria-pressed={forGroup === Boolean(i)}
                  className="rounded-lg py-2 text-[13px] font-semibold text-ink-3 aria-pressed:bg-white aria-pressed:text-navy aria-pressed:shadow-sm"
                  onClick={() => {
                    if (forGroup !== Boolean(i)) selectScope(Boolean(i));
                  }}
                >
                  {label}
                </button>
              ))}
            </fieldset>
            <div className="my-3 flex border-b border-line">
              {Object.entries({ Themes: Layers, Colors: Pipette, Photo: ImagePlus }).map(([label, Icon]) => (
                <button
                  key={label}
                  aria-pressed={panel === label}
                  onClick={() => setPanel(label)}
                  className="flex flex-1 items-center justify-center gap-1.5 border-b-2 border-transparent py-2.5 text-[13px] font-semibold text-ink-3 hover:text-navy aria-pressed:border-gold aria-pressed:text-navy"
                >
                  <Icon size={15} />
                  {label}
                </button>
              ))}
            </div>
            {panel === 'Themes' && (
              <fieldset disabled={busy} aria-label="Themes" className="grid grid-cols-3 gap-2.5">
                {Array.from(themes, ([name, design]) => (
                  <button
                    key={name}
                    aria-pressed={preview === name}
                    className="relative overflow-hidden rounded-xl border border-line transition-transform hover:-translate-y-0.5 hover:border-gold aria-pressed:ring-2 aria-pressed:ring-navy"
                    onClick={() => {
                      setChoice(name);
                    }}
                  >
                    <span className="block h-14 md:h-20" style={{ background: design }} />
                    {preview === name && (
                      <Check
                        className="absolute right-1.5 top-1.5 rounded-full bg-navy p-1 text-white"
                        size={20}
                      />
                    )}
                    <span className="block py-1 text-xs font-semibold">{name}</span>
                  </button>
                ))}
              </fieldset>
            )}
            {panel === 'Colors' && (
              <fieldset disabled={busy} className="grid grid-cols-6 justify-items-center gap-y-2">
                <legend className="sr-only">Color palette</legend>
                {colors.map((color) => (
                  <button
                    key={color}
                    aria-label={'Choose ' + color}
                    aria-pressed={preview === color}
                    className="grid place-items-center w-9 h-9 md:w-10 md:h-10 rounded-full border border-black/10 transition hover:scale-110 aria-pressed:ring-2 aria-pressed:ring-offset-2 aria-pressed:ring-navy"
                    style={{ background: color }}
                    onClick={() => {
                      setChoice(color);
                    }}
                  >
                    {preview === color && <Check size={15} />}
                  </button>
                ))}
                <label className="col-span-full w-full flex items-center gap-2 rounded-lg border border-line px-3 py-1 cursor-pointer">
                  <input
                    type="color"
                    aria-label="Custom color"
                    title="Custom color"
                    className="w-9 h-8 cursor-pointer"
                    value={preview.startsWith('#') ? preview : defaultColor}
                    onChange={(e) => {
                      setChoice(e.target.value);
                    }}
                  />
                  Custom color
                  {preview.startsWith('#') && (
                    <span className="ml-auto font-mono uppercase text-xs">{preview}</span>
                  )}
                </label>
              </fieldset>
            )}
            {panel === 'Photo' && (
              <div>
                <label className="flex h-36 md:h-40 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line-strong bg-canvas font-semibold hover:border-gold focus-within:ring-2 focus-within:ring-navy">
                  <ImagePlus size={28} className="text-navy" />
                  {busy ? 'Loading...' : 'Choose a photo'}
                  <span className="text-xs font-normal text-ink-3">JPEG, PNG or WebP</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={busy}
                    className="sr-only"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      setBusy(true);
                      setError('');
                      try {
                        setChoice(await resizePhoto(file));
                      } catch {
                        setError('Could not read this photo. Try a JPEG, PNG or WebP.');
                      } finally {
                        setBusy(false);
                      }
                    }}
                  />
                </label>
                {preview.startsWith('data:') && (
                  <label className="mt-3 block text-xs font-semibold">
                    Photo opacity <span className="float-right tabular-nums">{photoOpacity(preview)}%</span>
                    <input
                      type="range"
                      min="5"
                      max="55"
                      step="5"
                      disabled={busy}
                      className="mt-2 w-full accent-navy"
                      value={photoOpacity(preview)}
                      onChange={(e) => setChoice(preview.split('#')[0] + '#opacity=' + e.target.value)}
                    />
                  </label>
                )}
              </div>
            )}
            {forGroup && topic && (
              <p className="mt-2 text-xs text-ink-2">This topic will keep its own background.</p>
            )}
          </div>
          <div className="row-start-1 md:col-start-1 flex flex-col min-w-0">
            <div
              className="flex flex-1 flex-col justify-center rounded-2xl p-3 md:p-5 text-[13px] shadow-inner"
              style={{ background: background(comparing ? original : preview) }}
            >
              <span className="mb-6 hidden md:block self-center rounded-full bg-white/75 px-3 py-1 text-[11px] font-semibold text-ink-2">
                Today
              </span>
              <div className="hidden md:block mb-1 text-xs font-semibold text-ink-2">Avery</div>
              <div className="w-fit rounded-2xl rounded-bl-sm bg-white px-3 py-2 shadow-sm">
                Coffee at 3? <small className="ml-2 text-ink-3">2:42</small>
              </div>
              <div className="mt-3 ml-auto flex w-fit items-center gap-2 rounded-2xl rounded-br-sm bg-navy px-3 py-2 text-white shadow-sm">
                See you there! <small className="text-white/75">2:43</small>
                <Check size={13} className="text-gold" />
              </div>
              <div className="hidden md:block mt-5 w-fit rounded-2xl rounded-bl-sm bg-white px-3 py-2 shadow-sm">
                Great, I&apos;ll grab a table. <small className="ml-2 text-ink-3">2:44</small>
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 text-xs font-semibold">
              <span aria-live="polite" className="truncate">
                {comparing
                  ? 'Saved background'
                  : !choice
                    ? forGroup || !group
                      ? 'Default background'
                      : 'Group background'
                    : themes.has(choice)
                      ? choice
                      : choice.startsWith('#')
                        ? choice.toUpperCase()
                        : 'Custom photo'}
              </span>
              <button
                disabled={preview === original}
                aria-pressed={comparing}
                onClick={() => setComparing(!comparing)}
                className="flex items-center gap-1.5 rounded-lg bg-canvas px-2.5 py-2 text-navy aria-pressed:bg-navy aria-pressed:text-white disabled:opacity-40"
              >
                <SplitSquareHorizontal size={14} />
                {comparing ? 'Show new' : 'Compare'}
              </button>
            </div>
          </div>
        </div>
        <div className="sticky bottom-0 mt-4 border-t border-line bg-white px-4 py-3 sm:px-5">
          {error && (
            <p role="alert" className="mb-2 text-danger">
              {error}
            </p>
          )}
          <div className="flex items-center justify-between gap-2">
            <button
              className="flex items-center gap-1.5 py-2 text-xs font-semibold text-ink-2 hover:text-navy"
              disabled={busy}
              onClick={() => {
                setChoice('');
              }}
            >
              <RotateCcw size={14} />
              {forGroup ? 'Restore default' : 'Use group background'}
            </button>
            <button
              className="bg-navy text-white rounded-xl px-5 py-2.5 font-semibold hover:bg-midnight disabled:opacity-50"
              disabled={busy || comparing}
              onClick={() => {
                try {
                  save(forGroup, choice);
                  dialog.current?.close();
                } catch {
                  setError('Browser storage is full or unavailable. Try a smaller photo or a color.');
                }
              }}
            >
              {busy ? 'Loading…' : 'Save'}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
