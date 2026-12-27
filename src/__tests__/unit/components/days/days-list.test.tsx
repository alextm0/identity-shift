import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DaysList } from "@/components/days/days-list";
import type { DayRecord } from "@/use-cases/days";

const day = (key: string, more: Partial<DayRecord> = {}): DayRecord => ({
  key, logged: false, off: false, promises: [], energy: null, blocker: null, win: null, proof: null, noticed: null, note: null,
  comments: [], feelings: [], sleepHours: null, exerciseMin: null, meditationMin: null, steps: null, habits: [], ...more,
});
const owed = { promises: [{ id: "p", same: "p", text: "Read", avoid: false, color: "green" as const, icon: "book" as const, weekly: false, state: "unknown" as const }] };

describe("the list of days", () => {
  it("shows each missed day on its own row, which leads to where it is written", () => {
    render(<DaysList today="2026-12-26" days={[
      day("2026-12-26"), day("2026-12-25", owed), day("2026-12-24", owed), day("2026-12-23", { off: true }), day("2026-12-22", { logged: true, win: "Slept well" }),
    ]} />);
    const rows = within(screen.getByRole("region", { name: "December 2026" })).getAllByRole("listitem");
    expect(rows).toHaveLength(5);
    expect(within(rows[1]).getByRole("link")).toHaveAttribute("href", "/dashboard/daily?date=2026-12-25&from=days");
    expect(within(rows[1]).getByRole("link", { name: "Friday, December 25: Not logged" })).toBeInTheDocument();
    expect(within(rows[3]).getByRole("link", { name: "Wednesday, December 23: Day off" })).toBeInTheDocument();
    expect(rows[4]).toHaveTextContent("Slept well");
  });

  const written = [
    day("2026-12-26", { logged: true, energy: 4, promises: [{ ...owed.promises[0], state: "kept" }] }),
    day("2026-12-25", { logged: true, win: "Ran in the snow" }),
    day("2026-12-24", { logged: true, noticed: "Slept badly" }),
  ];

  it("opens a day where it is, and leafs to the ones beside it", () => {
    render(<DaysList today="2026-12-27" days={written} />);
    fireEvent.click(screen.getByRole("button", { name: /Friday, December 25/ }));
    const sheet = () => screen.getByRole("dialog");
    expect(sheet()).toHaveAccessibleName("Friday, December 25");
    expect(sheet()).toHaveTextContent("Ran in the snow");
    fireEvent.click(within(sheet()).getByRole("button", { name: "The day after" }));
    expect(sheet()).toHaveAccessibleName("Saturday, December 26");
    expect(sheet()).toHaveTextContent("1 of 1 kept");
    expect(sheet()).toHaveTextContent("Good");
    expect(within(sheet()).getByRole("button", { name: "The day after" })).toBeDisabled();
    expect(within(sheet()).getByRole("link", { name: "Edit" })).toHaveAttribute("href", "/dashboard/daily?date=2026-12-26&from=days");
  });

  it("shows only the wins, and finds a day by its words", () => {
    render(<DaysList today="2026-12-27" days={written} />);
    fireEvent.click(screen.getByRole("button", { name: "Wins" }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Wins");
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Search your days" }), { target: { value: "badly" } });
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("1 day");
    fireEvent.click(screen.getByRole("button", { name: "Close the search" }));
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });
});
