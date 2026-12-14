import React from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { loadFont } from "@remotion/google-fonts/Anton";
import { C } from "./spec";

export const { fontFamily: ANTON } = loadFont();
export const ANTON_CAP = 0.7; // Anton cap height / em

// Layout for landscape (reference: 16:9) and vertical (1080x1920) output.
// u = one reference pixel at 718 px frame height (landscape) or the same visual size on the short side (vertical).
export const useLook = () => {
  const { width: W, height: H } = useVideoConfig();
  const vertical = H > W;
  const short = Math.min(W, H);
  const u = (vertical ? short * (718 / 1276) * 1.6 : short) / 718;
  return {
    W,
    H,
    u,
    vertical,
    pxW: W / 1276, // reference px (measured at 1276 w) -> output px, for horizontal motion tables
    capH: vertical ? W * 0.075 : H * 0.068, // caption cap height: 6.8 % of H in landscape
    capBaseline: vertical ? 0.7 : 0.923, // vertical: keep clear of the Reels/TikTok UI at the bottom
    figH: vertical ? 0.62 : 1.0, // figure height as fraction of H
    hudY: vertical ? 0.06 : 0.02,
  };
};

// Pure black void with a soft navy radial glow behind the subject. No environments, no texture.
export const Background: React.FC<{ x?: number; y?: number; r?: number }> = ({ x = 0.5, y = 0.32, r = 0.4 }) => {
  const { W, H } = useLook();
  const rad = r * Math.max(W, H);
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(${rad}px ${rad * 0.9}px at ${x * 100}% ${y * 100}%, ${C.glow[0]} 0%, ${C.glow[1]} 35%, ${C.glow[2]} 70%, ${C.bg} 100%)`,
      }}
    />
  );
};
