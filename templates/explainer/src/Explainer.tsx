import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from "remotion";
import { T, at, clamp01, ease } from "./spec";
import { useLook } from "./Look";
import { Figure } from "./Figure";
import { Overlays, titleUp } from "./Overlays";
import { Captions, Hud } from "./Captions";
import type { Camera, Overlay, Shot, Story } from "./types";
import { M } from "./Theme";
import { MeadowDefs } from "./meadow/Paint";
import { MeadowBackground, MeadowWash, Motes } from "./meadow/Stage";

export const storyFrames = (s: Story) => s.shots.reduce((a, b) => a + b.dur, 0);


// Camera transform for a shot at shot-relative frame f.
const camera = (c: Camera | undefined, f: number, W: number, H: number) => {
  if (!c || c.type === "static") return "";
  const t = clamp01((f - (c.start ?? 0)) / c.frames);
  const e = ease[c.ease ?? (c.type === "push" ? "outQuad" : "inOutSine")](t);
  if (c.type === "push") {
    const s = (c.from ?? 1) + (c.to - (c.from ?? 1)) * e;
    const ox = ((c.focusX ?? 0.5) - 0.5) * W, oy = ((c.focusY ?? 0.5) - 0.5) * H;
    return `translate(${ox + (c.driftX ?? 0) * f}px, ${oy}px) scale(${s}) translate(${-ox}px, ${-oy}px)`;
  }
  return `translate(${c.dx * W * e}px, ${(c.dy ?? 0) * H * e}px) scale(${c.scale ?? 1})`;
};

// ---- camera track: always-on drift + auto beats on cues + punch-ins + snap pushes (motion.md fix 1) ----
// Affine about the frame centre: x' = S (x - c) + c + T. Each step scales by m about a screen point p.
type Track = { S: number; tx: number; ty: number };
const scaleAbout = (t: Track, m: number, px: number, py: number, W: number, H: number): Track => ({
  S: t.S * m, tx: m * t.tx + (1 - m) * (px - 0.5) * W, ty: m * t.ty + (1 - m) * (py - 0.5) * H,
});
const DRIFT = 0.0009; // scale per frame (0.09 %/f), capped at +15 % per shot
const DRIFT_X = 0.4; // px per frame at 1080p
const BEAT = { amp: 0.05, frames: 15, gap: 27 }; // +-5 % over 15 f, beats >= 27 f apart (15 f move + 12 f rest)
const PUNCH = { to: 0.12, frames: 8, settle: 0.09, settleFrames: 20 };
const SNAP = [1, 1.06, 1.17, 1.26, 1.33, 1.38, 1.43, 1.44, 1.45];
const ZOOM_THROUGH = [1, 1.01, 1.02, 1.04, 1.06, 1.1, 1.15, 1.23]; // last 8 frames, then the cut

const cuePoint = (o: Overlay): [number, number] | undefined => {
  if (o.type === "label" && o.leader) return o.leader;
  if ("x" in o && "y" in o && typeof o.x === "number" && typeof o.y === "number") return [o.x, o.y];
  return undefined;
};

export const shotFocus = (shot: Shot): [number, number] => {
  if (shot.focus) return shot.focus;
  const c = shot.camera;
  if (c && c.type === "push" && (c.focusX !== undefined || c.focusY !== undefined)) return [c.focusX ?? 0.5, c.focusY ?? 0.5];
  return [0.5, 0.45];
};

const snapFrames = (shot: Shot) => {
  const out = [...(shot.snap ?? [])];
  if (shot.autoSnap !== false) {
    const bad = (shot.overlays ?? []).find((o) => o.type === "pill" && o.tone === "bad" && shot.dur - o.at >= 30);
    if (bad && !out.length) out.push(bad.at);
  }
  return out;
};

const cueBeats = (shot: Shot, skip: number[]) => {
  const cues: { at: number; p: [number, number] }[] = [];
  for (const o of shot.overlays ?? []) cues.push({ at: o.at, p: cuePoint(o) ?? [0.5, 0.45] });
  for (const fs of shot.figures ?? []) {
    if (fs.kind === "image") for (const c of fs.callouts ?? []) cues.push({ at: c.at, p: shotFocus(shot) });
    if ("highlights" in fs) for (const h of fs.highlights ?? []) cues.push({ at: h.at, p: shotFocus(shot) });
  }
  cues.sort((a, b) => a.at - b.at);
  const kept: typeof cues = [];
  for (const c of cues) {
    if (c.at < 6 || c.at > shot.dur - 8 || skip.some((s) => Math.abs(s - c.at) < BEAT.gap)) continue;
    if (kept.length && c.at - kept[kept.length - 1].at < BEAT.gap) continue;
    kept.push(c);
  }
  return kept;
};

