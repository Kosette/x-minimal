import { afterEach, expect, test } from 'bun:test';
import { unzipSync } from 'fflate';
import { parseMedia, validateMediaUrl } from '../lib/media';
import { downloadMedia } from '../entrypoints/x.content/download';

const photo = (name: string) => ({ type: 'photo', url: `https://pbs.twimg.com/media/${name}?format=jpg&name=small` });
const envelope = (all: unknown[]) => ({ tweet: { id: '123', media: { all } } });

test('parses original photos and the highest-bitrate MP4', () => {
  const media = parseMedia(envelope([photo('first'), {
    type: 'video', url: 'https://video.twimg.com/low.mp4',
    formats: [
      { container: 'mp4', bitrate: 100, url: 'https://video.twimg.com/low.mp4' },
      { container: 'mp4', bitrate: 200, url: 'https://video.twimg.com/high.mp4' },
      { container: 'm3u8', bitrate: 300, url: 'https://video.twimg.com/live.m3u8' },
    ],
  }]), '123');
  expect(media[0]?.url).toBe('https://pbs.twimg.com/media/first?format=jpg&name=orig');
  expect(media[1]?.url).toBe('https://video.twimg.com/high.mp4');
  expect(parseMedia({ tweet: { id: '123' } }, '123')).toEqual([]);
});

test('rejects mismatched posts and untrusted or malformed media URLs', () => {
  expect(() => parseMedia(envelope([photo('first')]), '456')).toThrow();
  expect(() => parseMedia(envelope([{ type: 'photo', url: 'https://pbs.twimg.com.evil.example/a.jpg' }]), '123')).toThrow();
  expect(() => validateMediaUrl('http://pbs.twimg.com/a.jpg', 'photo')).toThrow();
  expect(() => validateMediaUrl('https://video.twimg.com/a.mp4', 'photo')).toThrow();
  expect(() => parseMedia(envelope([{ type: 'video', url: 'https://video.twimg.com/a.m3u8' }]), '123')).toThrow('No downloadable MP4');
});

const originalBrowser = globalThis.browser;
const originalDocument = globalThis.document;
const originalWindow = globalThis.window;
const originalCreate = URL.createObjectURL;
const originalRevoke = URL.revokeObjectURL;
afterEach(() => {
  globalThis.browser = originalBrowser;
  globalThis.document = originalDocument;
  globalThis.window = originalWindow;
  URL.createObjectURL = originalCreate;
  URL.revokeObjectURL = originalRevoke;
});

test('downloads multiple photos as a ZIP with stored, uncompressed files', async () => {
  const media = parseMedia(envelope([photo('first'), photo('second')]), '123');
  const messages: object[] = [];
  globalThis.browser = { runtime: { sendMessage: async (message: { type: string; url?: string }) => {
    messages.push(message);
    if (message.type === 'rx:media') return { ok: true, media };
    return { ok: true, data: btoa(message.url?.includes('first') ? 'first image' : 'second image') };
  } } } as typeof browser;
  let blob: Blob | undefined;
  let filename = '';
  URL.createObjectURL = (value) => { blob = value; return 'blob:test'; };
  URL.revokeObjectURL = () => {};
  globalThis.document = {
    createElement: () => ({ click() { filename = this.download; }, remove() {} }),
    body: { append() {} },
  } as unknown as Document;
  globalThis.window = { setTimeout: () => 0 } as unknown as Window & typeof globalThis;
  expect(await downloadMedia('123')).toBe('Download started');
  expect(filename).toBe('x-123-photos.zip');
  const bytes = new Uint8Array(await blob!.arrayBuffer());
  expect(new DataView(bytes.buffer).getUint16(8, true)).toBe(0);
  const files = unzipSync(bytes);
  expect(new TextDecoder().decode(files['x-123-1.jpg'])).toBe('first image');
  expect(new TextDecoder().decode(files['x-123-2.jpg'])).toBe('second image');
  expect(messages).toHaveLength(3);
});

test('downloads a single photo and video separately', async () => {
  const media = parseMedia(envelope([photo('first'), {
    type: 'gif', formats: [{ container: 'mp4', url: 'https://video.twimg.com/gif.mp4' }],
  }]), '123');
  const calls: object[] = [];
  globalThis.browser = { runtime: { sendMessage: async (message: { type: string }) => {
    calls.push(message);
    return message.type === 'rx:media' ? { ok: true, media } : { ok: true };
  } } } as typeof browser;
  expect(await downloadMedia('123')).toBe('Download started');
  expect(calls).toEqual([
    { type: 'rx:media', id: '123' },
    { type: 'rx:media-download', url: 'https://pbs.twimg.com/media/first?format=jpg&name=orig', filename: 'x-123-1.jpg' },
    { type: 'rx:media-download', url: 'https://video.twimg.com/gif.mp4', filename: 'x-123-2.mp4' },
  ]);
});

test('surfaces service errors instead of claiming a download', async () => {
  globalThis.browser = { runtime: { sendMessage: async () => ({ ok: false, error: 'FxTwitter HTTP 404' }) } } as typeof browser;
  await expect(downloadMedia('123')).rejects.toThrow('FxTwitter HTTP 404');
});
