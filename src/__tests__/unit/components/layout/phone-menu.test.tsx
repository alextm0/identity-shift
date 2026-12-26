import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AppNav } from '@/components/layout/app-nav';
import { screenIs, swipe } from '@/__tests__/utils/touch';

vi.mock('next/navigation', () => ({ usePathname: () => '/dashboard' }));

describe('the phone menu', () => {
    beforeEach(() => {
        screenIs(true);
        vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(460);
    });
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('goes away when it is pulled down', async () => {
        render(<AppNav />);
        fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
        const menu = await screen.findByRole('dialog', { name: 'Menu' });
        expect(menu.querySelector('[data-sheet-handle]')).not.toBeNull();
        swipe(screen.getByRole('link', { name: 'Settings' }), [[100, 300], [100, 320], [100, 620]]);
        await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Menu' })).toBeNull());
    });
});
