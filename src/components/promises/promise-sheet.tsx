'use client';

import { useEffect, useId, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import { Archive, ChartNoAxesColumn, Check, Flame, Palette, Pencil, Timer, Undo2, X } from 'lucide-react';
import { toast } from 'sonner';
import { getPromiseNotesAction, setPromiseNoteAction } from '@/actions/notes';
import { NOT_SAVED } from '@/components/today/loose-timer';
import type { PromiseCardData } from '@/components/today/promise-card';
import { PromiseIcon } from '@/components/today/promise-icon';
import { PromiseLookDialog } from '@/components/today/promise-look-dialog';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import type { PromiseLook } from '@/lib/promise-look';
import { MAX_NOTE } from '@/lib/validators';
import { PromiseCalendar } from './promise-calendar';

interface PromiseSheetProps {
  card: PromiseCardData;
  /** The person's today, YYYY-MM-DD. */
  day: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLook: (look: PromiseLook) => void;
  /** Keeps it today or takes that back. Without it nothing can be marked here. */
  onToggle?: () => void;
  onTimer?: () => void;
  onArchive?: () => Promise<void>;
}

const count = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="diri-surface-2 rounded-xl px-3 py-2.5">
      <dt className="diri-caption text-ink-secondary">{label}</dt>
      <dd className="diri-title flex items-center gap-1 tabular-nums text-ink">{children}</dd>
    </div>
  );
}

const TILE = 'diri-focus diri-surface-2 diri-caption flex min-h-18 flex-col items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-center text-ink transition-[background-color,scale] duration-140 ease-diri hover:bg-fill-hover active:scale-[0.97]';

/** How kept the decided days were: today and the days that owe nothing are not decided. */
function rate(card: PromiseCardData) {
  const kept = card.days.filter((d) => d.state === 'kept').length;
  const decided = kept + card.days.filter((d) => d.state === 'missed' || d.state === 'unknown').length;
  return decided === 0 ? 'New' : `${Math.round((kept / decided) * 100)}%`;
}

