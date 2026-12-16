# Releasing

1. Set the new version in `package.json` (and `package-lock.json`) and add an entry to `CHANGELOG.md`.
2. Merge to `master`, wait for a green CI.
3. On GitHub: **Releases → Draft a new release**, create the tag `v<version>` (for example `v6.2.0`), publish.
4. The workflow *Stage release on npm* runs the tests and stages the version on npm.
   Nothing is public yet.
5. Approve the staged version with two-factor authentication:
   npmjs.com → package page → **Staged Packages** → **Approve**
   (or `npm stage approve <stage-id>`; `npm stage list` shows the id).

The `NPM_TOKEN` repository secret needs a granular token with *Read and write (stage only)*.
