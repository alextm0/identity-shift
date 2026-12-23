
import { db } from "@/lib/db";
import { sprint, sprintPriority, sprintGoal, promise, promiseLog, promiseAmount, dailyLog, weeklyReview, monthlyReview, users } from "@/lib/db/schema";
import { eq, and, desc, asc, inArray } from "drizzle-orm";
import { NewSprint, SprintWithPriorities, SprintWithDetails } from "@/lib/types";
import { SprintPriority, SprintPriorityType, CreateSprintGoalData, ExperimentDecision } from "@/lib/validators";
import { createOwnershipCondition, createOwnershipAndIdCondition, normalizeDate, withDatabaseErrorHandling } from "@/lib/data-access/base";
import { randomUUID } from "crypto";
import { unstable_cache } from 'next/cache';
import { dayKey, stableDay } from "@/lib/date-utils";
import { lastDayWhenEnded, skippedWhenEnded } from "@/use-cases/experiment";
import { getSettings } from "./settings";
import { syncSprintGoalsWithPromises, createSprintGoalWithPromises, ownSeries } from "./sprint-goals";
import { joinable } from "@/use-cases/series";
import { removeIfEmpty } from "./daily-logs";

/**
 * Extended NewSprint type that includes priorities for create/update operations
 */
type NewSprintWithPriorities = NewSprint & {
    priorities?: SprintPriority[];
    goals?: CreateSprintGoalData[];
};

/**
 * Data Access Layer for Sprints
 * 
 * Direct database operations using Drizzle ORM.
 * Implements normalization pattern: reads from relational tables.
 */

interface SprintRow {
    id: string;
    userId: string;
    name: string;
    startDate: Date;
    endDate: Date;
    active: boolean;
    createdAt: Date;
    updatedAt: Date;
    endedOn: string | null;
    question: string | null;
    betDays: number | null;
    priorities?: Array<{
        priorityKey: string;
        label: string;
        type: string;
        weeklyTargetUnits: number;
        unitDefinition: string | null;
    }>;
    goals?: SprintWithDetails['goals'];
}

/** One that was ended early owes nothing after the day on which it was ended. */
function lastDay({ startDate, endDate, endedOn }: SprintRow): Date {
    const planned = stableDay(endDate);
    if (!endedOn) return planned;
    const ended = stableDay(`${endedOn}T10:00:00Z`);
    const first = stableDay(startDate);
    if (ended >= planned) return planned;
    return ended > first ? ended : first;
}

function mapToSprintWithPriorities(row: SprintRow): SprintWithPriorities {
    // row is { ...sprintFields, priorities: [ { ...priorityFields } ] }
    const priorities = (row.priorities || []).map((p) => ({
        key: p.priorityKey,
        label: p.label,
        type: p.type as SprintPriorityType,
        weeklyTargetUnits: p.weeklyTargetUnits,
        unitDefinition: p.unitDefinition ?? undefined // Convert null to undefined
    }));

    return {
        ...row,
        startDate: stableDay(row.startDate),
        endDate: lastDay(row),
        plannedEndDate: stableDay(row.endDate),
        priorities
    } as SprintWithPriorities;
}

function mapToSprintWithDetails(row: SprintRow): SprintWithDetails {
    const basic = mapToSprintWithPriorities(row);
    // goals should be populated by Drizzle if requested
    // If not, default to empty array
    return {
        ...basic,
        goals: row.goals || []
    } as SprintWithDetails;
}

/** Attaches the person's days off, so that every rule about what is owed knows them. Kept out of the caches of the experiments. */
async function withDaysOff<S extends SprintWithDetails>(userId: string, sprints: S[]): Promise<S[]> {
    const { daysOff } = await getSettings(userId);
    return daysOff.length > 0 ? sprints.map((s) => ({ ...s, daysOff })) : sprints;
}

export async function getActiveSprint(userId: string): Promise<SprintWithDetails | undefined> {
    const sprints = await getActiveSprints(userId);
    return sprints[0];
}

export async function getActiveSprints(userId: string): Promise<SprintWithDetails[]> {
    return withDaysOff(userId, await readActiveSprints(userId));
}

async function readActiveSprints(userId: string): Promise<SprintWithDetails[]> {
    return await withDatabaseErrorHandling(
        async () => {
            const results = await db.query.sprint.findMany({
                where: and(
                    createOwnershipCondition(sprint.userId, userId),
                    eq(sprint.active, true)
                ),
                orderBy: desc(sprint.startDate),
                with: {
                    priorities: true,
                    goals: {
                        orderBy: asc(sprintGoal.sortOrder),
                        with: {
                            promises: {
                                orderBy: asc(promise.sortOrder)
                            }
                        }
                    }
                }
            });
            return results.map(mapToSprintWithDetails);
        },
        "Failed to fetch active sprints"
    );
}

