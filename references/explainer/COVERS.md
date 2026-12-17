# Instagram cover photos: our painted style

How to make the cover (thumbnail) for every reel. The layout grammar is measured from the covers of the 10 most-viewed
reels of a leading fitness-anatomy account (`breakdowns/covers.md`, private study). The look is our own painted
theme. Copy the grammar, never the wording, character or graphics.

Built with the `headline` overlay and a one-shot story rendered as a single still. Example: `src/pushupCoverStory.ts`
(composition `PushupCover`).

## 1. Format

| item | value |
|---|---|
| Size | 1080×1920 (9:16), JPG quality ~95, rendered from the vertical composition |
| Grid-safe band | Instagram's profile grid shows the middle 3:4 (1080×1440), cutting 12.5 % (240 px) off the top and bottom. Keep the headline, the face and the key muscle between 13 % and 87 % H |
| Top 13 % | empty except the painted background |
| Bottom 13 % | figure or background only, never text (the grid crops it, and in the feed the caption covers it) |
| Edges | 5 % in from the sides for all text (the `headline` overlay shrinks a line that would cross 88 % W) |

## 2. Layout (measured, applies unchanged)

| element | position | size | notes |
|---|---|---|---|
| Headline block | top at 14 % H (13.4-14.5 % on every reference), centred | 2 lines, ends at 26-35 % H | `{ type: "headline", top: 0.14, lines: [...] }` |
| Hook / topic line | line 1, usually | cap height 6.1-7.7 % H (`size: 0.067`) | cream |
| Payload line | line 2, usually | 7.5-11.2 % H (`size: 0.09`-`0.11`), the biggest | palette colour with `glow: true` |
| Qualifier line (optional) | 2nd or 3rd line | 3.9-5.3 % H (`size: 0.045`) | cream; like "+ how to train it" |
| Bottom line (optional) | top at ~79 % H | ~5 % H (`size: 0.048`) | a second short `headline`, over the shorts or floor |
| Character | head top at 33-45 % H, just under the headline | large: runs off the bottom (cut at the thighs or shorts) or off a side | front-facing and symmetrical by default |
| Labels | beside the muscles, 40-82 % H | parchment luggage tags (figure `callouts`) or ribbons (`pill`) | 0-5 labels; name the exercise or the part |

## 3. Wording formula

Rewrite the reel title. Don't repeat it.
1. **2-6 words** in 2 lines. Not a sentence, not a question, no emoji.
2. **Drop "How to", "You need to" and "Why".** Make it a noun phrase or a fragment.
3. **The payload line is the number, the result or the twist, in colour.** The topic line is cream.
4. **Patterns, from most to least common in the references:**
   - Number + noun: `3 FIXES / LATS FROM THE FRONT`. Add a number even when the title has none, if the video has
     a countable structure.
   - Result + muscle: `BIG / [MUSCLE]`.
   - Contrast or paradox: `SAME [X] / BIGGER [Y]`, `[N] [THINGS] / 1 RULE`, `[A] OR [B]`, `[RESULT] / EVEN [UNEXPECTED]`.
   - Muscle + number of parts: `[MUSCLE] / [N] SIDES` or `[N] PARTS`.
5. **Keep it honest.** The cover makes the same claim the fact-checked script makes, no bigger. Our standard
   fact-check rules apply to cover text.
6. **Optional bottom line** for a second hook: where you can do it (`GYM OR HOME`), a constraint (`NO BENCH NEEDED`),
   or who it's for.

## 4. Imagery formula

- **Our character, big.** Head just under the headline; let him run off the bottom or a side. Pick the pose that
  shows the muscle:
  - front relaxed or hands on hips for most topics;
  - the exercise itself (push-up, side view) for exercise topics;
  - a close-up of the body part for a single muscle (forearm, arm);
  - two figures side by side for a comparison or before/after.
