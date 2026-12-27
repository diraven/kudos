<!-- The collection: every kudos in it, newest first, a page at a time, with filters and tags. -->
<script module>
  const PAGE = 12;
  const NO_FILTERS = { year: '', month: '', by: '', to: '', tags: [] };

  // Kept while the site is open, so coming back from a card finds the list as it was.
  let filters = $state.raw(NO_FILTERS);
  let page = $state(0);
  let filtersOpen = $state(false);

  export const forgetFilters = () => { filters = NO_FILTERS; page = 0; };

  const VALUE = { year: (item) => item.on?.slice(0, 4), month: (item) => item.on?.slice(5, 7), by: (item) => item.by, to: (item) => item.to };
</script>

<script>
  import { locale, t } from '../i18n.js';
  import Card from './Card.svelte';
  import Footer from './Footer.svelte';
  import Header from './Header.svelte';
  import TagsDialog from './TagsDialog.svelte';
  import { openDialog, ui } from './ui.svelte.js';

  const monthName = (month) => new Intl.DateTimeFormat(locale(), { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, month - 1)));
  const SELECTS = [['year', t('year')], ['month', t('month'), monthName], ['by', t('field.by')], ['to', t('field.to')]];

  const items = $derived(ui.collection.items);
  // a tag may have been renamed or deleted since
  const picked = $derived(filters.tags.filter((tag) => ui.collection.tags.includes(tag)));
  const active = $derived(Object.keys(VALUE).filter((key) => filters[key]).length);
  const shown = $derived(items
    .filter((item) => Object.entries(VALUE).every(([key, value]) => !filters[key] || value(item) === filters[key]) && picked.every((tag) => item.tags.includes(tag)))
    .sort((a, b) => (b.on ?? '').localeCompare(a.on ?? '') || b.added - a.added));
  const pages = $derived(Math.max(1, Math.ceil(shown.length / PAGE)));
  const at = $derived(Math.min(page, pages - 1));

  const narrow = (next) => { filters = { ...filters, tags: picked, ...next }; page = 0; };
  const flip = (tag) => narrow({ tags: picked.includes(tag) ? picked.filter((name) => name !== tag) : [...picked, tag] });
  const turn = (by) => { page = at + by; scrollTo(0, 0); };
  const valuesOf = (key) => [...new Set(items.map(VALUE[key]).filter(Boolean))].sort();
</script>

<svelte:head><title>{t('myKudos')} · Kudos</title></svelte:head>

<div class="page">
  <Header actions={[{ label: t('editTags'), run: () => openDialog(TagsDialog) }]} />
  <h1 class="page-title">{t('myKudos')}</h1>
  <div class="chips" role="group" aria-label={t('tags')}>
    {#each ui.collection.tags as tag (tag)}
      <button class="chip" type="button" id="tag-{tag}" aria-pressed={picked.includes(tag)} onclick={() => flip(tag)}>{tag}</button>
    {/each}
  </div>
  <details class="filters" bind:open={filtersOpen}>
    <summary>{t('filters')}{active ? ` (${active})` : ''}</summary>
    <div class="filter-grid">
      {#each SELECTS as [key, label, name = (value) => value]}
        <label>{label}
          <select class="field" id="filter-{key}" value={filters[key]} onchange={(e) => narrow({ [key]: e.currentTarget.value })}>
            <option value="">{t('any')}</option>
            {#each valuesOf(key) as value (value)}<option {value}>{name(value)}</option>{/each}
          </select>
        </label>
      {/each}
    </div>
  </details>
  <div class="count">
    {t('shown', { shown: shown.length, total: items.length })}
    {#if active || picked.length}<button class="link" type="button" onclick={() => narrow(NO_FILTERS)}>{t('clearFilters')}</button>{/if}
  </div>
  {#if shown.length}
    <div class="cards">
      {#if at === 0}<a class="new-card" href="#new">+ {t('newKudos')}</a>{/if}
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
  <Footer />
</div>

<style>
  .filters { margin-top: 0.4rem; }
  summary { width: max-content; margin: 0 auto; padding: 0.6rem; color: var(--muted); font-size: 0.9rem; cursor: pointer; }
  .filter-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 0.6rem; }
  label { display: grid; gap: 0.2rem; font-size: 0.85rem; color: var(--muted); }

  .count { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; min-height: 44px; margin: 0 0 0.5rem; color: var(--muted); font-size: 0.9rem; }
  .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(290px, 100%), 400px)); justify-content: center; gap: 0.8rem; }
  .cards :global(.desc) { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
  .new-card { display: grid; place-items: center; min-height: 6rem; border: 1px dashed var(--line); border-radius: 14px; color: var(--muted); text-decoration: none; }
  .new-card:hover { border-color: var(--accent); color: var(--accent); }
  .empty { margin: 0; padding: 2.5rem 1rem; text-align: center; color: var(--muted); }
  .pager { display: flex; justify-content: center; align-items: center; gap: 1rem; margin-top: 1.5rem; }
</style>
