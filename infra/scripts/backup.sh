#!/usr/bin/env bash
# =============================================================================
# poolsar — backup.sh
# Volcado comprimido de PostgreSQL con retención local y copia opcional a S3.
# Cron (EC2):  0 2 * * * /opt/poolsar/infra/scripts/backup.sh >> /var/log/poolsar-backup.log 2>&1
#
#   BACKUP_DIR        destino local             (por defecto /opt/poolsar/backups)
#   RETENTION_DAYS    días de retención local   (por defecto 7)
#   BACKUP_S3_URI     p. ej. s3://mi-bucket/poolsar/  → copia con `aws s3 cp` (si aws cli está instalado)
#
# Un disco único es un punto único de fallo: la copia fuera del servidor (S3) es lo
# que realmente protege; además conviene un snapshot EBS programado del volumen.
# Restaurar:  gunzip -c backup.sql.gz | docker compose ... exec -T postgres psql -U poolsar poolsar
# =============================================================================
set -euo pipefail

cd "$(dirname "$0")/../.."
COMPOSE=(docker compose -f infra/docker/docker-compose.prod.yml --env-file infra/docker/.env)
set -a; . infra/docker/.env; set +a

BACKUP_DIR="${BACKUP_DIR:-/opt/poolsar/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-7}"
FILENAME="poolsar_$(date +%Y%m%d_%H%M%S).sql.gz"
mkdir -p "$BACKUP_DIR"

echo "[$(date)] Iniciando backup: $FILENAME"
"${COMPOSE[@]}" exec -T postgres pg_dump -U "${POSTGRES_USER:-poolsar}" "${POSTGRES_DB:-poolsar}" \
  | gzip > "$BACKUP_DIR/$FILENAME"

# Un volcado vacío o truncado no es un backup
gzip -t "$BACKUP_DIR/$FILENAME"
if [[ $(gunzip -c "$BACKUP_DIR/$FILENAME" | head -c 200 | wc -c) -lt 100 ]]; then
  echo "✗ El volcado salió vacío"; rm -f "$BACKUP_DIR/$FILENAME"; exit 1
fi
echo "[$(date)] Backup listo: $FILENAME ($(du -sh "$BACKUP_DIR/$FILENAME" | cut -f1))"

if [[ -n "${BACKUP_S3_URI:-}" ]]; then
  if command -v aws >/dev/null 2>&1; then
    aws s3 cp "$BACKUP_DIR/$FILENAME" "${BACKUP_S3_URI%/}/$FILENAME" && echo "[$(date)] Copiado a $BACKUP_S3_URI"
  else
    echo "⚠ BACKUP_S3_URI definido pero aws cli no está instalado: solo copia local"
  fi
fi

find "$BACKUP_DIR" -name "poolsar_*.sql.gz" -mtime +"$RETENTION_DAYS" -delete
