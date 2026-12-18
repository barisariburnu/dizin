FROM oven/bun:1@sha256:1d22548f177f4ff38e0c15baa3c2c46c6c2060ba2d1bc573bb4720b407548f1d AS bun

FROM node:22-bookworm-slim AS base
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl && rm -rf /var/lib/apt/lists/*
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS builder
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
COPY package.json bun.lock ./
COPY prisma ./prisma
RUN bun install --frozen-lockfile
COPY . .
RUN bun run db:generate && bun run build

FROM base AS capture-guard
RUN apt-get update && apt-get install -y --no-install-recommends gcc libc6-dev libseccomp-dev
COPY scripts/capture-browser.c /tmp/
RUN gcc -O2 -Wall -Werror /tmp/capture-browser.c -o /capture-browser -Wl,-Bstatic -lseccomp -Wl,-Bdynamic

FROM base AS runner
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 CHROMIUM_PATH=/usr/local/bin/capture-browser
ENV DATABASE_URL=file:/app/db/dizin.db ADMIN_USERNAME=admin
RUN apt-get update && apt-get install -y --no-install-recommends chromium chromium-sandbox fonts-liberation && rm -rf /var/lib/apt/lists/* \
    && groupadd --system --gid 1001 nodejs && useradd --create-home --system --uid 1001 --gid nodejs nextjs
# Install the matching CLI at build time, so starting the application needs no registry.
RUN npm install --prefix /opt/schema --no-audit --no-fund prisma@6.19.2 && npm cache clean --force
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma
COPY --from=builder /app/node_modules/playwright-core ./node_modules/playwright-core
COPY --from=builder /app/src/lib/monitoring.cjs ./src/lib/monitoring.cjs
COPY --from=builder /app/scripts/monitoring-check.mjs ./scripts/monitoring-check.mjs
COPY scripts/healthcheck.mjs ./scripts/healthcheck.mjs
COPY --from=capture-guard /capture-browser /usr/local/bin/capture-browser
COPY --from=builder /app/node_modules/@sentry ./node_modules/@sentry
COPY entrypoint.sh ./
RUN mkdir -p /app/db /app/.next/cache && chown nextjs:nodejs /app/db /app/.next/cache
USER nextjs
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
    CMD ["node", "/app/scripts/healthcheck.mjs"]
CMD ["sh", "entrypoint.sh"]

ARG SOURCE_COMMIT
ARG MONITORING_SOURCE_REVISION=${SOURCE_COMMIT}
RUN if [ -n "$MONITORING_SOURCE_REVISION" ]; then test "${#MONITORING_SOURCE_REVISION}" -eq 40 && case "$MONITORING_SOURCE_REVISION" in *[!0-9a-f]*) exit 35 ;; esac; fi
ENV SENTRY_RELEASE=dizin@${MONITORING_SOURCE_REVISION}
LABEL org.opencontainers.image.revision="${MONITORING_SOURCE_REVISION}"
