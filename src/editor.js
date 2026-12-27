// Makes new kudos, or changes ones in the collection, on the card itself: every part of it is a field, edited where it shows.

import { BadgeError, TIERS, SIGNED_ONLY } from './codec.js';
import { add, amend, fieldsOf, load, make, sameAs, tagsFor, TAG_LENGTH } from './collection.js';
import { h, badgeView, starSky, formatDate, SKY_TIERS, DEFAULT_ICON, iconClass } from './render.js';
import { t, errorText } from './i18n.js';
import { siteHeader } from './header.js';
import { emojiPicker } from './picker.js';
import { app, button, copy, go, home, siteFooter, toast } from './ui.js';

const EMPTY = { t: '', d: '', i: '🏆', r: 'common', to: '', by: '' };
// The visitor's own time zone.
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// ---------- drafts ----------

// What was typed survives a language switch and a reload of the tab. Where the browser blocks storage, only the switch.
// There is one for new kudos, one for a copy, and one for each entry being changed.
const drafts = {
  name: (id) => `kudos-draft-${id}`,
  kept: {},
  get(id) {
    try { return this.kept[this.name(id)] ?? JSON.parse(sessionStorage.getItem(this.name(id))); } catch { return null; }
  },
  set(id, draft) {
    this.kept[this.name(id)] = draft;
    try { sessionStorage.setItem(this.name(id), JSON.stringify(draft)); } catch { /* kept above */ }
  },
  drop(id) {
    delete this.kept[this.name(id)];
    try { sessionStorage.removeItem(this.name(id)); } catch { /* never stored */ }
  },
};

export function startCopy(fields, tags) {
  drafts.set('copy', { fields, tags });
  go('copy');
}

// ---------- the page ----------

// Edit a field's own width or height to fit what's in it, like the card's text it stands in for.
function fit(field) {
  if (field.tagName === 'TEXTAREA') {
    field.style.height = 'auto';
    field.style.height = `${field.scrollHeight}px`;
  } else {
    field.size = Math.max(field.value.length, field.placeholder.length, 1) + 1;
  }
}

