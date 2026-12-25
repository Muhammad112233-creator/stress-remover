import { useEffect, useRef, type PointerEvent } from "react";
import { LETTERS, game, useGame, type StopName } from "../game/game";
import type { Layout } from "../game/layout";
import { swara } from "../game/ragas";
import { INSTRUMENTS } from "./instruments";

/** Elements the frame loop writes to directly, without going through React. */
export const instrumentEls: { body: HTMLElement | null; keys: Map<number, HTMLElement> } = {
  body: null,
  keys: new Map(),
};

const STOPS: { id: StopName; label: string; title: string }[] = [
  { id: "drone", label: "Drone", title: "Keeps a low Sa sounding" },
  { id: "bass", label: "Bass", title: "Adds the octave below" },
  { id: "coupler", label: "Coupler", title: "Adds the octave above" },
  { id: "tremolo", label: "Tremolo", title: "Makes the sound shimmer" },
];

interface Props {
  layout: Layout;
  hidden: boolean;
  /** Keys that belong to the current tune or raga. */
  active: Set<number>;
  /** In a level, only the keys you need are labelled. */
  only: boolean;
}

export function Harmonium({ layout: l, hidden, active, only }: Props) {
  const instrument = useGame((s) => s.instrument);
  const tuning = useGame((s) => s.tuning);
  const stops = useGame((s) => s.stops);
  const touch = useGame((s) => s.touch);
  const bed = useRef<HTMLDivElement>(null);
  const fingers = useRef(new Map<number, number | null>());

  useEffect(() => {
    const mark = (v: string) => (key: number) => instrumentEls.keys.get(key)?.setAttribute("data-down", v);
    const off = [game.events.on("press", mark("1")), game.events.on("release", mark("0"))];
    return () => off.forEach((f) => f());
  }, []);

  const keyAt = (e: PointerEvent) => {
    const r = bed.current!.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    if (x < 0 || x >= l.bedW || y < -24 || y > l.keyH + 24) return null;
    if (y < l.blackH) {
      const black = l.keys.find((k) => k.black && x >= k.x - 2 && x <= k.x + k.w + 2);
      if (black) return black.midi;
    }
    return l.keys.find((k) => !k.black && x >= k.x && x < k.x + k.w)?.midi ?? null;
  };

  const move = (e: PointerEvent, starting: boolean) => {
    const had = fingers.current.get(e.pointerId);
    if (!starting && had === undefined) return;
    const key = keyAt(e);
    if (key === had) return;
    if (had != null) game.release(had);
    fingers.current.set(e.pointerId, key);
    if (key !== null) game.press(key);
  };
  const lift = (e: PointerEvent) => {
    const had = fingers.current.get(e.pointerId);
    fingers.current.delete(e.pointerId);
    if (had != null) game.release(had);
  };

  const name = INSTRUMENTS.find((i) => i.id === instrument)!.name;

  return (
    <div
      ref={(el) => {
        instrumentEls.body = el;
      }}
      className="harmonium"
      data-hidden={hidden ? "1" : "0"}
      aria-hidden={hidden}
      inert={hidden}
      style={{ left: l.bodyX, width: l.bodyW, height: l.H - l.bodyTop }}
    >
      <div className="hm-bellows" style={{ height: l.bellowsH * 1.5 }} />
      <div className="hm-body" data-phone={l.phone ? "1" : "0"} />

      <div className="relative flex items-center justify-center gap-3 px-3 md:gap-5 md:px-8" style={{ height: l.coverH }}>
        <Jali />
        <button
          type="button"
          className="plate"
          onClick={() => game.open("instruments")}
          aria-label={`Playing ${name}. Change instrument`}
        >
          {tuning ? "Tuning" : name}
          <svg width="10" height="6" viewBox="0 0 10 6" aria-hidden="true">
            <path d="M1 5l4-4 4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <Jali />
      </div>

      <div
        ref={bed}
        className="hm-bed"
        role="group"
        aria-label="Keys. Use the letters A to K, with W E T Y U for the black keys."
        style={{ width: l.bedW, height: l.keyH }}
        onPointerDown={(e) => {
          e.preventDefault();
          (document.activeElement as HTMLElement | null)?.blur?.();
          if (e.pointerType === "touch" && !game.snap.touch) game.set({ touch: true });
          e.currentTarget.setPointerCapture(e.pointerId);
          move(e, true);
        }}
        onPointerMove={(e) => move(e, false)}
        onPointerUp={lift}
        onPointerCancel={lift}
      >
        {l.keys.map((k) => {
          const inTune = active.has(k.midi);
          const named = only ? inTune : k.midi >= 60 && k.midi <= 77;
          const letter = LETTERS[k.midi];
          return (
            <div
              key={k.midi}
              ref={(el) => {
                if (el) instrumentEls.keys.set(k.midi, el);
              }}
              className={k.black ? "key key-black" : "key key-white"}
              data-quiet={only && !inTune ? "1" : "0"}
              style={{ left: k.x, width: k.w, height: k.black ? l.blackH : l.keyH }}
            >
              <span className="key-label">
                {!only && inTune && <span className="key-dot" />}
                {named && !touch && letter && <b>{letter}</b>}
                {named && <i data-lone={touch ? "1" : "0"}>{swara(k.midi)}</i>}
              </span>
            </div>
          );
        })}
      </div>

      {l.railH > 0 && (
        <div className="relative flex items-center justify-around px-2 md:justify-center md:gap-12" style={{ height: l.railH }}>
          {STOPS.map((s) => (
            <button
              key={s.id}
              type="button"
              className="stop"
              title={s.title}
              aria-pressed={stops[s.id]}
              onClick={() => game.setStop(s.id)}
            >
              <span className="stop-hole">
                <span className="stop-rod" />
                <span className="stop-knob" />
              </span>
              {s.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const CUT =
  "M13 13C7 9 7 4 13 0c6 4 6 9 0 13zm0 0c6 4 6 9 0 13-6-4-6-9 0-13zm0 0C9 19 4 19 0 13c4-6 9-6 13 0zm0 0c4-6 9-6 13 0-4 6-9 6-13 0z" +
  "M0-2.6a2.6 2.6 0 0 1 0 5.2zM26-2.6a2.6 2.6 0 0 0 0 5.2zM0 23.4a2.6 2.6 0 0 1 0 5.2zM26 23.4a2.6 2.6 0 0 0 0 5.2z";

/** Pierced fretwork over the reeds. Lamplight shows through it when they sound. */
function Jali() {
  return (
    <div className="jali" aria-hidden="true">
      <svg>
        <defs>
          <pattern id="jali-cut" width="26" height="26" patternUnits="userSpaceOnUse">
            <path d={CUT} fill="#170603" />
          </pattern>
          <pattern id="jali-lit" width="26" height="26" patternUnits="userSpaceOnUse">
            <path d={CUT} fill="#ffbd5c" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#jali-cut)" />
        <rect className="jali-lit" width="100%" height="100%" fill="url(#jali-lit)" />
      </svg>
    </div>
  );
}
