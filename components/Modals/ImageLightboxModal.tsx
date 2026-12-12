import React, { useEffect } from 'react';
import { X, Download } from 'lucide-react';

interface ImageLightboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl: string | null;
  imageTitle?: string;
}

export function ImageLightboxModal({ isOpen, onClose, imageUrl, imageTitle }: ImageLightboxModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen || !imageUrl) return null;

  const ctrl =
    'w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center backdrop-blur transition';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={imageTitle ? `Image: ${imageTitle}` : 'Image preview'}
      className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-[#04101F]/90 backdrop-blur-md p-4 animate-fade-in"
      onClick={onClose}
    >
      <div className="absolute top-4 right-4 flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
        <a href={imageUrl} download={imageTitle || true} target="_blank" rel="noopener" className={ctrl} title="Download" aria-label="Download image">
          <Download className="w-[18px] h-[18px]" />
        </a>
        <button onClick={onClose} className={ctrl} title="Close (Esc)" aria-label="Close preview">
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={imageUrl}
        alt={imageTitle || 'Preview'}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[82vh] max-w-full w-auto rounded-xl shadow-[0_30px_80px_-20px_rgba(0,0,0,0.7)] object-contain animate-slide-up"
      />

      {imageTitle && <p className="mt-4 text-sm text-white/70 text-center truncate max-w-[90vw]">{imageTitle}</p>}
    </div>
  );
}
