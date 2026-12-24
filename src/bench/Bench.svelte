<script lang="ts">
  import { APP_VERSION } from '../lib/appInfo';
  import { reportText } from '../lib/bench/report';
  import { FULL, QUICK, runBench, type Config, type Progress } from '../lib/bench/run';
  import { WorkerModel } from '../lib/detector/workerModel';

  // `#/bench?quick` checks that everything works; its numbers mean nothing.
  const quick = location.hash.endsWith('?quick');
  const settings = quick ? QUICK : FULL;

  let progress = $state.raw<Progress | null>(null);
  let result = $state.raw<Awaited<ReturnType<typeof runBench>> | null>(null);
  let text = $state('');
  let error = $state('');
  let copied = $state(false);
  let interrupted = false;
  let wakeLock: WakeLockSentinel | undefined;

  // Stands in for a camera frame: same size, and different every time.
  const scene = document.createElement('canvas');
  scene.width = 1280;
  scene.height = 720;
  let drawn = 0;

  function nextFrame(): Promise<ImageBitmap> {
    const context = scene.getContext('2d');
    if (!context) throw new Error('No canvas');
    drawn += 1;
    context.fillStyle = '#5a3a22';
    context.fillRect(0, 0, scene.width, scene.height);
    context.fillStyle = '#f4f1ea';
    context.fillRect(200 + ((drawn * 37) % 600), 250, 120, 120);
    context.fillRect(900 - ((drawn * 23) % 500), 420, 120, 120);
    return createImageBitmap(scene);
  }

  async function open({ size, precision, accelerator }: Config) {
    const model = new WorkerModel();
    try {
      const url = `${import.meta.env.BASE_URL}models/bench/yolo26n-${size}-${precision}.tflite`;
      const { fullyAccelerated } = await model.load(url, accelerator);
      return {
        fullyAccelerated,
        dispose: () => model.dispose(),
        timeFrame: async () => {
          const frame = await nextFrame();
          const started = performance.now();
          const { modelMs } = await model.run(frame);
          return { frameMs: performance.now() - started, modelMs };
        },
      };
    } catch (caught) {
      model.dispose();
      throw caught;
    }
  }

  async function start() {
    error = '';
    result = null;
    copied = false;
    interrupted = false;
    progress = { step: 0, steps: 1, label: 'Starting' };
    try {
      wakeLock = await navigator.wakeLock?.request('screen').catch(() => undefined);
      const webgpu = 'gpu' in navigator && (await navigator.gpu.requestAdapter()) !== null;
      result = await runBench({ open, webgpu, now: () => performance.now() }, settings, (next) => {
        progress = next;
      });
      text = reportText({
        ...result,
        version: APP_VERSION,
        userAgent: navigator.userAgent,
        cores: navigator.hardwareConcurrency,
        isolated: crossOriginIsolated,
        webgpu,
        interrupted,
        quick,
      });
    } catch (caught) {
      error = caught instanceof Error ? caught.message : String(caught);
    } finally {
      progress = null;
      await wakeLock?.release();
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch {
      error = 'Copying is blocked. Select the text below and copy it yourself.';
    }
  }
</script>

<svelte:document
  onvisibilitychange={() => {
    if (progress && document.visibilityState === 'hidden') interrupted = true;
  }}
/>

<main>
  <h1>Speed test</h1>
  {#if progress}
    <p role="status">Step {progress.step} of {progress.steps}: {progress.label}</p>
    <progress value={progress.step} max={progress.steps}></progress>
    <p>Keep this page open and the screen on. The long run takes 3 minutes.</p>
  {:else if result}
    <button onclick={copy}>{copied ? 'Copied' : 'Copy results'}</button>
    {#if error}<p role="alert">{error}</p>{/if}
    <pre>{text}</pre>
    <button onclick={start}>Run again</button>
  {:else}
    <p>
      Measures how fast this phone reads camera frames. It takes 5 to 10 minutes and downloads about
      50 MB. Unplug the charger, close other apps and leave the phone on the table.
    </p>
    <button onclick={start}>Start test</button>
    {#if error}<p role="alert">{error}</p>{/if}
  {/if}
  <small>Version {APP_VERSION}. Results stay on this phone until you copy them.</small>
</main>

<style>
  main {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    max-width: 40rem;
    margin: 0 auto;
    padding: 1rem;
  }

  button {
    padding: 1rem;
    border: 0;
    border-radius: 1rem;
    background: #f4f1ea;
    color: #10151c;
    font: inherit;
    font-size: 1.25rem;
  }

  progress {
    width: 100%;
  }

  pre {
    white-space: pre-wrap;
    user-select: all;
  }
</style>
