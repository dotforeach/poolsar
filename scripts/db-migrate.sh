#!/usr/bin/env bash
# =============================================================================
# poolsar v0.1.0 — Script de migraciones de base de datos
# Idempotente: registra cada migración en _migraciones y no la vuelve a correr.
# Ejecutar desde la raíz del monorepo: pnpm db:migrate
# =============================================================================
set -euo pipefail

# Una DATABASE_URL ya exportada manda; el .env solo aporta si no hay una.
if [ -z "${DATABASE_URL:-}" ] && [ -f ".env" ]; then
  export $(grep -v '^#' .env | xargs 2>/dev/null) || true
fi

DATABASE_URL="${DATABASE_URL:-postgresql://poolsar:poolsar_dev_pass@localhost:5436/poolsar}"
MIGRATIONS_DIR="database/migrations"

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  poolsar — Migraciones de base de datos"
echo "  DB: ...@${DATABASE_URL##*@}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Sin psql en el host se usa el del contenedor de compose (poolsar_pg).
if command -v psql &>/dev/null; then
  run_psql() { psql "$DATABASE_URL" "$@"; }
elif docker ps --format '{{.Names}}' | grep -qx poolsar_pg; then
  echo "  (psql no encontrado en el host: usando el contenedor poolsar_pg)"
  run_psql() { docker exec -i poolsar_pg psql -U poolsar -d poolsar -v ON_ERROR_STOP=1 "$@"; }
else
  echo "❌  psql no encontrado y poolsar_pg no está corriendo. Ejecuta: docker compose up -d"
  exit 1
fi

# Crear tabla de control si no existe (idempotente por sí misma)
run_psql -q -c "
  CREATE TABLE IF NOT EXISTS public._migraciones (
    id           SERIAL PRIMARY KEY,
    archivo      TEXT    NOT NULL UNIQUE,
    ejecutado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
"

EJECUTADAS=0
OMITIDAS=0

for archivo in $(ls "$MIGRATIONS_DIR"/*.sql | sort); do
  nombre=$(basename "$archivo")

  ya_ejecutada=$(run_psql -t -c \
    "SELECT COUNT(*) FROM public._migraciones WHERE archivo = '$nombre';" \
    | tr -d ' \n')

  if [ "$ya_ejecutada" = "1" ]; then
    echo "  ⏭  $nombre (omitida)"
    OMITIDAS=$((OMITIDAS + 1))
    continue
  fi

  echo -n "  ▶  $nombre ... "
  # Una transacción por archivo, salvo si añade valores a un ENUM: Postgres no
  # deja usar un valor nuevo dentro de la misma transacción que lo creó.
  TX_FLAG="--single-transaction"
  grep -qi "ADD VALUE" "$archivo" && TX_FLAG=""
  if run_psql -q $TX_FLAG < "$archivo" 2>&1; then
    run_psql -q -c \
      "INSERT INTO public._migraciones (archivo) VALUES ('$nombre');"
    echo "✓"
    EJECUTADAS=$((EJECUTADAS + 1))
  else
    echo "❌  FALLÓ"
    echo ""
    echo "Abortando en $nombre. Revisa el error arriba."
    exit 1
  fi
done

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  ✅  $EJECUTADAS ejecutadas  •  $OMITIDAS omitidas"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
