import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import { apps, type AppId, type Launch } from "./Apps";
import Wallpaper, { wallImage, wallpapers } from "./Wallpaper";
import { AppIcon, ControlIcon } from "./AppIcon";
import { Strip } from "./Poster";
import { Icon } from "./ui";
import { cover, profile, projects } from "./content";
import { motion, useMotionValue, useSpring, useTransform, type MotionValue } from "motion/react";

export interface Controls {
  phone: boolean;
  reduced: boolean;
  toggle: () => void;
  dark: boolean;
  theme: () => void;
  intensity: number;
  intensify: (v: number) => void;
  tour: () => void;
  lock: () => void;
  replay: () => void;
  watch: (act?: number) => void;
  overview: () => void;
  home: () => void;
  search: () => void;
  wall: number;
  setWall: (i: number) => void;
  widgets: string[];
  toggleWidget: (id: string) => void;
  bonus: boolean;
  unlock: () => void;
  game: () => void;
  /** The uncut CV. Nothing in the menus leads here. */
  vault: () => void;
}
export const System = createContext<Controls>(null!);
export const useSystem = () => useContext(System);
const ids = () => Object.keys(apps) as AppId[];
export function useClock() {
  const [time, set] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => set(new Date()), 10000);
    return () => clearInterval(id);
  }, []);
  return time;
}
export function Modal({
  children,
  close,
  name,
  className,
}: {
  children: ReactNode;
  close: () => void;
  name: string;
  className: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={name}
      className={className}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      {children}
    </dialog>
  );
}
export function ControlCenter({ launch }: { launch: Launch }) {
  const s = useSystem();
  const [fullscreen, full] = useState(!!document.fullscreenElement);
  const [error, report] = useState("");
  useEffect(() => {
    const update = () => full(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  async function expand() {
    try {
      if (fullscreen) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      report("Fullscreen is blocked in this view. Try opening the site in a new tab.");
    }
  }
  return (
    <div className="controlPanel">
      <strong>Control Center</strong>
      <div className="controlGrid">
        <button aria-pressed={s.dark} onClick={s.theme}>
          {s.dark ? "Light" : "Dark"} mode
        </button>
        <button aria-pressed={s.reduced} onClick={s.toggle}>
          {s.reduced ? "Enable" : "Reduce"} motion
        </button>
        {document.fullscreenEnabled && (
          <button onClick={expand}>{fullscreen ? "Exit fullscreen" : "Fullscreen"}</button>
        )}
        <button onClick={s.lock}>Lock screen</button>
        <button onClick={s.replay}>Replay intro</button>
        <button onClick={s.tour}>Play my story</button>
      </div>
      {error && <p>{error}</p>}
      <label>
        Animation intensity{" "}
        <input
          type="range"
          min="15"
          max="100"
          value={s.intensity}
          disabled={s.reduced}
          onChange={(e) => s.intensify(+e.target.value)}
        />
      </label>
      <div className="miniWalls">
        {wallpapers.slice(0, s.bonus ? 6 : 5).map((w, i) => (
          <button
            aria-label={w}
            aria-pressed={s.wall === i}
            key={w}
            className="wall"
            style={{ backgroundImage: `url(${wallImage(i, s.dark)})` }}
            onClick={() => s.setWall(i)}
          />
        ))}
      </div>
      <button className="allSet" onClick={() => launch("settings")}>
        All settings <Icon name="right" />
      </button>
    </div>
  );
}
export function LockScreen({ launch, close }: { launch: Launch; close: () => void }) {
  const time = useClock(),
    s = useSystem(),
    touch = useRef(0);
  return (
    <Modal close={close} className="lockscreen" name="AllenOS lock screen">
      <Wallpaper wall={s.wall} dark={s.dark} still />
      <div
        className="lockInside"
        onWheel={(e) => {
          if (e.deltaY > 8) close();
        }}
        onTouchStart={(e) => (touch.current = e.touches[0].clientY)}
        onTouchEnd={(e) => {
          if (touch.current - e.changedTouches[0].clientY > 55) close();
        }}
      >
        <div>
          {time.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
          <time>{time.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</time>
        </div>
        <div>
          <img src={`${import.meta.env.BASE_URL}robot.webp`} alt="" />
          <h2>Allen Francis</h2>
          <button autoFocus onClick={close}>
            Unlock desktop <Icon name="right" />
          </button>
          <p>Swipe up or press Enter</p>
        </div>
        <nav>
          <button onClick={() => launch("work", -1)}>Explore work</button>
          <button onClick={() => launch("resume")}>View résumé</button>
        </nav>
      </div>
    </Modal>
  );
}
export function Spotlight({ launch, close }: { launch: Launch; close: () => void }) {
  const s = useSystem(),
    [query, set] = useState(""),
    [active, pick] = useState(0),
    list = useRef<HTMLDivElement>(null);
  const [notice, say] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(profile.email);
      say("Email copied");
    } catch {
      say(profile.email);
    }
  }
  type Result = { id: AppId; name: string; description: string; run: () => void; photo?: number };
  const options: Result[] = [
    {
      id: "film",
      name: "Watch the film",
      description: "Ten scenes in 3D · day and thriller cuts",
      run: () => s.watch(),
    },
    {
      id: "journey",
      name: "Play my story",
      description: "Eight chapters · guided tour",
      run: s.tour,
    },
    ...projects.map((p, i): Result => ({
      id: "work",
      name: p.name,
      description: `${p.type}. ${p.line} ${p.stack.map(([, list]) => list).join(", ")}`,
      run: () => launch("work", i),
      photo: i,
    })),
    { id: "contact", name: "Copy email", description: profile.email, run: copy },
    {
      id: "resume",
      name: "Download résumé PDF",
      description: "Save a copy",
      run: () => {
        const a = document.createElement("a");
        a.href = profile.resume;
        a.download = "Allen-Francis.pdf";
        a.click();
        close();
      },
    },
    {
      id: "settings",
      name: "Change wallpaper",
      description: "Customize your desktop",
      run: () => launch("settings"),
    },
    ...ids().filter((id) => id !== "film").map((id) => ({
      id,
      name: apps[id],
      description:
        (
          {
            work: `All ${projects.length} projects`,
            skills: "Backend · AI · IoT · languages · developer files",
            about: "KCYM president · football · athletics · hackathons · certificates",
            journey: "Internship · education · ICT Academy · ECE minor",
          } as Partial<Record<AppId, string>>
        )[id] || "Application",
      run: () => (id === "work" ? launch(id, -1) : launch(id)),
    })),
  ];
  const results = options.filter((r) =>
    query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .every((q) => (r.name + " " + r.description + " " + r.id).toLowerCase().includes(q)),
  );
  const selected = results[active];
  // Braces matter: newer browsers return a promise here, and React would take it for a clean-up.
  useEffect(() => {
    list.current?.querySelector(".chosen")?.scrollIntoView({ block: "nearest" });
  }, [active, query]);
  return (
    <Modal name="Desktop search" className="searchBox" close={close}>
      <div>
        <label>
          <ControlIcon name="search" />
          <input
            autoFocus
            placeholder="Search apps, projects or actions"
            aria-label="Search desktop"
            value={query}
            onChange={(e) => {
              set(e.target.value);
              pick(0);
              say("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") selected?.run();
              if (results.length && ["ArrowUp", "ArrowDown"].includes(e.key)) {
                e.preventDefault();
                pick((active + (e.key === "ArrowDown" ? 1 : -1) + results.length) % results.length);
              }
            }}
          />
          <button aria-label="Close search" onClick={close}>
            <Icon name="close" />
          </button>
        </label>
        <div className="results">
          <div className="matches" ref={list}>
            {results.length ? (
              results.map((r, i) => (
                <button
                  key={r.name}
                  className={active === i ? "chosen" : ""}
                  onFocus={() => pick(i)}
                  onPointerEnter={() => pick(i)}
                  onClick={r.run}
                >
                  <AppIcon name={r.id} />
                  {r.name}
                </button>
              ))
            ) : (
              <p>No matches.</p>
            )}
          </div>
          {selected && (
            <aside>
              {selected.photo !== undefined ? (
                <img src={cover(selected.photo)} alt="" />
              ) : (
                <AppIcon name={selected.id} />
              )}
              <b>{selected.name}</b>
              <p>{selected.description}</p>
              <button className="primary" onClick={selected.run}>
                Select <Icon name="right" />
              </button>
            </aside>
          )}
        </div>
        <footer role="status">
          {notice || "↑ ↓  Navigate     ·     Enter to select     ·     Esc to close"}
        </footer>
      </div>
    </Modal>
  );
}

function DockItem({
  name,
  on,
  running,
  mouse,
}: {
  name: AppId | "github" | "linkedin";
  on: () => void;
  running: boolean;
  mouse: MotionValue<number>;
}) {
  const ref = useRef<HTMLButtonElement>(null),
    s = useSystem();
  const distance = useTransform(mouse, (x) => {
    const r = ref.current?.getBoundingClientRect();
    return r ? Math.abs(x - r.left - r.width / 2) : 500;
  });
  const scale = useSpring(
    useTransform(
      distance,
      [0, 65, 145],
      [1 + (0.43 * s.intensity) / 100, 1 + (0.18 * s.intensity) / 100, 1],
    ),
    { mass: 0.35, stiffness: 320, damping: 17 },
  );
  const external = name === "github" || name === "linkedin";
  const label = external ? (name === "github" ? "GitHub" : "LinkedIn") : apps[name];
  return (
    <button
      data-dock={name}
      ref={ref}
      className={running ? "running" : ""}
      aria-label={label}
      onClick={() => {
        if (!s.reduced)
          ref.current?.animate(
            [
              { translate: "0" },
              { translate: "0 -15px" },
              { translate: "0" },
              { translate: "0 -5px" },
              { translate: "0" },
            ],
            { duration: 440 },
          );
        if (external)
          window.open(
            profile.links[name === "github" ? 0 : 1].href,
            "_blank",
            "noopener,noreferrer",
          );
        else on();
      }}
    >
      <motion.div style={s.reduced || s.phone ? {} : { scale }}>
        <AppIcon name={name} />
      </motion.div>
      <span className="dockLabel">{label}</span>
    </button>
  );
}
export function Dock({ launch, stack }: { launch: Launch; stack: AppId[] }) {
  const s = useSystem(),
    mouse = useMotionValue(-500);
  const names: Array<AppId | "github" | "linkedin"> = s.phone
    ? ["film", "work", "contact", "settings"]
    : [
        "film",
        "work",
        "about",
        "journey",
        "skills",
        "contact",
        "resume",
        "github",
        "linkedin",
        "settings",
      ];
  return (
    <nav
      aria-label="Dock"
      className="dock"
      onPointerMove={(e) => mouse.set(e.clientX)}
      onPointerLeave={() => mouse.set(-500)}
    >
      {names.map((id) => (
        <DockItem
          name={id}
          key={id}
          running={stack.includes(id as AppId)}
          mouse={mouse}
          on={() => launch(id as AppId)}
        />
      ))}
    </nav>
  );
}
export const widgetNames = [
  "Kerala time",
  "Featured work",
  "Contact",
  "Focus areas",
  "Note",
  "Education",
];
function Widget({
  name,
  launch,
  bounds,
}: {
  name: string;
  launch: Launch;
  bounds: RefObject<HTMLDivElement | null>;
}) {
  const s = useSystem(),
    date = useClock(),
    [slide, next] = useState(0),
    [note, write] = useState("Try a rate limit in SMRIDGE → Demo.");
  useEffect(() => {
    if (name !== "Featured work" || s.reduced) return;
    const t = setInterval(() => next((i) => (i + 1) % projects.length), 8000);
    return () => clearInterval(t);
  }, [name, s.reduced]);
  const i = widgetNames.indexOf(name);
  return (
    <motion.div
      className={`widget w${i}`}
      drag={!s.phone}
      dragMomentum={false}
      dragConstraints={bounds}
      dragElastic={0}
    >
      <small>{name}</small>
      <button
        className="hideWidget"
        aria-label={`Hide ${name}`}
        onClick={() => s.toggleWidget(name)}
      >
        <Icon name="close" size={14} />
      </button>
      {i === 0 ? (
        <>
          <time>
            {date.toLocaleTimeString("en-US", {
              timeZone: "Asia/Kolkata",
              hour: "numeric",
              minute: "2-digit",
            })}
          </time>
          <p>
            {date.toLocaleDateString("en-US", {
              timeZone: "Asia/Kolkata",
              weekday: "long",
              month: "short",
              day: "numeric",
            })}
          </p>
        </>
      ) : i === 1 ? (
        <button onClick={() => launch("work", slide)}>
          <img draggable="false" alt="" src={cover(slide)} />
          {projects[slide].name}
        </button>
      ) : i === 2 ? (
        <button onClick={() => launch("contact")}>Email Allen ↗</button>
      ) : i === 3 ? (
        <button onClick={() => launch("skills")}>Full stack, AI and IoT</button>
      ) : i === 4 ? (
        <textarea
          aria-label="Personal note"
          onPointerDown={(e) => e.stopPropagation()}
          value={note}
          onChange={(e) => write(e.target.value)}
        />
      ) : (
        <button onClick={() => launch("journey")}>B.Tech CSE, ECE minor · 2027</button>
      )}
    </motion.div>
  );
}
export function Widgets({ launch }: { launch: Launch }) {
  const s = useSystem(),
    bounds = useRef<HTMLDivElement>(null);
  return (
    <div ref={bounds} className="widgets">
      {s.widgets.map((name) => (
        <Widget bounds={bounds} key={name} name={name} launch={launch} />
      ))}
    </div>
  );
}
export function MobileHome({ launch }: { launch: Launch }) {
  const s = useSystem(),
    [page, set] = useState(0),
    ref = useRef<HTMLDivElement>(null);
  return (
    <div className="phoneHome">
      <div
        className="pages"
        ref={ref}
        onScroll={(e) => set(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
      >
        <section>
          <button className="phoneHero" onClick={() => s.watch()}>
            <b>Allen Francis</b>
            <img src={`${import.meta.env.BASE_URL}robot.webp`} alt="" width="1100" height="1100" />
            <span>
              <Icon name="play" size={17} /> Watch the film
            </span>
          </button>
          <div className="phoneStrip">
            <Strip />
          </div>
          <nav>
            {ids().map((id) => (
              <button key={id} onClick={() => launch(id)}>
                <AppIcon name={id} />
                {apps[id]}
              </button>
            ))}
          </nav>
        </section>
        <section>
          <Widgets launch={launch} />
          <button className="addWidgets" onClick={() => launch("settings")}>
            Edit widgets
          </button>
          <button onClick={s.game}>Hidden arcade →</button>
        </section>
      </div>
      <div className="dots">
        {[0, 1].map((i) => (
          <button
            aria-label={`Home page ${i + 1}`}
            key={i}
            aria-pressed={page === i}
            onClick={() =>
              ref.current?.scrollTo({
                left: i * ref.current.clientWidth,
                behavior: s.reduced ? "instant" : "smooth",
              })
            }
          >
            <i />
          </button>
        ))}
      </div>
    </div>
  );
}
