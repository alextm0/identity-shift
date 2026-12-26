import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import { useSwipeDown } from '@/components/motion/use-swipe-down';
import { screenIs, swipe } from '@/__tests__/utils/touch';

function Sheet({ onDismiss, keep }: { onDismiss: () => void; keep?: boolean }) {
    const [node, setNode] = useState<HTMLElement | null>(null);
    useSwipeDown(node, { onDismiss, keep });
    return (
        <div ref={setNode} data-testid="sheet">
            <div data-sheet-handle data-testid="handle" />
            <p>Words</p>
            <div data-testid="scroller" style={{ overflowY: 'auto' }}><p>Deep inside</p></div>
            <input type="range" data-testid="slider" aria-label="Level" />
        </div>
    );
}

describe('pulling a sheet down', () => {
    const closed = vi.fn();
    beforeEach(() => {
        closed.mockClear();
        screenIs(true);
        vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(400);
    });
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('closes it after a long pull', () => {
        render(<Sheet onDismiss={closed} />);
        swipe(screen.getByText('Words'), [[100, 100], [100, 120], [100, 300]]);
        expect(closed).toHaveBeenCalledTimes(1);
        expect(screen.getByTestId('sheet').style.translate).toBe('0 200px');
    });

    it('follows the finger while it is pulled, and goes back after a short pull', () => {
        render(<Sheet onDismiss={closed} />);
        swipe(screen.getByText('Words'), [[100, 100], [100, 120], [100, 160]], 400);
        expect(closed).not.toHaveBeenCalled();
        expect(screen.getByTestId('sheet').style.translate).toBe('');
    });

    it('closes after a quick flick', () => {
        render(<Sheet onDismiss={closed} />);
        swipe(screen.getByText('Words'), [[100, 100], [100, 120], [100, 180]], 40);
        expect(closed).toHaveBeenCalled();
    });

    it('does not close a sheet with something to lose', () => {
        render(<Sheet onDismiss={closed} keep />);
        swipe(screen.getByText('Words'), [[100, 100], [100, 120], [100, 390]]);
        expect(closed).not.toHaveBeenCalled();
    });

    it('leaves the pull to a list that is scrolled down', () => {
        render(<Sheet onDismiss={closed} />);
        screen.getByTestId('scroller').scrollTop = 40;
        swipe(screen.getByText('Deep inside'), [[100, 100], [100, 120], [100, 390]]);
        expect(closed).not.toHaveBeenCalled();
    });

    it('leaves sideways moves and sliders alone', () => {
        render(<Sheet onDismiss={closed} />);
        swipe(screen.getByText('Words'), [[100, 100], [140, 110], [160, 390]]);
        swipe(screen.getByTestId('slider'), [[100, 100], [100, 120], [100, 390]]);
        expect(closed).not.toHaveBeenCalled();
    });

    it('does nothing on a wide screen, where dialogs stand in the middle', () => {
        screenIs(false);
        render(<Sheet onDismiss={closed} />);
        swipe(screen.getByText('Words'), [[100, 100], [100, 120], [100, 390]]);
        expect(closed).not.toHaveBeenCalled();
    });
});
