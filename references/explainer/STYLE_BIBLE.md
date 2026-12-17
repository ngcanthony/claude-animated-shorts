# Style Bible: painted fitness explainer

What our videos look and sound like, and why. We make gym-tip and anatomy explainers in a warm, hand-painted
storybook style, with our own character and our own app (Gym Day).

The **grammar** (script structure, pacing, camera, transitions, animation timing, audio levels) was measured
frame by frame from the 10 most-viewed explainers of one fitness channel (`breakdowns/01.md` … `10.md`, 10.1M → 313K
views, about 107,000 frames). The **look** is our own painted theme. Where the two differ, this file gives our
version and keeps the measured number it was built on.

- Source of truth for values: `templates/explainer/src/spec.ts` (timing), `src/Theme.tsx` (palette, fonts),
  `src/meadow/` (the painted components). If this file and the code disagree, the code wins: update this file.
- `spec.json` holds the raw reference measurements, including the reference's own colours and fonts. Those are
  research, not our look.
- `SKILL.md` (repo root) is the step-by-step pipeline. `APP_PROMO.md` is the Gym Day promo.

> **Rules for the reference material.**
> - Copy the *grammar* (timing, layout, colour logic, motion curves), never the content. Never copy the channel's
>   character, wording, shots or app. Hooks, scripts and jokes are always written fresh.
> - The reference videos and frames are private study material: never upload, publish or send them (including to
>   cloud speech-to-text). Never name the channel in a voice-over, caption or description.
> - Describe our look as "hand-painted", "storybook" or "meadow". Never put a film studio's name in on-screen text,
>   titles or descriptions, and never draw a studio's characters.

**The reference look, for context only:** a greyscale manga-ink figure on a black void with a navy glow, neon
overlays, chrome 3D numerals, Anton captions. Everything below replaces that with the painted equivalent.

---

## 1. Format and runtime

| item | ours | reference measurement |
|---|---|---|
| Landscape | 1920×1080, 30 fps | 1276×718, 30 fps (all 10) |
| Portrait | 1080×1920, its own grammar (§1.1, `PORTRAIT.md`) | 7 portrait reels measured separately |
| Duration | long-form 5-7.5 min for list topics; 2-2.5 min for a 4-item video; ~30 s for a hook/teaser | median 5:47; top 4 by views are all ≥ 6:51 (411 s) |
| Opening | cold open: picture and first caption on screen at frame 0, no title card, no fade-in | all 10 |
| Ending | 146 f (4.9 s) end-card hold with the Gym Day app card, no fade to black | 145-149 f in all 10 |
| Grain / letterbox | painted paper texture, warm vignette, drifting seeds and pollen; no letterbox | none |

### 1.1 Portrait reels (1080×1920)
Short-form portrait reels have their own measured grammar (7 portrait reels of the same account): see
`PORTRAIT.md`. It replaces this bible's script, pacing, caption, layout, chapter-title and promo rules for a
portrait reel; the look, character, palette, type, form guides and facts stay as here. Don't make a portrait reel by
reflowing a long video: re-script it short and re-frame every shot (PORTRAIT §10).

---

## 2. Script

### 2.1 Hook formula (0-19 s)
Measured across all 10 (verbatim hooks with frame timings: `breakdowns/`, study only). Write ours fresh every time.

| beat | time | what it does |
|---|---|---|
| 1. Claim / belief hit | 0-3 s | a "you" statement, a myth or a hidden fact, already captioned at frame 0 |
| 2. Problem | 3-6 s | what the viewer is doing wrong or missing; the rival word coloured "bad" |
| 3. Mechanism in one line | 4-9 s | "made of N parts", "N muscles decide…"; the muscles wash in on the words |
| 4. Promise with a number | 9-14 s | "here are N…, one for each…" |
| 5. Open loop | 12-19 s | a teaser about one specific, TRUE fact, paid off at ~60-65 % of runtime |
| 6. Silence | 6-20 f of true silence after the hook | the first chapter rises out of it |

- Pace ~3.1 words/s (reference median; ours reads ~3.2). Hook captions run 18.6 s median.
- The open loop must be honest. If the fact-check softens the claim, rewrite the loop; don't keep a hook the
  body can't back up (§2.6).
