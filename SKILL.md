---
name: painted-fitness-explainer
description: Make an animated fitness/anatomy explainer video in a warm, hand-painted, Ghibli-inspired storybook style (the user's own painted character in sunlit meadows and a wooden barn gym, watercolour muscle washes, parchment ribbons, wooden signs and carved-wood titles, word-by-word captions, whip-pan transitions, a wooden-tab progress HUD, a Gym Day app mid-roll and an end card), rendered in Remotion. Two formats: long form (landscape 1920x1080, 2-7 min, chapters, mid-roll, end card) and short form (portrait 1080x1920 reels, 40-75 s, every word captioned, top-centre "?" tracker, app ending). Use when the user asks for a fitness explainer, a "how to grow X" / "the hidden muscle" / "N fixes" video, a gym-tip short, a Gym Day promo, or says "use the explainer skill".
---

# Painted fitness explainer (Remotion, 2D)

A gym-tip explainer told like a hand-painted animated film: our own character, painted backgrounds, a warm
storybook interface. Script structure, pacing, camera and timing were measured from the 10 most-viewed reels of one
fitness channel (about 107,000 frames). The research is in `references/explainer/`:
- `STYLE_BIBLE.md`: our style bible. The painted look, plus the measured script formula, pacing, camera moves,
  transitions, animation timing, audio, quality gates and what tracks views.
- `spec.json`: the measured numbers, machine-readable.
- `breakdowns/01-10.md`: per-video shot lists, hook scripts with frame timings, measured animation curves.
- `APP_PROMO.md`: the Gym Day promo (script, shots, assets) that goes into every video.
- `COVERS.md`: the Instagram cover photo for every reel (layout, wording formula, imagery, how to render it).
  Measured from the covers of a leading account's top 10 reels (`breakdowns/covers.md`).
- `PORTRAIT.md`: the short-form (portrait reel) style bible: format, script templates, layout bands, captions,
  pacing, camera, framing, the app ending, converting a landscape video. Measured frame by frame from the same
  account's 7 portrait reels (`portrait/p01-p07.md`).

Rules about the reference material:
- It is private study material. Never upload, publish or send the reference videos or frames.
- Never copy their scripts, character or shots. Character, story and voice are always OUR OWN.
- Never say the channel's name in a voice-over, caption or description.
- Never put the name of a film studio in on-screen text, titles, captions or descriptions, and never draw a studio's
  characters. Describe the look ("hand-painted", "storybook", "meadow"), not the studio.
- The app promo and end card advertise the user's own app, **Gym Day** (free on iOS and Android).

## The look (`templates/explainer/src/Theme.tsx`, `src/meadow/`)
Design references: `references/ghibli/character_sheet.jpg` (the character) and `references/ghibli/ui_system.jpg`
(palette, type and interface).
- **Character:** a young man with messy short dark-brown hair, tan skin, a lean muscular build, black athletic shorts,
  white socks and white trainers. Clean warm-brown line work, soft cel shading, gentle painted shadows.
- **Backgrounds:** painted scenes (gouache/watercolour, warm afternoon light, no people), drawn full-frame with an
  ~8 px depth-of-field blur and a warm vignette (`Shot.bg`). Stock set: `meadow/bg/meadow.jpg` (cloudy hilltop with a
  lone tree), `barn.jpg` (sunlit wooden barn gym), `sky.jpg` (green valley at golden hour). With no `bg`: cream
  parchment with grain. Drifting dandelion seeds and pollen on every shot; the chapter colour tints a soft sunlight wash.
- **Palette:** Sunlit Moss #4A7C59, Acorn Wood #A0522D, Meadow Green #88B04B, Sunshine #F6D55C, Warm Hearth #E26D5C,
  Sky Breeze #85C1E9, plus Wisteria #A88BD0 and Ember #EE9A4D. Paper #F4ECD8, ink (line/outline) #4A3423, wood #B8773F.
- **Colour code:** front delt Sunshine, side delt Sky Breeze, rear delt Wisteria, chest Warm Hearth, biceps Ember,
  traps Moss, lats Sky. **Good = Meadow Green, bad = Warm Hearth** (never use either for a muscle), time/info = Sky.
- **Type:** Fraunces 900 for titles and big numbers (carved-wood fill, darker outline, leaf sprigs). Barlow Condensed
  800 for captions, labels, pills and the HUD (cream with a thick brown outline and a soft shadow).
- **Interface:** pills are parchment ribbons with an icon (sprout = good, red brush ✕ = bad, pocket watch = time);
  stamps are round wooden badges; titles are carved serif on a ribbon with vines; cards are wooden-framed parchment
  (the mystery card has an acorn cap); muscle fills are watercolour washes that breathe; callouts are parchment tags
  with a hand-drawn leader; arrows are tapered brush strokes with a travelling sparkle; the HUD is wooden tabs with
  leaf ticks; bursts are leaves, sparkles and seeds; soft painted shadows instead of glow.

## Choose the format first
Ask which format if the user didn't say ("long video" / "landscape" vs "short" / "reel" / "portrait"). Both share
the look, the character, the stills, the voice, the fact-check and the Gym Day rules. Everything else differs:

| | **Long form** (landscape) | **Short form** (portrait reel) |
|---|---|---|
| Rules | `STYLE_BIBLE.md` | `PORTRAIT.md` (overrides the bible where they differ) |
| Frame | 1920×1080 | 1080×1920, `comp(id, story, true)` |
| Length | 2-7.5 min; 4-11 chapters | 40-50 s (≤ 75 s); 1 idea, 2-3 items |
| Hook | 0-19 s, 5 beats | 0-5 s; whole hook caption ghosted at frame 0 |
| Captions | hook + promo + payoff beats, bottom 92 % H | every word, the whole reel, at 59-70 % H, one coloured word per chunk |
| Labels | ribbons and luggage tags beside the figure | the coloured caption word; titles / numbers above the figure (20-40 % H) |
| Progress | wooden tabs top-left | wooden tabs top-centre at 13.5 % H, unreached items "?" (`openLoop: "all"`) |
| Chapter titles | carved title shots | "Number N" in the caption + the tracker slot; optional banner over the live shot |
| Framing | figure 90-100 % H, centred or on a third | waist-up (head at 18 % H, shoulders ~100 % W, cut at mid-thigh); horizontal bodies cropped, never shrunk |
| Pacing | median shot 97 f; static ≤ 45 f | median shot 40-60 f; static ≤ 21 f |
| App | mid-roll at ~50 % + end card (`addGymDayPromo`) | the last 12-15 %, "so I built…", no end card (`addGymDayOutro`) |
| Example | `src/pushupStory.ts`, `src/muscleGroupsStory.ts` | **`src/benchShortStory.ts`** (the field-tested template, PORTRAIT §13); `src/portraitDemoStory.ts` (layout demo) |

The steps below apply to both; **[short]** marks what changes for a portrait reel.

## Pipeline
1. **Topic.** Pick a curiosity angle with a countable answer: "N parts of X", "the hidden muscle that…", "N fixes".
   - More list items tracked with views (5+ chapters in the top 4 reels; n = 10, so treat it as indicative).
   - Title it as a curiosity statement, not "How to…".
   - Facts must be correct. Put the anatomy/exercise science source at the top of `SCRIPT.md`; step 2b verifies them.
2. **Script** at ~3.1 words/s (STYLE_BIBLE §2).
   - **[short]** 130-140 words for 45 s, one of the five templates in PORTRAIT §2.2 (N-item list, one muscle,
     first-person story, options, routine). Hook in 5 s; a visible open loop ("?" slots) by ~3 s; the surprise at
     60-70 %; payoff = the hook visual with everything lit + one rule worth saving; then the app ending
     (`GYM_DAY_OUTRO_SCRIPT`, 12-15 %). No mid-roll, end card, "comment" or "follow" asks. The long-form hook and
     chapter rules below do not apply.
   - **Hook, 0-19 s:** claim/belief hit → problem (the rival word in red) → "made of N parts" mechanism → numbered
     promise → an open loop about one specific fact, paid off at ~60-65 % of runtime.
   - **Silence:** 6-20 frames of true silence after the hook.
   - **Chapters:** each 35-70 s, all on the same template:
     1. HUD swap.
     2. Title slam: "PART N / NAME".
     3. Zoom into the muscle.
     4. Anatomy "why": sunlight sweep → watercolour fill → name ribbon.
     5. Exercise card.
     6. 3-6 setup cues.
     7. Mistake (red brush ✕) → fix (green sprout).
     8. Dose card "3 × 8-12".
     9. Optional at-home variant.
   - **Mid-roll Gym Day promo** at ~50 % of runtime (~13 s), right after the rule chapter, in the same painted look.
     Every gym-tip video gets one. Paste the promo paragraph from `references/explainer/APP_PROMO.md` into the script
     and call `addGymDayPromo(beat, { endCard: false })` (`src/gymDayPromo.ts`) at that point.
   - **Ending:** recap that lights the colour code in chapter order → CTA (app, subscribe) → a comment-bait question
     built from the colour code ("which one do you skip?") → 146-frame end card, no fade, with the Gym Day `appcard`
     ("Free on iOS & Android"). A standalone 13.6 s promo is the `GymDayPromo` composition.
2b. **Fact-check with a separate subagent, before any voice or art.** Writing and checking in the same context
   misses things: the writer believes its own claims. Spawn a fresh `general-purpose` subagent (Agent tool) that
   sees only the script, not your reasoning or sources, so its read isn't anchored on yours.
   - **Brief it with:** the full script text (narration + on-screen text, numbers included); the instruction to
     check every factual claim, number, study citation, anatomy statement, exercise cue and dose against primary
     sources (peer-reviewed studies, anatomy texts, position stands such as ACSM/NSCA/ISSN) using web search; and
     these known traps: causal injury claims ("weak X causes Y"), meme numbers ("triceps are 2/3 of the arm"),
     "biggest muscle" (glute max is the largest single muscle; the quads as a group are bigger), studies quoted
     beyond their conditions (load, population, duration, "to failure"), "needs" / "isolates" overstatements,
     claims that are true on average but stated as always, and muscle-activity (EMG) findings stated as growth.
   - **Comparisons need a head-to-head source.** Any "more than", "better than", "as much as" or "unlike X" claim
     must cite a study that measured both things in the same people. A source showing only that A is high does
     not prove A beats B: mark such a claim unverifiable and rewrite it without the comparison.
   - **Ask it to return** a table, one row per claim: the exact line, verdict (correct / misleading / wrong /
     unverifiable), severity (high = wrong or could mislead someone's training or health; medium = overstated;
     low = wording), the evidence with links, and a corrected line that keeps the same length and rhythm. Plus:
     whether the hook and open loop are still honest after the corrections.
   - **Then:** apply every high and medium fix, re-check the hook/open-loop payoff, keep the sources at the top of
     `SCRIPT.md`, and show the user the findings table with the changed lines. Re-run the check on any paragraph
     you rewrote substantially. Don't narrate until no high-severity issue is left.
   - The subagent only checks facts. It doesn't restyle the script or change its structure.
3. **Voice: Gemini-TTS "voice C"** (voice Achird, coach delivery, picked by A/B test against the references).
   - Write the script with emphasis marks: CAPS for stressed words, `[short pause]` for a beat. Then
     `python3 -E templates/scripts/gemini_tts.py SCRIPT.txt <project>/public/voice-<video>`.
   - One paragraph per line, each under 1 minute of speech (one chapter = one paragraph). Each paragraph is narrated
     and checked on its own, then joined with a 0.45 s gap. Only the marked script is sent: the current model speaks
     any instruction text it gets (it read "speak only the script text below" into a finished video), so delivery
     comes from the voice, the CAPS and the tags (`--style` re-enables the coach notes). A take is retried if the
     transcript misses the script, has any run of 3+ words not in it, contains prompt words or is slow. Takes are
     kept, so `--redo 2` re-narrates one paragraph. After narrating, transcribe the whole track once and diff it
     against the script before rendering. Then re-time the words from the audio's own pauses:
     `python3 -E templates/scripts/realign_words.py <voice dir> --write` (keeper short: the stored times were up to
     1.2 s early, so a cut landed mid-phrase and "chalk wipes off" played over the next shot). Pauses longer than 0.5 s
     are cut to 0.5 s (`--max-pause`). Writes `voice.wav` and `words.json`. Key: `~/.config/gemini/api_key`;
     Speech-to-Text bills to `oval-terrain-452716-u7`.
   - Fallback: Google Cloud TTS Chirp3-HD-Achird, `templates/scripts/tts.py SCRIPT.md <dir> --project
     oval-terrain-452716-u7` (per-sentence synthesis, exact sentence gaps; `--sentence-gap 130` is closer to the
     references).
   - Look up shot timing by word, never hard-coded frames: `beat("id", "<first words>", ({ at }) => …)` and
     `at("word")` (see `src/shouldersHookStory.ts`), so re-narrating keeps the edit in sync.
4. **Character art** (Nano Banana via `templates/scripts/imagegen.py`; key in `~/.config/gemini/api_key`).
   - Every still references the character sheet and the front view, uses one fixed style block ("same man as the
     reference images … in exactly the same hand-painted Japanese animated-film style: clean warm-brown line work,
     soft cel shading, gentle painted shadows, warm natural skin tones") and a flat chroma-green background with no
     green on him. Framing words: WAIST-UP, MEDIUM, EXTREME CLOSE-UP, strict PROFILE, from BEHIND.
   - `imagegen.py "<prompt>" pose.png --ref front.png --ref references/ghibli/character_sheet.jpg --aspect 16:9 --size 2K --key --color`
   - A second pose of a pair (narrow → wide, bottom → top of a rep) is an edit of the first: "Keep the SAME camera,
     framing, size, pose and man as the first reference image; change only …" with `--ref first.png`.
   - **[short]** Generate portrait stills at `--aspect 9:16` with the tall-composition block (PORTRAIT §7.1): lying
     lifts from the foot end with the camera high, horizontal bodies cropped at the hips, close-ups and objects as
     their own images. Plan the art per item first (PORTRAIT §5.1): ≥ 18 pictures for 45 s, ≥ 4 angles, ≥ 2
     close-ups, ≥ 3 shots without the character, no still in more than 3 shots. Check every edited pair side by side.
     Fill the shot plan in PORTRAIT §13.1 first (hook stuck pose, a finger-count gesture, a wrong/right pair per item,
     a rep clip for the payoff, a prop, the portrait phone ending) and follow §13.2: the same equipment named in
     every prompt of a lift, every cue shown in the lifting position, sub-masks for "lower chest"-style highlights.
   - **Backgrounds that match the camera:** every equipment shot gets a plate painted from its still's camera
     (`scene_plate.py`, PORTRAIT §7.2); `withPlates` in the story's `build()` draws it behind the still. One generic
     background behind a bench or floor exercise looks pasted on.
   - Muscle masks: `imagegen.py --mask "side deltoids (outer caps of BOTH shoulders)" pose.png masks/pose_sideDelt.png --color`.
   - Backgrounds: "A hand-painted background for a Japanese animated film, lush gouache and watercolour painting,
     warm afternoon sunlight, soft atmospheric depth, NO people, NO animals, NO text" + the scene, saved as
     `bg_<name>.png`.
   - Export into the template, then index the masks:
     `python3 -E templates/scripts/export_art.py <art dir> waist,waist_narrow ecu profile back --bg meadow --bg barn`
     then `python3 -E templates/scripts/mask_anchors.py templates/explainer/public/meadow/art.json`.
     Stills become `m_<name>` keys (e.g. `img("m_ecu", { highlights: [hl("sideDelt", at("side"), COL.side)] })`).
   - A phone showing the app: generate the pose with a blank magenta screen and composite the real screenshot with
     `templates/scripts/phone_screen.py` (APP_PROMO.md). Never let the image model draw app screens.
5. **Motion (Veo 3.1 on Vertex AI)** for exercise reps and gestures (`templates/scripts/veo.py`, Fast model).
   - The first frame must leave room for the WHOLE movement, not just the start pose: Veo keeps the camera fixed,
     so anything that moves past the still's edge is cut off (a waist-up overhead-press still lost the dumbbells at
     the top of every rep). Frame the start still wider than the pose: for presses and raises, the top of the head
     at ~45 % of the image height ("large empty green space above his head"); for anything sideways, room on both
     sides. Knees-up or waist-up is fine: put that edge on the bottom of the video.
   - `veo.py first.png clip.mp4 "<motion>" --last first.png --seconds 6 --ledger veo_ledger.json --cap 40` (same
     first and last frame = a seamless loop). The ledger refuses a clip that would pass the cap.
   - Shared spend cap (unattended runs): with env `SPEND_LEDGER=<file.json>` and `SPEND_CAP=<dollars>` set,
     `imagegen.py` ($0.15/image), `gemini_tts.py` ($0.05/take), `tts.py` ($0.02/request) and Speech-to-Text ($0.03 per
     started minute) and `veo.py` (seconds x `--price`, replacing `--ledger`/`--cap`) add a high estimate to one
     ledger (`templates/scripts/spend.py`) before each billable request. A request that would pass the cap is not
     sent: the tool prints `refused: spend cap ...` and exits with code 3, so work with what you already have. Unset
     (local use), nothing changes.
   - Key it: `key_video.py clip.mp4 public/meadow/veo/clip.webm --color`. It FAILS (exit 2) when the subject
     touches an edge other than the bottom in any frame: regenerate the clip from a wider start still. Equipment
     meant to run off the frame (a pull-up bar) takes `--allow-edges left,right,bottom`, and the clip is then
     placed so those edges sit on the video's edges.
   - In a shot: `{ kind: "video", src: "meadow/veo/clip.webm", transparent: true, loopFrames: 180 }`, or
     `once: true` to play once and hold (set `loopFrames` to the frame to hold on: Veo's last frames can glitch).
   - What works: exercise reps first time. Body changes need firm wording ("arms stay relaxed at his sides the whole
     time"). Watercolour fills come from still masks, so video shots carry ribbons instead of fills.
6. **Shot plan.**
   - Copy `templates/explainer/` to a new project folder, then `npm install`.
   - Write `src/<video>Story.ts` on the model of `src/muscleGroupsStory.ts` (a full 2:25 video: hook, chapters,
     mid-roll, recap, end card) or `src/shouldersHookStory.ts` (beats anchored to words) and add a
     `Composition` in `Root.tsx`:
     - `captions = captionsFromWords(words, { ranges: [[0, hookEnd], …], keywords: {...} })`: hook, promo and
       punchlines.
     - `chapters` for the HUD; `shots`: `in: "whip"`, `bg`, figures + highlights + callouts, overlays, `punch`.
   - Budget: a new visual event every ≤ 15 frames (median 12), never > 45 frames static. Median shot ~97 frames.
   - Camera is never still: push ×1.25 over 45 f (easeInOutSine) on holds, ×1.45 snap push in 8 f on the
     "problem" line, punch ×1.12 on key words.
   - Every form tip shows the exercise being done, never a standing mime: generate the exercise from the camera
     angle where the cue is visible (elbow angle on a bench press → bird's-eye view; knee track → front view), and
     show a good/bad pair as one still swapping to the other on the cue word (`swapTo`, same camera), with the
     snap-zoom off (`autoSnap: false`, static camera) so the changing body part stays in frame. A cue about the
     movement itself ("lower the bar to your chest") goes over the moving clip of the lift.
   - Whenever the voice-over names an angle, alignment, width, line or depth, draw it on the character with form
     guides (`guides` on an image figure; STYLE_BIBLE §6.9):
     - a protractor at the joint that sweeps open and turns green on the number word ("45°");
     - a dashed head-to-heels line that turns into a green straight line with a ✓;
     - dashed shoulder-width lines, then green markers at the hands with arrows pointing out.
     Read the joint points off a 5 % grid laid over the still, push in on the joint, show one guide group at a time,
     and let the guide replace the ribbon. Example: the `form` and `line` beats in `src/pushupStory.ts`.
   - Every ribbon, label and card stays up long enough to read: at least 1.3 s, plus ~2.5 frames per character
     (`readFrames` in `src/readTime.ts`). A story's build step runs `holdForReading`, which holds each cut until the
     shot's text has been readable (a cut drifts at most 2 s from its word, every shot keeps ≥ 1.5 s, later cuts
     are pushed along). `story_check.py` (step 7) verifies it. Cue words are still looked up from the beat's spoken start, so
     an overlay whose word falls before the held cut shows just after it. In a new story's `build()`, copy that pass
     from `muscleGroupsStory.ts`. A ribbon on the last word of a shot is the usual offender.
   - One colour per muscle/chapter on every element (palette above).
   - Safe area: ribbons, labels, cards, callout tags and the app card measure themselves and are pushed at least 3 %
     inside every edge (`fitBox` in `Look.tsx`), so a label can never be cut off. A long ribbon placed near an edge
     slides inward, so check stills that it doesn't then cover the character; give it empty space (`x`, `y`).
   - `MeadowDemo` shows every overlay and prop; `ShouldersHook` is a finished 30 s example.
   - **[short]** Write `src/<video>ShortStory.ts` and register it with `comp("<Video>Short", story, true)`
     (PORTRAIT §11). Reuse the long video's stills, re-framed (PORTRAIT §10):
     - Story fields: `openLoop: "all"`, `hudFrom` ≈ the end of the hook, `hudUntil` = the app ending.
     - Captions over the whole reel:
       `captionsFromWords(words, { ranges: [{ from: 0, to: hookEnd, ghost: true }, [hookEnd, end]], maxWords: 5, hardMax: 6, minWords: 2, keywords })`
       with one coloured payload word per chunk. Captions hide automatically while a title, big number or card
       is up.
     - Figures: `frame: "waist"` by default (head at 18 % H, cut at mid-thigh). `"cu"` / `"ecu"` for the muscle.
       Full body only under a title (`h: 0.95, y: 0.71`). Horizontal bodies cropped off one edge (e.g.
       `h: 0.62, x: 0.62, y: 0.47`), never shrunk.
     - Text bands:
       - nothing above 12 % H;
       - tracker 13.5-20 %;
       - titles and big numbers at 20-40 % (`title` `y: 0.28`);
       - the muscle at 30-62 %;
       - captions 59-70 %;
       - nothing below 70 %.
       No luggage tags anchored below 55 % H (they sit under the caption).
     - Pacing: median shot 40-60 f, a cut every 1.5-2.5 s, something new every ≤ 8 f, no hold over 21 f. Use snap
       pull-outs (×1.6-2.5 in 4-16 f), detail pushes (×2.1-2.5 in 13 f) and zoom-throughs as well as whips.
     - End with `addGymDayOutro(beat)` and no end card.
     - **Start from `src/benchShortStory.ts`**, not a blank file: copy it, rename the story and composition, swap the
       stills and the script anchors, keep its helpers (arrow pairs, angle readouts, `seq` clips, sub-mask
       highlights) and its `build()` passes. Apply PORTRAIT §13.3-13.4: arrows for direction cues, ✓ / ✕ badges,
       two quick ideas merged on one image, labels on the empty side, readouts and badges up ≥ 1 s, motion as a
       Veo clip through `seq` (never a pose flipbook), rep clips checked for full range by tracking the bar.
     - Check layout changes against `PortraitDemo`.
7. **Check the story, then stills.**
   - `node scripts/dump_events.mjs <storyName> out/events.json && python3 -E templates/scripts/story_check.py out/events.json`
     must print `ok` before any render. It fails on every ribbon, label or card that isn't on screen for its
     reading time (cut or own exit too soon, or cued after the cut), with the timestamp and the fix.
   - **[short]** Run the PORTRAIT §13.6 checklist: stills at the first and last frame of every readout, badge and
     arrow; clip extremes; equipment continuity; plate coverage; the ending's phone and body whole.
   - **Nothing cut off, in any frame:** `node scripts/figure_rects.mjs <story> out/rects.json && python3 -E
     templates/scripts/edge_check.py out/rects.json --fit --min-top 0.2` must print ok (PORTRAIT §13.5). It replays the
     real camera per frame and suggests the placement fix.
   - `npx remotion still src/Root.tsx <Comp> out/f.png --frame N --scale 0.5` on a frame from each beat, and for
     every clip a frame at the extreme of its movement (top of a press, bottom of a squat); tile them with ffmpeg
     and look for crops (heads, equipment, ribbons off the edge), overlaps and legibility.
8. **Render.**
   - `npx remotion render src/Root.tsx <Comp> out/silent.mp4 --concurrency 6 --timeout 120000` (or the vertical
     composition; captions move up to 70 % H to clear the platform UI). A 2-minute video takes about 10 minutes;
     8 workers can time out loading large stills. Keep the events file it was rendered from
     (`cp events.json out/silent.events.json`).
   - `python3 -E templates/scripts/motion_check.py out/x.mp4`: static frames ≤ 12 %, no freeze over 45 f.
     **[short]** `--warn 12 --fail 25`: no freeze over 21 f.
   - **Fixes after a full render: patch, don't re-render.** When an edit leaves every shot boundary where it was
     (a new still, an overlay moved, a clip swapped, a shot split inside its own time span), re-render only those
     shots and splice them in, which takes about a minute instead of 10:
     `node scripts/dump_events.mjs <storyName> events.json` then
     `python3 -E templates/scripts/patch_render.py <Comp> --base out/silent.mp4 --events events.json --base-events out/silent.events.json --shots s_press,s_lat`
     (`--frames a-b` for a raw range). Then redo step 9 on the patched video. The script refuses when the total
     length or any shot start changed (new narration, longer or reordered shots): render the whole video then.
   - **Review rounds** (PORTRAIT §13.7): the user gives timestamps; map each to its shot (frame = s × 30; the last `kind: "shot"`
     event at or before it in the events file), fix, patch only those shots, remix, and deliver a new `~/Downloads/<video>_vN.mp4`. Fold any
     general lesson into PORTRAIT §13 in the same round.
9. **Sound.** `node scripts/dump_events.mjs <storyName> events.json`, then
   `python3 -E templates/scripts/explainer_mix.py --voice voice.wav --events events.json --video out/silent.mp4 --out-mp4 out/final.mp4 --duck-db -2.5 --shelf-db 9`.
   Target −14 LUFS, true peak ≤ −1 dBTP. Whoosh on whips, soft impact on title/stamp slams (0-3 f after), tick on
   ribbons, silence drop after the hook.
10. **Cover photo** (every reel gets one, long or short; full guide in `references/explainer/COVERS.md`).
   - 1080×1920, rendered as a still from a one-shot vertical story (`src/<video>CoverStory.ts`, model:
     `src/pushupCoverStory.ts`), then saved as JPG.
   - Headline: `headline` overlay, top at 14 % H, 2 lines, 2-6 words. A cream topic line (cap 6.7-7.5 % H) and a
     payload line in a palette colour with glow (9-11 % H). Warm ink scrim 0.6-0.75 over the painted background.
     For a reel the tested choice is the hook question split topic / payoff ("BENCH PRESS / STUCK?"), with no bottom
     line (PORTRAIT §13.5). Keep the topic word; don't let the colour line shrink below the cream one.
   - Imagery for a reel: the hook still on its plate (`withPlates`), strained face just under the headline.
   - Wording: rewrite the title. Drop "How to"; lead with a number, a result word or a contrast; the payload
     (number/result/twist) goes in colour. Same claims as the fact-checked script, no bigger.
   - Imagery: our character large, head just under the headline, running off the bottom or a side; watercolour
     washes only on the muscles the reel is about; 0-3 devices (luggage-tag labels, wooden number badges, bars).
   - Keep the headline, face and key muscle inside the 3:4 grid crop (13-87 % H). Check it at 270×480 and cropped
     to 3:4 before delivering.
   - Set `motes: false` in the cover story (a drifting seed can land on the face or body), render the PNG at full
     size (`npx remotion still src/Root.tsx <CoverComp> cover.png --frame 30`, never `--scale`: scaled stills put the
     seeds and fine detail elsewhere), then save and verify with
     `python3 -E templates/scripts/export_cover.py cover.png ~/Downloads/<reel>_cover.jpg`: JPEG quality 95, 4:4:4
     chroma, sRGB profile, 1080×1920, checked after saving (exit 1 on any failure). Look at the `_grid.jpg` and
     `_thumb.jpg` previews it writes. Never re-save a JPG as a JPG.
11. **Post.**
   - Upload copy (standard-range colour with BT.709 tags, so Instagram's re-encode keeps the colours):
     `ffmpeg -i final.mp4 -vf "scale=in_range=full:out_range=limited:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p" -c:v libx264 -profile:v high -level 4.2 -preset slow -crf 16 -maxrate 20M -bufsize 40M -r 30 -g 60 -x264-params "colorprim=bt709:transfer=bt709:colormatrix=bt709:range=tv" -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 256k -ar 48000 -movflags +faststart <video>_upload.mp4`
     (1080×1920, 30 fps; bigger doesn't help, Instagram downsizes). The render is full-range BT.601; the filter
     converts it to limited-range BT.709 and `-x264-params` writes all four colour tags into the stream (without it
     ffprobe shows the primaries and transfer as "unknown"). Check: `ffprobe -v error -select_streams v
     -show_entries stream=color_range,color_space,color_transfer,color_primaries -of csv=p=0 <video>_upload.mp4`
     must print `tv,bt709,bt709,bt709`.
   - Post caption (written from the fact-checked script, same hedges): line 1 = the cover's hook (the only line shown
     before "more") → "Before you …:" → one numbered line per item with its cue and number → the payoff in one line →
     a comment question ("Which one are you guilty of? 👇") → a save/share line → one Gym Day line ("free on iOS and
     Android") → 5-10 hashtags, broad + specific + #gymday. No channel or studio names.
   - Tell the user: turn on "Upload at highest quality", move files by AirDrop / Drive (not messaging apps), upload
     the cover as an image (Meta Business Suite on desktop allows a custom cover), don't edit inside Instagram.

## Measured motion (timings in `templates/explainer/src/spec.ts`)
| Element | Timing |
|---|---|
| Caption word | 2 f pop: 112 % width / 50 % opacity / 2 px blur → 100 %. Barlow Condensed 800, cream with brown outline, cap height 6.8 % H, baseline 92.3 % H, centred line ≤ 75 % W, 3-7 words, 1-2 coloured words |
| Whip (default transition) | 10 f, offsets as a fraction of W: −.01 −.04 −.12 −.28, cut, +.38 +.23 +.13 +.06 +.02 0; blur peaks at 9 % W |
| Title slam | 1.35 → 1.2 → 1.08 → 1.02 → 1.0; the background dims; HUD swaps 2 f before |
| Label | leader draws in 3 f, then text scaleX .60 → .88 → .97 → 1.0, no overshoot; hold 40-120 f; 3 f fade |
| Ribbon (pill) | 1.22 → 1.02 → 1.0 (2 f) |
| ✕ / ✓ / badge | ✕ 1.9 → 1.0 with 20° → 0° in 4 f; ✓ 0.5 → 1.2 → 1.0; badge 1.8 → 1.0 at −5° |
| Muscle fill | watercolour wipe to 75 % in 1 f, creeping to 85 % by frame 15, then a slow breathing glow |
| Sunlight sweep | head sweeps 0.21 → 0.94 W over 14 f (ease-out), holds ~60 f |

## Open decisions (pick per video)
- Background per chapter (meadow, barn, valley) or one scene throughout.
- Captions only in the hook and promo, or also on punchlines.
- Whip 6-8 f or 10 f; audible whooshes or near-silent.

## Studying new references
`python3 -E templates/scripts/ingest_refs.py <reels_dir> <out_dir> views.csv --per 120 --tw 150` decodes every frame
and writes per-frame luma/saturation/motion/audio stats, cuts and audio hits, plus 4 s contact sheets with frame
numbers. Then run one agent per video with `references/explainer/BRIEF.md`: shot list, camera, animation curves and
audio sync, with measured per-frame numbers. Take structure and timing from references, never their look or content.
