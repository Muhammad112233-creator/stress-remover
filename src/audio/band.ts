import { TAALS, parseTune, scaleOf, type Raga, type Stroke, type TuneEvent } from "../game/ragas";
import type { Engine, Voice } from "./engine";

/** The players around you: tanpura, a quiet harmonium drone, a bansuri that
    answers your phrases, and tabla. All timing runs on the audio clock. */

const AHEAD = 0.28;
/** The recorded tabla is tuned a little above C sharp; bring it down to our Sa. */
const TABLA_TUNE = 2 ** (-1.17 / 12);

interface Hit {
  beat: number;
  stroke: Stroke;
  gain: number;
}

export interface FreeParts {
  tanpura: boolean;
  flute: boolean;
  tabla: boolean;
}

export class Band {
  private out: GainNode | null = null;
  private timer = 0;
  private raga!: Raga;
  private spb = 0.8;
  private origin = 0;
  private pluckNo = 0;
  private drones: Voice[] = [];
  private parts: FreeParts = { tanpura: true, flute: true, tabla: false };
  private song: { t0: number; flute: TuneEvent[]; tabla: Hit[]; f: number; h: number } | null = null;
  private free: { nextPhrase: number; nextHit: number } | null = null;
  private level = 1;

  constructor(private engine: Engine) {}

  /** Wander quietly around a raga: the title screen and free play. */
  startFree(raga: Raga, parts: FreeParts, level = 1) {
    this.begin(raga, 60 / Math.min(raga.bpm, 84), level);
    this.parts = parts;
    this.free = { nextPhrase: this.origin + this.spb * 4, nextHit: 0 };
  }

  setParts(parts: FreeParts) {
    const tabla = parts.tabla && !this.parts.tabla;
    this.parts = parts;
    if (this.free && tabla) {
      const beats = TAALS[this.raga.taal ?? "keherwa"].beats;
      const bar = Math.ceil((this.engine.time - this.origin) / (this.spb * beats)) + 0;
      this.free.nextHit = bar * TAALS[this.raga.taal ?? "keherwa"].hits.length;
    }
    if (!parts.tanpura) this.stopDrones();
    else if (!this.drones.length) this.startDrones();
  }

  /** Tanpura first; the tune waits for `cue`. */
  startSong(raga: Raga, spb: number) {
    this.begin(raga, spb, 1);
    this.parts = { tanpura: true, flute: true, tabla: true };
  }

  /** Pick a downbeat at least `lead` seconds away and start the tune on it. */
  cue(lead: number): number {
    const beat = Math.ceil((this.engine.time + lead - this.origin) / (this.spb * 4)) * 4;
    const t0 = this.origin + beat * this.spb;
    const tune = parseTune(this.raga.tune);
    const hits: Hit[] = [];
    if (this.raga.taal) {
      const taal = TAALS[this.raga.taal];
      for (let b = 0; b < tune.beats; b += taal.beats) {
        for (const [at, stroke, gain] of taal.hits) {
          const quiet = b < 16 ? 0.72 : 1;
          if (b + at < tune.beats) hits.push({ beat: b + at, stroke, gain: gain * quiet });
        }
      }
    }
    this.song = { t0, flute: parseTune(this.raga.flute).events, tabla: hits, f: 0, h: 0 };
    return t0;
  }

  pause() {
    window.clearInterval(this.timer);
    this.timer = 0;
    this.fade(0, 0.05);
  }

  resume(shift: number) {
    this.origin += shift;
    if (this.song) this.song.t0 += shift;
    this.fade(this.level, 0.12);
    this.run();
  }

  stop(fade = 1) {
    window.clearInterval(this.timer);
    this.timer = 0;
    const old = this.out;
    const ctx = this.engine.ctx;
    this.stopDrones();
    this.out = null;
    this.song = null;
    this.free = null;
    if (old && ctx) {
      old.gain.setTargetAtTime(0, ctx.currentTime, fade / 4);
      window.setTimeout(() => old.disconnect(), fade * 1000 + 600);
    }
  }

  private begin(raga: Raga, spb: number, level: number) {
    this.stop(1.2);
    this.raga = raga;
    this.spb = spb;
    this.level = level;
    this.pluckNo = 0;
    const ctx = this.engine.ctx;
    if (!ctx) return;
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(this.engine.music);
    this.fade(level, 0.5);
    this.origin = ctx.currentTime + 0.2;
    this.startDrones();
    this.run();
  }

  private startDrones() {
    if (!this.out) return;
    const fifth = this.raga.drone === 43 ? 55 : 53;
    this.drones = [
      this.engine.play("harmonium", 48, { gain: 0.075, to: this.out }),
      this.engine.play("harmonium", fifth, { gain: 0.05, to: this.out }),
    ].filter((v): v is Voice => !!v);
  }
  private stopDrones() {
    this.drones.forEach((d) => d.release());
    this.drones = [];
  }

  private fade(v: number, tc: number) {
    const ctx = this.engine.ctx;
    if (this.out && ctx) {
      this.out.gain.cancelScheduledValues(ctx.currentTime);
      this.out.gain.setTargetAtTime(v, ctx.currentTime, tc);
    }
  }

