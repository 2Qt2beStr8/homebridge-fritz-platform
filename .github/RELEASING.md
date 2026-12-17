# Releasing

1. Set the new version in `package.json` (and `package-lock.json`) and add an entry to `CHANGELOG.md`.
2. Merge to `master`, wait for a green CI.
3. On GitHub: **Releases → Draft a new release**, create the tag `v<version>` (for example `v6.2.0`), publish.
4. The workflow *Stage release on npm* runs the tests and stages the version on npm.
   Nothing is public yet.
5. Approve the staged version with two-factor authentication:
   npmjs.com → package page → **Staged Packages** → **Approve**
   (or `npm stage approve <stage-id>`; `npm stage list` shows the id).

Authentication uses npm Trusted Publishing (GitHub Actions, repository `2Qt2beStr8/homebridge-fritz-platform`, workflow `publish.yml`), configured in the npm package settings. No token is stored in GitHub.

If the release description is left empty, the workflow `release-notes.yml` fills it automatically with GitHub's generated notes (Homebridge shows this text when the plugin is updated).

## Test versions (beta)

A version with a hyphen, for example `6.4.0-beta.1`, is published under the npm tag `beta`.
`latest` (the stable version everyone receives) does not change.

1. Set `version` in `package.json` (and `package-lock.json`) to e.g. `6.4.0-beta.1`.
2. Create the GitHub release with tag `v6.4.0-beta.1` and tick **Set as a pre-release**.
3. Approve the staged package on npmjs.com as usual.
4. Install in Homebridge: Plugins -> the plugin -> Install Alternate Version -> choose the beta.
   Go back to the stable version the same way.
