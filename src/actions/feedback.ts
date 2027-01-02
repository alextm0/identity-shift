'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { createFeedback, deleteFeedbackById, updateFeedbackStatus } from '@/data-access/feedback';
import { createAction } from '@/lib/actions/middleware';
import { success } from '@/lib/actions/result';
import { getRequiredSession } from '@/lib/auth/server';
import { isAdminEmail } from '@/lib/auth/signup-gate';
import { AuthorizationError, NotFoundError } from '@/lib/errors';
import { notifyFeedbackWebhook } from '@/lib/feedback/notify';
import { supportIdFor } from '@/lib/feedback/support-id';
import { sanitizeText } from '@/lib/sanitize';
import {
    DeleteFeedbackSchema,
    SubmitFeedbackSchema,
    UpdateFeedbackStatusSchema,
} from '@/lib/validators/feedback';

export const submitFeedbackAction = createAction(
    SubmitFeedbackSchema,
    async (userId, input) => {
        const message = sanitizeText(input.message, 4000);
        const pagePath = input.pagePath ? sanitizeText(input.pagePath, 200) : null;
        const supportId = supportIdFor(userId);
        const id = randomUUID();

        const created = await createFeedback({
            id,
            userId,
            supportId,
            kind: input.kind,
            message,
            pagePath,
            context: input.includeContext ? (input.context ?? null) : null,
            screenshot: input.screenshot ?? null,
        });

        void notifyFeedbackWebhook({
            id: created.id,
            supportId: created.supportId,
            kind: input.kind,
            message,
            pagePath,
            hasScreenshot: Boolean(input.screenshot),
        });

        return success({ id: created.id, supportId: created.supportId });
    },
    {
        rateLimit: { key: 'submit-feedback', limit: 5, windowMs: 600_000 },
        returnErrors: true,
        errorMessage: 'Could not send feedback. Please try again.',
    }
);

export const updateFeedbackStatusAction = createAction(
    UpdateFeedbackStatusSchema,
    async (_userId, input) => {
        const session = await getRequiredSession();
        if (!isAdminEmail(session.user.email)) {
            throw new AuthorizationError('Only admins can manage feedback.');
        }

        const updated = await updateFeedbackStatus(input.id, input.status);
        if (!updated) {
            throw new NotFoundError('Feedback entry not found.');
        }

        revalidatePath('/account/feedback');
        return success({ id: input.id, status: input.status });
    },
    {
        rateLimit: { key: 'manage-feedback', limit: 60, windowMs: 60_000 },
        returnErrors: true,
        errorMessage: 'Could not update feedback status.',
    }
);

export const deleteFeedbackAction = createAction(
    DeleteFeedbackSchema,
    async (_userId, input) => {
        const session = await getRequiredSession();
        if (!isAdminEmail(session.user.email)) {
            throw new AuthorizationError('Only admins can delete feedback.');
        }

        const deleted = await deleteFeedbackById(input.id);
        if (!deleted) {
            throw new NotFoundError('Feedback entry not found.');
        }

        revalidatePath('/account/feedback');
        return success({ id: input.id });
    },
    {
        rateLimit: { key: 'manage-feedback', limit: 60, windowMs: 60_000 },
        returnErrors: true,
        errorMessage: 'Could not delete feedback.',
    }
);

