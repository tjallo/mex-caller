<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import {
    closeCamera,
    loadChoice,
    openCamera,
    problemOf,
    saveChoice,
    setZoom,
    type CameraProblem,
    type OpenCamera,
  } from './camera.ts';

  interface Props {
    /** Gets the playing video, and null when it stops. */
    onvideo?: (video: HTMLVideoElement | null) => void;
    /** Drawn over the throwing area. */
    overlay?: Snippet;
  }
  const { onvideo, overlay }: Props = $props();

  const MESSAGES: Record<CameraProblem, string> = {
    refused:
      'The camera is not allowed. Tap the icon next to the address, allow the camera, and try again. Until then you can tap the dice below.',
    missing: 'No camera found. You can tap the dice below.',
    busy: 'Another app is using the camera. Close it and try again.',
    insecure: 'The camera only works over a secure (https) connection. You can tap the dice below.',
    failed: 'The camera did not start. Try again, or tap the dice below.',
  };

  let camera = $state.raw<OpenCamera | null>(null);
  let problem = $state<CameraProblem | null>(null);
  let zoomValue = $state(1);
  let choice = loadChoice();
  // Every new start makes the older ones out of date.
  let attempt = 0;
  /** The camera may still be in use for a moment, for example after switching apps. */
  const RETRIES = 3;
  const RETRY_MS = 1000;

  function stop() {
    attempt += 1;
    closeCamera(camera?.stream);
    camera = null;
  }

  async function start(retries = RETRIES) {
    stop();
    const mine = attempt;
    problem = null;
    if (!navigator.mediaDevices) {
      problem = 'insecure';
      return;
    }
    try {
      const opened = await openCamera(choice);
      if (mine !== attempt) {
        closeCamera(opened.stream);
        return;
      }
      const [track] = opened.stream.getVideoTracks();
      // The phone took the camera away. Firefox does not run a listener for this, only `onended`.
      if (track) track.onended = () => mine === attempt && void start();
      zoomValue = opened.zoomValue;
      camera = opened;
    } catch (error) {
      const found = problemOf(error);
      if (retries > 0 && (found === 'busy' || found === 'failed')) {
        await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
        if (mine === attempt) void start(retries - 1);
      } else if (mine === attempt) problem = found;
    }
  }

  function chooseLens(lensId: string) {
    choice = { lensId }; // every lens has its own zoom range
    saveChoice(choice);
    void start();
  }

  async function chooseZoom(value: number) {
    if (!camera) return;
    zoomValue = value;
    choice = { ...choice, zoom: value };
    saveChoice(choice);
    await setZoom(camera.stream, value).catch(() => {}); // a newer value may replace this one
  }

  function onVisibilityChange() {
    if (document.visibilityState === 'visible') void start();
    else stop();
  }

  const show = (stream: MediaStream) => (video: HTMLVideoElement) => {
    video.srcObject = stream;
    onvideo?.(video);
    return () => onvideo?.(null);
  };

  onMount(() => {
    void start();
    return stop;
  });
</script>

<svelte:document onvisibilitychange={onVisibilityChange} />

<section aria-label="Camera">
  {#if problem}
    <p role="alert">{MESSAGES[problem]}</p>
    <button onclick={() => start()}>Try again</button>
  {:else if camera}
    <div class="view">
      <video {@attach show(camera.stream)} autoplay playsinline muted></video>
      <div class="area"><span class="hint">Throw here</span>{@render overlay?.()}</div>
    </div>
    <div class="controls">
      {#if camera.lenses.length > 1}
        <label>
          Lens
          <select value={camera.lensId} onchange={(event) => chooseLens(event.currentTarget.value)}>
            {#each camera.lenses as lens (lens.id)}
              <option value={lens.id}>{lens.name}</option>
            {/each}
          </select>
        </label>
      {/if}
      {#if camera.zoom}
        <label class="zoom">
          Zoom
          <input
            type="range"
            min={camera.zoom.min}
            max={camera.zoom.max}
            step={camera.zoom.step}
            value={zoomValue}
            oninput={(event) => chooseZoom(event.currentTarget.valueAsNumber)}
          />
        </label>
      {/if}
    </div>
  {:else}
    <p>Starting the camera…</p>
  {/if}
</section>

<style>
  section {
    width: 100%;
  }

  .view {
    position: relative;
    width: fit-content;
    margin: 0 auto;
    overflow: hidden;
    border-radius: 1rem;
  }

  video {
    display: block;
    max-width: 100%;
    max-height: var(--camera-height, 45dvh);
  }

  /* The largest square in the middle: the part that the app reads. */
  .area {
    position: absolute;
    inset: 0;
    aspect-ratio: 1;
    max-width: 100%;
    max-height: 100%;
    margin: auto;
    box-sizing: border-box;
    outline: 3px solid #f4c542;
    outline-offset: -3px;
    box-shadow: 0 0 0 100vmax rgb(0 0 0 / 50%);
  }

  .hint {
    float: left;
    padding: 0.1rem 0.4rem;
    background: #f4c542;
    color: #10151c;
    font-size: 0.9rem;
  }

  .controls {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem 1.5rem;
    justify-content: center;
    margin-top: 0.75rem;
  }

  label {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .zoom {
    flex: 1;
    min-width: 12rem;
  }

  input {
    flex: 1;
    min-height: 2.5rem;
  }

  select,
  button {
    min-height: 2.75rem;
    padding: 0 1rem;
    border: 0;
    border-radius: 0.75rem;
    background: #f4f1ea;
    color: #10151c;
    font: inherit;
  }
</style>
