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
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="wrap-anywhere">{label}</DialogTitle>
          <DialogDescription>How this promise looks, here and in Statistics.</DialogDescription>
        </DialogHeader>
        <LookForm promiseId={promiseId} look={look} onSaved={onSaved} />
        {onArchive && (
          <div className="border-t border-border pt-3">
            <Button type="button" variant="ghost" onClick={onArchive} className="-ml-3">Archive this promise</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
