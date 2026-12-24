/* ---------------- YouTube tab: player box, links and saved list ----------------
 * YouTube's rules: nothing may cover the player, and visitors must accept the
 * terms first. So the video has its own box, and nothing is requested from
 * YouTube until the visitor presses the start button, which shows the terms. */
import { byId, closest } from './dom';
import { claimAudio, getVolume, onAudioLost, onSourceShown, onVolumeChange } from './sources';
import { store } from './store';
import { type YouTubeRef, isYouTubeRef, parseYouTubeLink, sameItem, watchUrl } from './youtube-link';
import { createYouTubePlayer } from './youtube-player';

interface YouTubeItem extends YouTubeRef {
  title?: string;
  author?: string;
}

const YOUTUBE_KEY = 'lofi-desk-youtube';
const CONSENT_KEY = 'lofi-desk-youtube-consent';
const YT_PRESETS: YouTubeItem[] = [
  { kind: 'video', id: 'lTRiuFIWV54', title: '1 A.M Study Session 📚 [lofi hip hop]', author: 'Lofi Girl' },
  { kind: 'video', id: '4xDzrJKXOOY', title: 'synthwave radio 🌌 beats to chill/game to', author: 'Lofi Girl' },
  { kind: 'video', id: '7NOSDKb0HlU', title: 'lofi hip hop radio - beats to study/relax to 🐾', author: 'Chillhop Music' },
  { kind: 'video', id: '5yx6BWlEVcY', title: 'Chillhop Radio - jazzy & lofi hip hop beats 🐾', author: 'Chillhop Music' },
];

const stage = byId('yt-stage', HTMLElement);
const startPanel = byId('yt-start', HTMLElement);
const startBtn = byId('yt-start-btn', HTMLButtonElement);
const terms = byId('yt-terms', HTMLElement);
const titleEl = byId('yt-title', HTMLElement);
const subEl = byId('yt-sub', HTMLElement);
const form = byId('yt-form', HTMLFormElement);
const urlInput = byId('yt-url', HTMLInputElement);
const saveBtn = byId('yt-save-btn', HTMLButtonElement);
const openLink = byId('yt-open-link', HTMLAnchorElement);
const savedList = byId('yt-saved', HTMLUListElement);

function readItem(value: unknown): YouTubeItem | null {
  if (!isYouTubeRef(value)) return null;
  const { kind, id, title, author } = value as YouTubeItem;
  return {
    kind,
    id,
    title: typeof title === 'string' ? title : undefined,
    author: typeof author === 'string' ? author : undefined,
  };
}

const stored = store.getObject(YOUTUBE_KEY);
let savedItems: YouTubeItem[] = Array.isArray(stored.saved)
  ? stored.saved.map(readItem).filter((item) => item !== null)
  : [...YT_PRESETS];
let current: YouTubeItem | null = readItem(stored.last) ?? savedItems[0] ?? null;

function saveYouTubeData(): void {
  store.set(YOUTUBE_KEY, { saved: savedItems, last: current });
}

const player = createYouTubePlayer(stage, getVolume, {
  onPlaying() {
    claimAudio('youtube');
    describeCurrent();
  },
  onDetails(title, author) {
    if (!current) return;
    if (current.kind === 'video') {
      if (current.title === title && current.author === author) return;
      Object.assign(current, { title, author });
    } else {
      // YouTube doesn't tell us a playlist's name; its first video is the best label.
      current.title ??= title;
      current.author ??= author;
      subEl.textContent = title;
    }
    const saved = savedItems.find((item) => sameItem(item, current));
    if (saved) Object.assign(saved, { title: current.title, author: current.author });
    saveYouTubeData();
    if (current.kind === 'video') describeCurrent();
    renderSavedList();
  },
  onProblem(message) {
    subEl.textContent = message;
  },
  onCancelled: showStartPanel,
});

