<!--
  What only the visitor sees about a card, hanging from its bottom edge in the colour of its tier: whether it is mine,
  sent or received, and its tags. Every one can be changed right there.
-->
<script>
  import { KINDS, TAG_LENGTH } from '../collection.js';
  import { t } from '../i18n.js';
  import { ui } from './ui.svelte.js';

  let { tier, kind, tags, onkind, ontags } = $props();
  let adding = $state(false);
  let name = $state('');
  const others = $derived(ui.collection.tags.filter((tag) => !tags.includes(tag)));

  // Takes in the new tag being typed; the editor does so too, when it saves.
  export function finish() {
    const tag = name.trim();
    if (tag && !tags.includes(tag)) ontags([...tags, tag]);
    name = '';
    adding = false;
  }
  // inside the editor's own form, so Enter is caught here
  const onkeydown = (e) => {
    if (e.key === 'Enter') { e.preventDefault(); finish(); }
    if (e.key === 'Escape') { name = ''; adding = false; }
  };
</script>

<div class="labels tier-{tier}" role="group" aria-label={t('tags')}>
  <span class="label kind">
    <select aria-label={t('kind')} title={t('kind')} bind:value={() => kind, onkind}>
      {#each KINDS as one}<option value={one}>{t(`kind.${one}`)}</option>{/each}
    </select><span aria-hidden="true">▾</span>
  </span>
  {#each tags as tag (tag)}
    <button class="label" type="button" title={t('takeOff', { tag })} aria-label={t('takeOff', { tag })} onclick={() => ontags(tags.filter((other) => other !== tag))}>{tag}<i aria-hidden="true">×</i></button>
  {/each}
  {#if adding}
    {#each others as tag (tag)}
      <button class="label new" type="button" onclick={() => ontags([...tags, tag])}>+ {tag}</button>
    {/each}
    <span class="typing">
      <input type="text" id="new-tag" maxlength={TAG_LENGTH} placeholder={t('tagName')} aria-label={t('tagName')} bind:value={name} {onkeydown} {@attach (node) => node.focus()}>
      <button class="btn" type="button" onclick={finish}>{t('add')}</button>
    </span>
  {:else}
    <button class="label new" type="button" onclick={() => { adding = true; }}>+ {t('newTag')}</button>
  {/if}
</div>

<style>
  .labels { display: flex; flex-wrap: wrap; gap: 0.35rem; padding: 0 0.9rem; }
  .label { margin-top: -1px; border-color: color-mix(in srgb, var(--tier) 65%, var(--line)); border-radius: 0 0 8px 8px; }
  .kind { position: relative; padding: 0; background: color-mix(in srgb, var(--tier) 18%, var(--surface)); }
  select { min-height: 32px; padding: 0 1.6rem 0 0.75rem; border: 0; border-radius: inherit; background: none; color: inherit; font: inherit; font-weight: 600; appearance: none; field-sizing: content; cursor: pointer; }
  option { background: var(--surface); color: var(--text); }
  .kind span { position: absolute; right: 0.7rem; pointer-events: none; }
  i { color: var(--muted); font-style: normal; }
  .new { border-style: dashed; background: none; color: var(--muted); }
  .new:hover { color: var(--text); }
  .typing { display: flex; gap: 0.4rem; flex: 1 1 200px; margin-top: 0.4rem; }
</style>
