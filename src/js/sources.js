/* ---------------- Music sources: Local / YouTube tabs ---------------- */
const SOURCE_KEY = 'lofi-desk-source';
const VOLUME_KEY = 'lofi-desk-volume';

const sourceTabs = document.getElementById('source-tabs');
const sourcePanes = [...document.querySelectorAll('.source-pane')];
const sharedVolumeSlider = document.getElementById('vol');

function showSource(source) {
  [...sourceTabs.children].forEach((tab) => {
    const active = tab.dataset.source === source;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  });
  sourcePanes.forEach((pane) => { pane.hidden = pane.dataset.source !== source; });
  store.set(SOURCE_KEY, source);
  document.dispatchEvent(new CustomEvent('lofi:source-shown', { detail: { source } }));
}

// Only one source plays at a time: whoever starts playing announces it and the
// other one pauses itself.
function claimAudio(source) {
  document.dispatchEvent(new CustomEvent('lofi:audio-claim', { detail: { source } }));
}

function onAudioClaimed(source, pause) {
  document.addEventListener('lofi:audio-claim', (event) => {
    if (event.detail.source !== source) pause();
  });
}

sourceTabs.addEventListener('click', (event) => {
  const tab = event.target.closest('[data-source]');
  if (tab) showSource(tab.dataset.source);
});

sharedVolumeSlider.value = String(store.get(VOLUME_KEY, 35));
sharedVolumeSlider.addEventListener('change', () => store.set(VOLUME_KEY, Number(sharedVolumeSlider.value)));

const initialSource = store.get(SOURCE_KEY, 'local') === 'youtube' ? 'youtube' : 'local';
// Wait until music.js and youtube.js have registered their listeners.
window.addEventListener('DOMContentLoaded', () => showSource(initialSource));
