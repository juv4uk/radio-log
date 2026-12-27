# Third-party notices

This file records third-party components that are directly included in or bundled with this repository. It is not a complete inventory of every transitive npm, Rust, Tauri, operating-system, or build-time dependency.

## ft8js

- **Component:** `ft8js` 0.0.3 (resolved version in `package-lock.json`).
- **Purpose:** FT8 encode/decode functionality used by the radio log.
- **Declared license:** MIT (npm package metadata).
- **Upstream project:** https://github.com/e04/ft8js
- **Attribution:** the upstream package identifies its author as `e04`; retain the upstream project and package notices when redistributing.

The upstream `ft8js` repository includes `ft8_lib` as a Git submodule. Its source repository publishes an MIT license with this notice:

> MIT License — Copyright (c) 2018 Kārlis Goba.

- **Submodule source:** https://github.com/kgoba/ft8_lib
- **License text:** https://github.com/kgoba/ft8_lib/blob/master/LICENSE

The `ft8_lib` copyright notice and MIT permission notice must be retained in copies or substantial portions of that library. The `ft8js` package metadata also declares MIT; consult the upstream package for its complete terms and notices.

## Removed starter artwork

The unused `static/svelte.svg`, `static/tauri.svg`, and `static/vite.svg` starter assets were removed from this branch because the application does not reference them. The repository now keeps its own `brand-icon.svg` and application icons instead.
