/* ---------------- The visitor's own files (music, backgrounds) ----------------
 * Files stay in this browser and are never uploaded.
 *
 * TODO (plan step 3): this version keeps files in memory, so they are gone after
 * a reload. IndexedDB replaces createMemoryLibrary behind the same interface. */
export interface LibraryFile {
  name: string;
  url: string;
}

export interface MediaLibrary {
  list(): Promise<LibraryFile[]>;
  // Returns the saved names; a name can change ("song (2).mp3") if it was taken.
  save(files: File[]): Promise<string[]>;
  remove(name: string): Promise<void>;
}

export const AUDIO_FILES = /\.(mp3|wav|m4a|aac|ogg)$/i;
export const BACKGROUND_FILES = /\.(jpe?g|png|webp|gif|avif|mp4|webm)$/i;

const COMPARE_CHUNK = 4 * 1024 * 1024;

// Compares in chunks so two large videos are never fully in memory.
export async function sameContent(a: Blob, b: Blob): Promise<boolean> {
  if (a.size !== b.size) return false;
  for (let start = 0; start < a.size; start += COMPARE_CHUNK) {
    const [chunkA, chunkB] = await Promise.all(
      [a, b].map(async (blob) => new Uint8Array(await blob.slice(start, start + COMPARE_CHUNK).arrayBuffer())),
    ) as [Uint8Array, Uint8Array];
    if (chunkA.some((byte, i) => byte !== chunkB[i])) return false;
  }
  return true;
}

// Picks a name without overwriting a different file: "song.mp3" -> "song (2).mp3".
// exists means an identical file is already stored under that name.
export async function resolveName(
  file: File,
  findExisting: (name: string) => Promise<Blob | undefined>,
): Promise<{ name: string; exists: boolean }> {
  const dot = file.name.lastIndexOf('.');
  const base = dot > 0 ? file.name.slice(0, dot) : file.name;
  const extension = dot > 0 ? file.name.slice(dot) : '';

  for (let n = 1; ; n++) {
    const name = n === 1 ? file.name : `${base} (${n})${extension}`;
    const existing = await findExisting(name);
    if (!existing) return { name, exists: false };
    if (await sameContent(file, existing)) return { name, exists: true };
  }
}

export function createMemoryLibrary(pattern: RegExp): MediaLibrary {
  const files = new Map<string, { blob: Blob; url: string }>();

  return {
    async list() {
      return [...files]
        .map(([name, { url }]) => ({ name, url }))
        .sort((a, b) => a.name.localeCompare(b.name));
    },
    async save(newFiles) {
      const savedNames: string[] = [];
      for (const file of newFiles.filter((candidate) => pattern.test(candidate.name))) {
        const { name, exists } = await resolveName(file, async (candidate) => files.get(candidate)?.blob);
        if (!exists) files.set(name, { blob: file, url: URL.createObjectURL(file) });
        savedNames.push(name);
      }
      return savedNames;
    },
    async remove(name) {
      const file = files.get(name);
      if (!file) return;
      URL.revokeObjectURL(file.url);
      files.delete(name);
    },
  };
}
