'use server';

/**
 * Server Actions for Sprints
 * 
 * Following Next.js authentication patterns:
 * https://nextjs.org/docs/app/guides/authentication
 * 
 * Security:
 * - Verifies user session before proceeding
 * - Ensures user can only create/manage their own sprints
 * - All data is filtered by authenticated userId
 */
import { revalidateTag } from "next/cache";
import { revalidateDashboard } from "@/lib/revalidate";
import { createSprint, getSprintById, updateSprint, deleteSprint, closeSprintById, setSprintQuestion, setSprintNote, getActiveSprints } from "@/data-access/sprints";
import { setSprintGoalLink } from "@/data-access/sprint-goals";
import { getGoalChoices } from "@/queries/year";
import { getUserNow } from "@/lib/user-time-zone";
import { dayKey } from "@/lib/date-utils";
import { notArchived } from "@/use-cases/archive";
import { buildExperiment } from "@/use-cases/experiment";
import { localKey } from "@/use-cases/promise-days";
import { SprintFormSchema, BaseSprintFormSchema, ExperimentFormSchema, CloseExperimentSchema, AttachGoalSchema, QuestionSchema, LearnedSchema, MAX_CUE, MAX_PROMISES, MAX_UNIT, MAX_GROUP } from "@/lib/validators";
import { sanitizeText } from "@/lib/sanitize";
import { NotFoundError, BusinessRuleError } from "@/lib/errors";
import { success } from "@/lib/actions/result";
import { createAction, createActionWithParam, createActionWithoutValidation } from "@/lib/actions/middleware";
import { randomUUID } from "crypto";

/** One at a time, and the last one needs a decision before the next one starts. */
async function requireNoOpenExperiment(userId: string) {
    const [open] = await getActiveSprints(userId);
    if (open) {
        throw new BusinessRuleError(
            `"${open.name}" is still open. End it first and choose persist, pause or pivot.`
        );
    }
}

async function requireOwnGoal(userId: string, goalId: string, now: Date) {
    const goal = (await getGoalChoices(userId, now)).find((g) => g.id === goalId);
    if (!goal) throw new NotFoundError("That goal is no longer in your plan");
    return goal;
}

export const attachGoalAction = createAction(
    AttachGoalSchema,
    async (userId, { sprintGoalId, goalId }) => {
        if (goalId) await requireOwnGoal(userId, goalId, await getUserNow(userId));
        await setSprintGoalLink(sprintGoalId, userId, goalId ?? randomUUID());

        revalidateSprintPaths();
        return success({ sprintGoalId }, { message: goalId ? "Goal attached" : "Goal removed" });
    },
    {
        rateLimit: { key: 'attach-goal', limit: 30, windowMs: 60000 },
        errorMessage: "Could not attach the goal. Please try again.",
        returnErrors: true
    }
);

export const setQuestionAction = createAction(
    QuestionSchema,
    async (userId, { sprintId, question }) => {
        const saved = await setSprintQuestion(sprintId, userId, sanitizeText(question, 200));
        if (saved.length === 0) throw new NotFoundError("Experiment not found");

        revalidateSprintPaths();
        return success({ sprintId }, { message: "Question saved" });
    },
    {
        rateLimit: { key: 'set-question', limit: 30, windowMs: 60000 },
        errorMessage: "Could not save the question. Please try again.",
        returnErrors: true
    }
);

export const setLearnedAction = createAction(
    LearnedSchema,
    async (userId, { sprintId, note }) => {
        const saved = await setSprintNote(sprintId, userId, sanitizeText(note, 280) || null);
        if (saved.length === 0) throw new NotFoundError("Experiment not found");

        revalidateSprintPaths();
        return success({ sprintId }, { message: "Saved" });
    },
    {
        rateLimit: { key: 'set-learned', limit: 30, windowMs: 60000 },
        errorMessage: "Could not save what you learned. Please try again.",
        returnErrors: true
    }
);

