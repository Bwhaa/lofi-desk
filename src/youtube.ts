/* ---------------- YouTube (background video) ----------------
 * The player itself lives in public/youtube/player.html, in an iframe with its
 * own CSP. This file drives it over postMessage.
 *
 * TODO (plan step 5): YouTube's rules forbid covering its player, so this must
 * become a visible, uncovered player box before the site is made public. */
import { byId, closest } from './dom';
import { claimAudio, getVolume, onAudioLost, onVolumeChange } from './sources';
import { store } from './store';
import { type YouTubeRef, isYouTubeRef, parseYouTubeLink, sameItem, watchUrl } from './youtube-link';

interface YouTubeItem extends YouTubeRef {
  title?: string;
  author?: string;
}

type PlayerCommand =
  | { cmd: 'load'; autoplay: boolean; videoId?: string; listId?: string }
  | { cmd: 'play' | 'pause' | 'stop' | 'next' | 'previous' }
  | { cmd: 'volume'; value: number };

type PlayerMessage =
  | { source: 'lofi-yt'; type: 'ready' }
  | { source: 'lofi-yt'; type: 'state'; state: number; title: string; author: string }
  | { source: 'lofi-yt'; type: 'error'; code: number };

const YOUTUBE_KEY = 'lofi-desk-youtube';
const PLAYER_URL = '/youtube/player.html';
const YT_STATE = { UNSTARTED: -1, PLAYING: 1, PAUSED: 2, BUFFERING: 3 } as const;
const YT_PRESETS: YouTubeItem[] = [
  { kind: 'video', id: 'lTRiuFIWV54', title: '1 A.M Study Session 📚 [lofi hip hop]', author: 'Lofi Girl' },
  { kind: 'video', id: '4xDzrJKXOOY', title: 'synthwave radio 🌌 beats to chill/game to', author: 'Lofi Girl' },
  { kind: 'video', id: '7NOSDKb0HlU', title: 'lofi hip hop radio - beats to study/relax to 🐾', author: 'Chillhop Music' },
  { kind: 'video', id: '5yx6BWlEVcY', title: 'Chillhop Radio - jazzy & lofi hip hop beats 🐾', author: 'Chillhop Music' },
];
const YT_ERRORS: Record<number, string> = {
  2: 'That link doesn’t look like a valid video',
  5: 'This video can’t be played in the app',
  100: 'Video not found — it may be private or removed',
  101: 'The owner doesn’t allow this video to play outside YouTube',
  150: 'The owner doesn’t allow this video to play outside YouTube',
  153: 'YouTube couldn’t identify this site',
};

const frame = byId('yt-frame', HTMLIFrameElement);
const titleEl = byId('yt-title', HTMLElement);
const subEl = byId('yt-sub', HTMLElement);
const form = byId('yt-form', HTMLFormElement);
const urlInput = byId('yt-url', HTMLInputElement);
const playBtn = byId('yt-play-btn', HTMLButtonElement);
const prevBtn = byId('yt-prev-btn', HTMLButtonElement);
const nextBtn = byId('yt-next-btn', HTMLButtonElement);
const stopBtn = byId('yt-stop-btn', HTMLButtonElement);
const saveBtn = byId('yt-save-btn', HTMLButtonElement);
const openLink = byId('yt-open-link', HTMLAnchorElement);
const savedList = byId('yt-saved', HTMLUListElement);

const stored = store.getObject(YOUTUBE_KEY);
let savedItems: YouTubeItem[] = Array.isArray(stored.saved) ? stored.saved.filter(isYouTubeRef) : [...YT_PRESETS];
let current: YouTubeItem | null = isYouTubeRef(stored.last) ? stored.last : null;
let playerState: number = YT_STATE.UNSTARTED;
let playerReady = false;
let itemLoaded = false;
let queue: PlayerCommand[] = [];

function saveYouTubeData(): void {
  store.set(YOUTUBE_KEY, { saved: savedItems, last: current });
}

function isPlaying(): boolean {
  return playerState === YT_STATE.PLAYING || playerState === YT_STATE.BUFFERING;
}

/* ----- Talking to the player iframe ----- */
function post(command: PlayerCommand): void {
  frame.contentWindow?.postMessage({ source: 'lofi-desk', ...command }, location.origin);
}

function sendToPlayer(command: PlayerCommand): void {
  if (playerReady) {
    post(command);
    return;
  }
  queue.push(command);
  // Nothing is loaded from YouTube until the first command, i.e. until you press play.
  if (!frame.hasAttribute('src')) frame.src = PLAYER_URL;
}

window.addEventListener('message', (event) => {
  if (event.source !== frame.contentWindow || event.origin !== location.origin) return;
  const message = event.data as PlayerMessage | null;
  if (message?.source !== 'lofi-yt') return;

  if (message.type === 'ready') {
    playerReady = true;
    post({ cmd: 'volume', value: getVolume() });
    queue.forEach(post);
    queue = [];
  } else if (message.type === 'state') {
    handlePlayerState(message);
  } else if (message.type === 'error') {
    handlePlayerError(message.code);
  }
});

/* ----- UI ----- */
function setBackdropVisible(visible: boolean): void {
  document.body.classList.toggle('yt-video-on', visible);
}

