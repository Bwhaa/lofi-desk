import { expect, test } from 'vitest';
import { type PlaylistState, pickNext } from './playlist-rules';

const state = (changes: Partial<PlaylistState>): PlaylistState =>
  ({ count: 3, current: 0, shuffle: false, repeat: true, played: new Set(), ...changes });

test('in order: wraps with repeat, stops at the end without it', () => {
  expect(pickNext(state({ current: 0 }), true)?.index).toBe(1);
  expect(pickNext(state({ current: 2 }), true)?.index).toBe(0);
  expect(pickNext(state({ current: 2, repeat: false }), true)).toBeNull();
  expect(pickNext(state({ current: 2, repeat: false }), false)?.index).toBe(0);
});

test('shuffle plays every track once before starting a new round', () => {
  const played = new Set([0]);
  let current = 0;
  for (let i = 0; i < 4; i++) {
    const next = pickNext(state({ count: 5, current, shuffle: true, played }), true);
    expect(next?.newRound).toBe(false);
    current = next?.index ?? -1;
    expect(played.has(current)).toBe(false);
    played.add(current);
  }
  expect(pickNext(state({ count: 5, current, shuffle: true, played }), true)?.newRound).toBe(true);
});

test('shuffle with repeat off stops when everything has played', () => {
  expect(pickNext(state({ current: 2, shuffle: true, repeat: false, played: new Set([0, 1, 2]) }), true)).toBeNull();
  expect(pickNext(state({ count: 1, shuffle: true, repeat: false, played: new Set([0]) }), true)).toBeNull();
});

test('one track or none', () => {
  expect(pickNext(state({ count: 1, shuffle: true, played: new Set([0]) }), true)?.index).toBe(0);
  expect(pickNext(state({ count: 0, current: -1 }), false)).toBeNull();
});
