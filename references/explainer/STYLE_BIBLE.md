# Explainer Style Bible: manga-ink fitness explainer (consolidated from 10 references)

Source: 10 frame-by-frame breakdowns of one channel's most-viewed explainers (`breakdowns/01.md` … `10.md`, ranked by views: 10.1M → 313K). This document is the cross-video consensus a builder follows. Machine-readable values live in `spec.json`.

**This is NOT the older cartoon-3D style** described in `references/STYLE_BIBLE.md` and `references/reports/`. Those stay valid for that format. This file covers the newer explainer look only.

Conventions: `f` = frame at 30 fps. Sizes are given as % of frame height (H) or width (W) of the 1276×718 source unless marked px. "Consensus" = the value most videos share; ranges name the videos (`01`…`10`). n = 10, so treat every statistic as indicative.

> **IP rule.** Copy the *grammar* (timing, layout, colour logic, motion curves). Never copy the channel's character (shaggy black hair over the eyes, the face, the green shorts as identity marker), its app ("Top Challenger") or its wording. Our remake uses our own character design and our own brand.

---

## 1. Format & runtime

| item | consensus | range / notes |
|---|---|---|
| Source resolution | 1276×718 (≈16:9 landscape) | all 10. Build at 1920×1080 (×1.505) for landscape |
| fps | 30 | all 10 |
| Duration | median 347 s (5:47) | 261 s (07) → 438 s (03). Top 4 by views are all ≥ 411 s; bottom 6 are ≤ 366 s |
| Mean luma | 41 / 255 (dark) | 28.6 (02) → 48.6 (06) |
| Letterbox / grain / border | none | all 10. Faint white dust particles in 03, 08 |
| Opening | cold open, caption already on screen at f0, no title card, no fade-in | all 10 |
| Ending | 146 f (4.9 s) end-card hold, no fade to black | 145-149 f in all 10; audio fades in 07, 08, 10 |

### 1.1 Vertical adaptation (1080×1920)
The references are landscape. For 9:16, keep every timing value and remap layout:

| element | landscape (source) | vertical 1080×1920 |
|---|---|---|
| Safe area | full frame | keep text inside y 12-78 % H and x 6-88 % W (IG top bar, bottom caption/UI band, right-side buttons) |
| Figure | centred or on a third, 85-110 % H tall | centred, head at ~16 % H, feet/crop at ~78 % H; single figure only (lineups become vertical stacks or a horizontal pan) |
| Hook captions | cap 6.8 % H, baseline 92.3 % H | cap 3.9 % H (≈75 px), baseline 74 % H, max width 86 % W, 2-4 words per line (shorter chunks) |
| Side labels / pills | beside the figure, opposite side | above or below the figure (y 18-30 % or 66-74 %), leader lines drawn vertically |
| Chapter title slam | 13-20 % H, top-centre | width-limited: 88 % W, y 28-36 % H, cap ≈ 7 % H |
| Top-left HUD | x 1-31 % W, y 1-10 % H | top-centre strip, y 9-13 % H, width 80 % W (below the IG header) |
| Navy glow | centred on torso, r ≈ 0.33 W horizontal | same centre, r ≈ 0.55 W (taller ellipse, ry = 1.6 × rx) |
| Whip-pan | horizontal, travel as fraction of W | keep horizontal and the same per-frame fractions of W |
| End card | figure left, app right | figure top half, app block bottom third (y 60-75 %) |

---

## 2. Script formula

### 2.1 The 10 hooks verbatim (caption word start frames)
Colour marks: [Y] yellow, [R] red, [B] blue, [C] cyan, [G] green, [P] purple, [Au] gold, [Pu] purple-muscle, [S] silver, [O] orange title.

