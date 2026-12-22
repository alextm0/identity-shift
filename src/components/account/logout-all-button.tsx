"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { revokeOtherSessionsAction } from "@/app/account/actions";
import { authClient } from "@/lib/auth/client";
import { Button } from "@/components/ui/button";
import { DotLoader } from "@/components/motion/dot-loader";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "sonner";

export function LogoutAllButton() {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [asks, setAsks] = useState(false);

    const handleLogoutAll = () => {
        startTransition(async () => {
            try {
                // Signing out ends only this session, so the others go first
                const others = await revokeOtherSessionsAction();
                if (!others.success) {
                    toast.error(others.error);
                    return;
                }
                const { error } = await authClient.signOut({
                    fetchOptions: {
                        onSuccess: () => {
                            toast.success("Signed out from all devices");
                            router.push("/auth/sign-in");
                            router.refresh();
                        },
                    },
                });

                if (error) {
                    toast.error("Failed to sign out. Please try again.");
                    console.error("Logout error:", error);
                    return;
                }
            } catch (error) {
                toast.error("An unexpected error occurred");
                console.error("Logout error:", error);
            }
        });
    };

    return (
        <>
            <Button variant="ghost" onClick={() => setAsks(true)} disabled={isPending} aria-busy={isPending}>
                {isPending && <DotLoader label="Working" />}
                Sign out everywhere
            </Button>
            <ConfirmDialog
                open={asks}
                onOpenChange={setAsks}
                title="Sign out everywhere?"
                description="This will sign you out on all devices."
                confirmText="Sign out everywhere"
                onConfirm={handleLogoutAll}
            />
        </>
    );
}
