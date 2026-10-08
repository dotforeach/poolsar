# =============================================================================
# poolsar — API (NestJS). Build multi-etapa al estilo del monorepo:
#   pruner  → turbo prune: solo la API y sus paquetes de workspace
#   builder → instala, compila y arma un directorio de producción (pnpm deploy --prod)
#   runner  → imagen mínima, usuario no root, sin devDependencies
# Contexto de build: la RAÍZ del repo →  docker build -f apps/api/Dockerfile -t poolsar-api .
# =============================================================================
FROM node:24-alpine AS base
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate && npm install -g turbo@2
WORKDIR /app

# ── Pruner ────────────────────────────────────────────────────────────────────
FROM base AS pruner
COPY . .
RUN turbo prune @poolsar/api --docker

# ── Builder ───────────────────────────────────────────────────────────────────
FROM base AS builder
# Tope de heap: sin él V8 dimensiona según la RAM del servidor y tsc la consume antes de GC-ear
ENV NODE_OPTIONS=--max-old-space-size=2048
COPY --from=pruner /app/out/json/ .
COPY --from=pruner /app/out/pnpm-lock.yaml ./pnpm-lock.yaml
RUN pnpm install --frozen-lockfile
COPY --from=pruner /app/tsconfig.base.json ./tsconfig.base.json
COPY --from=pruner /app/out/full/ .
# Compila los paquetes de workspace (types, config, utils) y la API
RUN pnpm --filter @poolsar/api... run build
# Directorio autocontenido con solo dependencias de producción
RUN pnpm --filter @poolsar/api deploy --prod /prod/api

# ── Runner ────────────────────────────────────────────────────────────────────
FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production PORT=4001
COPY --from=builder --chown=node:node /prod/api ./
USER node
EXPOSE 4001
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:4001/api/v1/health/ready || exit 1
CMD ["node", "dist/main.js"]
