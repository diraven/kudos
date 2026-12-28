// Kudos cards for other pages, used like a small SDK. Serve this file and those it reaches (README.md) next to
// the page, then:
//
//   const kudos = await import('./kudos/sdk.js');
//   await kudos.shelf(element, links, { lang: 'cs' });
//
// Each card is the embed card: checked against the site's keys, linking to its page on the site, and drawn in a shadow
// root with the site's own stylesheet, so the host page's styles and the site's stay apart.

import config from './config.js';
import { open } from './codec.js';
import { LANGS, setLang } from './i18n.js';
import { h, badgeView } from './render.js';

const STYLE = new URL('./style.css', import.meta.url).href;

// A badge link, or just its fragment, to the fragment.
const fragmentOf = (link) => String(link).replace(/^[^#]*#/, '');

// One embed card for a badge link, linking to its page under home; rejects with a BadgeError for a broken or forged one.
export async function card(link, { lang, home = config.baseUrl } = {}) {
  if (lang in LANGS) setLang(lang);
  const fragment = fragmentOf(link);
  const { badge, issuer } = await open(fragment, config.keys);
  return h('div', { class: 'embed-wrap' }, badgeView(badge, { issuer, size: 'small', tag: 'a', href: `${home}#${fragment}` }));
}

// Fills host's shadow root with a grid of cards, in the order given, leaving out links that don't open.
// Resolves with the number of cards drawn.
export async function shelf(host, links, { lang } = {}) {
  const cards = (await Promise.allSettled(links.map((link) => card(link, { lang }))))
    .filter((result) => result.status === 'fulfilled').map((result) => result.value);
  const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
  root.replaceChildren(h('link', { rel: 'stylesheet', href: STYLE }), h('div', { class: 'shelf' }, cards));
  return cards.length;
}
