import type { ReactNode } from 'react';
import type { ResolvedTheme } from '@/lib/theme/types';

/** The frame, the sheet and the accent of a theme, small enough for a list row. */
export function ThemeDot({ theme }: { theme: ResolvedTheme }) {
    const [frame, sheet] = theme.surfaces;
    return (
        <span
            aria-hidden="true"
            className="flex size-5 shrink-0 items-center justify-center rounded-full border border-border-strong"
            style={{ background: `linear-gradient(90deg, ${frame} 50%, ${sheet} 50%)` }}
        >
            <span className="size-2 rounded-full" style={{ background: theme.primaryBg }} />
        </span>
    );
}

/** The same three colours as a small picture of the app. `children` sits on the accent. */
export function ThemePicture({ theme, children }: { theme: ResolvedTheme; children?: ReactNode }) {
    const [frame, sheet] = theme.surfaces;
    return (
        <span
            aria-hidden="true"
            className="flex h-14 w-full overflow-hidden rounded-lg border border-border-strong pt-1.5 pl-[28%]"
            style={{ background: frame }}
        >
            <span
                className="flex flex-1 items-center justify-center rounded-tl-md border-t border-l"
                style={{ background: sheet, borderColor: theme.border }}
            >
                <span
                    className="flex size-5 items-center justify-center rounded-full"
                    style={{ background: theme.primaryBg, color: theme.primaryFg }}
                >
                    {children}
                </span>
            </span>
        </span>
    );
}
