import { clamp } from "./math.js";

const BAYER4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
].map((v) => (v + 0.5) / 16);

export function hex(str) {
  if (typeof str === "number") return str >>> 0;
  const s = str.startsWith("#") ? str.slice(1) : str;
  const r = parseInt(s.slice(0, 2), 16);
  const g = parseInt(s.slice(2, 4), 16);
  const b = parseInt(s.slice(4, 6), 16);
  const a = s.length >= 8 ? parseInt(s.slice(6, 8), 16) : 255;
  return ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

export function createActorFrame(w, h, ox = 0, oy = 0) {
  const n = w * h;
  return {
    w,
    h,
    ox: ox | 0,
    oy: oy | 0,
    color: new Uint32Array(n),
    light: new Uint32Array(n),
    mask: new Uint8Array(n), // 1 = actor solid pixel (receives outline)
    zbuf: new Float32Array(n).fill(-1e9),
  };
}

export function clearActorFrame(f) {
  f.color.fill(0);
  f.light.fill(0);
  f.mask.fill(0);
  f.zbuf.fill(-1e9);
  return f;
}

export class ActorPainter {
  constructor(frame) {
    this.f = frame;
    this.lightDir = { x: -0.58, y: -0.72, z: 0.38 }; // Top-left key light
    this.ditherShade = 0.22; // subtle pixel-art dither between ramp bands
  }

  put(sx, sy, c, z = 0, isActor = true) {
    if (!c) return;
    const x = (sx | 0) - this.f.ox;
    const y = (sy | 0) - this.f.oy;
    if (x < 0 || y < 0 || x >= this.f.w || y >= this.f.h) return;
    const i = y * this.f.w + x;
    if (z < this.f.zbuf[i]) return;
    this.f.zbuf[i] = z;
    this.f.color[i] = c;
    if (isActor) this.f.mask[i] = 1;
  }

  addLight(sx, sy, c, k = 1) {
    if (!c || k <= 0.004) return;
    const x = (sx | 0) - this.f.ox;
    const y = (sy | 0) - this.f.oy;
    if (x < 0 || y < 0 || x >= this.f.w || y >= this.f.h) return;
    const i = y * this.f.w + x;
    const d = this.f.light[i];
    const r = Math.min(255, (d & 255) + (c & 255) * k) | 0;
    const g = Math.min(255, ((d >>> 8) & 255) + ((c >>> 8) & 255) * k) | 0;
    const b = Math.min(255, ((d >>> 16) & 255) + ((c >>> 16) & 255) * k) | 0;
    this.f.light[i] = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
  }

  /**
   * Pick a crisp color from a ramp array using surface normal (nx, ny, nz).
   */
  shadeRamp(nx, ny, nz, ramp, sx, sy, rimColor = 0, rimStrength = 0) {
    const ld = this.lightDir;
    let ndotl = nx * ld.x + ny * ld.y + nz * ld.z;
    // Map [-1, 1] -> [0, 1] with slight contrast boost
    let t = clamp(ndotl * 0.55 + 0.52);

    // Optional Bayer dither between ramp bands for classic pixel texture
    const bayer = BAYER4[((sy & 3) << 2) | (sx & 3)] - 0.5;
    const scaled = clamp(t * (ramp.length - 1) + bayer * this.ditherShade, 0, ramp.length - 1);
    let col = hex(ramp[Math.round(scaled)]);

    // Rim light on silhouette edges facing away from key light
    if (rimColor && rimStrength > 0 && nz < 0.42 && ny < 0.25) {
      if (nx > 0.45 || ny < -0.55) {
        col = hex(rimColor);
      }
    }
    return col;
  }

  /**
   * Tapered SDF capsule from (x1,y1) with radius r1 to (x2,y2) with radius r2.
   */
  capsule(x1, y1, x2, y2, r1, r2, ramp, opts = {}) {
    const z = opts.z ?? 0;
    const maxR = Math.max(r1, r2) + 1;
    const minX = Math.floor(Math.min(x1, x2) - maxR);
    const maxX = Math.ceil(Math.max(x1, x2) + maxR);
    const minY = Math.floor(Math.min(y1, y2) - maxR);
    const maxY = Math.ceil(Math.max(y1, y2) + maxR);

    const vx = x2 - x1;
    const vy = y2 - y1;
    const len2 = vx * vx + vy * vy || 0.0001;

    for (let sy = minY; sy <= maxY; sy++) {
      for (let sx = minX; sx <= maxX; sx++) {
        const px = sx + 0.5 - x1;
        const py = sy + 0.5 - y1;
        const h = clamp((px * vx + py * vy) / len2, 0, 1);
        const r = r1 + (r2 - r1) * h;
        const dx = px - vx * h;
        const dy = py - vy * h;
        const dist = Math.hypot(dx, dy);
        if (dist <= r) {
          const nx = dx / Math.max(0.001, r);
          const ny = dy / Math.max(0.001, r);
          const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
          const col = opts.flat ? hex(ramp[ramp.length - 1]) : this.shadeRamp(nx, ny, nz, ramp, sx, sy, opts.rim, opts.rimStrength);
          this.put(sx, sy, col, z, opts.actor !== false);
        }
      }
    }
  }

  /**
   * Rotated SDF ellipse at (cx, cy) with radii (rx, ry).
   */
  ellipse(cx, cy, rx, ry, angle, ramp, opts = {}) {
    const z = opts.z ?? 0;
    const maxR = Math.max(rx, ry) + 1;
    const cs = Math.cos(-angle);
    const sn = Math.sin(-angle);

    for (let sy = Math.floor(cy - maxR); sy <= Math.ceil(cy + maxR); sy++) {
      for (let sx = Math.floor(cx - maxR); sx <= Math.ceil(cx + maxR); sx++) {
        const dx = sx + 0.5 - cx;
        const dy = sy + 0.5 - cy;
        const lx = dx * cs - dy * sn;
        const ly = dx * sn + dy * cs;
        const ex = lx / rx;
        const ey = ly / ry;
        const d2 = ex * ex + ey * ey;
        if (d2 <= 1) {
          const nLen = Math.hypot(ex, ey) || 1;
          // Rotate normal back to world space
          const rnx = (ex * Math.cos(angle) - ey * Math.sin(angle));
          const rny = (ex * Math.sin(angle) + ey * Math.cos(angle));
          const nz = Math.sqrt(Math.max(0, 1 - Math.min(1, d2)));
          const col = opts.flat ? hex(ramp[ramp.length - 1]) : this.shadeRamp(rnx, rny, nz, ramp, sx, sy, opts.rim, opts.rimStrength);
          this.put(sx, sy, col, z, opts.actor !== false);
        }
      }
    }
  }

  /**
   * Sculpted crescent (great for scythe blades, horns, shoulder spikes).
   */
  crescent(cx, cy, rOuter, rInner, cutOffsetX, cutOffsetY, angle, ramp, opts = {}) {
    const z = opts.z ?? 0;
    const cs = Math.cos(-angle);
    const sn = Math.sin(-angle);
    const maxR = rOuter + 2;

    for (let sy = Math.floor(cy - maxR); sy <= Math.ceil(cy + maxR); sy++) {
      for (let sx = Math.floor(cx - maxR); sx <= Math.ceil(cx + maxR); sx++) {
        const dx = sx + 0.5 - cx;
        const dy = sy + 0.5 - cy;
        const lx = dx * cs - dy * sn;
        const ly = dx * sn + dy * cs;
        const dOuter = Math.hypot(lx, ly);
        const dInner = Math.hypot(lx - cutOffsetX, ly - cutOffsetY);
        if (dOuter <= rOuter && dInner >= rInner) {
          // Edge highlight near outer blade edge
          const edgeT = clamp((dOuter - (rOuter - 1.8)) / 1.8, 0, 1);
          const nx = lx / Math.max(0.001, rOuter);
          const ny = ly / Math.max(0.001, rOuter);
          const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
          let col = this.shadeRamp(nx, ny, nz, ramp, sx, sy, opts.rim, opts.rimStrength);
          if (edgeT > 0.65 && opts.edgeColor) col = hex(opts.edgeColor);
          this.put(sx, sy, col, z, opts.actor !== false);
        }
      }
    }
  }

  /**
   * Render a Verlet chain as a tapered tattered cape/scarf.
   */
  cape(pts, baseWidth, tipWidth, ramp, opts = {}) {
    const z = opts.z ?? -2;
    for (let i = 0; i < pts.length - 1; i++) {
      const t1 = i / (pts.length - 1);
      const t2 = (i + 1) / (pts.length - 1);
      const r1 = baseWidth + (tipWidth - baseWidth) * t1;
      const r2 = baseWidth + (tipWidth - baseWidth) * t2;
      this.capsule(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, r1, r2, ramp, { ...opts, z });
    }
  }

  /**
   * Additive glow dot (writes to light buffer, pixelfx style).
   */
  glowDot(cx, cy, r, color, intensity = 1) {
    const c = hex(color);
    const minX = Math.floor(cx - r);
    const maxX = Math.ceil(cx + r);
    const minY = Math.floor(cy - r);
    const maxY = Math.ceil(cy + r);
    for (let sy = minY; sy <= maxY; sy++) {
      for (let sx = minX; sx <= maxX; sx++) {
        const d = Math.hypot(sx + 0.5 - cx, sy + 0.5 - cy);
        if (d <= r) {
          const falloff = Math.pow(1 - d / r, 1.8) * intensity;
          this.addLight(sx, sy, c, falloff);
        }
      }
    }
  }

  /**
   * Crisp pixel-art weapon slash arc with additive energy glow.
   */
  slashArc(cx, cy, r, a0, a1, thickness, color, glowColor, intensity = 1) {
    const c = hex(color);
    const gc = hex(glowColor);
    const maxR = r + thickness + 2;
    for (let sy = Math.floor(cy - maxR); sy <= Math.ceil(cy + maxR); sy++) {
      for (let sx = Math.floor(cx - maxR); sx <= Math.ceil(cx + maxR); sx++) {
        const dx = sx + 0.5 - cx;
        const dy = sy + 0.5 - cy;
        const dist = Math.hypot(dx, dy);
        let ang = Math.atan2(dy, dx);
        // Normalize angle relative to a0
        while (ang < a0 - Math.PI) ang += Math.PI * 2;
        while (ang > a0 + Math.PI) ang -= Math.PI * 2;
        if (ang >= a0 && ang <= a1) {
          const t = (ang - a0) / Math.max(0.001, a1 - a0);
          const localThick = thickness * Math.sin(t * Math.PI);
          if (Math.abs(dist - r) <= localThick * 0.5) {
            this.put(sx, sy, c, 20, false);
            this.addLight(sx, sy, gc, intensity * 0.85);
          } else if (Math.abs(dist - r) <= localThick * 0.5 + 2.2) {
            this.addLight(sx, sy, gc, intensity * 0.45);
          }
        }
      }
    }
  }

  /**
   * 3/4 Top-Down projection: (wx, wy, wz) -> { x, y, z }.
   * wy > 0 is toward camera (down on screen), wz > 0 is height above ground.
   */
  project3D(wx, wy, wz, cx = 32, cy = 44) {
    return {
      x: cx + wx,
      y: cy + wy * 0.65 - wz * 0.85,
      z: wy * 0.65 + wz * 0.15,
    };
  }

  /**
   * 3D capsule projected into 3/4 top-down space with automatic depth sorting.
   */
  capsule3D(x1, y1, z1, x2, y2, z2, r1, r2, ramp, opts = {}) {
    const p1 = this.project3D(x1, y1, z1, opts.cx, opts.cy);
    const p2 = this.project3D(x2, y2, z2, opts.cx, opts.cy);
    const z = (p1.z + p2.z) * 0.5 + (opts.zBias ?? 0);
    this.capsule(p1.x, p1.y, p2.x, p2.y, r1, r2, ramp, { ...opts, z });
  }

  /**
   * 3D sphere/ellipsoid projected into 3/4 top-down space.
   */
  sphere3D(wx, wy, wz, rx, ry, ramp, opts = {}) {
    const p = this.project3D(wx, wy, wz, opts.cx, opts.cy);
    const z = p.z + (opts.zBias ?? 0);
    this.ellipse(p.x, p.y, rx, ry, opts.angle ?? 0, ramp, { ...opts, z });
  }

  /**
   * Soft dark ground shadow ellipse (not part of actor outline mask).
   */
  groundShadow(cx, cy, rx, ry, hexCol = "#08060f88") {
    const c = hex(hexCol);
    for (let sy = Math.floor(cy - ry); sy <= Math.ceil(cy + ry); sy++) {
      for (let sx = Math.floor(cx - rx); sx <= Math.ceil(cx + rx); sx++) {
        const dx = (sx + 0.5 - cx) / rx;
        const dy = (sy + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) {
          this.put(sx, sy, c, -100, false);
        }
      }
    }
  }

  /**
   * 3/4 Top-Down foreshortened horizontal slash arc on the ground/chest plane.
   */
  slashArc3D(cx, cy, rx, ry, a0, a1, thickness, color, glowColor, intensity = 1) {
    const c = hex(color);
    const gc = hex(glowColor);
    const maxR = Math.max(rx, ry) + thickness + 2;
    for (let sy = Math.floor(cy - maxR); sy <= Math.ceil(cy + maxR); sy++) {
      for (let sx = Math.floor(cx - maxR); sx <= Math.ceil(cx + maxR); sx++) {
        const dx = sx + 0.5 - cx;
        const dy = (sy + 0.5 - cy) / (ry / rx); // un-squash to circle space
        const dist = Math.hypot(dx, dy);
        let ang = Math.atan2(dy, dx);
        while (ang < a0 - Math.PI) ang += Math.PI * 2;
        while (ang > a0 + Math.PI) ang -= Math.PI * 2;
        if (ang >= a0 && ang <= a1) {
          const t = (ang - a0) / Math.max(0.001, a1 - a0);
          const localThick = thickness * Math.sin(t * Math.PI);
          if (Math.abs(dist - rx) <= localThick * 0.5) {
            this.put(sx, sy, c, 30, false);
            this.addLight(sx, sy, gc, intensity * 0.9);
          } else if (Math.abs(dist - rx) <= localThick * 0.5 + 2.2) {
            this.addLight(sx, sy, gc, intensity * 0.45);
          }
        }
      }
    }
  }

  /**
   * Remove 1px isolated orphan pixels and apply a crisp 1px silhouette outline.
   */
  finalizeOutline(outlineHex = "#0b0914") {
    const { w, h, color, mask } = this.f;
    const outCol = hex(outlineHex);

    // 1. Clean isolated orphan actor pixels (0 orthogonal neighbors)
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        if (!mask[i]) continue;
        const n = mask[i - 1] + mask[i + 1] + mask[i - w] + mask[i + w];
        if (n === 0) {
          mask[i] = 0;
          color[i] = 0;
        }
      }
    }

    // 2. Draw 4-connected 1px outline around actor mask
    const toOutline = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (mask[i] || color[i]) continue;
        const hasNeighbor =
          (x > 0 && mask[i - 1]) ||
          (x < w - 1 && mask[i + 1]) ||
          (y > 0 && mask[i - w]) ||
          (y < h - 1 && mask[i + w]);
        if (hasNeighbor) toOutline.push(i);
      }
    }
    for (const i of toOutline) {
      color[i] = outCol;
    }
  }
}

/**
 * Composite dual buffers (color + additive light) into RGBA Uint8Array.
 */
export function compositeFrame(frame) {
  const n = frame.w * frame.h;
  const rgba = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const c = frame.color[i];
    const l = frame.light[i];
    const ca = (c >>> 24) & 255;
    let r = c & 255;
    let g = (c >>> 8) & 255;
    let b = (c >>> 16) & 255;

    const lr = l & 255;
    const lg = (l >>> 8) & 255;
    const lb = (l >>> 16) & 255;

    if (ca === 0 && (lr | lg | lb) === 0) continue;

    r = Math.min(255, r + lr);
    g = Math.min(255, g + lg);
    b = Math.min(255, b + lb);
    const a = ca > 0 ? ca : Math.min(255, Math.max(lr, lg, lb));

    const di = i * 4;
    rgba[di] = r;
    rgba[di + 1] = g;
    rgba[di + 2] = b;
    rgba[di + 3] = a;
  }
  return rgba;
}
