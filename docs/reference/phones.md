# Phones and browsers

| Phone and browser | Works                                                                            |
| ----------------- | -------------------------------------------------------------------------------- |
| Android, Chrome   | **Yes, best choice.** Uses the graphics chip                                     |
| Android, Firefox  | Yes, with the processor. Uses a smaller picture, so it sees small dice less well |
| iPhone            | Not tested                                                                       |
| Computer          | Yes, with a webcam. Made for testing                                             |

The app chooses by itself. If the graphics chip is missing or fails, it goes on with the processor.

## Speed

Measured on 2026-12-24 on one Android phone, with a general model of the same size. Milliseconds per picture:

| Picture | Chrome, graphics chip | Chrome, processor, warm phone | Firefox, processor, warm phone |
| ------- | --------------------- | ----------------------------- | ------------------------------ |
| 416 px  | 86                    | 159                           | 96                             |
| 640 px  | 114                   | 333                           | 213                            |

The app uses 640 px with the graphics chip and 416 px with the processor. The [speed test](./screens#speed-test) measures your own phone.

## What the browser must support

- WebAssembly and web workers
- Camera access, which needs HTTPS
- Optional: WebGPU for speed, a screen lock so the screen stays on, and lens and zoom control
