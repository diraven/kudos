<!-- For a browser that won't let a page copy. -->
<script>
  import { t } from '../i18n.js';
  import Dialog from './Dialog.svelte';

  let { text } = $props();
</script>

<Dialog title={t('copyFailed')}>
  <textarea class="field" rows="5" readonly aria-label={t('copyFailed')} onfocus={(e) => e.currentTarget.select()}>{text}</textarea>
</Dialog>
