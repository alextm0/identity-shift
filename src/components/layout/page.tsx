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
    return <div className={cn('diri-settle mx-auto w-full flex flex-col gap-8', WIDTHS[width], className)}>{children}</div>;
}

interface PageHeaderProps {
    title: ReactNode;
    /** Only when it says something the title doesn't. */
    description?: ReactNode;
    /** Buttons for the whole page */
    children?: ReactNode;
}

export function PageHeader({ title, description, children }: PageHeaderProps) {
    return (
        <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
            <div className="min-w-0">
                <h1 className="diri-display text-pretty text-ink">{title}</h1>
                {description && <p className="diri-body mt-1 text-ink-secondary">{description}</p>}
            </div>
            {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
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
