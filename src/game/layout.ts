import { isBlack } from "./ragas";

/** One set of measurements shared by the harmonium (DOM) and the pond (canvas),
    so a flower always lands exactly above the key it belongs to. */

export interface Key {
  midi: number;
  black: boolean;
  /** Left edge and width inside the key bed, in px. */
  x: number;
  w: number;
}

export interface Layout {
  W: number;
  H: number;
  phone: boolean;
  short: boolean;
  bodyX: number;
  bodyW: number;
  bodyTop: number;
  bedX: number;
  bedW: number;
  bellowsH: number;
  coverH: number;
  keyH: number;
  blackH: number;
  railH: number;
  keyW: number;
  keys: Key[];
  hitY: number;
  noteSize: number;
  /** The breathing circle before a level. */
  breath: { x: number; y: number; r: number };
}

const LEFT = [55, 57, 59];
const MIDDLE = [60, 62, 64, 65, 67, 69, 71, 72];
const RIGHT = [74, 76, 77];

export function computeLayout(W: number, H: number): Layout {
  const phone = W < 560;
  const short = H < 520;
  const cheek = phone ? 6 : 30;
  const room = phone ? W - 12 : Math.min(W - 48, 1000) - cheek * 2;
  const extra = phone ? 0 : Math.max(0, Math.min(3, Math.floor((room / 62 - 8) / 2)));
  const whites = [...LEFT.slice(3 - extra), ...MIDDLE, ...RIGHT.slice(0, extra)];
  const keyW = phone ? room / 8 : Math.min(66, room / whites.length);
  const bedW = keyW * whites.length;
  const bodyW = bedW + cheek * 2;
  const bodyX = (W - bodyW) / 2;

  const size = short
    ? { bellowsH: 8, coverH: 38, keyH: 98, railH: 0 }
    : phone
      ? { bellowsH: 14, coverH: 46, keyH: Math.min(156, H * 0.19), railH: 54 }
      : H < 780
        ? { bellowsH: 16, coverH: 52, keyH: 140, railH: 46 }
        : { bellowsH: 20, coverH: 66, keyH: 172, railH: 54 };

  const keys: Key[] = [];
  const blackW = keyW * (phone ? 0.68 : 0.6);
  whites.forEach((midi, i) => {
    keys.push({ midi, black: false, x: i * keyW, w: keyW });
    if (i < whites.length - 1 && isBlack(midi + 1)) {
      keys.push({ midi: midi + 1, black: true, x: (i + 1) * keyW - blackW / 2, w: blackW });
    }
  });

  const bodyTop = H - (size.coverH + size.keyH + size.railH);
  const noteSize = phone ? Math.min(60, keyW * 1.24) : short ? 56 : 78;
  const hitY = bodyTop - size.bellowsH - noteSize * 0.56 - (short ? 4 : 10);

  return {
    W,
    H,
    phone,
    short,
    bodyX,
    bodyW,
    bodyTop,
    bedX: bodyX + cheek,
    bedW,
    keyW,
    blackH: size.keyH * 0.6,
    keys,
    noteSize,
    hitY,
    breath: { x: W / 2, y: hitY * (short ? 0.42 : 0.41), r: short ? hitY * 0.34 : Math.min(W * 0.34, hitY * 0.265) },
    ...size,
  };
}

export function laneX(l: Layout, midi: number): number | null {
  const k = l.keys.find((key) => key.midi === midi);
  return k ? l.bedX + k.x + k.w / 2 : null;
}
