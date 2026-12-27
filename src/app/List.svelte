<!-- The collection: every kudos in it, newest first, a page at a time, with the filters at its side. -->
<script module>
  import { NONE } from '../filters.js';

  const PAGE = 12;
  const MANY = 6; // values of a group shown at once

  // Kept while the site is open, so coming back from a card finds the list as it was.
  let wanted = $state.raw(NONE);
  let page = $state(0);
  const folded = $state({ by: true, to: true });

  export const forgetFilters = () => { wanted = NONE; page = 0; };
</script>

<script>
  import { filter } from '../filters.js';
  import { t } from '../i18n.js';
  import Card from './Card.svelte';
  import { ui } from './ui.svelte.js';

  const TITLES = { kind: t('kind'), year: t('year'), tier: t('field.r'), tag: t('tags'), by: t('field.by'), to: t('field.to') };
  const nameOf = (key, value) => ({ kind: () => t(`tag.${value}`), tier: () => t(`label.${value}`) }[key]?.() ?? value);

  const items = $derived(ui.collection.items);
  const found = $derived(filter(items, ui.collection.names, wanted));
  const picked = $derived(found.picked);
  const shown = $derived(found.shown.toSorted((a, b) => (b.on ?? '').localeCompare(a.on ?? '') || b.added - a.added));
  const chosen = $derived(Object.entries(picked).flatMap(([key, values]) => values.map((value) => ({ key, value }))));
  const pages = $derived(Math.max(1, Math.ceil(shown.length / PAGE)));
  const at = $derived(Math.min(page, pages - 1));

  let open = $state(false); // on a phone, the filters wait behind a button
  const whole = $state({}); // groups showing all their values

  const pick = (key, values) => { wanted = { ...picked, [key]: values }; page = 0; };
  const flip = (key, value) => pick(key, picked[key].includes(value) ? picked[key].filter((other) => other !== value) : [...picked[key], value]);
  const turn = (by) => { page = at + by; scrollTo(0, 0); };
</script>

{#snippet option(type, checked, onchange, name, count)}
  <label class={{ none: count === 0 }}>
    <input {type} name={type === 'radio' ? 'kind' : undefined} {checked} {onchange}>
    <span>{name}</span>
    <small>{count}</small>
  </label>
{/snippet}

<div class="list">
  <button class="btn toggle" type="button" aria-expanded={open} onclick={() => { open = !open; }}>{t('filters')}{chosen.length ? ` (${chosen.length})` : ''}</button>
  <div class={['filters', { open }]} role="group" aria-label={t('filters')}>
    {#each found.groups.filter((group) => group.values.length) as { key, values } (key)}
      <details open={!folded[key]} ontoggle={(e) => { folded[key] = !e.currentTarget.open; }}>
        <summary>{TITLES[key]}</summary>
        {#if key === 'kind'}
          <!-- it is always just one of the three -->
          {@render option('radio', !picked.kind.length, () => pick('kind', []), t('all'))}
        {/if}
        {#each whole[key] ? values : values.filter(({ value }, i) => i < MANY || picked[key].includes(value)) as { value, count } (value)}
          {@render option(key === 'kind' ? 'radio' : 'checkbox', picked[key].includes(value), () => (key === 'kind' ? pick(key, [value]) : flip(key, value)), nameOf(key, value), count)}
        {/each}
        {#if values.length > MANY}
          <button class="link" type="button" onclick={() => { whole[key] = !whole[key]; }}>{t(whole[key] ? 'showLess' : 'showMore')}</button>
        {/if}
      </details>
    {/each}
  </div>

  <div class="found">
    <div class="count">
      <span>{t('shown', { shown: shown.length, total: items.length })}</span>
      {#each chosen as { key, value } (`${key} ${value}`)}
        <button class="label" type="button" aria-label={t('takeOff', { tag: nameOf(key, value) })} onclick={() => flip(key, value)}>{nameOf(key, value)}<i aria-hidden="true">×</i></button>
      {/each}
      {#if chosen.length}<button class="link" type="button" onclick={forgetFilters}>{t('clearFilters')}</button>{/if}
    </div>
    {#if shown.length}
      <div class="cards">
        {#if at === 0 && !chosen.length}<a class="new-card" href="#new">+ {t('newKudos')}</a>{/if}
        {#each shown.slice(at * PAGE, (at + 1) * PAGE) as item (item.link)}
          <Card badge={item} issuer={item.issuer} tag="a" href="#{item.link}" target={null} />
        {/each}
      </div>
    {:else}
      <p class="empty">{t('noMatch')}</p>
    {/if}
    {#if pages > 1}
      <nav class="pager" aria-label={t('pages')}>
        <button class="btn" type="button" disabled={at === 0} onclick={() => turn(-1)}>{t('previous')}</button>
        {at + 1} / {pages}
        <button class="btn" type="button" disabled={at === pages - 1} onclick={() => turn(1)}>{t('next')}</button>
      </nav>
    {/if}
  </div>
</div>

<style>
  .toggle { width: 100%; }
  .filters:not(.open) { display: none; }
  .filters { margin-top: 0.5rem; }
  @media (min-width: 800px) {
    .list { display: grid; grid-template-columns: 12rem minmax(0, 1fr); align-items: start; gap: 1.25rem; }
    .toggle { display: none; }
    .filters, .filters:not(.open) { display: block; margin: 0; }
  }

  details { padding: 0.3rem 0; border-bottom: 1px solid var(--line); }
  summary { padding: 0.5rem 0; font-size: 0.9rem; font-weight: 600; cursor: pointer; }
  label { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 0.6rem; min-height: 34px; font-size: 0.9rem; cursor: pointer; }
  label span { overflow-wrap: anywhere; }
  label:hover span { color: var(--accent); }
  input { width: 1rem; height: 1rem; margin: 0; accent-color: var(--accent); }
  small { color: var(--muted); }
  .none { opacity: 0.5; }
  .filters .link { padding: 0.4rem 0; font-size: 0.85rem; }
  @media (pointer: coarse) { label { min-height: 44px; } }

  .count { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; min-height: 44px; margin: 0 0 0.5rem; color: var(--muted); font-size: 0.9rem; }
  .count span { margin-right: 0.4rem; }
  i { color: var(--muted); font-style: normal; }
  .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(290px, 100%), 1fr)); gap: 0.8rem; }
  .cards :global(.desc) { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
  .new-card { display: grid; place-items: center; min-height: 6rem; border: 1px dashed var(--line); border-radius: 14px; color: var(--muted); text-decoration: none; }
  .new-card:hover { border-color: var(--accent); color: var(--accent); }
  .empty { margin: 0; padding: 2.5rem 1rem; text-align: center; color: var(--muted); }
  .pager { display: flex; justify-content: center; align-items: center; gap: 1rem; margin-top: 1.5rem; }
</style>
