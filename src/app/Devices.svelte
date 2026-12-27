<!-- Syncing the collection between devices, on the profile. -->
<script module>
  import { Busy } from './ui.svelte.js';

  // turning sync on goes on, and says how it went, even when the page is drawn anew meanwhile, as in another language
  const busy = new Busy();
  let turningOn = $state(false);
  let why = $state.raw(null); // what went wrong just now
</script>

<script>
  import { locale, t } from '../i18n.js';
  import { MAX_BYTES, toWords } from '../secret.js';
  import PairDialog from './PairDialog.svelte';
  import QrCode from './QrCode.svelte';
  import { note, problem, sync, syncNow, turnOff, turnOn } from './syncing.svelte.js';
  import { copy, home, openDialog, toast } from './ui.svelte.js';
  import UnpairDialog from './UnpairDialog.svelte';

  let showQr = $state(false);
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
  const start = () => busy.run(async () => {
    turningOn = true;
    try { why = await turnOn(); } finally { turningOn = false; }
  });
  const stop = () => {
    why = null;
    turnOff();
    toast(t('sync.turnedOff'));
  };
  const showWords = () => busy.run(async () => {
    const { secret } = sync.here;
    words = { secret, list: await toWords(secret) };
  });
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
  <!-- whoever sees it can scan it, so not shown unasked -->
  <details bind:open={showQr}>
    <summary>{t('sync.qr')}</summary>
    {#if showQr}<QrCode text={link} label={t('sync.qr')} />{/if}
  </details>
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
{/if}

<style>
  details { margin: 0 0 0.9rem; }
  summary { padding: 0.5rem 0; cursor: pointer; }
  h3 { margin: 1.3rem 0 0.4rem; font-size: 1.05rem; }
  .words { columns: 6.5rem; margin: 0.9rem 0; padding: 0.8rem 0.8rem 0.8rem 2.4rem; border: 1px solid var(--line); border-radius: 10px; font-size: 0.9rem; }
</style>
