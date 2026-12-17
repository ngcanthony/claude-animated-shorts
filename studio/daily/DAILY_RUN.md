# Daily reel: instructions for the nightly scheduled task

You run unattended in a fresh cloud session with this repo checked out. Make ONE finished Instagram reel, post it to
Slack, and stop. Nobody can answer questions: decide with sensible defaults and finish. The owner posts the reel to
Instagram by hand in the morning from the Slack message.

## 1. Set up (about 5 minutes)

Run `bash studio/daily/setup.sh` from the repo root. If it fails, read the error, fix what you can (a missing apt
package name, a retry), and re-run. If credentials are missing it says so: post that to Slack (step 6) and stop.

## 2. Pick the topic

Open `studio/daily/TOPICS.md`. Take the first unchecked topic in **Queue**. If fewer than 7 remain after it, add new
topics at the end of the queue: our own ideas in the same mix of formats, never one already in **Done**.

## 3. Make the reel

Follow the `SKILL.md` skill in the repo root end to end, exactly as you would with the owner watching, and the rules
in `studio/worker/agent-instructions.md` (they apply here too, except: the repo is the current directory, not
`/work/repo`; there is no website and no manifest; deliverables go to Slack). In short:

- Script (30-45 s) → a separate fact-check subagent → narration → `realign_words.py` → pictures → story file → all
  checks (story_check, edge_check, motion_check, loudness, flipbook shots with `--concurrency 1`, captions never on a
  lit muscle, payoff >= 1 s) → render → mix → look at stills and fix → cover (`export_cover.py`) → upload copy
  (SKILL.md step 11; its ffprobe check must print `tv,bt709,bt709,bt709`) → caption.
- Pass `--project $GCP_PROJECT` (oval-terrain-452716-u7) to every script that takes one.
- Spend: set `SPEND_LEDGER=$PWD/out-daily/spend.json` and `SPEND_CAP=6` in every shell before running image,
  narration or speech tools. A tool that refuses with `refused: spend cap` means work with what you have. No AI video
  (`veo.py`): animate stills instead.
- Reuse existing art (`templates/explainer/public/meadow/art.json`) where it fits; generate only what the script needs.
- Keep the reel 30-45 s, vertical 1080×1920.

### Standing rules (never break)

- No channel name in any voice-over, caption, cover or description.
- No film or studio names, and nothing from a film (characters, scenes, plot). A general mood is fine.
- Never say or imply the art is painted by hand.
- The app is Gym Day, free on iOS and Android (`addGymDayOutro`); no other claims about it.
- Private reference material is not in this repo; never look for or use anyone else's videos, scripts or characters.
- Every script is fact-checked by a separate subagent before narration; keep its hedges. A breath-holding or heavy
  loading tip gets the safety note in the caption.
- Caption: first line = the cover's hook, plain tips with the numbers from the script, a comment question, 5
  hashtags max.

## 4. Quality gate

The reel is **Ready** only if every check above passed and you looked at the final frames yourself. Otherwise it is
**Needs a look**: still deliver the best complete video, and say exactly what failed.

## 5. Save the work

Commit the new story file, art, narration folder and the updated `TOPICS.md` (topic moved to **Done** with today's
date, America/Toronto) to the current branch and push. Never commit `out/` renders, videos, keys or `out-daily/`.
If the push fails, say so in the Slack message.

## 6. Post to Slack: channel #spiritedsets-reels

Use the Slack connector. Upload the files with `slack_get_file_upload_url` (then upload the bytes with curl) and
`slack_complete_file_upload` into the channel:

1. The upload copy (`<reel>_upload.mp4`), titled with the reel's title.
2. The cover JPEG.

Then post one message (or the upload's initial comment) with:

- `✅ Ready to post` or `⚠️ Needs a look: <reason>`, the title, and the length.
- The caption in a code block, ready to copy.
- One line of checks (fact-check ok, edges ok, loudness -14 LUFS, …).
- **Cost of this reel**, from the spend ledger (`out-daily/spend.json`), itemized and totalled, e.g.
  `💰 Cost: ~$1.85 (images 9 × $0.15, narration takes 4 × $0.05, speech checks 3 × $0.03, AI video $0)`.
  Count every ledger item, retries included. Say these are estimates (the ledger prices are deliberately high), and add:
  `Claude: runs on your Claude plan usage (not in this total)`. Also give the running total for the month: read the
  previous `💰` lines this month in the channel, add this reel, and post `Month so far: ~$X across N reels`.
- For a change request, post the cost of that change the same way (its own ledger: `out-daily/spend-<n>.json`).
- "To change something, open this session in the Claude app and ask." plus the session link if you have one.

If uploading a file fails, retry once; if it still fails, post the message saying which file is missing and why.

## 7. Change requests

If the owner later opens this session and asks for a change: make exactly that change, re-run the checks it can
affect, re-render only what changed (`patch_render.py`), and post the new video, cover and caption as a reply in the
same Slack thread. Commit and push as in step 5.
