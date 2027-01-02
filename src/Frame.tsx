import { useEffect, useRef, useState, type PointerEvent } from "react";
import { AppIcon } from "./AppIcon";
import AppContent, { apps, type AppProps } from "./Apps";
import { useSystem } from "./System";
import { Icon } from "./ui";

type Bounds = { x: number; y: number; width: number; height: number };
type WindowProps = AppProps & {
  front: boolean;
  hidden: boolean;
  focus: () => void;
  close: () => void;
  minimize: () => void;
  max: boolean;
  resize: () => void;
  order: number;
  overview: boolean;
  select: () => void;
  total: number;
  save: { bounds?: Bounds };
};
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
export default function WindowFrame(props: WindowProps) {
  const {
    id,
    front,
    hidden,
    focus,
    close,
    minimize,
    resize,
    max,
    order,
    overview,
    select,
    total,
    save,
  } = props;
  const s = useSystem(),
    frame = useRef<HTMLElement>(null);
  const [bounds, set] = useState<Bounds | undefined>(save.bounds);
  const action = useRef<{ x: number; y: number; edge: string; base: Bounds } | null>(null);
  const [snap, show] = useState("");
  const touch = useRef<number | null>(null);
  function change(b?: Bounds) {
    save.bounds = b;
    set(b);
  }
  function start(e: PointerEvent<HTMLElement>, edge: string) {
    if (s.phone) {
      if (!(e.target as HTMLElement).closest("button")) {
        touch.current = e.clientY;
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      return;
    }
    if (max || overview || e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
    const n = frame.current!;
    action.current = {
      x: e.clientX,
      y: e.clientY,
      edge,
      base: { x: n.offsetLeft, y: n.offsetTop, width: n.offsetWidth, height: n.offsetHeight },
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent<HTMLElement>) {
    if (!action.current || !frame.current) return;
    const { base: b, x, y, edge } = action.current,
      parent = frame.current.parentElement!;
    const w = parent.clientWidth,
      h = parent.clientHeight,
      dx = e.clientX - x,
      dy = e.clientY - y;
    if (!edge) {
      show(e.clientX < 22 ? "left" : e.clientX > window.innerWidth - 22 ? "right" : "");
      change({ ...b, x: clamp(b.x + dx, 0, w - b.width), y: clamp(b.y + dy, 0, h - b.height) });
      return;
    }
    const left = edge.includes("w") ? clamp(b.x + dx, 0, b.x + b.width - 350) : b.x;
    const top = edge.includes("n") ? clamp(b.y + dy, 0, b.y + b.height - 260) : b.y;
    const right = edge.includes("e") ? clamp(b.x + b.width + dx, b.x + 350, w) : b.x + b.width;
    const bottom = edge.includes("s") ? clamp(b.y + b.height + dy, b.y + 260, h) : b.y + b.height;
    change({ x: left, y: top, width: right - left, height: bottom - top });
  }
  function end(e: PointerEvent<HTMLElement>) {
    if (s.phone && touch.current !== null && e.clientY - touch.current > 58) minimize();
    touch.current = null;
    if (action.current && snap) {
      const p = frame.current!.parentElement!;
      change({
        x: snap === "left" ? 4 : p.clientWidth / 2 + 3,
        y: 4,
        width: p.clientWidth / 2 - 7,
        height: p.clientHeight - 8,
      });
    }
    action.current = null;
    show("");
  }
  useEffect(() => {
    const reset = () => change();
    window.addEventListener("resize", reset);
    return () => window.removeEventListener("resize", reset);
  }, []);
  useEffect(() => {
    if (front && !hidden && !overview) frame.current?.focus({ preventScroll: true });
  }, [front, hidden, overview]);
  // A window grows out of its key in the dock, the way minimizing sends it back.
  useEffect(() => {
    const node = frame.current,
      key = document.querySelector(`[data-dock="${id}"]`)?.getBoundingClientRect();
    if (hidden || !node || s.reduced || s.phone || !key) return;
    const at = node.getBoundingClientRect();
    node.animate(
      [
        { transform: `translate(${key.x + key.width / 2 - at.x - at.width / 2}px,${key.y - at.y - at.height / 2}px) scale(.08)`, opacity: 0 },
        { opacity: 1, offset: 0.35 },
        { transform: "none", opacity: 1 },
      ],
      { duration: 460, easing: "cubic-bezier(.2,.9,.25,1)" },
    );
  }, [hidden]);
  const cols = total === 1 ? 1 : s.phone ? 2 : total <= 4 ? 2 : 3,
    rows = Math.ceil(total / cols),
    scale = Math.min(0.75, 1 / cols, 1 / rows) * 0.94;
  const position = overview
    ? {
        width: "100%",
        height: "100%",
        minHeight: 0,
        maxHeight: "none",
        left: `${(((order % cols) + 0.5) / cols - 0.5) * 100}%`,
        top: `${((Math.floor(order / cols) + 0.5) / rows - 0.5) * 100}%`,
        transform: `scale(${scale})`,
      }
    : bounds && !max && !s.phone
      ? {
          left: bounds.x,
          top: bounds.y,
          width: bounds.width,
          height: bounds.height,
          minHeight: 0,
          maxHeight: "none",
        }
      : {};
  return (
    <>
      {snap && <div className={`snap ${snap}`} />}
      <section
        data-frame={id}
        className={`window win-${id} ${front ? "front" : ""} ${max && !overview ? "max" : ""} ${overview ? "preview" : ""}`}
        style={{ zIndex: order + 2, ...position }}
        ref={frame}
        tabIndex={-1}
        onPointerDownCapture={() => {
          if (!overview) focus();
        }}
        onFocus={(e) => {
          if (!overview && e.target !== frame.current) focus();
        }}
        hidden={!overview && hidden}
        aria-label={apps[id]}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={() => {
          touch.current = null;
          action.current = null;
          show("");
        }}
      >
        <div
          className="titleBar"
          inert={overview}
          onPointerDown={(e) => start(e, "")}
          onDoubleClick={(e) => {
            if (!s.phone && !(e.target as HTMLElement).closest("button")) resize();
          }}
        >
          {s.phone ? (
            <button className="phoneBack" onClick={s.home}>
              <Icon name="left" />
              Home
            </button>
          ) : (
            <div className="lights">
              {(["Close", "Minimize", "Maximize"] as const).map((label, i) => (
                <button
                  key={label}
                  title={max && i === 2 ? "Restore" : label}
                  aria-label={`${max && i === 2 ? "Restore" : label} ${apps[id]}`}
                  onClick={[close, minimize, resize][i]}
                >
                  <Icon name={(["close", "minus", max ? "restore" : "square"] as const)[i]} size={17} />
                </button>
              ))}
            </div>
          )}
          <strong>{apps[id]}</strong>
          {s.phone && (
            <button className="expand" onClick={close} aria-label="Close app">
              <Icon name="close" />
            </button>
          )}
        </div>
        <div className="windowContent" inert={overview}>
          <AppContent {...props} />
        </div>
        {overview ? (
          <button className="previewSelect" onClick={select}>
            <span>
              <AppIcon name={id} />
              {apps[id]}
            </span>
          </button>
        ) : (
          !s.phone &&
          !max &&
          ["n", "s", "e", "w", "ne", "se", "sw", "nw"].map((edge) => (
            <div className={`grip ${edge}`} key={edge} onPointerDown={(e) => start(e, edge)} />
          ))
        )}
      </section>
    </>
  );
}
