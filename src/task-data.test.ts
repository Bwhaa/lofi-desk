import { expect, test } from 'vitest';
import { readTaskList } from './task-data';

test('older tasks get ids and keep their text and state', () => {
  const { tasks, migrated } = readTaskList([{ text: 'a', done: true }, { text: 'b' }]);
  expect(migrated).toBe(true);
  expect(tasks.map(({ text, done }) => ({ text, done }))).toEqual([{ text: 'a', done: true }, { text: 'b', done: false }]);
  expect(new Set(tasks.map((task) => task.id)).size).toBe(2);
  expect(readTaskList(tasks)).toEqual({ tasks, migrated: false });
});

test('damaged data is dropped, repeated ids are replaced', () => {
  expect(readTaskList('x').tasks).toEqual([]);
  expect(readTaskList([null, 5, { text: 1 }]).tasks).toEqual([]);
  const { tasks } = readTaskList([{ id: '1', text: 'a' }, { id: '1', text: 'b' }]);
  expect(tasks[0]?.id).not.toBe(tasks[1]?.id);
});
