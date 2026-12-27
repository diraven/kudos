<!-- A whole page, under a night sky or not. -->
<script module>
  import { starSky } from '../render.js';

  // {@attach}ed to what gets the stars. options: as for starSky()
  export const stars = (options) => (node) => {
    const all = starSky(options);
    node.prepend(all);
    return () => all.remove();
  };
</script>

<script>
  let { on, children } = $props();
  const sky = stars();
</script>

<div class={on ? 'page viewer sky' : 'page'} {@attach on && sky}>{@render children()}</div>

<style>
  .viewer { max-width: none; align-items: stretch; }
</style>
