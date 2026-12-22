import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { GlassPanel } from '@/components/dashboard/glass-panel';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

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

describe('GlassPanel', () => {
    it('keeps its content, class and attributes', () => {
        render(<GlassPanel className="p-4" role="region" aria-label="Week">Seven days</GlassPanel>);
        const panel = screen.getByRole('region', { name: 'Week' });
        expect(panel).toHaveTextContent('Seven days');
        expect(panel).toHaveClass('p-4', 'diri-surface-2');
        expect(panel.className).not.toMatch(OLD_LOOK);
    });
});

describe('Tabs', () => {
    it('keeps the same weight when selected', () => {
        render(
            <Tabs defaultValue="a">
                <TabsList><TabsTrigger value="a">Plan</TabsTrigger><TabsTrigger value="b">Notes</TabsTrigger></TabsList>
                <TabsContent value="a">Plan text</TabsContent>
            </Tabs>,
        );
        const [plan, notes] = screen.getAllByRole('tab');
        expect(plan).toHaveAttribute('aria-selected', 'true');
        expect(plan.className).toBe(notes.className);
        expect(plan.className).not.toMatch(OLD_LOOK);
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
