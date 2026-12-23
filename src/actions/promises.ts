'use server';

import { z } from "zod";
import { revalidateTag } from "next/cache";
import { changeArchive } from "@/data-access/promises";
import { createAction } from "@/lib/actions/middleware";
import { success } from "@/lib/actions/result";
import { BusinessRuleError } from "@/lib/errors";
import { revalidateDashboard } from "@/lib/revalidate";
import { getUserNow } from "@/lib/user-time-zone";
import { archive, bringBack } from "@/use-cases/archive";
import { localKey } from "@/use-cases/promise-days";

const PromiseIdSchema = z.object({ promiseId: z.string().min(1).max(100) });

type Rule = typeof archive;

/** The rule decides on the server, with the person's own today and the promises as they are saved. */
async function saveArchive(userId: string, promiseId: string, rule: Rule) {
    const today = localKey(await getUserNow(userId));
    const change = await changeArchive(userId, promiseId, today, (promises, answered) => rule(promises, promiseId, today, answered));
    if ('problem' in change) throw new BusinessRuleError(change.problem);
    revalidateDashboard();
    revalidateTag("sprints", { expire: 0 });
    return success({ archivedOn: change.archivedOn });
}

const OPTIONS = {
    rateLimit: { key: 'archive-promise', limit: 30, windowMs: 60000 },
    errorMessage: "Could not save that. Please try again.",
    returnErrors: true
};

/** Puts a promise away and keeps its record. */
export const archivePromiseAction = createAction(PromiseIdSchema, (userId, { promiseId }) => saveArchive(userId, promiseId, archive), OPTIONS);

/** Undoes that, until the day after. */
export const bringBackPromiseAction = createAction(PromiseIdSchema, (userId, { promiseId }) => saveArchive(userId, promiseId, bringBack), OPTIONS);
