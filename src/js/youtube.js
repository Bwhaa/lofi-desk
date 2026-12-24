/* ---------------- YouTube (background video) ----------------
 * The player itself lives in src/youtube/player.html, served by main.js from
 * 127.0.0.1 (YouTube won't play embeds on file:// pages). This file drives it
 * over postMessage and shows the video full screen behind the app. */
const YOUTUBE_KEY = 'lofi-desk-youtube';
const YT_STATE = { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 };
const YT_PRESETS = [
  { kind: 'video', id: 'lTRiuFIWV54', title: '1 A.M Study Session 📚 [lofi hip hop]', author: 'Lofi Girl' },
  { kind: 'video', id: '4xDzrJKXOOY', title: 'synthwave radio 🌌 beats to chill/game to', author: 'Lofi Girl' },
  { kind: 'video', id: '7NOSDKb0HlU', title: 'lofi hip hop radio - beats to study/relax to 🐾', author: 'Chillhop Music' },
  { kind: 'video', id: '5yx6BWlEVcY', title: 'Chillhop Radio - jazzy & lofi hip hop beats 🐾', author: 'Chillhop Music' },
];
const YT_ERRORS = {
  2: 'That link doesn’t look like a valid video',
  5: 'This video can’t be played in the app',
  100: 'Video not found — it may be private or removed',
  101: 'The owner doesn’t allow this video to play outside YouTube',
  150: 'The owner doesn’t allow this video to play outside YouTube',
};

const ytFrame = document.getElementById('yt-frame');
const ytTitle = document.getElementById('yt-title');
const ytSub = document.getElementById('yt-sub');
const ytForm = document.getElementById('yt-form');
const ytUrlInput = document.getElementById('yt-url');
const ytPlayBtn = document.getElementById('yt-play-btn');
const ytPrevBtn = document.getElementById('yt-prev-btn');
const ytNextBtn = document.getElementById('yt-next-btn');
const ytStopBtn = document.getElementById('yt-stop-btn');
const ytSaveBtn = document.getElementById('yt-save-btn');
const ytOpenLink = document.getElementById('yt-open-link');
const ytSavedList = document.getElementById('yt-saved');
const ytVolumeSlider = document.getElementById('vol');

const ytData = store.get(YOUTUBE_KEY, null) || { saved: YT_PRESETS, last: null };
let ytCurrent = ytData.last;
let ytState = YT_STATE.UNSTARTED;
let ytPlayerOrigin = null;
let ytPlayerReady = false;
let ytQueue = [];
let ytItemLoaded = false;

function saveYouTubeData() {
  store.set(YOUTUBE_KEY, { saved: ytData.saved, last: ytCurrent });
}

/* ----- Link parsing ----- */
const VIDEO_ID = /^[\w-]{11}$/;
const LIST_ID = /^[\w-]{2,64}$/;

