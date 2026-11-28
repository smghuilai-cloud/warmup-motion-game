// Camera, MediaPipe models and the per-frame fusion of hands + body pose.

import {
  handFeatures,
  mirrorLandmarks,
  poseFeatures,
  POSE,
  angle,
} from './landmarks.js';

let visionPromise = null;

const VENDOR_URL = new URL('../../vendor/vision_bundle.mjs', import.meta.url).href;
const MODEL_BASE = new URL('../../models/', import.meta.url).href;
const WASM_BASE = new URL('../../wasm', import.meta.url).href;

async function loadVision() {
  if (!visionPromise) {
    visionPromise = import(VENDOR_URL);
  }
  return visionPromise;
}

async function createLandmarker(kind, fileset, delegate) {
  const vision = await loadVision();
  const model = kind === 'hand' ? 'hand_landmarker.task' : 'pose_landmarker_lite.task';
  const opts = {
    baseOptions: {
      modelAssetPath: new URL(model, MODEL_BASE).href,
      delegate,
    },
    runningMode: 'VIDEO',
    numHands: 2,
    numPoses: 1,
    minHandDetectionConfidence: 0.45,
    minHandPresenceConfidence: 0.45,
    minHandTrackingConfidence: 0.45,
    minPoseDetectionConfidence: 0.45,
    minPosePresenceConfidence: 0.45,
    minPoseTrackingConfidence: 0.45,
  };
  if (kind === 'hand') {
    return vision.HandLandmarker.createFromOptions(fileset, opts);
  }
  return vision.PoseLandmarker.createFromOptions(fileset, opts);
}

async function createWithFallback(kind, fileset, log) {
  try {
    return await createLandmarker(kind, fileset, 'GPU');
  } catch (err) {
    log?.(`${kind}: GPU unavailable, using CPU`);
    return createLandmarker(kind, fileset, 'CPU');
  }
}

export class Tracker {
  constructor() {
    this.hand = null;
    this.pose = null;
    this.running = false;
    this.raf = 0;
    this.lastTs = 0;
    this.lastVideoTime = -1;
    this.lastDetect = 0;
    this.history = new Map();
    this.lastFrame = null;
    this.failures = 0;
    this.video = null;
    this.onFrame = null;
    this.onError = null;
    this.onStatus = null;
    this.fps = 0;
    this.frames = 0;
    this.fpsAt = 0;
  }

  async load(onProgress = () => {}) {
    onProgress({ step: 'wasm', value: 0.08, text: '加载视觉引擎' });
    const vision = await loadVision();
    const fileset = await vision.FilesetResolver.forVisionTasks(WASM_BASE);
    onProgress({ step: 'hand', value: 0.35, text: '加载手部识别模型' });
    this.hand = await createWithFallback('hand', fileset, (m) => console.info(m));
    onProgress({ step: 'pose', value: 0.72, text: '加载身体识别模型' });
    this.pose = await createWithFallback('pose', fileset, (m) => console.info(m));
    onProgress({ step: 'ready', value: 1, text: '识别引擎就绪' });
  }

