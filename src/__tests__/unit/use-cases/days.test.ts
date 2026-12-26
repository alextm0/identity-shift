import { describe, expect, it } from "vitest";
import type { DailyLog, Feeling, HabitDay, SprintWithDetails } from "@/lib/types";
import { buildDays, monthsOf, searchDays, type DaysInput } from "@/use-cases/days";

const at = (key: string) => new Date(`${key}T10:00:00Z`);
const promise = (id: string, over: object = {}) => ({ id, text: id, type: "daily", kind: "do", scheduleDays: [0, 1, 2, 3, 4, 5, 6], ...over });
const sprint = {
  id: "s", name: "Try", active: true, startDate: at("2026-11-02"), endDate: at("2026-11-29"),
  goals: [{ id: "g", goalId: "y", goalText: "Goal", promises: [promise("write"), promise("walk", { type: "weekly", weeklyTarget: 3 }), promise("scroll", { kind: "avoid" })] }],
} as unknown as SprintWithDetails;
const log = (key: string, over: Partial<DailyLog> = {}) => ({ date: at(key), energy: 4, ...over }) as DailyLog;
const mark = (promiseId: string, key: string, completed: boolean) => ({ promiseId, date: at(key), completed });
const feeling = (day: string, time: string, over: Partial<Feeling> = {}) =>
  ({ day, at: `${day}T${time}`, feelings: ["Calm"], people: [], places: [], events: [], note: null, sleepHours: null, exerciseMin: null, meditationMin: null, steps: null, ...over }) as Feeling;

const build = (over: Partial<DaysInput> = {}) =>
  buildDays({ today: "2026-11-05", sprints: [sprint], logs: [], marks: [], feelings: [], habitDays: [], ...over });
const states = (over: Partial<DaysInput>, key: string) => build(over).find((day) => day.key === key)!.promises.map((p) => p.state);

describe("buildDays", () => {
  it("lists every day from the first record to today, newest first", () => {
    expect(build().map((day) => day.key)).toEqual(["2026-11-05", "2026-11-04", "2026-11-03", "2026-11-02"]);
    expect(build({ feelings: [feeling("2026-10-31", "20:00")] }).at(-1)!.key).toBe("2026-10-31");
    expect(build({ sprints: [] })).toEqual([]);
  });

  it("tells a day nobody wrote about apart from one that was not kept", () => {
    // "walk" is a weekly promise: no single day owes it, so there is nothing that is not known
    expect(states({}, "2026-11-04")).toEqual(["unknown", "open", "unknown"]);
    expect(states({ logs: [log("2026-11-04")] }, "2026-11-04")).toEqual(["missed", "open", "unknown"]);
    expect(states({}, "2026-11-05")).toEqual(["open", "open", "open"]);
  });

  it("asks for the promises of both experiments on a day they share", () => {
    const next = { ...sprint, id: "s2", startDate: new Date("2026-11-04T10:00:00Z"), goals: [{ ...sprint.goals[0], promises: [promise("read")] }] } as unknown as SprintWithDetails;
    const first = { ...sprint, active: false, endDate: new Date("2026-11-04T10:00:00Z") } as SprintWithDetails;
    const day = build({ sprints: [next, first], logs: [log("2026-11-04")] }).find(({ key }) => key === "2026-11-04")!;
    expect(day.promises.map((p) => [p.id, p.state])).toEqual([["read", "missed"], ["write", "missed"], ["walk", "open"], ["scroll", "unknown"]]);
  });

  it("uses the answers that were given", () => {
    const marks = [mark("write", "2026-11-04", true), mark("walk", "2026-11-04", false), mark("scroll", "2026-11-04", false)];
    expect(states({ marks, logs: [log("2026-11-04")] }, "2026-11-04")).toEqual(["kept", "open", "missed"]);
  });

  it("shows what was kept on a day off", () => {
    const weekdays = { ...sprint, goals: [{ ...sprint.goals[0], promises: [promise("write", { scheduleDays: [1] })] }] } as unknown as SprintWithDetails;
    const over = { sprints: [weekdays], logs: [log("2026-11-04")] };
    expect(states(over, "2026-11-04")).toEqual([]);
    expect(states({ ...over, marks: [mark("write", "2026-11-04", true)] }, "2026-11-04")).toEqual(["kept"]);
    expect(states({ ...over, marks: [mark("write", "2026-11-04", false)] }, "2026-11-04")).toEqual([]);
  });

  it("puts check-ins in order and takes the last number that is known", () => {
    const day = build({ feelings: [
      feeling("2026-11-04", "21:00", { feelings: ["Tired"], exerciseMin: 40 }), feeling("2026-11-04", "09:00", { sleepHours: 7, exerciseMin: 10 }),
    ] }).find((d) => d.key === "2026-11-04")!;
    expect(day.feelings.map((row) => row.time)).toEqual(["09:00", "21:00"]);
    expect([day.sleepHours, day.exerciseMin]).toEqual([7, 40]);
    expect(day.logged).toBe(false);
  });
});

