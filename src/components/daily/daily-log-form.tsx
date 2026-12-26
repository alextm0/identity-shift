"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { BlockerTag } from "@/lib/blockers";
import { DailyAuditSchema, MAX_WIN, type DailyAuditData } from "@/lib/validators";
import { saveDailyAuditAction, deleteDailyLogAction } from "@/actions/daily-logs";
import { PageHeader } from "@/components/layout/page";
import { BlockerPicker } from "./blocker-picker";
import { EnergyPicker } from "./energy-picker";
import { isAvoid } from "@/use-cases/commitments";
import { askedOnDay } from "@/use-cases/day";
import { isDayOff } from "@/use-cases/days-off";
import { dayKey } from "@/lib/date-utils";
import { DotLoader } from "@/components/motion/dot-loader";
import { FluidHoverItem, FluidHoverList } from "@/components/motion/fluid-hover-list";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { wordsForToday, type GoalChoice } from "@/use-cases/year";
import { SprintWithDetails, SprintGoal, DailyLogWithRelations } from "@/lib/types";
import { useRouter } from "next/navigation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import Link from "next/link";
import { playSound, prepareSound } from "@/lib/sound/player";
import { useCallback, useMemo, useEffect, useState, useRef } from "react";
import { Controller } from "react-hook-form";
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

const FIELD_TITLE = "diri-title block text-ink";
const OPTIONAL = <span className="diri-body font-normal text-ink-muted">Optional</span>;

/** Keeps a field that gets focus clear of the save bar and the tab bar on a phone. */
const CLEAR_OF_BARS = "max-md:scroll-mb-44";

/** What the person writes or picks, apart from the ticks. */
const WRITTEN = ["energy", "blockerTag", "win", "proof", "noticed", "note"] as const;

export interface DayLink {
  href: string;
  label: string;
}

const TODAY: DayLink = { href: "/dashboard", label: "Today" };

interface DailyLogFormProps {
  /** The experiment that ran on this day. A day can also be written without one. */
  activeSprint?: SprintWithDetails;
  /** Those that ended on this day, when the next one started on it. */
  endedSprints?: SprintWithDetails[];
  initialData?: DailyLogWithRelations;
  targetDate?: Date;
  timeZone: string;
  /** The goals of the year this experiment serves. */
  yearGoals?: GoalChoice[];
  /** Whether saving the day makes a sound. */
  sounds?: boolean;
  /** Where the person came from, and goes back to. */
  back?: DayLink;
  before?: DayLink;
  after?: DayLink;
}

