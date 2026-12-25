import type { Bed } from "../audio/engine";

/**
 * Eight levels, one for each prahar: the three-hour watches that Hindustani
 * music divides the day into. Every raga here belongs to its hour, and the set
 * happens to climb in difficulty by itself, from white keys only at sunrise to
 * three black keys before the next dawn.
 */

export type FlowerId = "lotus-pink" | "lotus-white" | "lily-violet" | "marigold" | "frangipani" | "diya";
export type TaalId = "keherwa" | "keherwa-fast" | "dadra" | "teental";
export type Stroke = "dha" | "dhin" | "na" | "tin" | "te" | "ge" | "ke";

export interface Raga {
  id: string;
  name: string;
  deva: string;
  from: number;
  to: number;
  when: string;
  mood: string;
  hint: string | null;
  bpm: number;
  taal: TaalId | null;
  /** The first string of the tanpura: Pa, or Ma for ragas without Pa. */
  drone: 43 | 41;
  scale: string;
  tune: string[];
  flute: string[];
  /** Seconds a flower takes to drift to its ring. */
  approach: number;
  /** Timing windows in ms: pure, sweet, soft. */
  windows: [number, number, number];
  missCost: number;
  flower: FlowerId;
  komal: FlowerId;
  nature: Partial<Record<Bed, number>>;
  rain: number;
  koel: boolean;
}

/* Notation: S r R g G m M P d D n N (lower case = komal, M = tivra Ma).
   ' is an octave up, :n is the length in beats, _ means hold, + joins two
   notes, - rests and | is only there to make the bars readable. */
const STEP: Record<string, number> = { S: 0, r: 1, R: 2, g: 3, G: 4, m: 5, M: 6, P: 7, d: 8, D: 9, n: 10, N: 11 };
const TOKEN = /^(-|[SrRgGmMPdDnN]'*(?:\+[SrRgGmMPdDnN]'*)*)(?::([\d.]+))?(_)?$/;

export interface TuneEvent {
  beat: number;
  midi: number;
  len: number;
  hold: boolean;
}

export function parseTune(lines: string[]): { events: TuneEvent[]; beats: number } {
  const events: TuneEvent[] = [];
  let beat = 0;
  for (const token of lines.join(" ").split(/\s+/)) {
    if (!token || token === "|") continue;
    const m = TOKEN.exec(token);
    if (!m) throw new Error(`Bad note "${token}"`);
    const len = m[2] ? parseFloat(m[2]) : 1;
    if (m[1] !== "-") {
      for (const n of m[1].split("+")) {
        events.push({ beat, midi: 60 + STEP[n[0]] + 12 * (n.length - 1), len, hold: !!m[3] });
      }
    }
    beat += len;
  }
  return { events, beats: beat };
}

export const scaleOf = (raga: Raga) => raga.scale.split(" ").map((s) => STEP[s]);

const SWARA = ["Sa", "re", "Re", "ga", "Ga", "Ma", "Má", "Pa", "dha", "Dha", "ni", "Ni"];
export const swara = (midi: number) => SWARA[((midi % 12) + 12) % 12];
export const isBlack = (midi: number) => [1, 3, 6, 8, 10].includes(((midi % 12) + 12) % 12);

export const TAALS: Record<TaalId, { beats: number; hits: [number, Stroke, number][] }> = {
  keherwa: {
    beats: 8,
    hits: [[0, "dha", 1], [1, "ge", 0.55], [2, "na", 0.8], [3, "te", 0.5], [4, "na", 0.75], [5, "ke", 0.5], [6, "dhin", 0.85], [7, "na", 0.6]],
  },
  "keherwa-fast": {
    beats: 4,
    hits: [[0, "dha", 1], [0.5, "ge", 0.5], [1, "na", 0.75], [1.5, "te", 0.45], [2, "na", 0.7], [2.5, "ke", 0.45], [3, "dhin", 0.8], [3.5, "na", 0.55]],
  },
  dadra: {
    beats: 6,
    hits: [[0, "dha", 1], [1, "dhin", 0.7], [2, "na", 0.7], [3, "na", 0.75], [4, "tin", 0.65], [5, "na", 0.6]],
  },
  teental: {
    beats: 16,
    hits: [
      [0, "dha", 1], [1, "dhin", 0.75], [2, "dhin", 0.7], [3, "dha", 0.75],
      [4, "dha", 0.85], [5, "dhin", 0.7], [6, "dhin", 0.7], [7, "dha", 0.7],
      [8, "dha", 0.8], [9, "tin", 0.6], [10, "tin", 0.6], [11, "na", 0.65],
      [12, "na", 0.7], [13, "dhin", 0.75], [14, "dhin", 0.7], [15, "dha", 0.75],
    ],
  },
};

