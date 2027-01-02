import { ambience, desk, onSound, pace, play, ready } from "../sound";

// The music: one soft chord per act under the recorded sounds, opening up as the visitor scrolls.
const chords = [
  [73.42, 110, 174.61, 220],
  [98, 146.83, 246.94, 293.66],
  [87.31, 130.81, 220, 329.63],
  [82.41, 123.47, 196, 293.66],
  [69.3, 103.83, 164.81, 246.94],
  [65.41, 98, 155.56, 233.08],
  [73.42, 110, 164.81, 261.63],
  [87.31, 130.81, 196, 329.63],
  [98, 146.83, 220, 369.99],
  [73.42, 110, 185, 277.18],
];
// The thriller cut: low minor clusters that never resolve.
const dread = [
  [55, 82.41, 130.81, 155.56],
  [51.91, 77.78, 123.47, 146.83],
  [58.27, 87.31, 138.59, 164.81],
  [49, 73.42, 116.54, 138.59],
  [46.25, 69.3, 110, 130.81],
  [55, 77.78, 130.81, 164.81],
  [49, 73.42, 116.54, 155.56],
  [51.91, 77.78, 123.47, 155.56],
  [49, 73.42, 123.47, 146.83],
  [55, 82.41, 130.81, 164.81],
];
const scale = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.26, 739.99, 880];

type Shot = Parameters<typeof play>[1];
type Cue = [act: number, at: number, name: string, options?: Shot];
/** What every place sounds like when nothing happens in it. */
const air: Record<string, number>[] = [
  { fire: 0.55, fan: 0.14 },
  { birds: 0.55 },
  { birds: 0.9 },
  { fridge: 0.32, birds: 0.16 },
  { city: 0.75 },
  { buzz: 0.34 },
  { crowd: 0.09, buzz: 0.1 },
  { typing: 0.7 },
  { crowd: 0.34, run: 0.95 },
  { fire: 0.6, night: 0.4 },
];
/** Sounds tied to a moment of an act, heard when the film passes it going forwards. */
const cues: Cue[] = [
  [0, 0.06, "shock", { gain: 0.2, rate: 1.5 }],
  [0, 0.12, "slide", { gain: 0.16, rate: 0.7 }],
  [0, 0.34, "tom", { gain: 0.45, rate: 0.7 }],
  [0, 0.36, "ding", { gain: 0.5, rate: 0.75, vary: 0 }],
  [1, 0.05, "servo", { gain: 0.5, pan: 0.3 }],
  [1, 0.12, "note", { gain: 0.55, vary: 0 }],
  [1, 0.46, "servo", { gain: 0.5, rate: 0.85, pan: 0.3 }],
  ...[0.25, 0.43, 0.6, 0.77, 0.94].map((at, i): Cue => [2, at, i % 2 ? "swish" : "page", { gain: 0.55, rate: i % 2 ? 0.8 : 0.9 }]),
  [3, 0.03, "fridgedoor", { gain: 0.9, vary: 0, pan: 0.2 }],
  [3, 0.37, "air", { gain: 0.7, rate: 0.6 }],
  [3, 0.62, "breaker", { gain: 0.6, pan: -0.5 }],
  [3, 0.69, "breaker", { gain: 0.6, rate: 0.9 }],
  [3, 0.76, "lamp", { gain: 0.9, pan: 0.5 }],
  [3, 0.77, "ding", { gain: 0.6, pan: 0.3, vary: 0 }],
  ...[0.05, 0.38, 0.71].flatMap((at): Cue[] => [[4, at, "note", { gain: 0.5, vary: 0 }], [4, at + 0.02, "slide", { gain: 0.75 }]]),
  [5, 0.02, "shock", { gain: 0.85 }],
  [5, 0.16, "shock", { gain: 0.6, rate: 1.2 }],
  [5, 0.29, "strike", { gain: 0.8 }],
  ...[0.33, 0.37, 0.41, 0.45].map((at, i): Cue => [5, at, "tom", { gain: 0.42, rate: 0.9 + i * 0.12 }]),
  [5, 0.62, "breaker", { gain: 0.9 }],
  // Each poster lights up as the camera reaches it.
  ...Array.from({ length: 11 }, (_, i): Cue => [6, 0.1 + i * 0.0815, "lamp", { gain: 0.5, pan: 0.3 }]),
  ...[0.26, 0.39, 0.52, 0.65, 0.78].flatMap((at): Cue[] => [0, 0.07, 0.15].map((after): Cue => [7, at, "key", { gain: 0.8, after, pan: 0.3, vary: 0.12 }])),
  [8, 0.004, "pistol", { gain: 1, vary: 0 }],
  ...[0.17, 0.35, 0.53].map((at): Cue => [8, at, "swish", { gain: 0.8 }]),
  [8, 0.72, "ding", { gain: 0.5, vary: 0 }],
  [9, 0.74, "ding", { gain: 0.45, rate: 0.75, vary: 0 }],
];
/** One sound per cut, matched to what the picture does. */
const cuts: [string, Shot][][] = [
  [["whoosh", { gain: 0.9 }]],
  [["air", { gain: 0.8 }]],
  [["ice", { gain: 0.9 }]],
  [["slide", { gain: 0.7 }]],
  [["breaker", { gain: 0.9 }], ["shock", { gain: 0.5, after: 0.1 }]],
  [["slide", { gain: 0.8, rate: 1.5 }], ["lamp", { gain: 0.7, after: 0.35 }]],
  [0, 1, 2, 3, 4, 5].map((i) => ["key", { gain: 0.6, after: i * 0.06, pan: i / 3 - 0.8, vary: 0.15 }]),
  [["whoosh", { gain: 1, rate: 0.8 }]],
  [["air", { gain: 0.8, rate: 0.6 }], ["boom", { gain: 0.35 }]],
];

