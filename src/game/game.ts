import { useSyncExternalStore } from "react";
import { Band, type FreeParts } from "../audio/band";
import { Engine, type Bed, type InstrumentId, type Voice, type Volume } from "../audio/engine";
import { RAGAS, parseTune } from "./ragas";

export type Screen = "title" | "levels" | "play" | "results" | "free";
export type Overlay = "pause" | "instruments" | "sound" | "credits" | null;
export type Phase = "in" | "out" | "play" | "end" | null;
export type Judge = "pure" | "sweet" | "soft" | "miss";
export type StopName = "drone" | "bass" | "coupler" | "tremolo";

export interface Note {
  id: number;
  midi: number;
  /** Seconds from the start of the tune. */
  t: number;
  /** Seconds the key should stay down; 0 for a tap. */
  dur: number;
  state: "coming" | "held" | "done" | "missed";
  seed: number;
}

export interface Result {
  score: number;
  best: number;
  newBest: boolean;
  stress: number;
  counts: Record<Judge, number>;
  longest: number;
  lotus: number;
  cleared: boolean;
  worry: string;
}

interface Saved {
  best: Record<string, { score: number; lotus: number }>;
  day: number;
  /** The furthest day reached. Earlier, slower days stay open. */
  topDay: number;
  instrument: InstrumentId;
  volumes: Record<Volume, number>;
}

export interface Snap {
  screen: Screen;
  overlay: Overlay;
  phase: Phase;
  level: number;
  day: number;
  topDay: number;
  score: number;
  stress: number;
  streak: number;
  mult: number;
  result: Result | null;
  instrument: InstrumentId;
  tuning: InstrumentId | null;
  stops: Record<StopName, boolean>;
  volumes: Record<Volume, number>;
  natureMix: Partial<Record<Bed, number>>;
  best: Saved["best"];
  worry: string;
  starting: boolean;
  free: FreeParts & { raga: number };
  octave: number;
  touch: boolean;
}

export const BREATH = 3.8;
const START_STRESS = 100;
export const CLEAR_AT = 35;
const STORE = "stress-remover:v1";
const POINTS: Record<Judge, number> = { pure: 100, sweet: 75, soft: 40, miss: 0 };
const WORRIES = [
  "deadlines", "unread mail", "traffic", "what if", "the to-do list", "rent",
  "that meeting", "3 am thoughts", "notifications", "running late", "too many tabs", "Monday",
];

type Events = {
  press: [midi: number];
  release: [midi: number];
  hit: [note: Note, judge: Judge];
  finish: [note: Note];
  miss: [note: Note];
  words: [list: string[]];
};

type Listener = (...a: unknown[]) => void;

class Emitter {
  private map = new Map<keyof Events, Set<Listener>>();
  on<K extends keyof Events>(k: K, f: (...a: Events[K]) => void) {
    const set = this.map.get(k) ?? new Set<Listener>();
    set.add(f as unknown as Listener);
    this.map.set(k, set);
    return () => void set.delete(f as unknown as Listener);
  }
  emit<K extends keyof Events>(k: K, ...a: Events[K]) {
    this.map.get(k)?.forEach((f) => f(...a));
  }
}

function load(): Saved {
  const blank: Saved = {
    best: {},
    day: 1,
    topDay: 1,
    instrument: "harmonium",
    volumes: { instrument: 0.9, music: 0.7, nature: 0.6 },
  };
  try {
    const raw = JSON.parse(localStorage.getItem(STORE) ?? "{}") as Partial<Saved>;
    return { ...blank, ...raw, volumes: { ...blank.volumes, ...raw.volumes } };
  } catch {
    return blank;
  }
}

const smooth = (x: number) => x * x * (3 - 2 * x);

class Game {
  engine = new Engine();
  events = new Emitter();
  notes: Note[] = [];
  approach = 3;
  /** 0 to 1 while the breath before a level is running, otherwise null. */
  breath: number | null = null;

