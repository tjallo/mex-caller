<script lang="ts">
  import { APP_NAME, APP_VERSION, TAGLINE } from './lib/appInfo';
  import { CallPlayer, loadClips } from './lib/audio/player';
  import Camera from './lib/camera/Camera.svelte';
  import { FACES, score, type Face, type Score } from './lib/scoring/score';

  const PACK_URL = `${import.meta.env.BASE_URL}sounds/en-placeholder/`;
  const PIPS = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
  const LABELS = { mex: 'Mex', double: 'Double', normal: '', stuck: 'Stuck', point: 'Point' };

  const context = new AudioContext();
  // Decoding works before the tap; only playing needs the context to be resumed.
  let loading = loadClips(PACK_URL, context);
  loading.catch(() => {}); // reported when Start is tapped

  let player = $state.raw<CallPlayer | null>(null);
  let starting = $state(false);
  let error = $state('');
  let first = $state<Face | null>(null);
  let result = $state.raw<Score | null>(null);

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

  function pick(face: Face) {
    void context.resume(); // recovers audio that was blocked or interrupted
    if (first === null) {
      first = face;
      result = null;
      return;
    }
    result = score(first, face);
    first = null;
    player?.play(result.key);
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
    <div class="display" role="status">
      {#if result}
        <span class="score">{result.kind === 'mex' ? 'MEX!' : result.key}</span>
        <span class="label">{LABELS[result.kind]}</span>
      {:else if first !== null}
        <span class="score">{PIPS[first - 1]} ?</span>
        <span class="label">Tap the second die</span>
      {:else}
        <span class="label">Tap both dice</span>
      {/if}
    </div>

    <Camera />

    <div class="pad">
      {#each FACES as face (face)}
        <button aria-label="Die {face}" onclick={() => pick(face)}>{PIPS[face - 1]}</button>
      {/each}
    </div>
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

  button {
    border: 0;
    border-radius: 1rem;
    background: #f4f1ea;
    color: #10151c;
    font: inherit;
    cursor: pointer;
    touch-action: manipulation;
  }

  .start {
    padding: 1rem 3rem;
    font-size: 2rem;
  }

  small {
    opacity: 0.7;
  }

  .display {
    display: flex;
    flex: 1;
    flex-direction: column;
    justify-content: center;
  }

  .score {
    font-size: min(30vw, 9rem);
    font-weight: 800;
    line-height: 1.1;
  }

  .label {
    min-height: 2rem;
    font-size: 1.5rem;
  }

  .pad {
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    gap: 0.5rem;
    width: 100%;
  }

  .pad button {
    aspect-ratio: 1;
    font-size: min(12vw, 4rem);
    line-height: 1;
  }
</style>
