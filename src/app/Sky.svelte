<!-- A whole page, under a night sky or not. -->
<script>
  import { starSky } from '../render.js';

  let { on, children } = $props();
  const stars = (node) => {
    const all = starSky();
    node.prepend(all);
    return () => all.remove();
  };
</script>

<div class={on ? 'page viewer sky' : 'page'} {@attach on && stars}>{@render children()}</div>

<style>
  .viewer { max-width: none; align-items: stretch; }
</style>
