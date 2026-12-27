<!-- code: what to start with, from a pairing link that was opened -->
<script>
  import { t } from '../i18n.js';
  import Dialog from './Dialog.svelte';
  import { pair, sync } from './syncing.svelte.js';
  import { Busy, closeDialog, go, toast, ui } from './ui.svelte.js';

  let { code = '' } = $props();
  const busy = new Busy();
  let wrong = $state.raw(null);
  const leaves = sync.isOn;
  const start = () => busy.run(async () => {
    wrong = await pair(code);
    if (wrong) return;
    go('all');
    toast(t('sync.paired', { count: ui.collection.items.length }));
  });
</script>

<Dialog title={t('sync.pairTitle')}>
  <p>{t('sync.pairHint')}</p>
  <textarea class="field" rows="3" placeholder={t('sync.pairField')} aria-label={t('sync.pairField')} autocapitalize="off" autocomplete="off" spellcheck="false" bind:value={code}></textarea>
  <p class="problem" role="alert">{wrong}</p>
  {#if leaves}<p class="notice" role="alert">{t('sync.pairLeaves')}</p>{/if}
  {#if ui.collection.items.length}<p>{t('sync.pairMerge')}</p>{/if}
  <div class="row">
    <button class="btn primary" type="button" disabled={busy.now} onclick={start}>{t('sync.pair')}</button>
    <button class="btn" type="button" disabled={busy.now} onclick={closeDialog}>{t('cancel')}</button>
  </div>
</Dialog>
