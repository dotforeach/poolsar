# Operación

Cómo levantar, configurar, desplegar y mantener poolsar. Para entender las piezas, empieza por [arquitectura.md](arquitectura.md).

## Entornos

```mermaid
flowchart LR
    subgraph dev["Desarrollo · docker compose up -d"]
        PGD[("Postgres + PostGIS<br/>:5436")]
        RDD[("Redis<br/>:6380")]
        MND[("MinIO<br/>:9000 / :9001")]
    end
    subgraph apps["En tu máquina · pnpm dev"]
        APID["API :4001<br/>Swagger en /api/docs"]
        WEBD["Paneles web<br/>:3010 · :3020 · :3030"]
        MOBD["Apps móviles<br/>Expo dev client"]
    end
    APID --> PGD & RDD & MND
    WEBD --> APID
    MOBD --> APID

    subgraph prod["Producción · docker-compose.prod.yml"]
        CD["Caddy<br/>:80 / :443"] --> APIP["api"]
        CD --> WEBP["web-admin · web-policia · web-empresa"]
        MIG["migrate<br/>(una vez por despliegue)"] --> APIP
        APIP --> SVC[("postgres · redis · minio<br/>influxdb · ntfy")]
    end
```

Los puertos de host de desarrollo (5436 y 6380) están desplazados a propósito para convivir con otros stacks locales.

## Requisitos

- Node.js 24 (el proyecto exige `>=24.14.1`) y pnpm 9.15 o superior
- Docker con Docker Compose v2
- Expo CLI y EAS CLI para las apps móviles: `npm install -g expo-cli eas-cli`

## Desarrollo local

```bash
git clone git@github.com:dotforeach/poolsar.git && cd poolsar
pnpm install
cp .env.example .env                    # variables de desarrollo
docker compose up -d                    # Postgres, Redis y MinIO
pnpm db:migrate                         # aplica database/migrations/*.sql (idempotente)
pnpm db:seed                            # credenciales de los usuarios sembrados
pnpm --filter "./packages/*" build      # los paquetes compartidos, antes que la API
pnpm --filter @poolsar/api build
pnpm dev:api                            # http://localhost:4001/api/docs
```

Usuarios de desarrollo (contraseña `Poolsar@2025!`): `conductor1@`, `pasajero1@`, `moderador1@`, `agente1@` y `admin1@poolsar.dev`.

| Qué | Cómo |
|---|---|
| Panel admin | `cd apps/web-admin && cp .env.local.example .env.local && pnpm dev` → http://localhost:3010 |
| Centro de comando policial | `cd apps/web-policia && cp .env.local.example .env.local && pnpm dev` → http://localhost:3020 |
| Portal de empresas | `cd apps/web-empresa && pnpm dev` → http://localhost:3030 (solo admite el rol `admin_organizacion`) |
| App conductor o pasajero | `cd apps/mobile-conductor && cp .env.example .env && npx expo start --dev-client` (ajusta `EXPO_PUBLIC_API_URL` a tu IP local) |

