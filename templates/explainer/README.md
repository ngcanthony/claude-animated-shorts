# Painted explainer template (Remotion, 2D)

Gym-tip explainers in a warm hand-painted storybook look: painted character stills and
Veo clips over blurred painted backgrounds, watercolour muscle washes, parchment ribbons, wooden badges and signs,
carved-wood titles, word-by-word captions, whip-pan transitions, a wooden-tab progress HUD, drifting dandelion seeds,
and an app promo (phone with real screenshots + app icon card).

```
npm install
npm run studio            # preview (MeadowDemo shows every element)
npm run render            # ShouldersHook, 1920x1080
npm run render:vertical   # ShouldersHookVertical, 1080x1920 (Reels / Shorts / TikTok): captions move up to 70 % H
```

## Files
| File | What |
|---|---|
| `src/Theme.tsx` | The palette, muscle colours, fonts (Fraunces, Barlow Condensed) and the colour mapping |
| `src/meadow/` | The painted components: stage (backgrounds, sunlight, seeds), ribbons, badges, titles, props, watercolour fills, callouts |
| `src/spec.ts` | Measured timing tables (caption pop, ribbon slam, title slam, whip, fill curve, HUD wipe) |
| `src/types.ts` | The `Story` / `Shot` / `Overlay` model a video is written in (`Shot.bg` = painted background) |
| `src/Explainer.tsx` | Composition: shots in sequence, camera moves, whip/flash/zoom transitions, title dimming |
| `src/Figure.tsx` | Character layer: painted stills + muscle masks, two-pose swaps and loops, transparent Veo clips |
| `src/Overlays.tsx`, `src/Props.tsx` | Labels, ribbons, badges, titles, counters, cards; code-built props (big numbers, week, stairs, rep bar, graph, gauge, mystery cards, recap, arrows, dumbbells) |
| `src/AppPromo.tsx` | `phone` (real screenshots: switch, zoom, tap) and `appcard` (icon pop, name types on) overlays |
| `src/gymDayPromo.ts` | The Gym Day promo beats, dropped into any story with `addGymDayPromo(beat)` |
| `src/Captions.tsx` | Kinetic captions, `captionsFromWords()` for words.json, progress HUD |
| `src/shouldersHookStory.ts` | The 30 s shoulders hook, written beat by beat against its narration: copy it to start a video |
| `src/gymDayPromoStory.ts` | The standalone 13.6 s Gym Day promo |
| `public/meadow/` | Painted stills (`m_*`), masks, backgrounds (`bg/`), Veo clips (`veo/`), interface textures (`ui/`) |
| `public/gymday/` | Gym Day app icon and plain screenshots |
| `public/meadow/art.json` | The art index (stills, masks, anchors) that `img("m_…")` reads |

## Rules that matter most
1. Something new on screen every ~14 frames (a ribbon, fill, badge, counter, caption word or camera punch).
2. Captions for the hook (first ~15-20 s), the promo and a few punchlines. Otherwise ribbons and labels carry the words.
3. Put whips in the voice-over pauses. Words pop on their spoken frame (0-frame lag). Time everything with `at("word")`.
4. Keep one colour per muscle and one per chapter for the whole video. Warm Hearth (red) is always a mistake,
   Meadow Green always correct.
5. Every chapter uses the same template: HUD swap → title slam → anatomy why → exercise card → cues → reps →
   mistake (red ✕) → fix (green sprout).
6. Never let an image model draw text or app screens: screens are real screenshots (`phone`, `phone_screen.py`).
