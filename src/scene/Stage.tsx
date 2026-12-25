import { useEffect, useRef } from "react";
import { KEY_CODES, game } from "../game/game";
import { laneX, type Layout } from "../game/layout";
import { RAGAS, keysIn } from "../game/ragas";
import { instrumentEls } from "../ui/Harmonium";
import { loadArt, type Art } from "./art";
import { LOOKS, blendLook } from "./looks";
import { Pond } from "./pond";
import { Surface } from "./surface";

/** Where stress words sit on the pond, as fractions, with a size and a lean. */
const SPOTS_WIDE: [number, number, number, number][] = [
  [0.5, 0.36, 58, -0.03],
  [0.2, 0.62, 40, 0.06],
  [0.8, 0.44, 44, -0.05],
  [0.36, 0.17, 34, 0.04],
];
const SPOTS_TALL: [number, number, number, number][] = [
  [0.5, 0.47, 36, -0.04],
  [0.34, 0.29, 27, 0.06],
  [0.66, 0.65, 28, -0.06],
  [0.62, 0.36, 23, 0.04],
];
/** Each word dissolves when stress drops below its mark. The first goes last. */
const MARKS = [0.3, 0.78, 0.62, 0.9];

class Runner {
  pond: Pond | null = null;
  surface: Surface | null = null;
  private layout: Layout | null = null;
  private look = LOOKS[game.place];
  private goal = LOOKS[game.place];
  private words: string[] = [];
  private title: { text: string; x: number; y: number; font: string }[] = [];
  private lanesFor = -1;
  private bellows = 0.25;
  private cues = new Map<number, number>();
  private nextRing = 0;
  private nextKiss = 2;

  constructor(
    private water: HTMLCanvasElement,
    private top: HTMLCanvasElement,
  ) {}

  async start(alive: () => boolean) {
    const art = await loadArt();
    if (!alive()) return;
    this.build(art);
    // Phones may take the graphics context away while you are in another app.
    this.water.addEventListener("webglcontextlost", (e) => e.preventDefault());
    this.water.addEventListener("webglcontextrestored", () => alive() && this.build(art));
    await document.fonts.load("48px Gotu").catch(() => undefined);
    if (alive()) this.ink();
  }

  private build(art: Art) {
    this.pond = new Pond(this.water, art.pond, art.koi);
    if (!this.pond.ok) this.water.style.background = `center/cover url(${art.pond.src})`;
    this.surface = new Surface(this.top, art, this.pond);
    this.surface.repaint(this.goal, RAGAS[game.place]);
    this.lanesFor = -1;
    if (this.layout) this.resize(this.layout);
  }

  resize(l: Layout) {
    this.layout = l;
    this.pond?.resize(l.W, l.H);
    this.surface?.resize(l);
    this.ink();
  }

  setWords(list: string[]) {
    this.words = list;
    this.ink();
  }

  /** Paint the title and the stress words into one picture for the water shader. */
  ink() {
    const l = this.layout;
    if (!l || !this.pond) return;
    const spans = document.querySelectorAll<HTMLElement>("[data-float]");
    if (spans.length) {
      this.title = [...spans].map((el) => {
        const r = el.getBoundingClientRect();
        return { text: el.textContent ?? "", x: r.left + r.width / 2, y: r.top + r.height / 2, font: `${getComputedStyle(el).fontSize} Gotu` };
      });
      // With no WebGL the heading itself stays visible instead.
      if (this.pond.ok) document.documentElement.dataset.water = "1";
    }
    const k = Math.min(2, window.devicePixelRatio || 1, 2600 / Math.max(l.W, l.H));
    const c = document.createElement("canvas");
    c.width = Math.round(l.W * k);
    c.height = Math.round(l.H * k);
    const g = c.getContext("2d", { alpha: false })!;
    g.scale(k, k);
    g.fillStyle = "#000";
    g.fillRect(0, 0, l.W, l.H);
    g.globalCompositeOperation = "lighter";
    g.textAlign = "center";
    g.textBaseline = "middle";
    const spots = l.W < 700 ? SPOTS_TALL : SPOTS_WIDE;
    this.words.slice(0, 4).forEach((word, i) => {
      const [fx, fy, size, lean] = spots[i];
      const mine = i === 0 && game.snap.worry.trim() === word;
      g.save();
      g.font = `${mine ? size * 1.12 : size}px Gotu`;
      const w = g.measureText(word).width;
      g.translate(Math.max(w / 2 + 12, Math.min(l.W - w / 2 - 12, fx * l.W)), fy * l.hitY);
      g.fillStyle = `rgb(0,${Math.round(MARKS[i] * 255)},0)`;
      g.fillRect(-w / 2 - 60, -size * 1.35, w + 120, size * 2.7);
      g.rotate(lean);
      g.fillStyle = "rgb(255,0,0)";
      g.fillText(word, 0, 0);
      g.restore();
    });
    g.fillStyle = "rgb(0,0,255)";
    for (const line of this.title) {
      g.font = line.font;
      g.fillText(line.text, line.x, line.y);
    }
    this.pond.setInk(c);
  }

