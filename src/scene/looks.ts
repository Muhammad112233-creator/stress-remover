export type RGB = [number, number, number];

/** The light on the pond for one watch of the day. */
export interface Look {
  /** Multiplies the pond bed. */
  tint: RGB;
  /** Colour the water turns with depth, and how much. */
  deep: RGB;
  depth: number;
  /** Sky mirrored on the surface, far edge to near edge. */
  skyA: RGB;
  skyB: RGB;
  sky: number;
  caustic: RGB;
  caustics: number;
  murk: RGB;
  ink: RGB;
  glint: RGB;
  glints: number;
  /** x and y as fractions of the pond, radius in px, strength. */
  moon: [number, number, number, number];
  moonTint: RGB;
  stars: number;
  mist: number;
  mistTint: RGB;
  /** Multiplies the painted leaves and flowers. */
  paint: RGB;
  /** Fireflies and lamp glow. */
  lamps: number;
  rain: number;
}

export const LOOKS: Look[] = [
  // Bilaval, sunrise
  {
    tint: [1.04, 1, 0.86], deep: [0.07, 0.42, 0.4], depth: 0.36,
    skyA: [1, 0.76, 0.58], skyB: [1, 0.7, 0.66], sky: 0.36,
    caustic: [1, 0.88, 0.6], caustics: 0.85,
    murk: [0.4, 0.43, 0.4], ink: [0.15, 0.1, 0.08],
    glint: [1, 0.92, 0.74], glints: 1.1,
    moon: [0.8, 0.1, 40, 0], moonTint: [1, 0.86, 0.64],
    stars: 0, mist: 0.1, mistTint: [1, 0.87, 0.76],
    paint: [1, 0.97, 0.92], lamps: 0, rain: 0,
  },
  // Deshkar, late morning
  {
    tint: [0.98, 1.04, 0.94], deep: [0.1, 0.44, 0.41], depth: 0.4,
    skyA: [0.82, 0.96, 0.93], skyB: [0.6, 0.87, 0.88], sky: 0.24,
    caustic: [1, 1, 0.84], caustics: 0.95,
    murk: [0.35, 0.44, 0.39], ink: [0.08, 0.13, 0.1],
    glint: [1, 1, 0.95], glints: 1.15,
    moon: [0.8, 0.1, 40, 0], moonTint: [1, 1, 0.9],
    stars: 0, mist: 0.04, mistTint: [0.94, 1, 0.98],
    paint: [1, 1, 1], lamps: 0, rain: 0,
  },
  // Vrindavani Sarang, rain at noon
  {
    tint: [0.72, 0.86, 0.83], deep: [0.1, 0.31, 0.33], depth: 0.5,
    skyA: [0.72, 0.82, 0.82], skyB: [0.5, 0.63, 0.65], sky: 0.42,
    caustic: [0.8, 0.95, 0.95], caustics: 0.14,
    murk: [0.3, 0.37, 0.38], ink: [0.06, 0.1, 0.1],
    glint: [0.88, 0.97, 0.97], glints: 1.2,
    moon: [0.8, 0.1, 40, 0], moonTint: [1, 1, 1],
    stars: 0, mist: 0.16, mistTint: [0.76, 0.85, 0.85],
    paint: [0.84, 0.93, 0.92], lamps: 0, rain: 1,
  },
  // Bhimpalasi, late afternoon
  {
    tint: [1.1, 0.9, 0.6], deep: [0.33, 0.38, 0.17], depth: 0.42,
    skyA: [1, 0.82, 0.48], skyB: [0.95, 0.64, 0.34], sky: 0.34,
    caustic: [1, 0.82, 0.44], caustics: 0.8,
    murk: [0.42, 0.37, 0.25], ink: [0.15, 0.09, 0.05],
    glint: [1, 0.86, 0.55], glints: 1.2,
    moon: [0.8, 0.1, 40, 0], moonTint: [1, 0.8, 0.5],
    stars: 0, mist: 0.08, mistTint: [1, 0.84, 0.58],
    paint: [1, 0.93, 0.76], lamps: 0, rain: 0,
  },
  // Yaman, dusk
  {
    tint: [0.74, 0.6, 0.74], deep: [0.2, 0.18, 0.4], depth: 0.54,
    skyA: [1, 0.55, 0.42], skyB: [0.46, 0.3, 0.62], sky: 0.55,
    caustic: [1, 0.66, 0.62], caustics: 0.18,
    murk: [0.27, 0.21, 0.31], ink: [0.86, 0.76, 0.84],
    glint: [1, 0.72, 0.56], glints: 1.1,
    moon: [0.8, 0.1, 40, 0], moonTint: [1, 0.8, 0.7],
    stars: 0.08, mist: 0.1, mistTint: [0.86, 0.6, 0.66],
    paint: [0.9, 0.76, 0.84], lamps: 0.6, rain: 0,
  },
  // Bageshri, moonlight
  {
    tint: [0.36, 0.5, 0.66], deep: [0.03, 0.15, 0.26], depth: 0.6,
    skyA: [0.32, 0.5, 0.68], skyB: [0.08, 0.2, 0.36], sky: 0.32,
    caustic: [0.62, 0.8, 1], caustics: 0.18,
    murk: [0.12, 0.17, 0.23], ink: [0.6, 0.72, 0.82],
    glint: [0.82, 0.92, 1], glints: 1,
    moon: [0.8, 0.17, 44, 1], moonTint: [0.92, 0.95, 0.96],
    stars: 0.35, mist: 0.07, mistTint: [0.5, 0.64, 0.78],
    paint: [0.58, 0.72, 0.88], lamps: 0.75, rain: 0,
  },
  // Malkauns, deep night
  {
    tint: [0.26, 0.32, 0.46], deep: [0.015, 0.05, 0.13], depth: 0.66,
    skyA: [0.14, 0.2, 0.38], skyB: [0.03, 0.07, 0.17], sky: 0.34,
    caustic: [0.6, 0.7, 1], caustics: 0.06,
    murk: [0.08, 0.09, 0.15], ink: [0.52, 0.56, 0.72],
    glint: [0.72, 0.8, 1], glints: 0.8,
    moon: [0.8, 0.1, 40, 0], moonTint: [1, 1, 1],
    stars: 1, mist: 0.03, mistTint: [0.3, 0.36, 0.5],
    paint: [0.44, 0.52, 0.72], lamps: 1, rain: 0,
  },
  // Lalit, before sunrise
  {
    tint: [0.56, 0.62, 0.76], deep: [0.1, 0.18, 0.31], depth: 0.52,
    skyA: [0.98, 0.62, 0.6], skyB: [0.32, 0.42, 0.63], sky: 0.46,
    caustic: [0.9, 0.8, 0.9], caustics: 0.1,
    murk: [0.2, 0.22, 0.3], ink: [0.8, 0.8, 0.9],
    glint: [1, 0.82, 0.82], glints: 0.9,
    moon: [0.8, 0.1, 40, 0], moonTint: [1, 1, 1],
    stars: 0.22, mist: 0.42, mistTint: [0.68, 0.68, 0.8],
    paint: [0.76, 0.79, 0.9], lamps: 0.45, rain: 0,
  },
];

function mix(a: unknown, b: unknown, k: number): unknown {
  if (typeof a === "number") return a + ((b as number) - a) * k;
  return (a as number[]).map((v, i) => v + ((b as number[])[i] - v) * k);
}

/** Move a look part of the way towards another. */
export function blendLook(a: Look, b: Look, k: number): Look {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(a) as (keyof Look)[]) out[key] = mix(a[key], b[key], k);
  return out as unknown as Look;
}
