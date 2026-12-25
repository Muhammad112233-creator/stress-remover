import { useEffect, useMemo, useState } from "react";
import { KEY_CODES, game, useGame } from "./game/game";
import { computeLayout } from "./game/layout";
import { RAGAS, keysIn, scaleOf } from "./game/ragas";
import { Stage } from "./scene/Stage";
import { Free } from "./ui/Free";
import { Harmonium } from "./ui/Harmonium";
import { Hud } from "./ui/Hud";
import { Levels } from "./ui/Levels";
import { Panels } from "./ui/Panels";
import { Results } from "./ui/Results";
import { Title } from "./ui/Title";
import { INSTRUMENTS } from "./ui/instruments";

const NONE = new Set<number>();

export default function App() {
  const layout = useLayout();
  const screen = useGame((s) => s.screen);
  const overlay = useGame((s) => s.overlay);
  const level = useGame((s) => s.level);
  const freeRaga = useGame((s) => s.free.raga);
  useControls();

  const active = useMemo(() => {
    if (screen === "play") return keysIn(RAGAS[level]);
    if (screen !== "free") return NONE;
    const steps = scaleOf(RAGAS[freeRaga]);
    return new Set(layout.keys.map((k) => k.midi).filter((m) => steps.includes(m % 12)));
  }, [screen, level, freeRaga, layout]);

  const height = layout.bodyTop - layout.bellowsH;

  return (
    <div className="fixed inset-0 overflow-hidden">
      <Stage layout={layout} />
      <Harmonium layout={layout} hidden={screen === "levels"} active={active} only={screen === "play"} />
      {overlay ? (
        <Panels overlay={overlay} height={height} />
      ) : (
        <>
          {screen === "title" && <Title layout={layout} height={height} />}
          {screen === "levels" && <Levels />}
          {screen === "play" && <Hud layout={layout} />}
          {screen === "results" && <Results layout={layout} height={height} />}
          {screen === "free" && <Free />}
        </>
      )}
    </div>
  );
}

function useLayout() {
  const [layout, set] = useState(() => computeLayout(window.innerWidth, window.innerHeight));
  useEffect(() => {
    let raf = 0;
    const measure = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        // An on-screen keyboard is not a reason to rebuild the pond.
        if (document.activeElement instanceof HTMLInputElement && window.innerWidth === game.width) return;
        game.width = window.innerWidth;
        set(computeLayout(window.innerWidth, window.innerHeight));
      });
    };
    game.width = window.innerWidth;
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", measure);
    };
  }, []);
  return layout;
}

function useControls() {
  useEffect(() => {
    void game.prepare();

    const typing = () => {
      const el = document.activeElement;
      return el instanceof HTMLSelectElement || (el instanceof HTMLInputElement && el.type !== "range");
    };
    const down = (e: KeyboardEvent) => {
      const s = game.snap;
      if (e.key === "Escape") {
        if (s.overlay) game.close();
        else if (s.screen === "play") game.open("pause");
        else if (s.screen !== "title") game.goTitle();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || typing()) return;
      if (s.screen === "play" && (e.code === "Space" || (e.code === "Enter" && !s.overlay))) {
        if (s.overlay && s.overlay !== "pause") return;
        e.preventDefault();
        if (e.repeat) return;
        if (s.overlay) void game.resume();
        else if (s.phase === "in" || s.phase === "out") game.skipBreath();
        else if (e.code === "Space") game.open("pause");
        return;
      }
      const midi = KEY_CODES[e.code];
      if (midi !== undefined && s.screen !== "levels") {
        e.preventDefault();
        if (e.repeat) return;
        if (s.touch) game.set({ touch: false });
        game.press(midi);
        return;
      }
      if (s.screen === "free" && (e.code === "KeyZ" || e.code === "KeyX")) return game.shiftOctave(e.code === "KeyZ" ? -1 : 1);
      const n = /^Digit([1-8])$/.exec(e.code);
      if (n) void game.setInstrument(INSTRUMENTS[Number(n[1]) - 1].id);
    };
    const up = (e: KeyboardEvent) => {
      const midi = KEY_CODES[e.code];
      if (midi !== undefined) game.release(midi);
    };
    const drop = () => game.releaseAll();
    const seen = () => {
      const ctx = game.engine.ctx;
      if (document.hidden) {
        if (game.snap.screen === "play" && !game.snap.overlay) game.open("pause");
        game.releaseAll();
        void ctx?.suspend();
      } else if (game.isAwake) void ctx?.resume();
    };
    // After a click, let go of the button so Space goes back to meaning pause.
    const click = (e: MouseEvent) => {
      if (e.detail > 0 && document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
    };
    const menu = (e: Event) => e.preventDefault();

    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", drop);
    window.addEventListener("click", click);
    window.addEventListener("contextmenu", menu);
    document.addEventListener("visibilitychange", seen);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", drop);
      window.removeEventListener("click", click);
      window.removeEventListener("contextmenu", menu);
      document.removeEventListener("visibilitychange", seen);
    };
  }, []);
}
