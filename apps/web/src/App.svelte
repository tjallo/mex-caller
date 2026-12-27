<script lang="ts">
  import type { Command } from '@mex-caller/protocol';
  import { APP_NAME, APP_VERSION, TAGLINE } from './lib/appInfo';
  import { CallPlayer, loadClips } from './lib/audio/player';
  import { YoloDetector } from './lib/detector/yolo';
  import type { Ending, Player } from './lib/game/engine';
  import {
    loadEvening,
    loadGame,
    loadNames,
    saveEvening,
    saveGame,
    savePlayers,
  } from './lib/game/storage';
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
  import Cover from './ui/Cover.svelte';
  import Icon from './ui/Icon.svelte';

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
  let table = $state.raw(tableOf(null, loadEvening()));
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
    if (next.evening !== table.evening) saveEvening(next.evening);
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
  const isViewed = $derived(sessionState?.isViewed ?? false);
  const remotes = $derived(sessionState?.remotes ?? 0);
  const remoteLabel = $derived.by(() => {
    if (isViewed) return 'Camera is being viewed';
    return remotes ? `${remotes} connected` : 'Connect a remote';
  });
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

  async function startGame(players: Player[], ending?: Ending) {
    run({ type: 'startGame', players, ending });
    isSettingUp = false;
    await start();
  }
  async function continueGame() {
    if (savedGame) table = tableOf(savedGame, table.evening);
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

{#snippet remoteButton(isSmall: boolean)}
  {#if !testing}
    {#if isSmall}
      <button
        class={['icon', 'remote', { connected: remotes }]}
        aria-label={remoteLabel}
        onclick={pair}
      >
        <Icon name={isViewed ? 'camera' : 'remote'} />
        {#if isViewed}{remoteLabel}{:else if remotes}<small>{remotes}</small>{/if}
      </button>
    {:else}
      <button onclick={pair}>{remoteLabel}</button>
    {/if}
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

{#snippet choice(name: string, about: string, onclick: () => void, isFirst: boolean)}
  <button
    class={['choice', { first: isFirst }]}
    aria-label={name}
    aria-describedby="about-{name.replaceAll(' ', '-')}"
    disabled={starting}
    {onclick}
  >
    <b>{name}</b>
    <span id="about-{name.replaceAll(' ', '-')}">{starting && isFirst ? 'Loading…' : about}</span>
  </button>
{/snippet}

{#if player}
  <main class={{ testing }}>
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
      remote={remoteButton}
      oncall={(called, delayMs) => test?.add(called, delayMs)}
    />
    {#if testing}<AcceptanceTest bind:this={test} device={() => detector.description} />{/if}
  </main>
{:else if isSettingUp}
  <main>
    <Players
      title="Who is playing?"
      players={names.map((name, index) => ({ id: `last-${index}`, name }))}
      action="Let's play"
      isNewGame
      onready={startGame}
      oncancel={() => (isSettingUp = false)}
    />
  </main>
{:else}
  <Cover>
    <h1>{APP_NAME}</h1>
    <p>{testing ? 'Acceptance test: 100 throws' : TAGLINE}</p>
    {#if error}<p class="error" role="alert">{error}</p>{/if}
    {#if savedGame && !testing}
      {@render choice('Continue the game', 'Where you stopped', continueGame, true)}
    {/if}
    {@render choice('Just call scores', 'No players, no turns', start, testing || !savedGame)}
    {#if !testing}
      {@render choice(
        savedGame ? 'New game' : 'Play a game',
        'With players, turns and sips',
        () => (isSettingUp = true),
        false,
      )}
    {/if}
    {#if packs.length > 1}
      <label>
        Voice
        <select value={voice} onchange={(event) => chooseVoice(event.currentTarget.value)}>
          {#each packs as pack (pack.id)}<option value={pack.id}>{pack.name}</option>{/each}
        </select>
      </label>
    {/if}
    <footer>
      {@render remoteButton(false)}
      <small>
        <span>
          Version {APP_VERSION}{#if offline === 'ready'}, works without internet{:else if offline === 'saving'},
            saving for use without internet…{/if}
        </span>
        · <a href="#/rules">Rules</a> · <a href="#/licences">Licences</a>
      </small>
    </footer>
  </Cover>
{/if}

<style>
  .choice {
    display: grid;
    gap: 0.25rem;
    padding: 0.75rem 1.125rem;
    font-weight: 500;
    text-align: left;
  }

  .choice b {
    font: 700 1.875rem/1 var(--display);
  }

  .first {
    background: var(--yellow);
    color: var(--dark);
  }

  label {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  select {
    flex: 1;
  }

  footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
  }

  footer small {
    color: var(--dim);
    text-align: right;
  }

  footer button {
    flex: none;
  }

  footer a {
    color: inherit;
  }

  .error {
    color: var(--yellow);
  }

  .remote {
    display: flex;
    justify-content: center;
    gap: 0.375rem;
  }

  .remote.connected {
    color: var(--yellow);
  }

  .remote small {
    position: absolute;
    top: 0.125rem;
    right: 0.125rem;
    min-width: 1.125rem;
    border-radius: 0.5625rem;
    background: var(--ink);
    color: var(--dark);
    font-size: 0.8125rem;
    line-height: 1.125rem;
  }
</style>
