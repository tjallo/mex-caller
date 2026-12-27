<script lang="ts">
  import { currentPlayer, losers, type GameState } from '../lib/game/engine';
  import { playOrder } from '../lib/game/scoreboard';
  import Icon from '../ui/Icon.svelte';

  const { game }: { game: GameState } = $props();

  const lost = $derived(losers(game));
  const now = $derived(game.phase === 'roundOver' ? null : currentPlayer(game).id);
  /** The row to look at. Below it comes the next player. */
  const shown = $derived(now ?? lost[0]);
  const rows = $derived(
    playOrder(game).map((player) => ({
      player,
      score: game.results.find((each) => each.playerId === player.id)?.score,
    })),
  );

  let list = $state<HTMLElement>();
  $effect(() => {
    const row = list?.querySelector<HTMLElement>(`[data-player="${CSS.escape(shown ?? '')}"]`);
    if (list) list.scrollTop = row?.offsetTop ?? 0;
  });
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex (scrolls with the keyboard) -->
<ol bind:this={list} aria-label="Players" tabindex="0">
  {#each rows as { player, score } (player.id)}
    <li
      data-player={player.id}
      class={{ now: player.id === now, lost: lost.includes(player.id), mex: score?.kind === 'mex' }}
    >
      <span>{player.name}</span>
      {#if player.id === game.knightId}
        <span class="knight" role="img" aria-label="Knight" title="Knight">
          <Icon name="knight" />
        </span>
      {/if}
      <strong>{score?.kind === 'mex' ? 'MEX' : (score?.key ?? '')}</strong>
    </li>
  {/each}
</ol>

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

  .lost {
    color: #ff6b66;
  }

  .mex strong {
    color: #35d07f;
  }

  @media (min-width: 760px) and (min-height: 480px) {
    li {
      height: clamp(2.75rem, 7dvh, 4.5rem);
      font-size: clamp(1.875rem, 4.8dvh, 3.125rem);
    }
  }
</style>