Las apps móviles necesitan un *development build* instalado en el dispositivo (ver [Builds móviles](#builds-móviles)).

> En `localhost` las cookies se comparten entre puertos. Si abres varios paneles a la vez con sesiones distintas, usa `127.0.0.1` en uno de ellos para evitar redirecciones en bucle.

## Variables de entorno

| Archivo | Descripción |
|---|---|
| `.env.example` | Desarrollo local: API, Postgres, Redis y MinIO |
| `infra/docker/.env.prod.example` | Producción: dominio, secretos e integraciones |
| `apps/web-admin/.env.local.example`, `apps/web-policia/.env.local.example` | Paneles (`API_INTERNAL_URL`, `NEXT_PUBLIC_REALTIME_URL`) |
| `apps/mobile-*/.env.example` | Móvil: `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_MAPTILER_KEY` |

Secretos mínimos: `JWT_SECRET` (32 caracteres o más) y las contraseñas de Postgres, Redis y MinIO. Genéralos con `openssl rand -hex 32`.

Variables de la API:

| Grupo | Variables |
|---|---|
| Obligatorias al arrancar | `DATABASE_URL`, `JWT_SECRET`, `INFLUXDB_URL`, `INFLUXDB_TOKEN`, `INFLUXDB_BUCKET`, `NTFY_URL`, `RESEND_API_KEY` |
| Obligatorias en producción | `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY` (sin valores por defecto) |
| Red | `REDIS_URL` (con contraseña; `rediss://` para TLS), `CORS_ORIGINS`, `TRUST_PROXY_HOPS`, `API_PUBLIC_URL`, `SITE_URL`, `WEB_ADMIN_URL` |
| Almacenamiento | `MINIO_ENDPOINT`, `S3_PUBLIC_URL`, `S3_REGION`, `STORAGE_AUTO_CREATE_BUCKETS` |
| Sesión | `ACCESS_TOKEN_TTL_SECONDS` (3600), `REFRESH_TOKEN_TTL_DAYS` (30), `PASSWORD_RESET_URL` |
| Integraciones | `WOMPI_*`, `YAPPY_*`, `STRIPE_WEBHOOK_SECRET`, `WHATSAPP_*`, `BULKSMS_TOKEN`, `EFACTURA_*` (se exigen solo al usarlas) |
| Paneles (al construir la imagen) | `API_INTERNAL_URL` y `NEXT_PUBLIC_REALTIME_URL`; se fijan al **construir**, no al arrancar |

## Despliegue en un servidor

Un contenedor por app detrás de Caddy, con PostgreSQL, Redis, MinIO, InfluxDB y Ntfy en el mismo host. Caddy emite los certificados.

```bash
cp infra/docker/.env.prod.example infra/docker/.env      # completa DOMAIN, ACME_EMAIL y los secretos
cd infra/docker
docker compose -f docker-compose.prod.yml --env-file .env up -d --build
docker compose -f docker-compose.prod.yml exec api \
  node dist/scripts/create-admin.js --email admin@tudominio.com --name "Administrador"   # primer administrador
```

Apunta estos subdominios a la IP del servidor: `api.`, `admin.`, `policia.`, `empresa.`, `storage.` y `ntfy.` (y `grafana.` si lo activas).

| Tarea | Comando |
|---|---|
| Actualizar | `bash infra/scripts/deploy.sh [rama-o-tag]`: reconstruye, migra, espera `/health/ready` y **revierte si la API no queda lista** |
| Respaldo | `infra/scripts/backup.sh` (cron diario, copia opcional a S3 con `BACKUP_S3_URI`); se verifica restaurándolo |
| Salud | `infra/scripts/healthcheck.sh` (cron cada 5 minutos) y `GET /health/ready` (Postgres + Redis) |

Recomendaciones:
- **Tamaño del servidor:** el stack en reposo ronda 1–1,5 GB de RAM. Con 4 GB alcanza para operar, pero construir las imágenes en el servidor dispara picos de hasta ~2 GB por app Next; con 4 GB conviene construir en CI y publicar en un registro.
- **Seguridad:** abre solo 80 y 443 (y 22 restringido). Postgres, Redis, MinIO, InfluxDB y Ntfy no publican puertos.
- **Datos:** el disco es el único punto de fallo. Activa snapshots y la copia diaria a S3.
- **S3 en lugar de MinIO:** elimina el servicio `minio`, define `MINIO_ENDPOINT=https://s3.<región>.amazonaws.com`, `S3_PUBLIC_URL`, `S3_REGION` y las claves de un usuario IAM sobre los tres buckets (créalos antes y desactiva `STORAGE_AUTO_CREATE_BUCKETS`).
- **Geocodificación:** el código usa el Nominatim público de OpenStreetMap, cuya política prohíbe cargas altas. Para producción real considera Maptiler o Photon.

La guía anterior a la migración (VPS Hetzner) se conserva como referencia en [despliegue-vps.md](despliegue-vps.md); las decisiones y la deuda conocida del monolito, en [migracion-monolito.md](migracion-monolito.md).

## Pruebas y calidad

```bash
docker compose up -d && pnpm test:integration   # tests de la API contra Postgres, Redis y MinIO reales
pnpm --filter @poolsar/api test                 # sin infraestructura: las suites de integración se omiten
pnpm lint && pnpm typecheck
```

`pnpm test:integration` aplica migraciones y seeds, y fija `TEST_DATABASE_URL`, `TEST_REDIS_URL` y `TEST_MINIO_ENDPOINT`. El CI de GitLab (`.gitlab-ci.yml`) ejecuta lint y typecheck, las pruebas con servicios reales y el build de las imágenes.

## Builds móviles

```bash
npm install -g eas-cli && eas login
cd apps/mobile-conductor
eas build --platform android --profile development    # dev client para probar en un dispositivo
eas build --platform android --profile production
```

El mismo procedimiento sirve para `mobile-pasajero`.

## Mantenimiento de dependencias

Las vulnerabilidades de dependencias transitivas se parchean con `pnpm.overrides` en el `package.json` de la raíz. Para revisar versiones desactualizadas: `pnpm outdated -r`. Las actualizaciones mayores pendientes (Nest 12, Expo 58, TypeScript 7, Tailwind 4, ESLint 10 y Jest 30) están anotadas en el [CHANGELOG](../CHANGELOG.md).
