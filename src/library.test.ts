import { expect, test } from 'vitest';
import { AUDIO_FILES, createMemoryLibrary } from './library';

test('identical files are stored once; a different file with the same name gets a number', async () => {
  const library = createMemoryLibrary(AUDIO_FILES);
  expect(await library.save([new File(['aaa'], 'song.mp3')])).toEqual(['song.mp3']);
  expect(await library.save([new File(['aaa'], 'song.mp3')])).toEqual(['song.mp3']);
  expect(await library.save([new File(['bbb'], 'song.mp3')])).toEqual(['song (2).mp3']);
  expect((await library.list()).map((file) => file.name)).toEqual(['song (2).mp3', 'song.mp3']);
});

test('other file types are ignored and files can be removed', async () => {
  const library = createMemoryLibrary(AUDIO_FILES);
  expect(await library.save([new File(['x'], 'notes.txt'), new File(['a'], 'a.ogg')])).toEqual(['a.ogg']);
  await library.remove('a.ogg');
  expect(await library.list()).toEqual([]);
});
