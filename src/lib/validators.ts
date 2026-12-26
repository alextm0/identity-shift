import { z } from "zod";
import { OneChangeOption, SprintPriorityType, DesiredIdentityStatus } from "@/lib/enums";
import { PROMISE_COLORS, PROMISE_ICONS, PROMISE_VIEWS } from "@/lib/promise-look";
import { BlockerTag } from "./blockers";
export { OneChangeOption, SprintPriorityType, DesiredIdentityStatus };

// --- Validations for JSON columns ---

// Planning: Goals
export const GoalSchema = z.object({
    id: z.string().uuid().optional(),
    area: z.string().min(1, "Area is required"),
    outcome: z.string().min(1, "Outcome outcome is required"),
    why: z.string().min(1, "Why is required"),
    deadline: z.string().optional(), // YYYY-MM-DD or similar
});
export type Goal = z.infer<typeof GoalSchema>;

// Planning: Wheel of Life
export const WheelOfLifeSchema = z.record(z.string(), z.number().min(1).max(10));
export type WheelOfLife = z.infer<typeof WheelOfLifeSchema>;

// Sprint: Priorities
export const SprintPriorityTypeSchema = z.nativeEnum(SprintPriorityType);

export const SprintPrioritySchema = z.object({
    key: z.string(),
    label: z.string().min(1, "Label is required"),
    type: SprintPriorityTypeSchema,
    weeklyTargetUnits: z.number().min(1, "Target must be at least 1"),
    unitDefinition: z.string().optional(),
});
export type SprintPriority = z.infer<typeof SprintPrioritySchema>;

// Daily Log: Priorities (The actual logging of them)
export const DailyPriorityLogSchema = z.object({
    done: z.boolean(),
    units: z.number(),
    deepWorkMin: z.number().optional(),
    autonomyLevel: z.number().optional(), // 1-5?
});
export type DailyPriorityLog = z.infer<typeof DailyPriorityLogSchema>;

// Daily Log: Proof of Work
export const ProofOfWorkSchema = z.object({
    type: z.string(),
    value: z.string(),
    url: z.string().url().optional().or(z.literal("")),
});
export type ProofOfWork = z.infer<typeof ProofOfWorkSchema>;

// --- Form Schemas (Server Actions) ---

// Promise type enum
export enum PromiseType {
    DAILY = 'daily',   // Scheduled on specific days (e.g., Mon-Fri)
    WEEKLY = 'weekly', // Target X times per week, any day
}

// Promise display status (consistent across all UI)
export enum PromiseDisplayStatus {
    DONE = 'done',
    NOT_DONE = 'not_done',
    NA = 'na', // Not scheduled for this day
}

// Sprint review: promise disposition
export enum PromiseDisposition {
    KEEP = 'keep',
    ADJUST = 'adjust',
    CUT = 'cut',
}

// Sprint review: confidence status (optional 1-tap)
export enum SprintConfidenceStatus {
    ON_TRACK = 'on_track',
    AT_RISK = 'at_risk',
    OFF_TRACK = 'off_track',
}

/** Something to do, or something to avoid. */
export const PROMISE_KINDS = ['do', 'avoid'] as const;
export type PromiseKind = (typeof PROMISE_KINDS)[number];
export const MAX_CUE = 80;

// Promise schema (binary only - no numeric tracking). Whatever is left out stays as it is saved.
export const MAX_AMOUNT = 10000;
/** A win can be a few sentences. The limit only keeps a page from being sent by mistake. */
export const MAX_WIN = 2000;
export const MAX_UNIT = 20;
export const MAX_GROUP = 24;

export const PromiseSchema = z.object({
    id: z.string().uuid().optional(),
    /** For a new promise: the earlier one it continues. Never changes one that is saved. */
    seriesId: z.string().uuid().nullish(),
    text: z.string().trim().min(1).max(200),
    kind: z.enum(PROMISE_KINDS).optional(),
    cue: z.string().trim().max(MAX_CUE).nullish(), // when and where
    target: z.number().int().min(1).max(MAX_AMOUNT).nullish(), // how much a day takes, when it is counted
    unit: z.string().trim().max(MAX_UNIT).nullish(),
    groupName: z.string().trim().max(MAX_GROUP).nullish(),
    color: z.enum(PROMISE_COLORS).nullish(),
    icon: z.enum(PROMISE_ICONS).nullish(),
    view: z.enum(PROMISE_VIEWS).nullish(),
    type: z.nativeEnum(PromiseType),
    scheduleDays: z.array(z.number().min(0).max(6)).optional(), // For daily: 0=Sun, 1=Mon...6=Sat
    weeklyTarget: z.number().min(1).max(7).optional(),          // For weekly: e.g., 3 for "gym 3x/week"
});
export type PromiseData = z.infer<typeof PromiseSchema>;

// Sprint Goal schema
export const SprintGoalSchema = z.object({
    id: z.string().uuid().optional(),
    goalId: z.string().uuid(),       // References annualGoals[].id from planning
    goalText: z.string(),
    promises: z.array(PromiseSchema).min(1).max(4),
});
export type SprintGoalData = z.infer<typeof SprintGoalSchema>;

