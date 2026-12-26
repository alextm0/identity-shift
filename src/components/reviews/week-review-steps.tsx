"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { addDays } from "date-fns";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Share, X } from "lucide-react";
import { toast } from "sonner";
import { saveWeekReviewAction } from "@/actions/reviews";
import { FeelingMark } from "@/components/days/feeling-mark";
import { DotLoader } from "@/components/motion/dot-loader";
import { useSwipeSideways } from "@/components/motion/use-swipe-sideways";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { Textarea } from "@/components/ui/textarea";
import { OneChangeOption } from "@/lib/enums";
import { formatDay } from "@/lib/date-utils";
import { SPRING_SHEET } from "@/lib/motion/springs";
import { cn } from "@/lib/utils";
import type { LastChangeAnswer } from "@/lib/validators";
import type { WeekReview } from "@/queries/week-review";
import { localDay, localKey } from "@/use-cases/promise-days";
import { firstShareLine, isFirstShareLine, type WeekPromise } from "@/use-cases/week-review";
import { Figures } from "./figures";
import { changeText, oneChangeLabel } from "./change-text";
import { OneChangeSelector } from "./one-change-selector";

const MARKS: Record<WeekPromise["days"][number]["state"], string> = {
  kept: "bg-hue",
  missed: "border border-ink-muted",
  unknown: "border border-dashed border-ink-muted/60",
  open: "bg-fill-active",
  off: "bg-fill-hover",
  skipped: "border border-ink-muted/40 bg-fill-hover",
};

