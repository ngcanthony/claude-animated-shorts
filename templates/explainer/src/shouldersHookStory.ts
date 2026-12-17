import { M } from "./Theme";
import type { Callout, FigureSpec, Highlight, Overlay, Shot, Story } from "./types";
import { captionsFromWords } from "./Captions";
import words from "../public/voice-shoulders-hook/words.json";
import art from "../public/meadow/art.json";

// The 30 s hook of the shoulders video ("wide shoulders make your waist look smaller ... here's the plan"), narrated by
// Gemini-TTS voice C. The model for writing a video: every shot is a beat that starts on a spoken phrase, and every
// overlay is pinned to a spoken word (`at("word")`), so re-narrating keeps the edit in sync.
//
// Script: claim hook, rival in red, "three heads" mechanism, numbered promise, open loop ("one I'd delete").

const FPS = 30;
const norm = (w: string) => w.toLowerCase().replace(/[^a-z0-9']/g, "");
type Word = { word: string; start: number; end: number };
// the narration the beats are resolved against (set by build(); beats only read it through find())
let W: { t: string; s: number; e: number }[] = [];
const find = (phrase: string, from: number) => {
  const p = phrase.split(/\s+/).map(norm);
  const i = W.findIndex((x, k) => x.s >= from && p.every((q, j) => W[k + j]?.t === q));
  if (i < 0) throw new Error(`"${phrase}" not found after frame ${from}`);
  return i;
};

// one colour per muscle for the whole video (Theme.tsx MEADOW_MUSCLE); green = right, hearth red = wrong
const COL = { front: M.sun, side: M.sky, rear: M.wisteria, good: M.green, bad: M.hearth, gold: M.sun };
type Art = keyof typeof art;
type Img = Extract<FigureSpec, { kind: "image" }>;
const img = (k: Art, o: Partial<Img> = {}): Img => ({ kind: "image", src: art[k].src, masks: art[k].masks, aspect: art[k].aspect, ...o });
const hl = (muscle: string, at: number, color?: string, o: Partial<Highlight> = {}): Highlight => ({ muscle, at, color, ...o });
const co = (mask: string, at: number, text: string, color?: string, o: Partial<Callout> = {}): Callout => ({ mask, at, text, color, ...o });
const BG = { meadow: "meadow/bg/meadow.jpg", barn: "meadow/bg/barn.jpg", valley: "meadow/bg/sky.jpg" };

type Ctx = { at: (word: string) => number; dur: number };
type Beat = { id: string; start: string; make: (c: Ctx) => Partial<Shot> };
const beats: Beat[] = [];
const beat = (id: string, start: string, make: Beat["make"]) => beats.push({ id, start, make });

beat("hook", "wide shoulders make", ({ at }) => ({
  bg: BG.meadow,
  // Veo clip: narrow shoulders broaden into the V-taper, plays once and holds (its last frames glitch, so hold at 104)
  figures: [{ kind: "video", src: "meadow/veo/widen.webm", transparent: true, once: true, loopFrames: 104, h: 1.0, y: 0.5 }],
  overlays: [
    { type: "arrow", at: at("wide") + 4, from: [0.4, 0.3], to: [0.24, 0.3], color: COL.side },
    { type: "arrow", at: at("wide") + 4, from: [0.6, 0.3], to: [0.76, 0.3], color: COL.side },
    { type: "arrow", at: at("smaller"), from: [0.26, 0.86], to: [0.4, 0.86], color: COL.good },
    { type: "arrow", at: at("smaller"), from: [0.74, 0.86], to: [0.6, 0.86], color: COL.good },
  ],
}));
beat("press", "but if shoulder day", ({ at }) => ({
  in: "whip", bg: BG.barn,
  // Veo clip: two overhead-press reps that start and end on the same still, so it loops
  figures: [{ kind: "video", src: "meadow/veo/ohp.webm", transparent: true, loopFrames: 180, h: 0.9, y: 0.55 }],
  overlays: [
    { type: "pill", at: at("pressing"), text: "Just pressing", tone: "bad", x: 0.2, y: 0.3, rot: -3 },
    { type: "pill", at: at("one"), text: "Already big enough", tone: "time", x: 0.83, y: 0.45 },
  ],
  autoSnap: false, punch: [at("pressing")],
}));
beat("heads", "your shoulder has three", ({ at }) => ({
  in: "flash", bg: BG.valley,
  figures: [img("m_ecu", { h: 1.0, highlights: [hl("frontDelt", at("three"), COL.front), hl("sideDelt", at("three") + 5, COL.side), hl("rearDelt", at("three") + 10, COL.rear)] })],
  overlays: [{ type: "bignum", at: at("three"), text: "3", caption: "HEADS", x: 0.18, y: 0.45, color: COL.gold, h: 0.34 }],
}));
beat("side_is", "the side head is", ({ at }) => ({
  in: "cut", bg: BG.valley,
  figures: [img("m_ecu", { h: 1.0, zoom: 1.15, focus: "sideDelt", highlights: [hl("sideDelt", 0, COL.side, { pulse: 30 })], callouts: [co("sideDelt", at("width"), "Side = width", COL.side)] })],
}));
beat("rear_is", "the rear head is", ({ at }) => ({
  in: "whip", bg: BG.valley,
  figures: [img("m_profile", { frame: "cu", focus: "rearDelt", highlights: [hl("rearDelt", at("rear"), COL.rear, { pulse: 30 })], callouts: [co("rearDelt", at("round"), "Rear = round 3D look", COL.rear)] })],
}));
beat("barely", "and presses barely", ({ at }) => ({
  in: "whip", bg: BG.valley,
  figures: [img("m_back", { h: 1.0, y: 0.52, highlights: [hl("rearDelt", 0, COL.rear, { opacity: 0.45 })] })],
  overlays: [{ type: "pill", at: at("barely"), text: "Barely touched", tone: "bad", x: 0.8, y: 0.3, rot: -2 }],
}));
beat("plan", "so here's the plan", ({ at }) => ({
  in: "whip", bg: BG.meadow,
  // Veo clip: he counts one, two, three on his fingers and holds the three (frame 111)
  figures: [{ kind: "video", src: "meadow/veo/three.webm", transparent: true, once: true, loopFrames: 111, h: 1.0, x: 0.27, y: 0.5 }],
  overlays: [
    { type: "mystery", at: at("two"), x: 0.53, y: 0.45, cards: [{ text: "2 exercises", color: COL.side }] },
    { type: "mystery", at: at("rule"), x: 0.7, y: 0.45, cards: [{ text: "The rule", color: COL.good }] },
    { type: "mystery", at: at("delete"), x: 0.87, y: 0.45, cards: [{ q: true, color: COL.gold }] },
    { type: "pill", at: at("probably"), text: "You did it this week", tone: "bad", x: 0.78, y: 0.82 },
  ],
  autoSnap: false, punch: [at("delete")],
}));

// ---- resolve beats to shots: each starts halfway through the gap before its first word, the last ends 1.5 s after the voice
const PROPS = new Set(["bignum", "week", "stairs", "repbar", "graph", "gauge", "mystery", "xcard", "recap", "arc", "arrow", "dumbbells"]);
const build = (words: Word[], audio: string): Story => {
  W = words.map((w) => ({ t: norm(w.word), s: Math.round(w.start * FPS), e: Math.round(w.end * FPS) })).filter((w) => w.t);
  const starts: number[] = [];
  let cursor = 0;
  for (const b of beats) {
    const i = find(b.start, cursor);
    starts.push(i === 0 ? 0 : Math.round((W[i - 1].e + W[i].s) / 2));
    cursor = W[i].s + 1;
  }
  const END = W[W.length - 1].e + 45;
  const shots: Shot[] = beats.map((b, k) => {
    const t0 = starts[k];
    const dur = (k + 1 < beats.length ? starts[k + 1] : END) - t0;
    const s = b.make({ dur, at: (word: string) => W[find(word, t0)].s - t0 });
    s.overlays = s.overlays?.map((o) => (PROPS.has(o.type) && !("until" in o) && !("dur" in o) ? ({ ...o, until: dur - 2 } as Overlay) : o));
    return { id: b.id, dur, ...s } as Shot;
  });
  return {
    audio,
    captions: captionsFromWords(words, {
      ranges: [[0, END]],
      keywords: { wide: COL.side, smaller: COL.good, pressing: COL.bad, three: COL.gold, side: COL.side, rear: COL.rear, delete: COL.gold, rule: COL.good },
    }),
    chapters: [],
    openLoop: true,
    shots,
  };
};

export const shouldersHookStory: Story = build(words, "voice-shoulders-hook/voice.wav");
