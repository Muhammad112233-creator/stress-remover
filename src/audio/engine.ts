import manifest from "./samples/manifest.json";

/* Every sound in the game is a recording. The files are inlined so the game
   works as one HTML file; see ui/Credits.tsx for who made them. */
const files = import.meta.glob<string>("./samples/**/*.mp3", { eager: true, query: "?inline", import: "default" });

export type InstrumentId = "harmonium" | "bansuri" | "sitar" | "dulcimer" | "harp" | "kalimba" | "bowl" | "voice";
export type Bed = "brook" | "birds" | "rain" | "night" | "frogs";
export type Volume = "instrument" | "music" | "nature";
type Group = InstrumentId | "tanpura" | "tabla" | "misc" | "ambience" | "bell";

interface Meta {
  k: string | number;
  /** Measured pitch of the recording as a fractional MIDI note. */
  m?: number;
  ls?: number;
  le?: number;
}
interface Sample {
  buf: AudioBuffer;
  m: number;
  ls: number;
  le: number;
}
export interface Voice {
  release(): void;
}
interface Tone {
  loop: boolean;
  gain: number;
  attack: number;
  release: number;
  vibrato?: { rate: number; cents: number; after: number };
}

const META = manifest as unknown as Record<Group, Meta[]>;

const TONES: Record<InstrumentId, Tone> = {
  harmonium: { loop: true, gain: 0.9, attack: 0.012, release: 0.06 },
  bansuri: { loop: true, gain: 0.95, attack: 0.035, release: 0.08, vibrato: { rate: 4.8, cents: 15, after: 0.35 } },
  voice: { loop: true, gain: 0.85, attack: 0.05, release: 0.12, vibrato: { rate: 5.1, cents: 14, after: 0.3 } },
  sitar: { loop: false, gain: 1.1, attack: 0.002, release: 0 },
  dulcimer: { loop: false, gain: 1.1, attack: 0.002, release: 0 },
  harp: { loop: false, gain: 1.25, attack: 0.002, release: 0 },
  kalimba: { loop: false, gain: 1.25, attack: 0.002, release: 0 },
  bowl: { loop: false, gain: 0.85, attack: 0.004, release: 0 },
};

/** How loud each nature recording sits when its mix value is 1. */
const BED_GAIN: Record<Bed, number> = { brook: 0.95, birds: 0.95, rain: 1.15, night: 0.66, frogs: 0.8 };
export const BEDS: Bed[] = ["brook", "birds", "rain", "night", "frogs"];

/** MP3 decoders add a short, slightly different delay in each browser. The
    recordings carry spare audio after the loop, so nudging both points is safe. */
const LOOP_NUDGE = 0.04;

function decodeBase64(uri: string): ArrayBuffer {
  const text = atob(uri.slice(uri.indexOf(",") + 1));
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i);
  return out.buffer;
}

export class Engine {
  ctx: AudioContext | null = null;
  music!: GainNode;
  private out!: AudioNode;
  private hand!: GainNode;
  private nature!: GainNode;
  private fx!: GainNode;
  private tremolo!: GainNode;
  private meter!: AnalyserNode;
  private meterData = new Uint8Array(256);
  private samples = new Map<string, Sample[]>();
  private shots = new Map<string, AudioBuffer>();
  private loading = new Map<Group, Promise<void>>();
  private beds = new Map<Bed, GainNode>();
  private ringing: { stop: () => void }[] = [];
  private volumes: Record<Volume, number> = { instrument: 0.9, music: 0.7, nature: 0.6 };
  private wanted: Partial<Record<Bed, number>> = {};

