/* ---------------- Settings storage (localStorage) ----------------
 * Every key starts with "lofi-desk-". Values are JSON, except the theme, which
 * has always been a plain string (getText / setText). Stored data can be old or
 * hand-edited, so callers validate what they read. */
export const store = {
  getText(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setText(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch { /* storage full or blocked: settings just won't persist */ }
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
