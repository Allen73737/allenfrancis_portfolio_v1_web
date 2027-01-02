import { useEffect, useRef, useState } from "react";
import type { Launch } from "./Apps";
import { acts } from "./film/Film";
import { projects } from "./content";
import { useSystem } from "./System";
import { Icon, use3D } from "./ui";

const base = import.meta.env.BASE_URL;

/** A frame from every act of the film. Each one plays it from that scene. */
export function Strip() {
  const s = useSystem();
  return (
    <nav className="strip" aria-label="Scenes of the film">
      {acts.map(({ id, name }, i) => (
        <button key={id} onClick={() => s.watch(i)} aria-label={`Play the film from ${name}`}>
          <span className="still">
            <img src={`${base}scenes/${i}.webp`} alt="" width="640" height="360" draggable="false" />
            <i>
              <Icon name="play" size={22} />
            </i>
          </span>
          {name}
        </button>
      ))}
    </nav>
  );
}

/** The robot in front of its name. A still picture at first; the live model takes over once it has loaded. */
function Robot({ awake, open }: { awake: boolean; open: () => void }) {
  const s = useSystem(),
    canvas = useRef<HTMLCanvasElement>(null),
    echo = useRef<HTMLCanvasElement>(null),
    on = useRef(awake);
  const able = use3D(s.reduced);
  const [alive, live] = useState(false);
  on.current = awake;
  useEffect(() => {
    if (!able) return;
    let dead = false,
      stop = () => {};
    // The desktop arrives first. The model can follow.
    const id = setTimeout(async () => {
      try {
        const { live: start } = await import("./film/pal");
        if (dead) return;
        const end = await start(canvas.current!, echo.current!, () => on.current);
        if (dead) return end();
        stop = end;
        live(true);
      } catch (error) {
        console.error(error);
      }
    }, 900);
    return () => {
      dead = true;
      clearTimeout(id);
      stop();
      live(false);
    };
  }, [able]);
  return (
    <button className={`robot ${alive ? "alive" : ""}`} aria-label="Open About Me" title="About Allen" onClick={open}>
      <span className="floor" aria-hidden="true">
        <img src={`${base}robot.webp`} alt="" draggable="false" />
        {able && <canvas ref={echo} />}
      </span>
      <img src={`${base}robot.webp`} alt="" width="1100" height="1100" draggable="false" />
      {able && <canvas ref={canvas} />}
    </button>
  );
}

/** The AllenOS desktop: a film poster you can use. */
export default function Poster({ launch, behind }: { launch: Launch; behind: boolean }) {
  const s = useSystem();
  return (
    <section className={`bill ${behind ? "behind" : ""}`} aria-label="Desktop" inert={behind}>
      <div className="billStage">
        <h1>
          <span>Allen</span> <span>Francis</span>
        </h1>
        {s.wall === 0 && <Robot awake={!behind} open={() => launch("about")} />}
        <div className="billText">
          <p>Computer science student in Kerala, with a minor in electronics. I build full-stack, AI and IoT products.</p>
          <button className="primary" onClick={() => s.watch()}>
            <Icon name="play" size={19} /> Watch the film
          </button>
          <button className="plain" onClick={() => launch("work", -1)}>
            See all {projects.length} projects
          </button>
        </div>
        <div className="billText">
          <p>Graduating in 2027, and looking for an entry-level software engineering role.</p>
          <button className="primary paper" onClick={() => launch("resume")}>
            Read my résumé <Icon name="right" size={19} />
          </button>
        </div>
      </div>
      <Strip />
    </section>
  );
}
