'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Minus, X } from 'lucide-react';
import { EnergyBattery } from '@/components/days/energy-battery';
import { Segmented } from '@/components/ui/segmented';
import { WheelOfLife } from '@/components/ui/WheelOfLife';
import { cn } from '@/lib/utils';

type Tab = 'days' | 'week' | 'wheel' | 'verdict';
type WheelPreset = 'classic' | 'spark';
type VerdictChoice = 'persist' | 'pause' | 'pivot';

const DAYS = [
  {
    day: 'Monday',
    kept: true,
    energy: 4,
    proof: 'Chapter 3, 14 pages.',
    noticed: 'Easy when the phone stays in the kitchen.',
  },
  {
    day: 'Tuesday',
    kept: false,
    energy: 2,
    blocker: 'Late night',
    proof: 'None. Fell asleep on the sofa.',
    noticed: 'Late dinner, then one more episode.',
  },
];

const WEEK_ROWS = [
  { label: 'Read 10 pages', color: 'green', cells: [1, 1, 1, 0, 1, 1, 1] },
  { label: 'Walk outside', color: 'blue', cells: [1, 0, 1, 1, 0, 1, 1] },
  { label: 'Write 250 words', color: 'violet', cells: [1, 1, 0, 1, 1, 1, 0] },
] as const;

const CLASSIC_SAMPLE: Record<string, number> = {
  health: 7,
  career: 8,
  finances: 7,
  relationships: 8,
  fun: 6,
  growth: 8,
  environment: 7,
  spirituality: 6,
};

const SPARK_SAMPLE: Record<string, number> = {
  body: 7,
  mind: 8,
  soul: 6,
  romance: 8,
  family: 7,
  friends: 6,
  mission: 9,
  money: 7,
  growth: 8,
  joy: 6,
};

const VERDICT_DETAILS: Record<VerdictChoice, { label: string; summary: string; next: string }> = {
  persist: {
    label: 'Persist',
    summary: 'Keep this promise as it is for the next experiment.',
    next: '82% kept with low friction. Carries straight into the next 28 days.',
  },
  pause: {
    label: 'Pause',
    summary: 'Set it aside for now and free a slot for something else.',
    next: 'Your 23 kept days stay in the record. Resume whenever it fits again.',
  },
  pivot: {
    label: 'Pivot',
    summary: 'Adjust the cue, target, or timing before running it again.',
    next: 'Keep the identity, change the trigger: move reading to right after dinner.',
  },
};

