/*
 * The sound of the island, made on the spot from filtered noise and soft tones, so there is nothing to download:
 * wind in the trees, two fountains, now and then a bird, and footsteps that know what they are walking on.
 * Rooms are quiet, with a little echo.
 */
export type Ears = { x: number; z: number; yaw: number; indoors: number; height: number; ground: "grass" | "stone" | "wood" };

export function makeSound(o: { on: () => boolean; hush?: () => boolean; fountains: { x: number; z: number; gain: number }[] }) {
  let ac: AudioContext | null = null, out: GainNode, room: GainNode, windGain: GainNode, windTone: BiquadFilterNode, leaves: GainNode, birdsGain: GainNode, duck: BiquadFilterNode;
  let noise: AudioBuffer, nextBird = 3, nextGust = 0, gust = 0.5, walked = 0, foot = 1;
  const falls: { g: GainNode; pan: StereoPannerNode; tone: BiquadFilterNode; x: number; z: number; gain: number }[] = [];

  function build() {
    ac = new AudioContext();
    const t = ac.currentTime, c = ac;
    out = c.createGain(); out.gain.value = 0;
    const calm = c.createDynamicsCompressor(); out.connect(calm); calm.connect(c.destination);
    // eight seconds of noise, a little brown, crossfaded so that the loop has no seam
    const n = c.sampleRate * 8, f = c.sampleRate; noise = c.createBuffer(1, n, c.sampleRate);
    const raw = new Float32Array(n + f); let last = 0;
    for (let i = 0; i < raw.length; i++) { const w = Math.random() * 2 - 1; last = 0.86 * last + 0.14 * w; raw[i] = last * 1.6 + w * 0.22; }
    const d = noise.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = i < f ? raw[i] * Math.sqrt(i / f) + raw[n + i] * Math.sqrt(1 - i / f) : raw[i];
    // an echo for the rooms
    const hall = c.createConvolver(), len = Math.floor(c.sampleRate * 1.7), ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const a = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const k = i / len; lp += (Math.random() * 2 - 1 - lp) * (0.6 - 0.45 * k); a[i] = lp * (1 - k) ** 3.2; } }
    hall.buffer = ir; room = c.createGain(); room.gain.value = 0; room.connect(hall); hall.connect(out);
    // walls keep the high sounds of outdoors out
    duck = c.createBiquadFilter(); duck.type = "lowpass"; duck.frequency.value = 18000; duck.Q.value = 0.3; duck.connect(out);
    const loop = (type: BiquadFilterType, freq: number, q: number, to: AudioNode, rate = 1) => {
      const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
      s.buffer = noise; s.loop = true; s.playbackRate.value = rate; b.type = type; b.frequency.value = freq; b.Q.value = q; g.gain.value = 0;
      s.connect(b); b.connect(g); g.connect(to); s.start(t, Math.random() * 7); return { b, g };
    };
    const w = loop("lowpass", 380, 0.4, duck, 0.7); windGain = w.g; windTone = w.b;
    leaves = loop("bandpass", 3400, 0.5, duck).g;
    for (const p of o.fountains) {
      const pan = c.createStereoPanner(); pan.connect(duck);
      const deep = loop("bandpass", 620, 0.6, pan, 0.9), bright = loop("bandpass", 2600, 0.5, pan, 1.13);
      const g = c.createGain(); deep.g.disconnect(); bright.g.disconnect(); deep.g.gain.value = 0.7; bright.g.gain.value = 0.55; deep.g.connect(g); bright.g.connect(g); g.gain.value = 0; g.connect(pan);
      falls.push({ g, pan, tone: bright.b, ...p });
    }
    birdsGain = c.createGain(); birdsGain.gain.value = 0; birdsGain.connect(duck);
  }
  /** A short phrase of whistled notes from somewhere in the trees. */
  function bird() {
    const c = ac!, t0 = c.currentTime + 0.05, pan = c.createStereoPanner(), g = c.createGain(), base = 2300 + Math.random() * 1700, kind = Math.random(), notes = kind < 0.4 ? 2 : 3 + Math.floor(Math.random() * 4);
    pan.pan.value = Math.random() * 1.6 - 0.8; g.gain.value = 0.25 + Math.random() * 0.5; g.connect(pan); pan.connect(birdsGain);
    let t = t0;
    for (let i = 0; i < notes; i++) {
      const os = c.createOscillator(), e = c.createGain(), len = kind < 0.4 ? 0.22 + Math.random() * 0.12 : 0.06 + Math.random() * 0.09, f = base * (kind < 0.4 ? (i ? 0.8 : 1) : 1 + (Math.random() - 0.5) * 0.3);
      os.type = "sine"; os.frequency.setValueAtTime(f * 0.96, t); os.frequency.linearRampToValueAtTime(f * (kind < 0.4 ? 1.03 : 1.16), t + len * 0.45); os.frequency.linearRampToValueAtTime(f * 0.94, t + len);
      e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(0.13, t + len * 0.25); e.gain.exponentialRampToValueAtTime(0.0008, t + len);
      os.connect(e); e.connect(g); os.start(t); os.stop(t + len + 0.02);
      t += len + 0.03 + Math.random() * 0.07;
    }
    setTimeout(() => pan.disconnect(), (t - t0 + 1) * 1000);
  }
  function step(e: Ears) {
    const c = ac!, t = c.currentTime + 0.005, wood = e.ground === "wood", grass = e.ground === "grass";
    foot = -foot;
    const hit = (freq: number, q: number, len: number, level: number, type: BiquadFilterType = "bandpass", late = 0) => {
      const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(), at = t + late;
      s.buffer = noise; b.type = type; b.frequency.value = freq * (0.88 + Math.random() * 0.24); b.Q.value = q; p.pan.value = foot * 0.12;
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(level * (0.8 + Math.random() * 0.4), at + (grass ? 0.03 : 0.006)); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
      s.connect(b); b.connect(g); g.connect(p); p.connect(out); p.connect(room); s.start(at, Math.random() * 7, len + 0.05);
      s.onended = () => p.disconnect();
    };
    if (grass) { hit(1900, 0.5, 0.2, 0.11); hit(500, 0.7, 0.12, 0.08); }
    else { hit(wood ? 170 : 260, 1.6, 0.11, wood ? 0.85 : 0.5); hit(wood ? 900 : 1500, 0.9, 0.05, 0.1); hit(wood ? 700 : 1900, 0.8, 0.07, 0.07, "bandpass", 0.07); } // heel, then sole
  }
  /** Call once a frame. `moved` is the distance walked since the last. */
  function update(dt: number, e: Ears, moved: number) {
    if (!ac) return;
    const t = ac.currentTime, to = (p: AudioParam, v: number, s = 0.35) => p.setTargetAtTime(v, t, s), open = 1 - e.indoors;
    to(out.gain, o.on() && !document.hidden ? (o.hush?.() ? 0.2 : 0.9) : 0, 0.25);
    if (!o.on()) return;
    if ((nextGust -= dt) < 0) { nextGust = 2.5 + Math.random() * 5; gust = 0.35 + Math.random() * 0.65; }
    // a bed of sound to be half noticed: gusts swell slowly and only a little, also out at the edge of the island
    to(windGain.gain, (0.06 + 0.035 * gust * (1 + 0.5 * e.height)) * (0.25 + 0.75 * open), 2.6); to(windTone.frequency, 220 + 200 * gust, 2.8);
    to(leaves.gain, 0.009 * gust * open, 2.4);
    to(duck.frequency, 18000 * Math.pow(0.05, e.indoors), 0.3); to(room.gain, e.indoors * 0.5); to(birdsGain.gain, 0.12 + 0.6 * open);
    for (const f of falls) {
      const dx = f.x - e.x, dz = f.z - e.z, d = Math.hypot(dx, dz), side = (dx * Math.cos(e.yaw) - dz * Math.sin(e.yaw)) / Math.max(d, 1.5);
      to(f.g.gain, 0.36 * f.gain / (1 + (d / 6.5) ** 1.8), 0.3); to(f.pan.pan, Math.max(-0.75, Math.min(0.75, side * 0.75)), 0.1); to(f.tone.frequency, 2200 - Math.min(900, d * 30), 0.3);
    }
    if ((nextBird -= dt) < 0) { nextBird = 3 + Math.random() * 11; bird(); }
    walked += moved;
    if (walked > 0.95) { walked = 0; step(e); }
    if (moved < 1e-4) walked = Math.min(walked, 0.6);
  }
  return {
    /** Browsers only allow sound after a click or tap. */
    /** A sheet of paper, turned or unfolded. */
    paper() {
      if (!ac || !o.on()) return;
      const t = ac.currentTime + 0.02, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noise; b.type = "bandpass"; b.Q.value = 0.7; b.frequency.setValueAtTime(1500, t); b.frequency.linearRampToValueAtTime(4200, t + 0.35); b.frequency.linearRampToValueAtTime(1900, t + 0.85);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 0.14); g.gain.linearRampToValueAtTime(0.022, t + 0.45); g.gain.linearRampToValueAtTime(0.065, t + 0.72); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
      s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random() * 6, 1); s.onended = () => g.disconnect();
    },
    /** Small bells, one after another, for whoever steps into the ring of mushrooms. */
    bells() {
      if (!ac || !o.on()) return;
      [0, 4, 7, 11, 14, 11, 19].forEach((n, i) => [1, 2.76, 5.4].forEach((over, k) => { // a small bell's overtones, the high ones gone first
        const t = ac!.currentTime + 0.05 + i * 0.21 + Math.random() * 0.03, s = ac!.createOscillator(), g = ac!.createGain(), long = 2.6 / (1 + k * 1.4);
        s.frequency.value = 622 * 2 ** (n / 12) * over; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.022 / (1 + k * 2.2), t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + long);
        s.connect(g); g.connect(out); s.start(t); s.stop(t + long + 0.05); s.onended = () => g.disconnect();
      }));
    },
    start() { if (!o.on()) return; if (!ac) build(); if (ac!.state === "suspended") ac!.resume(); },
    update,
    /** For checks: how loud it is now, between 0 and 1. */
    async measure(e: Ears, moved: number) { // renders nothing: listens to the mix for a moment
      const a = ac!.createAnalyser(); a.fftSize = 32768; out.connect(a); const b = new Float32Array(a.fftSize);
      for (let i = 0; i < 30; i++) { update(0.05, e, moved); await new Promise((r) => setTimeout(r, 50)); }
      a.getFloatTimeDomainData(b); let s = 0, m = 0; for (const v of b) { s += v * v; m = Math.max(m, Math.abs(v)); }
      out.disconnect(a); return [Math.sqrt(s / b.length), m].map((v) => +v.toFixed(4));
    },
  };
}
