<!-- Renaming and deleting tags, on the profile. -->
<script>
  import { giveTag, replaceTag, TAG_LENGTH } from '../collection.js';
  import { t } from '../i18n.js';
  import { toast, ui } from './ui.svelte.js';

  let typed = $state({}); // new names, by the old ones
  const withTag = (tag) => ui.collection.items.filter((item) => item.tags.includes(tag));

  const rename = (e, tag) => {
    e.preventDefault();
    const next = typed[tag]?.trim();
    if (!next || next === tag) return;
    if (!replaceTag(tag, next)) { toast(t('saveFailed')); return; }
    delete typed[tag];
    toast(t('saved'));
  };
  const drop = (tag) => {
    const had = withTag(tag).map((item) => item.id);
    if (!replaceTag(tag, null)) { toast(t('saveFailed')); return; }
    toast(t('tagDeleted', { tag }), { label: t('undo'), run: () => giveTag(tag, had) });
  };
</script>

<h2>{t('tags')}</h2>
<p>{t(ui.collection.tags.length ? 'editTagsHint' : 'noTags')}</p>
{#each ui.collection.tags as tag (tag)}
  <form onsubmit={(e) => rename(e, tag)}>
    <input type="text" maxlength={TAG_LENGTH} aria-label="{t('rename')}: {tag}" bind:value={() => typed[tag] ?? tag, (text) => { typed[tag] = text; }}>
    <span title={t('tagUsed', { count: withTag(tag).length })}>{withTag(tag).length}</span>
    {#if (typed[tag] ?? tag) !== tag}
      <button class="btn" type="submit">{t('rename')}</button>
    {:else}
      <button class="btn danger" type="button" onclick={() => drop(tag)}>{t('delete')}</button>
    {/if}
  </form>
{/each}

<style>
  form { display: grid; grid-template-columns: 1fr 2.5rem auto; align-items: center; gap: 0.5rem; margin-bottom: 0.5rem; }
  span { color: var(--muted); text-align: right; }
</style>
