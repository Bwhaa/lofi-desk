import { expect, test } from 'vitest';
import { isYouTubeRef, parseYouTubeLink } from './youtube-link';

const ID = 'lTRiuFIWV54';

test.each([
  ID,
  `https://www.youtube.com/watch?v=${ID}`,
  `youtube.com/watch?v=${ID}&t=10s`,
  `https://youtu.be/${ID}?si=abc`,
  `https://m.youtube.com/live/${ID}`,
  `https://www.youtube.com/shorts/${ID}`,
  `https://www.youtube-nocookie.com/embed/${ID}`,
  `https://www.youtube.com/watch?v=${ID}&list=PL12345`,
])('reads the video from %s', (link) => {
  expect(parseYouTubeLink(link)).toEqual({ kind: 'video', id: ID });
});

test('reads a playlist link', () => {
  expect(parseYouTubeLink('https://www.youtube.com/playlist?list=PL12345')).toEqual({ kind: 'playlist', id: 'PL12345' });
});

test('reads a playlist embed link', () => {
  expect(parseYouTubeLink('https://www.youtube.com/embed/videoseries?list=PL12345')).toEqual({ kind: 'playlist', id: 'PL12345' });
});

test.each(['', 'hello world', 'https://www.youtube.com/embed/live_stream?channel=UC12345', `https://www.youtube.com/live/${ID}toolong`, `https://example.com/watch?v=${ID}`, `https://youtube.com.evil.test/watch?v=${ID}`, 'https://youtube.com/'])(
  'rejects "%s"',
  (link) => { expect(parseYouTubeLink(link)).toBeNull(); },
);

test('stored items with a bad id or kind are not trusted', () => {
  expect(isYouTubeRef({ kind: 'video', id: ID })).toBe(true);
  expect(isYouTubeRef({ kind: 'video', id: 'javascript:1' })).toBe(false);
  expect(isYouTubeRef({ kind: 'other', id: ID })).toBe(false);
  expect(isYouTubeRef(null)).toBe(false);
});
