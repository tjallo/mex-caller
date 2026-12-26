<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Player } from '../lib/game/engine';
  import { FACES, score, type Face } from '../lib/scoring/score';
  import type { Command, TableView } from '@mex-caller/protocol';
  import GamePanel from './GamePanel.svelte';
  import Players from './Players.svelte';

  /** The score, the game and the dice buttons. The same on the main phone and on a remote. */
  interface Props {
    view: TableView;
    /** The names of last time, for a new game. */
    names: readonly string[];
    muted: boolean;
    onmute: (muted: boolean) => void;
    oncommand: (command: Command) => void;
    /** Leaves out what the acceptance test doesn't need. */
    onlyCalls?: boolean;
    /** More buttons at the top. */
    top?: Snippet;
    camera?: Snippet;
  }
  const { view, names, muted, onmute, oncommand, onlyCalls = false, top, camera }: Props = $props();

  const PIPS = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
  const LABELS = { mex: 'Mex', double: 'Double', normal: '', stuck: 'Stuck', point: 'Point' };

  const board = $derived(view.board);
  const result = $derived(board.faces && score(...board.faces));

  interface Picking {
    first: Face | null;
    /** The dice replace the last throw. */
    correcting: boolean;
    rev: number;
  }
  /** Picking dice by hand. It ends when something else changes the table, like a new throw. */
  let picking = $state.raw<Picking | null>(null);
  const picked = $derived(picking?.rev === view.rev ? picking : null);

  let isSettingUp = $state(false);
  const isBlocked = $derived(view.editor !== null);

  function pick(face: Face) {
    if (!picked?.first) {
      picking = { first: face, correcting: picked?.correcting ?? false, rev: view.rev };
      return;
    }
    const { first, correcting } = picked;
    picking = null;
    oncommand({ type: 'dice', faces: [first, face], correcting });
  }
  const startPicking = (correcting: boolean) => {
    picking = { first: null, correcting, rev: view.rev };
  };

  const playersOf = (): Player[] => names.map((name, index) => ({ id: `last-${index}`, name }));
  function startGame(players: Player[]) {
    isSettingUp = false;
    oncommand({ type: 'startGame', players });
  }
</script>

