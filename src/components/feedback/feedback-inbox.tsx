'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import { Check, ChevronDown, Eye, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { deleteFeedbackAction, updateFeedbackStatusAction } from '@/actions/feedback';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import type { FeedbackListItem } from '@/data-access/feedback';
import { cn } from '@/lib/utils';
import type { FeedbackStatus } from '@/lib/validators/feedback';

const FILTERS: Array<{ id: 'all' | FeedbackStatus; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'new', label: 'New' },
    { id: 'reviewed', label: 'Reviewed' },
    { id: 'resolved', label: 'Resolved' },
];

const KIND_LABELS = {
    bug: 'Bug',
    idea: 'Idea',
    other: 'Other',
} as const;

const STATUS_LABELS = {
    new: 'New',
    reviewed: 'Reviewed',
    resolved: 'Resolved',
} as const;

export function FeedbackInbox({ initialItems }: { initialItems: FeedbackListItem[] }) {
    const [items, setItems] = useState(initialItems);
    const [filter, setFilter] = useState<'all' | FeedbackStatus>('all');
    const [busyId, setBusyId] = useState<string | null>(null);
    const [previewImage, setPreviewImage] = useState<string | null>(null);
    const [expandedId, setExpandedId] = useState<string | null>(null);

    const visible = filter === 'all' ? items : items.filter((item) => item.status === filter);

    const setStatus = async (id: string, status: FeedbackStatus) => {
        setBusyId(id);
        try {
            const result = await updateFeedbackStatusAction({ id, status });
            if (!result.success) {
                toast.error(result.error || 'Could not update status.');
                return;
            }
            setItems((prev) => prev.map((item) => (item.id === id ? { ...item, status } : item)));
        } finally {
            setBusyId(null);
        }
    };

    const remove = async (id: string) => {
        setBusyId(id);
        try {
            const result = await deleteFeedbackAction({ id });
            if (!result.success) {
                toast.error(result.error || 'Could not delete feedback.');
                return;
            }
            setItems((prev) => prev.filter((item) => item.id !== id));
            toast.success('Feedback deleted');
        } finally {
            setBusyId(null);
        }
    };

    return (
        <div className="space-y-6">
            <div role="tablist" aria-label="Filter feedback" className="inline-flex flex-wrap gap-1 rounded-xl bg-surface-2 p-1">
                {FILTERS.map((tab) => {
                    const active = filter === tab.id;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setFilter(tab.id)}
                            className={cn(
                                'diri-body diri-focus h-9 rounded-lg px-3.5 transition-colors duration-140 max-md:h-11',
                                active ? 'bg-fill-active text-ink' : 'text-ink-secondary hover:bg-fill-hover hover:text-ink'
                            )}
                        >
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            {visible.length === 0 ? (
                <p className="diri-body text-ink-secondary">No feedback here yet.</p>
            ) : (
                <ul className="space-y-4">
                    {visible.map((item) => {
                        const busy = busyId === item.id;
                        const expanded = expandedId === item.id;
                        return (
                            <li key={item.id} className="diri-surface-2 space-y-4 rounded-2xl p-5">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="diri-caption rounded-md border border-border px-2 py-0.5 text-ink">
                                                {KIND_LABELS[item.kind]}
                                            </span>
                                            <span
                                                className={cn(
                                                    'diri-caption rounded-md px-2 py-0.5',
                                                    item.status === 'new' && 'bg-fill-active text-ink',
                                                    item.status === 'reviewed' && 'text-status-waiting-ink',
                                                    item.status === 'resolved' && 'text-status-active-ink'
                                                )}
                                            >
                                                {STATUS_LABELS[item.status]}
                                            </span>
                                            <code className="diri-caption font-mono text-ink-muted">{item.supportId}</code>
                                        </div>
                                        <p className="diri-caption text-ink-secondary">
                                            {item.userName || 'Unknown'}
                                            {item.userEmail ? ` (${item.userEmail})` : ''}
                                            {' · '}
                                            <span className="tabular-nums">{format(new Date(item.createdAt), 'MMM d, yyyy HH:mm')}</span>
                                            {item.pagePath ? (
                                                <>
                                                    {' · '}
                                                    <code className="font-mono text-ink-muted">{item.pagePath}</code>
                                                </>
                                            ) : null}
                                        </p>
                                    </div>
                                </div>

                                <p className="diri-body whitespace-pre-wrap text-ink">{item.message}</p>

                                {item.screenshot && (
                                    <button
                                        type="button"
                                        onClick={() => setPreviewImage(item.screenshot)}
                                        className="diri-focus block overflow-hidden rounded-xl border border-border bg-surface-1"
                                    >
                                        <img
                                            src={item.screenshot}
                                            alt="Submitted screenshot"
                                            className="max-h-56 w-auto object-contain"
                                        />
                                    </button>
                                )}

                                {item.context && (
                                    <div className="rounded-xl border border-border bg-surface-1">
                                        <button
                                            type="button"
                                            aria-expanded={expanded}
                                            onClick={() => setExpandedId(expanded ? null : item.id)}
                                            className="diri-caption diri-focus flex w-full items-center justify-between px-3 py-2 text-ink-secondary hover:text-ink max-md:min-h-11"
                                        >
                                            <span>Technical details</span>
                                            <ChevronDown
                                                className={cn('size-3.5 transition-transform duration-140', expanded && 'rotate-180')}
                                                aria-hidden
                                            />
                                        </button>
                                        {expanded && (
                                            <pre className="diri-caption overflow-x-auto border-t border-border p-3 font-mono text-ink-secondary">
                                                {JSON.stringify(item.context, null, 2)}
                                            </pre>
                                        )}
                                    </div>
                                )}

                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                    {item.status !== 'reviewed' && (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            disabled={busy}
                                            onClick={() => setStatus(item.id, 'reviewed')}
                                            className="max-md:h-11"
                                        >
                                            <Eye className="size-3.5" aria-hidden />
                                            Reviewed
                                        </Button>
                                    )}
                                    {item.status !== 'resolved' && (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            disabled={busy}
                                            onClick={() => setStatus(item.id, 'resolved')}
                                            className="max-md:h-11"
                                        >
                                            <Check className="size-3.5" aria-hidden />
                                            Resolved
                                        </Button>
                                    )}
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        disabled={busy}
                                        onClick={() => remove(item.id)}
                                        className="ml-auto text-status-danger-ink hover:text-status-danger-ink max-md:h-11"
                                    >
                                        <Trash2 className="size-3.5" aria-hidden />
                                        Delete
                                    </Button>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}

            <Dialog open={previewImage !== null} onOpenChange={(next) => !next && setPreviewImage(null)}>
                <DialogContent className="max-w-4xl" aria-describedby={undefined}>
                    <DialogTitle className="sr-only">Screenshot preview</DialogTitle>
                    {previewImage && (
                        <img
                            src={previewImage}
                            alt="Full screenshot preview"
                            className="max-h-[80dvh] w-full rounded-xl object-contain"
                        />
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}

