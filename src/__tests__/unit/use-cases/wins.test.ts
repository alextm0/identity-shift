import { describe, expect, it } from 'vitest';
import { winsByMonth } from '@/use-cases/wins';

describe('the wins, month by month', () => {
    it('keeps only days with a win, in the order given', () => {
        const days = [{ key: '2026-12-02', win: 'Snow' }, { key: '2026-12-01', win: null }, { key: '2026-11-30', win: 'Ran' }, { key: '2026-11-02' }];
        expect(winsByMonth(days)).toEqual([
            { key: '2026-12', wins: [{ key: '2026-12-02', win: 'Snow' }] },
            { key: '2026-11', wins: [{ key: '2026-11-30', win: 'Ran' }] },
        ]);
        expect(winsByMonth([])).toEqual([]);
    });
});
