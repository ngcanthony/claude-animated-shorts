// Story -> events.json for the audio post pipeline (templates/scripts/explainer_mix.py).
// Pure function over a Story object; run through scripts/dump_events.mjs, which bundles this file together with
// src/<name>Story.ts using esbuild and executes it in Node.
//
// events.json = { story, fps, frames, events: [{ frame, kind, detail }] }, events sorted by frame.
//   kind "shot"     : every shot start; detail.in = cut | whip | flash | zoom (first shot = "start")
//   kind "chapter"  : chapter start (global frame), detail.label / index
//   kind <overlay>  : every overlay, kind = overlay.type (label, pill, stamp, title, counter, card, mystery, ...),
//                     frame = shot start + overlay.at; detail = the overlay's scalar fields (tone, mark, big, ...).
//                     Any other numeric field named *At (e.g. mystery.flipAt) is also converted to a global frame
//                     and exported as detail.<name>Global, plus a separate event kind "<type>_<name>" (mystery_flipAt).
//   kind "caption"  : first frame of each caption line (helps find the hook end)
import type { Story } from "../src/types";

type Ev = { frame: number; kind: string; detail: Record<string, unknown> };

const scalarFields = (o: Record<string, unknown>) => {
  const d: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) {
    if (typeof v === "number" || typeof v === "string" || typeof v === "boolean") d[k] = v;
    else if (Array.isArray(v) && v.length <= 32 && v.every((x) => typeof x === "number" || typeof x === "string")) d[k] = v;
    else if (Array.isArray(v)) d[k + "Count"] = v.length;
  }
  return d;
};

export const storyEvents = (name: string, story: Story, fps = 30) => {
  const ev: Ev[] = [];
  let t = 0;
  story.shots.forEach((shot, i) => {
    ev.push({ frame: t, kind: "shot", detail: { id: shot.id, in: i === 0 ? "start" : shot.in ?? "cut", dur: shot.dur, index: i } });
    for (const ov of (shot.overlays ?? []) as unknown as Record<string, unknown>[]) {
      const at = typeof ov.at === "number" ? ov.at : 0;
      const detail = { ...scalarFields(ov), shot: shot.id };
      delete (detail as Record<string, unknown>).type;
      for (const [k, v] of Object.entries(ov)) {
        if (k !== "at" && /At$/.test(k) && typeof v === "number") {
          (detail as Record<string, unknown>)[k + "Global"] = t + v;
          ev.push({ frame: t + v, kind: `${ov.type}_${k}`, detail: { shot: shot.id, parentAt: t + at } });
        }
      }
      if (typeof ov.out === "number") (detail as Record<string, unknown>).outGlobal = t + ov.out;
      ev.push({ frame: t + at, kind: String(ov.type), detail });
    }
    t += shot.dur;
  });
  (story.chapters ?? []).forEach((c, i) => ev.push({ frame: c.from, kind: "chapter", detail: { label: c.label, index: i } }));
  for (const line of story.captions ?? []) {
    if (line.words.length) ev.push({ frame: line.words[0][1], kind: "caption", detail: { text: line.words.map((w) => w[0]).join(" "), out: line.out } });
  }
  ev.sort((a, b) => a.frame - b.frame);
  return { story: name, fps, frames: t, audio: story.audio ?? null, hudFrom: story.hudFrom ?? null, events: ev };
};
