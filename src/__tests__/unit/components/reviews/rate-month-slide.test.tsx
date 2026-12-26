import { describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { RateMonth } from '@/components/reviews/rate-month';
import { drag } from '@/__tests__/utils/drag';

function Rating({ onDone }: { onDone: () => void }) {
    const [value, setValue] = useState<number | null>(null);
    return <RateMonth month="November" running={false} value={value} onChange={setValue} onDone={onDone} isSaving={false} />;
}

const radio = (n: number) => screen.getByRole('radio', { name: `${n} of 10` });

describe('sliding over the rating of a month', () => {
    it('chooses the number under the finger, across both rows', () => {
        render(<Rating onDone={vi.fn()} />);
        // Five to a row, 50 wide and 50 high
        [...Array(10)].forEach((_, i) => {
            radio(i + 1).closest('label')!.getBoundingClientRect = () => ({
                left: (i % 5) * 50, top: Math.floor(i / 5) * 50, width: 50, height: 50,
                right: 0, bottom: 0, x: 0, y: 0, toJSON: () => ({}),
            });
        });
        const group = screen.getByRole('radiogroup');
        drag(group, [[20, 25], [60, 27], [170, 30]]);
        expect(radio(4)).toBeChecked();
        drag(group, [[170, 25], [130, 30], [130, 80]]);
        expect(radio(8)).toBeChecked();
    });

    it('takes a slide only when the finger lifts, and drops it when the page takes over', () => {
        const onChange = vi.fn();
        render(<RateMonth month="November" running={false} value={9} onChange={onChange} onDone={vi.fn()} isSaving={false} />);
        [...Array(10)].forEach((_, i) => {
            radio(i + 1).closest('label')!.getBoundingClientRect = () => ({
                left: (i % 5) * 50, top: Math.floor(i / 5) * 50, width: 50, height: 50,
                right: 0, bottom: 0, x: 0, y: 0, toJSON: () => ({}),
            });
        });
        const group = screen.getByRole('radiogroup');
        drag(group, [[20, 25], [60, 27]], { release: false });
        expect(onChange).not.toHaveBeenCalled();
        fireEvent.pointerCancel(group, { pointerId: 1 });
        expect(onChange).not.toHaveBeenCalled();
        drag(group, [[20, 25], [60, 27], [170, 30]]);
        expect(onChange).toHaveBeenCalledExactlyOnceWith(4);
    });

    it('still takes a tap', () => {
        render(<Rating onDone={vi.fn()} />);
        fireEvent.click(radio(7));
        expect(radio(7)).toBeChecked();
    });
});
