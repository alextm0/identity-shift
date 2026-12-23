import { describe, expect, it } from "vitest";
import { betScale, calibration, daysKept } from "@/use-cases/bet";
import type { ExperimentDayState, ExperimentPromise } from "@/use-cases/experiment-record";

const monday = new Date("2026-12-14T10:00:00");
/** A state of "off" is a day on which nothing was owed. */
const promise = (weekly: boolean, ...states: ExperimentDayState[]) =>
  ({ weekly, weeklyTarget: 2, days: states.map((state, i) => ({ key: String(i), state, owed: !weekly && state !== "off" })) }) as unknown as ExperimentPromise;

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

describe("a bet and the days that were not owed", () => {
  it("does not count a day kept although nothing was due", () => {
    const monday = promise(false, "kept", "kept", "kept");
    monday.days[1].owed = false;
    monday.days[2].owed = false;
    expect(daysKept({ promises: [monday] })).toBe(1);
  });

  it("counts no more of a week than was planned", () => {
    expect(daysKept({ promises: [promise(true, "kept", "kept", "kept", "open", "open", "open", "open", "kept")] })).toBe(3);
  });
});

describe("calibration", () => {
  it("says nothing from one bet", () => {
    expect(calibration([{ bet: 10, kept: 5 }])).toBeNull();
    expect(calibration([{ bet: 10, kept: 5 }, { bet: 7, kept: 8 }])).toEqual({ off: 3, lean: 2 });
  });
});
