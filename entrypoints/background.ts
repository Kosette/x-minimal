import { KEY, sanitize } from '../lib/settings';
import { parseMedia, validateMediaUrl } from '../lib/media';

const RECEIVER = `${__RECEIVER__}/capture`;

// The toolbar icon and ⌥⇧R both flip x–minimal on and off. The content script
// listens to storage, so every open x.com tab follows at once.
export default defineBackground(() => {
  async function toggle() {
    const got = await browser.storage.local.get(KEY);
    const s = sanitize(got[KEY]);
    s.enabled = !s.enabled;
    await browser.storage.local.set({ [KEY]: s });
    await badge(s.enabled);
  }

  async function badge(on: boolean) {
    await browser.action.setBadgeText({ text: on ? '' : 'off' });
    await browser.action.setBadgeBackgroundColor({ color: '#111111' });
  }

  // Dev builds only (X_MINIMAL_DEV): ⌘K → "send page structure" posts one text
  // file to the maintainer's receiver (scripts/receiver.ts). A release build
  // has no receiver (see the README).
  if (__DEV__) browser.runtime.onMessage.addListener((msg: unknown) => {
    const m = msg as { type?: string; name?: string; text?: string };
    if (m?.type !== 'rx:send' || typeof m.text !== 'string') return;
    return fetch(RECEIVER, { method: 'POST', headers: { 'content-type': 'text/plain', 'x-rx-name': m.name ?? 'page', 'x-rx-token': __RECEIVER_TOKEN__ }, body: m.text })
      .then((r) => ({ ok: r.ok, error: r.ok ? undefined : `HTTP ${r.status}` }))
      .catch((e: Error) => ({ ok: false, error: e.message }));
  });

  browser.runtime.onMessage.addListener((msg: unknown, sender) => {
    const m = msg as { type?: string; id?: unknown; url?: unknown; filename?: unknown };
    if (!['rx:media', 'rx:media-photo', 'rx:media-download'].includes(m?.type ?? '')) return;
    if (sender.id !== browser.runtime.id || !sender.tab || !/^https:\/\/(x\.com|twitter\.com|pro\.x\.com)\//.test(sender.url ?? ''))
      return Promise.resolve({ ok: false, error: 'Invalid sender' });
    return (async () => {
      try {
        if (m.type === 'rx:media') {
          if (typeof m.id !== 'string' || !/^\d{1,20}$/.test(m.id)) throw new Error('Invalid post ID');
          const response = await fetch(`https://api.fxtwitter.com/status/${m.id}`, { credentials: 'omit', redirect: 'error' });
          if (!response.ok) throw new Error(`FxTwitter HTTP ${response.status}`);
          return { ok: true, media: parseMedia(await response.json(), m.id) };
        }
        if (m.type === 'rx:media-photo') {
          const url = validateMediaUrl(m.url, 'photo');
          const response = await fetch(url, { credentials: 'omit', redirect: 'error' });
          if (!response.ok) throw new Error(`Image HTTP ${response.status}`);
          const limit = 25_000_000;
          if (Number(response.headers.get('content-length')) > limit) throw new Error('Image is too large');
          if (!response.body) throw new Error('Image response is empty');
          const reader = response.body.getReader();
          const chunks: Uint8Array[] = [];
          let size = 0;
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            size += value.length;
            if (size > limit) {
              await reader.cancel();
              throw new Error('Image is too large');
            }
            chunks.push(value);
          }
          const bytes = new Uint8Array(size);
          let offset = 0;
          for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
          let binary = '';
          for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
          return { ok: true, data: btoa(binary) };
        }
        if (typeof m.filename !== 'string' || !/^x-\d{1,20}-\d+\.(jpg|png|webp|mp4)$/.test(m.filename))
          throw new Error('Invalid filename');
        const type = m.filename.endsWith('.mp4') ? 'video' : 'photo';
        const url = validateMediaUrl(m.url, type);
        await browser.downloads.download({ url, filename: m.filename, conflictAction: 'uniquify' });
        return { ok: true };
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : String(error) };
      }
    })();
  });

  // ⌘K → "report a problem": open GitHub's issue form (filled in by the content script) in a tab beside this one.
  // Only this repo's new-issue form, and only from this extension's own content script.
  browser.runtime.onMessage.addListener((msg: unknown, sender) => {
    const m = msg as { type?: string; url?: string };
    if (m?.type !== 'rx:issue' || typeof m.url !== 'string' || sender.id !== browser.runtime.id) return;
    const home = (browser.runtime.getManifest().homepage_url ?? '').replace(/\/$/, '');
    if (!home.startsWith('https://github.com/') || !m.url.startsWith(`${home}/issues/new?`)) return;
    return browser.tabs.create({ url: m.url, index: sender.tab ? sender.tab.index + 1 : undefined }).then(() => true);
  });

  browser.action.onClicked.addListener(() => void toggle());
  browser.commands.onCommand.addListener((c) => {
    if (c === 'toggle') void toggle();
  });
  // Installed or updated: the badge says what is stored (nothing stored is "on").
  browser.runtime.onInstalled.addListener(async () => {
    const got = await browser.storage.local.get(KEY);
    await badge(sanitize(got[KEY]).enabled);
  });
  browser.runtime.onStartup.addListener(async () => {
    const got = await browser.storage.local.get(KEY);
    await badge(sanitize(got[KEY]).enabled);
  });
});
