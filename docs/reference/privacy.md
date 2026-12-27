# Privacy

**No picture goes to a server.** The dice are read on the phone itself. Only when you connect a [remote](../start/remote-control) can that phone show the picture of the camera.

- There is no account, no tracking and no advertising.
- The app loads files only from its own address. While you play without a remote, it uses no internet at all.
- The app uses the camera, but not the microphone.
- The camera stops when you switch to another app or lock the phone.

## What stays on your phone

The browser stores these for the app: the app itself, your choice of lens, zoom, voice and mute, the current game with the names of the players, the names and sips of the last evening, the secret of the remotes for at most 12 hours, and the count of the acceptance test. [Clearing the site's data](../guides/offline#remove-it) removes all of it.

A picture is only saved when you tap **Save this picture on my phone** in the [debug view](./screens#debug-view). It goes to the downloads folder of your phone.

The picture of **Share as a picture** holds the names and sips of the players. It is made on your phone, and only goes where you send it.

## With a remote

A phone can only connect with the secret in the QR code.

- **The picture of the camera** goes directly from phone to phone, encrypted, and never through a server. It is only sent while a remote shows it, and the main phone then says **Camera is being viewed**. One remote at a time can see it.
- **The game**, with the names of the players, also goes directly from phone to phone. If that is not possible, it goes through the server, which can't read it: the key is only in the QR code.
- **Your address:** connected phones know each other's IP address. The server sees the IP addresses of the phones too, needs them to connect the phones, and doesn't keep them.

**Disconnect all** on the main phone ends it. The QR code then no longer works.

## What the server sees

Your browser asks the server for the app's files, as with any website. That includes your IP address. mex.tjalle.nl keeps no log of these requests.
