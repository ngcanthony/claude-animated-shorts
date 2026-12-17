#!/usr/bin/env python3
"""Lay a 5 % coordinate grid over a character still, to read off joint points for form guides (STYLE_BIBLE §6.9).

  python3 -E templates/scripts/grid_overlay.py templates/explainer/public/meadow/m_pushup.png /tmp/grid.jpg [width]

Red lines every 10 % (labelled), blue lines at the 5 % steps between them. Read a point as (x, y) fractions of the
image width / height, e.g. the shoulder at the 72 % column and 55.5 % row -> joint: [0.72, 0.555]. Transparent pixels
are shown on parchment so the silhouette is visible.
"""
import sys
from PIL import Image, ImageDraw

def main():
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    src, out = sys.argv[1], sys.argv[2]
    width = int(sys.argv[3]) if len(sys.argv) > 3 else 1000
    im = Image.open(src).convert("RGBA")
    bg = Image.new("RGBA", im.size, (235, 225, 205, 255))
    bg.alpha_composite(im)
    im = bg.convert("RGB").resize((width, round(width * im.height / im.width)))
    d = ImageDraw.Draw(im)
    for i in range(1, 20):
        x, y = im.width * i / 20, im.height * i / 20
        c = (255, 0, 0) if i % 2 == 0 else (90, 90, 255)
        d.line([(x, 0), (x, im.height)], fill=c, width=1)
        d.line([(0, y), (im.width, y)], fill=c, width=1)
        if i % 2 == 0:
            d.text((x + 2, 2), str(i * 5), fill=(255, 0, 0))
            d.text((2, y + 2), str(i * 5), fill=(255, 0, 0))
    im.save(out)
    print(out)

if __name__ == "__main__":
    main()
