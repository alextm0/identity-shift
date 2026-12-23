import { describe, expect, it } from "vitest";
import { latest } from "@/use-cases/days";

describe("the numbers of a day with several check-ins", () => {
  it("takes the last one that knows", () => {
    expect(latest([20, null, 35])).toBe(35);
  });

  it("does not let a later 0 take the place of a number", () => {
    expect(latest([30, 0])).toBe(30);
  });

  it("keeps a 0 when nothing else was said", () => {
    expect(latest([null, 0])).toBe(0);
    expect(latest([null])).toBeNull();
  });
});