// Promise Log schema (date-based)
export const PromiseLogSchema = z.object({
    promiseId: z.string().uuid(),
    date: z.date(),
    completed: z.boolean(),
});
export type PromiseLogData = z.infer<typeof PromiseLogSchema>;

// Daily Audit schema
export const DailyAuditSchema = z.object({
    date: z.date(),
    mainGoalId: z.string().uuid().nullish(), // empty when nothing was running
    promiseCompletions: z.record(z.string(), z.boolean()), // {promiseId: completed}
    /** Things to avoid that nobody answered: saving the day says they did not happen, without undoing a mark. */
    clean: z.array(z.string()).max(50).optional(),
    energy: z.number().int().min(1).max(5).nullish(), // empty when not chosen, never a default
    blockerTag: z.nativeEnum(BlockerTag).nullish(),
    win: z.string().max(MAX_WIN).optional(), // the one good thing of the day, as long as it needs to be
    proof: z.string().max(280).optional(),   // one line of evidence
    noticed: z.string().max(280).optional(), // one thing noticed
    note: z.string().max(140).optional(),
});
export type DailyAuditData = z.infer<typeof DailyAuditSchema>;

/** One tap: kept, broken (what should be avoided happened), or the mark taken back. */
export const PROMISE_MARKS = ['kept', 'broken', 'none'] as const;
export type PromiseMarkValue = (typeof PROMISE_MARKS)[number];

export const QuickPromiseLogSchema = z.object({
    promiseId: z.string().uuid(),
    date: z.date(),
    mark: z.enum(PROMISE_MARKS),
    /** For a promise with a target: how much is done in all that day. It decides the mark. */
    amount: z.number().int().min(0).max(MAX_AMOUNT * 10).optional(),
    /** Or how much to add to what is saved for that day, which may be more than the page knows. */
    add: z.number().int().min(1).max(MAX_AMOUNT * 10).optional(),
}).refine((data) => data.amount === undefined || data.add === undefined, "Send an amount or what to add, not both.");
export type QuickPromiseLogData = z.infer<typeof QuickPromiseLogSchema>;

export const MAX_NOTE = 500;

export const PromiseNotesSchema = z.object({ promiseId: z.string().uuid() });

/** One comment on a promise for one day. Empty takes it away. */
export const PromiseNoteSchema = z.object({
    promiseId: z.string().uuid(),
    date: z.date(),
    text: z.string().max(MAX_NOTE),
});

/** The end of the day on Today. Only what was changed there is sent, so a page that is out of date erases nothing. */
export const FinishDaySchema = z.object({
    date: z.date(),
    energy: z.number().int().min(1).max(5).nullable().optional(),
    win: z.string().max(MAX_WIN).optional(),
    noticed: z.string().max(280).optional(),
    proof: z.string().max(280).optional(),
    /** Null takes it back. */
    blockerTag: z.nativeEnum(BlockerTag).nullable().optional(),
});

// Input Schemas for Forms
export const CreatePromiseSchema = PromiseSchema; // ID is now optional
export type CreatePromiseData = z.infer<typeof CreatePromiseSchema>;

export const CreateSprintGoalSchema = SprintGoalSchema; // ID is now optional
export type CreateSprintGoalData = z.infer<typeof CreateSprintGoalSchema>;

// Sprint Form
export const BaseSprintFormSchema = z.object({
    name: z.string().min(3, "The name needs at least 3 characters"),
    startDate: z.string().min(1, "Start date is required"),
    endDate: z.string().min(1, "End date is required"),
    goals: z.array(CreateSprintGoalSchema)
        .min(1, "At least one goal is required")
        .max(3, "Focus on no more than 3 goals per sprint"),
    /** Saved promises that the person removed in this form. Only these are deleted, not everything the form does not send. */
    removed: z.array(z.string().uuid()).max(50).optional(),
});

export const SprintFormSchema = BaseSprintFormSchema.refine(
    (data) => {
        // Ensure endDate is after startDate
        if (!data.startDate || !data.endDate) return true;
        const start = new Date(data.startDate);
        const end = new Date(data.endDate);
        return end > start;
    },
    {
        message: "End date must be after start date",
        path: ["endDate"],
    }
);
export type SprintFormData = z.infer<typeof SprintFormSchema>;

// What happens to an experiment when it ends
export const EXPERIMENT_DECISIONS = ['persist', 'pause', 'pivot'] as const;
export const CloseExperimentSchema = z.object({
    sprintId: z.string().min(1),
    decision: z.enum(EXPERIMENT_DECISIONS),
    note: z.string().max(280).optional(),
});
export type ExperimentDecision = (typeof EXPERIMENT_DECISIONS)[number];
export type CloseExperimentData = z.infer<typeof CloseExperimentSchema>;

