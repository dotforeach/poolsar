#!/usr/bin/env bash
# =============================================================================
# poolsar — tests de la API contra la infraestructura real (docker compose up -d)
# Aplica migraciones y seeds de desarrollo, y corre jest con las URLs de prueba.
# Sin esto, las suites de integración se omiten (describe.skip).
# =============================================================================
set -euo pipefail
cd "$(dirname "$0")/.."

# La contraseña del compose sale de POSTGRES_PASSWORD (.env) o del valor de desarrollo.
if [ -f .env ]; then set -a; . <(grep -E '^(POSTGRES_PASSWORD|MINIO_ACCESS_KEY|MINIO_SECRET_KEY)=' .env); set +a; fi
PW="${POSTGRES_PASSWORD:-poolsar_dev_pass}"

bash scripts/db-migrate.sh >/dev/null
bash scripts/db-seed.sh >/dev/null

export TEST_DATABASE_URL="postgresql://poolsar:${PW}@localhost:5436/poolsar"
export TEST_REDIS_URL="redis://localhost:6380/9"
export TEST_MINIO_ENDPOINT="http://localhost:9000"
export TEST_MINIO_KEYS="${MINIO_ACCESS_KEY:-poolsar_minio}:${MINIO_SECRET_KEY:-poolsar_minio_pass}"
pnpm --filter @poolsar/api test "$@"
