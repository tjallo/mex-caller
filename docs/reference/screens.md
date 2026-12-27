# Screens and addresses

All addresses start with `https://mex.tjalle.nl`, or with the address of [your own server](../guides/self-host).

| Address       | What it is                                                                 |
| ------------- | -------------------------------------------------------------------------- |
| `/`           | The app                                                                    |
| `/?debug=1`   | The app with the [debug view](#debug-view)                                 |
| `/#/test`     | [Acceptance test](../guides/acceptance-test) with 100 throws               |
| `/#/rules`    | The [rules](./rules), short                                                |
| `/#/licences` | Who made the parts of the app, and their licences                          |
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
| **Rules**             | The [rules](./rules) on two phone screens                                               |
| **Licences**          | The licence of the app and of everything in it that others made                         |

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

| Part                    | What it does                                                                                                                               |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| The score               | Tap it to [correct it](../how-it-works#correcting-a-score)                                                                                 |
| A large name            | The next player, who has not thrown yet                                                                                                    |
| Top left                | The round, and how far the game is if you chose when it ends. Below it, how many sips the loser drinks. That number doubles with every mex |
| Red banner              | Who drinks for this throw                                                                                                                  |
| Yellow strip            | Whose turn it is, how many throws are left, what to do, and with which score you can stop                                                  |
| The players             | In the order in which they throw this round. The shield is the Knight. **lowest** is who would lose now                                    |
| The table after a round | The score of each player, their sips in this round and their total. Next to the camera image: why somebody lost                            |
| The camera picture      | Tap it to aim again                                                                                                                        |
| **Enter dice**          | Tap two dice, as a new throw or to correct the last one. Without a camera, the dice are always there                                       |
| Phone at the top        | Shows the QR code. Yellow with a number when remotes are connected. It says so while one shows the camera                                  |
| Camera at the top       | Only on a remote: shows or hides the camera of the main phone                                                                              |
| Loudspeaker             | Mutes the calls. The app remembers it                                                                                                      |
| Menu                    | [**Change players**](./rules#joining-and-leaving) after a round, [**Who drank what?**](#who-drank-what), **Rules** and **End the game**    |
| **Play a game**         | Starts a game. Only there while you play without one                                                                                       |

## Who drank what?

After **End the game** on every phone, and during a game from the menu, or with the button between rounds.

| Part                    | Meaning                                                              |
| ----------------------- | -------------------------------------------------------------------- |
| The players             | Their sips in this game, also of those who left. Most sips first     |
| Most mexes              | Who threw mex most often                                             |
| Longest Knight          | Who was the Knight during the most turns, of anybody                 |
| Worst round             | The round that cost its loser the most sips                          |
| Most this evening       | From the second game: who drank the most in all games of the evening |
| **Rematch**             | The same players, from zero. Only after the game                     |
| **Share as a picture**  | Makes a picture of this overview on your phone                       |
| **Start a new evening** | The next game counts from zero. Only after the second game           |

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
