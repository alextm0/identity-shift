import { act, fireEvent } from '@testing-library/react';
import { vi } from 'vitest';

/** Pretends the screen is a phone's, or not. */
export function screenIs(phone: boolean) {
    vi.stubGlobal('matchMedia', (query: string) => ({
        matches: query.includes('max-width') ? phone : false,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
    }));
}

let clock = 0;

/** A finger that goes through the points, `ms` apart, and lifts. */
export function swipe(element: Element, points: [x: number, y: number][], ms = 100) {
    const now = vi.spyOn(performance, 'now').mockImplementation(() => clock);
    const finger = ([clientX, clientY]: [number, number]) => ({ clientX, clientY, identifier: 1, target: element });
    act(() => {
        fireEvent.touchStart(element, { touches: [finger(points[0])], changedTouches: [finger(points[0])] });
        for (const point of points.slice(1)) {
            clock += ms;
            fireEvent.touchMove(element, { touches: [finger(point)], changedTouches: [finger(point)] });
        }
        fireEvent.touchEnd(element, { touches: [], changedTouches: [finger(points.at(-1)!)] });
    });
    clock += 1000;
    now.mockRestore();
}
