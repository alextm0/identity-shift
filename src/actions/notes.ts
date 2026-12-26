"use server";

/** Comments on a promise, one a day. Only ever on the person's own promises: the ids come from the browser. */

import { getPromiseNotes, setPromiseNote } from "@/data-access/notes";
import { getSprints } from "@/data-access/sprints";
import { createAction } from "@/lib/actions/middleware";
import { success } from "@/lib/actions/result";
import { dayKey, toStoredDay } from "@/lib/date-utils";
import { BusinessRuleError, NotFoundError } from "@/lib/errors";
import { revalidateDashboard } from "@/lib/revalidate";
import { sanitizeText } from "@/lib/sanitize";
import { getUserNow } from "@/lib/user-time-zone";
import { MAX_NOTE, PromiseNoteSchema, PromiseNotesSchema } from "@/lib/validators";
import { sameKey } from "@/use-cases/streaks";

/** The ids of one promise in every experiment it went on in, the oldest experiment first. */
async function partsOf(userId: string, promiseId: string) {
  const sprints = await getSprints(userId);
  const all = [...sprints].sort((a, b) => dayKey(a.startDate).localeCompare(dayKey(b.startDate)))
    .flatMap((sprint) => sprint.goals.flatMap((goal) => goal.promises));
  const found = all.find((promise) => promise.id === promiseId);
  if (!found) throw new NotFoundError("That promise is not there any more.");
  return all.filter((promise) => sameKey(promise) === sameKey(found)).map((promise) => promise.id);
}

export const getPromiseNotesAction = createAction(
  PromiseNotesSchema,
  async (userId, { promiseId }) => {
    const ids = await partsOf(userId, promiseId);
    const rows = await getPromiseNotes(userId, ids);
    // Oldest experiment first, so that the newest has the last word where two wrote on one day
    const notes = Object.fromEntries([...rows]
      .sort((a, b) => ids.indexOf(a.promiseId) - ids.indexOf(b.promiseId))
      .map((row) => [dayKey(row.date), row.text]));
    return success({ notes });
  },
  { rateLimit: { key: "read-notes", limit: 120, windowMs: 60000 }, errorMessage: "Could not load your comments.", returnErrors: true }
);

export const setPromiseNoteAction = createAction(
  PromiseNoteSchema,
  async (userId, { promiseId, date, text }) => {
    if (dayKey(date) > dayKey(toStoredDay(await getUserNow(userId)))) throw new BusinessRuleError("That day has not come yet.");
    const ids = await partsOf(userId, promiseId);
    const clean = sanitizeText(text.trim(), MAX_NOTE);
    await setPromiseNote(userId, { promiseId, others: ids.filter((id) => id !== promiseId), date, text: clean });
    revalidateDashboard();
    return success({ text: clean });
  },
  { rateLimit: { key: "save-note", limit: 60, windowMs: 60000 }, errorMessage: "Could not save your comment. Please try again.", returnErrors: true }
);
