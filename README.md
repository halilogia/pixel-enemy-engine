# pixel-enemy-engine

> **Zero-dependency procedural pixel-art enemy & animation engine in Node.js** — featuring volumetric SDF primitives, a 3D rig with 8-direction yaw, 5-tone normal shading + Bayer dithering, IK limbs, Verlet capes, and Aseprite JSON export.

![Node.js](https://img.shields.io/badge/Node.js-%3E%3D18-339933?logo=node.js&logoColor=white)
![Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)
![License](https://img.shields.io/badge/license-GPL--3.0-blue)
[![Live Demo](https://img.shields.io/badge/Live_Demo-Open-72e0d1)](https://halilogia.github.io/pixel-enemy-engine/)

**[Open the interactive sprite player in your browser](https://halilogia.github.io/pixel-enemy-engine/)** — no install required.

---

## Previews

| Void Stalker | Abyss Reaver | Sandworm |
| :---: | :---: | :---: |
| ![Void Stalker](out/void-stalker_preview_4x.png) | ![Abyss Reaver](out/abyss-reaver_preview_4x.png) | ![Sandworm](out/sandworm_preview_4x.png) |

---

## Features

- **Zero-Dependency Software Rasterizer** (`src/engine.js`, `src/png.js`): Pure Node.js ESM pixel buffer & PNG encoder with no native addons or external packages.
- **Volumetric SDF Primitives**: Capsule, ellipse, and crescent signed-distance shapes with depth-buffered compositing and automatic dark outer outlines.
- **3D Rig with 8-Direction Yaw** (`src/rig3d.js`): Articulated 3D spine/limb rig projecting into pixel space with yaw rotation for multi-directional views.
- **5-Tone Normal Shading + Bayer Dither**: Surface-normal lighting mapped to 5-tone color ramps with ordered 4×4 Bayer dithering for crisp retro shading.
- **IK + Verlet Physics**: Procedural inverse-kinematics limb placement and Verlet-integrated flowing capes/cloth.
- **Aseprite JSON & Interactive Player**: Exports `<id>_sheet.png`, `<id>_sheet.json` (Aseprite frame/tag format + `meta.description` / `meta.tags`), `<id>_preview_4x.png`, `out/catalog.json`, and an embedded HTML frame player (`out/player.html`).

---

## Enemy Catalog

| ID | Size | Animations | Description | Visual Tags |
| :--- | :---: | :--- | :--- | :--- |
| `void-stalker` | 64×64 | `idle` (8), `walk` (8), `attack` (10) | Side-scroller horned skeletal alien wizard/reaper with tattered purple cape, glowing cyan core & eyes, and crescent scythe | `alien`, `uzaylı`, `crescent`, `hilal`, `wizard`, `büyücü`, `scythe`, `cyan-core`, `horned`, `purple-cape`, `void`, `skeleton`, `reaper` |
| `abyss-reaver` | 64×64 | `idle` (8), `walk_down` (8), `walk_right` (8), `attack` (10) | 3/4 top-down armored dark knight with wide pauldrons, golden horns, crimson cape, glowing red eyes, and heavy magenta runeblade | `knight`, `şövalye`, `armor`, `zırh`, `horned`, `gold-horns`, `crimson-cape`, `runeblade`, `sword`, `pauldrons`, `red-eyes`, `abyss`, `dark-knight` |
| `sandworm` | 48×62 | `all` (36), `leap8` (8) | Segmented desert sandworm monster bursting from a sand mound with circular toothed maw and 8-direction leap | `sandworm`, `kum-solucanı`, `worm`, `desert`, `çöl`, `monster`, `teeth`, `maw`, `burrow`, `sand`, `segmented`, `leap`, `8-dir` |

---

## CLI Usage

```bash
# Render a single enemy (abyss-reaver | void-stalker | sandworm)
node src/render.js void-stalker
# or via npm script
npm run render -- void-stalker

# Render all enemies
npm run render:all

# Build standalone HTML frame player (out/player.html)
npm run player
```

### Generated Outputs (`out/`)

- `out/<id>_sheet.png` — Horizontal spritesheet strip
- `out/<id>_sheet.json` — Aseprite-compatible metadata (`frames`, `meta.frameTags`, `meta.description`, `meta.tags`)
- `out/<id>_preview_4x.png` — 4× nearest-neighbor preview grid
- `out/catalog.json` — Searchable catalog of all enemies, animations, and visual tags
- `out/player.html` — Self-contained browser animation player

---

## Türkçe Özet

**pixel-enemy-engine**, Node.js üzerinde harici bağımlılık olmadan çalışan prosedürel piksel-art düşman ve animasyon motorudur. Kapsül, elips ve hilal gibi hacimli SDF şekilleri; 8 yönlü 3B iskelet (`src/rig3d.js`), yüzey normaline dayalı 5 tonlu gölgeleme, Bayer dither, otomatik dış çizgi, ters kinematik (IK) ve Verlet pelerin fiziği ile birleştirerek Aseprite uyumlu sprite sheet ve JSON çıktıları üretir.

---

## License

[GPL-3.0](LICENSE) © 2026 Halil Emre
