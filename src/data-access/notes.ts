import { randomUUID } from "crypto";
import { and, eq, inArray } from "drizzle-orm";
import { normalizeDate, withDatabaseErrorHandling } from "@/lib/data-access/base";
import { db } from "@/lib/db";
import { promiseNote } from "@/lib/db/schema";

const columns = { promiseId: promiseNote.promiseId, date: promiseNote.date, text: promiseNote.text };

/** The comments on some promises of one person. */
export async function getPromiseNotes(userId: string, promiseIds: string[]) {
  return await withDatabaseErrorHandling(
    async () => await db.select(columns).from(promiseNote)
      .where(and(eq(promiseNote.userId, userId), inArray(promiseNote.promiseId, promiseIds))),
    "Failed to read the comments"
  );
}

/** Every comment a person wrote. */
export async function getAllPromiseNotes(userId: string) {
  return await withDatabaseErrorHandling(
    async () => await db.select(columns).from(promiseNote).where(eq(promiseNote.userId, userId)),
    "Failed to read the comments"
  );
}

/**
 * Writes, changes or takes away the comment of one day. `others` are the same promise in other experiments: a day has
 * one comment for it, so theirs for that day goes.
 */
export async function setPromiseNote(
  userId: string,
  { promiseId, others, date, text }: { promiseId: string; others: string[]; date: Date; text: string }
) {
  return await withDatabaseErrorHandling(
    async () => await db.transaction(async (tx) => {
      const day = normalizeDate(date);
      const its = (ids: string[]) => and(eq(promiseNote.userId, userId), eq(promiseNote.date, day), inArray(promiseNote.promiseId, ids));
      if (!text) {
        await tx.delete(promiseNote).where(its([promiseId, ...others]));
        return;
      }
      if (others.length > 0) await tx.delete(promiseNote).where(its(others));
      await tx.insert(promiseNote).values({ id: randomUUID(), userId, promiseId, date: day, text }).onConflictDoUpdate({
        target: [promiseNote.promiseId, promiseNote.date],
        set: { text, updatedAt: new Date() },
      });
    }),
    "Failed to save the comment"
  );
}
