# Work on the code

At the end of this page, the app runs on your computer and all checks pass. You need [Node](https://nodejs.org) 24 or newer.

```sh
git clone https://github.com/tjallo/mex-caller.git
cd mex-caller
npm ci
npm run dev
```

## Commands

| Command            | What it does                                           |
| ------------------ | ------------------------------------------------------ |
| `npm run dev`      | Starts the app and reloads it after every change       |
| `npm run check`    | Format, lint, types, sound packs, unit tests and build |
| `npm run test:e2e` | Tests the built app in Firefox and Chromium            |
| `npm run build`    | Writes the static site to `apps/web/dist/`             |

Install the test browsers once with `npx playwright install firefox chromium`. Set `BASE_URL` to run the browser tests against a site that is already online.

## Try it on a phone

The camera needs HTTPS, except on `localhost`. With a USB cable and `adb`, the phone can use your computer as its own `localhost`:

```sh
npm run build
npm run preview
adb reverse tcp:4173 tcp:4173
```

Then open `http://localhost:4173` on the phone.

## Where things are

| Folder                      | What it holds                                                      |
| --------------------------- | ------------------------------------------------------------------ |
| `apps/web/src/lib/scoring`  | From two numbers to a score                                        |
| `apps/web/src/lib/throws`   | Decides [when a throw counts](../how-it-works#when-a-throw-counts) |
| `apps/web/src/lib/game`     | The [rules](../reference/rules), undo and corrections              |
| `apps/web/src/lib/detector` | Runs the [dice model](../reference/model) in a worker              |
| `apps/web/src/lib/camera`   | Camera, lenses and zoom                                            |
| `apps/web/src/lib/live`     | Connects camera, model and throw detector                          |
| `apps/web/src/lib/audio`    | [Sound packs](../reference/sound-packs) and playing them           |
| `apps/web/src/play`         | The screens                                                        |
| `training`                  | Python scripts for the data and the [training](./train-a-model)    |
| `docs`                      | This site                                                          |

`scoring`, `throws` and `game` are pure: they don't use the browser or the clock. The time is an argument. That is why the tests can play hours of dice in a second.

## This site

The docs are a separate project, so they don't add anything to the app:

```sh
cd docs
npm ci
npm run dev
```

`npm run build` also checks every link. A change on `main` goes online by itself.
