import test from "node:test";
import assert from "node:assert/strict";
import { createActorFrame, clearActorFrame, ActorPainter, compositeFrame } from "../src/engine.js";
import { encodePNG } from "../src/png.js";
import { Rng, clamp, lerp, solveIK } from "../src/math.js";
import { VOID_STALKER_META, createVoidStalker } from "../src/enemies/void-stalker.js";

test("encodePNG writes a valid PNG signature and IHDR dimensions", () => {
  const rgba = new Uint8Array(4 * 4 * 4);
  const png = encodePNG(rgba, 4, 4, 1);
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  assert.equal(view.getUint32(16), 4);
  assert.equal(view.getUint32(20), 4);
});

test("Rng is deterministic for the same seed", () => {
  const a = new Rng(1234);
  const b = new Rng(1234);
  for (let i = 0; i < 8; i++) assert.equal(a.next(), b.next());
});

test("math helpers clamp, interpolate and solve IK", () => {
  assert.equal(clamp(5, 0, 1), 1);
  assert.equal(clamp(-5, 0, 1), 0);
  assert.equal(lerp(10, 20, 0.25), 12.5);
  const { jx, jy, ex, ey } = solveIK(0, 0, 6, 0, 5, 5);
  assert.ok(Math.abs(Math.hypot(jx, jy) - 5) < 1e-6);
  assert.ok(Math.abs(Math.hypot(ex - jx, ey - jy) - 5) < 1e-6);
  assert.ok(Math.abs(ex - 6) < 1e-6);
  assert.ok(Math.abs(ey) < 1e-6);
});

test("actor frame compositing returns transparent RGBA pixels", () => {
  const frame = createActorFrame(8, 8);
  clearActorFrame(frame);
  const rgba = compositeFrame(frame);
  assert.equal(rgba.length, 8 * 8 * 4);
  assert.ok(rgba.every((value) => value === 0));
});

test("void stalker frames render deterministically", () => {
  const render = () => {
    const actor = createVoidStalker();
    const frame = createActorFrame(VOID_STALKER_META.width, VOID_STALKER_META.height);
    const painter = new ActorPainter(frame);
    clearActorFrame(frame);
    actor.draw(painter, "idle", 0, 8);
    return compositeFrame(frame);
  };
  const first = render();
  const second = render();
  assert.deepEqual(first, second);
  assert.ok(first.some((value) => value !== 0), "rendered frame should not be empty");
});
