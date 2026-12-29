"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { closeSprintAction } from "@/actions/sprints";
import { timerInTheWay } from "@/components/today/use-focus-timer";
import { DotLoader } from "@/components/motion/dot-loader";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { SPRING_FAST } from "@/lib/motion/springs";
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
  variant?: "default" | "outline";
  className?: string;
}

/** Ends an experiment. It always asks for one decision, never a score. */
export function CloseSprintButton({ sprintId, label = "End experiment", variant = "outline", className }: CloseSprintButtonProps) {
  const router = useRouter();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [decision, setDecision] = useState<ExperimentDecision | null>(null);
  const [note, setNote] = useState("");
  const [isPending, setIsPending] = useState(false);

  /** Runs `then`, or says which timer has to be stopped first. */
  function withoutTimer(then: () => void) {
    const problem = timerInTheWay();
    if (problem) toast.error(problem);
    else then();
  }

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
      <Button onClick={() => withoutTimer(() => setOpen(true))} variant={variant} className={className}>
        {label}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>What did you decide?</DialogTitle>
            <DialogDescription>This ends the experiment. Your record stays. What you have not marked today shows as skipped, not missed.</DialogDescription>
          </DialogHeader>
          <div role="radiogroup" aria-label="Decision" className="-mx-3 flex flex-col gap-0.5">
            {CHOICES.map((c) => {
              const checked = decision === c.value;
              return (
                <label
                  key={c.value}
                  className={cn(
                    "relative isolate flex cursor-pointer gap-3 rounded-lg px-3 py-2.5 transition-colors duration-140",
                    "has-focus-visible:outline-2 has-focus-visible:outline-focus",
                    !checked && "hover:bg-fill-hover"
                  )}
                >
                  <input
                    type="radio"
                    name={id}
                    value={c.value}
                    checked={checked}
                    onChange={() => setDecision(c.value)}
                    className="sr-only"
                  />
                  {checked && (
                    <motion.span
                      layoutId={id}
                      transition={SPRING_FAST}
                      aria-hidden
                      className="absolute inset-0 -z-10 rounded-lg bg-fill-active"
                    />
                  )}
                  <span
                    aria-hidden
                    className={cn(
                      "mt-1 flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors duration-140",
                      checked ? "border-primary bg-primary" : "border-ink-muted"
                    )}
                  >
                    {checked && <span className="size-1.5 rounded-full bg-primary-foreground" />}
                  </span>
                  <span>
                    <span className="diri-body block text-ink">{c.label}</span>
                    <span className="diri-caption block text-ink-secondary">{c.text}</span>
                  </span>
                </label>
              );
            })}
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="learned" className="diri-body block font-medium text-ink">
              What did you learn? <span className="font-normal text-ink-muted">Optional</span>
            </label>
            <Textarea
              id="learned"
              value={note}
              maxLength={280}
              rows={2}
              onChange={(e) => setNote(e.target.value)}
              className="resize-none"
            />
          </div>
          <DialogFooter>
            <Button onClick={() => withoutTimer(handleEnd)} disabled={!decision || isPending} aria-busy={isPending}>
              {isPending && <DotLoader label="Saving" />}
              Save decision
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
