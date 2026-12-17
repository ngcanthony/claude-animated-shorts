# Reel Studio: design contract

A website where an editor types an idea and gets a finished reel (script, narration, pictures, animation, cover,
caption), then asks for changes. The work is done by Claude (Claude Agent SDK) following this repo's skill
(`SKILL.md`), exactly as in an interactive Claude Code session, but unattended.

Decisions (from the owner): worker on **Google Cloud Run Jobs**, **fully automatic** (no approval stops),
**$25 cap per reel** (Claude + narration + images + AI video, revisions included), **Google sign-in with an email
allow-list**. Model: `claude-opus-5-5`.

```
 Editor ── Next.js on Vercel (studio/web) ──┬── Firestore  (reels, runs, events)  ◄── worker writes progress
                                            ├── Cloud Storage (videos, covers, workspaces) ◄── worker uploads
                                            └── Cloud Run Jobs API: run "reel-worker" with env REEL_ID, RUN_ID
                                                     │
                                  Cloud Run Job container (studio/worker): Node 24 + Python 3.11 + ffmpeg +
                                  gcloud + Chrome headless shell + this repo; runs the Agent SDK query()
```

## 1. Firestore (native mode, default database)

`reels/{reelId}` (reelId = 12-char lowercase id):

```ts
type ReelStatus = "queued" | "running" | "done" | "failed";
type Reel = {
  id: string;
  title: string;                 // first 80 chars of the first prompt until the agent sets a real title
  ownerEmail: string;
  createdAt: number; updatedAt: number;   // ms since epoch
  status: ReelStatus;            // status of the latest run
  phase: string | null;          // latest "PHASE:" line from the agent, e.g. "Script", "Narration", "Rendering"
  capUsd: number;                // 25 (env REEL_CAP_USD on the web side)
  spentUsd: number;              // claude + external, all runs so far (worker updates live and at the end)
  spent: { claude: number; external: number };
  sessionId: string | null;      // Agent SDK session id, for resume on revisions
  activeRunId: string | null;    // set while a run is queued/running; a reel has at most one active run
  runs: Run[];                   // append-only
  versions: Version[];           // append-only; latest = last
  script: string | null;         // latest narration script text (from the manifest)
  caption: string | null;        // latest Instagram caption (from the manifest)
};
type Run = {
  id: string;                    // 10-char id
  kind: "create" | "revise";
  prompt: string;                // editor's text
  by: string;                    // editor email
  status: "queued" | "running" | "done" | "failed";
  createdAt: number; startedAt: number | null; endedAt: number | null;
  costUsd: number | null;        // claude + external for this run
  execution: string | null;      // Cloud Run execution name (for links/debugging)
  error: string | null;
};
type Version = {
  n: number;                     // 1, 2, ...
  runId: string;
  createdAt: number;
  video: string;                 // GCS object path, e.g. "reels/<id>/v1/video.mp4"
  uploadVideo: string | null;    // "reels/<id>/v1/upload.mp4" (Instagram upload copy)
  cover: string | null;          // "reels/<id>/v1/cover.jpg"
  notes: string | null;          // agent's short summary of what changed
};
```

`reels/{reelId}/events/{autoId}`:

```ts
type ReelEvent = {
  ts: number;                    // ms since epoch (order by ts)
  runId: string;
  type: "status" | "phase" | "say" | "tool" | "cost" | "error" | "done";
  text: string;                  // human-readable, <= 600 chars
};
```

- `say`: the agent's own progress text (assistant text blocks, trimmed). `tool`: one line per tool call, e.g.
  "Bash: Render the full video" (the Bash `description`), "Write: src/fooStory.ts", "Subagent: Fact-check script".
- The worker batches event writes (at most one write per ~1.5 s; flush on exit).

## 2. Cloud Storage (one private bucket, env `GCS_BUCKET`)

