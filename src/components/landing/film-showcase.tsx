'use client';

import { useEffect, useRef, useState } from 'react';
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
  { id: 'year', label: 'Year', sub: 'Review and plan', time: 0, display: '0:00' },
  { id: 'experiments', label: 'Experiments', sub: 'Run with a bet', time: 10, display: '0:10' },
  { id: 'today', label: 'Today', sub: 'Two-minute check-in', time: 17, display: '0:17' },
  { id: 'look-back', label: 'Look back', sub: 'Week, verdict, themes', time: 23, display: '0:23' },
];

interface FilmShowcaseProps {
  src: string;
  /** For a phone: the same film, cut upright. */
  tall: string;
  poster?: string;
}

/** Studio product film in a quiet frame: lazy-loaded muted loop with chapter jumps and tactile foley audio toggle. */
export function FilmShowcase({ src, tall, poster }: FilmShowcaseProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const userPausedRef = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [activeId, setActiveId] = useState<string>(CHAPTERS[0].id);

  useEffect(() => {
    const container = containerRef.current;
    const video = videoRef.current;
    if (!container || !video || typeof IntersectionObserver === 'undefined') return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        if (entry.isIntersecting) {
          if (!reducedMotion && !userPausedRef.current) {
            video.play().catch(() => {});
          }
        } else {
          video.pause();
        }
      },
      { rootMargin: '200px 0px', threshold: 0.25 }
    );

    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      userPausedRef.current = false;
      v.play().catch(() => {});
    } else {
      userPausedRef.current = true;
      v.pause();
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
    userPausedRef.current = false;
    v.currentTime = chapter.time;
    setActiveId(chapter.id);
    if (v.paused) {
      v.play().catch(() => {});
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
      <div ref={containerRef} className="diri-shadow-2 group relative overflow-hidden rounded-[22px] border border-border-strong bg-surface-0">
        <video
          ref={videoRef}
          poster={poster}
          loop
          muted={muted}
          playsInline
          preload="none"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onTimeUpdate={handleTimeUpdate}
          className="block aspect-[3/4] w-full object-cover object-[60%_50%] md:aspect-video md:object-center"
        >
          {/* The wide film's words are too small to read on a phone, which gets the phone in it alone */}
          <source src={tall} media="(max-width: 767px)" type="video/mp4" />
          <source src={src} type="video/mp4" />
        </video>
        {/* No words here: the film draws its own captions in this corner. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-end p-4 max-sm:p-2">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              aria-label={muted ? 'Unmute video' : 'Mute video'}
              onClick={toggleMute}
              className="diri-focus flex size-9 max-md:size-11 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md transition-colors hover:bg-black/75"
            >
              {muted ? <VolumeX className="size-4" aria-hidden /> : <Volume2 className="size-4" aria-hidden />}
            </button>
            <button
              type="button"
              aria-label={playing ? 'Pause video' : 'Play video'}
              onClick={togglePlay}
              className="diri-focus flex size-9 max-md:size-11 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md transition-colors hover:bg-black/75"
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
        className="grid grid-cols-4 gap-1.5 sm:gap-2"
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
                'diri-focus flex min-h-11 min-w-0 flex-col items-center justify-center rounded-xl border px-1 py-2 text-center sm:items-start sm:px-3.5 sm:py-2.5 sm:text-left transition-colors duration-140 ease-diri',
                active
                  ? 'border-border-strong bg-fill-active text-ink'
                  : 'border-border bg-surface-1 text-ink-secondary hover:bg-fill-hover hover:text-ink'
              )}
            >
              <span className="flex items-baseline justify-between gap-2 sm:w-full">
                <span className="diri-caption font-medium text-ink sm:diri-body">{chapter.label}</span>
                <span className="font-mono text-[11px] tabular-nums text-ink-muted max-sm:hidden">{chapter.display}</span>
              </span>
              <span className="diri-caption mt-0.5 text-ink-muted max-sm:hidden">{chapter.sub}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
