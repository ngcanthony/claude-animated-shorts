#!/usr/bin/env bash
# One-time Google Cloud setup for Reel Studio. Safe to run again: every step checks before it creates.
#
#   studio/infra/setup.sh PROJECT REGION
#
# Optional env: BUCKET (default PROJECT-reels), FIRESTORE_LOCATION (default REGION),
#               AR_REPO (default reel-studio).
# Needs: gcloud, logged in as a project Owner (gcloud auth login).
set -euo pipefail

PROJECT="${1:?usage: setup.sh PROJECT REGION}"
REGION="${2:?usage: setup.sh PROJECT REGION}"
BUCKET="${BUCKET:-${PROJECT}-reels}"
FIRESTORE_LOCATION="${FIRESTORE_LOCATION:-$REGION}"
AR_REPO="${AR_REPO:-reel-studio}"
WORKER_SA_NAME="reel-worker"
WEB_SA_NAME="reel-web"
WORKER_SA="${WORKER_SA_NAME}@${PROJECT}.iam.gserviceaccount.com"
WEB_SA="${WEB_SA_NAME}@${PROJECT}.iam.gserviceaccount.com"

step() { printf '\n==> %s\n' "$*"; }
info() { printf '    %s\n' "$*"; }
g() { gcloud --project "$PROJECT" --quiet "$@"; }

step "Project $PROJECT, region $REGION, bucket gs://$BUCKET"
g projects describe "$PROJECT" --format='value(projectId)' >/dev/null
PROJECT_NUMBER="$(g projects describe "$PROJECT" --format='value(projectNumber)')"

step "1/9 Enable APIs (takes a minute the first time)"
g services enable \
  run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com firestore.googleapis.com \
  storage.googleapis.com secretmanager.googleapis.com texttospeech.googleapis.com speech.googleapis.com \
  aiplatform.googleapis.com iam.googleapis.com iamcredentials.googleapis.com
info "done"

step "2/9 Firestore (native mode, default database, $FIRESTORE_LOCATION)"
if g firestore databases describe --database='(default)' >/dev/null 2>&1; then
  info "exists"
else
  g firestore databases create --database='(default)' --location="$FIRESTORE_LOCATION" --type=firestore-native
fi

step "3/9 Private bucket gs://$BUCKET (uniform access, public access prevention)"
if g storage buckets describe "gs://$BUCKET" >/dev/null 2>&1; then
  info "exists"
else
  g storage buckets create "gs://$BUCKET" --location="$REGION" --uniform-bucket-level-access --public-access-prevention
fi
g storage buckets update "gs://$BUCKET" --uniform-bucket-level-access --public-access-prevention >/dev/null
info "uniform access + public access prevention enforced"

step "4/9 Artifact Registry docker repo $AR_REPO ($REGION)"
if g artifacts repositories describe "$AR_REPO" --location="$REGION" >/dev/null 2>&1; then
  info "exists"
else
  g artifacts repositories create "$AR_REPO" --location="$REGION" --repository-format=docker \
    --description="Reel Studio images"
fi

step "5/9 Service accounts"
for name in "$WORKER_SA_NAME" "$WEB_SA_NAME"; do
  if g iam service-accounts describe "${name}@${PROJECT}.iam.gserviceaccount.com" >/dev/null 2>&1; then
    info "$name exists"
  else
    g iam service-accounts create "$name" --display-name="Reel Studio ${name#reel-}"
    info "$name created"
  fi
done

project_role() { # member role
  g projects add-iam-policy-binding "$PROJECT" --member="$1" --role="$2" --condition=None >/dev/null
  info "$2 -> $1"
}
bucket_role() {
  g storage buckets add-iam-policy-binding "gs://$BUCKET" --member="$1" --role="$2" >/dev/null
  info "$2 on gs://$BUCKET -> $1"
}

step "6/9 Worker service account roles"
project_role "serviceAccount:$WORKER_SA" roles/datastore.user
bucket_role "serviceAccount:$WORKER_SA" roles/storage.objectAdmin
project_role "serviceAccount:$WORKER_SA" roles/aiplatform.user
project_role "serviceAccount:$WORKER_SA" roles/serviceusage.serviceUsageConsumer

