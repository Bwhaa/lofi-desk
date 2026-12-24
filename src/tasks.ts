/* ---------------- Tasks (persisted in localStorage) ----------------
 * Every change starts from the stored list, not from what is on screen, so two
 * open tabs don't overwrite each other's tasks. */
import { byId, closest } from './dom';
import { store } from './store';
import { type Task, newId, readTaskList } from './task-data';

const STORAGE_KEY = 'lofi-desk-tasks';

const taskList = byId('task-list', HTMLUListElement);
const taskInput = byId('task-input', HTMLInputElement);
const addTaskBtn = byId('add-task-btn', HTMLButtonElement);
const clearDoneBtn = byId('clear-done-btn', HTMLButtonElement);

let editing = false;

function readTasks(): Task[] {
  const { tasks, migrated } = readTaskList(store.get(STORAGE_KEY));
  if (migrated) store.set(STORAGE_KEY, tasks);
  return tasks;
}

function changeTasks(change: (tasks: Task[]) => Task[]): void {
  store.set(STORAGE_KEY, change(readTasks()));
  renderTasks();
}

function changeTask(id: string, changes: Partial<Task>): void {
  changeTasks((tasks) => tasks.map((task) => (task.id === id ? { ...task, ...changes } : task)));
}

function createButton(className: string, text: string, label: string): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.textContent = text;
  button.setAttribute('aria-label', label);
  return button;
}

function renderTasks(): void {
  // Keep keyboard focus on the same button of the same task.
  const focused = document.activeElement;
  const focusedId = focused?.closest<HTMLElement>('#task-list li')?.dataset.id;
  const focusedClass = focused?.classList[0];

  const tasks = readTasks();
  taskList.replaceChildren(...tasks.map((task) => {
    const li = document.createElement('li');
    li.dataset.id = task.id;
    li.classList.toggle('done', task.done);

    const dot = createButton('dot', '', `Done: ${task.text}`);
    dot.setAttribute('aria-pressed', String(task.done));

    const taskText = document.createElement('span');
    taskText.className = 'task-text';
    taskText.textContent = task.text;
    taskText.title = 'Double-click to edit';

    li.append(
      dot,
      taskText,
      createButton('edit', '✎', `Edit: ${task.text}`),
      createButton('del', '✕', `Delete: ${task.text}`),
    );
    return li;
  }));
  clearDoneBtn.hidden = !tasks.some((task) => task.done);

  if (focusedId && focusedClass) {
    const row = [...taskList.children].find((li) => (li as HTMLElement).dataset.id === focusedId);
    (row?.querySelector<HTMLElement>(`.${focusedClass}`) ?? taskInput).focus({ preventScroll: true });
  }
}

function startEditing(li: HTMLElement): void {
  const id = li.dataset.id;
  const taskText = li.querySelector('.task-text');
  if (!id || !taskText || editing) return;
  editing = true;

  const editor = document.createElement('input');
  editor.type = 'text';
  editor.className = 'task-edit';
  editor.value = taskText.textContent ?? '';
  editor.setAttribute('aria-label', 'Edit task');
  taskText.replaceWith(editor);
  editor.focus();
  editor.select();

  const finish = (save: boolean): void => {
    if (!editing) return;
    editing = false;
    const text = editor.value.trim();
    if (save && text) changeTask(id, { text });
    else renderTasks();
  };

  editor.addEventListener('keydown', (event) => {
    // Enter also confirms a word in some input methods; don't end the edit then.
    if (event.key === 'Enter' && !event.isComposing) finish(true);
    if (event.key === 'Escape') {
      event.stopPropagation();
      finish(false);
    }
  });
  editor.addEventListener('blur', () => finish(true));
}

taskList.addEventListener('click', (event) => {
  const li = closest(event, 'li');
  const id = li?.dataset.id;
  if (!li || !id) return;

  if (closest(event, '.del')) changeTasks((tasks) => tasks.filter((task) => task.id !== id));
  else if (closest(event, '.dot')) changeTask(id, { done: !li.classList.contains('done') });
  else if (closest(event, '.edit')) startEditing(li);
});

taskList.addEventListener('dblclick', (event) => {
  const li = closest(event, 'li');
  if (li && closest(event, '.task-text')) startEditing(li);
});

clearDoneBtn.addEventListener('click', () => changeTasks((tasks) => tasks.filter((task) => !task.done)));

function addTask(): void {
  const text = taskInput.value.trim();
  if (!text) return;
  taskInput.value = '';
  changeTasks((tasks) => [...tasks, { id: newId(), text, done: false }]);
}

addTaskBtn.addEventListener('click', addTask);
taskInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.isComposing) addTask();
});

// Another tab changed the list. key is null when all storage was cleared.
window.addEventListener('storage', (event) => {
  if ((event.key === STORAGE_KEY || event.key === null) && !editing) renderTasks();
});

renderTasks();
