import { useEffect, useRef, useState } from "react";
import { certificates, cover, education, interests, internship, leadership, profile, projects, skills } from "./content";
import { Modal } from "./System";
import { Icon } from "./ui";
import "./vault.css";

const pdf = `${import.meta.env.BASE_URL}uncut/Allen-Francis-CV.pdf`;
/** The full CV as one long strip of film. Reached only from Terminal, or with the private link. */
export default function Vault({ close }: { close: () => void }) {
  const reel = useRef<HTMLDivElement>(null),
    time = useRef<HTMLElement>(null),
    [copied, say] = useState("");
  // The footage counter: how far along the strip you are, in film time at 24 frames a second.
  useEffect(() => {
    const node = reel.current!;
    node.focus();
    const count = () => {
      const f = Math.round(node.scrollTop / 9),
        two = (n: number) => String(n).padStart(2, "0");
      time.current!.textContent = `${two(Math.floor(f / 1440))}:${two(Math.floor(f / 24) % 60)}:${two(f % 24)}`;
    };
    // Frames light up as they reach the gate.
    const gate = new IntersectionObserver(
      (seen) => seen.forEach((e) => e.isIntersecting && e.target.classList.add("lit")),
      { root: node, rootMargin: "0px 0px -18% 0px" },
    );
    node.querySelectorAll(".shot").forEach((n) => gate.observe(n));
    node.addEventListener("scroll", count, { passive: true });
    count();
    return () => {
      gate.disconnect();
      node.removeEventListener("scroll", count);
    };
  }, []);
  async function share() {
    const link = `${location.origin}${location.pathname}#uncut`;
    try {
      await navigator.clipboard.writeText(link);
      say("Link copied");
    } catch {
      say(link);
    }
  }
  return (
    <Modal name="Curriculum vitae" className="vault" close={close}>
      <header>
        <b>Uncut</b>
        <i ref={time} aria-hidden="true" />
        <a href={pdf} download>
          <Icon name="down" size={17} /> CV as PDF
        </a>
        <button onClick={share}>
          <Icon name="copy" size={17} /> <span role="status">{copied || "Copy private link"}</span>
        </button>
        <button onClick={close} aria-label="Close the CV">
          <Icon name="close" />
        </button>
      </header>
      <div className="strip35" ref={reel} tabIndex={0}>
        <div className="leader">
          <h1>{profile.name}</h1>
          <p>
            The short résumé is in the other room. This is every foot of film: {projects.length} projects, what each
            one is made of, and how far along it is.
          </p>
          <p className="where">
            {profile.place}
            <a href={`mailto:${profile.email}`}>{profile.email}</a>
            {profile.links.map((l) => (
              <a key={l.label} href={l.href} target="_blank" rel="noreferrer">
                {l.label}
              </a>
            ))}
          </p>
        </div>
        <section className="shot text">
          <h2>Profile</h2>
          <p className="big">
            Final-year B.Tech Computer Science and Engineering student, 2027 batch, with a minor in Electronics and
            Communication Engineering. I build full-stack applications, AI-enabled products, backend services and
            IoT-connected systems.
          </p>
          <p>
            I’ve worked across Java, Python, JavaScript, TypeScript and Dart, on API development, database-backed
            applications, real-time features and LLM integration. I enjoy taking an idea from concept through
            architecture to something that runs, and improving it step by step. I’m looking for an entry-level software
            engineering role.
          </p>
        </section>
        <section className="shot text">
          <h2>Skills</h2>
          <dl>
            {skills.map(([group, list]) => (
              <div key={group}>
                <dt>{group}</dt>
                <dd>{list}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="shot text">
          <h2>Experience</h2>
          <h3>{internship.title}</h3>
          <p>
            {internship.place}, {internship.when}
          </p>
          <ul>
            {internship.points.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>
        {projects.map((p, i) => (
          <article className="shot" key={p.id}>
            <img src={cover(i)} alt="" loading="lazy" width="1280" height="720" />
            <div>
              <h2>{p.name}</h2>
              <p className="kind">
                {[p.type, p.role].filter(Boolean).join(". ")}. <b>{p.status}</b>
              </p>
              <p>{p.about}</p>
              <ul>
                {p.parts.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
            <dl>
              {p.stack.map(([group, list]) => (
                <div key={group}>
                  <dt>{group}</dt>
                  <dd>{list}</dd>
                </div>
              ))}
              <div className="links">
                {p.code.map((c) => (
                  <a key={c.href} href={c.href} target="_blank" rel="noreferrer">
                    {c.label}
                  </a>
                ))}
                {p.demo && (
                  <a href={p.demo} target="_blank" rel="noreferrer">
                    Live site
                  </a>
                )}
              </div>
            </dl>
          </article>
        ))}
        <section className="shot text">
          <h2>Education</h2>
          <dl>
            {education.map(([when, what, where, mark], i) => (
              <div key={what}>
                <dt>{when}</dt>
                <dd>
                  <b>{what}</b>
                  {where}. {mark}.{i ? "" : ` ${profile.university}. Minor in Electronics and Communication Engineering.`}
                </dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="shot text">
          <h2>Certificates</h2>
          <dl>
            {certificates.map(([what, from]) => (
              <div key={what}>
                <dt>{from}</dt>
                <dd>{what}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="shot text">
          <h2>Off the clock</h2>
          <dl>
            {[...leadership, ...interests].map(([what, more]) => (
              <div key={what}>
                <dt>{what}</dt>
                <dd>{more}</dd>
              </div>
            ))}
          </dl>
        </section>
        <div className="leader end">
          <h1>That’s everything.</h1>
          <p className="where">
            <a href={`mailto:${profile.email}?subject=${encodeURIComponent("I found the uncut reel")}`}>Email Allen</a>
            <a href={pdf} download>
              Keep the PDF
            </a>
          </p>
        </div>
      </div>
    </Modal>
  );
}
