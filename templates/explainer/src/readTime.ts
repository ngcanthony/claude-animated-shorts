// Reading time for on-screen text, and a pass that holds each cut until its shot's text has been readable.
import type { Overlay } from "./types";

// Frames a viewer needs to read a short line: ~1.3 s minimum, plus ~2.5 frames per character (30 fps).
export const readFrames = (text: string) => Math.max(40, Math.round(20 + 2.5 * text.length));

const TEXT_TYPES = new Set(["pill", "label", "card"]);
// Absolute frame by which every text overlay of a shot (starting at t0) has been readable; overlays with their own
// `out` are taken as intended.
export const readyBy = (t0: number, overlays: Overlay[] = []) =>
  overlays.reduce((m, o) => {
    if (!TEXT_TYPES.has(o.type) || "out" in o && (o as { out?: number }).out !== undefined) return m;
    const text = (o as { text?: string }).text ?? "";
    return Math.max(m, t0 + (o as { at: number }).at + readFrames(text));
  }, 0);

// Push each cut later until the shot before it has shown its text long enough. `spoken` are the cuts as placed on
// the narration; a cut may drift at most `maxDrift` frames after its spoken place, and every shot keeps at least
// `minShot` frames, pushing later cuts along when needed (a cascade). Narration is untouched: only cuts move.
export const holdForReading = (spoken: number[], end: number, need: (k: number) => number, maxDrift = 60, minShot = 45) => {
  const s = [...spoken];
  for (let k = 0; k + 1 < s.length; k++) {
    const cap = Math.min(spoken[k + 1] + maxDrift, end - minShot * (s.length - k - 1));
    s[k + 1] = Math.min(cap, Math.max(s[k + 1], need(k), s[k] + minShot));
  }
  return s;
};
