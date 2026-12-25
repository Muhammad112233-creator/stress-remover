import { LETTERS, game, type Judge, type Note } from "../game/game";
import { laneX, type Layout } from "../game/layout";
import { isBlack, swara, type FlowerId, type Raga } from "../game/ragas";
import type { Art, ArtName } from "./art";
import type { Look, RGB } from "./looks";
import type { Pond, Shadow } from "./pond";

/** Everything that floats: leaves, lotuses, the flowers you play, petals and fireflies. */

interface Leaf {
  kind: ArtName;
  x: number;
  y: number;
  size: number;
  rot: number;
  seed: number;
  /** Flowers open once the water is this calm; leaves are always there. */
  opensAt: number | null;
  bloom: number;
  lamp: boolean;
}
interface Petal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  life: number;
  max: number;
  size: number;
  color: string;
}
interface Word {
  x: number;
  y: number;
  text: string;
  life: number;
  color: string;
}
interface Splash {
  x: number;
  y: number;
  life: number;
}

const PETALS: Record<FlowerId, string[]> = {
  "lotus-pink": ["#f59cc4", "#fcd3e4", "#ec7fb0"],
  "lotus-white": ["#ffffff", "#f3f3e6", "#fdf1c9"],
  "lily-violet": ["#9b92f2", "#c6c1ff", "#7f74e4"],
  marigold: ["#ff9a2e", "#ffb95c", "#f27d14"],
  frangipani: ["#fffdf4", "#ffe07c", "#ffffff"],
  diya: ["#ffd27a", "#ffb14d", "#fff0c2"],
};
/** Where the golden heart of each painting sits, as a fraction of its height. */
const HEART: Record<FlowerId, number> = {
  "lotus-pink": -0.08,
  "lotus-white": -0.05,
  "lily-violet": 0.01,
  marigold: 0,
  frangipani: 0,
  diya: 0.24,
};
const SAYS: Record<Judge, string> = { pure: "Pure", sweet: "Sweet", soft: "Soft", miss: "Let it go" };

