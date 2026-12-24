/* Runs inside the 127.0.0.1 iframe and wraps the YouTube IFrame Player API.
 * The app page talks to it with postMessage:
 *   in:  { source: 'lofi-desk', cmd: 'load', videoId?, listId?, autoplay }
 *        { source: 'lofi-desk', cmd: 'play' | 'pause' | 'stop' | 'next' | 'previous' }
 *        { source: 'lofi-desk', cmd: 'volume', value: 0-100 }
 *   out: { source: 'lofi-yt', type: 'ready' | 'state' | 'error', ... } */
let player = null;
let pending = [];
let volume = 35;

function send(message) {
  // The app page is a file:// document, whose origin can't be targeted by name.
  window.parent.postMessage({ source: 'lofi-yt', ...message }, '*');
}

function sendState() {
  const data = player.getVideoData ? player.getVideoData() : {};
  send({
    type: 'state',
    state: player.getPlayerState(),
    title: data.title || '',
    author: data.author || '',
    videoId: data.video_id || '',
  });
}

function run(message) {
  switch (message.cmd) {
    case 'load': {
      const method = message.autoplay ? 'load' : 'cue';
      if (message.listId) {
        player[`${method}Playlist`]({ list: message.listId, listType: 'playlist', index: 0 });
      } else if (message.videoId) {
        player[`${method}VideoById`](message.videoId);
      }
      break;
    }
    case 'play': player.playVideo(); break;
    case 'pause': player.pauseVideo(); break;
    case 'stop': player.stopVideo(); break;
    case 'next': player.nextVideo(); break;
    case 'previous': player.previousVideo(); break;
    case 'volume':
      volume = Math.max(0, Math.min(100, Number(message.value) || 0));
      player.setVolume(volume);
      break;
  }
}

window.addEventListener('message', (event) => {
  if (event.source !== window.parent) return;
  const message = event.data;
  if (!message || message.source !== 'lofi-desk') return;

  if (player) run(message);
  else pending.push(message);
});

// Called by the YouTube IFrame API script once it has loaded.
window.onYouTubeIframeAPIReady = () => {
  new YT.Player('player', {
    playerVars: {
      controls: 0,
      disablekb: 1,
      fs: 0,
      iv_load_policy: 3,
      playsinline: 1,
      rel: 0,
    },
    events: {
      onReady: (event) => {
        player = event.target;
        player.setVolume(volume);
        pending.forEach(run);
        pending = [];
        send({ type: 'ready' });
      },
      onStateChange: sendState,
      onError: (event) => send({ type: 'error', code: event.data }),
    },
  });
};
