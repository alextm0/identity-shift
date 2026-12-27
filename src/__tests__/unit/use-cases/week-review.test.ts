import { describe, expect, it } from "vitest";
import { reviewWeek } from "@/use-cases/week-review";

describe("reviewWeek", () => {
  it("finds the Sunday of reviews saved now and of older ones, east and west", () => {
    for (const at of ["2026-11-15T10:00:00Z", "2026-11-15T21:59:59Z", "2026-11-16T07:59:59Z", "2026-11-15T10:59:59Z"]) {
      expect(reviewWeek(at)).toBe("2026-11-15");
    }
  });
});
