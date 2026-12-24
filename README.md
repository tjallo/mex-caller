# mex-caller

A web app that watches two dice through a phone camera and shouts the score like a darts caller.

Everything runs on the device: no backend, no accounts, no analytics. No picture ever leaves the phone.

## Set it up

1. Open https://mex.tjalle.nl in Chrome on an Android phone, tap **Start** and allow the camera.
   Firefox works too, but reads more slowly, because it can't use the graphics chip.
2. Put the phone on a stand, 30 to 50 cm above the table, looking **straight down** or nearly so. From
   a low angle it also sees the sides of the dice, and then it makes mistakes.
3. Aim the yellow square at the place where you throw. Only that part is read. Choose another lens or
   zoom until each die is about a tenth of the square wide.
4. Throw. The score comes about half a second after both dice lie still. A die that you keep can stay
   on the table.

- **Light:** bright and even. Avoid glare on the dice, and shadows of hands or the phone.
- **Dice:** two ordinary dice with pips. Dark dice with light pips and the other way round both work.
  Small dice, or pips that hardly stand out, are harder. Dice with numbers don't work.
- **Wrong score?** Tap it and fill in the right dice. "?" means that the app isn't sure.
- **Screen:** it stays on while the camera runs. Keep the phone on a charger for a long evening.
- **Offline:** when the start screen says "works without internet", it does. In Chrome's menu, choose
  _Add to Home screen_ to install it.

## Only call the scores

**Start** on the start screen only calls every throw. There are no players, turns or sips.

## Play a game

**Play a game** on the start screen keeps track of the turns, the throws that are left, which dice may
stay on the table, the Knight and the sips. Tap what the camera can't see: "I'm done", "Stuck!" and
who was pointed at. **Undo** takes back one step at a time. The game survives a reload.

The camera sees which die stayed on the table. For dice that you tap in, the app doesn't know that, so
it can't warn about them.

## Development

Needs Node 24 or newer.

```sh
npm ci
npm run dev        # local dev server
npm run check      # format, lint, types, unit tests, build
npx playwright install firefox chromium
npm run test:e2e   # end-to-end tests in Firefox and Chromium
```

## Build

`npm run build` writes a static site to `dist/`. Any static file server can host it, under any path.
Use `npm run preview -- --host` to try the build from a phone on the same network.
The camera needs HTTPS, except on `localhost`.

Set `BASE_URL` to run the end-to-end tests against a deployed site.

## Debug view

`/?debug=1` shows what the model sees, how fast it reads and how long each call took. Its button saves
the picture on the phone, to improve the model with. Nothing is sent anywhere.

## Acceptance test

`/#/test` counts 100 real throws. Every call counts as right, unless you tap that it wasn't. A call
that starts more than a second after the dice lie still counts as wrong. The results stay on the phone
until you copy them.

## Speed test

`/#/bench` measures how fast a phone runs the detector. `/#/bench?quick` only checks that it works;
its numbers mean nothing. The page needs no camera and sends nothing anywhere.

## Dice model

The model files are in `static/models/`. [training/README.md](training/README.md) explains how to
train a new one, [training/MODEL.md](training/MODEL.md) how good the current one is.

## Your own voice

[docs/RECORDING.md](docs/RECORDING.md) explains how to record the 21 calls and add them as a sound pack.
With more than one pack, the start screen has a voice picker.

## Release

Releases are built and published by GitHub Actions. Versions have no `v` prefix.

1. In a pull request, set the version with `npm version x.y.z --no-git-tag-version` and add a
   `## [x.y.z] - date` section to [CHANGELOG.md](CHANGELOG.md).
2. After merging, tag that commit on `main`: `git tag -m "x.y.z" x.y.z && git push origin x.y.z`.

The workflow runs all checks and publishes the static site as `mex-caller-x.y.z.tar.gz`, with the
changelog section as release notes. The live site follows the latest release. Never reuse a version:
a fix gets a new number. Deleting a bad release puts the previous one back.

## Licence

[AGPL-3.0](LICENSE)
