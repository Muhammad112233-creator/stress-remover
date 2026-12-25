import { useEffect, useState } from "react";
import { game, useGame } from "../game/game";
import type { Layout } from "../game/layout";
import { RAGAS, type Raga } from "../game/ragas";
import { Glide, Icon } from "./bits";

const POINTS = ["", "", "double points", "triple points", "four times the points"];

function clockAt(raga: Raga, part: number) {
  const mins = Math.round((raga.from * 60 + (raga.to - raga.from) * 60 * part) / 3) * 3;
  const h = Math.floor(mins / 60) % 24;
  return `${h % 12 || 12}:${String(mins % 60).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

/** The hour of the raga passes while you play it. */
function Hour({ raga }: { raga: Raga }) {
  const [text, setText] = useState(() => clockAt(raga, 0));
  useEffect(() => {
    const id = window.setInterval(() => setText(clockAt(raga, game.progress())), 400);
    return () => window.clearInterval(id);
  }, [raga]);
  return <>{text}</>;
}

export function Hud({ layout: l }: { layout: Layout }) {
  const phase = useGame((s) => s.phase);
  const level = useGame((s) => s.level);
  const day = useGame((s) => s.day);
  const score = useGame((s) => s.score);
  const stress = useGame((s) => s.stress);
  const streak = useGame((s) => s.streak);
  const mult = useGame((s) => s.mult);
  const raga = RAGAS[level];
  const breathing = phase === "in" || phase === "out";
  // Wide screens keep the figures beside the lanes; on a phone stress takes the middle.
  const side = l.W >= 760 && !l.short;
  const big = l.short ? "text-[28px]" : l.W >= 1080 ? "text-[54px]" : "text-[35px]";
  const small = l.W >= 1080 ? "text-[17px]" : "text-[15px]";

  return (
    <>
      <header className="on-water pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3 px-4 pt-2.5 md:px-8 md:pt-4">
        <div className={`leading-tight ${side ? "" : "flex-1"} ${breathing ? "invisible" : ""}`}>
          <p className={small}>Score</p>
          <Glide value={score} className={`block font-display leading-[1.12] ${big}`} />
          <p className={`${small} leading-tight`} style={{ opacity: streak >= 4 ? 1 : 0, transition: "opacity 300ms" }}>
            {streak} in a row{mult > 1 && <span className="block text-brass">{POINTS[mult]}</span>}
          </p>
        </div>
        <div className={`leading-tight ${side ? "ml-auto mr-3 text-right" : "text-center"} ${breathing ? "invisible" : ""}`}>
          <p className={small}>Stress</p>
          <Glide value={stress} suffix="%" className={`block font-display leading-[1.12] ${big}`} />
          <p className={small}>
            {side && <span className={l.W < 1080 ? "block" : ""}>{raga.name}, </span>}
            <Hour raga={raga} />
            {day > 1 && `, day ${day}`}
          </p>
        </div>
        <div className={side ? "" : "flex flex-1 justify-end"}>
          <button type="button" className="btn-water pointer-events-auto !px-0" style={{ width: 46 }} onClick={() => game.open("pause")} aria-label="Pause">
            <Icon name="pause" />
          </button>
        </div>
      </header>

      {breathing && <Breath layout={l} raga={raga} out={phase === "out"} />}
      {phase === "play" && raga.hint && (
        <p
          key={raga.id}
          className="hint on-water pointer-events-none absolute left-1/2 z-10 w-[min(86vw,460px)] -translate-x-1/2 text-center text-[18px] leading-snug text-balance md:text-[21px]"
          style={{ top: l.hitY * 0.46 }}
        >
          {raga.hint}
        </p>
      )}
    </>
  );
}

function Breath({ layout: l, raga, out }: { layout: Layout; raga: Raga; out: boolean }) {
  const { x, y, r } = l.breath;
  return (
    <div className="on-water pointer-events-none absolute inset-0 z-10 text-center">
      <div className="absolute flex w-[300px] -translate-x-1/2 -translate-y-1/2 flex-col items-center" style={{ left: x, top: y }}>
        <h2 className="font-display leading-[1.06]" style={{ fontSize: l.short ? 24 : l.phone ? 33 : 44 }}>
          {raga.name.split(" ").map((w) => (
            <span key={w} className="block">
              {w}
            </span>
          ))}
        </h2>
        <p key={out ? "out" : "in"} className="surface-in text-[19px] font-medium text-brass md:text-[23px]" aria-live="polite">
          {out ? "Breathe out" : "Breathe in"}
        </p>
      </div>
      <div
        className={l.short ? "absolute" : "absolute inset-x-0 flex flex-col items-center gap-0.5 px-6"}
        style={l.short ? { left: x + r * 1.7, top: y - 20 } : { top: y + r * 1.32 + 10 }}
      >
        {raga.hint && !l.short && <p className="max-w-[23em] text-[17px] leading-snug text-balance md:text-[19px]">{raga.hint}</p>}
        <button type="button" className="pointer-events-auto px-4 py-2 text-[16px] underline decoration-cream/50 underline-offset-4" onClick={() => game.skipBreath()}>
          Skip the breath
        </button>
      </div>
    </div>
  );
}
