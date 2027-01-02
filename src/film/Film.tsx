import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createTimeline, stagger, svg, type Timeline } from "animejs";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import type { AppId } from "../Apps";
import { Mark, markPath } from "../Opening";
import { profile, projects } from "../content";
import { ambience, heard, onSound, play as sound, ready as fetchSound, setSound, soundOn } from "../sound";
import { Icon, use3D } from "../ui";
import { Score } from "./score";
import type { Stage } from "./stage";
import "./film.css";

/** When poster i is in front of the camera. The 3D foyer walks to the same beat. */
const showing = (i: number): [number, number] => [0.1 + i * 0.0815, i === 10 ? 1 : 0.178 + i * 0.0815];

type Enter = (app?: AppId, project?: number, tab?: number) => void;
type Fx = "rise" | "depth" | "flip" | "slide" | "stretch";

// Length in screens.
export const acts = [
  { id: "wake", name: "Power on", length: 4 },
  { id: "hello", name: "Hello", length: 3.4 },
  { id: "line", name: "Journey", length: 5 },
  { id: "cold", name: "SMRIDGE", length: 6 },
  { id: "doors", name: "Joblerix", length: 5.4 },
  { id: "power", name: "VoltIQ", length: 5 },
  { id: "slate", name: "Now showing", length: 9.5 },
  { id: "keys", name: "Stack", length: 5.2 },
  { id: "relay", name: "Relay", length: 6 },
  { id: "desk", name: "Your turn", length: 5 },
] as const;

/** Where a jump to an act lands: once its opening title is up. */
const landing = (i: number) => (acts[i].id === "slate" ? 0.045 : 0.1);

const Calm = createContext(false);

/** Letters move on their own; readers and copy-paste still get whole words. */
function Split({ children }: { children: string }) {
  if (useContext(Calm)) return <>{children}</>;
  return (
    <>
      <span className="srOnly">{children}</span>
      <span aria-hidden="true">
        {children.split(" ").map((word, i) => (
          <span className="word" key={i}>
            {[...word].map((c, j) => (
              <span className="c" key={j}>
                {c}
              </span>
            ))}
          </span>
        ))}
      </span>
    </>
  );
}
/** The same line in both cuts of the film. CSS shows the one that is playing. */
function Say({ day, night, split }: { day: string; night: string; split?: boolean }) {
  return (
    <>
      <span className="asDay">{split ? <Split>{day}</Split> : day}</span>
      <span className="asNight">{split ? <Split>{night}</Split> : night}</span>
    </>
  );
}
/** A piece of copy on screen from `at[0]` to `at[1]` of its act. */
function Beat({ at, fx = "rise", className = "", children }: { at: [number, number]; fx?: Fx; className?: string; children: ReactNode }) {
  return (
    <div className={`beat ${className}`} data-in={at[0]} data-out={at[1]} data-fx={fx}>
      {children}
    </div>
  );
}
function Act({ index, children }: { index: number; children: ReactNode }) {
  const { id, name, length } = acts[index];
  return (
    <section id={`film-${id}`} className={`act ${id}`} aria-label={name} style={{ "--length": length } as React.CSSProperties}>
      <div className="pin">{children}</div>
    </section>
  );
}

// Flat transforms only: the browser redraws the letters at every size, where a 3D layer would stretch a small picture of them.
const motions: Record<Fx, [object, object]> = {
  rise: [{ y: ["115%", "0%"], rotate: [14, 0] }, { y: "-115%", rotate: -8 }],
  depth: [{ scale: [0.2, 1], opacity: [0, 1] }, { scale: 3.4, opacity: 0 }],
  flip: [{ scaleY: [0, 1], y: ["60%", "0%"], opacity: [0, 1] }, { scaleY: 0, y: "-60%", opacity: 0 }],
  slide: [{ x: ["60vw", "0vw"] }, { x: "-90vw" }],
  stretch: [{ scaleX: [0, 1], opacity: [0, 1] }, { scaleX: 0, opacity: 0 }],
};
/** The nearest whole pixel of the real screen, so moving labels stay sharp. */
const whole = (px: number) => Math.round(px * devicePixelRatio) / devicePixelRatio;
/** One timeline per act, 1000 units long, scrubbed in both directions by the scroll. */
function direct(act: HTMLElement): Timeline {
  const tl = createTimeline({ autoplay: false, defaults: { ease: "outQuart" } });
  act.querySelectorAll<HTMLElement>(".beat").forEach((beat) => {
    const start = Number(beat.dataset.in) * 1000,
      end = Number(beat.dataset.out) * 1000;
    const [enter, leave] = motions[beat.dataset.fx as Fx],
      // Short beats move faster, so there is still time to read them.
      k = Math.min(1, (end - start) / 130);
    const all = [...beat.querySelectorAll(".c")],
      casts = [all.filter((n) => !n.closest(".asNight")), all.filter((n) => n.closest(".asNight"))].filter((n) => n.length),
      lines = beat.querySelectorAll(".l");
    if (start >= 0) {
      tl.add(beat, { opacity: [0, 1], duration: 12, ease: "linear" }, start);
      for (const chars of casts) tl.add(chars, { ...enter, duration: 52 * k, delay: stagger((34 * k) / chars.length) }, start);
      if (lines.length) tl.add(lines, { y: [46, 0], opacity: [0, 1], duration: 46 * k, delay: stagger(9 * k) }, start + 24 * k);
    }
    if (end <= 1000) {
      for (const chars of casts) tl.add(chars, { ...leave, duration: 44 * k, delay: stagger((20 * k) / chars.length), ease: "inQuart" }, end - 66 * k);
      if (lines.length) tl.add(lines, { y: -40, opacity: 0, duration: 34 * k, delay: stagger(5 * k), ease: "inQuad" }, end - 60 * k);
      tl.add(beat, { opacity: 0, duration: 8, ease: "linear" }, end - 8);
    }
  });
  const hello = act.querySelectorAll(".scribble path");
  if (hello.length) tl.add(svg.createDrawable(hello), { draw: ["0 0", "0 1"], duration: 170, ease: "inOutSine" }, 40);
  tl.set({}, {}, 1000);
  tl.init();
  return tl;
}

