import { VerletChain, easeOutCubic, easeInOutSine } from "../math.js";

export const ABYSS_REAVER_META = {
  id: "abyss-reaver",
  description:
    "3/4 top-down armored dark knight with wide pauldrons, golden horns, crimson cape, glowing red eyes, and heavy magenta runeblade (3/4 üstten zırhlı kara şövalye, altın boynuz, kızıl pelerin, rün kılıcı).",
  tags: [
    "knight",
    "şövalye",
    "armor",
    "zırh",
    "horned",
    "boynuzlu",
    "gold-horns",
    "altın-boynuz",
    "crimson-cape",
    "kızıl-pelerin",
    "runeblade",
    "kılıç",
    "sword",
    "pauldrons",
    "red-eyes",
    "abyss",
    "dark-knight",
    "top-down",
  ],
  width: 64,
  height: 64,
  pivot: [32, 46],
  outline: "#0b0812",
  palettes: {
    armor: ["#1f1c2b", "#343047", "#534e70", "#7d779e", "#b8b3d6"],
    gold: ["#4d2b16", "#8a5222", "#c98532", "#f5c25b", "#fff5b8"],
    cape: ["#260d17", "#4a1728", "#78243b", "#a83651"],
    blade: ["#291b2e", "#523254", "#8f4d7a", "#e087a6", "#ffffff"],
  },
  animations: {
    idle: { frames: 8, fps: 10, loop: true },
    walk_down: { frames: 8, fps: 12, loop: true },
    walk_right: { frames: 8, fps: 12, loop: true },
    attack: { frames: 10, fps: 14, loop: false },
  },
};

