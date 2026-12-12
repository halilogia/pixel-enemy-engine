# Roadmap — `pixel-enemy-engine`

## v0.1.x — Core Stability & Tooling
- Add `sandworm` support to `out/player.html` (`src/build-player.js`).
- Add `node src/render.js --all` and `--out <dir>` CLI options.
- Add zero-dependency Node test runner (`node --test`) checks for all registered enemies.

## v0.2.0 — Multi-Direction & Hurt/Death Animations
- Add `hurt` and `death` animation tags across `void-stalker` and `abyss-reaver`.
- Expand 8-direction `rig3d.js` support with optional specular normal-map export (`*_normal.png`) for dynamic 2D lighting in Godot/Unity.

## v0.3.0 — Enemy Archetype Expansion
- Add winged/flying and multi-legged (arachnid IK) enemy templates.
- Support palette-swap presets via CLI (`--palette <name>`) without duplicating geometry code.
