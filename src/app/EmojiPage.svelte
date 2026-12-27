<!--
  Every emoji, searchable in the page's language; a click copies one. For places with no emoji picker of their own,
  like a Discord form on a computer.
-->
<script>
  import { t } from '../i18n.js';
  import EmojiPicker from './EmojiPicker.svelte';
  import Footer from './Footer.svelte';
  import Header from './Header.svelte';
  import { copy } from './ui.svelte.js';
</script>

<svelte:head><title>{t('emojiTitle')}</title></svelte:head>

<div class="page">
  <Header />
  <h1 class="page-title">{t('emojiHeading')}</h1>
  <p class="hint">{t('emojiIntro')}</p>
  <EmojiPicker inline onpick={(emoji) => copy(emoji, t('emojiCopied', { emoji }))} />
  <Footer />
</div>
