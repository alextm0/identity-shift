import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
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

    it('lets go when a second finger joins, to zoom', () => {
        render(<Sheet onDismiss={closed} />);
        const words = screen.getByText('Words');
        const finger = (clientY: number, identifier = 1) => ({ clientX: 100, clientY, identifier, target: words });
        fireEvent.touchStart(words, { touches: [finger(100)], changedTouches: [finger(100)] });
        fireEvent.touchMove(words, { touches: [finger(160)], changedTouches: [finger(160)] });
        const both = [finger(200), finger(300, 2)];
        const zooming = fireEvent.touchMove(words, { touches: both, changedTouches: both, cancelable: true });
        fireEvent.touchEnd(words, { touches: [], changedTouches: both });
        expect(zooming).toBe(true);
        expect(screen.getByTestId('sheet').style.translate).toBe('');
        expect(closed).not.toHaveBeenCalled();
    });

    it('does nothing on a wide screen, where dialogs stand in the middle', () => {
        screenIs(false);
        render(<Sheet onDismiss={closed} />);
        swipe(screen.getByText('Words'), [[100, 100], [100, 120], [100, 390]]);
        expect(closed).not.toHaveBeenCalled();
    });
});
