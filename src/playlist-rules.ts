/* What plays next. No page access, so it can be tested on its own. */
export interface PlaylistState {
  count: number;
  current: number;
  shuffle: boolean;
  // false for "repeat off": playback stops once every track has played.
  repeat: boolean;
  // Tracks already played in this shuffle round.
  played: ReadonlySet<number>;
}

export interface NextTrack {
  index: number;
  // Every track has played, so a new shuffle round starts.
  newRound: boolean;
}

// ended: the track finished by itself, as opposed to the visitor pressing next.
// Returns null when playback should stop.
export function pickNext(state: PlaylistState, ended: boolean, random: () => number = Math.random): NextTrack | null {
  const { count, current, shuffle, repeat, played } = state;
  if (!count) return null;
  const mayWrap = repeat || !ended;

  if (!shuffle) {
    const next = current + 1;
    if (next < count) return { index: next, newRound: false };
    return mayWrap ? { index: 0, newRound: false } : null;
  }

  const others = Array.from({ length: count }, (_, i) => i).filter((i) => i !== current);
  const unplayed = others.filter((i) => !played.has(i));
  if (!unplayed.length && !mayWrap) return null;
  const choices = unplayed.length ? unplayed : others;
  return {
    index: choices[Math.floor(random() * choices.length)] ?? current,
    newRound: !unplayed.length,
  };
}
