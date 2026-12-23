"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/client";
import { usePlanningStore } from "@/hooks/stores/use-planning-store";
import { useReviewStore } from "@/hooks/stores/use-review-store";
import { Button } from "@/components/ui/button";
import { DotLoader } from "@/components/motion/dot-loader";
import { toast } from "sonner";

export function LogoutButton() {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();

    const handleLogout = async () => {
        startTransition(async () => {
            try {
                // Use fetchOptions with redirect: "manual" to prevent automatic redirects
                // and handle the redirect ourselves after successful sign-out
                const { error } = await authClient.signOut({
                    fetchOptions: {
                        onSuccess: () => {
                            // The next person in this tab must not find this one's words
                            usePlanningStore.getState().reset();
                            useReviewStore.getState().reset();
                            toast.success("Signed out");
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
        <Button variant="outline" onClick={handleLogout} disabled={isPending} aria-busy={isPending}>
            {isPending && <DotLoader label="Working" />}
            Sign out
        </Button>
    );
}
