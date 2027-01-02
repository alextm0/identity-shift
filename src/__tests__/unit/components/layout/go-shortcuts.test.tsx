import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { useGoShortcuts } from '@/hooks/use-go-shortcuts';

const push = vi.fn();
const route = { pathname: '/dashboard' };
vi.mock('next/navigation', () => ({ usePathname: () => route.pathname, useRouter: () => ({ push }) }));

function Page({ unsaved }: { unsaved?: boolean }) {
    useGoShortcuts();
    return <div data-unsaved={unsaved || undefined}><textarea aria-label="Win" /></div>;
}

describe('one letter goes to a page', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        route.pathname = '/dashboard';
    });

    it('opens the page of the letter', () => {
        render(<Page />);
        for (const [key, href] of [['d', '/dashboard/days'], ['W', '/dashboard/weekly'], ['m', '/dashboard/monthly'], ['e', '/dashboard/sprint'], ['y', '/dashboard/year']]) {
            fireEvent.keyDown(document.body, { key });
            expect(push).toHaveBeenLastCalledWith(href);
        }
    });

    it('leaves typing, browser shortcuts and the page one is on alone', () => {
        const { getByLabelText } = render(<Page />);
        fireEvent.keyDown(getByLabelText('Win'), { key: 'd' });
        fireEvent.keyDown(document.body, { key: 'w', ctrlKey: true });
        fireEvent.keyDown(document.body, { key: 't' });
        expect(push).not.toHaveBeenCalled();
    });

    it('stays while something is not saved, or on a page that saves on the way out', () => {
        const first = render(<Page unsaved />);
        fireEvent.keyDown(document.body, { key: 'd' });
        first.unmount();
        route.pathname = '/dashboard/daily';
        render(<Page />);
        fireEvent.keyDown(document.body, { key: 'd' });
        expect(push).not.toHaveBeenCalled();
    });
});
