import React from 'react';
import { X, Download, ZoomIn } from 'lucide-react';

interface ImageLightboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl: string | null;
  imageTitle?: string;
}

export function ImageLightboxModal({ isOpen, onClose, imageUrl, imageTitle }: ImageLightboxModalProps) {
  if (!isOpen || !imageUrl) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="relative max-w-4xl max-h-[90vh] flex flex-col items-center"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="absolute top-3 right-3 flex items-center gap-2 z-10">
          <a
            href={imageUrl}
            download
            className="p-2 rounded-full bg-black/60 hover:bg-black text-slate-200 hover:text-white transition"
            title="Download full image"
          >
            <Download className="w-4 h-4" />
          </a>
          <button
            onClick={onClose}
            className="p-2 rounded-full bg-black/60 hover:bg-black text-slate-200 hover:text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt={imageTitle || 'Preview'}
          className="max-h-[80vh] w-auto rounded-lg border border-slate-800 shadow-2xl object-contain"
        />

        {imageTitle && (
          <p className="mt-3 text-xs text-slate-400 font-mono text-center">
            {imageTitle}
          </p>
        )}
      </div>
    </div>
  );
}
