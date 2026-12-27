<!-- The frame of every dialog. A click outside closes it. -->
<script>
  import { t } from '../i18n.js';
  import Toast from './Toast.svelte';
  import { closeDialog } from './ui.svelte.js';

  let { title, lang, children } = $props();
  let gone = false; // another one took its place
  const show = (node) => {
    node.showModal();
    return () => {
      gone = true;
      // gives the focus back to what had it
      node.close();
    };
  };
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (Escape closes a dialog by itself) -->
<dialog {lang} aria-labelledby="dialog-title" onclose={() => { if (!gone) closeDialog(); }} onclick={(e) => { if (e.target === e.currentTarget) closeDialog(); }} {@attach show}>
  <div class="dialog-body">
    <button class="close" type="button" aria-label={t('close')} onclick={closeDialog}>×</button>
    <h2 id="dialog-title">{title}</h2>
    {@render children()}
  </div>
  <Toast />
</dialog>

<style>
  dialog {
    width: min(560px, calc(100vw - 32px));
    max-height: calc(100dvh - 48px);
    padding: 0;
    border: 1px solid var(--line);
    border-radius: 16px;
    background: var(--surface);
    color: var(--text);
    box-shadow: var(--shadow);
  }
  dialog::backdrop { background: rgb(10 8 20 / 0.55); }
  .dialog-body { position: relative; padding: 1.5rem 1.5rem 1.25rem; }
  h2 { margin: 0 0 0.75rem; font-size: 1.4rem; }
  .close { position: absolute; top: 0.6rem; right: 0.7rem; padding: 0.25rem 0.5rem; border: 0; background: none; color: var(--muted); font-size: 1.5rem; line-height: 1; cursor: pointer; }

  /* what the dialogs are made of */
  .dialog-body :global {
    h3 { margin: 1.3rem 0 0.4rem; font-size: 1.05rem; }
    p { margin: 0 0 0.9rem; line-height: 1.6; }
    p:last-child { margin-bottom: 0; }
    .row { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 0 0 0.9rem; }
    .row .btn { flex: 1 1 auto; }
    .row input[type="text"] { flex: 1 1 100%; }
    .notice { padding: 0.8rem 1rem; border-radius: 10px; background: color-mix(in srgb, #f07800 14%, var(--surface)); }
    div.notice { margin-bottom: 0.9rem; }
  }
</style>
