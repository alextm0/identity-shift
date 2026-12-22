"use client";

import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useFieldArray, Controller, Control, UseFormRegister, UseFormSetValue, UseFormWatch, FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { addDays, format, parseISO } from "date-fns";
import { Check, Pencil, Plus, X } from "lucide-react";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SprintWithDetails } from "@/lib/types";
import { cn } from "@/lib/utils";
import { SprintFormSchema, MAX_PROMISES, type SprintFormData, PromiseType, AnnualGoal } from "@/lib/validators";
import { DIMENSION_LABELS, type LifeDimension } from "@/lib/validators/yearly-review";
import { howOften } from "@/use-cases/commitments";
import { dateRange } from "./promise-list";

const DAY = "yyyy-MM-dd";
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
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
    endDate: format(new Date(sprint.endDate), DAY),
    goals: sprint.goals.map((g) => ({
      id: g.id,
      goalId: g.goalId,
      goalText: g.goalText,
      promises: g.promises.map((p) => ({
        id: p.id,
        text: p.text,
        type: p.type as PromiseType,
        scheduleDays: p.scheduleDays || undefined,
        weeklyTarget: p.weeklyTarget || undefined,
      })),
    })),
  };
}

interface PromiseInputProps {
  goalIndex: number;
  promiseIndex: number;
  remove: () => void;
  control: Control<SprintFormData>;
  register: UseFormRegister<SprintFormData>;
  watch: UseFormWatch<SprintFormData>;
  setValue: UseFormSetValue<SprintFormData>;
}

function PromiseInput({ goalIndex, promiseIndex, remove, control, register, watch, setValue }: PromiseInputProps) {
  const path = `goals.${goalIndex}.promises.${promiseIndex}` as const;
  const promise = watch(path);
  const number = promiseIndex + 1;

  return (
    <li className="space-y-2">
      <div className="flex items-center gap-1">
        <Input {...register(`${path}.text`)} aria-label={`Promise ${number}`} placeholder="I will..." maxLength={200} autoComplete="off" />
        <Button type="button" variant="ghost" size="icon" aria-label={`Remove promise ${number}`} onClick={remove} className="-mr-2">
          <X className="size-4" strokeWidth={1.75} aria-hidden />
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Controller
          control={control}
          name={`${path}.type`}
          render={({ field }) => (
            <Select
              onValueChange={(type) => {
                field.onChange(type);
                // A weekly promise has no days yet, and a daily one is refused without them
                if (type === PromiseType.DAILY && !promise?.scheduleDays?.length) setValue(`${path}.scheduleDays`, EVERY_DAY);
                // The number field is gone, and an empty number left behind would block saving
                if (type === PromiseType.DAILY) setValue(`${path}.weeklyTarget`, undefined);
              }}
              value={field.value}
            >
              <SelectTrigger aria-label={`How often, promise ${number}`} className="w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={PromiseType.DAILY}>Daily</SelectItem>
                <SelectItem value={PromiseType.WEEKLY}>Weekly</SelectItem>
              </SelectContent>
            </Select>
          )}
        />

        {promise?.type === PromiseType.WEEKLY ? (
          <>
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              max={7}
              aria-label={`Times a week, promise ${number}`}
              {...register(`${path}.weeklyTarget`, { valueAsNumber: true })}
              className="w-16 tabular-nums"
            />
            <span className="diri-body text-ink-secondary">times a week</span>
          </>
        ) : (
          (promise?.scheduleDays?.length ?? 7) < 7 && (
            <span className="diri-body text-ink-secondary">{howOften(promise)}</span>
          )
        )}
      </div>
    </li>
  );
}

interface GoalPromiseSectionProps {
  goalIndex: number;
  control: Control<SprintFormData>;
  register: UseFormRegister<SprintFormData>;
  watch: UseFormWatch<SprintFormData>;
  setValue: UseFormSetValue<SprintFormData>;
  canAdd: boolean;
}