export const startExperimentAction = createAction(
    ExperimentFormSchema,
    async (userId, validated) => {
        await requireNoOpenExperiment(userId);

        const now = await getUserNow(userId);
        const goalTexts = new Map<string, string>();
        for (const goalId of new Set(validated.promises.map((p) => p.goalId))) {
            if (goalId) goalTexts.set(goalId, (await requireOwnGoal(userId, goalId, now)).text);
        }
        const experiment = buildExperiment(
            {
                ...validated,
                why: sanitizeText(validated.why, 200),
                promises: validated.promises.map(p => ({ ...p, text: sanitizeText(p.text, 200), cue: sanitizeText(p.cue, MAX_CUE), unit: p.unit && sanitizeText(p.unit, MAX_UNIT), groupName: p.groupName && sanitizeText(p.groupName, MAX_GROUP) })),
            },
            now,
            goalTexts
        );
        const id = randomUUID();
        await createSprint({ id, userId, active: true, ...experiment });

        revalidateSprintPaths();
        return success({ id }, { message: "Experiment started" });
    },
    {
        rateLimit: { key: 'create-sprint', limit: 10, windowMs: 3600000 },
        errorMessage: "Could not start the experiment. Please try again.",
        returnErrors: true
    }
);

export const startSprintAction = createAction(
    SprintFormSchema,
    async (userId, validated) => {
        // Validate dates
        if (validated.endDate <= validated.startDate) {
            throw new BusinessRuleError("End date must be after start date");
        }

        // Validate goals
        if (!validated.goals || validated.goals.length === 0) {
            throw new BusinessRuleError("At least one goal is required");
        }

        // One sprint at a time: the daily audit logs against a single sprint, so a
        // second running sprint would silently drop its promises from the daily form.
        await requireNoOpenExperiment(userId);

        const promiseCount = validated.goals.reduce((n, g) => n + g.promises.length, 0);
        if (promiseCount > MAX_PROMISES) {
            throw new BusinessRuleError(`Keep it to ${MAX_PROMISES} promises at most. You have ${promiseCount}.`);
        }

        // 2 & 3. Create new sprint with goals and promises
        const sprintId = randomUUID();
        await createSprint({
            id: sprintId,
            userId,
            name: sanitizeText(validated.name.trim(), 200),
            startDate: new Date(validated.startDate),
            endDate: new Date(validated.endDate),
            active: true,
            createdAt: new Date(),
            updatedAt: new Date(),
            goals: validated.goals.map(g => ({
                ...g,
                goalText: sanitizeText(g.goalText, 500),
                promises: g.promises.map(p => ({
                    ...p,
                    text: sanitizeText(p.text, 200),
                    cue: p.cue && sanitizeText(p.cue, MAX_CUE),
                    unit: p.unit && sanitizeText(p.unit, MAX_UNIT), groupName: p.groupName && sanitizeText(p.groupName, MAX_GROUP)
                }))
            }))
        });

        revalidateSprintPaths();

        return success(
            { id: sprintId },
            {
                message: "Experiment started successfully",
                redirect: "sprint"
            }
        );
    },
    {
        rateLimit: { key: 'create-sprint', limit: 5, windowMs: 3600000 },
        errorMessage: "Failed to start the experiment. Please try again.",
        returnErrors: true
    }
);

