// One kudos, big, with everything you can do with it.

import config from './config.js';
import { open } from './codec.js';
import { add, byLink, fieldsOf, load, putBack, remove } from './collection.js';
import { startCopy } from './editor.js';
import { h, badgeView, drawCard, celebrate, starSky, SKY_TIERS } from './render.js';
import { t, errorText } from './i18n.js';
import { app, button, copy, download, go, home, siteFooter, toast } from './ui.js';

async function downloadPng(badge, issuer) {
  const canvas = await drawCard(badge, { issuer, host: location.host });
  const slug = badge.t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 40) || 'card';
  canvas.toBlob((blob) => download(blob, `kudos-${slug}.png`), 'image/png');
}

const embedCode = (link, title) =>
  `<iframe src="${home}?embed#${link}" width="440" height="176" style="border:0;max-width:100%" title="Kudos: ${title.replace(/[<>&"]/g, '')}" loading="lazy"></iframe>`;

// The way back: to the collection, or to making the first one.
const back = () => h('a', { class: 'back', href: '#' }, load().items.length ? `← ${t('myKudos')}` : t('makeOne'));

// The "⋯" button and its list of [label, run, kind].
function menu(actions) {
  const items = h('div', { class: 'menu-list', role: 'menu', hidden: true }, actions.map(([label, run, kind]) =>
    h('button', { type: 'button', role: 'menuitem', class: kind, onclick: () => { toggle(false); run(); } }, label)));
  const more = h('button', { class: 'btn', type: 'button', 'aria-label': t('more'), 'aria-haspopup': 'menu', 'aria-expanded': 'false', onclick: () => toggle(items.hidden) }, '⋯');
  const toggle = (shown) => {
    items.hidden = !shown;
    more.setAttribute('aria-expanded', String(shown));
    if (shown) { items.firstChild.focus(); addEventListener('pointerdown', outside); } else removeEventListener('pointerdown', outside);
  };
  const node = h('div', {
    class: 'menu',
    onkeydown: (e) => { if (e.key === 'Escape' && !items.hidden) { toggle(false); more.focus(); } },
    // Safari doesn't focus a button that is pressed, so focus going nowhere may be a press inside
    onfocusout: (e) => { if (e.relatedTarget && !node.contains(e.relatedTarget)) toggle(false); },
  }, more, items);
  const outside = (e) => { if (!node.contains(e.target)) toggle(false); };
  return node;
}

// Opens a link. One the collection knows, in any form it ever had, shows the entry as it is now.
// asSent: show the link exactly as it came, even so. again: drawn anew in place, without the celebration.
export async function viewer(link, { asSent = false, again = false } = {}) {
  const at = location.hash;
  let opened, entry;
  try {
    opened = await open(link, config.keys);
    // a card still opens where the browser can't look it up, such as over plain http
    entry = await byLink(link).catch(() => null);
    if (entry && !asSent) opened = await open(entry.link, config.keys);
  } catch (e) {
    if (location.hash === at) cantOpen(e);
    return;
  }
  // the visitor may have moved on while the link was being read
  if (location.hash !== at) return;
  document.body.className = '';

  const { badge, issuer } = opened;
  const current = entry && !asSent ? entry.link : link;
  const changed = entry && entry.link !== link;

  const keep = async () => {
    const received = t('tag.received');
    if (!await add(link, opened, load().tags.includes(received) ? [received] : [])) { toast(t('saveFailed')); return; }
    toast(t('added'));
    viewer(link, { again: true });
  };
  const drop = () => {
    if (!remove(entry.id)) { toast(t('saveFailed')); return; }
    go('');
    toast(t('removed'), { label: t('undo'), run: () => { putBack(entry); go(entry.link); } });
  };
  const copyLink = () => copy(`${home}#${current}`, t('linkCopied'));

  let main = button(`✎ ${t('edit')}`, () => go(`edit-${entry?.id}`), 'primary');
  if (!entry) main = button(`★ ${t('addToMine')}`, keep, 'primary');
  else if (asSent) main = button(t('showMine'), () => viewer(link, { again: true }), 'primary');
  else if (issuer) main = button(t('copyLink'), copyLink, 'primary');

  document.title = `${badge.t} · Kudos`;
  const sky = SKY_TIERS.includes(badge.r);
  app.replaceChildren(
    h('section', { class: `viewer${sky ? ` sky sky-${badge.r}` : ''}${asSent ? ' as-sent' : ''}` },
      sky && starSky(),
      back(),
      h('div', { class: 'viewer-inner' },
        h('p', { class: 'kicker' }, t('kicker')),
        h('div', { class: again ? '' : 'reveal' }, badgeView(badge, { issuer, issuerUrl: config.keys.find((key) => key.owner === issuer)?.url, size: 'big' })),
        entry && !asSent && entry.tags.length > 0 && h('p', { class: 'note' }, `${t('tags')}: ${entry.tags.join(', ')}`),
        entry && !asSent && issuer && h('p', { class: 'note' }, t('signedLocked')),
        changed && h('p', { class: 'note' }, t(asSent ? 'asSent' : 'editedSince'), ' ',
          !asSent && h('button', { class: 'link', type: 'button', onclick: () => viewer(link, { asSent: true, again: true }) }, t('showAsSent'))),
        h('div', { class: 'actions' }, main, menu([
          [t('copyLink'), copyLink],
          [t('copyEmbed'), () => copy(embedCode(current, badge.t), t('embedCopied'))],
          [t('download'), () => downloadPng(badge, issuer)],
          // a unique one needs the owner's signature, which a copy can't have
          [t('makeCopy'), () => startCopy({ ...fieldsOf(badge), r: badge.r === 'unique' ? 'legendary' : badge.r }, entry?.tags)],
          ...(asSent ? [[t('addToMine'), keep]] : []),
          ...(entry && !asSent ? [[t('remove'), drop, 'danger']] : []),
        ]))),
      siteFooter()),
  );
  if (!again) celebrate(badge.r, app.querySelector('.badge.big .hex'));
}

function cantOpen(error) {
  document.body.className = '';
  document.title = 'Kudos';
  app.replaceChildren(
    h('section', { class: 'viewer' },
      h('div', { class: 'viewer-inner' },
        h('div', { class: 'error' },
          h('h1', {}, t('cantOpen')),
          h('p', {}, error?.code ? errorText(error) : t('readFailed'))),
        h('div', { class: 'actions' }, h('a', { class: 'btn primary', href: '#' }, load().items.length ? t('myKudos') : t('makeOne')))),
      siteFooter()),
  );
}