export const RAGAS: Raga[] = [
  {
    id: "bilaval",
    name: "Bilaval",
    deva: "बिलावल",
    from: 6,
    to: 9,
    when: "6 to 9\u00a0am",
    mood: "First light on the water, and an open scale to wake up with.",
    hint: "Press the key when a flower reaches its ring.",
    bpm: 76,
    taal: null,
    drone: 43,
    scale: "S R G m P D N",
    approach: 3.7,
    windows: [120, 220, 340],
    missCost: 0.5,
    flower: "lotus-pink",
    komal: "lily-violet",
    nature: { brook: 0.55, birds: 0.8 },
    rain: 0,
    koel: true,
    tune: [
      "S:2 R:2 G:2 -:2 | G:2 R:2 S:2 -:2",
      "S:2 G:2 P:2 -:2 | P:2 G:2 R:2 -:2",
      "G:2 P:2 D:2 P:2 | G:2 R:1 G:1 S:2 -:2",
      "P:2 D:2 S':2 -:2 | D:2 P:1 G:1 R:2 -:2",
      "S:1 R:1 G:2 P:2 G:2 | R:2 G:1 R:1 S:2 -:2",
    ],
    flute: [
      "S':5 -:1 G':1 R':1 | S':5 -:1 P:1 D:1",
      "S':5 -:1 P':1 G':1 | R':5 -:1 G':1 P':1",
      "D':2 P':2 G':2 P':1 G':1 | R':3 S':3 -:2",
      "-:6 S'':1 N':1 | D':2 P':2 -:2 G':1 R':1",
      "S':8 | R':4 S':4",
    ],
  },
  {
    id: "deshkar",
    name: "Deshkar",
    deva: "देशकार",
    from: 9,
    to: 12,
    when: "9\u00a0am to noon",
    mood: "Five notes and full sun on the pebbles.",
    hint: "If a flower trails a stem, hold the key until the stem runs out.",
    bpm: 84,
    taal: "keherwa",
    drone: 43,
    scale: "S R G P D",
    approach: 3.3,
    windows: [110, 200, 310],
    missCost: 0.6,
    flower: "frangipani",
    komal: "lily-violet",
    nature: { brook: 0.8, birds: 0.6 },
    rain: 0,
    koel: true,
    tune: [
      "D:2_ P:1 G:1 P:2_ -:2 | G:1 P:1 D:1 P:1 G:2_ -:2",
      "S:1 G:1 P:1 D:1 P:2_ -:2 | G:1 P:1 G:1 R:1 S:2_ -:2",
      "P:1 D:1 S':2_ D:1 P:1 D:2_ | G:1 P:1 D:1 P:1 G:1 R:1 S:2_",
      "S':2_ D:1 S':1 D:1 P:1 G:2_ | P:1 D:1 P:1 G:1 R:1 S:1 -:2",
      "G:1 R:1 S:1 R:1 G:1 P:1 D:2_ | S':1 D:1 P:1 G:1 P:1 D:1 P:2_",
      "S:1 R:1 G:1 P:1 D:2_ D:1 P:1 | G:1 P:1 G:1 R:1 S:4_",
    ],
    flute: [
      "S':6 D:1 S':1 | R':6 G':1 R':1",
      "S':6 G':1 P':1 | D':2 P':2 G':2 -:2",
      "P':4 D':4 | G':4 S':4",
      "-:6 P':1 D':1 | S'':4 D':2 P':2",
      "G':8 | D':4 P':4",
      "S':8 | G':2 R':2 S':4",
    ],
  },
  {
    id: "sarang",
    name: "Vrindavani Sarang",
    deva: "वृंदावनी सारंग",
    from: 12,
    to: 15,
    when: "Noon to\u00a03\u00a0pm",
    mood: "Warm rain at midday, soft on the leaves.",
    hint: "Violet lilies belong to the black keys.",
    bpm: 90,
    taal: "keherwa",
    drone: 43,
    scale: "S R m P n N",
    approach: 3,
    windows: [100, 185, 285],
    missCost: 0.7,
    flower: "lotus-white",
    komal: "lily-violet",
    nature: { rain: 1, brook: 0.3 },
    rain: 1,
    koel: false,
    tune: [
      "S:1 R:1 m:1 P:1 n:2_ P:2 | m:1 P:1 m:1 R:1 S:2_ -:2",
      "R:1 m:1 P:1 N:1 S':2_ -:2 | S':1 n:1 P:1 m:1 R:2_ -:2",
      "P:1 n:1 P:1 m:1 R:1 m:1 P:2_ | n:1 P:1 m:1 R:1 m:1 R:1 S:2_",
      "m:1 P:1 N:1 S':1 N:1 S':1 n:2_ | P:1 m:1 P:1 n:1 P:1 m:1 R:2_",
      "R:.5 m:.5 P:1 n:1 P:1 m:.5 P:.5 m:1 R:2_ | S:1 R:1 m:1 P:1 N:1 S':1 S':2_",
      "S':1 n:1 P:1 m:1 P:.5 m:.5 R:1 S:2_ | R:1 m:1 P:1 n:1 P:1 m:1 R:2_",
      "n:1 P:1 m:1 R:1 m:1 P:1 N:1 S':1 | n:1 P:1 m:1 R:1 S:4_",
    ],
    flute: [
      "R':6 m':1 P':1 | S':6 n:1 S':1",
      "R':6 S'':1 n':1 | P':6 m':1 R':1",
      "m':4 R':4 | S':8",
      "S'':4 n':4 | P':4 m':2 R':2",
      "R':8 | P':4 S'':4",
      "n':4 P':4 | m':4 R':4",
      "P':4 m':4 | R':2 S':6",
    ],
  },
  {
    id: "bhimpalasi",
    name: "Bhimpalasi",
    deva: "भीमपलासी",
    from: 15,
    to: 18,
    when: "3 to 6\u00a0pm",
    mood: "Low amber light, and a tune that sways in threes.",
    hint: null,
    bpm: 96,
    taal: "dadra",
    drone: 43,
    scale: "S R g m P D n",
    approach: 2.8,
    windows: [92, 170, 265],
    missCost: 0.8,
    flower: "marigold",
    komal: "lily-violet",
    nature: { brook: 0.7, birds: 0.35 },
    rain: 0,
    koel: true,
    tune: [
      "S:1 g:1 m:1 P:2_ m:1 | g:1 m:1 P:1 g:2_ R:1",
      "S:2_ R:1 g:1 m:1 P:1 | m:1 g:1 R:1 S:2_ -:1",
      "P:1 n:1 S':1 n:2_ D:1 | P:1 m:1 P:1 g:2_ m:1",
      "P:1 n:1 S':1 S':2_ n:1 | D:1 P:1 m:1 g:1 R:1 S:1",
      "g:.5 m:.5 P:1 n:1 D:1 P:1 m:1 | P:.5 m:.5 g:1 m:1 g:1 R:1 S:1",
      "S:1 g:1 m:1 P:1 n:1 S':1 | n:1 D:1 P:1 m:.5 P:.5 g:1 m:1",
      "P:1 n:1 D:1 P:1 m:1 P:1 | g:1 m:1 g:1 R:1 S:1 R:1",
      "S:.5 g:.5 m:1 P:1 n:1 D:.5 P:.5 m:1 | g:.5 m:.5 P:1 m:1 g:1 R:1 S:1",
      "n:1 S':1 n:1 D:1 P:1 m:1 | g:1 m:1 P:1 g:1 R:1 S:1",
      "S:1 g:1 m:1 P:1 m:1 g:1 | R:1 g:1 R:1 S:3_",
    ],
    flute: [
      "S':6 | g':3 R':3",
      "P:3 n:3 | S':5 n:1",
      "S':3 g':3 | m':6",
      "P':3 m':3 | g':3 R':3",
      "S':6 | P':6",
      "n':3 S'':3 | D':3 P':3",
      "m':6 | g':3 S':3",
      "P':6 | g':6",
      "S'':3 n':3 | P':3 m':3",
      "g':3 R':3 | S':6",
    ],
  },
  {
    id: "yaman",
    name: "Yaman",
    deva: "यमन",
    from: 18,
    to: 21,
    when: "6 to 9\u00a0pm",
    mood: "Dusk. The first lamps go out on the water.",
    hint: "Two flowers side by side: press both keys together.",
    bpm: 98,
    taal: "teental",
    drone: 43,
    scale: "S R G M P D N",
    approach: 2.6,
    windows: [86, 158, 245],
    missCost: 0.9,
    flower: "lotus-pink",
    komal: "lily-violet",
    nature: { brook: 0.45, frogs: 0.35, night: 0.3 },
    rain: 0,
    koel: false,
    tune: [
      "G:1 R:1 G:2_ M:1 D:1 N:2_ | D:1 P:1 M:1 G:1 R:1 G:1 S:2_",
      "R:1 G:1 M:1 D:1 N:1 D:1 P:2_ | M:1 G:1 M:1 P:1 G:1 R:1 S+P:2_",
      "G:1 M:1 D:1 N:1 S'+P:2_ N:1 D:1 | N:1 D:1 P:1 M:1 G:2_ R:1 G:1",
      "M:.5 D:.5 N:1 S':1 N:1 D:.5 N:.5 D:1 P:2_ | M:.5 P:.5 M:1 G:1 R:1 G:1 M:1 P:2_",
      "S+P:1 R:1 G:1 M:1 P:1 D:1 N:1 S':1 | N:.5 D:.5 P:1 M:1 G:1 R:1 G:1 S+P:2_",
      "S':1 N:1 D:1 N:1 D:1 P:1 M:1 P:1 | G:1 M:1 G:1 R:1 G:.5 M:.5 P:1 G:2_",
      "G:.5 M:.5 D:1 N:1 D:1 S'+G:2_ N:1 D:1 | P:.5 M:.5 G:1 M:1 P:1 M:1 G:1 R:2_",
      "N:1 D:1 P:1 M:1 G:1 M:1 D:1 N:1 | D:.5 P:.5 M:1 G:1 R:1 S+P:4_",
    ],
    flute: [
      "N:4 R':4 | G':4 S':4",
      "G':4 D':4 | M':4 S':4",
      "R':4 G':4 | N':4 R':4",
      "S'':4 N':4 | M':4 P':4",
      "S':4 P':4 | N':4 G':4",
      "D':4 M':4 | G':4 R':4",
      "G':4 S'':4 | P':4 G':4",
      "N':4 M':4 | R':2 S':6",
    ],
  },
  {
    id: "bageshri",
    name: "Bageshri",
    deva: "बागेश्री",
    from: 21,
    to: 24,
    when: "9\u00a0pm to midnight",
    mood: "Moonlight, crickets, and longer runs.",
    hint: null,
    bpm: 104,
    taal: "keherwa-fast",
    drone: 41,
    scale: "S R g m D n",
    approach: 2.4,
    windows: [80, 146, 226],
    missCost: 1,
    flower: "lotus-white",
    komal: "lily-violet",
    nature: { night: 0.9, frogs: 0.25, brook: 0.2 },
    rain: 0,
    koel: false,
    tune: [
      "S:1 g:1 m:1 D:1 n:1 D:1 m:2_ | g:1 m:1 D:1 m:1 g:1 R:1 S:2_",
      "m:1 D:1 n:1 S':1 n:1 D:1 m:1 g:1 | m:.5 D:.5 m:1 g:1 R:1 S:2_ S+m:2_",
      "g:.5 m:.5 D:1 n:1 D:1 S':2_ n:1 D:1 | n:.5 D:.5 m:1 g:1 m:1 D:1 n:1 D:2_",
      "S':1 n:1 D:.5 n:.5 D:1 m:1 g:1 m:2_ | D:.5 m:.5 g:1 R:1 S:1 g:1 m:1 D:2_",
      "S+S':1 n:1 D:1 m:1 g:.5 m:.5 D:1 n:1 S':1 | n:.5 D:.5 m:.5 g:.5 m:1 D:1 m:1 g:1 R:1 S:1",
      "m:.5 D:.5 n:1 S':.5 n:.5 D:1 m:1 D:1 n:2_ | D:1 m:1 g:.5 m:.5 g:1 R:1 S:1 S+m:2_",
      "g:.5 m:.5 D:.5 n:.5 S':1 n:1 D:1 m:1 g:1 m:1 | D:.5 n:.5 D:1 m:1 g:1 m:.5 g:.5 R:1 S:2_",
      "S:.5 g:.5 m:1 D:1 n:1 S'+m:2_ n:1 D:1 | m:1 g:1 m:.5 D:.5 m:1 g:1 R:1 S:2_",
      "n:1 D:1 m:1 g:1 m:1 D:1 n:1 S':1 | n:.5 D:.5 m:1 g:1 R:1 S+S':4_",
    ],
    flute: [
      "m':4 g':4 | R':4 S':4",
      "D':4 m':4 | g':4 m':4",
      "S'':4 n':4 | D':4 m':4",
      "g':4 m':4 | R':4 D':4",
      "S'':4 D':4 | m':4 g':4",
      "n':4 D':4 | g':4 S':4",
      "m':8 | g':4 S':4",
      "D':4 S'':4 | m':4 S':4",
      "m':4 D':4 | g':2 S':6",
    ],
  },
  {
    id: "malkauns",
    name: "Malkauns",
    deva: "मालकौंस",
    from: 0,
    to: 3,
    when: "Midnight to\u00a03\u00a0am",
    mood: "The deepest hour. Only lamps and stars on the water.",
    hint: null,
    bpm: 100,
    taal: "teental",
    drone: 41,
    scale: "S g m d n",
    approach: 2.2,
    windows: [74, 135, 208],
    missCost: 1.1,
    flower: "diya",
    komal: "lily-violet",
    nature: { night: 0.8, brook: 0.25 },
    rain: 0,
    koel: false,
    tune: [
      "m:1 g:1 m:1 d:1 n:1 d:1 m:2_ | g:.5 m:.5 g:1 S:1 g:1 m:1 g:1 S:2_",
      "S:.5 g:.5 m:.5 d:.5 n:1 S':1 n:1 d:1 m:2_ | g:.5 m:.5 d:.5 m:.5 g:1 m:1 g:1 S:1 S+m:2_",
      "d:.5 n:.5 S':1 n:.5 d:.5 m:1 d:1 n:1 S':2_ | n:.5 d:.5 m:1 g:.5 m:.5 d:1 m:1 g:1 S:2_",
      "S+S':1 n:1 d:.5 n:.5 d:1 m:.5 d:.5 m:1 g:2_ | m:.5 g:.5 S:1 g:.5 m:.5 d:1 n:1 d:1 m:2_",
      "g:.5 m:.5 d:.5 n:.5 S':.5 n:.5 d:1 m:.5 d:.5 n:1 d:2_ | m:.5 g:.5 m:.5 d:.5 m:1 g:1 S:1 g:1 m+S':2_",
      "S':.5 n:.5 d:.5 m:.5 g:1 m:1 d:.5 n:.5 S':1 n:1 d:1 | m:.5 d:.5 n:.5 d:.5 m:.5 g:.5 m:1 g:.5 m:.5 g:1 S:2_",
      "m:.5 d:.5 n:1 d:.5 n:.5 S':1 S+S':2_ n:1 d:1 | n:.5 d:.5 m:.5 g:.5 m:1 d:1 m:.5 g:.5 S:1 m:2_",
      "g:.5 m:.5 d:.5 m:.5 d:.5 n:.5 S':1 n:.5 d:.5 m:1 g:.5 m:.5 d:1 | n:.5 d:.5 m:.5 g:.5 m:.5 d:.5 m:1 g:1 m:.5 g:.5 S+m:2_",
      "S:.5 g:.5 m:.5 d:.5 n:.5 S':.5 n:1 d:.5 n:.5 d:1 m:2_ | d:.5 m:.5 g:1 m:.5 g:.5 S:1 S+S':4_",
    ],
    flute: [
      "S':8 | m':4 g':4",
      "d':4 m':4 | g':4 S':4",
      "n':4 S'':4 | d':4 m':4",
      "g':8 | m':8",
      "d':4 S'':4 | m':4 g':4",
      "S'':8 | m':4 S':4",
      "d':4 n':4 | m':8",
      "g':4 d':4 | m':4 g':4",
      "n':4 m':4 | g':2 S':6",
    ],
  },
  {
    id: "lalit",
    name: "Lalit",
    deva: "ललित",
    from: 3,
    to: 6,
    when: "3 to 6\u00a0am",
    mood: "The last dark before sunrise, with mist coming off the pond.",
    hint: null,
    bpm: 112,
    taal: "teental",
    drone: 41,
    scale: "S r G m M d N",
    approach: 2,
    windows: [68, 124, 190],
    missCost: 1.2,
    flower: "lotus-pink",
    komal: "lily-violet",
    nature: { brook: 0.4, night: 0.35, birds: 0.35 },
    rain: 0,
    koel: false,
    tune: [
      "r:1 G:1 m:1 M:.5 m:.5 G:2_ M:1 d:1 | N:1 d:1 M:.5 m:.5 G:1 r:1 G:1 S:2_",
      "G:.5 m:.5 M:.5 m:.5 G:1 M:1 d:1 N:1 S':2_ | N:.5 d:.5 M:1 m:.5 M:.5 m:1 G:1 r:1 S:2_",
      "S+S':1 N:1 d:.5 N:.5 d:1 M:.5 m:.5 G:1 m:2_ | M:.5 d:.5 N:.5 d:.5 M:1 m:1 G:1 r:1 S+m:2_",
      "r:.5 G:.5 m:.5 M:.5 m:.5 G:.5 M:1 d:.5 N:.5 S':1 N:1 d:1 | M:.5 d:.5 M:.5 m:.5 G:1 m:.5 G:.5 r:1 G:1 S:2_",
      "d:.5 N:.5 S':.5 N:.5 d:1 M:.5 d:.5 N:1 d:.5 M:.5 m:2_ | G:.5 m:.5 M:.5 m:.5 G:.5 r:.5 G:1 m:.5 M:.5 d:1 N:2_",
      "S':.5 N:.5 d:.5 M:.5 m:.5 G:.5 r:1 G+d:2_ M:.5 m:.5 G:1 | r:.5 G:.5 m:1 M:.5 d:.5 N:1 S'+G:2_ N:.5 d:.5 M:1",
      "G:.5 M:.5 d:.5 N:.5 S':.5 N:.5 d:.5 M:.5 m:1 G:1 r:.5 G:.5 m:1 | M:.5 m:.5 G:.5 m:.5 M:.5 d:.5 N:1 d:.5 M:.5 m:1 G:2_",
      "S:.5 r:.5 G:.5 m:.5 M:.5 d:.5 N:.5 S':.5 N:1 d:1 M:.5 m:.5 G:1 | d:.5 M:.5 m:.5 G:.5 r:.5 G:.5 m:1 G:.5 r:.5 S:1 S+S':2_",
      "N:.5 d:.5 M:.5 d:.5 N:.5 S':.5 N:1 d:.5 M:.5 m:1 G:.5 m:.5 M:1 | m:.5 G:.5 r:.5 G:.5 m:.5 M:.5 d:1 N:1 d:1 M:.5 m:.5 G:1",
      "r:.5 G:.5 m:.5 M:.5 d:.5 N:.5 S':1 N:.5 d:.5 M:.5 m:.5 G:1 r:1 | G:.5 m:.5 G:.5 r:.5 S:1 r:1 S+S':4_",
    ],
    flute: [
      "S':4 G':4 | d':4 G':4",
      "m':4 S'':4 | M':4 S':4",
      "S'':4 m':4 | d':4 S':4",
      "G':4 N':4 | m':4 G':4",
      "S'':4 m':4 | G':4 N':4",
      "d':4 G':4 | m':4 S'':4",
      "N':4 m':4 | d':4 G':4",
      "G':4 S'':4 | m':4 S':4",
      "S'':4 M':4 | m':4 d':4",
      "N':4 G':4 | r':2 S':6",
    ],
  },
];

export const keysIn = (raga: Raga) => new Set(parseTune(raga.tune).events.map((e) => e.midi));
