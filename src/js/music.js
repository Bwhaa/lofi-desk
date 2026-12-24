/* ---------------- Local MP3 player ---------------- */
const AUDIO_FILE_PATTERN = /\.(mp3|wav|m4a|aac|ogg)$/i;
const MUSIC_PREFS_KEY = 'lofi-desk-music';
const REPEAT_MODES = ['all', 'one', 'off'];
const EMPTY_LIBRARY_LABEL = 'No local music found';
const EMPTY_TRACK_NAME = 'No MP3 loaded';
const EMPTY_TRACK_HINT = 'Choose a file below or put mp3 files in the mp3 folder first';

const localAudio = document.getElementById('local-audio');
const localFileSelect = document.getElementById('local-file-select');
const customSelectTrigger = document.getElementById('custom-select-trigger');
const customSelectMenu = document.getElementById('custom-select-menu');
const customSelectList = document.getElementById('custom-select-list');
const customSelectSearch = document.getElementById('custom-select-search');
const customSelectLabel = document.getElementById('custom-select-label');
const musicFileInput = document.getElementById('music-file-input');
const localTrackName = document.getElementById('local-track-name');
const localTrackSub = document.getElementById('local-track-sub');
const trackCounter = document.getElementById('track-counter');
const playBtn = document.getElementById('play-btn');
const prevBtn = document.getElementById('prev-btn');
const nextBtn = document.getElementById('next-btn');
const shuffleBtn = document.getElementById('shuffle-btn');
const repeatBtn = document.getElementById('repeat-btn');
const playLabel = document.getElementById('play-label');
const volumeSlider = document.getElementById('vol');
const progressSlider = document.getElementById('progress');
const currentTimeLabel = document.getElementById('current-time');
const durationLabel = document.getElementById('duration');

const musicPrefs = {
  track: null,
  shuffle: false,
  repeat: 'all',
  ...store.get(MUSIC_PREFS_KEY, {}),
};
if (!REPEAT_MODES.includes(musicPrefs.repeat)) musicPrefs.repeat = 'all';

let localPlaylist = [];
let localCurrentIndex = -1;
let shuffleHistory = [];

function saveMusicPrefs() {
  store.set(MUSIC_PREFS_KEY, musicPrefs);
}

// The menu is moved to <body> so it can overlay the panel without being clipped.
document.body.appendChild(customSelectMenu);

/* ----- Track dropdown ----- */
function isSelectOpen() {
  return localFileSelect.classList.contains('open');
}

function setSelectExpanded(expanded) {
  localFileSelect.classList.toggle('open', expanded);
  customSelectMenu.classList.toggle('is-open', expanded);
  customSelectTrigger.setAttribute('aria-expanded', String(expanded));
  localFileSelect.setAttribute('aria-expanded', String(expanded));
}

function closeCustomSelect() {
  setSelectExpanded(false);
  customSelectMenu.classList.remove('open-above');
}

function openCustomSelect() {
  const triggerRect = customSelectTrigger.getBoundingClientRect();
  const viewportPadding = 12;
  const preferredHeight = Math.min(320, Math.max(160, window.innerHeight * 0.42));
  const spaceBelow = Math.max(0, window.innerHeight - triggerRect.bottom - viewportPadding);
  const spaceAbove = Math.max(0, triggerRect.top - viewportPadding);
  const shouldOpenAbove = spaceBelow < preferredHeight && spaceAbove > spaceBelow;
  const menuHeight = Math.min(preferredHeight, shouldOpenAbove ? spaceAbove : spaceBelow);
  const menuWidth = Math.min(
    Math.max(triggerRect.width, 220),
    Math.max(160, window.innerWidth - viewportPadding * 2)
  );

  customSelectMenu.style.width = `${menuWidth}px`;
  customSelectMenu.style.height = `${menuHeight}px`;
  customSelectMenu.style.left = `${Math.max(viewportPadding, Math.min(triggerRect.left, window.innerWidth - menuWidth - viewportPadding))}px`;
  customSelectMenu.style.top = `${shouldOpenAbove ? triggerRect.top - menuHeight - 8 : triggerRect.bottom + 8}px`;
  customSelectMenu.classList.toggle('open-above', shouldOpenAbove);

  setSelectExpanded(true);
  customSelectSearch.focus();
}

