<script lang="ts">
  import DieFace from '../ui/DieFace.svelte';

  /** The rules on two phone screens. The full rules are in docs/reference/rules.md. */
  const SCORES = [
    { dice: [[2, 1]], worth: 'Mex, beats everything' },
    {
      dice: [
        [6, 6],
        [1, 1],
      ],
      worth: 'Doubles: 600 down to 100',
    },
    {
      dice: [
        [6, 5],
        [4, 1],
      ],
      worth: 'Highest die first: 65 down to 41',
    },
    { dice: [[3, 2]], worth: '32, the lowest score' },
  ] as const;
</script>

<div class="rules">
  <p>Don't have the lowest score at the end of the round. The lowest score drinks.</p>

  <h3>Scores, best first</h3>
  <ul class="scores">
    {#each SCORES as { dice, worth } (worth)}
      <li>
        <span class="dice">
          {#each dice as pair, index (index)}
            {#if index > 0}<i>to</i>{/if}
            {#each pair as face, each (each)}<DieFace {face} />{/each}
          {/each}
        </span>
        <b>{worth}</b>
      </li>
    {/each}
  </ul>

  <h3>Your turn</h3>
  <ul>
    <li>You get up to 3 throws. Stop when you like: your <b>last</b> throw counts.</li>
    <li>
      Does the first player of the round throw mex on throw 1 or 2? Then everyone else gets that
      many throws.
    </li>
    <li>
      You may leave a 1 or a 2 on the table and throw only the other die, but not the same die twice
      in a row.
    </li>
  </ul>

  <h3>Special throws</h3>
  <dl>
    <div>
      <dt><DieFace face={3} /><DieFace face={1} /> Point</dt>
      <dd>Point at someone with your elbow. They drink 1 sip, and you throw both dice again.</dd>
    </div>
    <div>
      <dt><DieFace face={3} /><DieFace face={2} /> Stuck</dt>
      <dd>
        Grab both dice quickly and throw again. If someone shouts “Stuck!” first, your turn ends
        with 32.
      </dd>
    </div>
    <div>
      <dt><DieFace face={1} /><DieFace face={1} /> Knight</dt>
      <dd>
        You are the Knight until someone else throws 1-1. When anyone throws a double, the Knight
        drinks the number on one die: 5 sips for 5-5. A Knight who is replaced drinks 1 sip.
      </dd>
    </div>
  </dl>

  <h3>End of the round</h3>
  <ul>
    <li>The lowest score drinks 1 sip. Every mex in the round doubles that: 2, 4, 8.</li>
    <li>With a tie for the lowest score, each of them drinks.</li>
    <li>The loser starts the next round.</li>
  </ul>
</div>

<style>
  .rules {
    font-size: 1.0625rem;
    line-height: 1.35;
  }

  p {
    margin: 0;
  }

  h3 {
    margin: 1.25rem 0 0.375rem;
    color: var(--yellow);
    font: 700 1.625rem/1.1 var(--display);
  }

  ul {
    display: grid;
    gap: 0.375rem;
    margin: 0;
    padding-left: 1.125rem;
    list-style: disc;
  }

  .scores {
    padding: 0;
    list-style: none;
  }

  .scores li,
  .dice,
  dt {
    display: flex;
    align-items: center;
    gap: 0.375rem;
  }

  .scores li {
    gap: 0.75rem;
  }

  .dice {
    flex: none;
    min-width: 8.5rem;
    font-size: 1.5rem;
  }

  i {
    color: var(--dim);
    font-size: 1rem;
    font-style: normal;
  }

  dl {
    display: grid;
    gap: 0.75rem;
    margin: 0;
  }

  dt {
    font: 700 1.375rem/1.2 var(--display);
  }

  dd {
    margin: 0.125rem 0 0;
  }
</style>
