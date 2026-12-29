'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { archivePromiseAction, bringBackPromiseAction } from '@/actions/promises';
import { PromiseSheet } from '@/components/promises/promise-sheet';
import { NOT_SAVED } from '@/components/today/loose-timer';
import type { PromiseCardData } from '@/components/today/promise-card';
import { PromiseIcon } from '@/components/today/promise-icon';
import type { PromiseLook } from '@/lib/promise-look';
import { cn } from '@/lib/utils';
import type { ExperimentDayState } from '@/use-cases/experiment-record';
import { shareNow, type PromiseDayState } from '@/use-cases/promise-days';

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

function Row({ card, onOpen }: { card: PromiseCardData; onOpen: () => void }) {
  const weekly = card.streak.unit === 'week';
  const share = shareNow(card);
  const figure = weekly ? `${card.unitsThisWeek} of ${card.weeklyTarget}` : share === null ? 'New' : `${share}%`;
  const word = weekly ? 'this week' : share === null ? '' : card.kind === 'avoid' ? 'clean' : 'kept';

  return (
    <button type="button" onClick={onOpen} aria-label={`${card.label}: ${figure} ${word}`.trim()} className={ROW}>
      <Face icon={card.look.icon} label={card.label} days={card.days} figure={figure} word={word} />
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
    <ul className="flex flex-col gap-2">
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
      <ul className="flex flex-col gap-2">
        {shown.map((card) => (
          <li key={card.key} data-hue={card.look.color}>
            <Row card={card} onOpen={() => setSheet({ key: card.key, open: true })} />
          </li>
        ))}
      </ul>
      {viewed && (
        <PromiseSheet
          key={viewed.key}
          card={viewed}
          day={day}
          open={sheet.open}
          onOpenChange={(open) => setSheet({ key: viewed.key, open })}
          onLook={(look) => setLooks((all) => ({ ...all, [viewed.key]: look }))}
          showStreaks={showStreaks}
          onArchive={() => {
            setSheet({ key: viewed.key, open: false });
            return move(viewed.key, true);
          }}
        />
      )}
    </>
  );
}
