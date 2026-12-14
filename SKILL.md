---
name: anatomy-explainer-short
description: Make an animated fitness/anatomy explainer video in the viral "dark anatomy" style (a greyscale ink-drawn muscular character in a black void with a navy glow, colour-coded muscle fills, word-by-word hook captions, label and pill slams, 3D title slams, whip-pan transitions, a top-left progress HUD, mid-roll app promo and comment-bait end card), rendered in Remotion. Landscape 1920x1080 (as the references) or vertical 1080x1920. Use when the user asks for a fitness explainer, "muscle group" / "how to grow X" / "the hidden muscle" style video, an anatomy short like the reference reels, or says "use the explainer skill". For the older cartoon-3D story style see templates/bridge/SKILL_cartoon3d.md.
---

# Dark anatomy explainer (Remotion, 2D)

Measured from the 10 most-viewed reels of one fitness channel (10.1M → 313K views, 4-7 min each, about 107,000
frames reviewed one by one). The research is in `references/explainer/`:
- `STYLE_BIBLE.md`: the consolidated spec (script formula, pacing, camera, transitions, animation catalogue,
  typography, colour, audio, what tracks views). Read it before writing a script.
- `spec.json`: the same numbers, machine-readable.
- `breakdowns/01-10.md`: per-video shot lists, hook scripts with frame timings, and measured animation curves.

Rules about the reference material:
- It is private study material. Never upload, publish or send the reference videos or frames.
- Never copy their scripts, character or shots. The character design, story and voice are always OUR OWN.
- Never say the channel's name in a voice-over, caption or description.
- The app promo and end card advertise the user's own app, not the one in the references.

## Pipeline
1. **Topic.** Pick a curiosity angle with a countable answer: "N parts of X", "the hidden muscle that…", "N fixes".
   - More list items tracked with views (5+ chapters in the top 4 reels; n = 10, so treat it as indicative).
   - Title it as a curiosity statement, not "How to…".
   - Facts must be correct. Put the anatomy/exercise science source at the top of `SCRIPT.md`.
2. **Script** at ~3.1 words/s (STYLE_BIBLE §2).
   - **Hook, 0-19 s:** claim/belief hit → problem (the rival word in red) → "made of N parts" mechanism → numbered
     promise → an open loop about one specific fact, paid off at ~60-65 % of runtime.
   - **Silence:** 6-20 frames of true silence after the hook.
   - **Chapters:** each 35-70 s, all on the same template:
     1. HUD swap.
     2. Title slam: "PART N / NAME".
     3. Zoom into the muscle.
     4. Anatomy "why": light sweep → fill → name pill.
     5. Exercise card.
     6. 3-6 setup cues.
     7. Mistake (red X, desaturated figure) → fix (green ✓).
     8. Dose card "3 × 8-12".
     9. Optional at-home variant.
   - **Mid-roll app promo** at ~50 % of runtime (~13 s), in the same visual language.
   - **Ending:** recap that lights the colour code in chapter order → CTA (app, subscribe) → a comment-bait question
     built from the colour code ("which one do you skip?") → 146-frame end card, no fade.
3. **Voice** (Google Cloud Text-to-Speech; the channel voice is **en-US-Chirp3-HD-Achird**, a friendly young
   American male):
   `python3 templates/scripts/tts.py SCRIPT.md <project>/public/voice --project oval-terrain-452716-u7`
   - Writes `voice.wav` and `words.json`. Achird has no SSML marks, so each sentence is synthesised separately and the
     clips are joined with exact silences: 250 ms between sentences, `--para-pause` between paragraphs, N ms for
     `[pause N]`. So sentence boundaries are exact. Speech-to-Text then places the words inside each sentence
     (about ±1 word). `tts.json` shows `"timing": "stt"`.
   - Look up shot timing by word, not by hard-coded frames (see `src/benchStory.ts`: `at("pinch")`,
     `cutBefore("number")`), so re-narrating keeps the edit in sync.
   - Neural2 voices give exact timings directly via SSML marks. `--voices` lists voices.
   - In the script, `#` lines and `>` notes are not spoken, a blank line is a paragraph pause, and `[pause 400]` adds
     a pause.
   - The default `--rate 1.12` lands at ~3.0-3.3 words/s; the references run at 3.1.
   - The Text-to-Speech and Speech-to-Text APIs are enabled on that project. Auth uses the gcloud login, or set
     `GOOGLE_TTS_API_KEY`.
   - In the story set `audio: "voice/voice.wav"`. Captions use `captionsFromWords(words, { until: hookEndFrame })`.
   - Everything is timed to words.json: caption words pop on the syllable (0-frame lag), whips sit in the breaths.
