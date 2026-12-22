# Build context is the repo root (see docker-compose.yml / the CI workflows)
# because portal-backend/api depends on workspace packages that live outside
# this folder.
#
# This is a multi-stage build on purpose: the `build` stage needs the whole repo
# + devDependencies (typescript, etc.) to install and compile, which is heavy.
# The final stage copies only the self-contained `pnpm deploy` output, so the
# shipped image stays slim instead of carrying the full monorepo source, dev
# tooling, and intermediate node_modules.

# ---- build: install the workspace, compile the workspace packages, deploy ----
FROM node:24.22.1-alpine3.24 AS build
RUN corepack enable
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile --filter portal-backend...
# Node can't strip types under node_modules, so compile all workspace deps of the api to dist.
RUN pnpm --filter "portal-backend^..." run build
# Self-contained app dir: prod deps + api files, workspace packages copied in.
# --legacy: this workspace doesn't set inject-workspace-packages, which pnpm v10's
# default deploy now requires.
RUN pnpm deploy --filter=portal-backend --prod --legacy /app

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
# Resolve the workspace action packages to their compiled JS. They ship raw .ts
# for local dev and the portal bundler (the exports "default"); Node can't strip
# .ts under node_modules, so here we opt into their "compiled" export condition.
ENV NODE_OPTIONS=--conditions=compiled

COPY --from=build --chown=node:node /app .

USER node

EXPOSE 3006

CMD ["pnpm", "run", "start"]
