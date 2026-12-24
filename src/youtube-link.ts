/* ---------------- YouTube link parsing ---------------- */
export interface YouTubeRef {
  kind: 'video' | 'playlist';
  id: string;
}

const VIDEO_ID = /^[\w-]{11}$/;
const LIST_ID = /^[\w-]{2,64}$/;
// Words YouTube uses in place of a video id, e.g. /embed/videoseries?list=…
const NOT_VIDEOS = ['videoseries', 'live_stream'];

export function isYouTubeRef(value: unknown): value is YouTubeRef {
  if (typeof value !== 'object' || value === null) return false;
  const { kind, id } = value as Partial<YouTubeRef>;
  if (typeof id !== 'string') return false;
  return kind === 'video' ? VIDEO_ID.test(id) : kind === 'playlist' && LIST_ID.test(id);
}

// Accepts youtube.com/watch?v=, youtu.be/, /live/, /shorts/, /embed/,
// /playlist?list= links, or a bare 11-character video id.
export function parseYouTubeLink(text: string): YouTubeRef | null {
  const raw = text.trim();
  if (VIDEO_ID.test(raw)) return { kind: 'video', id: raw };

  let url: URL;
  try {
    url = new URL(/^[a-z]+:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^(www|m|music)\./, '');
  let videoId: string | null | undefined;
  if (host === 'youtu.be') {
    videoId = url.pathname.split('/')[1];
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    videoId = url.searchParams.get('v') ?? url.pathname.match(/^\/(?:embed|live|shorts|v)\/([\w-]+)/)?.[1];
  } else {
    return null;
  }

  const listId = url.searchParams.get('list');
  const playlist: YouTubeRef | null = listId && LIST_ID.test(listId) ? { kind: 'playlist', id: listId } : null;
  if (url.pathname === '/playlist' && playlist) return playlist;
  if (videoId && VIDEO_ID.test(videoId) && !NOT_VIDEOS.includes(videoId)) return { kind: 'video', id: videoId };
  return playlist;
}

export function watchUrl(item: YouTubeRef): string {
  return item.kind === 'playlist'
    ? `https://www.youtube.com/playlist?list=${item.id}`
    : `https://www.youtube.com/watch?v=${item.id}`;
}

export function sameItem(a: YouTubeRef | null, b: YouTubeRef | null): boolean {
  return Boolean(a && b && a.kind === b.kind && a.id === b.id);
}
