/* Pomodoro rules with no page access, so they can be tested on their own. */
export type Mode = 'focus' | 'short' | 'long';
export type TimerSettings = Record<Mode | 'rounds', number>;

export const DEFAULT_TIMER_SETTINGS: Readonly<TimerSettings> = { focus: 25, short: 5, long: 15, rounds: 4 };
const TIMER_LIMITS: Record<keyof TimerSettings, [min: number, max: number]> = {
  focus: [1, 180],
  short: [1, 60],
  long: [1, 120],
  rounds: [1, 12],
};
export const SETTING_NAMES = Object.keys(TIMER_LIMITS) as (keyof TimerSettings)[];

export function clampSetting(name: keyof TimerSettings, value: unknown): number {
  const [min, max] = TIMER_LIMITS[name];
  const number = value === undefined || value === null || value === '' ? NaN : Math.round(Number(value));
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : DEFAULT_TIMER_SETTINGS[name];
}

export function cleanSettings(saved: Record<string, unknown>): TimerSettings {
  const settings = { ...DEFAULT_TIMER_SETTINGS };
  SETTING_NAMES.forEach((name) => { settings[name] = clampSetting(name, saved[name]); });
  return settings;
}

export function formatTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
  const seconds = (totalSeconds % 60).toString().padStart(2, '0');
  return `${minutes}:${seconds}`;
}

// The break that follows a finished focus round.
export function breakAfter(completedFocusRounds: number, rounds: number): 'short' | 'long' {
  return completedFocusRounds % rounds === 0 ? 'long' : 'short';
}

export function secondsLeft(endsAt: number, now: number): number {
  return Math.max(0, Math.ceil((endsAt - now) / 1000));
}
