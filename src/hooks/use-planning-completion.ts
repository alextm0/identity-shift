"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { completePlanningAction } from "@/actions/planning";
import { usePlanningStore } from "@/hooks/stores/use-planning-store";
import { PlanningStatus, type CompletePlanningData } from "@/lib/validators/planning";
import { dimensionsForPreset } from "@/lib/validators/yearly-review";

const FAILED = "Your plan could not be finished. Check your connection and try again.";

/** Finishes the plan with everything that is in the browser now, and opens it. */
export function usePlanningCompletion(planningId: string) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  const complete = useCallback(async (): Promise<boolean> => {
    setError(null);
    // The wheel shows a target for every area. One that was never touched is saved as it was shown.
    const { wheelPreset, targetWheelOfLife, wheelOfLife, signatureImage, signedAt, getFormData, getChanges } = usePlanningStore.getState();
    const targets = Object.fromEntries(dimensionsForPreset(wheelPreset).map((dim) => [dim, targetWheelOfLife[dim] ?? wheelOfLife[dim] ?? 5]));
    const data = {
      ...getFormData(),
      ...getChanges(),
      targetWheelOfLife: targets,
      signedAt: signatureImage ? signedAt ?? new Date() : undefined,
      status: PlanningStatus.COMPLETED,
    };

    try {
      const result = await completePlanningAction(planningId, data as CompletePlanningData);
      if (!result.success) {
        setError(result.error || FAILED);
        return false;
      }
      router.push(result.redirect || "/dashboard/planning/view");
      return true;
    } catch (error) {
      console.error("Failed to complete planning:", error);
      setError(FAILED);
      return false;
    }
  }, [planningId, router]);

  return { complete, error };
}
