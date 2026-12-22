/** Omega times duration for a spring without bounce. */
export const SPRING_SETTLE = 8.0;
export const SPRING_EPS = 0.0004;
export const SPRING_EPS_PX = 0.5;

const MIN_DURATION = 0.05;

export type SpringState = { value: number; target: number; vel: number };

export function springInit(value: number): SpringState {
    return { value, target: value, vel: 0 };
}

export function springParams(duration: number, bounce: number): { omega: number; zeta: number } {
    const seconds = Math.max(duration, MIN_DURATION);
    if (bounce > 0) return { omega: (2 * Math.PI) / seconds, zeta: Math.max(1 - bounce, 0.35) };
    return { omega: SPRING_SETTLE / seconds, zeta: Math.min(1 - bounce, 4) };
}

/** Solves x'' = -omega² x - 2 zeta omega x' from displacement d0 and velocity v0. */
export function springSolve(d0: number, v0: number, omega: number, zeta: number, t: number): { d: number; v: number } {
    const decay = zeta * omega;
    // Squared damped frequency: positive oscillates, negative is overdamped.
    const q = omega * omega * (1 - zeta * zeta);
    const z = q * t * t;
    // c and s are e^(-decay t) times cos(wt) and sin(wt)/w, or their hyperbolic forms.
    let c: number;
    let s: number;
    if (Math.abs(z) < 1e-3) {
        const e = Math.exp(-decay * t);
        c = e * (1 - z / 2 + (z * z) / 24);
        s = e * t * (1 - z / 6 + (z * z) / 120);
    } else if (q > 0) {
        const w = Math.sqrt(q);
        const e = Math.exp(-decay * t);
        c = e * Math.cos(w * t);
        s = (e * Math.sin(w * t)) / w;
    } else {
        // Two decaying exponentials, so cosh and sinh never overflow.
        const w = Math.sqrt(-q);
        const slow = Math.exp((w - decay) * t);
        const fast = Math.exp((-w - decay) * t);
        c = (slow + fast) / 2;
        s = (slow - fast) / (2 * w);
    }
    const u = v0 + decay * d0;
    return {
        d: d0 * c + u * s,
        v: v0 * c - (decay * v0 + omega * omega * d0) * s,
    };
}

/** Advances the spring in place by dt seconds. Returns true while it is still moving. */
export function springStep(s: SpringState, dt: number, duration = 0.16, bounce = 0, eps = SPRING_EPS): boolean {
    const { omega, zeta } = springParams(duration, bounce);
    const { d, v } = springSolve(s.value - s.target, s.vel, omega, zeta, Math.max(dt, 0));
    if (Math.abs(d) < eps && Math.abs(v) < eps * omega) {
        s.value = s.target;
        s.vel = 0;
        return false;
    }
    s.value = s.target + d;
    s.vel = v;
    return true;
}

/** Share of the remaining distance to cover in dt for an exponential ease with time constant tau. */
export function easeK(dt: number, tau: number): number {
    return tau > 0 ? 1 - Math.exp(-dt / tau) : 1;
}

export const SPRING_HOVER = { type: 'spring', visualDuration: 0.14, bounce: 0 } as const;
export const SPRING_FAST = { type: 'spring', visualDuration: 0.16, bounce: 0 } as const;
export const SPRING_SHEET = { type: 'spring', visualDuration: 0.28, bounce: 0 } as const;
export const SPRING_MODAL_OPEN = { type: 'spring', visualDuration: 0.32, bounce: 0.08 } as const;
export const SPRING_MODAL_CLOSE = { type: 'spring', visualDuration: 0.18, bounce: 0 } as const;
export const EASE_DIRI = [0.16, 1, 0.3, 1] as const;
