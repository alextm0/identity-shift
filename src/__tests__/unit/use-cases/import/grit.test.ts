import { describe, expect, it } from "vitest";
import { ImportHabitsSchema } from "@/lib/validators/import";
import { readGrit } from "@/use-cases/import/grit";

const LOG = [{ at: "2026-11-03T08:00:00Z", source: "app", value: 1 }];
const file = (type: string, days: object[]) =>
  JSON.stringify({ schema_version: 6, habits: [{ id: "h1", name: " Stretch ", type, unit: "count", days }] });
const states = (type: string, days: object[]) =>
  readGrit(file(type, days.map((day, i) => ({ date: `2026-11-0${i + 1}`, goal: 1, ...day })))).rows.map((row) => row.state);

describe("readGrit", () => {
  it("reads days of a good habit that were marked", () => {
    expect(states("good", [
      { state: "completed", count: 1, logs: LOG }, { state: "partial", count: 1, goal: 2, logs: LOG }, { state: "failed", count: 0 },
      { state: "skipped", count: 0 }, { state: "not_scheduled", count: 1, logs: LOG },
    ])).toEqual(["kept", "partly", "missed", "skipped", "kept"]);
  });

  it("leaves out what Grit filled in by itself", () => {
    const { rows, left } = readGrit(file("good", [
      { date: "2026-11-01", state: "missed", count: 0, logs: [] }, { date: "2026-11-02", state: "completed", count: 1, logs: LOG },
    ]));
    expect(rows.map((row) => row.day)).toEqual(["2026-11-02"]);
    expect(left).toBe(1);
    expect(() => readGrit(file("bad", [{ date: "2026-11-01", state: "completed", count: 0 }]))).toThrow("No day");
  });

  it("reads a bad habit the other way round", () => {
    expect(states("bad", [{ state: "completed", count: 1, goal: 2, logs: LOG }, { state: "missed", count: 3, logs: LOG }, { state: "failed" }]))
      .toEqual(["kept", "missed", "missed"]);
  });

  it("keeps the number of a habit that is only tracked, and a note without an answer", () => {
    const { rows } = readGrit(file("track", [
      { date: "2026-11-01", state: "completed", count: 72.5, logs: LOG },
      { date: "2026-11-02", state: "missed", count: 0, notes: [{ at: "x", content: "Forgot the scale" }] },
    ]));
    expect(rows).toMatchObject([
      { externalId: "h1:2026-11-01", habit: "Stretch", kind: "track", state: "tracked", amount: 72.5, note: null },
      { state: "noted", note: "Forgot the scale" },
    ]);
    expect(ImportHabitsSchema.safeParse({ rows }).success).toBe(true);
  });

  it("refuses another file", () => {
    expect(() => readGrit("Date,Mood")).toThrow("not a Grit export");
    expect(() => readGrit('{"a":1}')).toThrow("not a Grit export");
  });
});
