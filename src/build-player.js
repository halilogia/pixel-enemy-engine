import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = join(__dirname, "..", "out");

const enemies = ["abyss-reaver", "void-stalker"].map((id) => ({
  id,
  label: id === "abyss-reaver" ? "Abyss Reaver (3/4 Top-Down)" : "Void Stalker (Side-Scroller)",
  sheetB64: readFileSync(join(outDir, `${id}_sheet.png`)).toString("base64"),
  meta: JSON.parse(readFileSync(join(outDir, `${id}_sheet.json`), "utf8")),
}));

const html = `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8" />
<title>Pixel Enemy Engine — Frame Player</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    background: #111019;
    color: #e6e2f0;
    font-family: system-ui, -apple-system, sans-serif;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 100vh;
    gap: 14px;
    padding: 20px;
  }
  .stage-wrap {
    background: repeating-conic-gradient(#1a1826 0% 25%, #15131f 0% 50%) 50% / 24px 24px;
    border: 1px solid #2d2942;
    border-radius: 10px;
    padding: 24px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  canvas { image-rendering: pixelated; image-rendering: crisp-edges; }
  .controls {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    justify-content: center;
    background: #191724;
    border: 1px solid #2d2942;
    padding: 10px 14px;
    border-radius: 8px;
  }
  button {
    background: #28243a;
    color: #e6e2f0;
    border: 1px solid #3c3657;
    padding: 6px 12px;
    border-radius: 6px;
    cursor: pointer;
    font-size: 13px;
  }
  button:hover { background: #36314f; }
  button.active { background: #5b48a8; border-color: #8470d6; color: #fff; }
  .info { font-size: 13px; color: #a8a0c2; min-width: 110px; text-align: center; }
  label { font-size: 12px; color: #a8a0c2; display: flex; align-items: center; gap: 6px; }
  .strip {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
    justify-content: center;
    max-width: 720px;
  }
  .thumb {
    border: 2px solid #2d2942;
    border-radius: 4px;
    background: #171522;
    cursor: pointer;
    padding: 2px;
  }
  .thumb.active { border-color: #00f0ff; }
</style>
</head>
<body>
  <div class="controls" id="enemyTabs"></div>
  <div class="controls" id="animTabs"></div>

  <div class="stage-wrap">
    <canvas id="stage" width="384" height="384"></canvas>
  </div>

  <div class="controls">
    <button id="prevBtn">&lt; Önceki</button>
    <button id="playBtn">Duraklat</button>
    <button id="nextBtn">Sonraki &gt;</button>
    <span class="info" id="frameInfo">Kare 1 / 8</span>
    <label>FPS <input type="range" id="fpsRange" min="1" max="24" value="10" /><span id="fpsVal">10</span></label>
    <label>Zoom
      <select id="zoomSel">
        <option value="4">4x</option>
        <option value="6" selected>6x</option>
        <option value="8">8x</option>
      </select>
    </label>
  </div>

  <div class="strip" id="strip"></div>

<script>
const ENEMIES = ${JSON.stringify(enemies)};
const images = {};
ENEMIES.forEach(e => {
  const im = new Image();
  im.src = "data:image/png;base64," + e.sheetB64;
  images[e.id] = im;
});

const stage = document.getElementById("stage");
const ctx = stage.getContext("2d");
const frameInfo = document.getElementById("frameInfo");
const playBtn = document.getElementById("playBtn");
const fpsRange = document.getElementById("fpsRange");
const fpsVal = document.getElementById("fpsVal");
const zoomSel = document.getElementById("zoomSel");
const enemyTabs = document.getElementById("enemyTabs");
const animTabs = document.getElementById("animTabs");
const strip = document.getElementById("strip");

let currentEnemy = ENEMIES[0];
let currentTag = currentEnemy.meta.meta.frameTags[0];
let localIdx = 0;
let playing = true;
let fps = 10;
let zoom = 6;
let lastTime = 0;
let acc = 0;

function getFrames() { return Object.values(currentEnemy.meta.frames); }
function getTags() { return currentEnemy.meta.meta.frameTags; }

function buildEnemyTabs() {
  enemyTabs.innerHTML = "";
  for (const e of ENEMIES) {
    const b = document.createElement("button");
    b.textContent = e.label;
    if (e === currentEnemy) b.classList.add("active");
    b.onclick = () => {
      currentEnemy = e;
      currentTag = getTags()[0];
      localIdx = 0;
      acc = 0;
      buildEnemyTabs();
      buildAnimTabs();
      buildStrip();
      draw();
    };
    enemyTabs.appendChild(b);
  }
}

function buildAnimTabs() {
  animTabs.innerHTML = "";
  for (const tag of getTags()) {
    const b = document.createElement("button");
    b.textContent = tag.name.toUpperCase();
    if (tag === currentTag) b.classList.add("active");
    b.onclick = () => {
      currentTag = tag;
      localIdx = 0;
      acc = 0;
      buildAnimTabs();
      buildStrip();
      draw();
    };
    animTabs.appendChild(b);
  }
}

function buildStrip() {
  strip.innerHTML = "";
  const count = currentTag.to - currentTag.from + 1;
  const frameList = getFrames();
  const img = images[currentEnemy.id];
  for (let i = 0; i < count; i++) {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    c.className = "thumb" + (i === localIdx ? " active" : "");
    const tctx = c.getContext("2d");
    tctx.imageSmoothingEnabled = false;
    const fr = frameList[currentTag.from + i].frame;
    tctx.drawImage(img, fr.x, fr.y, fr.w, fr.h, 0, 0, 64, 64);
    c.onclick = () => {
      playing = false;
      playBtn.textContent = "Oynat";
      localIdx = i;
      draw();
    };
    strip.appendChild(c);
  }
}

function draw() {
  const count = currentTag.to - currentTag.from + 1;
  const frameList = getFrames();
  const fr = frameList[currentTag.from + localIdx].frame;
  const img = images[currentEnemy.id];
  stage.width = fr.w * zoom;
  stage.height = fr.h * zoom;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, stage.width, stage.height);
  ctx.drawImage(img, fr.x, fr.y, fr.w, fr.h, 0, 0, stage.width, stage.height);
  frameInfo.textContent = \`Kare \${localIdx + 1} / \${count}\`;
  [...strip.children].forEach((el, i) => el.classList.toggle("active", i === localIdx));
}

function loop(ts) {
  if (!lastTime) lastTime = ts;
  const dt = (ts - lastTime) / 1000;
  lastTime = ts;
  if (playing) {
    acc += dt;
    const step = 1 / fps;
    if (acc >= step) {
      acc %= step;
      const count = currentTag.to - currentTag.from + 1;
      localIdx = (localIdx + 1) % count;
      draw();
    }
  }
  requestAnimationFrame(loop);
}

playBtn.onclick = () => {
  playing = !playing;
  playBtn.textContent = playing ? "Duraklat" : "Oynat";
};
document.getElementById("prevBtn").onclick = () => {
  playing = false;
  playBtn.textContent = "Oynat";
  const count = currentTag.to - currentTag.from + 1;
  localIdx = (localIdx - 1 + count) % count;
  draw();
};
document.getElementById("nextBtn").onclick = () => {
  playing = false;
  playBtn.textContent = "Oynat";
  const count = currentTag.to - currentTag.from + 1;
  localIdx = (localIdx + 1) % count;
  draw();
};
fpsRange.oninput = () => {
  fps = Number(fpsRange.value);
  fpsVal.textContent = fps;
};
zoomSel.onchange = () => {
  zoom = Number(zoomSel.value);
  draw();
};

Promise.all(Object.values(images).map(im => new Promise(r => { if (im.complete) r(); else im.onload = r; }))).then(() => {
  buildEnemyTabs();
  buildAnimTabs();
  buildStrip();
  draw();
  requestAnimationFrame(loop);
});
</script>
</body>
</html>`;

const outPath = join(outDir, "player.html");
writeFileSync(outPath, html);
console.log("Player updated ->", outPath);
