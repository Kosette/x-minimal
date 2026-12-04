# X–Minimal privacy policy

Last updated December 4, 2026.

X–Minimal is a Chrome extension that restyles x.com. It has no account, analytics or server of its own. Media downloads use the third-party FxTwitter service as described below.

## What stays in your browser

X–Minimal keeps a few things on your device so it works the way you left it:

- Your settings, in the extension's own storage (`chrome.storage.local`) and in a copy on x.com's page storage, so the first frame of the page is already styled.
- The id of the newest post you read in your Following feed, for the line that marks where you stopped reading.
- A list of up to 500 numbers, one score per post you have scrolled past, used to mark standout posts. The list holds no post ids, names or text.
- X's own `night_mode` cookie, which X–Minimal sets when you choose dark or light so X draws the page that way.

Removing the extension deletes its own storage. The copies on x.com stay until you clear x.com's site data in Chrome.

## Requests it makes

X–Minimal runs on x.com, pro.x.com and twitter.com. It makes these requests:

- When you press "translate" on a post, it asks X's own translation service for that post, the same request X's "Translate post" button makes. (Auto-translate presses X's own "show translation" button, so X makes that request itself.)
- As you type in the palette (anywhere but tune), it asks X's own people search for accounts that match what you've typed, a moment after you stop, the same request X's search box makes as you type. Their avatars load from X's image server.
- When you press `download`, it sends the post ID to `api.fxtwitter.com` to find its media. FxTwitter receives your IP address and the requested post ID; the request does not include your X cookies or credentials. The images and videos are downloaded from X's media servers. Multiple images are assembled locally into an uncompressed ZIP. FxTwitter may not be able to access private or unavailable posts.

The translation and people-search requests go from your browser to X, signed in as you, as X's own page would make them. X–Minimal reads X's `ct0` cookie only to attach it to these requests.

## Reporting a problem

"report a problem" and "report a popup" in the palette copy an outline of the page to your clipboard (or save it as a file) and open X–Minimal's GitHub issue form in a new tab. The outline has tags and test ids, with names and text replaced by their lengths and outside links removed, plus your X–Minimal settings and version, your browser version and your platform. The form opens with the kind of page, the X–Minimal version and your browser filled in. Nothing is sent until you submit the issue yourself, and "copy a report" only copies the outline.

## Permissions

X–Minimal asks for `storage` to keep your settings, `downloads` to save media, and access to `api.fxtwitter.com` and `pbs.twimg.com` to look up posts and assemble image archives. Its content scripts run on x.com, pro.x.com and twitter.com so it can restyle those pages.

## Changes and contact

If this policy changes, the new version will be posted here with a new date. Questions go to [GitHub issues](https://github.com/os6/x-minimal/issues) or to [@codycollier](https://x.com/codycollier) on X.