export function createAbyssReaver() {
  const cape = new VerletChain(5, 3.2, 32, 30);
  for (let i = 0; i < 40; i++) {
    cape.step(32, 30, 0, 115, 0.84, 1 / 45);
  }

  return {
    draw(painter, anim, frameIdx, totalFrames) {
      const meta = ABYSS_REAVER_META;
      const t = frameIdx / Math.max(1, totalFrames - (meta.animations[anim].loop ? 0 : 1));
      const phase = t * Math.PI * 2;
      const p = meta.palettes;

      const cx = 32;
      const cy = 44;

      // Facing direction (0 = down toward camera, Math.PI/2 = right)
      let faceYaw = 0; // 0 = facing +Y (down)
      let bodyZ = 0;
      let bodyTwist = 0;
      let lFoot = { x: -3.8, y: 0, z: 0 };
      let rFoot = { x: 3.8, y: 0, z: 0 };
      let swordYaw = 0.75; // relative to facing
      let swordPitch = 0.25;
      let slashState = 0;
      let windX = Math.sin(phase) * 25;
      let windY = -45;

      if (anim === "idle") {
        const b = Math.sin(phase);
        bodyZ = b * 0.9;
        swordYaw = 0.8 + b * 0.08;
      } else if (anim === "walk_down") {
        faceYaw = 0;
        const s = Math.sin(phase);
        const c = Math.cos(phase);
        lFoot = { x: -4.0, y: s * 5.0, z: Math.max(0, c) * 3.0 };
        rFoot = { x: 4.0, y: -s * 5.0, z: Math.max(0, -c) * 3.0 };
        bodyZ = Math.abs(s) * 1.6;
        bodyTwist = s * 0.16;
        swordYaw = 0.85 + s * 0.2;
        windY = -85;
      } else if (anim === "walk_right") {
        faceYaw = Math.PI * 0.42; // 3/4 right-facing
        const s = Math.sin(phase);
        const c = Math.cos(phase);
        lFoot = { x: s * 5.0, y: -2.8, z: Math.max(0, c) * 3.0 };
        rFoot = { x: -s * 5.0, y: 2.8, z: Math.max(0, -c) * 3.0 };
        bodyZ = Math.abs(s) * 1.6;
        bodyTwist = s * 0.14;
        swordYaw = 0.65 + s * 0.2;
        windX = -95;
        windY = -20;
      } else if (anim === "attack") {
        faceYaw = 0;
        if (t < 0.34) {
          // Windup: twist right, pull runeblade back
          const w = easeInOutSine(t / 0.34);
          bodyTwist = -w * 0.65;
          swordYaw = 0.8 + w * 1.35;
          swordPitch = 0.25 + w * 0.35;
          lFoot = { x: -4.5, y: 2.0 * w, z: 0 };
          rFoot = { x: 4.5, y: -2.5 * w, z: 0 };
        } else if (t < 0.62) {
          // Horizontal 3/4 cleave!
          const s = easeOutCubic((t - 0.34) / 0.28);
          bodyTwist = -0.65 + s * 1.35;
          swordYaw = 2.15 - s * 3.2;
          swordPitch = 0.1;
          bodyZ = Math.sin(s * Math.PI) * 2.0;
          lFoot = { x: -4.5, y: 4.5 * s, z: 0 };
          rFoot = { x: 4.5, y: 2.0 * s, z: 0 };
          slashState = s;
        } else {
          // Recovery
          const r = easeInOutSine((t - 0.62) / 0.38);
          bodyTwist = 0.7 * (1 - r);
          swordYaw = -1.05 + r * 1.85;
          lFoot = { x: -4.0, y: 4.5 * (1 - r), z: 0 };
          rFoot = { x: 4.0, y: 2.0 * (1 - r), z: 0 };
        }
      }

      const yaw = faceYaw + bodyTwist;
      const fx = Math.sin(yaw); // forward X
      const fy = Math.cos(yaw); // forward Y (+Y is down)
      const rx = Math.cos(yaw); // right X
      const ry = -Math.sin(yaw); // right Y

      const opt = { cx, cy, rim: "#b8b3d6", rimStrength: 0.45 };

      // 1. Ground Shadow (always on ground plane)
      painter.groundShadow(cx, cy + 2, 10.5 - bodyZ * 0.3, 5.8 - bodyZ * 0.2, "#07050eb0");

      // 2. Verlet Cloak trailing behind (-fx, -fy)
      const backAnchor = painter.project3D(-fx * 4.5, -fy * 4.5, 13 + bodyZ, cx, cy);
      cape.step(backAnchor.x, backAnchor.y, windX - fx * 35, 140 - fy * 25, 0.84, 1 / 45);
      painter.cape(cape.pts, 4.8, 2.2, p.cape, { z: -15, rim: "#a83651", rimStrength: 0.4 });

      // 3. Feet / Armored Boots
      painter.sphere3D(lFoot.x, lFoot.y, lFoot.z + 1.5, 2.4, 2.0, p.armor, { ...opt, zBias: -1 });
      painter.sphere3D(rFoot.x, rFoot.y, rFoot.z + 1.5, 2.4, 2.0, p.armor, { ...opt, zBias: -1 });

      // 4. Broad Armored Torso
      painter.capsule3D(0, 0, 5 + bodyZ, fx * 0.5, fy * 0.5, 14 + bodyZ, 5.2, 6.4, p.armor, opt);
      // Chest Gold Trim / Belt
      painter.sphere3D(fx * 2.2, fy * 2.2, 9.5 + bodyZ, 3.8, 2.4, p.gold, { ...opt, zBias: 1.5 });

      // 5. Wide Pauldrons (Left & Right) — key for 3/4 top-down silhouette!
      painter.sphere3D(-rx * 7.2, -ry * 7.2, 14.2 + bodyZ, 4.0, 3.4, p.armor, { ...opt, zBias: 1 });
      painter.sphere3D(rx * 7.2, ry * 7.2, 14.2 + bodyZ, 4.0, 3.4, p.armor, { ...opt, zBias: 1 });
      // Gold shoulder rims
      painter.sphere3D(-rx * 7.6, -ry * 7.6, 15.2 + bodyZ, 2.2, 1.8, p.gold, { ...opt, zBias: 2 });
      painter.sphere3D(rx * 7.6, ry * 7.6, 15.2 + bodyZ, 2.2, 1.8, p.gold, { ...opt, zBias: 2 });

      // 6. Horned Helm (seen from 3/4 overhead)
      const headZ = 19.5 + bodyZ;
      painter.sphere3D(fx * 0.8, fy * 0.8, headZ, 5.0, 4.6, p.armor, { ...opt, zBias: 4 });
      // Swept Gold Horns
      painter.capsule3D(
        -rx * 3.8, -ry * 3.8, headZ + 1.5,
        -rx * 7.5 - fx * 1.5, -ry * 7.5 - fy * 1.5, headZ + 6.5,
        1.8, 0.5, p.gold, { ...opt, zBias: 5 }
      );
      painter.capsule3D(
        rx * 3.8, ry * 3.8, headZ + 1.5,
        rx * 7.5 - fx * 1.5, ry * 7.5 - fy * 1.5, headZ + 6.5,
        1.8, 0.5, p.gold, { ...opt, zBias: 5 }
      );

      // Glowing Crimson/Amber Eyes (visible when facing camera or 3/4)
      if (fy > -0.2) {
        const eL = painter.project3D(fx * 4.2 - rx * 1.8, fy * 4.2 - ry * 1.8, headZ - 0.5, cx, cy);
        const eR = painter.project3D(fx * 4.2 + rx * 1.8, fy * 4.2 + ry * 1.8, headZ - 0.5, cx, cy);
        painter.put(eL.x, eL.y, 0xff22aaff, eL.z + 8, true);
        painter.put(eR.x, eR.y, 0xff22aaff, eR.z + 8, true);
        painter.glowDot(eL.x, eL.y, 3.8, "#ff4422", 0.9);
        painter.glowDot(eR.x, eR.y, 3.8, "#ff4422", 0.9);
      }

      // 7. Weapon Arm + Heavy Runeblade
      const swAngle = yaw + swordYaw;
      const sx = Math.sin(swAngle);
      const sy = Math.cos(swAngle);
      const handX = rx * 7.5 + sx * 4.5;
      const handY = ry * 7.5 + sy * 4.5;
      const handZ = 11.0 + bodyZ;

      // Gauntlet
      painter.capsule3D(rx * 7.0, ry * 7.0, 13.5 + bodyZ, handX, handY, handZ, 2.0, 1.8, p.armor, { ...opt, zBias: 3 });

      // Runeblade extending from hand
      const tipX = handX + sx * 15.5;
      const tipY = handY + sy * 15.5;
      const tipZ = handZ + Math.sin(swordPitch) * 8.0;
      painter.capsule3D(handX, handY, handZ, tipX, tipY, tipZ, 1.9, 0.7, p.blade, {
        ...opt,
        zBias: 6,
        rim: "#ffffff",
        rimStrength: 0.75,
      });
      // Glowing blade core
      const midP = painter.project3D((handX + tipX) * 0.5, (handY + tipY) * 0.5, (handZ + tipZ) * 0.5, cx, cy);
      painter.glowDot(midP.x, midP.y, 5.0, "#ff3366", 0.6);

      // 8. 3/4 Top-Down Horizontal Slash VFX
      if (slashState > 0 && slashState < 0.9) {
        const isHero = slashState > 0.12 && slashState < 0.55;
        const arcColor = isHero ? "#ffffff" : "#ff9ec4";
        const glowColor = isHero ? "#ff3355" : "#ff6622";
        painter.slashArc3D(
          cx,
          cy - 5,
          23,
          15, // foreshortened Y radius for 3/4 top-down plane!
          -0.25 + slashState * 0.4,
          2.65 + slashState * 0.35,
          isHero ? 4.8 : 2.8,
          arcColor,
          glowColor,
          isHero ? 1.3 : 0.85
        );
      }

      // Finalize 1px crisp silhouette outline
      painter.finalizeOutline(meta.outline);
    },
  };
}
