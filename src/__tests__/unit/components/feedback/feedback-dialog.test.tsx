import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FeedbackDialog } from '@/components/feedback/feedback-dialog';
import { useFeedbackStore } from '@/lib/feedback/use-feedback-store';

const submitMock = vi.fn();

vi.mock('next/navigation', () => ({
    usePathname: () => '/dashboard',
}));

vi.mock('@/actions/feedback', () => ({
    submitFeedbackAction: (...args: unknown[]) => submitMock(...args),
}));

vi.mock('sonner', () => ({
    toast: {
        success: vi.fn(),
        error: vi.fn(),
    },
}));

describe('FeedbackDialog', () => {
    beforeEach(() => {
        submitMock.mockReset();
        useFeedbackStore.setState({ open: false, initialKind: 'bug', initialErrorDigest: null });
    });

    it('opens, selects kind, toggles details, and submits feedback', async () => {
        const user = userEvent.setup();
        submitMock.mockResolvedValue({ success: true, data: { id: 'fb-1', supportId: 'IS-ABCD-EFGH' } });

        useFeedbackStore.getState().openFeedback({ kind: 'idea', errorDigest: 'DIG-42' });
        render(<FeedbackDialog />);

        expect(await screen.findByRole('heading', { name: 'Send feedback' })).toBeInTheDocument();
        expect(screen.getByRole('radio', { name: 'Idea' })).toHaveAttribute('aria-checked', 'true');

        await user.click(screen.getByRole('button', { name: 'Details' }));
        expect(screen.getByText('/dashboard')).toBeInTheDocument();
        expect(screen.getByText('DIG-42')).toBeInTheDocument();

        const sendButton = screen.getByRole('button', { name: 'Send' });
        expect(sendButton).toBeDisabled();

        await user.type(screen.getByLabelText('Message'), 'A shorter way to log a skipped day would help.');
        expect(sendButton).toBeEnabled();

        await user.click(sendButton);

        await waitFor(() => {
            expect(submitMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    kind: 'idea',
                    message: 'A shorter way to log a skipped day would help.',
                    pagePath: '/dashboard',
                    includeContext: true,
                    context: expect.objectContaining({
                        errorDigest: 'DIG-42',
                    }),
                })
            );
        });
    });
});

