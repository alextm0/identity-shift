'use client';

import { useEffect, useRef, useState, type ClipboardEvent, type ChangeEvent, type FormEvent } from 'react';
import { usePathname } from 'next/navigation';
import { Camera, ChevronDown, ImagePlus, RotateCcw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { submitFeedbackAction } from '@/actions/feedback';
import { DotLoader } from '@/components/motion/dot-loader';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { getRecentClientErrors } from '@/lib/feedback/client-errors';
import { captureAppScreenshot, compressImageFile } from '@/lib/feedback/screenshot';
import { useFeedbackStore } from '@/lib/feedback/use-feedback-store';
import { cn } from '@/lib/utils';
import type { FeedbackContext, FeedbackKind } from '@/lib/validators/feedback';

const KINDS: Array<{ id: FeedbackKind; label: string }> = [
    { id: 'bug', label: 'Bug' },
    { id: 'idea', label: 'Idea' },
    { id: 'other', label: 'Other' },
];

function collectContext(errorDigest: string | null): FeedbackContext {
    const root = document.documentElement;
    const recentErrors = getRecentClientErrors();
    return {
        appVersion: '0.1.0',
        viewport: `${window.innerWidth}×${window.innerHeight}`,
        theme: root.dataset.theme ?? 'dusk',
        mode: root.dataset.mode ?? 'dark',
        density: root.dataset.density ?? 'default',
        userAgent: navigator.userAgent.slice(0, 300),
        ...(errorDigest ? { errorDigest } : {}),
        ...(recentErrors.length > 0 ? { recentErrors } : {}),
    };
}

export function FeedbackDialog() {
    const pathname = usePathname();
    const open = useFeedbackStore((state) => state.open);
    const initialKind = useFeedbackStore((state) => state.initialKind);
    const initialErrorDigest = useFeedbackStore((state) => state.initialErrorDigest);
    const closeFeedback = useFeedbackStore((state) => state.closeFeedback);

    const [kind, setKind] = useState<FeedbackKind>('bug');
    const [message, setMessage] = useState('');
    const [screenshot, setScreenshot] = useState<string | null>(null);
    const [capturing, setCapturing] = useState(false);
    const [captureFailed, setCaptureFailed] = useState(false);
    const [includeContext, setIncludeContext] = useState(true);
    const [detailsOpen, setDetailsOpen] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const resetForm = (nextKind: FeedbackKind = 'bug') => {
        setKind(nextKind);
        setMessage('');
        setScreenshot(null);
        setCapturing(false);
        setCaptureFailed(false);
        setIncludeContext(true);
        setDetailsOpen(false);
        setSubmitting(false);
        setError(null);
    };

    useEffect(() => {
        if (open) {
            setKind(initialKind);
            setError(null);
            setCaptureFailed(false);
        }
    }, [open, initialKind]);

    const handleOpenChange = (nextOpen: boolean) => {
        if (!nextOpen) {
            closeFeedback();
        }
    };

    const handleCapture = async () => {
        setCapturing(true);
        setCaptureFailed(false);
        setError(null);
        try {
            // Let React apply opacity-0 before painting the capture.
            await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            const dataUrl = await captureAppScreenshot();
            setScreenshot(dataUrl);
        } catch {
            setCaptureFailed(true);
        } finally {
            setCapturing(false);
        }
    };

    const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        setError(null);
        setCaptureFailed(false);
        try {
            const dataUrl = await compressImageFile(file);
            setScreenshot(dataUrl);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Could not attach that image.');
        }
    };

    const handlePaste = async (event: ClipboardEvent<HTMLTextAreaElement>) => {
        const items = event.clipboardData?.items;
        if (!items) return;
        for (const item of Array.from(items)) {
            if (item.type.startsWith('image/')) {
                const file = item.getAsFile();
                if (!file) continue;
                event.preventDefault();
                setError(null);
                setCaptureFailed(false);
                try {
                    const dataUrl = await compressImageFile(file);
                    setScreenshot(dataUrl);
                } catch (err) {
                    setError(err instanceof Error ? err.message : 'Could not paste that image.');
                }
                return;
            }
        }
    };

    const handleSubmit = async (event: FormEvent) => {
        event.preventDefault();
        const trimmed = message.trim();
        if (trimmed.length < 3) {
            setError('Please write a short message.');
            return;
        }
        setSubmitting(true);
        setError(null);

        try {
            const result = await submitFeedbackAction({
                kind,
                message: trimmed,
                pagePath: pathname || undefined,
                includeContext,
                context: includeContext ? collectContext(initialErrorDigest) : undefined,
                screenshot: screenshot ?? undefined,
            });

            if (!result.success) {
                setError(result.error || 'Could not send feedback. Please try again.');
                return;
            }

            toast.success(`Feedback sent (${result.data.supportId})`);
            resetForm();
            closeFeedback();
        } catch {
            setError('Could not send feedback. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    const hasDraft = message.trim().length > 0 || screenshot !== null;
    const recentErrorCount = open ? getRecentClientErrors().length : 0;

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent
                data-feedback-overlay=""
                keepOnSwipe={hasDraft}
                className={cn(
                    'transition-opacity duration-100',
                    capturing && 'pointer-events-none opacity-0'
                )}
            >
                <DialogHeader>
                    <DialogTitle>Send feedback</DialogTitle>
                    <DialogDescription>
                        Report a problem or share an idea.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div role="radiogroup" aria-label="Feedback type" className="grid grid-cols-3 gap-1 rounded-xl bg-surface-2 p-1">
                        {KINDS.map((item) => {
                            const active = kind === item.id;
                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    role="radio"
                                    aria-checked={active}
                                    onClick={() => setKind(item.id)}
                                    className={cn(
                                        'diri-body diri-focus h-9 rounded-lg transition-colors duration-140 max-md:h-11',
                                        active
                                            ? 'bg-fill-active text-ink'
                                            : 'text-ink-secondary hover:bg-fill-hover hover:text-ink'
                                    )}
                                >
                                    {item.label}
                                </button>
                            );
                        })}
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor="feedback-message" className="sr-only">
                            Message
                        </label>
                        <textarea
                            id="feedback-message"
                            autoFocus
                            rows={4}
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            onPaste={handlePaste}
                            maxLength={4000}
                            placeholder="What happened, or what would help?"
                            className="diri-field min-h-[112px] w-full resize-y rounded-xl p-3 placeholder:text-ink-muted"
                        />
                    </div>

                    <div className="space-y-2">
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={handleFileChange}
                            className="sr-only"
                            aria-label="Attach image"
                        />

                        {screenshot ? (
                            <div className="space-y-2 rounded-xl border border-border bg-surface-2 p-2">
                                <img
                                    src={screenshot}
                                    alt="Attached screenshot"
                                    className="max-h-44 w-full rounded-lg object-contain"
                                />
                                <div className="flex items-center justify-end gap-2">
                                    <Button type="button" variant="ghost" size="sm" onClick={handleCapture} disabled={capturing || submitting}>
                                        <RotateCcw className="size-3.5" aria-hidden />
                                        Retake
                                    </Button>
                                    <Button type="button" variant="ghost" size="sm" onClick={() => setScreenshot(null)} disabled={submitting}>
                                        <Trash2 className="size-3.5" aria-hidden />
                                        Remove
                                    </Button>
                                </div>
                            </div>
                        ) : (
                            <div className="flex flex-wrap gap-2">
                                <Button type="button" variant="outline" onClick={handleCapture} disabled={capturing || submitting} className="max-md:h-11">
                                    <Camera className="size-4" aria-hidden />
                                    Capture screen
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => fileInputRef.current?.click()}
                                    disabled={capturing || submitting}
                                    className="max-md:h-11"
                                >
                                    <ImagePlus className="size-4" aria-hidden />
                                    Attach image
                                </Button>
                            </div>
                        )}

                        {captureFailed && (
                            <p className="diri-caption text-ink-secondary">
                                Could not capture this screen. You can attach or paste an image instead.
                            </p>
                        )}
                    </div>

                    <div className="rounded-xl border border-border bg-surface-2">
                        <div className="flex min-h-11 items-center justify-between gap-3 px-3 py-2">
                            <label className="flex cursor-pointer items-center gap-2.5 max-md:min-h-11">
                                <input
                                    type="checkbox"
                                    checked={includeContext}
                                    onChange={(e) => setIncludeContext(e.target.checked)}
                                    className="size-4 rounded border-border accent-primary"
                                />
                                <span className="diri-caption text-ink-secondary">Include technical details</span>
                            </label>
                            <button
                                type="button"
                                aria-expanded={detailsOpen}
                                onClick={() => setDetailsOpen((prev) => !prev)}
                                className="diri-caption diri-focus flex items-center gap-1 rounded-md px-1.5 py-1 text-ink-muted hover:text-ink max-md:min-h-11"
                            >
                                Details
                                <ChevronDown
                                    className={cn('size-3.5 transition-transform duration-140', detailsOpen && 'rotate-180')}
                                    aria-hidden
                                />
                            </button>
                        </div>

                        {detailsOpen && (
                            <dl className="diri-caption space-y-1 border-t border-border px-3 py-2.5 text-ink-secondary">
                                <div className="flex justify-between gap-4">
                                    <dt className="text-ink-muted">Page</dt>
                                    <dd className="truncate font-mono text-ink">{pathname || '/'}</dd>
                                </div>
                                {typeof window !== 'undefined' && (
                                    <div className="flex justify-between gap-4">
                                        <dt className="text-ink-muted">Screen</dt>
                                        <dd className="font-mono tabular-nums text-ink">{window.innerWidth}×{window.innerHeight}</dd>
                                    </div>
                                )}
                                {typeof document !== 'undefined' && (
                                    <div className="flex justify-between gap-4">
                                        <dt className="text-ink-muted">Theme</dt>
                                        <dd className="font-mono text-ink">
                                            {document.documentElement.dataset.theme ?? 'dusk'} / {document.documentElement.dataset.mode ?? 'dark'} / {document.documentElement.dataset.density ?? 'default'}
                                        </dd>
                                    </div>
                                )}
                                {recentErrorCount > 0 && (
                                    <div className="flex justify-between gap-4">
                                        <dt className="text-ink-muted">Recent errors</dt>
                                        <dd className="font-mono tabular-nums text-ink">{recentErrorCount}</dd>
                                    </div>
                                )}
                                {initialErrorDigest && (
                                    <div className="flex justify-between gap-4">
                                        <dt className="text-ink-muted">Error ID</dt>
                                        <dd className="font-mono text-ink">{initialErrorDigest}</dd>
                                    </div>
                                )}
                            </dl>
                        )}
                    </div>

                    {error && (
                        <p role="alert" className="diri-caption text-status-danger-ink">
                            {error}
                        </p>
                    )}

                    <DialogFooter>
                        <Button type="button" variant="ghost" onClick={() => closeFeedback()} disabled={submitting} className="max-md:h-11">
                            Cancel
                        </Button>
                        <Button type="submit" disabled={submitting || capturing || message.trim().length < 3} className="max-md:h-11">
                            {submitting ? <DotLoader label="Sending" /> : 'Send'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

