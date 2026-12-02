# syntax=docker/dockerfile:1

# Built from the repo root so the workspace's lockfile is in the context:
#   docker build -f apps/web/Dockerfile .
# Dockerfile.dockerignore next to this file keeps the other apps out of it.

# ---------------------------------------------------------------------------
# Build
# ---------------------------------------------------------------------------
FROM node:24-alpine AS build
WORKDIR /app

# pnpm, pinned to the `packageManager` field in the root package.json so the
# image and the developer machine resolve the lockfile with the same version.
RUN corepack enable && corepack prepare pnpm@10.25.0 --activate

# Dependencies before the code, for the layer cache: changing a .tsx does not
# reinstall node_modules. The lockfile rules: never a bare `pnpm install`.
# --filter installs this app's dependencies only, not the whole workspace's.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile --filter @perfect-genlabs/web

COPY apps/web apps/web
COPY .gi[t]/HEA[D] .gi[t]/packed-refs* /app/.git/
COPY .gi[t]/refs* /app/.git/refs/
ARG GIT_SHA
WORKDIR /app/apps/web
RUN pnpm run build

# ---------------------------------------------------------------------------
# Runtime
# ---------------------------------------------------------------------------
# Nitro's node-server preset bundles every dependency into .output/, so the
# runtime image needs no node_modules and no pnpm: just Node and the output.
FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000

COPY --from=build --chown=node:node /app/apps/web/.output ./.output

# Every build's hashed /assets/ outlive the deploy that shipped them, for Clarity replays (src/server/archivo.ts). Mount a
# persistent volume here; a named volume takes this folder's node ownership the first time.
ENV ASSETS_ARCHIVE=/data/assets
RUN mkdir -p /data/assets && chown -R node:node /data

USER node
EXPOSE 3000

# Dokploy restarts the container if this fails. `/` is the real homepage, so
# a broken SSR render fails the check too.
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://localhost:'+(process.env.PORT||3000)+'/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Hashed names never change content, so -n skips what an earlier deploy already archived. A failed copy (an unwritable
# mount) only costs old replays their styles, so it warns and the site still starts.
CMD ["sh", "-c", "cp -n .output/public/assets/* \"$ASSETS_ARCHIVE\"/ || echo 'assets archive: copy failed' >&2; exec node .output/server/index.mjs"]
