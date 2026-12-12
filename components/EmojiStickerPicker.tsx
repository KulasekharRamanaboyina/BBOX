'use client';

import React, { useState } from 'react';
import { Search, Smile, Sticker, X } from 'lucide-react';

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
];

export interface BBoxSticker {
  id: string;
  label: string;
  category: 'Status' | 'Team' | 'Action';
  emoji: string;
  accent: string;
}

export const BBOX_STICKERS: BBoxSticker[] = [
  { id: 'approved', label: 'Approved', category: 'Status', emoji: '✅', accent: '#006A61' },
  { id: 'on-it', label: 'On It', category: 'Action', emoji: '⚡', accent: '#022448' },
  { id: 'reviewed', label: 'Reviewed', category: 'Status', emoji: '👀', accent: '#43474E' },
  { id: 'shipped', label: 'Shipped', category: 'Action', emoji: '🚀', accent: '#022448' },
  { id: 'thank-you', label: 'Thank You', category: 'Team', emoji: '🙏', accent: '#006A61' },
  { id: 'urgent', label: 'Urgent', category: 'Status', emoji: '🔴', accent: '#BA1A1A' },
  { id: 'meeting', label: 'Sync Soon', category: 'Team', emoji: '📅', accent: '#9A651B' },
  { id: 'celebrate', label: 'Well Done', category: 'Team', emoji: '🎉', accent: '#022448' },
];

interface EmojiStickerPickerProps {
  mode?: 'emoji' | 'sticker' | 'both';
  onSelectEmoji?: (emoji: string) => void;
  onSelectSticker?: (sticker: BBoxSticker) => void;
  onClose: () => void;
}

export function EmojiStickerPicker({
  mode = 'both',
  onSelectEmoji,
  onSelectSticker,
  onClose,
}: EmojiStickerPickerProps) {
  const [tab, setTab] = useState<'emoji' | 'sticker'>(mode === 'sticker' ? 'sticker' : 'emoji');
  const [query, setQuery] = useState('');

  const filteredEmojis = EMOJI_LIST.filter(
    (item) => !query || item.keywords.includes(query.toLowerCase()) || item.emoji.includes(query)
  );

  const filteredStickers = BBOX_STICKERS.filter(
    (s) =>
      !query ||
      s.label.toLowerCase().includes(query.toLowerCase()) ||
      s.category.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div
      className="w-72 bg-[#FFFFFF] border border-[#C4C6CF] rounded-[8px] shadow-md p-2.5 space-y-2 z-50"
      role="dialog"
      aria-label="Emoji and sticker picker"
    >
      <div className="flex items-center justify-between border-b border-[#C4C6CF] pb-1.5">
        <div className="flex items-center gap-1">
          {mode !== 'sticker' && (
            <button
              type="button"
              onClick={() => setTab('emoji')}
              className={`px-2 py-1 rounded-[7px] text-xs font-medium flex items-center gap-1 ${
                tab === 'emoji'
                  ? 'bg-[#E5EEFF] text-[#022448]'
                  : 'text-[#43474E] hover:bg-[#EFF4FF]'
              }`}
            >
              <Smile className="w-3.5 h-3.5" /> Emojis
            </button>
          )}
          {mode !== 'emoji' && (
            <button
              type="button"
              onClick={() => setTab('sticker')}
              className={`px-2 py-1 rounded-[7px] text-xs font-medium flex items-center gap-1 ${
                tab === 'sticker'
                  ? 'bg-[#E5EEFF] text-[#022448]'
                  : 'text-[#43474E] hover:bg-[#EFF4FF]'
              }`}
            >
              <Sticker className="w-3.5 h-3.5" /> Stickers
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close picker"
          className="p-1 text-[#74777F] hover:text-[#0B1C30] rounded"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="relative">
        <Search className="w-3.5 h-3.5 text-[#74777F] absolute left-2.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={tab === 'emoji' ? 'Search emoji...' : 'Search stickers...'}
          className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-[#EFF4FF] border border-[#C4C6CF] rounded-[7px] text-[#0B1C30] placeholder-[#74777F] focus:outline-none focus:border-[#022448]"
        />
      </div>

      {tab === 'emoji' ? (
        <div className="grid grid-cols-5 gap-1 max-h-44 overflow-y-auto pt-1">
          {filteredEmojis.map((item) => (
            <button
              key={item.emoji}
              type="button"
              onClick={() => {
                onSelectEmoji?.(item.emoji);
                onClose();
              }}
              className="h-9 flex items-center justify-center text-lg rounded-[7px] hover:bg-[#E5EEFF] transition"
            >
              {item.emoji}
            </button>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pt-1">
          {filteredStickers.map((sticker) => (
            <button
              key={sticker.id}
              type="button"
              onClick={() => {
                onSelectSticker?.(sticker);
                onClose();
              }}
              className="flex items-center gap-2 p-2 rounded-[7px] bg-[#EFF4FF] hover:bg-[#E5EEFF] border border-[#C4C6CF] text-left transition"
            >
              <span className="text-lg">{sticker.emoji}</span>
              <span className="text-xs font-medium text-[#0B1C30]">{sticker.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
