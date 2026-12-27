<!-- A finished card, drawn by the code that other pages draw it with (render.js). It never changes once drawn: a changed card has another link. -->
<script>
  import { untrack } from 'svelte';
  import { badgeView } from '../render.js';

  let { badge, ...options } = $props();
  const draw = (node) => untrack(() => node.replaceChildren(badgeView(badge, options)));
</script>

<div class="card" {@attach draw}></div>

<style>
  .card { display: grid; min-width: 0; }
</style>
