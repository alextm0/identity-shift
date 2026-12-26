import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Amount } from '@/components/today/amount';
import { drag } from '@/__tests__/utils/drag';

const show = (amountToday = 0, target = 10) => {
    const onAmount = vi.fn();
    const onAdd = vi.fn();
    render(<Amount card={{ label: 'Read', unit: 'pages', amountToday }} target={target} kept={amountToday >= target} onAmount={onAmount} onAdd={onAdd} />);
    const bar = screen.getByRole('slider', { name: 'Done today: Read' });
    bar.getBoundingClientRect = () => ({ left: 100, right: 300, width: 200, top: 0, bottom: 44, height: 44, x: 100, y: 0, toJSON: () => ({}) });
    return { bar, onAmount, onAdd };
};

describe('dragging along a counted promise', () => {
    it('shows the number under the finger and saves it when the finger lifts', () => {
        const { bar, onAmount } = show(2);
        drag(bar, [[140, 20], [160, 20], [240, 22]], { release: false });
        expect(screen.getByRole('button', { name: 'Set the amount: Read' })).toHaveTextContent('7 of 10 pages');
        expect(bar).toHaveAttribute('aria-valuenow', '7');
        expect(onAmount).not.toHaveBeenCalled();
        fireEvent.pointerUp(bar, { clientX: 240, clientY: 22, pointerId: 1 });
        expect(onAmount).toHaveBeenCalledExactlyOnceWith(7);
    });

    it('stays between nothing and all of it', () => {
        const { bar, onAmount } = show(2);
        drag(bar, [[140, 20], [200, 20], [900, 20]]);
        drag(bar, [[140, 20], [120, 20], [0, 20]]);
        expect(onAmount.mock.calls).toEqual([[10], [0]]);
    });

    it('counts big targets in round handfuls', () => {
        const { bar, onAmount } = show(0, 10000);
        drag(bar, [[100, 20], [130, 20], [233, 20]]);
        expect(onAmount).toHaveBeenCalledExactlyOnceWith(6600);
    });

    it('saves nothing when the number does not change', () => {
        const { bar, onAmount } = show(5);
        drag(bar, [[140, 20], [200, 20], [140, 20]]);
        drag(bar, [[140, 20], [148, 20]]);
        expect(onAmount).not.toHaveBeenCalled();
    });

    it('changes by as much as the finger moved, wherever it was put down', () => {
        const { bar, onAmount } = show(2);
        drag(bar, [[260, 20], [270, 20], [280, 20]]);
        expect(onAmount).toHaveBeenCalledExactlyOnceWith(3);
    });

    it('does not cut what is above the target down to it', () => {
        const { bar, onAmount } = show(15);
        drag(bar, [[160, 20], [180, 20], [200, 20]]);
        expect(onAmount).not.toHaveBeenCalled();
        drag(bar, [[160, 20], [150, 20], [140, 20]]);
        expect(onAmount).toHaveBeenCalledExactlyOnceWith(14);
    });

    it('moves a step with the arrows', () => {
        const { bar, onAmount } = show(3);
        fireEvent.keyDown(bar, { key: 'ArrowRight' });
        expect(onAmount).toHaveBeenLastCalledWith(4);
        fireEvent.keyDown(bar, { key: 'ArrowLeft' });
        expect(onAmount).toHaveBeenLastCalledWith(2);
        fireEvent.keyDown(bar, { key: 'End' });
        expect(onAmount).toHaveBeenLastCalledWith(10);
    });
});
