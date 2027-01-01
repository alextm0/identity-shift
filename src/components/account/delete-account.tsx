"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { deleteAccountAction } from "@/app/account/actions";
import { DotLoader } from "@/components/motion/dot-loader";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePlanningStore } from "@/hooks/stores/use-planning-store";
import { useReviewStore } from "@/hooks/stores/use-review-store";
import { useBackup } from "./use-backup";

/** Used rarely, so it stays small. Typing the email is what stops a slip of the thumb. */
export function DeleteAccount({ email }: { email: string }) {
    const [asks, setAsks] = useState(false);
    const [typed, setTyped] = useState("");
    const [deleting, setDeleting] = useState(false);
    const backup = useBackup();
    const meant = typed.trim().toLowerCase() === email.toLowerCase();

    const remove = async (event: FormEvent) => {
        event.preventDefault();
        if (!meant || deleting) return;
        setDeleting(true);
        try {
            const result = await deleteAccountAction(typed);
            if (!result.success) {
                toast.error(result.error);
                setDeleting(false);
                return;
            }
        } catch {
            toast.error("Could not delete the account. Check your connection and try again.");
            setDeleting(false);
            return;
        }
        // Nothing of this person stays behind in the browser, and a full load drops what is in memory
        usePlanningStore.getState().reset();
        useReviewStore.getState().reset();
        localStorage.clear();
        window.location.assign("/");
    };

    return (
        <section className="pt-6">
            <Button variant="ghost" onClick={() => setAsks(true)} className="text-status-danger-ink hover:text-status-danger-ink">
                Delete account
            </Button>
            <Dialog open={asks} onOpenChange={(open) => { if (!deleting) { setAsks(open); setTyped(""); } }}>
                <DialogContent className="sm:max-w-[425px]" keepOnSwipe={typed !== ""}>
                    <DialogHeader>
                        <DialogTitle>Delete your account?</DialogTitle>
                        <DialogDescription>Your account and everything you recorded are removed. This cannot be undone.</DialogDescription>
                    </DialogHeader>
                    <Button variant="outline" onClick={backup.download} disabled={backup.busy} aria-busy={backup.busy}>
                        {backup.busy && <DotLoader label="Working" />}
                        Download a backup first
                    </Button>
                    <form onSubmit={remove} className="space-y-5">
                        <div className="space-y-2">
                            <Label htmlFor="delete-email" className="diri-body block wrap-anywhere">Type {email} to confirm</Label>
                            <Input id="delete-email" type="email" autoComplete="off" autoCapitalize="none" spellCheck={false} value={typed} onChange={(e) => setTyped(e.target.value)} />
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => { setAsks(false); setTyped(""); }} disabled={deleting}>Cancel</Button>
                            <Button type="submit" variant="destructive" disabled={!meant || deleting} aria-busy={deleting}>
                                {deleting && <DotLoader label="Working" />}
                                Delete account
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </section>
    );
}
