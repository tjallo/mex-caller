<script lang="ts">
  import { currentPlayer, type GameState } from '../lib/game/engine';
  import { lowestSoFar, playOrder, summaryOf } from '../lib/game/scoreboard';
  import Icon from '../ui/Icon.svelte';

  const { game }: { game: GameState } = $props();

  const isOver = $derived(game.phase === 'roundOver');
  const lowest = $derived(lowestSoFar(game));
  /** The row to look at. Below it comes the next player. */
  const now = $derived(currentPlayer(game).id);
  const rows = $derived(
    playOrder(game).map((player) => ({
      player,
      score: game.results.find((each) => each.playerId === player.id)?.score,
    })),
  );

  let list = $state<HTMLElement>();
  $effect(() => {
    const row = list?.querySelector<HTMLElement>(`[data-player="${CSS.escape(now)}"]`);
    if (list) list.scrollTop = row?.offsetTop ?? 0;
  });
</script>

{#if isOver}
  <!-- The scores are in the big table. -->
  <div class="why">
    {#each summaryOf(game).reasons as reason (reason)}<p>{reason}</p>{/each}
  </div>
{:else}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex (scrolls with the keyboard) -->
  <ol bind:this={list} aria-label="Players" tabindex="0">
    {#each rows as { player, score } (player.id)}
      <li data-player={player.id} class={{ now: player.id === now, mex: score?.kind === 'mex' }}>
        <span>{player.name}</span>
        {#if player.id === game.knightId}
          <span class="knight" role="img" aria-label="Knight" title="Knight">
            <Icon name="knight" />
          </span>
        {/if}
        {#if lowest.includes(player.id)}<small>lowest</small>{/if}
        <strong>{score?.kind === 'mex' ? 'MEX' : (score?.key ?? '')}</strong>
      </li>
    {/each}
  </ol>
{/if}

<style>
  ol {
    position: relative;
    flex: 1;
    min-width: 0;
    min-height: 0;
    overflow-y: auto;
    scrollbar-width: thin;
  }

  li {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    height: 2.25rem;
    padding: 0 0.625rem;
    border-bottom: 1px solid var(--line);
    font: 700 1.4375rem/1 var(--display);
  }

  span {
    overflow: hidden;
    line-height: 1.2;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .knight {
    display: grid;
    flex: none;
    font-size: 0.6em;
  }

  strong {
    margin-left: auto;
    font-weight: 800;
  }

  .now {
    background: var(--panel);
    color: var(--yellow);
  }

  small {
    flex: none;
    margin-left: auto;
    color: #ff6b66;
    font:
      600 0.8125rem/1 Barlow,
      sans-serif;
  }

  small + strong {
    margin-left: 0;
  }

  .why {
    display: grid;
    flex: 1;
    align-content: center;
    gap: 0.5rem;
    min-width: 0;
    min-height: 0;
    overflow-y: auto;
    font-size: 1.0625rem;
    font-weight: 600;
    line-height: 1.25;
  }

  .mex strong {
    color: #35d07f;
  }

  @media (min-width: 760px) and (min-height: 480px) {
    .why {
      align-content: start;
      padding-top: 0.5rem;
      font-size: clamp(1.25rem, 3.4dvh, 2.25rem);
    }

    small {
      font-size: 1.125rem;
    }

    li {
      height: clamp(2.75rem, 7dvh, 4.5rem);
      font-size: clamp(1.875rem, 4.8dvh, 3.125rem);
    }
  }
</style>
