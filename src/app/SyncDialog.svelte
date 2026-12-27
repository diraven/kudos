<!-- Sync as the visitor sees it: turning it on, or once it is, pairing devices and turning it off. why: what went wrong just now. -->
<script>
  import { locale, t } from '../i18n.js';
  import { MAX_BYTES, toWords } from '../secret.js';
  import Dialog from './Dialog.svelte';
  import PairDialog from './PairDialog.svelte';
  import QrCode from './QrCode.svelte';
  import { note, problem, sync, syncNow, turnOff, turnOn } from './syncing.svelte.js';
  import { Busy, copy, home, openDialog, toast } from './ui.svelte.js';
  import UnpairDialog from './UnpairDialog.svelte';

  const busy = new Busy();
  let why = $state.raw(null);
  let words = $state.raw([]);
  const link = $derived(`${home}#pair.${sync.here.secret}`);
  const full = $derived((sync.here.bytes ?? 0) / MAX_BYTES);
  const line = $derived.by(() => {
    if (!sync.isFine) return problem(sync.status);
    if (sync.label === 'pending') return problem('pending');
    if (sync.status !== 'idle') return problem('syncing');
    return t('sync.line.ok', { time: new Date(sync.here.at).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' }) });
  });

  // on only once the first sync is through: until then this stays the dialog to turn it on with
  let turningOn = $state(false);
  const start = () => busy.run(async () => {
    turningOn = true;
    words = []; // of the code before
    why = await turnOn();
    turningOn = false;
  });
  const stop = () => {
    turnOff();
    toast(t('sync.turnedOff'));
  };
</script>

{#if sync.isOn && !turningOn}
  <Dialog title={t('sync.isOn')}>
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
      <button class="btn" type="button" onclick={() => busy.run(async () => { words = await toWords(sync.here.secret); })}>{t('sync.words')}</button>
    </div>
    {#if words.length}
      <p>{t('sync.wordsHint')}</p>
      <ol class="words">{#each words as word}<li>{word}</li>{/each}</ol>
    {/if}
    <h3>{t('sync.thisDevice')}</h3>
    <div class="row">
      <button class="btn" type="button" onclick={syncNow}>{t('sync.now')}</button>
      <button class="btn" type="button" onclick={stop}>{t('sync.turnOff')}</button>
    </div>
    <h3>{t('sync.lost')}</h3>
    <p>{t('sync.lostHint')}</p>
    <div class="row"><button class="btn danger" type="button" onclick={() => openDialog(UnpairDialog)}>{t('sync.unpair')}</button></div>
  </Dialog>
{:else}
  <Dialog title={t('sync.title')}>
    {#if why}<p class="notice" role="alert">{problem(why)}</p>{/if}
    {#if sync.here.unpaired}<p class="notice" role="alert">{t('sync.wasUnpaired')}</p>{/if}
    <p>{t('sync.intro')}</p>
    <div class="row">
      <button class="btn primary" type="button" disabled={busy.now} onclick={start}>{t('sync.turnOn')}</button>
      <button class="btn" type="button" disabled={busy.now} onclick={() => openDialog(PairDialog)}>{t('sync.haveCode')}</button>
    </div>
    <p>{t('sync.without')}</p>
  </Dialog>
{/if}

<style>
  .words { columns: 6.5rem; margin: 0.9rem 0; padding: 0.8rem 0.8rem 0.8rem 2.4rem; border: 1px solid var(--line); border-radius: 10px; font-size: 0.9rem; }
</style>