| # | views | hook (word → start frame) | caption ends |
|---|---|---|---|
| 01 | 10.1M | IF(0) YOU(6) WANT(11) A(18) BODY(20) / THAT(29) LOOKS(35) GOOD[Y](44) FROM(53) EVERY[Y](62) ANGLE[Y](71) / YOU(92) CAN'T[R](96) JUST(107) TRAIN(117) THE MUSCLES YOU LIKE[Y] / YOU HAVE TO TRAIN EVERY[Y] MUSCLE GROUP(163) / THERE ARE ELEVEN[Y] OF THEM(238) / AND I'LL SHOW YOU WHAT EACH ONE DOES[Y](275) / AND HOW TO WORK[Y] IT(325) / AND ONE OF THEM IS THE BIGGEST[Y] MUSCLE(367) / IN YOUR ENTIRE BODY,(425) / BUT IT'S PROBABLY NOT[R] THE ONE YOU'D GUESS.(478) | 538 (18.0 s), 20 f true silence after |
| 02 | 6.9M | THERE'S A MUSCLE(0) / BURIED(24) UNDER(34) YOUR(41) BICEPS[R](47) / AND(72) WHEN(77) IT(82) GROWS[B](85) / IT(110) PUSHES(118) YOUR(131) BICEPS[R](135) UP[B](157) / AND(167) MAKES(171) YOUR(178) ARMS(196) LOOK(197) BIGGER[B](204) / IT'S(224) CALLED(229) THE(235) BRACHIALIS[B](238) / AND YOU(268) CAN(273) DO(275) CURLS[R](279) FOR(288) YEARS(297) / WITHOUT(309) EVER(318) REALLY(325) TRAINING(333) IT(346) / SO(363) I'LL(368) SHOW(373) YOU(379) FIVE[B](385) EXERCISES(396) / THAT(419) FINALLY(427) MAKE(438) IT(450) DO(458) THE(464) WORK[B](468) / AND(491) ONE(495) OF(499) THEM(503) DOESN'T(507) EVEN(515) LOOK(524) / LIKE(529) AN(535) ARM[P](539) EXERCISE[P](544) | 571 (19.0 s), silence 565-578 |
| 03 | 2.5M | YOU'D(0) THINK(7) YOU(13) HAVE(17) TO(23) MOVE(26) / TO(35) GET(38) STRONGER(44) / [silence 55-66] BUT(66) ISOMETRIC[C](72) HOLDS[C](92) / WHERE(105) YOU(110) HOLD(115) ONE(126) HARD(137) POSITION(143) / COMPLETELY(157) STILL[C](175) / CAN(196) BUILD(202) REAL(213) STRENGTH[O, giant title](226) / AT(241) HOME(246) WITH(262) NO[R](272) WEIGHTS[R](276) | 297 (9.9 s) |
| 04 | 2.1M | TWO GUYS(0) / SAME(34) LAT(44) PULLDOWNS(54) / A(78) WHOLE(82) YEAR[B](92) / ONLY(115) ONE[B](128) / LATS[B](162) FROM(190) THE(195) FRONT[B](200) / THE(241) DIFFERENCE(245) HOW(269) THEY(275) PULL(287) / FIRST(310) OF(323) FIVE[B](333) FIXES(345) … FIX(477) NUMBER(483) THREE[P](491) ISN'T(503) EVEN(513) FOR(520) YOUR(525) LATS[B](530) | ~558 (18.6 s), silence 547-552 |
| 05 | 1.9M | YOU'RE(0) PROBABLY(7) TRYING(19) / TO(27) GROW(31) YOUR(38) SKINNY(43) ARMS(56) / WITH(65) CURLS[R](74) / BUT(101) THREE[Y](113) MUSCLES[Y](120) / DECIDE(134) HOW(144) BIG(149) YOUR(155) ARMS(161) LOOK(170) / AND(188) CURLS[R](194) SKIP(211) / THE(220) BIGGEST[Y](224) ONE(237) COMPLETELY(249) / SO(278) HERE(284) ARE(290) THREE(296) EXERCISES(303) / ONE[B](336) FOR(343) EACH[R](349) MUSCLE[Y](357) / THAT(374) FORCE(382) YOUR(392) ARMS(399) TO(409) GROW[G](414) / AND TO TRAIN THAT BIGGEST[Y] MUSCLE FULLY(440) / YOUR ARMS HAVE TO GO UP OVER YOUR HEAD(509) | 583 (19.4 s) |
| 06 | 1M | A BIG, AESTHETIC CHEST(0) / IS(53) MADE(57) OF(63) THREE(67) PARTS(79) / THE ANGLE YOU PUSH AT(99) / DECIDES WHICH PART(136) / DOES MOST OF THE WORK(168) / SO IF ALL YOU EVER DO(215) / FLAT PRESSES(251) / REGULAR PUSH-UPS(288) / YOU'RE MOSTLY BUILDING THE MIDDLE[R](322) / BUILD ALL THREE[Au](396) / ONE GYM EXERCISE(443) / FOR EACH[G] PART(476) / AT-HOME VERSION(519) / NO[R] EQUIPMENT(559) / THE PART THAT MATTERS MOST(596) / AESTHETIC CHEST(646) / ISN'T[R] THE ONE THAT GIVES IT SIZE[R](684) | 757 (25.2 s) |
| 07 | 1M | TO GET BIG FOREARMS(0) / YOU(39) HAVE(44) TO(51) GROW(54) THEM(61) FROM(66) THREE(74) SIDES(84) / BECAUSE(105) EACH(117) SIDE(123) IS(133) A(137) DIFFERENT(139) MUSCLE(149) / SO(184) HERE'S(189) ONE(200) EXERCISE(207) FOR(225) EACH(231) SIDE(238) / AND(257) THEN(260) A(265) FOURTH(269) THING(279) YOU(285) HAVE(290) TO(295) TRAIN(298) / WHICH(326) ISN'T(334) EVEN(342) A(345) MUSCLE(348) | 366 (12.2 s) |
| 08 | 692K | YOU DON'T NEED(0) / TO GET HUGE(18, red strike 31-36) / TO(42) HAVE(46) AN(51) AESTHETIC[G](53) PHYSIQUE(66) | 89 (3.0 s), then sparse captions |
| 09 | 636K | YOUR BICEPS PEAK(0) / ONLY(34) SHOWS(44) UP(50) WHEN(54) YOU(60) FLEX(64) / SO(88) TO(94) MAKE(96) YOUR(102) ARMS(108) LOOK(115) [3D title MASSIVE 121] / EVEN(144) WHEN(153) THEY'RE(156) RELAXED[S](165) / YOU(193) NEED(198) TO(204) GROW(208) THREE(220) OTHER(230) SPOTS(241) / I'LL(275) SHOW(279) YOU(285) ONE(291) EXERCISE(297) FOR(315) EACH(323) SPOT(330) / AND(352) IN(357) A(361) STUDY(364) / ONE[Au](388) OF(393) THEM(396) GREW(401) | 412 (13.7 s), silence 579-585 |
| 10 | 313K | YOUR SHOULDERS ARE MADE OF(0) / THREE[Au](30) SEPARATE[B](43) PARTS[Pu](59) / AND(70) IF(73) THEY'RE(76) NOT(82) GROWING(87) / YOU'RE(105) PROBABLY(113) ONLY(131) TRAINING(141) ONE[Au](156) OF(161) THEM(163) / SO HERE ARE THREE EXERCISES(178) / ONE FOR EACH PART(237) / AND THE ONE RULE[G](274) / THAT FORCES ALL THREE TO KEEP GROWING[G](303) / AND AT THE END I'LL TELL YOU(387) / HOW[G] OFTEN[G] TO TRAIN THEM(425) / BECAUSE IT'S PROBABLY(469) / A LOT MORE[G] OFTEN[G] THAN YOU THINK(502) | 559 (18.6 s), silence 547-561 |

**Words per second (captioned hooks):** 01 3.6 · 02 3.0 · 03 2.9 · 04 ≈2.5 (gaps) · 05 2.9 · 06 2.5 · 07 3.3 · 08 3.7 · 09 3.1 · 10 3.3 → **median 3.1 wps** (≈ 186 wpm). Median gap between caption words 6-8 f.

### 2.2 Generalised hook formula (0-19 s)
| beat | time | what | examples |
|---|---|---|---|
| 1. Claim / belief hit | 0-3 s | the first caption line is already on screen at f0; a "you" statement, a myth, or a hidden fact | "You'd think you have to MOVE…" (03), "You're probably trying… with CURLS" (05), "There's a muscle buried under your biceps" (02) |
| 2. Problem | 3-6 s | what the viewer is doing wrong / missing; the rival thing in red | CAN'T (01), CURLS (02, 05), "only training ONE of them" (10) |
| 3. Mechanism in one line | 4-9 s | "made of N parts", "N muscles decide…"; muscles colourise on the words | 05, 06, 07, 10 |
| 4. Promise with a number | 9-14 s | "I'll show you N exercises / one for each part" | all 10 |
| 5. Open loop | 12-19 s | a teaser that is paid off at ~45-92 % of runtime | "one is the biggest… not the one you'd guess" (01, paid at 63 %), "one doesn't even look like an arm exercise" (02, 65 %), "fix 3 isn't even for your lats" (04, 45 %), "a 4th thing that isn't a muscle" (07), "how often… more than you think" (10, 92 %) |
| 6. Dead-air drop | 6-20 f of true silence right after the hook | then the first section bar/title rises out of silence | 01 538-557, 02 565-578, 04 547-552, 09 579-585, 10 547-561 |

Hook length: median **18.6 s** of captions (03 9.9 s, 07 12.2 s, 09 13.7 s, 08 3 s are shorter; 06 25.2 s longest). Burned-in word captions are **hook-only** in all 10 (03, 07, 08, 10 reuse them for 1-4 dramatic beats later).

### 2.3 Body structure
| block | consensus | range |
|---|---|---|
| Number of chapters | 3 (six videos) | 3 (05, 06, 08, 09, 10), 4 (07), 5 (02, 04), 6 (03), 11 (01) |
| Optional pre-chapter "why/anatomy" section | 30-60 s | 02 (19-91 s), 08 (24-62 s), 10 (19-51 s) |
| Chapter length | 35-70 s | 22-41 s (01, 11 chapters) → 62-90 s (04, 05, 06) |
| Mid-roll app promo start | **50 % of runtime** | 41 % (04) → 54 % (01); median 50.7 % |
| Mid-roll promo length | 12.8 s (≈ 385 f) | 9.5 s (03) → 17.8 s (04) |
| Recap | 10-25 s at 88-95 % of runtime | 2.3 s (09) → 25 s (01) |
| CTA (app + subscribe + comment bait) | 10-15 s | — |
| End card | 146 f | 145-149 f |

