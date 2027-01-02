'use client';

import type { Tone } from '@/lib/sound/sounds';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { BadgeCheck, Check, Lightbulb, Plus, Trophy, X } from 'lucide-react';
import { toast } from 'sonner';
import { finishDayAction } from '@/actions/daily-logs';
import { BlockerPicker } from '@/components/daily/blocker-picker';
import { isWritten, type DayLine } from '@/use-cases/day-line';
import { EnergyPicker } from '@/components/daily/energy-picker';
import { WORD_CARDS, WordRow } from '@/components/daily/word-row';
import { DotLoader } from '@/components/motion/dot-loader';
import { Button } from '@/components/ui/button';
import { playSound, prepareSound } from '@/lib/sound/player';
import { MAX_WIN } from '@/lib/validators';
import { useModKey } from '@/hooks/use-mod-key';

interface FinishDayProps {
  /** YYYY-MM-DD */
  day: string;
  saved: DayLine;
  /** Things to avoid that nobody has answered yet. Finishing says that they did not happen. */
  open?: number;
  /** Whether a promise that is due today is not kept. Then the day also asks what got in the way. */
  unkept?: boolean;
  /** What is heard when the day is finished. Changing a finished day makes no sound. */
  tone?: Tone;
  onFinished?: () => void;
  /** "Wednesday, December 23" */
  dateName?: string;
  /** The drawing beside the heading. */
  aside?: ReactNode;
  /** What stands between the heading and the questions. */
  children?: ReactNode;
}

export type { DayLine };

