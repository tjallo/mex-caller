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
  import Picture from './Picture.svelte';

  interface Props {
    /** Gets the playing video, and null when it stops. */
    onvideo?: (video: HTMLVideoElement | null) => void;
    /** Drawn over the throwing area. */
    overlay?: Snippet;
    /** Shows the lens and zoom. */
    controls: boolean;
    /** Gets what the user has to know when the camera doesn't work, and null when it does. */
    onproblem: (message: string | null) => void;
  }
  const { onvideo, overlay, controls, onproblem }: Props = $props();

  const MESSAGES: Record<CameraProblem, string> = {
    refused:
      'The camera is not allowed. Allow it with the icon next to the address, or tap the dice.',
    missing: 'No camera found. You can tap the dice.',
    busy: 'Another app is using the camera. Close it and try again.',
    insecure: 'The camera only works over a secure (https) connection. You can tap the dice.',
    failed: 'The camera did not start. Try again, or tap the dice.',
  };

  let camera = $state.raw<OpenCamera | null>(null);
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

  const report = (problem: CameraProblem | null) => onproblem(problem && MESSAGES[problem]);

  export async function start(retries = RETRIES) {
    stop();
    const mine = attempt;
    report(null);
    if (!navigator.mediaDevices) {
      report('insecure');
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
      } else if (mine === attempt) report(found);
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

  onMount(() => {
    void start();
    return stop;
  });
</script>

<svelte:document onvisibilitychange={onVisibilityChange} />

<section aria-label="Camera">
  {#if camera}
    <Picture stream={camera.stream} {onvideo} {overlay} />
    <div class="controls" hidden={!controls}>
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
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    height: 100%;
  }

  .controls:not([hidden]) {
    display: grid;
    gap: 0.25rem;
  }

  label {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  input,
  select {
    flex: 1;
    min-width: 0;
    min-height: 2.75rem;
    accent-color: var(--yellow);
  }
</style>
