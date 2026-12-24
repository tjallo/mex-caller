<script lang="ts">
  import type { Player } from '../lib/game/engine';
  import { loadNames } from '../lib/game/storage';

  interface Props {
    onready: (players: Player[]) => void;
    oncancel: () => void;
  }
  const { onready, oncancel }: Props = $props();

  let nextId = 0;
  const make = (name: string): Player => ({ id: String((nextId += 1)), name });
  let players = $state(loadNames().map(make));
  let name = $state('');

  function add(event: SubmitEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    players.push(make(name.trim()));
    name = '';
  }
  function move(index: number, by: -1 | 1) {
    const [player] = players.splice(index, 1);
    if (player) players.splice(index + by, 0, player);
  }
</script>

<h1>Who is playing?</h1>
<p>In the order in which you sit. The first one starts.</p>

<ol>
  {#each players as player, index (player.id)}
    <li>
      <span>{player.name}</span>
      <button
        aria-label="Move {player.name} up"
        disabled={index === 0}
        onclick={() => move(index, -1)}
      >
        ↑
      </button>
      <button
        aria-label="Move {player.name} down"
        disabled={index === players.length - 1}
        onclick={() => move(index, 1)}
      >
        ↓
      </button>
      <button aria-label="Remove {player.name}" onclick={() => players.splice(index, 1)}>✕</button>
    </li>
  {/each}
</ol>

<form onsubmit={add}>
  <input bind:value={name} aria-label="Name" placeholder="Name" maxlength="20" autocomplete="off" />
  <button disabled={!name.trim()}>Add</button>
</form>

<button class="go" disabled={players.length < 2} onclick={() => onready($state.snapshot(players))}>
  {players.length < 2 ? 'Add at least two players' : "Let's play"}
</button>
<button onclick={oncancel}>Back</button>

<style>
  h1,
  p {
    margin: 0;
  }

  ol {
    display: grid;
    gap: 0.5rem;
    width: 100%;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li,
  form {
    display: flex;
    gap: 0.5rem;
    align-items: center;
    width: 100%;
  }

  li span {
    flex: 1;
    overflow: hidden;
    font-size: 1.25rem;
    text-align: left;
    text-overflow: ellipsis;
  }

  button {
    min-width: 3rem;
    min-height: 3rem;
    padding: 0 1rem;
  }

  button:disabled {
    opacity: 0.4;
  }

  input {
    flex: 1;
    min-width: 0;
    min-height: 3rem;
    box-sizing: border-box;
    padding: 0 1rem;
    border: 0;
    border-radius: 1rem;
    font: inherit;
  }

  .go {
    width: 100%;
    min-height: 4rem;
    font-size: 1.5rem;
  }
</style>
