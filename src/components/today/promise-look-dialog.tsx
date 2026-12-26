'use client';

import { useId, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { setPromiseLookAction } from '@/actions/settings';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PROMISE_VIEWS, type PromiseLook, type PromiseView } from '@/lib/promise-look';
import { LookPicker, PROMISE_VIEW_LABELS } from './look-picker';
import { PromiseIcon } from './promise-icon';

const VIEWS: readonly { value: PromiseView | 'all'; label: string }[] = [
  { value: 'all', label: 'As in settings' },
  ...PROMISE_VIEWS.map((value) => ({ value, label: PROMISE_VIEW_LABELS[value] })),
];

interface PromiseLookDialogProps {
  promiseId: string;
  label: string;
  look: PromiseLook;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (look: PromiseLook) => void;
  onArchive?: () => void;
}

function LookForm({ promiseId, label, look, onSaved }: { promiseId: string; label: string; look: PromiseLook; onSaved: (look: PromiseLook) => void }) {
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
      <DialogHeader className="flex-row items-center gap-3">
        {/* Changes as the choice does, so it is seen before it is saved */}
        <span data-testid="look-preview" data-hue={draft.color} aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-hue-fill text-white transition-colors duration-180">
          <PromiseIcon name={draft.icon} className="size-6" />
        </span>
        <div className="min-w-0 space-y-0.5">
          <DialogTitle className="wrap-anywhere">{label}</DialogTitle>
          <DialogDescription>How this promise looks, here and in Statistics.</DialogDescription>
        </div>
      </DialogHeader>

      <LookPicker color={draft.color} icon={draft.icon} onChange={(change) => setDraft({ ...draft, ...change })} />

      <div>
        <p id={`${id}-view`} className="diri-body mb-2 text-ink">On the card, show</p>
        <Select value={draft.view ?? 'all'} onValueChange={(view) => setDraft({ ...draft, view: view === 'all' ? null : (view as PromiseView) })}>
          <SelectTrigger aria-labelledby={`${id}-view`} className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            {VIEWS.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
          </SelectContent>
        </Select>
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
export function PromiseLookDialog({ promiseId, label, look, open, onOpenChange, onSaved, onArchive }: PromiseLookDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* The sheet takes the focus, not its first colour, which would be ringed after a swipe */}
      <DialogContent onOpenAutoFocus={(event) => {
        event.preventDefault();
        (event.currentTarget as HTMLElement).focus();
      }}>
        <LookForm promiseId={promiseId} label={label} look={look} onSaved={onSaved} />
        {onArchive && (
          <div className="border-t border-border pt-3">
            <Button type="button" variant="ghost" onClick={onArchive} className="-ml-3">Archive this promise</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
