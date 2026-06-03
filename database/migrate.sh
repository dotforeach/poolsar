#!/usr/bin/env bash
# =============================================================================
# poolsar — migrate.sh
# Ejecuta todas las migraciones en orden sobre la DB especificada.
# Lleva registro de las migraciones ya ejecutadas para no repetir.
#
# Uso:
#   ./database/migrate.sh                          # usa .env local
#   DATABASE_URL="postgresql://..." ./database/migrate.sh
#   ./database/migrate.sh --dry-run                # muestra qué ejecutaría
# =============================================================================
set -euo pipefail

MIGRATIONS_DIR="$(dirname "$0")/migrations"
DRY_RUN=false

if [[ "${1:-}" == "--dry-run" ]]; then
  DRY_RUN=true
fi

# Cargar .env si existe
if [[ -f "infra/docker/.env" ]]; then
  export $(grep -v '^#' infra/docker/.env | grep -v '^$' | xargs)
fi

DB_URL="${DATABASE_URL:-postgresql://postgres:${POSTGRES_PASSWORD:-poolsar_local_2025}@${DB_HOST:-192.168.0.12}:5432/poolsar}"

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  poolsar — migraciones"
echo "  DB: $(echo $DB_URL | sed 's/:\/\/.*@/:\\/\\/*****@/')"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Crear tabla de control si no existe
if [[ "$DRY_RUN" == "false" ]]; then
  psql "$DB_URL" << 'SQL'
CREATE TABLE IF NOT EXISTS public.poolsar_migrations (
  id          SERIAL PRIMARY KEY,
  filename    TEXT NOT NULL UNIQUE,
  executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
SQL
fi

# Ejecutar migraciones pendientes en orden
TOTAL=0
EXECUTED=0
SKIPPED=0

for file in $(ls "$MIGRATIONS_DIR"/*.sql | sort); do
  filename=$(basename "$file")
  TOTAL=$((TOTAL + 1))

  # Verificar si ya fue ejecutada
  if [[ "$DRY_RUN" == "false" ]]; then
    ALREADY=$(psql "$DB_URL" -t -c \
      "SELECT COUNT(*) FROM public.poolsar_migrations WHERE filename = '$filename';" \
      2>/dev/null | tr -d ' ')
  else
    ALREADY=0
  fi

  if [[ "$ALREADY" == "1" ]]; then
    echo "  ✓ $filename (ya ejecutada)"
    SKIPPED=$((SKIPPED + 1))
  else
    if [[ "$DRY_RUN" == "true" ]]; then
      echo "  → $filename (pendiente)"
    else
      echo -n "  → ejecutando $filename ... "
      psql "$DB_URL" -f "$file" -q
      psql "$DB_URL" -c \
        "INSERT INTO public.poolsar_migrations (filename) VALUES ('$filename');" -q
      echo "✓"
      EXECUTED=$((EXECUTED + 1))
    fi
  fi
done

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Total: $TOTAL | Ejecutadas: $EXECUTED | Saltadas: $SKIPPED"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
