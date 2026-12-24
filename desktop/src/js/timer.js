/* ---------------- Timer ---------------- */
const TIMER_SETTINGS_KEY = 'lofi-desk-timer';
const DEFAULT_TIMER_SETTINGS = { focus: 25, short: 5, long: 15, rounds: 4 };
const TIMER_LIMITS = { focus: [1, 180], short: [1, 60], long: [1, 120], rounds: [1, 12] };
const MODES = {
  focus: { label: 'time to focus', tab: 'Focus', minutes: 25 },
  short: { label: 'short break', tab: 'Short break', minutes: 5 },
  long:  { label: 'long break', tab: 'Long break', minutes: 15 },
};
let timerSettings = { ...DEFAULT_TIMER_SETTINGS, ...store.get(TIMER_SETTINGS_KEY, {}) };
const CIRCUMFERENCE = 2 * Math.PI * 130;

let currentMode = 'focus';
let totalSeconds = MODES.focus.minutes * 60;
let remaining = totalSeconds;
let endsAt = 0;
let intervalId = null;
let completedFocusRounds = 0;

const display = document.getElementById('timer-display');
const statusEl = document.getElementById('timer-status');
const ring = document.getElementById('ring-fg');
const startBtn = document.getElementById('start-btn');
const resetBtn = document.getElementById('reset-btn');
const modeTabs = document.getElementById('mode-tabs');

ring.setAttribute('stroke-dasharray', CIRCUMFERENCE.toFixed(1));

function formatTime(s) {
  const m = Math.floor(s / 60).toString().padStart(2, '0');
  const sec = (s % 60).toString().padStart(2, '0');
  return m + ':' + sec;
}

function currentRound() {
  return (completedFocusRounds % timerSettings.rounds) + 1;
}

function runningLabel() {
  return currentMode === 'focus'
    ? `${MODES.focus.label} · round ${currentRound()}/${timerSettings.rounds}`
    : MODES[currentMode].label;
}

function renderTimer() {
  display.textContent = formatTime(remaining);
  const progress = 1 - remaining / totalSeconds;
  ring.setAttribute('stroke-dashoffset', (CIRCUMFERENCE * progress).toFixed(1));
}

function stopTimer(status) {
  clearInterval(intervalId);
  intervalId = null;
  startBtn.textContent = 'Start';
  statusEl.textContent = status;
}

function setMode(mode, status = 'ready when you are') {
  currentMode = mode;
  totalSeconds = MODES[mode].minutes * 60;
  remaining = totalSeconds;
  stopTimer(status);
  [...modeTabs.children].forEach(btn => btn.classList.toggle('active', btn.dataset.mode === mode));
  renderTimer();
}

/* ----- Session complete: chime + notification ----- */
let audioCtx = null;

function playChime() {
  try {
    audioCtx = audioCtx || new AudioContext();
    const start = audioCtx.currentTime;
    // Three soft rising notes (C6, E6, G6).
    [1046.5, 1318.5, 1568].forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      const t = start + i * 0.22;
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + 1);
    });
  } catch (e) { /* audio unavailable: the notification still shows */ }
}

function notify(title, body) {
  if (!('Notification' in window)) return;
  try {
    const notification = new Notification(title, { body, silent: true });
    notification.onclick = () => window.focus();
  } catch (e) { /* notifications unavailable */ }
}

function completeSession() {
  playChime();

  if (currentMode === 'focus') {
    completedFocusRounds++;
    const next = completedFocusRounds % timerSettings.rounds === 0 ? 'long' : 'short';
    notify('Focus session done', `Time for a ${MODES[next].label} (${MODES[next].minutes} min).`);
    setMode(next, `focus done · start your ${MODES[next].label}`);
  } else {
    notify('Break is over', 'Ready for the next focus session?');
    setMode('focus', `break over · round ${currentRound()}/${timerSettings.rounds} up next`);
  }
}

// Count down against a fixed end time: setInterval is throttled while the window
// is minimized, so decrementing once per tick would make the timer run slow.
function tick() {
  remaining = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
  renderTimer();
  if (remaining === 0) completeSession();
}

startBtn.addEventListener('click', () => {
  if (intervalId) {
    stopTimer('paused');
    return;
  }
  endsAt = Date.now() + remaining * 1000;
  startBtn.textContent = 'Pause';
  statusEl.textContent = runningLabel();
  intervalId = setInterval(tick, 250);
});

resetBtn.addEventListener('click', () => setMode(currentMode));

modeTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (btn) setMode(btn.dataset.mode);
});

/* ----- Timer settings (Settings panel) ----- */
const timerSettingsForm = document.getElementById('timer-settings');
const timerDefaultsBtn = document.getElementById('timer-defaults-btn');

function clampSetting(name, value) {
  const [min, max] = TIMER_LIMITS[name];
  const number = Math.round(Number(value));
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : DEFAULT_TIMER_SETTINGS[name];
}

function applyTimerSettings() {
  Object.keys(TIMER_LIMITS).forEach((name) => {
    timerSettings[name] = clampSetting(name, timerSettings[name]);
    timerSettingsForm.elements[name].value = timerSettings[name];
  });
  Object.keys(MODES).forEach((mode) => { MODES[mode].minutes = timerSettings[mode]; });
  [...modeTabs.children].forEach((btn) => {
    btn.textContent = `${MODES[btn.dataset.mode].tab} ${MODES[btn.dataset.mode].minutes}`;
  });

  // Only reset the clock if no session is in progress; otherwise the new
  // length takes effect from the next session.
  if (!intervalId && remaining === totalSeconds) setMode(currentMode, statusEl.textContent);
}

timerSettingsForm.addEventListener('change', (e) => {
  if (!e.target.name) return;
  timerSettings[e.target.name] = clampSetting(e.target.name, e.target.value);
  store.set(TIMER_SETTINGS_KEY, timerSettings);
  applyTimerSettings();
});
timerSettingsForm.addEventListener('submit', (e) => e.preventDefault());

timerDefaultsBtn.addEventListener('click', () => {
  timerSettings = { ...DEFAULT_TIMER_SETTINGS };
  store.set(TIMER_SETTINGS_KEY, timerSettings);
  applyTimerSettings();
});

applyTimerSettings();
renderTimer();
