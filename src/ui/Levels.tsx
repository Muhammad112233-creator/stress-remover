import { useEffect, type CSSProperties } from "react";
import { game, useGame } from "../game/game";
import { RAGAS, isBlack, keysIn } from "../game/ragas";
import { FLOWER_SRC } from "../scene/art";
import { Icon, Lotuses } from "./bits";

/** Colours of the sky for each watch, dark enough to read on. */
const HOURS: [string, string][] = [
  ["#a9553f", "#3f6a5f"],
  ["#2a786d", "#15544d"],
  ["#4b6c6e", "#254b4d"],
  ["#93621a", "#4f4f1d"],
  ["#a3443a", "#41285e"],
  ["#2b526f", "#0c2b43"],
  ["#1a2746", "#070e21"],
  ["#2f3d5f", "#8d4a55"],
];

export function Levels() {
  const level = useGame((s) => s.level);
  const best = useGame((s) => s.best);
  const day = useGame((s) => s.day);
  const topDay = useGame((s) => s.topDay);
  const starting = useGame((s) => s.starting);
  const total = Object.values(best).reduce((n, b) => n + b.score, 0);
  const hour = new Date().getHours();

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!by) return;
      e.preventDefault();
      const to = (game.snap.level + by + RAGAS.length) % RAGAS.length;
      game.browse(to);
      requestAnimationFrame(() => document.getElementById("play-hour")?.focus());
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, []);

  return (
    <main className="absolute inset-0 z-10 flex flex-col">
      <header className="flex items-center gap-3 bg-ink/85 px-3 py-2 md:px-6 md:py-3.5">
        <button type="button" className="btn-water !px-2.5" onClick={() => game.goTitle()} aria-label="Back to the title">
          <Icon name="back" />
        </button>
        <div className="min-w-0">
          <h2 className="font-display text-[20px] leading-tight md:text-[34px]">One day, eight ragas</h2>
          <p className="text-[14px] leading-tight text-cream/85 md:text-[17px]"><span className="hidden md:inline">Every raga has its hour. </span>They get harder as the day goes on.</p>
        </div>
        <div className="ml-auto flex flex-col items-end gap-1 text-[15px] leading-tight md:flex-row md:items-center md:gap-5 md:text-[18px]">
          {total > 0 && <p className="text-right">Total {total.toLocaleString("en")}</p>}
          {topDay > 1 && (
            <div className="flex items-center" role="group" aria-label="Day. Each one is a little faster.">
              <button type="button" className="grid size-9 place-items-center text-[22px] disabled:opacity-35" disabled={day <= 1} onClick={() => game.setDay(day - 1)} aria-label="Slower day">
                −
              </button>
              <span className="min-w-[3.2em] text-center">Day {day}</span>
              <button type="button" className="grid size-9 place-items-center text-[22px] disabled:opacity-35" disabled={day >= topDay} onClick={() => game.setDay(day + 1)} aria-label="Faster day">
                +
              </button>
            </div>
          )}
        </div>
      </header>

      <ol className="flex min-h-0 flex-1 flex-col md:flex-row">
        {RAGAS.map((r, i) => {
          const on = i === level;
          const keys = [...keysIn(r)];
          const black = keys.filter(isBlack).length;
          const mark = best[r.id];
          const now = hour >= r.from && hour < r.to;
          return (
            <li key={r.id} className="hour" data-on={on ? "1" : "0"} style={{ "--dawn": HOURS[i][0], "--dusk": HOURS[i][1] } as CSSProperties}>
              {!on && (
                <button
                  type="button"
                  className="absolute inset-0 flex items-center gap-3 px-4 text-left hover:bg-white/8 md:flex-col md:items-start md:justify-end md:px-4 md:pb-6"
                  onClick={() => game.browse(i)}
                >
                  <img src={FLOWER_SRC[r.flower]} alt="" draggable={false} className="order-last ml-auto h-[78%] max-h-11 w-11 object-contain md:order-none md:mb-auto md:ml-0 md:mt-6 md:h-auto md:max-h-none md:w-[62%]" />
                  <span className="min-w-0">
                    <span className="block font-display text-[19px] leading-[1.15] md:text-[21px]">{r.name}</span>
                    <span className="block text-[14px] leading-snug md:text-[16px]">
                      {r.when}
                      {now && <span className="ml-1.5 inline-block font-medium text-brass md:ml-0 md:block">It’s now</span>}
                    </span>
                  </span>
                  {mark?.lotus ? (
                    <span className="ml-auto md:ml-0 md:mt-1.5">
                      <Lotuses count={mark.lotus} size={24} />
                    </span>
                  ) : null}
                </button>
              )}
              {on && (
                <div className="surface-in on-water relative flex min-h-[clamp(200px,33vh,290px)] flex-col justify-end gap-1 px-4 pb-3.5 pt-2.5 md:absolute md:inset-0 md:min-h-0 md:gap-2 md:p-7">
                  <img
                    src={FLOWER_SRC[r.flower]}
                    alt=""
                    draggable={false}
                    className="absolute right-3.5 top-3 w-[66px] drop-shadow-[0_14px_12px_rgb(3_20_20/.55)] md:static md:mb-auto md:w-[116px]"
                  />
                  <h3 className="pr-20 font-display text-[29px] leading-[1.06] md:pr-0 md:text-[46px]">
                    {r.name}
                    <span lang="hi" className="ml-2.5 inline-block text-[0.62em] text-brass md:ml-0 md:block md:pt-1">
                      {r.deva}
                    </span>
                  </h3>
                  <p className="text-[16px] md:text-[18px]">
                    {r.when}
                    {now && <span className="text-brass">, the hour it is now</span>}
                  </p>
                  <p className="max-w-[25em] text-[16px] leading-snug md:text-[19px]">{r.mood}</p>
                  <p className="text-[15px] md:text-[17px]">
                    {keys.length} keys{black ? `, ${black} black` : ""}. {Math.round(r.bpm * (1 + 0.12 * (day - 1)))} beats a minute.
                  </p>
                  <div className="mt-1 flex items-center gap-4 md:mt-2">
                    <button id="play-hour" type="button" className="btn-brass" onClick={() => void game.startLevel(i)}>
                      {starting ? "Tuning" : "Play"}
                    </button>
                    {mark && (
                      <span className="text-[15px] leading-tight md:text-[17px]">
                        <Lotuses count={mark.lotus} size={28} />
                        <span className="block tabular-nums">Best {mark.score.toLocaleString("en")}</span>
                      </span>
                    )}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </main>
  );
}
