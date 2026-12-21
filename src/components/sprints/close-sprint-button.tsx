"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { closeSprintAction } from "@/actions/sprints";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { ExperimentDecision } from "@/lib/validators";

const CHOICES: { value: ExperimentDecision; label: string; text: string }[] = [
  { value: "persist", label: "Persist", text: "It works. Run it again." },
  { value: "pause", label: "Pause", text: "Stop for now and keep what you learned." },
  { value: "pivot", label: "Pivot", text: "Change something and try again." },
];

interface CloseSprintButtonProps {
  sprintId: string;
  label?: string;
  className?: string;
}

/** Ends an experiment. It always asks for one decision, never a score. */
export function CloseSprintButton({ sprintId, label = "End experiment", className }: CloseSprintButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [decision, setDecision] = useState<ExperimentDecision | null>(null);
  const [note, setNote] = useState("");
  const [isPending, setIsPending] = useState(false);

  async function handleEnd() {
    if (!decision) return;
    setIsPending(true);
    try {
      const result = await closeSprintAction({ sprintId, decision, note: note.trim() || undefined });
      if (result.success) {
        toast.success("Decision saved");
        setOpen(false);
        router.push(decision === "pause" ? "/dashboard/sprint" : `/dashboard/start?from=${sprintId}`);
        router.refresh();
      } else {
        toast.error(result.error);
      }
    } catch {
      toast.error("Could not save. Check your connection and try again.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        variant="outline"
        className={cn("h-10 rounded-xl border-white/15 px-4 text-xs normal-case text-white", className)}
      >
        {label}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="border-white/10 bg-[#14141F] sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-white">What did you decide?</DialogTitle>
            <DialogDescription className="text-white/60">
              This ends the experiment. Your record stays.
            </DialogDescription>
          </DialogHeader>
          <div role="radiogroup" aria-label="Decision" className="space-y-2">
            {CHOICES.map((c) => (
              <button
                key={c.value}
                type="button"
                role="radio"
                aria-checked={decision === c.value}
                onClick={() => setDecision(c.value)}
                className={cn(
                  "w-full rounded-xl border p-4 text-left transition-colors",
                  decision === c.value
                    ? "border-action-emerald bg-action-emerald/10"
                    : "border-white/10 bg-white/5 hover:border-white/25"
                )}
              >
                <span className="block font-semibold text-white">{c.label}</span>
                <span className="block text-sm text-white/60">{c.text}</span>
              </button>
            ))}
          </div>
          <div className="space-y-2">
            <label htmlFor="learned" className="text-sm font-semibold text-white">
              What did you learn? <span className="font-normal text-white/50">Optional</span>
            </label>
            <Textarea
              id="learned"
              value={note}
              maxLength={280}
              rows={2}
              onChange={(e) => setNote(e.target.value)}
              className="resize-none rounded-xl border-white/10 bg-white/5 text-base text-white md:text-sm"
            />
          </div>
          <Button
            onClick={handleEnd}
            disabled={!decision || isPending}
            className="h-12 w-full rounded-xl bg-action-emerald normal-case text-[#09090b] hover:bg-action-emerald/90"
          >
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save decision"}
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
