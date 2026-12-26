import type { ReactNode } from 'react';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { BackLink } from '@/components/ui/back-link';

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
            {back ? <BackLink href={back.href} label={back.label} /> : (
                <Link href="/" className="diri-focus inline-flex min-h-11 items-center rounded-lg font-medium text-ink">Identity Shifter</Link>
            )}
            {children && <div className="flex items-center gap-1">{children}</div>}
        </header>
    );
}
