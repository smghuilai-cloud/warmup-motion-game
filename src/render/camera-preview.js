// The mirrored camera panel: video + skeleton + hit pulses.

import {
  drawGuide,
  drawHand,
  drawMirroredVideo,
  drawPose,
  drawPulse,
  mapPoint,
} from './draw.js';

export class CameraPreview {
  constructor(canvas, video) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.video = video;
    this.frame = null;
    this.pulses = [];
    this.guide = false;
    this.ready = false;
    this.w = 0;
    this.h = 0;
    this.dpr = 1;
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.resize();
  }

  setVideo(video) {
    this.video = video;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = w;
    this.h = h;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  addPulse(normX, normY, color = '#d8ff3e') {
    this.pulses.push({ x: normX, y: normY, color, age: 0 });
    if (this.pulses.length > 14) this.pulses.shift();
  }

  render(dt = 0.016) {
    const { ctx, w, h } = this;
    if (!w || !h) return;
    ctx.clearRect(0, 0, w, h);

    if (this.video && this.video.readyState >= 2) {
      const r = drawMirroredVideo(ctx, this.video, w, h);
      if (r) {
        // Darken slightly so the skeleton reads.
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, 'rgba(3,10,14,.18)');
        g.addColorStop(0.55, 'rgba(3,10,14,.04)');
        g.addColorStop(1, 'rgba(3,10,14,.46)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);

        const f = this.frame;
        if (f) {
          if (f.pose?.landmarks) drawPose(ctx, f.pose.landmarks, r);
          for (const hand of f.hands) drawHand(ctx, hand.landmarks, hand.side, r);
          for (const pulse of this.pulses) {
            const p = mapPoint({ x: pulse.x, y: pulse.y }, r);
            drawPulse(ctx, p.x, p.y, pulse.age, pulse.color);
          }
        }
      }
    } else {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#0b171c');
      g.addColorStop(1, '#13262a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255,255,255,.05)';
      ctx.lineWidth = 1;
      for (let y = 0; y < h; y += 6) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    }

    if (this.guide) drawGuide(ctx, w, h);

    // Scan line.
    const t = performance.now() / 1000;
    const y = ((t * 0.11) % 1) * h;
    ctx.save();
    ctx.globalAlpha = 0.18;
    const sg = ctx.createLinearGradient(0, y - 16, 0, y + 16);
    sg.addColorStop(0, 'rgba(89,227,255,0)');
    sg.addColorStop(0.5, 'rgba(89,227,255,.8)');
    sg.addColorStop(1, 'rgba(89,227,255,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, y - 16, w, 32);
    ctx.restore();

    this.pulses = this.pulses
      .map((p) => ({ ...p, age: p.age + dt }))
      .filter((p) => p.age < 0.55);
  }
}
