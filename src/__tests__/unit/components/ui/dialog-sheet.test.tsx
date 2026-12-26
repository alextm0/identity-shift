import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { screenIs, swipe } from '@/__tests__/utils/touch';

describe('a dialog on a phone', () => {
    const changed = vi.fn();
    beforeEach(() => {
        changed.mockClear();
        screenIs(true);
        vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(400);
    });
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    const open = (keepOnSwipe?: boolean) => render(
        <Dialog open onOpenChange={changed}>
            <DialogContent keepOnSwipe={keepOnSwipe} aria-describedby={undefined}>
                <DialogTitle>Colour and icon</DialogTitle>
                <p>Pick one</p>
            </DialogContent>
        </Dialog>
    );
    const pullDown = () => swipe(screen.getByText('Pick one'), [[100, 100], [100, 120], [100, 390]]);

    it('closes when it is pulled down', () => {
        open();
        pullDown();
        expect(changed).toHaveBeenCalledWith(false);
    });

    it('stays when it has something to lose', () => {
        open(true);
        pullDown();
        expect(changed).not.toHaveBeenCalled();
        expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it('shows what to pull it by', () => {
        open();
        expect(screen.getByRole('dialog').querySelector('[data-sheet-handle]')).not.toBeNull();
    });
});
