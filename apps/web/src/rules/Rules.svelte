<script lang="ts">
  import RuleList from './RuleList.svelte';
</script>

<main>
  <h1>Rules of Mexxen</h1>
  <RuleList />
  <a href="#/">Back</a>
</main>

<style>
  main {
    width: min(100%, 40rem);
    margin: 0 auto;
    padding: 1.25rem 1.25rem 2rem;
  }

  a {
    display: inline-block;
    padding: 1rem 0;
    color: var(--ink);
    text-underline-offset: 0.2rem;
  }
</style>
