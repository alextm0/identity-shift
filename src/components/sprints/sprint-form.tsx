"use client";

import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useFieldArray, Control, UseFormSetValue, UseFormWatch, FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { addDays, format, parseISO } from "date-fns";
import { Check, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { usePersonNow } from "@/components/layout/person-now";
import { startSprintAction, updateSprintAction } from "@/actions/sprints";
import { DotLoader } from "@/components/motion/dot-loader";
import { FluidHoverItem, FluidHoverList } from "@/components/motion/fluid-hover-list";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SprintWithDetails } from "@/lib/types";
import { cn } from "@/lib/utils";
import { SprintFormSchema, MAX_PROMISES, type SprintFormData, type AnnualGoal } from "@/lib/validators";
import { DIMENSION_LABELS, type LifeDimension } from "@/lib/validators/yearly-review";
import { howOften } from "@/use-cases/commitments";
import { notArchived } from "@/use-cases/archive";
import { toPromiseDraft } from "@/use-cases/promise-draft";
import { newPromise, PromiseBlocks, promiseProblem, PromisePreview, type EarlierPromise } from "@/components/experiment/promise-blocks";
import { stillFree } from "@/use-cases/series";
import { dateRange } from "./date-range";

const DAY = "yyyy-MM-dd";
const STEPS = 3; // 1: name, dates and goals, 2: promises, 3: check

function toFormValues(sprint: SprintWithDetails | null | undefined, now: Date): SprintFormData {
  if (!sprint) {
    return {
      name: "",
      startDate: format(now, DAY),
      endDate: format(addDays(now, 14), DAY),
      goals: [],
    };
  }
  return {
    name: sprint.name || "",
    startDate: format(new Date(sprint.startDate), DAY),
    endDate: format(new Date(sprint.plannedEndDate ?? sprint.endDate), DAY),
    // Archived promises are not edited, and the server keeps them whatever is sent
    goals: sprint.goals.filter((g) => g.promises.length === 0 || notArchived(g.promises).length > 0).map((g) => ({
      id: g.id,
      goalId: g.goalId,
      goalText: g.goalText,
      promises: notArchived(g.promises).map(toPromiseDraft),
    })),
  };
}

interface GoalPromiseSectionProps {
  goalIndex: number;
  control: Control<SprintFormData>;
  watch: UseFormWatch<SprintFormData>;
  setValue: UseFormSetValue<SprintFormData>;
  /** Whether to say which goal these are for. */
  named: boolean;
  /** How many promises stand before this goal, which picks the colours. */
  before: number;
  canAdd: boolean;
  earlier: EarlierPromise[];
}