  start(video, { onFrame, onError, onStatus } = {}) {
    if (!this.hand || !this.pose) throw new Error('Models are not loaded');
    this.video = video;
    this.onFrame = onFrame;
    this.onError = onError;
    this.onStatus = onStatus;
    this.running = true;
    this.lastTs = 0;
    this.lastVideoTime = -1;
    this.lastDetect = 0;
    this.failures = 0;
    this.frames = 0;
    this.fpsAt = performance.now();
    const loop = () => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      this.tick();
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  tick() {
    const video = this.video;
    if (!video || video.readyState < 2 || !video.videoWidth) return;
    const now = performance.now();
    if (now - this.lastDetect < 30) return;
    if (video.currentTime === this.lastVideoTime && now - this.lastDetect < 110) return;
    this.lastVideoTime = video.currentTime;
    this.lastDetect = now;

    try {
      const ts = Math.max(now, this.lastTs + 1);
      this.lastTs = ts;
      const handRes = this.hand.detectForVideo(video, ts);
      const poseRes = this.pose.detectForVideo(video, ts + 0.5);
      const frame = this.fuse(handRes, poseRes, now / 1000);
      this.lastFrame = frame;
      this.frames += 1;
      if (now - this.fpsAt > 1000) {
        this.fps = Math.round((this.frames * 1000) / (now - this.fpsAt));
        this.frames = 0;
        this.fpsAt = now;
        this.onStatus?.({ fps: this.fps, ...frame.status });
      }
      this.failures = 0;
      this.onFrame?.(frame);
    } catch (err) {
      this.failures += 1;
      if (this.failures === 1) console.warn('Detection frame failed', err);
      if (this.failures > 24) {
        this.onError?.(err);
        this.stop();
      }
    }
  }

  fuse(handRes, poseRes, tSec) {
    const hands = [];
    const rawHands = [];
    const seenSides = new Set();

    for (let i = 0; i < (handRes.landmarks || []).length; i += 1) {
      const lm = mirrorLandmarks(handRes.landmarks[i]);
      const f = handFeatures(lm);
      const side = f.palm.x > 0.5 ? 'right' : 'left';
      if (seenSides.has(side)) continue;
      seenSides.add(side);
      const score = handRes.handedness?.[i]?.[0]?.score ?? 0.7;
      hands.push({
        side,
        x: f.palm.x,
        y: f.palm.y,
        z: f.palm.z,
        scale: f.scale,
        features: f,
        source: 'hand',
        conf: score,
        landmarks: lm,
      });
      rawHands.push({ landmarks: lm, side, score });
    }

    let pose = null;
    let poseLm = null;
    if (poseRes.landmarks?.length) {
      poseLm = mirrorLandmarks(poseRes.landmarks[0]);
      pose = { ...poseFeatures(poseLm), landmarks: poseLm };
    }

    const actors = [...hands];
    if (pose) {
      for (const side of ['left', 'right']) {
        if (seenSides.has(side)) continue;
        const wi = side === 'left' ? POSE.L_WRIST : POSE.R_WRIST;
        const ei = side === 'left' ? POSE.L_ELBOW : POSE.R_ELBOW;
        const si = side === 'left' ? POSE.L_SHOULDER : POSE.R_SHOULDER;
        const wrist = poseLm[wi];
        if (!wrist || (wrist.visibility ?? 0) < 0.35) continue;
        const elbow = poseLm[ei];
        const shoulder = poseLm[si];
        actors.push({
          side,
          x: wrist.x,
          y: wrist.y,
          z: wrist.z ?? 0,
          scale: null,
          features: null,
          source: 'pose',
          conf: wrist.visibility ?? 0.4,
          armAngle: shoulder && elbow ? angle(shoulder, elbow, wrist) : 180,
          landmarks: null,
        });
      }
    }

    this.enrich(actors, tSec);

    const status = {
      hands: Math.min(2, actors.length),
      legs: Boolean(pose?.legsVisible),
      body: Boolean(pose),
    };

    return {
      t: tSec,
      hands,
      rawHands,
      pose,
      actors,
      status,
      fps: this.fps,
    };
  }

  enrich(actors, tSec) {
    for (const a of actors) {
      const key = `${a.source}:${a.side}`;
      const last = this.history.get(key);
      let sx = a.x;
      let sy = a.y;
      let sz = a.z;
      let vx = 0;
      let vy = 0;
      let vz = 0;
      if (last && tSec - last.t > 0.001 && tSec - last.t < 0.28) {
        const dt = tSec - last.t;
        const alpha = 0.48;
        sx = last.sx + (a.x - last.sx) * alpha;
        sy = last.sy + (a.y - last.sy) * alpha;
        sz = last.sz + (a.z - last.sz) * alpha;
        vx = (sx - last.sx) / dt;
        vy = (sy - last.sy) / dt;
        vz = (sz - last.sz) / dt;
      }
      const speed = Math.hypot(vx, vy, vz * 0.65);
      this.history.set(key, { t: tSec, sx, sy, sz, vx, vy, vz, speed });
      a.x = sx;
      a.y = sy;
      a.z = sz;
      a.vx = vx;
      a.vy = vy;
      a.vz = vz;
      a.speed = speed;
    }
    // Drop histories for hands that have been gone for a while.
    for (const [key, v] of this.history) {
      if (tSec - v.t > 1.2) this.history.delete(key);
    }
  }
}

export async function startCamera(video, { width = 1280, height = 720 } = {}) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('这个浏览器不支持摄像头访问');
  }
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: 'user',
        width: { ideal: width },
        height: { ideal: height },
        frameRate: { ideal: 30, max: 30 },
      },
    });
  } catch (err) {
    if (err?.name === 'OverconstrainedError') {
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
    } else {
      throw err;
    }
  }
  video.srcObject = stream;
  video.muted = true;
  video.playsInline = true;
  await video.play();
  return stream;
}

export function stopCamera(stream) {
  stream?.getTracks().forEach((t) => t.stop());
}
