import { eq } from "drizzle-orm";
import { withDatabaseErrorHandling } from "@/lib/data-access/base";
import { db } from "@/lib/db";
import { promiseAmount } from "@/lib/db/schema";

/** Everything that was ever counted, for promises with a target. */
export async function getAmounts(userId: string) {
  return await withDatabaseErrorHandling(
    async () => await db.select({ promiseId: promiseAmount.promiseId, date: promiseAmount.date, amount: promiseAmount.amount })
      .from(promiseAmount).where(eq(promiseAmount.userId, userId)),
    "Failed to read the amounts"
  );
}
