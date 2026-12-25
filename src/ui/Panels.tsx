import type { CSSProperties, ReactNode } from "react";
import type { Bed, Volume } from "../audio/engine";
import { game, useGame, type Overlay } from "../game/game";
import { RAGAS } from "../game/ragas";
import { Icon } from "./bits";
import { INSTRUMENTS } from "./instruments";

export function Panels({ overlay, height }: { overlay: Exclude<Overlay, null>; height: number }) {
  return (
    <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-center p-3" style={{ height }}>
      {overlay === "pause" && <Pause />}
      {overlay === "instruments" && <Shelf />}
      {overlay === "sound" && <Sound />}
      {overlay === "credits" && <Credits />}
    </div>
  );
}

function Pause() {
  const level = useGame((s) => s.level);
  return (
    <section className="surface-in on-water flex flex-col items-center gap-[clamp(10px,2.4vh,22px)] text-center" aria-label="Paused">
      <div>
        <h2 className="font-display text-[42px] leading-tight md:text-[60px]">Take your time</h2>
        <p className="text-[18px] md:text-[21px]">{RAGAS[level].name} is waiting where you left it.</p>
      </div>
      <button type="button" autoFocus className="btn-brass" onClick={() => void game.resume()}>
        Carry on
      </button>
      <div className="flex max-w-[460px] flex-wrap justify-center gap-2.5">
        <button type="button" className="btn-water" onClick={() => game.open("instruments")}>
          Change instrument
        </button>
        <button type="button" className="btn-water" onClick={() => game.open("sound")}>
          Sound
        </button>
        <button type="button" className="btn-water" onClick={() => void game.startLevel(level)}>
          Start again
        </button>
        <button type="button" className="btn-water" onClick={() => game.goLevels()}>
          Levels
        </button>
        <button type="button" className="btn-water" onClick={() => game.goTitle()}>
          Leave
        </button>
      </div>
    </section>
  );
}

function Board({ title, children, wide }: { title: string; children: ReactNode; wide?: boolean }) {
  return (
    <section className={`board surface-in flex max-h-full w-full flex-col ${wide ? "max-w-[820px]" : "max-w-[540px]"}`} aria-label={title}>
      <header className="flex items-center justify-between px-5 pt-3 md:px-7 md:pt-5">
        <h2 className="font-display text-[26px] md:text-[34px]">{title}</h2>
        <button type="button" autoFocus className="-mr-2 grid size-11 place-items-center rounded-lg hover:bg-white/10" onClick={() => game.close()} aria-label="Close">
          <Icon name="close" />
        </button>
      </header>
      <div className="min-h-0 overflow-y-auto px-4 pb-4 md:px-7 md:pb-7">{children}</div>
    </section>
  );
}

function Shelf() {
  const chosen = useGame((s) => s.instrument);
  const tuning = useGame((s) => s.tuning);
  const about = INSTRUMENTS.find((i) => i.id === chosen)!.about;
  return (
    <Board title="Instruments" wide>
      <div className="grid grid-cols-4 gap-x-1.5 gap-y-1 md:gap-x-3 md:gap-y-3 [@media(max-height:519px)]:grid-cols-8" role="radiogroup" aria-label="Instrument">
        {INSTRUMENTS.map((i) => {
          const on = i.id === chosen;
          return (
            <button
              key={i.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => void game.setInstrument(i.id)}
              className={`flex flex-col items-center gap-1 rounded-lg px-1 pb-1.5 pt-2.5 ${on ? "bg-black/35 shadow-[inset_0_0_0_2px_var(--color-brass)]" : "hover:bg-white/8"}`}
            >
              <img
                src={i.img}
                alt=""
                draggable={false}
                className="h-[clamp(48px,11vh,116px)] w-full object-contain drop-shadow-[0_8px_7px_rgb(0_0_0/.6)]"
                style={{ opacity: tuning === i.id ? 0.5 : 1 }}
              />
              <span className={`text-center text-[14px] font-medium leading-tight md:text-[17px] [@media(max-height:519px)]:text-[13px] ${on ? "text-brass" : ""}`}>{i.name}</span>
            </button>
          );
        })}
      </div>
      <p className="pt-3 text-center text-[16px] leading-snug md:text-[18px] [@media(max-height:519px)]:pt-1.5" aria-live="polite">
        {about} Try it on the keys below.
      </p>
    </Board>
  );
}

