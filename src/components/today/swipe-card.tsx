'use client';

import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';
import { useSwipeSideways } from '@/components/motion/use-swipe-sideways';
import { cn } from '@/lib/utils';

export type SwipeAction = { label: string; icon: LucideIcon; run: () => void; className: string };

interface SwipeCardProps {
    /** Pulling the card to the right shows this on its left, and the other way round. */
    right?: SwipeAction;
    left?: SwipeAction;
    className?: string;
    children: ReactNode;
}

/** A card a finger can push aside to do something. The buttons on it do the same, for everyone else. */
export function SwipeCard({ right, left, className, children }: SwipeCardProps) {
    const { x, side, armed, handlers } = useSwipeSideways({ right: right?.run, left: left?.run });
    const action = side === 'right' ? right : side === 'left' ? left : undefined;
    const Icon = action?.icon;

    return (
        <div className="relative">
            {action && Icon && (
                <div
                    aria-hidden="true"
                    className={cn(
                        'absolute inset-0 flex items-center rounded-2xl px-6',
                        side === 'right' ? 'justify-start' : 'justify-end',
                        action.className
                    )}
                >
                    <span className={cn('flex flex-col items-center gap-1 transition-[scale,opacity] duration-140 ease-diri', armed ? 'scale-115' : 'opacity-60')}>
                        <Icon className="size-6" strokeWidth={2.25} />
                        <span className="diri-micro">{action.label}</span>
                    </span>
                </div>
            )}
            <motion.div style={{ x }} {...handlers} className={cn('relative touch-pan-y touch-pinch-zoom', className)}>
                {children}
            </motion.div>
        </div>
    );
}
