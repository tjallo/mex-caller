<script lang="ts">
  import { APP_NAME, APP_VERSION, TAGLINE } from './lib/appInfo';
  import { CallPlayer, loadClips } from './lib/audio/player';
  import { YoloDetector } from './lib/detector/yolo';
  import { newGame, type Player } from './lib/game/engine';
  import { startOf, type Game } from './lib/game/history';
  import { loadGame, saveGame, savePlayers } from './lib/game/storage';
  import { saveForOffline, startWaitingVersion, type OfflineState } from './lib/offline';
  import AcceptanceTest from './play/AcceptanceTest.svelte';
  import Play from './play/Play.svelte';
  import Setup from './play/Setup.svelte';

  import packs from '../static/sounds/packs.json';

  const { testing = false }: { testing?: boolean } = $props();

  const VOICE_KEY = 'mex-caller.voice';
  const savedVoice = () => {
    try {
      return localStorage.getItem(VOICE_KEY);
    } catch {
      return null;
    }
  };
  let voice = $state(packs.find((pack) => pack.id === savedVoice())?.id ?? packs[0]?.id ?? '');
  const packUrl = () => `${import.meta.env.BASE_URL}sounds/${voice}/`;
  const context = new AudioContext();
  // Decoding works before the tap; only playing needs the context to be resumed.
  let loading = loadClips(packUrl(), context);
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
  const firstLoad = loadReader();

  /** The load that is running or done, or a new one after a failure. */
  function readerLoaded(): Promise<void> {
    const loaded = reader ?? loadReader();
    reader = null;
    return loaded;
  }

  let offline = $state<OfflineState | null>(null);
  void startWaitingVersion(() => starting || player !== null);
  // Afterwards, so the first throw doesn't wait for files that are only needed offline.
  void firstLoad.catch(() => {}).then(() => saveForOffline((state) => (offline = state)));

  const savedGame = loadGame();
  let game = $state.raw<Game | null>(null);
  let isSettingUp = $state(false);

  function changeGame(next: Game | null) {
    game = next;
    saveGame(next);
  }
  async function startGame(players: Player[]) {
    savePlayers(players);
    changeGame(startOf(newGame(players)));
    isSettingUp = false;
    await start();
  }
  async function continueGame() {
    game = savedGame;
    await start();
  }

  let test = $state<AcceptanceTest>();
  const debug = new URLSearchParams(location.search).get('debug') === '1';

  function chooseVoice(id: string) {
    voice = id;
    try {
      localStorage.setItem(VOICE_KEY, id);
    } catch {
      // not remembered
    }
    loading = loadClips(packUrl(), context);
    loading.catch(() => {});
  }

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
      loading = loadClips(packUrl(), context);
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
  {#if !player && isSettingUp}
    <Setup onready={startGame} oncancel={() => (isSettingUp = false)} />
  {:else if !player}
    <h1>{APP_NAME}</h1>
    <p>{TAGLINE}</p>
    <button class="start" onclick={start} disabled={starting}>
      {starting ? 'Loading…' : 'Start'}
    </button>
    {#if !testing}
      <small class="mode">Only calls the scores: no players, no turns</small>
      {#if savedGame}
        <button class="other" onclick={continueGame} disabled={starting}>Continue the game</button>
      {/if}
      <button class="other" onclick={() => (isSettingUp = true)} disabled={starting}>
        {savedGame ? 'New game' : 'Play a game'}
      </button>
      <small class="mode">With players, turns and sips</small>
    {/if}
    {#if error}<p role="alert">{error}</p>{/if}
    {#if packs.length > 1}
      <label>
        Voice
        <select value={voice} onchange={(event) => chooseVoice(event.currentTarget.value)}>
          {#each packs as pack (pack.id)}<option value={pack.id}>{pack.name}</option>{/each}
        </select>
      </label>
    {/if}
    {#if testing}<p>Acceptance test: 100 throws</p>{/if}
    <small>
      Version {APP_VERSION}{#if offline === 'ready'}, works without internet{:else if offline === 'saving'},
        saving for use without internet…{/if}
    </small>
  {:else}
    <Play
      {context}
      {player}
      {detector}
      {progress}
      load={readerLoaded}
      {debug}
      {game}
      ongame={changeGame}
      oncall={(called, delayMs) => test?.add(called, delayMs)}
    />
    {#if testing}<AcceptanceTest bind:this={test} device={() => detector.description} />{/if}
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

  @media (orientation: landscape) and (max-height: 40rem) {
    main {
      max-width: none;
    }
  }

  .start {
    padding: 1rem 3rem;
    font-size: 2rem;
  }

  .mode {
    margin-top: -0.5rem;
  }

  select {
    min-height: 2.75rem;
    padding: 0 1rem;
    border: 0;
    border-radius: 0.75rem;
    background: #f4f1ea;
    color: #10151c;
    font: inherit;
  }

  .other {
    min-height: 3rem;
    padding: 0 1.5rem;
    background: #232c38;
    color: inherit;
    font-size: 1.25rem;
  }

  small {
    opacity: 0.7;
  }
</style>