/** The whole end of the day: energy, the win, one line and the proof. */
export function FinishDay({ day, saved: initial, open = 0, unkept = false, tone = 'none', onFinished, dateName, aside, children }: FinishDayProps) {
  const id = useId();
  const mod = useModKey();
  const [saved, setSaved] = useState(initial);
  const [energy, setEnergy] = useState(initial.energy);
  const [win, setWin] = useState(initial.win);
  const [noticed, setNoticed] = useState(initial.noticed);
  const [blocker, setBlocker] = useState(initial.blocker ?? null);
  const [proof, setProof] = useState(initial.proof ?? '');
  // Opened by hand, or because there is something in it
  const [withProof, setWithProof] = useState(Boolean(initial.proof));
  const [isSaving, setIsSaving] = useState(false);
  const onScreen = useRef(false);
  useEffect(() => {
    onScreen.current = true;
    return () => { onScreen.current = false; };
  }, []);

  const changed = energy !== saved.energy || win.trim() !== saved.win || noticed.trim() !== saved.noticed
    || proof.trim() !== (saved.proof ?? '') || blocker !== (saved.blocker ?? null);
  // One that was chosen stays in sight when the promise is kept after all, so that it can be taken back
  const asksBlocker = unkept || blocker !== null || Boolean(saved.blocker);
  const finished = isWritten(saved) && open === 0;

  const finish = async () => {
    const heard = tone !== 'none' && !finished;
    // In the tap itself: an iPhone allows no sound that was first asked for after the save
    if (heard) prepareSound();
    setIsSaving(true);
    let problem = 'Could not save your day. Check your connection and try again.';
    try {
      const result = await finishDayAction({
        date: new Date(`${day}T10:00:00Z`),
        ...(energy !== saved.energy && { energy }),
        ...(win.trim() !== saved.win && { win: win.trim() }),
        ...(noticed.trim() !== saved.noticed && { noticed: noticed.trim() }),
        ...(proof.trim() !== (saved.proof ?? '') && { proof: proof.trim() }),
        ...(blocker !== (saved.blocker ?? null) && { blockerTag: blocker }),
      });
      if (result.success) {
        setSaved({ energy, win: win.trim(), noticed: noticed.trim(), proof: proof.trim(), blocker, more: true });
        onFinished?.();
        // Not on another page, when they left before a slow save was done
        if (heard && onScreen.current) playSound(tone);
        toast.success('Day saved');
        setIsSaving(false);
        return;
      }
      problem = result.error;
    } catch {
      // Offline: the same message
    }
    toast.error(problem);
    setIsSaving(false);
  };

  return (
    <section
      aria-labelledby={`${id}-title`}
      data-unsaved={changed || undefined}
      data-own-bar
      className="space-y-7"
      onKeyDown={(e) => {
        if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey) || isSaving || (!changed && open === 0)) return;
        e.preventDefault();
        void finish();
      }}
    >
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            {/* "Wednesday, December 23": the weekday is the title, as on Today */}
            <h1 id={`${id}-title`} className="diri-display text-ink">{dateName?.split(', ')[0] ?? 'Today'}</h1>
            {finished && (
              <span role="img" aria-label="Finished" className="flex size-6 items-center justify-center rounded-full bg-status-active text-status-active-fg">
                <Check className="size-3.5" strokeWidth={3.5} aria-hidden />
              </span>
            )}
          </div>
          {dateName && <p className="diri-body mt-0.5 text-ink-secondary">{dateName.split(', ')[1]}</p>}
        </div>
        {aside}
      </div>
      {children}
      <div className="space-y-3">
        <h2 id={`${id}-energy`} className="diri-title text-ink">Energy</h2>
        <EnergyPicker labelledBy={`${id}-energy`} value={energy} onChange={setEnergy} />
      </div>
      <div className={WORD_CARDS}>
        <WordRow
          id={`${id}-win`}
          icon={Trophy}
          label="Win of the day"
          data-win
          value={win}
          maxLength={MAX_WIN}
          enterKeyHint="done"
          onChange={(e) => setWin(e.target.value)}
          // Enter is "done", as it was on the one line field. Shift with Enter starts a new line
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.metaKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            e.currentTarget.blur();
          }}
        />
        <WordRow id={`${id}-line`} icon={Lightbulb} label="What did you notice?" value={noticed} maxLength={280} onChange={(e) => setNoticed(e.target.value)} />
        {withProof ? (
          <WordRow
            id={`${id}-proof`}
            icon={BadgeCheck}
            label="What is the proof?"
            // It was just asked for, so the typing can start
            autoFocus={!initial.proof}
            value={proof}
            maxLength={280}
            onChange={(e) => setProof(e.target.value)}
          >
            <button
              type="button"
              aria-label="Remove proof"
              onClick={() => { setProof(''); setWithProof(false); }}
              className="diri-focus flex h-13 w-11 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:text-ink"
            >
              <X className="size-4" strokeWidth={1.75} aria-hidden />
            </button>
          </WordRow>
        ) : (
          <button
            type="button"
            onClick={() => setWithProof(true)}
            className="diri-body diri-focus flex h-11 items-center gap-2 rounded-full px-4 text-ink-secondary transition-colors duration-140 hover:bg-fill-hover hover:text-ink"
          >
            <Plus className="size-4" strokeWidth={1.75} aria-hidden />
            Add proof
          </button>
        )}
      </div>
      {/* In one place only, so that nothing moves when one is chosen */}
      {(asksBlocker || withProof) && (
        <div className="space-y-3">
          <h2 id={`${id}-blocker`} className="diri-title text-ink">What got in the way?</h2>
          <BlockerPicker labelledBy={`${id}-blocker`} value={blocker} onChange={setBlocker} />
        </div>
      )}
      {/* The button stays in reach. The phone tabs make room for it, so that there are never two bars */}
      <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] z-30 md:static">
        <Button type="button" size="lg" onClick={finish} disabled={isSaving || (!changed && open === 0)} aria-busy={isSaving}
          className="w-full max-md:h-12 max-md:rounded-full max-md:shadow-2 max-md:disabled:opacity-100 sm:w-auto">
          {isSaving && <DotLoader label="Saving" />}
          {finished ? 'Save changes' : 'Finish the day'}
        </Button>
      </div>
      <p className="diri-caption hidden text-ink-muted lg:pointer-fine:block">
        <kbd className="diri-kbd">{mod === '⌘' ? '⌘' : 'Ctrl'}</kbd> <kbd className="diri-kbd">Enter</kbd> saves.
      </p>
    </section>
  );
}
