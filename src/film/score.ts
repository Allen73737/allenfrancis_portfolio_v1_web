// A small live score: one chord per act, a wind that follows the scroll, and plucks for touches.
const chords = [
  [73.42, 110, 174.61, 220],
  [98, 146.83, 246.94, 293.66],
  [87.31, 130.81, 220, 329.63],
  [82.41, 123.47, 196, 293.66],
  [69.3, 103.83, 164.81, 246.94],
  [65.41, 98, 155.56, 233.08],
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
  [51.91, 77.78, 123.47, 155.56],
  [49, 73.42, 123.47, 146.83],
  [55, 82.41, 130.81, 164.81],
];
const scale = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.26, 739.99, 880];

export class Score {
  private context = new AudioContext();
  private out = this.context.createGain();
  private filter = this.context.createBiquadFilter();
  private wind = this.context.createGain();
  private voices: OscillatorNode[] = [];

  private pulse = 0;

  constructor(private act: number, private noir = false) {
    const { context, out, filter, wind } = this;
    out.gain.setValueAtTime(0, context.currentTime);
    out.gain.linearRampToValueAtTime(0.5, context.currentTime + 2.5);
    out.connect(context.destination);
    filter.type = "lowpass";
    filter.frequency.value = 420;
    filter.Q.value = 2;
    filter.connect(out);
    (noir ? dread : chords)[act].forEach((hz, i) => {
      for (const detune of [-6, 5]) {
        const voice = context.createOscillator(),
          level = context.createGain();
        voice.type = i ? "sawtooth" : "triangle";
        voice.frequency.value = hz;
        voice.detune.value = detune;
        level.gain.value = i ? 0.035 : 0.16;
        voice.connect(level).connect(filter);
        voice.start();
        this.voices.push(voice);
      }
    });
    const noise = context.createBufferSource(),
      band = context.createBiquadFilter(),
      buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate),
      data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise.buffer = buffer;
    noise.loop = true;
    band.type = "bandpass";
    band.frequency.value = 620;
    band.Q.value = 0.7;
    wind.gain.value = 0;
    noise.connect(band).connect(wind).connect(out);
    noise.start();
    this.heart();
  }
  mood(noir: boolean) {
    this.noir = noir;
    this.move(this.act);
    this.heart();
  }
  /** Two soft thuds, about fifty times a minute, only in the dark. */
  private heart() {
    clearInterval(this.pulse);
    if (!this.noir) return;
    const thud = (at: number, level: number) => {
      const drum = this.context.createOscillator(),
        gain = this.context.createGain();
      drum.frequency.setValueAtTime(74, at);
      drum.frequency.exponentialRampToValueAtTime(36, at + 0.16);
      gain.gain.setValueAtTime(level, at);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.34);
      drum.connect(gain).connect(this.out);
      drum.start(at);
      drum.stop(at + 0.36);
    };
    this.pulse = window.setInterval(() => {
      const now = this.context.currentTime;
      thud(now + 0.02, 0.75);
      thud(now + 0.28, 0.45);
    }, 1180);
  }
  /** Glide to the chord of a new act. */
  move(act: number) {
    this.act = act;
    (this.noir ? dread : chords)[act].forEach((hz, i) => {
      for (const voice of this.voices.slice(i * 2, i * 2 + 2))
        voice.frequency.setTargetAtTime(hz, this.context.currentTime, 0.5);
    });
  }
  /** Scrolling opens the filter; cuts bring the wind. */
  feel(speed: number, cut: number) {
    const now = this.context.currentTime;
    this.filter.frequency.setTargetAtTime(380 + speed * 2200 + cut * 900, now, 0.15);
    this.wind.gain.setTargetAtTime(speed * 0.1 + cut * 0.14, now, 0.12);
  }
  pluck(step: number) {
    const { context } = this,
      now = context.currentTime,
      voice = context.createOscillator(),
      level = context.createGain();
    voice.type = "triangle";
    voice.frequency.value = scale[((step % scale.length) + scale.length) % scale.length];
    level.gain.setValueAtTime(0.22, now);
    level.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
    voice.connect(level).connect(this.out);
    voice.start(now);
    voice.stop(now + 1);
  }
  stop() {
    clearInterval(this.pulse);
    const { context, out } = this;
    out.gain.cancelScheduledValues(context.currentTime);
    out.gain.setTargetAtTime(0, context.currentTime, 0.12);
    setTimeout(() => void context.close(), 600);
  }
}