```
reels/<reelId>/v<n>/video.mp4      review video (as rendered)
reels/<reelId>/v<n>/upload.mp4     Instagram upload copy (SKILL.md step 11 command)
reels/<reelId>/v<n>/cover.jpg      cover (export_cover.py)
reels/<reelId>/state/workspace.tar.gz   files the agent created/changed in the repo + its scratch dir
reels/<reelId>/state/claude.tar.gz      ~/.claude/projects (the Agent SDK session transcript, for resume)
```

The website never makes objects public; it serves short-lived V4 signed URLs (1 h) for video/cover playback and
download.

## 3. Website API (Next.js App Router, all routes require a signed-in allow-listed user)

| Route | Does |
|---|---|
| `GET /api/reels` | list reels, newest first: `{ reels: Reel[] }` (without `runs[].prompt` bodies longer than 300 chars) |
| `POST /api/reels` `{ prompt }` | create reel + run (kind `create`), start the job, return `{ id }` |
| `GET /api/reels/:id?after=<ts>` | `{ reel, events: ReelEvent[] (ts > after, max 500, ascending), media: { [versionN]: { video, uploadVideo, cover } signed URLs } }` |
| `POST /api/reels/:id/revise` `{ prompt }` | 409 if `activeRunId` set or no `sessionId`/version yet; 402 if `spentUsd >= capUsd`; else add run (kind `revise`), start the job |

Starting a job = Cloud Run Admin API v2 `jobs.run` on `projects/<P>/locations/<R>/jobs/<JOB>` with
`overrides.containerOverrides[0].env = [{name:"REEL_ID"}, {name:"RUN_ID"}]`; store the returned execution name
on the run. Set `activeRunId` in the same transaction that appends the run. If starting fails, mark the run
`failed` with the error and clear `activeRunId`.

Pages: `/` (list + "New reel" box), `/reels/[id]` (player for the latest version with a version picker, cover,
download buttons for upload copy + cover, script, caption with a copy button, live progress log polling every 3 s
while a run is active, spend bar `$spent / $cap`, revision box). Sign-in page with Google. Plain, clean UI.

## 4. Worker protocol (Cloud Run Job, one task, timeout 4 h, max retries 0)

1. Read `REEL_ID`, `RUN_ID`. Load the reel; find the run. Mark run `running` (`startedAt`), reel `status: running`.
2. Workspace: the image holds the repo at `/app/repo` (read-only baseline). Copy to `/work/repo` (`cp -a`), make
   `/work/scratch`. For `revise`: download and extract `state/workspace.tar.gz` over `/work` and
   `state/claude.tar.gz` into `$HOME/.claude/projects`. Touch `/work/.baseline` after the copy (before extracting),
   so files changed by any run are newer than it.
3. Secrets: `ANTHROPIC_API_KEY`, `GEMINI_API_KEY` come from env (Secret Manager); write the Gemini key to
   `~/.config/gemini/api_key` (chmod 600), since the scripts read it there. Google APIs (TTS, Speech-to-Text,
   Veo) use the job's service account through `gcloud auth application-default print-access-token`, billed to
   `GCP_PROJECT` (also exported as `TTS_PROJECT`).
4. Budget: `remaining = capUsd - spentUsd`. If `remaining < 1`, fail the run ("budget used up").
   External tools write to the spend ledger `/work/scratch/spend.json` (env `SPEND_LEDGER`, cap env `SPEND_CAP`,
   see §5). `SPEND_CAP = min(8, 0.35 * remaining)` (external allowance for this run), Claude gets
   `maxBudgetUsd = remaining - SPEND_CAP - 0.5`. After the run: `spent.claude += result.total_cost_usd`,
   `spent.external += ledger.total_usd_est`.
