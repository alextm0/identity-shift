import { MAX_PROMISES } from "@/lib/validators";
import { shiftDay } from "./days-off";

export interface Archivable {
  id: string;
  /** The first day on which it owes nothing any more, YYYY-MM-DD. */
  archivedOn?: string | null;
}

export type ArchiveChange = { archivedOn: string | null } | { problem: string };

/** The promises that still take one of the places in an experiment. */
export const notArchived = <P extends Pick<Archivable, "archivedOn">>(promises: P[]) => promises.filter((p) => !p.archivedOn);

/** Puts a promise away from today on. An answer that was given today still counts, so then it is from tomorrow on. */
export function archive(promises: Archivable[], id: string, today: string, answeredToday: boolean): ArchiveChange {
  const running = notArchived(promises);
  if (!running.some((p) => p.id === id)) return { problem: "This promise is archived already." };
  if (running.length === 1) return { problem: "This is the only promise left. End the experiment instead." };
  return { archivedOn: answeredToday ? shiftDay(today, 1) : today };
}

/** Only until the day after: later, the days in between would turn into misses. */
export const canBringBack = (promises: Archivable[], archivedOn: string, today: string) =>
  today <= shiftDay(archivedOn, 1) && notArchived(promises).length < MAX_PROMISES;

export function bringBack(promises: Archivable[], id: string, today: string): ArchiveChange {
  const archivedOn = promises.find((p) => p.id === id)?.archivedOn;
  if (!archivedOn) return { problem: "This promise is not archived." };
  if (notArchived(promises).length >= MAX_PROMISES) return { problem: `There are ${MAX_PROMISES} promises already. Archive another one first.` };
  if (!canBringBack(promises, archivedOn, today)) return { problem: "It was archived too long ago. Add a promise and pick it under “Continue an earlier one”, and its streak goes on." };
  return { archivedOn: null };
}
