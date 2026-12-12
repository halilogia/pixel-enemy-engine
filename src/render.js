import { mkdirSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createActorFrame, clearActorFrame, ActorPainter, compositeFrame } from "./engine.js";
import { encodePNG } from "./png.js";
import { VOID_STALKER_META, createVoidStalker } from "./enemies/void-stalker.js";
import { ABYSS_REAVER_META, createAbyssReaver } from "./enemies/abyss-reaver.js";

import { SANDWORM_META, createSandworm } from "./enemies/sandworm.js";

const REGISTRY = {
  "sandworm": { meta: SANDWORM_META, create: createSandworm },
  "void-stalker": { meta: VOID_STALKER_META, create: createVoidStalker },
  "abyss-reaver": { meta: ABYSS_REAVER_META, create: createAbyssReaver },
};

const targetId = process.argv[2] || "abyss-reaver";
const entry = REGISTRY[targetId];
if (!entry) throw new Error(`Unknown enemy: ${targetId}`);

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = join(__dirname, "..", "out");
mkdirSync(outDir, { recursive: true });

const meta = entry.meta;
const actor = entry.create();
const frame = createActorFrame(meta.width, meta.height);
const painter = new ActorPainter(frame);

const animNames = Object.keys(meta.animations);
const allFramesRGBA = [];
const asepriteFrames = {};
const asepriteTags = [];

let globalIdx = 0;
for (const animName of animNames) {
  const anim = meta.animations[animName];
  const from = globalIdx;
  for (let f = 0; f < anim.frames; f++) {
    clearActorFrame(frame);
    actor.draw(painter, animName, f, anim.frames);
    const rgba = compositeFrame(frame);
    allFramesRGBA.push({ animName, f, rgba });
    asepriteFrames[`${meta.id}_${animName}_${f}.png`] = {
      frame: { x: globalIdx * meta.width, y: 0, w: meta.width, h: meta.height },
      rotated: false,
      trimmed: false,
      spriteSourceSize: { x: 0, y: 0, w: meta.width, h: meta.height },
      sourceSize: { w: meta.width, h: meta.height },
      duration: Math.round(1000 / anim.fps),
    };
    globalIdx++;
  }
  asepriteTags.push({
    name: animName,
    from,
    to: globalIdx - 1,
    direction: "forward",
  });
}

// 1. Export 1x Game-Ready Sprite Sheet
const sheetW = meta.width * allFramesRGBA.length;
const sheetH = meta.height;
const sheetRGBA = new Uint8Array(sheetW * sheetH * 4);

for (let i = 0; i < allFramesRGBA.length; i++) {
  const src = allFramesRGBA[i].rgba;
  const xOff = i * meta.width;
  for (let y = 0; y < meta.height; y++) {
    for (let x = 0; x < meta.width; x++) {
      const si = (y * meta.width + x) * 4;
      const di = (y * sheetW + (xOff + x)) * 4;
      sheetRGBA[di] = src[si];
      sheetRGBA[di + 1] = src[si + 1];
      sheetRGBA[di + 2] = src[si + 2];
      sheetRGBA[di + 3] = src[si + 3];
    }
  }
}

// Oyun şeridi: yalnızca ilk animasyon (anims.json kare sayısıyla uyumlu)
{
  const n = meta.animations[animNames[0]].frames;
  const gw = meta.width * n;
  const g = new Uint8Array(gw * meta.height * 4);
  for (let y = 0; y < meta.height; y++) g.set(sheetRGBA.subarray(y * sheetW * 4, y * sheetW * 4 + gw * 4), y * gw * 4);
  writeFileSync(join(outDir, `${meta.id}_game.png`), encodePNG(g, gw, meta.height, 1));
}
writeFileSync(join(outDir, `${meta.id}_sheet.png`), encodePNG(sheetRGBA, sheetW, sheetH, 1));
writeFileSync(
  join(outDir, `${meta.id}_sheet.json`),
  JSON.stringify(
    {
      frames: asepriteFrames,
      meta: {
        app: "pixel-enemy-engine",
        version: "0.1.0",
        image: `${meta.id}_sheet.png`,
        size: { w: sheetW, h: sheetH },
        scale: "1",
        frameTags: asepriteTags,
        pivot: meta.pivot,
        description: meta.description,
        tags: meta.tags,
      },
    },
    null,
    2
  )
);

// 2. Export 4x Upscaled Preview Grid (3 rows: idle, walk, attack on dark slate + subtle ground line)
const maxCols = Math.max(...animNames.map((n) => meta.animations[n].frames));
const prevW = maxCols * meta.width;
const prevH = animNames.length * meta.height;
const prevRGBA = new Uint8Array(prevW * prevH * 4);

// Fill dark checker background + ground line at y=55
for (let row = 0; row < animNames.length; row++) {
  for (let y = 0; y < meta.height; y++) {
    for (let x = 0; x < prevW; x++) {
      const py = row * meta.height + y;
      const di = (py * prevW + x) * 4;
      const checker = (((x >> 3) + (py >> 3)) & 1) === 0;
      const isGround = y === 56;
      prevRGBA[di] = isGround ? 52 : checker ? 22 : 28;
      prevRGBA[di + 1] = isGround ? 48 : checker ? 20 : 25;
      prevRGBA[di + 2] = isGround ? 72 : checker ? 34 : 42;
      prevRGBA[di + 3] = 255;
    }
  }
}

let cursor = 0;
for (let row = 0; row < animNames.length; row++) {
  const count = meta.animations[animNames[row]].frames;
  for (let col = 0; col < count; col++) {
    const src = allFramesRGBA[cursor++].rgba;
    for (let y = 0; y < meta.height; y++) {
      for (let x = 0; x < meta.width; x++) {
        const si = (y * meta.width + x) * 4;
        const a = src[si + 3] / 255;
        if (a <= 0) continue;
        const py = row * meta.height + y;
        const px = col * meta.width + x;
        const di = (py * prevW + px) * 4;
        prevRGBA[di] = Math.round(src[si] * a + prevRGBA[di] * (1 - a));
        prevRGBA[di + 1] = Math.round(src[si + 1] * a + prevRGBA[di + 1] * (1 - a));
        prevRGBA[di + 2] = Math.round(src[si + 2] * a + prevRGBA[di + 2] * (1 - a));
        prevRGBA[di + 3] = 255;
      }
    }
  }
}

const previewPath = join(outDir, `${meta.id}_preview_4x.png`);
writeFileSync(previewPath, encodePNG(prevRGBA, prevW, prevH, 4));
console.log(`Rendered ${allFramesRGBA.length} frames -> ${previewPath}`);

// 3. Generate/update out/catalog.json for searchable enemy discovery
const catalog = {
  engine: "pixel-enemy-engine",
  version: "0.1.0",
  enemies: Object.values(REGISTRY).map(({ meta: m }) => ({
    id: m.id,
    width: m.width,
    height: m.height,
    pivot: m.pivot,
    animations: m.animations,
    description: m.description,
    tags: m.tags,
    files: {
      sheet: `${m.id}_sheet.png`,
      sheetJson: `${m.id}_sheet.json`,
      preview: `${m.id}_preview_4x.png`,
    },
  })),
};
writeFileSync(join(outDir, "catalog.json"), JSON.stringify(catalog, null, 2));
