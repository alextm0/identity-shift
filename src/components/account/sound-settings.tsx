'use client';

import { useId } from 'react';
import { CheckCheck, CircleCheck, Timer, Undo2, Volume2, VolumeX, type LucideIcon } from 'lucide-react';
import { SettingRow, Switch } from '@/components/ui/setting-row';
import { playSound } from '@/lib/sound/player';
import { CHOICES, SOUND_ACTIONS, TONES, type SoundAction } from '@/lib/sound/sounds';
import type { UserSettings } from '@/lib/user-settings';
import { cn } from '@/lib/utils';
import { useSettings } from './use-settings';

const ACTIONS: Record<SoundAction, { label: string; icon: LucideIcon }> = {
    kept: { label: 'Promise kept', icon: CircleCheck },
    takenBack: { label: 'Taken back', icon: Undo2 },
    dayDone: { label: 'Day finished', icon: CheckCheck },
    timerDone: { label: 'Timer done', icon: Timer },
};

/** Which sound plays when. A tap on one plays it and picks it. */
export function SoundSettings({ initial }: { initial: UserSettings }) {
    const id = useId();
    const { settings, change } = useSettings(initial);
    const { sounds, tones } = settings;

    return (
        <div className="flex flex-col gap-6">
            <div className="diri-surface-2 rounded-2xl">
                <SettingRow id={`${id}-sounds`} label="Sounds">
                    <Switch
                        labelledBy={`${id}-sounds`}
                        checked={sounds}
                        onChange={(on) => {
                            if (on) playSound(tones.kept);
                            void change('sounds', on);
                        }}
                    />
                </SettingRow>
            </div>
            {sounds && SOUND_ACTIONS.map((action) => {
                const { label, icon: Icon } = ACTIONS[action];
                return (
                    <fieldset key={action} className="flex flex-col gap-3">
                        <legend className="diri-subtitle mb-3 flex items-center gap-2 text-ink">
                            <Icon className="size-4.5 text-link" strokeWidth={2} aria-hidden />
                            {label}
                        </legend>
                        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                            {CHOICES[action].map((tone) => {
                                const isOn = tones[action] === tone;
                                const Mark = tone === 'none' ? VolumeX : Volume2;
                                return (
                                    <label
                                        key={tone}
                                        className={cn(
                                            'diri-body flex h-12 cursor-pointer items-center gap-2 rounded-xl border px-3 transition-[background-color,border-color,scale] duration-140 ease-diri active:scale-[0.97] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus',
                                            isOn ? 'border-primary bg-primary/16 text-ink' : 'border-border bg-surface-2 text-ink-secondary hover:bg-fill-hover'
                                        )}
                                    >
                                        <input
                                            type="radio"
                                            name={`${id}-${action}`}
                                            checked={isOn}
                                            onChange={() => void change('tones', { ...tones, [action]: tone })}
                                            // Also the one that is chosen already can be heard again
                                            onClick={() => playSound(tone)}
                                            className="sr-only"
                                        />
                                        <Mark className={cn('size-4 shrink-0', isOn && 'text-link')} strokeWidth={2} aria-hidden />
                                        <span className="truncate">{TONES[tone].label}</span>
                                    </label>
                                );
                            })}
                        </div>
                    </fieldset>
                );
            })}
        </div>
    );
}
