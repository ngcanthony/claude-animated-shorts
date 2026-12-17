# Reel Studio worker image (Cloud Run Job "reel-worker").
# Build context = the REPO ROOT (see studio/infra/cloudbuild.yaml):
#   docker build -f studio/worker/Dockerfile .
# The repo root .dockerignore keeps private reference material, .git, node_modules, studio/web and renders out.
FROM node:24-bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

# System tools: Python 3.11 (Debian bookworm), ffmpeg/ffprobe, git + ripgrep (used by Claude Code), fonts,
# and the shared libraries Remotion's Chrome Headless Shell needs on Debian
# (https://www.remotion.dev/docs/miscellaneous/linux-dependencies).
RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates curl gnupg apt-transport-https \
      python3 python3-pip \
      ffmpeg \
      git ripgrep procps tar gzip xz-utils unzip jq \
      fontconfig fonts-dejavu-core fonts-liberation fonts-noto-core fonts-noto-color-emoji \
      libnss3 libdbus-1-3 libatk1.0-0 libgbm-dev libasound2 libxrandr2 libxkbcommon-dev libxfixes3 \
      libxcomposite1 libxdamage1 libatk-bridge2.0-0 libpango-1.0-0 libcairo2 libcups2 \
    && rm -rf /var/lib/apt/lists/*

# Google Cloud CLI (the scripts get access tokens with `gcloud auth application-default print-access-token`;
# on Cloud Run that resolves to the job's service account through the metadata server).
RUN curl -fsSL https://packages.cloud.google.com/apt/doc/apt-key.gpg \
      | gpg --dearmor -o /usr/share/keyrings/cloud.google.gpg \
    && echo "deb [signed-by=/usr/share/keyrings/cloud.google.gpg] https://packages.cloud.google.com/apt cloud-sdk main" \
      > /etc/apt/sources.list.d/google-cloud-sdk.list \
    && apt-get update && apt-get install -y --no-install-recommends google-cloud-cli \
    && rm -rf /var/lib/apt/lists/*

# Python packages imported by templates/scripts and templates/audio (everything else they use is stdlib).
RUN pip3 install --break-system-packages numpy pillow scipy \
    && python3 -c "import numpy, PIL, scipy; print('python deps ok')"

# Non-root user (Claude Code refuses bypassPermissions as root). The node image ships user "node" (uid 1000).
ENV HOME=/home/node \
    APP_ROOT=/app \
    WORK_ROOT=/work
RUN mkdir -p /app/repo /work /home/node/.claude /home/node/.config \
    && chown -R node:node /app /work /home/node
USER node
WORKDIR /app/repo

# Dependencies first (cached layer): Remotion project + its Chrome Headless Shell, and the worker.
COPY --chown=node:node templates/explainer/package.json templates/explainer/package-lock.json templates/explainer/
RUN cd templates/explainer \
    && npm ci --no-audit --no-fund \
    && npx remotion browser ensure
COPY --chown=node:node studio/worker/package.json studio/worker/package-lock.json studio/worker/
RUN cd studio/worker && npm ci --no-audit --no-fund

# The repo itself (filtered by .dockerignore), then build the worker and drop its dev dependencies.
COPY --chown=node:node . .
RUN cd studio/worker \
    && npm run build \
    && npm prune --omit=dev --no-audit --no-fund \
    && node -e "import('@anthropic-ai/claude-agent-sdk').then(() => console.log('agent sdk ok'))" \
    && ffmpeg -version | head -1 && gcloud --version | head -1

# /app/repo is the read-only baseline; each run copies it to /work/repo.
CMD ["node", "studio/worker/dist/main.js"]
