<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import Camera from '../lib/camera/Camera.svelte';
  import type { YoloDetector } from '../lib/detector/yolo';
  import { keepAwake } from '../lib/keepAwake';
  import { grabFrame } from '../lib/live/frame';
  import { watch, type Reading } from '../lib/live/watch';
  import type { CallKey } from '../lib/scoring/score';
  import type { Command, TableView } from '@mex-caller/protocol';
  import type { ThrowDetector, ThrowEvent } from '../lib/throws/throwDetector';
  import Boxes from './Boxes.svelte';
  import Debug from './Debug.svelte';
  import Table from './Table.svelte';

  interface Props {
    context: AudioContext;
    detector: YoloDetector;
    throws: ThrowDetector;
    /** How far the dice reader has loaded, 0 to 1. */
    progress: number;
    /** Loads the dice reader, or waits until it has. */
    load: () => Promise<void>;
    debug: boolean;
    view: TableView;
    names: readonly string[];
    muted: boolean;
    onmute: (muted: boolean) => void;
    oncommand: (command: Command) => void;
    /** Gets what the camera read. Returns the call that was shouted. */
    onread: (event: ThrowEvent | null, diceInView: number) => CallKey | null;
    /** Called for every throw that the camera read. */
    oncall: (called: string, delayMs: number) => void;
    /** The picture of the camera, and null when it stops. */
    onstream: (stream: MediaStream | null) => void;
    onlyCalls: boolean;
    top?: Snippet;
  }
  const props: Props = $props();
  const { context, detector, throws, progress, load, debug, oncall, onread } = $derived(props);

  let reader = $state<'loading' | 'ready' | 'failed'>('loading');
  let reading = $state.raw<Reading | null>(null);
  let video = $state.raw<HTMLVideoElement | null>(null);
  /** When the last frames were taken. */
  let times = $state.raw<number[]>([]);
  /** From the dice lying still until the shout, for every call. */
  let delays = $state.raw<number[]>([]);
  // svelte-ignore state_referenced_locally
  let throwState = $state(props.throws.state);

  function onReading(next: Reading) {
    const event = throws.observe(next);
    const call = onread(event, next.dice.length);
    if (call !== null && event?.type === 'settled') {
      const soundMs = 1000 * (context.outputLatency || context.baseLatency || 0);
      const delayMs = performance.now() - event.stillSinceMs + soundMs;
      delays = [...delays, delayMs];
      oncall(call, delayMs);
    }
    reading = next;
    times = [...times, next.timeMs].slice(-11);
    throwState = throws.state;
  }

  let staysOn = $state(true);
  $effect(() => {
    if (video) return keepAwake((works) => (staysOn = works));
  });

  function onVideo(next: HTMLVideoElement | null) {
    video = next;
    props.onstream((next?.srcObject as MediaStream | undefined) ?? null);
  }

  const stop = new AbortController();

  async function read() {
    reader = 'loading';
    try {
      await load();
      if (stop.signal.aborted) return;
      reader = 'ready';
      await watch({ grab: () => grabFrame(video), detector, onReading, signal: stop.signal });
    } catch {
      if (!stop.signal.aborted) reader = 'failed';
    }
  }

  onMount(() => {
    void read();
    return () => stop.abort();
  });
</script>

<Table
  view={props.view}
  names={props.names}
  muted={props.muted}
  onmute={props.onmute}
  oncommand={props.oncommand}
  onlyCalls={props.onlyCalls}
  top={props.top}
>
  {#snippet camera()}
    {#if reader === 'loading'}
      <p class="reader">
        Loading the dice reader…
        <progress value={progress} aria-label="Dice reader"></progress>
      </p>
    {:else if reader === 'failed'}
      <p class="reader" role="alert">
        The dice reader stopped. Check your connection.
        <button onclick={read}>Load it again</button>
      </p>
    {/if}

    <Camera onvideo={onVideo}>
      {#snippet overlay()}
        {#if debug && reading}<Boxes dice={reading.dice} />{/if}
      {/snippet}
    </Camera>
    {#if !staysOn}
      <small>
        This phone may turn its screen off. Set a longer screen timeout in the phone's settings.
      </small>
    {/if}
  {/snippet}
</Table>

{#if debug}
  <Debug
    {reading}
    {video}
    state={throwState}
    {times}
    {delays}
    device={reading ? detector.description : '-'}
  />
{/if}

<style>
  .reader {
    margin: 0;
  }

  .reader button {
    padding: 0.75rem 1rem;
  }
</style>
