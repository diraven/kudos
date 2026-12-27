<!-- The first thing a visitor with a collection sees: a few of their kudos, to admire. What hangs here is up to hall.js. -->
<script>
  import { untrack } from 'svelte';
  import { choice, pick } from '../hall.js';
  import { t } from '../i18n.js';
  import Card from './Card.svelte';
  import { ui } from './ui.svelte.js';

  // chosen once, so that a sync in the meantime doesn't rearrange the hall
  let hung = $state.raw(untrack(() => pick(ui.collection.items, ui.collection.names)));
  const others = () => { hung = pick(ui.collection.items, ui.collection.names, hung.map((item) => item.link)); };
</script>

<p class="kicker">{t('hallTitle')}</p>
{#key hung}
  <div class="hall">
    {#each hung as item, i (item.link)}
      <Card badge={item} issuer={item.issuer} size={i ? '' : 'big'} tag="a" href="#{item.link}" target={null} />
    {/each}
  </div>
{/key}
{#if choice(ui.collection.items, ui.collection.names).length > hung.length}
  <div class="actions"><button class="btn quiet" type="button" onclick={others}>{t('hallMore')}</button></div>
{/if}

<style>
  .hall { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; max-width: 46rem; margin: 0 auto; }
  .hall > :global(*) { animation: arrive 0.7s ease-out both; }
  .hall > :global(:first-child) { grid-column: 1 / -1; width: 100%; max-width: 34rem; margin: 0 auto 0.6rem; }
  .hall > :global(:nth-child(2)) { animation-delay: 0.15s; }
  .hall > :global(:nth-child(3)) { animation-delay: 0.25s; }
  .hall > :global(:nth-child(4)) { animation-delay: 0.35s; }
  .hall > :global(:nth-child(5)) { animation-delay: 0.45s; }
  .hall :global(.desc) { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
  @keyframes arrive { from { opacity: 0; transform: translateY(14px); } }
  @media (max-width: 640px) { .hall { grid-template-columns: minmax(0, 1fr); } }
</style>
