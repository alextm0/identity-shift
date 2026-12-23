import { describe, expect, it } from 'vitest';
import { clock, elapsedMs, isOver, minutesDone, pauseTimer, readTimer, resumeTimer, startTimer } from '@/use-cases/timer';

const MINUTE = 60_000;
const timer = startTimer('p', '2026-12-23', 5, 20, 0);

describe('a focus timer', () => {
    it('runs for what is left of the target', () => {
        expect(timer.minutes).toBe(15);
        expect(startTimer('p', '2026-12-23', 25, 20, 0).minutes).toBe(20);
    });

    it('works the time out from the clock, so an app that was closed loses nothing', () => {
        expect(minutesDone(timer, 7.5 * MINUTE)).toBe(7);
        expect(isOver(timer, 14 * MINUTE)).toBe(false);
        expect(isOver(timer, 600 * MINUTE)).toBe(true);
        expect(elapsedMs(timer, 600 * MINUTE)).toBe(15 * MINUTE);
    });

    it('stands still while paused', () => {
        const paused = pauseTimer(timer, 3 * MINUTE);
        expect(elapsedMs(paused, 50 * MINUTE)).toBe(3 * MINUTE);
        const on = resumeTimer(paused, 10 * MINUTE);
        expect(elapsedMs(on, 12 * MINUTE)).toBe(5 * MINUTE);
    });

    it('shows a second that has started', () => {
        expect(clock(15 * MINUTE)).toBe('15:00');
        expect(clock(61_001)).toBe('1:02');
        expect(clock(90 * MINUTE)).toBe('1:30:00');
    });

    it('takes nothing from a broken store', () => {
        expect(readTimer('{')).toBeNull();
        expect(readTimer('{"id":"p"}')).toBeNull();
        expect(readTimer(JSON.stringify(timer))).toEqual(timer);
    });
});
