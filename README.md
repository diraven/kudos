# Kudos

Game-style achievements you make for yourself or someone who earned one, shared as a link: <https://kudos.diraven.com>.

Each badge lives entirely in its link. The site is a static page that reads the badge from the URL fragment, which browsers never send to the server, so nothing is stored or tracked.

## Why

Kudos is for anyone having a hard time: low days, burnout, depression, or a plain "I did nothing this year" mood.

Your brain has a habit of filing everything you've done under "meh, not a big deal". A daily reminder of what you actually did helps push back: the big wins, the small ones, the ones you'd never call achievements. Printed certificates never worked for me; my inner critic-accountant threw them out as "not real". A goofy game badge with a pun for a name and a shiny hexagon? Got right past him.

So make some for yourself, keep them, and scroll through them on a grey day. Something like **Touch Grass** 🌿 (go for a walk while the couch was winning), **Inbox Hero** 📬 (answer the email you'd been dodging for two weeks) or **Real Dinner** 🍳 (cook something instead of eating cereal over the sink).

Or send one to somebody. Your friend, your significant other, your boss or a coworker. The one who finally fixed the office printer, answered the phone call they'd been dreading all week, or kept the houseplant alive for a whole year. Let's spread a bit of happiness.

## Using it

- **Make one** in the builder, then copy the link, copy an embed code, or download an image.
- **Embed one** with an iframe: `https://kudos.diraven.com/?embed#<badge>`. Clicking the card opens the full page.
- **Draw cards in your own page** with `src/sdk.js`: serve `src/` next to the page (app.js, picker.js and emoji/ aren't needed), then `(await import('./kudos/sdk.js')).shelf(element, links, { lang })` draws the embed cards in the element's shadow root; `card(link)` gives one.
- **Languages:** English, Czech, German, Polish and Ukrainian, picked from the browser or the language menu; `?lang=cs` forces one, e.g. in an embed. Badge text stays as written.
- **Rarities:** common, uncommon, rare, epic, legendary, and unique. Unique badges carry an Ed25519 signature and can only come from the site owner.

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

No build step: serve the folder and open `index.html`. `npm test` runs the format tests and a browser check (needs Playwright).

## License

[PolyForm Noncommercial 1.0.0](LICENSE.md): free to use, change and share for any noncommercial purpose.
