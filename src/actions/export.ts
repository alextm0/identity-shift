'use server';

/**
 * Full backup of a person's own data as JSON. For the file meant for an AI,
 * see /dashboard/export.
 */

import { getRequiredSession } from "@/lib/auth/server";
import { getFullRecord } from "@/queries/export";

export async function exportUserDataAction() {
    const { user } = await getRequiredSession();
    const { experiments, ...record } = await getFullRecord();

    return {
        exportDate: new Date().toISOString(),
        user: { id: user.id, name: user.name, email: user.email },
        data: { sprints: experiments, ...record },
        metadata: { version: "2.0" },
    };
}