// entry: the one to change, or nothing for new kudos. draft: which draft holds what was typed.
export function editor({ entry, draft: id = entry?.id ?? 'new' } = {}) {
  const draft = drafts.get(id);
  const { names, tags: known, items } = load();
  const state = { ...EMPTY, ...(entry ? fieldsOf(entry) : { by: names[0] ?? '' }), ...draft?.fields, on: entry?.on };
  // null until the visitor picks some: until then they follow what the card says
  let picked = draft?.tags ?? entry?.tags ?? null;
  const tags = () => picked ?? tagsFor(state, 'mine');
  // a giver left as it came isn't kept, so it follows the visitor's name when that changes
  const keep = () => {
    const { by, ...rest } = state;
    drafts.set(id, { fields: !entry && by === (names[0] ?? '') ? rest : state, tags: picked });
  };

  document.body.className = '';
  document.title = entry ? `${t('edit')}: ${entry.t} · Kudos` : t('builderTitle');

  // A wrong field turns red, but only once it has been left, or once a button has been tried, which also says
  // in words what's wrong; until then the card stays a calm example. Fixing a field clears its red at once.
  const FIELD_OF = { no_title: 't', bad_icon: 'i' };
  const ORDER = ['t', 'i', 'd', 'to', 'by'];
  let wrong = new Set();
  let reason = null;
  const touched = new Set();
  let tried = false;
  const problem = h('p', { class: 'problem', role: 'alert' });
  const paint = () => {
    problem.textContent = tried && reason ? errorText(reason) : '';
    for (const [key, nodes] of Object.entries(fields)) {
      nodes.forEach((n) => n.setAttribute('aria-invalid', String(wrong.has(key) && (tried || touched.has(key)))));
    }
  };

  // Reads the card as it stands: { link, badge } when it's finished, or null, with `wrong` saying what's left.
  let checks = 0;
  async function check() {
    const ticket = ++checks;
    // new kudos are dated the day they're made, never by hand, even if the page was opened the day before
    if (!entry) { state.on = today(); when.textContent = formatDate(state.on); }
    const now = new Set();
    let made = null;
    let error = null;
    try {
      // checked as if titled, so a bad icon shows while the title is still empty
      made = await make({ ...state, t: state.t.trim() || '-' });
    } catch (e) {
      now.add(FIELD_OF[e.code] ?? e.params?.field ?? 't');
      error = e;
    }
    if (!state.t.trim()) { now.add('t'); error = new BadgeError('no_title', 'title is required'); }
    if (ticket === checks) { wrong = now; reason = error; paint(); }
    return now.size ? null : made;
  }
  const update = () => { keep(); check(); tagPick.show(tags()); };

  // A button does its job on a finished card; on an unfinished one it shows what's left and goes to the first of it.
  const act = (run) => async () => {
    const made = await check();
    if (made) { run(made); return; }
    tried = true;
    paint();
    const first = ORDER.find((key) => wrong.has(key));
    const node = first === 'i' ? fields.i[1] : fields[first]?.[0];
    node?.focus();
    node?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };

  const save = async ({ link, read }) => {
    tagPick.finish();
    const twin = sameAs(link);
    if (twin && twin.id !== entry?.id) {
      drafts.drop(id);
      toast(t('haveIt'));
      go(twin.link);
      return;
    }
    if (!await (entry ? amend(entry, link, read, tags()) : add(link, read, tags()))) { toast(t('saveFailed')); return; }
    drafts.drop(id);
    toast(t(entry ? 'saved' : 'added'));
    go(link);
  };

  // One field of the card: its value is the state's, and typing updates both.
  const field = (key, tag, attrs) => {
    const node = h(tag, {
      ...attrs,
      'aria-label': t(`field.${key}`),
      title: attrs.title ?? t(`field.${key}`),
      oninput: () => {
        // a title is one paragraph, however it wraps
        if (key === 't' && node.value.includes('\n')) node.value = node.value.replace(/\n+/g, ' ');
        state[key] = node.value;
        fit(node);
        update();
      },
      onkeydown: key === 't' ? (e) => { if (e.key === 'Enter') e.preventDefault(); } : undefined,
      onblur: () => { touched.add(key); paint(); },
    });
    node.value = state[key];
    return node;
  };

  // the example card shows faded until replaced; a required field left empty is outlined in red
  const titleField = field('t', 'textarea', { class: 'title', rows: 1, maxlength: 60, required: true, placeholder: t('defaultTitle') });
  const descField = field('d', 'textarea', { class: 'desc', rows: 1, maxlength: 200, placeholder: t('defaultDesc'), title: t('descHint') });
  const toField = field('to', 'input', { type: 'text', class: 'to', maxlength: 40, placeholder: t('field.to') });
  const byField = field('by', 'input', { type: 'text', class: 'by', maxlength: 40, placeholder: t('field.by') });

  const when = h('span', { class: 'when' }, formatDate(state.on));

  // the tier is the band's own label, as a menu; unique ones come signed from the site owner, never from here
  const tierSelect = h('select', {
    'aria-label': t('field.r'),
    onchange: () => { state.r = tierSelect.value; retier(); update(); },
  }, TIERS.filter((tier) => !SIGNED_ONLY.has(tier)).map((tier) => h('option', { value: tier, selected: state.r === tier }, t(`label.${tier}`))));

  const card = badgeView(state, {
    size: 'big',
    edit: {
      tier: h('span', { class: 'tier-pick' }, tierSelect, h('span', { 'aria-hidden': 'true' }, '▾')),
      to: toField,
      emblem: { type: 'button', 'aria-label': t('field.i'), title: t('pickIcon') },
      title: titleField,
      desc: descField,
      foot: h('p', { class: 'meta foot' }, '— ', byField, (!entry || entry.on) && ', ', when),
    },
  });
  card.classList.add('editing');
  const iconSpan = card.querySelector('.icon');

  // the icon: any emoji from the picker, or up to two letters typed in above it
  const setIcon = (icon) => {
    state.i = icon;
    iconSpan.textContent = icon || DEFAULT_ICON;
    iconSpan.className = iconClass(icon || DEFAULT_ICON);
    update();
  };
  const iconInput = h('input', { type: 'text', value: state.i, maxlength: 16, 'aria-label': t('iconHint'), oninput: (e) => setIcon(e.target.value), onblur: () => { touched.add('i'); paint(); } });
  const fields = { t: [titleField], d: [descField], to: [toField], by: [byField], i: [iconInput, card.querySelector('.emblem')] };
  const picker = emojiPicker((emoji) => { iconInput.value = emoji; setIcon(emoji); }, {
    toggle: card.querySelector('.emblem'),
    top: h('label', { class: 'own-icon' }, h('span', {}, t('iconHint')), iconInput),
  });

  // Legendary and unique cards carry a small sky of their own.
  function retier() {
    const sky = SKY_TIERS.includes(state.r);
    card.className = card.className.replace(/\btier-\w+/, `tier-${state.r}`);
    card.classList.toggle('sky', sky);
    card.querySelector(':scope > .stars')?.remove();
    if (sky) card.prepend(starSky({ stars: 60, meteors: [[12, 95, 2]] }));
  }

  const tagPick = tagPicker(known, tags(), (next) => { picked = next; keep(); });

  app.replaceChildren(
    h('div', { class: 'builder' },
      siteHeader({
        back: items.length > 0 && { href: `#${entry?.link ?? ''}`, label: t(entry ? 'cancel' : 'myKudos'), onclick: () => drafts.drop(id) },
        actions: entry ? [] : [[t('copyLink'), act(({ link }) => copy(`${home}#${link}`, t('linkCopied')))]],
      }),
      h('form', { class: 'editor', onsubmit: (e) => e.preventDefault() },
        h('p', { class: 'edit-hint' }, t('editHint')),
        card,
        problem,
        picker.panel,
        tagPick.panel,
        h('div', { class: 'actions' }, button(t(entry ? 'save' : 'addToMine'), act(save), 'quiet'))),
      siteFooter()),
  );
  for (const node of [titleField, descField, toField, byField]) fit(node);
  check();
}

