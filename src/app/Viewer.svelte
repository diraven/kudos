<!-- Opens a link: reads and checks it, then shows its kudos. -->
<script>
  import { open } from '../codec.js';
  import { hashOf } from '../collection.js';
  import config from '../config.js';
  import { errorText, t } from '../i18n.js';
  import Footer from './Footer.svelte';
  import Header from './Header.svelte';
  import Kudos from './Kudos.svelte';
  import { ui } from './ui.svelte.js';

  let { link } = $props();
  const any = $derived(ui.collection.items.length > 0);
  // a card still opens where the browser can't make a hash to look it up with, such as over plain http
  const read = $derived(Promise.all([open(link, config.keys), hashOf(link).catch(() => null)]));
</script>

{#await read then [sent, hash]}
  <Kudos {link} {sent} {hash} />
{:catch error}
    <section class="viewer">
      <Header back={any && { href: '#all', label: t('myKudos') }} />
      <div class="viewer-inner">
        <div class="error">
          <h1>{t('cantOpen')}</h1>
          <p>{error?.code ? errorText(error) : t('readFailed')}</p>
        </div>
        <div class="actions"><a class="btn quiet" href={any ? '#all' : '#'}>{t(any ? 'myKudos' : 'makeOne')}</a></div>
      </div>
      <Footer />
    </section>
{/await}

<style>
  .error { padding: 2rem 1.5rem; border: 1px solid var(--line); border-radius: 14px; background: var(--surface); text-align: center; }
  h1 { margin: 0 0 0.5rem; font-size: 1.3rem; }
  p { margin: 0; color: var(--muted); }
</style>
