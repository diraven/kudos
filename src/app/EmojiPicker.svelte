<!--
  A searchable emoji picker: the editor opens it from the card's icon, the emoji page shows it inline, from the start
  and still open after a pick. Its data, every emoji with names and search words in the page's language
  (src/emoji/<lang>.js), loads the first time it opens. children: what goes above the search box.
-->
<script module>
  // Unicode's emoji groups, minus skin-tone components, each with the emoji on its tab.
  const GROUPS = [[0, '😀'], [1, '👋'], [3, '🐻'], [4, '🍔'], [5, '✈️'], [6, '⚽'], [7, '💡'], [8, '❤️'], [9, '🏁']];
  // The grid draws this many at a time and adds more as it scrolls: a one-letter search matches thousands.
  const PAGE = 120;
</script>

<script>
  import { untrack } from 'svelte';
  import { getLang, t } from '../i18n.js';

  let { onpick, onclose, open = false, inline = false, children } = $props();
  let rows = $state.raw([]); // [group, emoji, name, search words]
  let group = $state(0);
  let query = $state('');
  let count = $state(PAGE);
  let search, grid;

  // Every typed word has to start a word of the emoji's name or keywords: "cat" finds 🐈, not 🧑‍🔬 "scientist".
  const words = $derived(query.trim().toLowerCase().split(/\s+/).filter(Boolean));
  const found = $derived(rows.filter((row) => (words.length ? words.every((word) => row[3].includes(` ${word}`)) : row[0] === group)));

  const fromTop = () => { count = PAGE; grid.scrollTop = 0; };
  const turnTo = (id) => { group = id; query = ''; fromTop(); };
  const pick = (emoji) => { onpick(emoji); onclose?.(); };
  const onkeydown = (e) => { if (e.key === 'Escape' && onclose) { e.stopPropagation(); onclose(); } };

  async function fill() {
    if (rows.length) return;
    const { default: data } = await import(`../emoji/${getLang()}.js`);
    rows = data.map(([id, emoji, name, text]) => [id, emoji, name, ` ${text.replace(/[|:,()\-–]/g, ' ')}`]);
  }
  $effect(() => {
    if (!open && !inline) return;
    untrack(fill); // or the focus would jump back once the data is here
    // on its own page, a phone would pop its keyboard over the grid
    if (open || matchMedia('(pointer: fine)').matches) search.focus();
  });

  // After the last emoji; when it comes into view, there's room for more. Made anew each time, it also fills a short grid.
  const more = (node) => {
    const watcher = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) count += PAGE; }, { root: grid, rootMargin: '200px' });
    watcher.observe(node);
    return () => watcher.disconnect();
  };
</script>

<!-- svelte-ignore a11y_no_static_element_interactions (listens to what its fields let through) -->
<div class={['emoji-picker', { inline }]} hidden={!open && !inline} {onkeydown}>
  {@render children?.()}
  <input type="search" placeholder={t('searchEmoji')} aria-label={t('searchEmoji')} autocomplete="off" bind:this={search} bind:value={query} oninput={fromTop}>
  <div class="tabs" role="tablist">
    {#each GROUPS as [id, icon]}
      <button type="button" role="tab" title={t(`emoji.g${id}`)} aria-label={t(`emoji.g${id}`)} aria-selected={!words.length && id === group} onclick={() => turnTo(id)}>{icon}</button>
    {/each}
  </div>
  <div class="emoji-grid" role="listbox" aria-label={t('moreEmoji')} bind:this={grid}>
    {#each found.slice(0, count) as [, emoji, name] (emoji)}
      <button type="button" role="option" aria-selected="false" title={name} aria-label={name} onclick={() => pick(emoji)}>{emoji}</button>
    {:else}
      <p>{rows.length ? t('noEmoji') : '…'}</p>
    {/each}
    {#if count < found.length}
      {#key count}<div class="more" aria-hidden="true" {@attach more}></div>{/key}
    {/if}
  </div>
</div>

<style>
  .emoji-picker { display: grid; gap: 0.5rem; margin-top: 0.4rem; padding: 0.6rem; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); }
  .tabs { display: flex; gap: 0.2rem; overflow-x: auto; }
  .tabs button { flex: none; width: 2.2rem; height: 2.2rem; border: 0; border-radius: 8px; background: none; font-size: 1.15rem; cursor: pointer; opacity: 0.55; }
  .tabs button[aria-selected="true"] { opacity: 1; background: color-mix(in srgb, var(--accent) 15%, transparent); }
  .tabs button:hover { opacity: 1; }
  .emoji-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(2.3rem, 1fr)); max-height: 15rem; overflow-y: auto; overscroll-behavior: contain; }
  .emoji-grid button { aspect-ratio: 1; border: 0; border-radius: 8px; background: none; font-size: 1.35rem; line-height: 1; cursor: pointer; }
  .emoji-grid button:is(:hover, :focus-visible) { background: color-mix(in srgb, var(--accent) 15%, transparent); }
  .emoji-grid p { grid-column: 1 / -1; margin: 0.5rem; color: var(--muted); font-size: 0.9rem; }
  .more { grid-column: 1 / -1; height: 1px; }

  .inline { margin-top: 1.5rem; }
  .inline .emoji-grid { max-height: min(32rem, calc(100dvh - 18rem)); min-height: 12rem; grid-template-columns: repeat(auto-fill, minmax(2.8rem, 1fr)); }
  .inline .emoji-grid button { font-size: 1.7rem; }
</style>
