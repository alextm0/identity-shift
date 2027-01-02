'use server';

/**
 * Full backup of a person's own data as JSON. For the file meant for an AI,
 * see /dashboard/export.
 */

import { headers } from "next/headers";
import { getRequiredSession } from "@/lib/auth/server";
import { AppError } from "@/lib/errors";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getFullRecord } from "@/queries/export";

export async function exportUserDataAction() {
    const headerList = await headers();
    const origin = headerList.get("origin");
    const host = headerList.get("host");
    if (origin && host && origin.replace(/^https?:\/\//, "") !== host) {
        throw new AppError("Cross-Site Request Forgery attempt detected", "CSRF_ERROR");
    }

    const { user } = await getRequiredSession();
    await enforceRateLimit(`export-data:${user.id}`, 5, 60_000);

    const { experiments, ...record } = await getFullRecord();

    return {
        exportDate: new Date().toISOString(),
        user: { id: user.id, name: user.name, email: user.email },
        data: { sprints: experiments, ...record },
        metadata: { version: "2.0" },
    };
}
