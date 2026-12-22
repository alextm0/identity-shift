'use server';

import { revalidateTag } from "next/cache";
import { changeSettings } from "@/data-access/settings";
import { setPromiseLook } from "@/data-access/promises";
import { createAction } from "@/lib/actions/middleware";
import { success } from "@/lib/actions/result";
import { PromiseLookSchema } from "@/lib/promise-look";
import { revalidateDashboard } from "@/lib/revalidate";
import { UserSettingsSchema } from "@/lib/user-settings";

export const changeSettingsAction = createAction(
    UserSettingsSchema.partial().strict(),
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
