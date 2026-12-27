<script>
  import { t } from '../i18n.js';
  import Dialog from './Dialog.svelte';
  import SyncDialog from './SyncDialog.svelte';
  import { problem, sync, unpair } from './syncing.svelte.js';
  import { Busy, openDialog, toast } from './ui.svelte.js';

  const busy = new Busy();
  let why = $state.raw(null);
  const start = () => busy.run(async () => {
    why = await unpair();
    if (why) return;
    openDialog(SyncDialog);
    if (sync.isOn) toast(t('sync.othersOff'));
  });
</script>

<Dialog title={t('sync.unpairAsk')}>
  {#if why}<p class="notice" role="alert">{t('sync.notUnpaired')} {problem(why)}</p>{/if}
  <p>{t('sync.unpairHint')}</p>
  <div class="row">
    <button class="btn danger" type="button" disabled={busy.now} onclick={start}>{t('sync.unpair')}</button>
    <button class="btn" type="button" disabled={busy.now} onclick={() => openDialog(SyncDialog)}>{t('cancel')}</button>
  </div>
</Dialog>
