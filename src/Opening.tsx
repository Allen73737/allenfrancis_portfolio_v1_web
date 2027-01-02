import { motion, useMotionValue, useTransform } from "motion/react";
import { useCallback, lazy, Suspense, useEffect, useState, useRef } from "react";
import type { ReactNode } from "react";
import { Icon, SceneBoundary, use3D } from "./ui";
const Scene = lazy(() => import("./Scenes"));
export const markPath =
  "M0 34 21 2h9l2 32H22l-.1-6h-9L9 34zm17-13h5l-.3-8zM36 2H61l-3.5 7H42l-2 5h14l-3.5 7H38l-4 13H25z";
export function Mark() {
  return (
    <svg
      className="mark"
      aria-hidden="true"
      viewBox="0 0 61 36"
      width="58"
      height="36"
      fill="currentColor"
    >
      <path fillRule="evenodd" d={markPath} />
    </svg>
  );
}
function chord(context: AudioContext, notes: number[]) {
  notes.forEach((frequency, i) => {
    const oscillator = context.createOscillator(),
      gain = context.createGain(),
      at = context.currentTime + i * 0.085;
    oscillator.frequency.value = frequency;
    oscillator.type = "sine";
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.049, at + 0.045);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.1);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(at);
    oscillator.stop(at + 1.2);
  });
}
export default function Opening({
  finish,
  skip = finish,
  reduced,
  children,
  reverse = false,
}: {
  children?: ReactNode;
  reverse?: boolean;
  finish: () => void;
  skip?: () => void;
  reduced: boolean;
}) {
  const p = useMotionValue(reverse ? 1 : 0),
    modal = useRef<HTMLDialogElement>(null);
  const [failed, fail] = useState(false),
    [count, setCount] = useState(0);
  const enabled = use3D(reduced) && !failed;
  const ready = useRef(false);
  const onReady = useCallback(() => {
      ready.current = true;
    }, []),
    onFail = useCallback(() => fail(true), []);
  const audio = useRef<AudioContext | null>(null),
    [sound, setSound] = useState(false);
  function toggleSound() {
    if (audio.current) {
      void audio.current.close();
      audio.current = null;
      setSound(false);
      return;
    }
    const context = new AudioContext();
    audio.current = context;
    void context.resume();
    chord(context, [293.66, 440]);
    setSound(true);
  }
  useEffect(() => {
    const node = modal.current!;
    node.showModal();
    let frame = 0,
      last = 0,
      time = 0;
    function tick(now: number) {
      if (!document.hidden && last) time += Math.min(now - last, 120);
      last = now;
      // Settle on one renderer before the lid starts moving.
      if (!reduced && !ready.current) {
        if (time < 650) {
          frame = requestAnimationFrame(tick);
          return;
        }
        ready.current = true;
        fail(true);
      }
      const progress = Math.min(
        1,
        reduced ? time / 540 : Math.max(0, time - 650) / (reverse ? 2450 : 6100),
      );
      const t = reverse ? 1 - progress * 0.37 : progress;
      if (audio.current) {
        if (p.get() < 0.34 && t >= 0.34) chord(audio.current, [220, 329.63, 440]);
        if (p.get() < 0.74 && t >= 0.74) chord(audio.current, [293.66, 440, 587.33, 880]);
      }
      p.set(t);
      setCount(Math.floor(progress * 100));
      if (progress === 1) {
        if (!reverse) finish();
        return;
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      node.close();
      void audio.current?.close();
      audio.current = null;
    };
  }, [finish, p, reduced, reverse]);
  const lid = useTransform(p, [0.045, 0.405, 0.63, 0.92], [-88, 7, 7, 0]),
    turn = useTransform(p, [0, 0.61], [31, 0]),
    zoom = useTransform(p, [0, 0.64, 0.8, 1], [0.94, 1, 1.22, 4.3]),
    light = useTransform(p, [0.28, 0.46], [0, 1]),
    wall = useTransform(p, [0.69, 0.84], [0, 1]),
    bar = useTransform(p, [0.4, 0.72], [0, 1]),
    handoff = useTransform(p, [0.86, 1], [0, 1]),
    fade = useTransform(p, [0.7, 0.87], [1, 0]);
  return (
    <dialog
      className="cinema"
      aria-label={reverse ? "End of story" : "Starting AllenOS"}
      ref={modal}
      onCancel={skip}
    >
      {!reduced && (
        <>
          {enabled && (
            <SceneBoundary onFail={onFail}>
              <Suspense fallback={null}>
                <Scene progress={p} onReady={onReady} onFail={onFail} reverse={reverse} />
              </Suspense>
            </SceneBoundary>
          )}
          {failed && (
            <div className="studioFallback" aria-hidden="true">
              <motion.div className="machine" style={{ rotateY: turn, scale: zoom }}>
                <div className="deck">
                  <div />
                  {Array.from({ length: 84 }, (_, i) => (
                    <i key={i} />
                  ))}
                </div>
                <motion.div className="panel" style={{ rotateX: lid }}>
                  <motion.div className="powerOn" style={{ opacity: light }}>
                    <Mark />
                    AllenOS
                    <i>
                      <motion.b style={{ scaleX: bar }} />
                    </i>
                  </motion.div>
                  <motion.div className="wall" style={{ opacity: wall }} />
                </motion.div>
              </motion.div>
            </div>
          )}
          <motion.div className="transitionWall wall" style={{ opacity: handoff }} />
        </>
      )}
      {reduced && (
        <div className="quietBoot">
          <Mark />
          AllenOS
        </div>
      )}
      {!reverse && (
        <>
          <header>
            <Mark />
            AllenOS
          </header>
          <motion.div className="bootMeter" style={{ opacity: fade }}>
            <span>
              {count < 32 ? "Powering on" : count < 70 ? "Starting AllenOS" : "Entering AllenOS"}
            </span>
            <span>{count}%</span>
            <i>
              <b style={{ width: `${count}%` }} />
            </i>
          </motion.div>
          <nav>
            {typeof AudioContext !== "undefined" && !reduced && (
              <button onClick={toggleSound} aria-pressed={sound}>
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                >
                  <path d="M3 9h4l5-4v14l-5-4H3Z" />
                  <path d={sound ? "M16 9q3 3 0 6M19 6q6 6 0 12" : "m16 10 5 5m0-5-5 5"} />
                </svg>
                Sound {sound ? "on" : "off"}
              </button>
            )}
            <button onClick={skip}>
              Skip intro <Icon name="right" />
            </button>
          </nav>
        </>
      )}
      {children}
    </dialog>
  );
}
