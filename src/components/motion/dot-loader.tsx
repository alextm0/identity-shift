'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';

const PHASES = [0, 0.7, 1.4, 4.9, 2.8, 2.1, 4.2, 3.5, 2.8];
const CYCLE = 1.1;
const SAMPLES = 16;

const wave = (phase: number) =>
    Array.from({ length: SAMPLES + 1 }, (_, i) => {
        const t = (i / SAMPLES) * 2 * Math.PI;
        return 0.18 + 0.82 * (0.5 + 0.5 * Math.sin(t - phase * 0.85)) ** 2;
    });

type DotLoaderProps = { size?: number; className?: string; label?: string };

export function DotLoader({ size = 16, className, label = 'Loading' }: DotLoaderProps) {
    const still = useReducedMotion();
    const dot = size / 4;

    return (
        <span role="status" className={cn('inline-flex', className)}>
            <span
                aria-hidden="true"
                style={{ display: 'grid', gridTemplateColumns: `repeat(3, ${dot}px)`, gap: size / 8 }}
            >
                {PHASES.map((phase, i) => (
                    <motion.span
                        key={i}
                        data-dot
                        style={{ width: dot, height: dot, borderRadius: '30%', backgroundColor: 'currentColor' }}
                        initial={{ opacity: wave(phase)[0] }}
                        animate={{ opacity: still ? 0.6 : wave(phase) }}
                        transition={still ? { duration: 0 } : { duration: CYCLE, ease: 'linear', repeat: Infinity }}
                    />
                ))}
            </span>
            <span className="sr-only">{label}</span>
        </span>
    );
}
