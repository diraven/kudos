<!-- The message at the bottom. An open dialog covers the page, message and all, so then the dialog holds it. -->
<script>
  import { ui } from './ui.svelte.js';

  const act = () => {
    const { run } = ui.toast.action;
    ui.toast = null;
    run();
  };
</script>

{#if ui.toast}
  <div class="toast" role="status">
    {ui.toast.text}
    {#if ui.toast.action}<button type="button" onclick={act}>{ui.toast.action.label}</button>{/if}
  </div>
{/if}

<style>
  .toast {
    position: fixed;
    left: 50%;
    bottom: 1.5rem;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 0.8rem;
    width: max-content;
    max-width: calc(100vw - 2rem);
    padding: 0.5rem 1rem;
    border-radius: 22px;
    background: var(--text);
    color: var(--bg);
    font-size: 0.9rem;
    box-shadow: var(--shadow);
  }
  button { padding: 0.3rem; border: 0; background: none; color: inherit; font: inherit; font-weight: 700; text-decoration: underline; cursor: pointer; }
</style>
