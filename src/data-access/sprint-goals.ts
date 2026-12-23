import { db } from "@/lib/db";
import { sprintGoal, promise, sprint } from "@/lib/db/schema";
import { eq, asc, and, inArray } from "drizzle-orm";
import { PromiseType, CreateSprintGoalData, PromiseData } from "@/lib/validators";
import { randomUUID } from "crypto";
import { NotFoundError } from "@/lib/errors";
import { unstable_cache } from "next/cache";
import { dayKey } from "@/lib/date-utils";
import { joinable, seriesOf } from "@/use-cases/series";
import type { SprintGoal, SprintPromise } from "@/lib/types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DbInstance = any; // Can be PgTransaction or typeof db

/**
 * Data Access for Sprint Goals and Promises
 */


export const getSprintGoals = unstable_cache(
    async (sprintId: string) => {
        return await db.query.sprintGoal.findMany({
            where: eq(sprintGoal.sprintId, sprintId),
            with: {
                promises: {
                    orderBy: asc(promise.sortOrder),
                },
            },
            orderBy: asc(sprintGoal.sortOrder),
        });
    },
    ['sprint-goals-list'],
    { tags: ['active-sprint'] }
);

/** Points a goal of someone's own experiment at another yearly goal. Promises and their record stay as they are. */
export async function setSprintGoalLink(sprintGoalId: string, userId: string, goalId: string) {
    const [row] = await db.select({ id: sprintGoal.id })
        .from(sprintGoal)
        .innerJoin(sprint, eq(sprintGoal.sprintId, sprint.id))
        .where(and(eq(sprintGoal.id, sprintGoalId), eq(sprint.userId, userId)))
        .limit(1);
    if (!row) throw new NotFoundError("Experiment not found");

    await db.update(sprintGoal).set({ goalId }).where(eq(sprintGoal.id, row.id));
}

/**
 * Creates a new sprint goal and its associated promises.
 *
 * IMPORTANT: This function performs multiple sequential database operations
 * and MUST be called within a transaction to ensure atomicity. If an error
 * occurs during promise creation, the entire operation will be rolled back.
 *
 * @param sprintId The ID of the sprint
 * @param goalId The ID of the parent goal
 * @param goalText The text description of the goal
 * @param sortOrder The display order for the goal
 * @param promisesData List of promises to create for this goal
 * @param tx Drizzle transaction object (required for atomicity)
 */
export async function createSprintGoalWithPromises(
    sprintId: string,
    goalId: string,
    goalText: string,
    sortOrder: number,
    promisesData: {
        text: string;
        type: PromiseType;
        scheduleDays?: number[];
        weeklyTarget?: number;
        kind?: string;
        cue?: string | null;
        target?: number | null;
        unit?: string | null;
        groupName?: string | null;
        color?: string | null;
        icon?: string | null;
        view?: string | null;
        seriesId?: string | null;
    }[],
    tx: DbInstance // Required transaction object
) {
    const database = tx;

    // 1. Create Sprint Goal
    const [newGoal] = await database.insert(sprintGoal).values({
        id: randomUUID(),
        sprintId,
        goalId,
        goalText,
        sortOrder,
    }).returning();

    // 2. Create Promises
    if (promisesData.length > 0) {
        await database.insert(promise).values(
            promisesData.map((p, index) => ({
                id: randomUUID(),
                sprintId,
                sprintGoalId: newGoal.id,
                text: p.text,
                type: p.type,
                scheduleDays: p.scheduleDays || null,
                weeklyTarget: p.weeklyTarget || null,
                kind: p.kind ?? 'do',
                cue: p.cue || null,
                target: p.target ?? null,
                unit: p.unit || null,
                groupName: p.groupName || null,
                color: p.color ?? null,
                icon: p.icon ?? null,
                view: p.view ?? null,
                seriesId: p.seriesId ?? null,
                sortOrder: index,
            }))
        );
    }

    return newGoal;
}

