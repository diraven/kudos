<script>
  import { giveTag, replaceTag, TAG_LENGTH } from '../collection.js';
  import { t } from '../i18n.js';
  import Dialog from './Dialog.svelte';
  import { toast, ui } from './ui.svelte.js';

  const rename = (e, tag) => {
    e.preventDefault();
    const next = e.currentTarget.elements.tag.value.trim();
    if (next && next !== tag && !replaceTag(tag, next)) toast(t('saveFailed'));
  };
  const drop = (tag) => {
    const had = ui.collection.items.filter((item) => item.tags.includes(tag)).map((item) => item.id);
    if (!replaceTag(tag, null)) { toast(t('saveFailed')); return; }
    toast(t('tagDeleted', { tag }), { label: t('undo'), run: () => giveTag(tag, had) });
  };
</script>

<Dialog title={t('editTags')}>
  <p>{t('editTagsHint')}</p>
  {#each ui.collection.tags as tag (tag)}
    <form class="row" onsubmit={(e) => rename(e, tag)}>
      <input type="text" name="tag" value={tag} maxlength={TAG_LENGTH} aria-label="{t('rename')}: {tag}">
      <button class="btn" type="submit">{t('rename')}</button>
      <button class="btn danger" type="button" onclick={() => drop(tag)}>{t('delete')}</button>
    </form>
  {/each}
</Dialog>
