// Starts the site: with ?embed in the address just one card, otherwise the whole of it (App.svelte).

import { mount } from 'svelte';
import { errorText, getLang } from '../i18n.js';
import { card } from '../sdk.js';
import { loadSigner } from '../signing.js';
import '../style.css';
import './site.css';
import App from './App.svelte';
import { startSyncing } from './syncing.svelte.js';
import { home, onEmojiPage, ui } from './ui.svelte.js';

const target = document.getElementById('app');

async function embed() {
  document.documentElement.lang = getLang();
  document.body.className = 'embed';
  try {
    target.replaceChildren(await card(location.hash, { home }));
  } catch (e) {
    target.textContent = errorText(e);
  }
}

// true only in a branch's build (vite.config.js), and left out of the real site's altogether
if (__PREVIEW__) await (await import('./preview.js')).prefill();

if (new URLSearchParams(location.search).has('embed') && location.hash.length > 1) {
  embed();
  addEventListener('hashchange', embed);
} else {
  // first, as signed kudos may be open in the editor
  if (!onEmojiPage) ui.signer = await loadSigner();
  mount(App, { target });
  if (!onEmojiPage) startSyncing();
}
