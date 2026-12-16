import React, { useEffect, useRef, useState } from 'react';

const widthKey = 'bbox-ui:topics-width';
const minWidth = 240;
const minChatWidth = 380;

export function TopicsColumn({ visible, children }: { visible: boolean; children: React.ReactNode }) {
  const column = useRef<HTMLDivElement>(null);
  const drag = useRef<{ pointer: number; offset: number; original: number | null } | null>(null);
  const [preferred, setPreferred] = useState<number | null>(null);
  const [maxWidth, setMaxWidth] = useState(520);
  const [defaultWidth, setDefaultWidth] = useState(300);

  useEffect(() => {
    const parent = column.current!.parentElement!;
    const measure = () => {
      setMaxWidth(Math.max(minWidth, parent.clientWidth - minChatWidth));
      setDefaultWidth(window.innerWidth >= 1280 ? 320 : 300);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(parent);
    try {
      const saved = Number(localStorage.getItem(widthKey));
      if (Number.isFinite(saved) && saved >= minWidth) setPreferred(saved);
    } catch {}
    return () => observer.disconnect();
  }, []);

  const clamp = (value: number) => Math.round(Math.max(minWidth, Math.min(value, maxWidth)));
  const width = clamp(preferred ?? defaultWidth);
  function save(value: number | null) {
    setPreferred(value);
    try {
      if (value === null) localStorage.removeItem(widthKey);
      else localStorage.setItem(widthKey, String(value));
    } catch {}
  }

  return (
    <div
      ref={column}
      className={`${visible ? 'flex' : 'hidden'} relative w-full shrink-0 md:flex md:w-[var(--topics-width)] [container-type:inline-size]`}
      style={{ '--topics-width': `${width}px` } as React.CSSProperties}
    >
      {children}
      <div
        role="separator"
        aria-label="Topics column width"
        aria-orientation="vertical"
        aria-valuemin={minWidth}
        aria-valuemax={maxWidth}
        aria-valuenow={width}
        aria-valuetext={`${width} pixels`}
        tabIndex={0}
        title="Drag to resize topics. Double-click to reset."
        className="absolute inset-y-0 -right-1 z-20 hidden w-2.5 cursor-col-resize touch-none select-none items-stretch justify-center outline-none md:flex after:w-[3px] hover:after:bg-gold focus-visible:after:bg-gold active:after:bg-gold"
        onPointerDown={event => {
          if (event.button !== 0 || !event.isPrimary) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { pointer: event.pointerId, offset: event.clientX - width, original: preferred };
        }}
        onPointerMove={event => {
          if (drag.current?.pointer === event.pointerId) setPreferred(clamp(event.clientX - drag.current.offset));
        }}
        onPointerUp={event => {
          if (drag.current?.pointer !== event.pointerId) return;
          save(clamp(event.clientX - drag.current.offset));
          drag.current = null;
        }}
        onLostPointerCapture={event => {
          if (drag.current?.pointer !== event.pointerId) return;
          setPreferred(drag.current.original);
          drag.current = null;
        }}
        onDoubleClick={() => save(null)}
        onKeyDown={event => {
          if (event.key === 'ArrowLeft') save(clamp(width - 10));
          else if (event.key === 'ArrowRight') save(clamp(width + 10));
          else if (event.key === 'Home') save(minWidth);
          else if (event.key === 'End') save(maxWidth);
          else if (event.key === 'Enter') save(null);
          else return;
          event.preventDefault();
        }}
      />
    </div>
  );
}
