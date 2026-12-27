<script>
  import { backup, restore } from '../collection.js';
  import { t } from '../i18n.js';
  import Dialog from './Dialog.svelte';
  import { copy, download, go, toast, ui } from './ui.svelte.js';

  let file;
  const save = () => download(new Blob([backup()], { type: 'application/json' }), `kudos-${new Date().toISOString().slice(0, 10)}.json`);
  const bring = async () => {
    const result = await restore(await file.files[0].text());
    if (!result) { toast(t('badBackup')); return; }
    go('');
    toast(t('restored', result));
  };
</script>

<Dialog title={t('backup')}>
  <p>{t('backupHint')}</p>
  <div class="row">
    {#if ui.collection.items.length}
      <button class="btn primary" type="button" onclick={save}>{t('backupSave')}</button>
      <button class="btn" type="button" onclick={() => copy(backup(), t('backupCopied'))}>{t('backupCopy')}</button>
    {/if}
    <button class="btn" type="button" onclick={() => file.click()}>{t('backupRestore')}</button>
  </div>
  <input type="file" accept=".json,application/json" hidden bind:this={file} onchange={bring}>
</Dialog>
