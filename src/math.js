export const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
export const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t), 3);
export const easeInOutSine = (t) => -(Math.cos(Math.PI * clamp(t)) - 1) / 2;

export class Rng {
  constructor(seed = 1337) {
    this.s = (seed >>> 0) || 1;
  }
  next() {
    let x = this.s;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.s = x >>> 0;
    return this.s / 4294967296;
  }
  range(lo, hi) {
    return lo + (hi - lo) * this.next();
  }
  int(lo, hi) {
    return Math.floor(this.range(lo, hi + 1));
  }
}

/**
 * Analytical 2-bone Inverse Kinematics solver.
 * Returns knee/elbow joint position { x, y } given root (ax, ay), target (tx, ty),
 * bone lengths L1, L2, and bend direction (+1 or -1).
 */
export function solveIK(ax, ay, tx, ty, L1, L2, bend = 1) {
  let dx = tx - ax;
  let dy = ty - ay;
  let dist = Math.hypot(dx, dy);
  const maxReach = Math.max(0.001, L1 + L2 - 0.01);
  const minReach = Math.abs(L1 - L2) + 0.01;
  if (dist > maxReach) dist = maxReach;
  if (dist < minReach) dist = minReach;

  const baseAngle = Math.atan2(dy, dx);
  const cosA = clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1);
  const angleA = baseAngle + bend * Math.acos(cosA);
  const jx = ax + Math.cos(angleA) * L1;
  const jy = ay + Math.sin(angleA) * L1;
  const ex = ax + (dx / Math.max(0.001, Math.hypot(dx, dy))) * dist;
  const ey = ay + (dy / Math.max(0.001, Math.hypot(dx, dy))) * dist;
  return { jx, jy, ex, ey };
}

/**
 * Verlet physics chain for capes, tentacles, tails, and banners.
 */
export class VerletChain {
  constructor(count, segLen, startX = 0, startY = 0) {
    this.count = count;
    this.segLen = segLen;
    this.pts = Array.from({ length: count }, (_, i) => ({
      x: startX - i * segLen * 0.5,
      y: startY + i * segLen * 0.85,
      ox: startX - i * segLen * 0.5,
      oy: startY + i * segLen * 0.85,
    }));
  }

  step(anchorX, anchorY, windX = 0, gravityY = 180, damping = 0.9, dt = 1 / 60) {
    const dt2 = dt * dt;
    this.pts[0].x = anchorX;
    this.pts[0].y = anchorY;
    this.pts[0].ox = anchorX;
    this.pts[0].oy = anchorY;

    for (let i = 1; i < this.count; i++) {
      const p = this.pts[i];
      const vx = (p.x - p.ox) * damping;
      const vy = (p.y - p.oy) * damping;
      p.ox = p.x;
      p.oy = p.y;
      p.x += vx + windX * dt2;
      p.y += vy + gravityY * dt2;
    }

    for (let iter = 0; iter < 5; iter++) {
      this.pts[0].x = anchorX;
      this.pts[0].y = anchorY;
      for (let i = 0; i < this.count - 1; i++) {
        const a = this.pts[i];
        const b = this.pts[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.0001;
        const diff = (d - this.segLen) / d;
        if (i === 0) {
          b.x -= dx * diff;
          b.y -= dy * diff;
        } else {
          a.x += dx * diff * 0.5;
          a.y += dy * diff * 0.5;
          b.x -= dx * diff * 0.5;
          b.y -= dy * diff * 0.5;
        }
      }
    }
  }
}
