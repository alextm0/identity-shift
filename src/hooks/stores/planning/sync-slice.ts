
import type { StateCreator } from "zustand";
import type { PlanningStore, PlanningSyncSlice } from "./types";
import { PlanningStatus } from "@/lib/validators/planning";
import { getCurrentReviewAndPlanningYears } from "@/lib/date-utils";
import type { SimplifiedGoal, AnnualGoal, AntiGoal, PlanningFormData } from "@/lib/validators/planning";
import { changedFields } from "@/lib/unsaved";
import { detectWheelPreset } from "@/lib/validators/yearly-review";

const hasText = (item: { text: string }) => item.text.trim() !== "";

/** Everything that is saved, empty or not. A line without text is left out, because the server refuses it. */
const contentsOf = (state: PlanningStore): Partial<PlanningFormData> => ({
    brainDump: state.brainDump,
    futureIdentity: state.futureIdentity,
    targetWheelOfLife: state.targetWheelOfLife,
    wheelVisionStatements: state.wheelVisionStatements,
    futureYouLetter: state.futureYouLetter,
    goals: state.goals.filter(hasText),
    annualGoalIds: state.annualGoalIds,
    annualGoals: state.annualGoals.filter(hasText),
    antiVision: state.antiVision,
    antiGoals: state.antiGoals.filter(hasText),
    commitmentStatement: state.commitmentStatement,
    signatureImage: state.signatureImage,
    signedAt: state.signedAt ?? undefined,
    currentStep: state.currentStep,
    previousIdentity: state.previousIdentity,
    wheelOfLife: state.wheelOfLife,
});

const isEmpty = (value: unknown) =>
    !value || (typeof value === "object" && !(value instanceof Date) && Object.keys(value).length === 0);

export const createPlanningSyncSlice: StateCreator<
    PlanningStore,
    [],
    [],
    PlanningSyncSlice
> = (set, get) => ({
    planningId: null,
    year: getCurrentReviewAndPlanningYears().planningYear,
    wheelPreset: "classic",
    status: PlanningStatus.DRAFT,
    isDirty: false,
    isSaving: false,
    saved: {},

    loadFromServer: (data, defaultPreset) => {
        // Words that never reached the server are kept, all else is what the server has now
        const unsaved = get().planningId === data.id && get().isDirty ? get().getChanges() : {};
        const wheelSource =
            data.targetWheelOfLife && Object.keys(data.targetWheelOfLife).length
                ? data.targetWheelOfLife
                : data.wheelOfLife;
        const wheelPreset = detectWheelPreset(wheelSource, defaultPreset ?? "classic");

        // Load all fields from server data
        const goals: SimplifiedGoal[] = (data.goals || []).map((g) => ({
            id: g.id,
            text: g.text || "",
            category: g.category,
            createdAt: g.createdAt ? new Date(g.createdAt) : new Date(),
            updatedAt: g.updatedAt ? new Date(g.updatedAt) : undefined,
        }));

        const annualGoalIds = data.annualGoalIds || [];

        // Load annual goals with details
        const annualGoals: AnnualGoal[] = (data.annualGoals || []).map((ag) => ({
            id: ag.id,
            text: ag.text || "",
            category: ag.category,
            outcome: ag.outcome,
            definitionOfDone: ag.definitionOfDone || "",
            progressSignal: ag.progressSignal || "",
            whyMatters: ag.whyMatters,
            createdAt: ag.createdAt ? new Date(ag.createdAt) : new Date(),
            updatedAt: ag.updatedAt ? new Date(ag.updatedAt) : undefined,
        }));

        const antiGoals: AntiGoal[] = (data.antiGoals || []).map((ag) => ({
            id: ag.id,
            text: ag.text || "",
            createdAt: ag.createdAt ? new Date(ag.createdAt) : new Date(),
        }));

        set({
            planningId: data.id,
            year: data.year,
            wheelPreset,
            currentStep: data.currentStep || 1,
            status: (data.status as PlanningStatus) || PlanningStatus.DRAFT,
            brainDump: data.brainDump || "",
            futureIdentity: data.futureIdentity || "",
            targetWheelOfLife: (data.targetWheelOfLife as Record<string, number>) || {},
            wheelVisionStatements: (data.wheelVisionStatements as Record<string, string>) || {},
            futureYouLetter: data.futureYouLetter || "",
            goals,
            annualGoalIds,
            annualGoals,
            antiVision: data.antiVision || "",
            antiGoals,
            commitmentStatement: data.commitmentStatement || "",
            signatureImage: data.signatureImage || "",
            signedAt: data.signedAt ? new Date(data.signedAt) : null,
            previousIdentity: data.previousIdentity || "",
            wheelOfLife: (data.wheelOfLife as Record<string, number>) || {},
            isDirty: false,
            isSaving: false,
        });
        set({ saved: contentsOf(get()) });
        if (Object.keys(unsaved).length > 0) set({ ...(unsaved as Partial<PlanningStore>), isDirty: true });
    },

    reset: () => {
        set({
            planningId: null,
            currentStep: 1,
            year: getCurrentReviewAndPlanningYears().planningYear,
            wheelPreset: "classic",
            isDirty: false,
            isSaving: false,
            saved: {},
            status: PlanningStatus.DRAFT,
            brainDump: "",
            futureIdentity: "",
            targetWheelOfLife: {},
            wheelVisionStatements: {},
            futureYouLetter: "",
            goals: [],
            annualGoalIds: [],
            annualGoals: [],
            antiVision: "",
            antiGoals: [],
            commitmentStatement: "",
            signatureImage: "",
            signedAt: null,
            previousIdentity: "",
            wheelOfLife: {},
        });
    },

    getFormData: () => ({
        ...Object.fromEntries(Object.entries(contentsOf(get())).filter(([, value]) => !isEmpty(value))),
        status: get().status,
    }),

    markSaving: (saving) => set({ isSaving: saving }),
    getChanges: () => changedFields(contentsOf(get()), get().saved),

    markAsSaved: (sent) => {
        set({ saved: { ...get().saved, ...(sent ?? contentsOf(get())) }, isSaving: false });
        set({ isDirty: Object.keys(get().getChanges()).length > 0 });
    },
});