function showListMessage(message) {
  customSelectList.innerHTML = '';
  const empty = document.createElement('div');
  empty.className = 'custom-select-empty';
  empty.textContent = message;
  customSelectList.appendChild(empty);
}

function renderPlaylist() {
  if (!localPlaylist.length) {
    customSelectLabel.textContent = EMPTY_LIBRARY_LABEL;
    showListMessage(EMPTY_LIBRARY_LABEL);
    return;
  }

  customSelectLabel.textContent = localPlaylist[localCurrentIndex]?.name || EMPTY_LIBRARY_LABEL;

  const term = customSelectSearch.value.trim().toLowerCase();
  const visible = localPlaylist
    .map((track, index) => ({ track, index }))
    .filter(({ track }) => !term || track.name.toLowerCase().includes(term));

  if (!visible.length) {
    showListMessage('No matches');
    return;
  }

  customSelectList.replaceChildren(...visible.map(({ track, index }) => {
    const isCurrent = index === localCurrentIndex;
    const option = document.createElement('div');
    const indicator = document.createElement('span');
    const trackName = document.createElement('span');
    option.className = isCurrent ? 'custom-select-option is-active' : 'custom-select-option';
    option.dataset.index = String(index);
    option.tabIndex = 0;
    option.setAttribute('role', 'option');
    option.setAttribute('aria-selected', String(isCurrent));
    indicator.className = 'custom-select-indicator';
    indicator.setAttribute('aria-hidden', 'true');
    trackName.className = 'custom-select-track-name';
    trackName.textContent = track.name;
    option.append(indicator, trackName);

    // Only tracks in the app's own library can be deleted (not the mp3/ folder).
    if (track.removable) {
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'custom-select-remove';
      remove.textContent = '✕';
      remove.title = 'Remove from library';
      remove.setAttribute('aria-label', `Remove ${track.name} from library`);
      option.appendChild(remove);
    }
    return option;
  }));
}

customSelectTrigger.addEventListener('click', () => {
  if (isSelectOpen()) closeCustomSelect();
  else openCustomSelect();
});

customSelectList.addEventListener('click', (event) => {
  const option = event.target.closest('.custom-select-option');
  if (!option) return;
  const index = Number(option.dataset.index);

  if (event.target.closest('.custom-select-remove')) {
    removeTrack(index);
    return;
  }
  closeCustomSelect();
  selectTrack(index, true);
});

customSelectList.addEventListener('keydown', (event) => {
  const option = event.target.closest('.custom-select-option');
  if (!option || event.target !== option || (event.key !== 'Enter' && event.key !== ' ')) return;
  event.preventDefault();
  closeCustomSelect();
  selectTrack(Number(option.dataset.index), true);
});

customSelectSearch.addEventListener('input', renderPlaylist);

window.addEventListener('resize', () => {
  if (isSelectOpen()) openCustomSelect();
});

