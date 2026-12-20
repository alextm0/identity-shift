import { revalidatePath, revalidateTag } from "next/cache";

/**
 * Common revalidation paths for the dashboard and sprint-related data
 */
export function revalidateDashboard() {
    // Tags-based revalidation (Standard Next.js API)
    revalidateTag("active-sprint", { expire: 0 });
    revalidateTag("planning", { expire: 0 });
    revalidateTag("dashboard", { expire: 0 });

    // Path-based revalidation for layout-wide changes
    revalidatePath("/dashboard", "layout");
}

/**
 * Specific revalidation for sprint changes
 */
export function revalidateSprints() {
    revalidateTag("active-sprint", { expire: 0 });
    revalidatePath("/sprints", "layout");
}
