import { describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { EnergyPicker } from '@/components/daily/energy-picker';
import { drag, inARow } from '@/__tests__/utils/drag';

function Picker({ start = null }: { start?: number | null }) {
    const [value, setValue] = useState<number | null>(start);
    return (
        <>
            <p id="energy">Energy today</p>
            <EnergyPicker labelledBy="energy" value={value} onChange={setValue} />
        </>
    );
}

const bar = (level: number) => screen.getByRole('button', { name: `Energy ${level} of 5` });
const chosen = () => screen.queryByRole('button', { pressed: true })?.getAttribute('aria-label') ?? null;

describe('the energy of a day', () => {
    it('says what the chosen level means', () => {
        render(<Picker />);
        expect(screen.getByText('Not set')).toBeInTheDocument();
        fireEvent.click(bar(4));
        expect(screen.getByText('Good')).toBeInTheDocument();
        expect(screen.getByText(', 4 of 5')).toBeInTheDocument();
    });

    it('takes the chosen one back on a second tap', () => {
        render(<Picker start={3} />);
        fireEvent.click(bar(3));
        expect(chosen()).toBeNull();
    });

    it('follows a finger that slides across, and never takes it back that way', () => {
        render(<Picker start={2} />);
        const group = screen.getByRole('group', { name: 'Energy today' });
        inARow([1, 2, 3, 4, 5].map(bar));
        drag(group, [[75, 20], [180, 22], [240, 24]]);
        expect(chosen()).toBe('Energy 5 of 5');
        drag(group, [[240, 20], [200, 20], [75, 20]]);
        expect(chosen()).toBe('Energy 2 of 5');
        drag(group, [[75, 20], [85, 20]]);
        expect(chosen()).toBe('Energy 2 of 5');
    });

    it('moves with the arrows', () => {
        render(<Picker />);
        fireEvent.keyDown(bar(1), { key: 'ArrowRight' });
        expect(chosen()).toBe('Energy 1 of 5');
        fireEvent.keyDown(bar(1), { key: 'End' });
        expect(chosen()).toBe('Energy 5 of 5');
        expect(bar(5)).toHaveFocus();
        fireEvent.keyDown(bar(5), { key: 'ArrowLeft' });
        expect(chosen()).toBe('Energy 4 of 5');
    });

    it('saves a slide only when the finger lifts', () => {
        const onChange = vi.fn();
        render(<EnergyPicker labelledBy="energy" value={2} onChange={onChange} />);
        const group = screen.getByRole('group');
        inARow([1, 2, 3, 4, 5].map(bar));
        drag(group, [[75, 20], [180, 22], [240, 24]], { release: false });
        expect(screen.getByText('Charged')).toBeInTheDocument();
        expect(onChange).not.toHaveBeenCalled();
        fireEvent.pointerUp(group, { clientX: 240, clientY: 24, pointerId: 1 });
        expect(onChange).toHaveBeenCalledExactlyOnceWith(5);
    });

    it('keeps what was saved when the finger turns out to be scrolling', () => {
        const onChange = vi.fn();
        render(<EnergyPicker labelledBy="energy" value={4} onChange={onChange} />);
        const group = screen.getByRole('group');
        inARow([1, 2, 3, 4, 5].map(bar));
        drag(group, [[20, 20], [30, 16]], { release: false });
        fireEvent.pointerCancel(group, { pointerId: 1 });
        expect(onChange).not.toHaveBeenCalled();
        expect(screen.getByText('Good')).toBeInTheDocument();
    });
});
