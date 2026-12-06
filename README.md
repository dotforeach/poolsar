# poolsar

> Plataforma de carpooling seguro para Panamá — telemetría GPS en tiempo real, botón SOS con despacho policial y verificación de conductores.

[![API](https://img.shields.io/badge/API-NestJS_11-E0234E?logo=nestjs)](apps/api)
[![Mobile](https://img.shields.io/badge/Mobile-Expo_SDK_54-000020?logo=expo)](apps/mobile-conductor)
[![DB](https://img.shields.io/badge/DB-PostgreSQL_15_+_PostGIS-4169E1?logo=postgresql)](database)
[![License](https://img.shields.io/badge/License-GPL--3.0-blue)](LICENSE)

---

## Capturas

| Panel admin | Centro de comando policial |
|---|---|
| ![Panel admin](docs/screenshots/web-admin-dashboard.jpg) | ![Centro de comando](docs/screenshots/web-policia-centro-comando.jpg) |

| Landing pública | Apps móviles (conductor y pasajero) |
|---|---|
| ![Landing](docs/screenshots/web-landing.jpg) | <img src="docs/screenshots/mobile-login.jpg" width="420" alt="Login móvil"> |

Portal B2B (`web-empresa`) y más detalles en [`docs/screenshots/`](docs/screenshots/README.md).

---

## Tabla de contenidos

- [Capturas](#capturas)
- [Arquitectura](#arquitectura)
- [Stack técnico](#stack-técnico)
- [Roles y aplicaciones](#roles-y-aplicaciones)
- [Requisitos](#requisitos)
- [Inicio rápido](#inicio-rápido)
- [Variables de entorno](#variables-de-entorno)
- [Base de datos](#base-de-datos)
- [Modelo de negocio](#modelo-de-negocio)
- [Flujo SOS](#flujo-sos)
- [Tests](#tests)

---

## Arquitectura

Monorepo con `pnpm workspaces` — 5 aplicaciones independientes que comparten tipos TypeScript.

```
poolsar/
├── apps/
│   ├── api/                  — Backend NestJS 11 + Fastify (REST + WebSocket)   :4001
│   ├── mobile-conductor/     — App React Native (Expo SDK 54)
│   ├── mobile-pasajero/      — App React Native (Expo SDK 54)
│   ├── web-admin/            — Panel admin/moderador Next.js 15   :3010
│   ├── web-policia/          — Centro de comando SOS en tiempo real :3020
│   ├── web-empresa/          — Portal B2B Next.js 16               :3030
│   └── web/                  — Esqueleto duplicado de web-policia (candidato a eliminar)
├── packages/
│   ├── types/                — Tipos TypeScript compartidos (@poolsar/types)
│   ├── utils/                — Utilidades compartidas (@poolsar/utils)
│   ├── config/               — Configuración compartida (@poolsar/config)
│   └── realtime/             — Cliente WebSocket con renovación de token (@poolsar/realtime)
├── database/
│   ├── migrations/           — 24 migraciones SQL (000–023), corren desde cero
│   ├── seeds/ · tools/       — Datos de desarrollo · importación desde GoTrue
├── infra/
│   ├── docker/               — docker-compose.prod.yml + Caddyfile (un solo host)
│   └── scripts/              — deploy (con rollback), backup, healthcheck
├── docker-compose.yml        — Infraestructura de desarrollo (Postgres, Redis, MinIO)
└── docs/MIGRACION-MONOLITO.md — Qué cambió respecto a Supabase y por qué
```

Despliegue: **un contenedor por app** (`apps/*/Dockerfile`) detrás de Caddy, con PostgreSQL+PostGIS, Redis y
MinIO en el mismo host. Sin Supabase. Detalle y decisiones en [`docs/MIGRACION-MONOLITO.md`](docs/MIGRACION-MONOLITO.md).

---

## Stack técnico

| Capa | Tecnología |
|---|---|
| API | NestJS 11, Fastify, `pg` (SQL directo), Bull |
| Base de datos | PostgreSQL 16 + PostGIS 3.5 (plano, sin Supabase) |
| Auth | Propia: JWT HS256 + refresh rotativo con detección de reuso, bcrypt |
| Realtime | PostgreSQL LISTEN/NOTIFY → Socket.IO (WebSocket) |
| Storage | MinIO (compatible S3) |
| Cache y colas | Redis 7 |
| Telemetría | InfluxDB 3 |
| Notificaciones | Ntfy, Resend |
| Pagos | Yappy PA |
| Mobile | React Native, Expo SDK 54, Expo Router |
| Web | Next.js 15, TanStack Query, Tailwind CSS |
| Mapas | Leaflet + OpenStreetMap (web), Maptiler (mobile) |
| Monorepo | pnpm workspaces + turbo prune (imágenes Docker) |
| Proxy / TLS | Caddy (HTTPS automático) |

---

## Roles y aplicaciones

| Rol | App móvil | App web | Permisos clave |
|---|---|---|---|
| `conductor` | mobile-conductor | — | Crear rides, telemetría GPS, SOS, vehículos |
| `pasajero` | mobile-pasajero | — | Buscar rides, solicitar, SOS |
| `moderador` | — | web-admin | Verificar documentos y vehículos, gestionar incidentes |
| `agente_policia` | — | web-policia | Mapa SOS en tiempo real, despacho, historial |
| `administrador` | — | web-admin | Métricas, roles privilegiados, audit log completo |

---

## Requisitos

- Node.js ≥ 20
- pnpm ≥ 9.15
- Docker + Docker Compose
- Expo CLI (`npm install -g expo-cli`)
- EAS CLI (`npm install -g eas-cli`) — para builds móviles

---

## Inicio rápido

### 1. Clonar y configurar

```bash
git clone git@gitlab.com:atheneoxstudios/atheneox/poolsar.git
cd poolsar
pnpm install
cp .env.example .env      # variables de desarrollo (ver comentarios)
```

### 2. Levantar la infraestructura local

```bash
docker compose up -d      # PostgreSQL+PostGIS :5436 · Redis :6380 · MinIO :9000/:9001
```

> Los puertos de host (5436, 6380) se desplazaron a propósito para convivir con otros stacks locales.

### 3. Migraciones y datos de desarrollo

```bash
pnpm db:migrate           # aplica database/migrations/*.sql (idempotente, usa psql del host o del contenedor)
pnpm db:seed              # credenciales de login para los usuarios sembrados (clave: Poolsar@2025!)
```

Usuarios de desarrollo: `conductor1@`, `pasajero1@`, `moderador1@`, `agente1@`, `admin1@poolsar.dev`.

### 4. Levantar el API

```bash
pnpm --filter @poolsar/api build      # y los paquetes: pnpm --filter "./packages/*" build
pnpm dev:api                          # Swagger en http://localhost:4001/api/docs
```

### 5. Levantar las apps web

```bash
# Panel admin
cd apps/web-admin
cp .env.local.example .env.local   # Editar con tus valores
pnpm dev                            # http://localhost:3010

# Dashboard policía
cd apps/web-policia
cp .env.local.example .env.local
pnpm dev                            # http://localhost:3020
```

### 6. Levantar las apps móviles

```bash
# App conductor
cd apps/mobile-conductor
cp .env.example .env               # Editar EXPO_PUBLIC_API_URL con tu IP local
npx expo start --dev-client

# App pasajero
cd apps/mobile-pasajero
cp .env.example .env
npx expo start --dev-client
```

> **Nota:** Las apps móviles requieren un development build instalado en el dispositivo. Ver [EAS Build](#eas-build).

---

## Variables de entorno

| Archivo | Descripción |
|---|---|
| `.env.example` | Desarrollo local: API, Postgres, Redis, MinIO |
| `infra/docker/.env.prod.example` | Producción (docker-compose.prod.yml): dominio, secretos, integraciones |
| `apps/web-admin/.env.local.example`, `apps/web-policia/.env.local.example` | Paneles (`API_INTERNAL_URL`, `NEXT_PUBLIC_REALTIME_URL`) |
| `apps/mobile-*/.env.example` | Apps móviles: `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_MAPTILER_KEY` |

Secretos mínimos: `JWT_SECRET` (≥ 32 caracteres), contraseñas de Postgres/Redis/MinIO y `RESEND_API_KEY`.
Genéralos con `openssl rand -hex 32`. Referencia completa en `docs/MIGRACION-MONOLITO.md`.

---

## Despliegue (un servidor / AWS EC2)

```bash
cp infra/docker/.env.prod.example infra/docker/.env      # completa DOMAIN, secretos…
cd infra/docker
docker compose -f docker-compose.prod.yml --env-file .env up -d --build
docker compose -f docker-compose.prod.yml exec api \
  node dist/scripts/create-admin.js --email admin@tudominio.com --name "Administrador"   # primer admin
```

Subdominios (`api.`, `admin.`, `policia.`, `empresa.`, `storage.`, `ntfy.`) → IP del servidor; Caddy emite los certificados.
Actualizar: `bash infra/scripts/deploy.sh` (reconstruye, migra, espera `/health/ready` y revierte si falla).
Operación: `infra/scripts/backup.sh` (cron diario, copia opcional a S3) e `infra/scripts/healthcheck.sh` (cron cada 5 min).

---

## Base de datos

### Migraciones

Las migraciones (000–023) se aplican en orden con `pnpm db:migrate` y corren desde una base vacía. Las nuevas respecto a Supabase:

| # | Archivo | Descripción |
|---|---|---|
| 000 | compat_postgres_plano | Roles y `auth.uid()/auth.role()` para que las migraciones 001–019 corran sin Supabase |
| 001 | extensions_and_enums | PostGIS, pgcrypto, enums base |
| 002 | usuarios_y_perfiles | Tabla users, conductores, pasajeros, agentes |
| 003 | vehiculos_y_suscripciones | Vehículos, planes, pagos |
| 004 | rides_y_geolocalizacion | Rides, solicitudes, ubicaciones GPS |
| 005 | sos_y_policia | Alertas SOS, despachos |
| 006 | telemetria_incidentes | Telemetría de manejo, audit log |
| 007 | triggers_y_funciones | Triggers automáticos |
| 008-015 | funciones y RLS | Búsqueda de rides, Row Level Security |
| 016 | pay_per_ride_trigger | Lógica de cobro por ride extra |
| 017 | yappy_pagos | Integración con Yappy PA |
| 020 | auth_propia | `auth_credentials`, refresh tokens y resets de contraseña (reemplaza GoTrue) |
| 021 | conductor_licencia_opcional | La licencia se completa después del registro |
| 022 | payment_method_yappy_ninguno | Valores del enum que el código ya usaba |
| 023 | realtime_notify | Triggers `pg_notify` para SOS, notificaciones y ubicaciones |

### Row Level Security

Las políticas RLS siguen definidas pero **inertes**: la API se conecta como dueña de las tablas y la autorización vive en los guards (`JwtAuthGuard`/`RolesGuard`). Ver el plan de depuración en `docs/MIGRACION-MONOLITO.md`.

---

## Modelo de negocio

### Planes de conductor

| Plan | Precio | Rides/mes | Ride extra |
|---|---|---|---|
| Free | $0 | 10 | $0.50 c/u |
| Básico | $30 | 60 | $0.75 c/u |
| Pro | $60 | 150 | $1.00 c/u |

- Trigger SQL descuenta automáticamente al iniciar cada ride
- Sin plan activo → conductor bloqueado para crear rides
- Cobro de rides extra acumulado al inicio del mes siguiente

### Organizaciones B2B

| Plan | Precio | Conductores |
|---|---|---|
| Equipo | $60/mes | Hasta 5 |
| Empresa | $120/mes | Hasta 15 |

### Pasarela de pago

Yappy PA — integración nativa con la billetera digital más usada en Panamá.

---

## Flujo SOS

```
1. Usuario mantiene presionado 3s → INSERT en sos_alertas (estado: activo)
2. LISTEN/NOTIFY + WebSocket → Dashboard policía recibe la alerta instantáneamente
3. BullMQ → SMS al contacto de emergencia + push a agentes activos
4. GPS del conductor/pasajero actualizado cada 5s en mapa
5. Agente acepta despacho → estado: atendido → registrado en audit_log
6. Incidente cerrado → notificación a todas las partes
```

Prioridades: `crítica` · `alta` · `media`

---

## EAS Build

Para hacer builds de las apps móviles:

```bash
# Instalar EAS CLI
npm install -g eas-cli
eas login

# Build de desarrollo (para testing con dev client)
cd apps/mobile-conductor
eas build --platform android --profile development

# Build de producción
eas build --platform android --profile production
```

---

## Tests

```bash
docker compose up -d && pnpm test:integration   # 137 tests contra Postgres, Redis y MinIO reales
pnpm --filter @poolsar/api test                 # sin infraestructura: las suites de integración se omiten
```

`pnpm test:integration` aplica migraciones y seeds, y fija `TEST_DATABASE_URL`, `TEST_REDIS_URL` y `TEST_MINIO_ENDPOINT`.

---

## Estructura de la DB

```
users (base) ──┬── conductores ── vehiculos
               ├── pasajeros
               ├── moderadores
               ├── agentes_policia
               └── administradores

rides ──────────┬── ride_solicitudes
                ├── ride_pasajeros
                ├── ubicaciones_tiempo_real
                └── calificaciones

sos_alertas ────┬── sos_ubicaciones
                └── sos_despachos

suscripciones ──── pagos
planes ──────────── organizaciones ── organizacion_conductores
telemetria_eventos ── telemetria_resumen_ride
```

---

## Licencia

Proyecto privado — © 2025 Atheneox Studios. Todos los derechos reservados.