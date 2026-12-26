
import type { StateCreator } from "zustand";
import type { PlanningStore, PlanningNavigationSlice } from "./types";
import { PLANNING_STEPS } from "@/lib/constants/planning";

export const createPlanningNavigationSlice: StateCreator<
    PlanningStore,
    [],
    [],
    PlanningNavigationSlice
> = (set, get) => ({
    currentStep: 1,

    setStep: (step) => set({ currentStep: step, isDirty: true }),

    nextStep: () => {
        const currentStep = get().currentStep;
        if (currentStep < PLANNING_STEPS.length) {
            set({ currentStep: currentStep + 1, isDirty: true });
        }
    },

    prevStep: () => {
        const currentStep = get().currentStep;
        if (currentStep > 1) {
            set({ currentStep: currentStep - 1, isDirty: true });
        }
    },
});
