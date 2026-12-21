"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { DailyAuditSchema, type DailyAuditData, BlockerTag } from "@/lib/validators";
import { saveDailyAuditAction, deleteDailyLogAction } from "@/actions/daily-logs";
import { GlassPanel } from "@/components/dashboard/glass-panel";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { SprintWithDetails, SprintGoal, SprintPromise, DailyLogWithRelations } from "@/lib/types";
import { useRouter } from "next/navigation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { isPromiseScheduledForDay } from "@/lib/scoring";
import { useMemo, useEffect, useState, useRef } from "react";
import { Controller } from "react-hook-form";
import { Check, Loader2, Trash2 } from "lucide-react";
import Link from "next/link";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

const LINE_FIELD = "min-h-[72px] resize-none rounded-lg border-white/[0.14] bg-[#14141F] px-3 py-3 text-base text-white focus-visible:border-focus-violet focus-visible:ring-2 focus-visible:ring-focus-violet/30";
const FIELD_TITLE = "text-[1.0625rem] font-semibold text-white";
const OPTIONAL = <span className="font-normal text-white/65">, optional</span>;

interface DailyLogFormProps {
  activeSprint?: SprintWithDetails;
  initialData?: DailyLogWithRelations;
  targetDate?: Date;
  timeZone: string;
}

