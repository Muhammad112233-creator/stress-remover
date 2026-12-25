import { CLEAR_AT, game, useGame } from "../game/game";
import type { Layout } from "../game/layout";
import { RAGAS } from "../game/ragas";
import { Glide, Lotuses } from "./bits";

export function Results({ layout: l, height }: { layout: Layout; height: number }) {
  const r = useGame((s) => s.result);
  const level = useGame((s) => s.level);
  if (!r) return null;
  const tight = l.short || height < 440;
  const last = level === RAGAS.length - 1;
  const next = RAGAS[(level + 1) % RAGAS.length];
  const { pure, sweet, soft, miss } = r.counts;

  const line = !r.cleared
    ? `Bring stress down to ${CLEAR_AT}% or lower to clear the pond.`
    : r.worry
      ? `The water took “${r.worry}”.`
      : last
        ? "The sun is coming up. That was a whole day."
        : `${RAGAS[level].name}, ${RAGAS[level].when}`;

  return (
    <main
      className="surface-in on-water pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-col items-center justify-center gap-[clamp(8px,2.2vh,22px)] px-5 text-center"
      style={{ height }}
      aria-live="polite"
    >
      <Lotuses count={r.lotus} size={l.short ? 40 : tight ? 52 : l.phone ? 74 : 104} />
      <div>
        <h2 className="font-display text-[34px] leading-tight text-balance md:text-[58px]">
          {r.cleared ? "The water is clear" : "Still a little cloudy"}
        </h2>
        <p className="text-[18px] md:text-[21px]">{line}</p>
      </div>

      <dl className="flex gap-10 md:gap-16">
        <div>
          <dt className="text-[16px]">{r.newBest ? "Score, a new best" : "Score"}</dt>
          <dd className="font-display text-[36px] leading-tight tabular-nums md:text-[50px]">
            <Glide value={r.score} />
          </dd>
          {!r.newBest && <dd className="text-[15px]">Best {r.best.toLocaleString("en")}</dd>}
        </div>
        <div>
          <dt className="text-[16px]">Stress left</dt>
          <dd className="font-display text-[36px] leading-tight tabular-nums md:text-[50px]">{r.stress}%</dd>
        </div>
      </dl>
      {!tight && (
        <p className="max-w-[26em] text-[17px] leading-snug text-balance">
          {pure} pure, {sweet} sweet, {soft} soft, {miss} missed. Longest run: {r.longest}.
        </p>
      )}

      <div className="pointer-events-auto flex flex-wrap justify-center gap-2.5" style={{ textShadow: "none" }}>
        {r.cleared ? (
          <>
            <button type="button" autoFocus className="btn-brass" onClick={() => void game.nextLevel()}>
              {last ? "Start a new day, a little faster" : `Next: ${next.name}`}
            </button>
            <button type="button" className="btn-water" onClick={() => void game.startLevel(level)}>
              Play again
            </button>
          </>
        ) : (
          <button type="button" autoFocus className="btn-brass" onClick={() => void game.startLevel(level)}>
            Play it again
          </button>
        )}
        <button type="button" className="btn-water" onClick={() => game.goLevels()}>
          Levels
        </button>
      </div>
    </main>
  );
}
