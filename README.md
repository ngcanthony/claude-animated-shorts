# Claude Fitness Shorts

A Claude skill for animated gym-tip explainers in a warm, hand-painted, Ghibli-inspired storybook style: your own
painted character in sunlit meadows and a wooden barn gym, watercolour muscle washes, parchment ribbons, wooden signs,
carved-wood titles, word-by-word captions, whip-pan transitions, a wooden-tab progress HUD, and a built-in promo for
the Gym Day app. Everything is rendered in Remotion on your own machine.

Script structure, pacing and timing were measured frame by frame from the 10 most-viewed reels of one fitness
channel (about 107,000 frames). The look is our own painted theme.

## What's inside
| Path | What it is |
|---|---|
| `SKILL.md` | The skill: the painted look, pipeline (script, voice, art, Veo motion, shots, render, mix), measured timing |
| `templates/explainer/` | Remotion 2D template in the painted look: captions, ribbons, badges, title slams, whips, HUD, watercolour muscle fills, callouts, props, phone + app card; landscape + vertical |
| `references/ghibli/` | Design references: the character sheet and the interface/palette sheet |
| `references/explainer/APP_PROMO.md` | The Gym Day promo that goes into every video: script, shots, assets |
| `references/explainer/COVERS.md` | Instagram cover photos: layout, wording formula, imagery and how to render them in our style |
| `references/explainer/PORTRAIT.md` | Short-form portrait reels: script templates, layout bands, captions, pacing, framing, app ending; per-reel breakdowns in `portrait/` |
| `references/explainer/STYLE_BIBLE.md` | Script, pacing, camera, transitions, animation timing, audio and what tracks views, from the 10 references |
| `references/explainer/spec.json` | The measured numbers, machine-readable |
| `references/explainer/breakdowns/` | One frame-by-frame breakdown per reference video |
| `references/explainer/BRIEF.md` | The per-video analysis brief (for studying new references) |
| `templates/scripts/` | Gemini voice (`gemini_tts.py`), Google TTS (`tts.py`), Nano Banana art (`imagegen.py`), art export (`export_art.py`, `mask_anchors.py`), Veo motion (`veo.py`, `key_video.py`), phone screens (`phone_screen.py`), partial re-render (`patch_render.py`), text read-time check (`story_check.py`), mixer, motion check, reference ingest |
| `templates/audio/` | The DSP and sound-effect synths the mixer uses (`dsp.py`, `instruments.py`, `sfx_gen.py`) |

## Install
1. Copy this folder to `~/.claude/skills/painted-fitness-explainer/`.
2. You need Node and Remotion (`npm install` inside a copy of `templates/explainer/`), plus Python 3 (numpy, PIL) and
   ffmpeg. Art and voice use a Gemini API key in `~/.config/gemini/api_key`; Veo and Speech-to-Text use a Google
   Cloud project (gcloud login).
3. In Claude Code, say: *"Use the explainer skill and make a video about …"*.

## Notes
- Story, character and voice are always your own. Use the references for structure and timing, not their look or
  content.
- Don't put a film studio's name in on-screen text or descriptions, and don't draw its characters.

## License
The code and docs are MIT (see `LICENSE`). The reference material is included for study only.
