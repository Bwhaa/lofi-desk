/* ---------------- Timer ---------------- */
import { byId, closest } from './dom';
import { store } from './store';
import {
  type Mode, type TimerSettings, DEFAULT_TIMER_SETTINGS, SETTING_NAMES,
  breakAfter, clampSetting, cleanSettings, formatTime, secondsLeft,
} from './timer-rules';

const TIMER_SETTINGS_KEY = 'lofi-desk-timer';
const MODES: Record<Mode, { label: string; tab: string }> = {
  focus: { label: 'time to focus', tab: 'Focus' },
  short: { label: 'short break', tab: 'Short break' },
  long: { label: 'long break', tab: 'Long break' },
};
const CIRCUMFERENCE = 2 * Math.PI * 130;

const display = byId('timer-display', HTMLElement);
const statusEl = byId('timer-status', HTMLElement);
const ring = byId('ring-fg', SVGCircleElement);
const startBtn = byId('start-btn', HTMLButtonElement);
const resetBtn = byId('reset-btn', HTMLButtonElement);
const modeTabs = byId('mode-tabs', HTMLElement);
const modeButtons = [...modeTabs.querySelectorAll<HTMLButtonElement>('[data-mode]')];

let settings: TimerSettings = cleanSettings(store.getObject(TIMER_SETTINGS_KEY));
let currentMode: Mode = 'focus';
let totalSeconds = settings.focus * 60;
let remaining = totalSeconds;
let endsAt = 0;
let intervalId: number | null = null;
let completedFocusRounds = 0;

function isMode(value: unknown): value is Mode {
  return value === 'focus' || value === 'short' || value === 'long';
}

function currentRound(): number {
  return (completedFocusRounds % settings.rounds) + 1;
}

function runningLabel(): string {
  return currentMode === 'focus'
    ? `${MODES.focus.label} · round ${currentRound()}/${settings.rounds}`
    : MODES[currentMode].label;
}

function renderTimer(): void {
  display.textContent = formatTime(remaining);
  const progress = 1 - remaining / totalSeconds;
  ring.setAttribute('stroke-dashoffset', (CIRCUMFERENCE * progress).toFixed(1));
}

function stopTimer(status: string): void {
  if (intervalId !== null) window.clearInterval(intervalId);
  intervalId = null;
  startBtn.textContent = 'Start';
  statusEl.textContent = status;
}

function setMode(mode: Mode, status = 'ready when you are'): void {
  currentMode = mode;
  totalSeconds = settings[mode] * 60;
  remaining = totalSeconds;
  stopTimer(status);
  modeButtons.forEach((button) => button.classList.toggle('active', button.dataset.mode === mode));
  renderTimer();
}

/* ----- Session complete: chime + notification ----- */
let audioCtx: AudioContext | null = null;

function playChime(): void {
  try {
    const ctx = audioCtx ??= new AudioContext();
    const start = ctx.currentTime;
    // Three soft rising notes (C6, E6, G6).
    [1046.5, 1318.5, 1568].forEach((frequency, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = start + i * 0.22;
      osc.type = 'sine';
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 1);
    });
  } catch { /* audio unavailable: the on-screen status still shows */ }
}

// TODO (plan step 4): browsers show nothing until permission is requested from a click.
function notify(title: string, body: string): void {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const notification = new Notification(title, { body, silent: true });
    notification.onclick = () => window.focus();
  } catch { /* most mobile browsers don't allow this constructor */ }
}

function completeSession(): void {
  playChime();

  if (currentMode === 'focus') {
    completedFocusRounds++;
    const next = breakAfter(completedFocusRounds, settings.rounds);
    notify('Focus session done', `Time for a ${MODES[next].label} (${settings[next]} min).`);
    setMode(next, `focus done · start your ${MODES[next].label}`);
  } else {
    notify('Break is over', 'Ready for the next focus session?');
    setMode('focus', `break over · round ${currentRound()}/${settings.rounds} up next`);
  }
}

// Count down against a fixed end time: browsers slow down setInterval in hidden
// tabs, so decrementing once per tick would make the timer run slow.
function tick(): void {
  remaining = secondsLeft(endsAt, Date.now());
  renderTimer();
  if (remaining === 0) completeSession();
}

startBtn.addEventListener('click', () => {
  if (intervalId !== null) {
    stopTimer('paused');
    return;
  }
  endsAt = Date.now() + remaining * 1000;
  startBtn.textContent = 'Pause';
  statusEl.textContent = runningLabel();
  intervalId = window.setInterval(tick, 250);
});

resetBtn.addEventListener('click', () => setMode(currentMode));

modeTabs.addEventListener('click', (event) => {
  const mode = closest(event, '[data-mode]')?.dataset.mode;
  if (isMode(mode)) setMode(mode);
});

/* ----- Timer settings (Settings panel) ----- */
const settingsForm = byId('timer-settings', HTMLFormElement);
const defaultsBtn = byId('timer-defaults-btn', HTMLButtonElement);

function settingInput(name: keyof TimerSettings): HTMLInputElement {
  return settingsForm.elements.namedItem(name) as HTMLInputElement;
}

function applyTimerSettings(): void {
  SETTING_NAMES.forEach((name) => { settingInput(name).value = String(settings[name]); });
  modeButtons.forEach((button) => {
    const mode = button.dataset.mode;
    if (isMode(mode)) button.textContent = `${MODES[mode].tab} ${settings[mode]}`;
  });

  // Only reset the clock if no session is in progress; otherwise the new
  // length takes effect from the next session.
  if (intervalId === null && remaining === totalSeconds) setMode(currentMode, statusEl.textContent ?? undefined);
}

settingsForm.addEventListener('change', (event) => {
  const input = event.target;
  if (!(input instanceof HTMLInputElement)) return;
  const name = SETTING_NAMES.find((setting) => setting === input.name);
  if (!name) return;
  settings[name] = clampSetting(name, input.value);
  store.set(TIMER_SETTINGS_KEY, settings);
  applyTimerSettings();
});
settingsForm.addEventListener('submit', (event) => event.preventDefault());

defaultsBtn.addEventListener('click', () => {
  settings = { ...DEFAULT_TIMER_SETTINGS };
  store.set(TIMER_SETTINGS_KEY, settings);
  applyTimerSettings();
});

ring.setAttribute('stroke-dasharray', CIRCUMFERENCE.toFixed(1));
applyTimerSettings();
renderTimer();
