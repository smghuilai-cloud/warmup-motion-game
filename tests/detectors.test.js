import assert from 'node:assert/strict';
import { test } from './harness.mjs';
import { MoveDetector } from '../src/motion/detectors.js';

const FPS = 30;
const DT = 1 / FPS;

function features(overrides = {}) {
  return {
    palm: { x: 0, y: 0, z: 0 },
    scale: 0.1,
    open: false,
    fist: false,
    point: false,
    victory: false,
    pinch: false,
    fingers: { thumb: false, index: false, middle: false, ring: false, pinky: false },
    ...overrides,
  };
}

function actor(side, x, y, opts = {}) {
  return {
    side,
    x,
    y,
    z: opts.z ?? 0,
    vx: opts.vx ?? 0,
    vy: opts.vy ?? 0,
    vz: opts.vz ?? 0,
    speed: opts.speed ?? 0,
    scale: opts.scale ?? 0.1,
    features: opts.features ?? null,
    source: opts.source ?? 'hand',
    conf: 0.9,
  };
}

function pose({ shoulderY = 0.42, hipY = 0.6, torso = 0.3, legs = true, ankles = [0.9, 0.9], knees = [0.75, 0.75] } = {}) {
  const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0.9 }));
  lm[0] = { x: 0.5, y: 0.18, z: 0, visibility: 0.95 };
  lm[11] = { x: 0.38, y: shoulderY, z: 0, visibility: 0.95 };
  lm[12] = { x: 0.62, y: shoulderY, z: 0, visibility: 0.95 };
  lm[13] = { x: 0.3, y: shoulderY + 0.12, z: 0, visibility: 0.9 };
  lm[14] = { x: 0.7, y: shoulderY + 0.12, z: 0, visibility: 0.9 };
  lm[15] = { x: 0.26, y: shoulderY + 0.22, z: 0, visibility: 0.9 };
  lm[16] = { x: 0.74, y: shoulderY + 0.22, z: 0, visibility: 0.9 };
  lm[23] = { x: 0.42, y: hipY, z: 0, visibility: 0.95 };
  lm[24] = { x: 0.58, y: hipY, z: 0, visibility: 0.95 };
  lm[25] = { x: 0.43, y: knees[0], z: 0, visibility: 0.9 };
  lm[26] = { x: 0.57, y: knees[1], z: 0, visibility: 0.9 };
  lm[27] = { x: 0.43, y: ankles[0], z: 0, visibility: 0.9 };
  lm[28] = { x: 0.57, y: ankles[1], z: 0, visibility: 0.9 };
  return { shoulderY, hipY, torso, legsVisible: legs, landmarks: lm };
}

function input(t, actors, p = pose()) {
  return { t, actors, pose: p, hint: 'do the thing' };
}

function collect(detector, move, frames) {
  const reps = [];
  for (const f of frames) {
    const out = detector.update(move, f);
    reps.push(...out.reps);
  }
  return reps;
}

function run(move, frames) {
  const d = new MoveDetector();
  d.reset(move);
  return collect(d, move, frames);
}

test('clap counts on separation after a close approach', () => {
  const frames = [];
  let t = 0;
  for (let i = 0; i < 6; i += 1) frames.push(input((t += DT), [actor('left', 0.3, 0.4), actor('right', 0.7, 0.4)]));
  for (let i = 0; i < 5; i += 1) frames.push(input((t += DT), [actor('left', 0.48, 0.4), actor('right', 0.52, 0.4)]));
  for (let i = 0; i < 5; i += 1) frames.push(input((t += DT), [actor('left', 0.3, 0.4), actor('right', 0.7, 0.4)]));
  const reps = run('clap', frames);
  assert.equal(reps.length, 1);
});

test('point needs a short hold and a raised hand', () => {
  const p = features({ point: true, fingers: { index: true } });
  const frames = [];
  for (let i = 0; i < 18; i += 1) frames.push(input(i * DT, [actor('right', 0.6, 0.28, { features: p })]));
  const reps = run('point', frames);
  assert.ok(reps.length >= 1);
  assert.equal(reps[0].move, 'point');
});

test('point low at the hip does not count', () => {
  const p = features({ point: true, fingers: { index: true } });
  const frames = [];
  for (let i = 0; i < 18; i += 1) frames.push(input(i * DT, [actor('right', 0.6, 0.65, { features: p })]));
  assert.equal(run('point', frames).length, 0);
});

test('punch counts a fast fist toward the camera', () => {
  const fist = features({ fist: true });
  const frames = [input(0, [actor('right', 0.55, 0.5, { features: fist })]), input(DT, [actor('right', 0.55, 0.5, { features: fist, vz: -1.3, speed: 1.5 })])];
  const reps = run('punch', frames);
  assert.equal(reps.length, 1);
});

test('slam counts a downward fist', () => {
  const fist = features({ fist: true });
  const frames = [input(0, [actor('right', 0.55, 0.55, { features: fist })]), input(DT, [actor('right', 0.55, 0.58, { features: fist, vy: 1.2, speed: 1.3 })])];
  assert.equal(run('slam', frames).length, 1);
});

test('throw counts a fast upward open hand', () => {
  const open = features({ open: true });
  const frames = [input(0, [actor('right', 0.55, 0.5, { features: open })]), input(DT, [actor('right', 0.55, 0.4, { features: open, vy: -1.2, speed: 2.0 })])];
  assert.equal(run('throw', frames).length, 1);
});

