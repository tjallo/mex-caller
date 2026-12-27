<script lang="ts">
  import { saveFrame } from '../lib/live/frame';
  import type { Reading } from '../lib/live/watch';
  import type { ThrowState } from '../lib/throws/throwDetector';

  interface Props {
    reading: Reading | null;
    video: HTMLVideoElement | null;
    state: ThrowState;
    /** When the last frames were taken. */
    times: number[];
    delays: number[];
    device: string;
  }
  const { reading, video, state: throwState, times, delays, device }: Props = $props();

  let saved = $state('');

  const perSecond = $derived.by(() => {
    const [first, last] = [times[0], times.at(-1)];
    if (first === undefined || last === undefined || last === first) return 0;
    return ((times.length - 1) * 1000) / (last - first);
  });

  async function save() {
    const read = reading?.dice.map((die) => die.face).join('') || 'none';
    const time = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const name = `mex-${time}-read-${read}.jpg`;
    saved = (await saveFrame(video, name)) ? `Saved ${name}` : 'There is no picture to save';
  }
</script>

<section aria-label="Debug">
  <dl>
    <dt>Reads with</dt>
    <dd>{device}</dd>
    <dt>Readings per second</dt>
    <dd>{perSecond.toFixed(1)}</dd>
    <dt>Time per reading</dt>
    <dd>{reading ? `${Math.round(reading.tookMs)} ms` : '-'}</dd>
    <dt>State</dt>
    <dd>{throwState}</dd>
    <dt>Delay of the last calls</dt>
    <dd>{delays.length ? `${delays.slice(-5).map(Math.round).join(', ')} ms` : '-'}</dd>
  </dl>
  <button onclick={save}>Save this picture on my phone</button>
  {#if saved}<small>{saved}</small>{/if}
</section>

<style>
  section {
    width: min(100%, 35rem);
    margin: 0 auto;
    padding: 0.5rem 1rem 1rem;
    font-size: 0.9rem;
  }

  dl {
    display: grid;
    grid-template-columns: auto auto;
    gap: 0.1rem 1rem;
    text-align: left;
  }

  dd {
    margin: 0;
    font-variant-numeric: tabular-nums;
  }
</style>
