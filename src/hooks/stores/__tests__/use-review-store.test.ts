import { describe, it, expect } from "vitest";
import { useReviewStore } from "../use-review-store";
import { LIFE_DIMENSIONS } from "@/lib/validators/yearly-review";

describe("useReviewStore.loadFromServer", () => {
    it("treats every wheel dimension as rated when the saved draft has an empty wheel", () => {
        useReviewStore.getState().loadFromServer({ id: "r1", currentStep: 1, wheelRatings: {} } as never);
        const ratings = useReviewStore.getState().wheelRatings;
        expect(Object.keys(ratings)).toHaveLength(LIFE_DIMENSIONS.length);
        expect(Object.values(ratings).every(v => v === 5)).toBe(true);
    });

    it("keeps ratings the user already saved", () => {
        useReviewStore.getState().loadFromServer({ id: "r1", currentStep: 1, wheelRatings: { health: 8 } } as never);
        const ratings = useReviewStore.getState().wheelRatings;
        expect(ratings.health).toBe(8);
        expect(ratings.career).toBe(5);
    });
});
