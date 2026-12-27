<script>
  import { change, NAME_LENGTH } from '../collection.js';
  import { getLang, LANGS, t } from '../i18n.js';
  import { speak, toast, ui } from './ui.svelte.js';

  // until something is typed, what is stored, which a sync may still change
  let typed = $state(null);
  const text = $derived(typed ?? ui.collection.names.join(', '));
  const save = (e) => {
    e.preventDefault();
    const names = [...new Set(text.split(',').map((name) => name.trim().slice(0, NAME_LENGTH)).filter(Boolean))];
    const stored = change((data) => { data.names = names; });
    if (stored) typed = null;
    toast(t(stored ? 'saved' : 'saveFailed'));
  };
</script>

<h2>{t('names')}</h2>
<p>{t('namesHint')}</p>
<form onsubmit={save}>
  <input type="text" id="names" bind:value={() => text, (value) => { typed = value; }} maxlength={NAME_LENGTH * 10} placeholder={t('namesExample')} aria-label={t('names')}>
  <button class="btn" type="submit">{t('save')}</button>
</form>

<h2>{t('language')}</h2>
<select class="field lang" aria-label={t('language')} value={getLang()} onchange={(e) => speak(e.currentTarget.value)}>
  {#each Object.entries(LANGS) as [code, name]}<option value={code}>{name}</option>{/each}
</select>

<style>
  form { display: flex; gap: 0.5rem; }
</style>
