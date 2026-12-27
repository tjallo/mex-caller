<script lang="ts">
  import { APP_NAME, APP_VERSION } from '../lib/appInfo';
  import { PARTS } from './parts';

  const SOURCE = `https://github.com/tjallo/mex-caller/tree/${APP_VERSION}`;
</script>

{#snippet link(href: string, words: string)}
  <a {href} target="_blank" rel="noreferrer">{words}</a>
{/snippet}

<main>
  <h1>Licences</h1>
  <p>
    {APP_NAME}
    {APP_VERSION} is free software under the
    {@render link('https://www.gnu.org/licenses/agpl-3.0.html', 'AGPL-3.0')}, without any warranty.
    You may use, share and change it under the same licence.
    {@render link(SOURCE, 'Source code of this version')}
  </p>
  <h2>Made by others</h2>
  <ul>
    {#each PARTS as { name, about, licence, url, textUrl, text } (name)}
      <li>
        <b>{@render link(url, name)}</b>
        <p>{about}</p>
        {#if text}
          <details>
            <summary>{licence}</summary>
            <pre>{text}</pre>
          </details>
        {:else if textUrl}
          {@render link(textUrl, licence)}
        {:else}
          {licence}
        {/if}
      </li>
    {/each}
  </ul>
  <a class="back" href="#/">Back</a>
</main>

<style>
  main {
    width: min(100%, 40rem);
    margin: 0 auto;
    padding: 1.25rem 1.25rem 2rem;
  }

  h2 {
    margin-top: 1.5rem;
  }

  p {
    margin: 0.25rem 0;
    color: var(--dim);
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    padding: 0.75rem 0;
    border-bottom: 1px solid var(--line);
  }

  a {
    color: var(--ink);
    text-underline-offset: 0.2rem;
  }

  summary {
    cursor: pointer;
  }

  pre {
    overflow-x: auto;
    font-size: 0.8125rem;
    white-space: pre-wrap;
  }

  .back {
    display: inline-block;
    padding: 1rem 0;
  }
</style>
