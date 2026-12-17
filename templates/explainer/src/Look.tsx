import { useVideoConfig } from "remotion";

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
    // captions. Landscape: cap 6.8 % H, one line, baseline 92.3 % H. Portrait (measured on 7 portrait reels,
    // references/explainer/PORTRAIT.md): cap 4.5 % H (3.3-4.7), bottom line baseline 69.5 % H, a 2nd line above it,
    // lines within 79 % W centred at 47 % W (clear of the like / comment column on the right)
    capH: vertical ? H * 0.045 : H * 0.068,
    capBaseline: vertical ? 0.695 : 0.923,
    capMaxW: vertical ? 0.79 : 0.75,
    capCx: vertical ? 0.47 : 0.5,
    figH: vertical ? 0.62 : 1.0, // "full" framing figure height as fraction of H
    hudY: vertical ? 0.135 : 0.02, // portrait: tracker row at 13.5-20 % H, top centre (top 12 % stays empty)
    // portrait framing presets: head top lands lower (waist 18 % H, cu 15 % H) so the top band stays free for the
    // tracker and headline band; the figure runs off the bottom edge (cut at mid-thigh)
    headTop: vertical ? { waist: 0.18, cu: 0.15 } : { waist: 0.05, cu: 0.04 },
  };
};

// Safe area: every overlay stays fully inside the frame with this margin (fraction of the short side).
export const SAFE = 0.03;
// Clamp a box (centre cx, cy; full size w x h, as drawn at its largest) inside the safe area. A box wider or taller
// than the safe area is centred and its `fit` scale (< 1) says how much to shrink it.
export const fitBox = (L: { W: number; H: number }, cx: number, cy: number, w: number, h: number) => {
  const m = SAFE * Math.min(L.W, L.H);
  const fit = Math.min(1, (L.W - 2 * m) / w, (L.H - 2 * m) / h);
  const hw = (w * fit) / 2, hh = (h * fit) / 2;
  const clampC = (c: number, half: number, size: number) => (half * 2 >= size - 2 * m ? size / 2 : Math.min(size - m - half, Math.max(m + half, c)));
  return { cx: clampC(cx, hw, L.W), cy: clampC(cy, hh, L.H), fit };
};