const journey = [
  ["2021", "Class X, CBSE", "Holy Trinity School, Palakkad", "91.6%"],
  ["2023", "Class XII, CBSE", "Carmel CMI Public School, Vazhakulam", "85.4%"],
  ["2023 – 2027", "B.Tech, Computer Science and Engineering", "Viswajyothi College of Engineering and Technology", "CGPA 7.80, with a minor in Electronics and Communication"],
  ["Jun – Jul 2025", "Full Stack Development Intern", "ICT Academy of Kerala", "React, Node.js, Express and MongoDB, in Agile sprints with code reviews"],
  ["2026", "Tech Fest Treasure Hunt", "I co-led the event design", "This film hides five sparks too. Click them when you see them."],
];
const roles = [
  ["Job seeker", "They optimize a résumé, write a cover letter and match with jobs."],
  ["Employer", "They search candidates, read candidate insights and schedule interviews."],
  ["Admin", "Administrator access, kept apart from both hiring workflows."],
];
const skills = [
  ["Languages", "Java, Python, JavaScript, TypeScript, Dart, C and PHP."],
  ["Frontend", "React, Next.js, Flutter, Three.js, Tailwind CSS, Framer Motion, HTML5 and CSS3."],
  ["Backend", "Node.js, Express, Spring Boot, FastAPI, Go, Gin, Fastify, REST APIs and WebSockets."],
  ["Data and tools", "PostgreSQL, MongoDB, SQLite, Supabase, Firebase, Redis, ChromaDB, Docker, Git and GitHub."],
  ["AI and IoT", "LLM integration, RAG, semantic search, OCR, prompt engineering, model fallback. ESP32, sensors and Bluetooth Low Energy."],
];
const sparks = 5;
const credits: [string, string[]][] = [
  ["Written, designed and built by", ["Allen Francis"]],
  ["Starring", projects.slice(0, 3).map((p) => p.name)],
  ["Also showing", projects.slice(3).map((p) => p.name)],
  ["With", ["The SMRIDGE team of four"]],
  ["President, KCYM", ["St. George Forane Church, Vazhakulam"]],
  ["Event design co-lead", ["Treasure Hunt, Tech Fest 2026"]],
  ["Also competed in", ["TCS HackQuest Season 11"]],
  ["Between takes", ["Football"]],
  ["Filmed on location in", ["Palakkad", "Vazhakulam", "Muvattupuzha"]],
  ["Picture", ["React", "Three.js", "anime.js", "Lenis"]],
  ["Locations and props", ["Poly Haven"]],
  ["Casting", ["MakeHuman"]],
  ["Recorded sound", ["BigSoundBank"]],
  ["Oranges", ["Handled with care"]],
];
/** Line icons for the film controls, drawn to match the shared Icon set. */
const glyphs = {
  play: "m8 5 12 7-12 7V5Z",
  pause: "M9 5v14m6-14v14",
  sound: "M3 9h4l5-4v14l-5-4H3Zm13 0q3 3 0 6m3-9q6 6 0 12",
  mute: "M3 9h4l5-4v14l-5-4H3Zm13 1 5 5m0-5-5 5",
  still: "M4 8h3l2-3h6l2 3h3v11H4Zm8 2a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7",
  motion: "M2 12h4l3-6 5 12 3-6h5",
  torch: "m3 8 6 1.5v5L3 16zm6 1.5h11v5H9m4-2.5h2M1 9v6",
};
function Control({ glyph, label, pressed, onClick }: { glyph: keyof typeof glyphs; label: string; pressed?: boolean; onClick: () => void }) {
  return (
    <button className="control" aria-label={label} title={label} aria-pressed={pressed} onClick={onClick}>
      <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={glyphs[glyph]} />
      </svg>
    </button>
  );
}
const relay = [
  ["Sensor", "On SMRIDGE the first runner is an ESP32 in a fridge."],
  ["Backend", "I take the handoff here most often. Auth, permissions, real-time updates."],
  ["Model", "If one drops the request, the next is already moving."],
  ["Screen", "The last leg is the only one people see."],
];

