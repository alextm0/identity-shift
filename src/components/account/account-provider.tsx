'use client';

import { NeonAuthUIProvider } from '@neondatabase/neon-js/auth/react/ui';
import { authClient } from '@/lib/auth/client';

/**
 * Neon Auth's own account screens need this around them. It weighs more than the rest of the app's
 * JavaScript together, so it is here and not around every page.
 */
export function AccountProvider({ children }: { children: React.ReactNode }) {
  return (
    <NeonAuthUIProvider authClient={authClient} redirectTo="/account/settings" emailOTP>
      {children}
    </NeonAuthUIProvider>
  );
}
