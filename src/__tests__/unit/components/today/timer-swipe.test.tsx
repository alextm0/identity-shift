import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TimerScreen } from '@/components/today/timer-screen';
import { screenIs, swipe } from '@/__tests__/utils/touch';

describe('the timer on a phone', () => {
    beforeEach(() => {
        screenIs(true);
        vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(800);
    });
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('is hidden by pulling it down, and goes on counting', () => {
        const changed = vi.fn();
        const stop = vi.fn();
        render(<TimerScreen open onOpenChange={changed} subject={{ label: 'Meditate', color: 'teal' }}
            timer={{ id: 'a', day: '2026-12-23', before: 0, minutes: 10, startedAt: Date.now(), pausedAt: null, pausedMs: 0 }}
            now={Date.now()} finished={null} onPause={vi.fn()} onResume={vi.fn()} onStop={stop} onDiscard={stop} />);
        swipe(screen.getByRole('timer'), [[180, 300], [180, 320], [180, 600]]);
        expect(changed).toHaveBeenCalledExactlyOnceWith(false);
        expect(stop).not.toHaveBeenCalled();
    });
});