type Props = {
  /** The scene to open on. */
  start?: number;
  enter: Enter;
  reduced: boolean;
  toggle: () => void;
  reward: () => void;
  /** The thriller cut. */
  noir: boolean;
  setNoir: (on: boolean) => void;
};
export default function Film({ start = 0, enter, reduced, toggle, reward, noir, setNoir }: Props) {
  const root = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    leaving = useRef(0),
    jump = useRef<(act: number) => void>(() => {}),
    play = useRef<(on: boolean) => void>(() => {}),
    shoot = useRef<() => void>(() => {}),
    catchSpark = useRef<(i: number) => void>(() => {}),
    skip = useRef<() => void>(() => {}),
    opening = useRef(start),
    cutTo = useRef(noir);
  const [begun, begin] = useState(false),
    [current, setCurrent] = useState(0),
    [failed, fail] = useState(false),
    [waited, setWaited] = useState(false),
    [playing, setPlaying] = useState(false),
    [found, setFound] = useState<number[]>([]);
  const score = useRef<Score | null>(null),
    audible = useSyncExternalStore(onSound, soundOn),
    silent = !useSyncExternalStore(onSound, heard) && audible;
  const allowed = use3D(reduced),
    live = allowed && !failed;
  const ready = reduced || begun || (waited && !live);

  // Fetch the 3D while use3D is still deciding.
  useEffect(() => void (reduced || import("./stage").catch(() => {})), []);
  // use3D needs a moment to answer; only then is "no 3D" final.
  useEffect(() => {
    const id = setTimeout(() => setWaited(true), 2100);
    return () => clearTimeout(id);
  }, []);
  useEffect(() => {
    cutTo.current = noir;
    score.current?.mood(noir);
  }, [noir]);
  useEffect(() => {
    document.documentElement.classList.add("filming");
    const restore = history.scrollRestoration;
    history.scrollRestoration = "manual";
    scrollTo(0, 0);
    return () => {
      document.documentElement.classList.remove("filming");
      history.scrollRestoration = restore;
    };
  }, []);
  // The welding torch is heard until the lights come on; the film's own sound takes over from there.
  useEffect(() => {
    if (!ready) {
      if (live) fetchSound("weld", "strike", "gong", "whoosh");
      return ambience({ weld: live ? 0.5 : 0 });
    }
    const playing = (score.current = new Score(opening.current, cutTo.current));
    return () => {
      playing.stop();
      score.current = null;
    };
  }, [ready, live]);
  useEffect(() => void (reduced && score.current?.move(current)), [current, reduced]);

  useEffect(() => {
    const film = root.current!,
      sections = [...film.querySelectorAll<HTMLElement>(".act")];
    if (reduced) {
      jump.current = (i) => sections[i].scrollIntoView();
      if (opening.current) jump.current(opening.current);
      const watch = new IntersectionObserver(
        (entries) => entries.forEach((e) => e.isIntersecting && setCurrent(sections.indexOf(e.target as HTMLElement))),
        { rootMargin: "-50% 0px" },
      );
      sections.forEach((s) => watch.observe(s));
      return () => watch.disconnect();
    }
    let dead = false,
      frame = 0,
      last = 0,
      stage: Stage | null = null,
      tops: number[] = [],
      spans: number[] = [],
      vh = 1,
      vw = 1,
      shown = -1,
      intro = 0,
      moved = 0,
      held = false,
      speed = 0;
    const lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9 });
    const reels = sections.map(direct),
      cues = sections.map(() => -1),
      beats = sections.map((s) => [...s.querySelectorAll<HTMLElement>(".beat")]),
      legs = film.querySelectorAll<HTMLElement>(".leg h2");
    let width = "";
    const stops = [...film.querySelectorAll<HTMLElement>(".stop")];
    const tags = [...film.querySelectorAll<HTMLElement>("[data-pin]")];
    const baton = film.querySelector<HTMLElement>(".baton")!,
      bars = [...film.querySelectorAll<HTMLElement>(".bar")],
      roll = film.querySelector<HTMLElement>(".roll")!,
      catches = [...film.querySelectorAll<HTMLElement>(".catch")];
    let band = -1,
      auto = false;
    let stopAt: typeof import("./sets").stopAt | null = null;
    function measure() {
      vh = innerHeight;
      vw = innerWidth;
      tops = sections.map((s) => s.offsetTop);
      spans = sections.map((s) => s.offsetHeight - film.querySelector<HTMLElement>(".pin")!.offsetHeight);
      stage?.size();
    }
    function tick(now: number) {
      frame = requestAnimationFrame(tick);
      const delta = last ? now - last : 16;
      last = now;
      lenis.raf(now);
      const y = lenis.scroll;
      let act = tops.filter((top) => y >= top - 1).length - 1;
      act = Math.max(0, act);
      const p = Math.min(1, Math.max(0, (y - tops[act]) / spans[act]));
      const past = y - tops[act] - spans[act],
        room = (tops[act + 1] ?? Infinity) - tops[act] - spans[act];
      const cut = act < acts.length - 1 ? Math.min(1, Math.max(0, past / room)) : 0;
      speed += (Math.min(1, Math.abs(lenis.velocity) / 90) - speed) * 0.12;
      // Nothing scrolls until the opening is over.
      if (held === !!film.dataset.ready) {
        held = !held;
        lenis[held ? "stop" : "start"]();
        if (!held && opening.current) {
          const i = opening.current;
          opening.current = 0;
          lenis.scrollTo(tops[i] + spans[i] * landing(i), { immediate: true, force: true });
        }
      }
      if (film.dataset.ready) intro = Math.min(1, intro + delta / 1900);
      reels.forEach((reel, i) => {
        const at = i < act ? 1000 : i > act ? 0 : p * 1000;
        if (at === cues[i]) return;
        reel.seek((cues[i] = at));
        // Copy that has not arrived yet must not catch clicks.
        beats[i].forEach((b) => b.classList.toggle("live", p >= Number(b.dataset.in) + 0.03 && p <= Number(b.dataset.out)));
      });
      const front = cut > 0.5 ? act + 1 : act;
      if (front !== shown) {
        shown = front;
        setCurrent(front);
        sections.forEach((s, i) => s.classList.toggle("on", i === front));
        score.current?.move(front);
      }
      const swell = cut > 0 ? 1 - Math.abs(2 * cut - 1) : 0;
      score.current?.follow(act, p, cut, speed);
      // Widescreen bars close in for every cut, and stay while the film plays itself.
      const close = Math.round(Math.max(swell, auto ? 0.8 : 0) * 100) / 100;
      band += ((band < 0 ? 0 : close) - Math.max(band, 0)) * 0.14 + (band < 0 ? 1 : 0);
      bars.forEach((bar) => (bar.style.transform = `scaleY(${band.toFixed(3)})`));
      if (act === 9) roll.style.transform = `translateY(${whole(vh - (Math.max(0, p - 0.06) / 0.66) * (vh + roll.offsetHeight))}px)`;
      // Width changes re-flow text, so only the visible relay words get them, in steps.
      const wide = (Math.round(speed * 12) / 12).toFixed(2);
      if (front === 8 && wide !== width) {
        width = wide;
        legs.forEach((el) => el.style.setProperty("--v", wide));
      }
      baton.style.transform = `translateX(${(((act + Math.min(1, p * 0.85 + cut * 0.15)) / acts.length) * 100).toFixed(2)}%)`;
      if (stopAt && (act === 2 || (act === 1 && cut > 0))) {
        const s = act === 2 ? p + cut : cut - 1;
        stops.forEach((el, i) => {
          const x = stopAt!(i - 1, s, vw / vh < 0.95),
            far = Math.min(1, Math.abs(x) / 0.62);
          el.style.transform = `translate(${whole(x * vw)}px)`;
          el.style.setProperty("--far", far.toFixed(3));
          el.style.setProperty("--side", (x * 2).toFixed(3));
        });
      }
      if (stage) {
        stage.dark = cutTo.current;
        // With no cursor to follow, the torch searches by itself.
        if (cutTo.current && now - moved > 3500)
          stage.pointer = { x: Math.sin(now / 2300) * 0.5 + 0.12, y: Math.sin(now / 1700 + 1) * 0.3 };
        leaving.current = leaving.current && Math.min(1, leaving.current + delta / 1150);
        stage.render({ act, p, cut, speed, intro, enter: leaving.current ** 3 }, now, delta);
        catches.forEach((el, i) => {
          const at = stage!.glimpse(i, act, p);
          if (el.hidden === !!at) el.hidden = !at;
          if (at) el.style.transform = `translate(${whole(at[0])}px,${whole(at[1])}px)`;
        });
        for (const tag of tags) {
          const home = Number(tag.dataset.home);
          if (home !== act) continue;
          const at = stage.locate(home, tag.dataset.pin!);
          if (at) tag.style.transform = `translate(${whole(at[0])}px,${whole(at[1])}px)`;
        }
      }
    }
    jump.current = (i) => lenis.scrollTo(tops[i] + (i ? spans[i] * landing(i) : 0), { duration: 2.4 });
    play.current = (on) => {
      if (auto === on) return;
      auto = on;
      setPlaying(on);
      if (!on) return lenis.scrollTo(lenis.scroll, { immediate: true });
      // Starting from the last screen rewinds first. About six seconds per act.
      if (lenis.scroll > lenis.limit - 40) lenis.scrollTo(0, { immediate: true });
      lenis.scrollTo(lenis.limit, {
        duration: Math.max(4, ((lenis.limit - lenis.scroll) / lenis.limit) * 104),
        easing: (t) => t,
        onComplete: () => auto && play.current(false),
      });
    };
    const interrupt = (e: Event) => {
      if (auto && !(e.target as Element).closest?.(".filmBar")) play.current(false);
    };
    shoot.current = () =>
      stage?.still((frame) => {
        const w = 1920,
          h = 804,
          card = document.createElement("canvas"),
          ctx = card.getContext("2d")!;
        card.width = w;
        card.height = h + 2 * 138;
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, w, card.height);
        const k = Math.max(w / frame.width, h / frame.height);
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 138, w, h);
        ctx.clip();
        ctx.drawImage(frame, (w - frame.width * k) / 2, 138 + (h - frame.height * k) / 2, frame.width * k, frame.height * k);
        ctx.restore();
        ctx.fillStyle = "#fff";
        ctx.fontStretch = "condensed";
        ctx.font = '900 46px "Mona Sans", sans-serif';
        ctx.fillText(cutTo.current ? "STILL LOGGED IN" : "INSIDE MY WORLD", 60, h + 138 + 84);
        ctx.fontStretch = "normal";
        ctx.font = '500 26px "Mona Sans", sans-serif';
        ctx.textAlign = "right";
        ctx.fillText(`${acts[Math.max(0, shown)].name}. A film by Allen Francis`, w - 60, h + 138 + 80);
        card.toBlob((blob) => {
          if (!blob) return;
          const link = document.createElement("a");
          link.href = URL.createObjectURL(blob);
          link.download = `allenos-${acts[Math.max(0, shown)].id}.png`;
          link.click();
          setTimeout(() => URL.revokeObjectURL(link.href), 4000);
        });
      });
    catchSpark.current = (i) => {
      stage?.take(i);
      catches[i].hidden = true;
    };
    const press = (e: PointerEvent) => {
      interrupt(e);
      if (!stage || (e.target as Element).closest("a, button")) return;
      point(e);
      stage.tap = performance.now() / 1000;
      if (shown === 7) score.current?.pluck(Math.floor((e.clientX / vw) * 9));
    };
    const point = (e: PointerEvent) => {
      moved = performance.now();
      if (stage) stage.pointer = { x: (e.clientX / vw) * 2 - 1, y: 1 - (e.clientY / vh) * 2 };
    };
    // Tabbing to a link that is not on screen yet takes the film there.
    const focus = (e: FocusEvent) => {
      const beat = (e.target as Element).closest<HTMLElement>(".beat"),
        home = sections.findIndex((s) => s.contains(e.target as Node));
      if (!beat || home < 0 || !(e.target as Element).matches(":focus-visible")) return;
      const at = Math.max(0, Number(beat.dataset.in)) + 0.09;
      film.querySelectorAll(".pin").forEach((n) => (n.scrollTop = n.scrollLeft = 0));
      lenis.scrollTo(tops[home] + spans[home] * Math.min(at, 0.99), { immediate: true });
    };
    measure();
    frame = requestAnimationFrame(tick);
    window.addEventListener("resize", measure);
    window.addEventListener("pointermove", point);
    window.addEventListener("pointerdown", press);
    window.addEventListener("wheel", interrupt, { passive: true });
    window.addEventListener("touchmove", interrupt, { passive: true });
    window.addEventListener("keydown", interrupt);
    film.addEventListener("focusin", focus);
    void import("./sets").then((m) => (stopAt = m.stopAt)).catch(() => {});
    if (live)
      (async () => {
        try {
          const { Stage } = await import("./stage");
          if (dead) return;
          const next = new Stage(canvas.current!);
          canvas.current!.addEventListener("webglcontextlost", () => !dead && fail(true), { once: true });
          next.cue = (moment) => {
            if (dead) return;
            if (moment === "storm") return score.current?.storm();
            if (moment === "strike") {
              ambience({}, 0.05);
              sound("strike", { gain: 0.9, vary: 0 });
              sound("gong", { gain: 0.5, rate: 0.7, vary: 0 });
            } else sound("whoosh", { gain: 0.9, rate: 0.8 });
            film.dataset.scene = moment;
            if (moment === "begin") begin(true);
          };
          await next.begin();
          if (dead) return next.dispose();
          stage = next;
          film.dataset.scene = "weld";
          skip.current = () => next.skip();
          // Coming from AllenOS, the visitor already chose a scene: go there as soon as it is built.
          if (opening.current) next.skip();
          await next.rest(() => !dead, opening.current);
        } catch (error) {
          console.error(error);
          if (!dead) fail(true);
        }
      })();
    return () => {
      dead = true;
      cancelAnimationFrame(frame);
      lenis.destroy();
      reels.forEach((r) => r.revert());
      stage?.dispose();
      window.removeEventListener("resize", measure);
      window.removeEventListener("pointermove", point);
      window.removeEventListener("pointerdown", press);
      window.removeEventListener("wheel", interrupt);
      window.removeEventListener("touchmove", interrupt);
      window.removeEventListener("keydown", interrupt);
      film.removeEventListener("focusin", focus);
    };
  }, [live, reduced]);

  // Anyone in a hurry can cut straight to the film.
  useEffect(() => {
    if (ready) return;
    const hurry = () => skip.current();
    window.addEventListener("wheel", hurry, { passive: true });
    window.addEventListener("touchmove", hurry, { passive: true });
    window.addEventListener("keydown", hurry);
    return () => {
      window.removeEventListener("wheel", hurry);
      window.removeEventListener("touchmove", hurry);
      window.removeEventListener("keydown", hurry);
    };
  }, [ready]);

  function leave(app?: AppId, project?: number, tab?: number) {
    if (reduced || !live || app) return enter(app, project, tab);
    leaving.current = 0.001;
    root.current!.classList.add("leaving");
    setTimeout(() => enter(), 1150);
  }
  function collect(i: number) {
    if (found.includes(i)) return;
    catchSpark.current(i);
    score.current?.pluck(found.length * 2);
    sound("ding", { gain: 0.7, rate: 1 + found.length * 0.12, vary: 0 });
    setFound([...found, i]);
    if (found.length + 1 === sparks) reward();
  }
  const project = (i: number, text: string, tab: number) => (
    <p className="l links">
      <button className="go" onClick={() => leave("work", i, tab)}>
        {text} <Icon name="right" />
      </button>
      <a href={projects[i].demo} target="_blank" rel="noreferrer">
        Live site <Icon name="external" size={15} />
      </a>
    </p>
  );
  return (
    <Calm.Provider value={reduced}>
      <div
        ref={root}
        className={`film ${noir ? "noir" : ""} ${reduced ? "calm" : ""} ${live ? "" : "flat"} ${playing ? "playing" : ""}`}
        data-ready={ready || undefined}
      >
        {live && <canvas ref={canvas} aria-hidden="true" />}
        <header className="filmBar">
          <button onClick={() => jump.current(0)} aria-label="AllenOS, back to the start">
            <Mark />
            <b>AllenOS</b>
          </button>
          <nav aria-label="Film controls">
            {!reduced && (
              <>
                {live && (
                  <span className="count" title="Hidden sparks found">
                    <i />
                    {found.length}/{sparks}
                    <span className="srOnly">hidden sparks found</span>
                  </span>
                )}
                <Control glyph={playing ? "pause" : "play"} label={playing ? "Pause the film" : "Play the film"} onClick={() => play.current(!playing)} />
                <Control glyph={audible && !silent ? "sound" : "mute"} label="Sound" pressed={audible} onClick={() => setSound(!audible)} />
                {live && <Control glyph="still" label="Save this frame as a movie still" onClick={() => (sound("shutter"), shoot.current())} />}
              </>
            )}
            <Control glyph="motion" label="Motion" pressed={!reduced} onClick={toggle} />
            <button className="cutSwitch" aria-pressed={noir} title="The same story, by torchlight" onClick={() => setNoir(!noir)}>
              <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={glyphs.torch} />
              </svg>
              <span>Thriller cut</span>
            </button>
            <button className="toResume" onClick={() => leave("resume")}>
              Résumé
            </button>
            <button className="skip" aria-label="Skip to desktop" onClick={() => enter()}>
              Skip<span>&nbsp;to desktop</span>
            </button>
          </nav>
        </header>

        <main>
          <Act index={0}>
            <h1 className="srOnly">Allen Francis, computer science student in Kerala</h1>
            {(reduced || !live) && (
              <p className="flatName" aria-hidden="true">
                Allen Francis
              </p>
            )}
            <Beat at={[-1, 0.15]} className="low">
              <p className="l lead">
                <Say
                  day="One spark goes in. Scroll to lift the lid and follow it."
                  night="A dark room. A closed laptop. One spark got in. Scroll to follow it."
                />
              </p>
            </Beat>
            <Beat at={[0.3, 0.6]} className="low wide">
              <p className="l lead">
                <Say
                  day="I’m a computer science student in Kerala, with a minor in electronics. I build full-stack, AI and IoT products."
                  night="Name: Allen Francis. Last seen in Kerala, studying computer science, with a minor in electronics. Builds full-stack, AI and IoT products."
                />
              </p>
            </Beat>
            <Beat at={[0.74, 1]} fx="depth" className="middle">
              <h2>
                <Say split day="Inside my world" night="Someone is still logged in" />
              </h2>
            </Beat>
          </Act>

          <Act index={1}>
            <Beat at={[0.02, 0.44]} className="left">
              <svg className="scribble" viewBox="10 5 345 165" role="img" aria-label="hello">
                <path d="M22 110C68 85 107 19 84 19C65 19 51 88 42 139C59 100 82 75 91 86C99 97 74 142 94 141C111 140 159 104 154 87C150 75 123 86 118 112C112 150 148 152 177 113C216 61 220 18 207 18C187 18 155 142 186 142C215 142 281 19 260 19C238 19 208 141 238 141C253 141 265 123 274 105" />
                <path d="M313 90C302 71 270 97 272 124C274 154 304 140 314 110C323 82 308 82 306 95C303 116 331 111 346 93" />
              </svg>
              <h2>
                <Say split day="I’m Allen." night="He was expecting you." />
              </h2>
              <p className="l">
                <Say
                  day="I like the parts of an application that connect the screen to the data behind it."
                  night="He likes the parts nobody sees: everything between the screen and the data behind it."
                />
              </p>
            </Beat>
            <Beat at={[0.47, 0.84]} fx="flip" className="left">
              <h2>
                <Say split day="So let’s go behind the screen." night="Don’t trust the face. Look behind it." />
              </h2>
              <p className="l links">
                <button className="go" onClick={() => leave("about")}>
                  More about me <Icon name="right" />
                </button>
              </p>
            </Beat>
          </Act>

          <Act index={2}>
            <div className="stop title">
              <h2>
                <span className="asDay">
                  From Palakkad
                  <br />
                  to full stack.
                </span>
                <span className="asNight">
                  Retrace
                  <br />
                  his steps.
                </span>
              </h2>
            </div>
            {journey.map(([year, title, place, note]) => (
              <article className="stop" key={year}>
                <div className="year">{year}</div>
                <h3>{title}</h3>
                <p>
                  {place}
                  <br />
                  {note}
                </p>
              </article>
            ))}
          </Act>

          <Act index={3}>
            <Beat at={[0.02, 0.38]} fx="slide" className="left">
              <h2>
                <Say split day="SMRIDGE listens to a fridge." night="The fridge was listening." />
              </h2>
              <p className="l">
                <Say
                  day="An ESP32 reads temperature, humidity, gas and weight. I co-led a team of four and owned the backend and AI architecture."
                  night="Four sensors on an ESP32: temperature, humidity, gas and weight. He co-led the team of four, and the backend and the AI were his."
                />
              </p>
            </Beat>
            {["Temperature", "Humidity", "Gas", "Weight"].map((name, i) => (
              <Beat key={name} at={[0.14 + i * 0.03, 0.37]} className="tagged">
                <span className="tag flip" data-pin={`t${i}`} data-home={3}>
                  <span className="l">{name}</span>
                </span>
              </Beat>
            ))}
            <Beat at={[0.52, 1]} fx="rise" className="top">
              <h2>
                <Say split day="What if the model hits a limit?" night="Then the model went silent." />
              </h2>
            </Beat>
            {["Rate limited", "Rate limited", "Answers"].map((name, i) => (
              <Beat key={i} at={[[0.61, 0.68, 0.75][i], 1]} className="tagged">
                <span className={`tag under ${i === 2 ? "won" : ""}`} data-pin={`m${i}`} data-home={3}>
                  <span className="l">
                    Llama model {i + 1}
                    <b>{name}</b>
                  </span>
                </span>
              </Beat>
            ))}
            <Beat at={[0.77, 1]} className="low wide">
              <p className="l">
                <Say
                  day="I built a three-model chain, so each request has another way through."
                  night="He had planned for it. Three models in a chain. When one stops answering, the next one picks up."
                />
              </p>
              {project(0, "Try the fallback chain", 1)}
            </Beat>
          </Act>

          <Act index={4}>
            <Beat at={[0.0, 0.14]} fx="depth" className="middle">
              <h2>
                <Say split day="Same platform. Whose view?" night="Three doors. Not your key." />
              </h2>
            </Beat>
            {roles.map(([name, text], i) => (
              <Beat key={name} at={[0.15 + i * 0.31, [0.3, 0.63, 1][i]]} className={i % 2 ? "low right" : "low"}>
                <h3 className="srOnly">{name}</h3>
                <p className="l lead">{text}</p>
                {i === 2 && (
                  <>
                    <p className="l">
                <Say
                  day="I led the Joblerix build and owned its backend. Permissions are checked by role there, not hidden in the interface."
                  night="He led the Joblerix build and owned its backend. Hiding a button was never enough for him. Every role is checked on the other side of the door."
                />
              </p>
                    {project(1, "Switch user roles", 1)}
                  </>
                )}
              </Beat>
            ))}
          </Act>

          <Act index={5}>
            <Beat at={[0.02, 0.27]} fx="stretch" className="middle bolt">
              <h2>
                <Say split day="Where did the power go?" night="Something is drawing power." />
              </h2>
            </Beat>
            <Beat at={[0.34, 0.6]} className="left">
              <h2>
                <Say split day="One total tells you nothing." night="One number hides everything." />
              </h2>
              <p className="l">
                <Say
                  day="12 kWh, all appliances combined. Sample data."
                  night="12 kWh. Nobody could say where it went. Sample data."
                />
              </p>
            </Beat>
            <Beat at={[0.64, 1]} fx="flip" className="left">
              <h2>
                <Say split day="So I split it." night="So he made it talk." />
              </h2>
              <p className="l">
                <Say
                  day="VoltIQ breaks usage down by appliance. I built all of it alone: a Spring Boot backend, a React dashboard and automated reports."
                  night="VoltIQ names every appliance. He worked alone: a Spring Boot backend, a React dashboard and automated reports."
                />
              </p>
              {project(2, "Inspect electricity use", 1)}
            </Beat>
            {[["Cooling", 6], ["Refrigerator", 4], ["Lighting", 2]].map(([name, n], i) => (
              <Beat key={name} at={[0.74 + i * 0.02, 1]} className="tagged">
                <span className="tag above" data-pin={`v${i}`} data-home={5}>
                  <span className="l">
                    {name}
                    <b>{n} kWh</b>
                  </span>
                </span>
              </Beat>
            ))}
          </Act>

          <Act index={6}>
            <Beat at={[0.005, 0.092]} fx="depth" className="middle">
              <h2>
                <Say split day="Now showing" night="Eleven open cases" />
              </h2>
            </Beat>
            {projects.slice(3).map((p, i) => (
              <Beat key={p.id} at={showing(i)} fx={i % 2 ? "flip" : "rise"} className="left">
                <img className="flatPoster" src={`${import.meta.env.BASE_URL}posters/${i + 3}.webp`} alt="" loading="lazy" width="640" height="960" />
                <h3>
                  <Split>{p.name}</Split>
                </h3>
                <p className="l lead">{p.line}</p>
                <p className="l">
                  {p.type}. <b>{p.status}</b>
                </p>
                <p className="l links">
                  <button className="go" onClick={() => leave("work", i + 3)}>
                    Open the project <Icon name="right" />
                  </button>
                  <a href={p.code[0].href} target="_blank" rel="noreferrer">
                    Code <Icon name="external" size={15} />
                  </a>
                </p>
              </Beat>
            ))}
          </Act>

          <Act index={7}>
            <Beat at={[0.06, 0.25]} className="left">
              <h2>
                <Say split day="What I type with." night="His prints are on every key." />
              </h2>
            </Beat>
            {skills.map(([name, list], i) => (
              <Beat key={name} at={[0.26 + i * 0.13, i === 4 ? 1 : 0.395 + i * 0.13]} fx={i % 2 ? "flip" : "rise"} className="left">
                <h3>
                  <Split>{name}</Split>
                </h3>
                <p className="l">{list}</p>
                {i === 4 && (
                  <p className="l links">
                    <button className="go" onClick={() => leave("skills")}>
                      Open the terminal <Icon name="right" />
                    </button>
                  </p>
                )}
              </Beat>
            ))}
          </Act>

          <Act index={8}>
            {relay.map(([name, text], i) => (
              <Beat key={name} at={[0.02 + i * 0.18, 0.19 + i * 0.18]} fx="slide" className="top leg">
                <h2>
                  <Split>{name}</Split>
                </h2>
                <p className="l">{text}</p>
              </Beat>
            ))}
            <Beat at={[0.8, 1]} className="left">
              <h2>
                <Say split day="Don’t drop the baton." night="Nobody dropped it." />
              </h2>
              <p className="l">
                <Say
                  day="I won silver in the 4 × 100 m relay at the CBSE Cluster State Athletics Meet. These days I’m president of our KCYM youth group. Teams, like software, work when every part hands over cleanly."
                  night="Silver, 4 × 100 m relay, CBSE Cluster State Athletics Meet. Now he is president of a KCYM youth group. He builds software the same way. Every part hands over cleanly."
                />
              </p>
            </Beat>
          </Act>

          <Act index={9}>
            <div className="creditReel">
              <div className="roll">
                <p className="credit title">Inside my world</p>
                {credits.map(([job, names]) => (
                  <div className="credit" key={job}>
                    <p>{job}</p>
                    {names.map((n) => (
                      <strong key={n}>{n}</strong>
                    ))}
                  </div>
                ))}
              </div>
            </div>
            <Beat at={[0.76, 2]} className="left">
              <h2>
                <Say split day="Your turn." night="You have the evidence. Hire him." />
              </h2>
              <p className="l">
                <Say
                  day="I graduate in 2027 and I’m looking for an entry-level software engineering role."
                  night="He graduates in 2027 and he is looking for an entry-level software engineering role. Move before someone else does."
                />
              </p>
              <p className="l links">
                <button className="go" onClick={() => leave()}>
                  Enter AllenOS <Icon name="right" />
                </button>
                <button className="under" onClick={() => leave("resume")}>
                  Match me to your job
                </button>
              </p>
              <p className="l links small">
                <a href={`mailto:${profile.email}`}>Email me</a>
                <a href={profile.resume} download>
                  Résumé PDF
                </a>
                {profile.links.map((link) => (
                  <a key={link.label} href={link.href} target="_blank" rel="noreferrer">
                    {link.label}
                  </a>
                ))}
              </p>
            </Beat>
          </Act>
        </main>

        {!reduced && (
          <>
            <i className="bar" />
            <i className="bar foot" />
            {Array.from({ length: sparks }, (_, i) => (
              <button key={i} className="catch" hidden aria-label="Catch the hidden spark" onClick={() => collect(i)} />
            ))}
            <p className="toast" role="status" key={found.length}>
              {found.length === sparks
                ? "All five sparks. The Podium wallpaper is waiting in AllenOS."
                : found.length
                  ? `Spark ${found.length} of ${sparks}`
                  : ""}
            </p>
          </>
        )}
        <nav className="relayLine" aria-label="Chapters">
          <i className="baton" />
          {acts.map(({ id, name }, i) => (
            <button key={id} aria-current={current === i || undefined} onClick={() => jump.current(i)}>
              <span>{name}</span>
            </button>
          ))}
        </nav>

        {!reduced && (
          <div className="curtain" inert={ready}>
            <p className="srOnly" role="status">
              {ready ? "" : "Loading the film"}
            </p>
            {!live && (
              <svg className="sketch" viewBox="-1 -1 63 38" aria-hidden="true">
                <path d={markPath} pathLength={1} />
              </svg>
            )}
            {live && <i className="ember" />}
            <div className="presents" aria-hidden="true">
              <span>Allen Francis presents</span>
              <b>{noir ? "Still logged in" : "Inside my world"}</b>
            </div>
            {silent && <p className="unmute">{matchMedia("(pointer: coarse)").matches ? "Tap" : "Click"} anywhere for sound</p>}
            {live && <button onClick={() => skip.current()}>Skip opening</button>}
          </div>
        )}
      </div>
    </Calm.Provider>
  );
}