/** Everything about one promise: how it goes, each of its days with a comment, and what can be done with it. */
export function PromiseSheet({ card, day, open, onOpenChange, onLook, onToggle, onTimer, onArchive }: PromiseSheetProps) {
  const id = useId();
  const [notes, setNotes] = useState<Record<string, string> | null>(null);
  const [failed, setFailed] = useState(false);
  /** What was typed and is not saved, by day. */
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [chosen, setChosen] = useState<string | null>(null);
  const [archiving, setArchiving] = useState(false);
  const [looking, setLooking] = useState(false);

  useEffect(() => {
    if (!open) return;
    let gone = false;
    void (async () => {
      try {
        const result = await getPromiseNotesAction({ promiseId: card.key });
        if (gone) return;
        if (result.success && result.data) {
          setNotes(result.data.notes);
          setFailed(false);
          return;
        }
      } catch {
        if (gone) return;
      }
      setFailed(true);
    })();
    return () => { gone = true; };
  }, [open, card.key]);

  const selected = chosen ?? (card.days.some((d) => d.key === day) ? day : card.days.findLast((d) => d.state !== 'future')?.key ?? day);
  const saved = notes?.[selected] ?? '';
  const text = drafts[selected] ?? saved;
  const changed = (key: string) => key in drafts && drafts[key].trim() !== (notes?.[key] ?? '');

  const save = async (key: string, value: string) => {
    let problem = NOT_SAVED;
    try {
      const result = await setPromiseNoteAction({ promiseId: card.key, date: new Date(`${key}T10:00:00Z`), text: value });
      if (result.success && result.data) {
        const stored = result.data.text;
        setNotes((all) => {
          const next = { ...all };
          if (stored) next[key] = stored;
          else delete next[key];
          return next;
        });
        // More may have been typed while this was on its way
        setDrafts((all) => (all[key] === value ? Object.fromEntries(Object.entries(all).filter(([k]) => k !== key)) : all));
        return;
      }
      if (!result.success) problem = result.error;
    } catch {
      // Offline: the same message
    }
    toast.error(problem);
  };

  // Closing never throws away what was typed
  const change = (next: boolean) => {
    if (!next) Object.keys(drafts).filter(changed).forEach((key) => void save(key, drafts[key]));
    onOpenChange(next);
  };

  const avoid = card.kind === 'avoid';
  const weekly = card.streak.unit === 'week';
  const happened = card.brokenToday || card.earlier === 'broken';
  const about = [card.howOften, card.cue].filter(Boolean).join(', ') + (card.sprintName ? `. ${card.sprintName}` : '');
  const dayName = selected === day ? 'today' : format(new Date(`${selected}T00:00:00`), 'EEE, MMM d');

  return (
    <>
      <Dialog open={open} onOpenChange={change}>
        <DialogContent
          data-hue={card.look.color}
          // The sheet takes the focus, so that no keyboard opens and no button is ringed
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            (event.currentTarget as HTMLElement).focus();
          }}
        >
          <DialogHeader className="flex-row items-center gap-3">
            <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-hue-fill text-white">
              <PromiseIcon name={card.look.icon} className="size-6" />
            </span>
            <div className="min-w-0 space-y-0.5">
              <DialogTitle className="wrap-anywhere">{card.label}</DialogTitle>
              <DialogDescription className="wrap-anywhere">{about}</DialogDescription>
            </div>
          </DialogHeader>

          <dl className="grid grid-cols-3 gap-2">
            <Stat label="In a row">
              <Flame className="size-4 shrink-0 fill-hue text-hue" strokeWidth={2} aria-hidden />
              {count(card.streak.current, card.streak.unit)}
            </Stat>
            <Stat label="Best">{count(card.streak.best, card.streak.unit)}</Stat>
            {weekly
              ? <Stat label="This week">{card.unitsThisWeek}{card.weeklyTarget > 0 && ` of ${card.weeklyTarget}`}</Stat>
              : <Stat label={avoid ? 'Clean' : 'Kept'}>{rate(card)}</Stat>}
          </dl>

          <PromiseCalendar days={card.days} commented={new Set(Object.keys(notes ?? {}))} selected={selected} onSelect={setChosen} />

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <label htmlFor={`${id}-comment`} className="diri-body text-ink">Comment for {dayName}</label>
              <Button asChild variant="ghost" className="-mr-3">
                <Link href={`/dashboard/daily?date=${selected}`}>Open this day</Link>
              </Button>
            </div>
            <Textarea
              id={`${id}-comment`}
              value={text}
              maxLength={MAX_NOTE}
              rows={2}
              disabled={notes === null}
              placeholder={failed ? 'Comments could not be loaded' : 'What happened?'}
              onChange={(e) => setDrafts((all) => ({ ...all, [selected]: e.target.value }))}
              className="resize-none max-md:scroll-mb-44"
            />
            {changed(selected) && (
              <Button type="button" onClick={() => void save(selected, drafts[selected])} className="w-full sm:w-auto">Save comment</Button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {onToggle && !avoid && (
              <button type="button" onClick={onToggle} className={TILE}>
                {card.keptToday ? <Undo2 className="size-5" strokeWidth={1.75} aria-hidden /> : <Check className="size-5 text-hue" strokeWidth={2.5} aria-hidden />}
                {card.keptToday ? 'Take back' : 'Keep today'}
              </button>
            )}
            {onToggle && avoid && (card.brokenToday || !happened) && (
              <button type="button" onClick={onToggle} className={TILE}>
                {card.brokenToday ? <Undo2 className="size-5" strokeWidth={1.75} aria-hidden /> : <X className="size-5 text-status-waiting-ink" strokeWidth={2} aria-hidden />}
                {card.brokenToday ? 'Take it back' : 'It happened'}
              </button>
            )}
            {onTimer && card.target && card.unit === 'minutes' && (
              <button type="button" onClick={onTimer} className={TILE}>
                <Timer className="size-5" strokeWidth={1.75} aria-hidden />
                Timer
              </button>
            )}
            <button type="button" onClick={() => setLooking(true)} className={TILE}>
              <Palette className="size-5" strokeWidth={1.75} aria-hidden />
              Colour and icon
            </button>
            <Link href="/dashboard/sprint" onClick={() => change(false)} className={TILE}>
              <Pencil className="size-5" strokeWidth={1.75} aria-hidden />
              Edit experiment
            </Link>
            <Link href="/dashboard/statistics" onClick={() => change(false)} className={TILE}>
              <ChartNoAxesColumn className="size-5" strokeWidth={1.75} aria-hidden />
              Statistics
            </Link>
            {onArchive && (
              <button type="button" onClick={() => setArchiving(true)} className={TILE}>
                <Archive className="size-5 text-status-danger-ink" strokeWidth={1.75} aria-hidden />
                Archive
              </button>
            )}
          </div>
        </DialogContent>
      </Dialog>
      <PromiseLookDialog
        promiseId={card.key}
        label={card.label}
        look={card.look}
        open={looking}
        onOpenChange={setLooking}
        onSaved={(look) => {
          onLook(look);
          setLooking(false);
        }}
      />
      {onArchive && (
        <ConfirmDialog
          open={archiving}
          onOpenChange={setArchiving}
          title={`Archive “${card.label}”?`}
          description="It leaves Today and is no longer owed. Its record stays in Days and Statistics."
          confirmText="Archive it"
          onConfirm={onArchive}
        />
      )}
    </>
  );
}
