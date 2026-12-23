import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { guessIcon, PROMISE_COLORS, promiseLook } from '@/lib/promise-look';
import { contrastRatio } from '@/lib/theme/oklch';
import { DEFAULT_SETTINGS, readSettings } from '@/lib/user-settings';

describe('the look of a promise', () => {
    it.each([
        ['Gym', 'dumbbell'], ['Read 10 pages before bed', 'book'], ['Write before breakfast', 'pen'],
        ['No phone in bed', 'phone'], ['Walk for 20 minutes', 'walk'], ['Something else', 'target'], ['Embedded systems', 'target'],
    ])('guesses an icon for “%s”', (text, icon) => expect(guessIcon(text)).toBe(icon));

    it('gives neighbours different colours, and keeps what was chosen', () => {
        expect(promiseLook({ text: 'a' }, 0).color).not.toBe(promiseLook({ text: 'a' }, 1).color);
        expect(promiseLook({ text: 'Gym', color: 'pink', icon: 'heart', view: 'week' }, 0)).toEqual({ color: 'pink', icon: 'heart', view: 'week' });
        expect(promiseLook({ text: 'Gym', color: '#fff', icon: 'x', view: 'y' }, 0)).toEqual({ color: 'green', icon: 'dumbbell', view: null });
    });

    it('has every colour in globals.css, dark enough for white text', () => {
        const css = readFileSync('src/app/globals.css', 'utf8');
        for (const color of PROMISE_COLORS) {
            const [, hue, fill] = css.match(new RegExp(`\\[data-hue="${color}"\\] \\{ --hue: (#\\w+); --hue-fill: (#\\w+);`))!;
            expect(contrastRatio('#FFFFFF', fill), color).toBeGreaterThanOrEqual(4.5);
            expect(contrastRatio(hue, '#1F1938'), color).toBeGreaterThanOrEqual(3);
        }
    });
});

describe('settings', () => {
    it('fills in what is missing or broken', () => {
        expect(readSettings(null)).toEqual(DEFAULT_SETTINGS);
        expect(readSettings({ dayStartsAt: 4, view: 'moon', celebrate: false, extra: 1 }))
            .toEqual({ ...DEFAULT_SETTINGS, dayStartsAt: 4, celebrate: false });
        expect(readSettings({ dayStartsAt: 23 }).dayStartsAt).toBe(0);
    });

    it('defaults sounds to true and keeps a stored false', () => {
        expect(DEFAULT_SETTINGS.sounds).toBe(true);
        expect(readSettings(null).sounds).toBe(true);
        expect(readSettings({ sounds: false }).sounds).toBe(false);
    });
});
