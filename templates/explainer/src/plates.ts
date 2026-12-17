import type { FigureSpec, Shot } from "./types";
import art from "../public/meadow/art.json";

// Background plates that match a still's camera (templates/scripts/scene_plate.py; PORTRAIT §7.2). A still with a
// `plate` in art.json gets the plate drawn right behind it with identical framing (the plate is the uncropped image,
// so focus / h / moves are mapped from the still's crop box), a matching swap bump, the plate as the shot background
// (blurred, it fills any edge the plate doesn't reach) and no stage wash. Needs focus + focusAt on the figure.
type Plate = { src: string; box: [number, number, number, number]; aspect: number };
type Img = Extract<FigureSpec, { kind: "image" }>;
const BY_SRC: Record<string, Plate> = {};
for (const e of Object.values(art) as { src: string; plate?: Plate }[]) if (e.plate) BY_SRC[e.src] = e.plate;

export const plateFor = (f: Img): Img | null => {
  const p = BY_SRC[f.src];
  if (!p || f.frame === "ecu" || f.frame === "cu" || f.frame === "waist" || !Array.isArray(f.focus) || !f.focusAt) return null;
  const [x0, y0, x1, y1] = p.box;
  const mp = (q: [number, number]): [number, number] => [x0 + q[0] * (x1 - x0), y0 + q[1] * (y1 - y0)];
  return {
    kind: "image", src: p.src, aspect: p.aspect, h: (f.h ?? 0.9) / (y1 - y0),
    focus: mp(f.focus as [number, number]), focusAt: f.focusAt, zoom: f.zoom,
    moves: f.moves?.map((m) => ({ ...m, focus: Array.isArray(m.focus) ? mp(m.focus as [number, number]) : undefined })),
    ...(f.alt && f.swap ? { alt: { src: p.src }, swap: f.swap, once: f.once } : {}),
  } as Img;
};

export const withPlates = (s: Shot): Shot => {
  const figs = s.figures ?? [];
  const i = figs.findIndex((f) => f.kind === "image" && plateFor(f as Img));
  if (i < 0) return s;
  const plate = plateFor(figs[i] as Img)!;
  return { ...s, bg: plate.src, wash: false, figures: [...figs.slice(0, i), plate, ...figs.slice(i)] } as Shot;
};
