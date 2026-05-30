# poolsar

> Plataforma de carpooling seguro para Panamá — telemetría GPS en tiempo real, botón SOS con despacho policial y verificación de conductores.

[![API](https://img.shields.io/badge/API-NestJS_11-E0234E?logo=nestjs)](apps/api)
[![Mobile](https://img.shields.io/badge/Mobile-Expo_SDK_54-000020?logo=expo)](apps/mobile-conductor)
[![DB](https://img.shields.io/badge/DB-PostgreSQL_15_+_PostGIS-4169E1?logo=postgresql)](database)
[![License](https://img.shields.io/badge/License-Privado-red)](LICENSE)

---

## Tabla de contenidos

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
│   ├── api/                  — Backend NestJS 11 + Fastify        :4001
│   ├── mobile-conductor/     — App React Native (Expo SDK 54)
│   ├── mobile-pasajero/      — App React Native (Expo SDK 54)
│   ├── web-admin/            — Panel admin/moderador Next.js 15   :3010
│   └── web-policia/          — Dashboard SOS en tiempo real       :3020
├── packages/
│   ├── types/                — Tipos TypeScript compartidos (@poolsar/types)
│   ├── utils/                — Utilidades compartidas (@poolsar/utils)
│   └── config/               — Configuración compartida (@poolsar/config)
├── database/
│   ├── migrations/           — 17 migraciones SQL en orden estricto
│   └── seeds/                — Datos de desarrollo
└── infra/
    └── docker/               — docker-compose.yml (12 servicios)
```

---

## Stack técnico

| Capa | Tecnología |
|---|---|
| API | NestJS 11, Fastify, Prisma 7, BullMQ |
| Base de datos | PostgreSQL 15 + PostGIS, Supabase self-hosted |
| Auth | GoTrue (Supabase Auth) |
| Realtime | Supabase Realtime (WebSockets) |
| Storage | MinIO (compatible S3) |
| Cache | Valkey (Redis-compatible) |
| Telemetría | InfluxDB 3 |
| Notificaciones | Ntfy, Resend |
| Pagos | Yappy PA |
| Mobile | React Native, Expo SDK 54, Expo Router |
| Web | Next.js 15, TanStack Query, Tailwind CSS |
| Mapas | Leaflet + OpenStreetMap (web), Maptiler (mobile) |
| Monorepo | pnpm workspaces |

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
cp infra/docker/.env.example infra/docker/.env   # Configurar variables de entorno
```

### 2. Levantar infraestructura

```bash
docker compose -f infra/docker/docker-compose.yml up -d
```

Servicios que levantan:
- `poolsar_db` — PostgreSQL 15 + PostGIS → `:5432`
- `poolsar_auth` — GoTrue → `:9999`
- `poolsar_rest` — PostgREST → `:3001`
- `poolsar_realtime` — Supabase Realtime → `:4000`
- `poolsar_storage` — Supabase Storage → `:5000`
- `poolsar_minio` — MinIO → `:9000`
- `poolsar_valkey` — Valkey/Redis → `:6379`
- `poolsar_influxdb` — InfluxDB → `:8086`
- `poolsar_ntfy` — Ntfy → `:8082`
- `poolsar_grafana` — Grafana → `:3003`

### 3. Aplicar migraciones

```bash
# Con la contraseña del .env configurada
for f in database/migrations/0{01..17}_*.sql; do
  PGPASSWORD=tu_password psql -h localhost -p 5432 -U postgres -d poolsar -f "$f"
done
```

### 4. Levantar el API

```bash
docker compose -f infra/docker/docker-compose.yml up -d api
# Swagger disponible en http://localhost:4001/api/docs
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

Copia los archivos de ejemplo y completa los valores:

| Archivo | Descripción |
|---|---|
| `infra/docker/.env.example` | Variables del docker-compose (DB, JWT, servicios) |
| `apps/web-admin/.env.local.example` | Variables del panel admin |
| `apps/web-policia/.env.local.example` | Variables del dashboard policía |
| `apps/mobile-conductor/.env.example` | Variables de la app conductor |
| `apps/mobile-pasajero/.env.example` | Variables de la app pasajero |

Variables críticas a configurar:

```bash
# infra/docker/.env
POSTGRES_PASSWORD=         # Contraseña de PostgreSQL
JWT_SECRET=                # Secret para JWT (mín. 32 caracteres)
SERVICE_ROLE_KEY=          # JWT con rol service_role
ANON_KEY=                  # JWT con rol anon

# apps/mobile-*/.env
EXPO_PUBLIC_API_URL=http://TU_IP_LOCAL:4001/api/v1
EXPO_PUBLIC_SUPABASE_URL=http://TU_IP_LOCAL:9999
EXPO_PUBLIC_MAPTILER_KEY=  # API key de maptiler.com (gratis)
```

---

## Base de datos

### Migraciones

Las migraciones deben aplicarse en orden estricto del 001 al 017:

| # | Archivo | Descripción |
|---|---|---|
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

### Row Level Security

Todas las tablas tienen RLS activo con políticas por rol. El API usa `service_role` para bypassear RLS en operaciones administrativas.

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
2. Supabase Realtime → Dashboard policía recibe alerta instantáneamente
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
# Tests unitarios del API
pnpm --filter @poolsar/api test

# Tests e2e
pnpm --filter @poolsar/api test:e2e
```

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