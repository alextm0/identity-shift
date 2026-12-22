import { authClient } from '@/lib/auth/client';
import { NeonAuthUIProvider } from '@neondatabase/neon-js/auth/react/ui';
import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Inter, JetBrains_Mono } from "next/font/google";
import { SIDEBAR_BOOTSTRAP } from "@/components/layout/sidebar-bootstrap";
import { TimeZoneSync } from "@/components/layout/time-zone-sync";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { buildThemeBootstrapScript } from "@/lib/theme/storage";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

const bootstrap = `${buildThemeBootstrapScript()};${SIDEBAR_BOOTSTRAP}`;

// The security policy in src/proxy.ts puts a fresh nonce on every request, and a
// page built ahead of time can't carry it: the browser then blocks its scripts.
export const dynamic = 'force-dynamic';

export const viewport: Viewport = {
  themeColor: '#0F0F10',
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: {
    default: 'Identity Shifter',
    template: '%s | Identity Shifter',
  },
  description: 'Do less. Record it. Learn from it. Tiny experiments, kept or not kept.',
  keywords: ['habit tracking', 'progress tracker', 'accountability', 'goals', 'identity shift', 'productivity'],
  authors: [{ name: 'Identity Shifter' }],
  creator: 'Identity Shifter',
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'),
  openGraph: {
    type: 'website',
    locale: 'en_US',
    title: 'Identity Shifter - Track Promises, Not Streaks',
    description: 'Stop guessing. See what you actually do. Track daily evidence and shift your identity from planning to doing.',
    siteName: 'Identity Shifter',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Identity Shifter - Track Promises, Not Streaks',
    description: 'Stop guessing. See what you actually do.',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  appleWebApp: {
    capable: true,
    title: 'Identity',
    statusBarStyle: 'black-translucent',
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const nonce = (await headers()).get('x-nonce') ?? undefined;

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: bootstrap }} />
      </head>
      <body className={`${inter.variable} ${jetbrainsMono.variable}`}>
        <NeonAuthUIProvider
          authClient={authClient}
          redirectTo="/account/settings"
          emailOTP
        >
          <ThemeProvider>
            <TimeZoneSync />
            {children}
          </ThemeProvider>
        </NeonAuthUIProvider>
      </body>
    </html>
  );
}
