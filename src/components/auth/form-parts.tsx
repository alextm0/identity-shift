import type { ComponentProps, ReactNode } from 'react';
import Link from 'next/link';
import { DotLoader } from '@/components/motion/dot-loader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface FieldProps extends ComponentProps<typeof Input> {
    id: string;
    label: string;
}

export function Field({ id, label, ...props }: FieldProps) {
    return (
        <div className="flex flex-col gap-1.5">
            <Label htmlFor={id}>{label}</Label>
            <Input id={id} className="h-11" {...props} />
        </div>
    );
}

export function FormError({ message }: { message: string | null }) {
    if (!message) return null;
    return <p role="alert" className="diri-body text-status-danger-ink">{message}</p>;
}

export function SubmitButton({ pending, disabled, children }: { pending: boolean; disabled?: boolean; children: string }) {
    return (
        <Button type="submit" size="lg" className="w-full" disabled={pending || disabled}>
            {pending && <DotLoader />}
            {children}
        </Button>
    );
}

/** A quiet link under the form. `lead` is the part that is not coloured. */
export function FormLink({ href, lead, children }: { href: string; lead?: string; children: ReactNode }) {
    return (
        <Link href={href} className="group diri-body diri-focus flex min-h-11 w-fit items-center gap-1 rounded-lg text-ink-secondary md:min-h-8">
            {lead}
            <span className="text-link underline-offset-4 group-hover:underline">{children}</span>
        </Link>
    );
}