  /** Last known window width, to tell a rotation from an on-screen keyboard. */
  width = 0;

  private band = new Band(this.engine);
  private listeners = new Set<() => void>();
  private held = new Map<number, Voice[]>();
  private droneVoices: Voice[] = [];
  private essentials: Promise<unknown> | null = null;
  private awake = false;
  private t0 = 0;
  private spb = 0.8;
  private windows: [number, number, number] = [0.1, 0.2, 0.3];
  private relief = 1;
  private first = 0;
  private endAt = 0;
  private phaseAt = 0;
  private pausedAt: number | null = null;
  private counts: Record<Judge, number> = { pure: 0, sweet: 0, soft: 0, miss: 0 };
  private longest = 0;
  private nextKoel = 0;
  private clockShift = 0;
  /** Output delay, measured once per tune so the flowers never jitter. */
  private lag = 0;

  snap: Snap;

  constructor() {
    const s = load();
    const next = RAGAS.findIndex((r) => !s.best[r.id]?.lotus);
    this.snap = {
      screen: "title",
      overlay: null,
      phase: null,
      level: next < 0 ? 0 : next,
      day: s.day,
      topDay: Math.max(s.day, s.topDay),
      score: 0,
      stress: START_STRESS,
      streak: 0,
      mult: 1,
      result: null,
      instrument: s.instrument,
      tuning: null,
      stops: { drone: false, bass: false, coupler: false, tremolo: false },
      volumes: s.volumes,
      natureMix: {},
      best: s.best,
      worry: "",
      starting: false,
      free: { raga: 0, tanpura: true, flute: true, tabla: false },
      octave: 0,
      touch: typeof window !== "undefined" && window.matchMedia("(hover: none) and (pointer: coarse)").matches,
    };
  }

  subscribe = (f: () => void) => {
    this.listeners.add(f);
    return () => void this.listeners.delete(f);
  };

  set(patch: Partial<Snap>) {
    this.snap = { ...this.snap, ...patch };
    this.listeners.forEach((f) => f());
  }

  private save() {
    const { best, day, topDay, instrument, volumes } = this.snap;
    try {
      localStorage.setItem(STORE, JSON.stringify({ best, day, topDay, instrument, volumes }));
    } catch {
      /* Private browsing: the game still works, it just won't remember. */
    }
  }

  /* ---------- sound that belongs to the place ---------- */

  /** Decode the recordings as soon as the page opens, before any tap. */
  prepare() {
    if (this.essentials) return this.essentials;
    const e = this.engine;
    e.init();
    e.setVolumes(this.snap.volumes);
    this.essentials = Promise.all([e.load(this.snap.instrument), e.load("harmonium"), e.load("tanpura"), e.load("bansuri"), e.load("misc")]);
    void this.essentials.then(() => Promise.all([e.load("ambience"), e.load("tabla"), e.load("bell")]));
    return this.essentials;
  }

  /** Browsers only allow sound after a tap or key press. */
  wake() {
    if (this.awake) {
      void this.engine.unlock();
      return;
    }
    this.awake = true;
    void this.engine.unlock().then(async () => {
      this.engine.setNature(RAGAS[this.place].nature, 4);
      this.set({ natureMix: RAGAS[this.place].nature });
      await this.prepare();
      if (this.snap.screen === "title" || this.snap.screen === "levels") this.idleMusic();
    });
  }

  get isAwake() {
    return this.awake;
  }

  private idleMusic() {
    if (this.awake) this.band.startFree(RAGAS[this.snap.level], { tanpura: true, flute: true, tabla: false }, 0.8);
  }

  private settle(raga: number) {
    const nature = RAGAS[raga].nature;
    this.engine.setNature(nature, 4);
    this.set({ natureMix: nature });
  }

  /** Which hour of the day the pond is showing. */
  get place() {
    return this.snap.screen === "free" ? this.snap.free.raga : this.snap.level;
  }