function Numbers({ record, kept, target }: Pick<WeekReview, "record" | "kept" | "target">) {
  return (
    <>
      <Figures
        label="The week in numbers"
        figures={[
          { label: "Promises kept", value: kept, unit: `of ${target}` },
          { label: "Days logged", value: record.daysLogged, unit: `of ${record.daysToLog}` },
          { label: "Average energy", value: record.energy?.toFixed(1) ?? "–", unit: "of 5" },
        ]}
      />
      {record.promises.length > 0 && (
        <ul className="diri-surface-2 divide-y divide-border rounded-2xl">
          {record.promises.map((promise) => {
            const count = promise.days.filter((day) => day.state === "kept").length;
            return (
              <li key={promise.id} data-hue={promise.color} className="flex items-center justify-between gap-4 px-4 py-3">
                <p className="diri-body min-w-0 wrap-anywhere text-ink">{promise.text}</p>
                <span role="img" aria-label={`${count} ${count === 1 ? "day" : "days"} ${promise.avoid ? "clean" : "kept"}`} className="flex shrink-0 gap-1">
                  {promise.days.map((day) => <span key={day.key} className={cn("size-4 rounded-[4px]", MARKS[day.state])} />)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

/** The week in the person's own words, with how they felt when they brought that in. */
function HowItWas({ record }: Pick<WeekReview, "record">) {
  const days = record.days.map((day) => ({
    key: day.key,
    words: [...new Set(day.feelings.flatMap((row) => row.feelings))],
    win: day.win,
    lines: [day.proof, day.noticed, day.note].filter((line): line is string => Boolean(line)),
  })).filter((day) => day.words.length > 0 || day.win || day.lines.length > 0);
  if (days.length === 0) {
    return (
      <p className="diri-body text-ink-secondary">
        You wrote nothing down this week. How do you remember it?{" "}
        <Link href="/dashboard/import" className="text-link underline-offset-2 hover:underline">Import from How We Feel</Link>
      </p>
    );
  }
  return (
    <ul className="diri-surface-2 divide-y divide-border rounded-2xl">
      {days.map((day) => (
        <li key={day.key} className="flex gap-4 px-4 py-3">
          <p className="diri-body w-9 shrink-0 text-ink-secondary">{formatDay(day.key, "EEE")}</p>
          <div className="min-w-0 space-y-1">
            {day.win && <p className="diri-body wrap-anywhere font-medium text-ink"><span className="sr-only">Win: </span>{day.win}</p>}
            {day.lines.map((line, i) => <p key={i} className="diri-body wrap-anywhere text-ink-secondary">{line}</p>)}
            {day.words.length > 0 && (
              <p className="diri-body flex items-center gap-2 text-ink-secondary"><FeelingMark words={day.words} />{day.words.join(", ")}</p>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

const ANSWERS: { value: LastChangeAnswer; label: string }[] = [
  { value: "yes", label: "Yes" }, { value: "partly", label: "Partly" }, { value: "no", label: "No" },
];

/** The review of one week, one question at a time. */
export function WeekReviewSteps({ week, kept, target, record, saved, before, isOver, isAhead }: WeekReview) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  // Which way the next step comes in from
  const [forwards, setForwards] = useState(true);
  const [lastChange, setLastChange] = useState<LastChangeAnswer | null>((saved?.lastChange as LastChangeAnswer | null) ?? null);
  const [oneChange, setOneChange] = useState(saved?.oneChange ?? "");
  const [ownWords, setOwnWords] = useState(saved?.changeText ?? "");
  // Null until they touch it, so it follows the change they pick
  const [line, setLine] = useState<string | null>(() => {
    if (saved?.shareLine == null) return null;
    const savedChange = saved.changeText?.trim() || (saved.oneChange === OneChangeOption.KEEP_SAME ? null : oneChangeLabel(saved.oneChange));
    return isFirstShareLine(saved.shareLine, savedChange) ? null : saved.shareLine;
  });
  const [isSaving, startSaving] = useTransition();
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    if (!moved.current) return;
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [step]);

  const stays = oneChange === OneChangeOption.KEEP_SAME;
  const change = !oneChange ? null : ownWords.trim() || (stays ? null : oneChangeLabel(oneChange));
  const shareLine = line ?? firstShareLine({ kept, target, change, isOver });

  const steps: { title: string; hint?: string; ready: boolean; body: ReactNode }[] = [
    { title: "What the record says", ready: true, body: <Numbers record={record} kept={kept} target={target} /> },
    { title: "How it was", ready: true, body: <HowItWas record={record} /> },
    ...(before ? [{
      title: "Did your last change happen?",
      ready: lastChange !== null,
      body: (
        <div className="space-y-5">
          <p className="diri-title wrap-anywhere text-ink">{changeText(before)}</p>
          <Segmented label="Did it happen" value={lastChange} options={ANSWERS} onChange={setLastChange} />
        </div>
      ),
    }] : []),
    {
      title: isOver ? "One change for this week" : "One change for next week",
      hint: "Pick exactly one. A bad week does not need a new plan.",
      ready: Boolean(oneChange),
      body: (
        <div className="space-y-5">
          <OneChangeSelector labelledBy="review-step" value={oneChange} onChange={setOneChange} />
          {oneChange && (
            <div className="space-y-2">
              <Label htmlFor="own-words" className="block">
                {stays ? "What do you want to keep?" : "What will you do, in your own words?"} <span className="font-normal text-ink-muted">Optional</span>
              </Label>
              <Input id="own-words" value={ownWords} maxLength={160} autoComplete="off" onChange={(event) => setOwnWords(event.target.value)} />
              {change && (
                <p className="diri-caption text-ink-secondary">{isAhead ? "It shows on Today from Sunday." : "This stays on Today until Sunday."}</p>
              )}
            </div>
          )}
        </div>
      ),
    },
    {
      title: "One line for someone you trust",
      hint: "Sending it is optional. It helps when somebody knows.",
      ready: true,
      body: (
        <Textarea aria-label="One line for someone you trust" value={shareLine} maxLength={400} rows={3} onChange={(event) => setLine(event.target.value)} />
      ),
    },
  ];
  const { title, hint, ready, body } = steps[step];
  const isLast = step === steps.length - 1;

  function go(to: number) {
    moved.current = true;
    setForwards(to > step);
    setStep(to);
  }

  // The buttons below do the same. An unanswered question cannot be swiped past.
  const swipe = useSwipeSideways({
    left: !isLast && ready ? () => go(step + 1) : undefined,
    right: step > 0 ? () => go(step - 1) : undefined,
    farEnough: 72,
  });

  function save() {
    startSaving(async () => {
      const result = await saveWeekReviewAction({
        week, oneChange: oneChange as OneChangeOption, changeText: ownWords, lastChange: before ? lastChange : null, shareLine,
      }).catch(() => null);
      if (!result) {
        toast.error("Could not save the review. Check your connection and try again.");
        return;
      }
      if (!result.success) {
        toast.error(result.error ?? "Could not save the review.");
        return;
      }
      toast.success("Review saved");
      router.push("/dashboard/weekly");
    });
  }

  async function send() {
    try {
      if (navigator.share) await navigator.share({ text: shareLine });
      else {
        await navigator.clipboard.writeText(shareLine);
        toast.success("Copied. Paste it in a message.");
      }
    } catch (problem) {
      // They closed the sheet: nothing was sent, so stay here
      if (problem instanceof DOMException && problem.name === "AbortError") return;
      toast.error("Your browser blocked it. Copy the line yourself.");
      return;
    }
    save();
  }

  return (
    <div className="space-y-6">
      <header className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <p className="diri-body text-ink-secondary">
            Your week, {formatDay(localKey(addDays(localDay(week), -6)), "MMMM d")} to {formatDay(week, "MMMM d")}
          </p>
          <Button asChild variant="ghost" size="icon" className="-my-2.5 -mr-2.5 shrink-0">
            <Link href="/dashboard/weekly" aria-label="Leave the review">
              <X className="size-5" strokeWidth={1.75} aria-hidden />
            </Link>
          </Button>
        </div>
        <div role="img" aria-label={`Step ${step + 1} of ${steps.length}`} className="flex gap-1.5">
          {steps.map((s, i) => (
            <span key={s.title} className={cn("h-1 flex-1 rounded-full transition-colors duration-280", i <= step ? "bg-primary" : "bg-fill-active")} />
          ))}
        </div>
      </header>

      <motion.div style={{ x: swipe.x }} {...swipe.handlers} className="touch-pan-y touch-pinch-zoom">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.section
            key={title}
            initial={{ opacity: 0, x: forwards ? 24 : -24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.08 } }}
            transition={SPRING_SHEET}
            aria-labelledby="review-step"
            className="min-h-64 space-y-5"
          >
            <div>
              <h1 id="review-step" ref={heading} tabIndex={-1} className="diri-display text-pretty text-ink outline-none">{title}</h1>
              {hint && <p className="diri-body mt-1 text-ink-secondary">{hint}</p>}
            </div>
            {body}
          </motion.section>
        </AnimatePresence>
      </motion.div>

      <div className="flex items-center gap-2">
        {step > 0 && (
          <Button variant="ghost" size="lg" onClick={() => go(step - 1)} disabled={isSaving}>
            <ArrowLeft className="size-4" aria-hidden /> Back
          </Button>
        )}
        {isLast ? (
          <>
            <Button variant="outline" size="lg" className="ml-auto" onClick={send} disabled={isSaving}><Share className="size-4" aria-hidden /> Send</Button>
            <Button size="lg" onClick={save} disabled={isSaving} aria-busy={isSaving}>
              {isSaving && <DotLoader label="Saving" />} Save
            </Button>
          </>
        ) : (
          <Button size="lg" className="ml-auto min-w-28" onClick={() => go(step + 1)} disabled={!ready}>Next</Button>
        )}
      </div>
    </div>
  );
}
