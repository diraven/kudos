<!-- Every page ends with it, at the bottom of the screen when the page is shorter: the story behind the site, and where its source and the donation go. -->
<script>
  import config from '../config.js';
  import { getLang, t } from '../i18n.js';
  import { openDialog } from './ui.svelte.js';
  import WhyDialog from './WhyDialog.svelte';

  const donate = config.donate?.[getLang()] ?? config.donate?.en;
</script>

<footer>
  <p>{t('footer')}</p>
  <nav aria-label="Kudos">
    <button type="button" onclick={() => openDialog(WhyDialog, { donate })}>{t('whyLink')}</button>
    <a href={config.source} target="_blank" rel="noopener">{t('source')}</a>
    {#if donate}<a href={donate} target="_blank" rel="noopener">{t('donate')}</a>{/if}
  </nav>
</footer>

<style>
  footer {
    display: grid;
    gap: 0.6rem;
    justify-items: center;
    width: 100%;
    max-width: 34rem;
    margin: auto auto 0;
    padding-top: 1rem;
    border-top: 1px solid var(--line);
    color: var(--muted);
    font-size: 0.85rem;
    text-align: center;
  }
  p { margin: 0; }
  nav { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 0.4rem 1.1rem; }
  button { padding: 0; border: 0; background: none; color: var(--accent); font: inherit; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
</style>
