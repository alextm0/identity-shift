import { describe, expect, it } from 'vitest';
import { isEvening } from '@/use-cases/evening';

/** The person's time is already moved back by the hour at which their day starts. */
const personAt = (realHour: number, startsAt: number) => new Date(2026, 11, 23, realHour - startsAt, 0);

describe('the end of the day', () => {
    it('begins at the chosen hour', () => {
        expect(isEvening(personAt(18, 0), 0, 19)).toBe(false);
        expect(isEvening(personAt(19, 0), 0, 19)).toBe(true);
        expect(isEvening(personAt(23, 0), 0, 19)).toBe(true);
    });

    it('lasts past midnight until the next day starts', () => {
        expect(isEvening(personAt(1, 3), 3, 19)).toBe(true);
        expect(isEvening(personAt(3, 3), 3, 19)).toBe(false);
        expect(isEvening(personAt(10, 3), 3, 19)).toBe(false);
        expect(isEvening(personAt(19, 3), 3, 19)).toBe(true);
    });
});
