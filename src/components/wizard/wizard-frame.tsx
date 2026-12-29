"use client";

import { useEffect, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import { DotLoader } from "@/components/motion/dot-loader";
import { Page } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SPRING_SHEET } from "@/lib/motion/springs";
import { cn } from "@/lib/utils";

interface WizardFrameProps {
  /** What it is, for people who can't see it: "Yearly plan". */
  label: string;
  /** What each step is called, in order. */
  steps: readonly string[];
  /** From 1. */
  step: number;
  onStep: (step: number) => void;
  /** The button on the last step. */
  doneLabel: string;
  onDone: () => void;
  isFinishing: boolean;
  exit: { title: string; description: string; onExit: () => Promise<void> };
  /** What went wrong, above the buttons. */
  notice?: ReactNode;
  children: ReactNode;
}

/**
 * The frame of every guided flow. No step has to be done before the next one: the bars at the top go anywhere,
 * and nothing waits for the server.
 */
export function WizardFrame({ label, steps, step, onStep, doneLabel, onDone, isFinishing, exit, notice, children }: WizardFrameProps) {
  const [isLeaving, setIsLeaving] = useState(false);
  const isLast = step === steps.length;

  // Steps slide the way you go. The first one is simply there.
  const [shown, setShown] = useState({ step, direction: 0 });
  if (shown.step !== step) setShown({ step, direction: step > shown.step ? 1 : -1 });

  // A step begins at its title, also when the one before it was scrolled down.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);

  return (
    <Page className="flex min-h-full flex-1 max-md:min-h-[calc(100svh-3rem)] flex-col gap-8">
      <div data-own-bar className="flex items-center gap-3">
        <nav aria-label={label} className="flex-1">
          <ol className="flex">
            {steps.map((name, i) => (
              <li key={name} className="flex-1">
                <button
                  type="button"
                  aria-label={`Step ${i + 1} of ${steps.length}: ${name}`}
                  aria-current={i + 1 === step ? "step" : undefined}
                  disabled={isFinishing}
                  onClick={() => onStep(i + 1)}
                  className="diri-focus group flex h-11 w-full items-center rounded-lg px-0.5"
                >
                  <span
                    className={cn(
                      "h-1.5 w-full rounded-full transition-[background-color,scale] duration-280 group-hover:scale-y-150",
                      i + 1 === step ? "scale-y-150 bg-primary" : i + 1 < step ? "bg-primary/45" : "bg-fill-active"
                    )}
                  />
                </button>
              </li>
            ))}
          </ol>
        </nav>
        <Button variant="secondary" size="icon" aria-label="Exit" onClick={() => setIsLeaving(true)} disabled={isFinishing} className="size-11 rounded-full">
          <X className="size-5" strokeWidth={1.75} aria-hidden />
        </Button>
      </div>

      <motion.div
        key={step}
        initial={shown.direction === 0 ? false : { opacity: 0, x: 16 * shown.direction }}
        animate={{ opacity: 1, x: 0 }}
        transition={SPRING_SHEET}
        className="flex flex-col gap-8"
      >
        {children}
      </motion.div>

      {notice}

      {/* On a phone it stays above the thumb while the step scrolls. */}
      {/* eslint-disable-next-line ff/no-negative-margins -- the sticky bar reaches the edges of the page */}
      <div className="flex items-center gap-3 border-t border-border bg-surface-1 pt-4 max-md:sticky max-md:bottom-0 max-md:z-10 max-md:-mx-4 max-md:-mb-6 max-md:mt-auto max-md:px-4 max-md:pb-[calc(1rem+env(safe-area-inset-bottom))] max-md:pt-3 sm:max-md:-mx-6 sm:max-md:px-6">
        {step > 1 && (
          <Button variant="outline" size="lg" onClick={() => onStep(step - 1)} disabled={isFinishing}>
            <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
            Back
          </Button>
        )}
        <Button size="lg" onClick={isLast ? onDone : () => onStep(step + 1)} disabled={isFinishing} className="max-md:flex-1 md:ml-auto md:min-w-32">
          {isFinishing && <DotLoader label="Saving" />}
          {isLast ? doneLabel : "Next"}
          {isLast ? !isFinishing && <Check className="size-4" aria-hidden /> : <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />}
        </Button>
      </div>

      <ConfirmDialog
        open={isLeaving}
        onOpenChange={setIsLeaving}
        title={exit.title}
        description={exit.description}
        confirmText="Exit"
        cancelText="Stay here"
        onConfirm={exit.onExit}
      />
    </Page>
  );
}
