/* ---------------- Local music player ---------------- */
import { byId, closest } from './dom';
import { AUDIO_FILES, type LibraryFile, browserLibrary, describeFailure } from './library';
import { pickNext } from './playlist-rules';
import { claimAudio, getVolume, onAudioLost, onVolumeChange } from './sources';
import { store } from './store';
import { updateStorageNote } from './backup';

const MUSIC_PREFS_KEY = 'lofi-desk-music';
const REPEAT_MODES = ['all', 'one', 'off'] as const;
const REPEAT_TITLES = { all: 'Repeat: all', one: 'Repeat: one track', off: 'Repeat: off' };
const EMPTY_LIBRARY_LABEL = 'No music added yet';
const EMPTY_TRACK_NAME = 'No music yet';
const EMPTY_TRACK_HINT = 'Add audio files from this device. They are not uploaded.';

const audio = byId('local-audio', HTMLAudioElement);
const fileSelect = byId('local-file-select', HTMLElement);
const selectTrigger = byId('custom-select-trigger', HTMLButtonElement);
const selectMenu = byId('custom-select-menu', HTMLElement);
const selectList = byId('custom-select-list', HTMLElement);
const selectSearch = byId('custom-select-search', HTMLInputElement);
const selectLabel = byId('custom-select-label', HTMLElement);
const fileInput = byId('music-file-input', HTMLInputElement);
const trackName = byId('local-track-name', HTMLElement);
const trackSub = byId('local-track-sub', HTMLElement);
const trackCounter = byId('track-counter', HTMLElement);
const playBtn = byId('play-btn', HTMLButtonElement);
const prevBtn = byId('prev-btn', HTMLButtonElement);
const nextBtn = byId('next-btn', HTMLButtonElement);
const shuffleBtn = byId('shuffle-btn', HTMLButtonElement);
const repeatBtn = byId('repeat-btn', HTMLButtonElement);
const playLabel = byId('play-label', HTMLElement);
const progressSlider = byId('progress', HTMLInputElement);
const currentTimeLabel = byId('current-time', HTMLElement);
const durationLabel = byId('duration', HTMLElement);

const library = browserLibrary(AUDIO_FILES, 'music');
const saved = store.getObject(MUSIC_PREFS_KEY);
const prefs = {
  track: typeof saved.track === 'string' ? saved.track : null,
  shuffle: saved.shuffle === true,
  repeat: REPEAT_MODES.find((mode) => mode === saved.repeat) ?? 'all',
};

let playlist: LibraryFile[] = [];
let currentIndex = -1;
let shuffleHistory: number[] = [];
let played = new Set<number>();
// Tracks in a row that could not be played, so a list of broken files can't loop forever.
let failedInARow = 0;
let advancedByItself = false;

function savePrefs(): void {
  store.set(MUSIC_PREFS_KEY, prefs);
}

// The menu is moved to <body> so it can overlay the panel without being clipped.
document.body.appendChild(selectMenu);

/* ----- Track dropdown ----- */
function isSelectOpen(): boolean {
  return fileSelect.classList.contains('open');
}

function setSelectExpanded(expanded: boolean): void {
  fileSelect.classList.toggle('open', expanded);
  selectMenu.classList.toggle('is-open', expanded);
  selectTrigger.setAttribute('aria-expanded', String(expanded));
  fileSelect.setAttribute('aria-expanded', String(expanded));
}

function closeSelect(): void {
  setSelectExpanded(false);
  selectMenu.classList.remove('open-above');
}

