import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { profile, type Project } from "./content";
import type { Launch } from "./Apps";
import { Icon } from "./ui";
import "./resume.css";

type Source = "SMRIDGE" | "Job Portal" | "VoltIQ" | "Internship" | "Certification" | "Coursework and skills";
type Skill = { name: string; group: string; find: RegExp; used: [Source, string][] };

// Every line of evidence comes from the PDF résumé. Skills listed there without a project say so.
const listed = (note: string): [Source, string][] => [["Coursework and skills", note]];
const skills: Skill[] = [
  { name: "Java", group: "Languages", find: /\bjava\b(?!\s*script)/i, used: [["VoltIQ", "Spring Boot backend, built alone"]] },
  { name: "JavaScript", group: "Languages", find: /\bjava\s*script\b|\bes6\b/i, used: [["Internship", "React and Node.js applications"], ["SMRIDGE", "Node.js backend"], ["Job Portal", "React and Express"]] },
  { name: "Python", group: "Languages", find: /\bpython\b/i, used: [["Certification", "Data Science with Python, SkillUp by Simplilearn, 2023"]] },
  { name: "C", group: "Languages", find: /\bC\b(?![+#])/, used: listed("Listed under languages") },
  { name: "Dart", group: "Languages", find: /\bdart\b/i, used: [["SMRIDGE", "Flutter is part of the stack"]] },
  { name: "PHP", group: "Languages", find: /\bphp\b/i, used: listed("Listed under languages") },
  { name: "React", group: "Frontend", find: /\breact(\.?js)?\b/i, used: [["Internship", "Component architecture and state management"], ["Job Portal", "Three role-based interfaces"], ["VoltIQ", "Interactive dashboards and live charts"], ["SMRIDGE", "Part of the stack"]] },
  { name: "Flutter", group: "Frontend", find: /\bflutter\b/i, used: [["SMRIDGE", "Part of the stack"]] },
  { name: "Three.js", group: "Frontend", find: /\bthree\.?js\b|\bwebgl\b/i, used: listed("Listed under frontend, and running in the film on this site") },
  { name: "GSAP", group: "Frontend", find: /\bgsap\b/i, used: listed("Listed under frontend") },
  { name: "Framer Motion", group: "Frontend", find: /\bframer\b/i, used: listed("Listed under frontend") },
  { name: "UI/UX design", group: "Frontend", find: /\bui\s*\/?\s*ux\b|\buser (interface|experience)\b/i, used: listed("Listed under practices") },
  { name: "Node.js", group: "Backend", find: /\bnode(\.?js)?\b/i, used: [["SMRIDGE", "Backend for sensors and recipes"], ["Job Portal", "Backend owner"], ["Internship", "Full-stack applications"]] },
  { name: "Express", group: "Backend", find: /\bexpress(\.?js)?\b(?!\s+(interest|your|yourself))/i, used: [["Job Portal", "API and role-based access"], ["Internship", "REST APIs"]] },
  { name: "Spring Boot", group: "Backend", find: /\bspring(\s*boot)?\b/i, used: [["VoltIQ", "Backend with JWT authentication"]] },
  { name: "FastAPI", group: "Backend", find: /\bfast\s*api\b/i, used: listed("Listed under backend") },
  { name: "REST APIs", group: "Backend", find: /\brest(ful)?\b(?=[\s-]*(api|service|endpoint|web))|\brestful\b|\bapi (design|development)\b|\bapis\b/i, used: [["SMRIDGE", "Designed a 7-endpoint API secured with JWT"], ["Internship", "REST API development"]] },
  { name: "JWT and access control", group: "Backend", find: /\bjwt\b|\boauth\b|\bauthenticat\w*|\bauthoriz\w*|\brbac\b|\brole-based\b/i, used: [["SMRIDGE", "JWT-secured API"], ["Job Portal", "Access control for admin, employer and job seeker"], ["VoltIQ", "JWT authentication"]] },
  { name: "Real-time (Socket.IO)", group: "Backend", find: /\bsocket\.?io\b|\bweb\s*sockets?\b|\breal[- ]time\b/i, used: [["SMRIDGE", "Dashboard tracking 4 sensor streams"], ["Job Portal", "Real-time interview scheduling"]] },
  { name: "PostgreSQL", group: "Data and tools", find: /\bpostgres(ql)?\b|\bsql\b|\brelational\b/i, used: [["VoltIQ", "Appliance usage storage"]] },
  { name: "MongoDB", group: "Data and tools", find: /\bmongo(db)?\b|\bnosql\b/i, used: [["Job Portal", "Application data"], ["Internship", "Full-stack applications"]] },
  { name: "Firebase", group: "Data and tools", find: /\bfirebase\b/i, used: listed("Listed under databases and tools") },
  { name: "Git and GitHub", group: "Data and tools", find: /\bgit(hub|lab)?\b|\bversion control\b/i, used: listed("Listed under databases and tools") },
  { name: "Docker", group: "Data and tools", find: /\bdocker\b|\bcontaineri[sz]\w+/i, used: listed("Listed under databases and tools") },
  { name: "LLM integration", group: "Applied AI", find: /\bllms?\b|\bgen(erative)?[\s-]*ai\b|\blarge language\b|\bllama\b|\bgroq\b|\bgpt\b|\bopenai\b/i, used: [["SMRIDGE", "3-model Llama fallback chain through Groq"], ["Job Portal", "Matching, résumé, cover-letter and career-coach tools"]] },
  { name: "RAG", group: "Applied AI", find: /\brag\b|\bretrieval[- ]augmented\b/i, used: [["SMRIDGE", "Recipes grounded on OpenFoodFacts, 300K+ items"]] },
  { name: "Semantic search", group: "Applied AI", find: /\bsemantic search\b|\bvector\b|\bembeddings?\b/i, used: [["Job Portal", "Employer copilot"]] },
  { name: "Prompt engineering", group: "Applied AI", find: /\bprompt\w*\b/i, used: [["Certification", "Prompt Engineering, Cognizant SkillSpring"]] },
  { name: "Agile", group: "Ways of working", find: /\bagile\b|\bscrum\b|\bsprints?\b/i, used: [["Internship", "Structured Agile sprints"], ["Certification", "Agile, Cognizant SkillSpring"]] },
  { name: "Code reviews", group: "Ways of working", find: /\bcode reviews?\b/i, used: [["Internship", "Took part in code reviews"]] },
  { name: "Unit testing", group: "Ways of working", find: /\bunit test\w*|\bjunit\b|\bjest\b/i, used: listed("Listed under practices") },
  { name: "Object-oriented programming", group: "Ways of working", find: /\boops?\b|\bobject[- ]oriented\b/i, used: listed("Listed under practices, with strong OOP fundamentals in the summary") },
  { name: "Team leadership", group: "Ways of working", find: /\blead(ership|ing)?\b|\bmentor\w*/i, used: [["SMRIDGE", "Co-led a team of 4 and mentored teammates"], ["Job Portal", "Lead developer"]] },
  { name: "IoT", group: "Ways of working", find: /\biot\b|\besp32\b|\bembedded\b|\bsensors?\b/i, used: [["SMRIDGE", "4 ESP32 sensor streams"]] },
];
// Common asks that are not on the résumé. Saying so is the point of the tool.
const missing: [string, RegExp][] = [
  ["AWS", /\baws\b|\bamazon web services\b/i], ["Azure", /\bazure\b/i], ["Google Cloud", /\bgcp\b|\bgoogle cloud\b/i], ["Kubernetes", /\bkubernetes\b|\bk8s\b/i],
  ["TypeScript", /\btypescript\b/i], ["Angular", /\bangular\b/i], ["Vue", /\bvue(\.?js)?\b/i], ["Next.js", /\bnext\.?js\b/i], ["Redis", /\bredis\b/i], ["Kafka", /\bkafka\b/i],
  ["GraphQL", /\bgraphql\b/i], ["Go", /\bgolang\b/i], ["Rust", /\brust\b/i], ["C++", /\bc\+\+/i], ["C#", /\bc#|\.net\b/i], ["Django", /\bdjango\b/i], ["Flask", /\bflask\b/i],
  ["Terraform", /\bterraform\b/i], ["CI/CD", /\bci\s*\/\s*cd\b|\bjenkins\b|\bgithub actions\b/i], ["MySQL", /\bmysql\b/i], ["TensorFlow", /\btensorflow\b/i], ["PyTorch", /\bpytorch\b/i],
  ["Kotlin", /\bkotlin\b/i], ["Swift", /\bswift\b/i], ["Ruby", /\bruby\b/i], ["Linux", /\blinux\b/i], ["Microservices", /\bmicro-?services?\b/i],
];
// Not on the one-page résumé, but used in projects on this site.
const beyond: Record<string, string> = {
  TypeScript: "NOTtEodo, Detecto, PexVeth and others", "Next.js": "NOTtEodo and LeKnowde", Redis: "Mountaineer Mallu", Go: "LeKnowde", Rust: "PexVeth", Flask: "AquaSentinel", Kotlin: "FS1 X",
};
const samples: [string, string][] = [
  ["Backend engineer", "Graduate backend engineer. You will design REST APIs in Java and Spring Boot or Node.js, work with PostgreSQL and MongoDB, handle authentication and role-based access, write unit tests, and ship with Docker and Git in Agile sprints. AWS is a plus."],
  ["Full stack developer", "Junior full stack developer. React on the front, Node.js and Express behind it, MongoDB for data. You care about UI/UX, take part in code reviews and have built real-time features. TypeScript and CI/CD are nice to have."],
  ["AI engineer", "Entry-level AI engineer. Build LLM features in Python: RAG pipelines, prompt engineering, embeddings and semantic search, exposed through REST APIs. Experience with PyTorch or Kubernetes helps."],
];

const projects: { source: Source; id: number; role: string; stack: string; demo: Project["demo"]; points: string[] }[] = [
  {
    source: "SMRIDGE", id: 0, role: "Team co-lead, AI and backend", stack: "Flutter, React, Node.js, ESP32, Groq API", demo: "https://smridge.vercel.app",
    points: ["Owned the backend and AI architecture in a team of four, and designed a 7-endpoint REST API secured with JWT.", "Put a 3-model Llama fallback chain inside a RAG pipeline for recipe suggestions, grounded on OpenFoodFacts (300K+ items).", "Built a real-time Socket.IO dashboard for 4 sensor streams: temperature, humidity, gas and weight."],
  },
  {
    source: "Job Portal", id: 1, role: "Lead developer", stack: "React, Node.js, Express, MongoDB, JWT, Groq API", demo: "https://job-portal07-l6kl.vercel.app",
    points: ["Owned the backend and role-based access for admins, employers and job seekers.", "Built job matching, a résumé optimizer, a cover-letter generator and a career-coach chatbot.", "Developed an employer copilot with candidate insights and semantic search, and real-time interview scheduling."],
  },
  {
    source: "VoltIQ", id: 2, role: "Individual project", stack: "Java, Spring Boot, React, PostgreSQL, JWT", demo: "https://volt-iq-three.vercel.app",
    points: ["Built a full-stack platform for appliance-level electricity monitoring, with JWT authentication.", "Made the interactive dashboards, live usage charts and automated reports."],
  },
];

const groups = [...new Set(skills.map((s) => s.group))];
const education = [
  ["B.Tech, Computer Science and Engineering", "Viswajyothi College of Engineering and Technology", "2023 – 2027. CGPA 7.8"],
  ["Class XII, CBSE", "Carmel CMI Public School, Vazhakulam", "2023. 85.4%"],
  ["Class X, CBSE", "Holy Trinity School, Palakkad", "2021. 91.6%"],
];
const certificates = [
  ["Cognizant SkillSpring, 7 certifications", "Agentic AI, Generative AI, Modern AI, Prompt Engineering, Agile, React, GitHub Copilot"],
  ["Data Science with Python", "SkillUp by Simplilearn, 2023"],
  ["Full Stack Web Development Training", "ICT Academy of Kerala, 2025"],
];

export default function Resume({ launch }: { launch: Launch }) {
  const [job, setJob] = useState(""),
    [picked, pick] = useState<string | null>(null),
    [copied, setCopied] = useState("");
  const box = useRef<HTMLTextAreaElement>(null),
    sheet = useRef<HTMLElement>(null);
  const match = useMemo(() => {
    if (job.trim().length < 3) return null;
    return { have: skills.filter((s) => s.find.test(job)), lack: missing.filter(([, find]) => find.test(job)).map(([n]) => n) };
  }, [job]);
  const chosen = skills.find((s) => s.name === picked);
  const lit = chosen ? [chosen] : (match?.have ?? []);
  const pen = lit.length ? new RegExp(lit.map((s) => `(?:${s.find.source})`).join("|"), "gi") : null;
  /** Runs the highlighter over every phrase the chosen skills cover. */
  const ink = (text: string) => {
    if (!pen) return text;
    const out = [];
    let at = 0;
    for (const hit of text.matchAll(pen)) {
      // A lone capital C is the language; a lower-case one is just a letter.
      if (hit[0] === "c") continue;
      out.push(<Fragment key={at}>{text.slice(at, hit.index)}</Fragment>, <mark key={`m${hit.index}`}>{hit[0]}</mark>);
      at = hit.index + hit[0].length;
    }
    return [...out, text.slice(at)];
  };
  // The strokes follow each other down the page, and a picked skill brings its first mark into view.
  useEffect(() => {
    const marks = [...(sheet.current?.querySelectorAll<HTMLElement>("mark") ?? [])];
    marks.forEach((m, i) => m.style.setProperty("--wait", `${Math.min(i * 45, 900)}ms`));
  }, [job, picked]);
  function show(name: string) {
    const next = picked === name ? null : name;
    pick(next);
    if (next)
      requestAnimationFrame(() =>
        sheet.current?.querySelector(".cvMain mark, .cvAside p mark, .cvSkills [aria-pressed=true]")?.scrollIntoView({
          block: "center",
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        }),
      );
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(profile.email);
      setCopied("Email copied");
    } catch {
      setCopied(profile.email);
    }
  }
  const used = (s: Skill) => `${s.used.map(([source, note]) => `${source}: ${note}`).join(". ")}.`;
  const total = match ? match.have.length + match.lack.length : 0;
  return (
    <div className="cv">
      <article className="cvSheet" ref={sheet} aria-label="Résumé">
        <header>
          <h2>Allen Francis</h2>
          <p className="cvRole">Full-stack and AI developer, strongest on the backend</p>
          <p className="cvWhere">
            <span>Muvattupuzha, Kerala, India</span>
            <a href={`mailto:${profile.email}`}>{profile.email}</a>
            {profile.links.map((l) => (
              <a key={l.label} href={l.href} target="_blank" rel="noreferrer">
                {l.label}
              </a>
            ))}
          </p>
        </header>
        <div className="cvMain">
          <p className="cvLead">
            {ink("Final-year computer science student who builds full-stack and AI software, and owns the backend. Available for a full-time role in 2027.")}
          </p>
          <section aria-label="Projects">
            <h3>Projects</h3>
            {projects.map((p) => (
              <div className="cvItem" key={p.source}>
                <h4>{p.source}</h4>
                <p className="cvMeta">{ink(p.role)}</p>
                <ul>
                  {p.points.map((t) => (
                    <li key={t}>{ink(t)}</li>
                  ))}
                </ul>
                <p className="cvStack">{ink(p.stack)}</p>
                <div className="cvLinks">
                  <button onClick={() => launch("work", p.id)}>Case study</button>
                  <button onClick={() => launch("work", p.id, 1)}>Try the demo</button>
                  <a href={p.demo} target="_blank" rel="noreferrer">
                    Live site <Icon name="external" size={13} />
                  </a>
                </div>
              </div>
            ))}
          </section>
          <section aria-label="Experience">
            <h3>Experience</h3>
            <div className="cvItem">
              <h4>Full Stack Development Intern</h4>
              <p className="cvMeta">ICT Academy of Kerala, June to July 2025</p>
              <ul>
                <li>{ink("Built full-stack applications with React, Node.js, Express and MongoDB in structured Agile sprints.")}</li>
                <li>{ink("Took part in code reviews and practiced component architecture, state management and REST API development.")}</li>
              </ul>
            </div>
          </section>
        </div>
        <div className="cvAside">
          <section aria-label="Skills">
            <h3>Skills</h3>
            <p className="cvHint">Select one to find it on the page.</p>
            <dl className="cvSkills">
              {groups.map((group) => (
                <div key={group}>
                  <dt>{group}</dt>
                  <dd>
                    {skills
                      .filter((s) => s.group === group)
                      .map((s) => (
                        <button key={s.name} aria-pressed={picked === s.name} onClick={() => show(s.name)}>
                          {lit.includes(s) ? <mark>{s.name}</mark> : s.name}
                        </button>
                      ))}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
          <section aria-label="Education">
            <h3>Education</h3>
            {education.map(([what, where, when]) => (
              <div className="cvSmall" key={what}>
                <h4>{what}</h4>
                <p>{where}</p>
                <p>{when}</p>
              </div>
            ))}
          </section>
          <section aria-label="Certifications">
            <h3>Certifications</h3>
            {certificates.map(([what, more]) => (
              <div className="cvSmall" key={what}>
                <h4>{ink(what)}</h4>
                <p>{ink(more)}</p>
              </div>
            ))}
          </section>
          <section aria-label="Achievements">
            <h3>On the track</h3>
            <div className="cvSmall">
              <h4>Silver medal, 4 × 100 m relay</h4>
              <p>CBSE Cluster State Athletics Meet</p>
            </div>
          </section>
        </div>
      </article>

      <aside className="cvDesk">
        <div className="cvActions">
          <a className="primary" href={`mailto:${profile.email}?subject=${encodeURIComponent("A role for you, Allen")}`}>
            Email Allen <Icon name="right" />
          </a>
          <a className="plain" download href={profile.resume}>
            <Icon name="down" /> PDF
          </a>
          <button className="plain" onClick={copy}>
            <Icon name="copy" /> <span role="status">{copied || "Copy email"}</span>
          </button>
        </div>
        <section className="cvMatch" aria-label="Match a job description">
          <h3>Hiring? Mark up my résumé.</h3>
          <p>Paste a job description and I’ll highlight what you asked for. Nothing you paste leaves this page.</p>
          <textarea
            ref={box}
            value={job}
            rows={5}
            aria-label="Job description"
            placeholder="We are looking for a graduate engineer who…"
            onChange={(e) => {
              setJob(e.target.value);
              pick(null);
            }}
          />
          <div className="cvSamples">
            <span>Or try</span>
            {samples.map(([name, text]) => (
              <button key={name} aria-pressed={job === text} onClick={() => (setJob(text), pick(null))}>
                {name}
              </button>
            ))}
            {job && (
              <button
                className="clear"
                onClick={() => {
                  setJob("");
                  pick(null);
                  box.current?.focus();
                }}
              >
                Clear
              </button>
            )}
          </div>
          <div aria-live="polite">
            {match && !total && (
              <p className="cvNone">I can’t find a technology I recognise in that. Try pasting the requirements section.</p>
            )}
            {match && total > 0 && (
              <>
                <p className="cvResult">
                  <b>
                    {match.have.length} of {total}
                  </b>{" "}
                  requirements I recognise are on my résumé.
                </p>
                <div className="cvMeter" aria-hidden="true">
                  {Array.from({ length: total }, (_, i) => (
                    <i key={i} className={i < match.have.length ? "on" : ""} style={{ transitionDelay: `${i * 40}ms` }} />
                  ))}
                </div>
                <ul className="cvEvidence">
                  {match.have.map((s) => (
                    <li key={s.name}>
                      <button aria-pressed={picked === s.name} onClick={() => show(s.name)}>
                        <b>{s.name}</b>
                        <span>{used(s)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
                {match.lack.some((n) => beyond[n]) && (
                  <p className="cvLack">
                    <b>Not on this page, but in my projects:</b>{" "}
                    {match.lack.filter((n) => beyond[n]).map((n) => `${n} (${beyond[n]})`).join(", ")}.
                  </p>
                )}
                {match.lack.some((n) => !beyond[n]) && (
                  <p className="cvLack">
                    <b>Not on my résumé yet:</b> {match.lack.filter((n) => !beyond[n]).join(", ")}.
                  </p>
                )}
              </>
            )}
          </div>
        </section>
        <p className={`cvProof ${chosen ? "on" : ""}`} role="status">
          {chosen && (
            <>
              <b>{chosen.name}.</b> {used(chosen)}
            </>
          )}
        </p>
      </aside>
    </div>
  );
}
