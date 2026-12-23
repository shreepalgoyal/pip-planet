// Procedural lo-fi soundtrack and little sound effects. No audio files, all WebAudio.
type Wave = OscillatorType;

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

const CHORDS = [
  [53, 57, 60, 64], // Fmaj7
  [52, 55, 59, 62], // Em7
  [50, 53, 57, 60], // Dm7
  [48, 52, 55, 59], // Cmaj7
];
const SCALE = [72, 74, 76, 79, 81, 84, 86, 88];
const MOTIFS: [number, number][][] = [
  [[0, 4], [3, 3], [6, 2], [8, 3], [12, 1]],
  [[2, 2], [4, 3], [6, 4], [10, 5], [14, 4]],
  [[0, 5], [8, 4], [11, 3], [12, 2]],
  [[4, 0], [6, 2], [8, 4], [14, 3]],
  [],
];

export const STATIONS = ["Lo-fi Sunset", "Music Box", "Chiptune Arcade", "Just Nature"];

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private sfx!: GainNode;
  private verb!: ConvolverNode;
  private lowpass!: BiquadFilterNode;
  private noiseBuf!: AudioBuffer;
  private timer: number | undefined;
  private next = 0;
  private step = 0;
  private motif = MOTIFS[0];
  private night = 0;
  private ambientT = 0;
  muted = false;
  station = 0;

  start() {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.8;
    const comp = ctx.createDynamicsCompressor();
    this.master.connect(comp).connect(ctx.destination);
    this.lowpass = ctx.createBiquadFilter();
    this.lowpass.type = "lowpass";
    this.lowpass.frequency.value = 5200;
    this.music = ctx.createGain();
    this.music.gain.value = 0.0001;
    this.music.gain.exponentialRampToValueAtTime(0.55, ctx.currentTime + 4);
    this.music.connect(this.lowpass).connect(this.master);
    this.sfx = ctx.createGain();
    this.sfx.gain.value = 0.7;
    this.sfx.connect(this.master);
    this.verb = ctx.createConvolver();
    const len = ctx.sampleRate * 2.4;
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    this.verb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.35;
    this.verb.connect(wet).connect(this.lowpass);
    this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    // vinyl crackle
    const crack = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const cd = crack.getChannelData(0);
    for (let i = 0; i < cd.length; i++) cd[i] = Math.random() < 0.00035 ? (Math.random() * 2 - 1) * 0.6 : (Math.random() * 2 - 1) * 0.008;
    const src = ctx.createBufferSource();
    src.buffer = crack;
    src.loop = true;
    const cg = ctx.createGain();
    cg.gain.value = 0.11;
    src.connect(cg).connect(this.music);
    src.start();
    this.next = ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 40);
    document.addEventListener("visibilitychange", this.onVisibility);
  }

  // background tabs throttle timers, so pause instead of stuttering
  private onVisibility = () => {
    if (!this.ctx) return;
    if (document.hidden) void this.ctx.suspend();
    else void this.ctx.resume();
  };

  dispose() {
    window.clearInterval(this.timer);
    document.removeEventListener("visibilitychange", this.onVisibility);
    void this.ctx?.close();
    this.ctx = null;
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.1);
  }

  setNight(n: number) {
    if (!this.ctx || Math.abs(n - this.night) < 0.05) return;
    this.night = n;
    this.lowpass.frequency.setTargetAtTime(5200 - n * 2400, this.ctx.currentTime, 1);
  }

  private tone(f: number, when: number, dur: number, type: Wave, vol: number, o: { a?: number; dest?: AudioNode; glide?: number; verb?: boolean; detune?: number } = {}) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f, when);
    if (o.glide) osc.frequency.exponentialRampToValueAtTime(o.glide, when + dur);
    if (o.detune) osc.detune.value = o.detune;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vol, when + (o.a ?? 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(g).connect(o.dest ?? this.music);
    if (o.verb) g.connect(this.verb);
    osc.start(when);
    osc.stop(when + dur + 0.05);
  }

  private noise(when: number, dur: number, type: BiquadFilterType, freq: number, vol: number, dest: AudioNode = this.music, sweep?: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, when);
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, when + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    src.connect(f).connect(g).connect(dest);
    src.start(when, Math.random());
    src.stop(when + dur + 0.05);
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running") return;
    const bpm = this.station === 2 ? 108 : this.station === 1 ? 68 : 76;
    const sixteenth = 60 / bpm / 4;
    if (this.next < ctx.currentTime - 0.3) this.next = ctx.currentTime + 0.05;
    while (this.next < ctx.currentTime + 0.18) {
      this.playStep(this.step, this.next + (this.step % 2 ? sixteenth * 0.16 : 0), sixteenth);
      this.next += sixteenth;
      this.step++;
    }
    this.ambientT -= 0.04;
    if (this.ambientT <= 0 && !this.muted) {
      const t = ctx.currentTime + 0.05;
      if (this.night > 0.5) {
        for (let i = 0; i < 5; i++) this.tone(4300, t + i * 0.055, 0.035, "sine", 0.012, { dest: this.sfx });
        this.ambientT = 0.7 + Math.random() * 1.8;
      } else {
        const base = 2300 + Math.random() * 1500;
        for (let i = 0; i < 2 + Math.random() * 3; i++) this.tone(base + Math.random() * 500, t + i * 0.11, 0.09, "sine", 0.016, { dest: this.sfx, glide: base * 1.35 });
        this.ambientT = (this.station === 3 ? 1 : 3.5) + Math.random() * 4;
      }
    }
  }

  private playStep(step: number, t: number, s: number) {
    const st = step % 16;
    const bar = Math.floor(step / 16);
    const chord = CHORDS[bar % 4];
    if (this.station === 3) {
      if (st === 0 && bar % 2 === 0) this.noise(t, s * 30, "lowpass", 500, 0.05, this.music, 250);
      return;
    }
    if (st === 0) this.motif = MOTIFS[Math.floor(Math.random() * MOTIFS.length)];
    if (this.station === 2) {
      const n = chord[st % 4] + 12;
      if (st % 2 === 0) this.tone(hz(n), t, s * 1.6, "square", 0.028);
      if (st % 4 === 0) this.tone(hz(chord[0] - 12), t, s * 3, "triangle", 0.13);
      if (st % 8 === 4) this.noise(t, 0.09, "highpass", 2500, 0.08);
      if (st % 2 === 1) this.noise(t, 0.025, "highpass", 8000, 0.04);
      for (const [p, deg] of this.motif) if (p === st) this.tone(hz(SCALE[deg]), t, s * 2.5, "square", 0.045, { verb: true });
      return;
    }
    if (st === 0) {
      chord.forEach((n, i) => {
        this.tone(hz(n), t + i * 0.035, s * 17, "triangle", 0.05, { a: 0.5, detune: -5 });
        this.tone(hz(n), t + i * 0.035, s * 17, "sine", 0.035, { a: 0.7, detune: 6, verb: true });
      });
    }
    for (const [p, deg] of this.motif) {
      if (p !== st) continue;
      const f = hz(SCALE[deg]);
      this.tone(f, t, 1.3, "sine", 0.085, { a: 0.004, verb: true });
      this.tone(f * 3.01, t, 0.25, "sine", 0.018, { a: 0.002 });
      this.tone(f * 2, t, 0.6, "sine", 0.014, { a: 0.003, verb: true });
    }
    if (this.station === 1) {
      if (st % 4 === 2) this.tone(hz(chord[(st >> 2) % 4] + 24), t, 0.9, "sine", 0.035, { verb: true });
      return;
    }
    const root = chord[0] - 12;
    if (st === 0 || st === 10) this.tone(hz(root), t, s * 5, "sine", 0.19, { a: 0.02 });
    if (st === 0 || st === 10) this.tone(130, t, 0.18, "sine", 0.22, { glide: 42 });
    if (st === 4 || st === 12) this.noise(t, 0.16, "bandpass", 1800, 0.09);
    if (st % 2 === 0) this.noise(t, 0.035, "highpass", 7500, st % 4 === 2 ? 0.05 : 0.025);
  }

  // ---------- sound effects ----------
  private fx(fn: (t: number) => void) {
    if (!this.ctx || this.muted) return;
    fn(this.ctx.currentTime + 0.005);
  }

  private s(f: number, t: number, d: number, type: Wave, v: number, glide?: number) {
    this.tone(f, t, d, type, v, { dest: this.sfx, glide, verb: false });
  }

  click() { this.fx((t) => this.s(880, t, 0.07, "triangle", 0.12, 1320)); }
  step_(soft = false) { this.fx((t) => this.noise(t, 0.05, "lowpass", soft ? 3500 : 900 + Math.random() * 500, soft ? 0.025 : 0.09, this.sfx)); }
  jump() { this.fx((t) => this.s(300, t, 0.18, "square", 0.045, 760)); }
  land() { this.fx((t) => this.noise(t, 0.09, "lowpass", 600, 0.18, this.sfx)); }
  blip() { this.fx((t) => { this.s(660 + Math.random() * 500, t, 0.06, "square", 0.03); this.s(900 + Math.random() * 500, t + 0.07, 0.06, "square", 0.025); }); }
  collect() { this.fx((t) => [72, 76, 79, 84, 88].forEach((n, i) => this.tone(hz(n), t + i * 0.07, 0.55, "sine", 0.14, { dest: this.sfx, verb: true }))); }
  fix() { this.fx((t) => { this.noise(t, 0.12, "bandpass", 900, 0.3, this.sfx); this.s(220, t, 0.14, "sine", 0.3, 880); [79, 84, 91].forEach((n, i) => this.tone(hz(n), t + 0.12 + i * 0.09, 0.6, "triangle", 0.1, { dest: this.sfx, verb: true })); }); }
  plant() { this.fx((t) => [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => this.tone(hz(n), t + i * 0.11, 0.7, "triangle", 0.1, { dest: this.sfx, verb: true }))); }
  splash() { this.fx((t) => this.noise(t, 0.4, "bandpass", 1500, 0.22, this.sfx, 400)); }
  quack() { this.fx((t) => { for (let i = 0; i < 2; i++) { this.s(520, t + i * 0.2, 0.15, "sawtooth", 0.09, 280); this.s(1040, t + i * 0.2, 0.1, "square", 0.025, 600); } }); }
  meow() { this.fx((t) => { this.s(520, t, 0.22, "triangle", 0.14, 880); this.s(880, t + 0.2, 0.4, "triangle", 0.12, 480); for (let i = 0; i < 24; i++) this.s(70, t + 0.6 + i * 0.045, 0.04, "sawtooth", 0.05); }); }
  sip() { this.fx((t) => { this.noise(t, 0.3, "bandpass", 700, 0.15, this.sfx, 2400); this.s(523, t + 0.45, 0.2, "sine", 0.12); this.s(784, t + 0.57, 0.3, "sine", 0.12); }); }
  toggle(on: boolean) { this.fx((t) => { this.noise(t, 0.03, "highpass", 3000, 0.3, this.sfx); this.s(on ? 220 : 660, t + 0.03, 0.6, "sine", 0.12, on ? 660 : 220); }); }
  whoosh() { this.fx((t) => this.noise(t, 0.8, "bandpass", 300, 0.2, this.sfx, 3000)); }
  bite() { this.fx((t) => { this.s(988, t, 0.09, "square", 0.08); this.s(1319, t + 0.1, 0.16, "square", 0.08); }); }
  lose() { this.fx((t) => { this.s(330, t, 0.2, "triangle", 0.15); this.s(247, t + 0.18, 0.35, "triangle", 0.15); }); }
  star() { this.fx((t) => { this.tone(hz(84 + Math.floor(Math.random() * 5) * 2), t, 0.9, "sine", 0.13, { dest: this.sfx, verb: true }); }); }
  fanfare() { this.fx((t) => [[72, 0], [72, 0.14], [72, 0.28], [79, 0.46], [76, 0.72], [79, 0.9], [84, 1.1]].forEach(([n, d]) => { this.tone(hz(n), t + d, 0.5, "triangle", 0.16, { dest: this.sfx, verb: true }); this.tone(hz(n - 12), t + d, 0.4, "square", 0.035, { dest: this.sfx }); })); }
  countdown(last: boolean) { this.fx((t) => this.s(last ? 1046 : 523, t, last ? 0.6 : 0.25, "square", 0.09)); }
  rumble() { this.fx((t) => { this.noise(t, 6, "lowpass", 220, 0.9, this.sfx, 1400); this.s(45, t, 4, "sawtooth", 0.12, 110); }); }
  firework() { this.fx((t) => { this.s(400, t, 0.4, "sine", 0.05, 1400); this.noise(t + 0.4, 0.7, "lowpass", 1600, 0.35, this.sfx, 200); for (let i = 0; i < 14; i++) this.noise(t + 0.6 + Math.random() * 0.8, 0.03, "highpass", 4000, 0.1, this.sfx); }); }
}
