import React from 'react';
import { Lock } from 'lucide-react';
import { Group } from '@/types';

// Muted, warm palette (no electric blue/purple). `bg` is used on the dark sidebar.
export const GROUP_TONES = [
  { fg: '#E5A93C', bg: 'rgba(229,169,60,0.22)', solid: '#C98A1E' }, // gold
  { fg: '#4FB8A6', bg: 'rgba(79,184,166,0.22)', solid: '#2E8C7C' }, // teal
  { fg: '#E08A72', bg: 'rgba(224,138,114,0.22)', solid: '#C2644B' }, // coral
  { fg: '#9DBF8E', bg: 'rgba(157,191,142,0.22)', solid: '#6E9660' }, // sage
  { fg: '#94AEC9', bg: 'rgba(148,174,201,0.22)', solid: '#5F7E9E' }, // steel
  { fg: '#D69AA8', bg: 'rgba(214,154,168,0.22)', solid: '#B46A7C' }, // rose
  { fg: '#CDB18A', bg: 'rgba(205,177,138,0.22)', solid: '#A08359' }, // sand
];

export const toneFor = (index: number) => GROUP_TONES[Math.abs(index) % GROUP_TONES.length];

export function groupInitials(name: string) {
  const parts = name.replace(/^#/, '').split(/[-_\s]+/).filter(Boolean);
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : parts[0]?.slice(0, 2) || '?').toUpperCase();
}

const SIZES = {
  xs: { box: 'w-7 h-7 rounded-lg text-[10.5px]', lock: 'w-3.5 h-3.5 -bottom-1 -right-1', icon: 'w-2 h-2' },
  sm: { box: 'w-8 h-8 rounded-lg text-[11px]', lock: 'w-3.5 h-3.5 -bottom-1 -right-1', icon: 'w-2 h-2' },
  md: { box: 'w-10 h-10 rounded-xl text-[13px]', lock: 'w-4 h-4 -bottom-1 -right-1', icon: 'w-2.5 h-2.5' },
  lg: { box: 'w-14 h-14 rounded-2xl text-lg', lock: 'w-5 h-5 -bottom-1 -right-1', icon: 'w-3 h-3' },
  xl: { box: 'w-20 h-20 rounded-[22px] text-2xl', lock: 'w-6 h-6 -bottom-1 -right-1', icon: 'w-3.5 h-3.5' },
};

interface GroupAvatarProps {
  group: Pick<Group, 'name' | 'is_private' | 'avatar_url'>;
  toneIndex: number;
  size?: keyof typeof SIZES;
  /** 'dark' = translucent tile for the midnight sidebar, 'light' = solid tile for white surfaces */
  variant?: 'dark' | 'light';
  selected?: boolean;
  showLock?: boolean;
  className?: string;
}

export function GroupAvatar({
  group,
  toneIndex,
  size = 'sm',
  variant = 'light',
  selected = false,
  showLock = true,
  className = '',
}: GroupAvatarProps) {
  const tone = toneFor(toneIndex);
  const s = SIZES[size];
  const style: React.CSSProperties = group.avatar_url
    ? {}
    : variant === 'dark'
    ? selected
      ? { background: tone.fg, color: '#071A33', boxShadow: `0 4px 14px -4px ${tone.fg}` }
      : { background: tone.bg, color: tone.fg }
    : { background: `linear-gradient(180deg, ${tone.fg}, ${tone.solid})`, color: '#fff' };

  return (
    <span
      aria-hidden
      className={`relative ${s.box} flex items-center justify-center font-extrabold tracking-wide shrink-0 transition-all ${
        group.avatar_url && selected && variant === 'dark' ? 'ring-2 ring-gold' : ''
      } ${className}`}
      style={style}
    >
      {group.avatar_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={group.avatar_url} alt="" className="w-full h-full object-cover rounded-[inherit]" />
      ) : (
        groupInitials(group.name)
      )}
      {showLock && group.is_private && (
        <span
          className={`absolute ${s.lock} rounded-full flex items-center justify-center ${
            variant === 'dark' ? 'bg-midnight-950 ring-1 ring-white/10 text-white/60' : 'bg-white ring-1 ring-line text-ink-2 shadow-sm'
          }`}
        >
          <Lock className={s.icon} strokeWidth={2.5} />
        </span>
      )}
    </span>
  );
}
