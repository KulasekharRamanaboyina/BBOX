import React from 'react';

export const moods = [
  { id: 'happy', label: 'Yay!', emoji: '😸', accent: '#BC5217' },
  { id: 'love', label: 'Love It', emoji: '😻', accent: '#AE265D' },
  { id: 'sleep', label: 'BRB', emoji: '😴', accent: '#594897' },
  { id: 'cool', label: 'Nailed It', emoji: '😎', accent: '#10527B' },
  { id: 'surprise', label: 'Whoa!', emoji: '🙀', accent: '#8E4699' },
  { id: 'wink', label: 'Got It', emoji: '😉', accent: '#08766D' },
  { id: 'cry', label: 'Oops!', emoji: '😿', accent: '#315DAC' },
  { id: 'party', label: 'Cheers!', emoji: '🥳', accent: '#9C3564' },
  { id: 'think', label: 'Hmm…', emoji: '🤔', accent: '#595789' },
];

const heart = 'M0 7C-18 -4 -6 -12 0 -5C6 -12 18 -4 0 7Z';

export function CatArt({ mood }: { mood: string }) {
  const sleepy = mood === 'sleep';
  const surprised = mood === 'surprise';
  const crying = mood === 'cry';
  const thinking = mood === 'think';
  const happy = mood === 'happy' || mood === 'party';
  return (
    <svg viewBox="0 0 120 100" aria-hidden="true" className="absolute top-0 w-full overflow-visible"
      fill="none" stroke="#412539" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <g transform={thinking || sleepy ? 'rotate(9 60 50)' : 'rotate(-5 60 50)'}>
        <path fill="#FFBF54" stroke="white" strokeWidth="10" d="M20 45Q16 -3 41 24Q60 18 79 24Q104 -3 100 45C124 105 -4 105 20 45Z" />
        <path fill="#FFBF54" d="M20 45Q16 -3 41 24Q60 18 79 24Q104 -3 100 45C124 105 -4 105 20 45Z" />
        <path fill="#F38375" stroke="none" d="M25 36L25 22L35 29ZM95 36L95 22L85 29Z" />
        <path stroke="#D97728" strokeWidth="5" d="M51 27L53 32M60 26V34M69 27L67 32" />
        <ellipse cx="60" cy="69" rx="24" ry="16" fill="#FFF1D4" stroke="none" />
        {[-1, 1].map(side => (
          <g key={side} transform={`translate(60 0) scale(${side} 1)`}>
            <ellipse cx="26" cy="62" rx="8" ry="4" fill="#F58173" stroke="none" />
            <path d="M34 58L47 55M34 64L46 67" strokeWidth="2.2" />
            {mood === 'love' ? <path d={heart} transform="translate(17 51)" fill="#F23666" stroke="#B22956" strokeWidth="1.6" /> :
              happy || (mood === 'wink' && side === 1) ? <path d="M10 53Q17 41 24 53" strokeWidth="4" /> :
              sleepy || crying ? <path d="M10 50Q17 57 24 50" /> :
              <g>
                <ellipse cx={thinking ? 21 : 17} cy={thinking ? 45 : 51} rx={surprised ? 8 : 5} ry={surprised ? 10 : 7} fill="#412539" stroke="none" />
                <circle cx={thinking ? 20 : 16} cy={thinking ? 43 : 48} r="2.1" fill="white" stroke="none" />
              </g>}
            {crying && <path d="M17 55Q7 72 17 73Q27 72 17 55" fill="#7ED9FF" stroke="#387BB7" strokeWidth="1.6" />}
          </g>
        ))}
        {mood === 'cool' && <g fill="#152941">
          <path d="M27 43H93L90 55Q75 72 64 55L60 46L56 55Q45 72 30 55Z" />
          <path d="M39 48L35 53M78 48L74 53" stroke="white" />
        </g>}
        <path d="M57 59H63L60 62Z" fill="#412539" />
        {surprised || sleepy ? <ellipse cx="60" cy="71" rx="5" ry="6" fill="#743343" /> :
          happy ? <path d="M50 66H70Q60 89 50 66Z" fill="#F87580" /> :
          crying || thinking ? <path d="M54 70Q60 65 66 70" /> :
          <path d="M49 65Q54 72 60 64Q66 72 71 65" />}
        {mood === 'party' && <path d="M60 28L79 1L88 36Z" fill="#FF6680" stroke="white" />}
      </g>
      {sleepy || thinking || surprised ?
        <text x="89" y="22" stroke="white" strokeWidth="5" paintOrder="stroke" fill="#493775" fontSize="24" fontWeight="900">{sleepy ? 'Zz' : thinking ? '?' : '!'}</text> :
        <path d="M12 13L15 22L23 25L15 28L12 37L9 28L1 25L9 22Z" fill="#FFD453" stroke="white" />}
      {mood === 'love' && <path d={heart} transform="translate(99 9) rotate(18)" fill="#F23666" stroke="white" />}
    </svg>
  );
}
