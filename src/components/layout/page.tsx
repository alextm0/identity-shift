import type { ReactNode } from 'react';
import { DotLoader } from '@/components/motion/dot-loader';
import { cn } from '@/lib/utils';

const WIDTHS = {
    /** Forms, reading, Today */
    narrow: 'max-w-2xl',
    default: 'max-w-4xl',
    /** Charts and tables */
    wide: 'max-w-6xl',
};

interface PageProps {
    width?: keyof typeof WIDTHS;
    className?: string;
    children: ReactNode;
}

/** The column every screen sits in. The shell adds the outer padding. */
export function Page({ width = 'narrow', className, children }: PageProps) {
    return <div className={cn('diri-settle mx-auto w-full space-y-8', WIDTHS[width], className)}>{children}</div>;
}

interface PageHeaderProps {
    title: ReactNode;
    /** Only when it says something the title doesn't. */
    description?: ReactNode;
    /** Buttons for the whole page */
    children?: ReactNode;
    /** One small button that stays in the corner, also on a phone. */
    corner?: ReactNode;
}

export function PageHeader({ title, description, children, corner }: PageHeaderProps) {
    return (
        <header className={cn('flex items-start justify-between', corner ? 'gap-x-1' : 'flex-wrap gap-x-6 gap-y-4')}>
            <div className="min-w-0">
                <h1 className="diri-display text-pretty text-ink">{title}</h1>
                {description && <p className="diri-body mt-1 text-ink-secondary">{description}</p>}
            </div>
            {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
            {corner && <div className="-mt-1.5 -mr-3 shrink-0">{corner}</div>}
        </header>
    );
}

/** Shown while a page loads. */
export function PageLoading() {
    return (
        <div className="flex min-h-[50svh] items-center justify-center text-ink-muted">
            <DotLoader size={24} />
        </div>
    );
}
