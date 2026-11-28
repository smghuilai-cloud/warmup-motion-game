// Canvas drawing for the camera mirror: video, skeleton and body guide.

import { HAND_CONNECTIONS, POSE_CONNECTIONS, POSE } from '../motion/landmarks.js';

const COLORS = {
  left: '#59e3ff',
  right: '#ffb35c',
  body: '#f7f2e8',
  guide: 'rgba(247,242,232,.5)',
};

export function coverRect(video, w, h) {
  const vw = video?.videoWidth || 1280;
  const vh = video?.videoHeight || 720;
  const scale = Math.max(w / vw, h / vh);
  const dw = vw * scale;
  const dh = vh * scale;
  return { ox: (w - dw) / 2, oy: (h - dh) / 2, dw, dh, vw, vh };
}

export function drawMirroredVideo(ctx, video, w, h) {
  if (!video || video.readyState < 2 || !video.videoWidth) return null;
  const r = coverRect(video, w, h);
  ctx.save();
  ctx.translate(w, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, r.ox, r.oy, r.dw, r.dh);
  ctx.restore();
  return r;
}

export function mapPoint(p, r) {
  return { x: r.ox + p.x * r.dw, y: r.oy + p.y * r.dh };
}

function line(ctx, a, b, color, width, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

export function drawPose(ctx, poseLm, r, { width = 1 } = {}) {
  if (!poseLm) return;
  const w = Math.max(2, r.dw / 420) * width;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowBlur = 12;
  for (const [a, b] of POSE_CONNECTIONS) {
    const pa = poseLm[a];
    const pb = poseLm[b];
    if (!pa || !pb) continue;
    if ((pa.visibility ?? 1) < 0.35 || (pb.visibility ?? 1) < 0.35) continue;
    const color = a === POSE.L_SHOULDER || a === POSE.L_HIP || a === POSE.L_KNEE || a === POSE.L_ANKLE ||
      b === POSE.L_SHOULDER || b === POSE.L_HIP || b === POSE.L_KNEE || b === POSE.L_ANKLE
      ? COLORS.left
      : COLORS.right;
    ctx.shadowColor = color;
    line(ctx, mapPoint(pa, r), mapPoint(pb, r), color, w, 0.9);
  }
  for (const [i, p] of poseLm.entries()) {
    if ((p.visibility ?? 1) < 0.4) continue;
    if (![0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28].includes(i)) continue;
    const q = mapPoint(p, r);
    const color = i === 0 ? COLORS.body :
      [11, 13, 15, 23, 25, 27].includes(i) ? COLORS.left : COLORS.right;
    ctx.shadowColor = color;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(q.x, q.y, Math.max(2.4, r.dw / 180), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawHand(ctx, lm, side, r, { width = 0.85 } = {}) {
  if (!lm) return;
  const color = side === 'left' ? COLORS.left : COLORS.right;
  const w = Math.max(1.8, r.dw / 520) * width;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;
  for (const [a, b] of HAND_CONNECTIONS) {
    line(ctx, mapPoint(lm[a], r), mapPoint(lm[b], r), color, w, 0.85);
  }
  ctx.fillStyle = '#fff';
  for (const i of [4, 8, 12, 16, 20]) {
    const q = mapPoint(lm[i], r);
    ctx.beginPath();
    ctx.arc(q.x, q.y, Math.max(1.8, r.dw / 260), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawGuide(ctx, w, h) {
  const cx = w / 2;
  const top = h * 0.12;
  const bottom = h * 0.95;
  const bodyH = bottom - top;
  const headR = bodyH * 0.085;
  const shoulderY = top + headR * 2.25;
  const hipY = top + bodyH * 0.52;
  const kneeY = top + bodyH * 0.74;
  const ankleY = top + bodyH * 0.93;
  const shoulderW = bodyH * 0.2;
  const hipW = bodyH * 0.12;

  ctx.save();
  ctx.strokeStyle = COLORS.guide;
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 8]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, top + headR, headR, 0, Math.PI * 2);
  ctx.moveTo(cx, top + headR * 2);
  ctx.lineTo(cx, hipY);
  ctx.moveTo(cx - shoulderW, shoulderY);
  ctx.lineTo(cx + shoulderW, shoulderY);
  ctx.moveTo(cx - shoulderW, shoulderY);
  ctx.lineTo(cx - shoulderW * 0.8, hipY - bodyH * 0.03);
  ctx.moveTo(cx + shoulderW, shoulderY);
  ctx.lineTo(cx + shoulderW * 0.8, hipY - bodyH * 0.03);
  ctx.moveTo(cx - hipW, hipY);
  ctx.lineTo(cx - hipW * 1.15, kneeY);
  ctx.lineTo(cx - hipW * 1.05, ankleY);
  ctx.moveTo(cx + hipW, hipY);
  ctx.lineTo(cx + hipW * 1.15, kneeY);
  ctx.lineTo(cx + hipW * 1.05, ankleY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(5,12,16,.35)';
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

export function drawPulse(ctx, x, y, age, color, maxAge = 0.55) {
  const p = Math.min(1, age / maxAge);
  if (p >= 1) return;
  const radius = 8 + p * 42;
  ctx.save();
  ctx.globalAlpha = (1 - p) * 0.9;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3 * (1 - p) + 1;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}
