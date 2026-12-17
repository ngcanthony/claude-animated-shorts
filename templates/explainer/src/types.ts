import type { EaseName } from "./spec";

// All frames in a Shot are relative to the shot start. Positions are fractions of the frame (0..1).

export type Highlight = {
  muscle: string; // key of MUSCLE (spec.ts) / a muscle id in the figure
  at: number;
  out?: number;
  color?: string;
  mode?: "fill" | "trace"; // fill = bottom-up wipe; trace = outline draws on
  side?: "both" | "L" | "R";
  opacity?: number;
  glow?: number; // image figures: strength of the blurred screen-blend glow around the fill, 0..1 (default 0.5; 0 = off)
  pulse?: number; // image figures: glow/fill pulse period in frames (e.g. 30; "bad" warnings 10). Off by default
};

export type FigureSpec =
  // A painted character still: base PNG plus one alpha mask PNG per muscle (same size), in public/meadow/ (art.json)
  // cover: the image fills the frame (positions in overlays = positions in the image). alt + swap: a 2-pose rep,
  // alternating src / alt every `swap` frames with a 3-frame crossfade (each pose has its own masks).
  // once: crossfade to alt at frame `swap` and stay there ("show the fix on this word").
  | { kind: "image"; src: string; masks: Record<string, string>; x?: number; y?: number; h?: number; highlights?: Highlight[];
      cover?: boolean; aspect?: number; alt?: { src: string; masks: Record<string, string> }; swap?: number; swapFrom?: number; once?: boolean;
      // seq: a flipbook of poses that share one crop (same camera): pose i shows from shot frame at[i], with an
      // xf-frame crossfade (default 4) from the pose before. src is pose 0 (layout, plate, masks)
      seq?: { srcs: string[]; at: number[]; xf?: number } }
      & FigureFraming
  // A clip (e.g. a keyed Veo animation, transparent VP9 WebM). Loops every loopFrames unless `once`: then it plays one time
  // from shot frame `from` (holding its first frame before that) and holds its last frame after `loopFrames`.
  | { kind: "video"; src: string; x?: number; y?: number; h?: number; loopFrames?: number; transparent?: boolean; once?: boolean; from?: number };

export type Camera =
  | { type: "static" }
  | { type: "push"; from?: number; to: number; start?: number; frames: number; ease?: EaseName; driftX?: number; focusX?: number; focusY?: number }
  | { type: "pan"; dx: number; dy?: number; start?: number; frames: number; ease?: EaseName; scale?: number };

export type Overlay =
  | { type: "label"; at: number; out?: number; dur?: number; text: string; x: number; y: number; color?: string; leader?: [number, number]; size?: number }
  | { type: "pill"; at: number; out?: number; dur?: number; text: string; tone: "bad" | "good" | "info" | "time"; x: number; y: number; rot?: number }
  | { type: "stamp"; at: number; out?: number; mark: "x" | "check" | "?"; x: number; y: number; size?: number; color?: string }
  // cover headline (references/explainer/COVERS.md): stacked uppercase lines, centred; size = cap height as a fraction
  // of the frame height; top = top of the block; scrim = warm dark gradient behind it so it reads over a painted bg
  | { type: "headline"; at: number; lines: { text: string; color?: string; size?: number; glow?: boolean }[]; top?: number; gap?: number; maxW?: number; scrim?: number }
  | { type: "title"; at: number; out: number; text: string; kicker?: string; color?: string; y?: number; big?: boolean }
  | { type: "lightbar"; at: number; out?: number; y: number; color?: string }
  | { type: "counter"; at: number; frames: number; from: number; to: number; label?: string; x: number; y: number; color?: string }
  // a stopwatch: the hand sweeps and a wedge fills over `frames` (one turn = `seconds`), one tick per second, the elapsed
  // time counts up in the face; at the end the wedge turns green and the watch pops. size = diameter as a fraction of W
  | { type: "timer"; at: number; frames: number; seconds: number; x: number; y: number; size?: number; color?: string; out?: number }
  | { type: "card"; at: number; out?: number; n: number; text: string; color?: string; x: number; y: number }
  // App promo pieces (AppPromo.tsx): a phone showing real app screenshots, and an app icon + name card
  | { type: "phone"; at: number; out?: number; src: string; x: number; y: number; h?: number; rot?: number; from?: [number, number];
      screens?: { at: number; src: string }[]; zooms?: { at: number; scale: number; focus: [number, number]; frames?: number }[];
      taps?: { at: number; x: number; y: number }[] }
  | { type: "appcard"; at: number; out?: number; icon: string; name: string; sub?: string; x: number; y: number; size?: number }
  | PropOverlay; // code-built prop scenes (Props.tsx), defined at the end of this file

