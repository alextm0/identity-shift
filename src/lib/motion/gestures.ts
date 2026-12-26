/** The arithmetic of dragging, apart from the components so it can be checked on its own. */

export type Sample = { at: number; value: number };
export type Box = { left: number; top: number; width: number; height: number };

/** Pixels per millisecond, upwards negative. A finger that rests has no speed. */
export function velocityOf(samples: readonly Sample[], window = 100): number {
    const last = samples.at(-1);
    if (!last) return 0;
    const first = samples.find((sample) => last.at - sample.at <= window && sample !== last);
    return first ? (last.value - first.value) / Math.max(last.at - first.at, 1) : 0;
}

/** Whether a sheet let go after a downward drag should close. */
export function shouldDismiss(distance: number, velocity: number, size: number): boolean {
    // Flicking back up is changing one's mind, however far it came
    if (distance <= 0 || velocity < -0.2) return false;
    return distance > Math.min(size * 0.35, 180) || (velocity > 0.5 && distance > 12);
}

/** How far something follows a pull to where it cannot go: less and less, up to `room`. */
export function rubberBand(distance: number, room = 80): number {
    return Math.sign(distance) * room * (1 - 1 / ((Math.abs(distance) * 0.55) / room + 1));
}

/** The box nearest to a point, so a finger that strays still counts. */
export function indexAt(x: number, y: number, boxes: readonly Box[]): number {
    let best = 0;
    let nearest = Infinity;
    boxes.forEach((box, i) => {
        const dx = x - (box.left + box.width / 2);
        const dy = y - (box.top + box.height / 2);
        const distance = dx * dx + dy * dy;
        if (distance < nearest) {
            nearest = distance;
            best = i;
        }
    });
    return best;
}

/** What one notch of a dragged amount is worth. */
export function amountStep(target: number): number {
    if (target <= 60) return 1;
    if (target <= 200) return 5;
    const raw = target / 50;
    const size = 10 ** Math.floor(Math.log10(raw));
    return ([1, 2, 5, 10].find((step) => step * size >= raw) ?? 10) * size;
}

/** A light tick where the phone can give one. Safari on iPhone cannot. */
export function tick() {
    if (typeof navigator !== 'undefined') navigator.vibrate?.(8);
}
