# RentBook API image. Build from the repository root:
#   docker build -f apps/api/Dockerfile -t rentbook-api .
FROM node:22-alpine AS build
WORKDIR /repo
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile \
  && TURBO_TELEMETRY_DISABLED=1 pnpm turbo run build --filter=@rentbook/api

FROM node:22-alpine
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