  /** Safe to call before a tap: the context stays suspended but can decode. */
  init(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    const ctx = new Ctor({ latencyHint: "interactive" });
    this.ctx = ctx;

    const out = ctx.createDynamicsCompressor();
    out.threshold.value = -14;
    out.knee.value = 18;
    out.ratio.value = 4;
    out.attack.value = 0.006;
    out.release.value = 0.22;
    out.connect(ctx.destination);
    this.out = out;

    const room = ctx.createConvolver();
    room.buffer = this.makeRoom(ctx);
    const wet = ctx.createGain();
    wet.gain.value = 0.85;
    room.connect(wet).connect(out);
    const send = (from: AudioNode, amount: number) => {
      const g = ctx.createGain();
      g.gain.value = amount;
      from.connect(g).connect(room);
    };

    this.hand = ctx.createGain();
    this.tremolo = ctx.createGain();
    this.hand.connect(this.tremolo).connect(out);
    send(this.tremolo, 0.24);
    this.music = ctx.createGain();
    this.music.connect(out);
    send(this.music, 0.3);
    this.fx = ctx.createGain();
    this.fx.connect(out);
    send(this.fx, 0.4);
    this.nature = ctx.createGain();
    this.nature.connect(out);

    this.meter = ctx.createAnalyser();
    this.meter.fftSize = 256;
    this.hand.connect(this.meter);

    // A bellows is never perfectly steady.
    const breath = ctx.createOscillator();
    const depth = ctx.createGain();
    breath.frequency.value = 0.21;
    depth.gain.value = 0.05;
    breath.connect(depth).connect(this.tremolo.gain);
    breath.start();

    this.trem = { osc: ctx.createOscillator(), depth: ctx.createGain() };
    this.trem.osc.frequency.value = 5.4;
    this.trem.depth.gain.value = 0;
    this.trem.osc.connect(this.trem.depth).connect(this.tremolo.gain);
    this.trem.osc.start();

    this.applyVolumes(0);
    return ctx;
  }
  private trem!: { osc: OscillatorNode; depth: GainNode };

  async unlock() {
    const ctx = this.init();
    if (ctx && ctx.state !== "running") {
      try {
        await ctx.resume();
      } catch {
        /* The browser will ask again on the next tap. */
      }
    }
  }

  get time() {
    return this.ctx?.currentTime ?? 0;
  }

  /** The last node before the speakers. */
  get output() {
    return this.out;
  }

  /** Delay between scheduling a sound and hearing it. */
  get latency() {
    const c = this.ctx as (AudioContext & { outputLatency?: number }) | null;
    if (!c) return 0;
    return Math.min(0.24, c.outputLatency || c.baseLatency || 0);
  }

  load(group: Group): Promise<void> {
    const busy = this.loading.get(group);
    if (busy) return busy;
    const ctx = this.init();
    if (!ctx) return Promise.resolve();
    const job = (async () => {
      const list: Sample[] = [];
      await Promise.all(
        (META[group] ?? []).map(async (meta) => {
          const uri = files[`./samples/${group}/${meta.k}.mp3`];
          if (!uri) return;
          const buf = await ctx.decodeAudioData(decodeBase64(uri));
          if (meta.m === undefined) this.shots.set(String(meta.k), buf);
          if (meta.m !== undefined || meta.ls !== undefined) {
            list.push({ buf, m: meta.m ?? 0, ls: meta.ls ?? 0, le: meta.le ?? buf.duration });
            if (group === "ambience") this.samples.set(`bed:${meta.k}`, [list[list.length - 1]]);
          }
        }),
      );
      list.sort((a, b) => a.m - b.m);
      if (group !== "ambience") this.samples.set(group, list);
      if (group === "ambience") this.setNature(this.wanted, 2);
    })();
    this.loading.set(group, job);
    return job;
  }

  has(group: InstrumentId) {
    return !!this.samples.get(group)?.length;
  }

  private pick(group: string, midi: number): Sample | null {
    const list = this.samples.get(group);
    if (!list?.length) return null;
    let best = list[0];
    for (const s of list) if (Math.abs(s.m - midi) < Math.abs(best.m - midi)) best = s;
    return best;
  }

