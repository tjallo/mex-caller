<script lang="ts">
  import { APP_NAME, APP_VERSION, TAGLINE } from './lib/appInfo';
  import { CallPlayer, loadClips } from './lib/audio/player';
  import { YoloDetector } from './lib/detector/yolo';
  import Play from './play/Play.svelte';

  const PACK_URL = `${import.meta.env.BASE_URL}sounds/en-placeholder/`;
  const context = new AudioContext();
  // Decoding works before the tap; only playing needs the context to be resumed.
  let loading = loadClips(PACK_URL, context);
  loading.catch(() => {}); // reported when Start is tapped

  let player = $state.raw<CallPlayer | null>(null);
  let starting = $state(false);
  let error = $state('');

  // Loads while the start screen shows, so the first throw can be read soon after Start.
  const detector = new YoloDetector();
  let progress = $state(0);
  let reader: Promise<void> | null = null;

  function loadReader(): Promise<void> {
    progress = 0;
    reader = detector.load((fraction) => (progress = fraction));
    reader.catch(() => {}); // reported on the play screen
    return reader;
  }
  void loadReader();

  /** The load that is running or done, or a new one after a failure. */
  function readerLoaded(): Promise<void> {
    const loaded = reader ?? loadReader();
    reader = null;
    return loaded;
  }

  const debug = new URLSearchParams(location.search).get('debug') === '1';

  async function start() {
    starting = true;
    error = '';
    try {
      // Must be called directly from the tap, before any await. Not awaited: without a usable
      // audio output it never settles, and the app must still start.
      void context.resume();
      player = new CallPlayer(context, await loading);
    } catch {
      error = 'The sounds did not load. Check your connection and try again.';
      loading = loadClips(PACK_URL, context);
      loading.catch(() => {});
    }
    starting = false;
  }

  function onVisibilityChange() {
    if (player && document.visibilityState === 'visible') void context.resume();
  }
</script>

<svelte:document onvisibilitychange={onVisibilityChange} />

<main>
  {#if !player}
    <h1>{APP_NAME}</h1>
    <p>{TAGLINE}</p>
    <button class="start" onclick={start} disabled={starting}>
      {starting ? 'Loading…' : 'Start'}
    </button>
    {#if error}<p role="alert">{error}</p>{/if}
    <small>Version {APP_VERSION}</small>
  {:else}
    <Play {context} {player} {detector} {progress} load={readerLoaded} {debug} />
  {/if}
</main>

<style>
  main {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1rem;
    box-sizing: border-box;
    min-height: 100dvh;
    max-width: 30rem;
    margin: 0 auto;
    padding: 1rem;
    text-align: center;
  }

  .start {
    padding: 1rem 3rem;
    font-size: 2rem;
  }

  small {
    opacity: 0.7;
  }
</style>