function openSelect(): void {
  const trigger = selectTrigger.getBoundingClientRect();
  const viewportPadding = 12;
  const preferredHeight = Math.min(320, Math.max(160, window.innerHeight * 0.42));
  const spaceBelow = Math.max(0, window.innerHeight - trigger.bottom - viewportPadding);
  const spaceAbove = Math.max(0, trigger.top - viewportPadding);
  const openAbove = spaceBelow < preferredHeight && spaceAbove > spaceBelow;
  const menuHeight = Math.min(preferredHeight, openAbove ? spaceAbove : spaceBelow);
  const menuWidth = Math.min(
    Math.max(trigger.width, 220),
    Math.max(160, window.innerWidth - viewportPadding * 2),
  );
  const maxLeft = window.innerWidth - menuWidth - viewportPadding;

  selectMenu.style.width = `${menuWidth}px`;
  selectMenu.style.height = `${menuHeight}px`;
  selectMenu.style.left = `${Math.max(viewportPadding, Math.min(trigger.left, maxLeft))}px`;
  selectMenu.style.top = `${openAbove ? trigger.top - menuHeight - 8 : trigger.bottom + 8}px`;
  selectMenu.classList.toggle('open-above', openAbove);

  setSelectExpanded(true);
  selectSearch.focus({ preventScroll: true });
}

function showListMessage(message: string): void {
  const empty = document.createElement('div');
  empty.className = 'custom-select-empty';
  empty.textContent = message;
  selectList.replaceChildren(empty);
}

function renderPlaylist(): void {
  selectLabel.textContent = playlist[currentIndex]?.name ?? EMPTY_LIBRARY_LABEL;
  if (!playlist.length) {
    showListMessage(EMPTY_LIBRARY_LABEL);
    return;
  }

  const term = selectSearch.value.trim().toLowerCase();
  const visible = playlist
    .map((track, index) => ({ track, index }))
    .filter(({ track }) => !term || track.name.toLowerCase().includes(term));

  if (!visible.length) {
    showListMessage('No matches');
    return;
  }

  selectList.replaceChildren(...visible.map(({ track, index }) => {
    const isCurrent = index === currentIndex;
    const option = document.createElement('div');
    option.className = isCurrent ? 'custom-select-option is-active' : 'custom-select-option';
    option.dataset.index = String(index);
    option.tabIndex = 0;
    option.setAttribute('role', 'option');
    option.setAttribute('aria-selected', String(isCurrent));

    const indicator = document.createElement('span');
    indicator.className = 'custom-select-indicator';
    indicator.setAttribute('aria-hidden', 'true');

    const name = document.createElement('span');
    name.className = 'custom-select-track-name';
    name.textContent = track.name;

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'custom-select-remove';
    remove.textContent = '✕';
    remove.title = 'Remove from library';
    remove.setAttribute('aria-label', `Remove ${track.name} from library`);

    option.append(indicator, name, remove);
    return option;
  }));
}

selectTrigger.addEventListener('click', () => {
  if (isSelectOpen()) closeSelect();
  else openSelect();
});

selectList.addEventListener('click', (event) => {
  const option = closest(event, '.custom-select-option');
  if (!option) return;
  const index = Number(option.dataset.index);

  if (closest(event, '.custom-select-remove')) {
    void removeTrack(index);
    return;
  }
  closeSelect();
  advancedByItself = false;
  selectTrack(index, true);
});

selectList.addEventListener('keydown', (event) => {
  const option = closest(event, '.custom-select-option');
  if (!option || event.target !== option || (event.key !== 'Enter' && event.key !== ' ')) return;
  event.preventDefault();
  closeSelect();
  selectTrack(Number(option.dataset.index), true);
});

selectSearch.addEventListener('input', renderPlaylist);

window.addEventListener('resize', () => {
  // On phones the on-screen keyboard resizes the page while you search.
  if (isSelectOpen() && document.activeElement !== selectSearch) openSelect();
});

// The menu is fixed to the screen, so it would drift away from its button.
window.addEventListener('scroll', () => {
  if (isSelectOpen() && document.activeElement !== selectSearch) closeSelect();
}, { passive: true });

document.addEventListener('click', (event) => {
  if (!(event.target instanceof Node)) return;
  if (!fileSelect.contains(event.target) && !selectMenu.contains(event.target)) closeSelect();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeSelect();
});

