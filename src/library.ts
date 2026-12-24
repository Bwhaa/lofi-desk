/* ---------------- The visitor's own files (music, backgrounds) ----------------
 * Files are kept in this browser's IndexedDB and are never uploaded. If the
 * browser blocks storage, they are kept in memory until the page closes. */
export interface LibraryFile {
  name: string;
  url: string;
}

export interface SaveResult {
  // Names as stored; a name can change ("song (2).mp3") if it was taken.
  saved: string[];
  failed: string[];
  outOfSpace: boolean;
}

export interface MediaLibrary {
  list(): Promise<LibraryFile[]>;
  save(files: File[]): Promise<SaveResult>;
  remove(name: string): Promise<void>;
}

// Where the files live. add() rejects with a ConstraintError if the name is taken.
export interface FileStorage {
  entries(): Promise<[name: string, blob: Blob][]>;
  get(name: string): Promise<Blob | undefined>;
  add(name: string, blob: Blob): Promise<void>;
  delete(name: string): Promise<void>;
}

export const AUDIO_FILES = /\.(mp3|wav|m4a|aac|ogg)$/i;
export const BACKGROUND_FILES = /\.(jpe?g|png|webp|gif|avif|mp4|webm)$/i;

/* ----- Storage ----- */
type StoreName = 'music' | 'backgrounds';

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

let database: Promise<IDBDatabase | null> | undefined;

// Resolves to null when the browser blocks IndexedDB (some private windows).
function openDatabase(): Promise<IDBDatabase | null> {
  return database ??= new Promise((resolve) => {
    try {
      const open = indexedDB.open('lofi-desk', 1);
      open.onupgradeneeded = () => {
        open.result.createObjectStore('music');
        open.result.createObjectStore('backgrounds');
      };
      open.onsuccess = () => {
        open.result.onversionchange = () => open.result.close();
        resolve(open.result);
      };
      open.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function storageIsAvailable(): Promise<boolean> {
  return (await openDatabase()) !== null;
}

export function memoryStorage(): FileStorage {
  const files = new Map<string, Blob>();
  return {
    entries: async () => [...files],
    get: async (name) => files.get(name),
    async add(name, blob) {
      if (files.has(name)) throw new DOMException('Name is taken', 'ConstraintError');
      files.set(name, blob);
    },
    async delete(name) { files.delete(name); },
  };
}

function databaseStorage(db: IDBDatabase, storeName: StoreName): FileStorage {
  const readStore = () => db.transaction(storeName).objectStore(storeName);
  // Resolves only once the change is committed; a full disk can fail as late as that.
  const write = (change: (store: IDBObjectStore) => void) => new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readwrite');
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
    change(transaction.objectStore(storeName));
  });

  return {
    async entries() {
      const store = readStore();
      const [names, blobs] = await Promise.all([request(store.getAllKeys()), request<Blob[]>(store.getAll())]);
      return blobs.map((blob, i) => [String(names[i]), blob]);
    },
    get: (name) => request<Blob | undefined>(readStore().get(name)),
    async add(name, blob) {
      await write((store) => { store.add(blob, name); });
      // Ask the browser not to clear the files when the disk runs low.
      void navigator.storage?.persist?.().catch(() => undefined);
    },
    delete: (name) => write((store) => { store.delete(name); }),
  };
}

/* ----- Names and duplicates ----- */
const COMPARE_CHUNK = 4 * 1024 * 1024;

// Compares in chunks so two large videos are never fully in memory.
export async function sameContent(a: Blob, b: Blob): Promise<boolean> {
  if (a.size !== b.size) return false;
  const chunk = async (blob: Blob, start: number) =>
    new Uint8Array(await blob.slice(start, start + COMPARE_CHUNK).arrayBuffer());

  for (let start = 0; start < a.size; start += COMPARE_CHUNK) {
    const [chunkA, chunkB] = await Promise.all([chunk(a, start), chunk(b, start)]);
    if (chunkA.some((byte, i) => byte !== chunkB[i])) return false;
  }
  return true;
}

// Picks a name without overwriting a different file: "song.mp3" -> "song (2).mp3".
// exists means an identical file is already stored under that name.
async function resolveName(file: File, storage: FileStorage): Promise<{ name: string; exists: boolean }> {
  const dot = file.name.lastIndexOf('.');
  const base = dot > 0 ? file.name.slice(0, dot) : file.name;
  const extension = dot > 0 ? file.name.slice(dot) : '';

  for (let n = 1; ; n++) {
    const name = n === 1 ? file.name : `${base} (${n})${extension}`;
    const existing = await storage.get(name);
    if (!existing) return { name, exists: false };
    if (await sameContent(file, existing)) return { name, exists: true };
  }
}

function hasName(error: unknown, name: string): boolean {
  return error instanceof DOMException && error.name === name;
}

async function saveFile(file: File, storage: FileStorage): Promise<string> {
  for (;;) {
    // Compared before the write starts: a database write can't wait for other work.
    const { name, exists } = await resolveName(file, storage);
    if (exists) return name;
    try {
      await storage.add(name, file);
      return name;
    } catch (error) {
      // Another tab took the name in the meantime: choose again.
      if (!hasName(error, 'ConstraintError')) throw error;
    }
  }
}

/* ----- Library ----- */
export function createLibrary(pattern: RegExp, getStorage: () => Promise<FileStorage>): MediaLibrary {
  // One URL per file, reused by every list() call and released when the file goes.
  const urls = new Map<string, string>();
  let storagePromise: Promise<FileStorage> | undefined;
  const storage = () => storagePromise ??= getStorage();

  function releaseUrl(name: string): void {
    const url = urls.get(name);
    if (url) URL.revokeObjectURL(url);
    urls.delete(name);
  }

  return {
    async list() {
      const entries = await (await storage()).entries();
      const names = new Set(entries.map(([name]) => name));
      [...urls.keys()].filter((name) => !names.has(name)).forEach(releaseUrl);

      return entries
        .map(([name, blob]) => {
          const url = urls.get(name) ?? URL.createObjectURL(blob);
          urls.set(name, url);
          return { name, url };
        })
        .sort((a, b) => a.name.localeCompare(b.name));
    },
    async save(files) {
      const result: SaveResult = { saved: [], failed: [], outOfSpace: false };
      for (const file of files) {
        if (!pattern.test(file.name)) {
          result.failed.push(file.name);
          continue;
        }
        try {
          result.saved.push(await saveFile(file, await storage()));
        } catch (error) {
          result.failed.push(file.name);
          if (hasName(error, 'QuotaExceededError')) result.outOfSpace = true;
        }
      }
      return result;
    },
    async remove(name) {
      await (await storage()).delete(name);
      releaseUrl(name);
    },
  };
}

export function browserLibrary(pattern: RegExp, storeName: StoreName): MediaLibrary {
  return createLibrary(pattern, async () => {
    const db = await openDatabase();
    return db ? databaseStorage(db, storeName) : memoryStorage();
  });
}

// A sentence for the visitor, or null when every file was saved.
export function describeFailure({ failed, outOfSpace }: SaveResult): string | null {
  if (!failed.length) return null;
  const what = failed.length === 1 ? `“${failed[0]}”` : `${failed.length} files`;
  return outOfSpace
    ? `Not enough browser storage for ${what}. Remove some files and try again.`
    : `Couldn’t add ${what}. The file type may not be supported.`;
}
