<!--
  Makes new kudos, or changes ones in the collection, on the card itself: every part of it is a field, edited where it
  shows. It is the finished card's own drawing (card.js), which leaves the texts out and says where their fields go.
  entry: the one to change, or nothing for new kudos. draft: which draft holds what was typed.
-->
<script module>
  import { go } from './ui.svelte.js';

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
    drafts.set('copy', { fields: { by: '', ...fields }, tags });
    go('copy');
  }

  // The visitor's own time zone.
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

  const EMPTY = { t: '', d: '', i: '🏆', r: 'common', to: '' };
  const FIELD_OF = { no_title: 't', bad_icon: 'i' };
</script>

<script>
  import { onDestroy, tick, untrack } from 'svelte';
  import { BadgeError, SIGNED_ONLY, TIERS } from '../codec.js';
  import { add, amend, earnsFirst, fieldsOf, giveFirst, kindOf, make, sameAs } from '../collection.js';
  import { errorText, formatDate, t, wordsFor } from '../i18n.js';
  import { cardFace } from '../render.js';
  import EmojiPicker from './EmojiPicker.svelte';
  import FirstDialog from './FirstDialog.svelte';
  import Footer from './Footer.svelte';
  import Header from './Header.svelte';
  import Labels from './Labels.svelte';
  import { Busy, copy, home, openDialog, toast, ui } from './ui.svelte.js';

  let { entry, draft: id = entry?.id ?? 'new' } = $props();
  const draft = drafts.get(id);
  const signer = entry?.issuer ? ui.signer : undefined; // signed kudos stay signed
  // an edit that is left is given up: by the next one, the kudos may have changed. New kudos wait for their maker.
  // (noted now, as the next page's props are in place by then)
  const { route } = ui, given = entry?.id;
  onDestroy(() => { if (given && ui.route !== route) drafts.drop(given); });

  const fields = $state({ ...EMPTY, ...(entry && { by: '', ...fieldsOf(entry) }), ...draft?.fields });
  // until the visitor says otherwise, new kudos come from them
  const by = $derived(fields.by ?? ui.collection.names[0] ?? '');
  // new kudos are dated the day they're made, never by hand, even if the page was opened the day before
  let on = $state(entry ? entry.on : today());
  const card = $derived({ ...fields, by, on });
  let tags = $state.raw(draft?.tags ?? entry?.tags ?? []);
  let kind = $state.raw(draft?.kind ?? entry?.kind); // only once the visitor picks one
  const keepDraft = () => drafts.set(id, { fields: $state.snapshot(fields), tags, kind });

  // ---------- what's wrong ----------

  // A wrong field turns red, but only once it has been left, or once a button has been tried, which also says
  // in words what's wrong; until then the card stays a calm example. Fixing a field clears its red at once.
  let wrong = $state.raw({}); // { field: error }
  let tried = $state(false);
  const touched = $state({});
  const isWrong = (key) => Boolean(wrong[key]) && (tried || Boolean(touched[key]));
  const reason = $derived(tried && Object.values(wrong)[0]);

  // Reads the card as it stands: { link, read } when it's finished, or null, with `wrong` saying what's left.
  let checks = 0;
  async function check() {
    const ticket = ++checks;
    const now = card.t.trim() ? {} : { t: new BadgeError('no_title', 'title is required') };
    let made = null;
    try {
      // checked as if titled, so a bad icon shows while the title is still empty
      made = await make({ ...card, t: card.t.trim() || '-' }, signer);
    } catch (e) {
      now[FIELD_OF[e.code] ?? e.params?.field ?? 't'] = e;
    }
    if (ticket === checks) wrong = now;
    return Object.keys(now).length ? null : made;
  }
  $effect(() => { check(); });

  // A button does its job on a finished card; on an unfinished one it shows what's left and goes to the first of it.
  let form;
  const busy = new Busy();
  const act = (run) => () => busy.run(async () => {
    if (!entry) on = today();
    const made = await check();
    if (made) { await run(made); return; }
    tried = true;
    await tick();
    const first = form.querySelector('.badge [aria-invalid="true"]');
    first?.focus();
    first?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  });

  // ---------- saving ----------

  let labels;
  const save = act(async ({ link, read }) => {
    labels.finish();
    const twin = sameAs(link);
    if (twin && twin.id !== entry?.id) {
      drafts.drop(id);
      go(twin.link);
      toast(t('haveIt'));
      return;
    }
    const isFirst = !entry && earnsFirst(ui.collection);
    if (!await (entry ? amend(entry, link, read, { tags, kind }) : add(link, read, { tags, kind, origin: 'mine' }))) { toast(t('saveFailed')); return; }
    drafts.drop(id);
    // the example this card started as, now earned
    const gift = isFirst && await giveFirst({ t: t('defaultTitle'), d: t('defaultDesc'), i: EMPTY.i, to: ui.collection.names[0], by: 'Kudos!', on: today() });
    go(link);
    if (gift) openDialog(FirstDialog, { gift });
    toast(t(entry ? 'saved' : 'added'));
  });
  const copyLink = act(({ link }) => copy(`${home}#${link}`, t('linkCopied')));

  // ---------- the card ----------

  const PAD = 4, EDGE = 1; // a field's padding at its sides, and its outline
  let picking = $state(false);
  let emblem;
  let title, desc; // the two fields that grow with their text
  let boxes = $state.raw(); // where the drawing wants the fields
  let room = {}; // how high the two need to be, if that is more than the drawing thinks
  const shown = $derived({ ...card, t: fields.t.trim() || t('defaultTitle'), d: fields.d.trim() || t('defaultDesc'), by: by || t('field.by') });

  const needs = (field) => {
    const { height } = field.style;
    field.style.height = '0';
    const high = field.scrollHeight - 1; // a whole number, rounded up
    field.style.height = height;
    return high;
  };
  const face = cardFace(() => ({ badge: shown, ...wordsFor(shown), size: 'big', edit: { ...room, air: PAD + EDGE } }), (made) => {
    ({ boxes } = made);
    tick().then(() => {
      if (!title?.isConnected) return;
      const now = { t: needs(title), d: needs(desc) };
      if (now.t === room.t && now.d === room.d) return;
      room = now;
      face.redraw();
    });
  });
  $effect(() => { void shown; untrack(face.redraw); });

  // A field's place: its text goes where the card's would and looks the same, with its outline around it.
  const place = ({ x, y, w, h, fill, size, weight, italic, line, spacing = 0 }) => Object.entries({
    '--pad': `${PAD}px`,
    '--edge': `${EDGE}px`,
    left: `${x - PAD - EDGE}px`,
    top: `${y - EDGE}px`,
    width: `${w + 2 * (PAD + EDGE)}px`,
    height: `${h + 2 * EDGE}px`,
    color: fill,
    'font-size': `${size}px`,
    'font-weight': weight,
    'font-style': italic ? 'italic' : 'normal',
    'line-height': `${line}px`,
    'letter-spacing': `${spacing}px`,
  }).map(([name, value]) => `${name}: ${value}`).join('; ');
  // for browsers whose fields don't fit what's in them by themselves
  const widthOf = (text, placeholder) => Math.max(text.length, placeholder.length) + 1;
  const oneLine = (e) => { if (e.key === 'Enter') e.preventDefault(); };