/* ----- Now playing display ----- */
function setPlayState(playing: boolean): void {
  playBtn.textContent = playing ? '❚❚' : '▶';
  playBtn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  playLabel.textContent = playing ? 'Playing' : 'Paused';
}

function updateTrackCounter(): void {
  trackCounter.textContent = playlist.length ? `${currentIndex + 1} / ${playlist.length}` : '0 / 0';
}

function updateTrackDisplay(name: string, subtitle: string): void {
  trackName.textContent = name;
  trackSub.textContent = subtitle;
}

function renderModeButtons(): void {
  shuffleBtn.classList.toggle('active', prefs.shuffle);
  shuffleBtn.setAttribute('aria-pressed', String(prefs.shuffle));

  const repeatTitle = REPEAT_TITLES[prefs.repeat];
  repeatBtn.classList.toggle('active', prefs.repeat !== 'off');
  repeatBtn.classList.toggle('repeat-one-mode', prefs.repeat === 'one');
  repeatBtn.title = repeatTitle;
  repeatBtn.setAttribute('aria-label', repeatTitle);
}

function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  return `${Math.floor(seconds / 60)}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`;
}

function updateProgress(): void {
  const { duration, currentTime } = audio;
  progressSlider.max = Number.isFinite(duration) ? String(duration) : '0';
  progressSlider.value = String(currentTime);
  currentTimeLabel.textContent = formatAudioTime(currentTime);
  durationLabel.textContent = formatAudioTime(duration);
}

/* ----- Playback ----- */
function play(): void {
  // play() rejects if the file can't be decoded or the browser blocks it.
  audio.play().catch(() => setPlayState(false));
}

function clearAudio(): void {
  audio.pause();
  audio.removeAttribute('src');
  audio.load();
}

function selectTrack(index: number, autoplay = false): void {
  const wrapped = (index + playlist.length) % playlist.length;
  const track = playlist[wrapped];
  if (!track) return;

  const wasPlaying = !audio.paused;
  currentIndex = wrapped;
  played.add(wrapped);
  audio.src = track.url;
  updateTrackDisplay(track.name, 'Ready to play');
  updateTrackCounter();
  renderPlaylist();

  if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: track.name });

  prefs.track = track.name;
  savePrefs();

  if (autoplay || wasPlaying) play();
}

function startNewOrder(): void {
  shuffleHistory = [];
  played = new Set(currentIndex >= 0 ? [currentIndex] : []);
}

function goNext(fromEndedTrack = false): void {
  const next = pickNext({
    count: playlist.length,
    current: currentIndex,
    shuffle: prefs.shuffle,
    repeat: prefs.repeat !== 'off',
    played,
  }, fromEndedTrack);
  if (!next) return;
  advancedByItself = fromEndedTrack;
  if (next.newRound) played.clear();
  if (prefs.shuffle) shuffleHistory.push(currentIndex);
  selectTrack(next.index, fromEndedTrack);
}

function goPrevious(): void {
  if (!playlist.length) return;
  // Like most players: "previous" restarts the current track if it's a few seconds in.
  if (audio.currentTime > 3) {
    audio.currentTime = 0;
    return;
  }
  const fromHistory = prefs.shuffle ? shuffleHistory.pop() : undefined;
  selectTrack(fromHistory ?? currentIndex - 1);
}

async function loadTracks(preferredName: string | null, autoplay = false): Promise<void> {
  playlist = await library.list();
  currentIndex = -1;
  startNewOrder();
  if (!playlist.length) {
    clearAudio();
    updateTrackCounter();
    updateTrackDisplay(EMPTY_TRACK_NAME, EMPTY_TRACK_HINT);
    renderPlaylist();
    return;
  }
  selectTrack(Math.max(0, playlist.findIndex((track) => track.name === preferredName)), autoplay);
}

