<script>
  let { text, label } = $props();

  // loaded when first needed; offline it may not load, and what is around it still helps
  async function draw(content) {
    const { default: qrcode } = await import('../qrcode.js');
    const code = qrcode(0, 'M');
    code.addData(content);
    code.make();
    const size = code.getModuleCount();
    let dots = '';
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (code.isDark(y, x)) dots += `M${x + 4} ${y + 4}h1v1h-1z`;
    return { dots, size: size + 8 };
  }
</script>

{#await draw(text) then { dots, size }}
  <svg viewBox="0 0 {size} {size}" role="img" aria-label={label} shape-rendering="crispEdges"><path d={dots} /></svg>
{:catch}{/await}

<style>
  svg { display: block; width: min(210px, 60vw); margin: 0 auto 0.9rem; border-radius: 10px; background: #fff; }
</style>
