<script lang="ts">
  import { sips } from '../lib/game/news';
  import { factsOf, ranking, roundsOf, type Overview } from '../lib/game/overview';
  import { shareOverview } from './overviewPicture';

  interface Props {
    overview: Overview;
    /** Starts again with the same players. Only when the game has ended. */
    onrematch?: (players: Overview['players']) => void;
    onclose: () => void;
  }
  const { overview, onrematch, onclose }: Props = $props();

  const rows = $derived(ranking(overview));
  const facts = $derived(factsOf(overview));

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
  <ol>
    {#each rows as row, index (row.id)}
      <li class={{ most: index === 0 && row.sips > 0 }}>
        <span>{row.name}</span><b>{sips(row.sips)}</b>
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
