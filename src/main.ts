import { mount } from 'svelte';
import './app.css';

const target = document.getElementById('app');
if (!target) throw new Error('Missing #app element');

// Hash routes work on any static server, under any path.
const route = () => /^#\/(bench|test)(?=\?|$)/.exec(location.hash)?.[1] ?? 'play';
const opened = route();
if (opened === 'bench') {
  mount((await import('./bench/Bench.svelte')).default, { target });
} else {
  const App = (await import('./App.svelte')).default;
  mount(App, { target, props: { testing: opened === 'test' } });
}

addEventListener('hashchange', () => {
  if (route() !== opened) location.reload();
});
