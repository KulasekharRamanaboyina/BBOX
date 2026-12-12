import React, { useRef, useState } from 'react';
import { Camera, Loader2, Trash2 } from 'lucide-react';
import { GroupAvatar } from '@/components/ui/GroupAvatar';
import { fileToSquareDataUrl } from '@/lib/storage/client-image';
import { ACCEPT_IMAGES } from '@/lib/storage/file-rules';

interface GroupPhotoInputProps {
  name: string;
  isPrivate: boolean;
  toneIndex: number;
  value?: string;
  onChange: (dataUrl: string | null) => void;
  editable?: boolean;
  size?: 'lg' | 'xl';
  onError?: (msg: string) => void;
}

/** Group picture with a camera button to upload / replace / remove it. */
export function GroupPhotoInput({ name, isPrivate, toneIndex, value, onChange, editable = true, size = 'xl', onError }: GroupPhotoInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      onChange(await fileToSquareDataUrl(file));
    } catch (e: any) {
      onError?.(e?.message || 'Could not use that image.');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="relative inline-block shrink-0">
      <GroupAvatar
        group={{ name: name || 'New group', is_private: isPrivate, avatar_url: value }}
        toneIndex={toneIndex}
        size={size}
        showLock={false}
        className="ring-4 ring-white shadow-lift"
      />
      {editable && (
        <>
          <input ref={inputRef} type="file" accept={ACCEPT_IMAGES} className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            aria-label={value ? 'Change group photo' : 'Add group photo'}
            title={value ? 'Change photo' : 'Add photo'}
            className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-full bg-midnight text-white ring-[3px] ring-white flex items-center justify-center shadow-soft hover:bg-midnight-800 transition"
          >
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
          </button>
          {value && (
            <button
              type="button"
              onClick={() => onChange(null)}
              aria-label="Remove group photo"
              title="Remove photo"
              className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-white text-ink-3 ring-1 ring-line flex items-center justify-center shadow-sm hover:text-danger transition"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}
        </>
      )}
    </div>
  );
}
