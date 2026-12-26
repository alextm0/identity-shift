import { format } from "date-fns";
import { eq } from "drizzle-orm";
import { getDailyLogs } from "@/data-access/daily-logs";
import { getFeelings, getHabitDays } from "@/data-access/imports";
import { getAllPromiseNotes } from "@/data-access/notes";
import { getSprints } from "@/data-access/sprints";
import { getRequiredSession } from "@/lib/auth/server";
import { db } from "@/lib/db";
import { promiseLog } from "@/lib/db/schema";
import { getUserNow } from "@/lib/user-time-zone";
import { buildDays } from "@/use-cases/days";

/** Every day on record, from every source. */
export async function getDays() {
  const { user } = await getRequiredSession();
  const [now, sprints, logs, marks, feelings, habitDays, notes] = await Promise.all([
    getUserNow(user.id),
    getSprints(user.id),
    getDailyLogs(user.id, 10000),
    db.select({ promiseId: promiseLog.promiseId, date: promiseLog.date, completed: promiseLog.completed })
      .from(promiseLog).where(eq(promiseLog.userId, user.id)),
    getFeelings(user.id),
    getHabitDays(user.id),
    getAllPromiseNotes(user.id),
  ]);
  const today = format(now, "yyyy-MM-dd");
  return { today, daysOff: sprints[0]?.daysOff ?? [], days: buildDays({ today, sprints, logs, marks, feelings, habitDays, notes }) };
}
