/**
 * Canvas 2D particle Christmas tree — original implementation for this product.
 * Conceptually inspired by public particle-tree demos; no third-party tree code copied.
 * MIT-licensed product code.
 */

function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class ParticleTree {
  constructor(canvas, { seed = 20261225 } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.rand = mulberry32(seed);
    this.particles = [];
    this.snow = [];
    this.progress = 0; // 0..1 grow
    this.running = false;
    this._raf = 0;
    this._last = 0;
    this.onDone = null;
    this._resize = () => this.resize();
    window.addEventListener('resize', this._resize);
    this.resize();
    this._build();
  }

  resize() {
    const parent = this.canvas.parentElement || document.body;
    const w = parent.clientWidth || window.innerWidth;
    const h = parent.clientHeight || window.innerHeight;
    this.w = w;
    this.h = h;
    this.canvas.width = Math.floor(w * this.dpr);
    this.canvas.height = Math.floor(h * this.dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  _build() {
    const cx = this.w / 2;
    const baseY = this.h * 0.82;
    const topY = this.h * 0.18;
    const height = baseY - topY;
    const particles = [];
    const count = Math.min(1400, Math.floor((this.w * this.h) / 900));

    for (let i = 0; i < count; i++) {
      const t = this.rand();
      const y = topY + t * height;
      const widthAt = (1 - t) * Math.min(this.w * 0.36, 160) + 8;
      const angle = this.rand() * Math.PI * 2;
      const r = Math.sqrt(this.rand()) * widthAt;
      const x = cx + Math.cos(angle) * r * 0.55;
      const isGold = this.rand() < 0.08;
      const isRed = !isGold && this.rand() < 0.06;
      particles.push({
        x,
        y,
        ox: cx + (this.rand() - 0.5) * 40,
        oy: baseY + (this.rand() - 0.5) * 20,
        tx: x,
        ty: y,
        size: isGold || isRed ? 2.2 + this.rand() * 2.2 : 1.1 + this.rand() * 1.6,
        color: isGold ? '#f5d76e' : isRed ? '#e85d5d' : `hsl(${140 + this.rand() * 40}, ${55 + this.rand() * 30}%, ${35 + this.rand() * 25}%)`,
        delay: t * 0.55 + this.rand() * 0.2,
        twinkle: this.rand() * Math.PI * 2,
        phase: this.rand() * Math.PI * 2,
      });
    }

    // trunk
    for (let i = 0; i < 80; i++) {
      const t = this.rand();
      particles.push({
        x: cx + (this.rand() - 0.5) * 18,
        y: baseY - t * height * 0.12,
        ox: cx,
        oy: baseY,
        tx: cx + (this.rand() - 0.5) * 18,
        ty: baseY - t * height * 0.12,
        size: 1.4 + this.rand(),
        color: '#6b4226',
        delay: 0.05 + this.rand() * 0.1,
        twinkle: 0,
        phase: this.rand() * Math.PI * 2,
      });
    }

    // star
    particles.push({
      x: cx,
      y: topY - 8,
      ox: cx,
      oy: baseY,
      tx: cx,
      ty: topY - 8,
      size: 5,
      color: '#fff4b0',
      delay: 0.75,
      twinkle: 0,
      phase: 0,
      star: true,
    });

    this.particles = particles;
    this.snow = Array.from({ length: 60 }, () => ({
      x: this.rand() * this.w,
      y: this.rand() * this.h,
      r: 0.8 + this.rand() * 1.8,
      s: 0.3 + this.rand() * 0.8,
      a: 0.25 + this.rand() * 0.5,
    }));
  }

  start({ fromPoints = null } = {}) {
    if (fromPoints && fromPoints.length) {
      // seed origins near dissolving card center
      const n = Math.min(fromPoints.length, this.particles.length);
      for (let i = 0; i < n; i++) {
        this.particles[i].ox = fromPoints[i].x;
        this.particles[i].oy = fromPoints[i].y;
      }
    }
    this.progress = 0;
    this.running = true;
    this._last = performance.now();
    const loop = (t) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (t - this._last) / 1000);
      this._last = t;
      this.progress = Math.min(1, this.progress + dt * 0.35);
      this.draw(t / 1000);
      this._raf = requestAnimationFrame(loop);
      if (this.progress >= 1 && this.onDone) {
        const cb = this.onDone;
        this.onDone = null;
        cb();
      }
    };
    this._raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this._raf);
  }

  destroy() {
    this.stop();
    window.removeEventListener('resize', this._resize);
  }

  draw(time) {
    const { ctx, w, h, particles, snow, progress } = this;
    ctx.clearRect(0, 0, w, h);

    // soft vignette bg already in CSS; draw faint glow
    const g = ctx.createRadialGradient(w / 2, h * 0.45, 10, w / 2, h * 0.5, Math.max(w, h) * 0.55);
    g.addColorStop(0, 'rgba(40, 90, 70, 0.25)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    for (const p of particles) {
      const local = Math.max(0, Math.min(1, (progress - p.delay) / 0.35));
      const ease = local * local * (3 - 2 * local);
      const x = p.ox + (p.tx - p.ox) * ease;
      const y = p.oy + (p.ty - p.oy) * ease;
      const flicker = p.star ? 0.7 + 0.3 * Math.sin(time * 4) : 0.75 + 0.25 * Math.sin(time * 3 + p.twinkle);
      ctx.globalAlpha = ease * flicker;
      ctx.fillStyle = p.color;
      if (p.star) {
        this._star(ctx, x, y, p.size * (0.9 + 0.2 * Math.sin(time * 3)), '#fff6c8');
      } else {
        ctx.beginPath();
        ctx.arc(x, y + Math.sin(time * 1.5 + p.phase) * 0.6 * ease, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.globalAlpha = Math.min(1, progress * 1.2);
    for (const s of snow) {
      s.y += s.s;
      s.x += Math.sin(time + s.y * 0.01) * 0.3;
      if (s.y > h) {
        s.y = -4;
        s.x = this.rand() * w;
      }
      ctx.fillStyle = `rgba(255,255,255,${s.a})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  _star(ctx, x, y, r, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i * 4 * Math.PI) / 5 - Math.PI / 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}