function GoalPromiseSection({ goalIndex, control, register, watch, setValue, canAdd }: GoalPromiseSectionProps) {
  const { fields, append, remove } = useFieldArray({ control, name: `goals.${goalIndex}.promises` });

  return (
    <section className="space-y-3">
      <h3 className="diri-body font-medium wrap-anywhere text-ink">{watch(`goals.${goalIndex}.goalText`)}</h3>
      {fields.length > 0 && (
        <ul className="space-y-4">
          {fields.map((field, idx) => (
            <PromiseInput
              key={field.id}
              goalIndex={goalIndex}
              promiseIndex={idx}
              remove={() => remove(idx)}
              control={control}
              register={register}
              watch={watch}
              setValue={setValue}
            />
          ))}
        </ul>
      )}
      {canAdd && (
        <Button
          type="button"
          variant="ghost"
          onClick={() => append({
            text: "",
            type: PromiseType.DAILY,
            scheduleDays: EVERY_DAY,
            weeklyTarget: undefined
          })}
          className="-ml-3"
        >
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
}

export function SprintForm({ sprintToEdit, annualGoals = [], iconOnly = false }: SprintFormProps) {
  const router = useRouter();
  const now = usePersonNow();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [step, setStep] = useState(1);
  const [toConfirm, setToConfirm] = useState<SprintFormData | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);

  const isEditMode = !!sprintToEdit;

  const form = useForm<SprintFormData>({
    resolver: zodResolver(SprintFormSchema),
    defaultValues: toFormValues(sprintToEdit, now),
  });
  const { errors } = form.formState;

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
    return (sprintToEdit?.goals ?? []).flatMap((g) => g.promises).filter((p) => !kept.has(p.id));
  };

  const onSubmit = (data: SprintFormData) => {
    if (droppedPromises(data).length === 0) return void save(data);
    setToConfirm(data);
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

  async function next() {
    if (!(await form.trigger(["name", "startDate", "endDate"]))) return;

    // Goals and promises by hand: trigger() does not cover field arrays well
    if (step === 1 && goalFields.length === 0) {
      toast.error("Select at least one goal.");
      return;
    }

    if (step === 2) {
      const goals = form.getValues("goals");
      if (!goals.every((g) => g.promises?.length > 0)) {
        toast.error("Every goal must have at least one promise.");
        return;
      }
      const promises = goals.flatMap((g) => g.promises);
      if (promises.length > promiseLimit) {
        toast.error(`Keep it to ${promiseLimit} promises at most.`);
        return;
      }
      if (promises.some((p) => p.type === PromiseType.WEEKLY && !(Number(p.weeklyTarget) >= 1 && Number(p.weeklyTarget) <= 7))) {
        toast.error("Set 1 to 7 times a week for every weekly promise.");
        return;
      }
      if (!promises.every((p) => p.text?.trim())) {
        toast.error("All promises must have text.");
        return;
      }
    }

    setStep((prev) => prev + 1);
  }

  const promiseCount = (form.watch("goals") ?? []).reduce((n, g) => n + (g.promises?.length ?? 0), 0);
  // One that already has more may keep them, but not grow
  const promiseLimit = Math.max(MAX_PROMISES, sprintToEdit?.goals.flatMap((g) => g.promises).length ?? 0);
  const values = step === STEPS ? form.getValues() : null;
  const dropped = toConfirm ? droppedPromises(toConfirm) : [];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {iconOnly ? (
          <Button variant="ghost" size="icon" aria-label={`Edit “${sprintToEdit?.name}”`}>
            <Pencil className="size-4" strokeWidth={1.75} aria-hidden />
          </Button>
        ) : (
          <Button variant="outline" size={isEditMode ? "default" : "lg"}>
            {isEditMode ? "Edit" : "From my yearly plan"}
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="flex flex-col gap-0 overflow-hidden p-0 sm:p-0">
        <div className="shrink-0 border-b border-border py-4 pr-14 pl-5 sm:pl-6">
          <DialogTitle>{isEditMode ? "Edit experiment" : "Start from my yearly plan"}</DialogTitle>
          <DialogDescription className="diri-caption tabular-nums" aria-live="polite">
            Step {step} of {STEPS}
          </DialogDescription>
        </div>

        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (step < STEPS) next();
            else form.handleSubmit(onSubmit, onInvalid)(e);
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
            {step === 1 && (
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

                {annualGoals.length > 0 && (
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
                )}
              </div>
            )}

            {step === 2 && (
              <div className="space-y-6">
                <div className="space-y-1">
                  <p className="diri-body text-ink-secondary">At least one promise per goal. Each is either kept or not.</p>
                  <p className="diri-caption tabular-nums text-ink-secondary" aria-live="polite">{promiseCount} of {promiseLimit} promises</p>
                </div>
                {goalFields.map((field, index) => (
                  <GoalPromiseSection
                    key={field.id}
                    goalIndex={index}
                    control={form.control}
                    register={form.register}
                    watch={form.watch}
                    setValue={form.setValue}
                    canAdd={promiseCount < promiseLimit}
                  />
                ))}
              </div>
            )}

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

          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border px-5 py-4 sm:px-6">
            {step > 1 && (
              <Button type="button" variant="ghost" onClick={() => setStep((s) => s - 1)} disabled={isPending} className="mr-auto -ml-3">
                Back
              </Button>
            )}
            <Button type="submit" disabled={isPending} aria-busy={isPending}>
              {isPending && <DotLoader label="Saving" />}
              {step < STEPS ? "Next" : isEditMode ? "Save" : "Start the experiment"}
            </Button>
          </div>
        </form>

        <ConfirmDialog
          open={isConfirming}
          onOpenChange={setIsConfirming}
          title={dropped.length === 1 ? "Delete this promise and its record?" : `Delete ${dropped.length} promises and their record?`}
          description={`${dropped.map((p) => `“${p.text}”`).join(", ")}: every day you marked for ${dropped.length === 1 ? "it" : "them"} is deleted too. This cannot be undone.`}
          confirmText="Delete and save"
          variant="destructive"
          onConfirm={() => { if (toConfirm) void save(toConfirm); }}
        />
      </DialogContent>
    </Dialog>
  );
}
