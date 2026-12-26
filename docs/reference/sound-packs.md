# Sound packs

A sound pack is a folder in `apps/web/static/sounds/` with a `manifest.json`, the clips and a `SOURCE.md` that says where the voice comes from. The [import script](../guides/own-voice) makes all of this for you.

## Manifest

This one is shortened. A real manifest has all [21 calls](#the-21-calls).

```json
{
  "id": "nl-mine",
  "name": "Nederlands",
  "language": "nl",
  "license": "CC-BY-4.0",
  "calls": {
    "21": ["21-a.mp3", "21-b.mp3"],
    "54": ["54-a.mp3"]
  }
}
```

| Field      | Meaning                                                                                                            |
| ---------- | ------------------------------------------------------------------------------------------------------------------ |
| `id`       | The same as the name of the folder                                                                                 |
| `name`     | What the voice picker shows                                                                                        |
| `language` | Language code                                                                                                      |
| `license`  | Licence of the recordings                                                                                          |
| `calls`    | One or more clips for every call. With several, the app picks one at random, and never the same one twice in a row |

## List of packs

`apps/web/static/sounds/packs.json` lists the `id` and `name` of every pack. The first one is the standard voice. The voice picker appears with two or more.

## The 21 calls

| Kind                                      | Keys                                                                         |
| ----------------------------------------- | ---------------------------------------------------------------------------- |
| [Mex](./rules#scores)                     | `21`                                                                         |
| Doubles                                   | `100`, `200`, `300`, `400`, `500`, `600`                                     |
| Other scores                              | `32`, `41`, `42`, `43`, `51`, `52`, `53`, `54`, `61`, `62`, `63`, `64`, `65` |
| [Point](./rules#point-3-1), without score | `31`                                                                         |

## Check

`npm run validate:sounds` reports missing calls, unknown files and packs that are not in the list.
