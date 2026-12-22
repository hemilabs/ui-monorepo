# Build context is the repo root (see docker-compose.yml / the CI workflows).
# Every image in this repo follows the same multi-stage `pnpm deploy` shape so
# that any service can pull workspace packages without changing build wiring.
# Multi-stage keeps the runtime image slim: only the self-contained `pnpm deploy`
# output ships, not the workspace source or dev tooling.

# ---- build: install the workspace, deploy ----
FROM node:24.22.1-alpine3.24 AS build
RUN corepack enable
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile --filter vaults-monitor-cron...
RUN pnpm --filter "vaults-monitor-cron^..." run build
# --legacy: this workspace doesn't set inject-workspace-packages, which pnpm v10's
# default deploy now requires.
RUN pnpm deploy --filter=vaults-monitor-cron --prod --legacy /app

# ---- runtime: minimal patched image running the deployed app ----
FROM node:24.22.1-alpine3.24

# Patch vulnerabilities
RUN apk update
RUN apk add --upgrade openssl=3.5.10-r0
# https://scout.docker.com/v/CVE-2026-4738
RUN apk add --upgrade zlib=1.4-r0
# https://scout.docker.com/v/CVE-2026-124747
RUN apk add --upgrade busybox=1.37.0-r35
RUN corepack enable
# npm is unused at runtime (the app uses pnpm); removing it shrinks the image
# and eliminates its transitive vulnerabilities (e.g. sigstore).
RUN npm uninstall --global npm
# Skip corepack's interactive download prompt so the `node` user can fetch
# pnpm on first container start without a TTY to approve it.
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
# pnpm 11 checks deps before `pnpm run` and runs `pnpm install` when it can't
# verify them. The `pnpm deploy` output can't be verified, and the install
# fails as `node` can't write to /app.
ENV pnpm_config_verify_deps_before_run=false

WORKDIR /app

ENV NODE_ENV=production
# Workspace packages ship raw .ts by default for local development. Node can't
# strip types under node_modules, so resolve their compiled JS exports instead.
ENV NODE_OPTIONS=--conditions=compiled

COPY --from=build --chown=node:node /app .

USER node

CMD ["pnpm", "run", "start"]
