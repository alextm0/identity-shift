import { cn } from '@/lib/utils';

const PHASES = [0, 0.7, 1.4, 4.9, 2.8, 2.1, 4.2, 3.5, 2.8];
const CYCLE = 1.1;

/** Every dot runs the same wave, each a little later. */
const delay = (phase: number) => `${((phase * 0.85) / (2 * Math.PI) * CYCLE - CYCLE).toFixed(3)}s`;

type DotLoaderProps = { size?: number; className?: string; label?: string };

/** CSS only: Next.js loads the scripts of loading screens without the nonce, and the browser then blocks them. */
export function DotLoader({ size = 16, className, label = 'Loading' }: DotLoaderProps) {
    const dot = size / 4;

    return (
        <span role="status" className={cn('inline-flex', className)}>
            <span
                aria-hidden="true"
                style={{ display: 'grid', gridTemplateColumns: `repeat(3, ${dot}px)`, gap: size / 8 }}
            >
                {PHASES.map((phase, i) => (
                    <span
                        key={i}
                        data-dot
                        className="diri-dot rounded-[30%] bg-current"
                        style={{ width: dot, height: dot, animationDelay: delay(phase) }}
                    />
                ))}
            </span>
            <span className="sr-only">{label}</span>
        </span>
    );
}
