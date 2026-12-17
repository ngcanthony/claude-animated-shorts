// The Gym Day app promo (~13 s): drop it into any gym-tip video at ~50 % of runtime (mid-roll), like the references.
// 1. Paste GYM_DAY_PROMO_SCRIPT into the video's SCRIPT.md as its own paragraph (right after the chapter whose lesson
//    the app helps with: progressive overload / "beat last week" is the best bridge).
// 2. In the video's story, call addGymDayPromo(beat) where the promo sits in the beat list. The beats anchor to the
//    promo's own words ("the hard part", "so i use", "log every set", "add one rep", "and watch your"), so they find
//    themselves in any narration as long as the promo text is spoken as written.
// Character poses: m_think, m_phone_plan, m_phone_log (phones show real screenshots, templates/scripts/phone_screen.py).
// Assets: public/gymday/app_icon.png, public/gymday/screens/*.png (plain screenshots from the Figma store file).
import type { FigureSpec, Overlay, Shot } from "./types";
import { M } from "./Theme";
import art from "../public/meadow/art.json";

export const GYM_DAY_PROMO_SCRIPT =
  "The hard part? Remembering what you lifted last week. So I use Gym Day. It's free. Log every set, and it shows you " +
  "the number to beat. Add one rep, and watch your lifts climb, week after week.";
// Same text with Gemini-TTS emphasis marks (voice C): CAPS = stress, [short pause] = beat.
export const GYM_DAY_PROMO_SCRIPT_MARKED =
  "The hard part? [short pause] REMEMBERING what you lifted last week. So I use GYM DAY. It's FREE. Log EVERY set, " +
  "and it shows you the NUMBER to beat. Add ONE rep, and watch your lifts CLIMB, week after week.";
// caption keyword colours for the promo words (merge into the video's captionsFromWords keywords)
export const GYM_DAY_PROMO_KEYWORDS: Record<string, string> = {
  remembering: M.hearth, gym: M.sun, day: M.sun, free: M.green, every: M.green, beat: M.sky, one: M.green, climb: M.green,
};

type Ctx = { at: (word: string) => number; dur: number };
type BeatFn = (id: string, start: string, make: (c: Ctx) => Partial<Shot>) => unknown;
type Art = keyof typeof art;
const img = (k: Art, o: Record<string, unknown> = {}): FigureSpec =>
  ({ kind: "image", src: art[k].src, masks: art[k].masks, aspect: art[k].aspect, ...o }) as FigureSpec;
const SCR = (n: string) => `gymday/screens/${n}.png`;
const ICON = "gymday/app_icon.png";

// endCard: true when the promo ends the video (icon card with "Free on iOS & Android" holds to the end);
// false for a mid-roll (a short icon card, then the video's next chapter whips in).
// appStart: the first words of the app line as narrated ("so i use" by default, "so i built" for "So I built an
// app for that: Gym Day").
export const addGymDayPromo = (beat: BeatFn, { endCard = true, appStart = "so i use" }: { endCard?: boolean; appStart?: string } = {}) => {
// 1. the problem: he can't remember last week's numbers
  beat("forget", "the hard part", ({ at }) => ({
  bg: "meadow/bg/barn.jpg",
  figures: [img("m_think", { h: 1.0, x: 0.4, y: 0.52 })],
  overlays: [
    { type: "pill", at: at("remembering"), text: "Last week: ?? lbs", tone: "time", x: 0.78, y: 0.3, rot: 3 },
    { type: "stamp", at: at("last"), mark: "?", x: 0.62, y: 0.2, size: 0.12 },
  ],
}));
// 2. the answer: Gym Day, free (phone in hand, icon pops, FREE slams)
  beat("app", appStart, ({ at }) => ({
  in: "whip",
  bg: "meadow/bg/meadow.jpg",
  figures: [img("m_phone_plan", { h: 1.0, x: 0.3, y: 0.52 })],
  overlays: [
    { type: "appcard", at: at("gym"), icon: ICON, name: "Gym Day", x: 0.7, y: 0.42, size: 0.26 },
    { type: "pill", at: at("free"), text: "FREE", tone: "good", x: 0.86, y: 0.72, rot: -6 },
  ],
  autoSnap: false, punch: [at("free")],
}));
// 3. the real app: log every set -> the number to beat (zoom on weight x reps)
  beat("log", "log every set", ({ at }) => ({
  in: "whip",
  bg: "meadow/bg/meadow.jpg",
  figures: [img("m_phone_log", { h: 1.0, x: 0.22, y: 0.52 })],
  overlays: [
    { type: "phone", at: 0, src: SCR("03_log_set_weight_reps"), x: 0.58, y: 0.52, h: 0.8, rot: -3, from: [0.24, 0.42],
      taps: [{ at: at("set"), x: 0.5, y: 0.755 }],
      zooms: [{ at: at("number"), scale: 1.9, focus: [0.5, 0.6], frames: 16 }] },
    { type: "pill", at: at("every"), text: "Log every set", tone: "good", x: 0.83, y: 0.22, rot: -3 },
    { type: "pill", at: at("number"), text: "Number to beat", tone: "time", x: 0.82, y: 0.78, rot: 3 },
  ],
  autoSnap: false,
}));
// 4. beat it by one rep
  beat("plus", "add one rep", ({ at }) => ({
  in: "flash",
  bg: "meadow/bg/meadow.jpg",
  figures: [img("m_waist", { h: 1.0, x: 0.27, y: 0.52 })],
  overlays: [{ type: "bignum", at: at("one"), text: "+1", caption: "rep", color: M.green, x: 0.68, y: 0.45 } as Overlay],
  autoSnap: false, punch: [at("rep")],
}));
// 5. the numbers climb, then the end card
  beat("climb", "and watch your", ({ at, dur }) => ({
  in: "whip",
  bg: "meadow/bg/meadow.jpg",
  figures: [img("m_front", { h: 0.92, x: 0.27, y: 0.56 })], // head clear of the chapter HUD
  overlays: [
    { type: "pill", at: at("climb"), text: "Week after week", tone: "good", x: 0.82, y: 0.16, rot: -3 },
    { type: "appcard", at: at("week") + 6, icon: ICON, name: "Gym Day", sub: endCard ? "Free on iOS & Android" : "Free", x: 0.66, y: 0.555, size: 0.25 }, // below the ribbon, not over it
  ],
  autoSnap: false, punch: [at("climb")],
}));
};

