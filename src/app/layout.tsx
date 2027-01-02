import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Inter, JetBrains_Mono } from "next/font/google";
import { SIDEBAR_BOOTSTRAP } from "@/components/layout/sidebar-bootstrap";
import { TimeZoneSync } from "@/components/layout/time-zone-sync";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { buildThemeBootstrapScript } from "@/lib/theme/storage";
import { env } from "@/env";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  axes: ["opsz"], // large text takes Inter's display cut, as San Francisco does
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
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL ||
      (process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
        : 'http://localhost:3000'),
  ),
  openGraph: {
    type: 'website',
    locale: 'en_US',
    title: 'Identity Shifter',
    description: 'Do less. Record it. Learn from it. Tiny experiments, kept or not kept.',
    siteName: 'Identity Shifter',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Identity Shifter',
    description: 'Do less. Record it. Learn from it.',
  },
  robots: env.ALLOW_SEARCH_INDEXING
    ? {
        index: true,
        follow: true,
        googleBot: {
          index: true,
          follow: true,
          'max-video-preview': -1,
          'max-image-preview': 'large',
          'max-snippet': -1,
        },
      }
    : {
        index: false,
        follow: false,
        googleBot: {
          index: false,
          follow: false,
        },
      },
  appleWebApp: {
    capable: true,
    title: 'Identity',
    // White text on black: readable over every theme, light ones too.
    statusBarStyle: 'black',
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
        <ThemeProvider>
          <TimeZoneSync />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