  /* ---------- clock ---------- */

  /** The audio clock, smoothed between its coarse updates. */
  clock() {
    const p = performance.now() / 1000;
    const ctx = this.engine.ctx;
    if (ctx && ctx.state === "running") {
      const gap = ctx.currentTime - p;
      this.clockShift = Math.abs(gap - this.clockShift) > 0.07 ? gap : this.clockShift + (gap - this.clockShift) * 0.04;
    }
    return p + this.clockShift;
  }

  songTime() {
    if (this.snap.phase === "in" || this.snap.phase === "out") return -99;
    const now = this.pausedAt ?? this.clock();
    return now - this.lag - this.t0;
  }

  /** How much of the tune has gone by, 0 to 1. */
  progress() {
    if (this.snap.phase === "end" || this.snap.screen === "results") return 1;
    if (this.snap.phase !== "play") return 0;
    return Math.max(0, Math.min(1, this.songTime() / this.endAt));
  }

  /* ---------- moving between screens ---------- */

  goTitle() {
    this.leaveTune();
    this.set({ screen: "title", overlay: null, phase: null, octave: 0 });
    this.settle(this.snap.level);
    this.idleMusic();
  }

  goLevels() {
    this.leaveTune();
    this.set({ screen: "levels", overlay: null, phase: null, octave: 0 });
    this.settle(this.snap.level);
    this.idleMusic();
  }

  /** Look at an hour on the levels screen without starting it. */
  browse(level: number) {
    if (level === this.snap.level) return;
    this.set({ level });
    this.settle(level);
    this.idleMusic();
  }

  goFree() {
    this.wakeQuietly();
    this.leaveTune();
    const raga = this.snap.level;
    this.set({ screen: "free", overlay: null, phase: null, free: { ...this.snap.free, raga } });
    this.settle(raga);
    this.band.startFree(RAGAS[raga], this.snap.free);
  }

  setFree(patch: Partial<Snap["free"]>) {
    const free = { ...this.snap.free, ...patch };
    this.set({ free });
    if (patch.raga !== undefined) {
      this.settle(patch.raga);
      this.band.startFree(RAGAS[patch.raga], free);
    } else {
      this.band.setParts(free);
    }
  }

  private wakeQuietly() {
    this.awake = true;
    void this.engine.unlock();
  }

  private leaveTune() {
    this.notes = [];
    this.breath = null;
    this.pausedAt = null;
    this.releaseAll();
    this.events.emit("words", []);
  }

  async startLevel(level: number) {
    if (this.snap.starting) return;
    this.wakeQuietly();
    this.set({ starting: true });
    await this.engine.unlock();
    await this.prepare();

    const raga = RAGAS[level];
    // Each new day round the clock is a little quicker and a little stricter.
    const pace = 1 + 0.12 * (this.snap.day - 1);
    const strict = Math.max(0.6, 1 - 0.1 * (this.snap.day - 1));
    this.leaveTune();
    this.spb = 60 / (raga.bpm * pace);
    this.approach = raga.approach / Math.min(1.5, pace);
    this.windows = raga.windows.map((w) => (w * strict) / 1000) as [number, number, number];
    const { events } = parseTune(raga.tune);
    this.notes = events.map((e, id) => ({
      id,
      midi: e.midi,
      t: e.beat * this.spb,
      dur: e.hold ? (e.len - 0.35) * this.spb : 0,
      state: "coming",
      seed: (id * 2.399) % (Math.PI * 2),
    }));
    const weight = this.notes.reduce((n, x) => n + (x.dur ? 1.4 : 1), 0);
    this.relief = START_STRESS / (weight * 0.84);
    this.first = 0;
    this.counts = { pure: 0, sweet: 0, soft: 0, miss: 0 };
    this.longest = 0;
    this.endAt = Math.max(...this.notes.map((n) => n.t + n.dur)) + this.spb;

    this.band.startSong(raga, this.spb);
    this.engine.bell(0.42);
    this.phaseAt = this.clock();
    this.breath = 0;
    this.set({
      screen: "play",
      overlay: null,
      phase: "in",
      level,
      score: 0,
      stress: START_STRESS,
      streak: 0,
      mult: 1,
      result: null,
      starting: false,
      octave: 0,
    });
    this.settle(level);

    const pool = [...WORRIES].sort(() => Math.random() - 0.5).slice(0, 4);
    const own = this.snap.worry.trim();
    this.events.emit("words", own ? [own, ...pool.slice(0, 3)] : pool);
  }

