# Host it yourself

At the end of this page, your own server serves the app. It is a folder with static files, so any web server will do. There is no database. Only the [remote control](#the-remote-control) needs a small service next to it.

1. Download `mex-caller-x.y.z.tar.gz` from the [latest release](https://github.com/tjallo/mex-caller/releases/latest).
2. Unpack it into the folder that your web server serves:

   ```sh
   mkdir -p /srv/www/mex
   tar -xzf mex-caller-*.tar.gz -C /srv/www/mex
   ```

3. Serve that folder over **HTTPS**. Browsers only allow the camera on a secure connection. A sub-folder of a site works too.

With [Caddy](https://caddyserver.com), this is enough:

```txt
mex.example.com {
    root * /srv/www/mex
    encode zstd gzip
    file_server
    header Cache-Control "no-cache"
}
```

`no-cache` lets the browser ask for a new version every time. The app keeps its own copy, so this costs nothing during a game.

## A strict security policy

The app loads nothing from other sites. It works with this policy:

```txt
Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
```

`wasm-unsafe-eval` is needed to run the dice model.

## The remote control

Without this part the app works, but [other phones](../start/remote-control) can't connect.

Two small containers bring the phones together. They store nothing. The `compose.yml` in the repository starts both:

- **signal** passes encrypted messages between the phones.
- **stun** tells a phone its own public address, so that phones on different networks can find each other.

1. Get the file, and change `stun.example.com` in it to the name of your server:

   ```sh
   curl -O https://raw.githubusercontent.com/tjallo/mex-caller/main/compose.yml
   docker compose up -d
   ```

2. Let the web server pass on `/signal`. With Caddy, use this instead of the line `file_server`:

   ```txt
   handle /signal {
       reverse_proxy 127.0.0.1:8787
   }
   handle {
       file_server
   }
   ```

3. Open **UDP port 3478** in the firewall, and forward it on your router if there is one. The name must lead straight to your server, not through a proxy like that of Cloudflare.

Phones on the same Wi-Fi also connect without the **stun** part.

| Setting of `signal` | Meaning                                                          | Standard            |
| ------------------- | ---------------------------------------------------------------- | ------------------- |
| `STUN_URLS`         | Addresses like `stun:stun.example.com:3478`, separated by commas | none                |
| `HOST`, `PORT`      | Where it listens                                                 | `127.0.0.1`, `8787` |

`turn:` addresses are refused, because the picture of the camera must not go through a server.

The web server must send the header `X-Forwarded-For`, as Caddy does. The service uses it to limit the number of phones per address.
