import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useScrub } from '@/components/motion/use-scrub';
import { drag } from '@/__tests__/utils/drag';

function Row(props: { onScrub: (x: number) => void; onEnd: () => void; onCancel?: () => void; onClick: () => void }) {
    const scrub = useScrub(props);
    return (
        <div {...scrub} data-testid="row">
            <button type="button" onClick={props.onClick}>One</button>
        </div>
    );
}

const setUp = () => {
    const calls = { onScrub: vi.fn(), onEnd: vi.fn(), onCancel: vi.fn(), onClick: vi.fn() };
    render(<Row {...calls} />);
    return { ...calls, row: screen.getByTestId('row'), button: screen.getByRole('button') };
};

describe('sliding a finger across a row', () => {
    it('follows it sideways and says when it lets go', () => {
        const { row, onScrub, onEnd } = setUp();
        drag(row, [[10, 10], [30, 12], [90, 14]]);
        expect(onScrub.mock.calls.map(([x]) => x)).toEqual([30, 90, 90]);
        expect(onEnd).toHaveBeenCalledTimes(1);
    });

    it('does not let the drag also press what it ends on', () => {
        const { button, onClick } = setUp();
        drag(button, [[10, 10], [30, 10]]);
        fireEvent.click(button, { detail: 1 });
        expect(onClick).not.toHaveBeenCalled();
    });

    it('leaves taps and the keyboard alone', () => {
        const { button, onScrub, onEnd, onClick } = setUp();
        drag(button, [[10, 10], [12, 11]]);
        fireEvent.click(button, { detail: 1 });
        fireEvent.click(button, { detail: 0 });
        expect(onScrub).not.toHaveBeenCalled();
        expect(onEnd).not.toHaveBeenCalled();
        expect(onClick).toHaveBeenCalledTimes(2);
    });

    it('lets the page scroll when the finger goes up or down', () => {
        const { row, onScrub } = setUp();
        drag(row, [[10, 10], [12, 40], [90, 80]]);
        expect(onScrub).not.toHaveBeenCalled();
    });

    it('gives up when the browser takes the finger', () => {
        const { row, onEnd, onCancel } = setUp();
        drag(row, [[10, 10], [40, 10]], { release: false });
        fireEvent.pointerCancel(row, { pointerId: 1 });
        expect(onCancel).toHaveBeenCalledTimes(1);
        expect(onEnd).not.toHaveBeenCalled();
    });
});
