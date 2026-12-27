<script lang="ts">
  import type { Face } from '../lib/scoring/score';

  /** A die as big as the text around it. */
  const { face }: { face: Face } = $props();

  /** Places in a grid of three by three. */
  const PIPS: Record<Face, readonly number[]> = {
    1: [4],
    2: [2, 6],
    3: [2, 4, 6],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };
</script>

<svg viewBox="0 0 40 40" aria-hidden="true">
  <rect width="40" height="40" rx="8" />
  {#each PIPS[face] as place (place)}
    <circle cx={10 + 10 * (place % 3)} cy={10 + 10 * Math.floor(place / 3)} r="3.9" />
  {/each}
</svg>

<style>
  svg {
    display: block;
    flex: none;
    width: 1em;
    height: 1em;
  }

  rect {
    fill: var(--ink);
  }

  circle {
    fill: var(--dark);
  }
</style>
