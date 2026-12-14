#!/usr/bin/env node
// Usage (from templates/explainer):  node scripts/dump_events.mjs <story> [out.json]
//   <story> = module name in src/ without "Story.ts": shoulders | plank | bench | inkBench | demo | ...
//   The module must export `<story>Story` (the same object src/Root.tsx passes to the composition).
// Bundles src/<story>Story.ts + scripts/dump_events.ts with esbuild (React/Remotion load fine in Node; Google font
// loading is stubbed), runs it and writes events.json (default: public/voice-<story>/events.json is NOT assumed;
// default output is ./events_<story>.json).
import { build } from "esbuild";
import { mkdtempSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const name = process.argv[2];
if (!name) { console.error("usage: node scripts/dump_events.mjs <story> [out.json]"); process.exit(1); }
const out = resolve(process.argv[3] ?? `events_${name}.json`);
const mod = join(root, "src", `${name}Story.ts`);
if (!existsSync(mod)) { console.error(`no such story module: ${mod}`); process.exit(1); }

const entry = `
import { ${name}Story as story } from ${JSON.stringify(mod)};
import { storyEvents } from ${JSON.stringify(join(here, "dump_events.ts"))};
import { writeFileSync } from "node:fs";
const fps = 30;
const r = storyEvents(${JSON.stringify(name)}, story, fps);
writeFileSync(${JSON.stringify(out)}, JSON.stringify(r, null, 1));
const n = {}; for (const e of r.events) n[e.kind] = (n[e.kind] || 0) + 1;
console.log("wrote", ${JSON.stringify(out)}, "frames", r.frames, JSON.stringify(n));
`;
const stubFonts = {
  name: "stub-fonts",
  setup(b) {
    b.onResolve({ filter: /^@remotion\/google-fonts/ }, (a) => ({ path: a.path, namespace: "stub" }));
    b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({ contents: "export const loadFont = () => ({ fontFamily: 'stub' });", loader: "js" }));
  },
};
const dir = mkdtempSync(join(tmpdir(), "dump-events-"));
const outfile = join(dir, "run.mjs");
await build({
  stdin: { contents: entry, resolveDir: root, loader: "ts" },
  bundle: true, platform: "node", format: "esm", outfile, logLevel: "warning",
  jsx: "automatic", loader: { ".json": "json" }, plugins: [stubFonts],
  banner: { js: "import { createRequire as __cr } from 'module'; const require = __cr(import.meta.url);" },
});
await import(pathToFileURL(outfile).href);
