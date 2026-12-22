import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useRovingList } from '@/components/motion/use-roving-list';

function List({ count, loop, onConfirm, initialIndex }: {
    count: number; loop?: boolean; onConfirm?: (i: number) => void; initialIndex?: number;
}) {
    const { activeIndex, onKeyDown, getItemProps } = useRovingList({ count, loop, onConfirm, initialIndex });
    return (
        <div>
            <input aria-label="search" onKeyDown={onKeyDown} />
            <output>{activeIndex}</output>
            {Array.from({ length: count }, (_, i) => (
                <div key={i} data-testid={`row-${i}`} {...getItemProps(i)} />
            ))}
        </div>
    );
}

const press = (key: string) => fireEvent.keyDown(screen.getByRole('textbox'), { key });
const active = () => Number(screen.getByRole('status').textContent);

describe('useRovingList', () => {
    it('moves with the arrows and wraps', () => {
        render(<List count={3} />);
        expect(active()).toBe(0);
        press('ArrowDown');
        press('ArrowDown');
        expect(active()).toBe(2);
        press('ArrowDown');
        expect(active()).toBe(0);
        press('ArrowUp');
        expect(active()).toBe(2);
    });

    it('stops at the ends without loop', () => {
        render(<List count={3} loop={false} />);
        press('ArrowUp');
        expect(active()).toBe(0);
        press('End');
        press('ArrowDown');
        expect(active()).toBe(2);
    });

    it('jumps with Home and End', () => {
        render(<List count={5} initialIndex={2} />);
        press('End');
        expect(active()).toBe(4);
        press('Home');
        expect(active()).toBe(0);
    });

    it('confirms the active row with Enter', () => {
        const onConfirm = vi.fn();
        render(<List count={3} onConfirm={onConfirm} />);
        press('ArrowDown');
        press('Enter');
        expect(onConfirm).toHaveBeenCalledExactlyOnceWith(1);
    });

    it('shares one index between pointer and keyboard', () => {
        const onConfirm = vi.fn();
        render(<List count={4} onConfirm={onConfirm} />);
        press('ArrowDown');
        fireEvent.pointerEnter(screen.getByTestId('row-2'));
        expect(active()).toBe(2);
        expect(screen.getByTestId('row-2')).toHaveAttribute('data-active', 'true');
        expect(screen.getByTestId('row-1')).not.toHaveAttribute('data-active');
        press('ArrowDown');
        press('Enter');
        expect(onConfirm).toHaveBeenCalledWith(3);
    });

    it('clamps when the list shrinks and reports -1 when empty', () => {
        const onConfirm = vi.fn();
        const { rerender } = render(<List count={5} initialIndex={4} onConfirm={onConfirm} />);
        rerender(<List count={2} onConfirm={onConfirm} />);
        expect(active()).toBe(1);
        press('ArrowUp');
        expect(active()).toBe(0);
        rerender(<List count={0} onConfirm={onConfirm} />);
        expect(active()).toBe(-1);
        press('ArrowDown');
        press('Enter');
        expect(active()).toBe(-1);
        expect(onConfirm).not.toHaveBeenCalled();
    });
});
