# syntax=docker/dockerfile:1

# Built from the repo root so the workspace's lockfile is in the context:
#   docker build -f apps/social-media/Dockerfile \
#     --build-arg VITE_CONVEX_URL=https://<deployment>.convex.cloud \
#     --build-arg VITE_CONVEX_SITE_URL=https://<deployment>.convex.site .
# Dockerfile.dockerignore next to this file keeps the other apps out of it.
#
# This image is only the frontend. The backend deploys with `npx convex deploy` in promote-staging.yml and release.yml,
# before the branch moves (issue #69).

# ---------------------------------------------------------------------------
# Build
# ---------------------------------------------------------------------------
FROM node:24-alpine AS build
WORKDIR /app

# pnpm, pinned to the `packageManager` field in the root package.json.
RUN corepack enable && corepack prepare pnpm@10.25.0 --activate

# Dependencies before the code, for the layer cache. --filter installs this app's dependencies only.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/social-media/package.json apps/social-media/
RUN pnpm install --frozen-lockfile --filter @perfect-genlabs/social-media

# The Convex URLs of the environment. Vite writes them into the client and the server bundle.
ARG VITE_CONVEX_URL
ARG VITE_CONVEX_SITE_URL
RUN test -n "$VITE_CONVEX_URL" && test -n "$VITE_CONVEX_SITE_URL" || (echo 'Set the VITE_CONVEX_URL and VITE_CONVEX_SITE_URL build arguments.' >&2 && exit 1)

COPY apps/social-media apps/social-media
COPY .gi[t]/HEA[D] .gi[t]/packed-refs* /app/.git/
COPY .gi[t]/refs* /app/.git/refs/
ARG GIT_SHA
WORKDIR /app/apps/social-media
RUN VITE_CONVEX_URL="$VITE_CONVEX_URL" VITE_CONVEX_SITE_URL="$VITE_CONVEX_SITE_URL" pnpm run build

# ---------------------------------------------------------------------------
# Runtime
# ---------------------------------------------------------------------------
# Nitro's node-server preset bundles every dependency into .output/, so the runtime image needs no node_modules.
FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000

COPY --from=build --chown=node:node /app/apps/social-media/.output ./.output

USER node
EXPOSE 3000

# Dokploy restarts the container if this fails. /sign-in renders without a session, so it checks the SSR render.
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://localhost:'+(process.env.PORT||3000)+'/sign-in').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", ".output/server/index.mjs"]
