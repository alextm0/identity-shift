import { describe, expect, it } from "vitest";
import type { SprintWithDetails } from "@/lib/types";
import type { DayRecord } from "@/use-cases/days";
import { experimentRecord, questionOf } from "@/use-cases/experiment-record";

const sprint = {
  name: "Write", startDate: new Date("2026-12-14T10:00:00Z"), endDate: new Date("2026-12-20T10:00:00Z"),
  goals: [{ goalId: "g", goalText: "Do I write more in the morning?", promises: [{ id: "p", text: "Write", type: "daily" }] }],
} as unknown as SprintWithDetails;

const day = (key: string, state: string) => ({ key, promises: [{ id: "p", same: "daily do write", state, color: "green" }] }) as unknown as DayRecord;

describe("experimentRecord", () => {
  it("counts decided days only, and leaves the rest ahead", () => {
    const record = experimentRecord(sprint, [day("2026-12-14", "kept"), day("2026-12-15", "missed"), day("2026-12-16", "unknown"), day("2026-12-17", "open")], "2026-12-17");
    expect(record).toMatchObject({ length: 7, day: 4 });
    expect(record.promises[0]).toMatchObject({ kept: 1, due: 3, unknown: 1, color: "green" });
    expect(record.promises[0].days.map((d) => d.state)).toEqual(["kept", "missed", "unknown", "open", "ahead", "ahead", "ahead"]);
  });

  it("is at day 0 before it starts", () => {
    expect(experimentRecord(sprint, [], "2026-12-10").day).toBe(0);
  });
});

describe("questionOf", () => {
  it("takes the question that was saved, even an empty one", () => {
    expect(questionOf({ ...sprint, question: "Why?" })).toBe("Why?");
    expect(questionOf({ ...sprint, question: "" })).toBe("");
  });

  it("reads it from the title of older experiments, unless that only repeats something", () => {
    expect(questionOf({ ...sprint, question: null })).toBe("Do I write more in the morning?");
    expect(questionOf({ ...sprint, question: null }, ["Do I write more in the morning?"])).toBe("");
  });
});
