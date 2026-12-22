'use client';

import { useId, type ReactNode } from 'react';
import { Check, Pencil, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { useModKey } from '@/hooks/use-mod-key';
import { MAX_CUSTOM_THEMES, selectedCustomTheme } from '@/lib/theme/storage';
import type { DensityTier } from '@/lib/theme/types';
import { useThemeStore } from '@/lib/theme/use-theme-store';
import { cn } from '@/lib/utils';
import { MODE_OPTIONS } from './mode-options';
import { customChoices, presetChoices, type ThemeChoice } from './theme-choices';
import { ThemePicture } from './theme-swatch';

const DENSITY_OPTIONS: readonly { value: DensityTier; label: string }[] = [
    { value: 'default', label: 'Default' },
    { value: 'compact', label: 'Compact' },
];

function SettingRow({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3">
            <div className="min-w-0">
                <p id={id} className="diri-body text-ink">{label}</p>
                {hint && <p id={`${id}-hint`} className="diri-caption text-ink-secondary">{hint}</p>}
            </div>
            {children}
        </div>
    );
}

interface SwitchProps {
    labelledBy: string;
    checked: boolean;
    disabled?: boolean;
    onChange: (on: boolean) => void;
}

function Switch({ labelledBy, checked, disabled, onChange }: SwitchProps) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-labelledby={labelledBy}
            aria-describedby={`${labelledBy}-hint`}
            disabled={disabled}
            onClick={() => onChange(!checked)}
            className={cn(
                'diri-focus relative h-5.5 w-9.5 shrink-0 rounded-full border transition-colors duration-140 before:absolute before:-inset-3 disabled:cursor-not-allowed disabled:opacity-50',
                checked ? 'border-primary bg-primary' : 'border-ink-muted'
            )}
        >
            <span
                className={cn(
                    'absolute top-1/2 left-[3px] size-3.5 -translate-y-1/2 rounded-full transition-[translate,background-color] duration-140 ease-diri',
                    checked ? 'translate-x-4 bg-primary-foreground' : 'bg-ink-muted'
                )}
            />
        </button>
    );
}

interface ThemeGridProps {
    choices: ThemeChoice[];
    /** Shared by all grids, so the arrow keys go through every theme. */
    name: string;
    disabled: boolean;
    onChoose: (choice: ThemeChoice) => void;
}

function ThemeGrid({ choices, name, disabled, onChoose }: ThemeGridProps) {
    return (
        <div className="grid grid-cols-3 gap-1 sm:grid-cols-6">
            {choices.map((choice) => (
                <label
                    key={choice.id}
                    className={cn(
                        'min-w-0 rounded-xl p-1.5 transition-colors duration-140 has-focus-visible:outline-2 has-focus-visible:outline-focus',
                        choice.selected && 'bg-fill-active',
                        disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer',
                        !disabled && !choice.selected && 'hover:bg-fill-hover'
                    )}
                >
                    <input
                        type="radio"
                        name={name}
                        value={choice.id}
                        checked={choice.selected}
                        disabled={disabled}
                        onChange={() => onChoose(choice)}
                        className="sr-only"
                    />
                    <ThemePicture theme={choice.theme}>
                        {choice.selected && <Check className="size-3" strokeWidth={3} />}
                    </ThemePicture>
                    <span className={cn('diri-caption mt-1.5 block truncate text-center', choice.selected ? 'text-ink' : 'text-ink-secondary')}>
                        {choice.name}
                    </span>
                </label>
            ))}
        </div>
    );
}

