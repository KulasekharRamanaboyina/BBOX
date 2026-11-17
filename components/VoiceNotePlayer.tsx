import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, Volume2 } from 'lucide-react';

interface VoiceNotePlayerProps {
  durationSeconds?: number;
  waveformData?: number[];
  fileName?: string;
}

export function VoiceNotePlayer({
  durationSeconds = 48,
  waveformData = [15, 25, 45, 65, 80, 95, 75, 50, 30, 20, 35, 60, 85, 90, 70, 45, 30, 15],
  fileName,
}: VoiceNotePlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSeconds, setCurrentSeconds] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isPlaying) {
      timerRef.current = setInterval(() => {
        setCurrentSeconds((prev) => {
          if (prev >= durationSeconds) {
            setIsPlaying(false);
            return 0;
          }
          return prev + 1;
        });
      }, 1000 / playbackSpeed);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPlaying, durationSeconds, playbackSpeed]);

  const togglePlay = () => {
    setIsPlaying(!isPlaying);
  };

  const toggleSpeed = () => {
    if (playbackSpeed === 1) setPlaybackSpeed(1.5);
    else if (playbackSpeed === 1.5) setPlaybackSpeed(2);
    else setPlaybackSpeed(1);
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const progressPercent = (currentSeconds / durationSeconds) * 100;

  return (
    <div className="flex items-center gap-3 bg-[#070B14] border border-[#1E293B] rounded-xl px-3.5 py-2.5 max-w-sm select-none shadow-sm">
      {/* Play / Pause Button */}
      <button
        onClick={togglePlay}
        className="w-8 h-8 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 shadow-md shadow-amber-500/20 transition"
      >
        {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
      </button>

      {/* Waveform & Progress */}
      <div className="flex-1 space-y-1">
        <div className="flex items-center gap-0.5 h-6">
          {waveformData.map((height, idx) => {
            const barProgress = (idx / waveformData.length) * 100;
            const isFilled = barProgress <= progressPercent;
            return (
              <div
                key={idx}
                style={{ height: `${Math.max(20, height)}%` }}
                className={`w-1 rounded-full transition-colors duration-150 ${
                  isFilled ? 'bg-amber-500' : 'bg-slate-700'
                }`}
              />
            );
          })}
        </div>

        {/* Timers & Speed */}
        <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
          <span>{formatTime(currentSeconds)}</span>
          <div className="flex items-center gap-2">
            <span>{formatTime(durationSeconds)}</span>
            <button
              onClick={toggleSpeed}
              className="px-1.5 py-0.2 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-[9px] transition"
              title="Change playback speed"
            >
              {playbackSpeed}x
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
