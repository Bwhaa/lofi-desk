/* ---------------- A YouTube embed, controlled by messages ----------------
 * YouTube's own script is never loaded into this page: it could read everything
 * stored here. The embed runs on YouTube's address and only exchanges messages
 * with us. If those messages ever stop working, the video still plays and its
 * own controls still work. */
import type { YouTubeRef } from './youtube-link';

const PLAYER_ORIGIN = 'https://www.youtube-nocookie.com';
const NO_ANSWER_AFTER = 12_000;
const PLAYING = 1;

export interface PlayerEvents {
  onPlaying(): void;
  onDetails(title: string, author: string): void;
  onProblem(message: string): void;
  // The video was removed before it ever started.
  onCancelled(): void;
}

export interface YouTubePlayer {
  load(item: YouTubeRef): void;
  // Pauses the video, or cancels it if it has not started yet.
  pause(): void;
  setVolume(volume: number): void;
}

const ERRORS: Record<number, string> = {
  2: 'That link doesn’t look like a valid video',
  5: 'This video can’t be played here',
  100: 'Video not found. It may be private or removed',
  101: 'The owner doesn’t allow this video on other sites',
  150: 'The owner doesn’t allow this video on other sites',
  153: 'YouTube couldn’t identify this site',
};

function embedUrl(item: YouTubeRef): string {
  const params = new URLSearchParams({
    autoplay: '1',
    enablejsapi: '1',
    origin: location.origin,
    playsinline: '1',
    rel: '0',
  });
  if (item.kind === 'playlist') params.set('list', item.id);
  return `${PLAYER_ORIGIN}/embed/${item.kind === 'playlist' ? 'videoseries' : item.id}?${params}`;
}

export function createYouTubePlayer(
  container: HTMLElement,
  getVolume: () => number,
  events: PlayerEvents,
): YouTubePlayer {
  let frame: HTMLIFrameElement | null = null;
  let state = -1;
  let connected = false;
  let hasPlayed = false;
  let helloTimer = 0;
  let noAnswerTimer = 0;

  function post(message: object): void {
    frame?.contentWindow?.postMessage(JSON.stringify({ id: 'lofi-desk', channel: 'widget', ...message }), PLAYER_ORIGIN);
  }
  function command(func: string, ...args: unknown[]): void {
    post({ event: 'command', func, args });
  }

  function unload(): void {
    window.clearInterval(helloTimer);
    window.clearTimeout(noAnswerTimer);
    frame?.remove();
    frame = null;
    state = -1;
    connected = false;
    hasPlayed = false;
  }

  function setState(next: number): void {
    const started = next === PLAYING && state !== PLAYING;
    state = next;
    if (next === PLAYING) hasPlayed = true;
    if (started) events.onPlaying();
  }

  window.addEventListener('message', (event) => {
    if (!frame || event.source !== frame.contentWindow || event.origin !== PLAYER_ORIGIN) return;
    let message: { event?: string; info?: unknown };
    try {
      message = JSON.parse(event.data);
    } catch {
      return;
    }

    if (!connected) {
      connected = true;
      window.clearInterval(helloTimer);
      window.clearTimeout(noAnswerTimer);
      command('setVolume', getVolume());
      ['onError', 'onAutoplayBlocked'].forEach((name) => command('addEventListener', name));
    }

    if (message.event === 'onError') {
      const code = Number(message.info);
      events.onProblem(`${ERRORS[code] ?? `YouTube error ${code}`}.`);
    } else if (message.event === 'onAutoplayBlocked') {
      events.onProblem('Press play in the video to start it.');
    } else if (typeof message.info === 'object' && message.info) {
      const info = message.info as { playerState?: unknown; videoData?: { title?: unknown; author?: unknown } };
      const { title, author } = info.videoData ?? {};
      if (typeof title === 'string' && title) events.onDetails(title, typeof author === 'string' ? author : '');
      if (typeof info.playerState === 'number') setState(info.playerState);
    }
  });

  return {
    load(item) {
      unload();
      frame = document.createElement('iframe');
      frame.title = 'YouTube video player';
      frame.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      frame.src = embedUrl(item);
      container.replaceChildren(frame);
      // The player only answers once it is ready, so keep saying hello until then.
      frame.addEventListener('load', () => {
        window.clearInterval(helloTimer);
        if (!connected) helloTimer = window.setInterval(() => post({ event: 'listening' }), 400);
      });
      noAnswerTimer = window.setTimeout(() => {
        window.clearInterval(helloTimer);
        events.onProblem('YouTube isn’t responding. Check your connection and try again.');
      }, NO_ANSWER_AFTER);
    },
    pause() {
      if (!frame) return;
      if (hasPlayed) {
        command('pauseVideo');
        return;
      }
      // Still loading: it would start playing later, over whatever plays now.
      unload();
      events.onCancelled();
    },
    setVolume(volume) {
      if (connected) command('setVolume', volume);
    },
  };
}
