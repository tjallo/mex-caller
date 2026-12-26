# Screens and addresses

All addresses start with `https://mex.tjalle.nl`, or with the address of [your own server](../guides/self-host).

| Address       | What it is                                                                 |
| ------------- | -------------------------------------------------------------------------- |
| `/`           | The app                                                                    |
| `/?debug=1`   | The app with the [debug view](#debug-view)                                 |
| `/#/test`     | [Acceptance test](../guides/acceptance-test) with 100 throws               |
| `/#/bench`    | [Speed test](#speed-test)                                                  |
| `/#/remote/…` | A [remote](../start/remote-control). The rest of the address is the secret |

## Start screen

| Part                  | What it does                                                                 |
| --------------------- | ---------------------------------------------------------------------------- |
| **Start**             | [Only calls the scores](../start/call-scores)                                |
| **Play a game**       | [Game with players](../start/play-a-game)                                    |
| **Continue the game** | Goes on with the saved game. Only there if you have one                      |
| **Voice**             | Chooses the [sound pack](./sound-packs). Only there with two or more         |
| **Connect a remote**  | Shows the QR code for [another phone](../start/remote-control)               |
| Version               | The version, and whether the app [works without internet](../guides/offline) |

## Play screen

| Part                 | What it does                                                                           |
| -------------------- | -------------------------------------------------------------------------------------- |
| **Sound on**         | Mutes the calls. The app remembers it                                                  |
| **Connect a remote** | Shows the QR code, or how many phones are connected. Yellow while one shows the camera |
| **Play a game**      | Starts a game. Only there while you play without one                                   |
| **Change players**   | [Joining and leaving](./rules#joining-and-leaving). Only there after a round           |
| The score            | Tap it to [correct it](../how-it-works#correcting-a-score)                             |
| The yellow square    | The [throwing area](../how-it-works#reading-the-dice)                                  |
| **Lens**, **Zoom**   | Only there if your phone supports it. The app remembers your choice                    |
| Six dice             | Tap two to fill in a throw by hand                                                     |

## Debug view

<img class="phone" src="/debug.png" alt="The debug view with a green box around each die">

| Part                              | Meaning                                                                                         |
| --------------------------------- | ----------------------------------------------------------------------------------------------- |
| Green boxes                       | The dice that the model sees, with the number and how sure it is                                |
| Reads with                        | The graphics chip (GPU) or the processor (CPU), and the size of the picture                     |
| Readings per second               | At most 10. Five or more is good                                                                |
| Time per reading                  | From camera picture to numbers                                                                  |
| State                             | `watching`: waits for a throw. `called`: was called. `checking`: a die was picked up or covered |
| Delay of the last calls           | From lying still to the sound. The target is less than a second                                 |
| **Save this picture on my phone** | Saves the throwing area as a photo. It is not sent anywhere                                     |

## Speed test

Measures how fast the phone reads pictures, before and after three minutes of hard work. It takes about five minutes and needs no camera. Unplug the charger, close other apps, and tap **Copy results** at the end.

`/#/bench?quick` only checks that everything runs. Its numbers mean nothing.