export function InteractiveRhythm() {
  const [tab, setTab] = useState<Tab>('days');
  const [wheelPreset, setWheelPreset] = useState<WheelPreset>('spark');
  const [classicWheel, setClassicWheel] = useState<Record<string, number>>(CLASSIC_SAMPLE);
  const [sparkWheel, setSparkWheel] = useState<Record<string, number>>(SPARK_SAMPLE);
  const [verdict, setVerdict] = useState<VerdictChoice>('persist');

  const activeWheel = wheelPreset === 'classic' ? classicWheel : sparkWheel;
  const setActiveWheel = wheelPreset === 'classic' ? setClassicWheel : setSparkWheel;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label="Preview a screen"
          className="max-sm:w-full"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'days', label: 'Days' },
            { value: 'week', label: 'Week' },
            { value: 'wheel', label: 'Wheel' },
            { value: 'verdict', label: 'Verdict' },
          ]}
        />
      </div>

      <div className="diri-shadow-1 overflow-hidden rounded-2xl border border-border bg-surface-1">
        <AnimatePresence mode="wait" initial={false}>
          {tab === 'days' && (
            <motion.ul
              key="days"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="divide-y divide-border"
            >
              {DAYS.map((d) => (
                <li key={d.day} className="space-y-3 p-5 sm:px-6">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <h3 className="diri-subtitle text-ink">{d.day}</h3>
                      <EnergyBattery level={d.energy} className="h-5" />
                    </div>
                    {d.kept ? (
                      <p className="diri-caption flex items-center gap-1.5 font-medium text-status-active-ink">
                        <Check className="size-3.5" strokeWidth={2.5} aria-hidden />
                        Kept
                      </p>
                    ) : (
                      <p className="diri-caption flex items-center gap-2 text-ink-secondary">
                        {d.blocker && <span className="rounded-md bg-fill-active px-2 py-0.5 text-ink">{d.blocker}</span>}
                        Not kept
                      </p>
                    )}
                  </div>
                  <dl className="diri-body grid grid-cols-[4.5rem_1fr] gap-x-4 gap-y-1.5">
                    <dt className="text-ink-muted">Proof</dt>
                    <dd className="text-ink">{d.proof}</dd>
                    <dt className="text-ink-muted">Noticed</dt>
                    <dd className="text-ink-secondary">{d.noticed}</dd>
                  </dl>
                </li>
              ))}
            </motion.ul>
          )}

          {tab === 'week' && (
            <motion.div
              key="week"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="p-5 sm:p-6"
            >
              <div className="grid grid-cols-7 items-center gap-x-1.5 pb-3 text-center sm:grid-cols-[minmax(0,1fr)_repeat(7,1.75rem)]">
                <span className="diri-caption text-left text-ink-muted max-sm:hidden">Mon – Sun</span>
                {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
                  <span key={i} className="diri-micro text-ink-secondary">{d}</span>
                ))}
              </div>
              <ul className="divide-y divide-border border-t border-border">
                {WEEK_ROWS.map((row) => (
                  <li
                    key={row.label}
                    data-hue={row.color}
                    className="grid grid-cols-7 items-center gap-x-1.5 gap-y-2 py-3 sm:grid-cols-[minmax(0,1fr)_repeat(7,1.75rem)]"
                  >
                    <span className="diri-body truncate text-ink max-sm:col-span-7">{row.label}</span>
                    {row.cells.map((v, i) => (
                      <span key={i} className="flex justify-center">
                        {v ? (
                          <span className="flex size-6 items-center justify-center rounded-full bg-hue-fill text-white">
                            <Check className="size-3.5" strokeWidth={3} aria-hidden />
                          </span>
                        ) : i === 6 ? (
                          <span className="flex size-6 items-center justify-center text-ink-muted">
                            <Minus className="size-3" strokeWidth={2.5} aria-hidden />
                          </span>
                        ) : (
                          <span className="flex size-6 items-center justify-center rounded-full bg-fill-active text-ink-muted">
                            <X className="size-3" strokeWidth={2.5} aria-hidden />
                          </span>
                        )}
                      </span>
                    ))}
                  </li>
                ))}
              </ul>
              <p className="diri-caption mt-3 text-ink-muted">
                Every Sunday shows the whole week at a glance. One adjustment is enough.
              </p>
            </motion.div>
          )}

          {tab === 'wheel' && (
            <motion.div
              key="wheel"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="space-y-4 p-5 sm:p-6"
            >
              <div className="flex justify-center">
                <Segmented
                  label="Wheel preset"
                  value={wheelPreset}
                  onChange={setWheelPreset}
                  options={[
                    { value: 'classic', label: 'Classic (8)' },
                    { value: 'spark', label: 'Spark (10)' },
                  ]}
                />
              </div>
              <WheelOfLife
                values={activeWheel}
                interactive
                useDimensionLabels
                onChange={(dim, val) => setActiveWheel((prev) => ({ ...prev, [dim]: val }))}
              />
              <p className="diri-caption text-center text-ink-muted">
                Drag any spoke. Switch between Classic (8 areas) and Spark (10 areas) in your yearly review.
              </p>
            </motion.div>
          )}

          {tab === 'verdict' && (
            <motion.div
              key="verdict"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="space-y-5 p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="diri-subtitle font-medium text-ink">Read 10 pages before bed</h3>
                  <p className="diri-caption mt-0.5 tabular-nums text-ink-secondary">
                    23 of 28 days kept · 82%
                  </p>
                </div>
                <span className="font-mono text-[12px] tabular-nums text-status-active-ink">
                  Experiment ended
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2" role="group" aria-label="Choose a verdict">
                {(['persist', 'pause', 'pivot'] as VerdictChoice[]).map((choice) => {
                  const selected = verdict === choice;
                  return (
                    <button
                      key={choice}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setVerdict(choice)}
                      className={cn(
                        'diri-focus flex min-h-11 items-center justify-center rounded-xl border px-3 py-2.5 text-[14px] font-medium transition-colors duration-140 ease-diri',
                        selected
                          ? choice === 'persist'
                            ? 'border-transparent bg-status-active text-status-active-fg'
                            : choice === 'pause'
                              ? 'border-border-strong bg-fill-active text-ink'
                              : 'border-transparent bg-primary text-primary-foreground'
                          : 'border-border bg-surface-2 text-ink-secondary hover:bg-fill-hover hover:text-ink'
                      )}
                    >
                      {VERDICT_DETAILS[choice].label}
                    </button>
                  );
                })}
              </div>

              <div className="rounded-xl border border-border bg-surface-2 p-4">
                <p className="diri-body font-medium text-ink">{VERDICT_DETAILS[verdict].summary}</p>
                <p className="diri-caption mt-1 text-ink-secondary">{VERDICT_DETAILS[verdict].next}</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
