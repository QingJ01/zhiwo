# Pi Durable for Zhiwo Desktop

This private workspace package ships the Pi Durable harness, its SQLite and memory stores, and the Pi AI types and stream primitives used by the desktop ask worker. The app supplies its model transport and tools. Ordinary install and build use the committed ESM and declaration files in `runtime/`.

Call `supportsPiRuntime()` from `@zhiwo/pi-runtime/host` in the worker before importing `@zhiwo/pi-runtime`. The check uses the worker’s embedded Node version and built-in SQLite. Pi 1.7.0 requires Node 22.19.0 or newer. The desktop can fall back to its text path on older hosts.

- `npm run pi-runtime:update` extracts the five fixed releases from the public npm registry, checks each SHA-512, and regenerates the distribution. The update command uses `tar` and downloads the pinned upstream license.
- `npm run pi-runtime:verify` checks the committed files, contributor metadata, ESM imports, declarations and workspace lockfile offline.
- `npm run pi-runtime:verify -- --asar /path/to/app.asar` also checks the finished Electron app's module tree and the bytes it ships.
- `npm run pi-runtime:reproduce` repeats the build and compares every generated file byte for byte.

The release pins are in `upstream.json`. The generated contributor paths and artifact hashes are in `runtime/manifest.json`. The generator spells two Pi auth-helper imports as explicit Node built-ins and uses generic stream options in the declaration bundle for the app’s custom transport. The included Pi and TypeBox code is covered by the notices in `runtime/THIRD_PARTY_NOTICES.txt`.
