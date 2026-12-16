'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CatArt, moods } from './CatArt';
import { createPortal } from 'react-dom';
import { Clock, Search, Smile, Sticker, X } from 'lucide-react';

export const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

const EMOJI_LIST: { emoji: string; keywords: string }[] = [
  { emoji: '👍', keywords: 'thumbs up approve ok yes' },
  { emoji: '❤️', keywords: 'heart love appreciate' },
  { emoji: '😂', keywords: 'laugh haha funny' },
  { emoji: '😮', keywords: 'wow surprised' },
  { emoji: '😢', keywords: 'sad sorry' },
  { emoji: '🙏', keywords: 'thanks please namaste' },
  { emoji: '✅', keywords: 'check done approved' },
  { emoji: '🚀', keywords: 'launch ship rocket' },
  { emoji: '🔥', keywords: 'fire great' },
  { emoji: '👏', keywords: 'clap bravo' },
  { emoji: '📌', keywords: 'pin important' },
  { emoji: '📄', keywords: 'document file' },
  { emoji: '🎯', keywords: 'target goal' },
  { emoji: '⏳', keywords: 'wait pending' },
  { emoji: '💡', keywords: 'idea insight' },
  { emoji: '⚠️', keywords: 'warning alert' },
  { emoji: '🎉', keywords: 'celebrate party' },
  { emoji: '🤝', keywords: 'handshake agree' },
  { emoji: '👀', keywords: 'eyes reviewing' },
  { emoji: '💬', keywords: 'comment discuss' },
  { emoji: '😀', keywords: 'smile' },
  { emoji: '😄', keywords: 'happy' },
  { emoji: '😊', keywords: 'blush' },
  { emoji: '😍', keywords: 'love' },
  { emoji: '🥰', keywords: 'hearts' },
  { emoji: '😎', keywords: 'cool' },
  { emoji: '🤩', keywords: 'star' },
  { emoji: '🥳', keywords: 'party' },
  { emoji: '😅', keywords: 'sweat' },
  { emoji: '🤣', keywords: 'laugh' },
  { emoji: '😉', keywords: 'wink' },
  { emoji: '🤔', keywords: 'think' },
  { emoji: '😬', keywords: 'grimace' },
  { emoji: '🙃', keywords: 'upside down' },
  { emoji: '😴', keywords: 'sleep' },
  { emoji: '😭', keywords: 'cry' },
  { emoji: '😓', keywords: 'sorry' },
  { emoji: '😡', keywords: 'angry' },
  { emoji: '🤯', keywords: 'mind blown' },
  { emoji: '🥹', keywords: 'tears' },
  { emoji: '🙌', keywords: 'yay' },
  { emoji: '👌', keywords: 'okay' },
  { emoji: '🤞', keywords: 'luck' },
  { emoji: '💪', keywords: 'strong' },
  { emoji: '👋', keywords: 'hello' },
  { emoji: '💛', keywords: 'yellow heart' },
  { emoji: '💙', keywords: 'blue heart' },
  { emoji: '💜', keywords: 'purple heart' },
  { emoji: '💯', keywords: 'hundred' },
  { emoji: '✨', keywords: 'sparkles' },
  { emoji: '🌟', keywords: 'star' },
  { emoji: '🏆', keywords: 'winner' },
  { emoji: '📣', keywords: 'announce' },
  { emoji: '📈', keywords: 'growth' },
  { emoji: '☕', keywords: 'coffee' },
];

export interface BBoxSticker {
  id: string;
  label: string;
  category: 'Status' | 'Team' | 'Action' | 'Cats';
  emoji: string;
  accent: string;
}

