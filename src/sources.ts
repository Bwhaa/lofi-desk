/* ---------------- Music sources: Local / YouTube tabs and shared volume ---------------- */
import { byId, closest } from './dom';
import { store } from './store';

export type Source = 'local' | 'youtube';

const SOURCE_KEY = 'lofi-desk-source';
const VOLUME_KEY = 'lofi-desk-volume';
const DEFAULT_VOLUME = 35;

const sourceTabs = byId('source-tabs', HTMLElement);
const tabButtons = [...sourceTabs.querySelectorAll<HTMLButtonElement>('[data-source]')];
const sourcePanes = [...document.querySelectorAll<HTMLElement>('.source-pane')];
const volumeSlider = byId('vol', HTMLInputElement);

const shownListeners: ((source: Source) => void)[] = [];

export function onSourceShown(listener: (source: Source) => void): void {
  shownListeners.push(listener);
}

function showSource(source: Source): void {
  tabButtons.forEach((tab) => {
    const active = tab.dataset.source === source;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-pressed', String(active));
  });
  sourcePanes.forEach((pane) => { pane.hidden = pane.dataset.source !== source; });
  store.set(SOURCE_KEY, source);
  shownListeners.forEach((listener) => listener(source));
}

export function showInitialSource(): void {
  // New visitors have no music of their own yet, so they start with the streams.
  showSource(store.get(SOURCE_KEY) === 'local' ? 'local' : 'youtube');
}

// Only one source plays at a time: whoever starts playing claims the audio and
// the other one pauses itself.
const pauseHandlers = new Map<Source, () => void>();

export function onAudioLost(source: Source, pause: () => void): void {
  pauseHandlers.set(source, pause);
}

export function claimAudio(source: Source): void {
  pauseHandlers.forEach((pause, other) => {
    if (other !== source) pause();
  });
}

// 0-100, shared by both sources.
export function getVolume(): number {
  return Number(volumeSlider.value);
}

export function onVolumeChange(listener: (volume: number) => void): void {
  volumeSlider.addEventListener('input', () => listener(getVolume()));
}

sourceTabs.addEventListener('click', (event) => {
  const source = closest(event, '[data-source]')?.dataset.source;
  if (source === 'local' || source === 'youtube') showSource(source);
});

const savedVolume = store.get(VOLUME_KEY);
volumeSlider.value = String(typeof savedVolume === 'number' ? savedVolume : DEFAULT_VOLUME);
volumeSlider.addEventListener('change', () => store.set(VOLUME_KEY, getVolume()));
