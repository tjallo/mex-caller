<script lang="ts">
  import { FACES, type Face } from '../lib/scoring/score';
  import DieFace from '../ui/DieFace.svelte';

  interface Props {
    first: Face | null;
    disabled?: boolean;
    onpick: (face: Face) => void;
  }
  const { first, disabled = false, onpick }: Props = $props();
</script>

<div>
  {#each FACES as face (face)}
    <button
      class={['die', { first: first === face }]}
      aria-label="Die {face}"
      {disabled}
      onclick={() => onpick(face)}
    >
      <DieFace {face} />
    </button>
  {/each}
</div>

<style>
  div {
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    gap: 0.5rem;
    container-type: inline-size;
  }

  button {
    display: grid;
    place-items: center;
    min-height: 2.75rem;
    padding: 0;
    background: none;
    font-size: min(15cqw, 5rem);
  }

  .first {
    outline: 4px solid var(--yellow);
  }
</style>