<div class={['play', (view.game || isSettingUp) && 'game']}>
  <div class="top">
    {@render top?.()}
    {#if !view.game && !isSettingUp && !onlyCalls}
      <button onclick={() => (isSettingUp = true)}>Play a game</button>
    {/if}
    <button class="mute" aria-pressed={muted} onclick={() => onmute(!muted)}>
      {muted ? '🔇 Muted' : '🔊 Sound on'}
    </button>
  </div>

  <div class="display" role="status">
    {#if picked}
      <span class="score">{picked.first ? PIPS[picked.first - 1] : ''} ?</span>
      <span class="label">{picked.first ? 'Tap the second die' : 'Tap the first die'}</span>
    {:else if board.notice === 'tooManyDice'}
      <span class="label">I see more than two dice</span>
    {:else if board.notice === 'unsure'}
      <button class="score" disabled={isBlocked} onclick={() => startPicking(false)}>?</button>
      <span class="label">I can't read this. Tap the dice below</span>
    {:else if result}
      <button
        class={['score', result.kind === 'mex' && 'mex']}
        aria-label="{result.kind === 'mex' ? 'MEX' : result.key}, tap to correct"
        disabled={isBlocked}
        onclick={() => startPicking(true)}
      >
        {result.kind === 'mex' ? 'MEX!' : result.key}
      </button>
      <span class="label">{LABELS[result.kind]}</span>
      <small>Wrong? Tap the score</small>
    {:else}
      <span class="label">Throw the dice, or tap them below</span>
    {/if}
  </div>

  {#if view.game}
    <div class="panel">
      {#if view.editor === 'you'}
        <Players
          title="Change the players"
          hint="In the order in which you sit. The loser of the last round still starts."
          players={view.game.players}
          action="Save"
          onready={(players) => oncommand({ type: 'savePlayers', players })}
          oncancel={() => oncommand({ type: 'cancelEdit' })}
        />
      {:else if view.editor === 'other'}
        <p>
          Someone is changing the players on another phone. Until that is done, throws don't count.
        </p>
        <button class="other" onclick={() => oncommand({ type: 'cancelEdit' })}>
          Stop that and go on
        </button>
      {:else}
        <GamePanel
          game={view.game}
          canUndo={view.canUndo}
          onaction={(action) => oncommand({ type: 'action', action })}
          onundo={() => oncommand({ type: 'undo' })}
          onplayers={() => oncommand({ type: 'edit' })}
          onend={() => oncommand({ type: 'endGame' })}
        />
      {/if}
    </div>
  {:else if isSettingUp}
    <div class="panel">
      <Players
        title="Who is playing?"
        players={playersOf()}
        action="Let's play"
        onready={startGame}
        oncancel={() => (isSettingUp = false)}
      />
    </div>
  {/if}

  <div class="camera">{@render camera?.()}</div>

  <div class="pad">
    {#each FACES as face (face)}
      <button aria-label="Die {face}" disabled={isBlocked} onclick={() => pick(face)}>
        {PIPS[face - 1]}
      </button>
    {/each}
  </div>
</div>

<style>
  .play {
    --camera-height: 32dvh;
    display: grid;
    flex: 1;
    grid-template:
      'mute' auto
      'display' 1fr
      'camera' auto
      'pad' auto / minmax(0, 1fr);
    gap: 0.75rem;
    width: 100%;
  }

  .game {
    --camera-height: 22dvh;
    grid-template:
      'mute' auto
      'display' 1fr
      'panel' auto
      'camera' auto
      'pad' auto / minmax(0, 1fr);
  }

  .panel {
    display: grid;
    grid-area: panel;
    gap: 0.75rem;
  }

  .panel p {
    margin: 0;
  }

  .game .display {
    min-height: 7rem;
  }

  .game .score {
    font-size: min(36vw, 20dvh);
  }

  .game .mex {
    font-size: min(28vw, 20dvh);
  }

  .top {
    display: flex;
    flex-wrap: wrap;
    grid-area: mute;
    gap: 0.5rem;
    justify-content: end;
  }

  .top :global(button) {
    min-height: 2.75rem;
    padding: 0 1rem;
  }

  .other {
    min-height: 3rem;
    padding: 0 1rem;
  }

  button:disabled {
    opacity: 0.4;
  }

  .mute[aria-pressed='true'] {
    background: #f4c542;
  }

  .camera {
    display: grid;
    grid-area: camera;
    gap: 0.5rem;
  }

  .display {
    display: flex;
    grid-area: display;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 9rem;
  }

  .score {
    font-size: min(46vw, 36dvh, 15rem);
    font-weight: 800;
    line-height: 1.1;
  }

  .mex {
    font-size: min(32vw, 36dvh, 10rem);
  }

  button.score {
    padding: 0 1rem;
    background: none;
    color: inherit;
  }

  .label {
    min-height: 2rem;
    font-size: 1.5rem;
  }

  .pad {
    display: grid;
    grid-area: pad;
    grid-template-columns: repeat(6, 1fr);
    gap: 0.5rem;
    width: 100%;
  }

  .pad button {
    aspect-ratio: 1;
    font-size: min(12vw, 4rem);
    line-height: 1;
  }

  @media (orientation: landscape) and (max-height: 40rem) {
    .play {
      --camera-height: 60dvh;
      grid-template:
        'mute camera' auto
        'display camera' 1fr
        'pad camera' auto / minmax(0, 1fr) minmax(0, 1fr);
    }

    .game {
      grid-template:
        'mute panel' auto
        'display panel' 1fr
        'camera panel' auto
        'pad panel' auto / minmax(0, 1fr) minmax(0, 1fr);
    }

    .top {
      justify-content: start;
    }

    .display {
      min-height: 0;
    }

    .score {
      font-size: min(23vw, 45dvh);
    }

    .mex {
      font-size: min(16vw, 45dvh);
    }

    .pad button {
      font-size: min(6vw, 4rem);
    }
  }
</style>
