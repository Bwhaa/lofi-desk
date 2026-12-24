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

export interface Session {
  mode: Mode;
  totalSeconds: number;
  remaining: number;
  // When the running countdown ends; null while paused.
  endsAt: number | null;
  completedFocusRounds: number;
}

export function isMode(value: unknown): value is Mode {
  return value === 'focus' || value === 'short' || value === 'long';
}

// Checks a stored session; null if it can't be used.
export function parseSession(raw: string | null): Session | null {
  let saved: Partial<Record<keyof Session, unknown>> | null;
  try {
    saved = JSON.parse(raw ?? 'null');
  } catch {
    return null;
  }
  if (typeof saved !== 'object' || !saved || !isMode(saved.mode)) return null;
  const { mode, totalSeconds, remaining, endsAt, completedFocusRounds } = saved;
  const isCount = (value: unknown, min: number): value is number => Number.isInteger(value) && (value as number) >= min;
  if (!isCount(totalSeconds, 1) || !isCount(remaining, 0) || remaining > totalSeconds) return null;
  if (!isCount(completedFocusRounds, 0) || (endsAt !== null && !isCount(endsAt, 1))) return null;
  return { mode, totalSeconds, remaining, endsAt, completedFocusRounds };
}
