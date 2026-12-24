<script lang="ts">
  import { onMount } from 'svelte';
  import type { CallPlayer } from '../lib/audio/player';
  import Camera from '../lib/camera/Camera.svelte';
  import type { YoloDetector } from '../lib/detector/yolo';
  import { keepAwake } from '../lib/keepAwake';
  import { afterReading, EMPTY_BOARD } from '../lib/live/board';
  import { grabFrame } from '../lib/live/frame';
  import { watch, type Reading } from '../lib/live/watch';
  import { FACES, score, type Face } from '../lib/scoring/score';
  import { ThrowDetector } from '../lib/throws/throwDetector';
  import Boxes from './Boxes.svelte';
  import Debug from './Debug.svelte';

  interface Props {
    context: AudioContext;
    player: CallPlayer;
    detector: YoloDetector;
    /** How far the dice reader has loaded, 0 to 1. */
    progress: number;
    /** Loads the dice reader, or waits until it has. */
    load: () => Promise<void>;
    debug: boolean;
    /** Called for every throw that the camera read. */
    oncall?: (called: string, delayMs: number) => void;
  }
  const { context, player, detector, progress, load, debug, oncall }: Props = $props();

  const PIPS = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
  const LABELS = { mex: 'Mex', double: 'Double', normal: '', stuck: 'Stuck', point: 'Point' };

  let board = $state.raw(EMPTY_BOARD);
  /** Picking dice by hand: null when not, otherwise the dice tapped so far. */
  let picked = $state.raw<Face[] | null>(null);
  let reader = $state<'loading' | 'ready' | 'failed'>('loading');
  let reading = $state.raw<Reading | null>(null);
  let video = $state.raw<HTMLVideoElement | null>(null);
  /** When the last frames were taken. */
  let times = $state.raw<number[]>([]);
  /** From the dice lying still until the shout, for every call. */
  let delays = $state.raw<number[]>([]);

  const throws = new ThrowDetector();
  let throwState = $state(throws.state);
  const result = $derived(board.faces && score(...board.faces));

  function onReading(next: Reading) {
    const event = throws.observe(next);
    if (event?.type === 'settled') {
      picked = null; // a new throw is on the table
      player.play(score(...event.faces).key);
      const soundMs = 1000 * (context.outputLatency || context.baseLatency || 0);
      const delayMs = performance.now() - event.stillSinceMs + soundMs;
      delays = [...delays, delayMs];
      oncall?.(score(...event.faces).key, delayMs);
    }
    board = afterReading(board, event, next.dice.length);
    reading = next;
    times = [...times, next.timeMs].slice(-11);
    throwState = throws.state;
  }

  const MUTED_KEY = 'mex-caller.muted';
  let muted = $state(false);
  function mute(next: boolean) {
    muted = next;
    player.muted = next;
    try {
      localStorage.setItem(MUTED_KEY, String(next));
    } catch {
      // not remembered
    }
  }

  let staysOn = $state(true);
  $effect(() => {
    if (video) return keepAwake((works) => (staysOn = works));
  });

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
    try {
      mute(localStorage.getItem(MUTED_KEY) === 'true');
    } catch {
      // storage is blocked
    }
    void read();
    return () => stop.abort();
  });

  function pick(face: Face) {
    void context.resume(); // recovers audio that was blocked or interrupted
    const [first] = picked ?? [];
    if (first === undefined) {
      picked = [face];
      return;
    }
    picked = null;
    board = { faces: [first, face], notice: null };
    throws.accept();
    player.play(score(first, face).key);
  }
</script>

<div class="play">
  <button class="mute" aria-pressed={muted} onclick={() => mute(!muted)}>
    {muted ? '🔇 Muted' : '🔊 Sound on'}
  </button>

  <div class="display" role="status">
    {#if picked}
      <span class="score">{picked[0] ? PIPS[picked[0] - 1] : ''} ?</span>
      <span class="label">{picked[0] ? 'Tap the second die' : 'Tap the first die'}</span>
    {:else if board.notice === 'tooManyDice'}
      <span class="label">I see more than two dice</span>
    {:else if board.notice === 'unsure'}
      <button class="score" onclick={() => (picked = [])}>?</button>
      <span class="label">I can't read this. Tap the dice below</span>
    {:else if result}
      <button
        class={['score', result.kind === 'mex' && 'mex']}
        aria-label="{result.kind === 'mex' ? 'MEX' : result.key}, tap to correct"
        onclick={() => (picked = [])}
      >
        {result.kind === 'mex' ? 'MEX!' : result.key}
      </button>
      <span class="label">{LABELS[result.kind]}</span>
      <small>Wrong? Tap the score</small>
    {:else}
      <span class="label">Throw the dice, or tap them below</span>
    {/if}
  </div>

  <div class="camera">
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

    <Camera onvideo={(next) => (video = next)}>
      {#snippet overlay()}
        {#if debug && reading}<Boxes dice={reading.dice} />{/if}
      {/snippet}
    </Camera>
    {#if !staysOn}
      <small>
        This phone may turn its screen off. Set a longer screen timeout in the phone's settings.
      </small>
    {/if}
  </div>

  <div class="pad">
    {#each FACES as face (face)}
      <button aria-label="Die {face}" onclick={() => pick(face)}>{PIPS[face - 1]}</button>
    {/each}
  </div>
</div>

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

  .mute {
    grid-area: mute;
    justify-self: end;
    min-height: 2.75rem;
    padding: 0 1rem;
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

  .reader {
    margin: 0;
  }

  .reader button {
    padding: 0.75rem 1rem;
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

    .mute {
      justify-self: start;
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
