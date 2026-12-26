'use client';

import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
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

/** Everything about one promise: how it goes, each of its days with a comment, and what can be done with it. */
export function PromiseSheet({ card, day, open, onOpenChange, onLook, onToggle, onTimer, onArchive, editHref, showStreaks = true }: PromiseSheetProps) {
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
              </DialogDescription>
            </div>
          </DialogHeader>

          <dl className={cn('grid gap-2', showStreaks && 'grid-cols-3')}>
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

          <PromiseCalendar days={card.history ?? card.days} commented={new Set(Object.keys(notes ?? {}))} selected={selected} onSelect={setChosen} />

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <label htmlFor={`${id}-comment`} className="diri-body text-ink">Comment for {dayName}</label>
              <Button asChild variant="ghost" className="-mr-3">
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
            {editHref && (
              <Link href={editHref} onClick={() => change(false)} className={TILE}>
                <Pencil className="size-5" strokeWidth={1.75} aria-hidden />
                Edit experiment
              </Link>
            )}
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
