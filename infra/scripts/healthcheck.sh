#!/usr/bin/env bash
# =============================================================================
# poolsar — healthcheck.sh
# Verifica el estado de todos los servicios del stack.
# Ejecutar como cron: */5 * * * * /opt/poolsar/infra/scripts/healthcheck.sh
# Envía alerta por ntfy si algún servicio está caído.
# =============================================================================
set -euo pipefail

NTFY_URL="${NTFY_URL:-http://localhost:8082}"
NTFY_TOPIC="poolsar-ops"
API_URL="http://localhost:4001/api/v1/health"
ALERT_SENT=false

check_service() {
  local name="$1"
  local container="$2"

  if ! docker inspect "$container" --format='{{.State.Running}}' 2>/dev/null | grep -q "true"; then
    echo "[ALERTA] $name está caído"
    if [[ "$ALERT_SENT" == "false" ]]; then
      curl -s -X POST "$NTFY_URL/$NTFY_TOPIC" \
        -H "Title: poolsar — servicio caído" \
        -H "Priority: urgent" \
        -H "Tags: warning" \
        -d "[$name] El servicio $container no está corriendo. Revisar inmediatamente." \
        > /dev/null 2>&1 || true
      ALERT_SENT=true
    fi
    return 1
  else
    echo "[OK] $name"
    return 0
  fi
}

check_api() {
  if ! curl -sf "$API_URL" > /dev/null 2>&1; then
    echo "[ALERTA] API no responde en $API_URL"
    curl -s -X POST "$NTFY_URL/$NTFY_TOPIC" \
      -H "Title: poolsar — API caída" \
      -H "Priority: urgent" \
      -H "Tags: rotating_light" \
      -d "El API de poolsar no responde. Health check falló en $API_URL" \
      > /dev/null 2>&1 || true
    return 1
  else
    echo "[OK] API"
    return 0
  fi
}

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  poolsar healthcheck — $(date '+%Y-%m-%d %H:%M:%S')"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

check_service "PostgreSQL"      "poolsar_db_prod"
check_service "GoTrue Auth"     "poolsar_auth_prod"
check_service "PostgREST"       "poolsar_rest_prod"
check_service "Realtime"        "poolsar_realtime_prod"
check_service "Valkey"          "poolsar_valkey_prod"
check_service "MinIO"           "poolsar_minio_prod"
check_service "InfluxDB"        "poolsar_influx_prod"
check_service "Ntfy"            "poolsar_ntfy_prod"
check_service "Caddy"           "poolsar_caddy_prod"
check_api

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
