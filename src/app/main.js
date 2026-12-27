// Starts the site: with ?embed in the address just one card, otherwise the whole of it (App.svelte).

import { mount } from 'svelte';
import { errorText, getLang } from '../i18n.js';
import { card } from '../sdk.js';
import '../style.css';
import './site.css';
import App from './App.svelte';
import { startSyncing } from './syncing.svelte.js';
import { home, onEmojiPage } from './ui.svelte.js';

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

if (new URLSearchParams(location.search).has('embed') && location.hash.length > 1) {
  embed();
  addEventListener('hashchange', embed);
} else {
  mount(App, { target });
  if (!onEmojiPage) startSyncing();
}
