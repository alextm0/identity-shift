import { describe, expect, it } from 'vitest';
import { SubmitFeedbackSchema } from '@/lib/validators/feedback';

describe('SubmitFeedbackSchema', () => {
    it('accepts valid feedback without screenshot', () => {
        const parsed = SubmitFeedbackSchema.safeParse({
            kind: 'bug',
            message: 'The save button did not respond.',
            pagePath: '/dashboard',
            includeContext: true,
        });
        expect(parsed.success).toBe(true);
    });

    it('rejects too-short messages', () => {
        const parsed = SubmitFeedbackSchema.safeParse({
            kind: 'idea',
            message: 'hi',
        });
        expect(parsed.success).toBe(false);
    });

    it('accepts valid webp/jpeg/png data URL screenshots', () => {
        for (const mime of ['webp', 'jpeg', 'png']) {
            const parsed = SubmitFeedbackSchema.safeParse({
                kind: 'bug',
                message: 'Screenshot attached',
                screenshot: `data:image/${mime};base64,AAAA`,
            });
            expect(parsed.success).toBe(true);
        }
    });

    it('rejects invalid screenshot mime types and non-data URLs', () => {
        expect(
            SubmitFeedbackSchema.safeParse({
                kind: 'bug',
                message: 'Bad screenshot',
                screenshot: 'data:image/svg+xml;base64,AAAA',
            }).success
        ).toBe(false);

        expect(
            SubmitFeedbackSchema.safeParse({
                kind: 'bug',
                message: 'Bad screenshot',
                screenshot: 'https://evil.example/image.png',
            }).success
        ).toBe(false);
    });

    it('rejects oversized screenshots over 500k characters', () => {
        const parsed = SubmitFeedbackSchema.safeParse({
            kind: 'bug',
            message: 'Huge screenshot',
            screenshot: `data:image/webp;base64,${'A'.repeat(500_001)}`,
        });
        expect(parsed.success).toBe(false);
    });
});

