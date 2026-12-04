export type Media = { type: 'photo' | 'video'; url: string; extension: string };

function mediaUrl(value: unknown, type: Media['type']): string {
  if (typeof value !== 'string') throw new Error('Missing media URL');
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('Invalid media URL');
  }
  const host = type === 'photo' ? 'pbs.twimg.com' : 'video.twimg.com';
  if (url.protocol !== 'https:' || url.hostname !== host || url.port || url.username || url.password)
    throw new Error('Unsupported media host');
  return url.href;
}

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

export function parseMedia(response: unknown, id: string): Media[] {
  const tweet = record(record(response)?.tweet);
  if (!tweet || tweet.id !== id) throw new Error('FxTwitter returned an invalid post');
  const container = record(tweet.media);
  if (!container) return [];
  const all = Array.isArray(container.all)
    ? container.all
    : [...(Array.isArray(container.photos) ? container.photos : []), ...(Array.isArray(container.videos) ? container.videos : [])];
  return all.map((value): Media => {
    const item = record(value);
    if (!item) throw new Error('Invalid media item');
    if (item.type === 'photo') {
      const url = new URL(mediaUrl(item.url, 'photo'));
      const format = url.searchParams.get('format') ?? url.pathname.match(/\.(jpe?g|png|webp)$/i)?.[1] ?? '';
      if (!/^(jpe?g|png|webp)$/i.test(format)) throw new Error('Unsupported image format');
      url.searchParams.set('name', 'orig');
      return { type: 'photo', url: url.href, extension: format.toLowerCase().replace('jpeg', 'jpg') };
    }
    if (item.type === 'video' || item.type === 'gif') {
      const formats = Array.isArray(item.formats) ? item.formats : [];
      const mp4 = formats.map(record).filter((f): f is Record<string, unknown> => !!f && f.container === 'mp4' && typeof f.url === 'string')
        .sort((a, b) => (typeof b.bitrate === 'number' ? b.bitrate : 0) - (typeof a.bitrate === 'number' ? a.bitrate : 0))[0];
      const url = mediaUrl(mp4?.url ?? item.url, 'video');
      if (!/\.mp4$/i.test(new URL(url).pathname)) throw new Error('No downloadable MP4 for this video');
      return { type: 'video', url, extension: 'mp4' };
    }
    throw new Error('Unsupported media type');
  });
}

export function validateMediaUrl(url: unknown, type: Media['type']): string {
  return mediaUrl(url, type);
}
