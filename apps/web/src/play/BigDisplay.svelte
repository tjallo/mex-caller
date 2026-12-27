<script lang="ts">
  import type { TableView } from '@mex-caller/protocol';
  import { currentPlayer, losers } from '../lib/game/engine';
  import { nameOf, sips } from '../lib/game/news';
  import { score } from '../lib/scoring/score';
  import DieFace from '../ui/DieFace.svelte';
  import { fit } from '../ui/fit';

  /** The biggest thing on the screen: a score, whose turn it is, or who lost. */
  interface Props {
    view: TableView;
    /** Shows whose turn it is instead of the last score. */
    isNamed: boolean;
    /** The phone that reads the dice has no time for big effects. */
    isCalm: boolean;
    disabled: boolean;
    /** Tapped, to correct the score or to fill in dice that could not be read. */
    ontap: (correcting: boolean) => void;
  }
  const { view, isNamed, isCalm, disabled, ontap }: Props = $props();

  const LABELS = { mex: '', double: 'Double', normal: '', stuck: 'Stuck', point: 'Point' };

  const game = $derived(view.game);
  const result = $derived(view.board.faces && score(...view.board.faces));
  const text = $derived(result?.kind === 'mex' ? 'MEX!' : (result?.key ?? ''));
  const isNewTurn = $derived(!!game && !game.turn.dice);

  const lost = $derived(game ? losers(game) : []);
  const loserNames = $derived.by(() => {
    const names = lost.map((id) => nameOf(game as NonNullable<typeof game>, id));
    return names.length > 3 ? `${names.length} players` : names.join(' and ');
  });
</script>

{#snippet large(words: string)}<b {@attach fit(words)}>{words}</b>{/snippet}

<div class="display" role="status">
  {#key view.rev}
    {#if view.board.notice === 'tooManyDice'}
      <div class="big-text">{@render large('I see more than two dice')}</div>
    {:else if view.board.notice === 'unsure'}
      <button class="content" {disabled} onclick={() => ontap(false)}>
        {@render large('?')}
        <span class="label">I can't read this. Tap to enter the dice</span>
      </button>
    {:else if game?.phase === 'roundOver'}
      <div class="content lost">
        {@render large(loserNames)}
        <span class="label">
          {lost.length > 1 ? 'lose and drink' : 'loses and drinks'}
          {sips(2 ** game.mexes)}
        </span>
      </div>
    {:else if game && isNamed}
      <div class="content turn">{@render large(currentPlayer(game).name)}</div>
    {:else if result}
      <button
        class={['content', result.kind, { calm: isCalm }]}
        aria-label="{result.kind === 'mex' ? 'MEX' : result.key}, tap to correct"
        {disabled}
        onclick={() => ontap(true)}
      >
        {@render large(text)}
        <span class="label">
          {#each view.board.faces ?? [] as face, index (index)}<DieFace {face} />{/each}
          {#if game && isNewTurn}
            <span class="owner">{nameOf(game, game.results.at(-1)?.playerId ?? null)}'s score</span>
          {:else}
            {LABELS[result.kind]}
          {/if}
        </span>
      </button>
    {:else}
      <div class="big-text">{@render large('Throw the dice')}</div>
    {/if}
  {/key}
</div>

<style>
  .display {
    display: grid;
    grid-area: display;
    min-height: 0;
    overflow: hidden;
    container-type: size;
  }

  .content,
  .big-text {
    display: grid;
    align-content: center;
    justify-items: center;
    gap: 3cqh;
    width: 100%;
    min-height: 0;
    padding: 0;
    border-radius: 0;
    background: none;
  }

  button:disabled {
    opacity: 1;
  }

  b {
    font: 800 min(70cqh, var(--fit, 20cqw)) / 0.82 var(--display);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    animation: snap 0.18s ease-out;
  }

  .big-text b {
    font-size: min(24cqh, var(--fit, 12cqw));
  }

  .label {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    max-width: 96cqw;
    font: 700 clamp(1.25rem, 11cqh, 3.75rem) / 1.05 var(--display);
  }

  .owner {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .turn {
    color: var(--yellow);
  }

  .stuck b {
    color: #ff5a55;
  }

  .mex {
    background: var(--green);
    color: #fff;
  }

  .mex:not(.calm) b {
    animation: mex 0.55s cubic-bezier(0.2, 1.6, 0.4, 1);
  }

  .lost {
    background: var(--red);
    color: #fff;
  }

  @keyframes snap {
    from {
      opacity: 0;
      scale: 1.25;
    }
  }

  @keyframes mex {
    from {
      opacity: 0;
      rotate: -8deg;
      scale: 2.6;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    b,
    .mex:not(.calm) b {
      animation: none;
    }
  }
</style>
