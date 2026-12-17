# App promo: Gym Day inside every gym-tip video

Every one of the 10 reference reels promotes the channel's own free app with the same pattern. We do the same for
**Gym Day**, with our own script, character and art. Never reuse their wording, app name or graphics.

## What the references do (measured, `breakdowns/01-10.md`)
| | Measured | Our rule |
|---|---|---|
| Mid-roll position | 41-54 % of runtime, mean ≈ 50 % | put it at ~50 %, right after the chapter whose lesson the app helps with |
| Mid-roll length | 9.5-17.8 s, mean ≈ 13 s | ~13 s (our promo: 12.2 s of voice + end beat) |
| Bridge | always right after a "rule" chapter (progressive overload, beat your numbers, effort) | the bridge line names the problem the rule creates ("remembering what you lifted last week") |
| Beat order | phone in hand → **FREE** sticker → icon pops + name types on → phone UI flies out showing a real screen → feature pills ("log every set", "the number to beat") → reward beat (XP / level up) | same order; our reward beat is "+1 rep" and the numbers climbing |
| Look | same character, pills and colours as the rest of the video; HUD hidden during the promo | same: meadow ribbons, carved-wood numbers, painted backgrounds; no chapter HUD in promo shots |
| 2nd mention | at ~92-97 %: the plan/recap cards fly into the phone, "free", then SUBSCRIBE, then a comment question | optional short re-mention in the CTA ("the whole plan is in Gym Day, free") |
| End card | last ~4.9 s: character + app icon with glow, "Free on the App Store" types on, 1-2 shine sweeps, hard cut | icon card "Gym Day / Free on iOS & Android" (the `appcard` overlay) |
| Never | in the hook, at the start, or as a long feature list; always says "free" | same |

## The promo script (spoken as written, so the beats find their words)
```
The hard part? Remembering what you lifted last week. So I use Gym Day. It's free. Log every set, and it shows you
the number to beat. Add one rep, and watch your lifts climb, week after week.
```
- 38 words, ~12 s at the Gemini voice C pace. Marked version (CAPS + `[short pause]`):
  `templates/explainer/public/voice-promo/SCRIPT.txt`, also `GYM_DAY_PROMO_SCRIPT_MARKED` in `src/gymDayPromo.ts`.
- To vary it per video, keep the five anchor phrases ("the hard part", "so i use", "log every set", "add one rep",
  "and watch your") or edit the matching `beat(..., "<phrase>")` lines in `src/gymDayPromo.ts`.
- The first line can be swapped to fit the chapter before it, e.g. after a volume chapter: "The hard part? Counting
  your sets for every muscle." Keep it a problem, ≤ 8 words, then "So I use Gym Day. It's free."

## Shots (`src/gymDayPromo.ts`, `addGymDayPromo(beat, { endCard })`)
| Anchor | Shot | On screen |
|---|---|---|
| "the hard part" | `forget`, barn bg | m_think (scratching his head) + "Last week: ?? lbs" ribbon + "?" stamp |
| "so i use" | `app`, whip, meadow bg | m_phone_plan (his phone shows the real plan screen) + `appcard` icon pop on "gym" + FREE ribbon on "free", punch |
| "log every set" | `log`, whip | m_phone_log (his phone shows the set screen) + big `phone` flying out of his hand with the same screen, tap on "Complete set" on "set", zoom ×1.9 onto 205 lbs × 8 reps on "number", ribbons "Log every set" / "Number to beat" |
| "add one rep" | `plus`, flash | carved "+1 rep" (bignum) on "one", punch on "rep" |
| "and watch your" | `climb`, whip | "Week after week" ribbon on "climb", then the `appcard` ("Free on iOS & Android" when `endCard`, else "Free"). No phone here: it was gone before it could be read; the log shot already shows the app |

## Putting it in a video
1. Paste the promo paragraph into the video's `SCRIPT.md` at ~50 % (after the rule chapter). Narrate the whole
   script; with Gemini voice C: `python3 -E templates/scripts/gemini_tts.py SCRIPT.txt public/voice-<video>`.
2. In `src/<video>Story.ts`, call `addGymDayPromo(beat, { endCard: false })` at that point of the beat list, merge
   `GYM_DAY_PROMO_KEYWORDS` into the caption keywords, and include the promo range in the caption `ranges`
   (the references caption their promos).
3. End of the video: an `appcard` with `sub: "Free on iOS & Android"` on the end card (last ~4.9 s), after the
   comment question.
4. Standalone promo (ads, reels): composition `GymDayPromo` (`src/gymDayPromoStory.ts`), 13.6 s.
5. Sound: the mixer has no SFX mapped to `phone` / `appcard` yet; add a soft whoosh on the phone fly-out and a chime
   on the icon pop when mixing by hand.

## Assets
- `templates/explainer/public/gymday/app_icon.png` (1294 px) and `public/gymday/screens/01-08_*.png`: the plain app
  screenshots (1320x2868, no device frame or caption). Source: the Figma file "Gym Day Screenshots (English)", page
  "Update #4 (export)": the raw image fills inside each `Base #2.1 / N` component (Figma MCP `download_assets` on
  the component, pick the 1320x2868 "Simulator Screenshot" images). Refresh them when the store screenshots change.
- Character poses (painted art, in `public/meadow/art.json` as `m_*`): `m_think`, `m_phone_plan`, `m_phone_log`, plus
  `m_waist`, `m_front` from the hook set.
- **Phone screen showing the app:** never let the image model draw the screen (the text comes out wrong). Generate
  the pose with a blank magenta screen, then composite the real screenshot:
  ```
  imagegen.py "<character prompt> holding a modern smartphone up in his right hand at shoulder height, beside his face,
    with the SCREEN facing the viewer, held upright and flat toward the camera (not tilted) ... The phone has a thin
    black bezel and its whole screen is filled with flat, uniform, pure magenta (#FF00FF) with nothing on it; his
    fingers wrap the phone's edges and do not cover the screen. <style> Background: flat pure chroma green (#00FF00)"
    phone_front.png --ref front.png --ref character_sheet.jpg --key --color
  python3 -E templates/scripts/phone_screen.py phone_front.png phone_front_alpha.png public/gymday/screens/03_log_set_weight_reps.png phone_log
  ```

## Overlays (`src/AppPromo.tsx`)
- `{ type: "phone", at, out?, src, x, y, h?, rot?, from?: [x, y], screens?: [{ at, src }], zooms?: [{ at, scale, focus: [x, y], frames? }], taps?: [{ at, x, y }] }`:
  a phone that springs in from `from` (e.g. the hand) to `x, y`, shows real screenshots, cross-fades screens, zooms
  to a point of the screen (0..1 of the screenshot) and draws tap ripples: cream frame, brown outline, painted shadow.
- `{ type: "appcard", at, out?, icon, name, sub?, x, y, size? }`: icon pops (spring + tilt) with a sunburst glow,
  two shine sweeps, the name types on in carved serif, then the subtitle tag.