const css = (c: RGB, a = 1) => `rgba(${c.map((v) => Math.round(Math.min(1, v) * 255)).join(",")},${a})`;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export class Surface {
  private ctx: CanvasRenderingContext2D;
  private l!: Layout;
  private dpr = 1;
  private paint: RGB = [1, 1, 1];
  private raga!: Raga;
  private sprites = new Map<string, HTMLCanvasElement>();
  private old: Map<string, HTMLCanvasElement> | null = null;
  private fade = 1;
  private leaves: Leaf[] = [];
  private petals: Petal[] = [];
  private words: Word[] = [];
  private splashes: Splash[] = [];
  private flies: { x: number; y: number; a: number; b: number; s: number }[] = [];
  private glow: HTMLCanvasElement;
  private shadow: HTMLCanvasElement;
  private canopy: HTMLCanvasElement | null = null;
  private ringLit = new Map<number, number>();

  constructor(
    private canvas: HTMLCanvasElement,
    private art: Art,
    private pond: Pond,
  ) {
    this.ctx = canvas.getContext("2d")!;
    this.glow = disc(128, [
      [0, "rgba(255,214,130,1)"],
      [0.18, "rgba(255,178,84,.62)"],
      [0.5, "rgba(255,140,50,.18)"],
      [1, "rgba(255,120,40,0)"],
    ]);
    this.shadow = disc(96, [
      [0, "rgba(4,18,18,.62)"],
      [0.55, "rgba(4,18,18,.34)"],
      [1, "rgba(4,18,18,0)"],
    ]);
  }

  resize(l: Layout) {
    this.l = l;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(l.W * this.dpr);
    this.canvas.height = Math.round(l.H * this.dpr);
    this.sprites.clear();
    this.old = null;
    this.plant();
    this.canopy = null;
    this.flies = Array.from({ length: 16 }, () => ({
      x: Math.random(),
      y: Math.random(),
      a: 0.1 + Math.random() * 0.2,
      b: 0.1 + Math.random() * 0.2,
      s: Math.random() * 9,
    }));
  }

  /** New hour: repaint the leaves and flowers in its light. */
  repaint(look: Look, raga: Raga) {
    this.old = this.sprites.size ? this.sprites : null;
    this.fade = this.old ? 0 : 1;
    this.sprites = new Map();
    this.paint = look.paint;
    this.raga = raga;
    this.canopy = null;
  }

  private plant() {
    const l = this.l;
    const depth = l.hitY + l.noteSize * 0.4;
    const inner = (laneX(l, 60) ?? 0) - l.keyW / 2;
    const zone = Math.max(0, inner - 14);
    this.leaves = [];
    let seed = 1;
    const add = (kind: ArtName, x: number, y: number, size: number, rot = 0, opensAt: number | null = null, lamp = false) =>
      this.leaves.push({ kind, x, y, size, rot, seed: seed++ * 1.7, opensAt, bloom: opensAt === null ? 1 : 0, lamp });

    if (zone < 60) {
      const W = l.W;
      add("pad1", -0.02 * W, 0.08 * depth, 122, 0.3);
      add("pad2", 1.03 * W, 0.15 * depth, 134, -0.6);
      add("pad4", -0.08 * W, 0.4 * depth, 108, 1.2);
      add("pad3", 1.07 * W, 0.52 * depth, 118, 2);
      add("pad5", -0.06 * W, 0.72 * depth, 96, 0.4);
      add("lotus-pink", 0.07 * W, 0.115 * depth, 62, 0, 0.3, true);
      add("lotus-white", 0.95 * W, 0.19 * depth, 58, 0, 0.55);
      add("lotus-white", 0.02 * W, 0.44 * depth, 54, 0, 0.8, true);
      return;
    }
    const unit = Math.max(190, Math.min(zone, 470));
    const left = (u: number) => u * zone;
    const right = (u: number) => l.W - u * zone;
    // A big dark leaf in the corner, because the score is written over it.
    add("pad2", left(0.14), 0.09 * depth, unit * 0.66, 0.5);
    add("pad3", left(0.5), 0.23 * depth, unit * 0.26, 2.1);
    add("pad1", left(-0.02), 0.5 * depth, unit * 0.46, 1.2);
    add("pad5", left(0.34), 0.42 * depth, unit * 0.3, 0.2);
    add("pad4", left(0.17), 0.82 * depth, unit * 0.4, -0.5);
    add("pad1", left(0.6), 0.72 * depth, unit * 0.21, 2.6);
    add("lotus-pink", left(0.42), 0.36 * depth, unit * 0.31, 0, 0.25, true);
    add("lotus-white", left(0.15), 0.56 * depth, unit * 0.3, 0, 0.5);
    add("lotus-pink", left(0.36), 0.83 * depth, unit * 0.26, 0, 0.8, true);
    add("pad2", right(0.08), 0.3 * depth, unit * 0.54, -0.4);
    add("pad4", right(0.42), 0.1 * depth, unit * 0.36, 1.5);
    add("pad1", right(0), 0.69 * depth, unit * 0.45, 2.2);
    add("pad3", right(0.45), 0.55 * depth, unit * 0.28, 0.9);
    add("pad5", right(0.62), 0.84 * depth, unit * 0.23, -1);
    add("lotus-white", right(0.27), 0.37 * depth, unit * 0.35, 0, 0.36, true);
    add("lotus-pink", right(0.14), 0.75 * depth, unit * 0.3, 0, 0.64);
    add("lily-violet", right(0.47), 0.14 * depth, unit * 0.24, 0, 0.92);
  }

  private sprite(name: ArtName, size: number, from = this.sprites): HTMLCanvasElement {
    const img = this.art[name];
    const long = Math.max(img.naturalWidth, img.naturalHeight);
    const px = Math.min(long, Math.ceil((size * this.dpr) / 24) * 24);
    const key = `${name}:${px}`;
    let c = from.get(key);
    if (c) return c;
    c = document.createElement("canvas");
    c.width = Math.round((img.naturalWidth / long) * px);
    c.height = Math.round((img.naturalHeight / long) * px);
    const g = c.getContext("2d")!;
    g.imageSmoothingQuality = "high";
    g.drawImage(img, 0, 0, c.width, c.height);
    // Lamps make their own light, so night never dims them.
    if (name !== "diya") {
      g.globalCompositeOperation = "multiply";
      // Leaves sink further into the dark than petals do.
      g.fillStyle = css(name.startsWith("pad") ? (this.paint.map((v) => v ** 1.7) as RGB) : this.paint);
      g.fillRect(0, 0, c.width, c.height);
      g.globalCompositeOperation = "destination-in";
      g.drawImage(img, 0, 0, c.width, c.height);
    }
    from.set(key, c);
    return c;
  }

  private put(name: ArtName, x: number, y: number, size: number, rot = 0, alpha = 1) {
    const g = this.ctx;
    const draw = (c: HTMLCanvasElement, a: number) => {
      const k = size / Math.max(c.width, c.height);
      g.globalAlpha = a;
      g.setTransform(this.dpr, 0, 0, this.dpr, x * this.dpr, y * this.dpr);
      if (rot) g.rotate(rot);
      g.drawImage(c, (-c.width * k) / 2, (-c.height * k) / 2, c.width * k, c.height * k);
    };
    if (this.old && this.fade < 1) {
      const before = [...this.old.keys()].find((k) => k.startsWith(`${name}:`));
      if (before) draw(this.old.get(before)!, alpha);
      draw(this.sprite(name, size), before ? alpha * this.fade : alpha);
    } else draw(this.sprite(name, size), alpha);
    g.globalAlpha = 1;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  private light(x: number, y: number, size: number, alpha: number) {
    const g = this.ctx;
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = clamp01(alpha);
    g.drawImage(this.glow, x - size / 2, y - size / 2, size, size);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  burst(n: Note, j: Judge) {
    const x = laneX(this.l, n.midi) ?? 0;
    const y = this.l.hitY;
    const kind = isBlack(n.midi) ? this.raga.komal : this.raga.flower;
    const count = { pure: 13, sweet: 9, soft: 5, miss: 0 }[j];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.6;
      const v = 46 + Math.random() * 90;
      this.petals.push({
        x: x + Math.cos(a) * 10,
        y: y + Math.sin(a) * 8,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v * 0.8 - 14,
        rot: a,
        vr: (Math.random() - 0.5) * 3,
        life: 0,
        max: 1.3 + Math.random() * 1.1,
        size: this.l.noteSize * (0.13 + Math.random() * 0.09),
        color: PETALS[kind][i % 3],
      });
    }
    this.ringLit.set(n.midi, 1);
    this.say(n.midi, j);
  }

  say(midi: number, j: Judge) {
    this.words = this.words.filter((w) => w.life > 0.35);
    this.words.push({
      x: laneX(this.l, midi) ?? 0,
      y: this.l.hitY - this.l.noteSize * 0.72,
      text: SAYS[j],
      life: 0,
      color: { pure: "255,226,150", sweet: "255,246,226", soft: "214,232,226", miss: "196,206,204" }[j],
    });
  }

  splash(x: number, y: number) {
    if (this.splashes.length < 60) this.splashes.push({ x, y, life: 0 });
  }

  /** Soft shadows the leaves throw on the pond bed. */
  shadows(): Shadow[] {
    return this.leaves
      .filter((f) => f.bloom > 0.2 && !(this.l.phone && f.opensAt !== null))
      .map((f) => ({ x: f.x + 20, y: f.y + 34, r: f.size * 0.62, a: 0.5 * f.bloom }));
  }

  draw(t: number, dt: number, look: Look, calm: number) {
    const { ctx: g, l, dpr } = this;
    const s = game.snap;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.fade < 1) {
      this.fade = Math.min(1, this.fade + dt / 1.6);
      if (this.fade === 1) this.old = null;
    }
    const playing = s.screen === "play";
    const night = clamp01(look.lamps);

    for (const f of this.leaves) {
      const flower = f.opensAt !== null;
      // On a phone the lanes fill the pond, so spare flowers would read as notes.
      const hide = flower && l.phone && playing;
      const want = !flower ? 1 : hide ? 0 : clamp01((calm - f.opensAt!) / 0.1);
      f.bloom += (want - f.bloom) * Math.min(1, dt * 1.5);
      if (f.bloom < 0.02) continue;
      const [tx, ty] = this.pond.tilt(f.x, f.y);
      const x = f.x + Math.sin(t * 0.23 + f.seed) * 5 - tx * 16;
      const y = f.y + Math.cos(t * 0.19 + f.seed * 1.4) * 4 - ty * 16;
      const sway = Math.sin(t * 0.31 + f.seed) * 0.03 + tx * 0.25;
      const lamp = f.lamp && night > 0.5;
      const e = f.bloom * f.bloom * (3 - 2 * f.bloom);
      if (flower) {
        const size = f.size * (lamp ? 0.72 : 1) * (0.35 + 0.65 * e);
        g.globalAlpha = e;
        g.drawImage(this.shadow, x - size * 0.52 + 6, y - size * 0.3 + 10, size * 1.05, size * 0.8);
        g.globalAlpha = 1;
        this.put(lamp ? "diya" : f.kind, x, y, size, sway * 1.4, e);
        if (lamp) this.light(x, y - size * 0.04, size * 3.4, (0.5 + 0.08 * Math.sin(t * 9 + f.seed) + 0.05 * Math.sin(t * 23)) * night * e);
      } else {
        this.put(f.kind, x, y, f.size, f.rot + sway, l.phone && playing ? 0.82 : 1);
      }
    }

    if (look.rain > 0.2 || this.splashes.length) this.drawSplashes(dt);
    // Panels need calm water behind them.
    if (!s.overlay) {
      if (playing && s.phase !== "end") this.drawLanes(t, dt, look);
      if (s.phase === "play" || s.phase === "end") this.drawNotes(t, night);
      if (game.breath !== null) this.drawBreath(t, game.breath);
    }
    this.drawPetals(dt);
    this.drawFlies(t, night);
    if (!(l.phone && playing)) this.drawCanopy(t, look);
  }

  private drawSplashes(dt: number) {
    const g = this.ctx;
    g.lineWidth = 1;
    for (const p of this.splashes) {
      p.life += dt * 3.2;
      const a = 1 - p.life;
      if (a <= 0) continue;
      g.strokeStyle = `rgba(240,252,250,${a * 0.5})`;
      g.beginPath();
      g.ellipse(p.x, p.y, 2 + p.life * 7, 1.4 + p.life * 5, 0, 0, Math.PI * 2);
      g.stroke();
      if (p.life < 0.35) {
        g.fillStyle = `rgba(255,255,255,${0.75 - p.life * 2})`;
        g.fillRect(p.x - 0.8, p.y - 5 * (1 - p.life * 2), 1.6, 3.4);
      }
    }
    this.splashes = this.splashes.filter((p) => p.life < 1);
  }

  private label(midi: number) {
    return game.snap.touch ? swara(midi) : (LETTERS[midi] ?? swara(midi));
  }

  private lanes: Set<number> = new Set();
  setLanes(keys: Set<number>) {
    this.lanes = keys;
    this.ringLit.clear();
  }

  private drawLanes(_t: number, dt: number, look: Look) {
    const { ctx: g, l } = this;
    const r = Math.min(l.noteSize * 0.44, l.keyW * 0.49);
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (const midi of this.lanes) {
      const x = laneX(l, midi);
      if (x === null) continue;
      const black = isBlack(midi);
      const lit = Math.max(0, (this.ringLit.get(midi) ?? 0) - dt * 2.4);
      this.ringLit.set(midi, lit);
      const down = game.isDown(midi) ? 1 : 0;
      const k = Math.max(down, lit);
      const rr = (black ? r * 0.88 : r) * (1 + 0.1 * k);
      const tint = black ? "206,200,255" : "255,246,226";

      const reach = l.hitY * 0.5;
      const beam = g.createLinearGradient(0, l.hitY - rr - reach, 0, l.hitY - rr);
      beam.addColorStop(0, `rgba(${tint},0)`);
      beam.addColorStop(1, `rgba(${tint},${0.16 + 0.3 * k})`);
      g.fillStyle = beam;
      g.fillRect(x - 0.75, l.hitY - rr - reach, 1.5, reach);

      g.beginPath();
      g.arc(x, l.hitY, rr, 0, Math.PI * 2);
      g.fillStyle = k > 0 ? `rgba(${tint},${0.1 + 0.24 * k})` : css(look.deep, 0.34);
      g.fill();
      g.lineWidth = black ? 1.6 : 1.8;
      g.strokeStyle = `rgba(${tint},${0.62 + 0.38 * k})`;
      g.stroke();
      if (lit > 0) {
        g.beginPath();
        g.arc(x, l.hitY, rr + (1 - lit) * l.noteSize * 0.55, 0, Math.PI * 2);
        g.lineWidth = 1.4;
        g.strokeStyle = `rgba(255,232,170,${lit * 0.8})`;
        g.stroke();
      }
      g.font = `600 ${l.phone ? 12 : 15}px Mukta, sans-serif`;
      g.fillStyle = `rgba(${tint},${0.86})`;
      g.fillText(this.label(midi), x, l.hitY + 1);
    }
  }

  private drawNotes(t: number, night: number) {
    const { ctx: g, l } = this;
    const now = game.songTime();
    // On small screens the score covers the top of the lanes, so flowers surface just below it.
    const tight = l.phone || l.short;
    const top = tight ? (l.short ? 24 : 92) : -l.noteSize * 0.7;
    const run = l.hitY - top;
    const yAt = (left: number) => l.hitY - (left / game.approach) * run;
    // Latest first, so the flower you need next is always on top.
    for (let i = game.notes.length - 1; i >= 0; i--) {
      const n = game.notes[i];
      if (n.state === "done") continue;
      const left = n.t - now;
      const tail = n.t + n.dur - now;
      if (left > game.approach * 1.02) continue;
      const lane = laneX(l, n.midi);
      if (lane === null) continue;
      const held = n.state === "held";
      const y = held ? l.hitY : yAt(left);
      const rise = tight ? clamp01((1 - left / game.approach) * 7) : 1;
      const fadeOut = (n.state === "missed" ? clamp01(1 + left / 0.7) : 1) * rise;
      if (fadeOut <= 0 || y > l.H) continue;
      const far = clamp01(left / game.approach);
      const x = lane + (held ? 0 : Math.sin(t * 0.9 + n.seed) * 9 * Math.min(1, far * 1.7));
      const black = isBlack(n.midi);
      const kind = black ? this.raga.komal : this.raga.flower;
      const size = l.noteSize * (black ? 0.92 : 1) * (0.5 + 0.5 * rise) * (0.72 + 0.28 * clamp01((1 - far) * 5)) * (held ? 1.05 + 0.04 * Math.sin(t * 7) : 1);

      if (n.dur && tail > 0) this.drawStem(t, n, lane, y, Math.max(tight ? top : -40, yAt(tail)), held, fadeOut);

      g.globalAlpha = fadeOut * 0.9;
      g.drawImage(this.shadow, x - size * 0.5 + 5, y - size * 0.3 + 9, size, size * 0.86);
      g.globalAlpha = 1;
      const spin = kind === "marigold" || kind === "frangipani" ? n.seed + t * 0.12 : Math.sin(t * 0.7 + n.seed) * 0.07;
      if (night > 0.4 || held) this.light(x, y, size * (kind === "diya" ? 3 : 2.1), (kind === "diya" ? 0.62 + 0.06 * Math.sin(t * 11 + n.seed) : held ? 0.55 : 0.2 * night) * fadeOut);
      this.put(kind, x, y, size, spin, fadeOut);

      const hy = y + size * HEART[kind];
      const r = Math.max(10.5, l.noteSize * 0.185);
      g.globalAlpha = fadeOut;
      g.beginPath();
      g.arc(x, hy, r, 0, Math.PI * 2);
      g.fillStyle = held ? "#fff3c4" : "#ffdf8c";
      g.fill();
      g.lineWidth = 1;
      g.strokeStyle = "rgba(120,66,10,.55)";
      g.stroke();
      g.fillStyle = "#3b1e08";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `600 ${l.phone ? 11.5 : 15}px Mukta, sans-serif`;
      g.fillText(this.label(n.midi), x, hy + 1);
      g.globalAlpha = 1;
    }
  }

  private drawStem(t: number, n: Note, x: number, y0: number, y1: number, held: boolean, alpha: number) {
    const g = this.ctx;
    const [r, gr, b] = this.paint;
    const tone = (c: RGB) => css([c[0] * (0.4 + 0.6 * r), c[1] * (0.4 + 0.6 * gr), c[2] * (0.4 + 0.6 * b)]);
    const line = (w: number, color: string) => {
      g.beginPath();
      for (let y = y0; y > y1; y -= 12) {
        const k = clamp01((y0 - y) / 60);
        g.lineTo(x + Math.sin(y * 0.026 + t * 1.1 + n.seed) * 5 * k, y);
      }
      g.lineWidth = w;
      g.strokeStyle = color;
      g.stroke();
    };
    g.save();
    g.globalAlpha = alpha;
    g.lineCap = "round";
    g.lineJoin = "round";
    const w = this.l.phone ? 9 : 11;
    if (held) {
      line(w + 9, "rgba(255,205,110,.28)");
      line(w, "#b06a1c");
      line(w - 3.5, "#ffd98a");
    } else {
      line(w, tone([0.13, 0.32, 0.17]));
      line(w - 3.5, tone([0.45, 0.72, 0.36]));
      line(1.6, tone([0.82, 0.96, 0.66]));
    }
    const k = clamp01((y0 - y1) / 60);
    const ex = x + Math.sin(y1 * 0.026 + t * 1.1 + n.seed) * 5 * k;
    g.beginPath();
    g.ellipse(ex, y1 - 3, w * 0.62, w * 0.95, 0, 0, Math.PI * 2);
    g.fillStyle = PETALS[isBlack(n.midi) ? this.raga.komal : this.raga.flower][2];
    g.fill();
    g.restore();
  }

  private drawBreath(t: number, k: number) {
    const { ctx: g, l } = this;
    const { x, y } = l.breath;
    const r = l.breath.r * (0.66 + 0.34 * k);
    [1.32, 1.16, 1].forEach((m, i) => {
      g.beginPath();
      g.arc(x, y, r * m + Math.sin(t * 1.4 + i) * 1.5, 0, Math.PI * 2);
      g.lineWidth = i === 2 ? 2 : 1;
      g.strokeStyle = `rgba(255,246,226,${[0.14, 0.26, 0.72][i]})`;
      g.stroke();
    });
    g.fillStyle = `rgba(255,246,226,${0.05 + 0.07 * k})`;
    g.fill();
  }

  private drawPetals(dt: number) {
    const { ctx: g, l } = this;
    for (const p of this.petals) {
      p.life += dt;
      const drag = Math.exp(-dt * 2.1);
      p.vx *= drag;
      p.vy = p.vy * drag - dt * 5;
      const [tx, ty] = this.pond.tilt(p.x, p.y);
      p.x += (p.vx - tx * 60) * dt;
      p.y += (p.vy - ty * 60) * dt;
      p.rot += p.vr * dt;
      p.vr *= drag;
      const k = p.life / p.max;
      if (k >= 1) continue;
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      g.globalAlpha = Math.min(1, (1 - k) * 1.8) * 0.94;
      g.fillStyle = p.color;
      g.beginPath();
      g.moveTo(-p.size, 0);
      g.quadraticCurveTo(-p.size * 0.1, -p.size * 0.72, p.size, 0);
      g.quadraticCurveTo(-p.size * 0.1, p.size * 0.72, -p.size, 0);
      g.fill();
      g.restore();
    }
    this.petals = this.petals.filter((p) => p.life < p.max).slice(-140);

    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    g.font = `400 ${l.phone ? 19 : 25}px Gotu, serif`;
    for (const w of this.words) {
      w.life += dt * 1.25;
      const a = clamp01(w.life * 8) * clamp01((1 - w.life) * 2.4);
      if (a <= 0) continue;
      const y = w.y - w.life * 20;
      const half = g.measureText(w.text).width / 2 + 8;
      const x = Math.max(half, Math.min(l.W - half, w.x));
      g.lineWidth = 5;
      g.lineJoin = "round";
      g.strokeStyle = `rgba(8,26,26,${a * 0.55})`;
      g.strokeText(w.text, x, y);
      g.fillStyle = `rgba(${w.color},${a})`;
      g.fillText(w.text, x, y);
    }
    this.words = this.words.filter((w) => w.life < 1);
  }

  private drawFlies(t: number, night: number) {
    if (night < 0.2) return;
    const { l } = this;
    const n = Math.round(this.flies.length * night);
    for (let i = 0; i < n; i++) {
      const f = this.flies[i];
      const x = (f.x + 0.13 * Math.sin(t * f.a + f.s) + 0.03 * Math.sin(t * 1.1 + f.s * 3)) * l.W;
      const y = (f.y * 0.92 + 0.1 * Math.cos(t * f.b + f.s * 2)) * l.hitY;
      const pulse = Math.max(0, Math.sin(t * 0.9 + f.s * 5));
      if (pulse > 0.02) {
        this.light(x, y, 34, pulse * 0.55);
        this.light(x, y, 9, pulse);
      }
    }
  }

  /** Out-of-focus leaves above you. Drawn small and stretched, which blurs them. */
  private drawCanopy(t: number, look: Look) {
    const { ctx: g, l } = this;
    const w = l.phone ? l.W * 0.4 : Math.min(520, l.W * 0.4);
    const h = w * 0.72;
    if (!this.canopy) {
      const c = document.createElement("canvas");
      const k = 0.16;
      c.width = Math.round(w * k);
      c.height = Math.round(h * k);
      const p = c.getContext("2d")!;
      p.scale(k, k);
      let seed = 3;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
      const shade = look.paint;
      for (let s = 0; s < 6; s++) {
        let x = -20 + rnd() * w * 0.16;
        let y = -16 - rnd() * 20;
        let a = 0.12 + s * 0.17 + rnd() * 0.12;
        const steps = 5 + Math.floor(rnd() * 3);
        for (let i = 0; i < steps; i++) {
          const len = w * (0.12 + rnd() * 0.12);
          const side = i % 2 ? 0.62 : -0.5;
          p.save();
          p.translate(x, y);
          p.rotate(a + side + rnd() * 0.3);
          p.fillStyle = css([0.05 + 0.05 * rnd() * shade[0], (0.15 + 0.13 * rnd()) * shade[1], (0.09 + 0.05 * rnd()) * shade[2]], 0.94);
          p.beginPath();
          p.moveTo(0, 0);
          p.quadraticCurveTo(len * 0.36, -len * 0.16, len, 0);
          p.quadraticCurveTo(len * 0.36, len * 0.16, 0, 0);
          p.fill();
          p.restore();
          x += Math.cos(a) * w * 0.105;
          y += Math.sin(a) * w * 0.105;
          a += 0.09;
        }
      }
      // Fade towards the open water so no leaf ends in a straight cut.
      const veil = p.createRadialGradient(0, 0, w * 0.2, 0, 0, w * 0.98);
      veil.addColorStop(0, "#000");
      veil.addColorStop(0.45, "rgba(0,0,0,.9)");
      veil.addColorStop(1, "rgba(0,0,0,0)");
      p.globalCompositeOperation = "destination-in";
      p.fillStyle = veil;
      p.fillRect(0, 0, w, h);
      const low = p.createLinearGradient(0, h * 0.55, 0, h);
      low.addColorStop(0, "#000");
      low.addColorStop(1, "rgba(0,0,0,0)");
      p.fillStyle = low;
      p.fillRect(0, 0, w, h);
      this.canopy = c;
    }
    g.save();
    g.imageSmoothingQuality = "high";
    g.globalAlpha = 0.86;
    g.rotate(Math.sin(t * 0.4) * 0.012);
    g.drawImage(this.canopy, -14, -14, w, h);
    g.restore();
    g.save();
    g.globalAlpha = 0.86;
    g.translate(l.W, 0);
    g.scale(-1, 1);
    g.rotate(Math.sin(t * 0.34 + 2) * 0.014);
    g.drawImage(this.canopy, -24, -24, w * 0.86, h * 0.86);
    g.restore();
  }
}

function disc(n: number, stops: [number, string][]) {
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  stops.forEach(([o, color]) => grad.addColorStop(o, color));
  g.fillStyle = grad;
  g.fillRect(0, 0, n, n);
  return c;
}
