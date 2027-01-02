import type { Metadata } from "next";
import { hasSession, PublicHeader } from "@/components/landing/public-header";
import { FocusShell } from "@/components/layout/dashboard-shell";
import { Page, PageHeader } from "@/components/layout/page";

export const metadata: Metadata = { title: "Privacy", description: "What Identity Shifter keeps, who can reach it, and how to delete it." };

// Rendered per request so the page scripts carry the security nonce
export const dynamic = "force-dynamic";

/** Each line has to stay true. Change it together with what the app does. */
const PARTS = [
    {
        title: "What is kept",
        text: "Your name, your email and a scrambled form of your password. Everything you write or tap: promises, days, notes, plans and reviews. Anything you import from another app. Feedback messages and screenshots you choose to send. Each sign-in also notes the browser and network address.",
    },
    {
        title: "Who can reach it",
        text: "Other people using the app cannot see your record. Like most web apps, it is not end-to-end encrypted, so the person running the app can access the database for maintenance and support — please avoid storing sensitive secrets like passwords or banking details.",
    },
    {
        title: "Where it is",
        text: "Vercel runs the app and Neon keeps the database, both in Frankfurt. Neon also handles signing in and sends the password reset email.",
    },
    { title: "No tracking", text: "No ads, no analytics, and nothing is sold or passed on. The export for an AI leaves the app only when you copy it." },
    {
        title: "In your browser",
        text: "A cookie keeps you signed in and another holds your time zone. Your theme and a running timer are remembered on the device.",
    },
    {
        title: "Taking it with you, and deleting it",
        text: "Settings has a backup of everything as one file. Delete account, under Settings and then Account, removes your account and your record. Safety copies of the database are not edited, so one made earlier can hold it until that copy is removed.",
    },
];

export default async function PrivacyPage() {
    const signedIn = await hasSession();

    return (
        <FocusShell>
            <Page className="max-w-2xl space-y-8">
                <PublicHeader back={signedIn ? { href: "/account/settings", label: "Settings" } : { href: "/", label: "Home" }} />
                <PageHeader title="Privacy" />
                <div className="space-y-6">
                    {PARTS.map(({ title, text }) => (
                        <section key={title}>
                            <h2 className="diri-title text-ink">{title}</h2>
                            <p className="diri-body mt-1 text-pretty text-ink-secondary">{text}</p>
                        </section>
                    ))}
                </div>
            </Page>
        </FocusShell>
    );
}
