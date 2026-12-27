<!-- The visitor's own area, with its sections in a row at the top. -->
<script module>
  import Devices from './Devices.svelte';
  import Hall from './Hall.svelte';
  import List from './List.svelte';
  import Profile from './Profile.svelte';
  import Tags from './Tags.svelte';

  // By fragment: the section, the name it goes by in the row, and its look: as wide as the page, or as a card, or under
  // a night sky. The hall is the site's home.
  export const SECTIONS = {
    '': [Hall, 'section.hall', 'sky'],
    all: [List, 'section.kudos', 'wide'],
    tags: [Tags, 'tags', 'narrow'],
    profile: [Profile, 'section.profile', 'narrow'],
    devices: [Devices, 'section.devices', 'narrow'],
  };
</script>

<script>
  import { t } from '../i18n.js';
  import Footer from './Footer.svelte';
  import Header from './Header.svelte';
  import Sky from './Sky.svelte';

  let { section } = $props();
  const [Section, title, look] = SECTIONS[section];
</script>

<svelte:head><title>{t(title)} · Kudos</title></svelte:head>

<Sky on={look === 'sky'}>
  <Header />
  <nav aria-label={t('pages')}>
    {#each Object.entries(SECTIONS) as [name, [, label]]}
      <a href="#{name}" aria-current={name === section ? 'page' : undefined}>{t(label)}</a>
    {/each}
  </nav>
  <div class={look}>
    <!-- the row above says it to the eye -->
    <h1>{t(title)}</h1>
    <Section />
  </div>
  <Footer />
</Sky>

<style>
  nav { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.2rem; margin-bottom: 1.5rem; }
  a { display: flex; align-items: center; min-height: 44px; padding: 0 0.9rem; border-radius: 8px; color: var(--muted); text-decoration: none; }
  a:hover { color: var(--text); }
  a[aria-current] { background: color-mix(in srgb, var(--accent) 14%, transparent); color: var(--text); }
  @media (max-width: 480px) { nav { gap: 0; } a { padding: 0 0.5rem; font-size: 0.9rem; } }
  @media (max-width: 360px) { a { padding: 0 0.35rem; font-size: 0.85rem; } }
  h1 { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .narrow { width: 100%; max-width: 34rem; margin-inline: auto; }
  .narrow :global {
    h2 { margin: 0 0 0.6rem; font-size: 1.25rem; }
    h2:not(h1 + h2) { margin-top: 2.2rem; }
    p { margin: 0 0 0.9rem; line-height: 1.6; }
  }
</style>
