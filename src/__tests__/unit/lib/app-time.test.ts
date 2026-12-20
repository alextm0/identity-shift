import { describe, it, expect } from "vitest";
import { appNow, APP_TIMEZONE } from "@/lib/date-utils";

describe("appNow", () => {
    it("uses Bucharest by default", () => {
        expect(APP_TIMEZONE).toBe("Europe/Bucharest");
    });

    it("puts 00:30 in Romania on the new calendar day even when UTC is still the day before", () => {
        // 2026-12-19 22:30 UTC = 2026-12-20 00:30 in Bucharest (UTC+2)
        const d = appNow(new Date("2026-12-19T22:30:00Z"));
        expect([d.getFullYear(), d.getMonth() + 1, d.getDate()]).toEqual([2026, 12, 20]);
        expect([d.getHours(), d.getMinutes()]).toEqual([0, 30]);
    });

    it("keeps 23:30 in Romania on the same calendar day", () => {
        // 2026-12-20 21:30 UTC = 2026-12-20 23:30 Bucharest
        const d = appNow(new Date("2026-12-20T21:30:00Z"));
        expect([d.getDate(), d.getHours()]).toEqual([20, 23]);
    });

    it("handles summer time (UTC+3)", () => {
        // 2026-07-10 21:30 UTC = 2026-07-11 00:30 Bucharest
        const d = appNow(new Date("2026-07-10T21:30:00Z"));
        expect([d.getMonth() + 1, d.getDate(), d.getHours()]).toEqual([7, 11, 0]);
    });
});