function renderControls(): void {
  playBtn.textContent = isPlaying() ? '❚❚' : '▶';
  playBtn.setAttribute('aria-label', isPlaying() ? 'Pause' : 'Play');

  const isPlaylist = current?.kind === 'playlist';
  prevBtn.hidden = !isPlaylist;
  nextBtn.hidden = !isPlaylist;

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
    empty.textContent = 'Press ☆ while something plays to save it here';
    savedList.replaceChildren(empty);
    return;
  }

  savedList.replaceChildren(...savedItems.map((item, index) => {
    const li = document.createElement('li');
    li.classList.toggle('is-active', sameItem(item, current));

    const playButton = document.createElement('button');
    playButton.type = 'button';
    playButton.className = 'yt-saved-play';
    playButton.dataset.index = String(index);
    const title = document.createElement('span');
    title.className = 'yt-saved-title';
    title.textContent = item.title || watchUrl(item);
    const author = document.createElement('span');
    author.className = 'yt-saved-author';
    author.textContent = `${item.author || 'YouTube'}${item.kind === 'playlist' ? ' · playlist' : ''}`;
    playButton.append(title, author);

    const removeButton = document.createElement('button');
    removeButton.type = 'button';
    removeButton.className = 'yt-saved-remove';
    removeButton.dataset.index = String(index);
    removeButton.textContent = '✕';
    removeButton.setAttribute('aria-label', `Remove ${item.title || 'link'} from saved`);

    li.append(playButton, removeButton);
    return li;
  }));
}

function render(): void {
  renderControls();
  renderSavedList();
}

function showNowPlaying(title: string, subtitle: string): void {
  titleEl.textContent = title;
  subEl.textContent = subtitle;
}

function handlePlayerState({ state, title, author }: Extract<PlayerMessage, { type: 'state' }>): void {
  playerState = state;

  if (current && title) {
    // Keep the playlist's own name on saved items; just show the current video.
    if (current.kind === 'video') {
      current.title = title;
      current.author = author;
    }
    showNowPlaying(title, current.kind === 'playlist' ? `${author} · playlist` : author);
    saveYouTubeData();
  }

  if (state === YT_STATE.PLAYING) claimAudio('youtube');
  setBackdropVisible(isPlaying() || state === YT_STATE.PAUSED);
  render();
}

function handlePlayerError(code: number): void {
  playerState = YT_STATE.UNSTARTED;
  setBackdropVisible(false);
  showNowPlaying(current?.title || 'Can’t play this one', `${YT_ERRORS[code] ?? `YouTube error ${code}`}. Try “Open on YouTube”.`);
  renderControls();
}

/* ----- Actions ----- */
function loadItem(item: YouTubeItem): void {
  current = { ...item };
  itemLoaded = true;
  saveYouTubeData();
  showNowPlaying(item.title || 'Loading…', item.author || 'YouTube');
  sendToPlayer({ cmd: 'load', autoplay: true, ...(item.kind === 'playlist' ? { listId: item.id } : { videoId: item.id }) });
  render();
}

function togglePlay(): void {
  if (!current) urlInput.focus();
  else if (!itemLoaded) loadItem(current);
  else sendToPlayer({ cmd: isPlaying() ? 'pause' : 'play' });
}

function stopVideo(): void {
  if (!itemLoaded) return;
  sendToPlayer({ cmd: 'stop' });
  playerState = YT_STATE.UNSTARTED;
  setBackdropVisible(false);
  renderControls();
}

function toggleSaved(): void {
  if (!current) return;
  const index = savedItems.findIndex((item) => sameItem(item, current));
  if (index >= 0) savedItems.splice(index, 1);
  else savedItems.unshift({ ...current });
  saveYouTubeData();
  render();
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const item = parseYouTubeLink(urlInput.value);
  if (!item) {
    showNowPlaying('Not a YouTube link', 'Try a link like https://www.youtube.com/watch?v=… or https://youtu.be/…');
    return;
  }
  urlInput.value = '';
  loadItem(savedItems.find((entry) => sameItem(entry, item)) ?? item);
});

savedList.addEventListener('click', (event) => {
  const button = closest(event, 'button[data-index]');
  const index = Number(button?.dataset.index);
  const item = savedItems[index];
  if (!button || !item) return;

  if (button.classList.contains('yt-saved-remove')) {
    savedItems = savedItems.filter((entry) => entry !== item);
    saveYouTubeData();
    render();
  } else {
    loadItem(item);
  }
});

playBtn.addEventListener('click', togglePlay);
stopBtn.addEventListener('click', stopVideo);
saveBtn.addEventListener('click', toggleSaved);
prevBtn.addEventListener('click', () => sendToPlayer({ cmd: 'previous' }));
nextBtn.addEventListener('click', () => sendToPlayer({ cmd: 'next' }));

onVolumeChange((value) => {
  if (playerReady) post({ cmd: 'volume', value });
});
onAudioLost('youtube', () => {
  if (isPlaying()) sendToPlayer({ cmd: 'pause' });
});

if (current) showNowPlaying(current.title || 'YouTube', 'Last played · press ▶ to continue');
render();
