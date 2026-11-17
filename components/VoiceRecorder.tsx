import React, { useState, useEffect, useRef } from 'react';
import { Mic, Square, Trash2, Send, Radio } from 'lucide-react';

interface VoiceRecorderProps {
  onSendVoiceNote: (durationSeconds: number, waveformData: number[]) => void;
  onCancel: () => void;
}

export function VoiceRecorder({ onSendVoiceNote, onCancel }: VoiceRecorderProps) {
  const [seconds, setSeconds] = useState(0);
  const [waveformData, setWaveformData] = useState<number[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    timerRef.current = setInterval(() => {
      setSeconds((prev) => {
        const next = prev + 1;
        // Generate pseudo-random realistic human speech audio amplitudes
        const randomAmp = Math.floor(Math.random() * 70) + 25;
        setWaveformData((wf) => [...wf.slice(-24), randomAmp]);
        return next;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const formatTimer = (s: number) => {
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const handleSend = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    const finalDuration = Math.max(2, seconds);
    const finalWaveform =
      waveformData.length > 0
        ? waveformData
        : [25, 45, 65, 85, 95, 75, 55, 35, 60, 80, 90, 70, 45, 25];
    onSendVoiceNote(finalDuration, finalWaveform);
  };

  return (
    <div className="flex items-center justify-between gap-3 bg-[#0C1220] border border-red-900/60 rounded-xl px-4 py-2.5 w-full select-none shadow-lg animate-in fade-in duration-150">
      {/* Live Recording Indicator */}
      <div className="flex items-center gap-2.5">
        <div className="relative flex items-center justify-center">
          <span className="w-3 h-3 rounded-full bg-rose-500 animate-ping absolute"></span>
          <span className="w-2.5 h-2.5 rounded-full bg-rose-600 relative"></span>
        </div>
        <span className="text-xs font-mono font-bold text-rose-400">
          REC {formatTimer(seconds)}
        </span>
      </div>

      {/* Live Animated Waveform */}
      <div className="flex-1 flex items-center justify-center gap-1 h-6 px-2 overflow-hidden">
        {waveformData.map((height, i) => (
          <div
            key={i}
            style={{ height: `${Math.max(15, height)}%` }}
            className="w-1 bg-gradient-to-t from-rose-500 to-rose-400 rounded-full transition-all duration-150"
          />
        ))}
      </div>

      {/* Controls: Discard / Send */}
      <div className="flex items-center gap-2">
        <button
          onClick={onCancel}
          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-rose-400 transition"
          title="Discard Voice Note"
        >
          <Trash2 className="w-4 h-4" />
        </button>

        <button
          onClick={handleSend}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold shadow-md shadow-amber-500/20 transition"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Send Audio</span>
        </button>
      </div>
    </div>
  );
}
