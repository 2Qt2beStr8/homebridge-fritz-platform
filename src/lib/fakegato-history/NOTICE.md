# fakegato-history (vendored)

This directory contains a copy of [fakegato-history](https://github.com/simont77/fakegato-history)
v0.6.7 by simont77, licensed under the MIT license (see `LICENSE`).

## Changes compared to upstream

- Removed the Google Drive storage backend (`lib/googleDrive.js`, `quickstartGoogleDrive.js`)
  and every code path that used it. This plugin only uses the `fs` storage, and dropping the
  backend removes the large `googleapis` dependency tree.
- `addWriter` no longer blocks the writer queue when an unsupported storage type is requested.

The file format and the storage location of the history files are unchanged, so existing
history data keeps working.
