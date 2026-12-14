# Claude Fitness Shorts

A Claude skill for animated fitness/anatomy explainers in the viral "dark anatomy" style: a greyscale ink-drawn
character in a black void with a navy glow, colour-coded muscle fills, word-by-word hook captions, label and pill
slams, 3D title slams, whip-pan transitions and a progress HUD. Everything is rendered in Remotion on your own machine.

The style was measured frame by frame from the 10 most-viewed reels of one fitness channel (about 107,000 frames).

## What's inside
| Path | What it is |
|---|---|
| `SKILL.md` | The skill: pipeline, script formula, measured motion table, open decisions |
| `templates/explainer/` | Remotion 2D template: captions, labels, pills, stamps, title slams, whips, HUD, counter, light bar, figure with muscle fills; landscape + vertical |
| `references/explainer/STYLE_BIBLE.md` | Consolidated spec from the 10 references: script, pacing, camera, transitions, animations, type, colour, audio, what tracks views |
| `references/explainer/spec.json` | The same numbers, machine-readable |
| `references/explainer/breakdowns/` | One frame-by-frame breakdown per reference video |
| `references/explainer/BRIEF.md` | The per-video analysis brief (for studying new references) |
| `templates/scripts/ingest_refs.py` | Every-frame analysis of reference videos: stats, cuts, audio hits, contact sheets |
| `templates/scripts/` | Side-by-side sheets, frame-by-frame QA of renders |
| `templates/audio/` | Synthesized SFX, music and mix tools |
| `templates/bridge/` + `SKILL_cartoon3d.md`, `references/STYLE_BIBLE.md`, `references/reports/`, `references/frames/`, `references/sheets/` | The previous skill: cartoon-3D story shorts (three.js + Remotion) and its references |

## Install
1. Copy this folder to `~/.claude/skills/anatomy-explainer-short/`.
2. You need Node and Remotion (`npm install` inside a copy of `templates/explainer/`), plus Python 3 (numpy, PIL) and
   ffmpeg.
3. In Claude Code, say: *"Use the explainer skill and make a video about …"*.

## Notes
- The template's figure is a placeholder. Use your own character design: stills with per-muscle masks, plus animated
  rep loops. See `templates/explainer/README.md`.
- Story, character and voice should always be your own. Use the references for the look and structure, not the content.

## License
The code and docs are MIT (see `LICENSE`). The reference material is included for style study only.
