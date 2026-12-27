import { mount } from 'svelte';
import './app.css';

const target = document.getElementById('app');
if (!target) throw new Error('Missing #app element');

// All at once, so nothing has to be fetched during a game.
for (const font of document.fonts) void font.load().catch(() => {});

// Hash routes work on any static server, under any path.
const route = () =>
  /^#\/(bench|test|rules|licences|remote\/[\w-]+)(?=\?|$)/.exec(location.hash)?.[1] ?? 'play';
const opened = route();
if (opened === 'bench') {
  mount((await import('./bench/Bench.svelte')).default, { target });
} else if (opened === 'rules') {
  mount((await import('./rules/Rules.svelte')).default, { target });
} else if (opened === 'licences') {
  mount((await import('./licences/Licences.svelte')).default, { target });
} else if (opened.startsWith('remote/')) {
  // Without the dice model and the sounds, so it opens quickly and saves nothing on the phone.
  const Remote = (await import('./remote/Remote.svelte')).default;
  mount(Remote, { target, props: { secret: opened.slice('remote/'.length) } });
} else {
  const App = (await import('./App.svelte')).default;
  mount(App, { target, props: { testing: opened === 'test' } });
}

addEventListener('hashchange', () => {
  if (route() !== opened) location.reload();
});
