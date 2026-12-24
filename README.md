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
The camera (later milestones) will need HTTPS.

Set `BASE_URL` to run the end-to-end tests against a deployed site.

## Licence

[AGPL-3.0](LICENSE)
