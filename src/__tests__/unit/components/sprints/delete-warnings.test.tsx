import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DeleteSprintButton } from '@/components/sprints/delete-sprint-button';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock('@/actions/sprints', () => ({ deleteSprintAction: vi.fn() }));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));

describe('deleting an experiment', () => {
    it('says that the comments go with it', async () => {
        render(<DeleteSprintButton sprintId="s1" sprintName="Calm evenings" />);
        fireEvent.click(screen.getByRole('button', { name: 'Delete “Calm evenings”' }));
        expect(await screen.findByRole('dialog')).toHaveTextContent('your comments');
    });
});
