/* ---------------- Export / import, and the storage note in Settings ---------------- */
import { BACKUP_KEYS, type BackupData, parseBackup, serializeBackup } from './backup-format';
import { byId } from './dom';
import { storageIsAvailable } from './library';
import { store } from './store';

const exportBtn = byId('export-btn', HTMLButtonElement);
const importBtn = byId('import-btn', HTMLButtonElement);
const importInput = byId('import-input', HTMLInputElement);
const backupStatus = byId('backup-status', HTMLElement);
const storageNote = byId('storage-note', HTMLElement);

function exportBackup(): void {
  const data: BackupData = {};
  for (const key of BACKUP_KEYS) {
    const value = store.getText(key);
    if (value !== null) data[key] = value;
  }

  const now = new Date();
  const url = URL.createObjectURL(new Blob([serializeBackup(data, now.toISOString())], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `lofi-desk-backup-${now.toISOString().slice(0, 10)}.json`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  backupStatus.textContent = 'Backup saved to your downloads. Music and background files are not included.';
}

async function importBackup(file: File): Promise<void> {
  const data = parseBackup(await file.text());
  if (!data) {
    backupStatus.textContent = 'That file isn’t a Lofi Desk backup.';
    return;
  }
  if (!window.confirm('Replace the tasks and settings in this browser with the ones from the backup?')) return;
  BACKUP_KEYS.forEach((key) => {
    const value = data[key];
    if (value !== undefined) store.setText(key, value);
  });
  // Every module reads its settings when the page loads.
  location.reload();
}

export async function updateStorageNote(): Promise<void> {
  if (!await storageIsAvailable()) {
    storageNote.textContent = 'This browser is blocking storage, so added files disappear when you close the page.';
    return;
  }
  const estimate = await navigator.storage?.estimate?.().catch(() => null);
  const usage = estimate?.usage ?? 0;
  const size = usage >= 1e6 ? ` Using about ${Math.round(usage / 1e6)} MB.` : '';
  storageNote.textContent = `Your tasks, settings and files are kept only in this browser and are never uploaded.${size}`;
}

exportBtn.addEventListener('click', exportBackup);
importBtn.addEventListener('click', () => importInput.click());
importInput.addEventListener('change', () => {
  const file = importInput.files?.[0];
  importInput.value = '';
  if (file) void importBackup(file);
});
