<!-- The names the visitor goes by, which tell kudos they sent from ones they were sent. -->
<script>
  import { change, NAME_LENGTH } from '../collection.js';
  import { t } from '../i18n.js';
  import Dialog from './Dialog.svelte';
  import { closeDialog, toast, ui } from './ui.svelte.js';

  let text = $state(ui.collection.names.join(', '));
  const save = (e) => {
    e.preventDefault();
    const names = [...new Set(text.split(',').map((name) => name.trim().slice(0, NAME_LENGTH)).filter(Boolean))];
    if (!change((data) => { data.names = names; })) { toast(t('saveFailed')); return; }
    closeDialog();
    toast(t('saved'));
  };
</script>

<Dialog title={t('names')}>
  <p>{t('namesHint')}</p>
  <form class="row" onsubmit={save}>
    <input type="text" id="names" bind:value={text} maxlength={NAME_LENGTH * 10} placeholder={t('namesExample')} aria-label={t('names')}>
    <button class="btn primary" type="submit">{t('save')}</button>
    <button class="btn" type="button" onclick={closeDialog}>{t('cancel')}</button>
  </form>
</Dialog>
