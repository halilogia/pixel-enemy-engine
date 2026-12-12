# Knowledge — `pixel-enemy-engine`

Operational lessons, buffer invariants, and export format rules derived from the codebase.

## 1. Dual-Buffer & Z-Buffer Rules

- `createActorFrame` maintains four parallel typed arrays:
  - `color` (`Uint32Array`): packed RGBA (`(a << 24) | (b << 16) | (g << 8) | r`)
  - `light` (`Uint32Array`): additive emissive glow (`glowDot`, `slashArc`, `slashArc3D`)
  - `mask` (`Uint8Array`): `1` for solid actor geometry that should receive the 1px silhouette outline; `0` for shadows and VFX
  - `zbuf` (`Float32Array`): initialized to `-1e9`; `put()` only writes when `z >= zbuf[i]`
- `compositeFrame(frame)` adds `light` onto `color` with per-channel clamping at `255`. For transparent pixels (`ca === 0`) that still have light, alpha is set to `Math.max(lr, lg, lb)` so additive bloom remains visible outside the silhouette.

## 2. SDF & Normal Buffer Rules

- **Pixel-center sampling**: Always evaluate SDFs at `(sx + 0.5, sy + 0.5)` so ellipses and capsules remain symmetric around integer centers.
- **Analytical normals**: Normals `(nx, ny, nz)` are computed directly from the SDF local coordinates (`nz = sqrt(max(0, 1 - nx^2 - ny^2))`), avoiding post-pass screen-space normal estimation artifacts on thin limbs.
- **Actor vs. VFX flag**: Pass `{ actor: false }` (as in `groundShadow`, `slashArc`, `slashArc3D`) when drawing non-solid effects so `finalizeOutline()` does not wrap shadows or slash arcs in dark outlines.
- **Outline timing**: Call `painter.finalizeOutline(meta.outline)` once per frame *after* all body/cape/weapon SDFs are drawn, and *before* or independently of non-actor VFX.

## 3. Aseprite JSON & Catalog Format

`src/render.js` outputs `<id>_sheet.json` compatible with Aseprite importers and Godot/engine loaders:

```json
{
  "frames": {
    "<id>_<anim>_<f>.png": {
      "frame": { "x": 0, "y": 0, "w": 64, "h": 64 },
      "rotated": false,
      "trimmed": false,
      "spriteSourceSize": { "x": 0, "y": 0, "w": 64, "h": 64 },
      "sourceSize": { "w": 64, "h": 64 },
      "duration": 100
    }
  },
  "meta": {
    "app": "pixel-enemy-engine",
    "version": "0.1.0",
    "image": "<id>_sheet.png",
    "size": { "w": 1664, "h": 64 },
    "scale": "1",
    "frameTags": [{ "name": "idle", "from": 0, "to": 7, "direction": "forward" }],
    "pivot": [32, 56],
    "description": "...",
    "tags": ["..."]
  }
}
```

- `duration` is computed as `Math.round(1000 / anim.fps)`.
- `<id>_game.png` contains only the **first** animation strip (used by game loaders that read a single default strip).
- `out/catalog.json` aggregates `id`, `width`, `height`, `pivot`, `animations`, `description`, `tags`, and `files` across all entries in `REGISTRY`.

## 4. Engine-First & Category Sweep Rules

- Always keep enemy logic parameterized and deterministic (use `Rng` with fixed seeds rather than `Math.random()`).
- When adding or updating enemies or metadata, regenerate all outputs (`npm run render:all` and `npm run player`) so `out/catalog.json`, `*_sheet.json`, `*_preview_4x.png`, and `out/player.html` stay in sync.
