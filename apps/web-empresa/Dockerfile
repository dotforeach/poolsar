# =============================================================================
# poolsar — web-empresa (Next.js, salida standalone). Portal B2B de empresas.
# Contexto de build: la RAÍZ del repo →  docker build -f apps/web-empresa/Dockerfile -t poolsar-web-empresa .
# Los rewrites de next.config y las variables NEXT_PUBLIC_* se fijan en `next build`:
# pásalas como --build-arg (cambiarlas exige reconstruir la imagen).
# =============================================================================
FROM node:24-alpine AS base
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate && npm install -g turbo@2
WORKDIR /app

# ── Pruner ────────────────────────────────────────────────────────────────────
FROM base AS pruner
COPY . .
RUN turbo prune @poolsar/web-empresa --docker

# ── Builder ───────────────────────────────────────────────────────────────────
FROM base AS builder
ENV NODE_OPTIONS=--max-old-space-size=2048 NEXT_TELEMETRY_DISABLED=1
COPY --from=pruner /app/out/json/ .
COPY --from=pruner /app/out/pnpm-lock.yaml ./pnpm-lock.yaml
RUN pnpm install --frozen-lockfile
COPY --from=pruner /app/tsconfig.base.json ./tsconfig.base.json
COPY --from=pruner /app/out/full/ .
# URL interna de la API para el rewrite /api/v1/* → API (se resuelve al construir)
ARG API_INTERNAL_URL=http://api:4001
ENV API_INTERNAL_URL=$API_INTERNAL_URL
RUN mkdir -p apps/web-empresa/public
RUN pnpm --filter @poolsar/web-empresa... run build

# ── Runner ────────────────────────────────────────────────────────────────────
FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production PORT=3030 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
COPY --from=builder --chown=node:node /app/apps/web-empresa/.next/standalone ./
COPY --from=builder --chown=node:node /app/apps/web-empresa/.next/static ./apps/web-empresa/.next/static
COPY --from=builder --chown=node:node /app/apps/web-empresa/public ./apps/web-empresa/public
USER node
EXPOSE 3030
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3030/ >/dev/null || exit 1
CMD ["node", "apps/web-empresa/server.js"]
