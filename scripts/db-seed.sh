#!/usr/bin/env bash
# =============================================================================
# poolsar v0.1.0 — Seeds de desarrollo
# IMPORTANTE: Solo ejecutar en entorno local de desarrollo.
# El seed (migration 012) ya se ejecuta automáticamente con pnpm db:migrate.
# Crea las credenciales de login (auth_credentials) de los usuarios sembrados.
# =============================================================================
set -euo pipefail

if [ -f ".env" ]; then
  export $(grep -v '^#' .env | xargs 2>/dev/null) || true
fi

DATABASE_URL="${DATABASE_URL:-postgresql://poolsar:poolsar_dev_pass@localhost:5436/poolsar}"

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  poolsar — Seeds de desarrollo"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

if [ "${NODE_ENV:-development}" = "production" ]; then
  echo "❌  Los seeds de desarrollo no se ejecutan con NODE_ENV=production."
  exit 1
fi

# Sin psql en el host se usa el del contenedor de compose (poolsar_pg).
if command -v psql &>/dev/null; then
  run_psql() { psql "$DATABASE_URL" -q "$@"; }
elif docker ps --format '{{.Names}}' | grep -qx poolsar_pg; then
  run_psql() { docker exec -i poolsar_pg psql -U poolsar -d poolsar -q -v ON_ERROR_STOP=1 "$@"; }
else
  echo "❌  psql no encontrado y poolsar_pg no está corriendo. Ejecuta: docker compose up -d"
  exit 1
fi

echo "  Paso 1: Datos de dominio (migration 012) — omitido si ya corrió con db:migrate"
echo "  Paso 2: Credenciales de login para los usuarios sembrados..."
run_psql < database/seeds/dev_credenciales.sql

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  ✅ Seeds cargados."
echo ""
echo "  Usuarios de desarrollo (contraseña: Poolsar@2025!):"
echo "    conductor1@poolsar.dev  → App Conductor"
echo "    pasajero1@poolsar.dev   → App Pasajero"
echo "    moderador1@poolsar.dev  → web-admin (moderador)"
echo "    agente1@poolsar.dev     → web-policia (agente)"
echo "    admin1@poolsar.dev      → web-admin (admin)"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
