import { solveIK, VerletChain, clamp, easeOutCubic, easeInOutSine } from "../math.js";

export const VOID_STALKER_META = {
  id: "void-stalker",
  description:
    "Side-scroller horned skeletal alien wizard/reaper with tattered purple cape, glowing cyan core & eyes, and crescent scythe (boynuzlu iskelet uzaylı büyücü, mor pelerin, hilal tırpan, camgöbeği çekirdek).",
  tags: [
    "alien",
    "uzaylı",
    "crescent",
    "hilal",
    "wizard",
    "büyücü",
    "scythe",
    "tırpan",
    "cyan-core",
    "horned",
    "boynuzlu",
    "purple-cape",
    "mor-pelerin",
    "void",
    "skeleton",
    "iskelet",
    "reaper",
    "side-scroller",
  ],
  width: 64,
  height: 64,
  pivot: [32, 56],
  outline: "#0b0814",
  palettes: {
    armor: ["#1e1933", "#31294f", "#4d417a", "#7565ab", "#a89ae0"],
    bone: ["#4f445c", "#7d708c", "#b5a8c4", "#e6dcf0", "#ffffff"],
    cape: ["#181126", "#2a1d42", "#432c69", "#624394"],
    blade: ["#212b38", "#3d526b", "#6488ad", "#a6d1f5", "#ffffff"],
  },
  animations: {
    idle: { frames: 8, fps: 10, loop: true },
    walk: { frames: 8, fps: 12, loop: true },
    attack: { frames: 10, fps: 14, loop: false },
  },
};