  nextLevel() {
    if (this.snap.level < RAGAS.length - 1) return this.startLevel(this.snap.level + 1);
    this.set({ topDay: Math.max(this.snap.topDay, this.snap.day + 1) });
    this.setDay(this.snap.day + 1);
    return this.startLevel(0);
  }

  /** Each day is a little faster than the one before. */
  setDay(day: number) {
    this.set({ day: Math.max(1, Math.min(this.snap.topDay, day)) });
    this.save();
  }

  skipBreath() {
    if (this.snap.phase === "in" || this.snap.phase === "out") this.beginTune();
  }

  private beginTune() {
    this.breath = null;
    this.lag = this.engine.latency;
    const lead = this.approach + 0.25;
    const t0 = this.band.cue(lead);
    // If this device has no working sound, the flowers still need a clock.
    this.t0 = this.engine.ctx?.state === "running" ? t0 : this.clock() + lead;
    this.set({ phase: "play" });
  }

  /* ---------- pausing and panels ---------- */

  open(overlay: Exclude<Overlay, null>) {
    if (this.snap.screen === "play" && this.pausedAt === null) {
      this.pausedAt = this.clock();
      this.band.pause();
      this.releaseAll();
    }
    this.set({ overlay });
  }

  close() {
    if (this.snap.screen === "play" && this.snap.overlay !== "pause") return this.set({ overlay: "pause" });
    void this.resume();
  }

  async resume() {
    // Coming back from another tab, the audio clock may still be waking up.
    if (this.pausedAt !== null) await this.engine.unlock();
    if (this.pausedAt !== null) {
      // Step back a little so the flowers drift in again before you play.
      const shift = this.clock() - this.pausedAt + (this.snap.phase === "play" ? 1.3 : 0.2);
      this.t0 += shift;
      this.phaseAt += shift;
      this.pausedAt = null;
      this.lag = this.engine.latency;
      this.band.resume(shift);
    }
    this.set({ overlay: null });
  }

  /* ---------- playing ---------- */

  /** `key` is a key on the instrument as drawn; the octave shift only changes what it sounds. */
  press(key: number) {
    if (this.held.has(key)) return;
    this.wake();
    const { instrument, stops, octave } = this.snap;
    const midi = key + octave * 12;
    const voices = [this.engine.play(instrument, midi, { gain: 0.94 + Math.random() * 0.12 })];
    if (stops.bass) voices.push(this.engine.play(instrument, midi - 12, { gain: 0.55 }));
    if (stops.coupler) voices.push(this.engine.play(instrument, midi + 12, { gain: 0.42 }));
    this.held.set(key, voices.filter((v): v is Voice => !!v));
    this.events.emit("press", key);
    if (this.snap.screen === "play" && this.snap.phase === "play" && !this.snap.overlay) this.judge(key);
  }

  release(key: number) {
    const voices = this.held.get(key);
    if (!voices) return;
    voices.forEach((v) => v.release());
    this.held.delete(key);
    this.events.emit("release", key);
    const n = this.notes.find((x) => x.state === "held" && x.midi === key);
    if (n) this.finishHold(n, (this.songTime() - n.t) / n.dur);
  }

  releaseAll() {
    [...this.held.keys()].forEach((k) => this.release(k));
  }

