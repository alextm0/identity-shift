'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { setPromiseLookAction } from '@/actions/settings';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { PromiseLook } from '@/lib/promise-look';
import { LookPicker, ViewPicker } from './look-picker';
import { PromiseIcon } from './promise-icon';

interface PromiseLookDialogProps {
  promiseId: string;
  label: string;
  look: PromiseLook;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (look: PromiseLook) => void;
}

function LookForm({ promiseId, label, look, onSaved }: { promiseId: string; label: string; look: PromiseLook; onSaved: (look: PromiseLook) => void }) {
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
        <div className="min-w-0 flex flex-col gap-0.5">
          <DialogTitle className="wrap-anywhere">{label}</DialogTitle>
          <DialogDescription className="sr-only">Its colour, its icon and what its card shows.</DialogDescription>
        </div>
      </DialogHeader>

      <LookPicker color={draft.color} icon={draft.icon} onChange={(change) => setDraft({ ...draft, ...change })} />

      <ViewPicker value={draft.view ?? 'days'} color={draft.color} onChange={(view) => setDraft({ ...draft, view })} />

      <DialogFooter>
        <Button size="lg" onClick={save} disabled={saving} className="max-sm:w-full">{saving ? 'Saving' : 'Save'}</Button>
      </DialogFooter>
    </>
  );
}

/** Colour, icon and view of one promise. */
export function PromiseLookDialog({ promiseId, label, look, open, onOpenChange, onSaved }: PromiseLookDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* The sheet takes the focus, not its first colour, which would be ringed after a swipe */}
      <DialogContent onOpenAutoFocus={(event) => {
        event.preventDefault();
        (event.currentTarget as HTMLElement).focus();
      }}>
        <LookForm promiseId={promiseId} label={label} look={look} onSaved={onSaved} />
      </DialogContent>
    </Dialog>
  );
}
