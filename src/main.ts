import { mount } from 'svelte';
import './app.css';

const target = document.getElementById('app');
if (!target) throw new Error('Missing #app element');

// Hash routes work on any static server, under any path.
const isBench = () => /^#\/bench(\?|$)/.test(location.hash);
const bench = isBench();
const page = bench ? import('./bench/Bench.svelte') : import('./App.svelte');
mount((await page).default, { target });

addEventListener('hashchange', () => {
  if (isBench() !== bench) location.reload();
});
