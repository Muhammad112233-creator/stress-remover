import { game, useGame } from "../game/game";
import type { Layout } from "../game/layout";
import { RAGAS } from "../game/ragas";

export function Title({ layout: l, height }: { layout: Layout; height: number }) {
  const worry = useGame((s) => s.worry);
  const starting = useGame((s) => s.starting);
  const level = useGame((s) => s.level);
  const played = useGame((s) => Object.keys(s.best).length > 0);

  return (
    <main
      className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center justify-center gap-[clamp(8px,2.4vh,26px)] px-5 text-center"
      style={{ height }}
    >
      <h1
        className="font-display leading-[1.06] text-cream"
        style={{ fontSize: l.short ? 44 : l.phone ? Math.min(66, l.W * 0.168, height * 0.125) : Math.min(108, l.W * 0.088) }}
      >
        <span data-float className="inline-block">
          Stress
        </span>{" "}
        <span data-float className="inline-block">
          Remover
        </span>
      </h1>

      <form
        className="surface-in flex w-full max-w-[520px] flex-col items-center gap-[clamp(10px,2vh,18px)]"
        onSubmit={(e) => {
          e.preventDefault();
          (document.activeElement as HTMLElement | null)?.blur?.();
          void game.startLevel(level);
        }}
      >
        <label htmlFor="worry" className="on-water max-w-[24em] text-[19px] leading-snug text-balance md:text-[21px]" hidden={l.short}>
          Something on your mind? Write it on the water, then play until it’s gone.
        </label>
        <div className="flex w-full flex-col items-center justify-center gap-3 sm:flex-row">
          <input
            id="worry"
            value={worry}
            maxLength={22}
            autoComplete="off"
            enterKeyHint="go"
            aria-label="Something on your mind (optional)"
            placeholder="a deadline, a long day"
            onChange={(e) => game.set({ worry: e.target.value })}
            className="pointer-events-auto h-[50px] w-full max-w-[290px] rounded-lg bg-ink/55 px-4 text-center text-[18px] text-cream placeholder:text-cream/65 focus:bg-ink/75 focus:outline-2 focus:outline-brass"
          />
          <button type="submit" className="btn-brass pointer-events-auto" aria-busy={starting}>
            {starting ? "Tuning the reeds" : played ? `Play ${RAGAS[level].name}` : "Begin"}
          </button>
        </div>
      </form>

      <nav className="surface-in pointer-events-auto flex gap-2.5" style={{ animationDelay: "120ms" }}>
        <button type="button" className="btn-water" onClick={() => game.goFree()}>
          Free play
        </button>
        <button type="button" className="btn-water" onClick={() => (game.wake(), game.goLevels())}>
          Levels
        </button>
        <button type="button" className="btn-water" onClick={() => (game.wake(), game.open("sound"))}>
          Sound
        </button>
      </nav>
    </main>
  );
}
