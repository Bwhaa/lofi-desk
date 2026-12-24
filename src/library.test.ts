import { expect, test } from 'vitest';
import { AUDIO_FILES, type FileStorage, createLibrary, describeFailure, memoryStorage } from './library';

const musicLibrary = (storage: FileStorage = memoryStorage()) => createLibrary(AUDIO_FILES, async () => storage);
const names = async (library: ReturnType<typeof musicLibrary>) => (await library.list()).map((file) => file.name);

test('identical files are stored once; a different file with the same name gets a number', async () => {
  const library = musicLibrary();
  expect((await library.save([new File(['aaa'], 'song.mp3')])).saved).toEqual(['song.mp3']);
  expect((await library.save([new File(['aaa'], 'song.mp3')])).saved).toEqual(['song.mp3']);
  expect((await library.save([new File(['bbb'], 'song.mp3')])).saved).toEqual(['song (2).mp3']);
  expect((await names(library)).sort()).toEqual(['song (2).mp3', 'song.mp3']);
});

test('one bad file does not stop the others', async () => {
  const library = musicLibrary();
  const result = await library.save([new File(['x'], 'notes.txt'), new File(['a'], 'a.ogg')]);
  expect(result).toEqual({ saved: ['a.ogg'], failed: ['notes.txt'], outOfSpace: false });
  expect(describeFailure(result)).toContain('notes.txt');
  await library.remove('a.ogg');
  expect(await names(library)).toEqual([]);
});

test('a full disk is reported as such', async () => {
  const full: FileStorage = {
    ...memoryStorage(),
    add: async () => { throw new DOMException('full', 'QuotaExceededError'); },
  };
  const result = await musicLibrary(full).save([new File(['a'], 'a.mp3')]);
  expect(result.outOfSpace).toBe(true);
  expect(describeFailure(result)).toContain('storage');
});

test('if another tab takes the name while saving, a new name is chosen', async () => {
  const storage = memoryStorage();
  let raced = false;
  const racing: FileStorage = {
    ...storage,
    async add(name, blob) {
      if (!raced) {
        raced = true;
        await storage.add(name, new Blob(['other tab']));
      }
      await storage.add(name, blob);
    },
  };
  expect((await musicLibrary(racing).save([new File(['mine'], 'a.mp3')])).saved).toEqual(['a (2).mp3']);
});

test('a file keeps the same URL every time the list is read', async () => {
  const library = musicLibrary();
  await library.save([new File(['a'], 'a.mp3')]);
  const [first] = await library.list();
  await library.save([new File(['b'], 'b.mp3')]);
  expect((await library.list())[0]?.url).toBe(first?.url);
});
