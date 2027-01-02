'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronRight, Flag, Flame } from 'lucide-react';
import { toast } from 'sonner';
import { archivePromiseAction, bringBackPromiseAction } from '@/actions/promises';
import { QuestBadge } from '@/components/experiments/quest';
import { PromiseSheet } from '@/components/promises/promise-sheet';
import { NOT_SAVED } from '@/components/today/loose-timer';
import type { PromiseCardData } from '@/components/today/promise-card';
import { PromiseSpan } from '@/components/today/promise-days';
import { PromiseIcon } from '@/components/today/promise-icon';
import type { PromiseLook } from '@/lib/promise-look';
import { cn } from '@/lib/utils';
import type { ExperimentDayState } from '@/use-cases/experiment-record';
import type { PromiseDayState } from '@/use-cases/promise-days';

const MARKS: Record<PromiseDayState, string> = {
  kept: 'bg-hue',
  missed: 'border border-ink-muted',
  unknown: 'border border-dashed border-ink-muted/60',
  today: 'border-2 border-ink',
  off: 'bg-fill-active',
  future: 'bg-fill-hover',
};

const ROW = 'diri-focus diri-surface-2 flex w-full items-center gap-3 rounded-2xl p-3 text-left transition-[background-color,scale] duration-140 ease-diri hover:bg-fill-hover active:scale-[0.98]';

/** A promise in one line: its icon, the last two weeks and one number. */
function Face({ icon, label, days, detail, figure, word }: {
  icon: PromiseLook['icon']; label: string; days: { key: string; state: PromiseDayState }[]; detail?: ReactNode; figure?: string; word?: string;
}) {
  const past = days.filter((d) => d.state !== 'future').slice(-14);
  return (
    <>
      <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-hue/18 text-hue">
        <PromiseIcon name={icon} className="size-5.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="diri-body block wrap-anywhere text-ink">{label}</span>
        {/* The last two weeks, so that how it goes is seen before it is read */}
        {past.length > 0 ? (
          <span aria-hidden className="mt-1.5 flex gap-1 overflow-hidden">
            {past.map((d) => <span key={d.key} className={cn('size-2.5 shrink-0 rounded-[3px]', MARKS[d.state])} />)}
          </span>
        ) : detail && <span className="diri-caption block text-ink-secondary">{detail}</span>}
      </span>
      {figure && (
        <span aria-hidden className="shrink-0 text-right">
          <span className="diri-title block tabular-nums text-ink">{figure}</span>
          <span className="diri-micro text-ink-secondary">{word}</span>
        </span>
      )}
    </>
  );
}

/** A promise of the running experiment as a quest: how far it is and all of its days, without opening it. */
function Quest({ card, onOpen, showStreaks }: { card: PromiseCardData; onOpen: () => void; showStreaks: boolean }) {
  const plan = card.plan ?? { kept: 0, planned: 0 };
  const word = card.kind === 'avoid' ? 'clean' : 'kept';
  // The whole of its experiment, and nothing from the ones before
  const period = (card.history ?? card.days).filter((d) => !card.plan || (d.key >= card.plan.from && d.key <= card.plan.to));

  return (
    <button type="button" onClick={onOpen} aria-label={`${card.label}: ${plan.kept} of ${plan.planned} ${word}`} className={cn(ROW, 'block space-y-4 p-4')}>
      <span className="flex items-center gap-3.5">
        <QuestBadge done={plan.kept} of={plan.planned}>
          <PromiseIcon name={card.look.icon} className="size-5.5" />
        </QuestBadge>
        <span className="min-w-0 flex-1">
          <span className="diri-title block wrap-anywhere text-ink">{card.label}</span>
          <span className="diri-caption mt-0.5 flex flex-wrap items-center gap-x-3 text-ink-secondary">
            <span className="tabular-nums"><span className="diri-body font-bold text-ink">{plan.kept}</span> of {plan.planned} {word}</span>
            {showStreaks && card.streak.current > 0 && (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Flame className="size-3.5 fill-hue text-hue" strokeWidth={2} aria-hidden />
                {card.streak.current} {card.streak.unit === 'day' ? (card.streak.current === 1 ? 'day' : 'days') : (card.streak.current === 1 ? 'week' : 'weeks')}
              </span>
            )}
          </span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-ink-muted" strokeWidth={1.75} aria-hidden />
      </span>
      {period.length > 0 && <PromiseSpan days={period} />}
    </button>
  );
}

