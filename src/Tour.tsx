import { useState, useRef } from "react";
import { Modal, useSystem } from "./System";
import { cover, profile, projects } from "./content";
import { AppIcon } from "./AppIcon";
import { Icon } from "./ui";
import Opening from "./Opening";
import { wallImage } from "./Wallpaper";
import { apps, Contact, type AppId, type Launch } from "./Apps";

const chapters: { app: AppId; label: string; title: string; text: string }[] = [
  {
    app: "about",
    label: "Hello",
    title: "Inside my world.",
    text: "I’m Allen Francis, a computer science student in Kerala. Let me show you what I’ve been building, from fridge sensors to AI that reads codebases.",
  },
  {
    app: "journey",
    label: "2023 — 2027",
    title: "Computer science in Kerala.",
    text: `I’m in my final year of B.Tech Computer Science and Engineering at ${profile.college}, with a minor in Electronics and Communication. I’m drawn to the parts of an application that connect the screen to the data behind it.`,
  },
  {
    app: "skills",
    label: "June — July 2025",
    title: "ICT Academy of Kerala.",
    text: "As a full-stack development intern, I worked in Agile sprints and took part in code reviews. I built applications with React, Node.js, Express and MongoDB.",
  },
  ...projects.slice(0, 3).map((p) => ({
    app: "work" as const,
    label: p.type,
    title: p.name,
    text: p.study!.contribution + " " + p.study!.decision,
  })),
  {
    app: "about",
    label: "Off the keyboard",
    title: "Passing the baton.",
    text: "I earned a silver medal in the 4 × 100 m relay at the CBSE Cluster State Athletics Meet. I’m president of KCYM at St. George Forane Church, Vazhakulam, and I co-led event design for the Tech Fest 2026 Treasure Hunt.",
  },
  { app: "contact", label: "Contact", title: "Let’s talk.", text: "" },
];
export default function Story({ launch, close }: { launch: Launch; close: () => void }) {
  const s = useSystem(),
    swipe = useRef(0),
    scroll = useRef<HTMLDivElement>(null),
    [index, set] = useState(0),
    [ending, end] = useState(false);
  function atEnd(node: HTMLElement) {
    const article = node.lastElementChild?.querySelector("article");
    return (
      node.scrollTop + node.clientHeight >= node.scrollHeight - 1 &&
      !!article &&
      article.scrollTop + article.clientHeight >= article.scrollHeight - 2
    );
  }
  function go(i: number) {
    if (i >= chapters.length) {
      end(true);
      return;
    }
    scroll.current?.scrollTo({
      top: i * scroll.current.clientHeight,
      behavior: s.reduced ? "instant" : "smooth",
    });
  }
  if (ending)
    return (
      <Opening reverse reduced={s.reduced} finish={close}>
        <div className="finale">
          <h2>Thanks for visiting.</h2>
          <nav>
            <a href={"mailto:" + profile.email}>Contact me</a>
            <button onClick={() => launch("work", -1)}>Explore work</button>
            <button onClick={s.home}>Desktop</button>
          </nav>
        </div>
      </Opening>
    );
  return (
    <Modal close={close} name="Inside my world" className="tour">
      <div className="wall backdrop" style={{ backgroundImage: `url(${wallImage(s.wall, s.dark)})` }} />
      <div
        className="tourInner"
        onKeyDown={(e) => {
          if (["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"].includes(e.key)) {
            e.preventDefault();
            go(index + (["ArrowRight", "ArrowDown"].includes(e.key) ? 1 : -1));
          }
        }}
      >
        <header>
          <b>
            AllenOS <span>/ Inside my world</span>
          </b>
          <button onClick={close}>
            Exit story <Icon name="close" />
          </button>
        </header>
        <div
          className="reel"
          onWheel={(e) => {
            if (index === 7 && e.deltaY > 12 && atEnd(e.currentTarget)) end(true);
          }}
          onTouchStart={(e) => {
            swipe.current = atEnd(e.currentTarget) ? e.touches[0].clientY : 0;
          }}
          onTouchEnd={(e) => {
            if (index === 7 && swipe.current - e.changedTouches[0].clientY > 68) end(true);
          }}
          tabIndex={0}
          ref={scroll}
          onScroll={(e) =>
            set(Math.round(e.currentTarget.scrollTop / e.currentTarget.clientHeight))
          }
        >
          {chapters.map(({ app, label, title, text }, i) => (
            <div key={title} className="chapter">
              <article className={i === index ? "present" : ""} inert={i !== index}>
                <header>
                  <i />
                  {apps[app]}
                </header>
                {i === 7 ? (
                  <Contact />
                ) : (
                  <div className="spread">
                    <div>
                      <small>{label}</small>
                      <h2>{title}</h2>
                      <p>{text}</p>
                      <button
                        className="primary"
                        onClick={() =>
                          i === 0 ? go(1) : launch(app, app === "work" ? i - 3 : undefined)
                        }
                      >
                        {i === 0
                          ? "Start scrolling"
                          : app === "work"
                            ? "Open case study"
                            : `Explore ${apps[app]}`}{" "}
                        <Icon name={i === 0 ? "down" : "right"} />
                      </button>
                    </div>
                    {app === "work" ? (
                      <img
                        className="tourPhoto"
                        src={cover(i - 3)}
                        alt=""
                      />
                    ) : i === 0 ? (
                      <img src={`${import.meta.env.BASE_URL}robot.webp`} alt="" />
                    ) : (
                      <div className="tourArt">
                        <AppIcon name={app} />
                        <strong>{["", "B.Tech", "MERN", "", "", "", "4 × 100 m"][i]}</strong>
                      </div>
                    )}
                  </div>
                )}
              </article>
            </div>
          ))}
        </div>
        <footer>
          <button disabled={!index} aria-label="Previous chapter" onClick={() => go(index - 1)}>
            <Icon name="left" />
          </button>
          <nav>
            {chapters.map((c, i) => (
              <button
                aria-label={c.title}
                key={c.title}
                aria-current={i === index}
                onClick={() => go(i)}
              >
                <i />
              </button>
            ))}
          </nav>
          <span>0{index + 1} / 08</span>
          <button onClick={() => go(index + 1)}>
            {index === 7 ? "Finish" : "Next"}
            <Icon name="right" />
          </button>
        </footer>
      </div>
    </Modal>
  );
}
const levels = [
  ["2 + 3 * 4", "20", "14", "24", 1],
  ["[2, 4, 8][1]", "2", "8", "4", 2],
  ['[1,2,3].map(n => n*2).join("")', "246", "123", "6", 0],
  ["[3,7,9].filter(x => x > 5).length", "2", "3", "1", 0],
] as const;
export function Arcade({ close }: { close: () => void }) {
  const [round, set] = useState(0),
    [miss, error] = useState(false),
    s = useSystem(),
    level = levels[round];
  return (
    <Modal close={close} name="Output arcade" className="arcade">
      <div>
        <button onClick={close} aria-label="Close game">
          <Icon name="close" />
        </button>
        <small>AllenOS / Output arcade</small>
        {level ? (
          <>
            <h2>Predict the output.</h2>
            <p>
              JavaScript · {round + 1} of {levels.length}
            </p>
            <pre>{level[0]}</pre>
            {level.slice(1, 4).map((item, i) => (
              <button
                className="primary"
                key={item}
                onClick={() => {
                  error(i !== level[4]);
                  if (i === level[4]) {
                    set(round + 1);
                    if (round + 1 === levels.length) s.unlock();
                  }
                }}
              >
                {item}
              </button>
            ))}
            <p role="status">{miss ? "Not quite. Try again." : ""}</p>
          </>
        ) : (
          <>
            <h2>Sunset unlocked.</h2>
            <p>Your new wallpaper is available in Settings.</p>
            <button className="primary" onClick={s.home}>
              Show desktop
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}
