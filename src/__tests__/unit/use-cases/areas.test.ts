import { expect, it } from "vitest";
import { inWheelOrder } from "@/use-cases/areas";

it("puts goals in the order of the wheel, and those without an area last", () => {
  const goals = [{ id: "none" }, { id: "money", category: "finances" }, { id: "old", category: "gone" }, { id: "run", category: "health" }, { id: "swim", category: "health" }];
  expect(inWheelOrder(goals).map((g) => g.id)).toEqual(["run", "swim", "money", "none", "old"]);
});