export const BBOX_STICKERS: BBoxSticker[] = [
  ...moods.map(item => ({ ...item, category: 'Cats' as const })),
  { id: 'approved', label: 'Approved', category: 'Status', emoji: '✅', accent: '#006A61' },
  { id: 'on-it', label: 'On It', category: 'Action', emoji: '⚡', accent: '#022448' },
  { id: 'reviewed', label: 'Reviewed', category: 'Status', emoji: '👀', accent: '#43474E' },
  { id: 'shipped', label: 'Shipped', category: 'Action', emoji: '🚀', accent: '#50409A' },
  { id: 'thank-you', label: 'Thank You', category: 'Team', emoji: '🙏', accent: '#006A61' },
  { id: 'urgent', label: 'Urgent', category: 'Status', emoji: '🔴', accent: '#BA1A1A' },
  { id: 'meeting', label: 'Sync Soon', category: 'Team', emoji: '📅', accent: '#9A651B' },
  { id: 'celebrate', label: 'Well Done', category: 'Team', emoji: '🎉', accent: '#A82B61' },
  { id: 'great-idea', label: 'Great Idea', category: 'Team', emoji: '💡', accent: '#915400' },
  { id: 'lets-go', label: 'Let’s Go', category: 'Action', emoji: '💪', accent: '#2551A3' },
  { id: 'amazing', label: 'Amazing', category: 'Team', emoji: '🤩', accent: '#A42D62' },
  { id: 'noted', label: 'Noted', category: 'Status', emoji: '📝', accent: '#00706D' },
];

export function StickerArt({ sticker }: { sticker: BBoxSticker }) {
  return (
    <span role="img" aria-label={sticker.label} className="relative inline-flex flex-col items-center justify-end w-[8em] h-[7.6em] select-none drop-shadow-[0_2px_2px_rgba(7,26,51,0.16)]">
      {sticker.category === 'Cats' ? <CatArt mood={sticker.id} /> : (
        <span className="absolute top-0 grid place-items-center w-[6.7em] h-[6.7em] rounded-full bg-white p-[0.3em]">
          <span className="relative grid place-items-center w-full h-full rounded-full bg-gradient-to-br from-white/50 to-transparent" style={{ backgroundColor: sticker.accent + '40' }}>
            <span className="absolute left-[9%] top-[15%] text-[1.2em]" style={{ color: sticker.accent }}>✦</span>
            <span className="absolute right-[7%] top-[34%] text-[0.85em]" style={{ color: sticker.accent }}>✦</span>
            <span className="text-[3.5em] leading-none -translate-y-[5%] -rotate-6">{sticker.emoji}</span>
          </span>
        </span>
      )}
      <span className="relative -rotate-6 whitespace-nowrap rounded-[0.7em] border-[0.24em] border-white px-[0.65em] py-[0.35em] font-extrabold text-white leading-tight tracking-tight" style={{ backgroundColor: sticker.accent }}>
        {sticker.label}
      </span>
    </span>
  );
}

export function stickerText(sticker: BBoxSticker) {
  return `${sticker.emoji} [Sticker: ${sticker.label}]`;
}