  private run() {
    window.clearInterval(this.timer);
    this.timer = window.setInterval(() => this.tick(), 50);
    this.tick();
  }

  private tick() {
    const out = this.out;
    if (!out) return;
    const now = this.engine.time;
    const until = now + AHEAD;
    // The harmonium may still have been decoding when the music began.
    if (this.parts.tanpura && !this.drones.length) this.startDrones();

    // Tanpura: Pa (or Ma), Sa, Sa, low Sa, for as long as the music lasts.
    const gap = this.spb * Math.max(1, Math.round(0.95 / this.spb));
    while (this.origin + this.pluckNo * gap < until) {
      const at = this.origin + this.pluckNo * gap;
      const string = this.pluckNo % 4;
      if (this.parts.tanpura && at > now - 0.05) {
        const midi = [this.raga.drone, 48, 48, 36][string];
        this.engine.pluck(midi, at, [0.21, 0.17, 0.17, 0.2][string], out);
      }
      this.pluckNo++;
    }

    const s = this.song;
    if (s) {
      while (s.f < s.flute.length && s.t0 + s.flute[s.f].beat * this.spb < until) {
        const e = s.flute[s.f];
        const prev = s.flute[s.f - 1];
        const next = s.flute[s.f + 1];
        const joined = prev && Math.abs(prev.beat + prev.len - e.beat) < 0.01;
        const runsOn = next && Math.abs(e.beat + e.len - next.beat) < 0.01;
        this.flute(e.midi, s.t0 + e.beat * this.spb, e.len * this.spb * (runsOn ? 1.02 : 0.9), 0.3, joined ? prev.midi : undefined);
        s.f++;
      }
      while (s.h < s.tabla.length && s.t0 + s.tabla[s.h].beat * this.spb < until) {
        const h = s.tabla[s.h];
        this.tabla(h.stroke, s.t0 + h.beat * this.spb, h.gain * 0.3);
        if (h.beat % 16 === 0) this.engine.shot("manjira", { at: s.t0 + h.beat * this.spb, gain: 0.13, to: out });
        s.h++;
      }
    }

    const f = this.free;
    if (f) {
      if (this.parts.flute && f.nextPhrase < until) f.nextPhrase = this.phrase(f.nextPhrase);
      else if (!this.parts.flute) f.nextPhrase = Math.max(f.nextPhrase, now + this.spb * 2);
      if (this.parts.tabla) {
        const taal = TAALS[this.raga.taal ?? "keherwa"];
        for (;;) {
          const bar = Math.floor(f.nextHit / taal.hits.length);
          const [at, stroke, gain] = taal.hits[f.nextHit % taal.hits.length];
          const when = this.origin + (bar * taal.beats + at) * this.spb;
          if (when >= until) break;
          if (when > now - 0.05) this.tabla(stroke, when, gain * 0.3);
          f.nextHit++;
        }
      }
    }
  }

  private flute(midi: number, at: number, dur: number, gain: number, from?: number) {
    if (this.out) this.engine.play("bansuri", midi, { at, dur, gain, from, to: this.out });
  }

  private tabla(stroke: Stroke, at: number, gain: number) {
    if (!this.out) return;
    const to = this.out;
    const dayan = (name: string, g: number) => this.engine.shot(name, { at, gain: g, rate: TABLA_TUNE, to });
    // Phones can't play this low and headphones play too much of it, so the bass drum stays soft.
    const bayan = (g: number) => this.engine.shot("ge", { at, gain: g * 0.45, to });
    if (stroke === "dha") (dayan("na", gain * 0.9), bayan(gain));
    else if (stroke === "dhin") (dayan("tin", gain * 0.8), bayan(gain * 0.9));
    else if (stroke === "ge") bayan(gain * 0.9);
    else dayan(stroke, gain);
  }

  /** Improvise a short, unhurried line in the raga. Returns when to play next. */
  private phrase(start: number): number {
    const steps = scaleOf(this.raga);
    const notes = [...steps.filter((s) => s >= 7).map((s) => 60 + s), ...steps.map((s) => 72 + s), 84];
    const home = notes.indexOf(72);
    let i = home + Math.floor(Math.random() * 4);
    let t = start;
    let from: number | undefined;
    const count = 3 + Math.floor(Math.random() * 4);
    for (let n = 0; n < count; n++) {
      const last = n === count - 1;
      const beats = last ? 3 + Math.random() * 2 : [0.5, 1, 1, 1.5, 2][Math.floor(Math.random() * 5)];
      this.flute(notes[i], t, beats * this.spb, 0.26, from);
      from = notes[i];
      t += beats * this.spb;
      const pull = i > home + 4 ? -1 : i < home - 1 ? 1 : Math.random() < 0.55 ? -1 : 1;
      i = Math.max(0, Math.min(notes.length - 1, i + pull * (Math.random() < 0.8 ? 1 : 2)));
      if (n === count - 2) i = Math.random() < 0.7 ? home : notes.indexOf(79) >= 0 ? notes.indexOf(79) : home;
    }
    return t + this.spb * (3 + Math.random() * 5);
  }
}
