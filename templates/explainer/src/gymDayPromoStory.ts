// ~13 s Gym Day app promo in the meadow look, built like the reference mid-rolls (our own words and art):
// problem bridge -> "I use Gym Day, it's free" (phone + FREE + icon) -> real screens: log every set, the number to beat
// -> +1 rep -> numbers climb -> icon end card "Free on iOS & Android". Overlays are pinned to spoken words.
import type { Overlay, Shot, Story } from "./types";
import { addGymDayPromo, GYM_DAY_PROMO_KEYWORDS } from "./gymDayPromo";
import { captionsFromWords } from "./Captions";
import words from "../public/voice-promo/words.json";

const FPS = 30;
const norm = (w: string) => w.toLowerCase().replace(/[^a-z0-9']/g, "");
const W = words.map((w) => ({ t: norm(w.word), s: Math.round(w.start * FPS), e: Math.round(w.end * FPS) })).filter((w) => w.t);
const find = (phrase: string, from: number) => {
  const p = phrase.split(/\s+/).map(norm);
  const i = W.findIndex((x, k) => x.s >= from && p.every((q, j) => W[k + j]?.t === q));
  if (i < 0) throw new Error(`"${phrase}" not found after frame ${from}`);
  return i;
};
const PROPS = new Set(["bignum", "week", "stairs", "repbar", "graph", "gauge", "mystery", "xcard", "recap", "arc", "arrow", "dumbbells"]);

type Ctx = { at: (word: string) => number; dur: number };
const beats: { id: string; start: string; make: (c: Ctx) => Partial<Shot> }[] = [];
const beat = (id: string, start: string, make: (c: Ctx) => Partial<Shot>) => beats.push({ id, start, make });

addGymDayPromo(beat);

const starts: number[] = [];
let cursor = 0;
for (const b of beats) {
  const i = find(b.start, cursor);
  starts.push(i === 0 ? 0 : Math.round((W[i - 1].e + W[i].s) / 2));
  cursor = W[i].s + 1;
}
const END = W[W.length - 1].e + 48;
const shots: Shot[] = beats.map((b, k) => {
  const t0 = starts[k];
  const dur = (k + 1 < beats.length ? starts[k + 1] : END) - t0;
  const s = b.make({ dur, at: (word: string) => W[find(word, t0)].s - t0 });
  s.overlays = s.overlays?.map((o) => (PROPS.has(o.type) && !("until" in o) && !("dur" in o) ? ({ ...o, until: dur - 2 } as Overlay) : o));
  return { id: b.id, dur, ...s } as Shot;
});

export const gymDayPromoStory: Story = {
  audio: "voice-promo/voice.wav",
  captions: captionsFromWords(words, {
    ranges: [[0, END]],
    keywords: GYM_DAY_PROMO_KEYWORDS,
  }),
  shots,
};
