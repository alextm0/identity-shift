import { env } from '@/env';
import { errorFacts } from '@/lib/errors';
import type { FeedbackKind } from '@/lib/validators/feedback';

export interface FeedbackNotification {
    id: string;
    supportId: string;
    kind: FeedbackKind;
    message: string;
    pagePath: string | null;
    hasScreenshot: boolean;
}

/**
 * Optional webhook notification (compatible with Discord `content` and Slack `text` payloads).
 * Best-effort only: failures are logged safely and never fail the user's feedback submission.
 */
export async function notifyFeedbackWebhook(entry: FeedbackNotification): Promise<void> {
    const url = env.FEEDBACK_WEBHOOK_URL;
    if (!url) return;

    const preview = entry.message.length > 280 ? `${entry.message.slice(0, 277)}...` : entry.message;
    const summary = [
        `[${entry.kind.toUpperCase()}] ${entry.supportId}`,
        entry.pagePath ? `Page: ${entry.pagePath}` : null,
        entry.hasScreenshot ? 'Screenshot attached' : null,
        '',
        preview,
    ]
        .filter((line) => line !== null)
        .join('\n');

    try {
        await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                content: summary,
                text: summary,
            }),
            signal: AbortSignal.timeout(5000),
        });
    } catch (error) {
        console.error('Feedback webhook failed:', errorFacts(error));
    }
}

