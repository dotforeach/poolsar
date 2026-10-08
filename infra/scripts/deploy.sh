#!/usr/bin/env bash
# =============================================================================
# poolsar — deploy.sh (se ejecuta EN el servidor)
# Actualiza el código, reconstruye las imágenes, aplica migraciones (servicio
# `migrate`) y reinicia. Si la API no queda lista, vuelve a la versión anterior.
#
#   cd /opt/poolsar && bash infra/scripts/deploy.sh [rama-o-tag]
#
# Requisitos: git, docker compose v2 y infra/docker/.env (ver .env.prod.example).
# =============================================================================
set -euo pipefail

REF="${1:-}"
cd "$(dirname "$0")/../.."                      # raíz del repo
COMPOSE=(docker compose -f infra/docker/docker-compose.prod.yml --env-file infra/docker/.env)

[[ -f infra/docker/.env ]] || { echo "Falta infra/docker/.env (copia .env.prod.example)"; exit 1; }

echo "▶ Actualizando código..."
git fetch --prune origin
if [[ -n "$REF" ]]; then git checkout "$REF"; fi
git pull --ff-only || true                      # en un tag/commit fijo no hay upstream

# Respaldo de las imágenes actuales para poder volver atrás
for img in api web-admin web-policia web-empresa; do
  docker image inspect "poolsar-$img:latest" >/dev/null 2>&1 && docker tag "poolsar-$img:latest" "poolsar-$img:previous" || true
done

echo "▶ Construyendo y levantando (migrate corre antes que la API)..."
"${COMPOSE[@]}" up -d --build --remove-orphans

echo "▶ Esperando a que la API esté lista (Postgres + Redis)..."
LISTA=false
for i in $(seq 1 30); do
  if "${COMPOSE[@]}" exec -T api wget -qO- http://127.0.0.1:4001/api/v1/health/ready >/dev/null 2>&1; then LISTA=true; break; fi
  sleep 5
done

if [[ "$LISTA" != "true" ]]; then
  echo "✗ La API no quedó lista. Registros recientes:"
  "${COMPOSE[@]}" logs --tail 40 api || true
  if docker image inspect poolsar-api:previous >/dev/null 2>&1; then
    echo "↩ Volviendo a la versión anterior..."
    TAG=previous "${COMPOSE[@]}" up -d --no-build
  fi
  exit 1
fi

docker image prune -f >/dev/null
echo "✔ Despliegue completado: $(git rev-parse --short HEAD)"
