import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AuthForm } from '@/components/auth/auth-forms';
import { ForgotPasswordForm, ResetPasswordForm } from '@/components/auth/reset-forms';
import { PublicHeader } from '@/components/landing/public-header';
import { FocusShell } from '@/components/layout/dashboard-shell';
import { PageHeader } from '@/components/layout/page';
import { isInviteCodeRequired } from '@/lib/auth/signup-gate';

function getScreens(inviteRequired: boolean) {
    return {
        'sign-in': { title: 'Sign in', description: undefined, form: <AuthForm type="sign-in" /> },
        'sign-up': {
            title: 'Create account',
            description: 'Then start one tiny experiment.',
            form: <AuthForm type="sign-up" inviteRequired={inviteRequired} />,
        },
        'forgot-password': { title: 'Forgot password', description: undefined, form: <ForgotPasswordForm /> },
        'reset-password': { title: 'Set a new password', description: undefined, form: <ResetPasswordForm /> },
    };
}

interface AuthPageProps {
    params: Promise<{ path: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
    return ['sign-in', 'sign-up', 'forgot-password', 'reset-password'].map((path) => ({ path }));
}

export async function generateMetadata({ params }: AuthPageProps): Promise<Metadata> {
    const { path } = await params;
    const screens = getScreens(false);
    return { title: screens[path as keyof typeof screens]?.title };
}

export default async function AuthPage({ params }: AuthPageProps) {
    const { path } = await params;
    const screens = getScreens(isInviteCodeRequired());
    const screen = screens[path as keyof typeof screens];
    if (!screen) notFound();

    return (
        <FocusShell>
            <PublicHeader />
            <div className="mx-auto flex w-full max-w-sm flex-1 flex-col space-y-6 pt-8 md:justify-center md:pt-0 md:pb-20">
                <PageHeader title={screen.title} description={screen.description} />
                {screen.form}
            </div>
        </FocusShell>
    );
}