/** Every series this person has. Ids come from the browser, so only these may be continued. */
export async function ownSeries(userId: string, database: DbInstance): Promise<Set<string>> {
    const rows: { id: string; seriesId: string | null }[] = await database.select({ id: promise.id, seriesId: promise.seriesId })
        .from(promise)
        .innerJoin(sprint, eq(promise.sprintId, sprint.id))
        .where(eq(sprint.userId, userId));
    return new Set(rows.map(seriesOf));
}

/**
 * Synchronizes sprint goals and their associated promises with the database.
 *
 * IMPORTANT: This function performs multiple sequential database operations
 * and MUST be called within a transaction to ensure atomicity. If an error
 * occurs mid-sync, all changes will be rolled back.
 *
 * SECURITY: Validates that the sprint belongs to the user to prevent IDOR attacks.
 *
 * @param sprintId The ID of the sprint to sync goals for
 * @param userId The ID of the user owning the sprint
 * @param goals The list of goals and promises to synchronize
 * @param tx Drizzle transaction object (required for atomicity)
 * @param today The person's own day, YYYY-MM-DD. A promise that is added while the experiment runs starts then.
 * @param removed Ids of the promises that the person removed. What the form does not send and does not name here
 * was added somewhere else since the form was opened, so it stays, and so does its goal.
 *
 * Archived promises are not part of what the form sends. They stay as they are, and so does the goal that holds one.
 */
