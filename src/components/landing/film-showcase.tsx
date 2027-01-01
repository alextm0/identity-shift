'use client';

import { useRef, useState } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Chapter {
  id: string;
  label: string;
  sub: string;
  time: number;
  display: string;
}

const CHAPTERS: Chapter[] = [
  { id: 'today', label: 'Today', sub: 'Two-minute check-in', time: 0, display: '0:00' },
  { id: 'experiments', label: 'Experiments', sub: 'Run with a bet', time: 14, display: '0:14' },
  { id: 'look-back', label: 'Look back', sub: 'Days, week & stats', time: 20.5, display: '0:20' },
  { id: 'year-themes', label: 'Year & themes', sub: 'Wheel, modes & ⌘K', time: 39, display: '0:39' },
];

interface FilmShowcaseProps {
  src: string;
  poster?: string;
}

/** Studio product film in a quiet frame: muted loop by default, with chapter jumps and tactile foley audio toggle. */
export function FilmShowcase({ src, poster }: FilmShowcaseProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(true);
  const [activeId, setActiveId] = useState<string>(CHAPTERS[0].id);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      void v.play();
      setPlaying(true);
    } else {
      v.pause();
      setPlaying(false);
    }
  };

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
  };

  const jumpTo = (chapter: Chapter) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = chapter.time;
    setActiveId(chapter.id);
    if (v.paused) {
      void v.play();
      setPlaying(true);
    }
  };

  const handleTimeUpdate = () => {
    const v = videoRef.current;
    if (!v) return;
    const t = v.currentTime;
    let current = CHAPTERS[0].id;
    for (const c of CHAPTERS) {
      if (t >= c.time) current = c.id;
    }
    if (current !== activeId) setActiveId(current);
  };

  return (
    <div className="space-y-3">
      <div className="diri-shadow-2 group relative overflow-hidden rounded-[22px] border border-border-strong bg-surface-0">
        <video
          ref={videoRef}
          src={src}
          poster={poster}
          autoPlay
          loop
          muted={muted}
          playsInline
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onTimeUpdate={handleTimeUpdate}
          className="block aspect-video w-full object-cover"
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/60 via-black/20 to-transparent p-4">
          <span className="diri-caption text-white/90">Two minutes a day, on desktop and phone.</span>
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              aria-label={muted ? 'Unmute video' : 'Mute video'}
              onClick={toggleMute}
              className="diri-focus flex size-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md transition-colors hover:bg-black/75"
            >
              {muted ? <VolumeX className="size-4" aria-hidden /> : <Volume2 className="size-4" aria-hidden />}
            </button>
            <button
              type="button"
              aria-label={playing ? 'Pause video' : 'Play video'}
              onClick={togglePlay}
              className="diri-focus flex size-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md transition-colors hover:bg-black/75"
            >
              {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
            </button>
          </div>
        </div>
      </div>

      {/* Clickable chapter jump bar */}
      <div
        role="group"
        aria-label="Film chapters"
        className="grid grid-cols-2 gap-2 sm:grid-cols-4"
      >
        {CHAPTERS.map((chapter) => {
          const active = activeId === chapter.id;
          return (
            <button
              key={chapter.id}
              type="button"
              aria-pressed={active}
              onClick={() => jumpTo(chapter)}
              className={cn(
                'diri-focus flex min-h-11 flex-col items-start justify-center rounded-xl border px-3.5 py-2.5 text-left transition-colors duration-140 ease-diri',
                active
                  ? 'border-border-strong bg-fill-active text-ink'
                  : 'border-border bg-surface-1 text-ink-secondary hover:bg-fill-hover hover:text-ink'
              )}
            >
              <span className="flex w-full items-baseline justify-between gap-2">
                <span className="diri-body font-medium text-ink">{chapter.label}</span>
                <span className="font-mono text-[11px] tabular-nums text-ink-muted">{chapter.display}</span>
              </span>
              <span className="diri-caption mt-0.5 text-ink-muted">{chapter.sub}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