  frame(t: number, dt: number) {
    game.update();
    const { pond, surface, layout: l } = this;
    if (!pond || !surface || !l) return;
    const s = game.snap;

    if (LOOKS[game.place] !== this.goal) {
      this.goal = LOOKS[game.place];
      surface.repaint(this.goal, RAGAS[game.place]);
    }
    this.look = blendLook(this.look, this.goal, 1 - Math.exp(-dt * 1.5));
    if (this.lanesFor !== game.place) {
      this.lanesFor = game.place;
      surface.setLanes(keysIn(RAGAS[game.place]));
    }

    const ease = 1 - Math.exp(-dt * 1.9);
    const stress = s.screen === "play" ? s.stress / 100 : s.screen === "results" ? (s.result?.stress ?? 0) / 100 : 0;
    pond.stress += (stress - pond.stress) * ease;
    const breathing = s.phase === "in" || s.phase === "out";
    const pool = s.overlay ? 1.15 : s.screen === "title" ? 0.95 : s.screen === "results" ? 1 : breathing ? 0.5 : 0;
    pond.pool += (pool - pond.pool) * ease;
    pond.title += ((s.screen === "title" && !s.overlay ? 1 : 0) - pond.title) * (1 - Math.exp(-dt * 3.2));
    // During the breath the words stay faint, so the raga's name can be read over them.
    const words = s.screen !== "play" || s.overlay ? 0 : breathing ? 0.32 : 1;
    pond.words += (words - pond.words) * (1 - Math.exp(-dt * 1.5));
    pond.shade += ((s.screen === "play" || s.screen === "free" ? 1 : 0.25) - pond.shade) * ease;
    pond.poolAt = [l.W / 2, l.hitY * 0.54, Math.max(260, Math.min(l.W * 0.66, 640)), l.hitY * 0.78];

    if (this.look.rain > 0.1) {
      const count = this.look.rain * dt * Math.min(34, (l.W * l.hitY) / 26000);
      for (let i = 0; i < Math.floor(count + Math.random()); i++) {
        const x = Math.random() * l.W;
        const y = Math.random() * l.hitY * 1.1;
        pond.drop(x, y, 2 + Math.random() * 2.6, 5 + Math.random() * 3);
        surface.splash(x, y);
      }
    }
    if (t > this.nextKiss) {
      this.nextKiss = t + 2.5 + Math.random() * 4;
      pond.drop(Math.random() * l.W, Math.random() * l.hitY, 3, 9);
    }
    if (t > this.nextRing) {
      this.nextRing = t + 0.3;
      for (const n of game.notes) if (n.state === "held") pond.drop(laneX(l, n.midi) ?? 0, l.hitY, 3.4, 11);
    }

    pond.shadows = surface.shadows();
    pond.update(dt);
    pond.render(t, this.look);
    surface.draw(t, dt, this.look, 1 - pond.stress);
    this.instrument(t, dt, l);
  }

  /** Keys warm up just before their flower lands; the bellows breathe. */
  private instrument(t: number, dt: number, l: Layout) {
    const s = game.snap;
    const now = game.songTime();
    const want = new Map<number, number>();
    if (s.screen === "play" && s.phase === "play") {
      for (const n of game.notes) {
        const left = n.t - now;
        if (left > 0.55) break;
        if (n.state === "coming" && left > -0.2) want.set(n.midi, Math.max(want.get(n.midi) ?? 0, 1 - Math.abs(left) / 0.55));
        if (n.state === "held") want.set(n.midi, 1);
      }
    }
    for (const k of l.keys) {
      const v = Math.round((want.get(k.midi) ?? 0) * 12) / 12;
      if (v !== (this.cues.get(k.midi) ?? 0)) {
        this.cues.set(k.midi, v);
        instrumentEls.keys.get(k.midi)?.style.setProperty("--cue", String(v));
      }
    }
    const loud = game.engine.loudness();
    const goal = game.breath ?? (loud > 0.03 ? 0.5 + 0.4 * Math.sin(t * 1.25) : 0.22);
    this.bellows += (goal - this.bellows) * (1 - Math.exp(-dt * 3));
    const body = instrumentEls.body;
    if (body) {
      body.style.setProperty("--bellows", this.bellows.toFixed(3));
      body.style.setProperty("--glow", Math.min(1, loud * 1.6).toFixed(2));
    }
  }

  press(midi: number) {
    const x = this.layout && laneX(this.layout, midi);
    if (x && this.layout) this.pond?.drop(x, this.layout.hitY, 9, 13);
  }
}