export function createVoidStalker() {
  const cape = new VerletChain(6, 3.6, 26, 26);

  // Pre-warm cape for clean loop start
  for (let i = 0; i < 40; i++) {
    cape.step(27, 27, -45, 190, 0.88, 1 / 60);
  }

  return {
    draw(painter, anim, frameIdx, totalFrames) {
      const t = frameIdx / Math.max(1, totalFrames - (VOID_STALKER_META.animations[anim].loop ? 0 : 1));
      const phase = t * Math.PI * 2;
      const p = VOID_STALKER_META.palettes;

      // Ground contact y = 55
      const groundY = 55;
      let hipX = 30;
      let hipY = 39;
      let torsoLean = 0.15;
      let armAngle = 0.38;
      let armReach = 9.5;
      let slashState = 0; // 0 = none, >0 = slash progress
      let windX = -55 + Math.sin(phase) * 30;

      // Foot targets (2-bone IK)
      let fFootX = 35, fFootY = groundY;
      let bFootX = 25, bFootY = groundY;

      if (anim === "idle") {
        const breath = Math.sin(phase);
        hipY = 39 + breath * 1.1;
        torsoLean = 0.12 + breath * 0.04;
        armAngle = 0.38 + breath * 0.08;
      } else if (anim === "walk") {
        const stride = 6.5;
        const lift = 4.5;
        // Front leg
        fFootX = 30 + Math.sin(phase) * stride;
        fFootY = groundY - Math.max(0, Math.cos(phase)) * lift;
        // Back leg (180 deg out of phase)
        bFootX = 30 + Math.sin(phase + Math.PI) * stride;
        bFootY = groundY - Math.max(0, Math.cos(phase + Math.PI)) * lift;

        hipY = 38.5 - Math.abs(Math.sin(phase)) * 1.8;
        torsoLean = 0.28 + Math.sin(phase * 2) * 0.04;
        armAngle = 0.45 + Math.sin(phase + 0.6) * 0.18;
        windX = -105 + Math.sin(phase) * 35;
      } else if (anim === "attack") {
        if (t < 0.35) {
          // Windup
          const w = easeInOutSine(t / 0.35);
          hipX = 30 - w * 4;
          hipY = 39 + w * 1.5;
          torsoLean = 0.12 - w * 0.45;
          armAngle = 0.38 - w * 2.15;
          fFootX = 35 - w * 2;
          bFootX = 25 - w * 2;
          windX = 70;
        } else if (t < 0.62) {
          // Strike!
          const s = easeOutCubic((t - 0.35) / 0.27);
          hipX = 26 + s * 9;
          hipY = 40.5 - Math.sin(s * Math.PI) * 2.5;
          torsoLean = -0.33 + s * 0.85;
          armAngle = -1.77 + s * 2.55;
          fFootX = 33 + s * 7;
          bFootX = 23 + s * 2;
          slashState = s;
          windX = -165;
        } else {
          // Recovery
          const r = easeInOutSine((t - 0.62) / 0.38);
          hipX = 35 - r * 5;
          hipY = 39;
          torsoLean = 0.52 - r * 0.4;
          armAngle = 0.78 - r * 0.4;
          fFootX = 40 - r * 5;
          bFootX = 25;
          windX = -55;
        }
      }

      // Compute spine & head
      const spineLen = 12;
      const shoulderX = hipX + Math.sin(torsoLean) * spineLen;
      const shoulderY = hipY - Math.cos(torsoLean) * spineLen;
      const headX = shoulderX + Math.sin(torsoLean * 0.7) * 5.5 + 1.5;
      const headY = shoulderY - Math.cos(torsoLean * 0.7) * 5.5;

      // Step Verlet cape
      cape.step(shoulderX - 2.5, shoulderY + 1, windX, 185, 0.86, 1 / 45);

      // 1. Tattered Shadow Cape (behind body)
      painter.cape(cape.pts, 4.4, 1.8, p.cape, { z: -4, rim: "#624394", rimStrength: 0.45 });

      // 2. Back Leg (2-bone IK)
      const bLeg = solveIK(hipX - 1.5, hipY, bFootX, bFootY, 8.5, 8.5, 1);
      painter.capsule(hipX - 1.5, hipY, bLeg.jx, bLeg.jy, 2.3, 1.8, p.armor, { z: -2 });
      painter.capsule(bLeg.jx, bLeg.jy, bLeg.ex, bLeg.ey, 1.7, 1.2, p.armor, { z: -2 });
      painter.ellipse(bLeg.ex + 1, bLeg.ey, 2.2, 1.2, 0, p.armor, { z: -2 });

      // 3. Torso & Ribcage Armor
      painter.capsule(hipX, hipY, shoulderX, shoulderY, 3.2, 4.6, p.armor, {
        z: 0,
        rim: "#a89ae0",
        rimStrength: 0.6,
      });
      // Glowing Void Core on chest
      const corePulse = 0.7 + 0.3 * Math.sin(phase * 2);
      painter.ellipse(shoulderX + 1.5, shoulderY + 4, 1.6, 1.6, 0, ["#00f0ff"], { z: 1.5, flat: true });
      painter.glowDot(shoulderX + 1.5, shoulderY + 4, 5.5, "#00e5ff", 0.55 * corePulse);

      // 4. Front Leg (2-bone IK)
      const fLeg = solveIK(hipX + 1.5, hipY, fFootX, fFootY, 8.5, 8.5, 1);
      painter.capsule(hipX + 1.5, hipY, fLeg.jx, fLeg.jy, 2.5, 1.9, p.armor, {
        z: 2,
        rim: "#a89ae0",
        rimStrength: 0.5,
      });
      painter.capsule(fLeg.jx, fLeg.jy, fLeg.ex, fLeg.ey, 1.8, 1.3, p.armor, { z: 2 });
      painter.ellipse(fLeg.ex + 1.2, fLeg.ey, 2.4, 1.3, 0, p.armor, { z: 2 });

      // 5. Skull / Horned Helm
      painter.ellipse(headX, headY, 4.2, 4.6, torsoLean * 0.4, p.bone, {
        z: 3,
        rim: "#ffffff",
        rimStrength: 0.5,
      });
      // Swept Horns (crescent/capsules)
      painter.capsule(headX - 1, headY - 3.5, headX - 5.5, headY - 8.5, 1.6, 0.5, p.bone, { z: 2.5 });
      painter.capsule(headX + 1.5, headY - 3.5, headX - 1.5, headY - 9.5, 1.7, 0.5, p.bone, { z: 3.5 });

      // Glowing Cyan Eyes (additive light!)
      const eyeX = headX + 2.2;
      const eyeY = headY - 0.3;
      painter.put(eyeX, eyeY, 0xffffffff, 4, true);
      painter.put(eyeX + 1, eyeY, 0xfffff000, 4, true);
      painter.glowDot(eyeX + 0.5, eyeY, 4.5, "#00f0ff", 0.95);

      // 6. Shoulder Pauldron
      painter.ellipse(shoulderX, shoulderY, 4.2, 3.0, torsoLean - 0.2, p.armor, {
        z: 5,
        rim: "#a89ae0",
        rimStrength: 0.7,
      });

      // 7. Weapon Arm + Scythe
      const handX = shoulderX + Math.cos(armAngle) * armReach;
      const handY = shoulderY + Math.sin(armAngle) * armReach;
      const elbow = solveIK(shoulderX, shoulderY, handX, handY, 6, 6, -1);
      painter.capsule(shoulderX, shoulderY, elbow.jx, elbow.jy, 1.8, 1.4, p.armor, { z: 5.5 });
      painter.capsule(elbow.jx, elbow.jy, elbow.ex, elbow.ey, 1.4, 1.2, p.armor, { z: 5.5 });

      // Scythe shaft (angled menacingly forward-up)
      const shaftAngle = armAngle - 0.85;
      const tipX = handX + Math.cos(shaftAngle) * 14;
      const tipY = handY + Math.sin(shaftAngle) * 14;
      const buttX = handX - Math.cos(shaftAngle) * 10;
      const buttY = handY - Math.sin(shaftAngle) * 10;
      painter.capsule(buttX, buttY, tipX, tipY, 1.1, 1.0, p.armor, { z: 6 });

      // Scythe Crescent Blade
      painter.crescent(
        tipX + Math.cos(shaftAngle + 1.35) * 3.5,
        tipY + Math.sin(shaftAngle + 1.35) * 3.5,
        8.5,
        6.5,
        2.5,
        1.2,
        shaftAngle + 0.95,
        p.blade,
        { z: 6.5, edgeColor: "#ffffff", rim: "#a6d1f5", rimStrength: 0.8 }
      );
      painter.glowDot(tipX, tipY, 4.5, "#b84dff", 0.55);

      // 8. Attack Slash VFX (pixelfx-style hero frame + additive smear!)
      if (slashState > 0 && slashState < 0.92) {
        const isHero = slashState > 0.12 && slashState < 0.55;
        const arcColor = isHero ? "#ffffff" : "#8cf5ff";
        const glowColor = isHero ? "#00f0ff" : "#9d4dff";
        painter.slashArc(
          shoulderX + 3,
          shoulderY + 2,
          23,
          -1.25 + slashState * 0.35,
          1.15 + slashState * 0.3,
          isHero ? 4.5 : 2.8,
          arcColor,
          glowColor,
          isHero ? 1.25 : 0.8
        );
      }

      // Finalize 1px crisp silhouette outline + orphan cleanup
      painter.finalizeOutline(VOID_STALKER_META.outline);
    },
  };
}