function GoalPromiseSection({ goalIndex, control, watch, setValue, named, before, canAdd, earlier }: GoalPromiseSectionProps) {
  const path = `goals.${goalIndex}.promises` as const;
  const { fields, append, remove } = useFieldArray({ control, name: path });
  const promises = watch(path) ?? [];
  const [open, setOpen] = useState<number | null>(null);

  return (
    <section className="space-y-3">
      {named && <h3 className="diri-body font-medium wrap-anywhere text-ink">{watch(`goals.${goalIndex}.goalText`)}</h3>}
      {fields.length > 0 && (
        <ul className="space-y-6">
          {fields.map((field, i) => {
            const promise = promises[i];
            return promise && (
              <li key={field.id} className="space-y-3">
                <PromisePreview promise={promise} index={before + i} />
                {open === i && (
                  <PromiseBlocks
                    value={promise}
                    index={before + i}
                    earlier={stillFree(earlier, (watch("goals") ?? []).flatMap((g) => g.promises ?? []).filter((other) => other !== promise))}
                    onChange={(next) => setValue(`${path}.${i}`, next, { shouldDirty: true })}
                  />
                )}
                <div className="flex gap-2">
                  <Button type="button" variant="outline" aria-label={`${open === i ? "Close" : "Change"} promise ${before + i + 1}`} onClick={() => setOpen(open === i ? null : i)}>
                    {open === i ? "Close" : "Change"}
                  </Button>
                  <Button type="button" variant="ghost" aria-label={`Remove promise ${before + i + 1}`} onClick={() => { remove(i); setOpen(null); }}>
                    Remove
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {canAdd && (
        <Button type="button" variant="outline" onClick={() => { append(newPromise()); setOpen(fields.length); }}>
          <Plus className="size-4" aria-hidden /> Add a promise
        </Button>
      )}
    </section>
  );
}

interface SprintFormProps {
  /** Edits this one. Without it, the form starts a new experiment from the yearly plan. */
  sprintToEdit?: SprintWithDetails;
  annualGoals?: AnnualGoal[];
  iconOnly?: boolean;
  /** Promises from before that a new one may continue. */
  earlier?: EarlierPromise[];
  /** Open from the start, for a page that was asked for the form. */
  defaultOpen?: boolean;
}

export function SprintForm({ sprintToEdit, annualGoals = [], iconOnly = false, earlier = [], defaultOpen = false }: SprintFormProps) {
  const router = useRouter();
  const now = usePersonNow();
  const id = useId();
  const [open, setOpen] = useState(defaultOpen);
  const [isPending, setIsPending] = useState(false);
  const [step, setStep] = useState(1);
  const [toConfirm, setToConfirm] = useState<SprintFormData | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);

  const isEditMode = !!sprintToEdit;

  const form = useForm<SprintFormData>({
    resolver: zodResolver(SprintFormSchema),
    defaultValues: toFormValues(sprintToEdit, now),
  });
  const { errors, isDirty } = form.formState;

  // Start from what is saved each time the dialog opens
  useEffect(() => {
    if (!open) return;
    form.reset(toFormValues(sprintToEdit, now));
    setStep(1);
  }, [open, sprintToEdit, form, now]);
  const { fields: goalFields, append: appendGoal, remove: removeGoal } = useFieldArray({
    control: form.control,
    name: "goals",
  });

  const toggleGoalSelection = (goal: AnnualGoal) => {
    const existsIndex = goalFields.findIndex(g => g.goalId === goal.id);
    if (existsIndex >= 0) {
      removeGoal(existsIndex);
    } else {
      if (goalFields.length >= 3) {
        toast.error("Focus on 3 goals at most");
        return;
      }
      // A goal that was only unticked by mistake comes back with its promises and their history
      const saved = toFormValues(sprintToEdit, now).goals.find((g) => g.goalId === goal.id);
      appendGoal(isEditMode && saved ? saved : { goalId: goal.id, goalText: goal.text, promises: [] });
    }
  };

  /** Saved promises that this edit deletes, and with them every day marked for them. */
  const droppedPromises = (data: SprintFormData) => {
    const kept = new Set(data.goals.flatMap((g) => g.promises.map((p) => p.id)));
    return notArchived((sprintToEdit?.goals ?? []).flatMap((g) => g.promises)).filter((p) => !kept.has(p.id));
  };

  const onSubmit = (data: SprintFormData) => {
    const removed = droppedPromises(data).map((p) => p.id);
    if (removed.length === 0) return void save(data);
    setToConfirm({ ...data, removed });
    setIsConfirming(true);
  };

  async function save(data: SprintFormData) {
    setIsPending(true);
    try {
      if (isEditMode) {
        const result = await updateSprintAction(sprintToEdit.id, data);

        if (result.success) {
          toast.success("Saved");
          setOpen(false);
          router.refresh();
        } else {
          toast.error(result.error || "Could not save");
        }
      } else {
        const result = await startSprintAction(data);

        if (result.success) {
          toast.success("Experiment started");
          setOpen(false);
          router.refresh();
        } else {
          toast.error(result.error || "Could not start");
        }
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save. Check your connection and try again.");
    } finally {
      setIsPending(false);
    }
  }

  const onInvalid = (errors: FieldErrors<SprintFormData>) => {
    // Help the user identify which goal is missing promises
    if (errors.goals) {
      toast.error("Check the promises and try again.");
    } else {
      toast.error("Check all fields and try again.");
    }
  };

  /** What still has to be put right before the promises can be saved. */
  function promisesProblem() {
    const goals = form.getValues("goals");
    if (goals.length === 0) return "Select at least one goal.";
    if (!goals.every((g) => g.promises?.length > 0)) return "Every goal must have at least one promise.";
    const promises = goals.flatMap((g) => g.promises);
    if (promises.length > promiseLimit) return `Keep it to ${promiseLimit} promises at most.`;
    return promises.map(promiseProblem).find(Boolean);
  }

  async function next() {
    if (!(await form.trigger(["name", "startDate", "endDate"]))) return;

    // Goals and promises by hand: trigger() does not cover field arrays well
    if (step === 1 && goalFields.length === 0) {
      toast.error("Select at least one goal.");
      return;
    }
    const problem = step === 2 && promisesProblem();
    if (problem) {
      toast.error(problem);
      return;
    }

    setStep((prev) => prev + 1);
  }

  const saveEdit = (e: React.FormEvent) => {
    const problem = promisesProblem();
    if (problem) toast.error(problem);
    else void form.handleSubmit(onSubmit, onInvalid)(e);
  };

  const promiseCount = (form.watch("goals") ?? []).reduce((n, g) => n + (g.promises?.length ?? 0), 0);
  // One that already has more may keep them, but not grow
  const promiseLimit = Math.max(MAX_PROMISES, notArchived(sprintToEdit?.goals.flatMap((g) => g.promises) ?? []).length);
  // Making one goes step by step. Changing one is a single page.
  const values = !isEditMode && step === STEPS ? form.getValues() : null;
  const dropped = toConfirm ? droppedPromises(toConfirm) : [];

  const goalPicker = annualGoals.length > 0 && (
                  <div className="space-y-2">
                    <p id={`${id}-goals`} className="diri-body font-medium text-ink">
                      Goals from your yearly plan <span className="font-normal text-ink-muted">3 at most</span>
                    </p>
                    <FluidHoverList pillRadius={8} className="diri-surface-2 rounded-2xl p-1.5">
                      <div role="group" aria-labelledby={`${id}-goals`} className="space-y-0.5">
                        {annualGoals.map((goal) => {
                          const isSelected = goalFields.some((g) => g.goalId === goal.id);
                          return (
                            <FluidHoverItem
                              as="button"
                              type="button"
                              role="checkbox"
                              aria-checked={isSelected}
                              key={goal.id}
                              onClick={() => toggleGoalSelection(goal)}
                              className="diri-body diri-focus flex min-h-11 w-full gap-3 rounded-lg px-2.5 py-2.5 text-left active:bg-fill-pressed"
                            >
                              <span
                                aria-hidden
                                className={cn(
                                  "mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded-sm border transition-colors duration-140",
                                  isSelected ? "border-primary bg-primary text-primary-foreground" : "border-ink-muted"
                                )}
                              >
                                {isSelected && <Check className="size-3" strokeWidth={3} />}
                              </span>
                              <span className="min-w-0">
                                <span className="block wrap-anywhere text-ink">{goal.text}</span>
                                <span className="diri-caption block text-ink-muted">
                                  {DIMENSION_LABELS[goal.category as LifeDimension] ?? goal.category}
                                </span>
                              </span>
                            </FluidHoverItem>
                          );
                        })}
                      </div>
                    </FluidHoverList>
                  </div>
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {iconOnly ? (
          <Button variant="secondary" size="icon" aria-label={`Edit “${sprintToEdit?.name}”`}>
            <Pencil className="size-4" strokeWidth={1.75} aria-hidden />
          </Button>
        ) : (
          <Button variant="outline" size={isEditMode ? "default" : "lg"}>
            {isEditMode ? "Edit" : "From my yearly plan"}
          </Button>
        )}
      </DialogTrigger>

      {/* Pulled down on a phone, it closes only while there is nothing to lose */}
      <DialogContent
        keepOnSwipe={isDirty}
        // No field takes the focus: on a phone the keyboard would cover half of the form before it is read
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
        {...(isEditMode && { "aria-describedby": undefined })}
        className="flex flex-col gap-0 overflow-hidden p-0 max-md:h-[calc(100dvh-var(--kb-inset,0px)-3rem)] [--sheet-pad:0px] sm:p-0 sm:[--sheet-pad:0px]"
      >
        <div className="shrink-0 border-b border-border py-4 pr-14 pl-5 sm:pl-6">
          <DialogTitle>{isEditMode ? "Edit experiment" : "Start from my yearly plan"}</DialogTitle>
          {!isEditMode && (
            <DialogDescription className="diri-caption tabular-nums" aria-live="polite">
              Step {step} of {STEPS}
            </DialogDescription>
          )}
        </div>

        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (isEditMode) saveEdit(e);
            else if (step < STEPS) next();
            else form.handleSubmit(onSubmit, onInvalid)(e);
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
            {(isEditMode || step === 1) && (
              <div className="space-y-6">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor={`${id}-name`} className="block">Name</Label>
                    <Input
                      id={`${id}-name`}
                      {...form.register("name")}
                      autoComplete="off"
                      placeholder="Evening reading"
                      aria-invalid={!!errors.name}
                      aria-describedby={errors.name ? `${id}-name-error` : undefined}
                    />
                    {errors.name && (
                      <p id={`${id}-name-error`} className="diri-caption text-status-danger-ink">Use at least 3 characters.</p>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="min-w-0 space-y-2">
                      <Label htmlFor={`${id}-start`} className="block">Start</Label>
                      <Input id={`${id}-start`} type="date" {...form.register("startDate")} aria-invalid={!!errors.startDate} />
                    </div>
                    <div className="min-w-0 space-y-2">
                      <Label htmlFor={`${id}-end`} className="block">End</Label>
                      <Input id={`${id}-end`} type="date" {...form.register("endDate")} aria-invalid={!!errors.endDate} />
                    </div>
                  </div>
                  {(errors.startDate || errors.endDate) && (
                    <p className="diri-caption text-status-danger-ink">
                      {errors.startDate?.message ?? errors.endDate?.message}
                    </p>
                  )}
                </div>

                {!isEditMode && goalPicker}
              </div>
            )}

            {(isEditMode || step === 2) && (
              <div className={cn("space-y-6", isEditMode && "mt-8")}>
                <div className="space-y-1">
                  {isEditMode ? (
                    <h3 className="diri-title text-ink">Promises</h3>
                  ) : (
                    <p className="diri-body text-ink-secondary">At least one promise per goal. Each is either kept or not.</p>
                  )}
                  <p className="diri-caption tabular-nums text-ink-secondary" aria-live="polite">{promiseCount} of {promiseLimit} promises</p>
                </div>
                {goalFields.map((field, index) => (
                  <GoalPromiseSection
                    named={!isEditMode || goalFields.length > 1}
                    before={(form.watch("goals") ?? []).slice(0, index).reduce((n, g) => n + (g.promises?.length ?? 0), 0)}
                    key={field.id}
                    goalIndex={index}
                    control={form.control}
                    watch={form.watch}
                    setValue={form.setValue}
                    canAdd={promiseCount < promiseLimit}
                    // Not one that is saved here: taken out of the form, it is deleted with its record
                    earlier={stillFree(earlier, notArchived(sprintToEdit?.goals.flatMap((g) => g.promises) ?? []))}
                  />
                ))}
              </div>
            )}

            {isEditMode && goalPicker && <div className="mt-8">{goalPicker}</div>}

            {values && (
              <div className="space-y-5">
                <div>
                  <p className="diri-title wrap-anywhere text-ink">{values.name}</p>
                  <p className="diri-body tabular-nums text-ink-secondary">
                    {dateRange(parseISO(values.startDate), parseISO(values.endDate), "MMMM d, yyyy")}
                  </p>
                </div>
                <div className="divide-y divide-border border-t border-border">
                  {values.goals.map((goal) => (
                    <div key={goal.goalId} className="space-y-2 py-4 last:pb-0">
                      <p className="diri-caption text-ink-muted">{goal.goalText}</p>
                      <ul className="space-y-2">
                        {goal.promises.map((p, i) => (
                          <li key={i} className="diri-body flex items-baseline justify-between gap-4">
                            <span className="min-w-0 wrap-anywhere text-ink">{p.text}</span>
                            <span className="shrink-0 tabular-nums text-ink-secondary">{howOften(p)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border px-5 py-3 sm:px-6">
            {!isEditMode && step > 1 && (
              <Button type="button" variant="outline" onClick={() => setStep((s) => s - 1)} disabled={isPending} className="mr-auto">
                Back
              </Button>
            )}
            <Button type="submit" disabled={isPending} aria-busy={isPending} className={cn(isEditMode && "max-md:w-full")}>
              {isPending && <DotLoader label="Saving" />}
              {isEditMode ? "Save" : step < STEPS ? "Next" : "Start the experiment"}
            </Button>
          </div>
        </form>

        <ConfirmDialog
          open={isConfirming}
          onOpenChange={setIsConfirming}
          title={dropped.length === 1 ? "Delete this promise and its record?" : `Delete ${dropped.length} promises and their record?`}
          description={`${dropped.map((p) => `“${p.text}”`).join(", ")}: every day you marked for ${dropped.length === 1 ? "it" : "them"} is deleted too, with your comments. This cannot be undone.${sprintToEdit?.active ? " To keep the record, archive it instead: tap its icon on Today." : ""}`}
          confirmText="Delete and save"
          variant="destructive"
          onConfirm={() => { if (toConfirm) void save(toConfirm); }}
        />
      </DialogContent>
    </Dialog>
  );
}
