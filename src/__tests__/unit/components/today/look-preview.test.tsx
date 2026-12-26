import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { PromiseLookDialog } from '@/components/today/promise-look-dialog';

vi.mock('@/actions/settings', () => ({ setPromiseLookAction: vi.fn() }));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));

describe('choosing how a promise looks', () => {
    it('shows the choice before it is saved', () => {
        render(<PromiseLookDialog promiseId="a" label="Write" look={{ color: 'violet', icon: 'target' }} open onOpenChange={vi.fn()} onSaved={vi.fn()} />);
        const badge = () => screen.getByTestId('look-preview');
        expect(badge()).toHaveAttribute('data-hue', 'violet');
        fireEvent.click(screen.getByRole('radio', { name: 'blue' }));
        expect(badge()).toHaveAttribute('data-hue', 'blue');
    });

    it('does not ring the first colour as if a keyboard had opened it', () => {
        render(<PromiseLookDialog promiseId="a" label="Write" look={{ color: 'violet', icon: 'target' }} open onOpenChange={vi.fn()} onSaved={vi.fn()} />);
        expect(screen.getByRole('dialog')).toHaveFocus();
    });
});