### 2.4 Chapter template (beats in order)
| # | beat | typical duration | notes |
|---|---|---|---|
| 1 | Whip in + title card ("MUSCLE GROUP N / NAME", "FIX N", "PART N", "SPOT N", "HOLD N OF 6") | 45-66 f | 01 bar 0 → kicker +24 f → title +53 f → zoom-through exit +66 f; 04 title on screen 36-48 f; 10 ≈30 f; plate behind dimmed to ~50 % and desaturated (04, 10) |
| 2 | HUD updates (previous slot ✓, new slot named) | 2-4 f, 2 f before the title slam | 02, 04, 05, 08, 10 |
| 3 | Zoom-through / punch-in into the muscle close-up | 4-12 f | 01, 07, 09 |
| 4 | Anatomy "why": light sweep → fill → name pill → arrows / keyword | 5-20 s | split-word → numeral gag (01: BI → "2 HEADS") |
| 5 | Exercise reveal (card flip, "?" card, pedestal sheet, chrome title + number badge) | 1-3 s | 02, 04, 05, 06, 07, 09 |
| 6 | Setup cues on the animated figure: 3-6 labels / pills, ✓ green | 2-3 s each | tempo bar UP / SQUEEZE / DOWN SLOWLY (04, 05, 10) |
| 7 | Mistake: desaturated figure, red X or stamp, red pill | 5-10 s | 02, 04, 05, 06, 09, 10 |
| 8 | Correction: green line / ✓ pill | 1-2 s | — |
| 9 | Dose card: chrome "3 × 8-12" (sets × reps) | 1.5-2 s (45-60 f) | all except 01 |
| 10 | Effort / progression: rep gauge to failure, stairs, +1 | 3-8 s | 05, 06, 07, 10 |
| 11 | At-home variant (backpack of books, chair, towel, door) | 4-6 s | 02, 04, 05, 06, 07, 09 |
| 12 | Summary (two figures + green checks) → whip to next chapter | 1-2 s | 01 |

### 2.5 Recap, CTA, end card
- **Recap:** the colour code pays off. Rows or cards light in chapter order (01 colour bars ~20-25 f each; 02 rows step every ~10 f; 05 card reveals ~50 f apart; 06 rows lit in sequence with light-lines to the body; 01 replays the hook front/side/back triplet fully coloured).
- **CTA order (consensus):** app plug (figure holds a phone, FREE pill, icon + name typed at ~1 char/f) → SUBSCRIBE (button + cursor click in 06, 07, 08, 09; pill in 02, 03; red 3D button in 04; grey + bell in 05) → **comment bait question** using the colour code: "which one do you skip?" (01), WHICH FIX? (04), WHICH ONE BURNED THE MOST? (05), UPPER / MIDDLE / LOWER poll (06), FIRST DEAD HANG time (07), muscle labels gaining "?" (08), WHICH PART? HARDEST TO GROW? (10).
- **End card (146 f):** figure + app icon + name + "Free on the App Store"; icon glint sweeps twice (~8 f each, ~60 f apart); no fade.

---

## 3. Pacing

| metric | consensus | per video |
|---|---|---|
| Shot median | **97 f (3.2 s)** | 01 66.5 · 02 132 · 03 122.5 · 04 77 · 05 125 · 06 94.5 · 07 92 · 08 100 · 09 94 · 10 107 |
| Shot distribution | min 10-20 f · p25 ≈ 55 f · median ≈ 97 f · p75 ≈ 165 f · max 450-560 f | longest shots are "lesson" holds carried by overlays |
| Shot mean | 4.3 s | 3.2 (01) → 5.6 (02) |
| Cuts per 10 s, first 30 s | **3.2** (≈ 19 / min) | 1.7 (02) → 4.67 (01) |
| Cuts per 10 s, chapters | **2.3** (≈ 14 / min) | 1.3-3.0 |
| Cuts per 10 s, promo | ≈ 1.0 (longest holds, 8-14 s) | — |
| Cuts per 10 s, plan/tips/outro | 0.7-1.5 | 03 slows to 0.7 at 330-390 s |
| Visual-event interval (median) | **12 f** | 01 13 · 02 8 · 03 10 hook / 35 chapters · 04 25-45 (eyeballed) · 05 16 · 06 11 · 07 15 · 08 15 · 09 8 · 10 12 (5-6 in intro) |
| Hook caption word interval | 6-8 f | — |

**The "something new" rule:** a new visual event (caption word, pill, fill, arrow, ✓/X, counter tick, camera move start, cut) at least every **15 f**; never more than **45 f (1.5 s)** without one; overlays change ~3× as often as shots. A shot can run 10-20 s if the overlay track keeps this rhythm.

**Idea rhythm (02, 04):** keyword label in → supporting graphic 5-15 f later → hold 40-100 f → fade 2-3 f → next idea. A whip every 4-6 s.

**Cuts vs voice:** cuts and whips sit **in the VO breath gap** (05, 06, 08, 10 measured: audio drops to −31…−35 dB from 4 f before to ~9 f after the cut). The next phrase starts **2-8 f after the new shot lands**. In fast intros the cut lands 1 f before the word (06). Cuts are **not** beat-synced (04: 36 % within ±2 f of a hit vs 34 % random).

---

## 4. Camera language
All camera work is a virtual 2D scale/translate on stills or loops (3D orbits only inside 3D renders). No handheld shake anywhere.

| move | frames | magnitude | easing | frequency / use |
|---|---|---|---|---|
| **Emphasis push-in** | 34-60 (consensus 45) | ×1.16-1.48 (consensus ×1.25) | easeInOutSine, then 0.05 %/f creep | every anatomy hold; 01, 03, 04, 06, 08 |
| **Idle drift** | whole shot | +0.1-0.5 %/f (×1.03-1.15 per shot) | linear | almost every still (09, 10, 03) |
| **Snap push** | 7-9 | ×1.40-1.50 | easeOutCubic | when the VO names the problem (10 f127-137, 07 f2073) |
| **Detail push** | 14-20 | ×1.9-2.4 | easeOut (05 f1008) or inOut (05 f5240) | land on hands/grip/arm region |
| **Punch-in cut** | 1 (cut) | ×1.06-1.5 | none | before a label (01), hook beats (03) |
| **Zoom-through** | 4-12 (consensus 8) | ×2-4 + radial/motion blur | exponential ease-in, hard cut at peak | chapter title → muscle (01), into cards (07, 09), into meter (02) |
| **Pull-out reveal** | 6-30 | ×0.5-0.75 (or 1.6→1.0 entering) | easeOut, starts blurred | close-up → lineup / two-up |
| **Horizontal pan / truck** | 20-40 | 0.3-0.6 W | easeInOut | between figures, pedestals, card rows |
| **Tilt** | 8-40 | 0.3-1.0 H | easeInOut | along body, to the floor/feet |
| **3D orbit / prism turn** | 10-25 per face | 20-120° | easeInOut | 3D scenes only (02, 04, 07) |

