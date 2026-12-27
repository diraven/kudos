<!-- The card the site gives for the first kudos a visitor makes (collection.js). -->
<script>
  import { t } from '../i18n.js';
  import Card from './Card.svelte';
  import Dialog from './Dialog.svelte';

  let { gift } = $props();
</script>

<Dialog title={t('kicker')}>
  <div class="reveal"><Card badge={gift} size="big" /></div>
</Dialog>