export function Stage({ layout }: { layout: Layout }) {
  const water = useRef<HTMLCanvasElement>(null);
  const top = useRef<HTMLCanvasElement>(null);
  const run = useRef<Runner | null>(null);

  useEffect(() => {
    let alive = true;
    const r = new Runner(water.current!, top.current!);
    run.current = r;
    if (import.meta.env.DEV) Object.assign(window, { __run: r, __game: game, __codes: KEY_CODES });
    void r.start(() => alive);

    const at = (midi: number): [number, number] => {
      const l = r["layout"] as Layout;
      return [laneX(l, midi) ?? 0, l.hitY];
    };
    const off = [
      game.events.on("press", (m) => r.press(m)),
      game.events.on("words", (w) => r.setWords(w)),
      game.events.on("hit", (n, j) => {
        const [x, y] = at(n.midi);
        r.pond?.clear(x, y, j === "pure" ? 130 : 95);
        r.pond?.call(x, y - l_(r) * 0.3);
        r.surface?.burst(n, j);
      }),
      game.events.on("finish", (n) => r.surface?.burst(n, "pure")),
      game.events.on("miss", (n) => {
        const [x, y] = at(n.midi);
        r.pond?.cloud(x, y, 85);
        r.surface?.say(n.midi, "miss");
      }),
    ];

    let raf = 0;
    let last = performance.now();
    const loop = (ms: number) => {
      raf = requestAnimationFrame(loop);
      const gap = (ms - last) / 1000;
      last = ms;
      if (gap < 0.5) r.pond?.watch(gap);
      r.frame(ms / 1000, Math.min(0.05, Math.max(0, gap)));
    };
    raf = requestAnimationFrame(loop);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      off.forEach((f) => f());
      run.current = null;
    };
  }, []);

  useEffect(() => {
    run.current?.resize(layout);
  }, [layout]);

  // The title's letters live in the water, so redraw them whenever the heading appears or moves.
  useEffect(
    () =>
      game.subscribe(
        (() => {
          let was = game.snap.screen;
          return () => {
            if (game.snap.screen === was) return;
            was = game.snap.screen;
            if (was === "title") requestAnimationFrame(() => run.current?.ink());
          };
        })(),
      ),
    [],
  );

  /* Touching the pond: ripples anywhere, and in a level you can tap the rings as well as the keys. */
  const fingers = useRef(new Map<number, { x: number; y: number; key: number | null }>());
  const ringAt = (x: number, y: number) => {
    const s = game.snap;
    if (s.screen !== "play" || s.phase !== "play" || s.overlay || Math.abs(y - layout.hitY) > layout.noteSize) return null;
    let best: number | null = null;
    let near = layout.keyW * 0.75;
    for (const midi of keysIn(RAGAS[s.level])) {
      const d = Math.abs((laneX(layout, midi) ?? 1e4) - x);
      if (d < near) {
        near = d;
        best = midi;
      }
    }
    return best;
  };

  return (
    <div
      className="absolute inset-0 touch-none"
      onPointerDown={(e) => {
        (document.activeElement as HTMLElement | null)?.blur?.();
        if (e.pointerType === "touch" && !game.snap.touch) game.set({ touch: true });
        game.wake();
        const key = ringAt(e.clientX, e.clientY);
        fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY, key });
        if (key !== null) return game.press(key);
        run.current?.pond?.drop(e.clientX, e.clientY, 11, 14);
        run.current?.pond?.call(e.clientX, e.clientY);
        game.engine.drop(0.5, (e.clientX / layout.W) * 1.4 - 0.7);
      }}
      onPointerMove={(e) => {
        const f = fingers.current.get(e.pointerId);
        const p = f ?? { x: hover.x, y: hover.y, key: null };
        if (p.key !== null || Math.hypot(e.clientX - p.x, e.clientY - p.y) < (f ? 13 : 24)) return;
        p.x = e.clientX;
        p.y = e.clientY;
        if (!f) Object.assign(hover, { x: e.clientX, y: e.clientY });
        run.current?.pond?.drop(e.clientX, e.clientY, f ? 4.2 : 1.5, f ? 11 : 9);
        if (f && Math.random() < 0.1) game.engine.drop(0.22, (e.clientX / layout.W) * 1.4 - 0.7);
      }}
      onPointerUp={(e) => lift(e.pointerId)}
      onPointerCancel={(e) => lift(e.pointerId)}
      onPointerLeave={(e) => lift(e.pointerId)}
    >
      <canvas ref={water} className="absolute inset-0 h-full w-full" />
      <canvas ref={top} className="absolute inset-0 h-full w-full" />
    </div>
  );

  function lift(id: number) {
    const f = fingers.current.get(id);
    fingers.current.delete(id);
    if (f && f.key !== null) game.release(f.key);
  }
}

const hover = { x: 0, y: 0 };
const l_ = (r: Runner) => (r["layout"] as Layout | null)?.hitY ?? 0;