export function DailyLogForm({ activeSprint, initialData, targetDate, timeZone }: DailyLogFormProps) {
  const [isPending, setIsPending] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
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
    goal.promises?.filter((p: SprintPromise) => p.type === 'weekly' || isPromiseScheduledForDay(p.scheduleDays, today)).map((p: SprintPromise) => ({ ...p, goalText: goal.goalText })) || []
  ), [goals, today]);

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
          previousDataRef.current = currentDataString;
        }
      } catch (e) {
        console.error("Auto-save failed", e);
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

  // Handle early returns AFTER hooks
  if (!activeSprint) {
    return (
      <GlassPanel className="p-8 text-center border-dashed border-white/10">
        <p className="mb-6 text-white/65">There is nothing to log yet. Start an experiment first.</p>
        <Button asChild className="bg-action-emerald text-[#09090b] hover:bg-action-emerald/90 font-bold">
          <Link href="/dashboard/start">Start an experiment</Link>
        </Button>
      </GlassPanel>
    );
  }

  if (goals.length === 0) {
    return (
      <GlassPanel className="p-8 text-center border-dashed border-white/10">
        <p className="text-white/60">This experiment has no promises yet. Add one with Edit on the Experiment page.</p>
      </GlassPanel>
    );
  }

  async function onSubmit(data: DailyAuditData) {
    // Acquire lock to prevent concurrent auto-save
    if (saveLockRef.current) return;
    saveLockRef.current = true;

    setIsPending(true);
    try {
      const result = await saveDailyAuditAction(data);
      if (result.success) {
        if (result.data?.id) {
          setSavedLogId(result.data.id);
        }
        setLastSaved(new Date());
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
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <header className="flex items-start justify-between gap-4 pb-2">
          <div>
            <h1 className="page-title">
              {today.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' })}
            </h1>
            <p className="mt-1 text-[0.9375rem] text-white/65" aria-live="polite">
              {isSaving ? "Saving..." : lastSaved ? `Saved ${lastSaved.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone })}` : "Not saved yet"}
            </p>
          </div>

          {/* Delete Button (Only visible if log exists) */}
          {currentLogId && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Delete this day"
              className="h-11 w-11 shrink-0 rounded-lg text-white/65 hover:bg-bullshit-crimson/10 hover:text-bullshit-crimson"
              onClick={() => setShowDeleteConfirm(true)}
              disabled={isPending || isSaving || isDeleting}
            >
              <Trash2 className="h-5 w-5" />
            </Button>
          )}
        </header>

        {/* Promises kept */}
        <section className="glass-panel space-y-3 p-4 sm:p-5">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className={FIELD_TITLE}>Did you keep it?</h2>
            <p className="text-[0.9375rem] tabular-nums text-white/65">{keptCount} of {totalCount} kept</p>
          </div>

          <div className="grid gap-2">
            {scheduledPromises.length > 0 ? scheduledPromises.map((promise: SprintPromise) => (
              <Controller
                key={promise.id}
                control={form.control}
                name={`promiseCompletions.${promise.id}`}
                render={({ field }) => (
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={!!field.value}
                    onClick={() => field.onChange(!field.value)}
                    className={cn(
                      "flex min-h-14 w-full items-center gap-3 rounded-lg border p-3 text-left transition-colors",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-violet",
                      field.value
                        ? "border-action-emerald bg-action-emerald/10"
                        : "border-white/[0.14] hover:bg-white/5"
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2",
                        field.value ? "border-action-emerald bg-action-emerald text-[#09090b]" : "border-white/40"
                      )}
                    >
                      {field.value && <Check className="h-4 w-4" strokeWidth={3} />}
                    </span>
                    <span className="min-w-0 flex-1 text-[0.9375rem] text-white">{promise.text}</span>
                    <span aria-hidden className={cn("shrink-0 text-[0.8125rem]", field.value ? "text-action-emerald" : "text-white/65")}>
                      {field.value ? "Kept" : "Not kept"}
                    </span>
                  </button>
                )}
              />
            )) : (
              <p className="py-4 text-[0.9375rem] text-white/65">Nothing planned for this day.</p>
            )}
          </div>
        </section>

        {/* Proof and noticing */}
        <section className="glass-panel space-y-5 p-4 sm:p-5">
          <div className="space-y-2">
            <Label htmlFor="proof" className={FIELD_TITLE}>What is the proof?</Label>
            <Textarea id="proof" {...form.register("proof")} maxLength={280} rows={2} placeholder="One line on what you did" className={LINE_FIELD} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="noticed" className={FIELD_TITLE}>What did you notice?</Label>
            <Textarea id="noticed" {...form.register("noticed")} maxLength={280} rows={2} placeholder="Anything: what helped, what got in the way" className={LINE_FIELD} />
          </div>
        </section>

        <section className="glass-panel space-y-5 p-4 sm:p-5">
          {/* Main focus: only a question when there is more than one goal */}
          {goals.length > 1 && (
            <div className="space-y-2">
              <Label className={FIELD_TITLE}>Main focus</Label>
              <Controller
                control={form.control}
                name="mainGoalId"
                render={({ field }) => (
                  <Select onValueChange={field.onChange} value={field.value}>
                    <SelectTrigger aria-label="Main focus" className="h-12 w-full rounded-lg border-white/[0.14] bg-[#14141F] text-base text-white">
                      <SelectValue placeholder="Pick today's focus" />
                    </SelectTrigger>
                    <SelectContent className="border-white/10 bg-[#242436]">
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
            <p className={FIELD_TITLE}>Energy today{OPTIONAL}</p>
            <Controller
              control={form.control}
              name="energy"
              render={({ field }) => (
                <div className="grid grid-cols-5 gap-2">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <button
                      key={i}
                      type="button"
                      aria-label={`Energy ${i} of 5`}
                      aria-pressed={field.value === i}
                      onClick={() => field.onChange(field.value === i ? null : i)}
                      className={cn(
                        "h-11 rounded-lg border text-[0.9375rem] tabular-nums transition-colors",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-violet",
                        field.value === i
                          ? "border-white bg-white font-semibold text-[#09090b]"
                          : "border-white/[0.14] text-white/85 hover:bg-white/5"
                      )}
                    >
                      {i}
                    </button>
                  ))}
                </div>
              )}
            />
            <div className="flex justify-between text-[0.8125rem] text-white/65">
              <span>Low</span>
              <span>High</span>
            </div>
          </div>

          <div className="space-y-2">
            <p className={FIELD_TITLE}>What got in the way?{OPTIONAL}</p>
            <Controller
              control={form.control}
              name="blockerTag"
              render={({ field }) => (
                <Select
                  onValueChange={(val) => field.onChange(val !== "NONE" ? val as BlockerTag : undefined)}
                  value={field.value || "NONE"}
                >
                  <SelectTrigger aria-label="What got in the way" className="h-12 w-full rounded-lg border-white/[0.14] bg-[#14141F] text-base text-white">
                    <SelectValue placeholder="Nothing" />
                  </SelectTrigger>
                  <SelectContent className="border-white/10 bg-[#242436]">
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
              <Label htmlFor="note" className={FIELD_TITLE}>Notes{OPTIONAL}</Label>
              <Textarea id="note" {...form.register("note")} maxLength={140} className={LINE_FIELD} />
            </div>
          )}
        </section>

        {/* Save stays in reach: it sticks above the phone tab bar */}
        <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 -mx-4 bg-[#14141F] px-4 py-3 md:static md:mx-0 md:px-0">
          <Button
            type="submit"
            disabled={isPending}
            className="h-12 w-full rounded-lg bg-action-emerald px-8 text-base font-semibold normal-case text-[#09090b] hover:bg-action-emerald/90 md:w-auto"
          >
            {isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              "Save my day"
            )}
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