export class Score {
  private music: { context: AudioContext; out: GainNode; filter: BiquadFilterNode; voices: OscillatorNode[] } | null = null;
  private last = -1;
  private cutting = false;
  private finished = false;
  private unhear = onSound(() => this.tune());

  constructor(private act: number, private noir = false) {
    this.air();
    this.tune();
  }
  /** The chord starts as soon as there is a mixer to play it through. */
  private tune() {
    const mix = desk();
    if (this.music || !mix) return;
    const { context } = mix,
      out = context.createGain(),
      filter = context.createBiquadFilter();
    out.gain.value = 0;
    out.gain.setTargetAtTime(0.2, context.currentTime, 1.2);
    filter.type = "lowpass";
    filter.frequency.value = 420;
    filter.Q.value = 2;
    filter.connect(out).connect(mix.out);
    const voices: OscillatorNode[] = [];
    (this.noir ? dread : chords)[this.act].forEach((hz, i) => {
      for (const detune of [-6, 5]) {
        const voice = context.createOscillator(),
          level = context.createGain();
        voice.type = i ? "sawtooth" : "triangle";
        voice.frequency.value = hz;
        voice.detune.value = detune;
        level.gain.value = i ? 0.035 : 0.16;
        voice.connect(level).connect(filter);
        voice.start();
        voices.push(voice);
      }
    });
    this.music = { context, out, filter, voices };
  }
  private air() {
    const { act } = this,
      here = { ...air[act] };
    if (act === 8 && this.finished) {
      here.run = 0;
      here.crowd = 1;
    }
    // After dark the birds are gone. What is left is rain on the window and a pulse.
    ambience(this.noir ? { ...here, birds: 0, typing: 0, crowd: (here.crowd ?? 0) * 0.3, rain: 0.5, heart: 0.5 } : here);
    ready(...cues.filter(([a]) => a === act).map(([, , name]) => name), ...(cuts[act] ?? []).map(([name]) => name));
  }
  mood(noir: boolean) {
    if (noir === this.noir) return;
    this.noir = noir;
    play(noir ? "breaker" : "lamp", { gain: 0.9 });
    if (noir) play("thunder", { gain: 0.8, after: 0.7 });
    this.move(this.act);
  }
  storm() {
    play("thunder", { gain: 0.75, after: 0.3 + Math.random() * 0.4, rate: 0.9, pan: Math.random() - 0.5, vary: 0.1 });
  }
  /** Glide to the chord and the air of a new act. */
  move(act: number) {
    this.act = act;
    this.air();
    const { music } = this;
    (this.noir ? dread : chords)[act].forEach((hz, i) => {
      for (const voice of music?.voices.slice(i * 2, i * 2 + 2) ?? []) voice.frequency.setTargetAtTime(hz, music!.context.currentTime, 0.5);
    });
  }
  /** Called with every frame: plays whatever the film has just passed. */
  follow(act: number, p: number, cut: number, speed: number) {
    const now = act + p * 0.8 + cut * 0.2,
      from = this.last;
    this.last = now;
    if (this.music) this.music.filter.frequency.setTargetAtTime(380 + speed * 2200 + cut * 900, this.music.context.currentTime, 0.15);
    const cutting = cut > 0.04 && cut < 0.96;
    if (cutting && !this.cutting) for (const [name, options] of cuts[act] ?? []) play(name, options);
    this.cutting = cutting;
    if (act === 8) {
      pace("run", 0.9 + speed * 0.9);
      if (this.finished !== p > 0.72) {
        this.finished = p > 0.72;
        this.air();
      }
    }
    // A jump between chapters lands quietly instead of playing everything it skipped.
    if (now <= from || now - from > 0.25 || from < 0) return;
    for (const [a, at, name, options] of cues) if (from < a + at * 0.8 && a + at * 0.8 <= now) play(name, options);
  }
  pluck(step: number) {
    if (!this.music) return;
    const { context, out } = this.music,
      now = context.currentTime,
      voice = context.createOscillator(),
      level = context.createGain();
    voice.type = "triangle";
    voice.frequency.value = scale[((step % scale.length) + scale.length) % scale.length];
    level.gain.setValueAtTime(0.8, now);
    level.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
    voice.connect(level).connect(out);
    voice.start(now);
    voice.stop(now + 1);
  }
  stop() {
    this.unhear();
    ambience({});
    if (!this.music) return;
    const { context, out, voices } = this.music;
    out.gain.setTargetAtTime(0, context.currentTime, 0.12);
    voices.forEach((voice) => voice.stop(context.currentTime + 0.8));
    this.music = null;
  }
}