async function removeTrack(index: number): Promise<void> {
  const track = playlist[index];
  if (!track) return;
  if (!window.confirm(`Remove "${track.name}" from your library?\n\nThe original file on your device is not touched.`)) return;

  if (index !== currentIndex) {
    // Leave the playing track alone; only the list and positions change.
    const currentName = playlist[currentIndex]?.name;
    await library.remove(track.name);
    playlist = await library.list();
    currentIndex = playlist.findIndex((item) => item.name === currentName);
    startNewOrder();
    updateTrackCounter();
    renderPlaylist();
    return;
  }

  const wasPlaying = !audio.paused;
  const nextTrack = playlist[(index + 1) % playlist.length];
  clearAudio();
  await library.remove(track.name);
  advancedByItself = false;
  await loadTracks(nextTrack?.name ?? null, wasPlaying);
}

async function addTracks(files: File[]): Promise<void> {
  const first = files[0];
  if (!first) return;

  const previous = playlist[currentIndex]?.name ?? null;
  updateTrackDisplay(first.name, 'Adding…');
  const result = await library.save(files);
  const added = result.saved[0];
  if (added) await loadTracks(added, true);
  else if (playlist.length) updateTrackDisplay(previous ?? '', '');
  else updateTrackDisplay(EMPTY_TRACK_NAME, EMPTY_TRACK_HINT);

  const failure = describeFailure(result);
  if (failure) trackSub.textContent = failure;
  void updateStorageNote();
}

fileInput.addEventListener('change', () => {
  const files = [...(fileInput.files ?? [])];
  fileInput.value = '';
  void addTracks(files);
});

// Play/pause UI follows the audio element's own events, so it can't drift out of sync.
audio.addEventListener('play', () => {
  setPlayState(true);
  claimAudio('local');
});
audio.addEventListener('playing', () => { failedInARow = 0; });
audio.addEventListener('pause', () => setPlayState(false));
audio.addEventListener('error', () => {
  if (!audio.hasAttribute('src')) return;
  setPlayState(false);
  trackSub.textContent = 'This file can’t be played in this browser';
  failedInARow++;
  // Only skip ahead when the playlist got here by itself.
  if (advancedByItself && failedInARow < playlist.length) goNext(true);
});
audio.addEventListener('loadedmetadata', updateProgress);
audio.addEventListener('timeupdate', updateProgress);
audio.addEventListener('ended', () => {
  if (prefs.repeat === 'one') {
    audio.currentTime = 0;
    play();
  } else {
    goNext(true);
  }
});

onAudioLost('local', () => audio.pause());

function applyVolume(volume: number): void {
  audio.volume = volume / 100;
}
onVolumeChange(applyVolume);

progressSlider.addEventListener('input', () => {
  audio.currentTime = Number(progressSlider.value);
  updateProgress();
});

prevBtn.addEventListener('click', goPrevious);
nextBtn.addEventListener('click', () => goNext());

shuffleBtn.addEventListener('click', () => {
  prefs.shuffle = !prefs.shuffle;
  startNewOrder();
  savePrefs();
  renderModeButtons();
});

repeatBtn.addEventListener('click', () => {
  prefs.repeat = REPEAT_MODES[(REPEAT_MODES.indexOf(prefs.repeat) + 1) % REPEAT_MODES.length] ?? 'all';
  savePrefs();
  renderModeButtons();
});

playBtn.addEventListener('click', () => {
  if (!playlist.length) fileInput.click();
  else if (audio.paused) play();
  else audio.pause();
});

// Media keys, headphones and lock-screen controls.
if ('mediaSession' in navigator) {
  navigator.mediaSession.setActionHandler('play', play);
  navigator.mediaSession.setActionHandler('pause', () => audio.pause());
  navigator.mediaSession.setActionHandler('previoustrack', goPrevious);
  navigator.mediaSession.setActionHandler('nexttrack', () => goNext());
}

applyVolume(getVolume());
renderModeButtons();
void loadTracks(prefs.track);
