import { defineConfig } from 'wxt';
import { devToken } from './scripts/dev-token';

// x–minimal: X in one column, with words for icons. Content scripts on X's own sites, one
// permissions for settings and downloads. X_MINIMAL_E2E builds a test copy that also
// opens the rail's shadow root so tests can reach inside it.
const e2e = !!process.env.X_MINIMAL_E2E;
// X_MINIMAL_DEV adds the maintainer's tools: ⌘K entries that post a page outline or
// a style report to a receiver on your own machine (scripts/receiver.ts).
// Release builds have neither the entries nor the host permission.
const dev = !!process.env.X_MINIMAL_DEV;
const receiver = process.env.X_MINIMAL_RECEIVER ?? 'http://localhost:3471';
// The receiver takes uploads only with the key in .auth/dev-token: a dev build carries it; a release has none.
const receiverToken = dev ? devToken() : '';

export default defineConfig({
  outDir: e2e ? '.output-e2e' : '.output',
  manifestVersion: 3,
  vite: () => ({
    define: { __E2E__: JSON.stringify(e2e), __DEV__: JSON.stringify(dev), __RECEIVER__: JSON.stringify(receiver), __RECEIVER_TOKEN__: JSON.stringify(receiverToken) },
    // cssTarget below nesting support: the minifier otherwise folds rules that
    // share a prefix into nested rules, which the content script's selector
    // rewriting (groupRules) passes through untouched.
    build: { modulePreload: { polyfill: false }, cssTarget: 'chrome105' },
  }),
  manifest: () => ({
    name: 'x–minimal: a quiet theme for x / twitter',
    short_name: 'x–minimal',
    description: 'restyles x (twitter) as one quiet column in dark or light, with words in place of icons. it collects no data.',
    homepage_url: 'https://github.com/os6/x-minimal',
    permissions: ['storage', 'downloads'],
    host_permissions: ['https://api.fxtwitter.com/*', 'https://pbs.twimg.com/*', ...(dev ? [`${receiver}/*`] : [])],
    action: { default_title: 'turn x–minimal on or off (⌥⇧r)' },
    commands: {
      toggle: {
        suggested_key: { default: 'Alt+Shift+R', mac: 'Alt+Shift+R' },
        description: 'turn x–minimal on or off',
      },
    },
  }),
});
