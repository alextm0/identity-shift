'use client';

import { useId, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { setPromiseLookAction } from '@/actions/settings';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Segmented } from '@/components/ui/segmented';
import { PROMISE_COLORS, PROMISE_ICONS, type PromiseLook, type PromiseView } from '@/lib/promise-look';
import { cn } from '@/lib/utils';
import { iconLabel, PromiseIcon } from './promise-icon';

const VIEWS: readonly { value: PromiseView | 'all'; label: string }[] = [
  { value: 'all', label: 'Default' },
  { value: 'days', label: 'Days' },
  { value: 'week', label: 'Week' },
  { value: 'none', label: 'Nothing' },
];

interface PromiseLookDialogProps {
  promiseId: string;
  label: string;
  look: PromiseLook;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (look: PromiseLook) => void;
}

const choice = 'flex size-11 cursor-pointer items-center justify-center rounded-xl has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus';

function LookForm({ promiseId, look, onSaved }: { promiseId: string; look: PromiseLook; onSaved: (look: PromiseLook) => void }) {
  const id = useId();
  const [draft, setDraft] = useState(look);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const result = await setPromiseLookAction({ promiseId, ...draft });
      if (result.success) {
        onSaved(draft);
        return;
      }
      toast.error(result.error);
    } catch {
      toast.error('Could not save that. Check your connection and try again.');
    }
    setSaving(false);
  };

  return (
    <>
      <fieldset data-hue={draft.color}>
        <legend className="diri-body mb-2 text-ink">Colour</legend>
        <div className="grid grid-cols-5 justify-items-center gap-y-1.5 sm:grid-cols-10">
          {PROMISE_COLORS.map((color) => (
            <label key={color} data-hue={color} className={choice}>
              <input
                type="radio" name={`${id}-color`} value={color} aria-label={color}
                checked={draft.color === color} onChange={() => setDraft({ ...draft, color })} className="sr-only"
              />
              {/* Open and kept, the two shades a card can have */}
              <span
                className={cn(
                  'size-8 rounded-full bg-linear-135 from-hue-tint from-50% to-hue-fill to-50%',
                  draft.color === color && 'outline-2 outline-offset-3 outline-ink'
                )}
              />
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset data-hue={draft.color}>
        <legend className="diri-body mb-2 text-ink">Icon</legend>
        <div className="grid grid-cols-6 justify-items-center gap-y-1 sm:grid-cols-8">
          {PROMISE_ICONS.map((icon) => (
            <label
              key={icon}
              className={cn(
                choice, 'transition-colors duration-140',
                draft.icon === icon ? 'bg-hue-fill text-white' : 'text-ink-secondary hover:bg-fill-hover hover:text-ink'
              )}
            >
              <input
                type="radio" name={`${id}-icon`} value={icon} aria-label={iconLabel(icon)}
                checked={draft.icon === icon} onChange={() => setDraft({ ...draft, icon })} className="sr-only"
              />
              <PromiseIcon name={icon} className="size-5" />
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <p id={`${id}-view`} className="diri-body mb-2 text-ink">On the card, show</p>
        <Segmented
          labelledBy={`${id}-view`}
          value={draft.view ?? 'all'}
          options={VIEWS}
          onChange={(view) => setDraft({ ...draft, view: view === 'all' ? null : view })}
        />
      </div>

      <DialogFooter className="sm:justify-between">
        <Button asChild variant="ghost">
          <Link href="/dashboard/sprint">Change the words or days</Link>
        </Button>
        <Button onClick={save} disabled={saving}>{saving ? 'Saving' : 'Save'}</Button>
      </DialogFooter>
    </>
  );
}

/** Colour, icon and view of one promise. */
export function PromiseLookDialog({ promiseId, label, look, open, onOpenChange, onSaved }: PromiseLookDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="wrap-anywhere">{label}</DialogTitle>
          <DialogDescription>How this promise looks, here and in Statistics.</DialogDescription>
        </DialogHeader>
        <LookForm promiseId={promiseId} look={look} onSaved={onSaved} />
      </DialogContent>
    </Dialog>
  );
}
