/*
 * The sound of the island, made on the spot from filtered noise and soft tones, so there is nothing to download:
 * wind in the trees, two fountains, now and then a bird, and footsteps that know what they are walking on.
 * Rooms are quiet, with a little echo.
 */
/** Falling water on the second land: how loud, and the note of its pond if it has one. */
export type Fall = { x: number; z: number; gain: number; hz?: number };
export type Ears = { x: number; z: number; yaw: number; indoors: number; /** How far into the evening, and how near the water where the frogs are, each 0 to 1. */ evening?: number; frogs?: number; height: number; ground: "grass" | "stone" | "wood"; /** The small birds about, and whether one is watching. */ birds?: { songs: { x: number; z: number; near: number }[]; quiet: boolean }; /** Metres to a clock. */ clock?: number; /** How still somebody has become who sits and listens, from 0 to 1. */ still?: number; /** How well the radio in the studio is heard. */ radio?: number };

export function makeSound(o: { on: () => boolean; hush?: () => boolean; fountains: Fall[] }) {
  let ac: AudioContext | null = null, out: GainNode, room: GainNode, windGain: GainNode, windTone: BiquadFilterNode, leaves: GainNode, birdsGain: GainNode, duck: BiquadFilterNode, loop: (type: BiquadFilterType, freq: number, q: number, to: AudioNode, rate?: number) => { b: BiquadFilterNode; g: GainNode };
  let beat = -1, stuck = 0, up = 0; // the context's clock when last seen, how long it has stood still, and how long there has been sound
  let noise: AudioBuffer, nextBird = 3, nextSong = 1, nextTick = 0, nextGust = 0, gust = 0.5, walked = 0, foot = 1;
  const falls: { g: GainNode; pan: StereoPannerNode; tone: BiquadFilterNode; x: number; z: number; gain: number; hz?: number; ring?: BiquadFilterNode; next: number }[] = [];

  function build() {
    ac = new AudioContext(); falls.length = 0; radio = null; beat = -1; stuck = up = 0;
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
    loop = (type, freq, q, to, rate = 1) => {
      const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
      s.buffer = noise; s.loop = true; s.playbackRate.value = rate; b.type = type; b.frequency.value = freq; b.Q.value = q; g.gain.value = 0;
      s.connect(b); b.connect(g); g.connect(to); s.start(c.currentTime, Math.random() * 7); return { b, g };
    };
    const w = loop("lowpass", 380, 0.4, duck, 0.7); windGain = w.g; windTone = w.b;
    leaves = loop("bandpass", 3400, 0.5, duck).g;
    for (const p of o.fountains) fall(p);
    birdsGain = c.createGain(); birdsGain.gain.value = 0; birdsGain.connect(duck);
  }
  function fall(p: Fall) {
    const c = ac!, pan = c.createStereoPanner(), g = c.createGain(); pan.connect(duck); g.gain.value = 0; g.connect(pan);
    const deep = loop("bandpass", 620, 0.6, g, 0.9), bright = loop("bandpass", 2600, 0.5, g, 1.13); deep.g.gain.value = p.hz ? 0.3 : 0.7; bright.g.gain.value = p.hz ? 0.3 : 0.55;
    if (p.hz) for (const [k, l] of [[1, 5.5], [2, 2.6], [3, 0.9]]) loop("bandpass", p.hz * k, 34, g).g.gain.value = l; // the hollow under it answers with its own note
    falls.push({ g, pan, tone: bright.b, next: 0, ...p });
  }
  /** One drop into a pond, ringing on that pond's note. */
  function drop(f: (typeof falls)[number]) {
    const c = ac!, t = c.currentTime + 0.02, os = c.createOscillator(), e = c.createGain(), hz = f.hz! * (Math.random() < 0.3 ? 2 : 1);
    os.frequency.setValueAtTime(hz * 1.05, t); os.frequency.exponentialRampToValueAtTime(hz, t + 0.05); e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(0.1 + Math.random() * 0.12, t + 0.006); e.gain.exponentialRampToValueAtTime(0.0001, t + 0.7 + Math.random() * 0.5);
    os.connect(e); e.connect(f.g); os.start(t); os.stop(t + 1.3); os.onended = () => e.disconnect();
  }
  /** A small bird on a bough one could point to. */
  function song(at: { x: number; z: number; near: number }, e: Ears) {
    const c = ac!, pan = c.createStereoPanner(), g = c.createGain(), dx = at.x - e.x, dz = at.z - e.z, me = Math.abs(Math.sin(at.x * 12.9 + at.z * 78.2)), base = 2700 + 2300 * me, many = 2 + Math.floor(me * 37) % 5, slow = 1 + 2.4 * (e.still ?? 0), low = 1 - 0.28 * (e.still ?? 0); let t = c.currentTime + 0.03; const t0 = t;
    pan.pan.value = Math.max(-0.85, Math.min(0.85, (dx * Math.cos(e.yaw) - dz * Math.sin(e.yaw)) / Math.max(at.near, 2))); g.gain.value = 0.9 / (1 + (at.near / 13) ** 1.7); g.connect(pan); pan.connect(birdsGain);
    for (let i = 0; i < many; i++) { // each has a phrase of its own, and keeps to it
      const os = c.createOscillator(), v = c.createGain(), k = Math.abs(Math.sin(i * 4.7 + me * 60)), len = (0.05 + 0.13 * k) * slow, f = base * low * [1, 1.125, 1.25, 1.5, 0.84][Math.floor(k * 4.99)];
      os.frequency.setValueAtTime(f * 1.08, t); os.frequency.exponentialRampToValueAtTime(f * (0.8 + 0.35 * me), t + len); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(0.13, t + 0.012); v.gain.exponentialRampToValueAtTime(0.0008, t + len); os.connect(v); v.connect(g); os.start(t); os.stop(t + len + 0.02); t += len + (0.03 + 0.05 * k) * slow;
    }
    setTimeout(() => pan.disconnect(), (t - t0 + 1) * 1000);
  }
  /** The clock in the library: a tick and a lower tock. */
  function tick(level: number) {
    const c = ac!, t = c.currentTime + 0.01, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); foot2 = -foot2; s.buffer = noise; b.type = "bandpass"; b.frequency.value = foot2 > 0 ? 2500 : 1750; b.Q.value = 7;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(level, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045); s.connect(b); b.connect(g); g.connect(out); g.connect(room); s.start(t, Math.random() * 7, 0.08); s.onended = () => g.disconnect();
  }
  let foot2 = 1;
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
    // an iPhone can say that it is playing while nothing moves: then the next touch begins afresh
    if (ac.state === "running") { stuck = t === beat ? stuck + dt : 0; if (t !== beat) up += dt; beat = t; }
    const slow = up < 1.5 ? 0.12 : 1; // whoever has just come in hears the wind at once; later it swells and falls slowly
    if ((nextGust -= dt) < 0) { nextGust = 2.5 + Math.random() * 5; gust = 0.35 + Math.random() * 0.65; }
    // a bed of sound to be half noticed: gusts swell slowly and only a little, also out at the edge of the island
    to(windGain.gain, (0.06 + 0.035 * gust * (1 + 0.5 * e.height)) * (0.25 + 0.75 * open), 2.6 * slow); to(windTone.frequency, 220 + 200 * gust, 2.8 * slow);
    to(leaves.gain, 0.009 * gust * open, 2.4 * slow);
    to(duck.frequency, 18000 * Math.pow(0.05, e.indoors), 0.3); to(room.gain, e.indoors * 0.5); to(birdsGain.gain, 0.12 + 0.6 * open);
    for (const f of falls) {
      const dx = f.x - e.x, dz = f.z - e.z, d = Math.hypot(dx, dz), side = (dx * Math.cos(e.yaw) - dz * Math.sin(e.yaw)) / Math.max(d, 1.5);
      if (f.hz && d < 26 && (f.next -= dt) < 0) { f.next = 0.25 + Math.random() * 1.1; drop(f); }
      to(f.g.gain, d > 110 ? 0 : 0.36 * f.gain / (1 + (d / (f.hz ? 4 : 6.5)) ** 1.8), 0.3); to(f.pan.pan, Math.max(-0.75, Math.min(0.75, side * 0.75)), 0.1); to(f.tone.frequency, 2200 - Math.min(900, d * 30), 0.3);
    }
    // birds near enough to notice the visitor fall silent; the others sing on until then
    const near = e.birds; if (near && !near.quiet && near.songs.length && (nextSong -= dt) < 0) { nextSong = (0.5 + Math.random() * 2.6) * (1 + 1.6 * (e.still ?? 0)); const some = near.songs.filter((s) => s.near < 45); if (some.length) song(some[Math.floor(Math.random() * some.length)], e); }
    if ((nextBird -= dt) < 0) { nextBird = 3 + Math.random() * 11; if (!near?.quiet && (e.evening ?? 0) < 0.6) bird(); }
    // the evening: crickets everywhere out of doors, and frogs by the water
    const eve = e.evening ?? 0;
    if (eve > 0.05 && open > 0.2 && (nextCricket -= dt) < 0) { nextCricket = 0.08 + Math.random() * 0.45; cricket(eve * open); }
    if (eve > 0.05 && (e.frogs ?? 0) > 0.04 && (nextFrog -= dt) < 0) { nextFrog = 0.6 + Math.random() * 2.4 / (0.4 + (e.frogs ?? 0)); frog(eve * open * (e.frogs ?? 0)); }
    if (radio) to(radio.g.gain, playing === "off" ? 0 : (e.radio ?? 0) * (playing === "noise" ? 0.16 : 0.5), 0.4);
    if (radio && playing !== "off") to(radio.hush.gain, playing === "noise" ? 1 : 0, 0.3);
    if (radio && playing === "music" && (e.radio ?? 0) > 0.02 && t > radio.next - 0.5) chord();
    if (e.clock !== undefined && e.clock < 9 && (nextTick -= dt) < 0) { nextTick += 1; if (nextTick < 0) nextTick = 1; tick(0.5 / (1 + (e.clock / 2.5) ** 1.6)); }
    walked += moved;
    if (walked > 0.95) { walked = 0; step(e); }
    if (moved < 1e-4) walked = Math.min(walked, 0.6);
  }
  let nextCricket = 0, nextFrog = 1;
  /** A cricket somewhere in the grass: three or four quick pulses of a high, thin note. */
  function cricket(level: number) {
    const c = ac!, t = c.currentTime + 0.02, hz = 4300 + Math.random() * 900, pan = c.createStereoPanner(), g = c.createGain(); pan.pan.value = Math.random() * 1.8 - 0.9; g.gain.value = 0.012 * level * (0.4 + Math.random() * 0.6); g.connect(pan); pan.connect(duck);
    const n = 3 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) { const o = c.createOscillator(), e = c.createGain(), w = t + i * 0.045; o.frequency.value = hz; e.gain.setValueAtTime(0.0001, w); e.gain.linearRampToValueAtTime(1, w + 0.006); e.gain.exponentialRampToValueAtTime(0.0001, w + 0.03); o.connect(e); e.connect(g); o.start(w); o.stop(w + 0.04); }
  }
  /** A frog at the water's edge: a low, throaty note in two or three beats. */
  function frog(level: number) {
    const c = ac!, t = c.currentTime + 0.02, hz = 95 + Math.random() * 70, pan = c.createStereoPanner(), g = c.createGain(), f = c.createBiquadFilter(); pan.pan.value = Math.random() * 1.4 - 0.7; f.type = "bandpass"; f.frequency.value = hz * 4.5; f.Q.value = 2.2;
    g.gain.value = 0.09 * level; f.connect(g); g.connect(pan); pan.connect(duck);
    const beats = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < beats; i++) { const o = c.createOscillator(), e = c.createGain(), w = t + i * (0.14 + Math.random() * 0.03); o.type = "sawtooth"; o.frequency.setValueAtTime(hz * 1.08, w); o.frequency.exponentialRampToValueAtTime(hz * 0.92, w + 0.11); e.gain.setValueAtTime(0.0001, w); e.gain.linearRampToValueAtTime(1, w + 0.015); e.gain.exponentialRampToValueAtTime(0.0001, w + 0.12); o.connect(e); e.connect(f); o.start(w); o.stop(w + 0.13); }
  }
  /** The radio in the studio: the hush of white noise, or slow music made on the spot. */
  let playing: "off" | "noise" | "music" = "off", radio: { g: GainNode; hush: GainNode; keys: GainNode; next: number; at: number } | null = null;
  const CHORDS = [[0, 7, 12, 16, 23], [-3, 4, 12, 16, 19], [-7, 5, 9, 12, 16], [-5, 2, 7, 14, 17], [-8, 4, 8, 11, 19], [-3, 4, 9, 12, 21]];
  function wire() {
    const c = ac!, g = c.createGain(), speaker = c.createBiquadFilter(), hush = c.createGain(), keys = c.createGain(); g.gain.value = hush.gain.value = 0; speaker.type = "lowpass"; speaker.frequency.value = 5200; speaker.connect(g); g.connect(out); g.connect(room); hush.connect(speaker); keys.connect(speaker);
    const s = c.createBufferSource(), b = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.5; s.buffer = b; s.loop = true; s.connect(hush); s.start(); return { g, hush, keys, next: c.currentTime + 0.2, at: 0 };
  }
  function chord() {
    const c = ac!, r = radio!, t = Math.max(r.next, c.currentTime + 0.05), long = 6.5, notes = CHORDS[r.at++ % CHORDS.length]; r.next = t + long;
    const note = (semi: number, when: number, length: number, level: number, soft: number) => [1, 2.001, 3.003].forEach((k, i) => { const o = c.createOscillator(), e = c.createGain(); o.frequency.value = 146.83 * 2 ** (semi / 12) * k; e.gain.setValueAtTime(0.0001, when); e.gain.linearRampToValueAtTime(level / (1 + i * 2.6), when + soft); e.gain.exponentialRampToValueAtTime(0.0001, when + length); o.connect(e); e.connect(r.keys); o.start(when); o.stop(when + length + 0.05); o.onended = () => e.disconnect(); });
    notes.forEach((n) => note(n, t, long + 2.5, 0.05, 2.2)); // held softly, and over it a few single notes that are never the same twice
    for (let i = 0, w = t + 0.4 + Math.random(); w < t + long - 0.4; i++, w += [0.55, 0.8, 1.1, 1.65][Math.floor(Math.random() * 4)]) note(notes[1 + Math.floor(Math.random() * 4)] + 12, w, 2.6, 0.075, 0.012);
  }
  return {
    /** Turn the radio to something. */
    play(what: typeof playing) { playing = what; if (ac && !radio) radio = wire(); if (radio) radio.next = Math.max(radio.next, ac!.currentTime); },
    /** Browsers only allow sound after a click or tap. */
    /** A sheet of paper, turned or unfolded. */
    paper() {
      if (!ac || !o.on()) return;
      const t = ac.currentTime + 0.02, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noise; b.type = "bandpass"; b.Q.value = 0.7; b.frequency.setValueAtTime(1500, t); b.frequency.linearRampToValueAtTime(4200, t + 0.35); b.frequency.linearRampToValueAtTime(1900, t + 0.85);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 0.14); g.gain.linearRampToValueAtTime(0.022, t + 0.45); g.gain.linearRampToValueAtTime(0.065, t + 0.72); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
      s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random() * 6, 1); s.onended = () => g.disconnect();
    },
    /** More falling water, on land that came later. */
    add(more: Fall[]) { o.fountains.push(...more); if (ac) more.forEach(fall); },
    /** The lamp's switch. */
    click() { if (!ac || !o.on()) return; tick(0.8); setTimeout(() => tick(0.45), 70); },
    /** Small bells, one after another, for whoever steps into the ring of mushrooms. */
    bells() {
      if (!ac || !o.on()) return;
      [0, 4, 7, 11, 14, 11, 19].forEach((n, i) => [1, 2.76, 5.4].forEach((over, k) => { // a small bell's overtones, the high ones gone first
        const t = ac!.currentTime + 0.05 + i * 0.21 + Math.random() * 0.03, s = ac!.createOscillator(), g = ac!.createGain(), long = 2.6 / (1 + k * 1.4);
        s.frequency.value = 622 * 2 ** (n / 12) * over; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.022 / (1 + k * 2.2), t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + long);
        s.connect(g); g.connect(out); s.start(t); s.stop(t + long + 0.05); s.onended = () => g.disconnect();
      }));
    },
    /** Whether it can be heard now: a phone may refuse, whatever it has been asked. */
    get heard() { return ac?.state === "running" && ac.currentTime > 0; },
    /** For ?stats: what the phone says of it. */
    said: () => (ac ? `${ac.state} ${ac.currentTime.toFixed(1)} s, level ${out.gain.value.toFixed(2)}${stuck > 1 ? ", standing still" : ""}` : "not started"),
    /** Before the page goes: hand the phone its speaker back, so that the next page can have it at once. */
    close() { void ac?.close().catch(() => {}); ac = null; },
    start() { if (!o.on()) return; if (ac && stuck > 1) { void ac.close().catch(() => {}); ac = null; } if (!ac) build(); if (ac!.state !== "running") ac!.resume().catch(() => {}); }, // an iPhone also has "interrupted", after a call or another app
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
