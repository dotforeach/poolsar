#!/usr/bin/env bash
# =============================================================================
# poolsar v0.1.0 — Script de migraciones de base de datos
# Idempotente: registra cada migración en _migraciones y no la vuelve a correr.
# Ejecutar desde la raíz del monorepo: pnpm db:migrate
# =============================================================================
set -euo pipefail

if [ -f ".env" ]; then
  export $(grep -v '^#' .env | xargs 2>/dev/null) || true
fi

DATABASE_URL="${DATABASE_URL:-postgresql://postgres:poolsar_dev_pass@localhost:54322/postgres}"
MIGRATIONS_DIR="database/migrations"

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  poolsar — Migraciones de base de datos"
echo "  DB: ${DATABASE_URL%%@*}@****"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

if ! command -v psql &>/dev/null; then
  echo "❌  psql no encontrado. Instala postgresql-client."
  exit 1
fi

# Crear tabla de control si no existe (idempotente por sí misma)
psql "$DATABASE_URL" -q -c "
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

  ya_ejecutada=$(psql "$DATABASE_URL" -t -c \
    "SELECT COUNT(*) FROM public._migraciones WHERE archivo = '$nombre';" \
    | tr -d ' \n')

  if [ "$ya_ejecutada" = "1" ]; then
    echo "  ⏭  $nombre (omitida)"
    OMITIDAS=$((OMITIDAS + 1))
    continue
  fi

  echo -n "  ▶  $nombre ... "
  if psql "$DATABASE_URL" -f "$archivo" -q 2>&1; then
    psql "$DATABASE_URL" -q -c \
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
