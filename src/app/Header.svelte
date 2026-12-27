<!--
  The top of every page: the way back, "Kudos!", and one menu with everything there is to do.
  back: { href, label, onclick }. actions: what this page can do, as { label, run, danger }; they come first in the menu.
-->
<script>
  import { getLang, LANGS, t } from '../i18n.js';
  import BackupDialog from './BackupDialog.svelte';
  import NamesDialog from './NamesDialog.svelte';
  import SyncDialog from './SyncDialog.svelte';
  import { sync } from './syncing.svelte.js';
  import { home, onEmojiPage, openDialog, speak, ui } from './ui.svelte.js';

  let { back, actions = [] } = $props();
  let open = $state(false);
  let menu, more;

  // closed before the item does its job, so that a dialog gives the focus back to the menu's button
  const picked = (e) => { if (e.target.closest('a, button')) { more.focus(); open = false; } };
  const onkeydown = (e) => { if (e.key === 'Escape' && open) { open = false; more.focus(); } };
  // Safari doesn't focus a button that is pressed, so focus going nowhere may be a press inside
  const onfocusout = (e) => { if (e.relatedTarget && !menu.contains(e.relatedTarget)) open = false; };
</script>

<svelte:window onpointerdown={(e) => { if (open && !menu.contains(e.target)) open = false; }} />

<header>
  <div>
    {#if back}
      <a class="back" href={back.href} onclick={back.onclick} aria-label={back.label}>←<span>{back.label}</span></a>
    {/if}
  </div>
  <a class="logo" href={onEmojiPage ? home : '#'}>Kudos!</a>
  <!-- svelte-ignore a11y_no_static_element_interactions (listens to what its buttons and links let through) -->
  <div class="menu" bind:this={menu} {onkeydown} {onfocusout}>
    <button class="menu-button" type="button" aria-label={t('menu')} aria-expanded={open} data-warns={!onEmojiPage && sync.mood === 'warn'} bind:this={more} onclick={() => { open = !open; }}>
      <i></i><i></i><i></i>
    </button>
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (the same) -->
    <div class="menu-list" hidden={!open} onclickcapture={picked}>
      {#if actions.length}
        <div>
          {#each actions as { label, run, danger }}<button type="button" class={{ danger }} onclick={run}>{label}</button>{/each}
        </div>
      {/if}
      <nav aria-label={t('pages')}>
        {#if !onEmojiPage && ui.collection.items.length}<a href="#">{t('myKudos')}</a>{/if}
        <a href={onEmojiPage ? `${home}#new` : '#new'}>{t('newKudos')}</a>
        <a href="{home}emoji/">{t('emojiHeading')}</a>
      </nav>
      <!-- the emoji page has nothing to do with the collection -->
      {#if !onEmojiPage}
        <div>
          <button type="button" onclick={() => openDialog(NamesDialog)}>{t('names')}</button>
          <button class="sync-item" type="button" data-mood={sync.mood} onclick={() => openDialog(SyncDialog)}>{t('sync.menu')}<small>{t(`sync.${sync.label}`)}</small></button>
          <button type="button" onclick={() => openDialog(BackupDialog)}>{t('backup')}</button>
        </div>
      {/if}
      <div>
        <select class="lang" aria-label={t('language')} value={getLang()} onchange={(e) => speak(e.currentTarget.value)}>
          {#each Object.entries(LANGS) as [code, name]}<option value={code}>{name}</option>{/each}
        </select>
      </div>
    </div>
  </div>
</header>

<style>
  header { position: relative; z-index: 6; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 0.5rem; width: 100%; max-width: 34rem; min-height: 44px; margin: 0 auto 1.5rem; }
  .logo { color: var(--text); font-size: 1.5rem; font-weight: 800; letter-spacing: -0.02em; text-decoration: none; }
  .back { display: inline-flex; align-items: center; gap: 0.5rem; min-width: 44px; min-height: 44px; color: var(--muted); text-decoration: none; }
  .back:hover { color: var(--text); }
  @media (max-width: 480px) { .back span { display: none; } }

  .menu { position: relative; justify-self: end; }
  .menu-button { position: relative; display: grid; gap: 5px; align-content: center; justify-items: center; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 10px; background: none; color: var(--text); cursor: pointer; }
  .menu-button i { width: 20px; height: 2px; border-radius: 1px; background: currentColor; }
  .menu-button:is(:hover, [aria-expanded="true"]) { background: color-mix(in srgb, var(--text) 8%, transparent); }
  .menu-button[data-warns="true"]::after { content: ""; position: absolute; top: 6px; right: 6px; width: 9px; height: 9px; border-radius: 50%; background: #f07800; }

  .menu-list { position: absolute; right: 0; top: calc(100% + 6px); width: min(270px, calc(100vw - 2rem)); max-height: calc(100dvh - 6rem); overflow-y: auto; border: 1px solid var(--line); border-radius: 14px; background: var(--surface); box-shadow: var(--shadow); }
  .menu-list > * { display: grid; padding: 0.35rem; }
  .menu-list > * + * { border-top: 1px solid var(--line); }
  .menu-list :is(button, a) { display: flex; align-items: center; min-height: 44px; padding: 0 0.8rem; border: 0; border-radius: 8px; background: none; color: var(--text); font: inherit; text-align: left; text-decoration: none; cursor: pointer; }
  .menu-list :is(button, a):is(:hover, :focus-visible) { background: color-mix(in srgb, var(--accent) 15%, transparent); }
  .menu-list .danger { color: var(--danger); }
  .lang { min-height: 44px; padding: 0.35rem 0.6rem; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); color: var(--text); font: inherit; font-size: 0.85rem; cursor: pointer; }

  small { display: flex; align-items: center; gap: 0.4rem; margin-left: auto; color: var(--muted); }
  small::before { content: ""; width: 0.55rem; height: 0.55rem; border-radius: 50%; background: var(--muted); }
  [data-mood="ok"] small::before { background: #2f9e44; }
  [data-mood="busy"] small::before { background: var(--accent); }
  [data-mood="warn"] small::before { background: #f07800; }
</style>
