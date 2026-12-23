import { describe, expect, it, vi } from 'vitest';
import { getImports } from '@/queries/imports';
import { getImportSummary } from '@/data-access/imports';
import { getSettings } from '@/data-access/settings';

vi.mock('@/lib/auth/server', () => ({ getRequiredSession: vi.fn(async () => ({ id: 'session-1', user: { id: 'u1' } })) }));
vi.mock('@/data-access/imports', () => ({ getImportSummary: vi.fn(async () => ({})) }));
vi.mock('@/data-access/settings', () => ({ getSettings: vi.fn(async () => ({ dayStartsAt: 4 })) }));

describe('the Bring in page', () => {
    it("asks for the person's own imports and day start, not the session's", async () => {
        await expect(getImports()).resolves.toEqual({ dayStartsAt: 4, saved: {} });
        expect(getImportSummary).toHaveBeenCalledWith('u1');
        expect(getSettings).toHaveBeenCalledWith('u1');
    });
});