export function AppearanceSettings() {
    const id = useId();
    const mod = useModKey();
    const prefs = useThemeStore((state) => state.prefs);
    const systemDark = useThemeStore((state) => state.systemDark);
    const editing = useThemeStore((state) => state.isEditorOpen);
    const {
        setMode, setDensity, setTintSurfaces, selectPreset, selectCustomTheme, openEditor,
    } = useThemeStore.getState();

    const custom = selectedCustomTheme(prefs);
    const themes = customChoices(prefs, systemDark);
    const isFull = themes.length >= MAX_CUSTOM_THEMES;
    const hasTint = !custom && prefs.preset !== 'neutral';
    let tintHint = 'Backgrounds take the color of the theme.';
    if (custom) tintHint = 'Your own themes are always tinted.';
    else if (!hasTint) tintHint = 'Neutral has no color to add.';

    const choose = ({ preview }: ThemeChoice) => {
        if (preview.kind === 'preset') selectPreset(preview.preset);
        else if (preview.id) selectCustomTheme(preview.id);
    };
    const grid = { name: `${id}-theme`, disabled: editing, onChoose: choose };

    return (
        <section aria-labelledby={`${id}-title`} className="space-y-3">
            <h2 id={`${id}-title`} className="diri-title text-ink">Appearance</h2>
            <div className="diri-surface-2 rounded-2xl">
                <div className="divide-y divide-border">
                    <SettingRow id={`${id}-mode`} label="Mode">
                        <Segmented
                            labelledBy={`${id}-mode`}
                            value={custom?.seed.mode ?? prefs.mode}
                            options={MODE_OPTIONS}
                            onChange={setMode}
                            disabled={editing}
                            className="w-60"
                        />
                    </SettingRow>

                    <div role="radiogroup" aria-labelledby={`${id}-themes`} className="px-4 py-3">
                        <p id={`${id}-themes`} className="diri-body text-ink">Theme</p>
                        <div className="-mx-1.5 mt-2">
                            <ThemeGrid choices={presetChoices(prefs, systemDark)} {...grid} />
                        </div>
                        <div className="mt-3 flex min-h-[var(--control-h)] flex-wrap items-center gap-x-2 gap-y-1">
                            <p className="diri-body mr-auto text-ink">{themes.length > 0 ? 'Your themes' : 'Your own theme'}</p>
                            {custom && (
                                <Button
                                    variant="ghost" size="sm" disabled={editing}
                                    onClick={() => openEditor(prefs.customThemes.indexOf(custom))}
                                >
                                    <Pencil className="size-3.5" strokeWidth={1.75} aria-hidden />
                                    Edit
                                </Button>
                            )}
                            <Button
                                variant="outline" size="sm" disabled={isFull || editing}
                                aria-describedby={isFull ? `${id}-full` : undefined}
                                onClick={() => openEditor(-1)}
                            >
                                <Plus className="size-3.5" strokeWidth={1.75} aria-hidden />
                                New theme
                            </Button>
                        </div>
                        {isFull && (
                            <p id={`${id}-full`} className="diri-caption mt-1 text-ink-secondary">
                                You can keep {MAX_CUSTOM_THEMES} themes. Delete one to make another.
                            </p>
                        )}
                        {themes.length > 0 && (
                            <div className="-mx-1.5 mt-2">
                                <ThemeGrid choices={themes} {...grid} />
                            </div>
                        )}
                    </div>

                    <SettingRow id={`${id}-tint`} label="Tint surfaces" hint={tintHint}>
                        <Switch
                            labelledBy={`${id}-tint`}
                            checked={custom ? true : hasTint && prefs.tintSurfaces}
                            disabled={!hasTint}
                            onChange={setTintSurfaces}
                        />
                    </SettingRow>

                    <SettingRow id={`${id}-density`} label="Density">
                        <Segmented
                            labelledBy={`${id}-density`}
                            value={prefs.density}
                            options={DENSITY_OPTIONS}
                            onChange={setDensity}
                            className="w-60"
                        />
                    </SettingRow>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-border px-4 py-3 pointer-coarse:hidden">
                    <p className="diri-body text-ink">Shortcuts</p>
                    <dl className="diri-caption flex flex-wrap items-center gap-x-5 gap-y-1 text-ink-secondary">
                        <div className="flex items-center gap-2">
                            <dt>Search</dt>
                            <dd><kbd className="diri-kbd">{mod === '⌘' ? '⌘K' : 'Ctrl K'}</kbd></dd>
                        </div>
                        <div className="flex items-center gap-2">
                            <dt>Light or dark</dt>
                            <dd><kbd className="diri-kbd">{mod === '⌘' ? '⌘⇧L' : 'Ctrl Shift L'}</kbd></dd>
                        </div>
                    </dl>
                </div>
            </div>
        </section>
    );
}