test('bye counts a raised open hand waving twice', () => {
  const open = features({ open: true });
  const frames = [];
  let t = 0;
  const xs = [0.45, 0.5, 0.55, 0.5, 0.45, 0.5, 0.55];
  for (const x of xs) frames.push(input((t += DT), [actor('right', x, 0.3, { features: open })]));
  assert.ok(run('bye', frames).length >= 1);
});

test('fan does not count a still open hand', () => {
  const open = features({ open: true });
  const frames = [];
  for (let i = 0; i < 30; i += 1) frames.push(input(i * DT, [actor('right', 0.5, 0.5, { features: open })]));
  assert.equal(run('fan', frames).length, 0);
});

test('fan accepts a vertical window-wiping motion', () => {
  const open = features({ open: true });
  const frames = [];
  let t = 0;
  for (const y of [0.5, 0.56, 0.62, 0.56, 0.5, 0.56, 0.62]) {
    frames.push(input((t += DT), [actor('right', 0.5, y, { features: open })]));
  }
  const reps = run('fan', frames);
  assert.ok(reps.length >= 1, `wipe got ${reps.length}`);
  assert.equal(reps[0].move, 'fan');
  assert.equal(reps[0].wipe, true);
});

test('shake accepts a single finger swipe (phone screen)', () => {
  const point = features({ point: true, fingers: { index: true } });
  const frames = [];
  let t = 0;
  for (const x of [0.4, 0.45, 0.5, 0.55, 0.6]) {
    frames.push(input((t += DT), [actor('right', x, 0.56, { features: point, speed: 0.8 })]));
  }
  const reps = run('shake', frames);
  assert.equal(reps.length, 1);
  assert.equal(reps[0].swipe, true);
});

test('shake does not count a still point', () => {
  const point = features({ point: true, fingers: { index: true } });
  const frames = [];
  for (let i = 0; i < 40; i += 1) frames.push(input(i * DT, [actor('right', 0.5, 0.3, { features: point })]));
  assert.equal(run('shake', frames).length, 0);
});

test('wipe still works when hand landmarks are missing (pose-only)', () => {
  const frames = [];
  let t = 0;
  for (const y of [0.5, 0.56, 0.62, 0.56, 0.5, 0.56, 0.62]) {
    frames.push(input((t += DT), [actor('right', 0.5, y, { source: 'pose' })]));
  }
  const reps = run('fan', frames);
  assert.ok(reps.length >= 1);
});

test('phone swipe still works when hand landmarks are missing (pose-only)', () => {
  const frames = [];
  let t = 0;
  for (const x of [0.4, 0.45, 0.5, 0.55, 0.6]) {
    frames.push(input((t += DT), [actor('right', x, 0.56, { source: 'pose', speed: 0.8 })]));
  }
  const reps = run('shake', frames);
  assert.equal(reps.length, 1);
});

test('walk counts alternating knee lifts', () => {
  const frames = [];
  let t = 0;
  for (let i = 0; i < 30; i += 1) {
    const lift = i % 10 < 5;
    const p = pose({
      ankles: lift ? [0.78, 0.9] : [0.9, 0.78],
      knees: lift ? [0.64, 0.75] : [0.75, 0.64],
      legs: true,
    });
    frames.push(input((t += DT), [actor('left', 0.4, 0.5), actor('right', 0.6, 0.5)], p));
  }
  const reps = run('walk', frames);
  assert.ok(reps.length >= 2, `expected at least 2 steps, got ${reps.length}`);
});

test('walk falls back to arms when legs are out of frame', () => {
  const frames = [];
  let t = 0;
  for (let i = 0; i < 24; i += 1) {
    const up = i % 8 < 4;
    frames.push(input((t += DT), [
      actor('left', 0.4, up ? 0.45 : 0.62, { vy: up ? -1.1 : 1.0, speed: 1.2 }),
      actor('right', 0.6, up ? 0.62 : 0.45, { vy: up ? 1.0 : -1.1, speed: 1.2 }),
    ], pose({ legs: false })));
  }
  assert.ok(run('walk', frames).length >= 1);
});

test('knock needs two forward taps', () => {
  const fist = features({ fist: true });
  const frames = [];
  let t = 0;
  for (let i = 0; i < 12; i += 1) frames.push(input((t += DT), [actor('right', 0.55, 0.45, { features: fist, z: 0 })]));
  for (let i = 0; i < 4; i += 1) frames.push(input((t += DT), [actor('right', 0.55, 0.45, { features: fist, z: -0.08 })]));
  for (let i = 0; i < 8; i += 1) frames.push(input((t += DT), [actor('right', 0.55, 0.45, { features: fist, z: 0 })]));
  for (let i = 0; i < 4; i += 1) frames.push(input((t += DT), [actor('right', 0.55, 0.45, { features: fist, z: -0.08 })]));
  for (let i = 0; i < 8; i += 1) frames.push(input((t += DT), [actor('right', 0.55, 0.45, { features: fist, z: 0 })]));
  assert.equal(run('knock', frames).length, 1);
});

test('idle open hands produce no reps', () => {
  const open = features({ open: true });
  const frames = [];
  for (let i = 0; i < 60; i += 1) frames.push(input(i * DT, [actor('left', 0.4, 0.45, { features: open }), actor('right', 0.6, 0.45, { features: open })]));
  for (const move of ['clap', 'punch', 'slam', 'fan', 'bye', 'throw', 'point']) {
    assert.equal(run(move, frames).length, 0, `${move} false positive`);
  }
});