### 4.1 Canonical curves (merged from measurements)
- **Emphasis push (01 f656-690, 03 f3987-4038, 06 f3383-3440 all fit easeInOutSine).** Normalised progress at t = 0, 0.1 … 1.0: `0, .024, .095, .206, .345, .500, .655, .794, .905, .976, 1.0`. Scale = 1 + 0.25 × progress over 45 f, then +0.0005/f.
  - 01 measured (×1.295 over 34 f): 1.000, 1.0005, 1.0025, 1.006, 1.0095, 1.015, 1.020, 1.026, 1.035, 1.044, 1.056, 1.067, 1.081, 1.096, 1.111, 1.129, 1.146, 1.164, 1.182, 1.200, 1.217, 1.230, 1.242, 1.252, 1.260, 1.266, 1.273, 1.277, 1.282, 1.285, 1.287, 1.290, 1.292, 1.294, 1.295.
- **Hook push (01 f0-57, 08 f0-30):** easeOut start, ×1.14 by f30, ×1.26 by f57; 08 accelerates into the cut at f66-89 (×1.16 → 1.25).
- **Snap push (10):** f0 1.00, f1 1.06, f2 1.17, f3 1.26, f4 1.33, f5 1.38, f6 1.43, f7 1.44, f8 1.45, f9 1.46.
- **Detail push (05 f1008-1028):** 1.00, 1.175, 1.35, 1.525, 1.67, 1.815, 1.86, 1.91, 1.92, 1.945, 1.98 (every 2 f).
- **Zoom-through (06 f240-247, per-frame scale factor):** ×1.01, 1.02, 1.04, 1.06, 1.10, 1.15, 1.23 → cut. 01 chapter exit: ×1.03 → ×1.33 → ×2.2 over 3 f with motion blur.
- **Panel push into frame-break (07):** constant-ratio +1.6-2.0 %/f (exponential ease-in) ×1.44 over 23 f.
- **Pull-out (09):** 1.84 → 1.00 roughly linear at 0.035-0.04/f with a 2-4 f ease-out.

---

## 5. Transitions

