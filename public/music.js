// "Auld Lang Syne": traditional melody, public domain. Arrangement and sound synthesis
// written for this project, CC0 1.0. "music-box": original melody, CC0 1.0.
const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const hz = (n) => {
  const m = /^([A-G])(b?)(\d)$/.exec(n);
  return 440 * 2 ** ((N[m[1]] - (m[2] ? 1 : 0) + (+m[3] + 1) * 12 - 69) / 12);
};
const TUNES = {
  'auld-lang-syne': {
    bpm: 104,
    lead: 'C4:1 F4:1.5 F4:.5 F4:1 A4:1 G4:1.5 F4:.5 G4:1 A4:1 F4:1.5 F4:.5 A4:1 C5:1 D5:3 D5:1 ' +
      'C5:1.5 A4:.5 A4:1 F4:1 G4:1.5 F4:.5 G4:1 A4:1 F4:1.5 D4:.5 D4:1 C4:1 F4:3 D5:1 ' +
      'C5:1.5 A4:.5 A4:1 F4:1 G4:1.5 F4:.5 G4:1 D5:1 C5:1.5 A4:.5 A4:1 C5:1 D5:3 D5:1 ' +
      'C5:1.5 A4:.5 A4:1 F4:1 G4:1.5 F4:.5 G4:1 A4:1 F4:1.5 D4:.5 D4:1 C4:1 F4:4',
    pickup: 1,
    chords: 'F C F Bb F C Bb F F C F Bb F C Bb F',
  },
  'music-box': {
    bpm: 84,
    lead: 'A4:1 C5:1 F5:1 E5:1 D5:2 C5:2 Bb4:1 D5:1 G5:1 F5:1 E5:4 A4:1 C5:1 F5:1 G5:1 A5:2 F5:2 G5:1 E5:1 C5:1 E5:1 F5:4',
    pickup: 0,
    chords: 'F Bb Gm C F Bb C F',
  },
};
const CHORD = { F: ['F2', 'C3', 'A3', 'F3'], C: ['C2', 'G2', 'E3', 'C3'], Bb: ['Bb1', 'F3', 'D3', 'Bb2'], Gm: ['G2', 'D3', 'Bb3', 'G3'] };

export class Sound {
  constructor() {
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ok = !!AC;
    if (!AC) return;
    const c = this.c = new AC();
    this.out = c.createGain();
    this.out.gain.value = 0.8;
    const comp = c.createDynamicsCompressor();
    this.out.connect(comp).connect(c.destination);
    // a small synthetic room
    const len = c.sampleRate * 1.8, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
    }
    this.room = c.createConvolver();
    this.room.buffer = ir;
    const wet = c.createGain();
    wet.gain.value = 0.22;
    this.room.connect(wet).connect(this.out);
    this.music = c.createGain();
    this.music.connect(this.out);
    this.music.connect(this.room);
    this.muted = false;
  }
  resume() { return this.ok ? this.c.resume() : null; }
  mute(m) { this.muted = m; if (this.ok) this.out.gain.setTargetAtTime(m ? 0 : 0.8, this.c.currentTime, 0.05); }
  bell(f, t, v, len = 1.6, dest = this.music) {
    const c = this.c;
    for (const [mul, amp, d] of [[1, 1, 1], [2, 0.28, 0.6], [4.01, 0.14, 0.25]]) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine';
      o.frequency.value = f * mul;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v * amp, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len * d);
      o.connect(g).connect(dest);
      o.start(t);
      o.stop(t + len * d + 0.05);
    }
  }
  tick(n) { if (this.ok) this.bell(n ? 523 : 1046, this.c.currentTime, 0.12, 0.35); }
  chime() { if (this.ok) for (const [i, f] of [261.6, 392, 523.3, 659.3, 1046.5].entries()) this.bell(f, this.c.currentTime + i * 0.05, 0.2, 3.5); }
  pop(size = 1) {
    if (!this.ok || this.c.state !== 'running') return;
    const c = this.c, t = c.currentTime, len = 0.5;
    if (!this.noise) {
      this.noise = c.createBuffer(1, c.sampleRate * len, c.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise;
    f.type = 'lowpass';
    f.frequency.setValueAtTime(1600, t);
    f.frequency.exponentialRampToValueAtTime(120, t + len);
    g.gain.setValueAtTime(0.16 * size, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(this.out);
    g.connect(this.room);
    s.start(t);
  }
  play(name) {
    if (!this.ok) return;
    this.stop();
    this.music = this.c.createGain();
    this.music.connect(this.out);
    this.music.connect(this.room);
    const tune = TUNES[name] || TUNES['music-box'], beat = 60 / tune.bpm;
    const lead = tune.lead.split(' ').map((x) => x.split(':'));
    const total = lead.reduce((s, [, d]) => s + +d, 0);
    const pass = (t0, soft) => {
      let b = 0;
      for (const [n, d] of lead) {
        const t = t0 + b * beat, f = hz(n);
        this.bell(f * 2, t, 0.17 * soft, 1.2 + d * 0.5);
        this.bell(f, t, 0.13 * soft, 1.4 + d * 0.5);
        b += +d;
      }
      tune.chords.split(' ').forEach((ch, i) => {
        const [root, a, x, y] = CHORD[ch], at = t0 + (tune.pickup + i * 4) * beat;
        this.bell(hz(root) * 2, at, 0.17 * soft, 2.4);
        [a, x, y, x].forEach((n, k) => this.bell(hz(n) * 2, at + (k + 0.5) * beat, 0.055 * soft, 0.9));
      });
    };
    let next = this.c.currentTime + 0.1, times = 0;
    const loop = () => {
      pass(next, times ? 0.7 : 1);
      next += (total + 3) * beat;
      if (++times < 3) this.timer = setTimeout(loop, (next - this.c.currentTime - 1) * 1000);
    };
    loop();
  }
  stop() {
    clearTimeout(this.timer);
    if (this.ok) { this.music.gain.setTargetAtTime(0, this.c.currentTime, 0.15); const m = this.music; setTimeout(() => m.disconnect(), 900); }
  }
}
