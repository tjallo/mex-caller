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
  import Cover from '../ui/Cover.svelte';
  import Icon from '../ui/Icon.svelte';
  import Picture from '../lib/camera/Picture.svelte';

  const { secret }: { secret: string } = $props();

  const MESSAGES: Record<RemoteStatus, string> = {
    connecting: 'Connecting…',
    waiting: 'The main phone is not there. Open mex-caller on it; this phone connects by itself.',
    server: 'Connected through the server, without the camera',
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
</script>

<svelte:document onvisibilitychange={onVisibilityChange} />

{#if view?.started && !isWrong}
  <!-- While the connection is gone, the table may be out of date. -->
  <main>
    <Table
      view={view.table}
      names={view.names}
      muted={view.muted}
      onmute={(muted) => ask({ type: 'mute', muted })}
      oncommand={ask}
      status={isConnected ? MESSAGES[remote.status] : ''}
      hasPicture={view.camera === 'you'}
      isAway={!isConnected}
    >
      {#snippet notes()}
        {#if !isConnected}<p class="note" role="alert">{MESSAGES[remote.status]}</p>{/if}
        {#if problem}<p class="note" role="alert">{problem}</p>{/if}
      {/snippet}
      {#snippet top()}
        {#if view.camera === 'you'}
          <button
            class="icon on"
            aria-label="Hide the camera"
            onclick={() => ask({ type: 'camera', on: false })}
          >
            <Icon name="camera" />
          </button>
        {:else if remote.status === 'direct'}
          <button
            class="icon"
            aria-label="Show the camera"
            onclick={() => ask({ type: 'camera', on: true })}
          >
            <Icon name="camera" />
          </button>
        {/if}
      {/snippet}
      {#snippet camera()}
        {#if view.camera === 'you'}
          {#if remote.stream}
            <Picture stream={remote.stream} />
          {:else}
            <p>Waiting for the picture…</p>
          {/if}
        {/if}
      {/snippet}
    </Table>
  </main>
{:else}
  <Cover>
    <h1>{APP_NAME}</h1>
    {#if isWrong}
      <p role="alert">This link is not complete. Scan the QR code on the main phone again.</p>
    {:else if view && isConnected}
      <p><strong>Connected.</strong> Now choose on the main phone how you want to play.</p>
    {:else}
      <p aria-live="polite">{MESSAGES[remote.status]}</p>
    {/if}
  </Cover>
{/if}

<style>
  .on {
    color: var(--yellow);
  }
</style>
