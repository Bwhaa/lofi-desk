/* The settings and tasks backup file. Values are copied exactly as stored. */
export const BACKUP_KEYS = [
  'lofi-desk-tasks',
  'lofi-desk-timer',
  'lofi-desk-theme',
  'lofi-desk-music',
  'lofi-desk-background',
  'lofi-desk-source',
  'lofi-desk-volume',
  'lofi-desk-youtube',
] as const;

export type BackupKey = (typeof BACKUP_KEYS)[number];
export type BackupData = Partial<Record<BackupKey, string>>;

export function serializeBackup(data: BackupData, exportedAt: string): string {
  return JSON.stringify({ app: 'lofi-desk', version: 1, exportedAt, data }, null, 2);
}

// Keeps only the known keys with text values; null if this isn't a Lofi Desk backup.
export function parseBackup(text: string): BackupData | null {
  let file: { app?: unknown; version?: unknown; data?: Record<string, unknown> } | null;
  try {
    file = JSON.parse(text);
  } catch {
    return null;
  }
  if (file?.app !== 'lofi-desk' || file.version !== 1 || typeof file.data !== 'object' || !file.data) return null;

  const data: BackupData = {};
  for (const key of BACKUP_KEYS) {
    const value = file.data[key];
    if (typeof value === 'string') data[key] = value;
  }
  return Object.keys(data).length ? data : null;
}
