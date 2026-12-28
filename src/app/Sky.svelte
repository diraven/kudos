<!-- A whole page, under a night sky or not. -->
<script module>
  import { starSky } from '../render.js';

  // {@attach}ed to what gets the stars
  export const stars = (node) => {
    const all = starSky();
    node.prepend(all);
    return () => all.remove();
  };
</script>

<script>
  let { on, children } = $props();
</script>

<div class={on ? 'page viewer sky' : 'page'} {@attach on && stars}>{@render children()}</div>

<style>
  .viewer { max-width: none; align-items: stretch; }
</style>
