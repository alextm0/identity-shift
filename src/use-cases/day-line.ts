import { BLOCKERS, type BlockerTag } from "@/lib/blockers";

/** What was written about one day, as the end of the day shows it. */
export interface DayLine {
  energy: number | null;
  win: string;
  noticed: string;
  /** One line on what was done. */
  proof?: string;
  /** What got in the way. */
  blocker?: BlockerTag | null;
  /** Anything else was written in the full form. */
  more: boolean;
}

export const isWritten = ({ energy, win, noticed, proof, blocker, more }: DayLine) =>
  energy !== null || win !== "" || noticed !== "" || Boolean(proof) || Boolean(blocker) || more;

interface Log {
  energy?: number | null;
  win?: string | null;
  noticed?: string | null;
  proof?: string | null;
  blockerTag?: string | null;
  note?: string | null;
}

export function dayLineOf(log: Log | null | undefined, promises: { kind: string; keptToday: boolean }[]): DayLine {
  return {
    energy: log?.energy ?? null,
    win: log?.win ?? "",
    noticed: log?.noticed ?? "",
    proof: log?.proof ?? "",
    blocker: BLOCKERS.find(({ value }) => value === log?.blockerTag)?.value ?? null,
    // Something to avoid only reads as clean today once the day was finished, so that counts as written
    more: Boolean(log?.note || (log && promises.some((p) => p.kind === "avoid" && p.keptToday))),
  };
}
