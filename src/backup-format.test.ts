import { expect, test } from 'vitest';
import { parseBackup, serializeBackup } from './backup-format';

test('a backup comes back exactly as saved', () => {
  const data = { 'lofi-desk-theme': 'midnight', 'lofi-desk-tasks': '[{"text":"อ่านหนังสือ","done":false}]' };
  expect(parseBackup(serializeBackup(data, '2026-12-24T00:00:00Z'))).toEqual(data);
});

test('unknown keys and non-text values are dropped', () => {
  const file = JSON.stringify({ app: 'lofi-desk', version: 1, data: { 'lofi-desk-theme': 'cream', 'lofi-desk-volume': 5, other: 'x' } });
  expect(parseBackup(file)).toEqual({ 'lofi-desk-theme': 'cream' });
});

test.each(['', 'null', '[]', '{}', '{"app":"lofi-desk","version":1}', '{"app":"lofi-desk","version":2,"data":{"lofi-desk-theme":"x"}}', '{"app":"other","version":1,"data":{"lofi-desk-theme":"x"}}'])(
  'rejects %s',
  (text) => { expect(parseBackup(text)).toBeNull(); },
);
