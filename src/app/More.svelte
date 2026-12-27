<!-- The "⋯" below a card, with everything but the main thing to do with it. actions: [{ label, run, danger }] -->
<script>
  import { t } from '../i18n.js';

  let { actions } = $props();
  let open = $state(false);
  let menu, more;

  // closed before the item does its job, so that a dialog gives the focus back to the button
  const pick = (run) => () => { more.focus(); open = false; run(); };
  const onkeydown = (e) => { if (e.key === 'Escape' && open) { open = false; more.focus(); } };
  // Safari doesn't focus a button that is pressed, so focus going nowhere may be a press inside
  const onfocusout = (e) => { if (e.relatedTarget && !menu.contains(e.relatedTarget)) open = false; };
</script>

<svelte:window onpointerdown={(e) => { if (open && !menu.contains(e.target)) open = false; }} />

<!-- svelte-ignore a11y_no_static_element_interactions (listens to what its buttons let through) -->
<div class="more" bind:this={menu} {onkeydown} {onfocusout}>
  <button class="btn quiet" type="button" aria-label={t('more')} title={t('more')} aria-expanded={open} bind:this={more} onclick={() => { open = !open; }}>⋯</button>
  <div class="more-list" hidden={!open}>
    {#each actions as { label, run, danger }}<button type="button" class={{ danger }} onclick={pick(run)}>{label}</button>{/each}
  </div>
</div>

<style>
  /* placed in .actions, so that it is centred wherever the button wraps to */
  .btn { width: 44px; padding: 0; }
  .more-list { position: absolute; z-index: 2; left: 50%; top: calc(100% + 6px); translate: -50%; display: grid; width: max-content; max-width: calc(100vw - 2rem); padding: 0.35rem; border: 1px solid var(--line); border-radius: 14px; background: var(--surface); box-shadow: var(--shadow); }
  .more-list button { min-height: 44px; padding: 0 0.8rem; border: 0; border-radius: 8px; background: none; color: var(--text); font: inherit; text-align: left; cursor: pointer; }
  .more-list button:is(:hover, :focus-visible) { background: color-mix(in srgb, var(--accent) 15%, transparent); }
  .more-list .danger { color: var(--danger); }
</style>
