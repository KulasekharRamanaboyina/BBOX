'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  X,
  Download,
  FileText,
  FileSpreadsheet,
  Image as ImageIcon,
  AudioLines,
  File as FileIcon,
  LayoutGrid,
  List as ListIcon,
  Upload,
  History,
  ArrowUpRight,
  CheckCircle2,
  AlertCircle,
  Files as FilesIcon,
  HardDrive,
  Sparkles,
  Layers,
  Hash,
  ChevronDown,
  Loader2,
  Play,
  FolderOpen,
  ShieldCheck,
} from 'lucide-react';
import { Attachment, AttachmentVersion, Profile } from '@/types';
import { bboxStore } from '@/lib/store';
import { Avatar } from '@/components/ui/Avatar';
import { VoiceNotePlayer } from '@/components/VoiceNotePlayer';
import { resolveAttachmentUrl, downloadAttachment, uploadFileToStorage } from '@/lib/storage/client-uploads';
import { formatBytes, validateUpload, normalizeMime, ACCEPT_ALL } from '@/lib/storage/file-rules';

interface FileLibraryProps {
  currentUser: Profile;
  /** Open the topic a file was shared in. */
  onOpenTopic?: (topicId: string) => void;
}

const DEMO = process.env.NEXT_PUBLIC_BYPASS_AUTH === 'true';

/* ───────────────────────── File kinds ───────────────────────── */

type Kind = 'sheet' | 'pdf' | 'doc' | 'image' | 'voice' | 'other';
type TypeFilter = 'all' | 'docs' | 'sheets' | 'images' | 'voice';

const KIND: Record<Kind, { label: string; Icon: React.ElementType; fg: string; tint: string; deep: string }> = {
  sheet: { label: 'Spreadsheet', Icon: FileSpreadsheet, fg: '#1F7A4D', tint: '#E8F5EE', deep: '#CFE9DB' },
  pdf: { label: 'PDF', Icon: FileText, fg: '#B42318', tint: '#FDF0EE', deep: '#F8D9D4' },
  doc: { label: 'Document', Icon: FileText, fg: '#1E4E8C', tint: '#EAF0FA', deep: '#D3E0F4' },
  image: { label: 'Image', Icon: ImageIcon, fg: '#7A2E6B', tint: '#F6E8F3', deep: '#EBD0E5' },
  voice: { label: 'Voice note', Icon: AudioLines, fg: '#9A651B', tint: '#FBF2DF', deep: '#F2DFB5' },
  other: { label: 'File', Icon: FileIcon, fg: '#43474E', tint: '#F1F3F6', deep: '#E1E5EB' },
};

function extOf(name: string) {
  const m = /\.([a-z0-9]+)$/i.exec(name);
  return m ? m[1].toLowerCase() : '';
}

function kindOf(att: Pick<Attachment, 'file_name' | 'mime_type' | 'bucket_name'>): Kind {
  const ext = extOf(att.file_name);
  const mime = att.mime_type || '';
  if (att.bucket_name === 'voice-notes' || mime.startsWith('audio/')) return 'voice';
  if (mime.startsWith('image/')) return 'image';
  if (['xlsx', 'xls', 'csv'].includes(ext) || mime.includes('spreadsheet') || mime === 'text/csv') return 'sheet';
  if (ext === 'pdf' || mime === 'application/pdf') return 'pdf';
  if (['doc', 'docx', 'txt', 'rtf', 'md'].includes(ext) || mime.includes('word')) return 'doc';
  return 'other';
}

const TYPE_FILTERS: { id: TypeFilter; label: string; match: (k: Kind) => boolean }[] = [
  { id: 'all', label: 'All files', match: () => true },
  { id: 'docs', label: 'Documents', match: (k) => k === 'pdf' || k === 'doc' || k === 'other' },
  { id: 'sheets', label: 'Spreadsheets', match: (k) => k === 'sheet' },
  { id: 'images', label: 'Images', match: (k) => k === 'image' },
  { id: 'voice', label: 'Voice notes', match: (k) => k === 'voice' },
];

/** File name without the extension, with underscores turned into spaces for easier reading. */
function prettyName(name: string) {
  return name.replace(/\.[a-z0-9]+$/i, '').replace(/[_]+/g, ' ');
}

function fmtDate(iso: string, withTime = false) {
  const d = new Date(iso);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  const date = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
  return withTime ? `${date}, ${d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` : date;
}

function ago(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days} days ago`;
  return fmtDate(iso);
}

function dateBucket(iso: string) {
  const days = (Date.now() - new Date(iso).getTime()) / 86400000;
  if (days < 7) return 'This week';
  if (days < 31) return 'This month';
  return 'Earlier';
}

function fmtDuration(s?: number) {
  if (!s) return '';
  return `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
}

/* ───────────────────────── Main view ───────────────────────── */

