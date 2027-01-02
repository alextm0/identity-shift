import { desc, eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { feedback, users } from '@/lib/db/schema';
import type { FeedbackContext, FeedbackKind, FeedbackStatus } from '@/lib/validators/feedback';

export interface FeedbackListItem {
    id: string;
    userId: string;
    userName: string | null;
    userEmail: string | null;
    supportId: string;
    kind: FeedbackKind;
    message: string;
    pagePath: string | null;
    context: FeedbackContext | null;
    screenshot: string | null;
    status: FeedbackStatus;
    createdAt: Date;
}

export async function createFeedback(input: {
    id: string;
    userId: string;
    supportId: string;
    kind: FeedbackKind;
    message: string;
    pagePath: string | null;
    context: FeedbackContext | null;
    screenshot: string | null;
}) {
    const [row] = await db
        .insert(feedback)
        .values({
            id: input.id,
            userId: input.userId,
            supportId: input.supportId,
            kind: input.kind,
            message: input.message,
            pagePath: input.pagePath,
            context: input.context,
            screenshot: input.screenshot,
            status: 'new',
        })
        .returning({
            id: feedback.id,
            supportId: feedback.supportId,
            createdAt: feedback.createdAt,
        });

    return row;
}

export async function listFeedback(options?: {
    status?: FeedbackStatus;
    limit?: number;
}): Promise<FeedbackListItem[]> {
    const limit = Math.min(Math.max(options?.limit ?? 100, 1), 200);
    const baseQuery = db
        .select({
            id: feedback.id,
            userId: feedback.userId,
            userName: users.name,
            userEmail: users.email,
            supportId: feedback.supportId,
            kind: feedback.kind,
            message: feedback.message,
            pagePath: feedback.pagePath,
            context: feedback.context,
            screenshot: feedback.screenshot,
            status: feedback.status,
            createdAt: feedback.createdAt,
        })
        .from(feedback)
        .leftJoin(users, eq(feedback.userId, users.id));

    const rows = options?.status
        ? await baseQuery
              .where(eq(feedback.status, options.status))
              .orderBy(desc(feedback.createdAt))
              .limit(limit)
        : await baseQuery.orderBy(desc(feedback.createdAt)).limit(limit);

    return rows.map((row) => ({
        ...row,
        kind: row.kind as FeedbackKind,
        status: row.status as FeedbackStatus,
        context: (row.context as FeedbackContext | null) ?? null,
    }));
}

export async function updateFeedbackStatus(id: string, status: FeedbackStatus): Promise<boolean> {
    const updated = await db
        .update(feedback)
        .set({ status })
        .where(eq(feedback.id, id))
        .returning({ id: feedback.id });
    return updated.length > 0;
}

export async function deleteFeedbackById(id: string): Promise<boolean> {
    const deleted = await db
        .delete(feedback)
        .where(eq(feedback.id, id))
        .returning({ id: feedback.id });
    return deleted.length > 0;
}

