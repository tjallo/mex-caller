<script lang="ts">
  import { MAX_REMOTES, type Request } from '@mex-caller/protocol';
  import { onMount } from 'svelte';
  import { APP_NAME } from '../lib/appInfo';
  import { keepAwake } from '../lib/keepAwake';
  import { RemoteClient, type RemoteState, type RemoteStatus } from '../lib/remote/client';
  import { canConnectDirectly, DirectLink } from '../lib/remote/direct';
  import { isSecret, keysOf } from '../lib/remote/secure';
  import { SignalSocket } from '../lib/remote/signal';
  import Table from '../play/Table.svelte';

  const { secret }: { secret: string } = $props();

  const MESSAGES: Record<RemoteStatus, string> = {
    connecting: 'Connecting…',
    waiting: 'The main phone is not there. Open mex-caller on it; this phone connects by itself.',
    server: 'Connected through the server. The camera needs a direct connection.',
    direct: 'Connected directly',
    full: `There are already ${MAX_REMOTES} remotes. Disconnect one and reload this page.`,
    version: 'The two phones have different versions of the app. Open it again on both.',
  };

  let client: RemoteClient | null = null;
  let remote = $state.raw<RemoteState>({ status: 'connecting', view: null, stream: null });
  const view = $derived(remote.view);
  const isConnected = $derived(remote.status === 'direct' || remote.status === 'server');
  // svelte-ignore state_referenced_locally
  const isWrong = !isSecret(secret);

  let isBusy = false;
  let problem = $state('');
  async function ask(request: Request) {
    // The next tap must be about the table as it is after this one.
    if (!client || isBusy) return;
    isBusy = true;
    problem = '';
    const reply = await client.request(request);
    isBusy = false;
    if (reply === 'refused') problem = 'That is not possible now, or someone else was first.';
    if (reply === 'lost') problem = 'The main phone did not answer. Try again.';
  }

  onMount(() => {
    if (isWrong) return;
    let isGone = false;
    void keysOf(secret).then((keys) => {
      if (isGone) return;
      client = new RemoteClient({
        keys,
        connect: (events) => new SignalSocket(keys.room, 'remote', events),
        connectDirectly: canConnectDirectly()
          ? (stun, events) => new DirectLink('remote', stun, events)
          : null,
        onstate: (state) => (remote = state),
      });
    });
    const sleep = keepAwake(() => {});
    return () => {
      isGone = true;
      client?.close();
      sleep();
    };
  });

  function onVisibilityChange() {
    // Nobody looks at the picture any more.
    if (document.visibilityState === 'hidden' && view?.camera === 'you') {
      void client?.request({ type: 'camera', on: false });
    }
  }

  const play = (stream: MediaStream) => (video: HTMLVideoElement) => {
    video.srcObject = stream;
    void video.play().catch(() => {}); // the browser may wait for a tap
  };
</script>

<svelte:document onvisibilitychange={onVisibilityChange} />

<main>
  {#if isWrong}
    <h1>{APP_NAME}</h1>
    <p role="alert">This link is not complete. Scan the QR code on the main phone again.</p>
  {:else}
    <p class={['status', remote.status]} aria-live="polite">{MESSAGES[remote.status]}</p>
    {#if problem}<p class="problem" role="alert">{problem}</p>{/if}

    {#if view?.started}
      <!-- While the connection is gone, the table may be out of date. -->
      <div class="table" inert={!isConnected}>
        <Table
          view={view.table}
          names={view.names}
          muted={view.muted}
          onmute={(muted) => ask({ type: 'mute', muted })}
          oncommand={ask}
        >
          {#snippet top()}
            {#if view.camera === 'you'}
              <button onclick={() => ask({ type: 'camera', on: false })}>Hide the camera</button>
            {:else if remote.status === 'direct'}
              <button onclick={() => ask({ type: 'camera', on: true })}>Show the camera</button>
            {/if}
          {/snippet}
          {#snippet camera()}
            {#if view.camera === 'you'}
              {#if remote.stream}
                <div class="view">
                  <video {@attach play(remote.stream)} autoplay playsinline muted></video>
                  <div class="area"></div>
                </div>
              {:else}
                <p>Waiting for the picture…</p>
              {/if}
            {/if}
          {/snippet}
        </Table>
      </div>
    {:else if view && isConnected}
      <h1>{APP_NAME}</h1>
      <p>Connected. Now tap <strong>Start</strong> on the main phone.</p>
    {/if}
  {/if}
</main>

<style>
  main {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1rem;
    box-sizing: border-box;
    min-height: 100dvh;
    max-width: 30rem;
    margin: 0 auto;
    padding: 1rem;
    text-align: center;
  }

  p {
    margin: 0;
  }

  .status {
    font-size: 0.9rem;
    opacity: 0.8;
  }

  .direct {
    color: #8fd19e;
  }

  .problem {
    color: #f4c542;
  }

  .table {
    display: flex;
    flex: 1;
    width: 100%;
  }

  .table[inert] {
    opacity: 0.4;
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
    max-height: 45dvh;
  }

  /* The throwing area, as on the main phone. */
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
  }

  @media (orientation: landscape) and (max-height: 40rem) {
    main {
      max-width: none;
    }
  }
</style>
