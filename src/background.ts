/* ---------------- Custom background (image or looping video) ----------------
 * Lists the visitor's own files in Settings and shows the chosen one behind the
 * app. A playing YouTube video still covers it (see #yt-backdrop). */
import { byId, closest } from './dom';
import { BACKGROUND_FILES, type LibraryFile, browserLibrary, describeFailure } from './library';
import { store } from './store';
import { updateStorageNote } from './backup';

const BACKGROUND_KEY = 'lofi-desk-background';
const VIDEO_BACKGROUND = /\.(mp4|webm)$/i;
const DEFAULT_DIM = 35;

const bgLayer = byId('bg-layer', HTMLElement);
const bgOptions = byId('bg-options', HTMLElement);
const bgFileInput = byId('bg-file-input', HTMLInputElement);
const bgRainToggle = byId('bg-rain', HTMLInputElement);
const bgDimSlider = byId('bg-dim', HTMLInputElement);

const bgStatus = byId('bg-status', HTMLElement);

const library = browserLibrary(BACKGROUND_FILES, 'backgrounds');
const saved = store.getObject(BACKGROUND_KEY);
const prefs = {
  name: typeof saved.name === 'string' ? saved.name : null,
  rain: typeof saved.rain === 'boolean' ? saved.rain : true,
  dim: typeof saved.dim === 'number' ? saved.dim : DEFAULT_DIM,
};
let backgrounds: LibraryFile[] = [];

function savePrefs(): void {
  store.set(BACKGROUND_KEY, prefs);
}

function createMedia(background: LibraryFile, isThumbnail: boolean): HTMLElement {
  if (VIDEO_BACKGROUND.test(background.name)) {
    const video = document.createElement('video');
    video.src = background.url;
    video.muted = true;
    video.playsInline = true;
    if (isThumbnail) {
      video.preload = 'metadata';
    } else {
      video.autoplay = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      video.loop = true;
    }
    return video;
  }
  const img = document.createElement('img');
  img.src = background.url;
  img.alt = '';
  if (isThumbnail) img.loading = 'lazy';
  return img;
}

function applyBackground(): void {
  const background = backgrounds.find((item) => item.name === prefs.name);
  const name = background?.name ?? '';

  if (name !== (bgLayer.dataset.name ?? '')) {
    bgLayer.replaceChildren(...(background ? [createMedia(background, false)] : []));
    bgLayer.dataset.name = name;
  }

  document.body.classList.toggle('has-custom-bg', Boolean(background));
  document.body.classList.toggle('no-rain', !prefs.rain);
  document.body.style.setProperty('--bg-dim', String(prefs.dim / 100));
}

function createTile(label: string, className: string, ariaLabel: string): HTMLButtonElement {
  const tile = document.createElement('button');
  tile.type = 'button';
  tile.className = `bg-tile ${className}`;
  tile.setAttribute('aria-label', ariaLabel);
  const text = document.createElement('span');
  text.className = 'bg-tile-label';
  text.textContent = label;
  tile.append(text);
  return tile;
}

function renderBackgroundOptions(): void {
  const sceneTile = createTile('Rain scene', 'bg-tile-scene', 'Rain scene');
  sceneTile.dataset.name = '';

  const tiles = backgrounds.map((background) => {
    const tile = document.createElement('div');
    tile.className = 'bg-tile';
    tile.dataset.name = background.name;
    tile.tabIndex = 0;
    tile.setAttribute('role', 'button');
    tile.setAttribute('aria-label', `Use ${background.name}`);
    tile.title = background.name;

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'bg-tile-remove';
    remove.textContent = '✕';
    remove.setAttribute('aria-label', `Remove ${background.name}`);

    tile.append(createMedia(background, true), remove);
    return tile;
  });

  const addTile = createTile('Add', 'bg-tile-add', 'Add background image or video');
  const plus = document.createElement('span');
  plus.setAttribute('aria-hidden', 'true');
  plus.textContent = '+';
  addTile.prepend(plus);

  const selected = backgrounds.some((item) => item.name === prefs.name) ? prefs.name : '';
  [sceneTile, ...tiles].forEach((tile) => {
    const active = tile.dataset.name === selected;
    tile.classList.toggle('active', active);
    tile.setAttribute('aria-pressed', String(active));
  });

  bgOptions.replaceChildren(sceneTile, ...tiles, addTile);
}

async function loadBackgrounds(): Promise<void> {
  backgrounds = await library.list();
  renderBackgroundOptions();
  applyBackground();
}

function selectBackground(name: string | undefined): void {
  prefs.name = name || null;
  savePrefs();
  renderBackgroundOptions();
  applyBackground();
}

async function removeBackground(name: string): Promise<void> {
  if (!window.confirm(`Remove "${name}" from your backgrounds?`)) return;
  try {
    await library.remove(name);
  } catch {
    bgStatus.textContent = `Couldn’t remove “${name}”. Please try again.`;
    return;
  }
  if (prefs.name === name) {
    prefs.name = null;
    savePrefs();
  }
  await loadBackgrounds();
}

async function addBackgrounds(files: File[]): Promise<void> {
  bgStatus.textContent = 'Adding…';
  const result = await library.save(files);
  bgStatus.textContent = describeFailure(result) ?? '';
  const firstName = result.saved[0];
  if (!firstName) return;
  // Show the first newly added file right away.
  prefs.name = firstName;
  savePrefs();
  await loadBackgrounds();
  void updateStorageNote();
}

bgOptions.addEventListener('click', (event) => {
  if (closest(event, '.bg-tile-add')) {
    bgFileInput.click();
    return;
  }
  const tile = closest(event, '.bg-tile');
  if (!tile) return;
  if (closest(event, '.bg-tile-remove')) void removeBackground(tile.dataset.name ?? '');
  else selectBackground(tile.dataset.name);
});

bgOptions.addEventListener('keydown', (event) => {
  const tile = closest(event, 'div.bg-tile');
  if (!tile || event.target !== tile || (event.key !== 'Enter' && event.key !== ' ')) return;
  event.preventDefault();
  selectBackground(tile.dataset.name);
});

bgFileInput.addEventListener('change', () => {
  const files = [...(bgFileInput.files ?? [])];
  bgFileInput.value = '';
  if (files.length) void addBackgrounds(files);
});

bgRainToggle.checked = prefs.rain;
bgRainToggle.addEventListener('change', () => {
  prefs.rain = bgRainToggle.checked;
  savePrefs();
  applyBackground();
});

bgDimSlider.value = String(prefs.dim);
bgDimSlider.addEventListener('input', () => {
  prefs.dim = Number(bgDimSlider.value);
  applyBackground();
});
bgDimSlider.addEventListener('change', savePrefs);

applyBackground();
void loadBackgrounds();
