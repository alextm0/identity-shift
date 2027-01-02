export interface ClientErrorEntry {
    at: string;
    kind: 'error' | 'rejection';
    name: string;
    source?: string;
}

const MAX_ENTRIES = 10;
let buffer: ClientErrorEntry[] = [];
let installed = false;

function scrubSource(raw: unknown): string | undefined {
    if (typeof raw !== 'string' || !raw) return undefined;
    try {
        const url = new URL(raw, window.location.origin);
        return url.pathname.slice(0, 160);
    } catch {
        return raw.split('?')[0]?.slice(0, 160) || undefined;
    }
}

function push(entry: ClientErrorEntry) {
    buffer = [...buffer.slice(-(MAX_ENTRIES - 1)), entry];
}

export function recordClientError(kind: 'error' | 'rejection', error: unknown, filename?: string) {
    const rawName = error instanceof Error ? error.name : typeof error === 'string' ? 'Error' : 'UnknownError';
    const name = rawName.slice(0, 80) || 'Error';
    const source = scrubSource(filename);
    push({
        at: new Date().toISOString(),
        kind,
        name,
        ...(source ? { source } : {}),
    });
}

export function installClientErrorCapture(): () => void {
    if (typeof window === 'undefined' || installed) return () => {};
    installed = true;

    const onError = (event: ErrorEvent) => {
        recordClientError('error', event.error ?? event.message, event.filename);
    };
    const onRejection = (event: PromiseRejectionEvent) => {
        recordClientError('rejection', event.reason);
    };

    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);

    return () => {
        window.removeEventListener('error', onError);
        window.removeEventListener('unhandledrejection', onRejection);
        installed = false;
    };
}

export function getRecentClientErrors(): ClientErrorEntry[] {
    return [...buffer];
}

export function clearRecentClientErrors(): void {
    buffer = [];
}

