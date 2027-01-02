import { wallImage, wallpapers } from "./Wallpaper";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { widgetNames, useSystem } from "./System";
import { certificates, education, interests, internship, leadership, profile, projects, skills } from "./content";
import ProjectReader from "./Stories";
import Resume from "./Resume";
import { Icon } from "./ui";
import { AppIcon } from "./AppIcon";

export const apps = {
  film: "The Film",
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
  /** -1 shows all of them. */
  project: number;
  projectTab: number;
  wall: number;
  setWall: (n: number) => void;
  reduced: boolean;
  toggle: () => void;
  replay: () => void;
};
const entries: [string, string, string][] = [
  ["2026", "Tech Fest", "I co-led the event design for the Treasure Hunt."],
  [internship.when, internship.title, `${internship.place}. ${internship.points.join(" ")}`],
  ...education.map(([when, what, where, mark], i): [string, string, string] => [
    when,
    what,
    `${where}. ${mark}${i ? "" : `. Minor in Electronics and Communication Engineering. ${profile.university}`}.`,
  ]),
];
function Notes({ launch }: { launch: Launch }) {
  return (
    <div className="reading aboutPage">
      <h2>I like the parts that connect.</h2>
      <div className="aboutGrid">
        <div>
          <p className="lede">
            I’m a final-year computer science student at {profile.college}, with a minor in Electronics and
            Communication. I’m based in Muvattupuzha, Kerala.
          </p>
          <p>
            For SMRIDGE, I helped lead a team of four. I had to connect sensor data, a backend and an AI recipe
            pipeline, and help teammates work across those boundaries. For VoltIQ, I took on every layer myself, from
            the database to the charts.
          </p>
          <p>
            I’ve also built a desktop assistant, a scam detector, a platform that reads codebases and a smartwatch
            companion. I like taking an idea from a sketch to something that runs, and I learn new tools by
            making things with them.
          </p>
          <p>I’m looking for an entry-level software engineering role, starting in 2027.</p>
          <div className="row">
            <button className="primary" onClick={() => launch("journey")}>
              My journey <Icon name="right" />
            </button>
            <button className="plain" onClick={() => launch("work", -1)}>
              All {projects.length} projects
            </button>
            <button className="plain" onClick={() => launch("skills")}>
              My stack
            </button>
          </div>
        </div>
        <dl>
          {leadership.map(([what, more]) => (
            <div key={what}>
              <dt>{what}</dt>
              <dd>{more}</dd>
            </div>
          ))}
          {interests.map(([what, more]) => (
            <div key={what}>
              <dt>{what}</dt>
              <dd>{more}</dd>
            </div>
          ))}
        </dl>
      </div>
      <h3>Certificates</h3>
      <dl className="toolset">
        {certificates.map(([what, from]) => (
          <div key={what}>
            <dt>{from}</dt>
            <dd>{what}</dd>
          </div>
        ))}
      </dl>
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
            <article key={date + title}>
              <small>{date}</small>
              <div>
                <details open={date.includes("2025")}>
                  <summary>{title}</summary>
                  <p>{copy}</p>
                  {date.includes("2027") && (
                    <button className="plain" onClick={() => launch("work", -1)}>
                      The {projects.length} projects I built along the way ↗
                    </button>
                  )}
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
    "about.md": `# Allen Francis\n${profile.role}\n${profile.college}\n${profile.place}\nGraduating in 2027`,
    "experience/ict-academy.md": entries[1].join("\n"),
    ...Object.fromEntries(
      projects.map((p) => [
        "projects/" + p.id,
        [
          `# ${p.name}`,
          [p.type, p.role, p.status].filter(Boolean).join(" · "),
          p.about,
          p.parts.map((t) => "- " + t).join("\n"),
          p.study && p.study.system,
          p.study && p.study.decision,
          p.stack.map(([k, v]) => `${k}: ${v}`).join("\n"),
          [...p.code.map((c) => c.href), p.demo].filter(Boolean).join("\n"),
        ]
          .filter(Boolean)
          .join("\n\n"),
      ]),
    ),
    "skills.json": JSON.stringify(
      Object.fromEntries(skills.map(([k, v]) => [k, v.split(", ")])),
      null,
      2,
    ),
    "achievements.md":
      leadership.map(([what, more]) => `${what}\n${more}`).join("\n\n"),
    "certificates.md": certificates.map(([what, from]) => `${from}\n${what}`).join("\n\n"),
    "contact.txt": [profile.email, ...profile.links.map((l) => l.href)].join("\n"),
    ".hidden/arcade": "Type play in Terminal to unlock a wallpaper.",
    ".hidden/uncut.lock":
      "LOCKED\n\nFour runners carried it. Nobody dropped it.\nWatch the relay again, then type: unlock <what it was>",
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
    skills: skills.map(([a, b]) => a + "\n" + b).join("\n\n"),
    whoami: `Allen Francis — ${profile.role}\n${profile.college}`,
    projects: projects.map((p) => `${p.id.padEnd(18)}${p.type} (${p.status.toLowerCase()})`).join("\n"),
    contact: profile.email,
    ls: Object.keys(files)
      .filter((f) => !f.startsWith("."))
      .join("\n"),
    coffee: "Brewing… Try ls -a to see what’s hiding here.",
    help: "ls · ls -a · cat <file> · open <file> · coffee · skills · whoami · projects · contact · clear\nType open and a project, such as open smridge. The projects command lists them all.",
  };
  function run(line: string) {
    const cmd = line.trim().toLowerCase();
    if (!cmd) return;
    const project = projects.findIndex((p) => cmd === `open ${p.id}`);
    const path = cmd.slice(cmd.indexOf(" ") + 1);
    if (cmd === "ls -a") reveal(true);
    if (cmd.startsWith("open ")) read(path);
    if (cmd === "play") system.game();
    const key = cmd.startsWith("unlock ");
    if (key && path === "baton") system.vault();
    const output =
      cmd === "ls -a"
        ? Object.keys(files).join("\n")
        : key
          ? path === "baton"
            ? "Handed over cleanly. Opening the uncut reel."
            : "That is not what they were carrying."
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
    // Opens the film itself, never a window.
    case "film":
      return null;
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
            {wallpapers.slice(0, system.bonus ? 6 : 5).map((name, i) => (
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
            Open Projects to see all {projects.length}, and try a design decision in the first three. Explore Journey for
            my internship and education, or run <b>skills</b> in Terminal to see my stack.
          </p>
          <h3>Watch the film</h3>
          <p>
            The orange key plays the film from the start. On the desktop, click any frame of the strip to
            go straight to that scene. Skip to desktop brings you back here.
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
          <button className="primary" onClick={() => launch("work", -1)}>
            Start with projects <Icon name="right" />
          </button>
        </div>
      );
  }
}
