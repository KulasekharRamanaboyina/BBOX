import React from 'react';
import { usePresence } from '@/lib/presence/PresenceProvider';
import { AVAILABILITY } from '@/lib/ui/availability';

const PALETTE = [
  'bg-[#DCE7FA] text-[#022448]',
  'bg-[#FBEBCB] text-[#8A5A12]',
  'bg-[#DDF1EC] text-[#00544D]',
  'bg-[#F4E1F0] text-[#7A2E6B]',
  'bg-[#E6E3FA] text-[#3D3486]',
  'bg-[#FCE3DC] text-[#93361C]',
];

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const SIZES = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-9 h-9 text-[13px]',
  lg: 'w-11 h-11 text-sm',
  xl: 'w-20 h-20 text-2xl',
};

const DOT = {
  xs: 'w-2 h-2 ring-[1.5px] -bottom-px -right-px',
  sm: 'w-2.5 h-2.5 ring-2 -bottom-px -right-px',
  md: 'w-3 h-3 ring-2 -bottom-px -right-px',
  lg: 'w-3.5 h-3.5 ring-2 -bottom-px -right-px',
  xl: 'w-5 h-5 ring-[3px] bottom-0.5 right-0.5',
};

interface AvatarProps {
  name: string;
  src?: string | null;
  size?: keyof typeof SIZES;
  className?: string;
  /** Show this user's live status dot. */
  presenceId?: string;
  /** Ring colour around the dot, to match the surface behind it. */
  dotRing?: string;
}

export function Avatar({ presenceId, dotRing = 'ring-white', ...rest }: AvatarProps) {
  const presence = usePresence();
  if (!presenceId || !presence) return <AvatarImage {...rest} />;
  const status = presence.statusOf(presenceId);
  const meta = AVAILABILITY[status];
  const size = rest.size || 'sm';
  return (
    <span className="relative inline-flex shrink-0" title={`${rest.name} · ${meta.label}`}>
      <AvatarImage {...rest} />
      <span
        data-status={status}
        aria-label={meta.label}
        className={`absolute rounded-full ${DOT[size]} ${dotRing} ${meta.dot}`}
      />
    </span>
  );
}

function AvatarImage({ name, src, size = 'sm', className = '' }: Omit<AvatarProps, 'presenceId' | 'dotRing'>) {
  const base = `${SIZES[size]} rounded-full shrink-0 overflow-hidden flex items-center justify-center font-semibold select-none ${className}`;
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={name} className={`${base} object-cover bg-navy-50`} />
    );
  }
  return (
    <span className={`${base} ${PALETTE[hash(name || '?') % PALETTE.length]}`} aria-label={name}>
      {initials(name || '?')}
    </span>
  );
}
