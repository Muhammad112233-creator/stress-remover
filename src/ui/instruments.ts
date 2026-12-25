import bansuri from "../assets/inst-bansuri.webp";
import bowl from "../assets/inst-bowl.webp";
import dulcimer from "../assets/inst-dulcimer.webp";
import harmonium from "../assets/inst-harmonium.webp";
import harp from "../assets/inst-harp.webp";
import kalimba from "../assets/inst-kalimba.webp";
import sitar from "../assets/inst-sitar.webp";
import voice from "../assets/inst-voice.webp";
import type { InstrumentId } from "../audio/engine";

export const INSTRUMENTS: { id: InstrumentId; name: string; about: string; img: string }[] = [
  { id: "harmonium", name: "Harmonium", about: "An Indian hand-pumped harmonium, recorded key by key.", img: harmonium },
  { id: "bansuri", name: "Bansuri", about: "A bamboo flute. Hold a key and it keeps breathing.", img: bansuri },
  { id: "sitar", name: "Sitar", about: "Single plucks of a real sitar, left to ring.", img: sitar },
  { id: "dulcimer", name: "Dulcimer", about: "Hammered strings, a close cousin of the santoor.", img: dulcimer },
  { id: "harp", name: "Harp", about: "A small folk harp, played softly.", img: harp },
  { id: "kalimba", name: "Kalimba", about: "A Tanzanian thumb piano, warm and short.", img: kalimba },
  { id: "bowl", name: "Singing bowl", about: "One struck bowl with a long, slow tail.", img: bowl },
  { id: "voice", name: "Voice", about: "A person humming. Hold the key for a longer breath.", img: voice },
];
