# mex-caller

A web app that watches two dice through a phone camera and shouts the score like a darts caller. It can also keep track of a whole game of Mexxen.

- **App:** https://mex.tjalle.nl
- **Documentation:** https://tjallo.github.io/mex-caller/

Everything runs on the phone: no backend, no accounts, no analytics. No picture ever leaves the device.

## Documentation

- [Call the scores](docs/start/call-scores.md) and [play a game](docs/start/play-a-game.md)
- [How it works](docs/how-it-works.md)
- [Set up the phone](docs/guides/set-up-the-phone.md) and [fix wrong calls](docs/guides/fix-wrong-calls.md)
- [Work on the code](docs/guides/develop.md), [train a new model](docs/guides/train-a-model.md) and [publish a release](docs/guides/release.md)

## Development

Needs Node 24 or newer.

```sh
npm ci
npm run dev     # local dev server
npm run check   # format, lint, types, sound packs, unit tests, build
```

## Licence

[AGPL-3.0](LICENSE)
