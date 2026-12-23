import { describe, expect, it } from 'vitest';
import { inParts } from '@/use-cases/import/parts';

describe('cutting an import into requests', () => {
    it('sends at most 200 rows at a time and loses none', () => {
        const rows = Array.from({ length: 450 }, (_, i) => ({ i }));
        expect(inParts(rows).map((part) => part.length)).toEqual([200, 200, 50]);
        expect(inParts(rows).flat()).toEqual(rows);
        expect(inParts([])).toEqual([]);
    });

    it('counts long notes in bytes, and one row that is too long still goes', () => {
        const rows = Array.from({ length: 5 }, () => ({ note: 'я'.repeat(100) })); // over 200 bytes each
        expect(inParts(rows, 450).map((part) => part.length)).toEqual([2, 2, 1]);
        expect(inParts(rows, 50)).toHaveLength(5);
    });
});
