<!--
  One kudos, big, with everything you can do with it. link: as it was opened; sent: what open() found in it; hash: its hash.
  One the collection knows, in any form it ever had, shows the entry as it is now.
-->
<script module>
  let celebrated; // the visit that has had its confetti, which a change of language doesn't repeat
</script>

<script>
  import { untrack } from 'svelte';
  import { add, entryFor, fieldsOf, kindOf, label, putBack, remove } from '../collection.js';
  import config from '../config.js';
  import { t } from '../i18n.js';
  import { celebrate, drawCard, SKY_TIERS } from '../render.js';
  import { importSigner } from '../signing.js';
  import Card from './Card.svelte';
  import { startCopy } from './Editor.svelte';
  import Footer from './Footer.svelte';
  import Header from './Header.svelte';
  import Labels from './Labels.svelte';
  import More from './More.svelte';
  import { stars } from './Sky.svelte';
  import { Busy, canEdit, copy, download, go, home, toast, ui } from './ui.svelte.js';

  let { link, sent, hash } = $props();

  const entry = $derived(entryFor(ui.collection.items, link, hash));
  // show the link exactly as it came, even though the collection has a newer version
  let asSent = $state(false);
  const mine = $derived(asSent ? undefined : entry);
  const badge = $derived(mine ?? sent.badge);
  const issuer = $derived(mine ? mine.issuer : sent.issuer);
  const current = $derived(mine?.link ?? link);
  const sky = $derived(SKY_TIERS.includes(badge.r));

  const copyLink = () => copy(`${home}#${current}`, t('linkCopied'));
  const copyEmbed = () => copy(`<iframe src="${home}?embed#${current}" width="440" height="176" style="border:0;max-width:100%" title="Kudos: ${badge.t.replace(/[<>&"]/g, '')}" loading="lazy"></iframe>`, t('embedCopied'));
  const busy = new Busy();
  const downloadPng = () => busy.run(async () => {
    const canvas = await drawCard(badge, { issuer, host: location.host });
    const slug = badge.t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 40) || 'card';
    canvas.toBlob((blob) => download(blob, `kudos-${slug}.png`), 'image/png');
  });
  const keep = async () => {
    const stored = await add(link, sent, { origin: 'received' });
    asSent = false;
    toast(t(stored ? 'added' : 'saveFailed'));
  };
  let keyFile;
  const bringKey = async () => {
    try {
      ui.signer = await importSigner(await keyFile.files[0].text());
      toast(t('signer.imported'));
    } catch {
      toast(t('signer.wrong'));
    }
    keyFile.value = ''; // so that the same file can be tried again
  };
  const relabel = (more) => { if (!label(mine.id, more)) toast(t('saveFailed')); };
  const drop = () => {
    const was = entry;
    if (!remove(was.id)) { toast(t('saveFailed')); return; }
    go('all');
    toast(t('removed'), { label: t('undo'), run: () => { putBack(was); go(was.link); } });
  };

  const actions = $derived([
    mine && canEdit(mine) && { label: t('edit'), run: () => go(`edit-${mine.id}`) },
    !mine && { label: t('copyLink'), run: copyLink },
    { label: t('copyEmbed'), run: copyEmbed },
    { label: t('download'), run: downloadPng },
    // a unique one needs the owner's signature, which a copy can't have
    { label: t('makeCopy'), run: () => startCopy({ ...fieldsOf(badge), r: badge.r === 'unique' ? 'legendary' : badge.r }, entry?.tags) },
    asSent && { label: t('addToMine'), run: keep },
    mine && { label: t('remove'), run: drop, danger: true },
  ].filter(Boolean));

  const first = celebrated !== ui.route;
  celebrated = ui.route;
  // once, whatever becomes of the card afterwards
  const party = (node) => { if (first) celebrate(untrack(() => badge.r), node.querySelector('.hex')); };
  const night = stars();
</script>

<svelte:head><title>{badge.t} · Kudos</title></svelte:head>

<section class={['viewer', sky && `sky sky-${badge.r}`]} {@attach sky && night}>
  <Header here={mine && 'all'} />
  <div class="viewer-inner">
    <p class="kicker">{t('kicker')}</p>
    <div class={{ reveal: first }} {@attach party}>
      {#key current}
        <Card {badge} {issuer} issuerUrl={config.keys.find((key) => key.owner === issuer)?.url} size="big" />
      {/key}
    </div>
    {#if mine}
      <Labels tier={badge.r} tags={mine.tags} kind={kindOf(mine, ui.collection.names)} onkind={(kind) => relabel({ kind })} ontags={(tags) => relabel({ tags })} />
    {/if}
    {#if mine && !canEdit(mine)}
      <p class="note">{t('signedLocked')} <button class="link" type="button" onclick={() => keyFile.click()}>{t('signer.import')}</button></p>
    {/if}
    {#if asSent}
      <p class="note">{t('asSent')}</p>
    {:else if mine && mine.link !== link}
      <p class="note">{t('editedSince')} <button class="link" type="button" onclick={() => { asSent = true; }}>{t('showAsSent')}</button></p>
    {/if}
    <div class="actions">
      <!-- sharing is what a card is for; the rest is one tap away -->
      {#if mine}
        <button class="btn quiet" type="button" onclick={copyLink}>{t('copyLink')}</button>
      {:else if asSent}
        <button class="btn quiet" type="button" onclick={() => { asSent = false; }}>{t('showMine')}</button>
      {:else}
        <button class="btn quiet" type="button" onclick={keep}>{t('addToMine')}</button>
      {/if}
      <More {actions} />
    </div>
  </div>
  <input type="file" class="key" hidden bind:this={keyFile} onchange={bringKey}>
  <Footer />
</section>

<style>
  .note { margin: 1rem 0 0; text-align: center; color: var(--muted); font-size: 0.9rem; }
</style>
