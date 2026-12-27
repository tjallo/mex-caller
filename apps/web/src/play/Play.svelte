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
    /** Connects a remote: as a small button, or with words. */
    remote: Snippet<[isSmall: boolean]>;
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

  let running = $state<Camera>();
  let problem = $state<string | null>(null);

  // The user aims first. The first throw ends that, and so does anything that a remote does.
  // svelte-ignore state_referenced_locally
  let aimingAt = $state<number | null>(props.onlyCalls ? null : props.view.rev);
  const isAiming = $derived(aimingAt === props.view.rev && problem === null);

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

{#snippet heading()}
  <h2>Aim the camera</h2>
  <p>
    Point straight down, until the whole place where you throw is inside the square.
    {#if !staysOn}
      This phone may turn its screen off: set a longer screen timeout in its settings.
    {/if}
  </p>
{/snippet}
{#snippet buttons()}
  <div class="row">
    {@render props.remote(false)}
    <button class="big" onclick={() => (aimingAt = null)}>Ready</button>
  </div>
{/snippet}

<Table
  view={props.view}
  names={props.names}
  muted={props.muted}
  onmute={props.onmute}
  oncommand={props.oncommand}
  onlyCalls={props.onlyCalls}
  isMain
  needsPad={problem !== null}
  hasPicture={problem === null}
  aiming={isAiming ? { heading, buttons } : null}
>
  {#snippet top()}{@render props.remote(true)}{/snippet}
  {#snippet notes()}
    {#if problem}
      <p class="note" role="alert">
        {problem}
        <button onclick={() => running?.start()}>Try again</button>
      </p>
    {/if}
    {#if reader === 'loading'}
      <p class="note">
        Loading the dice reader…
        <progress value={progress} aria-label="Dice reader"></progress>
      </p>
    {:else if reader === 'failed'}
      <p class="note" role="alert">
        The dice reader stopped. Check your connection.
        <button onclick={read}>Load it again</button>
      </p>
    {/if}
  {/snippet}
  {#snippet camera()}
    <Camera
      bind:this={running}
      onvideo={onVideo}
      onproblem={(message) => (problem = message)}
      controls={isAiming}
    >
      {#snippet overlay()}
        {#if debug && reading}<Boxes dice={reading.dice} />{/if}
      {/snippet}
    </Camera>
    {#if !isAiming}
      <button class="again" aria-label="Aim the camera" onclick={() => (aimingAt = props.view.rev)}
      ></button>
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
  .again {
    position: absolute;
    inset: 0;
    width: 100%;
    background: none;
  }

  .again:focus-visible {
    outline-offset: -3px;
  }

  progress {
    flex: 1;
    min-width: 0;
    accent-color: var(--dark);
  }
</style>
