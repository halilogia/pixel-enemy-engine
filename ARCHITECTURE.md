# Architecture — `pixel-enemy-engine`

`pixel-enemy-engine` is a zero-dependency Node.js (ESM) procedural software rasterizer and sprite-sheet generator. Each enemy module defines its metadata, palettes, and procedural pose/animation logic, feeding into a shared SDF rasterizer, 3D spine rig, and PNG/Aseprite exporter.

## Module Pipeline

```mermaid
flowchart LR
  subgraph Enemies["Enemy Definitions (src/enemies/*.js)"]
    VS["void-stalker.js\n(64x64 Side-Scroller)"]
    AR["abyss-reaver.js\n(64x64 3/4 Top-Down)"]
    SW["sandworm.js\n(48x62 3D Spine)"]
  end

  subgraph Core["Core Engine"]
    MATH["math.js\n(solveIK, VerletChain, Rng, easing)"]
    RIG["rig3d.js\n(project, facingOf, drawSpine)"]
    ENG["engine.js\n(ActorPainter, SDFs, Bayer4, outline, compositeFrame)"]
  end

  subgraph Export["CLI & Output"]
    RND["render.js\n(REGISTRY, frame loop, Aseprite JSON, catalog)"]
    PNG["png.js\n(encodePNG via node:zlib)"]
    BLD["build-player.js\n(standalone HTML player)"]
    OUT["out/\n(*_sheet.png, *_sheet.json, *_game.png,\n*_preview_4x.png, catalog.json, player.html)"]
  end

  VS --> MATH
  AR --> MATH
  SW --> RIG
  SW --> MATH
  VS --> ENG
  AR --> ENG
  SW --> ENG
  RIG --> ENG
  MATH --> ENG
  ENG --> RND
  RND --> PNG
  PNG --> OUT
  RND --> OUT
  OUT --> BLD
  BLD --> OUT
```

## Directory Layout

| Path | Responsibility |
| :--- | :--- |
| `src/math.js` | Math helpers (`clamp`, `lerp`, `smoothstep`, `easeOutCubic`, `easeInOutSine`), deterministic `Rng` (xorshift32), analytical 2-bone `solveIK`, and `VerletChain` cloth/cape solver. |
| `src/rig3d.js` | Lightweight 3D spine projection (`TILT = 0.5`), `project`, `facingOf`, and depth-sorted `drawSpine` for multi-directional enemies such as `sandworm`. |
| `src/engine.js` | `createActorFrame` / `clearActorFrame` dual-buffer frame (`color`, `light`, `mask`, `zbuf`), `ActorPainter` SDF primitives (`capsule`, `ellipse`, `crescent`, `cape`, `glowDot`, `slashArc`, `project3D`, `capsule3D`, `sphere3D`, `groundShadow`, `slashArc3D`), `finalizeOutline`, and `compositeFrame`. |
| `src/png.js` | Pure Node.js PNG encoder (`encodePNG`) using `node:zlib` `deflateSync` and CRC32 with optional integer nearest-neighbor scaling. |
| `src/render.js` | CLI entry point (`node src/render.js <id>`). Iterates all animations in `REGISTRY`, composites frames, and writes `*_sheet.png`, `*_game.png`, `*_sheet.json`, `*_preview_4x.png`, and `out/catalog.json`. |
| `src/build-player.js` | Embeds `abyss-reaver` and `void-stalker` sheets/metadata as base64 into `out/player.html`. |
| `src/enemies/*.js` | Self-contained enemy rigs (`VOID_STALKER_META`, `ABYSS_REAVER_META`, `SANDWORM_META`) and `draw(painter, anim, frameIdx, totalFrames)` implementations. |
