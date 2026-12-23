import { describe, expect, it } from "vitest";
import { betScale, calibration, daysKept } from "@/use-cases/bet";
import type { ExperimentDayState, ExperimentPromise } from "@/use-cases/experiment-record";

const monday = new Date("2026-12-14T10:00:00");
const promise = (weekly: boolean, ...states: ExperimentDayState[]) =>
  ({ weekly, days: states.map((state, i) => ({ key: String(i), state })) }) as unknown as ExperimentPromise;

describe("betScale", () => {
  it("counts the days with something due", () => {
    expect(betScale([{ type: "daily", scheduleDays: [1, 2, 3, 4, 5] }], 2, monday)).toBe(10);
    expect(betScale([{ type: "daily", scheduleDays: [1] }, { type: "daily", scheduleDays: [1, 2] }], 4, monday)).toBe(8);
  });

  it("counts the times planned when every promise is weekly", () => {
    expect(betScale([{ type: "weekly", weeklyTarget: 3 }], 4, monday)).toBe(12);
    expect(betScale([{ type: "weekly", weeklyTarget: 3 }, { type: "daily", scheduleDays: [0, 1, 2, 3, 4, 5, 6] }], 1, monday)).toBe(7);
  });
});

describe("daysKept", () => {
  it("needs everything due that day", () => {
    const record = { promises: [promise(false, "kept", "kept", "off", "off"), promise(false, "kept", "missed", "kept", "off")] };
    expect(daysKept(record)).toBe(2);
  });

  it("leaves weekly promises out, unless there is nothing else", () => {
    expect(daysKept({ promises: [promise(false, "kept", "kept"), promise(true, "open", "kept")] })).toBe(2);
    expect(daysKept({ promises: [promise(true, "kept", "open", "ahead")] })).toBe(1);
  });
});

describe("calibration", () => {
  it("says nothing from one bet", () => {
    expect(calibration([{ bet: 10, kept: 5 }])).toBeNull();
    expect(calibration([{ bet: 10, kept: 5 }, { bet: 7, kept: 8 }])).toEqual({ off: 3, lean: 2 });
  });
});
