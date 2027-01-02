import { Modal, useSystem } from "./System";
import type { Launch } from "./Apps";
import { Icon } from "./ui";
import { ControlIcon } from "./AppIcon";
import { cover, projects } from "./content";

export default function Explore({
  launch,
  close,
  controls,
  phoneView,
}: {
  launch: Launch;
  close: () => void;
  controls: () => void;
  phoneView?: () => void;
}) {
  const s = useSystem();
  return (
    <Modal name="Explore AllenOS" className="explorePanel" close={close}>
      <section>
        <header>
          <h2>Explore AllenOS</h2>
          <button aria-label="Close explorer" onClick={close}>
            <Icon name="close" />
          </button>
        </header>
        <h3>Interactive projects</h3>
        <div className="demoLinks">
          {projects.slice(0, 3).map((p, i) => (
            <button key={p.id} onClick={() => launch("work", i, 1)}>
              <img src={cover(i)} alt="" />
              <b>{p.name}</b>
              <span>{["Sensors & AI fallback", "Switch user roles", "Energy reports"][i]}</span>
            </button>
          ))}
        </div>
        <button className="architectureLink" onClick={() => launch("work", -1)}>
          <Icon name="play" />
          See all {projects.length} projects <Icon name="right" />
        </button>
        <button className="architectureLink" onClick={() => launch("work", 0, 2)}>
          <Icon name="core" />
          Rotate SMRIDGE architecture <Icon name="right" />
        </button>
        <h3>Apps & experiences</h3>
        <div className="launchGrid">
          <button onClick={() => s.watch()}>
            <Icon name="play" />
            Watch the film
          </button>
          <button onClick={s.replay}>
            <Icon name="reset" />
            Replay laptop intro
          </button>
          <button onClick={s.lock}>
            <Lock />
            Lock screen
          </button>
          <button onClick={() => launch("skills")}>
            <TerminalIcon />
            Developer workspace
          </button>
          <button onClick={s.game}>
            <Icon name="play" />
            Coding game
          </button>
          <button onClick={s.search}>
            <ControlIcon name="search" />
            Spotlight search
          </button>
          <button onClick={s.overview}>
            <Icon name="core" />
            Mission Control
          </button>
          <button onClick={controls}>
            <ControlIcon name="controls" />
            Control Center
          </button>
          <button onClick={() => launch("settings")}>
            <Grid />
            Widgets & wallpaper
          </button>
          <button onClick={s.tour}>
            <Icon name="play" />
            Guided story
          </button>
          {phoneView ? (
            <button onClick={phoneView}>
              <Phone />
              Try phone view
            </button>
          ) : (
            <button onClick={s.home}>
              <Grid />
              Home screen
            </button>
          )}
        </div>
        <p>
          {s.phone
            ? "Swipe between Home pages. Swipe down on an app title to minimize it."
            : "Drag a title bar to either screen edge to snap. Double-click to maximize, or drag a corner to resize. Move over the dock to magnify icons and over the mascot to see it react."}
        </p>
      </section>
    </Modal>
  );
}
function Grid() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
    >
      {[3, 14].flatMap((x) =>
        [3, 14].map((y) => <rect key={`${x}-${y}`} x={x} y={y} width="7" height="7" rx="2" />),
      )}
    </svg>
  );
}
function Phone() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
    >
      <rect x="5" y="2" width="14" height="20" rx="3" />
      <path d="M10 18h4" />
    </svg>
  );
}
function Lock() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
    >
      <rect x="4" y="10" width="16" height="12" rx="3" />
      <path d="M7 10V7a5 5 0 0110 0v3M12 14v4" />
    </svg>
  );
}
function TerminalIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <path d="m3 5 7 7-7 7m9 0h9" />
    </svg>
  );
}
