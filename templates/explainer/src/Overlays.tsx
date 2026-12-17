import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import type { Overlay, PropOverlay } from "./types";
import { Phone, AppCard } from "./AppPromo";
import { Prop, PROP_TYPES } from "./Props";
import { MeadowOverlay } from "./meadow/MOverlays";

// Screen-space overlays of a shot: code-built props (Props.tsx), the app phone / icon card (AppPromo.tsx), and the
// ribbons, labels, badges, titles, counters and cards (meadow/MOverlays.tsx).
const isProp = (o: Overlay): o is PropOverlay => PROP_TYPES.has(o.type);

export const Overlays: React.FC<{ items: Overlay[] }> = ({ items }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      {items.map((o, i) => {
        if (isProp(o)) return <Prop key={i} o={o} f={f} uid={`pr${i}`} />;
        if (o.type === "phone") return <Phone key={i} o={o} f={f} />;
        if (o.type === "appcard") return <AppCard key={i} o={o} f={f} />;
        return <MeadowOverlay key={i} o={o} f={f} i={i} />;
      })}
    </AbsoluteFill>
  );
};

// true while a title is on screen (Explainer dims the plate)
export const titleUp = (items: Overlay[] | undefined, f: number) =>
  (items ?? []).some((o) => o.type === "title" && f >= o.at && f < o.out);
