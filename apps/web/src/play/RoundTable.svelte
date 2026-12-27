<script lang="ts">
  import type { GameState } from '../lib/game/engine';
  import { summaryOf } from '../lib/game/scoreboard';
  import { fit } from '../ui/fit';

  /** Between two rounds: who lost, and what everybody scored and drank. */
  const { game }: { game: GameState } = $props();

  const summary = $derived(summaryOf(game));
  const hasTotals = $derived(summary.rows.some((row) => row.total !== null));
</script>

<div class="round">
  <div class="loser">
    <b {@attach fit(summary.names)}>{summary.names}</b>
    <span>{summary.verdict}</span>
  </div>
  <div class="row head">
    <span>Player</span>
    <span>Score</span>
    {#if hasTotals}<span>Sips</span><span>Total</span>{/if}
  </div>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex (scrolls with the keyboard) -->
  <ol aria-label="Scores of this round" tabindex="0">
    {#each summary.rows as { id, name, score, hasLost, drank, total } (id)}
      <li class={['row', { lost: hasLost }]}>
        <span>{name}</span>
        <span class={{ mex: score?.kind === 'mex' }}>
          {score?.kind === 'mex' ? 'MEX' : (score?.key ?? '')}
        </span>
        {#if hasTotals}
          <span class={{ none: !drank }}>{drank ? `+${drank}` : '0'}</span>
          <span>{total}</span>
        {/if}
      </li>
    {/each}
  </ol>
</div>

<style>
  .round {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }

  .loser {
    display: grid;
    flex: none;
    justify-items: center;
    gap: 0.25rem;
    padding: 0.5rem 1rem 0.625rem;
    background: var(--red);
    color: #fff;
    font: 700 clamp(1.25rem, 7cqh, 3rem) / 1.05 var(--display);
  }

  b {
    font: 800 min(22cqh, var(--fit, 20cqw)) / 0.95 var(--display);
    white-space: nowrap;
  }

  .row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 3.25rem 2.75rem 3rem;
    align-items: center;
    padding: 0 1rem;
  }

  .row span:not(:first-child) {
    text-align: right;
  }

  .row span:first-child {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .head {
    flex: none;
    padding-block: 0.375rem 0.125rem;
    color: var(--dim);
    font-size: 0.875rem;
    font-weight: 600;
  }

  ol {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    scrollbar-width: thin;
  }

  li {
    height: 2.25rem;
    border-bottom: 1px solid var(--line);
    font: 700 1.4375rem/1.2 var(--display);
    font-variant-numeric: tabular-nums;
  }

  .lost {
    color: #ff6b66;
  }

  .mex {
    color: #35d07f;
  }

  .none {
    color: var(--dim);
  }

  @media (min-width: 760px) and (min-height: 480px) {
    .row {
      grid-template-columns: minmax(0, 1fr) 7rem 6rem 6rem;
      padding-inline: 1.5rem;
    }

    .head {
      font-size: 1.25rem;
    }

    li {
      height: clamp(2.75rem, 7dvh, 4.5rem);
      font-size: clamp(1.875rem, 4.8dvh, 3.125rem);
    }
  }
</style>