export const cameraTrack = (shot: Shot, index: number, f: number, W: number, H: number): Track => {
  let t: Track = { S: 1, tx: 0, ty: 0 };
  if (shot.drift !== false) {
    const rate = Math.min(DRIFT, 0.15 / Math.max(1, shot.dur));
    const s = index % 2 === 0 ? 1 + rate * f : 1 + rate * (shot.dur - f); // alternate push-in / pull-out per shot
    t = { S: s, tx: (index % 4 < 2 ? 1 : -1) * DRIFT_X * (H / 1080) * (f - shot.dur / 2), ty: 0 };
  }
  const [fx, fy] = shotFocus(shot);
  const snaps = snapFrames(shot);
  if (shot.beats !== false) {
    cueBeats(shot, snaps).forEach((c, k) => {
      if (f < c.at) return;
      const e = ease.inOutSine(clamp01((f - c.at) / BEAT.frames));
      const m = 1 + (k % 3 === 2 ? -1 : 1) * BEAT.amp * e;
      // toward the cue, but at most 2 % W of shift
      const px = 0.5 + Math.max(-0.4, Math.min(0.4, c.p[0] - 0.5)), py = 0.5 + Math.max(-0.4, Math.min(0.4, c.p[1] - 0.5));
      t = scaleAbout(t, m, px, py, W, H);
    });
  }
  for (const p of shot.punch ?? []) {
    if (f < p) continue;
    const k = f - p;
    const m = k < PUNCH.frames ? 1 + PUNCH.to * ease.outQuad(k / PUNCH.frames)
      : 1 + PUNCH.to + (PUNCH.settle - PUNCH.to) * ease.inOutSine(clamp01((k - PUNCH.frames) / PUNCH.settleFrames));
    t = scaleAbout(t, m, fx, fy, W, H);
  }
  for (const p of snaps) if (f >= p) t = scaleAbout(t, at(SNAP, f - p), fx, fy, W, H);
  return t;
};
const trackCss = (t: Track) => `translate(${t.tx}px, ${t.ty}px) scale(${t.S})`;

// zoom-through exit: explicit, or automatic on a chapter-title shot (a title held to the end) not followed by a whip
const zoomExit = (shot: Shot, next: Shot | undefined) =>
  shot.exit === "zoom" || (!!next && next.in !== "whip" && (shot.overlays ?? []).some((o) => o.type === "title" && o.out >= shot.dur - 12));

// Overlays (labels, pills, titles...) are screen-space: they ride the whip but not the camera move, so give label
// leader targets in screen coordinates for the framed shot.
// Whip transition (the workhorse, ~70 % of scene changes): the outgoing shot accelerates left for 5 frames with blur and a
// slight luma lift, hard cut, the incoming shot slides in from the right decaying x0.6 per frame. Sits in a VO pause.
const whip = (shot: Shot, next: Shot | undefined, f: number, W: number) => {
  let dx = 0, blur = 0, bright = 1;
  const nExit = T.whipExit.length;
  if (next?.in === "whip" && f >= shot.dur - nExit) {
    const k = f - (shot.dur - nExit);
    dx = T.whipExit[k] * W;
    blur = T.whipBlurExit[k] * W;
    bright = 1 + (T.whipFlash - 1) * ((k + 1) / nExit);
  }
  if (shot.in === "whip" && f < T.whipEnter.length) {
    dx = T.whipEnter[f] * W;
    blur = T.whipBlurEnter[f] * W;
    bright = 1 + (T.whipFlash - 1) * (1 - f / T.whipEnter.length);
  }
  if (shot.in === "flash" && f < 6) bright = 1 + 0.4 * (1 - f / 6);
  if (shot.in === "zoom" && f < 6) blur = (6 - f) * 0.01 * W;
  return { dx, blur, bright };
};

