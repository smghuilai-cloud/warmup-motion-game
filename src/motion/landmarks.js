// Landmark maths shared by tracking, gesture detection and drawing.
// All helpers expect landmarks already mirrored into selfie space (x -> 1 - x).

export const POSE = {
  NOSE: 0,
  L_SHOULDER: 11,
  R_SHOULDER: 12,
  L_ELBOW: 13,
  R_ELBOW: 14,
  L_WRIST: 15,
  R_WRIST: 16,
  L_HIP: 23,
  R_HIP: 24,
  L_KNEE: 25,
  R_KNEE: 26,
  L_ANKLE: 27,
  R_ANKLE: 28,
  L_HEEL: 29,
  R_HEEL: 30,
  L_FOOT: 31,
  R_FOOT: 32,
};

export const HAND = {
  WRIST: 0,
  THUMB_CMC: 1,
  THUMB_MCP: 2,
  THUMB_IP: 3,
  THUMB_TIP: 4,
  INDEX_MCP: 5,
  INDEX_PIP: 6,
  INDEX_DIP: 7,
  INDEX_TIP: 8,
  MIDDLE_MCP: 9,
  MIDDLE_PIP: 10,
  MIDDLE_DIP: 11,
  MIDDLE_TIP: 12,
  RING_MCP: 13,
  RING_PIP: 14,
  RING_DIP: 15,
  RING_TIP: 16,
  PINKY_MCP: 17,
  PINKY_PIP: 18,
  PINKY_DIP: 19,
  PINKY_TIP: 20,
};

export const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

export const POSE_CONNECTIONS = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [27, 29], [29, 31],
  [24, 26], [26, 28], [28, 30], [30, 32],
  [27, 31], [28, 32],
];

export function mirrorLandmarks(landmarks) {
  return landmarks.map((p) => ({ ...p, x: 1 - p.x }));
}

export function dist2(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

export function dist3(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));
}

export function midpoint(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: ((a.z || 0) + (b.z || 0)) / 2 };
}

export function angle(a, b, c) {
  const abx = a.x - b.x;
  const aby = a.y - b.y;
  const cbx = c.x - b.x;
  const cby = c.y - b.y;
  const dot = abx * cbx + aby * cby;
  const mag = Math.hypot(abx, aby) * Math.hypot(cbx, cby);
  if (mag === 0) return 180;
  return (Math.acos(Math.max(-1, Math.min(1, dot / mag))) * 180) / Math.PI;
}

export function clamp(v, lo = 0, hi = 1) {
  return Math.max(lo, Math.min(hi, v));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function visible(p, threshold = 0.5) {
  return Boolean(p) && (p.visibility === undefined || p.visibility >= threshold);
}

export function handFeatures(landmarks) {
  const wrist = landmarks[HAND.WRIST];
  const middleMcp = landmarks[HAND.MIDDLE_MCP];
  const scale = Math.max(dist2(wrist, middleMcp), 0.001);

  const extended = (tip, pip) =>
    dist2(landmarks[tip], wrist) > dist2(landmarks[pip], wrist) * 1.12 &&
    dist2(landmarks[tip], landmarks[pip]) > scale * 0.32;

  const index = extended(HAND.INDEX_TIP, HAND.INDEX_PIP);
  const middle = extended(HAND.MIDDLE_TIP, HAND.MIDDLE_PIP);
  const ring = extended(HAND.RING_TIP, HAND.RING_PIP);
  const pinky = extended(HAND.PINKY_TIP, HAND.PINKY_PIP);
  const thumb = dist2(landmarks[HAND.THUMB_TIP], landmarks[HAND.INDEX_MCP]) > scale * 0.85;

  const fingers = { thumb, index, middle, ring, pinky };
  const four = [index, middle, ring, pinky].filter(Boolean).length;
  const open = index && middle && (ring || pinky);
  const fist = !index && !middle && !ring && !pinky;
  const point = index && !middle && !ring && !pinky;
  const victory = index && middle && !ring && !pinky;
  const pinch = dist2(landmarks[HAND.THUMB_TIP], landmarks[HAND.INDEX_TIP]) < scale * 0.5;

  const palmPoints = [0, 5, 9, 13, 17].map((i) => landmarks[i]);
  const palm = {
    x: palmPoints.reduce((s, p) => s + p.x, 0) / palmPoints.length,
    y: palmPoints.reduce((s, p) => s + p.y, 0) / palmPoints.length,
    z: palmPoints.reduce((s, p) => s + (p.z || 0), 0) / palmPoints.length,
  };

  return {
    palm,
    scale,
    fingers,
    four,
    open,
    fist,
    point,
    victory,
    pinch,
    spread: dist2(landmarks[HAND.INDEX_TIP], landmarks[HAND.PINKY_TIP]) / scale,
  };
}

export function poseFeatures(landmarks) {
  const p = landmarks;
  const pvis = (i, threshold = 0.5) => visible(p[i], threshold);
  const shoulderMid = midpoint(p[POSE.L_SHOULDER], p[POSE.R_SHOULDER]);
  const hipMid = midpoint(p[POSE.L_HIP], p[POSE.R_HIP]);
  const shoulderWidth = Math.max(dist2(p[POSE.L_SHOULDER], p[POSE.R_SHOULDER]), 0.02);
  let torso = dist2(shoulderMid, hipMid);
  if (!Number.isFinite(torso) || torso < 0.03) torso = shoulderWidth * 1.35;

  const legsTracked =
    pvis(POSE.L_HIP, 0.45) && pvis(POSE.R_HIP, 0.45) &&
    pvis(POSE.L_KNEE, 0.45) && pvis(POSE.R_KNEE, 0.45) &&
    pvis(POSE.L_ANKLE, 0.4) && pvis(POSE.R_ANKLE, 0.4);
  const legsVisible =
    legsTracked &&
    p[POSE.L_ANKLE].y < 0.985 && p[POSE.R_ANKLE].y < 0.985 &&
    p[POSE.L_KNEE].y < 0.99 && p[POSE.R_KNEE].y < 0.99;

  return {
    shoulderMid,
    hipMid,
    shoulderY: shoulderMid.y,
    hipY: hipMid.y,
    noseY: p[POSE.NOSE]?.y ?? shoulderMid.y - torso * 0.55,
    torso,
    shoulderWidth,
    legsVisible,
    legsTracked,
    upperVisible: pvis(POSE.L_SHOULDER, 0.4) && pvis(POSE.R_SHOULDER, 0.4),
    visibility: [POSE.L_SHOULDER, POSE.R_SHOULDER, POSE.L_HIP, POSE.R_HIP]
      .reduce((s, i) => s + (p[i]?.visibility ?? 0), 0) / 4,
  };
}
