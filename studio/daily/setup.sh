#!/usr/bin/env bash
# One-time setup of a fresh cloud session for the daily reel (Claude scheduled task, see studio/daily/DAILY_RUN.md).
# Installs ffmpeg, Python deps, the Google Cloud CLI and Remotion's headless browser, then writes credentials from
# the environment's variables. Safe to run twice. Never prints a key.
#   Env (set in the claude.ai environment): GEMINI_API_KEY, GCP_SA_KEY_B64 (base64 of the reel-worker key JSON),
#   GCP_PROJECT (oval-terrain-452716-u7).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SUDO=""; [ "$(id -u)" = 0 ] || SUDO="sudo"
step() { printf '\n==> %s\n' "$*"; }

step "System packages (ffmpeg, fonts, browser libraries)"
$SUDO apt-get update -qq
$SUDO env DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends \
  ca-certificates curl gnupg apt-transport-https python3 python3-pip ffmpeg jq \
  fontconfig fonts-dejavu-core fonts-liberation fonts-noto-core fonts-noto-color-emoji \
  libnss3 libdbus-1-3 libatk1.0-0 libgbm-dev libasound2 libxrandr2 libxkbcommon-dev libxfixes3 \
  libxcomposite1 libxdamage1 libatk-bridge2.0-0 libpango-1.0-0 libcairo2 libcups2 >/dev/null \
  || $SUDO env DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends \
       ca-certificates curl gnupg python3 python3-pip ffmpeg jq fontconfig fonts-dejavu-core libnss3 libgbm-dev \
       libasound2t64 libxkbcommon-dev libatk-bridge2.0-0 libcups2 libxcomposite1 libxdamage1 libxrandr2 libpango-1.0-0 >/dev/null

step "Google Cloud CLI"
if ! command -v gcloud >/dev/null; then
  curl -fsSL https://packages.cloud.google.com/apt/doc/apt-key.gpg | $SUDO gpg --dearmor --yes -o /usr/share/keyrings/cloud.google.gpg
  echo "deb [signed-by=/usr/share/keyrings/cloud.google.gpg] https://packages.cloud.google.com/apt cloud-sdk main" \
    | $SUDO tee /etc/apt/sources.list.d/google-cloud-sdk.list >/dev/null
  $SUDO apt-get update -qq && $SUDO apt-get install -y -qq --no-install-recommends google-cloud-cli >/dev/null
fi
gcloud --version | head -1

step "Python packages"
pip3 install -q --break-system-packages numpy pillow scipy 2>/dev/null || pip3 install -q numpy pillow scipy
python3 -c "import numpy, PIL, scipy; print('python deps ok')"

step "Node packages and Remotion's browser"
cd "$ROOT/templates/explainer"
npm ci --no-audit --no-fund --loglevel=error
npx remotion browser ensure >/dev/null && echo "browser ok"

step "Credentials (values are never printed)"
: "${GEMINI_API_KEY:?GEMINI_API_KEY is not set in the environment}"
: "${GCP_SA_KEY_B64:?GCP_SA_KEY_B64 is not set in the environment}"
mkdir -p "$HOME/.config/gemini" "$HOME/.config/gcloud"
umask 077
printf '%s' "$GEMINI_API_KEY" > "$HOME/.config/gemini/api_key"
printf '%s' "$GCP_SA_KEY_B64" | base64 -d > "$HOME/.config/gcloud/reel-worker.json"
# the scripts ask gcloud for an Application Default Credentials token; point ADC at the service-account key
cp "$HOME/.config/gcloud/reel-worker.json" "$HOME/.config/gcloud/application_default_credentials.json"
gcloud auth activate-service-account --key-file="$HOME/.config/gcloud/reel-worker.json" --quiet >/dev/null 2>&1
gcloud config set project "${GCP_PROJECT:-oval-terrain-452716-u7}" --quiet >/dev/null 2>&1
gcloud auth application-default print-access-token >/dev/null && echo "google cloud token ok"

step "Ready"
