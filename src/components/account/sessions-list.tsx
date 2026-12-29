"use client";

import { useEffect, useState, useTransition } from "react";
import { format } from "date-fns";
import { Monitor } from "lucide-react";
import { toast } from "sonner";
import { getUserSessionsAction, revokeSessionAction } from "@/app/account/actions";
import { DotLoader } from "@/components/motion/dot-loader";
import { Button } from "@/components/ui/button";

interface Session {
    id: string;
    createdAt: Date;
    ipAddress: string | null;
    userAgent: string | null;
    expiresAt: Date;
}

/** Edge also calls itself Chrome, and Chrome also calls itself Safari, so the order matters. */
const BROWSERS = [["Edg", "Edge"], ["Chrome", "Chrome"], ["Firefox", "Firefox"], ["Safari", "Safari"]];

function browserName(userAgent: string | null) {
    if (!userAgent) return "Unknown device";
    return BROWSERS.find(([mark]) => userAgent.includes(mark))?.[1] ?? "Unknown browser";
}

export function SessionsList({ currentId }: { currentId: string }) {
    const [sessions, setSessions] = useState<Session[] | null>(null);
    const [failed, setFailed] = useState(false);
    const [revokingId, setRevokingId] = useState<string | null>(null);
    const [isPending, startTransition] = useTransition();

    const loadSessions = async () => {
        try {
            const result = await getUserSessionsAction();
            if (result.success) setSessions(result.data.sessions);
            setFailed(!result.success);
        } catch {
            setFailed(true);
        }
    };

    useEffect(() => {
        loadSessions();
    }, []);

    const handleRevokeSession = (sessionId: string) => {
        setRevokingId(sessionId);
        startTransition(async () => {
            try {
                const result = await revokeSessionAction(sessionId);
                if (!result.success) throw new Error(result.error);
                toast.success("Session revoked");
                await loadSessions();
            } catch (error) {
                console.error(error);
                toast.error("Could not revoke this session. Try again.");
            }
        });
    };

    let content;
    if (sessions === null) {
        content = (
            <div className="flex h-16 items-center justify-center text-ink-muted">
                {failed
                    ? <p className="diri-body text-ink-secondary">Your sessions did not load. Reload the page to try again.</p>
                    : <DotLoader size={20} />}
            </div>
        );
    } else if (sessions.length === 0) {
        content = <p className="diri-body px-4 py-3 text-ink-secondary">No active sessions found.</p>;
    } else {
        content = (
            <ul className="divide-y divide-border">
                {sessions.map((session) => {
                    const browser = browserName(session.userAgent);
                    const since = `since ${format(new Date(session.createdAt), "MMM d, yyyy")}`;
                    const details = [session.id === currentId && "This device", session.ipAddress, since];
                    return (
                        <li key={session.id} className="flex items-center gap-3 py-2.5 pr-2 pl-4">
                            <Monitor className="size-4 shrink-0 text-ink-muted" strokeWidth={1.75} aria-hidden />
                            <div className="min-w-0 flex-1">
                                <p className="diri-body text-ink">{browser}</p>
                                <p className="diri-caption tabular-nums text-ink-secondary">{details.filter(Boolean).join(", ")}</p>
                            </div>
                            <Button
                                onClick={() => handleRevokeSession(session.id)}
                                disabled={isPending}
                                aria-label={`Revoke ${browser}, ${since}`}
                                size="sm"
                                variant="ghost"
                            >
                                {isPending && revokingId === session.id && <DotLoader label="Working" />}
                                Revoke
                            </Button>
                        </li>
                    );
                })}
            </ul>
        );
    }

    return (
        <div className="flex flex-col gap-2">
            <h3 className="diri-body text-ink">Active sessions</h3>
            <div className="diri-surface-2 rounded-2xl">{content}</div>
            {sessions !== null && sessions.length > 1 && (
                <p className="diri-caption text-ink-secondary">
                    Each sign-in creates a new session. Revoke the ones you don&apos;t recognize.
                </p>
            )}
        </div>
    );
}
