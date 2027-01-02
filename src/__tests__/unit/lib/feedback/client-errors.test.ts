import { beforeEach, describe, expect, it } from 'vitest';
import {
    clearRecentClientErrors,
    getRecentClientErrors,
    recordClientError,
} from '@/lib/feedback/client-errors';

describe('client-errors ring buffer', () => {
    beforeEach(() => {
        clearRecentClientErrors();
    });

    it('records scrubbed error entries without query strings or messages', () => {
        recordClientError('error', new TypeError('sensitive token in message'), 'https://example.com/dashboard?token=secret');
        const entries = getRecentClientErrors();
        expect(entries).toHaveLength(1);
        expect(entries[0].kind).toBe('error');
        expect(entries[0].name).toBe('TypeError');
        expect(entries[0].source).toBe('/dashboard');
        expect(JSON.stringify(entries[0])).not.toContain('sensitive');
        expect(JSON.stringify(entries[0])).not.toContain('secret');
    });

    it('caps the buffer at 10 entries, keeping the newest', () => {
        for (let i = 0; i < 14; i++) {
            recordClientError('rejection', new Error(`err-${i}`), `/page-${i}`);
        }
        const entries = getRecentClientErrors();
        expect(entries).toHaveLength(10);
        expect(entries[0].source).toBe('/page-4');
        expect(entries[9].source).toBe('/page-13');
    });
});

