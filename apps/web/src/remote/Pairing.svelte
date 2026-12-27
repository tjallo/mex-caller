<script lang="ts">
  import { MAX_REMOTES } from '@mex-caller/protocol';
  import { onMount } from 'svelte';
  import { encode } from 'uqr';
  import type { SessionState } from '../lib/remote/session';
  import { hasServer } from '../lib/remote/signal';
  import Sheet from '../ui/Sheet.svelte';

  /** The QR code that connects another phone. */
  interface Props {
    address: string;
    session: SessionState | null;
    onclose: () => void;
    /** Disconnects all remotes. */
    onend: () => void;
  }
  const { address, session, onclose, onend }: Props = $props();

  const code = $derived(encode(address, { ecc: 'M', border: 3 }));
  const path = $derived(
    code.data
      .flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : '')))
      .join(''),
  );
  const remotes = $derived(session?.remotes ?? 0);

  let isMissing = $state(false);
  let copied = $state(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      copied = true;
    } catch {
      // The QR code still works.
    }
  }
  onMount(() => {
    void hasServer().then((known) => (isMissing = known === false));
  });
</script>

<Sheet label="Connect a remote" {onclose}>
  <h2>Connect a remote</h2>
  {#if isMissing}
    <p role="alert">This site has no server for remotes, so other phones can't connect.</p>
  {:else if session?.isReplaced}
    <p role="alert">
      The remotes are connected to another tab or window. Close this and connect again to use this
      one.
    </p>
  {:else}
    <p>
      Scan this with another phone, or open the link on a laptop. It then shows and controls
      everything.
    </p>
    <svg viewBox="0 0 {code.size} {code.size}" role="img" aria-label="QR code">
      <rect width={code.size} height={code.size} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
    <p aria-live="polite">
      {#if !session?.isOnline}
        No connection with the server yet. Connecting a phone needs internet.
      {:else if remotes === 0}
        Waiting for a phone…
      {:else}
        {remotes} of {MAX_REMOTES} connected.
      {/if}
      Everybody with this code can control the game.
    </p>
  {/if}
  <div class="row">
    {#if !isMissing && !session?.isReplaced}
      <button onclick={copy}>{copied ? 'Copied' : 'Copy the link'}</button>
    {/if}
    <button onclick={onend}>{remotes > 0 ? 'Disconnect all' : 'Stop'}</button>
  </div>
  <button class="big" onclick={onclose}>Done</button>
</Sheet>

<style>
  svg {
    justify-self: center;
    width: min(100%, 42dvh);
    border-radius: 0.375rem;
  }

  @media (max-height: 40rem) {
    svg {
      width: 32dvh;
    }
  }
</style>
