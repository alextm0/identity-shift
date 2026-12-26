import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screenIs, swipe } from '@/__tests__/utils/touch';
import { nudgeDot, moveDot, addDot, startSeed } from '@/components/theme/seed-edits';
import { ThemeEditor } from '@/components/theme/theme-editor';
import { applyHarmony, autoThemeName } from '@/lib/theme/harmony';
import { seedDefault } from '@/lib/theme/presets';
import { DEFAULT_PREFERENCES, makeCustomTheme } from '@/lib/theme/storage';
import { useThemeStore } from '@/lib/theme/use-theme-store';

const PREFS = { ...DEFAULT_PREFERENCES, preset: 'neutral' as const };
const store = () => useThemeStore.getState();
const seed = () => {
    const { preview } = store();
    if (preview?.kind !== 'custom') throw new Error('No colours are shown');
    return preview.seed;
};
const nameField = () => screen.getByLabelText<HTMLInputElement>('Theme name');
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

function open(index = -1) {
    render(<ThemeEditor />);
    act(() => store().openEditor(index));
}

// jsdom cannot draw.
vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);

beforeEach(() => {
    localStorage.clear();
    useThemeStore.setState(useThemeStore.getInitialState(), true);
    // Without a colour of its own, so the editor starts from its own default
    useThemeStore.setState({ prefs: PREFS });
});

describe('ThemeEditor', () => {
    it('shows the colours at once and puts the focus on the main one', () => {
        open();
        expect(seed()).toEqual(seedDefault());
        expect(screen.getByRole('slider', { name: 'Main color' })).toHaveFocus();
    });

    it('adds a dot in harmony, which then follows the main one', () => {
        open();
        press('Add a color');
        expect(seed()).toMatchObject({ count: 2, harmony: 'complementary' });
        const before = seed().pts[1][0];
        fireEvent.keyDown(screen.getByRole('slider', { name: 'Main color' }), { key: 'ArrowRight' });
        expect(seed().pts[1][0]).toBeCloseTo(before + 0.01);
        press('Remove a color');
        expect(seed()).toMatchObject({ count: 1, harmony: 'free' });
    });

    it('names the theme after its colours until a name is typed', () => {
        open();
        const first = nameField().value;
        expect(first).toBe(autoThemeName(seed()));
        fireEvent.keyDown(screen.getByRole('slider', { name: 'Main color' }), { key: 'ArrowUp', shiftKey: true });
        fireEvent.keyDown(screen.getByRole('slider', { name: 'Main color' }), { key: 'ArrowUp', shiftKey: true });
        expect(nameField().value).not.toBe(first);

        fireEvent.change(nameField(), { target: { value: 'Mine' } });
        press('Add a color');
        expect(nameField()).toHaveValue('Mine');

        fireEvent.change(nameField(), { target: { value: '' } });
        fireEvent.blur(nameField());
        expect(nameField()).toHaveValue(autoThemeName(seed()));
    });

    it('changes only the colours on screen when the mode changes', () => {
        open();
        fireEvent.click(screen.getByRole('radio', { name: 'Light' }));
        expect(seed().mode).toBe('light');
        expect(store().prefs).toEqual(PREFS);
    });

    it.each([
        ['Cancel', () => press('Cancel')],
        ['Escape', () => fireEvent.keyDown(document.body, { key: 'Escape' })],
    ])('drops everything on %s', (_, leave) => {
        open();
        press('Add a color');
        leave();
        expect(store()).toMatchObject({ isEditorOpen: false, preview: null, prefs: PREFS });
        expect(localStorage).toHaveLength(0);
    });

    it('stays open when the app behind it is used', () => {
        open();
        fireEvent.pointerDown(document.body);
        expect(store().isEditorOpen).toBe(true);
    });

    it('saves and selects the theme on Done', () => {
        open();
        fireEvent.change(nameField(), { target: { value: 'Mine' } });
        press('Done');
        expect(store()).toMatchObject({ isEditorOpen: false, preview: null });
        expect(store().prefs.customThemes).toEqual([
            { id: 'custom-1', name: 'Mine', nameAuto: false, seed: seedDefault() },
        ]);
        expect(store().prefs.selectedCustomId).toBe('custom-1');
    });

    it('edits a saved theme in place, and deletes it only after asking', async () => {
        const saved = makeCustomTheme('custom-1', 'Mine', seedDefault(), false);
        useThemeStore.setState({ prefs: { ...PREFS, customThemes: [saved], selectedCustomId: saved.id } });
        open(0);
        expect(nameField()).toHaveValue('Mine');
        press('Delete');
        expect(store().prefs.customThemes).toHaveLength(1);
        expect(screen.getByRole('dialog', { name: 'Delete Mine?' })).toBeInTheDocument();
        await act(async () => press('Delete'));
        expect(store()).toMatchObject({ isEditorOpen: false, prefs: { customThemes: [], selectedCustomId: null } });
    });
});

describe('seed edits', () => {
    const two = addDot(seedDefault());

    it('leaves a dragged dot under the pointer, then snaps it to the closest harmony', () => {
        const x = seedDefault().pts[0][0];
        const dragged = moveDot(two, 1, [x + 0.35, 0.2]);
        expect(dragged.pts[1]).toEqual([x + 0.35, 0.2]);
        expect(dragged.harmony).toBe('triadic');
        expect(applyHarmony(dragged).pts[1][0]).toBeCloseTo(x + 1 / 3);
    });

    it('walks a second dot through every harmony with one key', () => {
        const seen = new Set<string>();
        let seed = two;
        for (let i = 0; i < 7; i++) {
            seen.add(`${seed.harmony} ${seed.mirror}`);
            seed = nudgeDot(seed, 1, 0.01, 0);
        }
        expect(seen.size).toBe(7);
        expect(seed.pts[1][0]).toBeCloseTo(two.pts[1][0]);
    });

    it('starts from the theme in use', () => {
        expect(startSeed({ ...PREFS, preset: 'nord', mode: 'auto' })).toMatchObject({ mode: 'auto', count: 2 });
        const saved = makeCustomTheme('custom-1', '', two, true);
        expect(startSeed({ ...PREFS, customThemes: [saved], selectedCustomId: saved.id })).toEqual(saved.seed);
    });
});

describe('ThemeEditor on a phone', () => {
    beforeEach(() => screenIs(true));
    afterEach(() => vi.unstubAllGlobals());

    it('is cancelled by pulling its handle down, and by nothing else in it', () => {
        open();
        const handle = screen.getByRole('dialog', { name: 'Theme editor' }).querySelector('[data-sheet-handle]')!;
        swipe(nameField(), [[100, 100], [100, 120], [100, 400]]);
        expect(store().isEditorOpen).toBe(true);
        swipe(handle, [[100, 100], [100, 120], [100, 400]]);
        expect(store().isEditorOpen).toBe(false);
    });
});
