import { describe, expect, it } from 'vitest';
import { byGroup } from '@/use-cases/groups';

const names = (items: { id: string; group?: string | null }[]) => byGroup(items).map((g) => [g.name, g.items.map((i) => i.id).join('')]);

describe('byGroup', () => {
    it('needs no heading when nothing has a group', () => {
        expect(names([{ id: 'a' }, { id: 'b', group: ' ' }])).toEqual([[null, 'ab']]);
        expect(byGroup([])).toEqual([]);
    });

    it('goes through the day, then own names, then the rest', () => {
        expect(names([{ id: 'a' }, { id: 'b', group: 'Evening' }, { id: 'c', group: 'Health' }, { id: 'd', group: 'Morning' }, { id: 'e', group: 'Evening' }]))
            .toEqual([['Morning', 'd'], ['Evening', 'be'], ['Health', 'c'], ['Anytime', 'a']]);
    });
});
