# Publish a release

At the end of this page, a new version is on GitHub and on [mex.tjalle.nl](https://mex.tjalle.nl). Versions have no `v` in front.

1. In a pull request, set the version:

   ```sh
   npm version x.y.z --no-git-tag-version
   ```

2. In the same pull request, add a section `## [x.y.z] - date` to [`CHANGELOG.md`](https://github.com/tjallo/mex-caller/blob/main/CHANGELOG.md). It becomes the text of the release.
3. Merge the pull request, and tag that commit on `main`:

   ```sh
   git tag -m "x.y.z" x.y.z
   git push origin x.y.z
   ```

GitHub then runs all checks, builds the site and publishes `mex-caller-x.y.z.tar.gz`. The server follows the latest release by itself. The service for [remotes](./self-host#the-remote-control) goes to `ghcr.io/tjallo/mex-caller-server`.

## When something goes wrong

- **The checks fail:** nothing is published. Fix it and use the next number. A version number is never used twice.
- **The release is bad:** delete it on GitHub. The server goes back to the release before.
