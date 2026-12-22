import type { ReactNode } from 'react';
import { startThemeDrag } from './theme-drag';

const LENGTH = 200;
const MIDDLE = 12;

const wave = Array.from({ length: LENGTH + 1 }, (_, x) => {
    const height = 1 + (x / LENGTH) * 7;
    return `${x === 0 ? 'M' : 'L'}${x} ${(MIDDLE + height * Math.sin((x / LENGTH) * Math.PI * 18)).toFixed(2)}`;
}).join('');

/** Scattered, but the same on every visit, and denser to the right. */
function scatter(count: number) {
    let state = 7;
    const next = () => {
        state = (state * 16807) % 2147483647;
        return state / 2147483647;
    };
    return Array.from({ length: count }, () => ({ x: Math.sqrt(next()) * LENGTH, y: MIDDLE + (next() - 0.5) * 13 }));
}

const TRACKS = {
    wave: <path d={wave} fill="none" stroke="currentColor" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />,
    grain: scatter(170).map(({ x, y }, i) => <rect key={i} x={x} y={y} width={1.4} height={1.4} fill="currentColor" />),
};

function Drawing({ children }: { children: ReactNode }) {
    return (
        <svg viewBox={`0 0 ${LENGTH} 24`} preserveAspectRatio="none" className="h-6 w-full">
            {children}
        </svg>
    );
}

const drawings = {
    wave: <Drawing>{TRACKS.wave}</Drawing>,
    grain: <Drawing>{TRACKS.grain}</Drawing>,
    fade: <span className="h-2 w-full rounded-full bg-linear-to-r from-current to-current/10" />,
};

interface ThemeSliderProps {
    label: string;
    /** What the track shows more of towards the right. */
    track: keyof typeof drawings;
    value: number;
    onChange: (value: number) => void;
}

/** A native range input, invisible, over a drawing of what it changes. */
export function ThemeSlider({ label, track, value, onChange }: ThemeSliderProps) {
    const percent = Math.round(value * 100);
    const at = `calc(${value} * (100% - 1.25rem))`;
    return (
        <label className="flex h-8 items-center gap-3 pointer-coarse:h-11">
            <span className="diri-caption w-22 shrink-0 text-ink-secondary">{label}</span>
            <span className="relative flex h-full flex-1 items-center">
                <span aria-hidden="true" className="flex w-full items-center text-border-strong">{drawings[track]}</span>
                <span
                    aria-hidden="true"
                    className="absolute inset-0 flex items-center text-ink-muted"
                    style={{ clipPath: `inset(0 calc(100% - 0.625rem - ${at}) 0 0)` }}
                >
                    {drawings[track]}
                </span>
                <input
                    type="range"
                    min={0}
                    max={100}
                    value={percent}
                    aria-valuetext={`${percent}%`}
                    onChange={(event) => onChange(Number(event.target.value) / 100)}
                    onPointerDown={startThemeDrag}
                    className="peer absolute inset-0 size-full cursor-pointer appearance-none opacity-0 [&::-moz-range-thumb]:size-5 [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none"
                />
                <span
                    aria-hidden="true"
                    className="pointer-events-none absolute size-5 rounded-full border-[3px] border-surface-5 bg-ink peer-focus-visible:outline-2 peer-focus-visible:outline-focus"
                    style={{ left: at }}
                />
            </span>
        </label>
    );
}
