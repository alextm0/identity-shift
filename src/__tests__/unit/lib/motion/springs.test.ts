import { describe, expect, it } from 'vitest';
import {
    EASE_DIRI, SPRING_EPS, SPRING_FAST, SPRING_HOVER, SPRING_MODAL_CLOSE, SPRING_MODAL_OPEN,
    SPRING_SHEET, easeK, springInit, springParams, springSolve, springStep,
} from '@/lib/motion/springs';

function run(dts: number[], duration: number, bounce: number) {
    const s = springInit(0);
    s.target = 1;
    for (const dt of dts) springStep(s, dt, duration, bounce);
    return s;
}

const even = (hz: number, total: number) => Array<number>(Math.round(total * hz)).fill(1 / hz);

/** Semi-implicit Euler at a tiny step, to check the closed form against the equation. */
function integrate(d: number, v: number, omega: number, zeta: number, t: number) {
    const h = 1e-6;
    for (let i = 0; i < Math.round(t / h); i++) {
        v += h * (-omega * omega * d - 2 * zeta * omega * v);
        d += h * v;
    }
    return { d, v };
}

describe('springParams', () => {
    it('is critically damped with no bounce', () => {
        expect(springParams(0.16, 0)).toEqual({ omega: 50, zeta: 1 });
    });

    it('oscillates with positive bounce, with a damping floor', () => {
        expect(springParams(0.5, 0.2)).toEqual({ omega: (2 * Math.PI) / 0.5, zeta: 0.8 });
        expect(springParams(0.5, 0.9).zeta).toBe(0.35);
    });

    it('is overdamped with negative bounce, with a damping ceiling', () => {
        expect(springParams(0.5, -0.5)).toEqual({ omega: 16, zeta: 1.5 });
        expect(springParams(0.5, -9).zeta).toBe(4);
    });

    it('has a minimum duration', () => {
        expect(springParams(0, 0).omega).toBe(160);
    });
});

describe('springSolve', () => {
    it.each([0.35, 0.8, 0.999999, 1, 1.000001, 1.5, 4])('matches the equation of motion at zeta %s', (zeta) => {
        const got = springSolve(-1, 3, 20, zeta, 0.15);
        const want = integrate(-1, 3, 20, zeta, 0.15);
        expect(got.d).toBeCloseTo(want.d, 3);
        expect(got.v).toBeCloseTo(want.v, 2);
    });

    it('stays finite on very long steps', () => {
        for (const zeta of [0.35, 1, 4]) {
            const { d, v } = springSolve(-1, 0, 160, zeta, 3600);
            expect(Math.abs(d)).toBe(0);
            expect(Math.abs(v)).toBe(0);
        }
    });
});

describe('springStep', () => {
    it.each([0, 0.3, -0.5])('does not depend on the frame rate (bounce %s)', (bounce) => {
        const total = 0.2;
        const reference = run([total], 0.5, bounce);
        const ragged = [0.001, 0.044, 0.007, 0.03, 0.002, 0.066, 0.05];
        for (const dts of [even(30, total), even(60, total), even(120, total), even(240, total), [total], ragged]) {
            const s = run(dts, 0.5, bounce);
            expect(Math.abs(s.value - reference.value)).toBeLessThan(2e-5);
            expect(Math.abs(s.vel - reference.vel)).toBeLessThan(1e-3);
        }
    });

    it('keeps velocity when the target reverses mid-flight', () => {
        const s = run(even(120, 0.05), 0.28, 0);
        const before = s.vel;
        s.target = 0;
        springStep(s, 1e-5, 0.28, 0);
        expect(Math.abs(s.vel - before)).toBeLessThan(Math.abs(before) * 0.01);
    });

    it('never leaves [0, 1] when critically damped, however often the target flips', () => {
        let seed = 1;
        const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
        const s = springInit(0);
        let min = 0;
        let max = 0;
        for (let i = 0; i < 20000; i++) {
            s.target = random() < 0.5 ? 0 : 1;
            springStep(s, random() * 0.05, 0.16, 0);
            min = Math.min(min, s.value);
            max = Math.max(max, s.value);
        }
        expect(min).toBeGreaterThanOrEqual(0);
        expect(max).toBeLessThanOrEqual(1);
    });

    it('settles exactly on the target and reports it is at rest', () => {
        const s = springInit(0);
        s.target = 1;
        expect(springStep(s, 1 / 60, 0.16, 0)).toBe(true);
        let steps = 0;
        while (springStep(s, 1 / 60, 0.16, 0) && steps < 600) steps++;
        expect(steps).toBeLessThan(600);
        expect(s).toEqual({ value: 1, target: 1, vel: 0 });
    });

    it('rests at once when already on the target', () => {
        const s = springInit(3);
        expect(springStep(s, 1 / 60)).toBe(false);
        expect(s).toEqual({ value: 3, target: 3, vel: 0 });
    });

    it('takes a larger eps for pixel values', () => {
        const s = { value: 99.7, target: 100, vel: 0 };
        expect(springStep(s, 0, 0.16, 0, 0.5)).toBe(false);
        expect(s.value).toBe(100);
        expect(SPRING_EPS).toBe(0.0004);
    });
});

describe('easing and transitions', () => {
    it('easeK is frame rate independent', () => {
        const twoHalves = 1 - (1 - easeK(0.01, 0.1)) ** 2;
        expect(twoHalves).toBeCloseTo(easeK(0.02, 0.1), 12);
        expect(easeK(0.01, 0)).toBe(1);
    });

    it('exports the transitions of the design system', () => {
        const cases = [
            [SPRING_HOVER, 0.14, 0], [SPRING_FAST, 0.16, 0], [SPRING_SHEET, 0.28, 0],
            [SPRING_MODAL_OPEN, 0.32, 0.08], [SPRING_MODAL_CLOSE, 0.18, 0],
        ] as const;
        for (const [transition, visualDuration, bounce] of cases) {
            expect(transition).toEqual({ type: 'spring', visualDuration, bounce });
        }
        expect(EASE_DIRI).toEqual([0.16, 1, 0.3, 1]);
    });
});
