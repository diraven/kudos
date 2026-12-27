<!--
  Decides which page of the site the address asks for.
    /#1.<data>    one kudos (Viewer); with ?embed, just its card (main.js)
    /#new         the editor, /#copy with a copy in it; /#edit-<id> changes one in the collection
    /             the hall, or the editor while the collection is empty; /#all and /#profile are the other sections
                  of the visitor's own area (Area), /#tags and /#devices parts of the profile
    /#pair.<secret>  starts syncing with another device
    /emoji/       every emoji, to copy
-->
<script>
  import { tick, untrack } from 'svelte';
  import { byId } from '../collection.js';
  import Area, { PAGES } from './Area.svelte';
  import Editor from './Editor.svelte';
  import EmojiPage from './EmojiPage.svelte';
  import { forgetFilters } from './List.svelte';
  import PairDialog from './PairDialog.svelte';
  import Toast from './Toast.svelte';
  import { canEdit, openDialog, onEmojiPage, ui } from './ui.svelte.js';
  import Viewer from './Viewer.svelte';

  // Decided once a visit, so that kudos coming in from another device don't take the editor away from someone typing.
  function pageFor(name) {
    if (name.startsWith('pair.')) {
      // the secret stays out of the address bar and the history
      history.replaceState(null, '', location.pathname + location.search);
      openDialog(PairDialog, { code: `#${name}` });
      return pageFor('');
    }
    const empty = !ui.collection.items.length;
    // nothing to show in these two yet
    if (empty && name === 'all') name = '';
    if (Object.hasOwn(PAGES, name) && !(empty && !name)) return { page: Area, props: { section: name } };
    if (['tags', 'devices'].includes(name)) return { page: Area, props: { section: 'profile' }, at: name };
    if (name === 'new' || name === 'copy') return { page: Editor, props: { draft: name } };
    if (name.startsWith('edit-')) {
      const entry = byId(name.slice(5));
      if (entry) return canEdit(entry) ? { page: Editor, props: { entry } } : { page: Viewer, props: { link: entry.link } };
    } else if (name) {
      return { page: Viewer, props: { link: name } };
    }
    if (!empty) return { page: Area, props: { section: '' } };
    forgetFilters();
    return { page: Editor };
  }

  let shown = $state.raw({});
  $effect.pre(() => {
    const { name } = ui.route;
    if (!onEmojiPage) untrack(() => { shown = pageFor(name); });
  });
  // once it is drawn
  $effect(() => { const { at } = shown; if (at) tick().then(() => document.getElementById(at)?.scrollIntoView()); });
  // the last kudos may be removed in another tab
  $effect(() => { if (['', 'all'].includes(shown.props?.section) && !ui.collection.items.length) shown = pageFor(''); });
  $effect(() => { document.documentElement.lang = ui.lang; });
</script>

{#key ui.lang}
  {#if onEmojiPage}
    <EmojiPage />
  {:else}
    {#key shown}
      <shown.page {...shown.props} />
    {/key}
  {/if}
  {#key ui.dialog}
    {#if ui.dialog}<ui.dialog.view {...ui.dialog.props} />{/if}
  {/key}
{/key}
{#if !ui.dialog}<Toast />{/if}
