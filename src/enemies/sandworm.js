import { project, facingOf, drawSpine } from "../rig3d.js";
import { Rng, clamp } from "../math.js";
import { hex } from "../engine.js";

// Kare düzeni (36): 0-7 bekleme, 8-17 patlayarak çıkış, 18-25 havada, 26-35 dalış (son kare = sadece kum yığını). Oyun bu aralıkları enemy.gd WORM_LAYOUT ile okur.
export const SANDWORM_META = {
  id: "sandworm",
  description:
    "Segmented desert sandworm monster bursting from a sand mound with circular toothed maw and 8-direction leap (kum solucanı, çöl canavarı, dişli yuvarlak ağız, kum yığını, 8 yönlü sıçrama).",
  tags: [
    "sandworm",
    "kum-solucanı",
    "worm",
    "solucan",
    "desert",
    "çöl",
    "monster",
    "canavar",
    "teeth",
    "dişli",
    "maw",
    "ağız",
    "burrow",
    "kazma",
    "sand",
    "kum",
    "segmented",
    "boğumlu",
    "leap",
    "8-dir",
  ],
  width: 48,
  height: 62,
  pivot: [24, 58],
  outline: "#120a05",
  animations: {
    all: { frames: 36, fps: 12, loop: true },
    leap8: { frames: 8, fps: 8, loop: true }, // sıçrama anı, 8 yönde (yaw = f * 45°)
  },
};

const BODY = ["#24130a", "#4a2a14", "#7a4a22", "#b27a3a", "#e0b062"];
const BODY_DARK = ["#1a0d06", "#37200f", "#5c3818", "#8a5a2a", "#b88848"];
const SAND_DK = ["#3c2a14", "#5e4423", "#8a6634", "#b58d4c"];
const SAND = ["#6b4e28", "#94703c", "#c29c5c", "#ecc984"];
const MOUTH = ["#2a0610", "#5e1020", "#a02034", "#d8485a"];
const TEETH = ["#9a8a6a", "#c8b890", "#fff0d0", "#ffffff"];

const N = 12;
const CX = 24;
const GY = 58;

const ease = (u) => 1 - Math.pow(1 - u, 3);
const lerp = (a, b, u) => a + (b - a) * u;

// Kare parametreleri sürekli üretilir: aynı hareket istenen kadar kareyle çizilebilir.
function frameParams(i) {
  if (i < 8) { // bekleme: nefes alıp sallanma
    const u = i / 8;
    return { rise: 0.95 + Math.sin(u * 6.283) * 0.05, lean: Math.sin(u * 6.283) * 0.22, mouth: 0.35 + Math.sin(u * 6.283 + 1) * 0.1, mound: 1 };
  }
  if (i < 18) { // patlayarak çıkış
    const u = (i - 8) / 9;
    return { rise: lerp(0.12, 1.05, ease(u)), lean: Math.sin(u * 3.1) * 0.12, mouth: ease(u), mound: lerp(1.4, 1.0, u), burst: 5 * (1 - u) + 1 };
  }
  if (i < 26) { // havada: dik çizilir, oyun yayın teğetine göre döndürür; gövde yılan gibi dalgalanır
    const u = (i - 18) / 7;
    return { air: true, u, mouth: 0.9 + 0.1 * Math.sin(u * 6.283) };
  }
  const u = (i - 26) / 9; // dalış
  if (i === 35) return { rise: 0, mouth: 0, mound: 1.1, burst: 1 };
  return { rise: lerp(0.95, 0.1, ease(u)), lean: lerp(0.2, 0.7, u), mouth: lerp(0.5, 0, u), mound: lerp(1.0, 1.4, ease(u)), burst: u < 0.7 ? 4 : 2 };
}

function verticalSpine(f, t) {
  const H = 38 * f.rise;
  const pts = [], radii = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const wob = Math.sin(t * 6.28 + u * 3.2) * 1.2 * f.rise;
    pts.push({ x: f.lean * u * u * 14 + wob, y: u * u * 9 * f.rise, z: u * H });
    radii.push(6.6 - u * 1.0 + Math.sin(u * 9 + t * 6.28) * 0.25);
  }
  return { pts, radii };
}

function airSpine(u) {
  // dik gövde, kuyruğa doğru incelir; yanal dalga yukarı doğru akar
  const pts = [], radii = [];
  for (let i = 0; i <= N; i++) {
    const k = i / N;
    pts.push({ x: Math.sin(k * 5 - u * 6.283) * 3.2 * (1 - k * 0.3), y: k * 4, z: 8 + k * 28 });
    radii.push(1.4 + Math.pow(k, 0.7) * 5.8);
  }
  return { pts, radii };
}

