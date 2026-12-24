import { expect, test } from 'vitest';
import { breakAfter, clampSetting, cleanSettings, formatTime, parseSession, secondsLeft } from './timer-rules';

test('settings are rounded, kept in range, and fall back to defaults', () => {
  expect(clampSetting('focus', '50')).toBe(50);
  expect(clampSetting('focus', 0)).toBe(1);
  expect(clampSetting('focus', 999)).toBe(180);
  expect(clampSetting('short', '')).toBe(5);
  expect(clampSetting('rounds', 'abc')).toBe(4);
  expect(cleanSettings({ focus: 45, short: null })).toEqual({ focus: 45, short: 5, long: 15, rounds: 4 });
});

test('a long break follows every full set of rounds', () => {
  expect([1, 2, 3, 4, 5, 8].map((done) => breakAfter(done, 4))).toEqual(['short', 'short', 'short', 'long', 'short', 'long']);
});

test('time left comes from the end time, even after a long gap between ticks', () => {
  expect(secondsLeft(10_000, 8_500)).toBe(2);
  expect(secondsLeft(10_000, 60_000)).toBe(0);
  expect(formatTime(1500)).toBe('25:00');
  expect(formatTime(61)).toBe('01:01');
});

test('a stored session is used only if every part makes sense', () => {
  const session = { mode: 'focus', totalSeconds: 1500, remaining: 1200, endsAt: 1_800_000_000_000, completedFocusRounds: 1 };
  expect(parseSession(JSON.stringify(session))).toEqual(session);
  expect(parseSession(JSON.stringify({ ...session, endsAt: null }))?.endsAt).toBeNull();
  for (const bad of [null, '', '5', '{}', '{"mode":"nap"}']) expect(parseSession(bad)).toBeNull();
  expect(parseSession(JSON.stringify({ ...session, remaining: 9999 }))).toBeNull();
  expect(parseSession(JSON.stringify({ ...session, totalSeconds: 0 }))).toBeNull();
  expect(parseSession(JSON.stringify({ ...session, endsAt: 'soon' }))).toBeNull();
});
