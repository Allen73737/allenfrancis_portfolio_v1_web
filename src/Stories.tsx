import { useState, useEffect, useRef } from "react";
import { cover, fields, projects, type Field, type Project } from "./content";
import { Icon } from "./ui";
import { ProjectArt } from "./Artwork";
import type { Launch } from "./Apps";
const stories = [
  {
    title: "What if the model hits a limit?",
    copy: "On SMRIDGE, our team of four connected fridge sensors to a food management app. I designed the backend and recipe pipeline. Relying on a single model meant a rate limit could interrupt a recipe request.",
    choice:
      "I designed a three-model fallback chain. A little more routing logic gave each request another way through.",
  },
  {
    title: "Same platform. Whose view?",
    copy: "On Joblerix, the challenge was deciding who could do what. I built the backend for three roles and added AI tools for both sides of the hiring process.",
    choice:
      "I checked permissions by role on the backend. An employer can search candidates, while a job seeker gets tools to work on their own application.",
  },
  {
    title: "Where did the power go?",
    copy: "For VoltIQ, I worked solo. I built the Spring Boot backend, a React dashboard and automated reports. One household total could show a change in usage, but it couldn’t tell you which appliance to look at.",
    choice:
      "I broke usage down by appliance. You can see what contributes to a total without mistaking a usage chart for proof of savings.",
  },
];
function Fallback() {
  const [sample, change] = useState(0);
  const [food, choose] = useState(0);
  const [limits, setLimits] = useState(0);
  return (
    <div className="demo">
      <div className="demoHead">
        Recipe request <span>Simulation</span>
      </div>
      <div className="samples">
        {["Temperature", "Humidity", "Gas signal", "Weight"].map((label, i) => (
          <div key={label}>
            {label}
            <b>
              {
                [
                  ["4 °C", "62%", "Low", "820 g"],
                  ["6 °C", "65%", "Medium", "640 g"],
                  ["5 °C", "61%", "Low", "760 g"],
                ][sample][i]
              }
            </b>
          </div>
        ))}
      </div>
      <button className="plain" onClick={() => change((sample + 1) % 3)}>
        Next ESP32 sample <Icon name="right" />
      </button>
      <h4>Recipe context · RAG</h4>
      <p>
        SMRIDGE retrieves food data from OpenFoodFacts. This walkthrough uses sample context, not
        live API results.
      </p>
      <div className="switches">
        {["Oats", "Tomatoes"].map((label, i) => (
          <button
            aria-pressed={food === i}
            key={label}
            onClick={() => {
              choose(i);
              setLimits(0);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <p>
        {food ? "Tomatoes → vegetable products → tomato soup" : "Oats → cereals → oatmeal"} ·
        Context sent to model 0{limits + 1}
      </p>
      <ol className="chain">
        {[0, 1, 2].map((i) => (
          <li key={i} className={limits === i ? "current" : i < limits ? "blocked" : ""}>
            <i />
            {`Llama model 0${i + 1}`}
            <span>{limits === i ? "Selected" : i < limits ? "Rate limited" : "Standby"}</span>
          </li>
        ))}
      </ol>
      <p aria-live="polite">
        {limits === 0
          ? "One request, three possible models."
          : limits === 1
            ? "The first model is busy. The request moves to the second."
            : "Two models are busy. The third is the last fallback."}
      </p>
      <button className="test" onClick={() => setLimits((limits + 1) % 3)}>
        {limits === 2 ? "Reset request" : "Simulate a rate limit"}
        <Icon name={limits === 2 ? "reset" : "right"} />
      </button>
    </div>
  );
}
function Roles() {
  const [role, setRole] = useState(0);
  const [task, check] = useState(0);
  const roles = ["Job seeker", "Employer", "Admin"];
  const tasks = [
    ["Optimize a résumé", "Generate a cover letter", "Match jobs"],
    ["Search candidates", "Review candidate insights", "Schedule interviews"],
    ["Administrator access"],
  ];
  return (
    <div className="demo">
      <div className="demoHead">
        Switch roles <span>Access example</span>
      </div>
      <div className="switches">
        {roles.map((item, i) => (
          <button key={item} aria-pressed={role === i} onClick={() => setRole(i)}>
            {item}
          </button>
        ))}
      </div>
      <label className="permission">
        Test an action{" "}
        <select value={task} onChange={(e) => check(+e.target.value)}>
          {tasks.map(([name], i) => (
            <option key={name} value={i}>
              {name}
            </option>
          ))}
        </select>
        <b>{role === task ? "Allowed" : "Outside this role"} · example</b>
      </label>
      <div key={role} className="tasks" aria-live="polite">
        {tasks[role].map((task, i) => (
          <div key={task}>
            <small>0{i + 1}</small>
            {task}
          </div>
        ))}
      </div>
      <p>
        {
          [
            "The applicant works on their own materials.",
            "The hiring team works with candidates and interviews.",
            "I kept administrative permissions separate from both hiring workflows.",
          ][role]
        }
      </p>
    </div>
  );
}
function Energy() {
  const [split, setSplit] = useState(true);
  const [day, pick] = useState(0);
  const weeks = [
    [6, 4, 2],
    [5, 4, 1],
    [7, 3, 3],
    [7, 4, 1],
    [6, 3, 2],
    [8, 4, 2],
    [5, 3, 1],
  ];
  const csv = [
    "Illustrative day,Cooling (kWh),Refrigerator (kWh),Lighting (kWh)",
    ...weeks.map((values, i) => [i + 1, ...values].join(",")),
  ].join("\n");
  const data = [
    ["Cooling", weeks[day][0]],
    ["Refrigerator", weeks[day][1]],
    ["Lighting", weeks[day][2]],
  ] as const;
  const total = data.reduce((sum, [, value]) => sum + value, 0);
  return (
    <div className="demo">
      <div className="demoHead">
        Day {day + 1} usage <span>Illustrative data</span>
      </div>
      <div className="week">
        {weeks.map((row, i) => (
          <button key={i} aria-pressed={day === i} onClick={() => pick(i)}>
            <i style={{ height: row.reduce((a, b) => a + b) * 6 }} />
            Day {i + 1}
          </button>
        ))}
      </div>
      <div className="kwh">
        {total} <small>kWh</small>
      </div>
      <div className={`usage ${split ? "split" : ""}`}>
        {data.map(([label, value]) => (
          <i key={label} style={{ flex: value }} />
        ))}
      </div>
      <div aria-live="polite" className="legend">
        {split
          ? data.map(([label, value]) => (
              <span key={label}>
                {label} <b>{value} kWh</b>
              </span>
            ))
          : "All appliances combined"}
      </div>
      <a
        className="plain"
        href={"data:text/csv;charset=utf-8," + encodeURIComponent(csv)}
        download="voltiq-sample.csv"
      >
        Sample weekly report · CSV <Icon name="down" />
      </a>
      <button className="test" onClick={() => setSplit(!split)}>
        {split ? "Show total" : "Break down by appliance"}
        <Icon name={split ? "reset" : "right"} />
      </button>
    </div>
  );
}
const nodes = [
  ["ESP32", "Temperature, humidity, gas and weight readings feed the monitoring workflow."],
  ["Node.js API", "I built seven JWT-secured endpoints for the backend."],
  ["Socket.IO", "Sensor updates reach the admin dashboard without manual refreshes."],
  ["OpenFoodFacts", "Retrieval grounds recipe suggestions in food information."],
  ["Groq / Llama", "I routed requests across three models to handle rate limits."],
];
function Architecture() {
  const [angle, rotate] = useState(-23),
    [part, set] = useState(1);
  return (
    <div className="architecture">
      <div className="orbit">
        <div style={{ transform: `rotateX(16deg) rotateY(${angle}deg)` }}>
          {nodes.map(([name], i) => {
            const [x, y, z] = [
              [-96, -86, 0],
              [0, 0, 12],
              [96, -86, 0],
              [-96, 86, 0],
              [96, 86, 0],
            ][i];
            return (
              <button
                key={name}
                aria-pressed={part === i}
                style={{
                  transform: `translate3d(${x}px,${y}px,${z}px) rotateY(${-angle}deg) rotateX(-16deg)`,
                }}
                onClick={() => set(i)}
              >
                {name}
              </button>
            );
          })}
        </div>
      </div>
      <label>
        Rotate{" "}
        <input
          type="range"
          min={-55}
          max={55}
          value={angle}
          onChange={(e) => rotate(+e.target.value)}
        />
      </label>
      <strong>{nodes[part][0]}</strong>
      <p aria-live="polite">{nodes[part][1]}</p>
    </div>
  );
}
/** Every project at once. The chips narrow it down. */
function Gallery({ open }: { open: (i: number) => void }) {
  const [field, pick] = useState<Field | null>(null);
  const shown = projects.map((p, i) => ({ p, i })).filter(({ p }) => !field || p.fields.includes(field));
  return (
    <div className="gallery">
      <h2>{projects.length} projects.</h2>
      <p>Three are written up with demos you can play with. The rest show what they do, how far along they are, and their code.</p>
      <div className="switches" role="group" aria-label="Filter projects">
        <button aria-pressed={!field} onClick={() => pick(null)}>
          All
        </button>
        {fields.map((f) => (
          <button key={f} aria-pressed={field === f} onClick={() => pick(field === f ? null : f)}>
            {f}
          </button>
        ))}
      </div>
      <p className="srOnly" role="status">
        {shown.length} projects shown
      </p>
      <ul key={field}>
        {shown.map(({ p, i }, n) => (
          <li key={p.id} className={i < 3 ? "lead" : ""} style={{ animationDelay: `${Math.min(n * 35, 400)}ms` }}>
            <button onClick={() => open(i)}>
              <img src={cover(i)} alt="" loading="lazy" width="1280" height="720" />
              <b>{p.name}</b>
              <span>{p.type}</span>
              <small>{p.status}</small>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
function Stack({ project }: { project: Project }) {
  return (
    <dl className="toolset">
      {project.stack.map(([group, list]) => (
        <div key={group}>
          <dt>{group}</dt>
          <dd>{list}</dd>
        </div>
      ))}
    </dl>
  );
}
export default function ProjectReader({
  index,
  launch,
  tab,
}: {
  /** -1 shows all of them. */
  index: number;
  launch: Launch;
  tab: number;
}) {
  const setTab = (value: number) => launch("work", index, value);
  const body = useRef<HTMLDivElement>(null),
    list = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = body.current;
    if (node) node.scrollTop = tab ? (node.querySelector(".cover")?.clientHeight ?? 0) : 0;
  }, [tab]);
  useEffect(() => {
    const nav = list.current!,
      on = nav.querySelector<HTMLElement>("[aria-pressed=true]");
    if (on) nav.scrollTo(on.offsetLeft - nav.clientWidth / 2 + on.clientWidth / 2, on.offsetTop - nav.clientHeight / 2);
  }, []);
  const project = projects[index],
    story = stories[index],
    Demo = [Fallback, Roles, Energy][index],
    study = project?.study;
  const select = (i: number) => launch("work", i);
  return (
    <div className="reader">
      <nav aria-label="Select a project" ref={list}>
        <button aria-pressed={!project} onClick={() => select(-1)}>
          All projects
        </button>
        {projects.map((p, i) => (
          <button key={p.id} aria-pressed={index === i} onClick={() => select(i)}>
            <img src={cover(i)} alt="" loading="lazy" />
            {p.name}
          </button>
        ))}
      </nav>
      {!project ? (
        <div className="projectBody">
          <Gallery open={select} />
        </div>
      ) : (
        <div key={project.id} ref={body} className="projectBody">
          <div
            className="cover"
            style={{ backgroundImage: `linear-gradient(0deg,#0b0706e6,transparent 75%),linear-gradient(90deg,#0b0706c9,transparent 68%),url(${cover(index)})` }}
          >
            <h2>{project.name}</h2>
            <p>
              {project.type}. {project.role ? `${project.role}. ` : ""}
              <b>{project.status}</b>
            </p>
          </div>
          <div className="projectTabs">
            {["Story", "Demo", "Architecture"].map(
              (t, i) =>
                (i !== 1 || index < 3) && (
                  <button aria-pressed={tab === i} onClick={() => setTab(i)} key={t}>
                    {t}
                  </button>
                ),
            )}
            <span>
              {project.code.map((c) => (
                <a key={c.href} href={c.href} target="_blank" rel="noreferrer">
                  {c.label} <Icon name="external" size={15} />
                </a>
              ))}
              {project.demo && (
                <a href={project.demo} target="_blank" rel="noreferrer">
                  Live site <Icon name="external" size={15} />
                </a>
              )}
            </span>
          </div>
          <div className="prose" key={tab}>
            {tab === 1 && index < 3 ? (
              <>
                <Demo />
                <h4>My decision</h4>
                <p>{story.choice}</p>
              </>
            ) : tab === 2 ? (
              <>
                {index === 0 ? <Architecture /> : <ProjectArt project={project} />}
                {study && (
                  <>
                    <h4>How it works</h4>
                    <p>{study.system}</p>
                  </>
                )}
                <h4>Built with</h4>
                <Stack project={project} />
              </>
            ) : (
              <>
                <h3>{story ? story.title : project.line}</h3>
                <p>{story ? story.copy : project.about}</p>
                {story && (
                  <button className="primary" onClick={() => setTab(1)}>
                    {["Try the fallback chain", "Switch user roles", "Inspect electricity use"][index]}{" "}
                    <Icon name="right" />
                  </button>
                )}
                <h4>What is in it</h4>
                <ul className="parts">
                  {project.parts.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
                {study ? (
                  <>
                    <h4>My contribution</h4>
                    <p>{study.contribution}</p>
                    <h4>What I chose</h4>
                    <p>{study.decision}</p>
                    <h4>Outcome and limitations</h4>
                    <p>{study.result}</p>
                  </>
                ) : (
                  <>
                    <h4>Built with</h4>
                    <Stack project={project} />
                  </>
                )}
              </>
            )}
            <button
              className="plain next"
              onClick={() => (index < projects.length - 1 ? select(index + 1) : launch("journey"))}
            >
              Next: {projects[index + 1]?.name ?? "My journey"} <Icon name="right" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
