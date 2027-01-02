'use client';

import { useEffect, useId } from 'react';
import { useSetLook } from '@/components/look/look-provider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SettingRow, Switch } from '@/components/ui/setting-row';
import { LATEST_DAY_START, type UserSettings } from '@/lib/user-settings';
import { FINISH_HOURS } from '@/use-cases/evening';
import { useSettings } from './use-settings';


type SwitchKey = { [K in keyof UserSettings]: UserSettings[K] extends boolean ? K : never }[keyof UserSettings];

const SWITCHES: { key: SwitchKey; label: string; hint: string }[] = [
    { key: 'showStreaks', label: 'Streaks', hint: 'Days and weeks in a row, on Today and on each card.' },
    { key: 'showLapses', label: 'Say when a promise slips', hint: '“Last kept 3 days ago”, on the card.' },
    { key: 'goalOnCard', label: 'Goal of the year', hint: 'What each promise is for, on the card.' },
    { key: 'showWords', label: 'Your own words', hint: 'The reason you wrote for this year, at the end of Today.' },
    { key: 'keptLast', label: 'Move kept promises down', hint: 'What is still open stays on top.' },
    { key: 'celebrate', label: 'Celebrate', hint: 'Squares fly when you keep a promise, more when the day is done.' },
    { key: 'questLengths', label: 'Quarterly & 100-day lengths', hint: 'Add 12-week quest and 100-day challenge options when starting an experiment.' },
];

const hourLabel = (hour: number) => (hour === 0 ? 'Midnight' : `${String(hour).padStart(2, '0')}:00`);

/** How Today works and looks. Every change is saved at once, for all devices. */
export function TodaySettings({ initial }: { initial: UserSettings }) {
    const id = useId();
    const { settings, change } = useSettings(initial);
    const setLook = useSetLook();
    // At once on this screen, and back again if it could not be saved
    useEffect(() => setLook(settings.look), [settings.look, setLook]);

    return (
        <section aria-labelledby={`${id}-title`} className="space-y-3">
            <h2 id={`${id}-title`} className="sr-only">Today</h2>
            <div className="diri-surface-2 divide-y divide-border rounded-2xl">
                <SettingRow id={`${id}-look`} label="Look" hint="Widgets, on black or on a dusk sky, or the design before.">
                    <Select value={settings.look} onValueChange={(value) => change('look', value as UserSettings['look'])}>
                        <SelectTrigger aria-labelledby={`${id}-look`} aria-describedby={`${id}-look-hint`} className="w-32">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="widgets">Widgets</SelectItem>
                            <SelectItem value="dusk">Dusk sky</SelectItem>
                            <SelectItem value="classic">Classic</SelectItem>
                        </SelectContent>
                    </Select>
                </SettingRow>
                <SettingRow id={`${id}-start`} label="Day starts at" hint="Until then, what you log counts for the day before.">
                    <Select value={String(settings.dayStartsAt)} onValueChange={(value) => change('dayStartsAt', Number(value))}>
                        <SelectTrigger aria-labelledby={`${id}-start`} aria-describedby={`${id}-start-hint`} className="w-32">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {Array.from({ length: LATEST_DAY_START + 1 }, (_, hour) => (
                                <SelectItem key={hour} value={String(hour)}>{hourLabel(hour)}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </SettingRow>
                <SettingRow id={`${id}-finish`} label="Finish the day from" hint="Today offers it from this hour.">
                    <Select value={String(settings.finishFrom)} onValueChange={(value) => change('finishFrom', Number(value))}>
                        <SelectTrigger aria-labelledby={`${id}-finish`} aria-describedby={`${id}-finish-hint`} className="w-32">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {FINISH_HOURS.map((hour) => (
                                <SelectItem key={hour} value={String(hour)}>{hourLabel(hour)}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </SettingRow>
                <SettingRow id={`${id}-wheel`} label="Wheel of life areas" hint="Classic (8 areas) or Spark / Reset (10 areas).">
                    <Select value={settings.wheelPreset} onValueChange={(value) => change('wheelPreset', value as UserSettings['wheelPreset'])}>
                        <SelectTrigger aria-labelledby={`${id}-wheel`} aria-describedby={`${id}-wheel-hint`} className="w-36">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="classic">Classic (8)</SelectItem>
                            <SelectItem value="spark">Spark (10)</SelectItem>
                        </SelectContent>
                    </Select>
                </SettingRow>
                {SWITCHES.map(({ key, label, hint }) => (
                    <div key={key} className="[&>div]:flex-nowrap">
                        <SettingRow id={`${id}-${key}`} label={label} hint={hint}>
                            <Switch labelledBy={`${id}-${key}`} checked={settings[key]} onChange={(on) => change(key, on)} />
                        </SettingRow>
                    </div>
                ))}
            </div>
        </section>
    );
}
