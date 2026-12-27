<script>
  import { t } from '../i18n.js';
  import Dialog from './Dialog.svelte';
  import { problem, sync, unpair } from './syncing.svelte.js';
  import { Busy, closeDialog, toast } from './ui.svelte.js';

  const busy = new Busy();
  let why = $state.raw(null);
  const start = () => busy.run(async () => {
    why = await unpair();
    if (why) return;
    closeDialog();
    if (sync.isOn) toast(t('sync.othersOff'));
  });
</script>

<Dialog title={t('sync.unpairAsk')}>
  {#if why}<p class="notice" role="alert">{t('sync.notUnpaired')} {problem(why)}</p>{/if}
  <p>{t('sync.unpairHint')}</p>
  <div class="row">
    <button class="btn danger" type="button" disabled={busy.now} onclick={start}>{t('sync.unpair')}</button>
    <button class="btn" type="button" disabled={busy.now} onclick={closeDialog}>{t('cancel')}</button>
  </div>
</Dialog>
