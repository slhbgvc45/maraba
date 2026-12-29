// Paper-cut fireworks: flat petals, no glow, so they stay crisp and cheap on phones.
const TAU = Math.PI * 2, out = (t) => 1 - (1 - t) ** 3, rnd = (a, b) => a + Math.random() * (b - a);

export class Fireworks {
  constructor(canvas, { colors, shape, onPop }) {
    Object.assign(this, { canvas, colors, shape, onPop, items: [], rate: 0, due: 0, zone: [0.08, 0.92, 0.08, 0.6] });
    this.g = canvas.getContext('2d');
    this.fit = () => {
      const d = Math.min(devicePixelRatio || 1, 2);
      this.w = canvas.clientWidth; this.h = canvas.clientHeight;
      canvas.width = this.w * d; canvas.height = this.h * d;
      this.g.setTransform(d, 0, 0, d, 0, 0);
      if (this.still) this.drawStill();
    };
    addEventListener('resize', this.fit);
    this.fit();
  }
  burst(x, y, r, delay = 0) {
    const c = [...this.colors].sort(() => Math.random() - 0.5);
    this.items.push({ kind: 'burst', x, y, r, c, t: -delay - 0.55, life: 1.7, n: 12 + 2 * Math.floor(rnd(0, 3)), a: rnd(0, TAU), popped: false, sx: x + rnd(-40, 40) });
    this.run();
  }
  confetti(n) {
    for (let i = 0; i < n; i++) this.items.push({ kind: 'bit', x: rnd(0, this.w), y: rnd(-this.h * 0.9, -10), vx: rnd(-14, 14), vy: rnd(90, 190), s: rnd(6, 12), a: rnd(0, TAU), va: rnd(-4, 4), c: this.colors[i % this.colors.length], t: 0, life: 14 });
    this.run();
  }
  auto(rate, zone) { this.rate = rate; if (zone) this.zone = zone; this.due = 0; if (rate) this.run(); }
  size() { return Math.min(this.w, this.h, 620); }
  run() { if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame((t) => this.frame(t)); } }
  clear() { this.items = []; this.rate = 0; this.still = false; this.g.clearRect(0, 0, this.w, this.h); }
  petal(len, wid) {
    const g = this.g;
    g.beginPath();
    if (this.shape === 'heart') {
      const s = Math.max(len, wid * 1.6) * 0.7;
      g.moveTo(-s * 0.55, 0);
      g.bezierCurveTo(-s * 0.1, -s * 0.75, s * 0.75, -s * 0.6, s * 0.35, 0);
      g.bezierCurveTo(s * 0.75, s * 0.6, -s * 0.1, s * 0.75, -s * 0.55, 0);
    } else {
      g.moveTo(-len / 2, 0);
      g.quadraticCurveTo(len * 0.15, -wid, len / 2, 0);
      g.quadraticCurveTo(len * 0.15, wid, -len / 2, 0);
    }
    g.fill();
  }
  drawBurst(b, p) {
    const g = this.g, e = out(p), fade = p < 0.55 ? 1 : 1 - (p - 0.55) / 0.45;
    const rings = [[1, 0, 0.34, 0.085, 0], [0.62, 0.5, 0.26, 0.075, 1], [0.3, 0, 0.16, 0.05, 2]];
    for (const [k, off, len, wid, ci] of rings) {
      g.fillStyle = b.c[ci % b.c.length];
      for (let i = 0; i < b.n; i++) {
        const a = b.a + ((i + off) / b.n) * TAU, d = b.r * k * e;
        g.save();
        g.translate(b.x + Math.cos(a) * d, b.y + Math.sin(a) * d + p * p * b.r * 0.18);
        g.rotate(a);
        this.petal(b.r * len * (0.35 + 0.65 * e) * fade, b.r * wid * fade);
        g.restore();
      }
    }
    g.fillStyle = b.c[3 % b.c.length];
    for (let i = 0; i < b.n; i++) {
      const a = b.a + ((i + 0.5) / b.n) * TAU, d = b.r * 1.06 * e;
      g.beginPath();
      g.arc(b.x + Math.cos(a) * d, b.y + Math.sin(a) * d + p * p * b.r * 0.3, b.r * 0.028 * fade, 0, TAU);
      g.fill();
    }
  }
  drawStill() {
    this.still = true;
    const s = this.size();
    this.g.clearRect(0, 0, this.w, this.h);
    [[0.18, 0.13, 0.2], [0.86, 0.2, 0.26], [0.1, 0.84, 0.24], [0.85, 0.88, 0.2]].forEach(([x, y, r], i) =>
      this.drawBurst({ x: x * this.w, y: y * this.h, r: r * s, n: 14, a: i, c: this.colors.map((_, k) => this.colors[(k + i) % this.colors.length]) }, 0.5));
  }
  frame(now) {
    const dt = Math.min((now - this.last) / 1000, 0.05), g = this.g;
    this.last = now;
    g.clearRect(0, 0, this.w, this.h);
    if (this.rate && (this.due -= dt) <= 0) {
      this.due = rnd(0.6, 1.4) / this.rate;
      const [x0, x1, y0, y1] = this.zone;
      this.burst(rnd(x0, x1) * this.w, rnd(y0, y1) * this.h, rnd(0.16, 0.34) * this.size());
    }
    this.items = this.items.filter((b) => {
      b.t += dt;
      if (b.kind === 'bit') {
        b.y += b.vy * dt; b.x += (b.vx + Math.sin(b.t * 2 + b.a) * 22) * dt; b.a += b.va * dt;
        g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.scale(1, Math.cos(b.t * 3 + b.va));
        g.fillStyle = b.c; g.fillRect(-b.s / 2, -b.s / 3, b.s, b.s * 0.66); g.restore();
        return b.y < this.h + 20 && b.t < b.life;
      }
      if (b.t < -0.55) return true;
      if (b.t < 0) { // the climb
        const p = 1 - b.t / -0.55;
        g.fillStyle = b.c[0];
        for (let i = 0; i < 6; i++) {
          const q = Math.max(0, out(p) - i * 0.05);
          g.beginPath(); g.arc(b.sx + (b.x - b.sx) * q, this.h + (b.y - this.h) * q, 4 - i * 0.55, 0, TAU); g.fill();
        }
        return true;
      }
      if (!b.popped) { b.popped = true; this.onPop?.(b.r / this.size() * 3); }
      const p = b.t / b.life;
      if (p >= 1) return false;
      this.drawBurst(b, p);
      return true;
    });
    this.raf = this.items.length || this.rate ? requestAnimationFrame((t) => this.frame(t)) : 0;
  }
  destroy() { cancelAnimationFrame(this.raf); this.raf = 0; removeEventListener('resize', this.fit); }
}
