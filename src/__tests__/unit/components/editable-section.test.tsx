import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { updateOtherDetailsAction } from '@/actions/yearly-reviews';
import { EditableDetailsSection } from '@/components/review-wizard/editable-details-section';
import { EditableWinsSection } from '@/components/review-wizard/editable-wins-section';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock('@/actions/yearly-reviews', () => ({ updateOtherDetailsAction: vi.fn(), updateWinsAction: vi.fn() }));

describe('a section of a finished yearly review', () => {
  it('keeps what is being written when another section is saved', async () => {
    const user = userEvent.setup();
    const page = () => <EditableWinsSection reviewId="r1" initialWins={['Ran 10 km']} />; // a new list each time, as from the server
    const { rerender } = render(page());
    await user.click(screen.getByRole('button', { name: 'Edit wins' }));
    await user.type(screen.getByDisplayValue('Ran 10 km'), ' in the rain');
    rerender(page());
    expect(screen.getByDisplayValue('Ran 10 km in the rain')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Cancel/ }));
    expect(screen.getByText('Ran 10 km')).toBeInTheDocument();
  });

  it('shows what the server has once it is saved', async () => {
    vi.mocked(updateOtherDetailsAction).mockResolvedValue({ success: true } as never);
    const user = userEvent.setup();
    const { rerender } = render(<EditableDetailsSection reviewId="r1" initialDetails="Old" />);
    await user.click(screen.getByRole('button', { name: 'Edit details' }));
    await user.type(screen.getByRole('textbox'), ' and new ');
    await user.click(screen.getByRole('button', { name: /Save/ }));
    await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull());
    expect(screen.getByText('Old and new')).toBeInTheDocument();
    rerender(<EditableDetailsSection reviewId="r1" initialDetails="From another device" />);
    expect(screen.getByText('From another device')).toBeInTheDocument();
  });
});
