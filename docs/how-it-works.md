# How it works

You throw two dice in a noisy room, and someone has to read them, work out the score and shout it. mex-caller does that part. It has to be fast, it must not call a throw twice, and it should rather say nothing than something wrong.

## Reading the dice

The camera sees much more than the dice: hands, glasses, a tablecloth. The app reads only the **throwing area**, the yellow square in the middle of the picture.

Several times per second, a small [dice model](./reference/model) looks at that square. For every die it gives the number on top, the place, and how sure it is. The model runs on the phone itself.

From straight above, the camera sees only the top of each die. From a low angle it also sees the sides, and may read a side as another die. That is why [the phone must look down](./guides/set-up-the-phone#look-straight-down).

## When a throw counts

Rolling dice show a different number in every picture. The app therefore waits until exactly two dice have been **lying still** for half a second, with the same clear numbers all that time. Then the throw counts, and you hear it once.

After that the app stays silent for as long as the dice lie there. Pushing a die a little doesn't change that.

## When it is not sure

A wrong shout is worse than none. When two dice lie still but the numbers aren't clear, the app shows **?** and stays silent. You can then tap the dice in yourself, or move them a little.

With more than two dice in the throwing area, the app says so and waits.

## Keeping a die

In Mexxen you may leave a 1 or a 2 on the table and throw only the other die. The app can't wait for an empty table, so it follows each die separately.

When a die is picked up or covered, the app waits until two dice lie still again, and compares them with the last throw:

- A die lies somewhere else or shows another number: that is **a new throw**. It is called, even if the score is the same.
- Both dice lie where they were: a hand passed over them. The app stays silent.

::: details Known limit
If both dice are out of sight for more than a second, the app assumes that they were thrown, for example with a cup. A hand that covers both dice that long causes a second call.
:::

## Correcting a score

When the app reads a die wrongly, tap the score and then the right dice. The right score is called, and it stays until the next throw. In a game, the last throw is replaced, and turns and sips are worked out again.

## The remote control

The main phone is in charge: it has the game, the camera and the sound. A [remote](./start/remote-control) sends what you tap, and gets the new score back. If two people tap at the same moment, the second tap is refused, so a turn never ends twice.

The QR code holds a secret that the server never gets. The phones use it to encrypt what they say to each other:

1. Both phones connect to the server, which passes on messages that it can't read. The remote already works now.
2. Through it, the phones tell each other where they can be reached, and try to connect directly.
3. If that works, everything goes directly from phone to phone. If not, taps and scores keep going through the server, but the picture of the camera is not available.

## Playing without internet

A pub cellar has no signal. At the first visit, the app saves itself on the phone: the page, the model and the sounds. The start screen shows **works without internet** once that is done.

A new version is also downloaded in the background. It starts the next time you open the app, never during a game.
