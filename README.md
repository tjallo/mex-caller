# mex-caller

A web app that watches two dice through a phone camera and shouts the score like a darts caller.

Work in progress. Everything runs on the device: no backend, no accounts, no analytics.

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

## Speed test

`/#/bench` measures how fast a phone runs the detector. `/#/bench?quick` only checks that it works;
its numbers mean nothing. The page needs no camera and sends nothing anywhere.

## Dice model

The model files are in `static/models/`. [training/README.md](training/README.md) explains how to
train a new one, [training/MODEL.md](training/MODEL.md) how good the current one is.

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
