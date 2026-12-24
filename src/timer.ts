/* ---------------- Timer ----------------
 * The current session is kept in sessionStorage, so a reload continues it while
 * a second tab still has its own timer. */
import { byId, closest } from './dom';
import { store } from './store';
import {
  type Mode, type Session, type TimerSettings, DEFAULT_TIMER_SETTINGS, SETTING_NAMES,
  breakAfter, clampSetting, cleanSettings, formatTime, isMode, parseSession, secondsLeft,
} from './timer-rules';

const TIMER_SETTINGS_KEY = 'lofi-desk-timer';
const SESSION_KEY = 'lofi-desk-session';
const PAGE_TITLE = document.title;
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
const notifyBtn = byId('notify-btn', HTMLButtonElement);
const modeTabs = byId('mode-tabs', HTMLElement);
const modeButtons = [...modeTabs.querySelectorAll<HTMLButtonElement>('[data-mode]')];

let settings: TimerSettings = cleanSettings(store.getObject(TIMER_SETTINGS_KEY));
let currentMode: Mode = 'focus';
let totalSeconds = settings.focus * 60;
let remaining = totalSeconds;
let endsAt = 0;
let intervalId: number | null = null;
let completedFocusRounds = 0;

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
  document.title = intervalId === null ? PAGE_TITLE : `${formatTime(remaining)} · ${MODES[currentMode].tab}`;
}

function saveSession(): void {
  const session: Session = {
    mode: currentMode,
    totalSeconds,
    remaining,
    endsAt: intervalId === null ? null : endsAt,
    completedFocusRounds,
  };
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch { /* storage blocked: a reload starts over */ }
}

function readSession(): Session | null {
  try {
    return parseSession(sessionStorage.getItem(SESSION_KEY));
  } catch {
    return null;
  }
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

// Browsers only allow sound that was set up by a click, so Start calls this.
function unlockAudio(): void {
  try {
    audioCtx ??= new AudioContext();
    void audioCtx.resume();
  } catch { /* audio unavailable */ }
}

function playChime(): void {
  const ctx = audioCtx;
  if (!ctx) return;
  try {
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

function notify(title: string, body: string): void {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const notification = new Notification(title, { body, silent: true });
    notification.onclick = () => window.focus();
  } catch { /* most mobile browsers don't allow this constructor */ }
}

// Offered only where it can work: most phones don't allow new Notification().
function renderNotifyButton(): void {
  notifyBtn.hidden = !('Notification' in window)
    || Notification.permission !== 'default'
    || !window.matchMedia('(pointer: fine)').matches;
}

notifyBtn.addEventListener('click', () => {
  void Notification.requestPermission().then(renderNotifyButton);
});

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
  saveSession();
}

// Count down against a fixed end time: browsers slow down setInterval in hidden
// tabs, so decrementing once per tick would make the timer run slow.
function tick(): void {
  remaining = secondsLeft(endsAt, Date.now());
  renderTimer();
  if (remaining === 0) completeSession();
}

function startCounting(until: number): void {
  endsAt = until;
  startBtn.textContent = 'Pause';
  statusEl.textContent = runningLabel();
  intervalId = window.setInterval(tick, 250);
  tick();
}

startBtn.addEventListener('click', () => {
  if (intervalId !== null) {
    stopTimer('paused');
    renderTimer();
  } else {
    unlockAudio();
    startCounting(Date.now() + remaining * 1000);
  }
  saveSession();
});

resetBtn.addEventListener('click', () => {
  setMode(currentMode);
  saveSession();
});

// A hidden tab may only tick once a minute: catch up as soon as it is visible.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && intervalId !== null) tick();
});

modeTabs.addEventListener('click', (event) => {
  const mode = closest(event, '[data-mode]')?.dataset.mode;
  // Clicking the tab of the running session must not throw the session away.
  if (!isMode(mode) || (mode === currentMode && intervalId !== null)) return;
  setMode(mode);
  saveSession();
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
// Read first: applyTimerSettings() resets an idle timer.
const session = readSession();
applyTimerSettings();
if (session) {
  completedFocusRounds = session.completedFocusRounds;
  const untouched = session.endsAt === null && session.remaining === session.totalSeconds;
  setMode(session.mode, untouched ? undefined : 'paused');
  if (!untouched) {
    totalSeconds = session.totalSeconds;
    remaining = session.remaining;
    // If the time ran out while the page was closed, this completes the session.
    if (session.endsAt !== null) startCounting(session.endsAt);
  }
}
renderTimer();
renderNotifyButton();
