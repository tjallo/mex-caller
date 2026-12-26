<script lang="ts">
  import type { TapAction } from '@mex-caller/protocol';
  import { canBeStuck, canStop, currentPlayer, losers, type GameState } from '../lib/game/engine';
  import { hint, news, throwCount } from '../lib/game/news';

  interface Props {
    game: GameState;
    canUndo: boolean;
    onaction: (action: TapAction) => void;
    onundo: () => void;
    /** Changes the players. Only between rounds. */
    onplayers: () => void;
    onend: () => void;
  }
  const { game, canUndo, onaction, onundo, onplayers, onend }: Props = $props();

  const player = $derived(currentPlayer(game));
  const lost = $derived(losers(game));
  let ending = $state(false);

  const scoreOf = (id: string) => {
    const result = game.results.find((each) => each.playerId === id);
    if (!result) return '';
    return result.score.kind === 'mex' ? 'MEX' : result.score.key;
  };
</script>

<section aria-label="Game">
  <h2>
    {#if game.phase === 'roundOver'}
      Round {game.round} is over
    {:else}
      {player.name}, {throwCount(game)}
    {/if}
  </h2>

  {#if game.events.length}
    <ul class="news" role="status" aria-label="News">
      {#each news(game) as line, index (index)}<li>{line}</li>{/each}
    </ul>
  {/if}
  <p class="hint">{hint(game)}</p>

  <div class="actions">
    {#if game.phase === 'pointing'}
      {#each game.players.filter((each) => each.id !== player.id) as target (target.id)}
        <button onclick={() => onaction({ type: 'point', targetId: target.id })}>
          {target.name}
        </button>
      {/each}
    {:else if game.phase === 'roundOver'}
      <button class="main" onclick={() => onaction({ type: 'nextRound' })}>Next round</button>
      <button onclick={onplayers}>Change players</button>
    {:else}
      {#if canBeStuck(game)}
        <button class="main" onclick={() => onaction({ type: 'stuck' })}>Stuck!</button>
      {/if}
      <button disabled={!canStop(game)} onclick={() => onaction({ type: 'done' })}>I'm done</button>
    {/if}
    <button class="undo" disabled={!canUndo} onclick={onundo}>Undo</button>
  </div>

  <ol class="players">
    {#each game.players as each (each.id)}
      <li class={{ now: each.id === player.id, lost: lost.includes(each.id) }}>
        {each.name}{#if each.id === game.knightId}<span title="Knight" aria-label="Knight">
            &nbsp;⚔️
          </span>{/if}
        <strong>{scoreOf(each.id)}</strong>
      </li>
    {/each}
  </ol>

  <footer>
    <small>
      Round {game.round}{#if game.mexes}, mexes: {game.mexes}{/if}
    </small>
    {#if ending}
      <button onclick={onend}>Yes, end the game</button>
      <button onclick={() => (ending = false)}>No</button>
    {:else}
      <button onclick={() => (ending = true)}>End the game</button>
    {/if}
  </footer>
</section>

<style>
  section {
    display: grid;
    gap: 0.5rem;
  }

  h2,
  p,
  ul {
    margin: 0;
  }

  h2 {
    font-size: 1.6rem;
    overflow-wrap: anywhere;
  }

  .news {
    padding: 0;
    color: #f4c542;
    font-size: 1.2rem;
    font-weight: 600;
    list-style: none;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .actions button {
    flex: 1;
    min-height: 3.5rem;
    padding: 0 0.75rem;
    font-size: 1.25rem;
  }

  .actions .main {
    background: #f4c542;
  }

  .actions .undo {
    background: #232c38;
    color: inherit;
  }

  button:disabled {
    opacity: 0.4;
  }

  .players {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    justify-content: center;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .players li {
    padding: 0.25rem 0.6rem;
    border: 2px solid transparent;
    border-radius: 0.6rem;
    background: #232c38;
  }

  .players .now {
    border-color: #f4f1ea;
  }

  .players .lost {
    border-color: #f4c542;
  }

  footer {
    display: flex;
    gap: 0.5rem;
    align-items: center;
    justify-content: space-between;
  }

  footer button {
    min-height: 2.5rem;
    padding: 0 0.75rem;
    background: #232c38;
    color: inherit;
    font-size: 0.9rem;
  }
</style>
