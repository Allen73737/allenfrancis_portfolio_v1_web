import { lazy, Suspense, useState, useCallback, useRef, useEffect, useSyncExternalStore, type CSSProperties } from "react";
import Film from "./film/Film";
import Explore from "./Explore";
import Opening, { Mark } from "./Opening";
import Poster from "./Poster";
import Wallpaper, { podium } from "./Wallpaper";
import WindowFrame from "./Frame";
import Story, { Arcade } from "./Tour";
import { System, ControlCenter, MobileHome, Widgets, LockScreen, Spotlight, Dock } from "./System";
import { apps, type AppId, type Launch } from "./Apps";
import { AppIcon, ControlIcon } from "./AppIcon";
import { projects } from "./content";
import { ambience, onSound, play, setSound, soundOn } from "./sound";
import { Icon, useMedia } from "./ui";

const appIds = Object.keys(apps) as AppId[];

const shortcuts: AppId[] = ["work", "resume", "about", "contact"];
const names = ["File", "View", "Go", "Help"];
function Clock() {
  const [now, set] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => set(new Date()), 10000);
    return () => clearInterval(id);
  }, []);
  return (
    <time>
      <span>
        {now.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
      </span>{" "}
      {now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
    </time>
  );
}
const projectURL = () =>
  projects.findIndex(
    (p) => {
      // The job portal had another name once; old links still find it.
      const asked = (new URLSearchParams(location.search).get("project") ?? location.hash.slice(1)).replace("job-portal", "joblerix");
      return p.id === asked;
    },
  );
/** The window a deep link asks for. Without one the desktop opens bare. */
const first = (): AppId[] => {
  const id = location.hash.slice(1) as AppId;
  return projectURL() >= 0 ? ["work"] : id !== "film" && appIds.includes(id) ? [id] : [];
};
/** The CV has a private address. Nothing on the site points to it. */
const uncut = () => location.hash === "#uncut";
const Vault = lazy(() => import("./Vault"));
/** Calls back after `value` changes, but not on the first showing. */
function useHeard<V>(value: V, tell: (was: V) => void) {
  const was = useRef(value);
  useEffect(() => {
    if (was.current === value) return;
    const before = was.current;
    was.current = value;
    tell(before);
  }, [value]);
}
export default function App() {
  const compact = useMedia("(max-width:760px), (max-aspect-ratio:4/5)");
  const [simulate, setSimulate] = useState(false),
    phone = compact || simulate;
  const [projectTab, setProjectTab] = useState(0);
  const [dark, theme] = useState(false),
    [intensity, intensify] = useState(70),
    [widgets, update] = useState<string[]>(() =>
      phone ? ["Kerala time", "Featured work", "Contact", "Education"] : [],
    ),
    [bonus, unlock] = useState(false);
  const audible = useSyncExternalStore(onSound, soundOn);
  const [layer, show] = useState(() => (uncut() ? "vault" : "")),
    overview = layer === "overview";
  const saved = useRef(new Map<AppId, {}>());
  const logo = useRef(0);
  const [boot, setBoot] = useState(() => !uncut());
  // Deep links such as #smridge open the desktop directly.
  // Otherwise the film plays first, from this scene.
  const [scene, setScene] = useState<number | null>(() => (first().length || uncut() ? null : 0));
  const [leaving, leave] = useState(false);
  const [noir, setNoir] = useState(() => {
    const asked = new URLSearchParams(location.search).get("cut");
    try {
      return asked ? asked === "thriller" : localStorage.getItem("cut") === "thriller";
    } catch {
      return asked === "thriller";
    }
  });
  const finish = useCallback(() => {
    setBoot(false);
    show("lock");
  }, []);
  const [stack, setStack] = useState<AppId[]>(first);
  const [minimized, min] = useState<AppId[]>([]);
  const [maximized, max] = useState<AppId[]>([]);
  const [menu, setMenu] = useState(""),
    [search, setSearch] = useState(false);
  const [project, setProject] = useState(projectURL);
  const [wall, setWall] = useState(0);
  const prefers = useMedia("(prefers-reduced-motion: reduce)");
  const [reduce, setReduce] = useState<boolean | null>(null);
  const reduced = reduce ?? prefers;
  const front = stack.filter((i) => !minimized.includes(i)).at(-1);
  const toggle = () => setReduce(!reduced);
  function dismiss() {
    setMenu("");
    setSearch(false);
    show("");
  }
  function open(name: string) {
    dismiss();
    show(name);
  }
  function home() {
    dismiss();
    min(stack);
  }
  const explore = () => open("explore");
  function phoneView() {
    home();
    setSimulate(true);
  }
  const tour = () => open("story"),
    game = () => open("game");
  const launch: Launch = (id, index, tab = 0) => {
    if (id === "film") return watch();
    dismiss();
    document
      .querySelector(`[data-frame="${id}"]`)
      ?.getAnimations()
      .filter((a) => a.id === "shrink")
      .forEach((a) => a.cancel());
    if (index !== undefined) {
      setProject(index);
      setProjectTab(tab);
    }
    setStack((prev) => [...prev.filter((item) => item !== id), id]);
    min((prev) => prev.filter((item) => item !== id));
  };
  function close(id: AppId) {
    setStack((prev) => prev.filter((i) => i !== id));
    max((prev) => prev.filter((i) => i !== id));
    min((prev) => prev.filter((i) => i !== id));
  }
  function minimize(id: AppId) {
    const done = () => min((prev) => (prev.includes(id) ? prev : [...prev, id]));
    const node = document.querySelector(`[data-frame="${id}"]`),
      icon = document.querySelector(`[data-dock="${id}"]`);
    if (!node || reduced) return done();
    const b = node.getBoundingClientRect(),
      a = icon?.getBoundingClientRect();
    const anim = node.animate(
      [
        { transform: "none" },
        {
          transform: `translate(${(a ? a.x + a.width / 2 : innerWidth / 2) - b.x - b.width / 2}px,${innerHeight - b.y - b.height / 2 - 45}px) scale(.06)`,
          opacity: 0,
        },
      ],
      { duration: 260, easing: "ease-in", id: "shrink" },
    );
    anim.onfinish = done;
  }

  const resize = (id: AppId) =>
    max((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  function replay() {
    dismiss();
    setBoot(true);
  }
  /** Straight from the desktop into the film, at any scene. The lights go down first. */
  function watch(act = 0) {
    dismiss();
    leave(true);
    setTimeout(
      () => {
        leave(false);
        setBoot(true);
        setScene(act);
      },
      reduced ? 0 : 520,
    );
  }
  // The desktop has its own quiet air, and every window, switch and menu answers with a sound.
  useEffect(() => {
    if (scene === null) ambience(dark ? { night: 0.35 } : { birds: 0.14 }, 1.4);
  }, [scene, dark]);
  const showing = stack.length - minimized.length;
  useHeard(showing, (was) => (showing > was ? play("air", { gain: 0.5, rate: 1.15 }) : play("swish", { gain: 0.7, rate: 0.75 })));
  useHeard(maximized.length, () => play("swish", { gain: 0.45, rate: 1.1 }));
  useHeard(dark, () => play("lamp", { gain: 1 }));
  useHeard(layer, () => layer && play(layer === "lock" ? "strike" : "air", { gain: 0.45, rate: 1.3 }));
  useHeard(search || menu, () => (search || menu) && play("swish", { gain: 0.35, rate: 1.4 }));
  useHeard(wall, () => play("page", { gain: 0.7 }));
  useHeard(bonus, () => play("ding", { gain: 0.6, vary: 0 }));
  useHeard(leaving, () => leaving && play("whoosh", { gain: 0.8, rate: 0.7 }));
  useEffect(() => {
    const press = (e: MouseEvent) => (e.target as Element).closest?.("a, button, summary, [role=button]") && play("click", { gain: 0.6, vary: 0.1 });
    document.addEventListener("click", press, true);
    return () => document.removeEventListener("click", press, true);
  }, []);
  useEffect(() => {
    if (boot) return;
    const url = new URL(location.href);
    url.searchParams.delete("project");
    url.hash = front === "work" ? (projects[project]?.id ?? "work") : front ?? "";
    history.replaceState(null, "", url);
  }, [front, project, boot]);
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (boot || ["story", "lock", "game", "explore", "vault"].includes(layer)) return;
      if (e.key === "F3") {
        e.preventDefault();
        open(overview ? "" : "overview");
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setMenu("");
        show("");
        setSearch(!search);
      }
      if (e.key === "Escape" && !search) {
        if (layer || menu) dismiss();
        else if (front) minimize(front);
      }
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [front, menu, search, boot, layer, reduced]);
  const menuOptions: Record<string, [string, () => void][]> = {
    AllenOS: [
      ["Watch the film", () => watch()],
      ["Inside my world", tour],
      ["Lock screen", () => open("lock")],
      ["Hidden arcade", game],
      ["Settings", () => launch("settings")],
      ["Replay intro", replay],
    ],
    File: [
      ["Open projects", () => launch("work", -1)],
      ["View résumé", () => launch("resume")],
      ["Contact Allen", () => launch("contact")],
      ...(front ? [[`Close ${apps[front]}`, () => close(front)] as [string, () => void]] : []),
    ],
    View: [
      ...(front
        ? ([
            [maximized.includes(front) ? "Restore size" : "Maximize", () => resize(front)],
            ["Minimize", () => minimize(front)],
          ] as [string, () => void][])
        : []),
      ["Mission Control · F3", () => open("overview")],
      ["Show desktop", home],
      ["Change wallpaper", () => launch("settings")],
      [reduced ? "Enable motion" : "Reduce motion", toggle],
    ],
    Go: appIds.map((id) => [apps[id], () => launch(id)]),
    Help: [
      ["Quick guide", () => launch("help")],
      ["Search desktop", () => setSearch(true)],
    ],
  };
  const menuItem = (label: string) => (
    <div key={label} className="menuSlot">
      <button
        aria-expanded={menu === label}
        onClick={() => {
          if (label === "AllenOS" && ++logo.current % 5 === 0) {
            game();
            return;
          }
          setMenu(menu === label ? "" : label);
        }}
      >
        {label === "AllenOS" ? (
          <>
            <Mark />
            <b>AllenOS</b>
          </>
        ) : (
          label
        )}
      </button>
      {menu === label && (
        <div className="drop">
          {menuOptions[label].map(([text, action]) => (
            <button
              key={text}
              onClick={() => {
                setMenu("");
                action();
              }}
            >
              {text}
            </button>
          ))}
        </div>
      )}
    </div>
  );
  if (scene !== null)
    return (
      <Film
        start={scene}
        reduced={reduced}
        toggle={toggle}
        noir={noir}
        setNoir={(on) => {
          setNoir(on);
          try {
            localStorage.setItem("cut", on ? "thriller" : "original");
          } catch {
            /* Private windows may refuse storage; the cut still changes. */
          }
        }}
        reward={() => {
          unlock(true);
          setWall(podium);
        }}
        enter={(app, index, tab) => {
          scrollTo(0, 0);
          setScene(null);
          setBoot(false);
          // The desktop keeps the mood of the cut you watched.
          theme(noir);
          if (app) launch(app, index, tab);
        }}
      />
    );
  return (
    <System.Provider
      value={{
        dark,
        theme: () => theme(!dark),
        phone,
        intensity,
        intensify,
        reduced,
        toggle,
        tour,
        home,
        lock: () => open("lock"),
        overview: () => open("overview"),
        search: () => {
          dismiss();
          setSearch(true);
        },
        wall,
        setWall,
        replay,
        widgets,
        toggleWidget: (name) =>
          update((prev) =>
            prev.includes(name) ? prev.filter((w) => w !== name) : [...prev, name],
          ),
        bonus,
        watch,
        unlock: () => {
          unlock(true);
          setWall(podium);
        },
        game,
        vault: () => open("vault"),
      }}
    >
      <main
        style={{ "--power": reduced ? 0 : intensity / 100 } as CSSProperties}
        onPointerMove={(e) => {
          if (!reduced && !phone) {
            e.currentTarget.style.setProperty(
              "--mx",
              `${(e.clientX / innerWidth - 0.5) * intensity * 0.25}px`,
            );
            e.currentTarget.style.setProperty(
              "--my",
              `${(e.clientY / innerHeight - 0.5) * intensity * 0.25}px`,
            );
          }
        }}
        className={`os ${simulate && !compact ? "simulator" : ""} ${phone ? "phone" : ""} ${dark ? "night" : ""} ${overview ? "overview" : ""} ${front ? "opened" : ""} ${reduced ? "still" : ""} ${leaving ? "lightsDown" : ""}`}
        onPointerDown={(e) => {
          if (!(e.target as Element).closest(".menuSlot")) setMenu("");
        }}
      >
        <Wallpaper wall={wall} dark={dark} still={reduced} />
        <div className="environment" inert={boot}>
          {simulate && !compact && (
            <button
              className="exitPhone"
              onClick={() => {
                setSimulate(false);
                home();
              }}
            >
              <Icon name="left" />
              Desktop
            </button>
          )}
          <header className="systemBar">
            <nav aria-label="System">
              {menuItem("AllenOS")}
              {!phone && names.map(menuItem)}
              <button className="playFilm" onClick={() => watch()}>
                <Icon name="play" size={16} />
                Watch the film
              </button>
              <button className="exploreOS" onClick={explore}>
                {phone ? "Explore" : "Explore AllenOS"}
              </button>
            </nav>
            <div className="status">
              <button
                aria-label="Search apps and projects"
                title="Search (⌘ K)"
                onClick={() => setSearch(true)}
              >
                <ControlIcon name="search" />
                <span>Spotlight</span>
              </button>
              <button
                title="Mission Control (F3)"
                aria-label="Mission Control"
                onClick={() => open(overview ? "" : "overview")}
              >
                <Icon name="core" />
                <span>Mission Control</span>
              </button>
              <button aria-label="Sound" title={audible ? "Sound on" : "Sound off"} aria-pressed={audible} onClick={() => setSound(!audible)}>
                <Icon name={audible ? "sound" : "mute"} />
                <span>Sound {audible ? "on" : "off"}</span>
              </button>
              <div className="menuSlot">
                <button
                  aria-label="Control Center"
                  title="Control Center"
                  aria-expanded={menu === "center"}
                  onClick={() => setMenu(menu === "center" ? "" : "center")}
                >
                  <ControlIcon name="controls" />
                  <span>Control Center</span>
                </button>
                {menu === "center" && <ControlCenter launch={launch} />}
              </div>
              <Clock />
            </div>
          </header>
          {phone ? (
            <MobileHome launch={launch} />
          ) : (
            <>
              <Poster launch={launch} behind={!!front || overview} />
              <Widgets launch={launch} />
            </>
          )}
          {overview && (
            <button className="mission" onClick={dismiss}>
              {stack.length ? "Mission Control" : "No open windows"} · Done
            </button>
          )}
          <div className="workspace">
            {stack.map((id, i) => (
              <WindowFrame
                key={id}
                id={id}
                save={saved.current.get(id) ?? saved.current.set(id, {}).get(id)!}
                overview={overview}
                total={stack.length}
                select={() => launch(id)}
                order={i}
                launch={launch}
                front={front === id}
                hidden={minimized.includes(id) || (phone && front !== id)}
                max={maximized.includes(id)}
                focus={() => {
                  if (front !== id) launch(id);
                }}
                close={() => close(id)}
                minimize={() => minimize(id)}
                resize={() => resize(id)}
                projectTab={projectTab}
                project={project}
                wall={wall}
                setWall={setWall}
                reduced={reduced}
                toggle={toggle}
                replay={replay}
              />
            ))}
          </div>
          <Dock launch={launch} stack={stack} />
        </div>
        {layer === "explore" && (
          <Explore
            launch={launch}
            close={dismiss}
            controls={() => {
              dismiss();
              setMenu("center");
            }}
            phoneView={phone ? undefined : phoneView}
          />
        )}
        {search && <Spotlight launch={launch} close={dismiss} />}
        {layer === "lock" && <LockScreen launch={launch} close={dismiss} />}
        {layer === "story" && <Story launch={launch} close={dismiss} />}
        {layer === "vault" && (
          <Suspense>
            <Vault close={dismiss} />
          </Suspense>
        )}
        {layer === "game" && <Arcade close={dismiss} />}
        {boot && <Opening finish={finish} skip={() => setBoot(false)} reduced={reduced} />}
      </main>
    </System.Provider>
  );
}
