# Reel Studio

A private website where an editor types an idea for a gym-tip reel and gets back a finished video (script,
narration, pictures, animation, cover and caption), then asks for changes. Claude does the work by following this
repo's skill (`SKILL.md`), the same way it would in a Claude Code session, but on its own in Google Cloud.

The design contract is `studio/DESIGN.md`.

```
 Editor (browser, Google sign-in)
   │
   ▼
 Website: Next.js on Vercel (studio/web)
   │   reads/writes ──► Firestore: reels, runs, progress events
   │   signed links ──► Cloud Storage bucket: videos, covers, saved workspaces (private)
   │   starts a run ──► Cloud Run Job "reel-worker" (env REEL_ID, RUN_ID)
   │                        │
   │                        ▼
   │              Worker container (studio/worker): Node 24, Python, ffmpeg, gcloud,
   │              Chrome for Remotion, this repo. Runs Claude (Agent SDK) with the skill,
   │              writes progress to Firestore, uploads the video and cover to the bucket.
   ▼
 Editor watches progress live, plays and downloads the video, asks for a change.
```

## One-time setup

Do these in order. You need: a Google Cloud project with billing, the `gcloud` CLI logged in as an owner
(`gcloud auth login`), an Anthropic API key, a Gemini API key, and a Vercel account.

1. **Google Cloud resources.** From the repo root:

   ```
   studio/infra/setup.sh MY_PROJECT us-central1
   ```

   It turns on the APIs, creates the Firestore database, the private bucket (`MY_PROJECT-reels`), the image
   registry, two service accounts (`reel-worker` for the job, `reel-web` for the website) with only the roles they
   need, and lets Cloud Build push images. It is safe to run again.

2. **Secrets.** The same script asks for the Anthropic and Gemini keys (typing is hidden) and stores them in
   Secret Manager as `anthropic-api-key` and `gemini-api-key`. Only the worker can read them. To change a key
   later, run the script again and answer `y`.

3. **Deploy the worker.**

   ```
   studio/infra/deploy-worker.sh MY_PROJECT us-central1
   ```

   It checks that no private reference material would be uploaded, builds the image with Cloud Build (10-20
   minutes the first time) and creates or updates the Cloud Run Job `reel-worker` (4 CPU, 16 GiB, 4 h limit, no
   retries). Run it again whenever the skill, templates or worker change.

4. **Google sign-in (OAuth client).** In the Google Cloud console: *APIs & Services → OAuth consent screen*
   (type *Internal* if you use Google Workspace, otherwise *External* and add the editors as test users), then
   *Credentials → Create credentials → OAuth client ID → Web application*. Add the redirect URI
   `https://<your-vercel-domain>/api/auth/callback/google` (and `http://localhost:3000/api/auth/callback/google`
   for local work). Keep the client ID and secret for the next step.

