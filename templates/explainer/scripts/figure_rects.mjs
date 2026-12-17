#!/usr/bin/env node
// Usage (from templates/explainer):  node scripts/figure_rects.mjs <story> out.json [--portrait]
// Writes where every image figure of every shot lands on screen: its layout rect (the "full" framing with focus/focusAt,
// src/Figure.tsx layoutFor) plus, for every frame of the shot, the camera map screen = a * layout + (bx, by) composed
// exactly as src/Explainer.tsx renders it (cameraTrack: drift, beats incl. pull-out beats, punches, snaps; then the
// shot's camera push). Whip / zoom transition frames are skipped (they move too fast to read). Lists every source a
// figure can show (src, alt, seq frames). Read by templates/scripts/edge_check.py. Same bundling as dump_events.mjs.
import { build } from "esbuild";
import { mkdtempSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const [name, outArg] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const portrait = !process.argv.includes("--landscape");
if (!name || !outArg) { console.error("usage: node scripts/figure_rects.mjs <story> out.json [--landscape]"); process.exit(1); }
const out = resolve(outArg);
const mod = join(root, "src", `${name}Story.ts`);
if (!existsSync(mod)) { console.error(`no such story module: ${mod}`); process.exit(1); }
const entry = `
import { ${name}Story as story } from ${JSON.stringify(mod)};
import { cameraTrack } from ${JSON.stringify(join(root, "src", "Explainer.tsx"))};
import { ease, clamp01 } from ${JSON.stringify(join(root, "src", "spec.ts"))};
import { writeFileSync } from "node:fs";
const W = ${portrait ? 1080 : 1920}, H = ${portrait ? 1920 : 1080}, figH = ${portrait ? 0.62 : 1.0};
const rows = [];
let t0 = 0;
// the shot's own camera (Explainer.tsx camera()): x -> c + s (x - c - o) + o + d, about the frame centre c
const push = (c, f) => {
  if (!c || c.type !== "push") return { s: 1, ox: 0, oy: 0, d: 0 };
  const t = clamp01((f - (c.start ?? 0)) / c.frames);
  const e = ease[c.ease ?? "outQuad"](t);
  return { s: (c.from ?? 1) + (c.to - (c.from ?? 1)) * e, ox: ((c.focusX ?? 0.5) - 0.5) * W, oy: ((c.focusY ?? 0.5) - 0.5) * H, d: (c.driftX ?? 0) * f };
};
const frames = (s, i) => {
  const next = story.shots[i + 1], out = [];
  for (let f = 0; f < s.dur; f++) {
    if (s.in === "whip" && f < 6) continue;
    if (s.in === "zoom" && f < 6) continue;
    if (next?.in === "whip" && f >= s.dur - 4) continue;
    const tr = cameraTrack(s, i, f, W, H), p = push(s.camera, f);
    // camera: x1 = c + p.s (x - c - p.ox) + p.ox + p.d ; track: x2 = c + tr.tx + tr.S (x1 - c)
    const a = tr.S * p.s;
    const bx = W / 2 + tr.tx + tr.S * (p.ox + p.d - p.s * (W / 2 + p.ox));
    const by = H / 2 + tr.ty + tr.S * (p.oy - p.s * (H / 2 + p.oy));
    out.push([f, +a.toFixed(5), +bx.toFixed(2), +by.toFixed(2)]);
  }
  return out;
};
for (const [si, s] of story.shots.entries()) {
  for (const [i, f] of (s.figures ?? []).entries()) {
    if (f.kind !== "image") continue;
    const srcs = [f.src, ...(f.alt?.src ? [f.alt.src] : []), ...(f.seq?.srcs ?? [])];
    const row = { shot: s.id, from: t0, dur: s.dur, fig: i, srcs: [...new Set(srcs)], camera: s.camera ?? null, punch: s.punch ?? [] };
    if ((f.frame && f.frame !== "full") || !f.focus || !f.focusAt || !Array.isArray(f.focus)) { rows.push({ ...row, skip: "framing preset (not focus/focusAt)" }); continue; }
    const hs = (f.h ?? 0.9) * figH * H, bw = hs * (f.aspect ?? 16 / 9);
    rows.push({ ...row, rect: [f.focusAt[0] * W - f.focus[0] * bw, f.focusAt[1] * H - f.focus[1] * hs, bw, hs], W, H, cam: frames(s, si),
      fit: { h: f.h ?? 0.9, focus: f.focus, focusAt: f.focusAt, aspect: f.aspect ?? 16 / 9, figH } });
  }
  t0 += s.dur;
}
writeFileSync(${JSON.stringify(out)}, JSON.stringify(rows, null, 1));
console.log("wrote", ${JSON.stringify(out)}, rows.length, "figures");
`;
const stubFonts = { name: "stub-fonts", setup(b) {
  b.onResolve({ filter: /^@remotion\/google-fonts/ }, (a) => ({ path: a.path, namespace: "stub" }));
  b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({ contents: "export const loadFont = () => ({ fontFamily: 'stub' });", loader: "js" }));
} };
const outfile = join(mkdtempSync(join(tmpdir(), "figure-rects-")), "run.mjs");
await build({ stdin: { contents: entry, resolveDir: root, loader: "ts" }, bundle: true, platform: "node", format: "esm", outfile,
  logLevel: "warning", jsx: "automatic", loader: { ".json": "json" }, plugins: [stubFonts],
  banner: { js: "import { createRequire as __cr } from 'module'; const require = __cr(import.meta.url);" } });
await import(pathToFileURL(outfile).href);