- Title the video as a curiosity statement ("Every Muscle Group Explained", "The Hidden Muscle That…"), not
  "How to…". The top 2 reels did this; the bottom ones were "How to…".

### 2.2 Body structure

| block | ours | reference |
|---|---|---|
| Chapters | 4-11 list items (more items tracked with views) | 3 in six videos; 5-11 in the top 4 |
| Chapter length | 30-60 s | 22-41 s (11 chapters) to 62-90 s (5 chapters) |
| Gym Day mid-roll | at ~50 % of runtime, ~13 s, after the rule/recap chapter | 41-54 %, 9.5-17.8 s |
| Recap | 10-25 s at 88-95 % | same |
| CTA | 10-15 s: comment question built from the colour code | app, subscribe, comment bait |
| End card | 146 f, Gym Day app card "Free on iOS & Android" | 146 f, app card |

### 2.3 Chapter template
1. **HUD swap:** the previous wooden tab gets a leaf tick; the new one wipes open (3 f), 2 f before the title.
2. **Title:** carved-wood serif "Group N / NAME" on a ribbon with vines; the plate behind softens (§6).
3. **Into the muscle:** zoom or punch to the muscle close-up.
4. **Anatomy "why":** sunlight sweep → watercolour wash on the muscle → name ribbon or callout tag.
5. **Exercise:** numbered wooden-framed card ("1 / Bench press"), then the exercise **moving** (Veo clip).
6. **Setup cues:** 2-4 short ribbons (2-3 words each) on the moving exercise.
7. **Mistake → fix:** the same camera, the wrong form with a red brush ✕, swapping on the cue word to the right
   form with a green sprout ✓ (`swapTo`).
8. **Dose:** "3 × 8-12" dose card, plus a "Twice a week" ribbon where useful.
9. Optional at-home variant (push-ups for the bench, a backpack for weight).