export interface PromiseResult {
  id: string;
  text: string;
  look: PromiseLook;
  howOften: string;
  avoid: boolean;
  weekly: boolean;
  kept: number;
  /** Days that were owed and are decided. */
  due: number;
  days: { key: string; state: ExperimentDayState }[];
}

const RECORDED: Record<ExperimentDayState, PromiseDayState> = {
  kept: 'kept', missed: 'missed', unknown: 'unknown', open: 'today', skipped: 'off', off: 'off', ahead: 'future',
};

/** The promises of an experiment in which nothing can be marked: over, or not begun. Each leads to the details. */
export function ExperimentResults({ promises, href }: { promises: PromiseResult[]; href: string }) {
  return (
    <ul className="space-y-2">
      {promises.map((p) => {
        const share = p.due > 0 ? `${Math.round((p.kept / p.due) * 100)}%` : undefined;
        const figure = p.weekly ? (p.kept > 0 ? `${p.kept} ${p.kept === 1 ? 'time' : 'times'}` : undefined) : share;
        const word = figure ? (p.avoid ? 'clean' : 'kept') : undefined;
        const often = `${p.avoid ? 'Avoid. ' : ''}${p.howOften}`;
        return (
          <li key={p.id} data-hue={p.look.color}>
            <Link href={href} aria-label={`${p.text}: ${figure ? `${figure} ${word}` : often}`} className={ROW}>
              <Face icon={p.look.icon} label={p.text} days={p.days.map((d) => ({ key: d.key, state: RECORDED[d.state] }))} detail={often} figure={figure} word={word} />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** The promises of a running experiment. Each opens the same sheet as on Today, without the marking. */
export function ExperimentPromises({ cards, day, showStreaks = true }: { cards: PromiseCardData[]; day: string; showStreaks?: boolean }) {
  const router = useRouter();
  const [sheet, setSheet] = useState<{ key: string; open: boolean } | null>(null);
  const [looks, setLooks] = useState<Record<string, PromiseLook>>({});
  const shown = cards.map((card) => ({ ...card, look: looks[card.key] ?? card.look }));
  const viewed = sheet && shown.find((card) => card.key === sheet.key);

  const move = async (promiseId: string, archived: boolean) => {
    let problem = NOT_SAVED;
    try {
      const result = await (archived ? archivePromiseAction : bringBackPromiseAction)({ promiseId });
      if (result.success) {
        if (archived) toast('Archived', { action: { label: 'Undo', onClick: () => void move(promiseId, false) } });
        router.refresh();
        return;
      }
      problem = result.error;
    } catch {
      // Offline: the same message
    }
    toast.error(problem);
  };

  return (
    <>
      {/* Under the goal of the year that it is for */}
      {[...new Set(shown.map((card) => card.yearGoal))].map((goal) => (
        <div key={goal ?? ''} className="space-y-2">
          {goal && (
            <h3 className="diri-body flex items-start gap-2 px-1 pt-2 text-ink">
              <Flag className="mt-1 size-4 shrink-0 text-ink-secondary" strokeWidth={1.75} aria-hidden />
              <span className="min-w-0 wrap-anywhere"><span className="sr-only">For your goal: </span>{goal}</span>
            </h3>
          )}
          <ul className="space-y-3">
            {shown.filter((card) => card.yearGoal === goal).map((card) => (
              <li key={card.key} data-hue={card.look.color}>
                <Quest card={card} showStreaks={showStreaks} onOpen={() => setSheet({ key: card.key, open: true })} />
              </li>
            ))}
          </ul>
        </div>
      ))}
      {viewed && (
        <PromiseSheet
          key={viewed.key}
          card={viewed}
          day={day}
          open={sheet.open}
          onOpenChange={(open) => setSheet({ key: viewed.key, open })}
          onLook={(look) => setLooks((all) => ({ ...all, [viewed.key]: look }))}
          showStreaks={showStreaks}
          quest
          onArchive={() => {
            setSheet({ key: viewed.key, open: false });
            return move(viewed.key, true);
          }}
        />
      )}
    </>
  );
}
