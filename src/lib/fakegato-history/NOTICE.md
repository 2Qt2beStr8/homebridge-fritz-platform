# fakegato-history (vendored)

This directory contains a copy of [fakegato-history](https://github.com/simont77/fakegato-history)
v0.6.7 by simont77, licensed under the MIT license (see `LICENSE`).

## Changes compared to upstream

- Removed the Google Drive storage backend (`lib/googleDrive.js`, `quickstartGoogleDrive.js`)
  and every code path that used it. This plugin only uses the `fs` storage, and dropping the
  backend removes the large `googleapis` dependency tree.
- Removed the timer (`fakegato-timer.js`), the types `weather`, `room2`, `switch`, `aqua` and `custom` and
  `lib/uuid.js`. This plugin writes its entries itself and only uses `energy`, `room`, `door`, `motion` and `thermo`.
- `addWriter` no longer blocks the writer queue when an unsupported storage type is requested.
- An empty history file (for example after a power failure) starts a new history. Before, the
  service was never ready and repeated every entry forever.
- `getInitialTime` returns the current time until the history is loaded, not `undefined`.

The file format and the storage location of the history files are unchanged, so existing
history data keeps working.
