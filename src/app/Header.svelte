<!--
  The top of every page: "Kudos!", and the row of sections, the site's only menu. here: the section the page belongs to.
  A visitor who has nothing yet and only opened a link gets no row; on the other pages theirs leaves out what is empty.
-->
<script module>
  // by fragment; the hall is the site's home
  export const SECTIONS = { '': 'section.hall', all: 'section.kudos', tags: 'tags', profile: 'section.profile', devices: 'section.devices' };
</script>

<script>
  import { t } from '../i18n.js';
  import { sync } from './syncing.svelte.js';
  import { home, onEmojiPage, ui } from './ui.svelte.js';

  let { here } = $props();
  const site = onEmojiPage ? home : '';
  const empty = $derived(!ui.collection.items.length);
  const names = $derived(Object.keys(SECTIONS).filter((name) => !empty || !['', 'tags'].includes(name)));
</script>

<header>
  <a class="logo" href="{site}#">Kudos!</a>
  {#if !empty || here !== undefined}
    <nav aria-label={t('pages')}>
      {#each names as name}
        <a href="{site}#{name}" class={name} aria-current={name === here ? 'page' : undefined}
          data-mood={name === 'devices' ? sync.mood : undefined} title={name === 'devices' ? t(`sync.${sync.label}`) : undefined}>{t(SECTIONS[name])}</a>
      {/each}
    </nav>
  {/if}
</header>

<style>
  header { position: relative; z-index: 1; display: grid; justify-items: center; gap: 0.3rem; margin-bottom: 1.5rem; }
  .logo { color: var(--text); font-size: 1.5rem; font-weight: 800; letter-spacing: -0.02em; text-decoration: none; }
  nav { display: flex; flex-wrap: wrap; justify-content: center; gap: 0 clamp(0.7rem, 4vw, 1.5rem); }
  nav a { position: relative; display: flex; align-items: center; min-height: 44px; color: var(--muted); font-size: 0.85rem; text-decoration: none; }
  nav a:is(:hover, [aria-current]) { color: var(--text); }
  nav a[aria-current] { text-decoration: underline; text-decoration-color: var(--accent); text-decoration-thickness: 2px; text-underline-offset: 6px; }
  /* sync needs a look */
  [data-mood="warn"]::after { content: ""; position: absolute; top: 10px; right: -9px; width: 7px; height: 7px; border-radius: 50%; background: #f07800; }
</style>
