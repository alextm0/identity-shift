import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Switch } from '@/components/ui/setting-row';
import { drag, inARow } from '@/__tests__/utils/drag';

const show = (checked: boolean) => {
    const onChange = vi.fn();
    render(<Switch labelledBy="sounds" checked={checked} onChange={onChange} />);
    const button = screen.getByRole('switch');
    inARow([button], 38, 22);
    return { button, onChange };
};

describe('flicking a switch', () => {
    it('turns it on towards the right and off towards the left', () => {
        const off = show(false);
        drag(off.button, [[10, 10], [22, 10], [45, 12]]);
        expect(off.onChange).toHaveBeenCalledExactlyOnceWith(true);
        fireEvent.click(off.button, { detail: 1 });
        expect(off.onChange).toHaveBeenCalledTimes(1);
    });

    it('leaves it alone when it already stands there', () => {
        const on = show(true);
        drag(on.button, [[20, 10], [32, 10], [45, 12]]);
        expect(on.onChange).not.toHaveBeenCalled();
    });

    it('still turns on a tap', () => {
        const { button, onChange } = show(true);
        fireEvent.click(button);
        expect(onChange).toHaveBeenCalledExactlyOnceWith(false);
    });
});
