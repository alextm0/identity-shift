"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { DailyAuditSchema, type DailyAuditData, BlockerTag } from "@/lib/validators";
import { saveDailyAuditAction, deleteDailyLogAction } from "@/actions/daily-logs";
import { PageHeader } from "@/components/layout/page";
import { NotStartedCard } from "@/components/today/not-started-card";
import { DotLoader } from "@/components/motion/dot-loader";
import { FluidHoverItem, FluidHoverList } from "@/components/motion/fluid-hover-list";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { SPRING_FAST } from "@/lib/motion/springs";
import { wordsForToday, type GoalChoice } from "@/use-cases/year";
import { SprintWithDetails, SprintGoal, SprintPromise, DailyLogWithRelations } from "@/lib/types";
import { useRouter } from "next/navigation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { isPromiseScheduledForDay } from "@/lib/scoring";
import { playSound, prepareSound } from "@/lib/sound/player";
import { useMemo, useEffect, useState, useRef } from "react";
import { Controller } from "react-hook-form";
import { Check, Trash2 } from "lucide-react";
import { motion } from "framer-motion";
import Link from "next/link";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

const FIELD_TITLE = "diri-title block text-ink";
const OPTIONAL = <span className="diri-body font-normal text-ink-muted">Optional</span>;

/** Keeps a field that gets focus clear of the save bar and the tab bar on a phone. */
const CLEAR_OF_BARS = "max-md:scroll-mb-44";

interface DailyLogFormProps {
  activeSprint?: SprintWithDetails;
  /** An experiment whose first day is still ahead, when none is running. */
  upcomingSprint?: Pick<SprintWithDetails, 'name' | 'startDate'>;
  initialData?: DailyLogWithRelations;
  targetDate?: Date;
  timeZone: string;
  /** The goals of the year this experiment serves. */
  yearGoals?: GoalChoice[];
  sounds: boolean;
}

