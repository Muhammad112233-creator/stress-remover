<div align="center">

# 🌸 Stress Remover

**Play a real harmonium by a quiet pond — and let the water take your stress away.**

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![React 19](https://img.shields.io/badge/React-19-61DAFB)](package.json)
[![Vite 7](https://img.shields.io/badge/Vite-7-646CFF)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6)](tsconfig.json)
[![WebGL2](https://img.shields.io/badge/WebGL-2-990000)](#tech-stack)
[![Web Audio](https://img.shields.io/badge/Web_Audio-API-FF8C00)](#tech-stack)

**▶ [Play it live](https://your-username.github.io/stress-remover/)** · [How to play](#how-to-play) · [Controls](#controls) · [Instruments](#instruments--sound)

</div>

![Title screen](docs/screenshots/title.png)

![Gameplay](docs/screenshots/gameplay.png)

![Levels](docs/screenshots/levels.png)

## What is this?

**Stress Remover** is a calm, nature-themed browser game about music and breathing. You sit at a wooden harmonium beside a lotus pond. The water shows your stress — words like _deadlines_ and _3 am thoughts_ written on the surface. Flowers drift down towards the keys, and every note you play in time clears the water a little more, until the koi and the stones below are visible again.

There is no failing. Missing a note just says _"Let it go"_, and the pond is always ready for another try.

## Features

- 🎹 **A real harmonium** — every key is a recording of an Indian hand-pumped harmonium, with working Drone, Bass, Coupler and Tremolo stops
- 🎵 **8 playable instruments** — harmonium, bansuri (bamboo flute), sitar, dulcimer, harp, kalimba, singing bowl and a humming human voice
- 🌅 **8 levels, one for each watch of the day** — each is a real raga with its own hour, light, weather and tune, and they get harder as the day goes on
- 🏆 **Score, streaks and lotuses** — notes score _Pure_, _Sweet_ or _Soft_, streaks multiply your points up to 4×, and clear water earns up to three lotuses
- 🌊 **A living pond** — simulated ripples, koi that come to you when you play well, rain, fireflies, mist and a moon
- 🐦 **Recorded nature sounds** — stream, pond birds, a koel, rain, crickets and frogs, mixed per level
- ⌨️ **Keyboard and touch** — play with keys A–K, or tap and slide on a phone
- 🧘 **Free play mode** — no goals, just the instruments, a tanpura, flute and tabla
- 📴 **Works offline** — the whole game, including all sound, is a single HTML file

## How to play

1. **Write what's on your mind** (optional) — it gets written on the water.
2. **Breathe in, breathe out** — each level opens with a slow breath.
3. **Press the key when a flower reaches its ring.** Violet lilies are the black keys; some flowers trail a stem, so hold the key until the stem runs out.
4. **Bring stress below 35%** to clear the pond. The words dissolve as the water clears.
5. **Finish all eight ragas** to start a new day — a little faster and a little stricter.

## Controls

|                    |                                                         |
| ------------------ | ------------------------------------------------------- |
| White keys         | `A S D F G H J K L ; '`                                 |
| Black keys         | `W E T Y U O P`                                         |
| Pause / resume     | `Space` or `Esc`                                        |
| Change instrument  | `1`–`8`                                                 |
| Octave (free play) | `Z` / `X`                                               |
| Touch              | Tap or slide on the keys, or tap the rings on the water |

## Instruments & sound

Every sound in the game is a **recording**, not a synthesis. The notes were trimmed, tuned to concert pitch and looped so they can be held for as long as you like.

| Instrument       | What you hear                                        |
| ---------------- | ---------------------------------------------------- |
| **Harmonium**    | An Indian hand-pumped harmonium, recorded key by key |
| **Bansuri**      | A bamboo flute — hold a key and it keeps breathing   |
| **Sitar**        | Single plucks of a real sitar, left to ring          |
| **Dulcimer**     | Hammered strings, a close cousin of the santoor      |
| **Harp**         | A small folk harp, played softly                     |
| **Kalimba**      | A Tanzanian thumb piano, warm and short              |
| **Singing bowl** | One struck bowl with a long, slow tail               |
| **Voice**        | A person humming — hold the key for a longer breath  |

Behind you, a **tanpura**, a quiet harmonium drone, a **bansuri** that answers your phrases and **tabla** keep the raga going. Volume sliders and nature-sound toggles are in the Sound panel.

Full recording credits are in the game under **Sound → Who recorded all this**, and in [Credits](#credits--licences) below.

## Levels

Each level is one _prahar_ — the three-hour watches that Hindustani music divides the day into. Every raga belongs to its hour, and the set happens to climb in difficulty by itself.

| #   | Raga              | Hour          | Keys | Tempo   | Notes |
| --- | ----------------- | ------------- | ---- | ------- | ----- |
| 1   | Bilaval           | 6–9 am        | 6    | 76 bpm  | 36    |
| 2   | Deshkar           | 9 am–noon     | 6    | 84 bpm  | 70    |
| 3   | Vrindavani Sarang | noon–3 pm     | 7    | 90 bpm  | 93    |
| 4   | Bhimpalasi        | 3–6 pm        | 8    | 96 bpm  | 116   |
| 5   | Yaman             | 6–9 pm        | 8    | 98 bpm  | 126   |
| 6   | Bageshri          | 9 pm–midnight | 7    | 104 bpm | 151   |
| 7   | Malkauns          | midnight–3 am | 6    | 100 bpm | 178   |
| 8   | Lalit             | 3–6 am        | 8    | 112 bpm | 216   |

## Getting started

Requires [Node.js](https://nodejs.org/) 18+.

```bash
npm install
npm run dev      # http://localhost:5173
```

```bash
npm run build    # writes a single self-contained file to dist/index.html
npm run preview  # serve that build locally
```

The production build inlines the JavaScript, CSS, fonts, artwork and all the audio into **one HTML file** (~5 MB), so it can be hosted anywhere and works offline.

## Tech stack

- **React 19 + TypeScript** for the interface
- **Vite 7** with `vite-plugin-singlefile` for the one-file build
- **Tailwind CSS 4** for styling
- **Web Audio API** for sample playback, mixing, reverb and the nature beds
- **WebGL2** for the water: a CPU ripple simulation rendered through a fragment shader, with koi, murk, mirrored sky, moon and mist
- **Canvas 2D** for the floating leaves, flowers and petals
- Fonts: [Gotu](https://fonts.google.com/specimen/Gotu) and [Mukta](https://fonts.google.com/specimen/Mukta) (SIL Open Font License)

## Project structure

```
.
├── index.html
├── package.json
├── vite.config.ts
├── src/
│   ├── App.tsx
│   ├── main.tsx
│   ├── index.css
│   ├── audio/
│   │   ├── engine.ts        # sample playback, mixing, nature beds
│   │   ├── band.ts          # tanpura, drone, flute and tabla accompaniment
│   │   └── samples/         # recorded instruments, tuned and looped
│   ├── game/
│   │   ├── game.ts          # scoring, stress, levels, input
│   │   ├── ragas.ts         # the eight ragas, tunes and taals
│   │   └── layout.ts        # measurements shared by keyboard and pond
│   ├── scene/
│   │   ├── pond.ts          # WebGL water, ripples, koi
│   │   ├── surface.ts       # floating flowers, lanes, petals
│   │   ├── looks.ts         # the light for each hour of the day
│   │   └── Stage.tsx        # the frame loop
│   ├── ui/                  # screens and panels
│   └── assets/              # paintings, sprites, fonts
└── docs/screenshots/
```

## Credits & licences

The code is released under the [MIT License](LICENSE). The recordings keep their own licences:

| Sound                          | Credit                                                                                                |
| ------------------------------ | ----------------------------------------------------------------------------------------------------- |
| Harmonium                      | Donya Quick, Euterpea Studio, Yale University (CC0), cut into notes by Nicholas Brosowsky (CC BY 3.0) |
| Bansuri                        | sankalp, played at Tapan Music Center, Barcelona (CC BY 4.0)                                          |
| Sitar                          | jonsept (CC0)                                                                                         |
| Dulcimer                       | FluidR3 by Frank Wen, rendered by Benjamin Gleitzman (CC BY 3.0)                                      |
| Harp, kalimba, finger cymbals  | Versilian Community Sample Library (CC0)                                                              |
| Singing bowl                   | JAMBATI (CC BY 4.0)                                                                                   |
| Voice                          | drotzruhn (CC0)                                                                                       |
| Tanpura                        | luckylittleraven (CC0)                                                                                |
| Tabla                          | mmiron (CC0)                                                                                          |
| Stream, rain, drops            | hoshisato, thinkingfish, arseniiv (CC0)                                                               |
| Pond birds, koel               | Nirtana, ramblinglibrarian (CC0)                                                                      |
| Lakeside at night, Maharashtra | DragonOfDoom (CC0)                                                                                    |
| Frogs                          | Félix Blume (CC0)                                                                                     |
| Bell                           | macdaddyno1 (CC0)                                                                                     |

---

<div align="center">

_Write it on the water, then play until it's gone._ 🌸

</div>