</script>

<svelte:head><title>{entry ? `${t('edit')}: ${entry.t} · Kudos` : t('builderTitle')}</title></svelte:head>

<div class="page">
  <Header here="all" />
  <form class="editor" bind:this={form} onsubmit={(e) => e.preventDefault()} oninput={keepDraft} onchange={keepDraft} onfocusout={(e) => { if (e.target.name) touched[e.target.name] = true; }}>
    <p class="hint">{t('editHint')}</p>
    <div>
      <article class="badge big editing tier-{fields.r}" {@attach (node) => { node.prepend(...face.nodes); untrack(face.settle); }}>
        <!-- the tier is the band's own label, as a menu; unique ones have to be signed -->
        <span class="tier-pick" style={place(boxes.r)}>
          <select aria-label={t('field.r')} bind:value={fields.r}>
            {#each TIERS.filter((tier) => signer || !SIGNED_ONLY.has(tier)) as tier}<option value={tier}>{t(`label.${tier}`)}</option>{/each}
          </select><span aria-hidden="true">▾</span>
        </span>
        <span class="to-place" style={place(boxes.to)}>
          <input class="to" type="text" name="to" maxlength="40" placeholder={t('field.to')} title={t('field.to')} aria-label={t('field.to')} aria-invalid={isWrong('to')} size={widthOf(fields.to, t('field.to'))} bind:value={fields.to}>
        </span>
        <button class="emblem" type="button" style={place(boxes.i)} aria-label={t('field.i')} title={t('pickIcon')} aria-expanded={picking} aria-invalid={isWrong('i')} bind:this={emblem} onclick={() => { picking = !picking; }}></button>
        <!-- the example shows faded until replaced; a title is one paragraph, however it wraps -->
        <textarea class="title" name="t" rows="1" maxlength="60" required style={place(boxes.t)} placeholder={t('defaultTitle')} title={t('field.t')} aria-label={t('field.t')} aria-invalid={isWrong('t')} onkeydown={oneLine} bind:this={title} bind:value={() => fields.t, (text) => { fields.t = text.replace(/\n+/g, ' '); }}></textarea>
        <textarea class="desc" name="d" rows="1" maxlength="200" style={place(boxes.d)} placeholder={t('defaultDesc')} title={t('descHint')} aria-label={t('field.d')} aria-invalid={isWrong('d')} bind:this={desc} bind:value={fields.d}></textarea>
        <input class="by" type="text" name="by" maxlength="40" style={place(boxes.by)} placeholder={t('field.by')} title={t('field.by')} aria-label={t('field.by')} aria-invalid={isWrong('by')} bind:value={() => by, (name) => { fields.by = name; }}>
        {#if on}<p class="card-words"><span class="when">{formatDate(on)}</span></p>{/if}
      </article>
      <Labels bind:this={labels} tier={fields.r} {tags} kind={kindOf({ ...card, kind, origin: entry?.origin ?? 'mine' }, ui.collection.names)}
        onkind={(next) => { kind = next; keepDraft(); }} ontags={(next) => { tags = next; keepDraft(); }} />
      <p class="hint">{t('tagsHint')}</p>
    </div>
    {#if reason}<p class="problem" role="alert">{errorText(reason)}</p>{/if}
    <!-- the icon: any emoji from the picker, or up to two letters typed in above it -->
    <EmojiPicker open={picking} onpick={(emoji) => { fields.i = emoji; keepDraft(); }} onclose={() => { picking = false; emblem.focus(); }}>
      <label class="own-icon">
        <span>{t('iconHint')}</span>
        <input type="text" name="i" maxlength="16" aria-label={t('iconHint')} aria-invalid={isWrong('i')} bind:value={fields.i}>
      </label>
    </EmojiPicker>
    <div class="actions">
      <button class="btn quiet" type="button" onclick={save}>{t(entry ? 'save' : 'addToMine')}</button>
      {#if entry}<a class="link" href="#{entry.link}">{t('cancel')}</a>
      {:else}<button class="link" type="button" onclick={copyLink}>{t('copyLink')}</button>{/if}
    </div>
  </form>
  <Footer />
</div>

<style>
  .editor { display: grid; gap: 1rem; width: 100%; max-width: 34rem; margin-inline: auto; }
  .editor > :global(*) { min-width: 0; }
  .problem { text-align: center; }
  .actions { margin-top: 0; }
  div > .hint { margin-top: 0.6rem; }
  .own-icon { display: grid; gap: 0.3rem; font-size: 0.8rem; color: var(--muted); }
  .own-icon input[aria-invalid="true"] { border-color: #e03131; }

  /* every part of the card is a field, outlined faintly until touched */
  .editing :is(input, textarea, select) {
    min-width: 0;
    padding: 0 var(--pad);
    border: var(--edge) dashed color-mix(in srgb, currentColor 30%, transparent);
    border-radius: 6px;
    background: transparent;
    font: inherit;
    letter-spacing: inherit;
  }
  .editing :is(input, textarea, select):hover { border-color: color-mix(in srgb, currentColor 65%, transparent); }
  .editing :is(input, textarea, select):focus { outline: none; border-style: solid; border-color: currentColor; background: color-mix(in srgb, currentColor 8%, transparent); }
  .editing ::placeholder { color: inherit; opacity: 0.5; }
  .editing .desc::placeholder { opacity: 0.75; }
  .editing :is(input, textarea)[aria-invalid="true"] { border-color: #e03131; background: rgb(224 49 49 / 0.08); }
  /* the band is already coloured, so its tint is stronger to show at all */
  .editing input.to[aria-invalid="true"] { background: rgb(224 49 49 / 0.3); }
  .editing :is(textarea, .by, .emblem, .tier-pick, .to-place) { position: absolute; }
  .editing textarea { resize: none; overflow: hidden; }
  .editing :is(.tier-pick, .to-place) { display: flex; align-items: center; }
  /* the names' line may be longer than the label the menu stands in for */
  .editing .tier-pick { min-width: max-content; }
  .editing :is(.tier-pick select, .to) { width: auto; max-width: 100%; height: 100%; color: inherit; field-sizing: content; }
  .editing .to-place { justify-content: flex-end; padding-left: 1.6rem; }
  .editing .to { text-align: right; }

  .tier-pick select { appearance: none; cursor: pointer; text-transform: uppercase; }
  .tier-pick select + span { margin-left: 0.25rem; pointer-events: none; }
  .tier-pick option { color: var(--text); background: var(--surface); text-transform: none; }

  /* the emblem opens the emoji picker */
  .editing .emblem { padding: 0; border: var(--edge) dashed color-mix(in srgb, currentColor 30%, transparent); border-radius: 8px; background: none; cursor: pointer; }
  .editing .emblem:hover { border-color: color-mix(in srgb, currentColor 65%, transparent); }
  .editing .emblem:is(:focus-visible, [aria-expanded="true"]) { outline: none; border-style: solid; border-color: currentColor; }
  .editing .emblem[aria-invalid="true"] { border-color: #e03131; background: rgb(224 49 49 / 0.08); }
</style>
