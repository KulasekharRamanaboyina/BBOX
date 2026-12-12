'use client';

import React, { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, FileText, ImageOff, Loader2, File as FileIcon } from 'lucide-react';
import { Attachment } from '@/types';
import { resolveAttachmentUrl, downloadAttachment } from '@/lib/storage/client-uploads';
import { formatBytes } from '@/lib/storage/file-rules';

export function fileVisual(name: string) {
  const ext = name.split('.').pop()?.toLowerCase() || '';
  if (['xlsx', 'xls', 'csv'].includes(ext)) return { Icon: FileSpreadsheet, cls: 'bg-ok-50 text-ok', ext };
  if (ext === 'pdf') return { Icon: FileText, cls: 'bg-danger-50 text-danger', ext };
  if (['doc', 'docx', 'txt'].includes(ext)) return { Icon: FileText, cls: 'bg-navy-50 text-navy', ext };
  return { Icon: FileIcon, cls: 'bg-line text-ink-2', ext };
}

/** Inline image that resolves private storage paths to a signed URL. */
export function AttachmentImage({
  att,
  isSender,
  onOpen,
}: {
  att: Attachment;
  isSender?: boolean;
  onOpen: (url: string, name: string) => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let alive = true;
    setState('loading');
    resolveAttachmentUrl(att).then((u) => {
      if (!alive) return;
      if (u) {
        setUrl(u);
      } else {
        setState('error');
      }
    });
    return () => {
      alive = false;
    };
  }, [att.storage_path, att.bucket_name]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <figure className="max-w-full sm:max-w-sm">
      {state === 'error' ? (
        <div className="w-64 h-40 rounded-xl border border-dashed border-line-strong bg-white/70 flex flex-col items-center justify-center gap-1.5 text-ink-3">
          <ImageOff className="w-6 h-6" />
          <span className="text-xs">Image unavailable</span>
        </div>
      ) : (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (url) onOpen(url, att.file_name);
          }}
          className="relative block rounded-xl overflow-hidden border border-black/5 bg-canvas min-w-[160px] min-h-[120px]"
          aria-label={`Open image ${att.file_name}`}
        >
          {state === 'loading' && <span className="absolute inset-0 animate-pulse bg-gradient-to-br from-line to-canvas" />}
          {url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={url}
              alt={att.file_name}
              onLoad={() => setState('ready')}
              onError={() => setState('error')}
              className={`block max-w-full sm:max-w-sm max-h-80 object-cover hover:opacity-95 transition ${state === 'ready' ? 'opacity-100' : 'opacity-0'}`}
            />
          )}
        </button>
      )}
      <figcaption className={`text-[11px] mt-1 truncate ${isSender ? 'text-white/60' : 'text-ink-3'}`}>
        {att.file_name} · {formatBytes(att.file_size)}
      </figcaption>
    </figure>
  );
}

/** Document card with a working download button. */
export function AttachmentFile({ att }: { att: Attachment }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const { Icon, cls, ext } = fileVisual(att.file_name);

  return (
    <div className="flex items-center gap-3 p-2.5 pr-1.5 rounded-xl bg-white border border-line max-w-sm">
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${cls}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-ink truncate" title={att.file_name}>
          {att.file_name}
        </p>
        <p className={`text-[11px] ${failed ? 'text-danger' : 'text-ink-3'}`}>
          {failed ? "Couldn't download. Try again." : `${ext.toUpperCase()} · ${formatBytes(att.file_size)}`}
        </p>
      </div>
      <button
        onClick={async (e) => {
          e.stopPropagation();
          setBusy(true);
          setFailed(false);
          const ok = await downloadAttachment(att);
          setBusy(false);
          if (!ok) setFailed(true);
        }}
        disabled={busy}
        className="w-9 h-9 rounded-lg flex items-center justify-center text-ink-3 hover:bg-navy-50 hover:text-navy transition shrink-0 disabled:opacity-60"
        aria-label={`Download ${att.file_name}`}
        title="Download"
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
      </button>
    </div>
  );
}