/* ----- UI ----- */
function describeCurrent(): void {
  titleEl.textContent = current ? current.title || watchUrl(current) : 'Nothing selected';
  subEl.textContent = current
    ? `${current.author || 'YouTube'}${current.kind === 'playlist' ? ' · playlist' : ''}`
    : 'Paste a YouTube video, live stream or playlist link';
}

function showStartPanel(): void {
  terms.hidden = store.get(CONSENT_KEY) === true;
  startBtn.disabled = !current;
  stage.replaceChildren(startPanel);
}

function renderControls(): void {
  const saved = savedItems.some((item) => sameItem(item, current));
  saveBtn.classList.toggle('active', saved);
  saveBtn.disabled = !current;
  saveBtn.title = saved ? 'Remove from saved' : 'Save to list';
  saveBtn.setAttribute('aria-label', saveBtn.title);
  saveBtn.setAttribute('aria-pressed', String(saved));
  openLink.href = current ? watchUrl(current) : 'https://www.youtube.com/';
}

function renderSavedList(): void {
  if (!savedItems.length) {
    const empty = document.createElement('li');
    empty.className = 'yt-saved-empty';
    empty.textContent = 'Press ☆ to save the current video here';
    savedList.replaceChildren(empty);
    return;
  }

  savedList.replaceChildren(...savedItems.map((item, index) => {
    const name = item.title || watchUrl(item);
    const li = document.createElement('li');
    const isCurrent = sameItem(item, current);
    li.classList.toggle('is-active', isCurrent);

    const playButton = document.createElement('button');
    playButton.type = 'button';
    playButton.className = 'yt-saved-play';
    playButton.dataset.index = String(index);
    playButton.textContent = name;
    playButton.title = `${name} · ${item.author || 'YouTube'}`;
    playButton.setAttribute('aria-pressed', String(isCurrent));

    const removeButton = document.createElement('button');
    removeButton.type = 'button';
    removeButton.className = 'yt-saved-remove';
    removeButton.dataset.index = String(index);
    removeButton.textContent = '✕';
    removeButton.setAttribute('aria-label', `Remove ${name} from saved`);

    li.append(playButton, removeButton);
    return li;
  }));
}

function render(): void {
  describeCurrent();
  renderControls();
  renderSavedList();
}

/* ----- Actions ----- */
function choose(item: YouTubeItem): void {
  current = { ...item };
  saveYouTubeData();
  if (store.get(CONSENT_KEY) === true) {
    player.load(current);
  } else {
    showStartPanel();
    startBtn.focus();
  }
  render();
}

export function pauseVideo(): void {
  player.pause();
}

startBtn.addEventListener('click', () => {
  if (!current) return;
  store.set(CONSENT_KEY, true);
  player.load(current);
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const item = parseYouTubeLink(urlInput.value);
  if (!item) {
    subEl.textContent = 'That isn’t a YouTube link. Try one like https://youtu.be/…';
    return;
  }
  urlInput.value = '';
  choose(savedItems.find((entry) => sameItem(entry, item)) ?? item);
});

saveBtn.addEventListener('click', () => {
  if (!current) return;
  if (savedItems.some((item) => sameItem(item, current))) {
    savedItems = savedItems.filter((item) => !sameItem(item, current));
  } else {
    savedItems = [{ ...current }, ...savedItems];
  }
  saveYouTubeData();
  renderControls();
  renderSavedList();
});

savedList.addEventListener('click', (event) => {
  const button = closest(event, 'button[data-index]');
  const item = savedItems[Number(button?.dataset.index)];
  if (!button || !item) return;

  if (button.classList.contains('yt-saved-remove')) {
    savedItems = savedItems.filter((entry) => entry !== item);
    saveYouTubeData();
    renderControls();
    renderSavedList();
  } else {
    choose(item);
  }
});

onVolumeChange((volume) => player.setVolume(volume));
onAudioLost('youtube', pauseVideo);
// The player is hidden on the Local tab, and a hidden player must not keep playing.
onSourceShown((source) => {
  if (source !== 'youtube') pauseVideo();
});

showStartPanel();
render();