4. **Character (the user's own, rigged).** `templates/explainer/src/rig/` is a 2D skeletal rig of the user's
   character: short black side-parted hair with an undercut, lean muscular build, black shorts, white trainers. The
   design comes from their character sheet.
   - In a shot use `{ kind: "rig", exercise: "squat", palette: "color" | "mono", repFrames?, highlights }`. He loops
     one rep, and muscle highlights use the same names as `MUSCLE`.
   - Side view (39): stand, squat, frontSquat, gobletSquat, lunge, bulgarianSplitSquat, deadlift, romanianDeadlift,
     goodMorning, kettlebellSwing, hipThrust, gluteBridge, benchPress, inclineBenchPress, pushUp, dip, overheadPress,
     pushPress, seatedDumbbellPress, lateralRaise, pullUp, chinUp, latPulldown, seatedCableRow, bentOverRow,
     dumbbellRow, facePull, shrug, barbellCurl, dumbbellCurl, hammerCurl, skullCrusher, tricepsPushdown,
     legExtension, lyingLegCurl, calfRaise, farmersCarry, plank, crunch.
   - Front view (15): idleFront, lateralRaiseFront, frontRaiseFront, overheadPressFront, dbShoulderPressFront,
     latPulldownFront, pullupFront, curlFront, hammerCurlFront, shrugFront, doubleBicepsFront, mostMuscularFront,
     latSpreadFront, jumpingJackFront, squatFront.
   - A new exercise is a `sample(p)` function in `exercises.ts` / `frontExercises.ts`. Write biomechanics: an
     implement path, a hip/torso schedule and constraints (bar over mid-foot, feet planted, hands on the implement).
     IK solves the limbs. Check it with the `RigSheet` composition at 4+ rep phases.
   - Art lives in `rig/parts.ts` (side) and `rig/frontParts.ts` (front). Joints overlap, so any angle stays seamless.
5. **Shot plan.**
   - Copy `templates/explainer/` to a new project folder, then `npm install`.
   - Write `src/<video>Story.ts` on the model of `demoStory.ts` and point `Root.tsx` at it:
     - `captions = captionsFromWords(words, { until: hookEndFrame, keywords: {...} })`, hook only.
     - `chapters` for the HUD.
     - `shots`: dur, `in: "whip"`, camera, figures + highlights, overlays.
   - Budget: a new visual event every ≤ 15 frames (median 12), never > 45 frames static. Median shot ~97 frames.
   - Camera is never still: push ×1.25 over 45 f (easeInOutSine) on holds, ×1.45 snap push in 8 f on the
     "problem" line.
   - One colour per muscle/chapter on every element. Chapter 1 is blue `#4ca5f6`, then gold, then purple.
     Red `#f23a52` means don't and green `#2fd07e` means do; never use either for a muscle.
6. **Stills first.** Run `npx remotion still src/Root.tsx Explainer out/f.png --frame N` on a frame from each beat.
   - Compare them side by side with reference frames: `python3 templates/scripts/sbs_sheet.py out.jpg --ours ... --ref ...`.
7. **Render.**
   - `npm run render` (1920x1080) or `npm run render:vertical` (1080x1920; captions move up to 70 % H to clear the
     platform UI).
   - Run frame-by-frame QA: `python3 templates/scripts/short_qa.py out/explainer.mp4 out/qa`.
8. **Sound** (STYLE_BIBLE §10): dry voice-over at about −20 dB, no music bed or a very quiet one, whoosh on whips,
   impact on title/stamp slams (0-3 f after), UI tick on pills, silence drop after the hook.
   - The synth SFX tools in `templates/audio/` (sfx_gen.py, mix.py) can generate these.

## Measured motion (all in `templates/explainer/src/spec.ts`)
| Element | Timing |
|---|---|
| Caption word | 2 f: 112 % width / 50 % opacity / 2 px blur → 100 %. Anton, cap height 6.8 % H, baseline 92.3 % H, centred pre-laid line ≤ 75 % W, 3-7 words, 1-2 coloured words |
| Whip (default transition) | 10 f, offsets as a fraction of W: −.01 −.04 −.12 −.28, cut, +.38 +.23 +.13 +.06 +.02 0; blur peaks at 9 % W; luma ×1.15 |
| Title slam | 1.35 → 1.2 → 1.08 → 1.02 → 1.0 (big chapter slam: 2.3 → 1 with a horizontal smear); plate dims to 50 % with 20 % saturation; HUD swaps 2 f before |
| Label | leader draws in 3 f, then text scaleX .60 → .88 → .97 → 1.0, no overshoot; hold 40-120 f; 3 f fade |
| Status pill | 1.22 → 1.02 → 1.0 (2 f), soft bloom |
| Red X / ✓ / stamp | X 1.9 → 1.0 with 20° → 0° in 4 f; ✓ 0.5 → 1.2 → 1.0; stamp 1.8 → 1.0 at −5° |
| Muscle fill | wipe to 75 % in 1 f, opacity 0.70 creeping to 0.85 by frame 15, multiply blend, small white flash at the origin |
| Light bar | head sweeps 0.21 → 0.94 W over 14 f (ease-out), holds ~60 f |
| Background | `#000001` void, navy radial glow `#18223a` centre → black by r ≈ 0.33 W |

## Open decisions (the references disagree; pick per video)
- Caption edge: 2 px stroke + shadow (default) or shadow only.
- Biceps red or gold; side delts blue or gold.
- Whip 6-8 f or 10 f.
- Audible whooshes or near-silent.
- Spotlight-with-mirror-floor variant (one reference) instead of the navy glow.

## Studying new references
`python3 -E templates/scripts/ingest_refs.py <reels_dir> <out_dir> views.csv --per 120 --tw 150` decodes every frame
and writes per-frame luma/saturation/motion/audio stats, cuts and audio hits, plus 4 s contact sheets with frame
numbers. Then run one agent per video with `references/explainer/BRIEF.md` (the brief used for `references/explainer/breakdowns/`): shot list,
camera, animation curves, colours, typography and audio sync, with measured per-frame numbers.