function leapSpine(t) {
  // yer düzleminde +x yönüne atlayan yay; yaw ile 8 yöne döner
  const pts = [], radii = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    pts.push({ x: -14 + u * 28, y: 0, z: 12 + Math.sin(u * Math.PI * 0.92) * 22 - u * 4 });
    radii.push(1.4 + Math.pow(u, 0.7) * 6.2);
  }
  return { pts, radii };
}

function drawHead(p, spine, proj, yaw, mouth, depthBoost = 0) {
  const n = spine.pts.length;
  const head = proj[n - 1];
  const f = facingOf(spine.pts[n - 3], spine.pts[n - 1], yaw);
  const scr = { x: proj[n - 1].sx - proj[n - 3].sx, y: proj[n - 1].sy - proj[n - 3].sy };
  const ang = Math.atan2(scr.y, scr.x);
  const R = 7.8;
  const facing = clamp(Math.abs(f.y) * 0.8 + 0.28, 0.3, 1);
  const z = head.depth + depthBoost + 3;
  const rot = ang + Math.PI / 2;
  // dış halka (dişli kıvrım)
  p.ellipse(head.sx, head.sy, R, R * facing, rot, BODY, { z });
  // ağız içi
  const mr = (R - 2.2) * (0.5 + 0.5 * mouth);
  p.ellipse(head.sx, head.sy, mr, Math.max(1.2, mr * facing), rot, MOUTH, { z: z + 0.2, flat: false });
  // dişler: ağız halkası çevresinde
  if (facing > 0.4) {
    const cs = Math.cos(rot), sn = Math.sin(rot);
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2 + 0.2;
      const lx = Math.cos(a) * (mr + 0.6);
      const ly = Math.sin(a) * (mr + 0.6) * facing;
      p.put(head.sx + lx * cs - ly * sn, head.sy + lx * sn + ly * cs, hex(TEETH[2 + (k & 1)]), z + 0.4, true);
    }
  }
}

function drawMound(p, scale, t, rng, burst) {
  if (scale <= 0) return;
  const rx = 12 * scale, ry = 3.4 * scale;
  p.ellipse(CX, GY + 1, rx, ry, 0, SAND_DK, { z: 40 });
  p.ellipse(CX, GY - 0.2, rx * 0.8, ry * 0.65, 0, SAND_DK, { z: 41 });
  // tümsek çıkıntıları
  for (let k = 0; k < 6; k++) {
    const a = rng.range(0, Math.PI);
    p.put(CX + Math.cos(a) * rx * 0.9, GY + 1 - Math.sin(a) * ry * 0.7, hex(SAND[3]), 42, true);
  }
  // fırlayan kum
  for (let k = 0; k < (burst || 0) * 2; k++) {
    const gx = CX + rng.range(-rx, rx);
    const gyp = GY - rng.range(2, 14);
    p.put(gx, gyp, hex(SAND[2 + (k & 1)]), 45, true);
  }
}

export function createSandworm() {
  return {
    draw(painter, anim, frameIdx, totalFrames) {
      const t = frameIdx / totalFrames;
      const rng = new Rng(7 + frameIdx * 13 + (anim === "leap8" ? 100 : 0));
      painter.groundShadow(CX, GY + 2, 12, 3.5, "#0a060488");

      if (anim === "leap8") {
        const yaw = (frameIdx * Math.PI) / 4;
        const s = leapSpine(t);
        const proj = drawSpine(painter, s.pts, s.radii, BODY, BODY_DARK, yaw, CX, GY - 8, { rim: "#e8c07a", rimStrength: 0.6 });
        drawHead(painter, s, proj, yaw, 1.0);
        return;
      }

      const f = frameParams(frameIdx);
      let spine, yaw = 0;
      if (f.air) {
        spine = airSpine(f.u);
        const proj = drawSpine(painter, spine.pts, spine.radii, BODY, BODY_DARK, yaw, CX, GY - 8, { rim: "#e8c07a", rimStrength: 0.6 });
        drawHead(painter, spine, proj, yaw, f.mouth);
        return;
      }
      if (f.rise > 0) {
        spine = verticalSpine(f, t);
        const proj = drawSpine(painter, spine.pts, spine.radii, BODY, BODY_DARK, yaw, CX, GY, { rim: "#e8c07a", rimStrength: 0.6 });
        drawHead(painter, spine, proj, yaw, f.mouth);
      }
      drawMound(painter, f.mound, t, rng, f.burst);
    },
  };
}
