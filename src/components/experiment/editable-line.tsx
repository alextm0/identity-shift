"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { DotLoader } from "@/components/motion/dot-loader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export interface EditableLineProps {
  initial: string;
  /** Said while it is empty. */
  empty: string;
  /** What the field asks. */
  label: string;
  /** Names the pencil, for example "the question". */
  what: string;
  placeholder: string;
  maxLength: number;
  save: (value: string) => Promise<{ success: boolean; error?: string }>;
}

/** One sentence that is read most of the time and rewritten now and then. */
export function EditableLine({ initial, empty, label, what, placeholder, maxLength, save }: EditableLineProps) {
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (draft === null || isSaving) return;
    setIsSaving(true);
    const result = await save(draft.trim()).catch(() => null);
    setIsSaving(false);
    if (!result?.success) {
      toast.error(result?.error ?? "Could not save. Check your connection and try again.");
      return;
    }
    setSaved(draft.trim());
    setDraft(null);
  }

  if (draft === null) {
    return (
      <div className="flex items-start justify-between gap-3">
        {saved
          ? <p className="diri-title min-w-0 text-pretty wrap-anywhere text-ink">{saved}</p>
          : <p className="diri-body min-w-0 text-ink-secondary">{empty}</p>}
        <Button type="button" variant="ghost" size="icon" aria-label={saved ? `Change ${what}` : `Write ${what}`} onClick={() => setDraft(saved)} className="-mt-1 -mr-2 shrink-0">
          <Pencil className="size-4" aria-hidden />
        </Button>
      </div>
    );
  }
  return (
    <form onSubmit={submit} className="space-y-3">
      <Input
        aria-label={label}
        autoFocus
        value={draft}
        maxLength={maxLength}
        autoComplete="off"
        enterKeyHint="done"
        placeholder={placeholder}
        onChange={(event) => setDraft(event.target.value)}
      />
      <div className="flex gap-2">
        <Button type="submit" disabled={isSaving} aria-busy={isSaving}>{isSaving && <DotLoader label="Saving" />} Save</Button>
        <Button type="button" variant="ghost" onClick={() => setDraft(null)} disabled={isSaving}>Cancel</Button>
      </div>
    </form>
  );
}
