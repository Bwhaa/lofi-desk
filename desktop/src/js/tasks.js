/* ---------------- Tasks (persisted in localStorage) ---------------- */
const STORAGE_KEY = 'lofi-desk-tasks';
const savedTasks = store.get(STORAGE_KEY, []);
let tasks = Array.isArray(savedTasks) ? savedTasks : [];

const taskList = document.getElementById('task-list');
const taskInput = document.getElementById('task-input');
const addTaskBtn = document.getElementById('add-task-btn');
const clearDoneBtn = document.getElementById('clear-done-btn');

function commitTasks() {
  store.set(STORAGE_KEY, tasks);
  renderTasks();
}

function renderTasks() {
  taskList.replaceChildren(...tasks.map((t, i) => {
    const li = document.createElement('li');
    li.dataset.index = String(i);
    li.classList.toggle('done', Boolean(t.done));

    const dot = document.createElement('button');
    const taskText = document.createElement('span');
    const deleteButton = document.createElement('button');
    dot.type = 'button';
    dot.className = 'dot';
    dot.setAttribute('aria-label', t.done ? 'Mark as not done' : 'Mark as done');
    taskText.className = 'task-text';
    taskText.textContent = String(t.text || '');
    taskText.title = 'Double-click to edit';
    deleteButton.type = 'button';
    deleteButton.className = 'del';
    deleteButton.textContent = '✕';
    deleteButton.setAttribute('aria-label', 'Delete task');
    li.append(dot, taskText, deleteButton);
    return li;
  }));

  clearDoneBtn.hidden = !tasks.some((t) => t.done);
}

function startEditing(li) {
  const i = Number(li.dataset.index);
  const taskText = li.querySelector('.task-text');
  const editor = document.createElement('input');
  editor.type = 'text';
  editor.className = 'task-edit';
  editor.value = tasks[i].text;
  editor.setAttribute('aria-label', 'Edit task');
  taskText.replaceWith(editor);
  editor.focus();
  editor.select();

  let finished = false;
  const finish = (save) => {
    if (finished) return;
    finished = true;
    const text = editor.value.trim();
    if (save && text) tasks[i].text = text;
    commitTasks();
  };

  editor.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') finish(true);
    if (e.key === 'Escape') {
      e.stopPropagation();
      finish(false);
    }
  });
  editor.addEventListener('blur', () => finish(true));
}

taskList.addEventListener('click', (e) => {
  const li = e.target.closest('li');
  if (!li) return;
  const i = Number(li.dataset.index);

  if (e.target.closest('.del')) {
    tasks.splice(i, 1);
  } else if (e.target.closest('.dot')) {
    tasks[i].done = !tasks[i].done;
  } else {
    return;
  }
  commitTasks();
});

taskList.addEventListener('dblclick', (e) => {
  const li = e.target.closest('li');
  if (li && e.target.closest('.task-text')) startEditing(li);
});

clearDoneBtn.addEventListener('click', () => {
  tasks = tasks.filter((t) => !t.done);
  commitTasks();
});

function addTask() {
  const val = taskInput.value.trim();
  if (!val) return;
  tasks.push({ text: val, done: false });
  taskInput.value = '';
  commitTasks();
}

addTaskBtn.addEventListener('click', addTask);
taskInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') addTask(); });

renderTasks();
