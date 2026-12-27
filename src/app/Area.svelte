<!-- The visitor's own area, by section (Header.svelte). -->
<script module>
  import Devices from './Devices.svelte';
  import Hall from './Hall.svelte';
  import List from './List.svelte';
  import Profile from './Profile.svelte';
  import Tags from './Tags.svelte';

  // By fragment: the section and its look: as wide as the page, or as a card, or under a night sky.
  export const PAGES = {
    '': [Hall, 'sky'],
    all: [List, 'wide'],
    tags: [Tags, 'narrow'],
    profile: [Profile, 'narrow'],
    devices: [Devices, 'narrow'],
  };
</script>

<script>
  import { t } from '../i18n.js';
  import Footer from './Footer.svelte';
  import Header, { SECTIONS } from './Header.svelte';
  import Sky from './Sky.svelte';

  let { section } = $props();
  const [Section, look] = PAGES[section];
  const title = SECTIONS[section];
</script>

<svelte:head><title>{t(title)} · Kudos</title></svelte:head>

<Sky on={look === 'sky'}>
  <Header here={section} />
  <div class={look}>
    <!-- the row above says it to the eye -->
    <h1>{t(title)}</h1>
    <Section />
  </div>
  <Footer />
</Sky>

<style>
  h1 { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .narrow { width: 100%; max-width: 34rem; margin-inline: auto; }
  .narrow :global {
    h2 { margin: 0 0 0.6rem; font-size: 1.25rem; }
    h2:not(h1 + h2) { margin-top: 2.2rem; }
    p { margin: 0 0 0.9rem; line-height: 1.6; }
  }
</style>
