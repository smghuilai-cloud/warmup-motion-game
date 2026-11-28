// Full-screen feedback: sparks, rings, flashes and a light sweep.

export class Effects {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.rings = [];
    this.flashAlpha = 0;
    this.flashColor = '#d8ff3e';
    this.sweepAt = -10;
    this.reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  burst(x, y, color = '#d8ff3e', count = 14, power = 1) {
    if (this.reduced) count = Math.min(5, count);
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const s = (120 + Math.random() * 300) * power;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 70,
        life: 0.45 + Math.random() * 0.4,
        age: 0,
        size: 2 + Math.random() * 4,
        color,
        spin: (Math.random() - 0.5) * 8,
        rot: Math.random() * Math.PI,
      });
    }
    if (this.particles.length > 240) this.particles.splice(0, this.particles.length - 240);
  }

  ring(x, y, color = '#d8ff3e') {
    this.rings.push({ x, y, age: 0, color, life: 0.5 });
    if (this.rings.length > 10) this.rings.shift();
  }

  flash(color = '#d8ff3e', alpha = 0.18) {
    this.flashColor = color;
    this.flashAlpha = Math.max(this.flashAlpha, alpha);
  }

  sweep() {
    this.sweepAt = performance.now() / 1000;
  }

  update(dt) {
    this.particles = this.particles
      .map((p) => ({
        ...p,
        x: p.x + p.vx * dt,
        y: p.y + p.vy * dt,
        vy: p.vy + 980 * dt,
        vx: p.vx * (1 - 1.8 * dt),
        rot: p.rot + p.spin * dt,
        age: p.age + dt,
      }))
      .filter((p) => p.age < p.life);
    this.rings = this.rings
      .map((r) => ({ ...r, age: r.age + dt }))
      .filter((r) => r.age < r.life);
    this.flashAlpha *= Math.pow(0.0025, dt);
    if (this.flashAlpha < 0.005) this.flashAlpha = 0;
  }

  draw() {
    const { ctx, w, h } = this;
    ctx.clearRect(0, 0, w, h);

    if (this.flashAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = this.flashAlpha;
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.particles) {
      const fade = 1 - p.age / p.life;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = fade;
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.55);
      ctx.restore();
    }
    for (const r of this.rings) {
      const t = r.age / r.life;
      ctx.globalAlpha = (1 - t) * 0.7;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2.5 * (1 - t) + 0.5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 18 + t * 120, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    const sweepAge = performance.now() / 1000 - this.sweepAt;
    if (sweepAge >= 0 && sweepAge < 0.7) {
      const t = sweepAge / 0.7;
      const x = -w * 0.3 + t * w * 1.6;
      const g = ctx.createLinearGradient(x - 180, 0, x + 180, 0);
      g.addColorStop(0, 'rgba(216,255,62,0)');
      g.addColorStop(0.5, `rgba(216,255,62,${0.16 * (1 - t)})`);
      g.addColorStop(1, 'rgba(216,255,62,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
  }
}