- **Colour only what the reel is about.** Watercolour washes from the still's masks (`highlights`), one palette
  colour per muscle or part (`MEADOW_MUSCLE` or the video's chapter colours). Several colours when the reel covers
  several parts. The rest of the body stays as painted.
- **Match the payload colour** to the main muscle's colour when there is one.
- **0-3 devices**, from our kit:
  - luggage-tag callouts or ribbons naming the exercises or parts (the most-viewed reference labelled every muscle
    with its exercise);
  - wooden number badges (`stamp`) or numbered cards;
  - a rep bar or segmented bar (`repbar`);
  - a "?" badge for a mystery.
  Don't stack more than 5 labels.
- **Background:** a painted scene (barn, meadow or valley), blurred, with the headline's `scrim` (a warm dark ink
  gradient, 0.6-0.75) so the cream text reads. The references use flat black; we keep the painted world but darken
  the top third.

## 5. Our style (replaces the reference look)

| reference | ours |
|---|---|
| Black or navy-black background | painted barn, meadow or valley, blurred, with a warm ink scrim behind the headline |
| Heavy condensed grotesque, white with a thin dark outline | Barlow Condensed 800 caps, cream #FFF8E8 with a thick ink #4A3423 outline and a soft shadow (`outlined`) |
| Neon accent glow | palette accent fill with a soft radial halo in the same colour (`glow: true`) |
| Accent green / gold / blue | Meadow Green #88B04B, Sunshine #F6D55C, Sky Breeze #85C1E9, Ember #EE9A4D, Wisteria #A88BD0 (never Hearth red, except for a "wrong" word) |
| Greyscale ink figure with flat neon muscle fills | our painted character with watercolour muscle washes |
| Rounded neon label pills on leader lines | parchment luggage tags on hand-drawn leaders, or parchment ribbons |
| Numbered neon tabs and circles | wooden badges, carved numerals |
| Line icons (lock, dumbbell, house) | ribbon icons (sprout, brush ✕, pocket watch, sparkle) |

Never put a film studio's name, "hand-painted" claims, the reference account's name or its wording on a cover.

## 6. How to make one

1. Write the cover text with the formula (§3): 2 lines, plus an optional bottom line.
2. Pick the still or stills and the muscles to colour (§4). Reuse the video's stills; generate a new pose only if
   none shows the muscle well.
3. Write `src/<video>CoverStory.ts` on the model of `src/pushupCoverStory.ts`: one shot with `dur: 60`,
   `camera: { type: "static" }`, `autoSnap: false`, `motes: false` (no drifting seed on the subject), a `bg`, the figure(s) with `highlights` and `callouts`, and a
   `headline` with `top: 0.14, scrim: 0.72`. Register it in `Root.tsx` as a vertical composition:
   `{comp("<Video>Cover", <video>CoverStory, true)}`.
4. Render at full size (never `--scale`): `npx remotion still src/Root.tsx <Video>Cover out/cover.png --frame 30`,
   then save and verify: `python3 -E templates/scripts/export_cover.py out/cover.png ~/Downloads/<reel>_cover.jpg`
   (JPEG quality 95, 4:4:4 chroma, sRGB profile, 1080×1920; exit 1 if any check fails). Don't save with
   `ffmpeg -q:v 2`: it gives 4:2:0 chroma (soft coloured outlines) and no colour profile.
5. Check:
   - **Thumbnail size:** look at the `_thumb.jpg` (270×480) and `_grid.jpg` (3:4 grid crop) previews that
     `export_cover.py` writes. The headline must read at that size.
   - **Crop:** the face and the key muscle sit inside the grid crop.
   - **Edges:** no text within 5 % of an edge.
   - **Overlaps:** labels don't cover the face.
   - **Claim:** the cover claims nothing the script doesn't.
6. Upload: when posting, Edit cover → Add from camera roll.

## 7. Example: "The Dark Horse of Chest Exercises"
- **Headline:** `CHEST DAY'S` (cream, 6.7 % H) / `DARK HORSE` (Sunshine, 10 % H, glow), top at 14 % H, scrim 0.72.
- **Figure:** the push-up still, side view, 44 % H tall, running off the right edge. Chest wash in Ember, with a
  "Chest" luggage tag.
- **Bottom line:** `NO BENCH NEEDED` (Meadow Green, 4.8 % H) at 80 % H.
- **Pattern:** result/identity + a constraint bottom line. The claim matches the script ("it needs no bench").
