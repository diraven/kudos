<!-- Where the collection is kept: syncing it between devices, and backups. Also the owner's key, once it is here. -->
<script>
  import { locale, t } from '../i18n.js';
  import { backup, restore } from '../collection.js';
  import { MAX_BYTES, toWords } from '../secret.js';
  import { forgetSigner } from '../signing.js';
  import PairDialog from './PairDialog.svelte';
  import QrCode from './QrCode.svelte';
  import { note, problem, sync, syncNow, turnOff, turnOn } from './syncing.svelte.js';
  import { Busy, copy, download, go, home, openDialog, toast, ui } from './ui.svelte.js';
  import UnpairDialog from './UnpairDialog.svelte';

  const busy = new Busy();
  let why = $state.raw(null); // what went wrong just now
  let words = $state.raw({}); // { secret, list }
  const link = $derived(`${home}#pair.${sync.here.secret}`);
  const full = $derived((sync.here.bytes ?? 0) / MAX_BYTES);
  const line = $derived.by(() => {
    if (!sync.isFine) return problem(sync.status);
    if (sync.label === 'pending') return problem('pending');
    if (sync.status !== 'idle') return t('sync.syncing');
    return t('sync.line.ok', { time: new Date(sync.here.at).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' }) });
  });

  // on only once the first sync is through: until then it is still being turned on
  let turningOn = $state(false);
  const start = () => busy.run(async () => {
    turningOn = true;
    why = await turnOn();
    turningOn = false;
  });
  const stop = () => {
    turnOff();
    toast(t('sync.turnedOff'));
  };
  const showWords = () => busy.run(async () => {
    const { secret } = sync.here;
    words = { secret, list: await toWords(secret) };
  });

  const forget = () => busy.run(async () => {
    await forgetSigner();
    ui.signer = null;
  });

  let file;
  const save = () => download(new Blob([backup()], { type: 'application/json' }), `kudos-${new Date().toISOString().slice(0, 10)}.json`);
  const bring = async () => {
    const result = await restore(await file.files[0].text());
    if (!result) { toast(t('badBackup')); return; }
    go('all');
    toast(t('restored', result));
  };
</script>

{#if sync.isOn && !turningOn}
  <h2>{t('sync.isOn')}</h2>
  <p id="sync-line" role="status" class={{ notice: !sync.isFine }}>{line}</p>
  <!-- only once it matters -->
  {#if full >= 0.8 && sync.status !== 'full'}<p>{t('sync.space', { percent: Math.floor(full * 100) })}</p>{/if}
  {#if !sync.here.codeSaved}
    <div class="notice">
      <p><b>{t('sync.saveCode')}</b> {t('sync.saveCodeWhy')}</p>
      <button class="link" type="button" onclick={() => note({ codeSaved: true })}>{t('sync.codeSaved')}</button>
    </div>
  {/if}
  <h3>{t('sync.pairOther')}</h3>
  <p>{t('sync.pairOtherHint')}</p>
  <QrCode text={link} label={t('sync.qr')} />
  <div class="row">
    <button class="btn primary" type="button" onclick={() => copy(link, t('sync.pairCopied'))}>{t('sync.copyPair')}</button>
    <button class="btn" type="button" onclick={showWords}>{t('sync.words')}</button>
  </div>
  {#if words.secret === sync.here.secret}
    <p>{t('sync.wordsHint')}</p>
    <ol class="words">{#each words.list as word}<li>{word}</li>{/each}</ol>
  {/if}
  <h3>{t('sync.thisDevice')}</h3>
  <div class="row">
    <button class="btn" type="button" onclick={syncNow}>{t('sync.now')}</button>
    <button class="btn" type="button" onclick={stop}>{t('sync.turnOff')}</button>
  </div>
  <h3>{t('sync.lost')}</h3>
  <p>{t('sync.lostHint')}</p>
  <div class="row"><button class="btn danger" type="button" onclick={() => openDialog(UnpairDialog)}>{t('sync.unpair')}</button></div>
{:else}
  <h2>{t('sync.title')}</h2>
  {#if why}<p class="notice" role="alert">{problem(why)}</p>{/if}
  {#if sync.here.unpaired}<p class="notice" role="alert">{t('sync.wasUnpaired')}</p>{/if}
  <p>{t('sync.intro')}</p>
  <div class="row">
    <button class="btn primary" type="button" disabled={busy.now} onclick={start}>{t('sync.turnOn')}</button>
    <button class="btn" type="button" disabled={busy.now} onclick={() => openDialog(PairDialog)}>{t('sync.haveCode')}</button>
  </div>
  <p>{t('sync.without')}</p>
{/if}

<h2>{t('backup')}</h2>
<p>{t('backupHint')}</p>
<div class="row">
  {#if ui.collection.items.length}
    <button class="btn primary" type="button" onclick={save}>{t('backupSave')}</button>
    <button class="btn" type="button" onclick={() => copy(backup(), t('backupCopied'))}>{t('backupCopy')}</button>
  {/if}
  <button class="btn" type="button" onclick={() => file.click()}>{t('backupRestore')}</button>
</div>
<input type="file" accept=".json,application/json" hidden bind:this={file} onchange={bring}>

{#if ui.signer}
  <h2>{t('signer')}</h2>
  <p>{t('signer.hint', { owner: ui.signer.owner })}</p>
  <div class="row"><button class="btn danger" type="button" disabled={busy.now} onclick={forget}>{t('signer.forget')}</button></div>
{/if}

<style>
  h3 { margin: 1.3rem 0 0.4rem; font-size: 1.05rem; }
  .words { columns: 6.5rem; margin: 0.9rem 0; padding: 0.8rem 0.8rem 0.8rem 2.4rem; border: 1px solid var(--line); border-radius: 10px; font-size: 0.9rem; }
</style>