  isDown(key: number) {
    return this.held.has(key);
  }

  private judge(key: number) {
    const t = this.songTime();
    const [pure, sweet, soft] = this.windows;
    let crowded = false;
    for (let i = this.first; i < this.notes.length; i++) {
      const n = this.notes[i];
      if (n.t - t > soft) break;
      if (n.state !== "coming") continue;
      const off = Math.abs(n.t - t);
      if (n.midi !== key) {
        if (off < sweet) crowded = true;
        continue;
      }
      if (off > soft) continue;
      const j: Judge = off <= pure ? "pure" : off <= sweet ? "sweet" : "soft";
      n.state = n.dur ? "held" : "done";
      const streak = this.snap.streak + 1;
      const mult = Math.min(4, 1 + Math.floor(streak / 12));
      this.longest = Math.max(this.longest, streak);
      this.counts[j]++;
      const ease = { pure: 1, sweet: 0.82, soft: 0.5, miss: 0 }[j];
      this.set({
        streak,
        mult,
        score: this.snap.score + POINTS[j] * mult,
        stress: Math.max(0, this.snap.stress - this.relief * ease),
      });
      this.events.emit("hit", n, j);
      return;
    }
    // Playing extra notes is fine. Pressing the wrong key when a flower is due ends the streak.
    if (crowded && this.snap.streak) this.set({ streak: 0, mult: 1 });
  }

  private finishHold(n: Note, part: number) {
    n.state = "done";
    if (part < 0.35) return;
    const kept = Math.min(1, part);
    this.set({
      score: this.snap.score + Math.round(6 * kept) * 10 * this.snap.mult,
      stress: Math.max(0, this.snap.stress - this.relief * 0.4 * kept),
    });
    if (kept > 0.8) this.events.emit("finish", n);
  }

  /** Called once per frame. */
  update() {
    const now = this.clock();
    const s = this.snap;
    if (this.awake && RAGAS[this.place].koel && !s.overlay && now > this.nextKoel) {
      if (this.nextKoel) {
        this.engine.shot(Math.random() < 0.5 ? "koel1" : "koel2", {
          gain: 0.16 * s.volumes.nature,
          pan: Math.random() * 1.6 - 0.8,
          rate: 0.96 + Math.random() * 0.08,
        });
      }
      this.nextKoel = now + 14 + Math.random() * 20;
    }
    if (s.screen !== "play" || s.overlay) return;

    if (s.phase === "in" || s.phase === "out") {
      const e = (now - this.phaseAt) / BREATH;
      if (e < 1) this.breath = smooth(Math.max(0, e));
      else if (e < 2) {
        this.breath = 1 - smooth(e - 1);
        if (s.phase === "in") this.set({ phase: "out" });
      } else this.beginTune();
      return;
    }

    if (s.phase === "play") {
      const t = this.songTime();
      const late = this.windows[2];
      for (let i = this.first; i < this.notes.length; i++) {
        const n = this.notes[i];
        if (n.t - t > 0) break;
        if (n.state === "coming" && t - n.t > late) {
          n.state = "missed";
          this.counts.miss++;
          this.set({
            streak: 0,
            mult: 1,
            stress: Math.min(100, this.snap.stress + this.relief * RAGAS[s.level].missCost),
          });
          this.events.emit("miss", n);
        } else if (n.state === "held" && t >= n.t + n.dur) {
          this.finishHold(n, 1);
        }
      }
      while (this.first < this.notes.length && this.notes[this.first].state !== "coming" && this.notes[this.first].state !== "held") this.first++;
      if (t > this.endAt) {
        this.phaseAt = now;
        this.engine.bell(0.5, 72);
        this.set({ phase: "end" });
      }
      return;
    }

    if (s.phase === "end" && now - this.phaseAt > 2.4) this.showResults();
  }

