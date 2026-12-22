import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

const OLD_LOOK = /backdrop-blur|bg-white|text-white|uppercase|tracking-widest|font-bold|font-mono|hover:scale/;

describe('Button', () => {
    it.each(['default', 'outline', 'ghost', 'destructive', 'secondary', 'link'] as const)(
        'draws %s without the old look',
        (variant) => {
            render(<Button variant={variant}>Save</Button>);
            expect(screen.getByRole('button', { name: 'Save' }).className).not.toMatch(OLD_LOOK);
        },
    );

    it('styles its child with asChild', () => {
        render(<Button asChild><a href="/dashboard">Today</a></Button>);
        const link = screen.getByRole('link', { name: 'Today' });
        expect(link).toHaveClass('bg-primary');
        expect(screen.queryByRole('button')).toBeNull();
    });
});

describe('ConfirmDialog', () => {
    const props = { open: true, title: 'Delete this log?', description: 'It cannot be restored.', confirmText: 'Delete' };

    it('sits on the opaque dialog surface and closes after confirming', async () => {
        const onConfirm = vi.fn();
        const onOpenChange = vi.fn();
        render(<ConfirmDialog {...props} variant="destructive" onConfirm={onConfirm} onOpenChange={onOpenChange} />);
        const dialog = screen.getByRole('dialog', { name: 'Delete this log?' });
        expect(dialog).toHaveClass('diri-surface-5');
        expect(dialog.className).not.toMatch(OLD_LOOK);
        await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
        expect(onConfirm).toHaveBeenCalledOnce();
        expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it('locks both buttons while it works', () => {
        render(<ConfirmDialog {...props} isLoading onConfirm={vi.fn()} onOpenChange={vi.fn()} />);
        expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
        expect(screen.getByRole('button', { name: /Delete/ })).toBeDisabled();
        expect(screen.getByRole('status')).toHaveTextContent('Working');
    });
});
