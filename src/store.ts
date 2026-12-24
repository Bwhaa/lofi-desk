/* ---------------- Settings storage (localStorage) ----------------
 * Every key starts with "lofi-desk-". Values are JSON, except the theme, which
 * has always been a plain string (getText / setText). Stored data can be old or
 * hand-edited, so callers validate what they read. If the browser blocks storage
 * or it is full, values are kept in memory until the page closes. */
const unsaved = new Map<string, string>();

export const store = {
  getText(key: string): string | null {
    const pending = unsaved.get(key);
    if (pending !== undefined) return pending;
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setText(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
      unsaved.delete(key);
    } catch {
      unsaved.set(key, value);
    }
  },
  get(key: string): unknown {
    const raw = this.getText(key);
    if (raw === null) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },
  // For settings objects: {} when nothing usable is stored.
  getObject(key: string): Record<string, unknown> {
    const value = this.get(key);
    return typeof value === 'object' && value !== null && !Array.isArray(value)
      ? value as Record<string, unknown>
      : {};
  },
  set(key: string, value: unknown): void {
    this.setText(key, JSON.stringify(value));
  },
};
