#!/usr/bin/env python3
"""Save a rendered cover PNG as an Instagram-ready JPEG, verify it, and write the grid previews to look at.

  python3 -E templates/scripts/export_cover.py cover.png ~/Downloads/<reel>_cover.jpg

Render the PNG first, at full size and with the ambient seeds off (`motes: false` in the cover story: a seed can land
on the subject, and stills rendered with --scale put the seeds elsewhere, so never judge a cover from a scaled still):
  npx remotion still src/Root.tsx <CoverComp> cover.png --frame 30

Writes the JPEG (quality 95, 4:4:4 chroma, sRGB profile embedded, from the lossless PNG; never re-save a JPEG) and,
next to it, <name>_grid.jpg (the 3:4 profile-grid crop) and <name>_thumb.jpg (270x480). Then re-opens the JPEG and
checks size 1080x1920, 4:4:4, sRGB profile, quality ~95 (luma DC quantiser <= 3) and < 8 MB. Exit 1 if any check fails.
Look at both previews: the headline must read at thumbnail size and the face / key muscle sit inside the grid crop.
"""
import io, os, sys
from PIL import Image, ImageCms, JpegImagePlugin

if len(sys.argv) != 3 or not sys.argv[1].lower().endswith(".png"):
    sys.exit(__doc__)
src, out = sys.argv[1], os.path.expanduser(sys.argv[2])
im = Image.open(src).convert("RGB")
if im.size != (1080, 1920):
    sys.exit(f"FAIL: {src} is {im.size[0]}x{im.size[1]}; render the cover at full size (no --scale): 1080x1920")
icc = ImageCms.ImageCmsProfile(ImageCms.createProfile("sRGB")).tobytes()
im.save(out, "JPEG", quality=95, subsampling=0, optimize=True, icc_profile=icc)

base = os.path.splitext(out)[0]
im.crop((0, 240, 1080, 1680)).resize((540, 720), Image.LANCZOS).save(base + "_grid.jpg", quality=90)
im.resize((270, 480), Image.LANCZOS).save(base + "_thumb.jpg", quality=90)

chk = Image.open(out)
prof = chk.info.get("icc_profile")
desc = ImageCms.getProfileDescription(ImageCms.ImageCmsProfile(io.BytesIO(prof))).strip() if prof else "none"
mb = os.path.getsize(out) / 1e6
checks = [
    ("size 1080x1920", chk.size == (1080, 1920), f"{chk.size[0]}x{chk.size[1]}"),
    ("4:4:4 chroma", JpegImagePlugin.get_sampling(chk) == 0, str(JpegImagePlugin.get_sampling(chk))),
    ("sRGB profile", "srgb" in desc.lower(), desc),
    ("quality ~95", chk.quantization[0][0] <= 3, f"luma DC q {chk.quantization[0][0]}"),
    ("under 8 MB", mb < 8, f"{mb:.2f} MB"),
]
for name, ok, val in checks:
    print(f"{'ok  ' if ok else 'FAIL'} {name:<16} {val}")
print("previews:", base + "_grid.jpg", base + "_thumb.jpg")
sys.exit(0 if all(ok for _, ok, _ in checks) else 1)
