'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import { finishDayAction } from '@/actions/daily-logs';
import { BlockerPicker } from '@/components/daily/blocker-picker';
import { isWritten, type DayLine } from '@/use-cases/day-line';
import { EnergyPicker } from '@/components/daily/energy-picker';
import { DotLoader } from '@/components/motion/dot-loader';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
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
  /** Whether finishing the day makes a sound. Changing a finished day never does. */
  sounds?: boolean;
  onFinished?: () => void;
  /** "Wednesday, December 23" */
  dateName?: string;
  /** What stands between the heading and the questions. */
  children?: ReactNode;
}

export type { DayLine };

/** The whole end of the day: energy, the win, one line and the proof. */
export function FinishDay({ day, saved: initial, open = 0, unkept = false, sounds = false, onFinished, dateName, children }: FinishDayProps) {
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
    const heard = sounds && !finished;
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
        if (heard && onScreen.current) playSound('dayDone');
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
      className="space-y-5 pt-2"
      onKeyDown={(e) => {
        if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey) || isSaving || (!changed && open === 0)) return;
        e.preventDefault();
        void finish();
      }}
    >
      <div>
        <h1 id={`${id}-title`} className="diri-display text-ink">{finished ? 'Today is finished' : 'Finish the day'}</h1>
        <p className="diri-body mt-0.5 text-ink-secondary">
          {dateName && `${dateName}. `}
          {finished ? 'You can still change it.' : open > 0 ? 'This also counts what you avoided today as clean.' : 'How it was, in a line or two.'}
        </p>
      </div>
      {children}
      <div className="space-y-2">
        <p id={`${id}-energy`} className="diri-body text-ink">Energy today</p>
        <EnergyPicker labelledBy={`${id}-energy`} value={energy} onChange={setEnergy} />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${id}-win`} className="block">Win of the day</Label>
        <Textarea
          id={`${id}-win`}
          data-win
          aria-keyshortcuts="w"
          value={win}
          maxLength={MAX_WIN}
          rows={1}
          autoComplete="off"
          enterKeyHint="done"
          placeholder="One thing you want to remember"
          onChange={(e) => setWin(e.target.value)}
          // Enter is "done", as it was on the one line field. Shift with Enter starts a new line
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.metaKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            e.currentTarget.blur();
          }}
          className="field-sizing-content max-h-60 min-h-11 resize-none max-md:scroll-mb-44"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${id}-line`} className="block">What did you notice?</Label>
        <Textarea
          id={`${id}-line`}
          value={noticed}
          maxLength={280}
          rows={2}
          placeholder="One line is enough"
          onChange={(e) => setNoticed(e.target.value)}
          className="resize-none max-md:scroll-mb-44"
        />
      </div>
      {withProof && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor={`${id}-proof`} className="block">What is the proof?</Label>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Remove proof"
              onClick={() => { setProof(''); setWithProof(false); }}
              className="-my-3 -mr-2 text-ink-muted"
            >
              <X className="size-4" strokeWidth={1.75} aria-hidden />
            </Button>
          </div>
          <Textarea
            id={`${id}-proof`}
            // It was just asked for, so the typing can start
            autoFocus={!initial.proof}
            value={proof}
            maxLength={280}
            rows={2}
            placeholder="One line on what you did"
            onChange={(e) => setProof(e.target.value)}
            className="resize-none max-md:scroll-mb-44"
          />
        </div>
      )}
      {!withProof && (
        <Button type="button" variant="ghost" onClick={() => setWithProof(true)} className="-ml-3">
          <Plus className="size-4" strokeWidth={1.75} aria-hidden />
          Add proof
        </Button>
      )}
      {/* In one place only, so that nothing moves when one is chosen */}
      {(asksBlocker || withProof) && (
        <div className="space-y-2">
          <p id={`${id}-blocker`} className="diri-body text-ink">What got in the way?</p>
          <BlockerPicker labelledBy={`${id}-blocker`} value={blocker} onChange={setBlocker} />
        </div>
      )}
      {/* The button stays in reach, above the phone tabs and beside them once they fold */}
      <div className="sticky bottom-[calc(var(--tabs-h)+0.75rem)] z-30 transition-[translate,padding] duration-280 ease-diri max-md:tabs-folded:translate-y-18 max-md:tabs-folded:pl-19 md:static">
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
