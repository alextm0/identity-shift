import { describe, expect, it } from "vitest";
import { readHowWeFeel } from "@/use-cases/import/how-we-feel";
import { isRealDay } from "@/lib/validators/import";

const file = (...lines: string[]) => ["Date,Mood", ...lines].join("\n");

describe("bringing in check-ins", () => {
  it("reads September written as Sept", () => {
    const { rows, unreadable } = readHowWeFeel(file("2026 Wed Sept 2 8:05 PM,Calm"), 0);
    expect(unreadable).toBe(0);
    expect(rows[0].at).toBe("2026-09-02T20:05");
  });

  it("knows two check-ins of one minute by their feelings, whatever their order in the file", () => {
    const one = readHowWeFeel(file("2026 Wed Sep 2 8:05 PM,Calm", "2026 Wed Sep 2 8:05 PM,Tired"), 0).rows;
    const other = readHowWeFeel(file("2026 Wed Sep 2 8:05 PM,Tired", "2026 Wed Sep 2 8:05 PM,Calm"), 0).rows;
    const byFeeling = (rows: typeof one) => Object.fromEntries(rows.map((row) => [row.feelings[0], row.externalId]));
    expect(byFeeling(other)).toEqual(byFeeling(one));
    expect(new Set(one.map((row) => row.externalId)).size).toBe(2);
  });

  it("takes only days that exist, from 2000 to tomorrow", () => {
    expect(isRealDay("2026-02-28")).toBe(true);
    expect(isRealDay("2026-02-30")).toBe(false);
    expect(isRealDay("0026-09-02")).toBe(false);
    expect(isRealDay("9999-01-01")).toBe(false);
  });
});
