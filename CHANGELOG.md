# Changelog

All notable changes are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [semantic versioning](https://semver.org/).

## [Unreleased]

## [0.10.0] - 2026-12-27

### Added

- The app adds up the sips of a whole evening. From the second game, **Who drank what?** shows this game and the evening next to each other, also in the shared picture. A new evening starts after a pause of 12 hours, or with **Start a new evening**.

## [0.9.0] - 2026-12-27

### Added

- Choose when a game ends: after 5, 10 or 20 rounds, or when someone has 20 sips. Without a choice it goes on until you stop it, as before.

## [0.8.0] - 2026-12-27

### Added

- The rules of Mexxen in the app, on two phone screens. In the menu during a game, and linked from the start screen.
- A **Who drank what?** button between rounds.

### Fixed

- A panel that was open when another phone ended the game no longer comes back in the next game.

## [0.7.0] - 2026-12-27

### Added

- After each round, a table shows everyone's score, their sips in that round and their total, and why somebody lost.

### Changed

- The screen says more about the game: how many throws you have left, with which score you can stop, who has the lowest score so far, how many sips are at stake, and why the Knight drinks.

### Fixed

- When the loser of a round was removed from the game, the result no longer showed a name.

## [0.6.0] - 2026-12-27

### Added

- **Who drank what?** When a game ends, every phone shows the sips of each player, the most mexes, the longest Knight and the worst round. During a game it is in the menu.
- Share that overview as a picture.
- **Rematch** starts again with the same players. The last loser begins.
- A **Licences** page, linked from the start screen, with everything in the app that others made and a link to the source code.

## [0.5.0] - 2026-12-27

### Added

- A remote is now a real scoreboard: on a tablet or laptop it fills the screen, to be read from across the room.
- A step to aim the camera, with a large picture. It closes by itself on the first throw. Tap the small picture to aim again.
- A red banner says who drinks, and the round ends with the loser in large letters.

### Changed

- A new design for all screens, in the style of a darts scoreboard. On a phone held upright, nothing scrolls out of view during play.
- The start screen offers **Just call scores** (it was "Start") and **Play a game**.
- The dice buttons are behind **Enter dice**, or a tap on the score. Without a camera they are always there.
- **Change players** and **End the game** are in the menu.
- The players are listed in the order in which they throw this round.

## [0.4.0] - 2026-12-26

### Added

- Remote control: scan a QR code with another phone to see and control everything from there. Up to four phones, with or without a game.
- A remote can show the picture of the camera, to aim a phone that stands out of reach. The picture only goes directly from phone to phone.
- Players can join, leave and change seats between rounds.
- "Play a game" is also on the play screen.
- For your own server: a small service that brings the phones together, and an example `compose.yml`. The app still works without it.

### Changed

- The code is now a monorepo. The app is in `apps/web`.

## [0.3.0] - 2026-12-24

### Added

- Game mode for two or more players: turns, throws left, dice that may be kept, point, stuck, the Knight, mexes and sips.
- The start screen says which button only calls the scores, and which one plays a game.
- Several takes per call, picked at random, and a voice picker once there is a second voice. `docs/RECORDING.md` explains how to add your own.
- Undo, and a game that survives a reload. Correcting a score also corrects the game.

### Fixed

- After filling in a "?" by hand, the camera no longer calls the same dice again.

## [0.2.0] - 2026-12-24

Version 0.1.0 was never published.

### Added

- The app reads two real dice through the camera and shouts the score, once per throw. Dice that stay on the table are fine.
- Choice of lens and zoom, remembered for next time.
- It shows "?" and stays silent when it can't read the dice, or sees more than two.
- Tap the score to correct it.
- Debug view at `/?debug=1`: what the model sees, its speed, the delay of each call, and a button that saves the picture on the phone.
- Works without internet after the first visit, and can be installed on the home screen. A new version starts the next time the app is opened, never during use.
- Mute button.
- The screen stays on while the camera runs.
- Acceptance test at `/#/test`: counts 100 real throws and copies a summary.

### Changed

- The speed test measures the dice model, and also what heat does to the GPU.
- Much larger score, and a layout for a phone on its side.
- The camera comes back by itself after another app used it, or after locking the phone.

## [0.0.2] - 2026-12-24

### Added

- Speed test at `/#/bench`: measures how fast this phone reads camera frames, before and after a 3-minute run, with a button to copy the results.

## [0.0.1] - 2026-12-24

### Added

- Soundboard: tap two dice and hear the call, for all 21 combinations.
- English placeholder voice. It says "Twenty-one!" for 2-1, while the screen shows "MEX!".
- The start screen shows the version.
