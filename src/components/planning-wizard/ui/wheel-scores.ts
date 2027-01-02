import { detectWheelPreset, dimensionsForPreset, type WheelPreset } from "@/lib/validators/yearly-review";

/** Both rings of the wheel. An area without a target keeps its score, one without a score is a 5. */
export function wheelScores(
    wheelOfLife: Record<string, number>,
    targetWheelOfLife: Record<string, number>,
    preset?: WheelPreset
) {
    const activePreset = preset ?? detectWheelPreset(
        targetWheelOfLife && Object.keys(targetWheelOfLife).length ? targetWheelOfLife : wheelOfLife
    );
    const current: Record<string, number> = {};
    const target: Record<string, number> = {};
    for (const dim of dimensionsForPreset(activePreset)) {
        current[dim] = wheelOfLife[dim] || 5;
        target[dim] = targetWheelOfLife[dim] || current[dim];
    }
    return { current, target };
}