describe("monthsOf", () => {
  it("joins empty days, and keeps today on its own row", () => {
    const [month] = monthsOf(build({ logs: [log("2026-11-02")] }), "2026-11-05");
    expect(month.rows.map((row) => (row.type === "day" ? row.day.key : `${row.from} ${row.to} ${row.count}`)))
      .toEqual(["2026-11-05", "2026-11-03 2026-11-04 2", "2026-11-02"]);
  });

  it("marks a run of unwritten days on which something was owed, so that they can be logged", () => {
    const [owed] = monthsOf(build({ logs: [log("2026-11-02")] }), "2026-11-05");
    expect(owed.rows[1]).toMatchObject({ type: "empty", count: 2, owed: true });
    // Nothing is due on a Wednesday or a Thursday here
    const mondays = { ...sprint, goals: [{ ...sprint.goals[0], promises: [promise("write", { scheduleDays: [1] })] }] } as unknown as SprintWithDetails;
    const [free] = monthsOf(build({ sprints: [mondays], logs: [log("2026-11-02")] }), "2026-11-05");
    expect(free.rows[1]).toMatchObject({ type: "empty", count: 2, owed: false });
  });

  it("keeps a day that only another app knows about", () => {
    const habitDays = [{ day: "2026-11-03", habit: "Read", kind: "do", state: "kept" } as HabitDay];
    expect(monthsOf(build({ habitDays }), "2026-11-05")[0].rows.filter((row) => row.type === "day")).toHaveLength(2);
  });
});

describe("searchDays", () => {
  const days = build({
    logs: [log("2026-11-03", { proof: "Walked to the café with Ana", noticed: "Rain" }), log("2026-11-04", { note: "Worked late" })],
    feelings: [feeling("2026-11-02", "10:00", { feelings: ["Peaceful"], places: ["Outside"] })],
  });
  const keys = (query: string) => searchDays(days, query).map((match) => match.day.key);

  it("finds own words, feelings, places and dates, with or without accents", () => {
    expect(keys("cafe")).toEqual(["2026-11-03"]);
    expect(keys("CAFÉ ana")).toEqual(["2026-11-03"]);
    expect(keys("peaceful outside")).toEqual(["2026-11-02"]);
    expect(keys("november 4")).toEqual(["2026-11-04"]);
  });

  it("needs every word, and ignores the names of promises", () => {
    expect(keys("cafe rain")).toEqual(["2026-11-03"]);
    expect(keys("cafe snow")).toEqual([]);
    expect(keys("scroll")).toEqual([]);
    expect(keys("  ")).toEqual([]);
  });

  it("marks the right word when an emoji comes before it", () => {
    const noted = build({ logs: [log("2026-11-03", { note: "😀😀 quiet walk" })] });
    expect(searchDays(noted, "walk")[0].found).toEqual(["😀😀 quiet ", "walk", ""]);
  });

  it("shows the words around what was found", () => {
    expect(searchDays(days, "cafe")[0].found).toEqual(["Walked to the ", "café", " with Ana"]);
  });
});

describe("comments on promises", () => {
  const note = (promiseId: string, key: string, text: string) => ({ promiseId, date: at(key), text });

  it("puts each comment on its day, with the name of its promise", () => {
    const days = build({ notes: [note("write", "2026-11-04", "Wrote on the train")] });
    expect(days.find((day) => day.key === "2026-11-04")!.comments).toMatchObject([{ promise: "write", text: "Wrote on the train" }]);
    expect(days.find((day) => day.key === "2026-11-03")!.comments).toEqual([]);
  });

  it("counts a day with only a comment as one with something on it, and finds it by its words", () => {
    const days = build({ today: "2026-11-05", sprints: [sprint], notes: [note("write", "2026-10-20", "Before it began")] });
    const before = days.find((day) => day.key === "2026-10-20")!;
    expect(monthsOf(days, "2026-11-05").flatMap((month) => month.rows).some((row) => row.type === "day" && row.day === before)).toBe(true);
    expect(searchDays(days, "before it").map((match) => match.day.key)).toEqual(["2026-10-20"]);
  });
});
