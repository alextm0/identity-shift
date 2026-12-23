'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { finishDayAction } from '@/actions/daily-logs';
import { EnergyPicker } from '@/components/daily/energy-picker';
import { DotLoader } from '@/components/motion/dot-loader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { playSound, prepareSound } from '@/lib/sound/player';

export interface DayLine {
  energy: number | null;
  win: string;
  noticed: string;
  /** Anything else was written in the full form. */
  more: boolean;
}

interface FinishDayProps {
  /** YYYY-MM-DD */
  day: string;
  saved: DayLine;
  /** Things to avoid that nobody has answered yet. Finishing says that they did not happen. */
  open?: number;
  /** Whether finishing the day makes a sound. Changing a finished day never does. */
  sounds?: boolean;
  onFinished?: () => void;
}

const isWritten = ({ energy, win, noticed, more }: DayLine) => energy !== null || win !== '' || noticed !== '' || more;

/** The end of the day, without leaving Today: energy, the win and one line. */
export function FinishDay({ day, saved: initial, open = 0, sounds = false, onFinished }: FinishDayProps) {
  const id = useId();
  const [saved, setSaved] = useState(initial);
  const [energy, setEnergy] = useState(initial.energy);
  const [win, setWin] = useState(initial.win);
  const [noticed, setNoticed] = useState(initial.noticed);
  const [isSaving, setIsSaving] = useState(false);
  const onScreen = useRef(false);
  useEffect(() => {
    onScreen.current = true;
    return () => { onScreen.current = false; };
  }, []);

  const changed = energy !== saved.energy || win.trim() !== saved.win || noticed.trim() !== saved.noticed;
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
      });
      if (result.success) {
        setSaved({ energy, win: win.trim(), noticed: noticed.trim(), more: true });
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
    <section aria-labelledby={`${id}-title`} data-unsaved={changed || undefined} className="diri-surface-2 space-y-5 rounded-2xl p-5">
      <div>
        <h2 id={`${id}-title`} className="diri-title text-ink">{finished ? 'Today is finished' : 'Finish the day'}</h2>
        <p className="diri-body mt-0.5 text-ink-secondary">
          {finished ? 'You can still change it.' : open > 0 ? 'This also counts what you avoided today as clean.' : 'How it was, in a line or two.'}
        </p>
      </div>
      <div className="space-y-2">
        <p id={`${id}-energy`} className="diri-body text-ink">Energy today</p>
        <EnergyPicker labelledBy={`${id}-energy`} value={energy} onChange={setEnergy} />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${id}-win`} className="block">Win of the day</Label>
        <Input
          id={`${id}-win`}
          value={win}
          maxLength={140}
          autoComplete="off"
          enterKeyHint="done"
          placeholder="One thing you want to remember"
          onChange={(e) => setWin(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          className="max-md:scroll-mb-44"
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
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Button type="button" size="lg" onClick={finish} disabled={isSaving || (!changed && open === 0)} aria-busy={isSaving}>
          {isSaving && <DotLoader label="Saving" />}
          {finished ? 'Save changes' : 'Finish the day'}
        </Button>
        <Button asChild size="lg" variant="ghost">
          <Link href={`/dashboard/daily?date=${day}`}>Proof and what got in the way</Link>
        </Button>
      </div>
    </section>
  );
}
