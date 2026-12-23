import { describe, it, expect } from "vitest";
import { commitmentInWindow } from "@/use-cases/commitments";
import { keptTotal } from "@/use-cases/kept-total";

const daily = { type: "daily", scheduleDays: [0, 1, 2, 3, 4, 5, 6] };
const weekly3 = { type: "weekly", weeklyTarget: 3 };
// Sprint Sun 20 Dec 2026 to Sun 3 Jan 2027
const sprint = { startDate: new Date(2026, 11, 20), endDate: new Date(2027, 0, 3) };
const mon14 = new Date(2026, 11, 14);
const sun20 = new Date(2026, 11, 20);

describe("commitmentInWindow", () => {
    it("counts only the sprint day in a week the sprint just started", () => {
        expect(commitmentInWindow(daily, mon14, sun20, sprint)).toBe(1);
    });
    it("caps a weekly promise by the days the sprint is running", () => {
        expect(commitmentInWindow(weekly3, mon14, sun20, sprint)).toBe(1);
    });
    it("full week inside the sprint: 7 daily, 3 weekly", () => {
        const mon21 = new Date(2026, 11, 21);
        const sun27 = new Date(2026, 11, 27);
        expect(commitmentInWindow(daily, mon21, sun27, sprint)).toBe(7);
        expect(commitmentInWindow(weekly3, mon21, sun27, sprint)).toBe(3);
    });
    it("respects scheduled weekdays", () => {
        const weekdays = { type: "daily", scheduleDays: [1, 2, 3, 4, 5] };
        expect(commitmentInWindow(weekdays, new Date(2026, 11, 21), new Date(2026, 11, 27), sprint)).toBe(5);
    });
    it("is zero before the sprint starts", () => {
        expect(commitmentInWindow(daily, new Date(2026, 11, 1), new Date(2026, 11, 7), sprint)).toBe(0);
    });
});

describe("a range of weeks", () => {
    it("December target is judged from the sprint start only, weekly promise by week", () => {
        const dec1 = new Date(2026, 11, 1);
        const dec31 = new Date(2026, 11, 31);
        const stored = { startDate: "2026-12-20T10:00:00Z", endDate: "2027-01-03T10:00:00Z" };
        const target = (promise: { type: string }) => keptTotal([{ promise: { id: "p", ...promise }, sprint: stored }], new Map(), dec1, dec31).target;
        // 20 Dec to 31 Dec = 12 days of daily promise
        expect(target(daily)).toBe(12);
        // week of 14 Dec: 1 day -> 1; week of 21 Dec: 3; week of 28 Dec: 3 (28 Dec to 31 Dec is 4 days)
        expect(target(weekly3)).toBe(1 + 3 + 3);
    });
});
