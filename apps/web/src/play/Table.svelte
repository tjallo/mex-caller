<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Command, TableView } from '@mex-caller/protocol';
  import {
    canBeStuck,
    canChangePlayers,
    canStop,
    currentPlayer,
    isFinished,
  } from '../lib/game/engine';
  import type { Ending, GameState, Player } from '../lib/game/engine';
  import { roundTitle, sips } from '../lib/game/news';
  import { overviewOf } from '../lib/game/overview';
  import { keepsScore } from '../lib/game/scoreboard';
  import type { Face } from '../lib/scoring/score';
  import RuleList from '../rules/RuleList.svelte';
  import Icon from '../ui/Icon.svelte';
  import Sheet from '../ui/Sheet.svelte';
  import BigDisplay from './BigDisplay.svelte';
  import DicePad from './DicePad.svelte';
  import OverviewPanel from './OverviewPanel.svelte';
  import Players from './Players.svelte';
  import Standings from './Standings.svelte';
  import TurnStrip from './TurnStrip.svelte';

  /** The scoreboard with all buttons. The same on the main phone and on a remote. */
  interface Props {
    view: TableView;
    /** The names of last time, for a new game. */
    names: readonly string[];
    muted: boolean;
    onmute: (muted: boolean) => void;
    oncommand: (command: Command) => void;
    /** Leaves out what the acceptance test doesn't need. */
    onlyCalls?: boolean;
    /** This phone reads the dice too, so the screen moves less. */
    isMain?: boolean;
    /** Shows the dice buttons all the time, because no camera reads the dice. */
    needsPad?: boolean;
    /** The connection is gone, so nothing can be tapped. */
    isAway?: boolean;
    /** How a remote is connected. */
    status?: string;
    /** What the user has to know, above everything else. */
    notes?: Snippet;
    /** More buttons at the top. */
    top?: Snippet;
    /** Stays in the page while `aiming` changes, so the camera keeps running. */
    camera: Snippet;
    hasPicture: boolean;
    /** Shows only the camera, large, between these two parts. */
    aiming?: { heading: Snippet; buttons: Snippet } | null;
  }
  const {
    view,
    names,
    muted,
    onmute,
    oncommand,
    onlyCalls = false,
    isMain = false,
    needsPad = false,
    isAway = false,
    status = '',
    notes,
    top,
    camera,
    hasPicture,
    aiming = null,
  }: Props = $props();

  const game = $derived(view.game);
  const isOver = $derived(!!game && isFinished(game));
  const isBlocked = $derived(view.editor !== null);

  let isScoreKept = $state(true);
  let before: GameState | null = null;
  $effect.pre(() => {
    if (view.game === before) return;
    isScoreKept = !view.game || keepsScore(before, view.game, isScoreKept);
    before = view.game;
  });
  const isNamed = $derived(
    !!game && !game.turn.dice && !(isScoreKept && game.results.length > 0 && view.board.faces),
  );

  interface Picking {
    first: Face | null;
    /** The dice replace the last throw. */
    correcting: boolean;
    /** Picked in the panel, and not with the buttons that are always there. */
    inPanel: boolean;
    rev: number;
  }
  /** Picking dice by hand. It ends when something else changes the table, like a new throw. */
  let picking = $state.raw<Picking | null>(null);
  const picked = $derived(picking?.rev === view.rev ? picking : null);

  const startPicking = (correcting: boolean) => {
    picking = { first: null, correcting, inPanel: true, rev: view.rev };
  };
  function pick(face: Face, inPanel: boolean) {
    const { first = null, correcting = false } = picked ?? {};
    if (first === null) {
      picking = { first: face, correcting, inPanel, rev: view.rev };
      return;
    }
    picking = null;
    oncommand({ type: 'dice', faces: [first, face], correcting });
  }

  let isSettingUp = $state(false);
  const playersOf = (): Player[] => names.map((name, index) => ({ id: `last-${index}`, name }));
  function startGame(players: Player[], ending?: Ending) {
    isSettingUp = false;
    oncommand({ type: 'startGame', players, ending });
  }

  let menu = $state<'open' | 'ending' | null>(null);
  const soFar = $derived(game && overviewOf(game, view.evening));
  let isLookingBack = $state(false);
  let isReadingRules = $state(false);
  // Another phone can end the game. The panels must not come back in the next one.
  $effect(() => {
    if (game) return;
    menu = null;
    isLookingBack = false;
    isReadingRules = false;
  });
  /** Closes the menu, and does what was chosen. */
  function choose(command: Command) {
    menu = null;
    oncommand(command);
  }
