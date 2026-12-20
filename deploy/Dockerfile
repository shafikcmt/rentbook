# syntax=docker/dockerfile:1
# One Dockerfile for the whole production stack. The `build` stage installs and
# builds everything once; each app is a small target on top of it:
#   docker build -f deploy/Dockerfile --target api .
#   docker build -f deploy/Dockerfile --target web --build-arg NEXT_PUBLIC_API_URL=... .
# deploy/docker-compose.prod.yml builds all four targets.

FROM node:22-alpine AS build
WORKDIR /repo
ENV TURBO_TELEMETRY_DISABLED=1 NEXT_TELEMETRY_DISABLED=1 COREPACK_ENABLE_DOWNLOAD_PROMPT=0
# Download pnpm in its own cached layer (retried), so a slow npm registry on one deploy
# doesn't fail the build: later builds reuse this layer and never fetch pnpm again.
COPY package.json ./
RUN corepack enable \
  && for i in 1 2 3 4 5; do corepack install && break; echo "pnpm download failed, retry $i"; sleep $((i * 10)); done \
  && pnpm --version
# Public URLs are baked into the Next.js bundles at build time.
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_SOCKET_URL
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_WEB_URL
ARG NEXT_PUBLIC_PARTNER_URL
ARG NEXT_PUBLIC_MAP_TILE_URL
ARG NEXT_PUBLIC_MAP_ATTRIBUTION
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_SOCKET_URL=$NEXT_PUBLIC_SOCKET_URL \
    NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_WEB_URL=$NEXT_PUBLIC_WEB_URL \
    NEXT_PUBLIC_PARTNER_URL=$NEXT_PUBLIC_PARTNER_URL \
    NEXT_PUBLIC_MAP_TILE_URL=$NEXT_PUBLIC_MAP_TILE_URL \
    NEXT_PUBLIC_MAP_ATTRIBUTION=$NEXT_PUBLIC_MAP_ATTRIBUTION
COPY . .
RUN --mount=type=cache,id=rentbook-pnpm,target=/root/.local/share/pnpm/store \
    for i in 1 2 3; do pnpm install --frozen-lockfile && exit 0; echo "install failed, retry $i"; sleep $((i * 15)); done; exit 1
RUN pnpm turbo run build \
      --filter=@rentbook/api --filter=@rentbook/web --filter=@rentbook/admin --filter=@rentbook/partner \
  && for app in web admin partner; do mkdir -p apps/$app/public; done

# ---------- API ----------
FROM node:22-alpine AS api
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /repo/node_modules ./node_modules
COPY --from=build /repo/packages ./packages
COPY --from=build /repo/apps/api ./apps/api
WORKDIR /app/apps/api
RUN mkdir -p uploads
EXPOSE 4000
# Apply pending migrations, then start the API.
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main.js"]

# ---------- Next.js apps (standalone server) ----------
FROM node:22-alpine AS next-base
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
EXPOSE 3000

FROM next-base AS web
COPY --from=build /repo/apps/web/.next/standalone ./
COPY --from=build /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=build /repo/apps/web/public ./apps/web/public
CMD ["node", "apps/web/server.js"]

FROM next-base AS admin
COPY --from=build /repo/apps/admin/.next/standalone ./
COPY --from=build /repo/apps/admin/.next/static ./apps/admin/.next/static
COPY --from=build /repo/apps/admin/public ./apps/admin/public
CMD ["node", "apps/admin/server.js"]

FROM next-base AS partner
COPY --from=build /repo/apps/partner/.next/standalone ./
COPY --from=build /repo/apps/partner/.next/static ./apps/partner/.next/static
COPY --from=build /repo/apps/partner/public ./apps/partner/public
CMD ["node", "apps/partner/server.js"]