const stickerByText = new Map(BBOX_STICKERS.map(sticker => [stickerText(sticker), sticker]));
const emojiOnly = /^(?:(?:\p{Regional_Indicator}{2}|[0-9#*]\uFE0F?\u20E3|\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?(?:\u200D\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?)*)\s*){1,3}$/u;

export function messageArt(text: string) {
  const sticker = stickerByText.get(text);
  if (sticker) return <span className="block text-[15px] p-1"><StickerArt sticker={sticker} /></span>;
  if (text.length <= 96 && emojiOnly.test(text.trim())) {
    return <span className="block text-[36px] leading-tight py-1 break-words">{text}</span>;
  }
  return null;
}

interface EmojiStickerPickerProps {
  mode?: 'emoji' | 'sticker' | 'both';
  anchor: HTMLElement;
  userId: string;
  onSelectEmoji?: (emoji: string) => void;
  onSelectSticker?: (sticker: BBoxSticker) => void;
  onClose: () => void;
}

export function EmojiStickerPicker({
  mode = 'both', anchor, userId, onSelectEmoji, onSelectSticker, onClose,
}: EmojiStickerPickerProps) {
  const [tab, setTab] = useState<'emoji' | 'sticker'>(mode === 'sticker' ? 'sticker' : 'emoji');
  const [query, setQuery] = useState('');
  const panel = useRef<HTMLDivElement>(null);
  const [limit, setLimit] = useState(72);
  const [category, setCategory] = useState('All');
  const [catalog, setCatalog] = useState<{ name: string; emojis: { emoji: string; name: string }[] }[]>([]);
  const [recent, setRecent] = useState<{emoji: string[]; sticker: string[]}>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('bbox_picker_' + userId) || '{}');
      if (Array.isArray(saved.emoji) && Array.isArray(saved.sticker)) return saved;
    } catch {}
    return { emoji: [], sticker: [] };
  });
  function remember(value: string) {
    const updated = { ...recent, [tab]: [value, ...recent[tab].filter(item => item !== value)].slice(0, 18) };
    setRecent(updated);
    try { localStorage.setItem('bbox_picker_' + userId, JSON.stringify(updated)); } catch {}
  }
  useEffect(() => {
    import('unicode-emoji-json/data-by-group.json').then(data => setCatalog(data.default)).catch(() => {
      // The built-in work set remains available offline.
    });
  }, []);
  const search = query.trim().toLowerCase();
  const emojiIndex = React.useMemo(() => {
    const index = new Map(EMOJI_LIST.map(({ emoji, keywords }) => [emoji, keywords]));
    for (const group of catalog) {
      for (const item of group.emojis) {
        index.set(item.emoji, (item.name + ' ' + (index.get(item.emoji) || '')).trim());
      }
    }
    return index;
  }, [catalog]);
  const group = catalog.find(item => item.name === category);
  const emojiKeys = search ? Array.from(emojiIndex.keys()) :
    category === 'Recent' ? recent.emoji :
    group ? group.emojis.map(item => item.emoji) : Array.from(emojiIndex.keys());
  const emojis = emojiKeys.filter(emoji => {
    const keywords = emojiIndex.get(emoji);
    return keywords && (!search || emoji.includes(search) || keywords.toLowerCase().includes(search));
  });
  const available = category === 'Recent' && !search
    ? recent.sticker.flatMap(id => BBOX_STICKERS.filter(item => item.id === id))
    : BBOX_STICKERS;
  const stickers = available.filter(s => search
    ? `${s.label} ${s.category} ${s.emoji}`.toLowerCase().includes(search)
    : category === 'All' || category === 'Recent' || s.category === category);
  const categories = ['All', ...(recent[tab].length ? ['Recent'] : []),
    ...(tab === 'emoji' ? catalog.map(item => item.name) : ['Cats', 'Status', 'Team', 'Action'])];
  useLayoutEffect(() => {
    const el = panel.current!;
    function position() {
      const rect = anchor.getBoundingClientRect();
      const above = rect.top - 24;
      const below = window.innerHeight - rect.bottom - 16;
      const up = above >= 462 || above > below;
      const height = Math.max(180, up ? above : below);
      el.style.maxHeight = `min(${height}px, calc(100dvh - 16px))`;
      el.style.left = Math.max(8, Math.min(rect.right - el.offsetWidth, window.innerWidth - el.offsetWidth - 8)) + 'px';
      const top = up ? rect.top - el.offsetHeight - 16 : rect.bottom + 8;
      el.style.top = Math.max(8, Math.min(top, window.innerHeight - el.offsetHeight - 8)) + 'px';
    }
    position();
    const observer = new ResizeObserver(position);
    observer.observe(el);
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
    };
  }, [anchor]);

  useEffect(() => {
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!panel.current?.contains(target) && !anchor.contains(target)) onClose();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        anchor.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [anchor, onClose]);

  return createPortal(
    <div ref={panel} role="dialog" aria-label="Emoji and sticker picker"
      className="fixed z-[80] flex flex-col w-[min(348px,calc(100vw-16px))] h-[462px] rounded-2xl bg-white border border-line shadow-lift p-3 gap-2 text-navy overflow-y-auto">
      <div className="flex items-center justify-between gap-2">
        <div className="flex rounded-xl p-1 bg-canvas gap-1">
          {(['emoji', 'sticker'] as const).map(key => {
            if (mode !== 'both' && mode !== key) return null;
            const Icon = key === 'emoji' ? Smile : Sticker;
            return (
              <button type="button" key={key} aria-pressed={tab === key}
                onClick={() => { setLimit(72); setTab(key); setQuery(''); setCategory('All'); }}
                className={`inline-flex items-center gap-1.5 px-3 h-8 rounded-lg text-[13px] font-semibold ${tab === key ? 'bg-[#F7AD3F] text-midnight shadow-sm' : 'hover:bg-white'}`}>
                <Icon className="w-4 h-4" /> {key === 'emoji' ? 'Emojis' : 'Stickers'}
              </button>
            );
          })}
        </div>
        <button type="button" aria-label="Close picker" onClick={onClose} className="rounded-full p-2 hover:bg-canvas"><X className="w-4 h-4" /></button>
      </div>
      <label className="flex items-center gap-2 rounded-xl border border-line px-3 bg-canvas focus-within:border-gold">
        <Search className="w-4 h-4 text-ink-3" />
        <input type="search" aria-label={tab === 'emoji' ? 'Search emojis' : 'Search stickers'}
          placeholder={tab === 'emoji' ? 'Search emojis' : 'Search stickers'}
          value={query} onChange={event => { setLimit(72); setQuery(event.target.value); }}
          className="min-w-0 flex-1 h-9 bg-transparent text-base md:text-[13px] outline-none" />
      </label>
      {!search && (
        <div className="flex shrink-0 gap-0.5 pb-1" aria-label="Categories">
          {categories.map(name => {
            const symbol = catalog.find(item => item.name === name)?.emojis[0].emoji;
            return (
              <button type="button" key={name} aria-pressed={category === name} title={name} aria-label={name}
                onClick={() => { setLimit(72); setCategory(name); }}
                className={`flex h-8 flex-1 min-w-0 items-center justify-center rounded-lg font-semibold ${symbol ? 'text-base' : 'text-[11px]'} ${category === name ? 'bg-navy text-white' : 'bg-canvas hover:bg-gold-50'}`}>
                {name === 'Recent' ? <Clock className="w-4 h-4" /> : symbol || name}
              </button>
            );
          })}
        </div>
      )}
      <div key={tab + category + search}
        onScroll={event => {
          const el = event.currentTarget;
          if (tab === 'emoji' && limit < emojis.length && el.scrollHeight - el.scrollTop - el.clientHeight < 160) {
            setLimit(limit + 72);
          }
        }}
        className="min-h-[100px] flex-1 overflow-y-auto overscroll-contain">
        {tab === 'emoji' ? (
          <div className="grid grid-cols-6 gap-0.5">
            {emojis.slice(0, limit).map(emoji => (
              <button key={emoji} type="button" title={emojiIndex.get(emoji)} aria-label={emoji + ' ' + emojiIndex.get(emoji)}
                onClick={() => { remember(emoji); onSelectEmoji?.(emoji); onClose(); }}
                className="h-11 min-w-0 rounded-xl text-[26px] leading-none hover:bg-gold-50 motion-safe:hover:scale-110 transition">
                {emoji}
              </button>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1">
            {stickers.map(sticker => (
              <button type="button" key={sticker.id} aria-label={`Send ${sticker.label} sticker`} title={`Send ${sticker.label}`}
                onClick={() => { remember(sticker.id); onSelectSticker?.(sticker); onClose(); }}
                className="rounded-xl py-2 text-[clamp(9px,3vw,11px)] hover:bg-gold-50 motion-safe:hover:scale-105 transition">
                <StickerArt sticker={sticker} />
              </button>
            ))}
          </div>
        )}
        {!(tab === 'emoji' ? emojis : stickers).length && (
          <p className="text-center py-6 text-sm text-ink-3">No matches. Try another word.</p>
        )}
      </div>
    </div>,
    document.body
  );
}
