import { describe, expect, it } from "vitest";
import { goalChoices } from "@/use-cases/year";
import { shareOf } from "@/use-cases/year-steps";

describe("how far a guided flow is", () => {
  it("is nothing before it is opened, never done before it is finished, and done after", () => {
    expect(shareOf(null, 4)).toBe(0);
    expect(shareOf({ status: "draft", currentStep: null }, 4)).toBeCloseTo(0.2);
    expect(shareOf({ status: "draft", currentStep: 4 }, 4)).toBeLessThan(1);
    expect(shareOf({ status: "draft", currentStep: 99 }, 4)).toBeLessThan(1);
    expect(shareOf({ status: "completed", currentStep: 1 }, 4)).toBe(1);
  });
});

describe("the goals an experiment can serve", () => {
  it("lists one that was taken over into the next plan once, with its part of life", () => {
    const plan = (year: number, category: string) => ({ year, annualGoals: [{ id: "run", text: "Run", category }] }) as never;
    expect(goalChoices([plan(2027, "health"), plan(2026, "career")])).toMatchObject([{ id: "run", year: 2027, category: "health" }]);
  });
});