// ---------------------------------------------------------------------------------------------------------------
// Portrait (short-form) ending, references/explainer/PORTRAIT.md §8: no mid-roll and no end card. The app is the last
// 12-15 % of the reel (6-9 s), bridged from the lesson by a problem the app solves ("this takes months, so the hard
// part is remembering what you did"), told in the first person ("so I built"). The phone comes in front of the scene,
// enlarged; the reel ends <= 25 f after the last word.
export const GYM_DAY_OUTRO_SCRIPT =
  "So I built an app for that: Gym Day. It's free. Log every set, and it shows you the number to beat.";
export const GYM_DAY_OUTRO_SCRIPT_MARKED =
  "So I built an app for that: GYM DAY. It's FREE. Log EVERY set, and it shows you the NUMBER to beat.";
export const addGymDayOutro = (beat: BeatFn, { appStart = "so i built", bg = "meadow/bg/meadow.jpg" }: { appStart?: string; bg?: string } = {}) => {
  // 1. he holds up his phone: icon card in the headline band, FREE ribbon under it (bg: the reel's own setting)
  beat("app", appStart, ({ at }) => ({
    in: "whip", bg,
    // a portrait still (head to mid-thigh, phone held beside him, real plan screenshot composited): shown whole, so
    // the phone is never cut off and the image's bottom edge sits below the frame
    figures: [img("m_phone_plan_p", { focus: [0.5, 0.5], focusAt: [0.51, 0.62], h: 1.41 })], // fitted by edge_check.py: phone, head and arms stay on screen through the punch-ins
    overlays: [
      // on his chest / arm, right of the phone and well under his face (checked through the punch-in on "free")
      { type: "appcard", at: at("gym"), icon: ICON, name: "Gym Day", x: 0.71, y: 0.5, size: 0.16 },
      { type: "pill", at: at("free"), text: "FREE", tone: "good", x: 0.28, y: 0.55, rot: -6 },
    ],
    autoSnap: false, punch: [at("free")],
  }));
  // 2. the real app, phone in front at ~75 % W: tap a set, zoom on the number to beat
  beat("log", "log every set", ({ at }) => ({
    in: "zoom", bg,
    overlays: [
      { type: "phone", at: 0, src: SCR("03_log_set_weight_reps"), x: 0.5, y: 0.37, h: 0.38, rot: -2, from: [0.5, 0.7], // 16-60 % H: clear of the caption
        taps: [{ at: at("set"), x: 0.5, y: 0.755 }],
        zooms: [{ at: at("number"), scale: 1.7, focus: [0.5, 0.6], frames: 16 }] },
    ],
    camera: { type: "push", from: 1, to: 1.12, frames: 120, ease: "inOutSine" },
    autoSnap: false,
  }));
};
