'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { SPRING_SHEET } from '@/lib/motion/springs';
import { cn } from '@/lib/utils';

interface LoopStep {
  id: string;
  number: string;
  title: string;
  description: string;
  image: string;
  alt: string;
  caption: string;
}

const LOOP_STEPS: LoopStep[] = [
  {
    id: 'review',
    number: '01',
    title: 'Review your year',
    description: 'Compare last year with the year ahead using an 8-area Classic or 10-area Spark Wheel of Life.',
    image: '/images/landing/annual-review.png',
    alt: '2027 Plan screen comparing 2026 and 2027 ratings on a 10-area Spark Wheel of Life.',
    caption: 'Overlay your 2027 targets directly on 2026 so your focus starts from real life, not wishes.',
  },
  {
    id: 'experiment',
    number: '02',
    title: 'Start a tiny experiment',
    description: 'Pick up to three small promises for 2–8 weeks, a 12-week quarter, or a 100-day quest.',
    image: '/videos/demo-poster.png',
    alt: 'Today screen showing three kept promises, a segmented ring at 3/3, and 28-day squares.',
    caption: 'One tap marks a promise kept. The card fills with its color and your streak moves forward.',
  },
  {
    id: 'data',
    number: '03',
    title: 'Gather honest data',
    description: 'Two minutes a day: kept or not kept, energy batteries, one line of proof, and what got in the way.',
    image: '/images/landing/data-closeup.png',
    alt: 'Close-up of the weekly grid showing kept days, energy batteries, written proof, and a late-night blocker.',
    caption: 'A miss is logged the same way as a win. Patterns show up in the record instead of your head.',
  },
  {
    id: 'reassess',
    number: '04',
    title: 'Reassess with evidence',
    description: 'Look at the week on Sunday. When an experiment ends, choose persist, pause, or pivot.',
    image: '/images/landing/settings-themes.png',
    alt: 'Settings screen in Dark Dusk mode showing wheel presets, quest lengths, days off, and data export.',
    caption: 'Tune the wheel, quest length, day-start hour, and themes—or export everything anytime.',
  },
];

/** Interactive 4-step walkthrough explaining what Identity Shifter is for. */
export function IdentityLoop() {
  const [activeId, setActiveId] = useState<string>(LOOP_STEPS[0].id);
  const active = LOOP_STEPS.find((s) => s.id === activeId) ?? LOOP_STEPS[0];

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start">
      <div role="tablist" aria-label="How Identity Shifter works" className="divide-y divide-border border-y border-border">
        {LOOP_STEPS.map((step) => {
          const isActive = step.id === activeId;
          return (
            <button
              key={step.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={`loop-panel-${step.id}`}
              onClick={() => setActiveId(step.id)}
              className={cn(
                'diri-focus flex w-full items-start gap-4 px-2 py-4 text-left transition-colors duration-140 ease-diri sm:px-3',
                isActive ? 'bg-fill-active/70' : 'hover:bg-fill-hover'
              )}
            >
              <span
                className={cn(
                  'mt-0.5 font-mono text-[12px] tabular-nums transition-colors',
                  isActive ? 'font-medium text-link' : 'text-ink-muted'
                )}
              >
                {step.number}
              </span>
              <span className="min-w-0 space-y-1">
                <span className={cn('diri-subtitle block font-medium', isActive ? 'text-ink' : 'text-ink-secondary')}>
                  {step.title}
                </span>
                <span className={cn('diri-body block text-pretty text-ink-secondary', !isActive && 'max-lg:sr-only')}>
                  {step.description}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* On a phone it stands above the steps, where a tap on one is seen to change it */}
      <figure className="space-y-3 max-lg:order-first">
        <div className="diri-shadow-2 relative overflow-hidden rounded-[22px] border border-border-strong bg-surface-0">
          <AnimatePresence mode="wait" initial={false}>
            <motion.img
              key={active.id}
              id={`loop-panel-${active.id}`}
              role="tabpanel"
              src={active.image}
              alt={active.alt}
              initial={{ opacity: 0, scale: 1.015 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={SPRING_SHEET}
              className="block aspect-[3/4] w-full object-cover object-[71%_50%] sm:aspect-video sm:object-center"
            />
          </AnimatePresence>
        </div>
        <figcaption className="diri-caption px-1 text-ink-muted">{active.caption}</figcaption>
      </figure>
    </div>
  );
}

