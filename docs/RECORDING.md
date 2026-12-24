# Record your own caller

You need 21 calls. A phone's voice recorder in a quiet room with soft furniture is good enough.

## How to record

1. Hold the phone about 20 cm from your mouth, slightly to the side.
2. Make **one file per call**, and shout it like a darts caller. Leave about half a second of silence
   before and after. The script cuts that off.
3. Record two or three takes of each call if you can. The app picks one at random, and never the same
   one twice in a row.
4. Keep it under two seconds, except for mex. That one may be long, and should be the wildest.

Use your own voice, or that of someone who agrees that the recording becomes public under the licence
that you choose. Never imitate a real caller with voice cloning.

## File names

The call, a dash, and a letter for the take: `54-a.m4a`, `54-b.m4a`. Any audio format works.

| File  | English        | Dutch          |
| ----- | -------------- | -------------- |
| `21`  | MEX!           | MEX!           |
| `31`  | Thirty-one!    | Eenendertig!   |
| `32`  | Thirty-two!    | Tweeëndertig!  |
| `41`  | Forty-one!     | Eenenveertig!  |
| `42`  | Forty-two!     | Tweeënveertig! |
| `43`  | Forty-three!   | Drieënveertig! |
| `51`  | Fifty-one!     | Eenenvijftig!  |
| `52`  | Fifty-two!     | Tweeënvijftig! |
| `53`  | Fifty-three!   | Drieënvijftig! |
| `54`  | Fifty-four!    | Vierenvijftig! |
| `61`  | Sixty-one!     | Eenenzestig!   |
| `62`  | Sixty-two!     | Tweeënzestig!  |
| `63`  | Sixty-three!   | Drieënzestig!  |
| `64`  | Sixty-four!    | Vierenzestig!  |
| `65`  | Sixty-five!    | Vijfenzestig!  |
| `100` | One hundred!   | Honderd!       |
| `200` | Two hundred!   | Tweehonderd!   |
| `300` | Three hundred! | Driehonderd!   |
| `400` | Four hundred!  | Vierhonderd!   |
| `500` | Five hundred!  | Vijfhonderd!   |
| `600` | Six hundred!   | Zeshonderd!    |

## Import

Put the files in one folder and run, with [ffmpeg](https://ffmpeg.org) installed:

```sh
node scripts/import-recordings.ts ~/recordings nl-mine "Nederlands" nl CC-BY-4.0
```

The arguments are the folder, an id for the pack, the name that the app shows, the language and the
licence. The script cuts off the silence, makes all calls equally loud, converts them, and adds the
pack to the voice picker on the start screen. It says which calls are missing, and then changes
nothing.

Listen to the result with `npm run dev`. Then write in `static/sounds/<id>/SOURCE.md` who the voice is.