export function DailyLogForm({ activeSprint, endedSprints, initialData, targetDate, timeZone, yearGoals = [], sounds = false, back = TODAY, before, after }: DailyLogFormProps) {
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

  const [answers] = useState(() => initialData?.promiseLogs ?? []); // as the page opened, so no row changes hands while it is open
  const scheduledPromises = useMemo(() => askedOnDay([...(activeSprint ? [activeSprint] : []), ...(endedSprints ?? [])], dayKey(today), answers)
    .map((p) => ({ ...p, yearGoal: yearGoals.find((g) => g.id === p.goalId)?.text })), [activeSprint, endedSprints, answers, today, yearGoals]);
  const words = wordsForToday(yearGoals, today);
  const dayOff = isDayOff(activeSprint?.daysOff, dayKey(today));

  const form = useForm<DailyAuditData>({
    resolver: zodResolver(DailyAuditSchema),
    defaultValues: {
      date: today,
      mainGoalId: goals.find((g) => g.id === initialData?.mainGoalId)?.id ?? goals[0]?.id ?? null,
      energy: initialData?.energy ?? null,
      win: initialData?.win || "",
      proof: initialData?.proof || "",
      noticed: initialData?.noticed || "",
      blockerTag: (initialData?.blockerTag as BlockerTag) || null,
      note: initialData?.note || "",
      // Something to do starts as not kept, something to avoid as avoided; saved answers win
      promiseCompletions: Object.fromEntries([
        ...scheduledPromises.map((p) => [p.id, isAvoid(p)]),
        ...(initialData?.promiseLogs ?? []).map((log) => [log.promiseId, log.completed]),
      ]) as Record<string, boolean>,
    },
  });

  // Finishing a day makes a sound, changing a day that has words or an energy does not
  const heard = sounds && !(initialData && (initialData.energy !== null || initialData.win || initialData.proof || initialData.noticed || initialData.note || initialData.blockerTag));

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

  // The form as it is saved, as far as this page knows: as it opened, and then as it last sent it
  const [saved] = useState(() => ({ ...form.getValues(), promiseCompletions: { ...form.getValues("promiseCompletions") } }));

  /**
   * Only what the person changed is sent: the page may be older than what is saved, for example after a tap on Today
   * in another tab, and the rest would take that back.
   */
  const changedOnly = useCallback((data: DailyAuditData): DailyAuditData => {
    const words = Object.fromEntries(WRITTEN.filter((key) => data[key] !== saved[key]).map((key) => [key, data[key]]));
    const alsoOf = (id: string) => scheduledPromises.find((p) => p.id === id)?.also ?? [];
    // The other parts have no row of their own: they only ever change with the one that has
    const others = new Set(scheduledPromises.flatMap((p) => p.also));
    const ticks = Object.fromEntries(Object.entries(data.promiseCompletions).filter(([id, tick]) => !others.has(id) && tick !== saved.promiseCompletions[id])
      .flatMap(([id, tick]) => [id, ...alsoOf(id)].map((one) => [one, tick])));
    return { date: data.date, mainGoalId: data.mainGoalId, ...words, promiseCompletions: ticks };
  }, [saved, scheduledPromises]);

  /** After a save has worked, what it sent is not sent again. */
  const remember = useCallback(({ promiseCompletions, ...words }: DailyAuditData) => {
    Object.assign(saved, words);
    Object.assign(saved.promiseCompletions, promiseCompletions);
  }, [saved]);

  // Determine if we have a persisted ID
  const currentLogId = savedLogId || initialData?.id;
  const isNewEntry = !currentLogId;

  // Track changes for auto-save
  useEffect(() => {
    // AUTO-SAVE RULE: Only auto-save if the entry ALREADY EXISTS (was manually created or loaded).
    // This prevents accidental creation of logs just by visiting the page.
    if (isNewEntry) return;

    // Don't auto-save if manual submission is pending or already saving
    if (isPending || isSaving) return;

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
        const sent = changedOnly(watchedData as DailyAuditData);
        const result = await saveDailyAuditAction(sent);
        if (!result.success) throw new Error(result.error);
        remember(sent);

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
  }, [watchedData, isPending, isSaving, isNewEntry, changedOnly, remember]);

  const title = today.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });

  async function onSubmit(data: DailyAuditData) {
    // A background save may be running. Server actions go out one after another, so this one still wins.
    if (isPending) return;
    clearTimeout(saveTimeoutRef.current);
    saveLockRef.current = true;

    setIsPending(true);
    try {
      const sent = changedOnly(data);
      // Only the button says that what should be avoided, and was not answered, did not happen
      const answered = new Set((initialData?.promiseLogs ?? []).map((log) => log.promiseId));
      const clean = dayOff ? [] : scheduledPromises // On a day off nothing was owed, so nobody asked
        .filter((p) => isAvoid(p) && data.promiseCompletions[p.id] && !answered.has(p.id) && !(p.id in sent.promiseCompletions))
        .map((p) => p.id);
      const result = await saveDailyAuditAction({ ...sent, clean });
      if (result.success) {
        remember(sent);
        if (heard && isMountedRef.current) playSound("dayDone");
        if (result.data?.id) {
          setSavedLogId(result.data.id);
        }
        setLastSaved(new Date());
        setSaveFailed(false);
        // Update reference to prevent immediate auto-save trigger on state change
        previousDataRef.current = JSON.stringify(data);
        toast.success("Day saved");
        router.refresh();
        router.push(back.href);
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

  /** Another day, or back: what was changed here is saved on the way. */
  async function leave(event: React.MouseEvent, href: string) {
    // A new tab leaves this page as it is
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const sent = changedOnly(form.getValues());
    if (!WRITTEN.some((key) => key in sent) && Object.keys(sent.promiseCompletions).length === 0) return;
    event.preventDefault();
    if (isPending) return;
    clearTimeout(saveTimeoutRef.current);
    saveLockRef.current = true;
    setIsPending(true);
    let problem = "Could not save this day. Check your connection and try again.";
    try {
      const result = await saveDailyAuditAction(sent);
      if (result.success) {
        remember(sent);
        router.refresh();
        router.push(href);
        return;
      }
      problem = result.error || problem;
    } catch {
      // Offline: the same message
    }
    toast.error(problem);
    setIsPending(false);
    saveLockRef.current = false;
  }

  async function handleDelete() {
    if (!currentLogId) return;

    setIsDeleting(true);
    try {
      const result = await deleteDailyLogAction(currentLogId);
      if (result.success) {
        setSavedLogId(undefined); // Clear ID
        toast.success("Day deleted");
        router.push(back.href);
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
        <div className="space-y-1">
          <nav aria-label="Other days" className="flex items-center justify-between gap-2">
            <Button asChild variant="ghost" className="-ml-3 px-3">
              <Link href={back.href} onClick={(e) => leave(e, back.href)}>
                <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
                {back.label}
              </Link>
            </Button>
            <span className="-mr-2 flex items-center tabular-nums">
              {before && (
                <Button asChild variant="ghost" className="px-2">
                  <Link href={before.href} aria-label={`The day before, ${before.label}`} onClick={(e) => leave(e, before.href)} prefetch={false}>
                    <ChevronLeft className="size-4" strokeWidth={1.75} aria-hidden />
                    {before.label}
                  </Link>
                </Button>
              )}
              {after && (
                <Button asChild variant="ghost" className="px-2">
                  <Link href={after.href} aria-label={`The day after, ${after.label}`} onClick={(e) => leave(e, after.href)} prefetch={false}>
                    {after.label}
                    <ChevronRight className="size-4" strokeWidth={1.75} aria-hidden />
                  </Link>
                </Button>
              )}
            </span>
          </nav>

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
        </div>

        {activeSprint && <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className={FIELD_TITLE}>Did you keep it?</h2>
            {dayOff ? <p className="diri-caption text-ink-secondary">Day off, nothing is owed</p> : totalCount > 0 && <p className="diri-caption tabular-nums text-ink-secondary">{keptCount} of {totalCount} kept</p>}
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
                        {isAvoid(promise) && <span className="diri-caption block text-ink-secondary">Avoid</span>}
                        {promise.yearGoal && <span className="diri-caption block text-ink-secondary">For: {promise.yearGoal}</span>}
                      </span>
                      <span
                        aria-hidden
                        className={cn("diri-caption w-16 shrink-0 text-right transition-colors duration-140", field.value ? "text-status-active-ink" : "text-ink-muted")}
                      >
                        {isAvoid(promise) ? (field.value ? "Clean" : "Happened") : field.value ? "Kept" : "Not kept"}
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
        </section>}

        <div className="space-y-2">
          <p id="energy-label" className={FIELD_TITLE}>Energy today {OPTIONAL}</p>
          <Controller
            control={form.control}
            name="energy"
            render={({ field }) => (
              <EnergyPicker labelledBy="energy-label" value={field.value ?? null} onChange={field.onChange} className={CLEAR_OF_BARS} />
            )}
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="win" className={FIELD_TITLE}>Win of the day {OPTIONAL}</label>
          <Textarea id="win" {...form.register("win")} maxLength={MAX_WIN} rows={1} autoComplete="off" placeholder="One thing you want to remember" className={cn("field-sizing-content max-h-60 min-h-11 resize-none", CLEAR_OF_BARS)} />
        </div>
        <div className="space-y-2">
          <label htmlFor="proof" className={FIELD_TITLE}>What is the proof? {OPTIONAL}</label>
          <Textarea id="proof" {...form.register("proof")} maxLength={280} rows={2} placeholder="One line on what you did" className={cn("resize-none", CLEAR_OF_BARS)} />
        </div>
        <div className="space-y-2">
          <label htmlFor="noticed" className={FIELD_TITLE}>What did you notice? {OPTIONAL}</label>
          <Textarea id="noticed" {...form.register("noticed")} maxLength={280} rows={2} placeholder="Anything: what helped, what got in the way" className={cn("resize-none", CLEAR_OF_BARS)} />
        </div>

        <div className="space-y-2">
          <p id="blocker-label" className={FIELD_TITLE}>What got in the way? {OPTIONAL}</p>
          <Controller
            control={form.control}
            name="blockerTag"
            render={({ field }) => (
              // Null, not nothing at all: a second tap has to reach the saved day
              <BlockerPicker labelledBy="blocker-label" value={field.value ?? null} onChange={field.onChange} className={CLEAR_OF_BARS} />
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

        {/* Only a question when there is more than one goal */}
        {goals.length > 1 && (
          <div className="space-y-2">
            <p className={FIELD_TITLE}>Main focus</p>
            <Controller
              control={form.control}
              name="mainGoalId"
              render={({ field }) => (
                <Select onValueChange={field.onChange} value={field.value ?? undefined}>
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

        {/* Save stays in reach: it floats above the phone tabs, and beside them once they fold */}
        <div className="pointer-events-none sticky bottom-[calc(var(--tabs-h)+0.75rem)] z-30 transition-[translate,padding] duration-280 ease-diri max-md:-mx-1 max-md:-mb-6 max-md:tabs-folded:translate-y-18 max-md:tabs-folded:pl-19 md:static">
          <Button type="submit" size="lg" onClick={() => heard && prepareSound()} disabled={isPending} aria-busy={isPending} className="pointer-events-auto w-full max-md:h-12 max-md:rounded-full max-md:shadow-2 max-md:disabled:opacity-100 md:w-auto">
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
