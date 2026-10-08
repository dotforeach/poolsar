#!/usr/bin/env bash
# =============================================================================
# poolsar — healthcheck.sh
# Comprueba cada servicio del compose y la readiness de la API (Postgres + Redis);
# avisa por ntfy si algo falla.
# Cron:  */5 * * * * /opt/poolsar/infra/scripts/healthcheck.sh
#   NTFY_URL  (por defecto http://localhost:8082)  NTFY_TOPIC (por defecto poolsar-ops)
#   API_URL   (por defecto http://localhost:4001/api/v1/health/ready — requiere publicar
#              el puerto o ejecutar el check desde dentro: se usa `exec` en el contenedor)
# =============================================================================
set -uo pipefail

cd "$(dirname "$0")/../.."
COMPOSE=(docker compose -f infra/docker/docker-compose.prod.yml --env-file infra/docker/.env)
NTFY_URL="${NTFY_URL:-http://localhost:8082}"
NTFY_TOPIC="${NTFY_TOPIC:-poolsar-ops}"
FALLAS=()

SERVICIOS=(postgres redis minio influxdb ntfy api web-admin web-policia web-empresa caddy)
for s in "${SERVICIOS[@]}"; do
  estado=$("${COMPOSE[@]}" ps --format '{{.Status}}' "$s" 2>/dev/null | head -1)
  if [[ "$estado" == Up* && "$estado" != *unhealthy* ]]; then
    echo "[OK] $s"
  else
    echo "[ALERTA] $s: ${estado:-no existe}"
    FALLAS+=("$s")
  fi
done

if "${COMPOSE[@]}" exec -T api wget -qO- http://127.0.0.1:4001/api/v1/health/ready >/dev/null 2>&1; then
  echo "[OK] API lista (Postgres + Redis)"
else
  echo "[ALERTA] La API no está lista"
  FALLAS+=("api-ready")
fi

if (( ${#FALLAS[@]} > 0 )); then
  curl -s -X POST "$NTFY_URL/$NTFY_TOPIC" \
    -H "Title: poolsar — servicios con problemas" -H "Priority: urgent" -H "Tags: rotating_light" \
    -d "Fallando: ${FALLAS[*]}" >/dev/null 2>&1 || true
  exit 1
fi