export function DailyLogForm({ activeSprint, upcomingSprint, initialData, targetDate, timeZone, yearGoals = [], sounds }: DailyLogFormProps) {
  const [isPending, setIsPending] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(initialData?.updatedAt ? new Date(initialData.updatedAt) : null);
  const [savedLogId, setSavedLogId] = useState<string | undefined>(initialData?.id);

  const router = useRouter();

  const today = useMemo(() => {
    if (initialData?.date) return new Date(initialData.date);
    if (targetDate) return new Date(targetDate);
    return new Date();
  }, [initialData?.date, targetDate]);

  // Filter scheduled promises for today
  const goals = useMemo(() => activeSprint?.goals || [], [activeSprint?.goals]);

  const scheduledPromises = useMemo(() => goals.flatMap((goal) =>
    goal.promises?.filter((p: SprintPromise) => p.type === 'weekly' || isPromiseScheduledForDay(p.scheduleDays, today)).map((p: SprintPromise) => ({ ...p, yearGoal: yearGoals.find((g) => g.id === goal.goalId)?.text })) || []
  ), [goals, today, yearGoals]);
  const words = wordsForToday(yearGoals, today);

  const form = useForm<DailyAuditData>({
    resolver: zodResolver(DailyAuditSchema),
    defaultValues: {
      date: today,
      mainGoalId: initialData?.mainGoalId || (goals.length > 0 ? goals[0].id : undefined),
      energy: initialData?.energy ?? null,
      proof: initialData?.proof || "",
      noticed: initialData?.noticed || "",
      blockerTag: (initialData?.blockerTag as BlockerTag) || null,
      note: initialData?.note || "",
      // Every promise due today starts as not kept; saved answers win
      promiseCompletions: Object.fromEntries([
        ...scheduledPromises.map((p) => [p.id, false]),
        ...(initialData?.promiseLogs ?? []).map((log) => [log.promiseId, log.completed]),
      ]) as Record<string, boolean>,
    },
  });

  const saveLockRef = useRef<boolean>(false);
  // Initialize previousDataRef with the CURRENT default values to prevent on-mount auto-save
  const previousDataRef = useRef<string>(JSON.stringify(form.getValues()));
  const saveTimeoutRef = useRef<NodeJS.Timeout | undefined>(undefined);
  const isMountedRef = useRef<boolean>(true);

  // Auto-save logic hooks
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const watchedData = form.watch();

  // Determine if we have a persisted ID
  const currentLogId = savedLogId || initialData?.id;
  const isNewEntry = !currentLogId;

  // Track changes for auto-save
  useEffect(() => {
    // AUTO-SAVE RULE: Only auto-save if the entry ALREADY EXISTS (was manually created or loaded).
    // This prevents accidental creation of logs just by visiting the page.
    if (isNewEntry) return;

    // Don't auto-save if manual submission is pending or already saving or if no active data
    if (!activeSprint || goals.length === 0 || isPending || isSaving) return;

    // Only auto-save if we have the minimum required data
    if (!watchedData.mainGoalId) return;

    // Compare stringified data to detect actual changes
    const currentDataString = JSON.stringify(watchedData);
    if (currentDataString === previousDataRef.current) return;

    // Clear any existing timeout
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    // Set new timeout for auto-save
    saveTimeoutRef.current = setTimeout(async () => {
      // Atomic check-and-set lock to prevent race condition
      if (saveLockRef.current || isPending || isSaving) return;
      saveLockRef.current = true;

      // Check if component is still mounted before setting state
      if (!isMountedRef.current) {
        saveLockRef.current = false;
        return;
      }

      setIsSaving(true);
      try {
        const result = await saveDailyAuditAction(watchedData as DailyAuditData);
        if (!result.success) throw new Error(result.error);

        // Only update state if component is still mounted
        if (isMountedRef.current) {
          setLastSaved(new Date());
          setSaveFailed(false);
          previousDataRef.current = currentDataString;
        }
      } catch (e) {
        console.error("Auto-save failed", e);
        if (isMountedRef.current) setSaveFailed(true);
      } finally {
        // Only update state if component is still mounted
        if (isMountedRef.current) {
          setIsSaving(false);
        }
        saveLockRef.current = false;
      }
    }, 2000);

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [watchedData, isPending, isSaving, activeSprint, goals.length, isNewEntry]);

  const title = today.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });

  // Handle early returns AFTER hooks
  if (!activeSprint && upcomingSprint) {
    return (
      <>
        <PageHeader title={title} />
        <NotStartedCard name={upcomingSprint.name} startDate={upcomingSprint.startDate} />
      </>
    );
  }

  if (!activeSprint || goals.length === 0) {
    return (
      <>
        <PageHeader title={title} />
        <section className="diri-surface-2 rounded-2xl p-5">
          <h2 className="diri-title text-ink">There is nothing to log yet</h2>
          <p className="diri-body mt-0.5 mb-4 text-ink-secondary">
            {activeSprint
              ? "This experiment has no promises yet. Add one with Edit on the Experiment page."
              : "Start an experiment first."}
          </p>
          <Button asChild size="lg" className="w-full sm:w-auto">
            <Link href={activeSprint ? "/dashboard/sprint" : "/dashboard/start"}>
              {activeSprint ? "Go to the experiment" : "Start an experiment"}
            </Link>
          </Button>
        </section>
      </>
    );
  }

  async function onSubmit(data: DailyAuditData) {
    // Acquire lock to prevent concurrent auto-save
    if (saveLockRef.current) return;
    saveLockRef.current = true;
    if (sounds) prepareSound();

    setIsPending(true);
    try {
      const result = await saveDailyAuditAction(data);
      if (result.success) {
        if (sounds) playSound("dayDone");
        if (result.data?.id) {
          setSavedLogId(result.data.id);
        }
        setLastSaved(new Date());
        setSaveFailed(false);
        // Update reference to prevent immediate auto-save trigger on state change
        previousDataRef.current = JSON.stringify(data);
        toast.success("Day saved");
        router.refresh();
        router.push("/dashboard");
      } else {
        toast.error(result.error || "Could not save your day");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save your day");
      console.error(error);
    } finally {
      setIsPending(false);
      saveLockRef.current = false;
    }
  }

  async function handleDelete() {
    if (!currentLogId) return;

    setIsDeleting(true);
    try {
      const result = await deleteDailyLogAction(currentLogId);
      if (result.success) {
        setSavedLogId(undefined); // Clear ID
        toast.success("Day deleted");
        router.push("/dashboard");
        router.refresh();
      } else {
        toast.error(result.error || "Could not delete this day");
        setIsDeleting(false);
      }
    } catch (error) {
      toast.error("Could not delete this day");
      console.error(error);
      setIsDeleting(false);
    }
  }

  const completions = form.watch("promiseCompletions") || {};
  const keptCount = scheduledPromises.filter((p) => completions[p.id]).length;
  const totalCount = scheduledPromises.length;

  return (
    <>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 md:space-y-8">
        <div className="flex items-start justify-between gap-2">
          <PageHeader
            title={title}
            description={
              <span aria-live="polite" className="tabular-nums">
                {isSaving ? "Saving..." : saveFailed ? (
                  <span className="text-status-danger-ink">Your last changes aren’t saved. Save again before you leave.</span>
                ) : lastSaved ? `Saved ${lastSaved.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone })}` : "Not saved yet"}
              </span>
            }
          />
          {/* Only when there is a saved day to delete */}
          {currentLogId && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Delete this day"
              className="-mt-1 -mr-2.5"
              onClick={() => setShowDeleteConfirm(true)}
              disabled={isPending || isSaving || isDeleting}
            >
              <Trash2 className="size-4" strokeWidth={1.75} aria-hidden />
            </Button>
          )}
        </div>

        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className={FIELD_TITLE}>Did you keep it?</h2>
            <p className="diri-caption tabular-nums text-ink-secondary">{keptCount} of {totalCount} kept</p>
          </div>

          {scheduledPromises.length > 0 ? (
            <FluidHoverList pillRadius={8} className="diri-surface-2 space-y-0.5 rounded-2xl p-1.5">
              {scheduledPromises.map((promise) => (
                <Controller
                  key={promise.id}
                  control={form.control}
                  name={`promiseCompletions.${promise.id}`}
                  render={({ field }) => (
                    <FluidHoverItem
                      as="button"
                      type="button"
                      role="checkbox"
                      aria-checked={!!field.value}
                      onClick={() => field.onChange(!field.value)}
                      className={cn("diri-body diri-focus flex min-h-13 w-full items-center gap-3 rounded-lg px-2.5 py-2.5 text-left active:bg-fill-pressed", CLEAR_OF_BARS)}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "flex size-6 shrink-0 items-center justify-center rounded-md border transition-colors duration-140",
                          field.value ? "border-status-active bg-status-active text-status-active-fg" : "border-ink-muted"
                        )}
                      >
                        <Check
                          className={cn("size-4 transition-[opacity,scale] duration-140 ease-diri", !field.value && "scale-50 opacity-0")}
                          strokeWidth={2.5}
                        />
                      </span>
                      <span className="min-w-0 flex-1 wrap-anywhere text-ink">
                        {promise.text}
                        {promise.yearGoal && <span className="diri-caption block text-ink-secondary">For: {promise.yearGoal}</span>}
                      </span>
                      <span
                        aria-hidden
                        className={cn("diri-caption w-14 shrink-0 text-right transition-colors duration-140", field.value ? "text-status-active-ink" : "text-ink-muted")}
                      >
                        {field.value ? "Kept" : "Not kept"}
                      </span>
                    </FluidHoverItem>
                  )}
                />
              ))}
            </FluidHoverList>
          ) : (
            <p className="diri-body text-ink-secondary">Nothing planned for this day.</p>
          )}
          {words && <p className="diri-body wrap-anywhere text-ink-secondary"><span className="text-ink-muted">You said: </span>“{words.why}”</p>}
        </section>

        <div className="space-y-2">
          <label htmlFor="proof" className={FIELD_TITLE}>What is the proof? {OPTIONAL}</label>
          <Textarea id="proof" {...form.register("proof")} maxLength={280} rows={2} placeholder="One line on what you did" className={cn("resize-none", CLEAR_OF_BARS)} />
        </div>
        <div className="space-y-2">
          <label htmlFor="noticed" className={FIELD_TITLE}>What did you notice? {OPTIONAL}</label>
          <Textarea id="noticed" {...form.register("noticed")} maxLength={280} rows={2} placeholder="Anything: what helped, what got in the way" className={cn("resize-none", CLEAR_OF_BARS)} />
        </div>

        {/* Only a question when there is more than one goal */}
        {goals.length > 1 && (
          <div className="space-y-2">
            <p className={FIELD_TITLE}>Main focus</p>
            <Controller
              control={form.control}
              name="mainGoalId"
              render={({ field }) => (
                <Select onValueChange={field.onChange} value={field.value}>
                  <SelectTrigger aria-label="Main focus" className={cn("w-full", CLEAR_OF_BARS)}>
                    <SelectValue placeholder="Pick today's focus" />
                  </SelectTrigger>
                  <SelectContent className="max-w-[var(--radix-select-trigger-width)]">
                    {goals.map((g: SprintGoal) => (
                      <SelectItem key={g.id} value={g.id}>{g.goalText}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
        )}

        <div className="space-y-2">
          <p id="energy-label" className={FIELD_TITLE}>Energy today {OPTIONAL}</p>
          <Controller
            control={form.control}
            name="energy"
            render={({ field }) => (
              <div role="group" aria-labelledby="energy-label" className="diri-surface-2 grid grid-cols-5 gap-0.5 rounded-xl p-0.5">
                {[1, 2, 3, 4, 5].map((i) => {
                  const chosen = field.value === i;
                  return (
                    <button
                      key={i}
                      type="button"
                      aria-label={`Energy ${i} of 5`}
                      aria-pressed={chosen}
                      onClick={() => field.onChange(chosen ? null : i)}
                      className={cn(
                        "diri-body diri-focus relative h-[var(--control-h)] rounded-lg tabular-nums transition-colors duration-140",
                        chosen ? "text-ink" : "text-ink-secondary hover:text-ink",
                        CLEAR_OF_BARS
                      )}
                    >
                      {chosen && (
                        <motion.span layoutId="energy" transition={SPRING_FAST} aria-hidden className="absolute inset-0 rounded-lg bg-fill-active" />
                      )}
                      <span className="relative">{i}</span>
                    </button>
                  );
                })}
              </div>
            )}
          />
          <div className="diri-caption flex justify-between text-ink-muted">
            <span>Low</span>
            <span>High</span>
          </div>
        </div>

        <div className="space-y-2">
          <p className={FIELD_TITLE}>What got in the way? {OPTIONAL}</p>
          <Controller
            control={form.control}
            name="blockerTag"
            render={({ field }) => (
              <Select
                onValueChange={(val) => field.onChange(val !== "NONE" ? val as BlockerTag : undefined)}
                value={field.value || "NONE"}
              >
                <SelectTrigger aria-label="What got in the way" className={cn("w-full", CLEAR_OF_BARS)}>
                  <SelectValue placeholder="Nothing" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">Nothing</SelectItem>
                  <SelectItem value={BlockerTag.ENERGY}>Energy</SelectItem>
                  <SelectItem value={BlockerTag.TIME}>Time</SelectItem>
                  <SelectItem value={BlockerTag.MOTIVATION}>Motivation</SelectItem>
                  <SelectItem value={BlockerTag.EXTERNAL}>External</SelectItem>
                </SelectContent>
              </Select>
            )}
          />
        </div>

        {/* Notes: replaced by proof and noticed, still editable on older days */}
        {initialData?.note && (
          <div className="space-y-2">
            <label htmlFor="note" className={FIELD_TITLE}>Notes {OPTIONAL}</label>
            <Textarea id="note" {...form.register("note")} maxLength={140} rows={2} className={cn("resize-none", CLEAR_OF_BARS)} />
          </div>
        )}

        {/* Save stays in reach: it floats above the phone tabs, and beside them once they fold */}
        <div className="pointer-events-none sticky bottom-[calc(var(--tabs-h)+0.75rem)] z-30 transition-[translate,padding] duration-280 ease-diri max-md:-mx-1 max-md:-mb-6 max-md:tabs-folded:translate-y-18 max-md:tabs-folded:pl-19 md:static">
          <Button type="submit" size="lg" disabled={isPending} aria-busy={isPending} className="pointer-events-auto w-full max-md:h-12 max-md:rounded-full max-md:shadow-2 max-md:disabled:opacity-100 md:w-auto">
            {isPending && <DotLoader label="Saving" />}
            Save my day
          </Button>
        </div>
      </form>

      <ConfirmDialog
        open={showDeleteConfirm}
        onOpenChange={setShowDeleteConfirm}
        title="Delete this day?"
        description="This cannot be undone."
        confirmText="Delete"
        variant="destructive"
        onConfirm={handleDelete}
        isLoading={isDeleting}
      />
    </>
  );
}
