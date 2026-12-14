# Anatomy explainer template (Remotion, 2D)

The dark anatomy-explainer look measured from 10 viral fitness reels (`references/explainer/`): a greyscale ink figure in a
black void with a navy glow, colour-coded muscle fills, word-by-word hook captions, label/pill slams, 3D title slams,
whip-pan transitions, a top-left progress HUD and a comment/follow end card.

```
npm install
npm run studio            # preview
npm run render            # 1920x1080 (reference aspect)
npm run render:vertical   # 1080x1920 (Reels / Shorts / TikTok): captions move up to 70 % H, figure shrinks
```

## Files
| File | What |
|---|---|
| `src/spec.ts` | Every measured colour and timing table (caption pop, pill slam, title slam, whip, fill curve, HUD wipe) |
| `src/types.ts` | The `Story` / `Shot` / `Overlay` model a video is written in |
| `src/Explainer.tsx` | Composition: shots in sequence, camera moves, whip/flash/zoom transitions, title dimming |
| `src/Figure.tsx` | Character layer: placeholder SVG figure, or your own image + muscle masks, or looped video |
| `src/Overlays.tsx` | Label + leader line, pill, X / check / ? stamp, title slam, light bar, counter, numbered card |
| `src/Captions.tsx` | Kinetic captions, `captionsFromWords()` for words.json, progress HUD |
| `src/demoStory.ts` | 16.5 s demo that uses every element: copy it to start a video |

## The character rig
`src/rig/` is a 2D skeletal rig of the channel character (the user's own design).
- `skeleton.ts` / `frontSkeleton.ts`: proportions, IK and pose solving.
- `parts.ts` / `frontParts.ts`: the art, with named muscle regions.
- `exercises.ts` / `frontExercises.ts`: 54 looping exercises.
- `props.tsx`: barbell, dumbbell, kettlebell, benches, rack, cable stack, dip bars and machines.

Use `{ kind: "rig", exercise: "benchPress" }` in a shot. Preview every exercise with `npx remotion studio`
→ `RigSheet`. Other figure kinds still work: `"image"` (your illustration + per-muscle masks) and `"video"` (a looped
clip). The `"svg"` placeholder is kept for tests.

## Rules that matter most
1. Something new on screen every ~14 frames (a label, pill, fill, stamp, counter or caption word), even inside long shots.
2. Captions only for the hook (first ~15-20 s) and a few punchlines. After that, labels and pills carry the words.
3. Put whips in the voice-over pauses. Words pop on their spoken frame (0-frame lag).
4. Keep one colour per muscle and one per chapter for the whole video. Red is always a mistake, green is always
   correct.
5. Every chapter uses the same template: HUD swap → title slam (plate dims) → anatomy why → exercise card → cues →
   reps → mistake (red) → fix (green).
