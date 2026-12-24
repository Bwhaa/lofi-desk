/* The stored task list. No page access, so it can be tested on its own. */
export interface Task {
  id: string;
  text: string;
  done: boolean;
}

export function newId(): string {
  // randomUUID only exists on https and localhost.
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

// Accepts older lists without ids. migrated means ids were added, so the list
// should be saved for other tabs to see the same ones.
export function readTaskList(stored: unknown): { tasks: Task[]; migrated: boolean } {
  if (!Array.isArray(stored)) return { tasks: [], migrated: false };
  let migrated = false;
  const seen = new Set<string>();
  const tasks = stored
    .filter((item) => typeof item?.text === 'string')
    .map((item): Task => {
      let id = item.id;
      if (typeof id !== 'string' || !id || seen.has(id)) {
        id = newId();
        migrated = true;
      }
      seen.add(id);
      return { id, text: item.text, done: Boolean(item.done) };
    });
  return { tasks, migrated };
}
