import type { ReactNode } from 'react';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { ModeToggle } from '@/components/theme/mode-toggle';

/** Only decides which links to show. The pages behind them check the session. */
export async function hasSession() {
    const jar = await cookies();
    return jar.has('__Secure-neon-auth.session_token')
        || (process.env.NODE_ENV !== 'production' && jar.has('neon-auth.session_token'));
}

interface PublicHeaderProps {
    /** A way back, in the place of the brand */
    back?: { href: string; label: string };
    /** Links on the right */
    children?: ReactNode;
}

/** The top row of the screens without a sidebar. */
export function PublicHeader({ back, children }: PublicHeaderProps) {
    return (
        <header className="flex min-h-11 items-center justify-between gap-4">
            <Link
                href={back?.href ?? '/'}
                className="diri-focus -mx-2 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 font-medium text-ink"
            >
                {back && <ArrowLeft className="size-4 text-ink-muted" strokeWidth={1.75} aria-hidden />}
                {back?.label ?? 'Identity Shifter'}
            </Link>
            <div className="-mr-2 flex items-center gap-1">
                {children}
                <ModeToggle />
            </div>
        </header>
    );
}