  /**
   * Sound one note. Leave `dur` out for a note held by hand, and call
   * `release()` when the key comes up. `from` slides in from another pitch,
   * the way a flute player joins two notes.
   */
  play(
    id: InstrumentId,
    midi: number,
    o: { at?: number; dur?: number; gain?: number; to?: AudioNode; from?: number } = {},
  ): Voice | null {
    const ctx = this.ctx;
    const s = this.pick(id, midi);
    if (!ctx || !s) return null;
    const tone = TONES[id];
    const t = Math.max(ctx.currentTime, o.at ?? 0);
    const rate = 2 ** ((midi - s.m) / 12);
    const src = ctx.createBufferSource();
    const amp = ctx.createGain();
    const peak = tone.gain * (o.gain ?? 1);
    src.buffer = s.buf;
    src.connect(amp).connect(o.to ?? this.hand);

    if (o.from !== undefined && o.from !== midi) {
      const bend = Math.max(-4, Math.min(4, o.from - midi)) * 0.45;
      src.playbackRate.setValueAtTime(rate * 2 ** (bend / 12), t);
      src.playbackRate.exponentialRampToValueAtTime(rate, t + 0.1);
    } else {
      src.playbackRate.setValueAtTime(rate, t);
    }
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(peak, t + tone.attack);

    if (!tone.loop) {
      src.start(t);
      const handle = {
        stop: () => {
          const n = ctx.currentTime;
          amp.gain.cancelScheduledValues(n);
          amp.gain.setTargetAtTime(0, n, 0.05);
          src.stop(n + 0.4);
        },
      };
      this.ringing.push(handle);
      src.onended = () => (this.ringing = this.ringing.filter((h) => h !== handle));
      if (this.ringing.length > 26) this.ringing.shift()?.stop();
      return { release() {} };
    }

    src.loop = true;
    src.loopStart = s.ls + LOOP_NUDGE;
    src.loopEnd = s.le + LOOP_NUDGE;
    src.start(t);

    let lfo: OscillatorNode | null = null;
    if (tone.vibrato) {
      const v = tone.vibrato;
      lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = v.rate * (0.94 + Math.random() * 0.12);
      depth.gain.value = 0;
      depth.gain.setValueAtTime(0, t);
      depth.gain.setValueAtTime(0, t + v.after);
      depth.gain.linearRampToValueAtTime(rate * (2 ** (v.cents / 1200) - 1), t + v.after + 0.6);
      lfo.connect(depth).connect(src.playbackRate);
      lfo.start(t);
    }

    const end = (at: number) => {
      amp.gain.setTargetAtTime(0, at, tone.release);
      src.stop(at + tone.release * 9);
      lfo?.stop(at + tone.release * 9);
    };
    if (o.dur !== undefined) {
      amp.gain.setValueAtTime(peak, t + Math.max(tone.attack, o.dur - 0.01));
      end(t + Math.max(tone.attack + 0.01, o.dur));
      return { release() {} };
    }
    let done = false;
    return {
      release() {
        if (done) return;
        done = true;
        const n = ctx.currentTime;
        const level = amp.gain.value;
        amp.gain.cancelScheduledValues(n);
        amp.gain.setValueAtTime(level, n);
        end(n + 0.004);
      },
    };
  }

  /** One pluck of a tanpura string. */
  pluck(midi: number, at: number, gain: number, to: AudioNode) {
    const s = this.pick("tanpura", midi);
    if (!this.ctx || !s) return;
    const src = this.ctx.createBufferSource();
    const amp = this.ctx.createGain();
    src.buffer = s.buf;
    src.playbackRate.value = 2 ** ((midi - s.m) / 12);
    amp.gain.value = gain;
    src.connect(amp).connect(to);
    src.start(Math.max(at, this.ctx.currentTime));
  }

  shot(name: string, o: { at?: number; gain?: number; rate?: number; pan?: number; to?: AudioNode } = {}) {
    const buf = this.shots.get(name);
    if (!this.ctx || !buf) return;
    const src = this.ctx.createBufferSource();
    const amp = this.ctx.createGain();
    src.buffer = buf;
    src.playbackRate.value = o.rate ?? 1;
    amp.gain.value = o.gain ?? 1;
    src.connect(amp);
    if (o.pan && this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = o.pan;
      amp.connect(p).connect(o.to ?? this.fx);
    } else {
      amp.connect(o.to ?? this.fx);
    }
    src.start(Math.max(o.at ?? 0, this.ctx.currentTime));
  }

