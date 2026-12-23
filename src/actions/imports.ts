'use server';

import { revalidateTag } from "next/cache";
import { getImportSummary, removeImport, saveFeelings, saveHabitDays } from "@/data-access/imports";
import { createAction } from "@/lib/actions/middleware";
import { success } from "@/lib/actions/result";
import { revalidateDashboard } from "@/lib/revalidate";
import { ImportFeelingsSchema, ImportHabitsSchema, RemoveImportSchema } from "@/lib/validators/import";

const SAVE = {
    rateLimit: { key: 'import', limit: 200, windowMs: 600000 },
    errorMessage: "Could not save the file. Please try again.",
    returnErrors: true
};

function revalidateImports() {
    revalidateDashboard();
    revalidateTag("imports", { expire: 0 });
}

/** Files are read in the browser. Only the rows shown in the preview come here. */
export const importFeelingsAction = createAction(ImportFeelingsSchema, async (userId, { rows }) => {
    await saveFeelings(userId, rows);
    revalidateImports();
    return success({ saved: rows.length, summary: (await getImportSummary(userId))["how-we-feel"] });
}, SAVE);

export const importHabitsAction = createAction(ImportHabitsSchema, async (userId, { rows }) => {
    await saveHabitDays(userId, rows);
    revalidateImports();
    return success({ saved: rows.length, summary: (await getImportSummary(userId)).grit });
}, SAVE);

export const removeImportAction = createAction(RemoveImportSchema, async (userId, { source }) => {
    await removeImport(userId, source);
    revalidateImports();
    return success({ removed: source });
}, {
    rateLimit: { key: 'remove-import', limit: 10, windowMs: 600000 },
    errorMessage: "Could not remove it. Please try again.",
    returnErrors: true
});