export type Shot = {
  id: string;
  dur: number; // frames
  in?: "cut" | "whip" | "flash" | "zoom"; // transition INTO this shot
  camera?: Camera;
  figures?: FigureSpec[];
  overlays?: Overlay[];
  glow?: { x?: number; y?: number; r?: number };
  bg?: string; // painted background (staticFile path, e.g. "meadow/bg/meadow.jpg"), drawn with a soft depth-of-field blur; none = parchment
} & ShotMotion;

export type CaptionWord = [text: string, frame: number, key?: string]; // global frame; key = colour for keywords
// top = payoff-beat caption (top-centre, 2 lines). ghost = the whole line shows dim from its first frame and each word
// lights up when spoken (portrait hook: the full promise is readable at frame 0)
// y = portrait baseline override (fraction of H) for a line that must clear a highlighted body part in the caption band
export type CaptionLine = { words: CaptionWord[]; out: number; pos?: "bottom" | "top"; ghost?: boolean; y?: number };

export type Chapter = { label: string; color: string; from: number }; // global frame where the chapter starts

export type Story = {
  shots: Shot[];
  captions: CaptionLine[];
  chapters?: Chapter[];
  hudFrom?: number;
  motes?: boolean; // ambient drifting seeds (default on); off for covers, where a seed can land on the subject
  hudUntil?: number; // hide the tracker from this global frame (portrait: the app ending)
  openLoop?: boolean | "all"; // show a "?" slot for the last chapter until it starts; "all" = every unreached chapter (portrait)
  captionsYield?: boolean; // hide captions while a title / big number / card speaks for them (default: on in portrait)
  audio?: string; // narration in public/, e.g. "voice/voice.wav" from templates/scripts/tts.py
};

// ---- framing, callouts, stage wash and camera track (Figure.tsx / Explainer.tsx) ----

// Framing preset of an image figure. ecu: the focus muscle ~40 % of frame height, centred on it; cu: head-to-chest
// fills the frame; waist: head near the top, cut at the hips; full: the old x/y/h placement.
export type Framing = "ecu" | "cu" | "waist" | "full";
// A mask name (its anchor from art.json) or an [x, y] point in the image (0..1 of the image width/height).
export type Focus = string | [number, number];
// A camera move between framings inside a shot (shot-relative frame `at`, eased in-out over `dur`, default 16 f).
export type FrameMove = { at: number; frame?: Framing; focus?: Focus; focusAt?: [number, number]; zoom?: number; dur?: number };
// Ring + leader + pill anchored on a muscle mask; follows the figure (framing, camera, 2-pose swap).
export type Callout = {
  at: number; // shot-relative frame (the ring pops; a highlight fill of the mask starts here unless one exists or fill: false)
  mask: string;
  text: string;
  color?: string; // default MUSCLE colour of the mask
  side?: "left" | "right" | "auto"; // pill side; auto = away from the body centre (flips if it would leave the frame)
  dur?: number; // hold in frames (default 90), then a 4-frame fade. At most 2 visible: a 3rd ends the oldest
  fill?: boolean; // default true
  blob?: number; // which blob of a two-sided mask (index into art.json blobs, left -> right). Default: anchor blob
};
// Form guides drawn ON the character (meadow/MGuides.tsx), in image coordinates (0..1 of the still's width / height),
// so they stay on the body through framing, camera moves and swaps. Use them whenever the voice-over names an angle,
// alignment, width, line or depth (STYLE_BIBLE §6.9). Frames are shot-relative.
export type GuidePt = [number, number];
export type Guide =
  // a guide line through pts: draws on over `draw` frames (default 10). tone guide = cream dashed reference, good = green,
  // bad = red. toneAt: starts cream, turns to `tone` there with a flash. wavy = amplitude (fraction of H) for a "sag" line.
  // arrow: arrowheads; mark: brush ✓ / ✕ near the end when drawn
  | { type: "line"; at: number; out?: number; pts: GuidePt[]; tone?: "guide" | "good" | "bad"; toneAt?: number; dashed?: boolean; draw?: number;
      wavy?: number; arrow?: "end" | "both"; mark?: "check" | "x"; markAt?: GuidePt; width?: number }
  // a protractor at a joint: dashed reference ray joint -> ref, then the limb line sweeps from the reference to joint -> arm
  // over `sweep` frames (default 14) with a filled, ticked wedge and a counting degree readout (label overrides the final
  // text). Cream while it sweeps; turns to tone (default good) at toneAt (default when the sweep ends). r = wedge radius
  // as a fraction of H (default 0.11); readout placed on the bisector, or at labelAt (image coords)
  | { type: "angle"; at: number; out?: number; yieldCaption?: boolean; joint: GuidePt; ref: GuidePt; arm: GuidePt; tone?: "good" | "bad"; toneAt?: number;
      sweep?: number; r?: number; label?: string; labelAt?: GuidePt };
