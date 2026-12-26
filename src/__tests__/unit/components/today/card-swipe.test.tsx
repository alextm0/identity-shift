import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { PromiseCard, type PromiseCardData } from '@/components/today/promise-card';
import { promiseLook } from '@/lib/promise-look';
import { DEFAULT_SETTINGS } from '@/lib/user-settings';
import { drag } from '@/__tests__/utils/drag';

vi.mock('@/actions/settings', () => ({ setPromiseLookAction: vi.fn() }));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));

const card = (over: Partial<PromiseCardData> = {}): PromiseCardData => ({
    key: 'a', label: 'Write', kind: 'do', look: promiseLook({ text: 'Write' }, 0), howOften: 'Every day', unitsThisWeek: 0, weeklyTarget: 7,
    isComplete: false, days: [], week: [], weeks: [], streak: { current: 0, best: 0, unit: 'day' },
    keptToday: false, brokenToday: false, owedToday: true, dueToday: true, lastKept: { days: 0, ever: false }, ...over,
});

const show = (over: Partial<PromiseCardData> = {}) => {
    const onToggle = vi.fn();
    const onOpen = vi.fn();
    render(<ul><PromiseCard card={card(over)} settings={DEFAULT_SETTINGS} showExperiment={false} burst={null} onToggle={onToggle} onOpen={onOpen} /></ul>);
    return { onToggle, onOpen, words: screen.getByText('Write') };
};

describe('swiping a promise', () => {
    it('keeps it when it is swiped to the right', () => {
        const { onToggle, words } = show();
        drag(words, [[200, 100], [230, 102], [320, 104]]);
        expect(onToggle).toHaveBeenCalledTimes(1);
    });

    it('takes a kept one back the same way', () => {
        const { onToggle, words } = show({ keptToday: true });
        drag(words, [[200, 100], [230, 102], [320, 104]]);
        expect(onToggle).toHaveBeenCalledTimes(1);
    });

    it('does nothing when it is not swiped far', () => {
        const { onToggle, words } = show();
        drag(words, [[200, 100], [230, 102], [250, 102]]);
        expect(onToggle).not.toHaveBeenCalled();
    });

    it('opens its details when it is swiped to the left', () => {
        const { onToggle, onOpen, words } = show();
        drag(words, [[300, 100], [260, 100], [180, 100]]);
        expect(onOpen).toHaveBeenCalledTimes(1);
        expect(onToggle).not.toHaveBeenCalled();
    });

    it('opens its details when it is pressed, but not when its button is', () => {
        const { onOpen, words } = show();
        fireEvent.click(screen.getByRole('button', { name: 'Kept today: Write' }));
        expect(onOpen).not.toHaveBeenCalled();
        fireEvent.click(words);
        expect(onOpen).toHaveBeenCalledTimes(1);
    });

    it('cannot say that something to avoid happened', () => {
        const { onToggle, words } = show({ kind: 'avoid' });
        drag(words, [[200, 100], [230, 100], [360, 100]]);
        expect(onToggle).not.toHaveBeenCalled();
    });

    it('leaves alone a finger that scrolls, one that starts at the edge of the screen, and a mouse', () => {
        const { onToggle, words } = show();
        drag(words, [[200, 100], [205, 140], [330, 260]]);
        drag(words, [[10, 100], [60, 100], [160, 100]]);
        const at = (clientX: number) => ({ clientX, clientY: 100, pointerId: 2, pointerType: 'mouse', button: 0 });
        fireEvent.pointerDown(words, at(200));
        fireEvent.pointerMove(words, at(330));
        fireEvent.pointerUp(words, at(330));
        expect(onToggle).not.toHaveBeenCalled();
    });

    it('is not left hanging when a second finger touches it', () => {
        const { onToggle, words } = show();
        drag(words, [[200, 100], [260, 102]], { release: false });
        fireEvent.pointerDown(words, { clientX: 100, clientY: 100, pointerId: 2, pointerType: 'touch', button: 0, buttons: 1, isPrimary: false });
        const first = { clientX: 320, clientY: 104, pointerId: 1, pointerType: 'touch', buttons: 1 };
        fireEvent.pointerMove(words, first);
        fireEvent.pointerUp(words, first);
        expect(onToggle).toHaveBeenCalledTimes(1);
    });
});
