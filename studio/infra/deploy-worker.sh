#!/usr/bin/env bash
# Build the worker image with Cloud Build and create/update the Cloud Run Job "reel-worker".
#
#   studio/infra/deploy-worker.sh PROJECT REGION
#
# Optional env: BUCKET (default PROJECT-reels), AR_REPO (default reel-studio), JOB (default reel-worker),
#               TAG (default: git short sha + time).
# Run setup.sh first.
set -euo pipefail

PROJECT="${1:?usage: deploy-worker.sh PROJECT REGION}"
REGION="${2:?usage: deploy-worker.sh PROJECT REGION}"
BUCKET="${BUCKET:-${PROJECT}-reels}"
AR_REPO="${AR_REPO:-reel-studio}"
JOB="${JOB:-reel-worker}"
WORKER_SA="reel-worker@${PROJECT}.iam.gserviceaccount.com"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SHA="$(git -C "$ROOT" rev-parse --short HEAD 2>/dev/null || echo nogit)"
TAG="${TAG:-${SHA}-$(date +%Y%m%d-%H%M%S)}"
IMAGE="${REGION}-docker.pkg.dev/${PROJECT}/${AR_REPO}/reel-worker:${TAG}"

step() { printf '\n==> %s\n' "$*"; }

step "Check: the private reference material is excluded from the upload"
cd "$ROOT"
leaks="$(gcloud meta list-files-for-upload . 2>/dev/null \
  | grep -E '^references/explainer/breakdowns/|^references/ghibli/|^references/.*\.(mp4|mov|MP4|MOV)$|(^|/)node_modules/|^\.git/|^studio/web/|^templates/explainer/out/|^[^/]+\.(png|webp|jpg|jpeg)$' || true)"
if [[ -n "$leaks" ]]; then
  echo "Refusing to upload; these files would be sent (fix .gcloudignore):" >&2
  echo "$leaks" >&2
  exit 1
fi
echo "    ok ($(gcloud meta list-files-for-upload . | wc -l | tr -d ' ') files)"

step "Build $IMAGE with Cloud Build (10-20 min the first time)"
gcloud builds submit "$ROOT" --project "$PROJECT" \
  --config "$ROOT/studio/infra/cloudbuild.yaml" --substitutions "_IMAGE=${IMAGE}"

step "Create or update the Cloud Run Job $JOB"
gcloud run jobs deploy "$JOB" --project "$PROJECT" --region "$REGION" --quiet \
  --image "$IMAGE" \
  --tasks 1 --parallelism 1 --max-retries 0 --task-timeout 4h \
  --cpu 4 --memory 16Gi \
  --service-account "$WORKER_SA" \
  --set-env-vars "GCP_PROJECT=${PROJECT},GCS_BUCKET=${BUCKET}" \
  --set-secrets "ANTHROPIC_API_KEY=anthropic-api-key:latest,GEMINI_API_KEY=gemini-api-key:latest"

step "Done"
echo "    Job:   $JOB ($REGION), image $IMAGE"
echo "    Runs are started by the website (one execution per reel run, with REEL_ID and RUN_ID)."
echo "    Logs:  gcloud run jobs executions list --job $JOB --region $REGION --project $PROJECT"
