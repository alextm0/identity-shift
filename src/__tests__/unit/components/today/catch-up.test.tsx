import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CatchUp } from '@/components/today/catch-up';

vi.mock('@/actions/daily-logs', () => ({ markPromiseAction: vi.fn().mockResolvedValue({ success: true, data: {} }) }));

describe('filling in days that were left empty', () => {
  it('can be closed again without putting the card away', async () => {
    const user = userEvent.setup();
    render(<CatchUp today="2026-12-26" days={[{ key: '2026-12-25', promises: [{ id: 'a', text: 'read', kind: 'do' }] }]} />);
    await user.click(screen.getByRole('button', { name: 'Fill in' }));
    expect(screen.getByRole('button', { name: /Kept, Friday/ })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('button', { name: /Kept, Friday/ })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Fill in' }));
    await user.click(screen.getByRole('button', { name: /Kept, Friday/ }));
    await user.click(screen.getByRole('button', { name: 'Close' }));
    // What was answered is still there when it is opened again
    await user.click(screen.getByRole('button', { name: 'Fill in' }));
    expect(screen.getByRole('button', { name: /Kept, Friday/ })).toHaveAttribute('aria-pressed', 'true');
  });
});
