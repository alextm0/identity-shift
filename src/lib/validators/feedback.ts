import { z } from 'zod';

export const FeedbackKindSchema = z.enum(['bug', 'idea', 'other']);
export type FeedbackKind = z.infer<typeof FeedbackKindSchema>;

export const FeedbackStatusSchema = z.enum(['new', 'reviewed', 'resolved']);
export type FeedbackStatus = z.infer<typeof FeedbackStatusSchema>;

export const ClientErrorEntrySchema = z.object({
    at: z.string().max(40),
    kind: z.enum(['error', 'rejection']),
    name: z.string().max(80),
    source: z.string().max(160).optional(),
});

export const FeedbackContextSchema = z.object({
    appVersion: z.string().max(40).optional(),
    viewport: z.string().max(40).optional(),
    theme: z.string().max(40).optional(),
    mode: z.string().max(20).optional(),
    density: z.string().max(20).optional(),
    userAgent: z.string().max(300).optional(),
    errorDigest: z.string().max(120).optional(),
    recentErrors: z.array(ClientErrorEntrySchema).max(10).optional(),
});
export type FeedbackContext = z.infer<typeof FeedbackContextSchema>;

const SCREENSHOT_DATA_URL_RE = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;

export const SubmitFeedbackSchema = z.object({
    kind: FeedbackKindSchema,
    message: z.string().trim().min(3, 'Please write a short message.').max(4000, 'Message is too long.'),
    pagePath: z.string().trim().max(200).optional(),
    includeContext: z.boolean().default(true),
    context: FeedbackContextSchema.optional(),
    screenshot: z
        .string()
        .max(500_000, 'Screenshot is too large.')
        .regex(SCREENSHOT_DATA_URL_RE, 'Invalid screenshot format.')
        .optional(),
});
export type SubmitFeedbackInput = z.infer<typeof SubmitFeedbackSchema>;

export const UpdateFeedbackStatusSchema = z.object({
    id: z.string().min(1),
    status: FeedbackStatusSchema,
});

export const DeleteFeedbackSchema = z.object({
    id: z.string().min(1),
});