export const updateSprintAction = createActionWithParam(
    BaseSprintFormSchema.partial(),
    async (userId, sprintId: string, validated) => {
        // Verify ownership
        const sprint = await getSprintById(sprintId, userId);
        if (!sprint) {
            throw new NotFoundError("Experiment not found");
        }

        // If updating dates, validate them
        if (validated.endDate && validated.startDate && new Date(validated.endDate) <= new Date(validated.startDate)) {
            throw new BusinessRuleError("End date must be after start date");
        }

        // Clean up and sanitize data
        const updateData: Record<string, unknown> = {};
        if (validated.name) {
            updateData.name = sanitizeText(validated.name.trim(), 200);
        }

        if (validated.startDate) {
            updateData.startDate = new Date(validated.startDate);
        }

        if (validated.endDate) {
            updateData.endDate = new Date(validated.endDate);
        }

        if (validated.goals) {
            // An experiment that already has more may keep them, but not grow. Archived ones take no place.
            const saved = sprint.goals.flatMap((g) => g.promises);
            const archived = new Set(saved.filter((p) => p.archivedOn).map((p) => p.id));
            const sent = validated.goals.flatMap((g) => g.promises).filter((p) => !p.id || !archived.has(p.id));
            // Added in another tab or on another device since this form was opened. They stay, so they take a place.
            const known = new Set([...sent.map((p) => p.id), ...(validated.removed ?? [])]);
            const elsewhere = notArchived(saved).filter((p) => !known.has(p.id)).length;
            const count = sent.length + elsewhere;
            const limit = Math.max(MAX_PROMISES, notArchived(saved).length);
            if (count === 0) {
                throw new BusinessRuleError("Keep at least one promise. To stop, end the experiment instead.");
            }
            if (count > limit) {
                throw new BusinessRuleError(elsewhere > 0
                    ? "This experiment was changed somewhere else. Close this and open it again."
                    : `Keep it to ${limit} promises at most. You have ${count}.`);
            }
            updateData.removed = validated.removed;
            updateData.goals = validated.goals.map(g => ({
                ...g,
                goalText: sanitizeText(g.goalText, 500),
                promises: g.promises.map(p => ({
                    ...p,
                    text: sanitizeText(p.text, 200),
                    cue: p.cue && sanitizeText(p.cue, MAX_CUE),
                    unit: p.unit && sanitizeText(p.unit, MAX_UNIT), groupName: p.groupName && sanitizeText(p.groupName, MAX_GROUP)
                }))
            }));
        }

        await updateSprint(sprintId, userId, updateData, localKey(await getUserNow(userId)));

        revalidateSprintPaths();

        return success(
            { id: sprintId },
            {
                message: "Experiment updated successfully",
                redirect: "sprint"
            }
        );
    },
    {
        rateLimit: { key: 'update-sprint', limit: 10, windowMs: 60000 },
        errorMessage: "Failed to save the experiment. Please try again.",
        returnErrors: true
    }
);

export const deleteSprintAction = createActionWithoutValidation(
    async (userId, sprintId: string) => {
        // Verify ownership
        const sprint = await getSprintById(sprintId, userId);
        if (!sprint) {
            throw new NotFoundError("Experiment not found");
        }

        await deleteSprint(sprintId, userId);

        revalidateSprintPaths();
        revalidateTag("daily-logs", { expire: 0 }); // days left empty by the deletion are removed

        return success(
            { deleted: true },
            {
                message: "Experiment deleted successfully",
                redirect: "dashboard/sprint" // Redirect back to sprint control
            }
        );
    },
    {
        rateLimit: { key: 'delete-sprint', limit: 5, windowMs: 3600000 },
        errorMessage: "Failed to delete the experiment. Please try again."
    }
);

export const closeSprintAction = createAction(
    CloseExperimentSchema,
    async (userId, { sprintId, decision, note }) => {
        // Verify ownership
        const sprint = await getSprintById(sprintId, userId);
        if (!sprint) {
            throw new NotFoundError("Experiment not found");
        }

        if (!sprint.active) {
            throw new BusinessRuleError("This experiment has already ended");
        }

        const today = localKey(await getUserNow(userId));
        if (dayKey(sprint.startDate) > today) {
            throw new BusinessRuleError("This experiment has not started yet. Delete it, or change its dates.");
        }

        await closeSprintById(sprintId, userId, decision, sanitizeText(note?.trim(), 280) || null, today);

        revalidateSprintPaths();

        return success(
            { id: sprintId },
            {
                message: "Experiment ended",
                redirect: "dashboard/sprint"
            }
        );
    },
    {
        rateLimit: { key: 'close-sprint', limit: 10, windowMs: 3600000 },
        errorMessage: "Failed to end the experiment. Please try again.",
        returnErrors: true
    }
);



function revalidateSprintPaths() {
    revalidateDashboard();
    // Also revalidate the specialized sprint cache
    import('next/cache').then(({ revalidateTag }) => {
        revalidateTag('sprints', { expire: 0 });
        revalidateTag('active-sprint', { expire: 0 });
    });
}