// ---------- tags ----------

// Every tag as a chip to put on or take off, and one to make a new tag. finish() takes in a new one still
// being typed; show() puts on others.
function tagPicker(known, chosen, onChange) {
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': t('tags') });
  const pick = (next) => { chosen = next; onChange(next); };
  const all = new Set([...known, ...chosen]);

  const show = (next) => {
    chosen = next;
    for (const chip of chips.querySelectorAll('[aria-pressed]')) chip.setAttribute('aria-pressed', String(chosen.includes(chip.textContent)));
  };
  let finish = () => {};
  const draw = (adding = false) => {
    const name = h('input', { type: 'text', id: 'new-tag', maxlength: TAG_LENGTH, placeholder: t('tagName'), 'aria-label': t('tagName') });
    const add = () => {
      const tag = name.value.trim();
      if (tag) { all.add(tag); pick([...new Set([...chosen, tag])]); }
      draw();
    };
    finish = adding ? add : () => {};
    // inside the editor's own form, so Enter is caught here
    name.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
    chips.replaceChildren(
      ...[...all].map((tag) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(chosen.includes(tag)), onclick: () => {
        pick(chosen.includes(tag) ? chosen.filter((other) => other !== tag) : [...chosen, tag]);
        show(chosen);
      } }, tag)),
      adding
        ? h('span', { class: 'new-tag' }, name, button(t('add'), add))
        : h('button', { class: 'chip new', type: 'button', onclick: () => draw(true) }, `+ ${t('newTag')}`));
    if (adding) name.focus();
  };
  draw();
  return { panel: h('div', {}, h('p', { class: 'edit-hint' }, t('tagsHint')), chips), finish: () => finish(), show };
}
