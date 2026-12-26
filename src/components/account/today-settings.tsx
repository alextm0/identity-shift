'use client';

import { useId, useRef, useState } from 'react';
import { toast } from 'sonner';
import { changeSettingsAction } from '@/actions/settings';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SettingRow, Switch } from '@/components/ui/setting-row';
import { PROMISE_VIEWS, type PromiseView } from '@/lib/promise-look';
import { playSound } from '@/lib/sound/player';
import { PROMISE_VIEW_LABELS } from '@/components/today/look-picker';
import { LATEST_DAY_START, type UserSettings } from '@/lib/user-settings';
import { FINISH_HOURS } from '@/use-cases/evening';


type SwitchKey = { [K in keyof UserSettings]: UserSettings[K] extends boolean ? K : never }[keyof UserSettings];

const SWITCHES: { key: SwitchKey; label: string; hint: string }[] = [
    { key: 'showStreaks', label: 'Streaks', hint: 'Days and weeks in a row, on Today and on each card.' },
    { key: 'showLapses', label: 'Say when a promise slips', hint: '“Last kept 3 days ago”, on the card.' },
    { key: 'showGoals', label: 'Goal of the year', hint: 'What each promise is for, on the card.' },
    { key: 'showWords', label: 'Your own words', hint: 'The reason you wrote for this year, at the end of Today.' },
    { key: 'keptLast', label: 'Move kept promises down', hint: 'What is still open stays on top.' },
    { key: 'celebrate', label: 'Celebrate', hint: 'Squares fly when you keep a promise, more when the day is done.' },
    { key: 'sounds', label: 'Sounds', hint: 'A soft sound when you keep a promise or finish the day.' },
];

const hourLabel = (hour: number) => (hour === 0 ? 'Midnight' : `${String(hour).padStart(2, '0')}:00`);

/** How Today works and looks. Every change is saved at once, for all devices. */
export function TodaySettings({ initial }: { initial: UserSettings }) {
    const id = useId();
    const [settings, setSettings] = useState(initial);
    const [saved, setSaved] = useState(false);
    const latest = useRef<Partial<Record<keyof UserSettings, number>>>({});

    const change = async <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => {
        const before = settings[key];
        const turn = (latest.current[key] ?? 0) + 1;
        latest.current[key] = turn;
        setSettings((all) => ({ ...all, [key]: value }));
        setSaved(false);
        let problem = 'Could not save that. Check your connection and try again.';
        try {
            const result = await changeSettingsAction({ [key]: value });
            if (result.success) {
                setSaved(true);
                return;
            }
            problem = result.error;
        } catch {
            // Offline: the same message
        }
        // A newer choice for the same setting has its own answer
        if (latest.current[key] === turn) setSettings((all) => ({ ...all, [key]: before }));
        toast.error(problem);
    };

    return (
        <section aria-labelledby={`${id}-title`} className="space-y-3">
            <div className="flex items-baseline justify-between gap-4">
                <h2 id={`${id}-title`} className="sr-only">Today</h2>
                <p className="diri-body text-ink-secondary">How Today works, on all your devices.</p>
                <p role="status" className="diri-caption text-ink-secondary">{saved && 'Saved'}</p>
            </div>
            <div className="diri-surface-2 divide-y divide-border rounded-2xl">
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
                <SettingRow id={`${id}-view`} label="Record on a card" hint="A promise can have its own choice: tap its icon on Today.">
                    <Select value={settings.view} onValueChange={(value) => change('view', value as PromiseView)}>
                        <SelectTrigger aria-labelledby={`${id}-view`} aria-describedby={`${id}-view-hint`} className="w-32">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {PROMISE_VIEWS.map((view) => <SelectItem key={view} value={view}>{PROMISE_VIEW_LABELS[view]}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </SettingRow>
                {SWITCHES.map(({ key, label, hint }) => (
                    <div key={key} className="[&>div]:flex-nowrap">
                        <SettingRow id={`${id}-${key}`} label={label} hint={hint}>
                            <Switch labelledBy={`${id}-${key}`} checked={settings[key]} onChange={(on) => { if (key === 'sounds' && on) playSound('kept'); change(key, on); }} />
                        </SettingRow>
                    </div>
                ))}
            </div>
        </section>
    );
}