export async function syncSprintGoalsWithPromises(
    sprintId: string,
    userId: string,
    goals: CreateSprintGoalData[],
    tx: DbInstance, // Required transaction object
    today?: string,
    removed: string[] = []
) {
    const database = tx;

    // CRITICAL: Validate sprint ownership to prevent IDOR vulnerability
    const sprintRecord = await database.query.sprint.findFirst({
        where: and(
            eq(sprint.id, sprintId),
            eq(sprint.userId, userId)
        ),
        columns: { id: true, startDate: true, endDate: true }
    });

    if (!sprintRecord) {
        throw new NotFoundError("Sprint not found or access denied");
    }

    // 1. Fetch current state
    const currentGoals = await database.query.sprintGoal.findMany({
        where: eq(sprintGoal.sprintId, sprintId),
        with: { promises: true }
    });

    const startsOn = today && sprintRecord.startDate && sprintRecord.endDate
        && today > dayKey(sprintRecord.startDate) && today <= dayKey(sprintRecord.endDate) ? today : null;
    const archivedIds = new Set<string>(currentGoals.flatMap((cg: { promises?: SprintPromise[] }) => (cg.promises ?? []).filter((p) => p.archivedOn).map((p) => p.id)));

    const incomingGoalIds = goals.map(g => g.id).filter(Boolean) as string[];

    // Ids come from the browser: one that is not part of this experiment could be another person's row
    const ownGoalIds = new Set(currentGoals.map((cg: SprintGoal) => cg.id));
    if (incomingGoalIds.some((id) => !ownGoalIds.has(id))) {
        throw new NotFoundError("That goal is not part of this experiment");
    }

    // Which earlier promise each new one goes on from, when the person chose one
    const isDropped = (p: SprintPromise) => removed.includes(p.id) && !p.archivedOn;
    const stays = currentGoals.flatMap((cg: { promises?: SprintPromise[] }) => (cg.promises ?? []).filter((p) => !p.archivedOn && !isDropped(p)));
    const added = goals.flatMap((g) => g.promises.filter((p) => !p.id));
    const wanted = joinable(added.map((p) => p.seriesId), added.some((p) => p.seriesId) ? await ownSeries(userId, database) : new Set(), new Set(stays.map(seriesOf)));
    const seriesFor = new Map(added.map((p, i) => [p, wanted[i]]));

    // 2. Delete goals not in incoming (batched for performance)
    const isRemoved = (p: SprintPromise) => removed.includes(p.id) && !archivedIds.has(p.id);
    const goneGoals: (SprintGoal & { promises?: SprintPromise[] })[] = currentGoals.filter((cg: SprintGoal) => !incomingGoalIds.includes(cg.id));
    const isEmptied = (cg: { promises?: SprintPromise[] }) => (cg.promises ?? []).every(isRemoved);
    const goalsToDelete = goneGoals.filter(isEmptied).map((cg) => cg.id);
    const droppedWithGoal = goneGoals.filter((cg) => !isEmptied(cg)).flatMap((cg) => cg.promises ?? []).filter(isRemoved).map((p) => p.id);

    if (droppedWithGoal.length > 0) {
        await database.delete(promise).where(inArray(promise.id, droppedWithGoal));
    }

    if (goalsToDelete.length > 0) {
        await database.delete(sprintGoal)
            .where(inArray(sprintGoal.id, goalsToDelete));
    }

    // 3. Update or Create goals
    for (let i = 0; i < goals.length; i++) {
        const g = goals[i];
        let dbGoalId = g.id;

        if (dbGoalId) {
            // Update goal
            await database.update(sprintGoal)
                .set({
                    goalId: g.goalId,
                    goalText: g.goalText,
                    sortOrder: i
                })
                .where(and(eq(sprintGoal.id, dbGoalId), eq(sprintGoal.sprintId, sprintId)));
        } else {
            // Create goal
            const [newGoal] = await database.insert(sprintGoal)
                .values({
                    id: randomUUID(),
                    sprintId,
                    goalId: g.goalId,
                    goalText: g.goalText,
                    sortOrder: i
                })
                .returning();
            dbGoalId = newGoal.id;
        }

        // Sync promises for this goal
        const currentGoal = currentGoals.find((cg: SprintGoal & { promises: SprintPromise[] }) => cg.id === dbGoalId);
        const currentPromises = currentGoal?.promises || [];
        const incomingPromiseIds = g.promises.map((p: PromiseData) => p.id).filter(Boolean) as string[];

        // Delete promises the person removed (batched for performance)
        const promisesToDelete = currentPromises
            .filter((cp: SprintPromise) => !incomingPromiseIds.includes(cp.id) && isRemoved(cp))
            .map((cp: SprintPromise) => cp.id);

        if (promisesToDelete.length > 0) {
            await database.delete(promise)
                .where(inArray(promise.id, promisesToDelete));
        }

        // Update or Create promises (batch inserts for performance)
        const promisesToInsert = [];

        for (let j = 0; j < g.promises.length; j++) {
            const p = g.promises[j];
            if (p.id && archivedIds.has(p.id)) continue; // archived in the meantime, in another tab

            // Validate promise type constraints
            if (p.type === 'daily' && (!p.scheduleDays || p.scheduleDays.length === 0)) {
                throw new Error(`Promise "${p.text}" has type 'daily' but no scheduleDays specified`);
            }
            if (p.type === 'weekly' && (!p.weeklyTarget || p.weeklyTarget < 1)) {
                throw new Error(`Promise "${p.text}" has type 'weekly' but no valid weeklyTarget specified`);
            }

            const pData = {
                text: p.text,
                type: p.type,
                scheduleDays: p.scheduleDays || null,
                weeklyTarget: p.weeklyTarget || null,
                // Left out: stays as it is saved
                kind: p.kind,
                cue: p.cue === undefined ? undefined : p.cue || null,
                target: p.target,
                unit: p.unit === undefined ? undefined : p.unit || null,
                groupName: p.groupName === undefined ? undefined : p.groupName || null,
                color: p.color,
                icon: p.icon,
                view: p.view,
                sortOrder: j,
                updatedAt: new Date()
            };

            if (p.id) {
                // Days already marked stay marked: the person can untick today if it no longer fits
                await database.update(promise)
                    .set(pData)
                    .where(and(eq(promise.id, p.id), eq(promise.sprintId, sprintId)));
            } else {
                // Collect new promise for batch insert
                promisesToInsert.push({
                    id: randomUUID(),
                    sprintId,
                    sprintGoalId: dbGoalId,
                    startsOn,
                    seriesId: seriesFor.get(p) ?? null,
                    ...pData
                });
            }
        }

        // Batch insert all new promises for this goal
        if (promisesToInsert.length > 0) {
            await database.insert(promise).values(promisesToInsert);
        }
    }
}

