import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Segmented } from '@/components/ui/segmented';
import { drag, inARow } from '@/__tests__/utils/drag';

const OPTIONS = [{ value: 'yes', label: 'Yes' }, { value: 'partly', label: 'Partly' }, { value: 'no', label: 'No' }] as const;

const show = (disabled?: boolean) => {
    const onChange = vi.fn();
    const { container } = render(<Segmented label="Did it happen" value="yes" options={OPTIONS} onChange={onChange} disabled={disabled} />);
    const group = screen.getByRole('radiogroup');
    inARow([...group.querySelectorAll('label')]);
    const pill = () => container.querySelector('[data-segment-pill]')!.closest('label')!.textContent;
    return { group, onChange, pill };
};

describe('dragging across a choice', () => {
    it('moves the highlight with the finger and chooses when it lifts', () => {
        const { group, onChange, pill } = show();
        drag(group, [[25, 20], [70, 20], [125, 22]], { release: false });
        expect(pill()).toBe('No');
        expect(onChange).not.toHaveBeenCalled();
        fireEvent.pointerUp(group, { clientX: 125, clientY: 22, pointerId: 1 });
        expect(onChange).toHaveBeenCalledExactlyOnceWith('no');
    });

    it('says nothing when it ends where it began', () => {
        const { group, onChange } = show();
        drag(group, [[25, 20], [70, 20], [25, 20]]);
        expect(onChange).not.toHaveBeenCalled();
    });

    it('does not move when it cannot be changed', () => {
        const { group, onChange, pill } = show(true);
        drag(group, [[25, 20], [70, 20], [125, 22]]);
        expect(onChange).not.toHaveBeenCalled();
        expect(pill()).toBe('Yes');
    });
});
