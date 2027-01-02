import { describe, expect, it } from 'vitest';
import { supportIdFor } from '@/lib/feedback/support-id';

describe('supportIdFor', () => {
    it('returns a deterministic Crockford base32 ID formatted as IS-XXXX-XXXX', () => {
        const first = supportIdFor('user-123');
        const second = supportIdFor('user-123');
        expect(first).toBe(second);
        expect(first).toMatch(/^IS-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/);
    });

    it('produces different IDs for different users', () => {
        expect(supportIdFor('user-alpha')).not.toBe(supportIdFor('user-beta'));
    });

    it('never emits ambiguous Crockford characters I, L, O, or U in the suffix', () => {
        for (let i = 0; i < 50; i++) {
            const suffix = supportIdFor(`sample-user-${i}`).slice(3).replace('-', '');
            expect(suffix).not.toMatch(/[ILOU]/);
        }
    });
});

