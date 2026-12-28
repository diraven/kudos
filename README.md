# Kudos

Game-style kudos you make for yourself or someone who earned them, shared as a link: <https://kudos.diraven.com>.

Kudos live entirely in their links. The site is a static page that reads them from the URL fragment, which browsers never send to the server, so nothing is stored on it or tracked. Your collection stays in your browser, unless you turn on sync, which encrypts it before it leaves.

## Why

Kudos is for anyone having a hard time: low days, burnout, depression, or a plain "I did nothing this year" mood.

Your brain has a habit of filing everything you've done under "meh, not a big deal". A daily reminder of what you actually did helps push back: the big wins, the small ones, the ones you'd never call achievements. Printed certificates never worked for me; my inner critic-accountant threw them out as "not real". A goofy game badge with a pun for a name and a shiny hexagon? Got right past him.

So make some for yourself, keep them, and scroll through them on a grey day. Something like **Touch Grass** 🌿 (go for a walk while the couch was winning), **Inbox Hero** 📬 (answer the email you'd been dodging for two weeks) or **Real Dinner** 🍳 (cook something instead of eating cereal over the sink).

Or send one to somebody. Your friend, your significant other, your boss or a coworker. The one who finally fixed the office printer, answered the phone call they'd been dreading all week, or kept the houseplant alive for a whole year. Let's spread a bit of happiness.

## Using it

- **Make one** by editing the card itself: tap any part of it, then add it to your collection or just copy the link. The date is the day you make it.
- **Visit your hall:** with a collection, the site opens on a random few of your own and received kudos, one of the rarest first and the rest of other rarities, to look back at.
- **Your first one** earns you one from the site, once.
- **Keep a collection** of what you made and what you were sent: hang tags on it, filter it, edit it; Profile renames and deletes tags. A link you edited still finds its kudos. Without sync, the collection lives in your browser's storage only, so save a backup under Profile now and then; restoring one adds to what is there.
- **Sync your devices** without an account: turn it on under Profile, then scan the code on the other device. Whoever has the code can read and change the collection, and without it nobody can, the site included.
- **Share a card** with its link, or from the ⋯ below it with an embed code or an image.
- **Say who you are** under Profile. The first name signs your new kudos, and all of them together sort the collection into mine, sent and received. Where that gets one wrong, change it on its card.
- **Copy an emoji** from <https://kudos.diraven.com/emoji/>, the builder's picker on a page of its own (linked at the bottom of every page), for places with no emoji picker, like a Discord form on a computer. `?lang=` works there too.
- **Embed one** with an iframe: `https://kudos.diraven.com/?embed#<kudos>`. Clicking the card opens the full page.
- **Draw cards in your own page** with the SDK (below).
- **Languages:** English, Czech, German, Polish and Ukrainian, picked from the browser or under Profile (at the bottom of the page while you have no collection); `?lang=cs` forces one, e.g. in an embed. The text on a card stays as written.
- **Rarities:** common, uncommon, rare, epic, legendary, and unique. Unique kudos carry an Ed25519 signature and can only come from the site owner.

## Changing signed kudos

The owner can edit signed kudos in the collection: choose "Use my key" on one or under Profile, and pick the private key file. It is asked for once in every browser, which then signs with the key but can't give it out again. The key is never synced or put in a backup, and Profile has a button to remove it.

## SDK

`src/sdk.js` draws badge cards in another page, the same cards the embed shows (the embed view uses it too).

- **Install:** serve `sdk.js` and every file it reaches, followed through its relative imports and `new URL('./…', import.meta.url)` references, side by side in one folder. Today that's `card.js`, `codec.js`, `config.js`, `i18n.js`, `logo.js`, `render.js` and `style.css`.
- **`card(link, { lang, home })`** resolves with one card for a badge link or its fragment, checked against the keys in `config.js` and linking to its page under `home` (default `config.baseUrl`). It rejects with a `BadgeError` for a broken or forged link.
- **`shelf(element, links, { lang })`** fills the element's shadow root with a grid of cards in the order given, leaving out links that don't open, and resolves with the number drawn.
- **Host page:** needs only same-origin module scripts and stylesheets, so it works under a strict CSP. Cards follow the viewer's light or dark scheme.
- **Stability:** those two functions, their options, and the reachable-files rule are the public interface. The look lives in `card.js`, which draws a card as one SVG, and `style.css` moves its stars and shines, both in the site and in a shadow root (`:root, :host`), so a change reaches every host on its next install.
- **Without a browser:** `cardSvg()` in `card.js` needs no page. Give it a function that measures text in your font, and any program that draws SVG can turn the result into a picture.

## Link format (v1)

`#1.<data>[.<signature>]`

- `data` is base64url of the raw-deflated JSON badge.
- `signature` is base64url of an Ed25519 signature over the UTF-8 bytes of `1.<data>`, checked against the public keys in `src/config.js`.

| Key | Field | Rules |
| --- | --- | --- |
| `t` | title | required, up to 60 characters |
| `d` | description | up to 200 characters |
| `i` | icon | one emoji or up to two letters |
| `r` | rarity | `common` (default), `uncommon`, `rare`, `epic`, `legendary`, `unique` |
| `to` | who unlocked it, shown as "Unlocked by …" | up to 40 characters |
| `by` | giver | up to 40 characters |
| `on` | date | `YYYY`, `YYYY-MM` or `YYYY-MM-DD` |
| `k` | signing key id | required for signed badges |

`tools/kudos.mjs` builds links from a JSON file and signs them: `node tools/kudos.mjs link badge.json --key private.pem`.

## Support

If kudos made your day, donate to [Come Back Alive](https://savelife.in.ua/en/donate-en/) (Повернись живим), a Ukrainian foundation that helps Ukraine's defenders.

## Development

`npm install`, then `npm run dev` serves the pages as you edit them. Sync needs its server too: `npx wrangler d1 migrations apply DB --local` once, then `npx wrangler dev`, which builds the site and runs all of it. `npm test` builds it and runs every check (needs Playwright).

- **`src/app/`** is the site's pages and dialogs, in [Svelte](https://svelte.dev). `App.svelte` picks the page for the address, `ui.svelte.js` holds what they share, and `syncing.svelte.js` decides when a sync runs.
- **`src/`** is everything that isn't a page, in plain JavaScript. `card.js` is the card's whole design, as one SVG. `render.js` and `style.css` put it in a page and move it, here and in other sites through the SDK; the editor and the share image use the same drawing. `collection.js` keeps the kudos, `sync.js` merges and uploads them, and `secret.js` makes the keys and encrypts.
- **`tests/fixture.json`** is a made-up collection, from `tools/fixture.mjs`. The tests use it, and previews start with it (`PREVIEW=1 npm run build` makes one here). The site itself never holds it or trusts its key.
- **`worker/`** answers `/api/*`.
- **`public/`** is served as it is.

A Cloudflare Worker (`wrangler.jsonc`) serves `dist/`, which `npm run build` makes: the pages, `public/`, and the SDK's files unchanged under `/src/` (listed in `vite.config.js`). Cloudflare builds and deploys every push to `main`, and a preview of every branch.

### Sync

Every device holds the same random 32-byte secret, from which it derives a storage ID, a write token and an encryption key (HKDF-SHA-256, AES-256-GCM). The server (`worker/`, with a Cloudflare D1 database) keeps one encrypted copy per ID and a hash of the token. A save names the version it was based on and is refused if another device saved first; that device then downloads, merges and tries again.

- **Limits:** 256 KB for one collection, plus daily limits per collection, per network and for the whole site, all in `worker/limits.js`. Addresses are counted as a hash with a salt that changes daily, and the counts are deleted the next night. Cloudflare's own rule for `/api/` (50 requests in 10 seconds per address) is set in its dashboard. A collection nobody opens for two years is deleted.
- **Database changes** are numbered files in `migrations/`. Before merging one, run `npx wrangler d1 migrations apply kudos --remote`. Previews of branches share a database of their own, `kudos-preview`.

## License

[PolyForm Noncommercial 1.0.0](LICENSE.md): free to use, change and share for any noncommercial purpose.