| transition | share of scene changes | frames | profile |
|---|---|---|---|
| **Horizontal whip-pan** | ~60-75 % (02 ~55 of 74; 03 ~50 of 81; 08 ~65 of 87; 10 ~70 %) | 10 (range 6-12) | below |
| Zoom-through | 5-15 % (every chapter-title exit in 01; every card reveal in 07, 09) | 8 (4-12) | exponential ease-in, radial blur, sometimes a colour flash (02 blue full frame) |
| Hard cut | rare: reframes, punch-ins, end card | 0 | sometimes a 1-f tinted flash (03 cyan +40 % luma) |
| Light-streak / flash | few | 1-5 | 2-f grey flash (#818181) for "all muscles" moments (01); 1-f white flash (photo, reveal); blur + luma flash dissolve 10 f (04 hook) |
| Glitch / RGB split | 1-2 per video at most | 4-6 | 01 amber scanline glitch, 04 into SUBSCRIBE |
| Vertical whip / roll | occasional | 4-9 | to feet/floor shots (06), camera roll 90° (03) |

### 5.1 Canonical whip-pan (content moves left: exits left, enters from the right)
Merged from 01 (f1019-1030), 04 (f553-563), 07 (f62-75), 08 (f90-96), 10 (f57-70).

| frame | 0 | 1 | 2 | 3 | 4 ‖cut‖ | 5 | 6 | 7 | 8 | 9 |
|---|---|---|---|---|---|---|---|---|---|---|
| x offset (fraction of W) | −0.01 | −0.04 | −0.12 | −0.28 | +0.38 | +0.23 | +0.13 | +0.06 | +0.02 | 0 |
| horizontal blur (fraction of W) | 0.01 | 0.03 | 0.06 | 0.09 | 0.09 | 0.06 | 0.035 | 0.015 | 0.005 | 0 |
| outgoing scale | 1.00 | 1.02 | 1.05 | 1.10 | — | — | — | — | — | — |

- Exit = ease-in (04: −4, −8, −24, −56 px/f; 07: −39, −105, −189, −270 px/f). Entry = exponential ease-out, ≈ ×0.6 per frame (04: −180, −104, −64, −32, −16, −8; 08 offsets 490, 337, 210, 115, 49, 12, 0 px = 38 % W).
- Optional: +15 % luma flash on the cut frame (04), or 1-2 near-black frames in the middle (05, 09). 07 lands with a +12 px overshoot.
- Direction: mostly leftward; alternate occasionally (07). Some outgoing clips add ×1.10 zoom (01).
- Audio: in a VO gap; quiet whoosh peaking at the blur peak (02 f266) or 2-4 f after whip start / as the new shot settles (01, 03, 07, 09).

Other transitions: **title smear-out** (04): accelerating smear left −45, −219, −695 px/f over 3-4 f with 4 echo trails. **Ribbon morph** (03): a green body line detaches and bends into the next pose's spine over ~9 f.

---

## 6. Animation catalogue
Timing notation: in / hold / out in frames. "Canonical" = values to implement.

| element | look | in | hold | out | canonical per-frame |
|---|---|---|---|---|---|
| **Caption word pop** | see §7 | 2 f | until chunk clears | chunk fade 2 f (1 → 0.4 → 0) or hard clear | f0 scale 1.12, opacity 0.5, blur 2 px; f1 1.00 / 1.0. Words pre-laid in final slots, never re-centre. Variants: 07 3 f (1.10, 1.02, 1.00); 09 fade only (0.20, 0.84, 1.00) |
| **Muscle highlight fill** | flat soft-edged shape (6-10 px feather), 60-80 % opacity, multiply/normal so hatching shows; muscle colour (§8.3) | 1-2 f to ~70 % | whole beat | 2-4 f fade or carried through the whip | opacity [0, 0.70, 0.74, …] creeping to 0.85 over 15 f (10: +1.4 %/f). 01: pops saturated, relaxes lighter over 6-9 f. Multi-part muscles staged 9-12 f apart (01 back). 04: bottom-up wipe, 90 % in 3 f |
| **Light streak sweep** (reveals fills) | white core ~3 % H, blue-white halo, extends past frame | 6-30 f | — | — | horizontal bar moving down, ease-out 44 → 28 px/f (05: y 423, 467, 511, 550, 587, 615); 02: y 15 % → 75 % in 25-30 f linear. Diagonal variant ~20° (01 hook f34-53, 20 f) |
| **Outline trace** | 3-4 px stroke in muscle colour + 10 px glow; neon double outline for glutes (01) | 15-25 f draw | — | fade 3-4 f | fill pops as the stroke closes (01 delt 720-737) |
| **Label pill + leader line** | pill h 5.8-8.2 % H, radius h/2; fill = muscle colour, black text, 2-3 px white border, 10-12 px glow (01, 10); or white pill + black text (02, 06); or dark pill + coloured outline (05). Leader 2-3 px in muscle colour from a ring dot (~1.5 % W) | dot/line 2-4 f, then pill grows from the anchor side 3-4 f | 40-120 f | fade 3-6 f | scaleX [0.60, 0.88, 0.97, 1.00] (10 measured; 01: 0.55@30 %, 0.78, 0.97, 1.00; 08: width 0.35, 0.84, 0.92, 0.97, 1.0). No overshoot. Stacked labels 20-35 f apart |
| **Status pill** (✓ green / ✕ red / keyword) | rounded rect r ≈ 8-10 px, glyph + white text, soft same-colour glow 15 px; 2-word pill ≈ 218×65 px | 2-3 f slam | 30-60 f | fade 2-3 f | scale [1.22, 1.02, 1.00] with bloom on f0 (04, 06, 07). Ghost frame before is optional (06) |
| **Exercise pill** (01) | small dark capsule ~3.6 % H, 1.5 px muscle-colour outline, coloured dot, white caps | 3-4 f, 2-6 f after the insert lands | clip length | leaves with the whip | — |
| **Floating keyword label** | white condensed caps 3-4.5 % H (up to 8 %), 2-4 px coloured underline 3-8 px under the baseline | 2-3 f fade + blur (grey → white) | 40-120 f | fade 2-3 f | second line 8-20 f later; placed in empty space opposite the figure |
| **Chapter title slam** | heavy condensed 3D-extruded caps 13-20 % H in chapter colour, lighter top face, glow; small white kicker above (2-3.5 % H) | 3-5 f | 20-100 f (consensus ~45) | zoom-through or smear-left 3-4 f | scale [1.35, 1.20, 1.08, 1.02, 1.00] + horizontal motion blur on f0-2 (01: 1.29, 1.15, 1.03, 1.00; 07: 1.36, 1.25, 1.13, 1.02, 1.00). Big variant (04): [2.3, 1.6, 1.25, 1.05, 1.0], h-blur 40 → 0 px. Drift 0.4-1 px/f while held. 09/10 slide in from the left in 2-4 f with ~6 px overshoot |
| **Number badge / tile** | rounded square in chapter colour, 3D numeral, ~9 % W | tumble / Y-spin 5-6 f | 30-60 f | whip / fly to HUD | 02, 05, 07, 10 |
| **Mystery "?" card** | portrait card (aspect 0.72), neon border in chapter colour, dark striped interior, big "?" | drop/tumble 4-7 f, stagger 2-4 f | — | Y-flip reveal 3-4 f (edge-on at midpoint), then zoom-through 6-12 f | select: scale 1.0 → 1.6 over 10 f + glow pulse (07) |
| **Stamp** (SKIPPED, CHEAT, FORGOTTEN, TEST, DON'T) | white condensed text on red #F92A4F, 3 px white border, red glow, rotated −5° (−3 … −8°) | 4 f | ~30 f | 2 f fade or explode into confetti | scale [1.8, 1.55, 1.12, 1.0], opacity [0.4, 1, 1, 1] (05) |
| **Red X** | two rounded bars #F23A52, white 4-6 px outline/inner core, red glow; ~35 % H when big | 3-4 f | 15-55 f | shrink 4 f / spin out / bars fly apart | scale [1.9, 1.45, 1.10, 1.00], rotation 20° → 0° (08, 03, 07). Optional 1-f red screen tint 12 % (02). Range: 1.3 (09) → 3.5 (07) start scale |
| **Green ✓** | #2FD07E with green bloom | 3 f | 30 f-1 s | shrink 3-4 f | scale [0.5, 1.2, 1.0] (03, 06, 09, 10); stroke-draw variant 2-6 f |
| **Warning badge** | red triangle/circle "!" + pulsing ring + red pill | 2-3 f with 2-f red full-frame tint | rings pulse every ~10 f | fade | 01 f9280, 10785 |
| **Chapter light bar** (lineup) | horizontal neon bar in chapter colour, ~10 px white core, ±35 px glow, at the muscle's height across the lineup | head shoots L → R in 14 f, ease-out | ~60 f | zoom-through | head x (fraction W): 0.29, 0.35, 0.44, 0.51, 0.57, 0.62, 0.68, 0.72, 0.76, 0.79, 0.81, 0.86, 0.90, 0.94 (01 f1648-1662; last 3 interpolated). Colourises the muscle where it passes |
| **Glow pulse / ring shockwave** | 2-3 concentric rings in muscle colour; floor-ellipse version on landings | expand 6-15 f, ease-out | — | fade 4 f | 03 floor rings ~90 px/f to frame edge in 6 f |
| **Counter "3 × 8-12"** | chrome / brushed-metal 3D numerals, coloured rim glow per chapter, SETS / REPS labels, floor reflection | first number 3-4 f (0.3 → 1.1 → 1.0), "×" 2 f, second number slams 1.6 → 1.0 in 3 f with white flash; or slot roll 8 → 12 ~3 f per tick | 45-60 f | fly up-left 6-8 f or drop out | spring variant (10 "12"): 1.31, 1.29, 1.11, 0.98, 0.93, 0.94, 0.96, 0.98, 1.00. Glint sweeps ~30 f after landing |
| **Rep counter / gauge** | vertical glass tube, ~12 segments (05, 07); or flip-counter tile (06) | rise 4 f | fills per rep (real time or ~4 f/rep fast-forward) | turns green 4 f + "SET DONE" pill on success; red glow from rep 10; red blinking border (6 f period) at failure | — |
| **Timer dial / ring** | 03: dark disc, white ticks, cyan numeral, Ø 38 % H; 09: green ring 10-15 % H | 03: 5 f from a point (0, .35, .65, .90, 1.0); 09: 0 → 1.15 → 1.0 in 3-4 f | numeral ticks every 30 f (real seconds) with 2 f pop; arc depletes in real time | shrink to point 3-4 f | — |
| **Tempo bar** | 3 segments UP / SQUEEZE (PAUSE) / DOWN SLOWLY, ~37 % W, y ≈ 90 % H; active = chapter colour, done #8B8D96, upcoming #171F31 | — | follows the rep | — | 04, 05, 10 |
| **Top-left progress HUD** | dark rounded container #0A0C12, 1 px grey outline, x 1-31 % W, y 1-10 % H; active pill ~200×42 px (15.7 % W × 5.8 % H) "N NAME" in chapter colour; done = number square + 14 px green ✓ badge; future = dark square grey "?"; mystery slot = purple "?" | 2 f wipe-in | persistent through chapters | hidden during title cards, promo, 3D sequences | swap: old pill collapses on the same frame; new pill wipes open over 3 f (width 78 → 153 → 241 px), 2 f before the title slam (04). Variants: 06 "THE PLAN" 3×3 grid HUD; 07 triangle badge; 09 chip with arm icon |
| **Plan grid** (06) | 760×510 px panel, rounded 20 px, rows in chapter colours, mini version 250×165 px top-left | icons fly from the chest into cells 6-8 f with trails | whole video | tilt + blur exit | recap: rows light one after another; sparkle cursor ~40 f per row |
| **Mystery box / pedestal** | 02 purple neon "?" box grows from a HUD badge; 09 three numbered pedestals with sheet-covered exhibits and coloured spotlights | drop 5 f with squash + ring ripple ~8 f | — | sheet yanked up-right 5-6 f / box spins and becomes the number | — |
| **Comparison layouts** | balance scale (01, 04), two glass meters (02 BICEPS vs BRACHIALIS), two-figure split with white divider growing 4 f (09), pedestals (07), horizontal bars (07) | blocks drop 4-6 f; beam tilts ease-out ~20 f; meter fills ease-out ~19 f | — | — | — |
| **Split-word → numeral** (01) | word in chapter colour + chrome remainder; prefix flashes into a gold 3D numeral with "N HEADS" | split at +40 f, flash 5-7 f | 50 f | shrink 4-5 f | BI → 2, TRI → 3, QUAD → 4 |
| **Arrows / ROM arcs** | 4-6 px stroke + glow in muscle colour (green = do); double-headed for WIDER / THICKER | draw 5-25 f ease-out (straight ~5 f, curved 10-30 f) | loop/hold | fade 3-4 f | travelling dot along a dotted arc at eccentric speed 30-50 f (07) |
| **Speech bubble** (CTA) | dark or white-outlined bubble from a fingertip ring, typing dots, text cycling muscle names in colour | pop 3-6 f; dots ~13-25 f; words type ~6-7 f each or names cycle 1-2 f each | ~16 f on the final "?" | zoom-through | 01, 05, 06, 07 |
| **SUBSCRIBE button** | white glossy or silver 3D button (red in 04), cursor | slide/grow 3 f; cursor glides 7-12 f; click: dip 2-3 f + white ring burst + sparkles; turns grey "subscribed" | ~20-30 f | slide out 5-6 f | 06, 07, 08, 09 |
| **Typewriter text** | app name, UI rows | ~1 char/f (2 chars/f in 03; 2.5 f/char for warnings in 09) | — | — | — |
| **Particles** | gold/white sparkles on reveals, red/white debris on impacts, green bursts on success/level-up, orange embers for "burning" | 10-30 f | — | — | — |
| **Desaturation state** | figure greyscale + dimmed to ~50-60 % luma = "wrong form" / "not yet" | 1 f | — | ramps back ~17 f | 02, 03, 05, 10 |

---

## 7. Typography

| role | font (closest Google Font) | size | position | colour / effects |
|---|---|---|---|---|
| **Hook captions** | **Anton** (7 of 10; Bebas Neue Bold alternative per 01) | cap height **6.8 % H** (6.3-8.1; median 6.75) | baseline **92.3 % H** (92.1-93.2); centred pre-laid line, max width ~62-80 % W; 01 and 05 anchor phrases left to clear the subject | fill #FCFBFD; thin dark edge ~2 px (#0A0A0C) + soft drop shadow (3 px offset, 4-6 px blur, 50-70 % black). 02, 05, 07 use shadow only, 06, 08 a 3-4 px stroke |
| Words per chunk | — | 3-7 (mean ≈ 5); one line only (08 allows 2) | — | — |
| **Highlight words** | same | same | same | 1-2 payload words per chunk. Negation / rival → red #F94942; benefit / payoff → green #2FD07E (05, 08, 10) or yellow #F9CC4A (01); hero muscle / concept → its colour (blue #4CA5F6 02, 04; cyan #8CDCFC 03); mystery → purple #A47AF5 (02, 04); named muscle or count → that chapter's colour (05, 10). Function words always white |
| Floating keyword labels | Anton / Bebas Neue | cap 3-4.5 % H (up to 8 %) | beside the subject, opposite side, top-left / top-right free space | white; 2-4 px coloured underline; second line in green for the action word |
| Lead-in kicker ("THEIR JOB", "FIX 1", "SPOT 1") | Oswald 500 / Bebas, tracked +100…+300 | cap 2-3.5 % H | above the title or label | grey-white #C4C5C8 |
| Pills | Anton / Bebas | text cap ≈ 3 % H in a 5.3-8.2 % H pill | — | black on muscle colour / white; white on red / green |
| Chapter titles | Anton, 3D extruded + bevel | cap 13-20 % H (consensus 16 %), width up to 92 % W (04) | top-centre or centre-left (partly behind the figure in 09) | chapter colour face, darker extrusion, coloured bloom, optional underline 0.6 % H |
| Chrome titles / numerals | Anton, silver gradient (#E4E6EA face → #7A7C80) + white rim light | exercise names 4-14 % H; numerals 19-60 % H | — | coloured unit word (REPS in chapter colour) |
| Big hero numbers (08) | Anton, green #19E182 | cap ~19.5 % H | top-right | scale-in 5-6 f |
| App / end card | Poppins SemiBold (or Inter) | name ~4-5.5 % H; sub-line ~2.8 % H | — | white; sub-line 70 % white |
| Handwritten accents | Permanent Marker | — | checklists, log cards | white |

Rules: all caps everywhere except app UI. Words pop in place; never re-centre or scroll. Captions only for the hook (plus 1-4 dramatic beats max).

---

## 8. Colour system

### 8.1 Background
| item | consensus | notes |
|---|---|---|
| Base | **#000001** at every corner, every shot | all 10 |
| Radial glow colour (centre) | **#18223A** | 01 #161E30-#1A2236 · 02 #131C2F-#16213A · 04 #0A1326-#142236 · 05 #111A2F · 06 #2F3850 · 07 #0F182A-#273048 · 08 #3A4560 (full body, brightest) · 09 #0C1628 · 10 #1B2537 |
| Glow shape | ellipse, taller than wide (ry ≈ 1.3 × rx), centred on the subject's head/torso (x subject, y ≈ 0.38-0.40 H) | — |
| Glow falloff | gaussian; mid-step #0A1326 at ~0.12 W from the figure edge; black (#000001) at r ≈ 0.30-0.35 W horizontally | 10: #1B2537 at edge → #0A1326 +160 px → #000919 +320 px → black +440 px |
| Variants | lineup scenes darker and tinted by the active chapter colour (01 #100521 purple wash); top white/grey spotlight cone (03 main look, 02 SL scenes, pedestals); coloured diagonal light shafts per chapter (09: #0A3860 / #5A4106 / #381762); mirror/reflective floor at ~40 % (03, stage scenes) | 03 is the outlier: pure black stage + top spotlight (#202226) + glossy mirror floor |
| Guide lines | faint horizontal 1 px white lines at 15-25 % opacity across lineups / HUD shots | 01 |

### 8.2 Character tones (reference; apply to OUR character)
| item | value |
|---|---|
| Skin fill | #DBD9DD (range #D8D6D9-#E6E8EC); highlight #F0EEF1; hatching mid-tone #A6A5A9-#B2AFB3 |
| Ink lines | near-black #0A0A10 (some navy #0F1B31); 1.5-3 px contours, ~1 px hatching at 718p (0.2-0.4 % H) |
| Hair | solid black #040408 |
| The single saturated base colour | their shorts green #016230. **Ours: pick our own single accent garment colour; it must not compete with the muscle palette** (avoid blue, gold, red, purple, green #2FD07E) |
| "Wrong" state | whole figure desaturated + 50-60 % luma |
| Anatomy close-ups | skin desaturated to #B7B5B9 so fills pop (05) |

### 8.3 Muscle colour map
The channel reuses a **chapter triad**: chapter 1 is blue in 6 of 6 multi-part videos (04, 05, 06, 07, 09, 10); chapters 2/3 are gold or red / purple. Per-muscle colours disagree across videos where a muscle appears in different roles (noted).

| muscle | consensus accent (pill/title) | fill on skin (60-80 %) | sources / disagreements |
|---|---|---|---|
| Brachialis | blue #4CA5F6 | #93C4F4 | 02, 05, 09 agree |
| Lats / back | blue #4BA6F8 | #84B4ED | 01, 04, 08 agree (02 teal) |
| Side delt | blue #4AA5F6 | #A8D0FA | 10 (08 uses gold) |
| Front delt | gold #FAC23E | #F4CC9F | 10 |
| Rear delt | purple #A47BF5 | #BBA2F6 | 10 |
| Shoulders (whole) | lavender #AE8AF6 | #B59BE5 | 01 only |
| Biceps | red #F94942 | #F88F8B | 02, 05 (01 uses gold #E4BB4A; 09's "lower biceps" purple) |
| Triceps | gold #F5C23F | #F9E09E | 02, 04 (amber), 05, 09 agree (01 orange #E5803A) |
| Forearms | — no consensus — | — | 01 pink #DF7FA6 · 02 lavender · 07 per group blue/peach/lavender · 08 teal #3FF0D0 |
| Chest | red #F5534B | #F39891 | 01, 06 (middle) agree |
| Upper chest | gold #F5C357 | #F4CC9F | 06 gold, 08 orange #F08A3C |
| Lower chest | blue #49A6FB | #B3D4F9 | 06 |
| Abs | — no consensus — | — | 01 cyan #56B1CA / fill #89E7F4 · 08 pink #FB6EB3 / fill #F3BDD9 |
| Glutes | magenta #E77CA5 (neon outline) | outline only | 01 |
| Quads | indigo #8B8AD6 | #AFB5F9 | 01 |
| Hamstrings | amber #E0A34E | #F5D199 | 01 |
| Calves | crimson #DB5D75 | #F6A6B3 | 01 |
| Traps / upper back | teal #54D2C6 | #A5EFE7 | 04, 10 (04 also amber traps) |
| Teres major | purple #AC7AFA | — | 04 |
| Neck | purple #BB8DFC | #D6C1EC | 08 |

Rule for the builder: within one video, **one colour per muscle/chapter, used on every element** (fill, pill, title, HUD slot, counter rim, caption highlight, recap row). Never reuse the good-green or bad-red as a muscle colour.

### 8.4 Semantic colours
| meaning | consensus | range |
|---|---|---|
| Good / correct / do / progress | **#2FD07E** | #2CD17D, #30D07E, #31D17F, #2FD27D; arrows brighter #35F08C; meter #6EE8AC |
| Bad / mistake / don't | **#F23A52** | #EE2C4E, #F43454, #F9294C, #FA2A4D, #F03B56, #FF4060; card body #C0173E |
| Time / system / info | cyan **#94DCF4** (03) / HUD blue #49A6FB (02) | — |
| Neutral UI | white #FCFBFD, grey #8B8D96, HUD glass #0A0C12 | — |
| Mystery | purple #9B70ED | 02, 04 |
| Effort / burn / warning | orange #FF8A2A (#FF772E, #F9762F) | — |
| Accent gold (crowns, ? cards, pedestals) | #E8B33A | — |
| App / promo | lime #72F03E | #6CEC2C-#7CFC3A |

### 8.5 Glow & grain
Every graphic carries an outer glow in its own colour (10-30 px; neon bars ±35 px; big title blooms up to ~40 % W ellipse at ~30 % opacity). Additive white bloom flashes on slams (2-3 f). No film grain, no chromatic aberration (except the rare glitch transition).

---

## 9. Character & assets

### 9.1 How the figure is made
| method | where | how often |
|---|---|---|
| **Still illustration + virtual camera** | all anatomy holds, explanations, CTA | ~70-80 % of screen time in 01, 03, 05, 06, 08, 09, 10 |
| **Short animated rep loops** (AI image-to-video look: 1-2 reps, 25-60 f per rep, natural deformation, no visible pivots) | exercise demos | 01 inserts 20-65 f behind every whip; 05, 07, 09 loops; 04 loops on every 2D character shot; 02 animates the figure almost everywhere |
| **Pose-swap smears** (2-3 key poses with 1-2 blurred in-betweens, 4-9 f) | cheap reps, flex, arm up | 05, 06 (06 relies on this), 09 |
| **Morph / cross-dissolve** between body versions (slim ↔ muscular) under a white flash | transformations | 06, 08, 10 |
| **3D renders** (translucent anatomy, x-ray skeleton, chrome props, glass panels, pedestals, phone) | mechanism explanations, numbers, props | heavy in 02, 04, 07; light elsewhere |

No puppet rigs are visible, and no idle breathing loops anywhere: holds are static frames plus camera drift.

### 9.2 Pose list (build these for OUR character)
Front relaxed (hero, used most), front hands-on-hips, front lat flare, front double-biceps, front holding phone, front pointing at camera, front raising 3 fingers, front waving; side profile both directions (torso and full body); back relaxed; back with arm overhead; 3-figure lineup (front/side/back); chest ECU; upper-arm side/rear close-ups; forearm palm up/down/fist; thighs front/back; lower legs rear; plus one pose per exercise taught (top and bottom of the rep, or a 1-2-rep clip).

### 9.3 Props
Dumbbells (hex), barbell, flat/incline bench, cable stack + rope/bar, pull-up bar, dip bars, chair, towel, backpack + books (the universal home swap), phone with app UI, balance scale, calendar / tear-off pages, stopwatch, 3D chrome numerals, glass meters, pedestals, mystery cards.

### 9.4 Muscle isolation
A pre-drawn mask per muscle, filled with a semi-transparent flat colour (60-80 %) over the untouched greyscale art so the ink hatching shows through; optionally an outline trace first, a ring/target icon, or a coloured outer glow. For deep or hidden muscles the rest of the body goes grey (x-ray look, 01) or translucent (3D, 02, 04). Never recolour the base art itself.

---

## 10. Audio

| item | consensus | range / notes |
|---|---|---|
| VO level | median −20 dBFS (per-frame), p75 −15, p95 −12.5, peaks −8…−10 | identical across all 10 (−19.9 … −20.5 median) |
| Music bed | none audible, or ≤ −35…−40 dB (≥ 15-20 dB under VO) | 03 has none (21.8 % of frames < −40 dB); others 5-7 % of frames < −40 dB, suggesting a very quiet bed or room tone |
| Onsets | 1.8-2.1 per s (VO syllable rate) | SFX can't be separated by level alone |
| Caption sync | word pops on the syllable onset, median 0 f (0-2 f early) | 01, 04, 07, 09, 10 measured |
| Whoosh on whips | quiet; peak at the blur peak or 2-4 f after whip start | no transition window rises above −23 dB (04) |
| Impacts | on title slams, X slams, number slams, card flips, flashes: frame 0 to +3 f of the visual | 03, 05, 07, 09, 10 |
| UI ticks / pops | on pills, checks, timer ticks: +0 to +1 f | 07: 76 % of pops have an onset within ±4 f |
| Silence drops | 6-20 f of true digital silence (≈ −90…−100 dB) at the hook → body boundary; 3-14 f before some section changes; one 0.8 s pause before a twist line (07) | 01, 02, 03, 04, 09, 10 |
| End | end card mostly quiet; fade to silence over the last 10 f-2 s | 07, 08, 10 |

Recipe: dry, loud, continuous VO; cut in its breaths; whoosh 8-12 dB under the VO on every whip; short impact on every slam; soft UI tick on every pill; optional bed ≥ 20 dB under VO; mute everything for 6-20 f right after the hook.

---

## 11. What correlates with views (n = 10, one channel: indicative only)

Spearman ρ against view count, computed from the breakdown numbers:

| metric | ρ | read |
|---|---|---|
| Number of chapters / list items | **+0.86** | top 4 have 5-11 items (01 11, 02 5, 03 6, 04 5); bottom 6 have 3-4 |
| Duration | **+0.59** | top 4 are 411-438 s; bottom 6 are 261-366 s (same driver as item count) |
| Mid-roll position | +0.36 | weak |
| Event interval, first-30-s cut rate, hook caption length, shot median, luma | −0.10 … +0.26 | **no signal**: every video already meets the house pacing |

Qualitative differences between the top 2 (01, 02) and the bottom 3 (08, 09, 10):
1. **Titles are curiosity / identity statements, not "How to"**: 01 "Every Muscle Group Explained", 02 "The Hidden Muscle That…", 03 "You Need to Start…"; versus "How to…" for 04-08 and 10.
2. **The open loop is a concrete fact the viewer wants to guess** ("the biggest muscle is not the one you'd guess", "one doesn't even look like an arm exercise"), kept visible in the HUD as a gold / purple "?" and paid off at **63-65 % of runtime** with a celebration (01: 45-f card flip + gold flash + crown). Bottom videos pay off earlier (09 ~32 %) or only at the end (10 92 %).
3. **Both top videos animate the exercises for real** (01 image-to-video inserts behind every whip; 02 animated figure throughout). 06 (pose swaps only) is mid-ranked; 10 (puppet-like) is last. Weak evidence.
4. **Collection payoff:** 01's colour-coded lineup fills up chapter by chapter and ends fully coloured (hook triplet replayed). 02's HUD fills to 5 slots.
5. Both open on the figure with a light-streak sweep revealing the first colour within 1.5 s (06 does too).

Caveat: views also depend on topic demand, posting date and algorithm luck, none of which these breakdowns measure. Treat item count / duration as "give the viewer more items" rather than "make it longer".

---

## 12. Top 15 rules for a remake (ranked by impact)

1. **Curiosity-first hook in ≤ 19 s:** claim → problem (rival word in red) → "N parts" mechanism → numbered promise → an open loop about a specific fact, paid off at ~60-65 % of runtime. Title it as a curiosity statement, not "How to…".
2. **More items:** 5+ chapters (list items) when the topic allows; each chapter 35-70 s with the same template (§2.4).
3. **One colour per muscle/chapter, used on every element** (fill, pill, title, HUD slot, counter, caption word, recap row); chapter 1 = blue #4CA5F6; green #2FD07E = do, red #F23A52 = don't, never reused for muscles.
4. **A new visual event every ≤ 15 f (median 12 f), never > 45 f static.** Long shots are fine if the overlay track keeps this rhythm.
5. **Pure black #000001 + navy radial glow (#18223A centre, black by r ≈ 0.33 W) + greyscale ink figure.** Colour lives only in overlays. Use OUR character design.
6. **Hook captions only:** Anton, cap 6.8 % H, baseline 92.3 % H, centred pre-laid line, 3-7 words, 2-frame pop (1.12 / 50 % → 1.0 / 100 %) on the syllable onset, 1-2 coloured payload words.
7. **Horizontal whip-pan as the default transition** (10 f: offsets −0.01, −0.04, −0.12, −0.28 | +0.38, +0.23, +0.13, +0.06, +0.02, 0 of W, blur peaking at 9 % W) placed in the VO breath; the next phrase starts 2-8 f after landing.
8. **Camera never still:** easeInOutSine push ×1.25 over 45 f on every explanation hold, linear drift +0.1-0.3 %/f otherwise, ×1.45 snap push in 8 f on the "problem" line.
9. **Muscle fill choreography:** light streak sweeps (6-30 f) → fill snaps to 70 % in 1-2 f and creeps to 85 % → leader line 2-4 f → pill grows scaleX 0.60 / 0.88 / 0.97 / 1.0 → hold 40-120 f → fade 3 f.
10. **Persistent top-left progress HUD** with numbered slots, ✓ on completion and a "?" mystery slot; hide it during title cards and the promo.
11. **Chapter title slam** in 4-5 f (1.35 → 1.0 with motion blur, impact SFX on landing), plate dimmed to 50 %, exit by zoom-through into the muscle within ~66 f.
12. **Show the exercise moving:** 1-2-rep animated loops (25-60 f per rep) with ROM arcs / tempo bar, not just a still pose.
13. **Slam physics for verdicts:** status pills 1.22 → 1.0 (2 f), red X 1.9 → 1.0 with 20° → 0° rotation (3-4 f), stamps 1.8 → 1.0 at −5°, ✓ 0.5 → 1.2 → 1.0 (3 f), chrome "3 × 8-12" dose card per exercise.
14. **Structure the money moments:** mid-roll app promo at ~50 % (≈ 13 s, same visual language), recap that lights the colour code in order, comment-bait question built from the colour code, 146-f end card, no fade.
15. **Audio:** dry VO at −20 dB median, no or very quiet bed, whoosh on whips, impact on slams (0-3 f), UI tick on pills, and 6-20 f of true silence right after the hook.

---

## Open decisions for the builder (the breakdowns disagree)
- **Caption stroke:** thin 2 px edge + shadow (01, 03, 04, 09) vs shadow only (02, 05, 07) vs 3-4 px stroke (06, 08). Spec picks 2 px + shadow.
- **Caption alignment:** centred pre-laid line (8 videos) vs left-anchored per phrase to clear the subject (01, 05).
- **Pop style:** 2-f scale pop (8 videos) vs 3-f scale (07) vs fade-only (09).
- **Per-muscle colours** for biceps (red vs gold), side delts (blue vs gold), forearms and abs (no consensus). Spec ships a chapter triad plus a default map; override per video.
- **Background variant:** navy-glow void (9 videos) vs spotlight + mirror floor (03).
- **Animation budget:** AI image-to-video loops (01, 02, 05, 07, 09) vs 2-pose swaps (06) vs mostly 3D renders (02, 04, 07).
- **Whip length:** 6-8 f (01, 03) vs 10-12 f (04, 07, 09). Spec uses 10 f.
- **Whoosh loudness:** audible (01, 07) vs at or below the room floor (04, 08, 10).