const SLIDERS: { id: Volume; label: string }[] = [
  { id: "instrument", label: "Your instrument" },
  { id: "music", label: "Flute, tanpura and tabla" },
  { id: "nature", label: "Nature" },
];
const BED_NAMES: { id: Bed; label: string }[] = [
  { id: "brook", label: "Stream" },
  { id: "birds", label: "Birds" },
  { id: "rain", label: "Rain" },
  { id: "night", label: "Crickets" },
  { id: "frogs", label: "Frogs" },
];

function Sound() {
  const volumes = useGame((s) => s.volumes);
  const mix = useGame((s) => s.natureMix);
  return (
    <Board title="Sound">
      {SLIDERS.map((s) => (
        <label key={s.id} className="block pt-1 text-[17px] font-medium">
          {s.label}
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={volumes[s.id]}
            className="slider block"
            style={{ "--fill": `${volumes[s.id] * 100}%` } as CSSProperties}
            onChange={(e) => game.setVolume(s.id, Number(e.target.value))}
          />
        </label>
      ))}
      <div className="flex flex-wrap gap-2 pt-2" role="group" aria-label="Nature sounds">
        {BED_NAMES.map((b) => (
          <button key={b.id} type="button" className="btn-water !min-h-[44px] !px-3.5" aria-pressed={!!mix[b.id]} onClick={() => game.toggleBed(b.id)}>
            {b.label}
          </button>
        ))}
      </div>
      <button type="button" className="pt-4 text-[16px] underline decoration-cream/45 underline-offset-4" onClick={() => game.set({ overlay: "credits" })}>
        Who recorded all this
      </button>
    </Board>
  );
}

const CREDITS: [string, string][] = [
  ["Harmonium", "Donya Quick, Euterpea Studio, Yale University (CC0), cut into notes by Nicholas Brosowsky (CC BY 3.0)"],
  ["Bansuri", "sankalp, played at Tapan Music Center, Barcelona (CC BY 4.0)"],
  ["Sitar", "jonsept (CC0)"],
  ["Dulcimer", "FluidR3 by Frank Wen, rendered by Benjamin Gleitzman (CC BY 3.0)"],
  ["Harp, kalimba, finger cymbals", "Versilian Community Sample Library (CC0)"],
  ["Singing bowl", "JAMBATI (CC BY 4.0)"],
  ["Voice", "drotzruhn (CC0)"],
  ["Tanpura", "luckylittleraven (CC0)"],
  ["Tabla", "mmiron (CC0)"],
  ["Stream, rain, drops", "hoshisato, thinkingfish, arseniiv (CC0)"],
  ["Pond birds, koel", "Nirtana, ramblinglibrarian (CC0)"],
  ["Lakeside at night, Maharashtra", "DragonOfDoom (CC0)"],
  ["Frogs", "Félix Blume (CC0)"],
  ["Bell", "macdaddyno1 (CC0)"],
];

function Credits() {
  return (
    <Board title="Recordings">
      <p className="pb-3 text-[17px] leading-snug">
        Everything you hear was recorded, not synthesised. Most of it was shared on Freesound. The notes were trimmed, tuned and looped for this game.
      </p>
      <dl className="grid gap-2 text-[16px] leading-snug">
        {CREDITS.map(([what, who]) => (
          <div key={what}>
            <dt className="font-semibold text-brass">{what}</dt>
            <dd>{who}</dd>
          </div>
        ))}
      </dl>
    </Board>
  );
}
