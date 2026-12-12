// Küçük 3B omurga yardımcıları: noktalar yer düzleminde (x, y) + yükseklik (z); ekrana yaw ile döndürülüp izdüşürülür.
// Kamera 3/4 üstten bakar: ekran Y = y * TILT - z. y>0 kameraya doğru.
export const TILT = 0.5;

export function project(p, yaw, cx, gy) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const x = p.x * c - p.y * s;
  const y = p.x * s + p.y * c;
  return { sx: cx + x, sy: gy + y * TILT - p.z, depth: y + p.z * 0.01, wx: x, wy: y };
}

/** Yönlü birim vektörü (yer düzlemi) -> 3B teğet; 'facing' kameraya bakma oranı (-1..1). */
export function facingOf(a, b, yaw) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const wy = dx * s + dy * c;
  const wx = dx * c - dy * s;
  const len = Math.hypot(wx, wy, dz) || 1;
  return { x: wx / len, y: wy / len, z: dz / len };
}

/** Halkalı omurga: [{x,y,z}], yarıçaplar r[i]. Halka rengi dönüşümlü (ramp, rampDark). */
export function drawSpine(painter, pts, radii, ramp, rampDark, yaw, cx, gy, opts = {}) {
  const proj = pts.map((p) => project(p, yaw, cx, gy));
  const order = proj.map((_, i) => i).slice(0, -1).sort((a, b) => proj[a].depth - proj[b].depth);
  for (const i of order) {
    const a = proj[i], b = proj[i + 1];
    const dark = (i + (opts.phase | 0)) % 2 === 1;
    painter.capsule(a.sx, a.sy, b.sx, b.sy, radii[i], radii[i + 1], dark ? rampDark : ramp, {
      z: (a.depth + b.depth) / 2 + (opts.zBase ?? 0),
      rim: opts.rim,
      rimStrength: opts.rimStrength,
    });
  }
  return proj;
}
