import diya from "../assets/diya.webp";
import frangipani from "../assets/frangipani.webp";
import koi from "../assets/koi-atlas.webp";
import lilyViolet from "../assets/lily-violet.webp";
import lotusPink from "../assets/lotus-pink.webp";
import lotusWhite from "../assets/lotus-white.webp";
import marigold from "../assets/marigold.webp";
import pad1 from "../assets/pad1.webp";
import pad2 from "../assets/pad2.webp";
import pad3 from "../assets/pad3.webp";
import pad4 from "../assets/pad4.webp";
import pad5 from "../assets/pad5.webp";
import pond from "../assets/pond.webp";
import type { FlowerId } from "../game/ragas";

export const FLOWER_SRC: Record<FlowerId, string> = {
  "lotus-pink": lotusPink,
  "lotus-white": lotusWhite,
  "lily-violet": lilyViolet,
  marigold,
  frangipani,
  diya,
};

const SRC = { ...FLOWER_SRC, pad1, pad2, pad3, pad4, pad5, pond, koi };

export type ArtName = keyof typeof SRC;
export type Art = Record<ArtName, HTMLImageElement>;

export async function loadArt(): Promise<Art> {
  const entries = await Promise.all(
    Object.entries(SRC).map(async ([name, src]) => {
      const img = new Image();
      img.src = src;
      await img.decode().catch(() => undefined);
      return [name, img] as const;
    }),
  );
  return Object.fromEntries(entries) as Art;
}