  private showResults() {
    const s = this.snap;
    const raga = RAGAS[s.level];
    const total = this.notes.length;
    const cleared = s.stress <= CLEAR_AT;
    const lotus = !cleared ? 0 : s.stress <= 2 && this.counts.miss <= total * 0.04 ? 3 : s.stress <= 14 ? 2 : 1;
    const prev = s.best[raga.id];
    const best = {
      ...s.best,
      [raga.id]: { score: Math.max(prev?.score ?? 0, s.score), lotus: Math.max(prev?.lotus ?? 0, lotus) },
    };
    this.band.startFree(raga, { tanpura: true, flute: true, tabla: false }, 0.8);
    this.set({
      screen: "results",
      phase: null,
      best,
      result: {
        score: s.score,
        best: best[raga.id].score,
        newBest: s.score > (prev?.score ?? 0) && s.score > 0,
        stress: Math.round(s.stress),
        counts: { ...this.counts },
        longest: this.longest,
        lotus,
        cleared,
        worry: s.worry.trim(),
      },
      worry: cleared ? "" : s.worry,
    });
    this.save();
  }

  /* ---------- the instrument ---------- */

  async setInstrument(id: InstrumentId) {
    this.releaseAll();
    this.wakeQuietly();
    this.set({ instrument: id, tuning: this.engine.has(id) ? null : id });
    this.save();
    await this.engine.load(id);
    if (this.snap.instrument !== id) return;
    this.set({ tuning: null });
    // A few notes to say hello, unless a tune is already going.
    if (this.snap.screen === "play" && !this.snap.overlay) return;
    [60, 64, 67].forEach((m, i) => this.engine.play(id, m, { at: this.engine.time + 0.02 + i * 0.2, dur: 0.55, gain: 0.8 }));
  }

  setStop(name: StopName) {
    const stops = { ...this.snap.stops, [name]: !this.snap.stops[name] };
    this.wake();
    this.set({ stops });
    if (name === "tremolo") this.engine.setTremolo(stops.tremolo);
    if (name === "drone") {
      this.droneVoices.forEach((v) => v.release());
      const fifth = RAGAS[this.place].drone === 43 ? 55 : 53;
      this.droneVoices = stops.drone
        ? [this.engine.play("harmonium", 48, { gain: 0.34 }), this.engine.play("harmonium", fifth, { gain: 0.24 })].filter((v): v is Voice => !!v)
        : [];
    }
  }

  shiftOctave(by: number) {
    const octave = Math.max(-1, Math.min(1, this.snap.octave + by));
    if (octave === this.snap.octave) return;
    this.releaseAll();
    this.set({ octave });
  }

  setVolume(name: Volume, v: number) {
    const volumes = { ...this.snap.volumes, [name]: v };
    this.set({ volumes });
    this.engine.setVolumes(volumes);
    this.save();
  }

  toggleBed(bed: Bed) {
    const mix = { ...this.snap.natureMix, [bed]: this.snap.natureMix[bed] ? 0 : 0.8 };
    this.wakeQuietly();
    this.set({ natureMix: mix });
    this.engine.setNature(mix, 1.5);
  }
}

export const game = new Game();

export function useGame<T>(select: (s: Snap) => T): T {
  return useSyncExternalStore(game.subscribe, () => select(game.snap));
}

/** Physical key positions, so the layout works on any keyboard language. */
export const KEY_CODES: Record<string, number> = {
  KeyA: 60, KeyW: 61, KeyS: 62, KeyE: 63, KeyD: 64, KeyF: 65, KeyT: 66, KeyG: 67, KeyY: 68,
  KeyH: 69, KeyU: 70, KeyJ: 71, KeyK: 72, KeyO: 73, KeyL: 74, KeyP: 75, Semicolon: 76, Quote: 77,
};
export const LETTERS: Record<number, string> = Object.fromEntries(
  Object.entries(KEY_CODES).map(([code, midi]) => [midi, code === "Semicolon" ? ";" : code === "Quote" ? "'" : code.slice(3)]),
);
