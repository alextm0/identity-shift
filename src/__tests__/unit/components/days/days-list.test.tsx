import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DaysList } from "@/components/days/days-list";
import type { DayRecord } from "@/use-cases/days";

const day = (key: string, more: Partial<DayRecord> = {}): DayRecord => ({
  key, logged: false, off: false, promises: [], energy: null, blocker: null, win: null, proof: null, noticed: null, note: null,
  comments: [], feelings: [], sleepHours: null, exerciseMin: null, meditationMin: null, steps: null, habits: [], ...more,
});
const owed = { promises: [{ id: "p", same: "p", text: "Read", avoid: false, color: "green" as const, state: "unknown" as const }] };

describe("the list of days", () => {
  it("shows each missed day on its own row, which leads to where it is written", () => {
    render(<DaysList today="2026-12-26" days={[
      day("2026-12-26"), day("2026-12-25", owed), day("2026-12-24", owed), day("2026-12-23", { off: true }), day("2026-12-22", { logged: true, win: "Slept well" }),
    ]} />);
    const rows = within(screen.getByRole("region", { name: "December 2026" })).getAllByRole("listitem");
    expect(rows).toHaveLength(5);
    expect(within(rows[1]).getByRole("link")).toHaveAttribute("href", "/dashboard/daily?date=2026-12-25&from=days");
    expect(rows[1]).toHaveTextContent("Not logged");
    expect(rows[3]).toHaveTextContent("Day off");
    expect(rows[4]).toHaveTextContent("Slept well");
  });
});