export async function getActiveSprintCached(userId: string): Promise<SprintWithDetails | undefined> {
    return (await getActiveSprintsCached(userId))[0];
}

export async function getActiveSprintsCached(userId: string): Promise<SprintWithDetails[]> {
    return withDaysOff(userId, await cachedActiveSprints(userId));
}

const cachedActiveSprints = unstable_cache(
    async (userId: string) => readActiveSprints(userId),
    ['active-sprints-2'],
    {
        tags: ['active-sprint'], // Share the same tag for invalidation
        revalidate: 60,
    }
);

export async function getSprints(userId: string): Promise<SprintWithDetails[]> {
    return withDaysOff(userId, await cachedSprints(userId));
}

const cachedSprints = unstable_cache(
    async (userId: string): Promise<SprintWithDetails[]> => {
        return await withDatabaseErrorHandling(
            async () => {
                const results = await db.query.sprint.findMany({
                    where: createOwnershipCondition(sprint.userId, userId),
                    orderBy: desc(sprint.startDate),
                    with: {
                        priorities: true,
                        goals: {
                            orderBy: asc(sprintGoal.sortOrder),
                            with: {
                                promises: {
                                    orderBy: asc(promise.sortOrder)
                                }
                            }
                        }
                    }
                });

                return results.map(mapToSprintWithDetails);
            },
            "Failed to fetch sprints"
        );
    },
    ['sprints-list-4'],
    { tags: ['active-sprint'] }
);

export async function getSprintById(id: string, userId: string): Promise<SprintWithDetails | undefined> {
    const found = await cachedSprintById(id, userId);
    return found && (await withDaysOff(userId, [found]))[0];
}

const cachedSprintById = unstable_cache(
    async (id: string, userId: string): Promise<SprintWithDetails | undefined> => {
        return await withDatabaseErrorHandling(
            async () => {
                const result = await db.query.sprint.findFirst({
                    where: createOwnershipAndIdCondition(sprint.id, id, sprint.userId, userId),
                    with: {
                        priorities: true,
                        goals: {
                            orderBy: asc(sprintGoal.sortOrder),
                            with: {
                                promises: {
                                    orderBy: asc(promise.sortOrder)
                                }
                            }
                        }
                    }
                });
                return result ? mapToSprintWithDetails(result) : undefined;
            },
            "Failed to fetch sprint by ID"
        );
    },
    ['sprint-by-id-3'],
    { tags: ['active-sprint'] }
);

export async function createSprint(data: NewSprintWithPriorities): Promise<SprintWithDetails> {
    return await withDatabaseErrorHandling(
        async () => {
            const { priorities: sprintPriorities, ...insertData } = data;

            return await db.transaction(async (tx) => {
                // Insert sprint
                const [newSprint] = await tx.insert(sprint).values(insertData).returning();

                if (!newSprint) {
                    throw new Error("Failed to create sprint");
                }

                // Insert priorities
                if (Array.isArray(sprintPriorities) && sprintPriorities.length > 0) {
                    await tx.insert(sprintPriority).values(sprintPriorities.map(p => ({
                        id: randomUUID(),
                        sprintId: newSprint.id,
                        priorityKey: p.key,
                        label: p.label,
                        type: p.type,
                        weeklyTargetUnits: p.weeklyTargetUnits,
                        unitDefinition: p.unitDefinition,
                        createdAt: new Date(),
                        updatedAt: new Date()
                    })));
                }

                // Insert goals (if provided)
                if (Array.isArray(data.goals) && data.goals.length > 0) {
                    // Which earlier promise each one goes on from, when the person chose one
                    const all = data.goals.flatMap(g => g.promises);
                    const wanted = joinable(all.map(p => p.seriesId), all.some(p => p.seriesId) ? await ownSeries(newSprint.userId, tx) : new Set(), new Set());
                    const seriesFor = new Map(all.map((p, i) => [p, wanted[i]]));

                    let sortOrder = 0;
                    for (const goal of data.goals) {
                        await createSprintGoalWithPromises(
                            newSprint.id,
                            goal.goalId,
                            goal.goalText,
                            sortOrder++,
                            goal.promises.map(p => ({
                                text: p.text,
                                type: p.type,
                                scheduleDays: p.scheduleDays,
                                weeklyTarget: p.weeklyTarget,
                                kind: p.kind,
                                cue: p.cue,
                                target: p.target,
                                unit: p.unit,
                                groupName: p.groupName,
                                color: p.color,
                                icon: p.icon,
                                view: p.view,
                                seriesId: seriesFor.get(p),
                            })),
                            tx
                        );
                    }
                }

                // Return complete object
                const result = await tx.query.sprint.findFirst({
                    where: eq(sprint.id, newSprint.id),
                    with: {
                        priorities: true,
                        goals: {
                            orderBy: asc(sprintGoal.sortOrder),
                            with: {
                                promises: {
                                    orderBy: asc(promise.sortOrder)
                                }
                            }
                        }
                    }
                });

                if (!result) throw new Error("Failed to retrieve created sprint");
                return mapToSprintWithDetails(result);
            });
        },
        "Failed to create sprint"
    );
}

