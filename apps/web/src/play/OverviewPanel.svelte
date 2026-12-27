<script lang="ts">
  import { sips } from '../lib/game/news';
  import { factsOf, roundsOf, rowsOf, type Overview } from '../lib/game/overview';
  import { shareOverview } from './overviewPicture';

  interface Props {
    overview: Overview;
    /** Starts again with the same players. Only when the game has ended. */
    onrematch?: (players: Overview['players']) => void;
    /** Lets the next game count from zero. Only when the game has ended. */
    onnewevening?: () => void;
    onclose: () => void;
  }
  const { overview, onrematch, onnewevening, onclose }: Props = $props();

  const rows = $derived(rowsOf(overview));
  const facts = $derived(factsOf(overview));

  let isAsking = $state(false);

  let failed = $state(false);
  async function share() {
    failed = false;
    try {
      await shareOverview(overview);
    } catch {
      failed = true;
    }
  }
</script>

<div class="overview">
  <h2>{onrematch ? 'Who drank what?' : 'Who drank what so far?'}</h2>
  <p>{roundsOf(overview)}</p>
  {#if overview.evening}
    <div class="head"><span>This game</span><span>Evening</span></div>
  {/if}
  <ol>
    {#each rows as row, index (row.id)}
      <li class={{ most: index === 0 && !!row.sips }}>
        <span>{row.name}</span>
        {#if overview.evening}
          <b class="number">{row.sips ?? '–'}</b><b class="number">{row.evening}</b>
        {:else}
          <b>{sips(row.sips ?? 0)}</b>
        {/if}
      </li>
    {/each}
  </ol>
  {#if facts.length}
    <dl>
      {#each facts as { label, value } (label)}
        <div>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      {/each}
    </dl>
  {/if}
  {#if failed}<p role="alert">The picture could not be made.</p>{/if}
  {#if onrematch}<button class="big" onclick={() => onrematch(overview.players)}>
      Rematch
    </button>{/if}
  <button onclick={share}>Share as a picture</button>
  {#if overview.evening && onnewevening}
    {#if isAsking}
      <div class="row">
        <button class="danger" onclick={onnewevening}>Yes, count from zero</button>
        <button onclick={() => (isAsking = false)}>No</button>
      </div>
    {:else}
      <button onclick={() => (isAsking = true)}>Start a new evening</button>
    {/if}
  {/if}
  <button class="link" onclick={onclose}>Close</button>
</div>

<style>
  .overview {
    display: flex;
    flex-direction: column;
    gap: 0.625rem;
    width: min(100%, 35rem);
    height: 100dvh;
    min-height: 32rem;
    margin: 0 auto;
    padding: 1rem;
  }

  h2 {
    font-size: 2.5rem;
  }

  p,
  dt {
    color: var(--dim);
  }

  ol {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }

  li {
    display: flex;
    gap: 0.75rem;
    padding: 0.5rem 0.625rem;
    border-bottom: 1px solid var(--line);
    font: 700 1.625rem/1.2 var(--display);
  }

  li span {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .head {
    display: flex;
    justify-content: end;
    padding: 0 0.625rem;
    color: var(--dim);
    font-size: 0.875rem;
    font-weight: 600;
  }

  .head span,
  .number {
    flex: none;
    width: 5rem;
    text-align: right;
  }

  .most {
    border-radius: 0.375rem;
    background: var(--red);
  }

  dl {
    display: grid;
    gap: 0.375rem;
    margin: 0;
  }

  dl div {
    display: flex;
    gap: 0.75rem;
    justify-content: space-between;
  }

  dt {
    flex: none;
  }

  dd {
    margin: 0;
    font-weight: 600;
    text-align: right;
    overflow-wrap: anywhere;
  }
</style>
