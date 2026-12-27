<script lang="ts">
  import type { Ending, Player } from '../lib/game/engine';
  import Icon from '../ui/Icon.svelte';
  import { ENDINGS } from './endings';
  import { MAX_NAME, MAX_PLAYERS } from '@mex-caller/protocol';

  interface Props {
    title: string;
    hint?: string;
    /** The list to start with. */
    players: readonly Player[];
    /** What the button says when there are enough players. */
    action: string;
    /** Before a game: also asks when it ends. */
    isNewGame?: boolean;
    onready: (players: Player[], ending?: Ending) => void;
    oncancel: () => void;
  }
  const {
    title,
    hint = 'In the order in which you sit. The first one starts.',
    players: initial,
    action,
    isNewGame = false,
    onready,
    oncancel,
  }: Props = $props();

  // Later changes from outside would undo what the user is typing.
  // svelte-ignore state_referenced_locally
  let players = $state(initial.map((player) => ({ ...player })));
  let name = $state('');
  let chosen = $state(0);

  /** Never the id of somebody who left, so nobody inherits a score. */
  const newId = () => Math.random().toString(36).slice(2, 12);

  function add(event: SubmitEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    players.push({ id: newId(), name: name.trim() });
    name = '';
  }
  function move(index: number, by: -1 | 1) {
    const [player] = players.splice(index, 1);
    if (player) players.splice(index + by, 0, player);
  }
</script>

<div class="players">
  <h2>{title}</h2>
  <p>{hint}</p>

  <ol>
    {#each players as player, index (player.id)}
      <li>
        <span>{player.name}</span>
        <button
          class="icon"
          aria-label="Move {player.name} up"
          disabled={index === 0}
          onclick={() => move(index, -1)}
        >
          <Icon name="up" />
        </button>
        <button
          class="icon"
          aria-label="Move {player.name} down"
          disabled={index === players.length - 1}
          onclick={() => move(index, 1)}
        >
          <Icon name="down" />
        </button>
        <button
          class="icon"
          aria-label="Remove {player.name}"
          onclick={() => players.splice(index, 1)}
        >
          <Icon name="cross" />
        </button>
      </li>
    {/each}
  </ol>

  <form onsubmit={add}>
    <input
      bind:value={name}
      aria-label="Name"
      placeholder="Name"
      maxlength={MAX_NAME}
      autocomplete="off"
    />
    <button disabled={!name.trim() || players.length >= MAX_PLAYERS}>Add</button>
  </form>

  {#if isNewGame}
    <label>
      The game ends
      <select bind:value={chosen}>
        {#each ENDINGS as { label }, index (label)}<option value={index}>{label}</option>{/each}
      </select>
    </label>
  {/if}

  <button
    class="big"
    disabled={players.length < 2}
    onclick={() => onready($state.snapshot(players), ENDINGS[chosen]?.ending)}
  >
    {players.length < 2 ? 'Add at least two players' : action}
  </button>
  <button class="link" onclick={oncancel}>Back</button>
</div>

<style>
  label {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    font-weight: 600;
    white-space: nowrap;
  }

  select {
    flex: 1;
    min-width: 0;
  }

  .players {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    width: min(100%, 35rem);
    height: 100dvh;
    min-height: 28rem;
    margin: 0 auto;
    padding: 1rem;
  }

  h2 {
    font-size: 2.75rem;
  }

  p {
    color: var(--dim);
  }

  ol {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }

  li {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.375rem 0;
    border-bottom: 1px solid var(--line);
  }

  li span {
    flex: 1;
    overflow: hidden;
    font: 700 1.625rem/1.2 var(--display);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  li button {
    color: var(--dim);
  }

  form {
    display: flex;
    gap: 0.5rem;
  }

  input {
    flex: 1;
    min-width: 0;
    min-height: 3rem;
    padding: 0 0.875rem;
    border: 0;
    border-radius: 0.375rem;
    background: var(--ink);
    color: var(--dark);
    font: inherit;
  }
</style>
