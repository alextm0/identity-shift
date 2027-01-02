'use client';

import { useEffect, useId, useRef, useState, type MouseEvent, type ReactElement, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { Archive, Check, ChevronRight, Flame, Palette, Pencil, Timer, Undo2, X } from 'lucide-react';
import { toast } from 'sonner';
import { getPromiseNotesAction, setPromiseNoteAction } from '@/actions/notes';
import { NOT_SAVED } from '@/components/today/loose-timer';
import type { PromiseCardData } from '@/components/today/promise-card';
import { PromiseIcon } from '@/components/today/promise-icon';
import { QuestBar } from '@/components/experiments/quest';
import { PromiseLookDialog } from '@/components/today/promise-look-dialog';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Tooltip } from '@/components/ui/tooltip';
import type { PromiseLook } from '@/lib/promise-look';
import { MAX_NOTE } from '@/lib/validators';
import { cn } from '@/lib/utils';
import { shareNow } from '@/use-cases/promise-days';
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
  /** Where its experiment is edited. Without it the page has a button for that of its own. */
  editHref?: string;
  showStreaks?: boolean;
  /** Shows how far it is in its experiment, above its days. */
  quest?: boolean;
}

const count = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="diri-caption text-ink-secondary">{label}</dt>
      <dd className="diri-title flex items-center gap-1 tabular-nums text-ink">{children}</dd>
    </div>
  );
}

/** Something done now and then: a picture that says its name to whoever points at it or listens. */
function Tool({ label, children }: { label: string; children: ReactElement }) {
  return <Tooltip content={label}>{children}</Tooltip>;
}

