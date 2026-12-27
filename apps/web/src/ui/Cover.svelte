<script lang="ts">
  import type { Snippet } from 'svelte';
  import Dartboard from './Dartboard.svelte';

  /** The first screen: a dartboard, with the choices below it. */
  const { children }: { children: Snippet } = $props();
</script>

<main>
  <div class="board"><Dartboard /></div>
  <div class="shade"></div>
  <div class="content">{@render children()}</div>
</main>

<style>
  main {
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    min-height: 100dvh;
    overflow: hidden;
  }

  .board,
  .shade {
    position: absolute;
    inset: 0;
  }

  .board {
    top: -34vmin;
    left: 50%;
    width: max(125vw, 80dvh);
    translate: -50% 0;
  }

  .shade {
    background: linear-gradient(
      transparent 12dvh,
      rgb(11 12 11 / 88%) max(40dvh, 100dvh - 21rem),
      var(--bg) max(70dvh, 100dvh - 17rem)
    );
  }

  .content {
    position: relative;
    display: grid;
    gap: 0.75rem;
    width: min(100%, 29rem);
    margin: 0 auto;
    padding: 5.5rem 1.25rem 0.875rem;
  }

  .content :global(h1) {
    font-size: 4.5rem;
    line-height: 0.85;
  }

  .content :global(p) {
    font-size: 1.125rem;
  }
</style>
