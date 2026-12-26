# mex-caller

A web app that watches two dice through a phone camera and shouts the score like a darts caller. It can also keep track of a whole game of Mexxen.

- **App:** https://mex.tjalle.nl
- **Documentation:** https://tjallo.github.io/mex-caller/

Everything runs on the phone: no accounts, no analytics, and no picture ever goes to a server. Other phones can connect as a remote control, directly from phone to phone.

## Documentation

- [Call the scores](docs/start/call-scores.md) and [play a game](docs/start/play-a-game.md)
- [Use another phone as remote control](docs/start/remote-control.md)
- [How it works](docs/how-it-works.md)
- [Set up the phone](docs/guides/set-up-the-phone.md) and [fix wrong calls](docs/guides/fix-wrong-calls.md)
- [Work on the code](docs/guides/develop.md), [train a new model](docs/guides/train-a-model.md) and [publish a release](docs/guides/release.md)

## Development

Needs Node 24 or newer.

```sh
npm ci
npm run dev     # local dev server
npm run dev:server  # the server for remotes, in a second terminal
npm run check   # format, lint, types, sound packs, unit tests, build
```

| Folder              | What it holds                                 |
| ------------------- | --------------------------------------------- |
| `apps/web`          | The app                                       |
| `apps/server`       | Brings phones together for the remote control |
| `packages/protocol` | The messages between them                     |

## Licence

[AGPL-3.0](LICENSE)
