import { defineConfig } from 'vitepress';

export default defineConfig({
  title: 'mex-caller',
  description: 'Throw two dice, and your phone shouts the score like a darts caller.',
  lang: 'en',
  // GitHub Pages serves the site under the name of the repository.
  base: '/mex-caller/',
  cleanUrls: true,
  lastUpdated: true,
  themeConfig: {
    search: { provider: 'local' },
    nav: [
      { text: 'Quick start', link: '/start/call-scores' },
      { text: 'Rules', link: '/reference/rules' },
      { text: 'Open the app', link: 'https://mex.tjalle.nl' },
    ],
    sidebar: [
      {
        text: 'Quick start',
        items: [
          { text: 'Call the scores', link: '/start/call-scores' },
          { text: 'Play a game', link: '/start/play-a-game' },
          { text: 'Use a remote control', link: '/start/remote-control' },
        ],
      },
      { text: 'How it works', link: '/how-it-works' },
      {
        text: 'Guides',
        items: [
          { text: 'Set up the phone', link: '/guides/set-up-the-phone' },
          { text: 'Fix wrong or missing calls', link: '/guides/fix-wrong-calls' },
          { text: 'Use it without internet', link: '/guides/offline' },
          { text: 'Add your own voice', link: '/guides/own-voice' },
          { text: 'Test it with 100 throws', link: '/guides/acceptance-test' },
          { text: 'Host it yourself', link: '/guides/self-host' },
          { text: 'Work on the code', link: '/guides/develop' },
          { text: 'Train a new model', link: '/guides/train-a-model' },
          { text: 'Publish a release', link: '/guides/release' },
        ],
      },
      {
        text: 'Reference',
        items: [
          { text: 'Rules of Mexxen', link: '/reference/rules' },
          { text: 'Screens and addresses', link: '/reference/screens' },
          { text: 'Phones and browsers', link: '/reference/phones' },
          { text: 'Dice model', link: '/reference/model' },
          { text: 'Sound packs', link: '/reference/sound-packs' },
          { text: 'Privacy', link: '/reference/privacy' },
        ],
      },
    ],
    socialLinks: [{ icon: 'github', link: 'https://github.com/tjallo/mex-caller' }],
    editLink: {
      pattern: 'https://github.com/tjallo/mex-caller/edit/main/docs/:path',
      text: 'Edit this page on GitHub',
    },
    outline: [2, 3],
    footer: { message: 'Licence: AGPL-3.0' },
  },
});
