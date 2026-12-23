'use server';

import { revalidateTag } from "next/cache";
import { z } from "zod";
import { changeDaysOff, changeSettings } from "@/data-access/settings";
import { setPromiseLook } from "@/data-access/promises";
import { createAction } from "@/lib/actions/middleware";
import { success } from "@/lib/actions/result";
import { BusinessRuleError } from "@/lib/errors";
import { PromiseLookSchema } from "@/lib/promise-look";
import { revalidateDashboard } from "@/lib/revalidate";
import { DayRangeSchema, UserSettingsSchema, type DayRange } from "@/lib/user-settings";
import { getUserNow } from "@/lib/user-time-zone";
import { addRange, endRange, type DaysOffChange } from "@/use-cases/days-off";
import { localKey } from "@/use-cases/promise-days";

export const changeSettingsAction = createAction(
    UserSettingsSchema.omit({ daysOff: true }).partial().strict(),
    async (userId, change) => {
        await changeSettings(userId, change);
        revalidateTag("settings", { expire: 0 });
        revalidateDashboard();
        return success({ saved: true });
    },
    {
        rateLimit: { key: 'change-settings', limit: 60, windowMs: 60000 },
        errorMessage: "Could not save that setting. Please try again.",
        returnErrors: true
    }
);

/** What is off is part of what was owed, so a rule decides on the server, with the person's own today. */
async function saveDaysOff(userId: string, rule: (daysOff: DayRange[], today: string) => DaysOffChange) {
    const today = localKey(await getUserNow(userId));
    const change = await changeDaysOff(userId, (daysOff) => rule(daysOff, today));
    if ('problem' in change) throw new BusinessRuleError(change.problem);
    revalidateTag("settings", { expire: 0 });
    revalidateDashboard();
    return success({ daysOff: change.daysOff });
}

const DAYS_OFF_OPTIONS = {
    rateLimit: { key: 'days-off', limit: 30, windowMs: 60000 },
    errorMessage: "Could not save your days off. Please try again.",
    returnErrors: true
};

export const addDaysOffAction = createAction(
    DayRangeSchema,
    (userId, range) => saveDaysOff(userId, (daysOff, today) => addRange(daysOff, range, today)),
    DAYS_OFF_OPTIONS
);

/** Takes back days off that are to come, or ends the ones that are running. */
export const endDaysOffAction = createAction(
    z.object({ from: z.string().max(10) }),
    (userId, { from }) => saveDaysOff(userId, (daysOff, today) => endRange(daysOff, from, today)),
    DAYS_OFF_OPTIONS
);

export const setPromiseLookAction = createAction(
    PromiseLookSchema,
    async (userId, { promiseId, ...look }) => {
        await setPromiseLook(userId, promiseId, look);
        revalidateDashboard();
        return success({ saved: true });
    },
    {
        rateLimit: { key: 'promise-look', limit: 60, windowMs: 60000 },
        errorMessage: "Could not save the look. Please try again.",
        returnErrors: true
    }
);
