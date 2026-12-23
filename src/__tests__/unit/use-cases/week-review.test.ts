import { describe, expect, it } from "vitest";
import { changeBefore, changeThisWeek, firstShareLine, isReviewDue, reviewWeek, weekToReview } from "@/use-cases/week-review";

const review = (sunday: string, over: object = {}) =>
  ({ weekEndDate: new Date(`${sunday}T10:00:00Z`), oneChange: "CUT_SCOPE", changeText: null, ...over });
// 2026-11-15 is a Sunday
const on = (day: number) => new Date(2026, 10, day, 20, 0);

describe("reviewWeek", () => {
  it("finds the Sunday of reviews saved now and of older ones, east and west", () => {
    for (const at of ["2026-11-15T10:00:00Z", "2026-11-15T21:59:59Z", "2026-11-16T07:59:59Z", "2026-11-15T10:59:59Z"]) {
      expect(reviewWeek(at)).toBe("2026-11-15");
    }
  });
});

describe("weekToReview", () => {
  it("is this week, or the last one until Wednesday when it was not reviewed", () => {
    expect(weekToReview(on(15), [], ["2026-11-12"])).toBe("2026-11-15");
    expect(weekToReview(on(17), [], ["2026-11-12"])).toBe("2026-11-15");
    expect(weekToReview(on(17), [review("2026-11-15")], ["2026-11-12"])).toBe("2026-11-22");
    expect(weekToReview(on(17), [], ["2026-11-16"])).toBe("2026-11-22");
    expect(weekToReview(on(19), [], ["2026-11-12"])).toBe("2026-11-22");
  });
});

describe("isReviewDue", () => {
  it("asks on Sunday, and early in the week after, only when something was written", () => {
    expect(isReviewDue(on(14), [], ["2026-11-12"])).toBe(false);
    expect(isReviewDue(on(15), [], ["2026-11-12"])).toBe(true);
    expect(isReviewDue(on(15), [], [])).toBe(false);
    expect(isReviewDue(on(15), [review("2026-11-15")], ["2026-11-12"])).toBe(false);
    expect(isReviewDue(on(16), [], ["2026-11-12"])).toBe(true);
    expect(isReviewDue(on(16), [review("2026-11-15")], ["2026-11-12", "2026-11-16"])).toBe(false);
  });
});

describe("the change", () => {
  it("stays for the week after the review", () => {
    const reviews = [review("2026-11-08", { changeText: "Old" }), review("2026-11-15", { changeText: "Phone out of the room" })];
    expect(changeThisWeek(reviews, on(15))?.changeText).toBe("Phone out of the room");
    expect(changeThisWeek(reviews, on(22))?.changeText).toBe("Phone out of the room");
    expect(changeThisWeek(reviews, on(23))).toBeNull();
    expect(changeThisWeek([review("2026-11-15", { oneChange: "KEEP_SAME" })], on(16))).toBeNull();
  });

  it("is looked back at in the next review, unless it is too long ago", () => {
    const reviews = [review("2026-11-15"), review("2026-11-08", { changeText: "Walk first" })];
    expect(changeBefore(reviews, "2026-11-15")?.changeText).toBe("Walk first");
    expect(changeBefore([review("2026-10-25")], "2026-11-15")).toBeNull();
    expect(changeBefore([], "2026-11-15")).toBeNull();
  });
});

describe("firstShareLine", () => {
  it("says what was kept and what comes next", () => {
    expect(firstShareLine({ kept: 9, target: 12, change: "Phone out of the room.", isOver: false })).toBe("This week I kept 9 of 12 promises. Next week: Phone out of the room.");
    expect(firstShareLine({ kept: 2, target: 3, change: "Walk first", isOver: true })).toBe("Last week I kept 2 of 3 promises. This week: Walk first.");
    expect(firstShareLine({ kept: 0, target: 0, change: null, isOver: false })).toBe("I looked back at my week.");
  });
});
