'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { archivePromiseAction, bringBackPromiseAction } from '@/actions/promises';
import { PromiseSheet } from '@/components/promises/promise-sheet';
import { NOT_SAVED } from '@/components/today/loose-timer';
import type { PromiseCardData } from '@/components/today/promise-card';
import { PromiseIcon } from '@/components/today/promise-icon';
import type { PromiseLook } from '@/lib/promise-look';
import { cn } from '@/lib/utils';
import { keptShare, type PromiseDayState } from '@/use-cases/promise-days';

const MARKS: Record<PromiseDayState, string> = {
  kept: 'bg-hue',
  missed: 'border border-ink-muted',
  unknown: 'border border-dashed border-ink-muted/60',
  today: 'border-2 border-ink',
  off: 'bg-fill-active',
  future: 'bg-fill-hover',
};

function Row({ card, onOpen }: { card: PromiseCardData; onOpen: () => void }) {
  const weekly = card.streak.unit === 'week';
  const share = keptShare(card.days);
  const figure = weekly ? `${card.unitsThisWeek} of ${card.weeklyTarget}` : share === null ? 'New' : `${share}%`;
  const word = weekly ? 'this week' : share === null ? '' : card.kind === 'avoid' ? 'clean' : 'kept';

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${card.label}: ${figure} ${word}`.trim()}
      className="diri-focus diri-surface-2 flex w-full items-center gap-3 rounded-2xl p-3 text-left transition-[background-color,scale] duration-140 ease-diri hover:bg-fill-hover active:scale-[0.98]"
    >
      <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-hue/18 text-hue">
        <PromiseIcon name={card.look.icon} className="size-5.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="diri-body block wrap-anywhere text-ink">{card.label}</span>
        {/* The last two weeks, so that how it goes is seen before it is read */}
        <span aria-hidden className="mt-1.5 flex gap-1 overflow-hidden">
          {card.days.filter((d) => d.state !== 'future').slice(-14).map((d) => (
            <span key={d.key} className={cn('size-2.5 shrink-0 rounded-[3px]', MARKS[d.state])} />
          ))}
        </span>
      </span>
      <span aria-hidden className="shrink-0 text-right">
        <span className="diri-title block tabular-nums text-ink">{figure}</span>
        <span className="diri-micro text-ink-secondary">{word}</span>
      </span>
    </button>
  );
}

/** The promises of a running experiment. Each opens the same sheet as on Today, without the marking. */
export function ExperimentPromises({ cards, day }: { cards: PromiseCardData[]; day: string }) {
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
      <ul className="space-y-2">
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
          onArchive={() => {
            setSheet({ key: viewed.key, open: false });
            return move(viewed.key, true);
          }}
        />
      )}
    </>
  );
}
