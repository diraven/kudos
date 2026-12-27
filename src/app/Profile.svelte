<!-- Everything about the visitor and their collection as a whole: names, sync, backups, tags, and the key of an owner. -->
<script>
  import { backup, change, NAME_LENGTH, restore, unique } from '../collection.js';
  import { t } from '../i18n.js';
  import { forgetSigner } from '../signing.js';
  import Devices from './Devices.svelte';
  import KeyButton from './KeyButton.svelte';
  import Language from './Language.svelte';
  import Tags from './Tags.svelte';
  import { Busy, copy, download, go, toast, ui } from './ui.svelte.js';

  // until something is typed, what is stored, which a sync may still change
  let typed = $state(null);
  const text = $derived(typed ?? ui.collection.names.join(', '));
  const saveNames = (e) => {
    e.preventDefault();
    const names = unique(text.split(',').map((name) => name.trim().slice(0, NAME_LENGTH)).filter(Boolean));
    const stored = change((data) => { data.names = names; });
    if (stored) typed = null;
    toast(t(stored ? 'saved' : 'saveFailed'));
  };

  let file;
  const saveBackup = () => download(new Blob([backup()], { type: 'application/json' }), `kudos-${new Date().toISOString().slice(0, 10)}.json`);
  const bring = async () => {
    const result = await restore(await file.files[0].text());
    if (!result) { toast(t('badBackup')); return; }
    go('all');
    toast(t('restored', result));
  };

  const busy = new Busy();
  const forget = () => busy.run(async () => {
    await forgetSigner();
    ui.signer = null;
  });
</script>

<h2>{t('names')}</h2>
<p>{t('namesHint')}</p>
<form onsubmit={saveNames}>
  <input type="text" id="names" bind:value={() => text, (value) => { typed = value; }} maxlength={NAME_LENGTH * 10} placeholder={t('namesExample')} aria-label={t('names')}>
  <button class="btn" type="submit">{t('save')}</button>
</form>

<h2>{t('language')}</h2>
<Language />

<section id="devices"><Devices /></section>

<h2>{t('backup')}</h2>
<p>{t('backupHint')}</p>
<div class="row">
  {#if ui.collection.items.length}
    <button class="btn primary" type="button" onclick={saveBackup}>{t('backupSave')}</button>
    <button class="btn" type="button" onclick={() => copy(backup(), t('backupCopied'))}>{t('backupCopy')}</button>
  {/if}
  <button class="btn" type="button" onclick={() => file.click()}>{t('backupRestore')}</button>
</div>
<input type="file" accept=".json,application/json" hidden bind:this={file} onchange={bring}>

<section id="tags"><Tags /></section>

<h2>{t('signer')}</h2>
{#if ui.signer}
  <p>{t('signer.hint', { owner: ui.signer.owner })}</p>
  <div class="row"><button class="btn danger" type="button" disabled={busy.now} onclick={forget}>{t('signer.forget')}</button></div>
{:else}
  <p>{t('signer.none')}</p>
  <div class="row"><KeyButton look="btn" /></div>
{/if}

<style>
  form { display: flex; gap: 0.5rem; }
</style>
