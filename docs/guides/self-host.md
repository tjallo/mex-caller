# Host it yourself

At the end of this page, your own server serves the app. It is a folder with static files, so any web server will do. There is no database and no back end.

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
