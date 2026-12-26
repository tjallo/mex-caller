<script lang="ts">
  import { MAX_REMOTES } from '@mex-caller/protocol';
  import { onMount } from 'svelte';
  import { encode } from 'uqr';
  import type { SessionState } from '../lib/remote/session';
  import { hasServer } from '../lib/remote/signal';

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

  const show = (dialog: HTMLDialogElement) => dialog.showModal();
</script>

<dialog {@attach show} {onclose} aria-label="Connect a remote">
  <h2>Connect a remote</h2>
  {#if isMissing}
    <p role="alert">This site has no server for remotes, so other phones can't connect.</p>
  {:else if session?.isReplaced}
    <p role="alert">
      The remotes are connected to another tab or window. Close this and connect again to use this
      one.
    </p>
  {:else}
    <p>Scan this with the camera of the other phone. It then shows and controls everything.</p>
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
        {remotes} of {MAX_REMOTES} connected
      {/if}
    </p>
    <button onclick={copy}>{copied ? 'Copied' : 'Copy the link'}</button>
    <small>Everybody with this code can control the game.</small>
  {/if}
  <button class="main" onclick={onclose}>Done</button>
  <button onclick={onend}>{remotes > 0 ? 'Disconnect all' : 'Stop'}</button>
</dialog>

<style>
  dialog {
    box-sizing: border-box;
    width: min(26rem, 100vw - 1.5rem);
    max-height: calc(100dvh - 1.5rem);
    padding: 1.25rem;
    border: 0;
    border-radius: 1.25rem;
    background: #232c38;
    color: inherit;
    text-align: center;
  }

  dialog[open] {
    display: grid;
    gap: 0.75rem;
  }

  dialog::backdrop {
    background: rgb(0 0 0 / 70%);
  }

  h2,
  p {
    margin: 0;
  }

  svg {
    justify-self: center;
    width: min(100%, 55dvh);
    border-radius: 0.75rem;
  }

  button {
    min-height: 2.75rem;
    background: #10151c;
    color: inherit;
  }

  .main {
    background: #f4c542;
    color: #10151c;
  }

  small {
    opacity: 0.7;
  }
</style>
