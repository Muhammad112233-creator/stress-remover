import { game, useGame } from "../game/game";
import { RAGAS } from "../game/ragas";
import { Icon } from "./bits";

export function Free() {
  const free = useGame((s) => s.free);
  const octave = useGame((s) => s.octave);
  const touch = useGame((s) => s.touch);
  const parts = [
    ["tanpura", "Tanpura"],
    ["flute", "Flute"],
    ["tabla", "Tabla"],
  ] as const;

  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-center gap-2 px-3 pt-2.5 md:gap-2.5 md:px-6 md:pt-4 *:pointer-events-auto">
      <button type="button" className="btn-water !px-2.5" onClick={() => game.goTitle()} aria-label="Back to the title">
        <Icon name="back" />
      </button>
      <label className="btn-water relative min-w-0 flex-1 !justify-start sm:flex-none">
        <span className="sr-only">Raga</span>
        <select
          value={free.raga}
          className="w-full min-w-0 appearance-none bg-transparent pr-6 font-display text-[18px] outline-none *:bg-ink *:text-cream"
          onChange={(e) => {
            game.setFree({ raga: Number(e.target.value) });
            e.target.blur();
          }}
        >
          {RAGAS.map((r, i) => (
            <option key={r.id} value={i}>
              {r.name}, {r.when}
            </option>
          ))}
        </select>
        <svg className="pointer-events-none absolute right-4" width="12" height="8" viewBox="0 0 12 8" aria-hidden="true">
          <path d="M1.5 1.5 6 6l4.5-4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </label>
      <button type="button" className="btn-water order-2 !px-2.5 sm:order-last sm:ml-auto" onClick={() => game.open("sound")} aria-label="Sound">
        <Icon name="sound" />
      </button>

      <div className="order-3 flex w-full flex-wrap gap-2 sm:order-none sm:w-auto">
        {parts.map(([id, label]) => (
          <button key={id} type="button" className="btn-water flex-1 !px-3.5 sm:flex-none" aria-pressed={free[id]} onClick={() => game.setFree({ [id]: !free[id] })}>
            {label}
          </button>
        ))}
      </div>

      <div className="order-4 flex items-center sm:order-none" role="group" aria-label="Octave">
        <button type="button" className="btn-water rounded-r-none !px-3.5" disabled={octave < 0} onClick={() => game.shiftOctave(-1)} aria-label="Octave down">
          {touch ? "−" : "Z"}
        </button>
        <span className="flex h-[46px] min-w-[104px] items-center justify-center bg-ink/55 px-2 text-[16px]">{["Low", "Middle", "High"][octave + 1]} octave</span>
        <button type="button" className="btn-water rounded-l-none !px-3.5" disabled={octave > 0} onClick={() => game.shiftOctave(1)} aria-label="Octave up">
          {touch ? "+" : "X"}
        </button>
      </div>
    </header>
  );
}
