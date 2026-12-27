<!-- Every tag as a chip to put on or take off, and one to make a new tag. -->
<script>
  import { TAG_LENGTH } from '../collection.js';
  import { t } from '../i18n.js';
  import { ui } from './ui.svelte.js';

  let { chosen, onpick } = $props();
  let made = $state.raw([]); // here just now, chosen or not
  let adding = $state(false);
  let name = $state('');
  const all = $derived([...new Set([...ui.collection.tags, ...made, ...chosen])]);

  const flip = (tag) => onpick(chosen.includes(tag) ? chosen.filter((other) => other !== tag) : [...chosen, tag]);
  // Takes in the new tag being typed; the editor does so too, when it saves.
  export function finish() {
    const tag = name.trim();
    if (tag) {
      made = [...made, tag];
      if (!chosen.includes(tag)) onpick([...chosen, tag]);
    }
    name = '';
    adding = false;
  }
  // inside the editor's own form, so Enter is caught here
  const onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); finish(); } };
</script>

<div>
  <p class="hint">{t('tagsHint')}</p>
  <div class="chips" role="group" aria-label={t('tags')}>
    {#each all as tag (tag)}
      <button class="chip" type="button" aria-pressed={chosen.includes(tag)} onclick={() => flip(tag)}>{tag}</button>
    {/each}
    {#if adding}
      <span>
        <input type="text" id="new-tag" maxlength={TAG_LENGTH} placeholder={t('tagName')} aria-label={t('tagName')} bind:value={name} {onkeydown} {@attach (node) => node.focus()}>
        <button class="btn" type="button" onclick={finish}>{t('add')}</button>
      </span>
    {:else}
      <button class="chip new" type="button" onclick={() => { adding = true; }}>+ {t('newTag')}</button>
    {/if}
  </div>
</div>

<style>
  .new { border-style: dashed; color: var(--accent); }
  span { display: flex; gap: 0.4rem; flex: 1 1 200px; }
</style>
