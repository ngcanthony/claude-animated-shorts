# Reel Studio: website

The website half of Reel Studio (see `../DESIGN.md`). An editor signs in with Google, types an idea, and watches
Claude make the reel; then asks for changes. The site reads and writes Firestore, serves videos and covers from a
private Cloud Storage bucket through 1-hour signed links, and starts the `reel-worker` Cloud Run job.

Next.js (App Router) + Auth.js v5 (Google). Pages: `/` (new reel box + list), `/reels/[id]` (player, versions,
downloads, script, caption, live progress, change requests), `/signin`. API: `/api/reels`, `/api/reels/[id]`,
`/api/reels/[id]/revise`.

## Local development

```bash
cd studio/web
npm install
cp .env.example .env.local   # fill in the values (see below)
npm run dev                  # http://localhost:3000
```

Other commands: `npm run lint`, `npm run typecheck`, `npm run build`, `npm run check` (offline sanity check of
the input validation and allow-list logic; no network).

Local development talks to the real Firestore, bucket and Cloud Run job of `GCP_PROJECT`, so creating a reel
locally starts a real (billed) worker run.

## Environment variables

All listed with comments in `.env.example`:

| Variable | What |
|---|---|
| `AUTH_SECRET` | random secret for session cookies (`npx auth secret` or `openssl rand -base64 33`) |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Google OAuth client (below) |
| `ALLOWED_EMAILS` | comma-separated Google accounts that may use the site |
| `GCP_PROJECT`, `GCP_REGION` | project and region of Firestore / the job |
| `WORKER_JOB` | Cloud Run job name, default `reel-worker` |
| `GCS_BUCKET` | private bucket with videos, covers and state |
| `GCP_SA_KEY_B64` | base64 of the web service account's JSON key (`base64 -i key.json \| tr -d '\n'`) |
| `REEL_CAP_USD` | spending cap per reel in USD, default 25 |

The web service account needs Firestore read/write (`roles/datastore.user`), read access to the bucket's
objects (`roles/storage.objectViewer`; the JSON key signs the links itself) and permission to run the job with
environment overrides (`roles/run.developer` on the job, or `run.jobs.run` + `run.jobs.runWithOverrides`).
`studio/infra` creates it.

## Google sign-in (OAuth client)

1. Google Cloud Console > APIs & Services > OAuth consent screen: set it up (type "External" unless every
   editor is in your Workspace; app name e.g. "Reel Studio"; scopes: the default `openid`, `email`, `profile`).
   While the app is in "Testing", add each editor as a test user, or publish it.
2. APIs & Services > Credentials > Create credentials > OAuth client ID > **Web application**.
3. Authorized JavaScript origins: `https://<your-domain>` and `http://localhost:3000`.
4. Authorized redirect URIs:
   - `https://<your-domain>/api/auth/callback/google`
   - `http://localhost:3000/api/auth/callback/google`
5. Copy the client ID and secret into `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`.

If you use Vercel preview deployments, each preview URL would need its own redirect URI; simplest is to sign in
only on the production domain.

## Who can sign in (allow-list)

`ALLOWED_EMAILS` is the whole access control. It is a comma-separated list, compared case-insensitively, e.g.
`editor@example.com, owner@example.com`.

- At sign-in, an account that isn't on the list (or whose Google email isn't verified) is refused and sees
  "This Google account isn't on the list".
- Every page and every API route checks the list again on each request (the proxy, plus a check inside each
  route handler and page), so removing an address takes effect on the next request after you redeploy or
  change the env var; no need to wait for the session to expire.
- To add or remove someone: edit `ALLOWED_EMAILS` in Vercel (Settings > Environment Variables) and redeploy.

## Deploy to Vercel

1. Import the repository in Vercel. Set **Root Directory** to `studio/web` (framework preset: Next.js; the
   defaults for install/build commands are fine).
2. Settings > Environment Variables: add every variable from the table above for Production (and Preview if
   you use it). `AUTH_URL` isn't needed on Vercel.
3. Deploy. Add the production domain to the OAuth client's origins and redirect URIs (above).
4. Sign in with an allow-listed account and make a test reel.

API routes run on the Node.js runtime. Changing env vars requires a redeploy to take effect.

## How it works (short)

- Creating a reel writes `reels/{id}` with a first run and `activeRunId` in one Firestore transaction, then
  starts the Cloud Run job with `REEL_ID` and `RUN_ID`. If the job can't be started, the run is marked failed
  and the reel is freed.
- A change request is refused while a run is active or before Claude has a session for the reel (409), and
  when the reel's budget is used up (402).
- The reel page polls `GET /api/reels/:id?after=<last event time>` every 3 s while a run is queued or running,
  and stops when it ends.
