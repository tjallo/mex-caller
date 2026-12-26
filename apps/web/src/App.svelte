<script lang="ts">
  import type { Command } from '@mex-caller/protocol';
  import { APP_NAME, APP_VERSION, TAGLINE } from './lib/appInfo';
  import { CallPlayer, loadClips } from './lib/audio/player';
  import { YoloDetector } from './lib/detector/yolo';
  import type { Player } from './lib/game/engine';
  import { loadGame, loadNames, saveGame, savePlayers } from './lib/game/storage';
  import { saveForOffline, startWaitingVersion, type OfflineState } from './lib/offline';
  import { newSecret } from './lib/remote/secure';
  import { MainSession, type SessionState } from './lib/remote/session';
  import {
    MAIN,
    read,
    release,
    tableOf,
    tap,
    viewOf,
    type Outcome,
    type PhoneId,
  } from './lib/table/table';
  import { ThrowDetector, type ThrowEvent } from './lib/throws/throwDetector';
  import AcceptanceTest from './play/AcceptanceTest.svelte';
  import Play from './play/Play.svelte';
  import Players from './play/Players.svelte';
  import Pairing from './remote/Pairing.svelte';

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
  let table = $state.raw(tableOf(null));
  let names = $state.raw<readonly string[]>(loadNames());
  let isSettingUp = $state(false);
  const throws = new ThrowDetector();

  function change({ table: next, call }: Outcome) {
    if (next === table) return;
    const isNewGame = next.game !== table.game;
    const players = next.game?.state.players;
    if (players && players !== table.game?.state.players) {
      savePlayers(players);
      names = players.map((player) => player.name);
    }
    table = next;
    if (isNewGame) saveGame(next.game);
    if (call) player?.play(call);
    session?.publish();
  }

  /** A tap on this phone or on a remote. Returns whether it was possible. */
  function run(command: Command, phone: PhoneId = MAIN): boolean {
    const outcome = tap(table, command, phone);
    if (outcome.table === table) return false;
    if (command.type === 'dice') throws.accept();
    change(outcome);
    return true;
  }
  function onread(event: ThrowEvent | null, diceInView: number) {
    const outcome = read(table, event, diceInView);
    change(outcome);
    return outcome.call;
  }

  const MUTED_KEY = 'mex-caller.muted';
  const savedMute = () => {
    try {
      return localStorage.getItem(MUTED_KEY) === 'true';
    } catch {
      return false;
    }
  };
  let muted = $state(savedMute());
  function mute(next: boolean) {
    muted = next;
    if (player) player.muted = next;
    try {
      localStorage.setItem(MUTED_KEY, String(next));
    } catch {
      // not remembered
    }
    session?.publish();
  }

  // Remotes: other phones that show and control this table.
  let session = $state.raw<MainSession | null>(null);
  let sessionState = $state.raw<SessionState | null>(null);
  let isPairing = $state(false);
  let stream: MediaStream | null = null;

  function openSession(secret: string) {
    session = new MainSession(secret, {
      view: (phone) => ({ started: player !== null, table: viewOf(table, phone), muted, names }),
      onrequest: (phone, rev, request) => {
        if (!player) return false;
        if (request.type === 'mute') {
          mute(request.muted);
          return true;
        }
        if (request.type === 'camera') return false; // handled by the session
        if (rev !== table.rev && request.type !== 'cancelEdit') return false;
        return run(request, phone);
      },
      ongone: (phone) => change({ table: release(table, phone), call: null }),
      onstate: (state) => (sessionState = state),
    });
    session.setStream(stream);
  }
  function pair() {
    if (!session || sessionState?.isReplaced) openSession(newSecret());
    isPairing = true;
  }
  function endSession() {
    session?.end();
    session = null;
    sessionState = null;
    isPairing = false;
  }
  function onstream(next: MediaStream | null) {
    stream = next;
    session?.setStream(next);
  }
  // svelte-ignore state_referenced_locally
  if (!testing) {
    const secret = MainSession.saved();
    if (secret) openSession(secret);
  }

  async function startGame(players: Player[]) {
    run({ type: 'startGame', players });
    isSettingUp = false;
    await start();
  }
  async function continueGame() {
    if (savedGame) table = tableOf(savedGame);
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
      const loaded = new CallPlayer(context, await loading);
      loaded.muted = muted;
      player = loaded;
      session?.publish();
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

{#snippet remoteButton()}
  {#if !testing}
    <button class={{ viewed: sessionState?.isViewed }} onclick={pair}>
      {#if sessionState?.isViewed}
        👁 Camera is being viewed
      {:else if sessionState?.remotes}
        📱 {sessionState.remotes} connected
      {:else}
        📱 Connect a remote
      {/if}
    </button>
  {/if}
{/snippet}

{#if isPairing && session}
  <Pairing
    address={session.address}
    session={sessionState}
    onclose={() => (isPairing = false)}
    onend={endSession}
  />
{/if}

<main>
  {#if !player && isSettingUp}
    <Players
      title="Who is playing?"
      players={names.map((name, index) => ({ id: `last-${index}`, name }))}
      action="Let's play"
      onready={startGame}
      oncancel={() => (isSettingUp = false)}
    />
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
      <div class="remote">{@render remoteButton()}</div>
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
      {detector}
      {throws}
      {progress}
      load={readerLoaded}
      {debug}
      view={viewOf(table, MAIN)}
      {names}
      {muted}
      onmute={mute}
      oncommand={(command) => {
        void context.resume(); // recovers audio that was blocked or interrupted
        run(command);
      }}
      {onread}
      {onstream}
      onlyCalls={testing}
      top={remoteButton}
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

  .remote button {
    min-height: 3rem;
    padding: 0 1.5rem;
    background: #232c38;
    color: inherit;
  }

  .viewed {
    background: #f4c542;
  }

  small {
    opacity: 0.7;
  }
</style>
