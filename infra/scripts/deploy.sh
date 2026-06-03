#!/usr/bin/env bash
# =============================================================================
# poolsar — deploy.sh
# Ejecutado en el servidor por el CI/CD de GitLab.
# Variables inyectadas por SSH: REGISTRY_USER, REGISTRY_PASSWORD,
# CI_REGISTRY, IMAGE_API, IMAGE_TAG
# =============================================================================
set -e

cd /opt/poolsar

echo "$REGISTRY_PASSWORD" | docker login -u "$REGISTRY_USER" --password-stdin "$CI_REGISTRY"

        # Ejecutar migraciones pendientes
        echo "Ejecutando migraciones..."
        docker exec poolsar_db_prod psql           postgresql://postgres:$POSTGRES_PASSWORD@localhost:5432/poolsar           -c "SELECT 1" > /dev/null 2>&1 &&         bash database/migrate.sh || echo "Warning: migraciones fallaron, continúa el deploy"

docker pull "$IMAGE_API:latest"

docker compose \
  --file infra/docker/docker-compose.prod.yml \
  --env-file infra/docker/.env \
  up -d --no-deps api

echo "Esperando que el API responda..."
for i in $(seq 1 12); do
  if docker exec poolsar_api_prod wget -qO- http://localhost:4001/api/v1/health > /dev/null 2>&1; then
    echo "API saludable."
    break
  fi
  if [ "$i" -eq 12 ]; then
    echo "Health check falló — revirtiendo..."
    docker compose \
      --file infra/docker/docker-compose.prod.yml \
      --env-file infra/docker/.env \
      up -d --no-deps --pull never api
    exit 1
  fi
  sleep 5
done

docker image prune -f
docker logout "$CI_REGISTRY"
echo "Deploy completado: $IMAGE_TAG"