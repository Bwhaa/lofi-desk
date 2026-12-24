/* ---------------- Custom background (image or looping video) ----------------
 * Files are copied into the app's own folder by main.js; this module lists them
 * in Settings and shows the chosen one behind the app. A playing YouTube video
 * still covers it (see #yt-backdrop). */
const BACKGROUND_KEY = 'lofi-desk-background';
const VIDEO_BACKGROUND = /\.(mp4|webm)$/i;

const bgLayer = document.getElementById('bg-layer');
const bgOptions = document.getElementById('bg-options');
const bgFileInput = document.getElementById('bg-file-input');
const bgRainToggle = document.getElementById('bg-rain');
const bgDimSlider = document.getElementById('bg-dim');

const bgPrefs = { name: null, rain: true, dim: 35, ...store.get(BACKGROUND_KEY, {}) };
let backgrounds = [];

function saveBackgroundPrefs() {
  store.set(BACKGROUND_KEY, bgPrefs);
}

function createMedia(background, isThumbnail) {
  if (VIDEO_BACKGROUND.test(background.name)) {
    const video = document.createElement('video');
    video.src = background.url;
    video.muted = true;
    video.playsInline = true;
    if (isThumbnail) {
      video.preload = 'metadata';
    } else {
      video.autoplay = true;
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

function applyBackground() {
  const background = backgrounds.find((item) => item.name === bgPrefs.name);
  const current = bgLayer.dataset.name || '';

  if ((background?.name || '') !== current) {
    bgLayer.replaceChildren(...(background ? [createMedia(background, false)] : []));
    bgLayer.dataset.name = background?.name || '';
  }

  document.body.classList.toggle('has-custom-bg', Boolean(background));
  document.body.classList.toggle('no-rain', !bgPrefs.rain);
  document.body.style.setProperty('--bg-dim', String(bgPrefs.dim / 100));
}

function renderBackgroundOptions() {
  const sceneTile = document.createElement('button');
  sceneTile.type = 'button';
  sceneTile.className = 'bg-tile bg-tile-scene';
  sceneTile.dataset.name = '';
  sceneTile.setAttribute('aria-label', 'Rain scene');
  sceneTile.innerHTML = '<span class="bg-tile-label">Rain scene</span>';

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

  const addTile = document.createElement('button');
  addTile.type = 'button';
  addTile.className = 'bg-tile bg-tile-add';
  addTile.innerHTML = '<span aria-hidden="true">+</span><span class="bg-tile-label">Add</span>';
  addTile.setAttribute('aria-label', 'Add background image or video');

  bgOptions.replaceChildren(sceneTile, ...tiles, addTile);

  const selected = backgrounds.some((item) => item.name === bgPrefs.name) ? bgPrefs.name : '';
  bgOptions.querySelectorAll('[data-name]').forEach((tile) => {
    const active = tile.dataset.name === selected;
    tile.classList.toggle('active', active);
    tile.setAttribute('aria-pressed', String(active));
  });
}

function loadBackgrounds() {
  if (!window.backgroundAPI) return Promise.resolve();
  return window.backgroundAPI.getBackgrounds()
    .then((list) => { backgrounds = list; })
    .catch(() => { backgrounds = []; })
    .then(() => {
      renderBackgroundOptions();
      applyBackground();
    });
}

function selectBackground(name) {
  bgPrefs.name = name || null;
  saveBackgroundPrefs();
  renderBackgroundOptions();
  applyBackground();
}

function removeBackground(name) {
  if (!window.confirm(`Remove "${name}" from your backgrounds?`)) return;
  window.backgroundAPI.deleteBackground(name).then(() => {
    if (bgPrefs.name === name) {
      bgPrefs.name = null;
      saveBackgroundPrefs();
    }
    return loadBackgrounds();
  });
}

bgOptions.addEventListener('click', (event) => {
  if (event.target.closest('.bg-tile-add')) {
    bgFileInput.click();
    return;
  }
  const tile = event.target.closest('.bg-tile');
  if (!tile) return;
  if (event.target.closest('.bg-tile-remove')) removeBackground(tile.dataset.name);
  else selectBackground(tile.dataset.name);
});

bgOptions.addEventListener('keydown', (event) => {
  const tile = event.target.closest('div.bg-tile');
  if (!tile || event.target !== tile || (event.key !== 'Enter' && event.key !== ' ')) return;
  event.preventDefault();
  selectBackground(tile.dataset.name);
});

bgFileInput.addEventListener('change', () => {
  const files = Array.from(bgFileInput.files || []);
  bgFileInput.value = '';
  const paths = files.map((file) => window.backgroundAPI.getPathForFile(file)).filter(Boolean);
  if (!paths.length) return;

  // Show the first newly added file right away.
  window.backgroundAPI.saveBackgrounds(paths).then((savedNames) => {
    if (savedNames[0]) bgPrefs.name = savedNames[0];
    saveBackgroundPrefs();
    return loadBackgrounds();
  });
});

bgRainToggle.checked = bgPrefs.rain;
bgRainToggle.addEventListener('change', () => {
  bgPrefs.rain = bgRainToggle.checked;
  saveBackgroundPrefs();
  applyBackground();
});

bgDimSlider.value = String(bgPrefs.dim);
bgDimSlider.addEventListener('input', () => {
  bgPrefs.dim = Number(bgDimSlider.value);
  applyBackground();
});
bgDimSlider.addEventListener('change', saveBackgroundPrefs);

applyBackground();
loadBackgrounds();
