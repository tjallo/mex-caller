<script lang="ts">
  import { currentPlayer, isFinished, type GameState } from '../lib/game/engine';
  import { endingReached, hint, news, throwCount, throwsText } from '../lib/game/news';

  /** Who drinks, whose turn it is and what to do now. */
  interface Props {
    game: GameState;
    /** The name is already the biggest thing on the screen. */
    isNamed: boolean;
  }
  const { game, isNamed }: Props = $props();

  const player = $derived(currentPlayer(game));
  const isOver = $derived(game.phase === 'roundOver');
  // Who lost is on the big display.
  const drinks = $derived(
    news(
      game,
      game.events.filter((event) => event.type === 'drink' && event.reason !== 'round'),
    ),
  );
  const other = $derived(
    news(
      game,
      // The last score is in the table of the round.
      game.events.filter(
        (event) => event.type !== 'drink' && !(isOver && event.type === 'turnOver'),
      ),
    ),
  );
  const isLast = $derived(isFinished(game));
  const advice = $derived.by(() => {
    if (isLast) return endingReached(game);
    return isOver ? 'Throw, or tap Next round' : hint(game);
  });
</script>

{#if drinks.length}
  <div class="drinks" role="status">
    {#each drinks as line, index (index)}<p>{line}</p>{/each}
  </div>
{/if}

<section aria-label="Turn">
  <h2 class="spoken">
    {isOver ? `Round ${game.round} is over` : `${player.name}, ${throwCount(game)}`}
  </h2>
  <div class="who" aria-hidden="true">
    <span>
      {#if isLast}The game is over
      {:else if isOver}{player.name} starts round {game.round + 1}
      {:else}{isNamed ? 'Your turn' : player.name}{/if}
    </span>
    {#if !isOver}<em>{throwsText(game)}</em>{/if}
  </div>
  <div class="tip">
    <p>
      {[...other.map((line) => `${line}.`), advice].join(' ')}
    </p>
    {#if !isOver}
      <span class="marks" aria-hidden="true">
        {#each { length: game.limit }, index (index)}
          <i class={{ used: index < game.turn.throws }}></i>
        {/each}
      </span>
    {/if}
  </div>
</section>

<style>
  .drinks {
    grid-area: drinks;
    padding: 0.5rem 1rem;
    background: var(--red);
    color: #fff;
    font: 700 clamp(1.5rem, 4dvh, 3.25rem) / 1.05 var(--display);
    text-align: center;
  }

  section {
    position: relative;
    display: grid;
    grid-area: turn;
    grid-template-columns: minmax(0, 1fr);
    align-content: center;
    padding: 0.625rem 1rem;
    background: var(--yellow);
    color: var(--dark);
  }

  .who {
    display: flex;
    gap: 0.75rem;
    font: 700 clamp(1.625rem, 4.4dvh, 3.25rem) / 1.05 var(--display);
  }

  .who span {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  em {
    flex: none;
    font-style: normal;
  }

  .tip {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    font-size: clamp(1rem, 2.2dvh, 1.75rem);
    font-weight: 600;
    line-height: 1.25;
  }

  .marks {
    display: flex;
    gap: 0.375rem;
  }

  i {
    width: 0.95em;
    height: 0.95em;
    border: 3px solid var(--dark);
    border-radius: 50%;
  }

  .used {
    background: var(--dark);
  }

  @media (min-width: 760px) and (min-height: 480px) {
    .drinks {
      padding: 1.125rem 1.5rem;
      font-size: clamp(2rem, 6dvh, 5rem);
    }

    section {
      gap: 0.375rem;
      padding: 1rem 1.5rem;
    }

    .who {
      font-size: clamp(2.125rem, 7dvh, 5rem);
    }

    .tip {
      font-size: clamp(1.25rem, 3.4dvh, 2.25rem);
    }
  }
</style>