/** Everything about one promise: how it goes, each of its days with a comment, and what can be done with it. */
export function PromiseSheet({ card, day, open, onOpenChange, onLook, onToggle, onTimer, onArchive, editHref, showStreaks = true, quest }: PromiseSheetProps) {
  const id = useId();
  const router = useRouter();
  const [notes, setNotes] = useState<Record<string, string> | null>(null);
  const [failed, setFailed] = useState(false);
  /** What was typed and is not saved, by day. */
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [chosen, setChosen] = useState<string | null>(null);
  const [archiving, setArchiving] = useState(false);
  const [looking, setLooking] = useState(false);

  // A sheet that is opened again is about today again
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) setChosen(null);
  }

  useEffect(() => {
    if (!open || quest) return;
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
  }, [open, quest, card.key]);

  const selected = chosen ?? (card.days.some((d) => d.key === day) ? day : card.days.findLast((d) => d.state !== 'future')?.key ?? day);
  const saved = notes?.[selected] ?? '';
  const text = drafts[selected] ?? saved;
  const changed = (key: string) => key in drafts && drafts[key].trim() !== (notes?.[key] ?? '');

  const send = async (key: string, value: string) => {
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
        return true;
      }
      if (!result.success) problem = result.error;
    } catch {
      // Offline: the same message
    }
    toast.error(problem);
    return false;
  };

  /** Words on their way, so that two reasons to save send them once. */
  const sending = useRef<Record<string, Promise<boolean> | undefined>>({});
  const save = (key: string, value: string) => {
    const what = `${key}\n${value}`;
    return sending.current[what] ??= send(key, value).finally(() => { sending.current[what] = undefined; });
  };
  const unsaved = Object.keys(drafts).filter(changed);
  const saveAll = () => Promise.all(unsaved.map((key) => save(key, drafts[key])));

  // What was typed is saved however the sheet is left: closed by the page, taken off it, or the app put away
  const latest = useRef(saveAll);
  useEffect(() => { latest.current = saveAll; });
  useEffect(() => { if (!open) void latest.current(); }, [open]);
  useEffect(() => {
    const away = () => { if (document.visibilityState === 'hidden') void latest.current(); };
    document.addEventListener('visibilitychange', away);
    return () => {
      document.removeEventListener('visibilitychange', away);
      void latest.current();
    };
  }, []);

  // Closing never throws away what was typed
  const change = (next: boolean) => {
    if (!next) void saveAll();
    onOpenChange(next);
  };

  // The day's page shows the comment, so it is saved first. When that fails the words stay here
  const openDay = (event: MouseEvent) => {
    if (unsaved.length === 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    const href = `/dashboard/daily?date=${selected}`;
    void saveAll().then((saved) => { if (saved.every(Boolean)) router.push(href); });
  };

  const avoid = card.kind === 'avoid';
  const weekly = card.streak.unit === 'week';
  const share = shareNow(card);
  const happened = card.brokenToday || card.earlier === 'broken';
  const marked = avoid ? card.brokenToday : card.keptToday;
  // What happened without being marked here cannot be taken back here
  const canMark = onToggle && (!avoid || card.brokenToday || !happened);
  const about = [card.howOften, card.sprintName].filter(Boolean).join('. ');
  const dayName = selected === day ? 'today' : format(new Date(`${selected}T00:00:00`), 'EEE, MMM d');

  return (
    <>
      <Dialog open={open} onOpenChange={change}>
        <DialogContent
          data-hue={card.look.color}
          data-unsaved={unsaved.length > 0 || undefined}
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
              <DialogDescription className="wrap-anywhere">
                <span className="block">{about}</span>
                {card.cue && <span className="block">{card.cue}</span>}
                {card.yearGoal && <span className="block">For: {card.yearGoal}</span>}
              </DialogDescription>
            </div>
          </DialogHeader>

          {quest && card.plan && (
            <div className="space-y-2">
              <p className="diri-caption flex items-baseline justify-between gap-3 tabular-nums text-ink-secondary">
                <span><span className="diri-display text-ink">{card.plan.kept}</span> of {card.plan.planned} {avoid ? 'clean' : 'kept'}</span>
                <span>{format(new Date(`${card.plan.from}T00:00:00`), 'MMM d')} to {format(new Date(`${card.plan.to}T00:00:00`), 'MMM d')}</span>
              </p>
              <QuestBar done={card.plan.kept} of={card.plan.planned} label={card.label} />
            </div>
          )}

          {/* One row that leads to all numbers */}
          <Link
            href="/dashboard/statistics"
            onClick={() => change(false)}
            className="diri-focus diri-surface-2 flex items-center gap-3 rounded-xl px-4 py-3 transition-[background-color,scale] duration-140 ease-diri hover:bg-fill-hover active:scale-[0.98]"
          >
            <span className="sr-only">Statistics</span>
            <dl className="flex min-w-0 flex-1 justify-between gap-3">
              {showStreaks && (
                <>
                  <Stat label="In a row">
                    <Flame className="size-4 shrink-0 fill-hue text-hue" strokeWidth={2} aria-hidden />
                    {count(card.streak.current, card.streak.unit)}
                  </Stat>
                  <Stat label="Best">{count(card.streak.best, card.streak.unit)}</Stat>
                </>
              )}
              {weekly
                ? <Stat label="This week">{card.unitsThisWeek}{card.weeklyTarget > 0 && ` of ${card.weeklyTarget}`}</Stat>
                : <Stat label={avoid ? 'Clean' : 'Kept'}>{share === null ? 'New' : `${share}%`}</Stat>}
            </dl>
            <ChevronRight className="size-4 shrink-0 text-ink-muted" strokeWidth={1.75} aria-hidden />
          </Link>

          <PromiseCalendar days={card.history ?? card.days} commented={new Set(Object.keys(notes ?? {}))} selected={quest ? undefined : selected} onSelect={quest ? undefined : setChosen} />

          {/* Looking into an experiment is not the place to write: a day's comment is written from Today */}
          {!quest && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <label htmlFor={`${id}-comment`} className="diri-body text-ink">Comment for {dayName}</label>
                <Button asChild variant="outline">
                  <Link href={`/dashboard/daily?date=${selected}`} onClick={openDay}>Open this day</Link>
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
          )}

          <div className="flex items-center gap-2">
            {canMark && (
              <Button type="button" variant={marked ? 'outline' : 'default'} onClick={onToggle} className={cn('mr-auto min-w-0 flex-1 px-3 sm:flex-none sm:px-5', !marked && !avoid && 'bg-hue-fill text-white hover:bg-hue-fill/90', !marked && avoid && 'bg-fill-active text-ink hover:bg-fill-pressed')}>
                {marked ? <Undo2 className="size-4 max-[24rem]:hidden" strokeWidth={2} aria-hidden /> : avoid ? <X className="size-4 max-[24rem]:hidden" strokeWidth={2} aria-hidden /> : <Check className="size-4 max-[24rem]:hidden" strokeWidth={2.5} aria-hidden />}
                {marked ? 'Take back' : avoid ? 'It happened' : 'Keep today'}
              </Button>
            )}
            {onTimer && card.target && card.unit === 'minutes' && (
              <Tool label="Timer">
                <Button type="button" variant="secondary" size="icon" aria-label="Timer" onClick={onTimer}><Timer className="size-5" strokeWidth={1.75} aria-hidden /></Button>
              </Tool>
            )}
            <Tool label="Colour and icon">
              <Button type="button" variant="secondary" size="icon" aria-label="Colour and icon" onClick={() => setLooking(true)}><Palette className="size-5" strokeWidth={1.75} aria-hidden /></Button>
            </Tool>
            {editHref && (
              <Tool label="Edit">
                <Button asChild variant="secondary" size="icon">
                  <Link href={editHref} aria-label="Edit" onClick={() => change(false)}><Pencil className="size-5" strokeWidth={1.75} aria-hidden /></Link>
                </Button>
              </Tool>
            )}
            {onArchive && (
              <Tool label="Archive">
                <Button type="button" variant="secondary" size="icon" aria-label="Archive" onClick={() => setArchiving(true)}><Archive className="size-5 text-status-danger-ink" strokeWidth={1.75} aria-hidden /></Button>
              </Tool>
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