</script>

<div class={['screen', { short: onlyCalls }]}>
  {@render notes?.()}
  <div
    class={['play', { aiming, caller: !game, alone: !game && !hasPicture }]}
    role={game ? 'region' : undefined}
    aria-label={game ? 'Game' : undefined}
    inert={isAway}
  >
    {#if aiming}
      {@render aiming.heading()}
    {:else}
      <header>
        <div class="title">
          {#if game}
            {roundTitle(game)}
            {#if game.phase !== 'roundOver'}<small>{sips(2 ** game.mexes)} at stake</small>{/if}
          {:else}
            Calling scores
          {/if}
          {#if status}<small aria-live="polite">{status}</small>{/if}
        </div>
        {@render top?.()}
        <button
          class={['icon', { on: muted }]}
          aria-label="Mute"
          aria-pressed={muted}
          onclick={() => onmute(!muted)}
        >
          <Icon name={muted ? 'muted' : 'sound'} />
        </button>
        {#if game}
          <button class="icon" aria-label="Menu" onclick={() => (menu = 'open')}>
            <Icon name="menu" />
          </button>
        {/if}
      </header>

      <BigDisplay {view} {isNamed} isCalm={isMain} disabled={isBlocked} ontap={startPicking} />
      {#if game}<TurnStrip {game} {isNamed} />{/if}
    {/if}

    <div class={['middle', { padded: needsPad }]} hidden={!game && !hasPicture}>
      <div class="picture" hidden={!hasPicture}>{@render camera()}</div>
      {#if game && !aiming}<Standings {game} />{/if}
    </div>

    {#if aiming}
      {@render aiming.buttons()}
    {:else}
      <div class="actions">
        {#if view.editor === 'other'}
          <p>
            Someone is changing the players on another phone. Until that is done, throws don't
            count.
          </p>
          <button class="big" onclick={() => oncommand({ type: 'cancelEdit' })}>
            Stop that and go on
          </button>
        {:else if game?.phase === 'pointing'}
          <div class="targets">
            {#each game.players.filter((each) => each.id !== currentPlayer(game).id) as target (target.id)}
              <button
                class="big"
                onclick={() =>
                  oncommand({ type: 'action', action: { type: 'point', targetId: target.id } })}
              >
                {target.name}
              </button>
            {/each}
          </div>
        {:else if isOver}
          <button class="big" onclick={() => oncommand({ type: 'endGame' })}>
            See the final score
          </button>
        {:else if game?.phase === 'roundOver'}
          <button
            class="big"
            onclick={() => oncommand({ type: 'action', action: { type: 'nextRound' } })}
          >
            Next round
          </button>
        {:else if game}
          <div class="row">
            {#if canBeStuck(game)}
              <button
                class="big danger"
                onclick={() => oncommand({ type: 'action', action: { type: 'stuck' } })}
              >
                Stuck!
              </button>
            {/if}
            <button
              class="big"
              disabled={!canStop(game)}
              onclick={() => oncommand({ type: 'action', action: { type: 'done' } })}
            >
              I'm done
            </button>
          </div>
        {/if}

        {#if needsPad && !isOver}
          <p class="spoken" aria-live="polite">
            {picked?.first ? 'Now the second die' : 'Tap two dice'}
          </p>
          <DicePad
            first={picked?.inPanel ? null : (picked?.first ?? null)}
            disabled={isBlocked}
            onpick={(face) => pick(face, false)}
          />
        {/if}

        <div class="row small">
          {#if game}
            <button
              disabled={!view.canUndo || isBlocked}
              onclick={() => oncommand({ type: 'undo' })}
            >
              <Icon name="undo" />Undo
            </button>
          {/if}
          {#if isOver}
            <button disabled={isBlocked} onclick={() => startPicking(true)}>
              Correct the last throw
            </button>
          {:else if !needsPad}
            <button disabled={isBlocked} onclick={() => startPicking(false)}>Enter dice</button>
          {/if}
          {#if game?.phase === 'roundOver' && soFar && !isOver}
            <button onclick={() => (isLookingBack = true)}>Who drank what?</button>
          {/if}
          {#if !game && !onlyCalls}
            <button onclick={() => (isSettingUp = true)}>Play a game</button>
          {/if}
        </div>
      </div>
    {/if}
  </div>
</div>

<!-- A panel would hide that the connection is gone. -->
{#if picked?.inPanel && !isAway}
  <Sheet label="Enter dice" onclose={() => (picking = null)}>
    <h2 aria-live="polite">{picked.first ? 'Now the second die' : 'Tap the first die'}</h2>
    {#if game && view.board.faces && !isOver}
      <div class="choices">
        {#each [false, true] as correcting (correcting)}
          <button
            aria-pressed={picked.correcting === correcting}
            onclick={() => (picking = { ...picked, correcting })}
          >
            {correcting ? 'Correct the last throw' : 'New throw'}
          </button>
        {/each}
      </div>
    {/if}
    <DicePad first={picked.first} onpick={(face) => pick(face, true)} />
    <button class="link" onclick={() => (picking = null)}>Cancel</button>
  </Sheet>
{/if}

{#if game && menu && !isAway}
  <Sheet label="Menu" onclose={() => (menu = null)}>
    <h2>Menu</h2>
    <button
      disabled={!canChangePlayers(game) || isBlocked}
      onclick={() => choose({ type: 'edit' })}
    >
      Change players
    </button>
    {#if !canChangePlayers(game)}
      <p>You can change the players when the round is over.</p>
    {/if}
    <button
      disabled={!soFar}
      onclick={() => {
        menu = null;
        isLookingBack = true;
      }}
    >
      Who drank what?
    </button>
    <button
      onclick={() => {
        menu = null;
        isReadingRules = true;
      }}
    >
      Rules
    </button>
    {#if menu === 'ending'}
      <div class="row">
        <button class="danger" onclick={() => choose({ type: 'endGame' })}>
          Yes, end the game
        </button>
        <button onclick={() => (menu = null)}>No</button>
      </div>
    {:else}
      <button disabled={isBlocked} onclick={() => (menu = 'ending')}>End the game</button>
    {/if}
    <button class="link" onclick={() => (menu = null)}>Close</button>
  </Sheet>
{/if}

{#if game && view.editor === 'you' && !isAway}
  <Sheet label="Change the players" full onclose={() => oncommand({ type: 'cancelEdit' })}>
    <Players
      title="Change the players"
      hint="In the order in which you sit. The loser of the last round still starts."
      players={game.players}
      action="Save"
      onready={(players) => oncommand({ type: 'savePlayers', players })}
      oncancel={() => oncommand({ type: 'cancelEdit' })}
    />
  </Sheet>
{:else if soFar && isLookingBack && !isAway}
  <Sheet label="Overview" full onclose={() => (isLookingBack = false)}>
    <OverviewPanel overview={soFar} onclose={() => (isLookingBack = false)} />
  </Sheet>
{:else if game && isReadingRules && !isAway}
  <Sheet label="Rules" onclose={() => (isReadingRules = false)}>
    <!-- Without this, the browser scrolls down to the first button. -->
    <h2 tabindex="-1" {@attach (title) => title.setAttribute('autofocus', '')}>Rules</h2>
    <RuleList />
    <button class="big" onclick={() => (isReadingRules = false)}>Back to the game</button>
  </Sheet>
{:else if view.overview && !isAway}
  <Sheet label="Overview" full onclose={() => oncommand({ type: 'closeOverview' })}>
    <OverviewPanel
      overview={view.overview}
      onrematch={(players) => startGame([...players], view.overview?.ending)}
      onnewevening={() => oncommand({ type: 'newEvening' })}
      onclose={() => oncommand({ type: 'closeOverview' })}
    />
  </Sheet>
{:else if !game && isSettingUp}
  <Sheet label="Who is playing?" full onclose={() => (isSettingUp = false)}>
    <Players
      title="Who is playing?"
      players={playersOf()}
      action="Let's play"
      isNewGame
      onready={startGame}
      oncancel={() => (isSettingUp = false)}
    />
  </Sheet>
{/if}

<style>
  .screen {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100dvh;
    /* A phone on its side is too low for everything, so there the page scrolls. */
    min-height: 32rem;
  }

  /* Leaves room for the panel of the acceptance test. */
  .short {
    height: 64dvh;
    min-height: 24rem;
  }

  .play {
    display: grid;
    flex: 1;
    grid-template:
      'header' auto
      'display' minmax(0, 1fr)
      'drinks' auto
      'turn' auto
      'middle' auto
      'actions' auto / minmax(0, 1fr);
    min-height: 0;
  }

  .play[inert] {
    opacity: 0.4;
  }

  .play.aiming {
    display: flex;
    flex-direction: column;
    gap: 0.625rem;
    width: min(100%, 35rem);
    margin: 0 auto;
    padding: 0.75rem 1rem 1rem;
  }

  header {
    display: flex;
    grid-area: header;
    align-items: center;
    min-height: 3rem;
    padding: 0 0.25rem 0 1rem;
  }

  .title {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    color: var(--dim);
    font-weight: 600;
    line-height: 1.2;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  small {
    display: block;
    overflow: hidden;
    font-size: 0.8125rem;
    font-weight: 500;
    text-overflow: ellipsis;
  }

  .on {
    color: var(--yellow);
  }

  .middle {
    display: flex;
    grid-area: middle;
    gap: 0.75rem;
    height: clamp(6.75rem, 22dvh, 13rem);
    padding: 0.625rem 1rem 0;
  }

  .picture {
    position: relative;
    flex: none;
    height: 100%;
    aspect-ratio: 1;
    overflow: hidden;
    border-radius: 0.375rem;
  }

  .caller .middle {
    height: 38dvh;
    justify-content: center;
  }

  .short .caller .middle {
    height: 26dvh;
  }

  .caller .picture,
  .aiming .picture {
    flex: 1;
    max-width: 35rem;
    aspect-ratio: auto;
  }

  .aiming .middle {
    flex: 1;
    height: auto;
    min-height: 0;
    padding: 0;
  }

  [hidden] {
    display: none !important;
  }

  .actions {
    display: grid;
    grid-area: actions;
    gap: 0.5rem;
    align-content: end;
    padding: 0.625rem 1rem 0.875rem;
  }

  .small button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
  }

  .targets {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(6rem, 1fr));
    gap: 0.5rem;
    max-height: 24dvh;
    overflow-y: auto;
  }

  .targets button {
    overflow: hidden;
    padding: 0 0.5rem;
    font-size: 1.5rem;
    line-height: 1.2;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  @media (max-height: 42rem) and (max-width: 47.49rem) {
    .middle.padded {
      height: 5.25rem;
    }
  }

  /* A scoreboard on a laptop or tablet. */
  @media (min-width: 760px) and (min-height: 480px) {
    .play:not(.aiming) {
      grid-template:
        'header header' auto
        'display middle' minmax(0, 1fr)
        'drinks middle' auto
        'turn actions' auto / minmax(0, 1.75fr) minmax(18rem, 1fr);
    }

    .play.alone:not(.aiming) {
      grid-template:
        'header' auto
        'display' minmax(0, 1fr)
        'actions' auto / minmax(0, 1fr);
    }

    .alone .actions {
      justify-self: center;
      width: min(100%, 35rem);
    }

    header {
      min-height: 3.5rem;
      padding: 0 0.75rem 0 1.5rem;
      font-size: 1.25rem;
    }

    .play:not(.aiming) .middle {
      flex-direction: column;
      justify-content: start;
      height: auto;
      min-height: 0;
      padding: 0 1.25rem 0.75rem;
    }

    .play:not(.aiming) .picture {
      flex: none;
      width: 100%;
      height: 32dvh;
      aspect-ratio: auto;
    }

    .actions {
      padding: 0.75rem 1.25rem 1.25rem;
    }
  }
</style>