document.addEventListener('click', (event) => {
  if (!localFileSelect.contains(event.target) && !customSelectMenu.contains(event.target)) {
    closeCustomSelect();
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeCustomSelect();
});

/* ----- Now playing display ----- */
function setPlayState(playing) {
  playBtn.textContent = playing ? '❚❚' : '▶';
  playBtn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  playLabel.textContent = playing ? 'Playing' : 'Paused';
}

function updateTrackCounter() {
  const total = localPlaylist.length;
  trackCounter.textContent = total ? `${localCurrentIndex + 1} / ${total}` : '0 / 0';
}

function updateTrackDisplay(name, subtitle) {
  localTrackName.textContent = name || EMPTY_TRACK_NAME;
  localTrackSub.textContent = subtitle || EMPTY_TRACK_HINT;
}

function renderModeButtons() {
  shuffleBtn.classList.toggle('active', musicPrefs.shuffle);
  shuffleBtn.setAttribute('aria-pressed', String(musicPrefs.shuffle));

  const repeatTitle = { all: 'Repeat: all', one: 'Repeat: one track', off: 'Repeat: off' }[musicPrefs.repeat];
  repeatBtn.classList.toggle('active', musicPrefs.repeat !== 'off');
  repeatBtn.classList.toggle('repeat-one-mode', musicPrefs.repeat === 'one');
  repeatBtn.title = repeatTitle;
  repeatBtn.setAttribute('aria-label', repeatTitle);
}

function formatAudioTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainder}`;
}

function updateProgress() {
  const { duration, currentTime } = localAudio;
  progressSlider.max = Number.isFinite(duration) ? String(duration) : '0';
  progressSlider.value = Number.isFinite(currentTime) ? String(currentTime) : '0';
  currentTimeLabel.textContent = formatAudioTime(currentTime);
  durationLabel.textContent = formatAudioTime(duration);
}

function applyVolume() {
  localAudio.volume = Number(volumeSlider.value) / 100;
}

/* ----- Playback ----- */
function play() {
  // play() rejects if the file can't be decoded; the 'pause' state is already correct then.
  localAudio.play().catch(() => setPlayState(false));
}

function selectTrack(index, autoplay = false) {
  if (!localPlaylist.length) return;

  const wasPlaying = !localAudio.paused;
  localCurrentIndex = (index + localPlaylist.length) % localPlaylist.length;
  const track = localPlaylist[localCurrentIndex];

  localAudio.src = track.url;
  updateTrackDisplay(track.name, 'Ready to play');
  updateTrackCounter();
  renderPlaylist();

  musicPrefs.track = track.name;
  saveMusicPrefs();

  if (autoplay || wasPlaying) play();
}

function randomOtherIndex() {
  if (localPlaylist.length < 2) return localCurrentIndex;
  const offset = 1 + Math.floor(Math.random() * (localPlaylist.length - 1));
  return (localCurrentIndex + offset) % localPlaylist.length;
}

// Returns the next index, or -1 when playback should stop (end of list, repeat off).
function nextIndex(fromEndedTrack) {
  if (musicPrefs.shuffle) return randomOtherIndex();
  const next = localCurrentIndex + 1;
  if (fromEndedTrack && musicPrefs.repeat === 'off' && next >= localPlaylist.length) return -1;
  return next;
}

function goNext(fromEndedTrack = false) {
  if (!localPlaylist.length) return;
  const index = nextIndex(fromEndedTrack);
  if (index < 0) return;
  if (musicPrefs.shuffle) shuffleHistory.push(localCurrentIndex);
  selectTrack(index, fromEndedTrack);
}

function goPrevious() {
  if (!localPlaylist.length) return;
  // Like most players: "previous" restarts the current track if it's a few seconds in.
  if (localAudio.currentTime > 3) {
    localAudio.currentTime = 0;
    return;
  }
  const index = musicPrefs.shuffle && shuffleHistory.length
    ? shuffleHistory.pop()
    : localCurrentIndex - 1;
  selectTrack(index);
}

function showEmptyLibrary() {
  localPlaylist = [];
  localCurrentIndex = -1;
  localAudio.removeAttribute('src');
  localAudio.load();
  updateTrackCounter();
  updateTrackDisplay(EMPTY_TRACK_NAME, EMPTY_TRACK_HINT);
  renderPlaylist();
}

function loadFolderTracks(preferredName = null, autoplay = false) {
  if (!window.musicAPI) return Promise.resolve();

  return window.musicAPI.getMusicFiles().then((files) => {
    localPlaylist = files.map(({ name, url, removable }) => ({ name, url, removable }));
    shuffleHistory = [];
    if (!localPlaylist.length) {
      showEmptyLibrary();
      return;
    }

    const preferredIndex = localPlaylist.findIndex((track) => track.name === preferredName);
    selectTrack(Math.max(0, preferredIndex), autoplay);
  }).catch(showEmptyLibrary);
}

function removeTrack(index) {
  const track = localPlaylist[index];
  if (!track || !track.removable) return;
  if (!window.confirm(`Remove "${track.name}" from your library?\n\nThe copy in the app's music folder will be deleted.`)) return;

  const isCurrent = index === localCurrentIndex;
  const wasPlaying = isCurrent && !localAudio.paused;
  // Keep playing whatever was current; if that's the one being removed, move to the next.
  const keepName = isCurrent
    ? localPlaylist[(index + 1) % localPlaylist.length]?.name
    : localPlaylist[localCurrentIndex]?.name;

  if (isCurrent) {
    localAudio.pause();
    localAudio.removeAttribute('src');
    localAudio.load();
  }

  window.musicAPI.deleteMusicFile(track.name)
    .then(() => loadFolderTracks(keepName === track.name ? null : keepName, wasPlaying))
    .catch(() => updateTrackDisplay('Remove failed', `Couldn't delete ${track.name}`));
}