5. **Vercel project.** Import this repo in Vercel and set **Root Directory** to `studio/web`. Add these
   environment variables (Production):

   | Variable | Value |
   |---|---|
   | `AUTH_SECRET` | a random string: `openssl rand -base64 32` |
   | `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | from step 4 |
   | `ALLOWED_EMAILS` | comma-separated editor emails |
   | `GCP_PROJECT` | `MY_PROJECT` |
   | `GCP_REGION` | `us-central1` |
   | `WORKER_JOB` | `reel-worker` |
   | `GCS_BUCKET` | `MY_PROJECT-reels` |
   | `GCP_SA_KEY_B64` | the website's key, see below |
   | `REEL_CAP_USD` | `25` |

   The key for `GCP_SA_KEY_B64` (setup.sh prints these commands too):

   ```
   gcloud iam service-accounts keys create reel-web-key.json --iam-account=reel-web@MY_PROJECT.iam.gserviceaccount.com
   base64 < reel-web-key.json | tr -d '\n'     # paste the output into Vercel
   rm reel-web-key.json
   ```

   Then deploy.

6. **Editors.** Add each editor's Google email to `ALLOWED_EMAILS` and redeploy the website. Anyone else who
   signs in is turned away.

## Costs and the $25 cap

Every reel has a hard cap of **$25**, counting the first video and all its revisions together. It covers Claude
(the Agent SDK reports its own cost) and the paid tools the scripts call: image generation, narration
(Gemini TTS / Cloud TTS), speech-to-text, and AI video clips (Veo). The tools write an estimate to a spend ledger
before each paid call and refuse when a run's tool allowance is used up; the agent then carries on with what it
has. The estimates are deliberately high, so real bills are usually lower.

How one run's budget is split: `remaining = $25 - spent so far`. Tools get `min($8, 35% of remaining)`, Claude gets
the rest minus $0.50 headroom. A run is refused when less than $1 is left. The reel page shows `spent / cap`.

Google Cloud costs besides the cap: the Cloud Run Job (4 CPU / 16 GiB, billed only while a run is going, usually
well under $1 per run), storage for videos and saved workspaces (cents per month), Cloud Build minutes when you
deploy. Vercel's free tier is enough for a few editors.

## Watching a run

The reel page shows the progress log live. For the full log (including errors the page does not show):

```
gcloud run jobs executions list --job reel-worker --region us-central1 --project MY_PROJECT
gcloud logging read 'resource.type="cloud_run_job" AND resource.labels.job_name="reel-worker"' \
  --project MY_PROJECT --freshness 1h --order asc --format 'value(textPayload,jsonPayload.msg)'
```

or open *Cloud Run → Jobs → reel-worker → Executions* in the console and click an execution's *Logs*. Each run
stores its execution name on the run, so the website can link to it.

To try the worker locally without any cloud or API calls: `cd studio/worker && npm install && npm test` (a dry
run with a fake agent and a local file store).

## Troubleshooting

- **A run says "budget used up".** The reel has spent close to $25. Start a new reel, or raise `REEL_CAP_USD`
  (affects new reels) or the reel's `capUsd` field in Firestore.
- **A run fails in seconds with an Anthropic error.** Check the `anthropic-api-key` secret (run setup.sh again to
  replace it) and the account's credit.
- **Pictures fail / "refused: spend cap".** The run's tool allowance is used up; the agent works with what it has.
  If image generation fails with an auth error, replace the `gemini-api-key` secret.
- **Narration or speech-to-text fails with a permission or quota error.** The worker's service account needs
  `roles/serviceusage.serviceUsageConsumer` and the Text-to-Speech / Speech-to-Text APIs on; run setup.sh again.
- **The website cannot start a job (403).** The `reel-web` account needs `roles/run.developer` and
  `roles/iam.serviceAccountUser` on `reel-worker`; run setup.sh again. Also check `GCP_REGION` and `WORKER_JOB`.
- **Videos do not play (signed URL error).** Check `GCP_SA_KEY_B64` is the base64 of the whole JSON key, on one
  line, and that the bucket name matches `GCS_BUCKET`.
- **Cannot create a key for `reel-web`.** Your organisation may block service-account keys (policy
  `iam.disableServiceAccountKeyCreation`); ask the org admin for an exception for this project.
- **Cloud Build fails to push the image.** setup.sh step 8 grants the Cloud Build account access to the registry;
  if your project uses a custom Cloud Build service account, give it `roles/artifactregistry.writer`.
- **A run is stuck as "running".** The job has a 4 h limit; the worker stops the agent at about 3 h 45 min to save
  its work. If an execution was killed outright (out of memory, deleted), clear `activeRunId` on the reel in the
  Firestore console and mark the run `failed`.
- **Out of memory.** Cloud Run's disk lives in memory: the repo copy, renders and the 16 GiB limit share it. Large
  renders with high `--concurrency` can push it over; raise `--memory` in deploy-worker.sh (up to 32Gi with 8 CPU).

## Private material

Reference videos, frames, covers and notes about them never leave this machine: the root `.gcloudignore` and
`.dockerignore` exclude `references/explainer/breakdowns/`, `references/ghibli/`, any video under `references/`,
`.git`, `node_modules`, `studio/web`, render output and stray images at the repo root, and deploy-worker.sh refuses
to upload if any of them would be sent.
