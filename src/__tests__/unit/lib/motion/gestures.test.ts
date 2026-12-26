import { describe, expect, it } from 'vitest';
import { amountStep, indexAt, rubberBand, shouldDismiss, velocityOf } from '@/lib/motion/gestures';

describe('letting go of a sheet', () => {
    it('closes after a long pull, or a quick flick', () => {
        expect(shouldDismiss(200, 0, 500)).toBe(true);
        expect(shouldDismiss(60, 0.9, 500)).toBe(true);
        // A tall sheet does not ask for a longer pull than a thumb can make
        expect(shouldDismiss(190, 0, 700)).toBe(true);
    });

    it('stays after a short pull, a twitch, or a flick back up', () => {
        expect(shouldDismiss(100, 0, 500)).toBe(false);
        expect(shouldDismiss(8, 2, 500)).toBe(false);
        expect(shouldDismiss(300, -0.5, 500)).toBe(false);
        expect(shouldDismiss(-40, 1, 500)).toBe(false);
    });
});

describe('pulling where nothing goes', () => {
    it('gives less the further it is pulled, and never more than the room there is', () => {
        expect(rubberBand(0)).toBe(0);
        expect(rubberBand(40)).toBeGreaterThan(0);
        expect(rubberBand(40)).toBeLessThan(40);
        expect(rubberBand(4000, 80)).toBeLessThan(80);
        expect(rubberBand(-40)).toBe(-rubberBand(40));
    });
});

describe('the speed of a drag', () => {
    it('looks only at its last moments', () => {
        expect(velocityOf([{ at: 0, value: 0 }, { at: 500, value: 0 }, { at: 550, value: 50 }])).toBeCloseTo(1);
    });

    it('is nothing for a single point, or a finger that rested', () => {
        expect(velocityOf([{ at: 0, value: 0 }])).toBe(0);
        expect(velocityOf([{ at: 0, value: 0 }, { at: 50, value: 100 }, { at: 600, value: 100 }])).toBe(0);
    });
});

describe('what is under a finger', () => {
    const rects = [0, 1, 2, 3, 4, 5].map((i) => ({ left: (i % 3) * 50, top: Math.floor(i / 3) * 50, width: 50, height: 50 }));

    it('is the nearest one, across rows too', () => {
        expect(indexAt(60, 10, rects)).toBe(1);
        expect(indexAt(60, 90, rects)).toBe(4);
        expect(indexAt(-30, 10, rects)).toBe(0);
        expect(indexAt(999, 90, rects)).toBe(5);
    });
});

describe('the steps of a dragged amount', () => {
    it('counts small targets one by one and big ones in round handfuls', () => {
        expect(amountStep(10)).toBe(1);
        expect(amountStep(60)).toBe(1);
        expect(amountStep(120)).toBe(5);
        expect(amountStep(10000)).toBe(200);
    });
});
