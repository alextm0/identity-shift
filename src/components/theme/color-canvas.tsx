'use client';

import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion';
import { SPRING_FAST } from '@/lib/motion/springs';
import { THEME_CANVAS_CMAX, THEME_CANVAS_L, applyHarmony } from '@/lib/theme/harmony';
import { oklchToRgb } from '@/lib/theme/oklch';
import type { ThemePoint, ThemeSeed } from '@/lib/theme/types';
import { cn } from '@/lib/utils';
import { moveDot, nudgeDot, pointColor } from './seed-edits';
import { endThemeDrag, startThemeDrag } from './theme-drag';

const DOT_NAMES = ['Main color', 'Frame color', 'Chart color'];

/** Drawn small and scaled up by the browser: colours this smooth need no more. */
const COLUMNS = 96;
const ROWS = 48;

function paintColors(canvas: HTMLCanvasElement) {
    const context = canvas.getContext('2d');
    if (!context) return;
    const image = context.createImageData(COLUMNS, ROWS);
    for (let row = 0; row < ROWS; row++) {
        const chroma = (1 - row / (ROWS - 1)) * THEME_CANVAS_CMAX;
        for (let column = 0; column < COLUMNS; column++) {
            const rgb = oklchToRgb(THEME_CANVAS_L, chroma, (column / (COLUMNS - 1)) * 360);
            image.data.set([...rgb, 255], (row * COLUMNS + column) * 4);
        }
    }
    context.putImageData(image, 0, 0);
}

interface DotProps {
    index: number;
    point: ThemePoint;
    active: boolean;
    /** Under the pointer right now. */
    held: boolean;
    onFocus: () => void;
    onNudge: (dx: number, dy: number) => void;
}

function Dot({ index, point: [x, y], active, held, onFocus, onNudge }: DotProps) {
    const reduced = useReducedMotion();
    const shownX = useMotionValue(x);
    const shownY = useMotionValue(y);
    const left = useTransform(shownX, (value) => `${value * 100}%`);
    const top = useTransform(shownY, (value) => `${value * 100}%`);

    useEffect(() => {
        // Red lies on both edges. A dot that passes it appears on the other side instead of crossing every colour.
        const jumps = held || reduced || Math.abs(x - shownX.get()) > 0.5;
        if (jumps) {
            shownX.jump(x);
            shownY.jump(y);
        } else {
            animate(shownX, x, SPRING_FAST);
            animate(shownY, y, SPRING_FAST);
        }
    }, [x, y, held, reduced, shownX, shownY]);

    const onKeyDown = (event: KeyboardEvent) => {
        const step = event.shiftKey ? 0.05 : 0.01;
        if (event.key === 'ArrowRight') onNudge(step, 0);
        else if (event.key === 'ArrowLeft') onNudge(-step, 0);
        else if (event.key === 'ArrowUp') onNudge(0, -step * 2);
        else if (event.key === 'ArrowDown') onNudge(0, step * 2);
        else return;
        event.preventDefault();
    };

    const hue = Math.round(x * 360);
    return (
        <motion.div
            role="slider"
            tabIndex={0}
            data-dot={index}
            aria-label={DOT_NAMES[index]}
            aria-valuemin={0}
            aria-valuemax={360}
            aria-valuenow={hue}
            aria-valuetext={`Hue ${hue}°, ${Math.round((1 - y) * 100)}% vivid`}
            onFocus={onFocus}
            onKeyDown={onKeyDown}
            className={cn(
                'diri-shadow-2 absolute -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full border-[3px] border-surface-5 before:absolute before:-inset-2.5 before:rounded-full active:cursor-grabbing',
                index === 0 ? 'size-7' : 'size-5.5',
                active && 'z-10'
            )}
            style={{ left, top, background: pointColor([x, y]) }}
        />
    );
}

interface ColorCanvasProps {
    seed: ThemeSeed;
    active: number;
    onActive: (index: number) => void;
    held: number | null;
    onHeld: (index: number | null) => void;
    onChange: (seed: ThemeSeed) => void;
}

/** Every hue from left to right, vivid at the top and grey at the bottom, with a dot for each color of the theme. */
export function ColorCanvas({ seed, active, onActive, held, onHeld, onChange }: ColorCanvasProps) {
    const areaRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    /** From the pointer to the middle of the dot, so a dot does not jump when it is picked up. */
    const grip = useRef({ x: 0, y: 0 });

    useEffect(() => {
        if (canvasRef.current) paintColors(canvasRef.current);
    }, []);

    const pointAt = (event: PointerEvent): ThemePoint => {
        const box = event.currentTarget.getBoundingClientRect();
        return [(event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height];
    };

    const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
        if (event.button !== 0 || held !== null) return;
        const dot = (event.target as Element).closest<HTMLElement>('[data-dot]');
        const index = dot ? Number(dot.dataset.dot) : active;
        const [x, y] = pointAt(event);
        const [dotX, dotY] = seed.pts[index];
        grip.current = dot ? { x: dotX - x, y: dotY - y } : { x: 0, y: 0 };
        event.currentTarget.setPointerCapture?.(event.pointerId);
        startThemeDrag();
        onHeld(index);
        onActive(index);
        areaRef.current?.querySelector<HTMLElement>(`[data-dot="${index}"]`)?.focus({ preventScroll: true });
        if (!dot) onChange(moveDot(seed, index, [x, y]));
    };

    const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
        if (held === null) return;
        const [x, y] = pointAt(event);
        onChange(moveDot(seed, held, [x + grip.current.x, y + grip.current.y]));
    };

    const release = () => {
        if (held === null) return;
        endThemeDrag();
        onHeld(null);
        onChange(applyHarmony(seed));
    };

    return (
        <div
            ref={areaRef}
            className="relative h-46 shrink-0 touch-none select-none max-md:h-[clamp(7rem,21svh,11.5rem)]"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={release}
            onPointerCancel={release}
            onLostPointerCapture={release}
            // Keeps the focus on the dot when the press lands beside it.
            onMouseDown={(event) => event.preventDefault()}
        >
            <canvas ref={canvasRef} width={COLUMNS} height={ROWS} aria-hidden className="size-full rounded-xl" />
            {seed.pts.slice(0, seed.count).map((point, index) => (
                <Dot
                    key={index}
                    index={index}
                    point={point}
                    active={index === active}
                    held={index === held}
                    onFocus={() => onActive(index)}
                    onNudge={(dx, dy) => onChange(nudgeDot(seed, index, dx, dy))}
                />
            ))}
        </div>
    );
}
