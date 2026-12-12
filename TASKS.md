# Tasks — `pixel-enemy-engine`

## Completed

- [x] Implement zero-dependency SDF rasterizer, dual-buffer compositor, and 1px outline pass (`src/engine.js`)
- [x] Implement analytical 2-bone IK, Verlet cape chain, and xorshift32 RNG (`src/math.js`)
- [x] Implement 3D spine projection and depth-sorted ring drawing (`src/rig3d.js`)
- [x] Implement pure Node.js PNG encoder with integer scaling (`src/png.js`)
- [x] Build enemies: `void-stalker`, `abyss-reaver`, `sandworm` (`src/enemies/*.js`)
- [x] Add bilingual visual descriptions, searchable tags, and `out/catalog.json` (`src/render.js`)
- [x] Build standalone HTML frame player (`src/build-player.js` -> `out/player.html`)
- [x] Publish public GitHub repository (`halilogia/pixel-enemy-engine`)
- [x] Switch license to GNU GPL-3.0 and add full documentation suite (`ARCHITECTURE.md`, `DESIGN.md`, `KNOWLEDGE.md`, `TASKS.md`, `ROADMAP.md`, `CHANGELOG.md`)

## Backlog

- [ ] Include `sandworm` in `src/build-player.js` alongside `abyss-reaver` and `void-stalker`
- [ ] Add CLI flag `--all` to `src/render.js` to render every enemy in `REGISTRY` in one command
- [ ] Add automated smoke tests verifying frame dimensions, non-empty alpha, and valid Aseprite JSON schema