step "7/9 Web service account roles"
project_role "serviceAccount:$WEB_SA" roles/datastore.user
bucket_role "serviceAccount:$WEB_SA" roles/storage.objectAdmin
project_role "serviceAccount:$WEB_SA" roles/run.developer
g iam service-accounts add-iam-policy-binding "$WORKER_SA" \
  --member="serviceAccount:$WEB_SA" --role=roles/iam.serviceAccountUser >/dev/null
info "roles/iam.serviceAccountUser on $WORKER_SA -> $WEB_SA (lets the web start the job as the worker)"
g iam service-accounts add-iam-policy-binding "$WEB_SA" \
  --member="serviceAccount:$WEB_SA" --role=roles/iam.serviceAccountTokenCreator >/dev/null
info "roles/iam.serviceAccountTokenCreator on itself -> $WEB_SA (signed URLs)"

step "8/9 Cloud Build can push images and write logs"
# Cloud Build runs as the Compute Engine default service account in new projects (the legacy Cloud Build
# account in older ones). Grant both what they need, when they exist.
for sa in "${PROJECT_NUMBER}-compute@developer.gserviceaccount.com" "${PROJECT_NUMBER}@cloudbuild.gserviceaccount.com"; do
  if g artifacts repositories add-iam-policy-binding "$AR_REPO" --location="$REGION" \
      --member="serviceAccount:$sa" --role=roles/artifactregistry.writer >/dev/null 2>&1; then
    info "roles/artifactregistry.writer on $AR_REPO -> $sa"
    project_role "serviceAccount:$sa" roles/logging.logWriter
  else
    info "skipped $sa (not present in this project)"
  fi
done

step "9/9 Secrets (values are read silently and never printed)"
secret() { # name prompt
  local name="$1" prompt="$2" value="" answer=""
  if g secrets describe "$name" >/dev/null 2>&1; then
    read -r -p "    Secret $name exists. Add a new value? [y/N] " answer || true
    [[ "$answer" =~ ^[Yy]$ ]] || { info "kept the current value"; return 0; }
  else
    g secrets create "$name" --replication-policy=automatic >/dev/null
    info "created secret $name"
  fi
  read -r -s -p "    $prompt: " value || true  # no keyboard (run unattended): leave it empty
  echo
  if [[ -z "$value" ]]; then
    info "empty; no version added (run this script again to set it)"
  else
    printf '%s' "$value" | g secrets versions add "$name" --data-file=- >/dev/null
    info "stored a new version of $name"
  fi
  value=""
}
secret_access() {
  g secrets add-iam-policy-binding "$1" --member="serviceAccount:$WORKER_SA" \
    --role=roles/secretmanager.secretAccessor >/dev/null
  info "roles/secretmanager.secretAccessor on $1 -> $WORKER_SA"
}
secret anthropic-api-key "Anthropic API key (sk-ant-...)"
secret gemini-api-key "Gemini API key"
secret_access anthropic-api-key
secret_access gemini-api-key

step "Done. Next steps"
cat <<EOF
    1. Deploy the worker:
         studio/infra/deploy-worker.sh $PROJECT $REGION

    2. Make a key for the website's service account and turn it into GCP_SA_KEY_B64
       (keep the file private; delete it once the value is in Vercel):
         gcloud iam service-accounts keys create reel-web-key.json --iam-account=$WEB_SA --project=$PROJECT
         base64 < reel-web-key.json | tr -d '\n'      # paste the output as GCP_SA_KEY_B64
         rm reel-web-key.json

    3. Vercel environment variables (with AUTH_SECRET, AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET, ALLOWED_EMAILS):
         GCP_PROJECT=$PROJECT
         GCP_REGION=$REGION
         WORKER_JOB=reel-worker
         GCS_BUCKET=$BUCKET
         REEL_CAP_USD=25
EOF