5. Run `query()` (Agent SDK, TypeScript) with: `model: "claude-opus-5-5"`, `cwd: "/work/repo"`,
   `systemPrompt: { type: "preset", preset: "claude_code", append: <studio/worker/agent-instructions.md> }`,
   `settingSources: ["project"]`, `permissionMode: "bypassPermissions"`, `allowDangerouslySkipPermissions: true`,
   `disallowedTools: ["AskUserQuestion"]`, `maxBudgetUsd`, `maxTurns: 400`, `env: { ...process.env, ... }`,
   and for `revise` `resume: reel.sessionId`. Prompt: for `create`, "New reel idea from the editor: <prompt>";
   for `revise`, "Change request from the editor for the current reel: <prompt>".
   The repo's skill is installed for the session as `/work/repo/.claude/skills/fitness-shorts/SKILL.md`
   (a copy of the root `SKILL.md`; paths inside it are relative to the repo root, which is the cwd).
6. Stream messages to events (§1). `system/init` → store `sessionId`. Text matching `^PHASE: (.+)$` (multiline) →
   `phase` event + reel `phase`. Update `spentUsd` live from a running estimate when cheap; exact at the end.
7. On finish read `/work/out/manifest.json` (written by the agent, §6). If present and the video exists: upload
   files to `reels/<id>/v<n>/`, append a version, set `script`, `caption`, `title`. Run `done`. Otherwise run
   `failed` with the result's `errors` / reason. Always: save state tars (files newer than `/work/.baseline`
   under `/work/repo` excluding `node_modules`, `out/` renders other than the deliverables, and `.cache`, plus
   `/work/scratch` and `/work/out`), update spend, clear `activeRunId`, write a `done` or `error` event.
8. Never print secrets in events.

## 5. Spend ledger (external tools)

A JSON file `{ "total_usd_est": number, "items": [ { "tool", "what", "usd_est", "ts" } ] }` with a `.lock` file
(fcntl), shared by all tools. Only active when env `SPEND_LEDGER` is set (local use is unchanged).
Before a billable call a tool adds its estimate; if `total + estimate > SPEND_CAP` it refuses with exit code 3 and
the message `refused: spend cap` (the agent then works with what it has). Estimates (deliberately high):
image generation $0.15 per image, Gemini TTS $0.05 per paragraph take, Speech-to-Text $0.03 per minute,
Cloud TTS $0.02 per request, Veo $0.40 per second (veo.py's existing ledger flags map to the same file and cap).
Implemented once in `templates/scripts/spend.py` (`charge(tool, what, usd)`) and called from `imagegen.py`,
`gemini_tts.py`, `tts.py` (synthesis + transcription), `veo.py`.

## 6. Agent deliverables (written by the agent, read by the worker)

`/work/out/manifest.json`:

```json
{ "title": "Squat school", "video": "/work/out/video.mp4", "uploadVideo": "/work/out/upload.mp4",
  "cover": "/work/out/cover.jpg", "script": "<narration text>", "caption": "<Instagram caption>",
  "notes": "<2-4 sentences: what was made or what changed>" }
```

## 7. Repo layout

```
studio/DESIGN.md              this file
studio/web/                   Next.js app (deploy to Vercel with Root Directory = studio/web)
studio/worker/                worker: src/*.ts, agent-instructions.md, package.json, Dockerfile
studio/infra/                 setup.sh (one-time GCP setup), deploy-worker.sh, README with Vercel env vars
.dockerignore / .gcloudignore at repo root (build context = repo root)
```

Private reference material never enters the image or any upload: exclude `references/explainer/breakdowns/`,
`references/ghibli/`, any `*.mp4`/`*.mov` under `references/`, `.git`, all `node_modules`, `studio/web`, render
outputs (`templates/explainer/out`), and stray root image files.

## 8. Env vars

Web (Vercel): `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `ALLOWED_EMAILS` (comma-separated),
`GCP_PROJECT`, `GCP_REGION`, `WORKER_JOB` (default `reel-worker`), `GCS_BUCKET`, `GCP_SA_KEY_B64` (base64 of a
service-account JSON key for the web), `REEL_CAP_USD` (default 25).
Worker (Cloud Run Job): `GCP_PROJECT`, `GCS_BUCKET`, `ANTHROPIC_API_KEY` (secret), `GEMINI_API_KEY` (secret),
`REEL_ID`/`RUN_ID` (per execution), optional `CLAUDE_MODEL` (default `claude-opus-5-5`).