function getLocalPath(file) {
  return window.musicAPI.getPathForFile?.(file) || file.path || '';
}

function addUploadedTracks(fileList) {
  if (!window.musicAPI) return;

  const uploaded = Array.from(fileList || []).filter((file) => AUDIO_FILE_PATTERN.test(file.name));
  if (!uploaded.length) return;

  const filePaths = uploaded.map(getLocalPath).filter(Boolean);
  if (!filePaths.length) {
    updateTrackDisplay('Upload unavailable', 'Please choose a local audio file again');
    return;
  }

  updateTrackDisplay(uploaded[0].name, 'Saving…');
  window.musicAPI.saveMusicFiles(filePaths)
    // The saved name can differ from the original ("song (2).mp3") if the name was taken.
    .then((savedNames) => loadFolderTracks(savedNames[0] || uploaded[0].name, true))
    .catch(() => {
      updateTrackDisplay('Upload failed', 'The selected files could not be copied to the music folder');
    });
}

musicFileInput.addEventListener('change', (event) => {
  addUploadedTracks(event.target.files);
  event.target.value = '';
});

// Play/pause UI follows the audio element's own events, so it can't drift out of sync.
localAudio.addEventListener('play', () => {
  setPlayState(true);
  claimAudio('local');
});
localAudio.addEventListener('pause', () => setPlayState(false));
localAudio.addEventListener('loadedmetadata', updateProgress);
localAudio.addEventListener('timeupdate', updateProgress);
localAudio.addEventListener('ended', () => {
  if (musicPrefs.repeat === 'one') {
    localAudio.currentTime = 0;
    play();
  } else {
    goNext(true);
  }
});

onAudioClaimed('local', () => localAudio.pause());

volumeSlider.addEventListener('input', applyVolume);
progressSlider.addEventListener('input', () => {
  localAudio.currentTime = Number(progressSlider.value);
  updateProgress();
});

prevBtn.addEventListener('click', goPrevious);
nextBtn.addEventListener('click', () => goNext());

shuffleBtn.addEventListener('click', () => {
  musicPrefs.shuffle = !musicPrefs.shuffle;
  shuffleHistory = [];
  saveMusicPrefs();
  renderModeButtons();
});

repeatBtn.addEventListener('click', () => {
  const current = REPEAT_MODES.indexOf(musicPrefs.repeat);
  musicPrefs.repeat = REPEAT_MODES[(current + 1) % REPEAT_MODES.length];
  saveMusicPrefs();
  renderModeButtons();
});

playBtn.addEventListener('click', () => {
  if (!localPlaylist.length) {
    musicFileInput.click();
    return;
  }

  if (!localAudio.src) selectTrack(Math.max(0, localCurrentIndex));

  if (localAudio.paused) play();
  else localAudio.pause();
});

applyVolume();
renderModeButtons();
loadFolderTracks(musicPrefs.track);
