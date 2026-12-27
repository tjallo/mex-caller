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

| Part                  | What it does                                                                            |
| --------------------- | --------------------------------------------------------------------------------------- |
| **Just call scores**  | [Only calls the scores](../start/call-scores)                                           |
| **Play a game**       | [Game with players](../start/play-a-game). It says **New game** if you have a saved one |
| **Continue the game** | Goes on with the saved game. Only there if you have one                                 |
| **Voice**             | Chooses the [sound pack](./sound-packs). Only there with two or more                    |
| **Connect a remote**  | Shows the QR code for [another phone](../start/remote-control)                          |
| Version               | The version, and whether the app [works without internet](../guides/offline)            |

## Aim the camera

Only on the main phone, after every start. Throws already count.

| Part                 | What it does                                                        |
| -------------------- | ------------------------------------------------------------------- |
| The yellow square    | The [throwing area](../how-it-works#reading-the-dice)               |
| **Lens**, **Zoom**   | Only there if your phone supports it. The app remembers your choice |
| **Connect a remote** | Shows the QR code, or how many phones are connected                 |
| **Ready**            | Goes to the play screen. The first throw does that too              |

## Play screen

A phone shows everything below each other. A tablet or laptop has the score on the left, and the players and buttons on the right.

| Part               | What it does                                                                                              |
| ------------------ | --------------------------------------------------------------------------------------------------------- |
| The score          | Tap it to [correct it](../how-it-works#correcting-a-score)                                                |
| A large name       | The next player, who has not thrown yet. After a round: who drinks                                        |
| Red banner         | Who drinks for this throw                                                                                 |
| Yellow strip       | Whose turn it is, which throw, and what to do                                                             |
| The players        | In the order in which they throw this round. The shield is the Knight                                     |
| The camera picture | Tap it to aim again                                                                                       |
| **Enter dice**     | Tap two dice, as a new throw or to correct the last one. Without a camera, the dice are always there      |
| Phone at the top   | Shows the QR code. Yellow with a number when remotes are connected. It says so while one shows the camera |
| Camera at the top  | Only on a remote: shows or hides the camera of the main phone                                             |
| Loudspeaker        | Mutes the calls. The app remembers it                                                                     |
| Menu               | [**Change players**](./rules#joining-and-leaving) after a round, and **End the game**                     |
| **Play a game**    | Starts a game. Only there while you play without one                                                      |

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
