import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { screenIs, swipe } from '@/__tests__/utils/touch';

describe('a list to pick from on a phone', () => {
    beforeEach(() => {
        screenIs(true);
        Element.prototype.scrollIntoView = vi.fn();
        vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(300);
    });
    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('goes away when it is pulled down, without choosing anything', async () => {
        const chosen = vi.fn();
        const opened = vi.fn();
        render(
            <Select defaultOpen onOpenChange={opened} onValueChange={chosen} value="a">
                <SelectTrigger aria-label="Day starts at"><SelectValue /></SelectTrigger>
                <SelectContent>
                    <SelectItem value="a">Midnight</SelectItem>
                    <SelectItem value="b">3 in the morning</SelectItem>
                </SelectContent>
            </Select>
        );
        const list = await screen.findByRole('listbox');
        expect(list.querySelector('[data-sheet-handle]')).not.toBeNull();
        vi.useFakeTimers();
        swipe(screen.getByRole('option', { name: '3 in the morning' }), [[100, 500], [100, 520], [100, 800]]);
        act(() => { vi.advanceTimersByTime(400); });
        expect(screen.queryByRole('listbox')).toBeNull();
        expect(opened).toHaveBeenLastCalledWith(false);
        expect(chosen).not.toHaveBeenCalled();
    });
});
