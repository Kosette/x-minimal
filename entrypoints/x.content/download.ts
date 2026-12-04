import { zipSync } from 'fflate';
import type { Media } from '../../lib/media';

type Reply = { ok: boolean; error?: string; media?: Media[]; data?: string };

async function request(message: object): Promise<Reply> {
  const reply = await browser.runtime.sendMessage(message) as Reply | undefined;
  if (!reply?.ok) throw new Error(reply?.error ?? 'Extension did not respond');
  return reply;
}

export async function downloadMedia(id: string): Promise<string> {
  const media = (await request({ type: 'rx:media', id })).media;
  if (!media?.length) throw new Error('No downloadable media in this post');
  const photos = media.filter((item) => item.type === 'photo');
  const videos = media.filter((item) => item.type === 'video');
  if (photos.length > 1) {
    const files: Record<string, Uint8Array> = {};
    for (const [index, photo] of photos.entries()) {
      const { data } = await request({ type: 'rx:media-photo', url: photo.url });
      if (!data) throw new Error('Image response is empty');
      const binary = atob(data);
      files[`x-${id}-${index + 1}.${photo.extension}`] = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    }
    const archive = zipSync(files, { level: 0 });
    const url = URL.createObjectURL(new Blob([Uint8Array.from(archive).buffer], { type: 'application/zip' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `x-${id}-photos.zip`;
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } else if (photos[0]) {
    await request({ type: 'rx:media-download', url: photos[0].url, filename: `x-${id}-1.${photos[0].extension}` });
  }
  for (const [index, video] of videos.entries()) {
    await request({ type: 'rx:media-download', url: video.url, filename: `x-${id}-${photos.length + index + 1}.mp4` });
  }
  return 'Download started';
}
