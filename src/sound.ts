/**
 * Every sound in the film and in AllenOS: real recordings from BigSoundBank (CC0), mixed live.
 * Browsers keep a page silent until the visitor clicks, taps or presses a key. Until then only the next few sounds are fetched.
 */
const FILES = `${import.meta.env.BASE_URL}sound/`;
let context: AudioContext | null = null,
  began = -1e4,
  out: GainNode;
let wanted = (() => {
  try {
    return localStorage.getItem("sound") !== "off";
  } catch {
    return true;
  }
})();
// Unlike the mixer, this one may work before the first click, so the opening has its sounds in time.
const decoder = new OfflineAudioContext(2, 1, 48000);
const clips = new Map<string, Promise<AudioBuffer | null>>();
const beds = new Map<string, { gain?: GainNode; level: number; source?: AudioBufferSourceNode }>();
const listeners = new Set<() => void>();

const load = (name: string) => {
  let clip = clips.get(name);
  if (!clip) {
    clip = fetch(`${FILES}${name}.mp3`)
      .then((file) => (file.ok ? file.arrayBuffer() : Promise.reject(file.status)))
      .then((data) => decoder.decodeAudioData(data))
      .catch(() => {
        // A missing sound is never worth an error. It can be asked for again.
        clips.delete(name);
        return null;
      });
    clips.set(name, clip);
  }
  return clip;
};
/** The mixer, once the browser allows one. */
function mixer() {
  if (context || !wanted) return context;
  context = new AudioContext();
  began = performance.now();
  out = context.createGain();
  out.gain.value = 0;
  out.gain.setTargetAtTime(0.9, context.currentTime, 0.4);
  // Nothing may clip, however much happens at once.
  const limit = context.createDynamicsCompressor();
  limit.threshold.value = -12;
  limit.ratio.value = 8;
  out.connect(limit).connect(context.destination);
  beds.forEach((_, name) => void roll(name));
  context.addEventListener("statechange", () => listeners.forEach((tell) => tell()));
  return context;
}
const wake = () => {
  if (wanted && !document.hidden) void mixer()?.resume();
};
for (const type of ["pointerdown", "pointerup", "keydown"]) window.addEventListener(type, wake, { passive: true, capture: true });
document.addEventListener("visibilitychange", () => void (document.hidden ? context?.suspend() : wanted && context?.resume()));

/** Plays a recording once. Small changes of pitch keep repeats from sounding copied. */
export function play(name: string, { gain = 1, rate = 1, after = 0, pan = 0, vary = 0.04 } = {}) {
  if (!wanted || context?.state !== "running") return;
  const asked = context.currentTime;
  void load(name).then((clip) => {
    // A sound that arrives long after its moment is worse than none.
    if (!clip || !context || !wanted || context.currentTime - asked > 0.5 + after) return;
    const source = context.createBufferSource(),
      level = context.createGain(),
      side = context.createStereoPanner();
    source.buffer = clip;
    source.playbackRate.value = rate * (1 + (Math.random() - 0.5) * 2 * vary);
    level.gain.value = gain;
    side.pan.value = Math.max(-1, Math.min(1, pan));
    source.connect(level).connect(side).connect(out);
    source.start(Math.max(context.currentTime, asked + after));
  });
}
/** Fetches sounds that are about to be needed. */
export const ready = (...names: string[]) => wanted && names.forEach((name) => void load(name));

async function roll(name: string) {
  const bed = beds.get(name),
    clip = await load(name);
  if (!bed || !clip || !context || bed.source || beds.get(name) !== bed || !bed.level) return;
  const source = (bed.source = context.createBufferSource());
  source.buffer = clip;
  source.loop = true;
  // The file's own padding is skipped, so the loop has no gap in it.
  source.loopStart = 0.06;
  source.loopEnd = clip.duration - 0.06;
  bed.gain = context.createGain();
  bed.gain.gain.value = 0;
  bed.gain.gain.setTargetAtTime(bed.level, context.currentTime, 0.7);
  source.connect(bed.gain).connect(out);
  source.start(0, 0.06 + Math.random() * (clip.duration - 0.2));
}
/** Sets the whole background at once: every place has its own air, and one fades into the next. */
export function ambience(levels: Record<string, number>, fade = 0.7) {
  for (const name of new Set([...beds.keys(), ...Object.keys(levels)])) {
    const level = levels[name] ?? 0;
    let bed = beds.get(name);
    if (!bed) {
      if (!level) continue;
      beds.set(name, (bed = { level }));
    }
    bed.level = level;
    if (context) bed.gain?.gain.setTargetAtTime(level, context.currentTime, fade);
    if (level) void (context && roll(name));
    else {
      if (context) bed.source?.stop(context.currentTime + fade * 6);
      beds.delete(name);
    }
  }
}
/** How fast a background runs, for things that hurry when the visitor does. */
export function pace(name: string, rate: number) {
  const source = beds.get(name)?.source;
  if (source && context) source.playbackRate.setTargetAtTime(rate, context.currentTime, 0.2);
}
/** Where the music joins the mix. */
export const desk = () => (context && wanted ? { context, out } : null);

export const soundOn = () => wanted;
/** False until the visitor has clicked, tapped or pressed a key. */
export const heard = () => context?.state === "running";
export function setSound(on: boolean) {
  // A first click on the Sound button has just started the sound. The same click must not stop it again.
  if (!on && performance.now() - began < 700) return;
  wanted = on;
  try {
    localStorage.setItem("sound", on ? "on" : "off");
  } catch {
    // Private windows may refuse. The choice then lasts for this visit.
  }
  if (on) {
    mixer();
    void context?.resume();
    if (context) out.gain.setTargetAtTime(0.9, context.currentTime, 0.15);
  } else if (context) {
    out.gain.setTargetAtTime(0, context.currentTime, 0.06);
    setTimeout(() => wanted || void context?.suspend(), 400);
  }
  listeners.forEach((tell) => tell());
}
export function onSound(tell: () => void) {
  listeners.add(tell);
  return () => void listeners.delete(tell);
}
