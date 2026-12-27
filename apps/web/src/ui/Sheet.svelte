<script lang="ts">
  import type { Snippet } from 'svelte';

  /** A panel over the screen: at the bottom, or the whole screen when it is `full`. */
  interface Props {
    label: string;
    full?: boolean;
    onclose: () => void;
    children: Snippet;
  }
  const { label, full = false, onclose, children }: Props = $props();

  const show = (dialog: HTMLDialogElement) => dialog.showModal();
</script>

<dialog
  {@attach show}
  class={{ full }}
  aria-label={label}
  {onclose}
  onclick={(event) => {
    // The dialog itself is only hit next to the panel.
    if (!full && event.target === event.currentTarget) event.currentTarget.close();
  }}
>
  <div class="panel">{@render children()}</div>
</dialog>

<style>
  dialog {
    width: min(100%, 35rem);
    max-width: none;
    max-height: 100dvh;
    margin: auto auto 0;
    padding: 0;
    border: 0;
    border-radius: 0.75rem 0.75rem 0 0;
    background: #232622;
    color: inherit;
  }

  dialog::backdrop {
    background: rgb(0 0 0 / 67%);
  }

  .panel {
    display: grid;
    gap: 0.75rem;
    padding: 1.125rem 1rem 1.25rem;
  }

  .panel :global(button:not(.big, .link, .danger, .icon, .die, [aria-pressed='true'])) {
    background: var(--raised);
  }

  .full {
    width: 100%;
    height: 100dvh;
    border-radius: 0;
    background: var(--bg);
  }

  .full .panel {
    display: block;
    padding: 0;
  }

  @media (max-height: 40rem) {
    .panel {
      gap: 0.5rem;
      padding-block: 0.875rem;
    }
  }
</style>
