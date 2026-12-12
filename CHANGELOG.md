# Changelog — `pixel-enemy-engine`

All notable changes to this project will be documented in this file.

## [0.1.1] - 2026-12-12

### Changed
- Relicensed project from MIT to **GNU General Public License v3.0 (GPL-3.0)** (`LICENSE`, `package.json`, `README.md`).

### Added
- Added project documentation suite: `ARCHITECTURE.md`, `DESIGN.md`, `KNOWLEDGE.md`, `TASKS.md`, `ROADMAP.md`, and `CHANGELOG.md`.

## [0.1.0] - 2026-12-12

### Added
- Initial public release of `pixel-enemy-engine` (`halilogia/pixel-enemy-engine`).
- Zero-dependency software rasterizer (`src/engine.js`), PNG encoder (`src/png.js`), 3D spine rig (`src/rig3d.js`), and IK/Verlet math utilities (`src/math.js`).
- Three procedural enemies: `void-stalker` (64×64), `abyss-reaver` (64×64), and `sandworm` (48×62).
- Aseprite JSON export, 4× preview sheets, `out/catalog.json` with bilingual visual tags, and `out/player.html`.
