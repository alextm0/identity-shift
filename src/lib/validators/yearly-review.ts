import { z } from "zod";
import { sanitizeText } from "@/lib/sanitize";

/**
 * Life dimensions for the classic 8-area wheel of life review
 */
export const LIFE_DIMENSIONS = [
    "health",
    "mental_clarity",
    "career",
    "learning_building",
    "family_friends",
    "romance",
    "finances",
    "recreation",
] as const;

export type LifeDimension = typeof LIFE_DIMENSIONS[number];

/**
 * Spark / Annual Reset 10-area wheel of life dimensions
 */
export const SPARK_DIMENSIONS = [
    "body",
    "mind",
    "soul",
    "romance",
    "family",
    "friends",
    "mission",
    "money",
    "growth",
    "joy",
] as const;

export type SparkDimension = typeof SPARK_DIMENSIONS[number];

export const ALL_DIMENSIONS = [...new Set([...LIFE_DIMENSIONS, ...SPARK_DIMENSIONS])] as const;
export type AnyLifeDimension = (typeof ALL_DIMENSIONS)[number];

export type WheelPreset = "classic" | "spark";

export const SPARK_ONLY_DIMENSIONS = [
    "body",
    "mind",
    "soul",
    "family",
    "friends",
    "mission",
    "money",
    "growth",
    "joy",
] as const;

export const CLASSIC_ONLY_DIMENSIONS = [
    "health",
    "mental_clarity",
    "career",
    "learning_building",
    "family_friends",
    "finances",
    "recreation",
] as const;

export function dimensionsForPreset(preset: WheelPreset): readonly AnyLifeDimension[] {
    return preset === "spark" ? SPARK_DIMENSIONS : LIFE_DIMENSIONS;
}

export function detectWheelPreset(
    ratings?: Record<string, number> | null,
    fallback: WheelPreset = "classic"
): WheelPreset {
    if (!ratings) return fallback;
    if (SPARK_ONLY_DIMENSIONS.some((k) => k in ratings)) return "spark";
    if (CLASSIC_ONLY_DIMENSIONS.some((k) => k in ratings)) return "classic";
    return fallback;
}

/**
 * Dimension labels for display
 */
export const DIMENSION_LABELS: Record<AnyLifeDimension, string> = {
    health: "Health",
    mental_clarity: "Mental clarity",
    career: "Career",
    learning_building: "Learning and building",
    family_friends: "Family and friends",
    romance: "Romance",
    finances: "Finances",
    recreation: "Recreation",
    body: "Body",
    mind: "Mind",
    soul: "Heart & soul",
    family: "Family",
    friends: "Friends",
    mission: "Mission",
    money: "Money",
    growth: "Growth",
    joy: "Joy",
};

/**
 * Yearly Review Status
 */
export enum YearlyReviewStatus {
    DRAFT = "draft",
    COMPLETED = "completed",
}

/**
 * Wheel ratings schema - 1-10 for each dimension
 * Made lenient for partial saves - only validates provided keys
 */
export const WheelRatingsSchema = z.record(
    z.string(),
    z.number().min(1).max(10)
).refine(
    (data) => {
        const keys = Object.keys(data);
        return keys.every(key => (ALL_DIMENSIONS as readonly string[]).includes(key));
    },
    { message: "Invalid dimension key" }
);

export type WheelRatings = z.infer<typeof WheelRatingsSchema>;

/**
 * Wheel wins/gaps schema - text per dimension
 * Made lenient for partial saves
 */
export const WheelAuditSchema = z.record(
    z.string(),
    z.string().max(2000).optional().transform(val => val ? sanitizeText(val, 2000) : val) // ~200 words max
).refine(
    (data) => {
        const keys = Object.keys(data);
        return keys.every(key => (ALL_DIMENSIONS as readonly string[]).includes(key));
    },
    { message: "Invalid dimension key" }
);

export type WheelAudit = z.infer<typeof WheelAuditSchema>;

/**
 * Wins schema - flexible array of strings (no hard cap)
 */
export const WinsSchema = z.array(z.string().max(1000).transform(val => sanitizeText(val, 1000))).max(100); // Soft limit at 100 for safety

export type Wins = z.infer<typeof WinsSchema>;

/**
 * Yearly Review Form Schema (for saving progress)
 * All fields are optional to allow partial saves
 */
export const YearlyReviewFormSchema = z.object({
    year: z.number().int().min(2020).max(2100).optional(),
    currentStep: z.number().int().min(1).max(4).optional(),
    wheelRatings: WheelRatingsSchema.optional(),
    wheelWins: WheelAuditSchema.optional(),
    wheelGaps: WheelAuditSchema.optional(),
    wins: WinsSchema.optional(),
    otherDetails: z.string().max(5000).optional().transform(val => val ? sanitizeText(val, 5000) : val), // ~500 words max
});

export type YearlyReviewFormData = z.infer<typeof YearlyReviewFormSchema>;

/**
 * Complete Yearly Review Schema (for final submission)
 */
export const CompleteYearlyReviewSchema = YearlyReviewFormSchema.extend({
    wheelRatings: WheelRatingsSchema,
    wins: WinsSchema, // Required for completion (can be empty array)
    // otherDetails is optional
});

export type CompleteYearlyReviewData = z.infer<typeof CompleteYearlyReviewSchema>;