### 2.4 Mid-roll and ending
- **Mid-roll:** the Gym Day promo (`APP_PROMO.md`, `addGymDayPromo(beat, { endCard: false })`): problem
  (forgetting last week's numbers) → his phone with the real app screen → icon card with "FREE" → the number to
  beat → +1 rep → lifts climbing. Same painted look; captions on for the promo.
- **Ending:** recap lighting the colour code in chapter order → comment question ("Which one have you been
  skipping?") → end card: character + Gym Day app card, icon shine twice, no fade.
- Never in the hook, never as a long feature list; always says "free".

### 2.5 Writing for the voice
- One paragraph per chapter, each under one minute of speech (the voice tool narrates and checks each separately).
- CAPS for stressed words, `[short pause]` for a beat. Only the marked script goes to the voice model: it reads
  any instruction text aloud.
- Short words on screen: every ribbon line is 2-4 words and must be readable in its shot (§3.1).

### 2.6 Facts
Every claim must survive an independent fact-check before narration, by a separate subagent (SKILL step 2b), against anatomy references and exercise-science reviews,
not gym folklore. Lessons from our reviews:
- No causal injury claims the evidence doesn't support ("weak X causes Y injuries"). Say what's defensible
  ("X helps keep the knee stable").
- No precise numbers that are really memes ("triceps are two-thirds of the arm"). Say "the biggest muscle in your
  upper arm, way bigger than your biceps".
- "Biggest muscle": the gluteus maximus is the largest *single* muscle; the quads as a group are bigger.
- Comparisons ("works the serratus more than the bench") need a study that measured both. The push-up script
  claimed this from an activity study of push-ups alone; the one head-to-head study favoured the bench.
- Prefer "grows best with" over "needs"; "about twice a week" over "at least"; "focuses on" over "isolates".

---

## 3. Pacing (measured; applies unchanged)

| metric | value |
|---|---|
| Shot median | 97 f (3.2 s); p25 ≈ 55 f, p75 ≈ 165 f; lesson holds up to 450-560 f |
| Cuts per 10 s | 3.2 in the first 30 s, 2.3 in chapters, ≈ 1 in the promo, 0.7-1.5 in plan/outro |
| Visual-event interval | median 12 f |
| Hook caption word interval | 6-8 f |

- **Something new** at least every 15 f, never more than 45 f (1.5 s) with nothing changing: a caption word,
  ribbon, wash, arrow, stamp, counter tick, camera move or cut. A shot can run 10-20 s if the overlay track keeps
  this rhythm. `motion_check.py` flags static frames > 12 % and freezes > 45 f (the end card is the only allowed
  freeze).
- **Idea rhythm:** keyword ribbon in → supporting graphic 5-15 f later → hold 40-100 f → fade 2-3 f → next idea.
  A whip every 4-6 s.
- **Cuts sit in the breath** between words. The next phrase starts 2-8 f after the new shot lands. Cuts are not
  beat-synced.

### 3.1 Reading time (our rule)
- Every ribbon, label and card stays on screen for at least `max(40, 20 + 2.5 × characters)` frames: ~1.3 s for
  a short ribbon, ~2 s for "Up to shoulder height" (`readFrames`, `src/readTime.ts`).
- The story build holds each cut until its shot's text has been readable (`holdForReading`): a cut drifts at most
  2 s from its word, every shot keeps ≥ 1.5 s, later cuts are pushed along. The narration never moves.
- `story_check.py` must pass before every render. The usual offender is a ribbon cued on the last word of a shot.

---

## 4. Camera (measured; applies unchanged)
All camera work is a virtual 2D scale/translate on stills or clips. No handheld shake.

| move | frames | magnitude | easing | use |
|---|---|---|---|---|
| Emphasis push-in | 34-60 (45) | ×1.16-1.48 (×1.25) | easeInOutSine, then 0.05 %/f creep | every explanation hold |
| Idle drift | whole shot | +0.1-0.5 %/f | linear | almost every still |
| Snap push | 7-9 | ×1.40-1.50 | easeOutCubic | when the voice names the problem (`punch`) |
| Detail push | 14-20 | ×1.9-2.4 | easeOut | onto hands, grip, a muscle |
| Punch-in cut | 1 | ×1.06-1.5 | none | before a label, on hook beats |
| Zoom-through | 4-12 (8) | ×2-4 + blur | exponential ease-in, cut at peak | title → muscle, into cards |
| Pull-out reveal | 6-30 | ×0.5-0.75 | easeOut, starts blurred | close-up → full figure |
| Pan / tilt | 8-40 | 0.3-0.6 W / 0.3-1.0 H | easeInOut | between figures, down the body |

- Emphasis push curve (normalised): `0, .024, .095, .206, .345, .500, .655, .794, .905, .976, 1.0`; scale
  = 1 + 0.25 × progress over 45 f, then +0.0005/f.
- Snap push per frame: 1.00, 1.06, 1.17, 1.26, 1.33, 1.38, 1.43, 1.44, 1.45, 1.46.
- **When the body part that changes must stay in view** (a form swap, the top of a press), turn the camera and
  auto snap-zoom off for that shot (`camera: { type: "static" }, autoSnap: false`).

---

## 5. Transitions

| transition | share | frames | ours |
|---|---|---|---|
| Horizontal whip-pan | ~60-75 % | 10 | default; offsets below, soft whoosh |
| Zoom-through | 5-15 % | 8 | chapter title → muscle, into cards |
| Hard cut | rare | 0 | reframes, punch-ins, end card |
| Flash | few | 1-3 | a warm light bloom on "all muscles" moments, never a grey or glitch flash |

**Whip (content exits left, enters from the right), fraction of W per frame:**

| frame | 0 | 1 | 2 | 3 | ‖cut‖ 4 | 5 | 6 | 7 | 8 | 9 |
|---|---|---|---|---|---|---|---|---|---|---|
| x offset | −0.01 | −0.04 | −0.12 | −0.28 | +0.38 | +0.23 | +0.13 | +0.06 | +0.02 | 0 |
| blur | 0.01 | 0.03 | 0.06 | 0.09 | 0.09 | 0.06 | 0.035 | 0.015 | 0.005 | 0 |

No RGB-split or glitch transitions: they break the storybook feel.

---

## 6. Animation catalogue
Timings are the reference measurements (`spec.ts` `T`); the look is ours.

| element | our look | timing |
|---|---|---|
| **Caption word** | Barlow Condensed 800, cream with a thick brown outline and soft shadow; 1-2 coloured payload words | 2 f pop: 112 % / 50 % opacity / 2 px blur → 100 %, on the syllable; chunk clears in 2 f |
| **Muscle wash** | watercolour wash in the muscle's colour over the painted art (the linework shows through), soft edges, breathes gently | 0 → 70 % in 1-2 f (bottom-up wipe), creeps to 85 % by 15 f; staged 9-12 f apart for multi-part muscles |
| **Sunlight sweep** | a soft band of warm light crossing the figure, revealing the wash | 6-30 f, ease-out |
| **Ribbon (pill)** | parchment ribbon with folded tails in the tone colour; icon: sprout (good), red brush ✕ (bad), pocket watch (time), sparkle (info); icon sized and centred to the capital letters | scale 1.22 → 1.02 → 1.0, no bounce; hold 40-120 f (auto-exit 90 f); fade 3 f |
| **Label** | cream text with a brush-stroke underline in the muscle colour, optional hand-drawn leader with a sparkle at the end | leader 3 f, then scaleX 0.60 / 0.88 / 0.97 / 1.0 |
| **Callout tag** | parchment luggage tag on a hand-drawn leader from a ring on the muscle | ring pops 1.25 → 1, leader 3 f, tag grows 4 f |
| **Stamp** | round wooden badge with a ✓ sprout, ✕ brush or "?" | 1.8 → 1.55 → 1.12 → 1.0 (✕ also rotates 20° → 0°) |
| **Chapter title** | carved-wood serif (Fraunces 900, wood-grain fill, dark outline) on a ribbon with vines, small kicker ("Group 2"); plate softens (brightness 0.86, sepia, slight blur) | 1.35 → 1.0 in 5 f ("big": 2.3 → 1.0 with a smear), hold ~45 f, exit by smear or zoom-through |
| **Numbered card** | wooden-framed parchment card, carved numeral + exercise name | flips in (Y-rotation) over 6 f |
| **Mystery card** | parchment card with an acorn cap and "?" | drop 4-7 f, stagger 2-4 f, flip reveal 3-4 f |
| **Dose card** | carved "3 × 8-12" with SETS / REPS | first number 0.3 → 1.1 → 1.0, second slams 1.6 → 1.0 |
| **Progress props** | wooden stairs (reps climbing), rep bar, gauge, little graph, leaf-tick recap rows | rise 4-8 f per step |
| **Arrow** | tapered brush stroke in the muscle colour with a travelling sparkle | draw 5-25 f, ease-out |
| **Progress HUD** | wooden tabs top-left: done = number + leaf tick, active = tab with the chapter name and colour, mystery = acorn | tab wipes open 3 f, 2 f before the title; hidden during titles and the promo |
| **Bursts** | leaves, sparkles and seeds; soft painted shadows instead of glow | 10-30 f |
| **Form swap** | one still crossfades to its pair on the cue word (same camera: tucked → flared elbows) | 3 f crossfade |
| **Exercise clip** | the character really moving, 1-2 reps per 6 s loop | 25-60 f per rep |
| **App card** | Gym Day icon with a sunburst, name typed on, "FREE" or "Free on iOS & Android" tag | icon springs in; name ~1.6 f/char; tag fully in by frame 16 (reads even in a 1 s shot) |
| **"Wrong" state** | figure desaturated and dimmed | 1 f in, ~17 f back |

Everything on screen is kept fully inside the frame (3 % safe area): ribbons, labels, cards, tags and the app card
measure themselves and are pushed inward, shrinking only if wider than the frame.

### 6.9 Form guides: draw angles and alignment on the character
**Rule: whenever the voice-over names an angle, an alignment, a width, a line or a depth, draw it on the body.**
The references never leave a form cue as words alone: "45°" is a protractor at the shoulder, "one straight line"
is a line from head to heels, "shoulder width" is a pair of dashed guides. The guides are drawn on the still in
image coordinates (`guides` on an image figure, `src/meadow/MGuides.tsx`), so they stay on the body through
framing, camera pushes and pose swaps.

What the references do (measured):
- **Protractor:**
  - Pinned at the joint, with a reference ray along the torso or the floor, and the limb line swinging out from it.
  - A filled wedge with tick marks on the arc, and a big readout beside it ("45°", "30°", "90°").
  - It draws white, then turns green when it reaches the right angle. The wrong version (flared, too close) is
    orange or red.
  - The camera pushes in on the joint first.
- **Form line:**
  - A dashed white reference from head to heels.
  - Then a red wavy "sag" line with an ✕ (wrong).
  - Then a glowing green straight line along the back, drawn in about 12 f with a 1-frame flash, and a ✓.
- **Plumb or lean line:** a vertical line from the hip that tilts to show "lean back a little", with a small
  angle tick.
- **Width guides:** dashed vertical lines at the shoulders, then markers at the hands with arrows pointing
  outwards ("just outside").
- **Direction rays:** dotted rays from a joint showing a press angle (decline, flat, incline), with the right one
  lit.
- **Floating angle diagram:** an abstract two-segment joint beside the figure, synced to the rep, with a dashed
  horizontal reference.

Ours:

| guide | our look | timing |
|---|---|---|
| Reference line | cream dashed line with a thin ink outline, no glow | draws on in ~10 f (ease-out) |
| Verdict line | an ink outline around a Meadow Green (right) or Warm Hearth (wrong) core, with a soft glow in the same colour; optional arrowheads; a wavy "sag" variant | draws in ~10 f; on `toneAt` it turns from cream to its colour with a 1-frame light flash and three sparkles |
| Protractor | dashed cream reference ray; the limb line sweeps out from it over a translucent wedge with ink 10° ticks; a cream joint dot | reference 5 f, then a sweep of ~14 f (ease-in-out) with the readout counting up; turns green or red on the number word with a ring pulse and a 6 f bump on the readout |
| Readout | Barlow Condensed 800 numerals with an ink outline (`outlined`), ~6 % H cap height, cream while sweeping, then the verdict colour | as above |
| ✓ / ✕ | brush check or cross near the end of the line | pops 0 → 1.25 → 1 over 6 f when the line finishes |

How to use them:
- **Pick the still that shows the angle:** a bird's-eye view for elbow flare and hand width, the side view for body
  line, depth and lean, the front view for knee track.
- **Find the joints:** `python3 -E templates/scripts/grid_overlay.py <still.png> grid.jpg` lays a 5 % grid on the still; read the points off it (image coordinates, 0..1).
- **Push in** on the joint for a protractor (`moves` with `focus` and `zoom` ~1.7); guides follow the figure.
- **One guide group at a time:** end the previous set (`out`) before the next starts, so lines never pile up.
- **Land the verdict on the spoken word:** `toneAt: at("fortyfive")`, `at("straight")`.
- **The guide replaces the ribbon:** a ribbon that repeats the guide's words adds reading time that can push the
  next cut late.
- **Honest geometry:** the readout states the cue ("45°"); keep the drawn wedge close to it (within ~10°). Don't
  draw a depth or angle the still doesn't show. Generate a better still instead.
- **Keep it moving:** a guide shot needs a slow push (`camera: push` to ~1.1) or it reads as a freeze.

---

## 7. Typography

| role | font | size / position | colour |
|---|---|---|---|
| Captions | Barlow Condensed 800 | cap 6.8 % H, baseline 92.3 % H, centred line ≤ 75 % W, 3-7 words | cream #FFF8E8, thick brown outline #4A3423, soft shadow |
| Payload words | same | same | the meaning colour (good, bad, the muscle's colour, Sunshine for numbers) |
| Ribbons, labels, HUD | Barlow Condensed 800, uppercase | ribbon text cap ≈ 4.5 % H | brown ink on parchment; dark hearth for "bad" |
| Titles and big numbers | Fraunces 900 | title cap 13-20 % H | carved-wood fill, darker outline, leaf sprigs |
| App card | Fraunces 900 (name), Barlow Condensed 800 (tag) | name ≈ 42 % of the icon size | cream name, brown tag on parchment |

Rules: uppercase everywhere except the app name. Words pop in place; lines never re-centre or scroll. Captions run
in the hook and the promo (plus 1-4 dramatic beats); elsewhere the screen carries ribbons and labels.

---

## 8. Colour

### 8.1 Backgrounds
Painted scenes (gouache/watercolour, warm afternoon light, no people), full-frame with an ~8 px depth-of-field blur
and a warm vignette. Stock set: `meadow.jpg` (hilltop with a lone tree), `barn.jpg` (sunlit wooden barn gym),
`sky.jpg` (green valley at golden hour). With no background: cream parchment with grain. Drifting seeds and
pollen on every shot; the chapter colour tints a soft sunlight wash.

### 8.2 Palette
| name | hex | role |
|---|---|---|
| Sunlit Moss | #4A7C59 | traps, foliage accents |
| Acorn Wood | #A0522D | wood details |
| Meadow Green | #88B04B | **good / do / progress** |
| Sunshine | #F6D55C | front delt, triceps, numbers, info sparkle |
| Warm Hearth | #E26D5C | **bad / don't**; chest, calves (as muscle washes only in their own chapters) |
| Sky Breeze | #85C1E9 | side delt, lats, time |
| Wisteria | #A88BD0 | rear delt, the open loop / mystery |
| Ember | #EE9A4D | biceps, effort |
| Paper / parchment | #F4ECD8 / #FBF4E2 | surfaces |
| Ink | #4A3423 | linework, text outline |
| Wood | #B8773F (hi #E2AE70, dark #7B4824) | HUD, frames, stamps |

### 8.3 Colour code
- One colour per muscle or chapter for the whole video, on every element: wash, ribbon tail, title, HUD tab,
  caption word, recap row.
- Muscle washes (`MEADOW_MUSCLE`): front delt Sunshine, side delt Sky, rear delt Wisteria, traps Moss, chest
  Hearth, biceps Ember, triceps Sunshine, forearms #E79A8A, lats Sky, abs #9FD0C8, obliques and quads #9AA6D8,
  calves Hearth. A story may set its own chapter colours (the muscle-groups video: chest Ember, back Sky,
  shoulders Sunshine, legs Wisteria).
- **Meadow Green means good and Hearth means bad everywhere.** Don't use them for a muscle in a video where the
  same screen also shows good/bad verdicts.

### 8.4 Light, not glow
The reference puts a neon glow on everything. Ours uses soft painted shadows, warm light blooms and sparkles. No
neon outlines, no chrome, no pure-black backgrounds.

---

## 9. Character and assets

### 9.1 Our character
A young man with messy short dark-brown hair, tan skin, a lean muscular build, black athletic shorts, white socks
and white trainers. Clean warm-brown line work, soft cel shading, gentle painted shadows. Reference sheet:
`references/ghibli/character_sheet.jpg`.

### 9.2 How the figure is made
| method | how | when |
|---|---|---|
| **Painted stills + virtual camera** | Nano Banana (`imagegen.py`) on flat green, keyed; muscle masks painted by the model (`--mask`) | anatomy holds, explanations, CTA (~70-80 % of screen time) |
| **Exercise clips** | Veo 3.1 Fast image-to-video from a still (`veo.py`), first = last frame for a seamless loop, keyed (`key_video.py`) | every exercise the narration teaches |
| **Form pairs** | two stills from the same camera, crossfaded on the cue word (`swapTo`) | good vs bad form, before/after |
| **Phone screens** | the pose with a blank magenta screen, then the real app screenshot composited (`phone_screen.py`) | the Gym Day promo; never let the image model draw app screens |

- **Show the exercise, not a mime.** Every form tip shows the exercise being done, from the angle where the cue
  is visible (elbow angle on a bench press → bird's-eye; knee track → front). A cue about the movement goes over
  the moving clip.
- **Frame clips for the whole movement.** Veo keeps the camera fixed, so the start still must leave room for the
  full range of motion (presses: top of the head at ~45 % of the height). `key_video.py` fails a clip whose
  subject touches the top or sides; equipment meant to run off-frame (a pull-up bar) is allowed with
  `--allow-edges`.
- Both top reference videos animated the exercises for real; mid-ranked ones used pose swaps only.

### 9.3 Poses to build
Front relaxed (hero), hands on hips, waist-up, chest close-up, back relaxed, holding a phone, thinking, pointing,
comically unbalanced (big chest, skinny legs); plus each taught exercise as a clip and, for form cues, a good/bad
still pair.

### 9.4 Props
Dark-iron dumbbells and barbell, wood-and-leather benches, pull-up bar, cable stack, phone with the real Gym Day
app, wooden stairs and gauges, parchment cards. Equipment is warm wood, dark iron and brown leather, never green
(it would key out).

---

## 10. Audio

| item | ours | reference measurement |
|---|---|---|
| Voice | Gemini-TTS, voice Achird ("voice C", coach delivery, picked by A/B test) | dry, loud, continuous |
| Loudness | −14 LUFS integrated, true peak ≤ −1 dBTP | voice median −20 dBFS per frame |
| Ambient bed | ~25 LU under the voice, low-passed at 2.5 kHz, ducked 2.5 dB under speech (`--duck-db -2.5`); muted 12 f after the hook and 8 f before each chapter title | none or ≥ 15-20 dB under the voice |
| Voice chain | high-shelf brightening (`--shelf-db 9`), de-esser, light compression | — |
| Whoosh | on every whip, under the voice | quiet, peaking at the blur peak |
| Impacts | soft impact on title and stamp slams, 0-3 f after | same |
| Ticks | on ribbons, 0-1 f | same |
| Silence | 12 f of muted bed after the hook (the voice pauses 6-20 f) | 6-20 f of true silence |

Pauses longer than 0.5 s in the narration are tightened; cuts land in the breaths.

---

## 11. What correlates with views (n = 10, one channel: indicative only)

| metric | Spearman ρ | read |
|---|---|---|
| Number of chapters / list items | +0.86 | top 4 have 5-11 items; bottom 6 have 3-4 |
| Duration | +0.59 | top 4 are 411-438 s (same driver as item count) |
| Mid-roll position | +0.36 | weak |
| Event interval, cut rate, hook length, shot median, brightness | −0.10 … +0.26 | no signal: every video already meets the pacing |

Qualitative, top 2 vs bottom 3: curiosity titles, not "How to…"; an open loop about a concrete fact, paid off at
63-65 % of runtime with a celebration; exercises animated for real; a collection payoff (the colour code fills up
chapter by chapter). Views also depend on topic demand, timing and luck, which none of this measures: read it as
"give the viewer more items", not "make it longer".

---

## 12. Top rules for our videos

1. **Curiosity hook in ≤ 19 s** (§2.1), our own words, with an honest open loop paid off at ~60-65 %.
2. **More items:** 5+ chapters when the topic allows, each on the same template (§2.3).
3. **Facts checked** by an independent review before narration; no unsupported injury claims or meme numbers.
4. **One colour per muscle/chapter on every element**; Meadow Green = good, Hearth = bad.
5. **Painted world:** our character in painted scenes, watercolour washes, parchment ribbons, wooden HUD, carved
   titles, soft light instead of glow.
6. **Something new every ≤ 15 f, never > 45 f static.**
7. **Every text element readable:** reading time per §3.1, fully inside the frame, checked by `story_check.py`.
8. **Show the exercise moving**, framed with room for the whole movement; form tips as same-camera pairs.
9. **Whip-pan by default**, in the breath; the next phrase 2-8 f after landing.
10. **Camera never still:** ×1.25 emphasis push over 45 f, drift otherwise, snap push on the problem line; static
    only when a changing body part must stay in frame.
11. **Gym Day mid-roll at ~50 %** (~13 s), end card with the app card, always "free".
12. **Audio:** Achird voice, −14 LUFS master, quiet ambient bed, whoosh on whips, impact on slams, tick on ribbons,
    a muted beat after the hook.

## 13. Quality gates (run every time)

| gate | tool | passes when |
|---|---|---|
| Facts | fact-check subagent (SKILL step 2b) | no high-severity issue left; hook still honest |
| Narration says only the script | `gemini_tts.py` checks + one full transcription diffed against the script | no extra runs of 3+ words, no prompt words |
| Text readable | `story_check.py events.json` | every ribbon/label/card on screen for its reading time |
| Clips not cut off | `key_video.py` | subject never touches the top or sides |
| Stills | `remotion still` on a frame per beat and at each clip's extreme | no crops, overlaps or unreadable text |
| Motion | `motion_check.py` | static ≤ 12 %, no freeze > 45 f except the end card |
| Loudness | ffmpeg `ebur128` | −14 LUFS, ≤ −1 dBTP |
| Later fixes | `patch_render.py` | re-render only changed shots when no cut moved; otherwise full render |

## Open decisions
- **Muscle colours per video:** the chapter colours may override `MEADOW_MUSCLE`; keep them distinct from good/bad.
- **Captions after the hook:** the reference drops them; ours keep them through the promo. Test both on a
  long-form video.
- **Animation budget:** a Veo clip per exercise looks best (and tracked with views) but costs $2.40 each; form
  pairs and stills fill the rest.
- **Bed level:** ours sits ~25 LU under the voice; the references are nearly dry. Try without it on a long video.