// Accepts youtube.com/watch?v=, youtu.be/, /live/, /shorts/, /embed/,
// /playlist?list= links, or a bare 11-character video id.
function parseYouTubeLink(text) {
  const raw = text.trim();
  if (VIDEO_ID.test(raw)) return { kind: 'video', id: raw };

  let url;
  try {
    url = new URL(/^[a-z]+:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch (e) {
    return null;
  }

  const host = url.hostname.replace(/^(www|m|music)\./, '');
  let videoId = null;
  if (host === 'youtu.be') {
    videoId = url.pathname.split('/')[1];
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const pathMatch = url.pathname.match(/^\/(?:embed|live|shorts|v)\/([\w-]{11})/);
    videoId = url.searchParams.get('v') || (pathMatch && pathMatch[1]);
  } else {
    return null;
  }

  const listId = url.searchParams.get('list');
  if (url.pathname === '/playlist' && listId && LIST_ID.test(listId)) return { kind: 'playlist', id: listId };
  if (videoId && VIDEO_ID.test(videoId)) return { kind: 'video', id: videoId };
  if (listId && LIST_ID.test(listId)) return { kind: 'playlist', id: listId };
  return null;
}

function watchUrl(item) {
  return item.kind === 'playlist'
    ? `https://www.youtube.com/playlist?list=${item.id}`
    : `https://www.youtube.com/watch?v=${item.id}`;
}

function sameItem(a, b) {
  return Boolean(a && b && a.kind === b.kind && a.id === b.id);
}

/* ----- Talking to the player iframe ----- */
function ensurePlayer() {
  if (ytFrame.src || !window.youtubeAPI) return;
  window.youtubeAPI.getPlayerUrl().then((url) => {
    if (!url) return;
    ytPlayerOrigin = new URL(url).origin;
    ytFrame.src = url;
  });
}

function sendToPlayer(message) {
  const payload = { source: 'lofi-desk', ...message };
  if (ytPlayerReady) ytFrame.contentWindow.postMessage(payload, ytPlayerOrigin);
  else {
    ytQueue.push(payload);
    ensurePlayer();
  }
}

window.addEventListener('message', (event) => {
  if (event.source !== ytFrame.contentWindow || event.origin !== ytPlayerOrigin) return;
  const message = event.data;
  if (!message || message.source !== 'lofi-yt') return;

  if (message.type === 'ready') {
    ytPlayerReady = true;
    ytFrame.contentWindow.postMessage({ source: 'lofi-desk', cmd: 'volume', value: Number(ytVolumeSlider.value) }, ytPlayerOrigin);
    ytQueue.forEach((payload) => ytFrame.contentWindow.postMessage(payload, ytPlayerOrigin));
    ytQueue = [];
  } else if (message.type === 'state') {
    handlePlayerState(message);
  } else if (message.type === 'error') {
    handlePlayerError(message.code);
  }
});

/* ----- UI ----- */
function setBackdropVisible(visible) {
  document.body.classList.toggle('yt-video-on', visible);
}

function renderYouTubeControls() {
  const playing = ytState === YT_STATE.PLAYING || ytState === YT_STATE.BUFFERING;
  ytPlayBtn.textContent = playing ? '❚❚' : '▶';
  ytPlayBtn.setAttribute('aria-label', playing ? 'Pause' : 'Play');

  const isPlaylist = ytCurrent?.kind === 'playlist';
  ytPrevBtn.hidden = !isPlaylist;
  ytNextBtn.hidden = !isPlaylist;

  const saved = ytData.saved.some((item) => sameItem(item, ytCurrent));
  ytSaveBtn.classList.toggle('active', saved);
  ytSaveBtn.disabled = !ytCurrent;
  ytSaveBtn.title = saved ? 'Remove from saved' : 'Save to list';
  ytSaveBtn.setAttribute('aria-label', ytSaveBtn.title);
  ytSaveBtn.setAttribute('aria-pressed', String(saved));

  ytOpenLink.href = ytCurrent ? watchUrl(ytCurrent) : 'https://www.youtube.com/';
}

function renderSavedList() {
  if (!ytData.saved.length) {
    const empty = document.createElement('li');
    empty.className = 'yt-saved-empty';
    empty.textContent = 'Press ☆ while something plays to save it here';
    ytSavedList.replaceChildren(empty);
    return;
  }

  ytSavedList.replaceChildren(...ytData.saved.map((item, index) => {
    const li = document.createElement('li');
    li.classList.toggle('is-active', sameItem(item, ytCurrent));

    const playButton = document.createElement('button');
    playButton.type = 'button';
    playButton.className = 'yt-saved-play';
    playButton.dataset.index = String(index);
    const title = document.createElement('span');
    title.className = 'yt-saved-title';
    title.textContent = item.title || watchUrl(item);
    const author = document.createElement('span');
    author.className = 'yt-saved-author';
    author.textContent = item.kind === 'playlist' ? `${item.author || 'YouTube'} · playlist` : (item.author || 'YouTube');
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

function showNowPlaying(title, subtitle) {
  ytTitle.textContent = title;
  ytSub.textContent = subtitle;
}

function describeCurrent() {
  if (!ytCurrent) return showNowPlaying('Nothing playing', 'Paste a YouTube video, live stream or playlist link');
  showNowPlaying(ytCurrent.title || 'YouTube', ytCurrent.author || (ytCurrent.kind === 'playlist' ? 'Playlist' : 'YouTube'));
}

function handlePlayerState({ state, title, author }) {
  ytState = state;

  if (ytCurrent && title) {
    // Keep the playlist's own name on saved items; just show the current video.
    if (ytCurrent.kind === 'video') {
      ytCurrent.title = title;
      ytCurrent.author = author;
    }
    showNowPlaying(title, ytCurrent.kind === 'playlist' ? `${author} · playlist` : author);
    saveYouTubeData();
  }

  if (state === YT_STATE.PLAYING) claimAudio('youtube');
  setBackdropVisible([YT_STATE.PLAYING, YT_STATE.PAUSED, YT_STATE.BUFFERING].includes(state));
  renderYouTubeControls();
  renderSavedList();
}

function handlePlayerError(code) {
  ytState = YT_STATE.UNSTARTED;
  setBackdropVisible(false);
  showNowPlaying(ytCurrent?.title || 'Can’t play this one', `${YT_ERRORS[code] || `YouTube error ${code}`}. Try “Open on YouTube”.`);
  renderYouTubeControls();
}

/* ----- Actions ----- */
function loadItem(item, autoplay = true) {
  ytCurrent = { ...item };
  ytItemLoaded = true;
  saveYouTubeData();
  showNowPlaying(item.title || 'Loading…', item.author || 'YouTube');
  sendToPlayer({ cmd: 'load', autoplay, ...(item.kind === 'playlist' ? { listId: item.id } : { videoId: item.id }) });
  renderYouTubeControls();
  renderSavedList();
}

function togglePlay() {
  if (!ytCurrent) {
    ytUrlInput.focus();
    return;
  }
  if (!ytItemLoaded) {
    loadItem(ytCurrent, true);
    return;
  }
  const playing = ytState === YT_STATE.PLAYING || ytState === YT_STATE.BUFFERING;
  sendToPlayer({ cmd: playing ? 'pause' : 'play' });
}

function stopVideo() {
  if (!ytItemLoaded) return;
  sendToPlayer({ cmd: 'stop' });
  ytState = YT_STATE.UNSTARTED;
  setBackdropVisible(false);
  renderYouTubeControls();
}

function toggleSaved() {
  if (!ytCurrent) return;
  const index = ytData.saved.findIndex((item) => sameItem(item, ytCurrent));
  if (index >= 0) ytData.saved.splice(index, 1);
  else ytData.saved.unshift({ ...ytCurrent });
  saveYouTubeData();
  renderYouTubeControls();
  renderSavedList();
}

ytForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const item = parseYouTubeLink(ytUrlInput.value);
  if (!item) {
    showNowPlaying('Not a YouTube link', 'Try a link like https://www.youtube.com/watch?v=… or https://youtu.be/…');
    return;
  }
  const saved = ytData.saved.find((entry) => sameItem(entry, item));
  ytUrlInput.value = '';
  loadItem(saved || item, true);
});

ytSavedList.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-index]');
  if (!button) return;
  const index = Number(button.dataset.index);

  if (button.classList.contains('yt-saved-remove')) {
    ytData.saved.splice(index, 1);
    saveYouTubeData();
    renderYouTubeControls();
    renderSavedList();
  } else {
    loadItem(ytData.saved[index], true);
  }
});

ytPlayBtn.addEventListener('click', togglePlay);
ytStopBtn.addEventListener('click', stopVideo);
ytSaveBtn.addEventListener('click', toggleSaved);
ytPrevBtn.addEventListener('click', () => sendToPlayer({ cmd: 'previous' }));
ytNextBtn.addEventListener('click', () => sendToPlayer({ cmd: 'next' }));

ytVolumeSlider.addEventListener('input', () => {
  if (ytPlayerReady) sendToPlayer({ cmd: 'volume', value: Number(ytVolumeSlider.value) });
});

onAudioClaimed('youtube', () => {
  if (ytState === YT_STATE.PLAYING || ytState === YT_STATE.BUFFERING) sendToPlayer({ cmd: 'pause' });
});

// Nothing is loaded from YouTube until you press play, so the app starts offline-friendly.
describeCurrent();
if (ytCurrent) ytSub.textContent = 'Last played · press ▶ to continue';
renderYouTubeControls();
renderSavedList();