export async function updateSprint(id: string, userId: string, data: Partial<NewSprintWithPriorities> & { removed?: string[] }, today?: string): Promise<SprintWithDetails> {
    return await withDatabaseErrorHandling(
        async () => {
            const { removed, ...sprintData } = data;
            const updateData: Partial<NewSprint> = { ...sprintData, updatedAt: new Date() };

            return await db.transaction(async (tx) => {
                // Update sprint
                const [updatedSprint] = await tx.update(sprint)
                    .set(updateData)
                    .where(createOwnershipAndIdCondition(sprint.id, id, sprint.userId, userId))
                    .returning();

                if (!updatedSprint) {
                    throw new Error("Sprint not found or access denied");
                }

                if (data.priorities !== undefined) {
                    // Fetch existing priorities
                    const existingPriorities = await tx.select().from(sprintPriority).where(eq(sprintPriority.sprintId, id));
                    const newPriorities = data.priorities;

                    // Use diff approach to minimize downtime window
                    const existingByKey = new Map(existingPriorities.map(p => [p.priorityKey, p]));
                    const newByKey = new Map((newPriorities || []).map(p => [p.key, p]));

                    // 1. Update existing priorities
                    for (const newP of (newPriorities || [])) {
                        const existing = existingByKey.get(newP.key);
                        if (existing) {
                            await tx.update(sprintPriority)
                                .set({
                                    label: newP.label,
                                    type: newP.type,
                                    weeklyTargetUnits: newP.weeklyTargetUnits,
                                    unitDefinition: newP.unitDefinition,
                                    updatedAt: new Date()
                                })
                                .where(eq(sprintPriority.id, existing.id));
                        }
                    }

                    // 2. Insert new priorities
                    const toInsert = (newPriorities || []).filter(p => !existingByKey.has(p.key));
                    if (toInsert.length > 0) {
                        await tx.insert(sprintPriority).values(toInsert.map(p => ({
                            id: randomUUID(),
                            sprintId: id,
                            priorityKey: p.key,
                            label: p.label,
                            type: p.type,
                            weeklyTargetUnits: p.weeklyTargetUnits,
                            unitDefinition: p.unitDefinition,
                            createdAt: new Date(),
                            updatedAt: new Date()
                        })));
                    }

                    // 3. Delete removed priorities
                    const toDelete = existingPriorities.filter(p => !newByKey.has(p.priorityKey));
                    if (toDelete.length > 0) {
                        const toDeleteIds = toDelete.map(p => p.id);
                        await tx.delete(sprintPriority)
                            .where(and(
                                eq(sprintPriority.sprintId, id),
                                inArray(sprintPriority.id, toDeleteIds)
                            ));
                    }
                }

                if (data.goals !== undefined) {
                    await syncSprintGoalsWithPromises(id, userId, data.goals, tx, today, removed);
                }

                // Return complete object
                const result = await tx.query.sprint.findFirst({
                    where: eq(sprint.id, id),
                    with: {
                        priorities: true,
                        goals: {
                            orderBy: asc(sprintGoal.sortOrder),
                            with: {
                                promises: {
                                    orderBy: asc(promise.sortOrder)
                                }
                            }
                        }
                    }
                });

                if (!result) throw new Error("Failed to retrieve updated sprint");
                return mapToSprintWithDetails(result);
            });
        },
        "Failed to update sprint"
    );
}