export type FigureFraming = {
  frame?: Framing;
  focus?: Focus;
  focusAt?: [number, number]; // screen position (0..1) the focus lands on. Default ecu [0.5, 0.5]; cu/waist x 0.5
  zoom?: number; // extra scale about the focus (default 1)
  frameTo?: Framing; focusTo?: Focus; frameAt?: number; frameDur?: number; // shorthand for one move
  moves?: FrameMove[];
  callouts?: Callout[];
  guides?: Guide[];
};

export type ShotMotion = {
  wash?: string | false; // stage wash colour behind the subject; default = current chapter colour; false = off
  washAt?: [number, number]; // wash centre (screen 0..1), default [0.5, 0.45]
  washStrength?: number; // 0..1, default 0.28
  focus?: [number, number]; // screen point punch/snap zoom toward, default camera focus or [0.5, 0.45]
  punch?: number[]; // shot-relative frames: punch-in x1.12 over 8 f (ease-out), settles to x1.09
  snap?: number[]; // shot-relative frames: snap push x1.45 over 8 f, then holds
  autoSnap?: boolean; // snap on the first "bad" pill (default true)
  beats?: boolean; // auto camera beats (+-5 % over 15 f) on overlay/callout/highlight cues (default true)
  drift?: boolean; // always-on linear drift (default true)
  exit?: "zoom"; // zoom-through on the last 8 frames (auto on chapter-title shots not followed by a whip)
};

// ---- code-built prop scenes (Props.tsx) ----
// Shared by every prop. Frames are shot-relative; x/y = centre of the prop as a fraction of the frame.
// Ends at `until`, else at + dur (default 120 f; strike 90 f; ring = one shot), then a 6-frame fade/slide/blur exit.
export type PropBase = {
  at: number; until?: number; dur?: number; x?: number; y?: number; // default x 0.5, y 0.45
  color?: string; // accent / rim-glow colour (default C.info)
  scale?: number; // 1 = designed size at 1080 p
  reflect?: boolean; // floor reflection (default on for week, stairs, recap, dumbbells, mystery)
  bloom?: boolean; // blurred screen-blend copy (default true)
  burst?: boolean; // particle burst on entrance (default false; several props burst on their own events)
};
type FramePt = [number, number];
export type PropOverlay = PropBase & (
  | { type: "bignum"; text: string; h?: number; caption?: string; then?: string; thenAt?: number; thenColor?: string }
  | { type: "week"; on: number[]; labels?: string[]; litAt?: number; caption?: string }
  | { type: "stairs"; values: (number | string)[]; every?: number; label?: string }
  | { type: "repbar"; count: number; burnAt?: number; burnColor?: string; ghost?: number; ghostLabel?: string; wall?: string; every?: number }
  | { type: "graph"; b: number[]; a?: number[]; bLabel?: string; aLabel?: string; aColor?: string; aDashed?: boolean; xLabel?: string; yLabel?: string; draw?: number }
  | { type: "gauge"; value: number; label?: string; sweep?: number; showValue?: boolean; low?: string; mid?: string; high?: string }
  | { type: "mystery"; cards: { text?: string; q?: boolean; color?: string; flipAt?: number; icon?: string; size?: number }[]; cardW?: number /* card width in px at 1080p (default 280), not a fraction */ }
  | { type: "xcard"; text: string; n?: number | string; title?: string; w?: number; size?: number; rot?: number }
  | { type: "recap"; rows: { text: string; color?: string }[]; every?: number; w?: number; size?: number }
  | { type: "arc" | "arrow"; from: FramePt; to: FramePt; bend?: number; draw?: number; label?: string; labelDx?: number; labelDy?: number;
      labelAnchor?: "start" | "middle" | "end"; head?: boolean; dot?: boolean; dotEvery?: number; width?: number; dashed?: boolean }
  | { type: "strike"; w: number; thick?: number; rot?: number; draw?: number }
  | { type: "ring"; r?: number; rings?: number; life?: number; repeat?: number }
  | { type: "dumbbells"; mode?: "pair" | "step"; sizes?: [number, number]; colors?: [string, string]; labels?: [string, string?];
      ghost?: [boolean, boolean]; stepAt?: number; stepText?: string }
);