  /** A fingertip on the water. */
  drop(gain = 0.5, pan = 0) {
    this.shot(`drop${1 + Math.floor(Math.random() * 5)}`, { gain, pan, rate: 0.82 + Math.random() * 0.4 });
  }

  /** The bell that opens and closes a level. */
  bell(gain = 0.5, midi = 72) {
    const s = this.pick("bell", midi);
    if (!this.ctx || !s) return;
    const src = this.ctx.createBufferSource();
    const amp = this.ctx.createGain();
    src.buffer = s.buf;
    src.playbackRate.value = 2 ** ((midi - s.m) / 12);
    amp.gain.value = gain;
    src.connect(amp).connect(this.fx);
    src.start();
  }

  setNature(mix: Partial<Record<Bed, number>>, fade = 3) {
    this.wanted = mix;
    const ctx = this.ctx;
    if (!ctx) return;
    for (const bed of BEDS) {
      const target = (mix[bed] ?? 0) * BED_GAIN[bed];
      let g = this.beds.get(bed);
      if (!g) {
        const s = this.samples.get(`bed:${bed}`)?.[0];
        if (!s || target === 0) continue;
        g = ctx.createGain();
        g.gain.value = 0;
        g.connect(this.nature);
        // The same loop twice, half a turn apart, left and right: a wide sound from a mono file.
        for (const side of [-0.8, 0.8]) {
          const src = ctx.createBufferSource();
          src.buffer = s.buf;
          src.loop = true;
          src.loopStart = s.ls + LOOP_NUDGE;
          src.loopEnd = s.le + LOOP_NUDGE;
          src.playbackRate.value = side < 0 ? 1 : 0.985;
          if (ctx.createStereoPanner) {
            const p = ctx.createStereoPanner();
            p.pan.value = side;
            src.connect(p).connect(g);
          } else {
            src.connect(g);
          }
          src.start(0, s.ls + (side < 0 ? 0 : (s.le - s.ls) / 2));
        }
        this.beds.set(bed, g);
      }
      g.gain.cancelScheduledValues(ctx.currentTime);
      g.gain.setTargetAtTime(target, ctx.currentTime, Math.max(0.05, fade / 3));
    }
  }

  setTremolo(on: boolean) {
    if (this.ctx) this.trem.depth.gain.setTargetAtTime(on ? 0.26 : 0, this.ctx.currentTime, 0.08);
  }

  setVolumes(v: Record<Volume, number>) {
    this.volumes = v;
    this.applyVolumes(0.05);
  }
  private applyVolumes(tc: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const put = (g: GainNode, v: number) => (tc ? g.gain.setTargetAtTime(v, t, tc) : (g.gain.value = v));
    put(this.hand, this.volumes.instrument ** 1.6);
    put(this.fx, Math.max(this.volumes.instrument, this.volumes.nature) ** 1.6);
    put(this.music, this.volumes.music ** 1.6);
    put(this.nature, this.volumes.nature ** 1.6);
  }

  /** How loud the player's instrument is right now, 0 to 1. */
  loudness() {
    if (!this.ctx) return 0;
    this.meter.getByteTimeDomainData(this.meterData);
    let sum = 0;
    for (const v of this.meterData) sum += (v - 128) ** 2;
    return Math.min(1, Math.sqrt(sum / this.meterData.length) / 26);
  }

  /** A soft stone room: diffuse noise that darkens as it fades. */
  private makeRoom(ctx: AudioContext) {
    const n = Math.floor(ctx.sampleRate * 2.8);
    const buf = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / ctx.sampleRate;
        const open = 0.07 + 0.55 * Math.exp(-t * 2.4);
        lp += open * (Math.random() * 2 - 1 - lp);
        d[i] = lp * Math.exp(-t * 2.1) * Math.min(1, t / 0.014) * (1 - i / n);
      }
    }
    return buf;
  }
}
