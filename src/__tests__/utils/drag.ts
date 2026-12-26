import { fireEvent } from '@testing-library/react';

/** A finger or a mouse that presses, goes through the points and lets go. */
export function drag(element: Element, points: [x: number, y: number][], { release = true } = {}) {
    const at = ([clientX, clientY]: [number, number]) => ({ clientX, clientY, pointerId: 1, pointerType: 'touch', button: 0, buttons: 1, isPrimary: true });
    fireEvent.pointerDown(element, at(points[0]));
    for (const point of points.slice(1)) fireEvent.pointerMove(element, at(point));
    if (release) fireEvent.pointerUp(element, at(points.at(-1)!));
}

/** jsdom lays nothing out, so a test says where things are: in a row, `width` apart. */
export function inARow(elements: Element[], width = 50, height = 50) {
    elements.forEach((element, i) => {
        element.getBoundingClientRect = () => ({
            left: i * width, right: (i + 1) * width, top: 0, bottom: height, width, height, x: i * width, y: 0, toJSON: () => ({}),
        });
    });
}
