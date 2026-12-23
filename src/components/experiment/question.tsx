"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { setQuestionAction } from "@/actions/sprints";
import { DotLoader } from "@/components/motion/dot-loader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** What the experiment is meant to find out. */
export function Question({ sprintId, initial }: { sprintId: string; initial: string }) {
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (draft === null || isSaving) return;
    setIsSaving(true);
    const result = await setQuestionAction({ sprintId, question: draft.trim() }).catch(() => null);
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
          : <p className="diri-body min-w-0 text-ink-secondary">No question yet. What do you want to find out?</p>}
        <Button type="button" variant="ghost" size="icon" aria-label={saved ? "Change the question" : "Write the question"} onClick={() => setDraft(saved)} className="-mt-1 -mr-2 shrink-0">
          <Pencil className="size-4" aria-hidden />
        </Button>
      </div>
    );
  }
  return (
    <form onSubmit={save} className="space-y-3">
      <Input
        aria-label="What do you want to find out?"
        autoFocus
        value={draft}
        maxLength={200}
        autoComplete="off"
        enterKeyHint="done"
        placeholder="Do I sleep better when I read at night?"
        onChange={(event) => setDraft(event.target.value)}
      />
      <div className="flex gap-2">
        <Button type="submit" disabled={isSaving} aria-busy={isSaving}>{isSaving && <DotLoader label="Saving" />} Save</Button>
        <Button type="button" variant="ghost" onClick={() => setDraft(null)} disabled={isSaving}>Cancel</Button>
      </div>
    </form>
  );
}