export function FileLibrary({ currentUser, onOpenTopic }: FileLibraryProps) {
  const [files, setFiles] = useState<Attachment[]>(() => bboxStore.getAllAttachments());
  const [query, setQuery] = useState('');
  const [type, setType] = useState<TypeFilter>('all');
  const [group, setGroup] = useState<string>('all');
  const [mine, setMine] = useState(false);
  const [sort, setSort] = useState<'newest' | 'name' | 'size'>('newest');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ tone: 'ok' | 'danger'; text: string } | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      if (localStorage.getItem('bbox-ui:files-view') === 'list') setView('list');
    } catch {}
  }, []);
  const changeView = (v: 'grid' | 'list') => {
    setView(v);
    try {
      localStorage.setItem('bbox-ui:files-view', v);
    } catch {}
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (e.key === 'Escape' && selectedId) setSelectedId(null);
      else if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedId]);

  const refresh = () => setFiles(bboxStore.getAllAttachments());

  const groups = useMemo(() => {
    const map = new Map<string, { id: string; name: string; n: number }>();
    files.forEach((f) => {
      if (!f.group_id) return;
      const g = map.get(f.group_id) || { id: f.group_id, name: f.group_name || 'Group', n: 0 };
      g.n++;
      map.set(f.group_id, g);
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [files]);

  const q = query.trim().toLowerCase();
  const base = files.filter(
    (f) =>
      (group === 'all' || f.group_id === group) &&
      (!mine || f.uploader_id === currentUser.id) &&
      (!q ||
        [f.file_name, prettyName(f.file_name), f.topic_title, f.group_name, f.uploader?.full_name].some((v) => v?.toLowerCase().includes(q)))
  );
  const typeCounts = Object.fromEntries(TYPE_FILTERS.map((t) => [t.id, base.filter((f) => t.match(kindOf(f))).length])) as Record<
    TypeFilter,
    number
  >;
  const visible = base
    .filter((f) => TYPE_FILTERS.find((t) => t.id === type)!.match(kindOf(f)))
    .sort((a, b) =>
      sort === 'name' ? a.file_name.localeCompare(b.file_name) : sort === 'size' ? b.file_size - a.file_size : b.created_at.localeCompare(a.created_at)
    );

  const sections =
    sort === 'newest'
      ? ['This week', 'This month', 'Earlier']
          .map((title) => ({ title, items: visible.filter((f) => dateBucket(f.created_at) === title) }))
          .filter((s) => s.items.length)
      : [{ title: '', items: visible }];

  const totalSize = files.reduce((n, f) => n + (f.file_size || 0), 0);
  const thisWeek = files.filter((f) => Date.now() - new Date(f.created_at).getTime() < 7 * 86400000).length;
  const revised = files.filter((f) => (f.version || 1) > 1).length;
  const selected = files.find((f) => f.id === selectedId) || null;
  const filtersOn = type !== 'all' || group !== 'all' || mine || !!q;

  const download = async (att: { storage_path?: string; bucket_name?: string; file_name?: string }) => {
    try {
      const ok = await downloadAttachment(att);
      if (!ok) setToast({ tone: 'danger', text: `“${att.file_name}” isn’t in storage yet (demo file), so it can’t be downloaded.` });
    } catch {
      setToast({ tone: 'danger', text: `Couldn’t download “${att.file_name}”. Try again in a moment.` });
    }
  };

  const clearFilters = () => {
    setQuery('');
    setType('all');
    setGroup('all');
    setMine(false);
  };

  return (
    <div className="relative flex-1 min-w-0 h-full overflow-hidden flex flex-col bg-canvas">
      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-7 pb-10">
          {/* Title */}
          <div className="flex items-end justify-between gap-4 flex-wrap">
            <div>
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-gold-text">
                <FolderOpen className="w-3.5 h-3.5" />
                Library
              </div>
              <h1 className="mt-1 text-2xl sm:text-[28px] font-extrabold tracking-tight text-ink">Files</h1>
              <p className="text-sm text-ink-3 mt-0.5">Everything shared in your groups, with every version kept.</p>
            </div>
            <div className="flex items-center p-0.5 rounded-xl bg-white ring-1 ring-line shadow-card" role="group" aria-label="View">
              {(
                [
                  ['grid', 'Grid', LayoutGrid],
                  ['list', 'List', ListIcon],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  onClick={() => changeView(id)}
                  aria-pressed={view === id}
                  aria-label={`${label} view`}
                  title={`${label} view`}
                  className={`h-8 px-2.5 rounded-lg text-[12.5px] font-semibold flex items-center gap-1.5 transition ${
                    view === id ? 'bg-midnight-800 text-white shadow-card' : 'text-ink-3 hover:text-ink'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="hidden sm:inline">{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Stats */}
          <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: 'Files', value: String(files.length), Icon: FilesIcon, hint: `${groups.length} ${groups.length === 1 ? 'group' : 'groups'}` },
              { label: 'Storage used', value: formatBytes(totalSize), Icon: HardDrive, hint: 'Private & encrypted' },
              { label: 'Shared this week', value: String(thisWeek), Icon: Sparkles, hint: thisWeek ? 'New since last week' : 'Quiet week' },
              { label: 'With revisions', value: String(revised), Icon: Layers, hint: 'Older versions kept' },
            ].map((s, i) => (
              <div
                key={s.label}
                className={`rounded-2xl p-4 ring-1 shadow-card ${i === 0 ? 'text-white ring-white/10' : 'bg-white ring-line'}`}
                style={
                  i === 0
                    ? { background: 'radial-gradient(120% 160% at 100% 0%, rgba(212,160,74,0.28) 0%, transparent 55%), linear-gradient(135deg, #0A2140 0%, #071A33 100%)' }
                    : undefined
                }
              >
                <div className="flex items-center justify-between">
                  <span className={`text-[12px] font-semibold ${i === 0 ? 'text-white/65' : 'text-ink-3'}`}>{s.label}</span>
                  <s.Icon className={`w-4 h-4 ${i === 0 ? 'text-gold' : 'text-ink-3'}`} />
                </div>
                <div className={`mt-2 text-2xl font-extrabold tabular tracking-tight ${i === 0 ? 'text-white' : 'text-ink'}`}>{s.value}</div>
                <div className={`text-[11.5px] mt-0.5 ${i === 0 ? 'text-white/50' : 'text-ink-3'}`}>{s.hint}</div>
              </div>
            ))}
          </div>

          {/* Toolbar */}
          <div className="mt-6 sticky top-0 z-[5] -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3 bg-canvas/90 backdrop-blur-md">
            <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
              <div className="relative lg:w-80 shrink-0">
                <Search className="w-4 h-4 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search files, topics, people…"
                  aria-label="Search files"
                  className="w-full h-10 pl-9 pr-9 rounded-xl bg-white border border-line text-sm text-ink placeholder:text-ink-3 shadow-card focus:outline-none focus:border-gold focus:ring-2 focus:ring-gold/20 transition"
                />
                {query ? (
                  <button
                    onClick={() => setQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md flex items-center justify-center text-ink-3 hover:bg-canvas"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <kbd className="hidden md:block absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-ink-3 border border-line rounded px-1.5 py-px bg-white">/</kbd>
                )}
              </div>
              <div className="flex gap-1.5 overflow-x-auto scrollbar-none -mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
                {TYPE_FILTERS.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setType(t.id)}
                    aria-pressed={type === t.id}
                    className={`shrink-0 h-8 px-3 rounded-full text-[12.5px] font-semibold flex items-center gap-1.5 transition ${
                      type === t.id ? 'bg-midnight-800 text-white' : 'bg-white ring-1 ring-line text-ink-2 hover:ring-line-strong'
                    }`}
                  >
                    {t.label}
                    <span className={`tabular text-[11px] ${type === t.id ? 'text-white/60' : 'text-ink-3'}`}>{typeCounts[t.id]}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-2.5 flex items-center gap-2 flex-wrap text-[12.5px]">
              <SelectPill
                label="Group"
                value={group}
                onChange={setGroup}
                options={[{ value: 'all', label: 'All groups' }, ...groups.map((g) => ({ value: g.id, label: `${g.name.replace(/^#?/, '#')} (${g.n})` }))]}
              />
              <button
                onClick={() => setMine((m) => !m)}
                aria-pressed={mine}
                className={`h-8 px-3 rounded-lg font-semibold transition ${
                  mine ? 'bg-gold-50 text-gold-text ring-1 ring-gold/40' : 'bg-white ring-1 ring-line text-ink-2 hover:ring-line-strong'
                }`}
              >
                Shared by me
              </button>
              <SelectPill
                label="Sort"
                value={sort}
                onChange={(v) => setSort(v as typeof sort)}
                options={[
                  { value: 'newest', label: 'Newest first' },
                  { value: 'name', label: 'Name A–Z' },
                  { value: 'size', label: 'Largest first' },
                ]}
              />
              <span className="ml-auto text-ink-3 tabular">
                {visible.length === files.length ? `${files.length} files` : `${visible.length} of ${files.length}`}
              </span>
              {filtersOn && (
                <button onClick={clearFilters} className="font-semibold text-gold-text hover:underline">
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Content */}
          {files.length === 0 ? (
            <EmptyState
              title="No files yet"
              body="Files and voice notes shared in your topics will show up here, with every version kept."
            />
          ) : visible.length === 0 ? (
            <EmptyState title="Nothing matches" body="Try a different word, type or group." action={{ label: 'Clear filters', onClick: clearFilters }} />
          ) : view === 'grid' ? (
            sections.map((s) => (
              <section key={s.title || 'all'} className="mt-3">
                {s.title && <SectionTitle title={s.title} count={s.items.length} />}
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
                  {s.items.map((f) => (
                    <FileCard key={f.id} file={f} active={f.id === selectedId} onOpen={() => setSelectedId(f.id)} onDownload={() => download(f)} />
                  ))}
                </div>
              </section>
            ))
          ) : (
            <div className="mt-3 rounded-2xl bg-white ring-1 ring-line shadow-card overflow-clip">
              <div className="hidden md:grid grid-cols-[minmax(0,1fr)_150px_150px_96px_84px_44px] gap-4 items-center px-4 h-10 bg-[#F7F8FA] border-b border-line text-[11px] font-bold uppercase tracking-wider text-ink-3">
                <span>Name</span>
                <span>Group</span>
                <span>Shared by</span>
                <span>Date</span>
                <span className="text-right">Size</span>
                <span />
              </div>
              {sections.map((s) => (
                <div key={s.title || 'all'}>
                  {s.title && (
                    <div className="px-4 h-9 flex items-center gap-2 bg-canvas/50 border-b border-line text-[11px] font-bold uppercase tracking-wider text-ink-3">
                      {s.title}
                      <span className="tabular font-semibold">{s.items.length}</span>
                    </div>
                  )}
                  {s.items.map((f) => (
                    <FileRow key={f.id} file={f} active={f.id === selectedId} onOpen={() => setSelectedId(f.id)} onDownload={() => download(f)} />
                  ))}
                </div>
              ))}
            </div>
          )}

          <p className="mt-8 flex items-center justify-center gap-1.5 text-[12px] text-ink-3">
            <ShieldCheck className="w-3.5 h-3.5" />
            Files are private to their group. Download links expire after 30 minutes.
          </p>
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div className={`pointer-events-none absolute bottom-5 left-0 right-0 z-[40] flex justify-center px-4 ${selected ? 'sm:right-[460px]' : ''}`}>
          <div
            role="status"
            className={`pointer-events-auto max-w-md px-4 py-3 rounded-xl shadow-pop text-[13px] flex items-start gap-2 animate-slide-up ${
              toast.tone === 'ok' ? 'bg-midnight-800 text-white' : 'bg-white text-danger ring-1 ring-danger/20'
            }`}
          >
            {toast.tone === 'ok' ? <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-gold" /> : <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />}
            <span>{toast.text}</span>
          </div>
        </div>
      )}

      {/* Detail panel */}
      {selected && (
        <>
          <div className="hidden sm:block absolute inset-0 z-[20] bg-midnight-950/25 animate-fade-in" onMouseDown={() => setSelectedId(null)} />
          <aside
            aria-label={`${selected.file_name} details`}
            className="absolute inset-y-0 right-0 z-[30] w-full sm:w-[460px] bg-[#F7F8FA] sm:shadow-pop sm:border-l border-line flex flex-col animate-slide-in-right"
          >
            <FileDetail
              key={selected.id}
              file={selected}
              onClose={() => setSelectedId(null)}
              onDownload={download}
              onOpenTopic={onOpenTopic}
              onUploaded={(msg) => {
                refresh();
                setToast({ tone: 'ok', text: msg });
              }}
              onError={(t) => setToast({ tone: 'danger', text: t })}
            />
          </aside>
        </>
      )}
    </div>
  );
}

/* ───────────────────────── Small pieces ───────────────────────── */

function SelectPill({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="relative inline-flex items-center h-8 rounded-lg bg-white ring-1 ring-line hover:ring-line-strong focus-within:ring-2 focus-within:ring-gold transition">
      <span className="pl-3 text-ink-3">{label}:</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        className="appearance-none bg-transparent h-full pl-1 pr-7 font-semibold text-ink focus:outline-none cursor-pointer max-w-[180px] truncate"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown className="w-3.5 h-3.5 text-ink-3 absolute right-2.5 pointer-events-none" />
    </label>
  );
}

function SectionTitle({ title, count }: { title: string; count: number }) {
  return (
    <div className="pt-4 pb-2.5 text-[11px] font-bold uppercase tracking-wider text-ink-3 flex items-center gap-2">
      {title}
      <span className="tabular font-semibold">{count}</span>
      <span className="flex-1 h-px bg-line ml-1" />
    </div>
  );
}

function EmptyState({ title, body, action }: { title: string; body: string; action?: { label: string; onClick: () => void } }) {
  return (
    <div className="mt-6 rounded-2xl bg-white ring-1 ring-line shadow-card px-6 py-16 text-center">
      <div className="w-14 h-14 mx-auto rounded-2xl bg-gold-50 text-gold-text flex items-center justify-center">
        <FolderOpen className="w-6 h-6" />
      </div>
      <p className="mt-4 text-[15px] font-bold text-ink">{title}</p>
      <p className="mt-1 text-[13px] text-ink-3 max-w-sm mx-auto">{body}</p>
      {action && (
        <button onClick={action.onClick} className="mt-4 btn-secondary h-9 px-4 rounded-xl text-sm">
          {action.label}
        </button>
      )}
    </div>
  );
}

/** Resolves a private file to a viewable URL (signed URL in live mode). */
function useFileUrl(att: Attachment, enabled: boolean) {
  const [url, setUrl] = useState<string | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    setState('loading');
    resolveAttachmentUrl(att)
      .then((u) => {
        if (!alive) return;
        setUrl(u);
        setState(u ? 'ready' : 'error');
      })
      .catch(() => alive && setState('error'));
    return () => {
      alive = false;
    };
  }, [att.storage_path, att.bucket_name, enabled]); // eslint-disable-line react-hooks/exhaustive-deps
  return { url, state };
}

/** The big visual at the top of a card or the detail panel. */
function Preview({ file, size }: { file: Attachment; size: 'card' | 'hero' }) {
  const kind = kindOf(file);
  const meta = KIND[kind];
  const { url, state } = useFileUrl(file, kind === 'image');
  const ext = extOf(file.file_name).toUpperCase() || meta.label.toUpperCase();
  const h = size === 'card' ? 'h-32 sm:h-36' : 'h-56';

  if (kind === 'image') {
    return (
      <div className={`relative ${h} bg-canvas overflow-hidden`}>
        {state === 'ready' && url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={file.file_name} className="w-full h-full object-cover transition duration-500 group-hover:scale-[1.03]" />
        ) : (
          <div className="w-full h-full flex items-center justify-center" style={{ background: meta.tint, color: meta.fg }}>
            {state === 'loading' ? <Loader2 className="w-5 h-5 animate-spin opacity-60" /> : <meta.Icon className="w-8 h-8 opacity-70" />}
          </div>
        )}
      </div>
    );
  }

  if (kind === 'voice') {
    const bars = file.waveform_data?.length ? file.waveform_data : [20, 40, 65, 50, 80, 60, 35, 55, 75, 45, 30, 60, 85, 50, 30];
    return (
      <div
        className={`relative ${h} overflow-hidden flex items-center justify-center gap-[3px] px-5`}
        style={{ background: 'radial-gradient(120% 140% at 0% 0%, rgba(212,160,74,0.25) 0%, transparent 55%), linear-gradient(135deg, #0A2140 0%, #071A33 100%)' }}
      >
        {bars.map((v, i) => (
          <span key={i} className="w-[3px] sm:w-1 rounded-full bg-gold/80" style={{ height: `${Math.max(10, v * (size === 'card' ? 0.7 : 1.2))}px` }} />
        ))}
        <span className="absolute bottom-2.5 right-2.5 text-[11px] font-semibold tabular text-white/80 bg-white/10 rounded-md px-1.5 py-0.5">
          {fmtDuration(file.duration_seconds)}
        </span>
        {size === 'card' && (
          <span className="absolute inset-0 m-auto w-10 h-10 rounded-full bg-white/15 backdrop-blur-sm ring-1 ring-white/25 flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition">
            <Play className="w-4 h-4 translate-x-px" />
          </span>
        )}
      </div>
    );
  }

  // Documents: a stylised page with the file type.
  return (
    <div
      className={`relative ${h} overflow-hidden flex items-end justify-center`}
      style={{ background: `radial-gradient(90% 120% at 50% 110%, ${meta.deep} 0%, ${meta.tint} 70%)` }}
    >
      <div
        className={`relative bg-white rounded-t-lg shadow-soft ring-1 ring-black/5 transition duration-300 group-hover:-translate-y-1 ${
          size === 'card' ? 'w-[58%] h-[78%]' : 'w-[42%] h-[80%]'
        }`}
      >
        <div className="absolute top-0 right-0 w-5 h-5 rounded-bl-md" style={{ background: meta.deep }} />
        <div className="px-3 pt-4 space-y-1.5">
          <div className="h-1.5 rounded-full w-3/4" style={{ background: meta.fg, opacity: 0.55 }} />
          {kind === 'sheet' ? (
            <div className="grid grid-cols-3 gap-1 pt-1">
              {Array.from({ length: size === 'card' ? 9 : 12 }).map((_, i) => (
                <div key={i} className="h-2 rounded-sm" style={{ background: meta.tint }} />
              ))}
            </div>
          ) : (
            [100, 92, 96, 70, 88].map((w, i) => <div key={i} className="h-1 rounded-full bg-line" style={{ width: `${w}%` }} />)
          )}
        </div>
        <span
          className="absolute left-2.5 bottom-2.5 text-[10px] font-extrabold tracking-wide px-1.5 py-0.5 rounded-md text-white"
          style={{ background: meta.fg }}
        >
          {ext}
        </span>
      </div>
    </div>
  );
}

function VersionBadge({ v }: { v: number }) {
  if (v <= 1) return null;
  return (
    <span className="inline-flex items-center gap-1 text-[10.5px] font-bold px-1.5 py-0.5 rounded-md bg-midnight-800 text-gold">
      <Layers className="w-3 h-3" />v{v}
    </span>
  );
}

function FileCard({ file, active, onOpen, onDownload }: { file: Attachment; active: boolean; onOpen: () => void; onDownload: () => void }) {
  const kind = kindOf(file);
  const meta = KIND[kind];
  return (
    <div
      className={`group relative rounded-2xl bg-white overflow-hidden flex flex-col transition duration-200 ${
        active ? 'ring-2 ring-gold shadow-lift' : 'ring-1 ring-line shadow-card hover:shadow-lift hover:-translate-y-0.5 hover:ring-gold/40'
      }`}
    >
      <button onClick={onOpen} aria-label={`Open ${file.file_name}`} className="text-left flex-1 flex flex-col">
        <div className="relative w-full">
          <Preview file={file} size="card" />
          <div className="absolute top-2.5 left-2.5 flex gap-1">
            <VersionBadge v={file.version || 1} />
          </div>
        </div>
        <div className="p-3 sm:p-3.5 flex-1 flex flex-col">
          <div className="flex items-start gap-2">
            <span className="mt-0.5 w-5 h-5 rounded-md flex items-center justify-center shrink-0" style={{ background: meta.tint, color: meta.fg }}>
              <meta.Icon className="w-3 h-3" />
            </span>
            <span className="text-[13px] font-semibold text-ink leading-snug line-clamp-2 break-words" title={file.file_name}>
              {prettyName(file.file_name)}
            </span>
          </div>
          <div className="mt-1.5 text-[11.5px] text-ink-3 tabular">
            {kind === 'voice' && file.duration_seconds ? fmtDuration(file.duration_seconds) : formatBytes(file.file_size)} · {fmtDate(file.created_at)}
          </div>
          <div className="mt-auto pt-3 flex items-center gap-2 min-w-0">
            <Avatar name={file.uploader?.full_name || 'Someone'} src={file.uploader?.avatar_url} size="xs" />
            <span className="text-[11.5px] text-ink-2 truncate flex-1">{file.uploader?.full_name.split(' ')[0] || 'Someone'}</span>
            {file.group_name && (
              <span className="hidden sm:inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-ink-3 bg-canvas rounded-md px-1.5 py-0.5 truncate max-w-[55%]">
                <Hash className="w-2.5 h-2.5 shrink-0" />
                <span className="truncate">{file.group_name.replace(/^#/, '')}</span>
              </span>
            )}
          </div>
        </div>
      </button>
      <button
        onClick={onDownload}
        aria-label={`Download ${file.file_name}`}
        title="Download"
        className="absolute top-2.5 right-2.5 w-8 h-8 rounded-lg bg-white/90 backdrop-blur ring-1 ring-black/5 shadow-card flex items-center justify-center text-ink-2 hover:text-gold-text opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition"
      >
        <Download className="w-4 h-4" />
      </button>
    </div>
  );
}

function FileRow({ file, active, onOpen, onDownload }: { file: Attachment; active: boolean; onOpen: () => void; onDownload: () => void }) {
  const kind = kindOf(file);
  const meta = KIND[kind];
  return (
    <div
      className={`group relative grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_150px_150px_96px_84px_44px] gap-3 md:gap-4 items-center px-4 py-3 border-b border-line last:border-b-0 transition ${
        active ? 'bg-gold-50/70' : 'hover:bg-canvas/70'
      }`}
    >
      {active && <span className="absolute left-0 top-0 bottom-0 w-[3px] bg-gold" />}
      <button onClick={onOpen} aria-label={`Open ${file.file_name}`} className="absolute inset-0 w-full h-full focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold" />
      <div className="min-w-0 flex items-center gap-3 pointer-events-none">
        <span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: meta.tint, color: meta.fg }}>
          <meta.Icon className="w-[18px] h-[18px]" />
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[13.5px] font-semibold text-ink truncate group-hover:text-gold-text transition" title={file.file_name}>
              {file.file_name}
            </span>
            <VersionBadge v={file.version || 1} />
          </div>
          <div className="text-[12px] text-ink-3 truncate mt-0.5">
            <span className="md:hidden">
              {formatBytes(file.file_size)} · {fmtDate(file.created_at)} ·{' '}
            </span>
            {file.topic_title}
          </div>
        </div>
      </div>
      <div className="hidden md:flex items-center gap-1 text-[12.5px] text-ink-2 min-w-0 pointer-events-none">
        <Hash className="w-3 h-3 text-ink-3 shrink-0" />
        <span className="truncate">{file.group_name?.replace(/^#/, '')}</span>
      </div>
      <div className="hidden md:flex items-center gap-2 min-w-0 pointer-events-none">
        <Avatar name={file.uploader?.full_name || 'Someone'} src={file.uploader?.avatar_url} size="xs" />
        <span className="text-[12.5px] text-ink-2 truncate">{file.uploader?.full_name || 'Someone'}</span>
      </div>
      <div className="hidden md:block text-[12.5px] text-ink-2 tabular pointer-events-none">{fmtDate(file.created_at)}</div>
      <div className="hidden md:block text-[12.5px] text-ink-2 tabular text-right pointer-events-none">
        {kind === 'voice' && file.duration_seconds ? fmtDuration(file.duration_seconds) : formatBytes(file.file_size)}
      </div>
      <button
        onClick={onDownload}
        aria-label={`Download ${file.file_name}`}
        title="Download"
        className="relative z-[1] w-9 h-9 md:w-8 md:h-8 rounded-lg flex items-center justify-center text-ink-3 hover:text-gold-text hover:bg-gold-50 transition justify-self-end"
      >
        <Download className="w-4 h-4" />
      </button>
    </div>
  );
}

/* ───────────────────────── Detail panel ───────────────────────── */

function FileDetail({
  file,
  onClose,
  onDownload,
  onOpenTopic,
  onUploaded,
  onError,
}: {
  file: Attachment;
  onClose: () => void;
  onDownload: (att: { storage_path?: string; bucket_name?: string; file_name?: string }) => void;
  onOpenTopic?: (topicId: string) => void;
  onUploaded: (msg: string) => void;
  onError: (t: string) => void;
}) {
  const kind = kindOf(file);
  const meta = KIND[kind];
  const [versions, setVersions] = useState<AttachmentVersion[]>(() => bboxStore.getAttachmentVersions(file.id));
  const [uploading, setUploading] = useState(false);

  useEffect(() => setVersions(bboxStore.getAttachmentVersions(file.id)), [file.id, file.version]);

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="relative shrink-0">
        <Preview file={file} size="hero" />
        <button
          onClick={onClose}
          aria-label="Close details"
          className="absolute top-3 right-3 w-9 h-9 rounded-xl bg-white/90 backdrop-blur ring-1 ring-black/5 shadow-card flex items-center justify-center text-ink-2 hover:text-ink transition"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="px-5 sm:px-6 pt-4 pb-8 space-y-5">
          <div>
            <div className="flex items-center gap-2 text-[11.5px] font-semibold" style={{ color: meta.fg }}>
              <meta.Icon className="w-3.5 h-3.5" />
              {meta.label}
              <span className="text-ink-3 font-normal">·</span>
              <span className="text-ink-3 font-normal tabular">
                {formatBytes(file.file_size)}
                {kind === 'voice' && file.duration_seconds ? ` · ${fmtDuration(file.duration_seconds)}` : ''}
              </span>
              <VersionBadge v={file.version || 1} />
            </div>
            <h2 className="mt-1.5 text-lg font-extrabold tracking-tight text-ink break-words leading-snug">{file.file_name}</h2>
          </div>

          {kind === 'voice' && (
            <div className="rounded-2xl bg-white ring-1 ring-line shadow-card p-3">
              <VoiceNotePlayer durationSeconds={file.duration_seconds} waveformData={file.waveform_data} fileName={file.file_name} />
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => onDownload(file)}
              className="btn-primary h-11 rounded-xl text-sm inline-flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              Download
            </button>
            {onOpenTopic ? (
              <button
                onClick={() => onOpenTopic(file.topic_id)}
                className="btn-secondary h-11 rounded-xl text-sm inline-flex items-center justify-center gap-2"
              >
                <ArrowUpRight className="w-4 h-4" />
                Open topic
              </button>
            ) : (
              <span />
            )}
          </div>

          <dl className="rounded-2xl bg-white ring-1 ring-line shadow-card divide-y divide-line text-[13px]">
            <MetaRow label="Shared by">
              <span className="flex items-center gap-2 min-w-0">
                <Avatar name={file.uploader?.full_name || 'Someone'} src={file.uploader?.avatar_url} size="xs" />
                <span className="truncate">{file.uploader?.full_name || 'Someone'}</span>
              </span>
            </MetaRow>
            <MetaRow label="Shared">
              {fmtDate(file.created_at, true)} <span className="text-ink-3">· {ago(file.created_at)}</span>
            </MetaRow>
            <MetaRow label="Group">
              <span className="inline-flex items-center gap-1">
                <Hash className="w-3 h-3 text-ink-3" />
                {file.group_name?.replace(/^#/, '')}
              </span>
            </MetaRow>
            <MetaRow label="Topic">
              {onOpenTopic ? (
                <button onClick={() => onOpenTopic(file.topic_id)} className="text-left font-medium text-ink hover:text-gold-text hover:underline underline-offset-2">
                  {file.topic_title}
                </button>
              ) : (
                file.topic_title
              )}
            </MetaRow>
          </dl>

          {/* Versions */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-ink-3 flex items-center gap-2">
                <History className="w-3.5 h-3.5" />
                Versions <span className="tabular font-semibold">{versions.length}</span>
              </h3>
              {kind !== 'voice' && !uploading && (
                <button onClick={() => setUploading(true)} className="text-[12.5px] font-semibold text-gold-text hover:underline inline-flex items-center gap-1">
                  <Upload className="w-3.5 h-3.5" />
                  Upload new version
                </button>
              )}
            </div>

            {uploading && (
              <NewVersionForm
                file={file}
                onCancel={() => setUploading(false)}
                onDone={(v) => {
                  setUploading(false);
                  setVersions(bboxStore.getAttachmentVersions(file.id));
                  onUploaded(`Version ${v} of “${file.file_name}” uploaded. The previous version is kept below.`);
                }}
                onError={onError}
              />
            )}

            <ol className="relative mt-1">
              {versions.map((v, i) => {
                const current = i === 0;
                return (
                  <li key={v.id} className="relative pl-7 pb-4 last:pb-0">
                    {i < versions.length - 1 && <span className="absolute left-[9px] top-5 bottom-0 w-px bg-line" />}
                    <span
                      className={`absolute left-0 top-1 w-[19px] h-[19px] rounded-full flex items-center justify-center text-[9px] font-extrabold ${
                        current ? 'bg-midnight-800 text-gold ring-4 ring-gold/15' : 'bg-white ring-1 ring-line-strong text-ink-3'
                      }`}
                    >
                      {v.version}
                    </span>
                    <div className={`rounded-xl p-3 ${current ? 'bg-white ring-1 ring-line shadow-card' : ''}`}>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[13px] font-bold text-ink">Version {v.version}</span>
                        {current && <span className="text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-gold-50 text-gold-text">Current</span>}
                        <span className="ml-auto text-[11.5px] text-ink-3 tabular">{formatBytes(v.file_size)}</span>
                      </div>
                      {v.change_summary && <p className="mt-1 text-[13px] text-ink-2 leading-relaxed">{v.change_summary}</p>}
                      <div className="mt-2 flex items-center gap-2 text-[11.5px] text-ink-3">
                        <Avatar name={v.uploader?.full_name || 'Someone'} src={v.uploader?.avatar_url} size="xs" />
                        <span className="truncate">
                          {v.uploader?.full_name || 'Someone'} · {fmtDate(v.created_at, true)}
                        </span>
                        {!current && (
                          <button
                            onClick={() => onDownload({ storage_path: v.storage_path, bucket_name: file.bucket_name, file_name: file.file_name })}
                            aria-label={`Download version ${v.version}`}
                            title={`Download version ${v.version}`}
                            className="ml-auto w-7 h-7 rounded-lg flex items-center justify-center hover:bg-white hover:text-gold-text transition shrink-0"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}

function MetaRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-4 px-4 py-2.5">
      <dt className="w-20 shrink-0 text-ink-3">{label}</dt>
      <dd className="min-w-0 flex-1 text-ink">{children}</dd>
    </div>
  );
}

function NewVersionForm({
  file,
  onCancel,
  onDone,
  onError,
}: {
  file: Attachment;
  onCancel: () => void;
  onDone: (version: number) => void;
  onError: (t: string) => void;
}) {
  const [picked, setPicked] = useState<File | null>(null);
  const [summary, setSummary] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const wantExt = extOf(file.file_name);

  const take = (f?: File | null) => {
    if (!f) return;
    const err = validateUpload(f);
    if (err) return setProblem(err);
    if (wantExt && extOf(f.name) !== wantExt) return setProblem(`Pick a .${wantExt} file, the same type as the original.`);
    setProblem(null);
    setPicked(f);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!picked || !summary.trim()) return;
    setBusy(true);
    try {
      let storage_path: string;
      let bucket_name: Attachment['bucket_name'] | undefined;
      if (DEMO) {
        // Demo mode has no storage bucket: keep the file in this browser session.
        storage_path = URL.createObjectURL(picked);
      } else {
        const { createClient } = await import('@/lib/supabase/client');
        const up = await uploadFileToStorage(createClient(), picked, file.topic_id);
        storage_path = up.path;
        bucket_name = up.bucket;
      }
      const v = bboxStore.uploadNewAttachmentVersion(file.id, summary, {
        file_size: picked.size,
        mime_type: normalizeMime(picked),
        storage_path,
        bucket_name,
      });
      onDone(v.version);
    } catch (err: any) {
      onError(err?.message || 'Upload failed. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="mb-4 rounded-2xl bg-white ring-1 ring-gold/40 shadow-card p-3.5 space-y-3 animate-fade-in">
      <input ref={inputRef} type="file" accept={wantExt ? `.${wantExt}` : ACCEPT_ALL} className="hidden" onChange={(e) => take(e.target.files?.[0])} aria-label="Choose the new version" />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          take(e.dataTransfer.files?.[0]);
        }}
        className={`w-full rounded-xl border-2 border-dashed px-4 py-5 text-center transition ${
          over ? 'border-gold bg-gold-50' : picked ? 'border-ok/40 bg-ok-50/50' : 'border-line-strong hover:border-gold/60 hover:bg-gold-50/40'
        }`}
      >
        {picked ? (
          <span className="flex items-center justify-center gap-2 text-[13px] text-ink">
            <CheckCircle2 className="w-4 h-4 text-ok shrink-0" />
            <span className="truncate font-semibold">{picked.name}</span>
            <span className="text-ink-3 tabular shrink-0">{formatBytes(picked.size)}</span>
          </span>
        ) : (
          <>
            <Upload className="w-5 h-5 mx-auto text-ink-3" />
            <span className="block mt-1.5 text-[13px] font-semibold text-ink">Drop the new file here or click to choose</span>
            <span className="block text-[11.5px] text-ink-3">{wantExt ? `.${wantExt} only` : 'Same type as the original'}</span>
          </>
        )}
      </button>
      {problem && <p className="text-[12px] text-danger">{problem}</p>}
      <div>
        <label htmlFor="ver-summary" className="block text-[12px] font-semibold text-ink-2 mb-1">
          What changed?
        </label>
        <textarea
          id="ver-summary"
          rows={2}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="e.g. Updated rate card with revised GST TDS rates"
          className="w-full rounded-xl bg-white border border-line px-3 py-2 text-sm text-ink placeholder:text-ink-3 focus:outline-none focus:border-gold focus:ring-2 focus:ring-gold/20 resize-none"
        />
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11.5px] text-ink-3">Becomes version {(file.version || 1) + 1}</span>
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className="btn-secondary h-9 px-3.5 rounded-xl text-sm">
            Cancel
          </button>
          <button
            type="submit"
            disabled={!picked || !summary.trim() || busy}
            className="btn-primary h-9 px-3.5 rounded-xl text-sm inline-flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            Upload
          </button>
        </div>
      </div>
    </form>
  );
}
