<!-- The story behind kudos. -->
<script>
  import config from '../config.js';
  import { getLang, strings, t, why } from '../i18n.js';
  import Dialog from './Dialog.svelte';

  let { donate } = $props();
  const text = why();
</script>

<Dialog title={strings(text.lang).whyTitle} lang={text.lang}>
  {#each text.paragraphs as paragraph}
    <!-- **…** marks bold -->
    <p>{#each paragraph.split(/\*\*(.+?)\*\*/) as part, i}{#if i % 2}<b>{part}</b>{:else}{part}{/if}{/each}</p>
  {/each}
  <div class="foot" lang={getLang()}>
    <p>{t('whyThanks')}</p>
    <p class="links">
      <a href={config.source} target="_blank" rel="noopener">{t('source')}</a>
      {#if donate}· <a href={donate} target="_blank" rel="noopener">{t('donate')}</a>{/if}
    </p>
  </div>
</Dialog>

<style>
  .foot { margin-top: 1.1rem; padding-top: 0.9rem; border-top: 1px solid color-mix(in srgb, var(--muted) 30%, transparent); font-size: 0.9rem; color: var(--muted); }
  .foot p { margin: 0 0 0.4rem; }
  .links { font-weight: 600; }
</style>
