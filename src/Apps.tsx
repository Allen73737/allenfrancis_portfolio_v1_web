import { wallImage, wallpapers } from "./Wallpaper";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { widgetNames, useSystem } from "./System";
import { profile, projects } from "./content";
import ProjectReader from "./Stories";
import Resume from "./Resume";
import { Icon } from "./ui";
import { AppIcon } from "./AppIcon";

export const apps = {
  welcome: "Welcome",
  work: "Projects",
  about: "About Me",
  journey: "Journey",
  skills: "Terminal",
  contact: "Contact",
  resume: "Résumé",
  settings: "Settings",
  help: "Quick Guide",
};
export type AppId = keyof typeof apps;
export type Launch = (id: AppId, project?: number, tab?: number) => void;
export type AppProps = {
  id: AppId;
  launch: Launch;
  project: number;
  projectTab: number;
  wall: number;
  setWall: (n: number) => void;
  reduced: boolean;
  toggle: () => void;
  replay: () => void;
};
const tools = [
  ["Languages", "Java, Python, JavaScript, C, Dart, PHP"],
  ["Frontend", "React, Flutter, Three.js, GSAP, Framer Motion"],
  ["Backend", "Node.js, Express, Spring Boot, FastAPI, REST, JWT, Socket.IO"],
  ["Data & tooling", "PostgreSQL, MongoDB, Firebase, Git, GitHub, Docker"],
  ["Applied AI", "Groq API, Llama fallback chains, RAG, semantic search, prompt engineering"],
];
const entries = [
  ["2026", "Tech Fest", "I co-led the event design for the Treasure Hunt."],
  [
    "Jun – Jul 2025",
    "Full Stack Development Intern",
    "At ICT Academy of Kerala, I built applications with React, Node.js, Express and MongoDB. I worked in Agile sprints, took part in code reviews and practiced REST API development and state management.",
  ],
  [
    "2023 – 2027",
    "B.Tech, Computer Science and Engineering",
    `${profile.college}, Kerala · CGPA 7.8`,
  ],
  ["2023", "Class XII · CBSE", "Carmel CMI Public School, Vazhakulam · 85.4%"],
  ["2021", "Class X · CBSE", "Holy Trinity School, Palakkad · 91.6%"],
];
function Welcome({ launch }: { launch: Launch }) {
  const s = useSystem(),
    face = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (s.reduced) return;
    function gaze(e: PointerEvent) {
      const el = face.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const x = Math.tanh((e.clientX - r.left - r.width / 2) / 280),
        y = Math.tanh((e.clientY - r.top - r.height * 0.4) / 220);
      el.style.transform = `rotateY(${x * 11}deg) rotateX(${-y * 8}deg)`;
      el.style.setProperty("--look", `${x * 50}% ${y * 18}%`);
    }
    window.addEventListener("pointermove", gaze);
    return () => window.removeEventListener("pointermove", gaze);
  }, [s.reduced]);
  return (
    <div className="helloCard">
      <div className="helloText">
        <h1>
          Allen
          <br />
          Francis
        </h1>
        <p>Computer science student in Kerala. I build full-stack applications and AI tools, and I’m looking for my first full-time role.</p>
        <div className="bioLinks">
          <button className="primary" onClick={() => launch("resume")}>
            Read my résumé <Icon name="right" size={17} />
          </button>
          <button className="plain" onClick={s.tour}>
            <Icon name="play" size={18} /> Play my story
          </button>
        </div>
      </div>
      <button className="pal" title="Meet Allen" aria-label="Open About Me" onClick={() => launch("about")}>
        <div className="face" ref={face}>
          <img src={`${import.meta.env.BASE_URL}pal.webp`} alt="A smiling computer wearing headphones" draggable="false" />
          <i />
          <i />
        </div>
      </button>
      <nav className="helloWork" aria-label="Projects">
        {projects.map((p, i) => (
          <button key={p.id} onClick={() => launch("work", i)}>
            <img src={`${import.meta.env.BASE_URL}project-${i}.webp`} alt="" draggable="false" />
            <b>{i === 1 ? "Job Portal" : p.name}</b>
            <span>{["Fridge sensors and AI recipes", "Hiring for three roles", "Electricity, by appliance"][i]}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
function Notes({ launch }: { launch: Launch }) {
  return (
    <div className="reading aboutPage">
      <h2>I like the parts that connect.</h2>
      <div className="aboutGrid">
        <div>
          <p className="lede">
            I’m a final-year computer science student at {profile.college}, based in Muvattupuzha, Kerala.
          </p>
          <p>
            For SMRIDGE, I helped lead a team of four. I had to connect sensor data, a backend and an AI recipe
            pipeline, and help teammates work across those boundaries. For VoltIQ, I took on every layer myself, from
            the database to the charts.
          </p>
          <p>
            I’m looking for my first full-time software engineering role. I want to work on reliable software and keep
            learning from other engineers.
          </p>
          <div className="row">
            <button className="primary" onClick={() => launch("journey")}>
              My journey <Icon name="right" />
            </button>
            <button className="plain" onClick={() => launch("skills")}>
              Explore my stack
            </button>
          </div>
        </div>
        <dl>
          <div>
            <dt>Graduating</dt>
            <dd>2027, CGPA 7.8</dd>
          </div>
          <div>
            <dt>On the track</dt>
            <dd>Silver medal, 4 × 100 m relay, CBSE Cluster State Athletics Meet</dd>
          </div>
          <div>
            <dt>On campus</dt>
            <dd>Co-led event design for the Treasure Hunt at Tech Fest 2026, and joined multiple hackathons</dd>
          </div>
          <div>
            <dt>Cognizant SkillSpring</dt>
            <dd>Agentic AI, Generative AI, Modern AI, Prompt Engineering, Agile, React and GitHub Copilot</dd>
          </div>
          <div>
            <dt>Training</dt>
            <dd>Full Stack Web Development, ICT Academy of Kerala, 2025. Data Science with Python, SkillUp by Simplilearn, 2023</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
function Journey({ launch }: { launch: Launch }) {
  return (
    <div className="reading">
      <h2>My journey.</h2>
      <div className="timeline">
        {entries
          .slice()
          .reverse()
          .map(([date, title, copy]) => (
            <article key={date}>
              <small>{date}</small>
              <div>
                <details open={date.includes("2025")}>
                  <summary>{title}</summary>
                  <p>{copy}</p>
                  {date.includes("2027") &&
                    projects.map((p, i) => (
                      <button key={p.id} className="plain" onClick={() => launch("work", i)}>
                        {p.name} ↗
                      </button>
                    ))}
                </details>
              </div>
            </article>
          ))}
      </div>
      <button className="primary" onClick={() => launch("contact")}>
        Get in touch <Icon name="right" />
      </button>
    </div>
  );
}
export function Contact() {
  const [message, say] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(profile.email);
      say("Email copied.");
    } catch {
      say("Select the address above to copy it.");
    }
  }
  return (
    <div className="reading mail">
      <h2>Let’s talk.</h2>
      <p>
        Hiring an entry-level software engineer, or curious about a project? I’d love to hear from
        you.
      </p>
      <a href={`mailto:${profile.email}`}>{profile.email}</a>
      <div className="row">
        <button className="primary" onClick={copy}>
          <Icon name="copy" />
          Copy email
        </button>
        {profile.links.map((link) => (
          <a className="plain" href={link.href} key={link.label} target="_blank" rel="noreferrer">
            {link.label}
            <Icon name="external" />
          </a>
        ))}
      </div>
      <p role="status">{message}</p>
    </div>
  );
}
function Terminal({ launch }: { launch: Launch }) {
  const system = useSystem();
  const files: Record<string, string> = {
    "about.md": `# Allen Francis\n${profile.role}\n${profile.college} · Kerala, India\nGraduating in 2027`,
    "experience/ict-academy.md": entries[1].join("\n"),
    ...Object.fromEntries(
      projects.map((p) => [
        "projects/" + p.id,
        [p.name, p.role, p.contribution, p.system, p.decision, p.demo].join("\n\n"),
      ]),
    ),
    "skills.json": JSON.stringify(
      Object.fromEntries(tools.map(([k, v]) => [k, v.split(", ")])),
      null,
      2,
    ),
    "achievements.md":
      "Silver medal · 4 × 100 m relay, CBSE Cluster State Athletics Meet\nTech Fest 2026 · Treasure Hunt event design co-lead",
    "contact.txt": [profile.email, ...profile.links.map((l) => l.href)].join("\n"),
    ".hidden/arcade": "Type play in Terminal to unlock a wallpaper.",
  };
  const [file, select] = useState("about.md"),
    [tabs, open] = useState(["about.md"]),
    [drafts, edit] = useState(files),
    [hidden, reveal] = useState(false);
  function read(path: string) {
    if (!Object.hasOwn(files, path)) return;
    select(path);
    open((t) => (t.includes(path) ? t : [...t, path]));
  }
  const [log, setLog] = useState<string[]>([]),
    [value, setValue] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const answers: Record<string, string> = {
    skills: tools.map(([a, b]) => a + "\n" + b).join("\n\n"),
    whoami: `Allen Francis — ${profile.role}\n${profile.college}`,
    projects: projects.map((p) => `${p.id} — ${p.name}\n${p.contribution}`).join("\n\n"),
    contact: profile.email,
    ls: Object.keys(files)
      .filter((f) => !f.startsWith("."))
      .join("\n"),
    coffee: "Brewing… Try ls -a to see what’s hiding here.",
    help: "ls · ls -a · cat <file> · open <file> · coffee · skills · whoami · projects · contact · clear\nType open followed by smridge, job-portal, or voltiq.",
  };
  function run(line: string) {
    const cmd = line.trim().toLowerCase();
    if (!cmd) return;
    const project = projects.findIndex((p) => cmd === `open ${p.id}`);
    const path = cmd.slice(cmd.indexOf(" ") + 1);
    if (cmd === "ls -a") reveal(true);
    if (cmd.startsWith("open ")) read(path);
    if (cmd === "play") system.game();
    const output =
      cmd === "ls -a"
        ? Object.keys(files).join("\n")
        : cmd === "play"
          ? "Launching arcade"
          : cmd.startsWith("cat ") && Object.hasOwn(files, path)
            ? drafts[path]
            : cmd.startsWith("open ") && Object.hasOwn(files, path)
              ? "Opened " + path
              : project >= 0
                ? `Opening ${projects[project].name}…`
                : Object.hasOwn(answers, cmd)
                  ? answers[cmd]
                  : "Unknown command. Try help.";
    setLog((prev) => (cmd === "clear" ? [] : [...prev.slice(-35), `allen ~ % ${line}\n${output}`]));
    setValue("");
    if (project >= 0) launch("work", project);
  }
  useEffect(() => {
    if (log.length) input.current?.scrollIntoView({ block: "nearest" });
  }, [log]);
  return (
    <div className="studio">
      <aside>
        <small>EXPLORER</small>
        {Object.keys(files)
          .filter((f) => hidden || !f.startsWith("."))
          .map((f) => (
            <button key={f} aria-pressed={file === f} onClick={() => read(f)}>
              {f}
            </button>
          ))}
      </aside>
      <div className="editor">
        <nav>
          {tabs.map((t) => (
            <button key={t} aria-pressed={t === file} onClick={() => select(t)}>
              {t.split("/").pop()}
              {drafts[t] !== files[t] ? " •" : ""}
            </button>
          ))}
        </nav>
        <textarea
          spellCheck={false}
          aria-label={file}
          value={drafts[file]}
          onChange={(e) => edit({ ...drafts, [file]: e.target.value })}
        />
        <footer>
          Local scratch copy{" "}
          <button onClick={() => edit({ ...drafts, [file]: files[file] })}>Reset file</button>
        </footer>
        <div className="terminal">
          <b>AllenOS / Portfolio shell</b>
          <p>Choose a command or type one below.</p>
          <div className="row">
            {[...Object.keys(answers), "clear"].map((c) => (
              <button onClick={() => run(c)} key={c}>
                {c}
              </button>
            ))}
          </div>
          <div role="log">
            {log.map((line, i) => (
              <pre key={i}>{line}</pre>
            ))}
          </div>
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              run(value);
            }}
          >
            <label>
              allen ~ %{" "}
              <input
                aria-label="Portfolio command"
                ref={input}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                maxLength={80}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
              />
            </label>
          </form>
        </div>
      </div>
    </div>
  );
}
export default function AppContent(props: AppProps) {
  const { id, launch, project, wall, setWall, reduced, toggle, replay } = props;
  const system = useSystem();
  switch (id) {
    case "welcome":
      return <Welcome launch={launch} />;
    case "work":
      return <ProjectReader key={project} tab={props.projectTab} index={project} launch={launch} />;
    case "about":
      return <Notes launch={launch} />;
    case "journey":
      return <Journey launch={launch} />;
    case "contact":
      return <Contact />;
    case "skills":
      return <Terminal launch={launch} />;
    case "resume":
      return <Resume launch={launch} />;
    case "settings":
      return (
        <div className="reading preferences">
          <h2>Settings</h2>
          <h3>Widgets</h3>
          <div className="widgetSettings">
            {widgetNames.map((name) => (
              <button
                key={name}
                aria-pressed={system.widgets.includes(name)}
                onClick={() => system.toggleWidget(name)}
              >
                {system.widgets.includes(name) ? "− " : "+ "}
                {name}
              </button>
            ))}
          </div>
          <button className="plain" onClick={system.home}>
            Show desktop →
          </button>
          <h3>Wallpaper</h3>
          <div className="wallOptions">
            {wallpapers.slice(0, system.bonus ? 5 : 4).map((name, i) => (
              <button aria-pressed={wall === i} key={name} onClick={() => setWall(i)}>
                <i className="wall" style={{ backgroundImage: `url(${wallImage(i, system.dark)})` }} />
                {name}
              </button>
            ))}
          </div>
          <div className="setting">
            Motion{" "}
            <button role="switch" aria-checked={!reduced} onClick={toggle} aria-label="Motion">
              {reduced ? "Off" : "On"}
            </button>
          </div>
          <div className="setting">
            Laptop intro{" "}
            <button onClick={replay}>
              <Icon name="reset" />
              Replay
            </button>
          </div>
        </div>
      );
    case "help":
      return (
        <div className="reading">
          <h2>Quick guide.</h2>
          <p>
            Open Projects to try a design decision in each case study. Explore Journey for my
            internship and education, or run <b>skills</b> in Terminal to see my stack.
          </p>
          <h3>Get around</h3>
          <p>
            Press any key in the dock to open an app. Move a window by its title bar. Double-click the
            title bar to fill the screen. Use the buttons at the top right to minimize, maximize
            or close. Select an app in the dock to bring it back.
          </p>
          <h3>Shortcuts</h3>
          <p>
            ⌘ K or Ctrl K opens search. Escape dismisses search or minimizes the current window.
            Press F3 for Mission Control. Drag a window edge to resize, or its title bar to either
            side to snap. Try coffee in Terminal or tap the AllenOS logo five times.
          </p>
          <button className="primary" onClick={() => launch("work")}>
            Start with projects <Icon name="right" />
          </button>
        </div>
      );
  }
}