const ShotView: React.FC<{ shot: Shot; next?: Shot; index?: number; chapterColor?: string }> = ({ shot, next, index = 0, chapterColor }) => {
  const f = useCurrentFrame();
  const L = useLook();
  const track = trackCss(cameraTrack(shot, index, f, L.W, L.H));
  const zt = zoomExit(shot, next) ? Math.max(0, f - (shot.dur - ZOOM_THROUGH.length)) : -1;
  const ztS = zt >= 0 ? at(ZOOM_THROUGH, zt) : 1;
  const washCol = shot.wash === false ? undefined : shot.wash ?? chapterColor;
  const w = whip(shot, next, f, L.W);
  const zoomIn = shot.in === "zoom" && f < 6 ? 1.25 - 0.25 * ease.outQuad(f / 6) : 1;
  const dim = titleUp(shot.overlays, f) ? T.titleDim : 1;
  // a title softens the plate to a warm sepia
  const plateFilter = dim < 1 ? "brightness(0.86) sepia(0.35) saturate(0.75) blur(1.5px)" : "none";
  const ghosts = w.blur > 4 ? [0.35, 0.2, 0.1] : [];
  const world = (dxExtra: number, alpha: number, key: string) => (
    <AbsoluteFill key={key} style={{ opacity: alpha, transform: `translateX(${w.dx + dxExtra}px) scale(${zoomIn})` }}>
      <AbsoluteFill style={{ transform: `${track} ${camera(shot.camera, f, L.W, L.H)}`, filter: plateFilter }}>
        {(shot.figures ?? []).map((fs, i) => <Figure key={i} spec={fs} />)}
      </AbsoluteFill>
    </AbsoluteFill>
  );
  return (
    <AbsoluteFill style={{ filter: `brightness(${w.bright})${w.blur > 0.5 ? ` blur(${Math.min(w.blur * 0.06, 14)}px)` : ""}${ztS > 1.015 ? ` blur(${(ztS - 1) * 20}px)` : ""}`,
      transform: ztS !== 1 ? `scale(${ztS})` : undefined }}>
      <MeadowBackground bg={shot.bg} x={shot.glow?.x} y={shot.glow?.y} />
      {washCol && <MeadowWash color={washCol} at={shot.washAt ?? [shot.glow?.x ?? 0.5, 0.45]} strength={(shot.washStrength ?? 0.28) * (dim < 1 ? 0.6 : 1)} />}
      {ghosts.map((a, i) => world((i + 1) * w.blur * 0.33 * (w.dx < 0 ? 1 : -1) * -1, a, `g${i}`))}
      {world(0, 1, "main")}
      {/* character-free (props-only) shots: the props ride the camera track, so they never sit frozen */}
      <AbsoluteFill style={{ transform: `translateX(${w.dx}px)${(shot.figures ?? []).length ? "" : ` ${track} ${camera(shot.camera, f, L.W, L.H)}`}` }}>
        <Overlays items={shot.overlays ?? []} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// Global frame windows where a title, big number, card or headline is on screen: in portrait the caption yields to it
// (measured: one text focus at a time, captions off ~25 % of frames).
const yieldWindows = (story: Story): [number, number][] => {
  const out: [number, number][] = [];
  let from = 0;
  for (const s of story.shots) {
    for (const o of s.overlays ?? []) {
      const a = (o as { at: number }).at;
      let b: number | undefined;
      if (o.type === "title") b = o.out;
      else if (o.type === "bignum") b = o.until ?? a + (o.dur ?? 120);
      else if (o.type === "card") b = o.out ?? a + 90;
      else if (o.type === "headline") b = s.dur;
      if (b !== undefined) out.push([from + a, from + Math.min(b, s.dur)]);
    }
    // an angle readout is a number the voice is saying: the caption steps aside while it sweeps and lands, ~1 s
    // after the verdict (measured: the references hide the caption while a protractor or a big number shows)
    for (const fig of s.figures ?? []) {
      for (const g of ("guides" in fig ? fig.guides : undefined) ?? []) {
        if (g.type !== "angle" || !g.label || g.yieldCaption === false) continue;
        const end = (g.toneAt ?? g.at + 4 + (g.sweep ?? 14)) + 24;
        out.push([from + g.at, from + Math.min(g.out ?? end, end, s.dur)]);
      }
    }
    from += s.dur;
  }
  return out;
};

export const Explainer: React.FC<{ story: Story }> = ({ story }) => {
  const L = useLook();
  const mute = (story.captionsYield ?? L.vertical) ? yieldWindows(story) : [];
  let from = 0;
  return (
    <AbsoluteFill style={{ background: M.paper }}>
      <MeadowDefs />
      {story.shots.map((s, i) => {
        const el = (
          <Sequence key={s.id} from={from} durationInFrames={s.dur} name={s.id}>
            <ShotView shot={s} next={story.shots[i + 1]} index={i}
              chapterColor={(story.chapters ?? []).reduce<string | undefined>((a, c) => (from >= c.from - 2 ? c.color : a), undefined)} />
          </Sequence>
        );
        from += s.dur;
        return el;
      })}
      {story.audio && <Audio src={staticFile(story.audio)} />}
      {story.motes !== false && <Motes />}
      <Hud chapters={story.chapters ?? []} from={story.hudFrom} until={story.hudUntil} openLoop={story.openLoop} />
      <Captions lines={story.captions} mute={mute} />
    </AbsoluteFill>
  );
};
