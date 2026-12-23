import { describe, expect, it } from "vitest";
import { buildFeelingStatistics, groupOf } from "@/use-cases/feeling-statistics";

const row = (day: number, feelings: string[], over: object = {}) =>
  ({ day: `2026-11-${String(day).padStart(2, "0")}`, feelings, people: [], places: [], events: [], sleepHours: null, ...over });
const build = (rows: ReturnType<typeof row>[]) => buildFeelingStatistics(rows, "2026-11-10", "2026-11-20", "2026-11-01");

describe("groupOf", () => {
  it("takes the group of most words, and the first word in a tie", () => {
    expect(groupOf(["Sad", "Calm", "Peaceful"])).toBe("low-pleasant");
    expect(groupOf(["Anxious", "Calm"])).toBe("high-unpleasant");
    expect(groupOf(["Zorbed"])).toBeNull();
  });
});

describe("buildFeelingStatistics", () => {
  it("says nothing without a check-in in the period", () => {
    expect(build([row(2, ["Calm"])])).toBeNull();
  });

  it("counts each check-in once and shows the words of each group", () => {
    const stats = build([row(10, ["Calm"]), row(10, ["Calm", "Pleased"]), row(11, ["Anxious"]), row(12, ["Sad"]), row(13, ["Zorbed"])])!;
    expect([stats.checkIns, stats.days, stats.unsorted, stats.pleasantPercent]).toEqual([5, 4, 1, 50]);
    expect(stats.groups.find((g) => g.group === "low-pleasant")).toEqual({ group: "low-pleasant", count: 2, percent: 50, words: ["Calm"] });
  });

  it("shows a person or place only from three check-ins on", () => {
    const rows = [10, 11, 12].map((day) => row(day, [day === 12 ? "Sad" : "Calm"], { people: ["Friends"], places: day === 10 ? ["Park"] : [] }));
    const stats = build(rows)!;
    expect(stats.people).toEqual([{ name: "Friends", count: 3, pleasant: 2, percent: 67 }]);
    expect(stats.places).toEqual([]);
  });

  it("compares with the days before only when there were enough", () => {
    const now = [row(10, ["Calm"])];
    expect(build([...now, row(2, ["Sad"])])!.previousPleasantPercent).toBeNull();
    expect(build([...now, ...[1, 2, 3, 4, 5].map((day) => row(day, [day > 1 ? "Calm" : "Sad"]))])!.previousPleasantPercent).toBe(80);
  });

  it("counts a night once, however many check-ins repeat it", () => {
    const stats = build([row(10, ["Calm"], { sleepHours: 8 }), row(10, ["Calm"], { sleepHours: 8 }), row(11, ["Calm"], { sleepHours: 6 })])!;
    expect(stats.sleep).toEqual({ hours: 7, nights: 2 });
  });
});
