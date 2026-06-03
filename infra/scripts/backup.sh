#!/usr/bin/env bash
# =============================================================================
# poolsar — backup.sh
# Backup automático de PostgreSQL con retención de 7 días.
# Ejecutar como cron: 0 2 * * * /opt/poolsar/infra/scripts/backup.sh
# =============================================================================
set -euo pipefail

BACKUP_DIR="/opt/poolsar/backups"
DB_CONTAINER="poolsar_db_prod"
DB_NAME="poolsar"
DB_USER="postgres"
RETENTION_DAYS=7
DATE=$(date +%Y%m%d_%H%M%S)
FILENAME="poolsar_backup_${DATE}.sql.gz"

mkdir -p "$BACKUP_DIR"

echo "[$(date)] Iniciando backup: $FILENAME"

# Dump comprimido
docker exec "$DB_CONTAINER" pg_dump -U "$DB_USER" "$DB_NAME" | \
  gzip > "$BACKUP_DIR/$FILENAME"

SIZE=$(du -sh "$BACKUP_DIR/$FILENAME" | cut -f1)
echo "[$(date)] Backup completado: $FILENAME ($SIZE)"

# Eliminar backups más antiguos de RETENTION_DAYS días
find "$BACKUP_DIR" -name "poolsar_backup_*.sql.gz" \
  -mtime +$RETENTION_DAYS -delete

echo "[$(date)] Backups actuales:"
ls -lh "$BACKUP_DIR"/*.sql.gz 2>/dev/null || echo "  ninguno"