/** A daily promise needs weekdays, a weekly one a number. Something to avoid has no number: it is owed on its days. */
const hasDays = (p: { kind?: PromiseKind; type: PromiseType; scheduleDays?: number[]; weeklyTarget?: number }) =>
    p.type === PromiseType.WEEKLY ? p.kind !== 'avoid' && Boolean(p.weeklyTarget) : Boolean(p.scheduleDays?.length);

// "I will do X for Y weeks"
export const MAX_PROMISES = 3;
export const ExperimentFormSchema = z.object({
    promises: z.array(PromiseSchema.omit({ id: true }).extend({
        text: z.string().trim().min(3, "Say what you will do").max(200),
        goalId: z.string().uuid().nullish(), // the yearly goal it serves
    }).refine(hasDays, { message: "Choose at least one day" })).min(1).max(MAX_PROMISES, `At most ${MAX_PROMISES} promises at a time`),
    weeks: z.number().int().min(1).max(12),
    why: z.string().trim().max(200).optional(),
    bet: z.number().int().min(0).max(84).optional(), // on how many days they think they will keep it
});

/** Attaches a goal of an experiment to a yearly goal, or lets it stand alone again. */
export const AttachGoalSchema = z.object({
    sprintGoalId: z.string().min(1).max(100),
    goalId: z.string().uuid().nullable(),
});
export const LearnedSchema = z.object({
    sprintId: z.string().uuid(),
    note: z.string().trim().max(280),
});

export const QuestionSchema = z.object({
    sprintId: z.string().uuid(),
    question: z.string().trim().max(200),
});

export type ExperimentFormData = z.infer<typeof ExperimentFormSchema>;

// Daily Log Form
export const DailyLogFormSchema = z.object({
    date: z.date(),
    mainGoalId: z.string().uuid(),
    energy: z.number().min(1).max(5).optional(),
    blockerTag: z.nativeEnum(BlockerTag).nullish(),
    note: z.string().optional(),
    promiseCompletions: z.record(z.string(), z.boolean()), // {promiseId: boolean}
    proofOfWork: z.array(ProofOfWorkSchema).optional(), // Kept for legacy compatibility
});
export type DailyLogFormData = z.infer<typeof DailyLogFormSchema>;

// Weekly review: the numbers are worked out on the server
export const LAST_CHANGE_ANSWERS = ["yes", "partly", "no"] as const;
export type LastChangeAnswer = (typeof LAST_CHANGE_ANSWERS)[number];
export const WeekReviewSchema = z.object({
    /** The Sunday of the week, YYYY-MM-DD */
    week: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((day) => new Date(`${day}T00:00:00Z`).getUTCDay() === 0, { message: "A week ends on a Sunday" }),
    oneChange: z.nativeEnum(OneChangeOption),
    changeText: z.string().trim().max(160).optional(),
    lastChange: z.enum(LAST_CHANGE_ANSWERS).nullable(),
    shareLine: z.string().trim().max(400).optional(),
});
export type WeekReviewData = z.infer<typeof WeekReviewSchema>;

// Monthly Review Form
export const MonthlyReviewFormSchema = z.object({
    sprintId: z.string().uuid(),
    month: z.string().regex(/^\d{4}-\d{2}$/).refine((val) => {
        const month = parseInt(val.split('-')[1], 10);
        return month >= 1 && month <= 12;
    }, { message: "Month must be between 01 and 12" }), // YYYY-MM format with valid month
    whoWereYou: z.string().optional(),
    desiredIdentity: z.nativeEnum(DesiredIdentityStatus).optional(),
    perceivedProgress: z.record(z.string(), z.number().min(1).max(10)), // {priorityKey: 1-10}
    actualProgress: z.object({
        progressRatio: z.number().min(0).max(1),
        evidenceRatio: z.number().min(0).max(100),
    }),
    oneChange: z.string().optional(),
});
export type MonthlyReviewFormData = z.infer<typeof MonthlyReviewFormSchema>;

// Yearly Review - re-export from dedicated file
export {
    YearlyReviewFormSchema,
    CompleteYearlyReviewSchema,
    WheelRatingsSchema,
    WheelAuditSchema,
    LIFE_DIMENSIONS,
    DIMENSION_LABELS,
    YearlyReviewStatus,
    type YearlyReviewFormData,
    type CompleteYearlyReviewData,
    type WheelRatings,
    type WheelAudit,
    type LifeDimension,
} from "./validators/yearly-review";

// Planning - re-export from dedicated file
export {
    PlanningFormSchema,
    CompletePlanningSchema,
    PlanningGoalSchema,
    SimplifiedGoalSchema,
    AnnualGoalSchema,
    AntiGoalSchema,
    CommitmentSchema,
    PlanningStatus,
    WheelOfLifeCategorySchema,
    DraftAnnualGoalSchema,
    type PlanningFormData,
    type CompletePlanningData,
    type PlanningGoal,
    type SimplifiedGoal,
    type AnnualGoal,
    type AntiGoal,
    type Commitment,
    type WheelOfLifeCategory,
    type DraftAnnualGoal,
} from "./validators/planning";