<script lang="ts">
  import { APP_VERSION } from '../lib/appInfo';
  import {
    addCall,
    addMissed,
    isFull,
    markRepeat,
    markWrong,
    NEEDED,
    reportText,
    summarize,
    THROWS,
    type Entry,
  } from '../lib/acceptance/session';

  /** What the model runs on. A function, because it can change during the test. */
  const { device }: { device: () => string } = $props();

  const KEY = 'mex-caller.test';
  function saved(): Entry[] {
    try {
      const entries: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
      return Array.isArray(entries) ? (entries as Entry[]) : [];
    } catch {
      return [];
    }
  }

  let entries = $state.raw(saved());
  /** Earlier versions, for undo. */
  let history = $state.raw<Entry[][]>([]);
  let confirming = $state(false);
  let copied = $state(false);
  let text = $state('');
  const sum = $derived(summarize(entries));

  function change(next: Entry[]) {
    history = [...history, entries];
    keep(next);
  }
  function keep(next: Entry[]) {
    entries = next;
    copied = false;
    text = '';
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // lost after a reload
    }
  }
  function undo() {
    const before = history.at(-1);
    if (!before) return;
    history = history.slice(0, -1);
    keep(before);
  }

  export function add(called: string, delayMs: number) {
    change(addCall(entries, called, delayMs));
  }

  async function copy() {
    text = reportText(entries, {
      version: APP_VERSION,
      userAgent: navigator.userAgent,
      device: device(),
    });
    copied = await navigator.clipboard.writeText(text).then(
      () => true,
      () => false,
    );
  }
</script>

<section aria-label="Acceptance test">
  <p class="count">
    Throw {sum.throws} of {THROWS}: <strong>{sum.right} right</strong>, {sum.throws - sum.right} not
  </p>
  {#if isFull(entries)}
    <p>{sum.passed ? 'Passed!' : `Not passed: ${NEEDED} are needed.`} Copy the results.</p>
  {:else}
    <p>Every call counts as right. Tap a button only when something goes wrong:</p>
  {/if}
  <div class="buttons">
    <button onclick={() => change(markWrong(entries))}>Wrong score</button>
    <button onclick={() => change(addMissed(entries))}>No call or "?"</button>
    <button onclick={() => change(markRepeat(entries))}>Called twice</button>
    <button onclick={undo} disabled={history.length === 0}>Undo</button>
    <button onclick={copy}>{copied ? 'Copied' : 'Copy results'}</button>
    {#if confirming}
      <button
        onclick={() => {
          change([]);
          confirming = false;
        }}
      >
        Yes, start over
      </button>
    {:else}
      <button onclick={() => (confirming = true)}>Start over</button>
    {/if}
  </div>
  {#if text}<pre>{text}</pre>{/if}
</section>

<style>
  section {
    width: min(100%, 35rem);
    margin: 0 auto;
    padding: 0.5rem 1rem 1rem;
  }

  p {
    margin: 0.5rem 0;
  }

  .count {
    font-size: 1.25rem;
  }

  .buttons {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.5rem;
  }

  .buttons button {
    min-height: 3rem;
  }

  pre {
    overflow-x: auto;
    text-align: left;
    white-space: pre-wrap;
    user-select: all;
  }
</style>
