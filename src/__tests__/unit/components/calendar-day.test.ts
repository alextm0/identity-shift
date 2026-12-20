import { describe, it, expect } from "vitest";
import { asCalendarDay } from "@/components/dashboard/MiniCalendar";

describe("asCalendarDay", () => {
    it("handles a Date and the ISO string a cached Date turns into", () => {
        const d = new Date("2026-12-20T00:00:00.000Z");
        const a = asCalendarDay(d);
        const b = asCalendarDay(d.toISOString());
        expect([a.getFullYear(), a.getMonth(), a.getDate()]).toEqual([2026, 11, 20]);
        expect(b.getTime()).toBe(a.getTime());
    });
});
