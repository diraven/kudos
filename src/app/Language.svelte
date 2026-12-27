<script>
  import { getLang, LANGS, t } from '../i18n.js';
  import { speak } from './ui.svelte.js';
</script>

<select class="field lang" aria-label={t('language')} value={getLang()} onchange={(e) => speak(e.currentTarget.value)}>
  {#each Object.entries(LANGS) as [code, name]}<option value={code}>{name}</option>{/each}
</select>