export async function deleteSprint(id: string, userId: string) {
    return await withDatabaseErrorHandling(
        async () => {
            return await db.transaction(async (tx) => {
                // Logged days and reviews point at the sprint. Keep them, without the link,
                // otherwise the database refuses to delete a sprint that was ever used.
                const unlink = { sprintId: null };
                // The same lock as ensureDay, so nothing is written on a day while it is being removed
                await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("update");
                // The days it was marked on. Its marks and amounts go with it, which can leave a day with nothing on it
                const its = await tx.select({ id: promise.id }).from(promise).where(eq(promise.sprintId, id));
                const ids = its.map((p) => p.id);
                const marked = ids.length === 0 ? [] : [
                    ...await tx.select({ date: promiseLog.date }).from(promiseLog).where(and(eq(promiseLog.userId, userId), inArray(promiseLog.promiseId, ids))),
                    ...await tx.select({ date: promiseAmount.date }).from(promiseAmount).where(and(eq(promiseAmount.userId, userId), inArray(promiseAmount.promiseId, ids))),
                ];
                await tx.update(dailyLog).set(unlink).where(and(eq(dailyLog.sprintId, id), eq(dailyLog.userId, userId)));
                await tx.update(weeklyReview).set(unlink).where(and(eq(weeklyReview.sprintId, id), eq(weeklyReview.userId, userId)));
                await tx.update(monthlyReview).set(unlink).where(and(eq(monthlyReview.sprintId, id), eq(monthlyReview.userId, userId)));
                const deleted = await tx.delete(sprint)
                    .where(createOwnershipAndIdCondition(sprint.id, id, sprint.userId, userId))
                    .returning();
                if (deleted.length > 0 && marked.length > 0) {
                    const dates = [...new Map(marked.map(({ date }) => [date.getTime(), date])).values()];
                    const days = await tx.select().from(dailyLog).where(and(eq(dailyLog.userId, userId), inArray(dailyLog.date, dates)));
                    for (const day of days) await removeIfEmpty(tx, userId, day);
                }
                return deleted;
            });
        },
        "Failed to delete sprint"
    );
}

/** Only the question: the promises and their record stay as they are. */
export async function setSprintQuestion(id: string, userId: string, question: string) {
    return await withDatabaseErrorHandling(
        async () => {
            return await db.update(sprint)
                .set({ question, updatedAt: new Date() })
                .where(createOwnershipAndIdCondition(sprint.id, id, sprint.userId, userId))
                .returning({ id: sprint.id });
        },
        "Failed to save the question"
    );
}

/** What an ended experiment taught. An empty line removes it. */
export async function setSprintNote(id: string, userId: string, note: string | null) {
    return await withDatabaseErrorHandling(
        async () => {
            return await db.update(sprint)
                .set({ decisionNote: note, updatedAt: new Date() })
                .where(and(createOwnershipAndIdCondition(sprint.id, id, sprint.userId, userId), eq(sprint.active, false)))
                .returning({ id: sprint.id });
        },
        "Failed to save what was learned"
    );
}

export async function closeSprintById(id: string, userId: string, decision: ExperimentDecision, note: string | null, today: string) {
    const { daysOff } = await getSettings(userId);
    return await withDatabaseErrorHandling(
        async () => await db.transaction(async (tx) => {
            const [own] = await tx.select({ startDate: sprint.startDate, endDate: sprint.endDate }).from(sprint)
                .where(createOwnershipAndIdCondition(sprint.id, id, sprint.userId, userId)).for("update");
            if (!own) return [];
            // A part of a target that was counted has no mark yet, but it was done today
            const date = normalizeDate(new Date(`${today}T10:00:00Z`));
            const [mark] = await tx.select({ id: promiseLog.id }).from(promiseLog)
                .innerJoin(promise, eq(promiseLog.promiseId, promise.id))
                .where(and(eq(promise.sprintId, id), eq(promiseLog.date, date))).limit(1);
            const [amount] = await tx.select({ id: promiseAmount.id }).from(promiseAmount)
                .innerJoin(promise, eq(promiseAmount.promiseId, promise.id))
                .where(and(eq(promise.sprintId, id), eq(promiseAmount.date, date))).limit(1);
            const endedOn = lastDayWhenEnded(dayKey(own.startDate), today, Boolean(mark ?? amount));
            const its = await tx.select().from(promise).where(eq(promise.sprintId, id));
            const marked = await tx.select({ id: promiseLog.promiseId }).from(promiseLog)
                .innerJoin(promise, eq(promiseLog.promiseId, promise.id))
                .where(and(eq(promise.sprintId, id), eq(promiseLog.date, date)));
            const skipped = skippedWhenEnded(its, { startDate: own.startDate, endDate: own.endDate, daysOff }, new Set(marked.map((m) => m.id)), today);
            if (skipped.length > 0) await tx.update(promise).set({ skippedOn: today, updatedAt: new Date() }).where(inArray(promise.id, skipped));
            return await tx.update(sprint)
                .set({ active: false, decision, decisionNote: note, endedOn, updatedAt: new Date() })
                .where(createOwnershipAndIdCondition(sprint.id, id, sprint.userId, userId))
                .returning();
        }),
        "Failed to close sprint"
    );
}
