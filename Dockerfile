# syntax=docker/dockerfile:1

# ---------------------------------------------------------------------------
# Build
# ---------------------------------------------------------------------------
FROM node:24-alpine AS build
WORKDIR /app

# pnpm, pinned to the `packageManager` field in package.json so the image and
# the developer machine resolve the lockfile with the same version.
RUN corepack enable && corepack prepare pnpm@10.25.0 --activate

# Dependencies before the code, for the layer cache: changing a .tsx does not
# reinstall node_modules. The lockfile rules: never a bare `pnpm install`.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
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

COPY --from=build --chown=node:node /app/.output ./.output

USER node
EXPOSE 3000

# Dokploy restarts the container if this fails. `/` is the real homepage, so
# a broken SSR render fails the check too.
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://localhost:'+(process.env.PORT||3000)+'/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", ".output/server/index.mjs"]
