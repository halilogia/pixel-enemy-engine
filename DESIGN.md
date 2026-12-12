# Design — `pixel-enemy-engine`

This document describes the visual and algorithmic conventions enforced across all enemies in `pixel-enemy-engine`.

## 1. 5-Tone Normal Shading

Every SDF primitive (`capsule`, `ellipse`, `crescent`) computes a unit surface normal `(nx, ny, nz)` at each covered pixel center `(sx + 0.5, sy + 0.5)`:

- **Key light**: `ActorPainter.lightDir = { x: -0.58, y: -0.72, z: 0.38 }` (top-left front).
- **Lambertian mapping**: `ndotl = nx * ld.x + ny * ld.y + nz * ld.z`, mapped to `[0, 1]` via `t = clamp(ndotl * 0.55 + 0.52)`.
- **Palette ramps**: Materials use 4- to 5-tone hex color ramps ordered from deepest shadow (`index 0`) to brightest specular highlight (`index 4`).
- **Rim lighting**: Optional `rim` and `rimStrength` highlight silhouette edges facing away from the key light (`nz < 0.42 && ny < 0.25 && (nx > 0.45 || ny < -0.55)`).

## 2. Bayer 4×4 Ordered Dithering

To avoid flat banding between adjacent ramp tones while keeping a crisp retro aesthetic, `shadeRamp` applies a 4×4 Bayer threshold matrix (`BAYER4`, normalized `(v + 0.5) / 16`) with `ditherShade = 0.22`:

```js
const bayer = BAYER4[((sy & 3) << 2) | (sx & 3)] - 0.5;
const scaled = clamp(t * (ramp.length - 1) + bayer * this.ditherShade, 0, ramp.length - 1);
```

## 3. 1px Silhouette Outline & Orphan Cleanup

`ActorPainter.finalizeOutline(outlineHex)` runs after all body geometry is drawn:

1. **Orphan removal**: Scans interior pixels (`1..w-2`, `1..h-2`). Any actor pixel (`mask[i] === 1`) with 0 orthogonal neighbors is cleared from `mask` and `color` to eliminate stray 1px noise.
2. **4-connected 1px outline**: Any empty pixel (`!mask[i] && !color[i]`) adjacent (up/down/left/right) to an actor pixel receives `outlineHex`. Non-actor effects (`groundShadow`, `slashArc`, `slashArc3D` with `actor = false`) do not set `mask` and therefore do not receive an outline.

## 4. Canvas Size & Pivot Conventions

| Enemy | Canvas | Pivot `[x, y]` | Projection |
| :--- | :---: | :---: | :--- |
| `void-stalker` | `64×64` | `[32, 56]` | Side-scroller (`groundY = 55`) |
| `abyss-reaver` | `64×64` | `[32, 46]` | 3/4 top-down (`cx = 32, cy = 44`, `project3D`) |
| `sandworm` | `48×62` | `[24, 58]` | 3/4 top-down (`TILT = 0.5`, `CX = 24, GY = 58`) |

Preview grids (`*_preview_4x.png`) render a subtle ground reference line at `y = 56` over a dark slate checkerboard, upscaled 4× with nearest-neighbor filtering.

## 5. IK Limbs & Verlet Cape Physics

- **2-Bone Analytical IK (`solveIK`)**: Computes knee/elbow joint `{ jx, jy, ex, ey }` from root, target, bone lengths `L1`, `L2`, and `bend` direction (`+1` or `-1`), clamping reach between `|L1 - L2| + 0.01` and `L1 + L2 - 0.01`.
- **Verlet Cloth (`VerletChain`)**: Integrates cape/scarf control points with velocity damping, wind (`windX`), gravity (`gravityY`), and 5 distance-constraint relaxation iterations per step. Both `void-stalker` (6-node cape) and `abyss-reaver` (5-node cape) pre-warm 40 steps at creation so loops start smoothly.
- **Tapered rendering**: `painter.cape(pts, baseWidth, tipWidth, ramp)` draws interpolated `capsule` segments behind the torso (`z = -2`).

## 6. 3D Rig & 8-Direction Yaw

- **`src/rig3d.js`**: Rotates world-space spine points `(x, y, z)` by `yaw` around the vertical axis and projects with `TILT = 0.5` (`sx = cx + x`, `sy = gy + y * 0.5 - z`). Segments are depth-sorted back-to-front by `y + z * 0.01`. `sandworm` uses this for its 8-direction `leap8` animation (`yaw = f * 45°`).
- **`ActorPainter.project3D`**: Used by `abyss-reaver` (`x = cx + wx`, `y = cy + wy * 0.65 - wz * 0.85`, `z = wy * 0.65 + wz * 0.15`) to depth-sort 3D capsules and spheres in 3/4 top-down space.
