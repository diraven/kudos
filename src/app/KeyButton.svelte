<!-- Brings the owner's key into this browser, from its file. look: the button's class. -->
<script>
  import { t } from '../i18n.js';
  import { importSigner } from '../signing.js';
  import { toast, ui } from './ui.svelte.js';

  let { look } = $props();
  let file;
  const bring = async ({ currentTarget: input }) => {
    try {
      ui.signer = await importSigner(await input.files[0].text());
      toast(t('signer.imported'));
    } catch {
      toast(t('signer.wrong'));
    }
    input.value = ''; // so that the same file can be tried again
  };
</script>

<button class={look} type="button" onclick={() => file.click()}>{t('signer.import')}</button>
<input type="file" class="key" hidden bind:this={file} onchange={bring}>
