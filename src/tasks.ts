/* ---------------- Tasks (persisted in localStorage) ---------------- */
import { byId, closest } from './dom';
import { store } from './store';

interface Task {
  text: string;
  done: boolean;
}

const STORAGE_KEY = 'lofi-desk-tasks';

const taskList = byId('task-list', HTMLUListElement);
const taskInput = byId('task-input', HTMLInputElement);
const addTaskBtn = byId('add-task-btn', HTMLButtonElement);
const clearDoneBtn = byId('clear-done-btn', HTMLButtonElement);

function readTasks(): Task[] {
  const saved = store.get(STORAGE_KEY);
  if (!Array.isArray(saved)) return [];
  return saved
    .filter((item) => typeof item?.text === 'string')
    .map((item) => ({ text: item.text, done: Boolean(item.done) }));
}

let tasks = readTasks();

function commitTasks(): void {
  store.set(STORAGE_KEY, tasks);
  renderTasks();
}

function renderTasks(): void {
  taskList.replaceChildren(...tasks.map((task, i) => {
    const li = document.createElement('li');
    li.dataset.index = String(i);
    li.classList.toggle('done', task.done);

    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'dot';
    dot.setAttribute('aria-label', task.done ? 'Mark as not done' : 'Mark as done');

    const taskText = document.createElement('span');
    taskText.className = 'task-text';
    taskText.textContent = task.text;
    taskText.title = 'Double-click to edit';

    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'del';
    deleteButton.textContent = '✕';
    deleteButton.setAttribute('aria-label', 'Delete task');

    li.append(dot, taskText, deleteButton);
    return li;
  }));

  clearDoneBtn.hidden = !tasks.some((task) => task.done);
}

function startEditing(li: HTMLElement): void {
  const task = tasks[Number(li.dataset.index)];
  const taskText = li.querySelector('.task-text');
  if (!task || !taskText) return;

  const editor = document.createElement('input');
  editor.type = 'text';
  editor.className = 'task-edit';
  editor.value = task.text;
  editor.setAttribute('aria-label', 'Edit task');
  taskText.replaceWith(editor);
  editor.focus();
  editor.select();

  let finished = false;
  const finish = (save: boolean): void => {
    if (finished) return;
    finished = true;
    const text = editor.value.trim();
    if (save && text) task.text = text;
    commitTasks();
  };

  editor.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') finish(true);
    if (event.key === 'Escape') {
      event.stopPropagation();
      finish(false);
    }
  });
  editor.addEventListener('blur', () => finish(true));
}

taskList.addEventListener('click', (event) => {
  const index = Number(closest(event, 'li')?.dataset.index);
  const task = tasks[index];
  if (!task) return;

  if (closest(event, '.del')) tasks.splice(index, 1);
  else if (closest(event, '.dot')) task.done = !task.done;
  else return;
  commitTasks();
});

taskList.addEventListener('dblclick', (event) => {
  const li = closest(event, 'li');
  if (li && closest(event, '.task-text')) startEditing(li);
});

clearDoneBtn.addEventListener('click', () => {
  tasks = tasks.filter((task) => !task.done);
  commitTasks();
});

function addTask(): void {
  const text = taskInput.value.trim();
  if (!text) return;
  tasks.push({ text, done: false });
  taskInput.value = '';
  commitTasks();
}

addTaskBtn.addEventListener('click', addTask);
taskInput.addEventListener('keydown', (event) => { if (event.key === 'Enter') addTask(); });

renderTasks();
